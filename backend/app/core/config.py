"""
config.py
---------
Centralises all environment-based configuration.
Using pydantic-settings means every setting is type-validated at startup —
if DATABASE_URL is missing, the app crashes immediately with a clear message
instead of mysteriously failing later.
"""

from pydantic_settings import BaseSettings
from pydantic import field_validator
from typing import List
import os


class Settings(BaseSettings):
    # ── App ──────────────────────────────────────────────────
    APP_ENV: str = "development"
    APP_NAME: str = "Smart Invoice Generator"

    # ── JWT Auth ─────────────────────────────────────────────
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ── Database ─────────────────────────────────────────────
    DATABASE_URL: str = "sqlite:///./smart_invoice.db"

    # ── CORS ─────────────────────────────────────────────────
    # Stored as a comma-separated string in .env, parsed into a list here
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # ── PDF ──────────────────────────────────────────────────
    PDF_STORAGE_PATH: str = "./generated_pdfs"

    @property
    def cors_origins_list(self) -> List[str]:
        """Parse comma-separated CORS origins into a Python list."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",")]

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        # Allow extra fields so adding new .env vars doesn't crash old code
        extra = "ignore"


# Single shared instance — import this everywhere instead of re-reading .env
settings = Settings()

# Ensure PDF storage directory exists at startup
os.makedirs(settings.PDF_STORAGE_PATH, exist_ok=True)