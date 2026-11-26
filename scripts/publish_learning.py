"""Publish exact reviewed packages atomically; --dry-run never connects to a database."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'services/api'))
from app.config import Settings
from app.database import PostgresDatabase
from app.content.packages import package_paths, check_packages, publish_packages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bundle', type=Path, action='append')
    parser.add_argument('--review', type=Path, action='append')
    parser.add_argument('--directory', type=Path)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    bundles = args.bundle
    if not bundles and not args.directory:
        bundles = [ROOT / 'data/editorial/learning-v9.json']
    try:
        paths = package_paths(bundles, args.review, args.directory)
        preflight = check_packages(paths)
    except (ValueError, OSError) as error:
        parser.error(str(error))
    if args.dry_run:
        print(json.dumps({'status':'validated-not-published', 'packages':preflight}, ensure_ascii=False, indent=2))
        return
    database = PostgresDatabase(Settings())
    try:
        if not database.check().migrated:
            raise SystemExit('Apply database migrations before publication.')
        with database.engine.begin() as connection:
            reports = publish_packages(connection, paths)
        report = reports[0] if len(reports) == 1 else dict(status="published", packages=reports, groups=sum(r["groups"] for r in reports), entries=sum(r["entries"] for r in reports))
        # Publication changes the small content tables; refresh planner statistics.
        with database.engine.begin() as connection:
            for table in ('learning_groups', 'content_releases', 'release_groups', 'group_members', 'sense_revisions', 'diagram_documents'):
                connection.exec_driver_sql('ANALYZE ' + table)
        out = args.output or ROOT / ".runtime/publications" / datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
        out.mkdir(parents=True, exist_ok=True)
        (out / 'publication.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
        print(json.dumps(report, ensure_ascii=False))
    finally:
        database.close()


if __name__ == '__main__':
    main()
