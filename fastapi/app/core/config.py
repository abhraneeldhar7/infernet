from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """values come from env or from the .env file next to this package"""

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    NEONDB_DATABASE_URL: str
    CLERK_SECRET_KEY: str
    CLERK_JWT_KEY: str | None = None
    CLERK_AUTHORIZED_PARTIES: str = "http://localhost:3000"
    CLERK_WEBHOOK_SECRET: str
    APP_ENCRYPTION_KEY: str
    CARD_KEY_SECRET: str
    CORS_ORIGINS: list[str] = ["http://localhost:3000"]
    PRICE_SYNC_SECRET: str

    NEONDB_S3_ENDPOINT_URL: str
    NEONDB_S3_ACCESS_KEY_ID: str
    NEONDB_S3_SECRET_ACCESS_KEY: str
    NEONDB_S3_REGION: str
    NEONDB_S3_BUCKET_NAME: str

    REDIS_URL: str
    REDIS_KEY_PREFIX: str = "infernet:"


@lru_cache
def get_settings() -> Settings:
    return Settings()
