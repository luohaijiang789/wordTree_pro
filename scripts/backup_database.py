"""Private custom-format PostgreSQL backup; credentials stay out of argv/logs."""
from datetime import datetime, timezone
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'services/api'))
from app.config import Settings
from sqlalchemy.engine import make_url


def main():
    url = make_url(Settings().database_url.get_secret_value())
    folder = ROOT / '.runtime/backups'
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    target = folder / (datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ') + '.dump')
    descriptor = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    environment = {**os.environ, 'PGHOST': url.host, 'PGPORT': str(url.port or 5432),
                   'PGUSER': url.username, 'PGPASSWORD': url.password, 'PGDATABASE': url.database}
    with os.fdopen(descriptor, 'wb') as output:
        result = subprocess.run(['pg_dump', '--format=custom', '--no-owner', '--no-acl'], env=environment, stdout=output, stderr=subprocess.PIPE)
    if result.returncode:
        target.unlink(missing_ok=True)
        raise SystemExit('Database backup failed; connection details withheld.')
    print(f'Private backup created: .runtime/backups/{target.name}')


if __name__ == '__main__':
    main()
