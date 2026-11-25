from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / '.env', extra='ignore')
    app_env: Literal['development', 'production', 'test'] = 'development'
    database_url: SecretStr | None = None

    @model_validator(mode='after')
    def validate_database(self):
        if self.app_env == 'production' and self.database_url is None:
            raise ValueError('DATABASE_URL is required in production')
        if self.database_url:
            try:
                driver = make_url(self.database_url.get_secret_value()).drivername
            except Exception:
                raise ValueError('DATABASE_URL must be a valid PostgreSQL URL') from None
            if driver != 'postgresql+psycopg':
                raise ValueError('DATABASE_URL must use postgresql+psycopg')
        return self


@lru_cache
def get_settings():
    return Settings()
