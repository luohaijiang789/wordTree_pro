"""Publish ONLY the explicitly source-checked starter file, never raw imports."""
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'services/api'))
from app.config import Settings
from app.database import PostgresDatabase
from app.content.learning import publish_starter


def main():
    database = PostgresDatabase(Settings())
    try:
        if not database.check().migrated:
            raise SystemExit('Apply database migrations before publication.')
        with database.engine.begin() as connection:
            report = publish_starter(connection, ROOT / 'data/editorial/learning-v1.json', ROOT / 'data/editorial/learning-v1.review.json')
        out = ROOT / 'output/content-first-01'
        out.mkdir(parents=True, exist_ok=True)
        (out / 'publication.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
        print(json.dumps(report, ensure_ascii=False))
    finally:
        database.close()


if __name__ == '__main__':
    main()
