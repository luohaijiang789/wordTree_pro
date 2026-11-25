from alembic import context
from sqlalchemy import create_engine, pool

from app.config import get_settings
from app.database import Base
from app.content import models  # register content metadata for autogeneration

settings = get_settings()
if settings.database_url is None:
    raise RuntimeError('Set DATABASE_URL before running migrations')
url = settings.database_url.get_secret_value()

if context.is_offline_mode():
    context.configure(url=url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = create_engine(url, poolclass=pool.NullPool, hide_parameters=True)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()
