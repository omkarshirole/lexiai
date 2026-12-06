from pathlib import Path
from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    ENV: str = "development"

    GEMINI_API_KEYS: str = Field("", alias="GEMINI_API_KEYS")
    GEMINI_API_KEY: str = Field("", alias="GEMINI_API_KEY")
    PINECONE_API_KEY: str = Field("", alias="PINECONE_API_KEY")
    PINECONE_INDEX_NAME: str = Field("", alias="PINECONE_INDEX_NAME")
    PUBLIC_PINECONE_NAMESPACE: str = Field("", alias="PUBLIC_PINECONE_NAMESPACE")

    LLM_MODEL: str = Field("gemini-3.5-flash-lite", alias="GEMINI_MODEL")

    @property
    def GEMINI_KEY_LIST(self) -> List[str]:
        keys = self.GEMINI_API_KEYS or self.GEMINI_API_KEY
        if not keys:
            return []
        return [key.strip() for key in keys.split(",") if key.strip()]

    model_config = SettingsConfigDict(
        env_file=[str(_BACKEND_ENV), ".env"],
        env_prefix="",
        populate_by_name=True,
        extra="ignore",
    )


settings = Settings()
