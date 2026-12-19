from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(Path(__file__).resolve().parent.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "WorkSphere AI RAG Service"
    host: str = "127.0.0.1"
    port: int = 8000
    environment: str = "development"

    mongodb_uri: str = "mongodb://127.0.0.1:27017/worksphere_ai"
    mongodb_db_name: str = "worksphere_ai"

    use_atlas_vector_search: bool = False
    vector_index_name: str = "vector_index"

    internal_api_key: str = "dev-internal-service-key"

    llm_provider: str = "gemini"

    google_api_key: str = ""
    gemini_chat_model: str = "gemini-3.5-flash-lite"
    gemini_embedding_model: str = "models/gemini-embedding-001"

    openai_api_key: str = ""
    openai_chat_model: str = "gpt-4o-mini"
    openai_embedding_model: str = "text-embedding-3-small"

    chunk_size: int = 900
    chunk_overlap: int = 150
    top_k_chunks: int = 6
    min_similarity_score: float = 0.25
    upload_dir: str = "../uploads"

    @property
    def resolved_upload_dir(self) -> Path:
        base = Path(__file__).resolve().parent.parent
        return (base / self.upload_dir).resolve()


settings = Settings()
