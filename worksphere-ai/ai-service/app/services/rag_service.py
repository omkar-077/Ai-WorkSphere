import re
import time
from typing import List, Dict, Any, Optional
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage

from app.rag.document_loader import extract_document_pages
from app.rag.chunker import chunk_pages
from app.embeddings.provider import get_embedding_model, get_chat_model
from app.vector_store.mongo_store import replace_document_chunks, hybrid_search

SYSTEM_PROMPT = """You are WorkSphere AI, a helpful, concise, and professional workplace assistant.

Strict Grounding & Formatting Rules:
1. Answer using the provided AUTHORIZED DOCUMENT CONTEXT and AUTHORIZED TASK CONTEXT only. Never invent facts, policies, dates, or numbers that are not in the context.
2. Write natural, well-structured answers (short summary sentence first, then clean bullet points or numbered steps when helpful).
3. Cite sources cleanly and sparingly — e.g. mention `(Doc, p. 1)` once per relevant point or section. Do NOT repeat the same citation bracket on every line.
4. When the user asks about a project, document, policy, or SOP, prioritize the authorized document excerpts. Only mention assigned tasks if directly relevant to their question.
5. Only say "I could not find this information in your authorized documents or task records." when the context truly does NOT contain an answer. NEVER append that sentence after you have already answered the question.
6. If the context covers part of the question, answer what is supported clearly without contradicting yourself.
"""


def _extract_retry_seconds(error_text: str, default_seconds: float = 20.0) -> float:
    match = re.search(r"retry in\s+([0-9]+(?:\.[0-9]+)?)s", error_text, re.IGNORECASE)
    if match:
        return min(90.0, max(5.0, float(match.group(1)) + 2.0))
    match_json = re.search(r"'retryDelay':\s*'([0-9]+)s'", error_text)
    if match_json:
        return min(90.0, max(5.0, float(match_json.group(1)) + 2.0))
    return default_seconds


def _embed_documents_with_retry(
    embedder, texts: List[str], batch_size: int = 20, max_retries: int = 5
) -> List[List[float]]:
    """Embed text chunks in small batches and automatically wait/retry on HTTP 429 rate limits."""
    all_vectors: List[List[float]] = []

    for start in range(0, len(texts), batch_size):
        batch = texts[start : start + batch_size]
        for attempt in range(1, max_retries + 1):
            try:
                vectors = embedder.embed_documents(batch)
                all_vectors.extend(vectors)
                break
            except Exception as exc:
                err_msg = str(exc)
                is_rate_limited = "429" in err_msg or "RESOURCE_EXHAUSTED" in err_msg
                if not is_rate_limited or attempt == max_retries:
                    raise
                wait_s = _extract_retry_seconds(err_msg, default_seconds=20.0 * attempt)
                print(
                    f"[RAG Ingest] Embedding rate limit hit on batch {start // batch_size + 1}. "
                    f"Retrying in {wait_s:.1f}s (attempt {attempt}/{max_retries})..."
                )
                time.sleep(wait_s)

        if start + batch_size < len(texts):
            time.sleep(1.5)

    return all_vectors


def ingest_document(
    document_id: str,
    document_title: str,
    file_path: str,
    file_type: str,
    access_scope: str,
    department_id: Optional[str],
    category: str = "",
) -> Dict[str, Any]:
    """Full ingestion pipeline: extract -> chunk -> embed -> store in MongoDB."""
    pages = extract_document_pages(file_path=file_path, file_type=file_type)
    if not pages:
        raise ValueError("No readable text could be extracted from the uploaded file.")

    chunks = chunk_pages(
        pages=pages,
        document_id=document_id,
        document_title=document_title,
        access_scope=access_scope,
        department_id=department_id,
        category=category,
    )
    if not chunks:
        raise ValueError("Document extraction produced zero text chunks.")

    embedder = get_embedding_model()
    vectors = _embed_documents_with_retry(embedder, [c["content"] for c in chunks])
    stored_count = replace_document_chunks(document_id, chunks, vectors)

    return {
        "documentId": document_id,
        "pageCount": len(pages),
        "chunkCount": stored_count,
    }


def _format_task_context(tasks: List[Dict[str, Any]], submissions: List[Dict[str, Any]]) -> str:
    if not tasks:
        return "No authorized tasks found."

    lines = []
    for task in tasks:
        assignees = ", ".join(task.get("assignees") or []) or "Unassigned"
        lines.append(
            f"- Title: {task.get('title')} | Status: {task.get('status')} | Priority: {task.get('priority')} "
            f"| Progress: {task.get('progress', 0)}% | Deadline: {task.get('deadline') or 'N/A'} "
            f"| Assignees: {assignees}\n  Description: {task.get('description') or 'None'}"
        )

    if submissions:
        lines.append("\nRecent Submissions:")
        for sub in submissions:
            lines.append(
                f"- Submission (Task ID {sub.get('taskId')}) | Status: {sub.get('status')} "
                f"| Summary: {sub.get('summary') or ''} | Feedback: {sub.get('reviewComment') or 'None'}"
            )
    return "\n".join(lines)


