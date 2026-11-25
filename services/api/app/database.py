from dataclasses import dataclass
from contextlib import ExitStack
from typing import Protocol

from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import String

from app.config import ROOT, Settings


class Base(DeclarativeBase):
    pass


class ServiceMetadata(Base):
    """Foundation metadata only. Vocabulary/domain tables arrive in stage three."""
    __tablename__ = 'service_metadata'
    key: Mapped[str] = mapped_column(String(80), primary_key=True)
    value: Mapped[str] = mapped_column(String(200))


@dataclass(frozen=True)
class DatabaseState:
    connected: bool
    migrated: bool


class DatabaseProbe(Protocol):
    def check(self) -> DatabaseState: ...
    def close(self) -> None: ...


class PostgresDatabase:
    def __init__(self, settings: Settings):
        self.head = ScriptDirectory(str(ROOT / 'services/api/migrations')).get_current_head()
        self.engine = create_engine(
            settings.database_url.get_secret_value(),
            pool_pre_ping=True, pool_size=3, max_overflow=2, pool_timeout=3,
            hide_parameters=True,
            connect_args={'connect_timeout': 3, 'options': '-c statement_timeout=3000'},
        ) if settings.database_url else None

    def check(self) -> DatabaseState:
        if self.engine is None:
            return DatabaseState(False, False)
        try:
            with self.engine.connect() as connection:
                connection.execute(text('SELECT 1'))
                exists = connection.scalar(text("SELECT to_regclass('public.alembic_version')"))
                if not exists:
                    return DatabaseState(True, False)
                revisions = set(connection.scalars(text('SELECT version_num FROM alembic_version')))
                return DatabaseState(True, revisions == {self.head})
        except SQLAlchemyError:
            return DatabaseState(False, False)

    def close(self):
        if self.engine is not None:
            self.engine.dispose()

    def prime(self) -> bool:
        """Open the bounded pool before accepting traffic, not on a first visit.

        Failure still permits liveness; readiness continues reporting 503.
        No schema writes or imports happen here.
        """
        state = self.check()
        if not (state.connected and state.migrated):
            return False
        try:
            with ExitStack() as stack:
                connections = [stack.enter_context(self.engine.connect()) for _ in range(3)]
                for connection in connections:
                    connection.execute(text('SELECT 1'))
            return True
        except SQLAlchemyError:
            return False
