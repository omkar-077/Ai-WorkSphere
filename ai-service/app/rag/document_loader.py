from pathlib import Path
from typing import List, Dict, Any

import pymupdf
from docx import Document as DocxDocument


def extract_document_pages(file_path: str, file_type: str) -> List[Dict[str, Any]]:
    """Extract text from PDF, DOCX, or TXT while preserving page numbers when available."""
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"Document file not found: {file_path}")

    normalized_type = file_type.lower().lstrip(".")

    if normalized_type == "pdf":
        pages: List[Dict[str, Any]] = []
        with pymupdf.open(str(path)) as pdf:
            for index, page in enumerate(pdf):
                text = (page.get_text("text") or "").strip()
                if text:
                    pages.append({"pageNumber": index + 1, "text": text})
        return pages

    if normalized_type == "docx":
        doc = DocxDocument(str(path))
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    paragraphs.append(row_text)
        full_text = "\n".join(paragraphs).strip()
        return [{"pageNumber": 1, "text": full_text}] if full_text else []

    if normalized_type == "txt":
        text = path.read_text(encoding="utf-8", errors="replace").strip()
        return [{"pageNumber": 1, "text": text}] if text else []

    raise ValueError(f"Unsupported file type: {file_type}")
