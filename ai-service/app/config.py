from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration for the FastAPI AIOps microservice."""

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    qdrant_url: str = "http://localhost:6333"
    qdrant_path: str = ""
    qdrant_api_key: str = ""
    qdrant_collection: str = "observability_knowledge"
    hf_embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    hf_token: str = ""
    chunk_size: int = 800
    chunk_overlap: int = 120
    port: int = 8000

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
