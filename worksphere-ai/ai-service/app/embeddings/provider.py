from functools import lru_cache
from app.config import settings


@lru_cache(maxsize=1)
def get_embedding_model():
    """Return configured LangChain embeddings client (Gemini or OpenAI)."""
    provider = settings.llm_provider.lower().strip()

    if provider == "gemini":
        if not settings.google_api_key:
            raise ValueError("GOOGLE_API_KEY is not configured in ai-service/.env.")
        from langchain_google_genai import GoogleGenerativeAIEmbeddings

        return GoogleGenerativeAIEmbeddings(
            model=settings.gemini_embedding_model,
            google_api_key=settings.google_api_key,
        )

    if provider == "openai":
        if not settings.openai_api_key:
            raise ValueError("OPENAI_API_KEY is not configured in ai-service/.env.")
        from langchain_openai import OpenAIEmbeddings

        return OpenAIEmbeddings(
            model=settings.openai_embedding_model,
            openai_api_key=settings.openai_api_key,
        )

    raise ValueError(f"Unsupported LLM_PROVIDER: {settings.llm_provider}. Use 'gemini' or 'openai'.")


@lru_cache(maxsize=1)
def get_chat_model():
    """Return configured LangChain chat model (Gemini or OpenAI) with low hallucination temperature."""
    provider = settings.llm_provider.lower().strip()

    if provider == "gemini":
        if not settings.google_api_key:
            raise ValueError("GOOGLE_API_KEY is not configured in ai-service/.env.")
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(
            model=settings.gemini_chat_model,
            google_api_key=settings.google_api_key,
        )

    if provider == "openai":
        if not settings.openai_api_key:
            raise ValueError("OPENAI_API_KEY is not configured in ai-service/.env.")
        from langchain_openai import ChatOpenAI

        return ChatOpenAI(
            model=settings.openai_chat_model,
            openai_api_key=settings.openai_api_key,
            temperature=0.1,
        )

    raise ValueError(f"Unsupported LLM_PROVIDER: {settings.llm_provider}. Use 'gemini' or 'openai'.")
