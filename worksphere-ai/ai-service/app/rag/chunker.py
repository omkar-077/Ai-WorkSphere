from typing import List, Dict, Any
from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.config import settings


def chunk_pages(
    pages: List[Dict[str, Any]],
    document_id: str,
    document_title: str,
    access_scope: str,
    department_id: str | None,
    category: str = "",
) -> List[Dict[str, Any]]:
    """Split extracted pages into overlapping chunks while preserving RBAC and page metadata."""
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
        separators=["\n\n", "\n", ". ", " ", ""],
    )

    chunks: List[Dict[str, Any]] = []
    chunk_index = 0

    for page in pages:
        page_text = (page.get("text") or "").strip()
        if not page_text:
            continue

        page_number = page.get("pageNumber")
        parts = splitter.split_text(page_text)
        for part in parts:
            cleaned = part.strip()
            if not cleaned:
                continue
            chunks.append(
                {
                    "documentId": document_id,
                    "documentTitle": document_title,
                    "content": cleaned,
                    "pageNumber": page_number,
                    "chunkIndex": chunk_index,
                    "accessScope": access_scope,
                    "departmentId": department_id,
                    "metadata": {
                        "category": category,
                        "documentTitle": document_title,
                        "pageNumber": page_number,
                    },
                }
            )
            chunk_index += 1

    return chunks
