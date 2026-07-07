"""Application configuration."""
from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="DT_", env_file=".env", extra="ignore")

    app_name: str = "AI Digital Twin for Factories"
    version: str = "1.0.0"

    # Auth
    secret_key: str = "change-me-in-production-super-secret-key"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24

    # Database
    database_url: str = "sqlite:///./digital_twin.db"

    # Telemetry simulator
    telemetry_interval_seconds: float = 2.0

    # CORS
    cors_origins: list[str] = ["*"]


settings = Settings()
