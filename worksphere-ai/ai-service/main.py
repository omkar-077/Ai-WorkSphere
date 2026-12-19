"""Entry point for the WorkSphere AI Python FastAPI RAG microservice."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routes.rag_routes import router as rag_router

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Internal RAG microservice for WorkSphere AI document ingestion and grounded Q&A.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type", "X-Internal-API-Key"],
)

app.include_router(rag_router)


@app.get("/health")
def health_check():
    """Return service health and active provider configuration (without secrets)."""
    return {
        "status": "ok",
        "service": "worksphere-ai-rag",
        "environment": settings.environment,
        "provider": settings.llm_provider,
        "atlasVectorSearch": settings.use_atlas_vector_search,
        "apiKeyConfigured": bool(
            settings.google_api_key if settings.llm_provider == "gemini" else settings.openai_api_key
        ),
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host=settings.host, port=settings.port, reload=settings.environment == "development")