def _format_document_context(chunks: List[Dict[str, Any]]) -> str:
    if not chunks:
        return "No matching authorized document excerpts were found."

    blocks = []
    for i, chunk in enumerate(chunks, start=1):
        page_label = f"p. {chunk['pageNumber']}" if chunk.get("pageNumber") else "n/a"
        blocks.append(
            f"[Excerpt {i} | Source: {chunk['documentTitle']}, {page_label} | Relevance: {chunk['score']}]\n"
            f"{chunk['content']}"
        )
    return "\n\n".join(blocks)


def _extract_reply_text(raw_content: Any) -> str:
    if isinstance(raw_content, str):
        return raw_content.strip()
    if isinstance(raw_content, list):
        parts = []
        for block in raw_content:
            if isinstance(block, str):
                parts.append(block)
            elif isinstance(block, dict) and block.get("text"):
                parts.append(str(block["text"]))
        return "\n".join(parts).strip()
    return str(raw_content).strip()


def answer_query(
    query: str,
    user_name: str,
    role: str,
    department_id: Optional[str],
    job_title: str,
    chat_history: List[Dict[str, str]],
    personal_tasks: List[Dict[str, Any]],
    personal_submissions: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Run RBAC-filtered Hybrid RAG retrieval (semantic + BM25) and generate a grounded response."""
    query_vector: Optional[List[float]] = None
    try:
        embedder = get_embedding_model()
        query_vector = embedder.embed_query(query)
    except Exception as exc:
        # Degrade gracefully to custom BM25 keyword retrieval if embedding API is rate-limited
        print(f"[Hybrid RAG] Query embedding skipped, falling back to BM25 lexical search: {exc}")

    retrieved_chunks = hybrid_search(
        query_text=query,
        query_embedding=query_vector,
        role=role,
        department_id=department_id,
    )

    if not retrieved_chunks and not personal_tasks:
        return {
            "answer": "I could not find this information in your authorized documents or task records. "
                      "Please ask HR or your manager if a relevant document needs to be uploaded.",
            "sources": [],
            "groundingStatus": "insufficient_context",
        }

    doc_context = _format_document_context(retrieved_chunks)
    task_context = _format_task_context(personal_tasks, personal_submissions)

    messages = [SystemMessage(content=SYSTEM_PROMPT)]
    for turn in chat_history[-6:]:
        if turn.get("role") == "user":
            messages.append(HumanMessage(content=turn.get("content", "")))
        elif turn.get("role") == "assistant":
            messages.append(AIMessage(content=turn.get("content", "")))

    user_prompt = (
        f"Authenticated User: {user_name} ({role}{f', {job_title}' if job_title else ''})\n\n"
        f"=== AUTHORIZED DOCUMENT CONTEXT ===\n{doc_context}\n\n"
        f"=== AUTHORIZED TASK CONTEXT ===\n{task_context}\n\n"
        f"=== USER QUESTION ===\n{query}"
    )
    messages.append(HumanMessage(content=user_prompt))

    llm = get_chat_model()
    ai_reply = llm.invoke(messages)
    answer_text = _extract_reply_text(ai_reply.content)

    # Deduplicate document sources by (documentId, pageNumber)
    sources: List[Dict[str, Any]] = []
    seen_docs = set()
    for chunk in retrieved_chunks:
        key = (chunk["documentId"], chunk.get("pageNumber"))
        if key in seen_docs:
            continue
        seen_docs.add(key)
        sources.append(
            {
                "sourceType": "document",
                "documentId": chunk["documentId"],
                "taskId": None,
                "title": chunk["documentTitle"],
                "pageNumber": chunk.get("pageNumber"),
                "snippet": chunk["content"][:220].strip(),
                "score": chunk["score"],
            }
        )

    # Include referenced task titles when mentioned in the answer
    lower_answer = answer_text.lower()
    for task in personal_tasks:
        title = (task.get("title") or "").strip()
        if title and title.lower() in lower_answer:
            sources.append(
                {
                    "sourceType": "task",
                    "documentId": None,
                    "taskId": task.get("taskId"),
                    "title": title,
                    "pageNumber": None,
                    "snippet": f"Status: {task.get('status')} | Priority: {task.get('priority')} | Deadline: {task.get('deadline') or 'N/A'}",
                    "score": None,
                }
            )

    insufficient_marker = (
        "could not find this information" in lower_answer and len(sources) == 0
    )
    return {
        "answer": answer_text,
        "sources": sources,
        "groundingStatus": "insufficient_context" if insufficient_marker else "grounded",
    }
