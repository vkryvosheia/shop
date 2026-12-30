from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolved from this file, so backend/.env and backend/media are found no
# matter which directory a command is started from.
BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    """Application settings, read from environment variables and backend/.env.

    Environment variables take precedence over values in the .env file.
    Names are case-insensitive: DATABASE_URL sets `database_url`.
    """

    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore")

    app_name: str = "Shop API"
    database_url: str
    # Only used by the test suite (see tests/conftest.py).
    test_database_url: str | None = None
    # Where uploaded files are stored. Served at /api/media/.
    media_dir: Path = BACKEND_DIR / "media"
    # Log every SQL statement. Handy for debugging, noisy otherwise.
    sql_echo: bool = False


@lru_cache
def get_settings() -> Settings:
    return Settings()
