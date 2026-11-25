"""Real PostgreSQL fixture: disposable DB, no application migrations/data changes."""
import os
import subprocess
from uuid import uuid4

import pytest
from sqlalchemy.engine import make_url

from app.config import ROOT, Settings
from app.database import PostgresDatabase
from app.content.editorial import apply_editorial, load_bundle
from app.content.importer import apply_import, prepare_import


@pytest.fixture(scope='session')
def import_plan():
    return prepare_import(ROOT)


@pytest.fixture(scope='session')
def bundle():
    return load_bundle(ROOT / 'data/editorial/starter-v1.json')


@pytest.fixture(scope='session')
def catalog_db(import_plan, bundle):
    url = make_url(Settings().database_url.get_secret_value())
    name = 'wordtree_test_' + uuid4().hex[:12]
    subprocess.run(['sudo', '-n', '-u', 'postgres', 'createdb', '--owner', url.username, name], check=True)
    test_url = url.set(database=name).render_as_string(hide_password=False)
    database = None
    try:
        result = subprocess.run([str(ROOT / '.venv/bin/python'), '-m', 'alembic', '-c', 'services/api/alembic.ini', 'upgrade', 'head'],
            cwd=ROOT, env={**os.environ, 'DATABASE_URL': test_url, 'APP_ENV': 'test'}, capture_output=True)
        if result.returncode:
            raise RuntimeError('Disposable test migration failed; connection details withheld')
        database = PostgresDatabase(Settings(app_env='test', database_url=test_url))
        with database.engine.begin() as connection:
            apply_import(connection, import_plan)
            apply_editorial(connection, bundle)
        yield database
    finally:
        if database:
            database.close()
        subprocess.run(['sudo', '-n', '-u', 'postgres', 'dropdb', name], check=True)
