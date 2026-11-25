"""Create a fresh local development/production database without exposing credentials.

Requires an installed/running PostgreSQL cluster and local sudo postgres access.
Never overwrites existing .env, roles, databases or user records.
"""
from pathlib import Path
import os
import secrets
import subprocess

from psycopg import sql

ROOT = Path(__file__).resolve().parents[1]


def psql(statement):
    return subprocess.run(['sudo', '-n', '-u', 'postgres', 'psql', '-X', '-v', 'ON_ERROR_STOP=1', '-tAc', statement],
                          check=True, text=True, capture_output=True).stdout.strip()


def main():
    env = ROOT / '.env'
    if env.exists():
        print('Existing .env retained. No database changes made.')
        return
    if psql("SELECT 1 FROM pg_roles WHERE rolname='wordtree_app'") or psql("SELECT 1 FROM pg_database WHERE datname='wordtree'"):
        raise SystemExit('Existing WordTree role/database found. Configure .env manually; nothing overwritten.')
    password = secrets.token_hex(24)
    statement = sql.SQL('CREATE ROLE {} LOGIN PASSWORD {}').format(sql.Identifier('wordtree_app'), sql.Literal(password)).as_string()
    # Use stdin, not argv, so the generated password is absent from process listings.
    created = subprocess.run(['sudo', '-n', '-u', 'postgres', 'psql', '-X', '-v', 'ON_ERROR_STOP=1'],
                             input=statement, text=True, capture_output=True)
    if created.returncode:
        raise SystemExit('Role creation failed; credentials were not logged.')
    psql('CREATE DATABASE wordtree OWNER wordtree_app')
    content = f'APP_ENV=production\nDATABASE_URL=postgresql+psycopg://wordtree_app:{password}@127.0.0.1:5432/wordtree\nINTERNAL_API_URL=http://127.0.0.1:8100\nWEB_HOST=0.0.0.0\nWEB_PORT=3000\nAPI_HOST=127.0.0.1\nAPI_PORT=8100\n'
    descriptor = os.open(env, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, 'w') as stream:
        stream.write(content)
    print('Local database created. Private configuration saved with mode 600.')


if __name__ == '__main__':
    main()
