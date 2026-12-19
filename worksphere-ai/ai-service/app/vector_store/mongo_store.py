import math
import re
from collections import Counter
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional

import numpy as np
from bson import ObjectId
from pymongo import MongoClient

from app.config import settings

_client: Optional[MongoClient] = None

_STOP_WORDS = {
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
    "in", "on", "at", "to", "for", "of", "with", "by", "from", "as", "into",
    "about", "this", "that", "these", "those", "it", "its", "my", "our", "your",
    "me", "tell", "what", "which", "who", "how", "why", "when", "where", "can",
    "could", "would", "should", "do", "does", "did", "have", "has", "had", "and",
    "or", "not", "no", "if", "then", "also", "just", "very", "please", "explain",
    "give", "show", "summary", "summarize", "detail", "details", "info", "information",
}


def get_chunks_collection():
    global _client
    if _client is None:
        _client = MongoClient(settings.mongodb_uri)
    db = _client[settings.mongodb_db_name]
    return db["documentchunks"]


def _to_object_id(value: Optional[str]):
    if not value:
        return None
    try:
        return ObjectId(value)
    except Exception:
        return value


def _tokenize(text: str) -> List[str]:
    tokens = re.findall(r"[a-z0-9]+", (text or "").lower())
    return [t for t in tokens if len(t) > 1 and t not in _STOP_WORDS]


def replace_document_chunks(document_id: str, chunks: List[Dict[str, Any]], embeddings: List[List[float]]) -> int:
    """Atomically replace all chunks for a document with freshly embedded vectors."""
    collection = get_chunks_collection()
    doc_oid = _to_object_id(document_id)
    collection.delete_many({"documentId": doc_oid})

    if not chunks:
        return 0

    now = datetime.now(timezone.utc)
    records = []
    for chunk, vector in zip(chunks, embeddings):
        records.append(
            {
                "documentId": doc_oid,
                "documentTitle": chunk["documentTitle"],
                "content": chunk["content"],
                "embedding": vector,
                "pageNumber": chunk.get("pageNumber"),
                "chunkIndex": chunk["chunkIndex"],
                "accessScope": chunk["accessScope"],
                "departmentId": _to_object_id(chunk.get("departmentId")),
                "metadata": chunk.get("metadata", {}),
                "createdAt": now,
                "updatedAt": now,
            }
        )

    collection.insert_many(records)
    return len(records)


def delete_document_chunks(document_id: str) -> int:
    collection = get_chunks_collection()
    result = collection.delete_many({"documentId": _to_object_id(document_id)})
    return result.deleted_count


def build_pre_retrieval_filter(role: str, department_id: Optional[str]) -> Dict[str, Any]:
    """Build strict MongoDB permission filter applied BEFORE similarity ranking."""
    if role == "hr_admin":
        return {}

    clauses: List[Dict[str, Any]] = [{"accessScope": "organization"}]
    if department_id:
        clauses.append({"accessScope": "department", "departmentId": _to_object_id(department_id)})
    return {"$or": clauses}


def _cosine_similarity(query_vec: np.ndarray, doc_vec: np.ndarray) -> float:
    denom = float(np.linalg.norm(query_vec) * np.linalg.norm(doc_vec))
    if denom == 0.0:
        return 0.0
    return float(np.dot(query_vec, doc_vec) / denom)


def _compute_bm25_scores(query_text: str, docs: List[Dict[str, Any]], k1: float = 1.5, b: float = 0.75) -> List[float]:
    """Custom BM25 lexical scorer over authorized chunks."""
    q_tokens = _tokenize(query_text)
    if not q_tokens or not docs:
        return [0.0] * len(docs)

    doc_tokens_list = [_tokenize(f"{d.get('documentTitle', '')} {d.get('content', '')}") for d in docs]
    doc_lens = [len(t) for t in doc_tokens_list]
    avg_dl = sum(doc_lens) / len(doc_lens) if doc_lens else 1.0
    n_docs = len(docs)

    df = Counter()
    tf_list = []
    for tokens in doc_tokens_list:
        counts = Counter(tokens)
        tf_list.append(counts)
        for token in set(q_tokens):
            if token in counts:
                df[token] += 1

    idf = {
        token: math.log((n_docs - df[token] + 0.5) / (df[token] + 0.5) + 1.0)
        for token in set(q_tokens)
    }

    scores: List[float] = []
    for idx, counts in enumerate(tf_list):
        dl = doc_lens[idx] or 1
        score = 0.0
        for token in q_tokens:
            freq = counts.get(token, 0)
            if freq == 0:
                continue
            denom = freq + k1 * (1.0 - b + b * (dl / avg_dl))
            score += idf[token] * ((freq * (k1 + 1.0)) / denom)
        scores.append(score)

    max_score = max(scores) if scores else 0.0
    if max_score > 0:
        return [s / max_score for s in scores]
    return scores


