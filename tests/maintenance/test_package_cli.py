"""Package CLI boundaries: validation needs no working database, and selection is explicit."""
from pathlib import Path
import json
import os
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[2]


class PackageCliTests(unittest.TestCase):
    def run_cli(self, *args):
        return subprocess.run([str(ROOT / '.venv/bin/python'), str(ROOT / 'scripts/publish_learning.py'), *args],
            cwd=ROOT, env={**os.environ, 'APP_ENV':'test',
                'DATABASE_URL':'postgresql+psycopg://unused:unused@127.0.0.1:1/no_database'},
            text=True, capture_output=True, timeout=15)

    def test_dry_run_validates_without_a_database(self):
        result = self.run_cli('--dry-run')
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report['status'], 'validated-not-published')
        self.assertEqual(report['packages'][0]['groups'], 14)

    def test_duplicate_package_selection_is_rejected_before_publication(self):
        result = self.run_cli('--bundle','data/editorial/learning-v9.json',
            '--bundle','data/editorial/learning-v9.json','--dry-run')
        self.assertEqual(result.returncode, 2)
        self.assertIn('Duplicate package paths',result.stderr)


if __name__ == '__main__':
    unittest.main()
