"""Publish ONLY the explicitly source-checked starter file, never raw imports."""
import argparse
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'services/api'))
from app.config import Settings
from app.database import PostgresDatabase
from app.content.learning import publish_starter


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bundle', type=Path, default=ROOT / 'data/editorial/learning-v9.json')
    parser.add_argument('--review', type=Path, default=ROOT / 'data/editorial/learning-v9.review.json')
    parser.add_argument('--output', type=Path, default=ROOT / 'output/phase-05-07')
    args = parser.parse_args()
    database = PostgresDatabase(Settings())
    try:
        if not database.check().migrated:
            raise SystemExit('Apply database migrations before publication.')
        with database.engine.begin() as connection:
            report = publish_starter(connection, args.bundle, args.review)
        # Publication changes the small content tables; refresh planner statistics.
        with database.engine.begin() as connection:
            for table in ('learning_groups', 'content_releases', 'release_groups', 'group_members', 'sense_revisions', 'diagram_documents'):
                connection.exec_driver_sql('ANALYZE ' + table)
        out = args.output
        out.mkdir(parents=True, exist_ok=True)
        (out / 'publication.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
        print(json.dumps(report, ensure_ascii=False))
    finally:
        database.close()


if __name__ == '__main__':
    main()
