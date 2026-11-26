"""Read-only audit of the current design baseline and local source provenance.

No network requests, downloads, source modifications or Git staging are performed.
This complements, rather than replaces, future production and browser tests.
"""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote
import ast
import hashlib
import json
import re
import shutil
import sqlite3
import subprocess
import tempfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BOARD = ROOT / 'design/step-01'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        while block := stream.read(1024 * 1024):
            h.update(block)
    return h.hexdigest()


def git_files():
    result = subprocess.run(['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'],
                            cwd=ROOT, check=True, capture_output=True)
    return sorted({ROOT / name.decode('utf-8') for name in result.stdout.split(b'\0') if name})


class BoardHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.anchors, self.links, self.scripts = set(), [], []
        self.in_script = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.in_script = self.in_script or tag == 'script'
        if 'id' in attrs:
            self.anchors.add(attrs['id'])
        self.links.extend(attrs[k] for k in ('src', 'href') if attrs.get(k))

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_script = False

    def handle_data(self, value):
        if self.in_script:
            self.scripts.append(value)


def main():
    files = git_files()
    require(files, 'No project files found')
    secret_patterns = {
        'private key': rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
        'GitHub token': rb'(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})',
        'AWS access key': rb'AKIA[A-Z0-9]{16}',
        'API secret': rb'\bsk-(?:proj-)?[A-Za-z0-9_-]{40,}',
    }
    for path in files:
        relative = path.relative_to(ROOT).as_posix()
        require(path.is_file(), f'Missing or unsupported tracked path: {relative}')
        require(not relative.startswith(('data/raw/', 'data/processed/', '.playwright-cli/')),
                f'Cache or source data must not be versioned: {relative}')
        require(path.stat().st_size < 5 * 1024 * 1024, f'Individual file exceeds audit size limit: {relative}')
        if path.name == '.env' or path.name.startswith('.env.'):
            require(path.name in ('.env.example', '.env.sample'), f'Environment file in commit scope: {relative}')
        require(path.name not in ('id_rsa', 'id_ed25519'), f'Credential file in commit scope: {relative}')
        if path.suffix != '.png':
            data = path.read_bytes()
            for name, pattern in secret_patterns.items():
                require(re.search(pattern, data) is None, f'Possible {name} in {relative}; value redacted')
    print(f'PASS: {len(files)} candidate files; size/ignore rules and selected secret patterns')

    docs = [p for p in files if p.suffix == '.md']
    for path in docs:
        for match in re.finditer(r'\]\(([^)]+)\)', path.read_text(encoding='utf-8')):
            target = match[1].split('#')[0]
            if target and not re.match(r'^[a-zA-Z]+:', target):
                require((path.parent / unquote(target)).exists(), f'Broken link in {path.relative_to(ROOT)}: {target}')
    print(f'PASS: local links in {len(docs)} Markdown documents')

    manifest = json.loads((BOARD / 'manifest.json').read_text())
    screens = manifest['screens']
    graphics = [*screens, manifest['templates'], manifest['relations'], manifest['flow']]
    require(len(screens) == 15 and len(graphics) == 18, 'Unexpected design artboard count')
    require(len({x['id'] for x in graphics}) == len(graphics), 'Duplicate design graphic IDs')
    ns = '{http://www.w3.org/2000/svg}'
    for item in graphics:
        svg = ET.parse(BOARD / item['file']).getroot()
        require(svg.find(ns + 'title') is not None and svg.find(ns + 'desc') is not None,
                f'Missing graphic description: {item["id"]}')
        require(int(svg.attrib['width']) == item['width'] and int(svg.attrib['height']) == item['height'],
                f'Wrong artboard dimensions: {item["id"]}')
    ids = re.findall(r'^\| ((?:F|U|N|B)\d+) \|', (ROOT / 'docs/feature-matrix.md').read_text(), re.M)
    require(len(ids) == len(set(ids)) == 44, 'Expected 44 unique feature IDs')
    browser = json.loads((BOARD / 'browser-check.json').read_text())
    require(browser['svgCount'] == len(graphics) and not browser['overflow'] and not browser['smallText'],
            'Recorded design browser audit failed or counts disagree')
    require(len(browser['screenSwitches']) == 7 and browser['detailToggle'], 'Incomplete recorded navigation audit')
    require(all(x['scrollWidth'] <= x['width'] for x in browser['boardWidths']), 'Recorded board overflow')
    print('PASS: 15 screen artboards, 3 diagrams, 44 feature IDs and recorded browser results')

    page = BoardHTML()
    page.feed((BOARD / 'index.html').read_text())
    for target in page.links:
        if target.startswith('#'):
            require(target[1:] in page.anchors, f'Broken board anchor: {target}')
        elif not re.match(r'^[a-zA-Z]+:', target):
            require((BOARD / unquote(target)).exists(), f'Broken board asset: {target}')
    require(shutil.which('node') is not None, 'Node is required for JavaScript syntax checks')
    with tempfile.TemporaryDirectory(prefix='wordtree-audit-') as temporary:
        script = Path(temporary) / 'review-board.js'
        script.write_text('\n'.join(page.scripts))
        for path in [script, *[ROOT / 'prototypes/early' / p for p in ('app.js', 'data.js')]]:
            subprocess.run(['node', '--check', str(path)], check=True, capture_output=True)
    for path in [p for p in files if p.suffix == '.py']:
        ast.parse(path.read_text(), filename=str(path))
    print('PASS: board assets/anchors, JavaScript syntax and Python syntax')

    receipt = json.loads((BOARD / 'source-hashes.json').read_text())
    for name, expected in receipt['files'].items():
        path = ROOT / name
        require(path.is_file() and digest(path) == expected, f'Source receipt mismatch: {name}')
    print(f'PASS: {len(receipt["files"])} source receipt checksums')

    lock = json.loads((ROOT / 'data/sources.lock.json').read_text())
    for source in lock['sources']:
        for field in ('download', 'license_file'):
            item = source[field]
            path = ROOT / item['path']
            if not path.exists() and field == 'download':
                print(f'SKIP: optional local raw snapshot absent: {source["id"]}')
                continue
            require(path.is_file() and digest(path) == item['sha256'], f'Source checksum mismatch: {source["id"]}/{field}')
        license_text = (ROOT / source['license_file']['path']).read_text()
        require(license_text.startswith('MIT License') and 'Permission is hereby granted' in license_text,
                f'Missing expected MIT license: {source["id"]}')
    catalog = json.loads((ROOT / 'data/catalog.json').read_text())
    for course, count in catalog['counts'].items():
        path = ROOT / catalog['files'][course]
        if not path.exists():
            print(f'SKIP: optional generated collection absent: {course}')
            continue
        words = json.loads(path.read_text())
        require(len(words) == len({word['id'] for word in words}) == count, f'Count/ID mismatch: {course}')
        require(all(word['source_id'] and word['review_status'] == 'imported' for word in words),
                f'Missing provenance/review status: {course}')
    database = ROOT / 'data/processed/vocabulary.sqlite3'
    if database.exists():
        with sqlite3.connect(database.as_uri() + '?mode=ro', uri=True) as connection:
            require(connection.execute('PRAGMA integrity_check').fetchone()[0] == 'ok', 'SQLite integrity check failed')
            actual = dict(connection.execute('SELECT course,count(*) FROM entries GROUP BY course'))
            require(actual == catalog['counts'], 'SQLite and catalog counts disagree')
    print('PASS: licenses, cached source provenance and available local collection/database checks')
    preview_receipt = json.loads((ROOT / 'output/phase-03/editorial-preview.manifest.json').read_text())
    require(digest(ROOT / preview_receipt['source']) == preview_receipt['source_sha256'], 'Editorial source receipt mismatch')
    require(digest(ROOT / 'scripts/render_editorial.py') == preview_receipt['renderer_sha256'], 'Editorial renderer receipt mismatch')
    require(digest(ROOT / 'output/phase-03/editorial-preview.html') == preview_receipt['html_sha256'], 'Editorial HTML receipt mismatch')
    bundle = json.loads((ROOT / preview_receipt['source']).read_text())
    report = json.loads((ROOT / 'output/phase-03/data-quality.json').read_text())
    require(report['editorial']['source_sha256'] == preview_receipt['source_sha256'], 'Database import report and editorial preview source differ')
    require(bundle['review_status'] == report['editorial']['status'] == 'draft' and report['editorial']['published'] == 0,
            'Editorial drafts must not be represented as published lessons')
    require(len(bundle['groups']) == report['editorial']['groups'] == 3, 'Editorial group count mismatch')
    require(sum(len(g['senses']) for g in bundle['groups']) == report['editorial']['sense_revisions'], 'Editorial sense count mismatch')
    for source in report['raw_catalog']['sources']:
        if source['repository'].startswith('local:'):
            require(digest(ROOT / source['repository'][6:]) == source['checksum'], 'Project CS source checksum mismatch')
    print('PASS: historical phase-03 editorial source/renderer/HTML receipts, CS source checksum and draft/report boundaries')
    learning_path = ROOT / 'data/editorial/learning-v1.json'
    learning = json.loads(learning_path.read_text())
    review = json.loads((ROOT / 'data/editorial/learning-v1.review.json').read_text())
    published = json.loads((ROOT / 'output/content-first-01/publication.json').read_text())
    require(digest(learning_path) == review['bundle_sha256'] == published['bundle_sha256'], 'Learning source/review/release hash mismatch')
    keys = sorted(f"{g['collection_id']}/{g['slug']}/v{g['version']}" for g in learning['groups'])
    require(keys == sorted(review['group_keys']), 'Source-check group scope mismatch')
    require(review['method'] == published['review_method'] == 'project-source-check', 'Learning review method must be explicit')
    require(published['status'] == 'published' and published['groups'] == len(keys) == 11, 'Unexpected starter release group count')
    require(sum(len(g['senses']) for g in learning['groups']) == published['entries'] == 89, 'Learning entry count mismatch')
    references = set()
    for group in learning['groups']:
        references.update(url for word in group['senses'] for url in word['evidence'])
        references.update(group['diagram'].get('origin', {}).get('evidence', []))
        notes = group['diagram']['teaching']
        require(set(notes) == {w['word'].lower() for w in group['senses']}, 'Missing teaching notes')
        for word, note in notes.items():
            references.update(note.get('origin_evidence', []))
            require(note['phonetic'] and ''.join(note['syllables']).lower() == word, 'Missing phonetic or invalid syllable spelling')
            require(not note.get('origin_note') or note.get('origin_evidence'), 'Origin claim lacks evidence')
    require(references <= set(review['source_urls']), 'Learning review source index is incomplete')
    license_text = (ROOT / 'data/licenses/mermaid-MIT.txt').read_text()
    require('Permission is hereby granted' in license_text and 'Knut Sveidqvist' in license_text, 'Missing Mermaid license')
    proof = json.loads((ROOT / 'output/content-first-01/preview-manifest.json').read_text())
    for name, expected in proof['files'].items():
        actual = digest(ROOT / name)
        if actual != expected and proof.get('historical'):
            blob = subprocess.run(['git', 'show', f"{proof['source_commit']}:{name}"], cwd=ROOT, capture_output=True, check=True).stdout
            actual = hashlib.sha256(blob).hexdigest()
        require(actual == expected, f'Historical learning preview receipt mismatch: {name}')
    current = json.loads((ROOT / 'output/phase-05-01/preview-manifest.json').read_text())
    for name, expected in current['files'].items():
        actual = digest(ROOT / name)
        if actual != expected and current.get('historical'):
            blob = subprocess.run(['git', 'show', f"{current['source_commit']}:{name}"], cwd=ROOT, capture_output=True, check=True).stdout
            actual = hashlib.sha256(blob).hexdigest()
        require(actual == expected, f'Layered learning preview receipt mismatch: {name}')
    updated = json.loads((ROOT / 'data/editorial/learning-v2.review.json').read_text())
    release = json.loads((ROOT / 'output/phase-05-01/publication.json').read_text())
    require(digest(ROOT / 'data/editorial/learning-v2.json') == updated['bundle_sha256'] == release['bundle_sha256'], 'Layered learning source/review/release mismatch')
    print('PASS: historical starter and current layered-learning receipts, explicit review scope and Mermaid license')
    kitchen = json.loads((ROOT / 'output/phase-05-02a/source-manifest.json').read_text())
    require(kitchen['status'] == 'draft' and kitchen['published'] is False and kitchen.get('browser_checked') is True,
            'Kitchen review manuscript must remain a checked, unpublished draft')
    for name, expected in kitchen['files'].items():
        require(digest(ROOT / name) == expected, f'Kitchen draft preview receipt mismatch: {name}')
    print('PASS: unpublished kitchen manuscript, original SVG, local preview and current browser receipt')
    latest = json.loads((ROOT / 'output/phase-05-02b/preview-manifest.json').read_text())
    for name, expected in latest['files'].items():
        require(digest(ROOT / name) == expected, f'Current kitchen learning receipt mismatch: {name}')
    approved = json.loads((ROOT / 'data/editorial/learning-v3.review.json').read_text())
    live = json.loads((ROOT / 'output/phase-05-02b/publication.json').read_text())
    source = json.loads((ROOT / 'data/editorial/learning-v3.json').read_text())
    require(digest(ROOT / 'data/editorial/learning-v3.json') == approved['bundle_sha256'] == live['bundle_sha256'], 'Kitchen source/review/publication mismatch')
    require(live['groups'] == len(source['groups']) == 12 and live['entries'] == sum(len(g['senses']) for g in source['groups']) == 99, 'Kitchen release counts mismatch')
    require(sorted(approved['group_keys']) == sorted(f"{g['collection_id']}/{g['slug']}/v{g['version']}" for g in source['groups']), 'Kitchen review scope mismatch')
    print('PASS: 12 published topics / 99 entries, kitchen versioned source and current production preview receipt')
    print('Audit complete. Secret-pattern checks are limited; browser results above are recorded evidence, not a new browser run.')


if __name__ == '__main__':
    main()