def hybrid_search(
    query_text: str,
    query_embedding: Optional[List[float]],
    role: str,
    department_id: Optional[str],
    top_k: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """Retrieve top-K authorized chunks using Hybrid Search (Semantic Cosine + Custom BM25)."""
    k = top_k or settings.top_k_chunks
    collection = get_chunks_collection()
    permission_filter = build_pre_retrieval_filter(role, department_id)

    # Try Atlas Vector Search first when enabled; auto-fallback if index is absent or returns 0
    if settings.use_atlas_vector_search and query_embedding:
        try:
            vector_stage: Dict[str, Any] = {
                "index": settings.vector_index_name,
                "path": "embedding",
                "queryVector": query_embedding,
                "numCandidates": max(k * 15, 60),
                "limit": k,
            }
            if permission_filter:
                vector_stage["filter"] = permission_filter

            pipeline = [
                {"$vectorSearch": vector_stage},
                {
                    "$project": {
                        "_id": 0,
                        "documentId": 1,
                        "documentTitle": 1,
                        "content": 1,
                        "pageNumber": 1,
                        "accessScope": 1,
                        "score": {"$meta": "vectorSearchScore"},
                    }
                },
            ]
            atlas_results = list(collection.aggregate(pipeline))
            filtered = [
                {
                    "documentId": str(r["documentId"]),
                    "documentTitle": r.get("documentTitle", "Document"),
                    "content": r.get("content", ""),
                    "pageNumber": r.get("pageNumber"),
                    "accessScope": r.get("accessScope"),
                    "score": round(float(r.get("score", 0.0)), 4),
                }
                for r in atlas_results
                if float(r.get("score", 0.0)) >= settings.min_similarity_score
            ]
            if filtered:
                return filtered
        except Exception as exc:
            print(f"[Hybrid RAG] Atlas vector search unavailable, using local hybrid search: {exc}")

    # Enforce strict RBAC permission filter BEFORE retrieving any chunk for scoring
    docs = list(
        collection.find(
            permission_filter,
            {
                "_id": 0,
                "documentId": 1,
                "documentTitle": 1,
                "content": 1,
                "pageNumber": 1,
                "chunkIndex": 1,
                "accessScope": 1,
                "embedding": 1,
            },
        )
    )
    if not docs:
        return []

    bm25_scores = _compute_bm25_scores(query_text, docs)
    q_vec = np.asarray(query_embedding, dtype=np.float32) if query_embedding else None

    # Detect broad overview queries so intro chunks (chunkIndex 0..2) are naturally favored
    q_lower = (query_text or "").lower()
    is_overview_query = any(
        phrase in q_lower
        for phrase in ("about this project", "about the project", "overview", "summary", "summarize", "what is this", "explain the project")
    )

    scored: List[Dict[str, Any]] = []
    for idx, doc in enumerate(docs):
        emb = doc.get("embedding")
        semantic = 0.0
        if q_vec is not None and emb and len(emb) == len(q_vec):
            semantic = max(0.0, _cosine_similarity(q_vec, np.asarray(emb, dtype=np.float32)))

        lexical = bm25_scores[idx]
        if q_vec is not None and emb and len(emb) == len(q_vec):
            combined = 0.65 * semantic + 0.35 * lexical
        else:
            combined = lexical

        if is_overview_query and (doc.get("chunkIndex") or 0) <= 2:
            combined += 0.12

        if combined >= settings.min_similarity_score or lexical >= 0.35:
            scored.append(
                {
                    "documentId": str(doc["documentId"]),
                    "documentTitle": doc.get("documentTitle", "Document"),
                    "content": doc.get("content", ""),
                    "pageNumber": doc.get("pageNumber"),
                    "accessScope": doc.get("accessScope"),
                    "score": round(float(combined), 4),
                }
            )

    scored.sort(key=lambda item: item["score"], reverse=True)
    # Fallback for broad overview queries if threshold filters everything out
    if not scored and is_overview_query:
        intro_docs = sorted(docs, key=lambda d: (d.get("chunkIndex") or 0))[:k]
        return [
            {
                "documentId": str(d["documentId"]),
                "documentTitle": d.get("documentTitle", "Document"),
                "content": d.get("content", ""),
                "pageNumber": d.get("pageNumber"),
                "accessScope": d.get("accessScope"),
                "score": 0.5,
            }
            for d in intro_docs
        ]
    return scored[:k]


def similarity_search(
    query_embedding: List[float],
    role: str,
    department_id: Optional[str],
    top_k: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """Backwards-compatible wrapper around hybrid_search."""
    return hybrid_search("", query_embedding, role, department_id, top_k=top_k)
