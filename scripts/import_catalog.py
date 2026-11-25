"""Offline PostgreSQL catalog import and original editorial drafts in one transaction."""
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'services/api'))
from app.config import Settings
from app.database import PostgresDatabase
from app.content.importer import prepare_import, apply_import, file_hash
from app.content.editorial import load_bundle, apply_editorial


def main():
    plan = prepare_import(ROOT)
    bundle = load_bundle(ROOT / 'data/editorial/starter-v1.json')
    database = PostgresDatabase(Settings())
    try:
        state = database.check()
        if not state.connected or not state.migrated:
            raise SystemExit('Database must be connected and migrated before importing.')
        with database.engine.begin() as connection:
            report = apply_import(connection, plan)
            editorial = apply_editorial(connection, bundle)
            editorial['source_sha256'] = file_hash(ROOT / 'data/editorial/starter-v1.json')
        result = dict(raw_catalog=report, editorial=editorial)
        out = ROOT / 'output/phase-03'
        out.mkdir(parents=True, exist_ok=True)
        (out / 'data-quality.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
        print(json.dumps({'import_id': plan['run_id'], 'collection_lexemes': report['collection_lexemes'], 'editorial': editorial}, ensure_ascii=False))
    finally:
        database.close()


if __name__ == '__main__':
    main()
