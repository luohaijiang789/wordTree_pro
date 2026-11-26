"""Historical code may change; historical screenshot bytes may not."""
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

spec=importlib.util.spec_from_file_location('audit',Path(__file__).resolve().parents[2]/'scripts/audit_project.py')
audit=importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class PreviewReceipts(unittest.TestCase):
    def check(self,name):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            item=root/name
            item.parent.mkdir(parents=True,exist_ok=True)
            item.write_bytes(b'current changed bytes')
            receipt=root/'receipt.json'
            receipt.write_text(json.dumps({'historical':True,'source_commit':'123abcd','files':{name:hashlib.sha256(b'original').hexdigest()}}))
            with patch.object(audit,'ROOT',root),patch.object(audit.subprocess,'run',return_value=subprocess.CompletedProcess([],0,stdout=b'original')) as git:
                if name.startswith(('output/','data/','design/')):
                    with self.assertRaisesRegex(ValueError,'receipt mismatch'):
                        audit.verify_preview_receipt(receipt)
                    git.assert_not_called()
                else:
                    audit.verify_preview_receipt(receipt)
                    git.assert_called_once()

    def test_historical_source_uses_pinned_git_revision(self):
        self.check('apps/web/example.tsx')

    def test_changed_historical_artifacts_cannot_hide_behind_git(self):
        for name in ('output/old/preview.png','data/editorial/old.json','design/old/scene.svg'):
            with self.subTest(name=name):self.check(name)


if __name__=='__main__':unittest.main()
