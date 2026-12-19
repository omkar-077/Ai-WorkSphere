from fastapi import Header, HTTPException, status
from app.config import settings


def verify_internal_api_key(x_internal_api_key: str = Header(default="")):
    """Ensure only the trusted Express backend can call internal RAG endpoints."""
    if not settings.internal_api_key or x_internal_api_key != settings.internal_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing internal service API key.",
        )
