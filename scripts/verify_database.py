"""Exercise migrations/probes on a disposable database, never the application DB."""
import os
from pathlib import Path
import subprocess
import sys
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'services/api'))
from app.config import Settings
from app.database import DatabaseState, PostgresDatabase
from sqlalchemy.engine import make_url


def main():
    settings = Settings()
    url = make_url(settings.database_url.get_secret_value())
    name = 'wordtree_verify_' + uuid4().hex[:12]
    subprocess.run(['sudo', '-n', '-u', 'postgres', 'createdb', '--owner', url.username, name], check=True)
    test_url = url.set(database=name).render_as_string(hide_password=False)
    environment = {**os.environ, 'DATABASE_URL': test_url, 'APP_ENV': 'test'}
    database = PostgresDatabase(Settings(app_env='test', database_url=test_url))
    try:
        assert database.check() == DatabaseState(True, False), 'Fresh database should require migration'
        for action, target, expected in [('upgrade', 'head', True), ('downgrade', 'base', False), ('upgrade', 'head', True)]:
            result = subprocess.run([str(ROOT / '.venv/bin/python'), '-m', 'alembic', '-c', 'services/api/alembic.ini', action, target], cwd=ROOT, env=environment, capture_output=True)
            if result.returncode:
                raise RuntimeError('Disposable migration failed; database credentials withheld')
            assert database.check() == DatabaseState(True, expected), f'Unexpected readiness after {action}'
        print('PASS: real PostgreSQL fresh/upgrade/downgrade/upgrade readiness; application database unchanged.')
    finally:
        database.close()
        subprocess.run(['sudo', '-n', '-u', 'postgres', 'dropdb', name], check=True)


if __name__ == '__main__':
    main()
