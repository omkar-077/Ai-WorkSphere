from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.services.rag_service import ingest_document, answer_query
from app.vector_store.mongo_store import delete_document_chunks
from app.utils.security import verify_internal_api_key

router = APIRouter(prefix="/rag", tags=["RAG"], dependencies=[Depends(verify_internal_api_key)])


class IngestRequest(BaseModel):
    documentId: str
    documentTitle: str
    filePath: str
    fileType: str
    accessScope: str
    departmentId: Optional[str] = None
    category: str = ""


class QueryRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2500)
    userId: str
    userName: str
    role: str
    departmentId: Optional[str] = None
    jobTitle: str = ""
    chatHistory: List[Dict[str, str]] = Field(default_factory=list)
    personalTasks: List[Dict[str, Any]] = Field(default_factory=list)
    personalSubmissions: List[Dict[str, Any]] = Field(default_factory=list)


@router.post("/ingest")
def ingest_endpoint(payload: IngestRequest):
    try:
        result = ingest_document(
            document_id=payload.documentId,
            document_title=payload.documentTitle,
            file_path=payload.filePath,
            file_type=payload.fileType,
            access_scope=payload.accessScope,
            department_id=payload.departmentId,
            category=payload.category,
        )
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Ingestion error: {exc}") from exc


@router.delete("/documents/{document_id}")
def delete_document_vectors(document_id: str):
    deleted = delete_document_chunks(document_id)
    return {"documentId": document_id, "deletedChunks": deleted}


@router.post("/query")
def query_endpoint(payload: QueryRequest):
    if payload.role not in {"hr_admin", "manager", "employee"}:
        raise HTTPException(status_code=400, detail="Invalid role specified.")
    try:
        return answer_query(
            query=payload.query,
            user_name=payload.userName,
            role=payload.role,
            department_id=payload.departmentId,
            job_title=payload.jobTitle,
            chat_history=payload.chatHistory,
            personal_tasks=payload.personalTasks,
            personal_submissions=payload.personalSubmissions,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"RAG query failed: {exc}") from exc
