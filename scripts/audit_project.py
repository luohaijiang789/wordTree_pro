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


def verify_preview_receipt(path):
    receipt = json.loads(path.read_text())
    for name, expected in receipt['files'].items():
        item = (ROOT / name).resolve()
        require(item.is_relative_to(ROOT), 'Preview receipt points outside the project')
        actual = digest(item) if item.is_file() else None
        # Historical CODE can move on. Historical screenshots, datasets and
        # design artifacts must still match their own recorded bytes on disk.
        source_can_change = (not name.startswith(('output/', 'data/', 'design/', 'apps/web/public/learning/scenes/'))
                             or name == 'design/step-01/source-hashes.json')
        if actual != expected and receipt.get('historical') and source_can_change:
            revision = receipt.get('source_commit', '')
            require(re.fullmatch(r'[a-f0-9]{7,40}', revision) is not None, 'Missing historical source revision')
            blob = subprocess.run(['git', 'show', f'{revision}:{name}'], cwd=ROOT, capture_output=True, check=True).stdout
            actual = hashlib.sha256(blob).hexdigest()
        require(actual == expected, f'Preview receipt mismatch: {name}')
    return receipt


def verify_learning_release(version, folder, report_name="publication.json", preview=True):
    source_path = ROOT / f'data/editorial/learning-{version}.json'
    source = json.loads(source_path.read_text())
    review = json.loads((ROOT / f'data/editorial/learning-{version}.review.json').read_text())
    report = json.loads((ROOT / 'output' / folder / report_name).read_text())
    require(digest(source_path) == review['bundle_sha256'] == report['bundle_sha256'], f'Learning source/review/publication mismatch: {version}')
    require(report['groups'] == len(source['groups']) and report['entries'] == sum(len(g['senses']) for g in source['groups']), f'Learning release count mismatch: {version}')
    require(sorted(review['group_keys']) == sorted(f"{g['collection_id']}/{g['slug']}/v{g['version']}" for g in source['groups']), f'Learning review scope mismatch: {version}')
    require(report['status'] == 'published' and review['method'] == report['review_method'] == 'project-source-check', f'Learning publication method mismatch: {version}')
    expected_checks = {'definitions', 'examples', 'morphology', 'origin_vs_mnemonic', 'visual_positions', 'provenance'}
    require(set(review.get('checks', {})) == expected_checks and all(value is True for value in review['checks'].values()), f'Incomplete learning review: {version}')
    urls = {url for group in source['groups'] for word in group['senses'] for url in word['evidence']}
    for group in source['groups']:
        urls.update(group['diagram'].get('origin', {}).get('evidence', []))
        for edge in group['diagram'].get('tree', {}).get('edges', []):
            urls.update(edge.get('evidence', []))
        for note in group['diagram'].get('teaching', {}).values():
            urls.update(note.get('origin_evidence', []))
    require(urls <= set(review['source_urls']), f'Incomplete learning source index: {version}')
    if preview:
        verify_preview_receipt(ROOT / 'output' / folder / 'preview-manifest.json')
    return report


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
    for version, folder in [('v1', 'content-first-01'), ('v2', 'phase-05-01'), ('v3', 'phase-05-02b'), ('v4', 'phase-05-03')]:
        current = verify_learning_release(version, folder)
    verify_learning_release('v5', 'phase-05-05', 'superseded-v5-publication.json', preview=False)
    verify_learning_release('v6', 'phase-05-05', 'superseded-v6-publication.json', preview=False)
    verify_learning_release('v7', 'phase-05-05')
    current = verify_learning_release('v8', 'phase-05-06')
    require(current['groups'] == 15 and current['entries'] == 131, 'Unexpected able rule-tree release counts')
    latest = json.loads((ROOT / 'data/editorial/learning-v8.json').read_text())
    previous = json.loads((ROOT / 'data/editorial/learning-v7.json').read_text())
    require([g for g in latest['groups'] if g['slug'] != 'able-family'] == [g for g in previous['groups'] if g['slug'] != 'able-family'], 'Changes outside the authorized able lesson')
    able = next(g for g in latest['groups'] if g['slug'] == 'able-family')
    require(able['diagram']['root_word'] == 'able' and not able['diagram'].get('clusters') and len(able['senses']) == 7 and len(able['diagram']['edges']) == 6, 'Able must remain an explained single-root tree')
    current = verify_learning_release('v9', 'phase-05-07')
    require(current['groups'] == 14 and current['entries'] == 131, 'Unexpected generic tree release counts')
    generic = json.loads((ROOT / 'data/editorial/learning-v9.json').read_text())
    roots = [g for g in generic['groups'] if g['diagram']['kind'] == 'branches']
    require(len(roots) == 5 and sum(len(g['senses']) for g in roots) == 60, 'Generic trees must preserve sixty existing root entries')
    require([g for g in generic['groups'] if g['diagram']['kind'] != 'branches'] == [g for g in latest['groups'] if g['diagram']['kind'] != 'branches'], 'Non-root content changed outside this stage')
    combined = next(g for g in roots if g['slug'] == 'able-family')
    require(len(combined['senses']) == 23 and combined['diagram']['aliases'] == ['able-suffix'], 'Able must have one combined learning entry')
    require(not any(g['slug'] == 'able-suffix' for g in roots), 'Duplicate able suffix entry')
    for group in roots:
        tree = group['diagram']['tree']
        require(not group['diagram']['edges'] and not group['diagram'].get('clusters') and not group['diagram'].get('root_word'), 'New trees must not mix legacy layout data')
        require(len(tree['edges']) == len(tree['nodes']) - 1 and all(e['explanation'] for e in tree['edges']), 'Incomplete generic tree')
    architecture = verify_preview_receipt(ROOT / 'output/phase-05-08a/preview-manifest.json')
    require(architecture['status'] == 'verified-architecture-and-interface', 'Architecture preview not accepted')
    require(architecture['api_tests'] == 44 and architecture['maintenance_tests'] == 14 and architecture['browser_tests'] == 21,
            'Unexpected architecture acceptance scope')
    schema = json.loads((ROOT / 'data/schemas/editorial-package.schema.json').read_text())
    require(schema['$schema'] == 'https://json-schema.org/draft/2020-12/schema' and 'groups' in schema['properties'],
            'Missing editorial package contract')
    require('44 passed' in (ROOT / 'output/phase-05-08a/api-check.txt').read_text() and
            '21 passed' in (ROOT / 'output/phase-05-08a/browser-check.txt').read_text(), 'Missing acceptance logs')
    print('PASS: versioned learning sources/review scopes and historical architecture preview')
    visual = verify_preview_receipt(ROOT / 'output/phase-05-08b/preview-manifest.json')
    require(visual['status'] == 'verified-picture-concept-full-page' and visual['root_template_unchanged'] is True,
            'Missing full-page picture/concept acceptance')
    require('3 passed' in (ROOT / 'output/phase-05-08b/visual-check.txt').read_text(),
            'Missing full-page business regression evidence')
    print('PASS: picture/concept full-page source and browser evidence')
    verify_preview_receipt(ROOT / 'output/phase-05-08c/preview-manifest.json')
    practice = verify_preview_receipt(ROOT / 'output/phase-06-01/preview-manifest.json')
    require(practice['status'] == 'verified-context-practice', 'Context practice acceptance missing')
    print('PASS: historical picture covers and versioned context practice evidence')
    scenes = verify_preview_receipt(ROOT / 'output/phase-05-09/preview-manifest.json')
    require(scenes['status'] == 'verified-generated-picture-scenes', 'Generated scene acceptance missing')
    asset_manifest = json.loads((ROOT / 'data/assets/generated-scenes-v1.json').read_text())
    for asset in asset_manifest['items']:
        require(asset['kind'] == 'ai-generated-illustration' and asset['prompt'], 'Missing generation provenance')
        require(digest(ROOT / 'apps/web/public' / asset['path'].lstrip('/')) == asset['sha256'], 'Generated image hash mismatch')
    print('PASS: generated image assets, versioned publication and browser evidence')
    placement = verify_preview_receipt(ROOT / 'output/phase-06-02/preview-manifest.json')
    require(placement['status'] == 'verified-picture-placement', 'Picture placement acceptance missing')
    require(placement['picture_topics'] == 11 and placement['positions_verified'] == 104,
            'Incomplete picture placement coverage')
    require(placement['browser_passed'] == 35 and placement['browser_failed'] == 0,
            'Picture placement production regression did not pass')
    print('PASS: picture placement sources, 104 positions and production browser evidence')
    cases = verify_preview_receipt(ROOT / 'output/phase-05-10/preview-manifest.json')
    require(cases['status'] == 'verified-concept-cases', 'Concept case acceptance missing')
    bundle_path = ROOT / 'data/editorial/concepts/courses-v1.json'
    bundle = json.loads(bundle_path.read_text())
    review = json.loads(bundle_path.with_suffix('.review.json').read_text())
    publication = json.loads((ROOT / 'output/phase-05-10/publication.json').read_text())
    require(digest(bundle_path) == review['bundle_sha256'] == publication['bundle_sha256'],
            'Concept source/review/publication mismatch')
    require(review['method'] == publication['review_method'] == 'project-source-check'
            and publication['status'] == 'published', 'Concept source review is not a published project check')
    groups = bundle['groups']
    require(len(groups) == publication['groups'] == cases['concept_topics'] == 7,
            'Concept course count mismatch')
    require(sum(len(g['senses']) for g in groups) == publication['entries'] == cases['concept_entries'] == 56,
            'Concept entry count mismatch')
    require(sorted(review['group_keys']) == sorted(f"{g['collection_id']}/{g['slug']}/v{g['version']}" for g in groups),
            'Concept review scope mismatch')
    require(sum(len(g['diagram']['guide']['steps']) for g in groups) == 31
            and sum(len(g['diagram']['guide']['questions']) for g in groups) == 28,
            'Concept teaching/assessment coverage mismatch')
    require(cases['api_suite_passed'] == 71 and cases['final_pack_tests_passed'] == 19
            and cases['browser_distinct_passed'] == 55, 'Missing concept production acceptance')
    for group in groups:
        words = {sense['word'] for sense in group['senses']}
        guide = group['diagram']['guide']
        require({word for step in guide['steps'] for word in step['words']} == words,
                'Concept steps omit or invent course words')
        require(set(guide['evidence']) <= set(review['source_urls']), 'Concept guide source coverage missing')
        for question in guide['questions']:
            require(question['answer'] in {option['id'] for option in question['options']},
                    'Concept answer is not an option')
    print('PASS: seven versioned concept cases, exact source review and production acceptance')
    daily = verify_preview_receipt(ROOT / 'output/phase-05-11/preview-manifest.json')
    daily_path = ROOT / 'data/editorial/daily/conversations-v1.json'
    daily_pack = json.loads(daily_path.read_text())
    daily_review = json.loads(daily_path.with_suffix('.review.json').read_text())
    require(daily['status'] == 'verified-daily-dialogues', 'Daily dialogue acceptance missing')
    require(digest(daily_path) == daily_review['bundle_sha256'] == daily['bundle_sha256'], 'Daily source/review/release mismatch')
    canonical = hashlib.sha256(json.dumps(daily_pack, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
    require(canonical == daily_review['canonical_sha256'] == daily['canonical_sha256'], 'Daily semantic hash mismatch')
    require(daily_review['status'] == 'approved-for-project-publication' and daily_review['method'] == 'project-source-check', 'Daily project review missing')
    require(all(value is True for value in daily_review['checks'].values()), 'Daily checks incomplete')
    require(len(daily_pack['courses']) == daily['courses'] == 12 and sum(len(c['paths']) for c in daily_pack['courses']) == daily['paths'] == 24, 'Daily task coverage mismatch')
    require(sum(len(p['turns']) for c in daily_pack['courses'] for p in c['paths']) == daily['bilingual_turns'] == 192, 'Daily dialogue turns mismatch')
    require(sum(c['status'] == 'planned' for c in daily_pack['coverage']) == daily['planned_areas'] == 8, 'Daily planned/ready boundary mismatch')
    print('PASS: reviewed original daily dialogue artifact, task coverage and production browser receipt')
    academic_catalog = json.loads((ROOT / 'data/editorial/concepts/catalog-v1.review.json').read_text())
    require(academic_catalog['method'] == 'existing-published-academic-catalog' and academic_catalog['status'] == 'approved-for-project-publication', 'Academic catalog binding missing')
    require(academic_catalog['bundle_sha256'] == digest(bundle_path) and academic_catalog['source_release_id'] == publication['release_id'], 'Academic catalog does not bind the existing published pack')
    require(academic_catalog['canonical_sha256'] == hashlib.sha256(json.dumps(bundle, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest(), 'Academic catalog semantic hash mismatch')
    print('PASS: static academic directory binds the existing seven published versions without replacing content')
    redesign = verify_preview_receipt(ROOT / 'output/phase-05-12/preview-manifest.json')
    require(redesign['status'] == 'verified-focused-dialogue-design', 'Dialogue redesign acceptance missing')
    require(redesign['bundle_sha256'] == digest(daily_path), 'Visual redesign changed the approved dialogue artifact')
    require(redesign['browser_passed'] == 35 and redesign['browser_failed'] == 0, 'Final redesigned learning flow did not pass')
    for width in (320, 390, 1440):
        layout = json.loads((ROOT / f'output/phase-05-12/layout-{width}.json').read_text())
        require(layout['width'] == width and layout['firstHalf'] and layout['fullyVisible'], 'Learning content is not visible in the initial viewport')
    print('PASS: focused dialogue design, preserved content and actual desktop/phone viewport evidence')
    scene_ui = verify_preview_receipt(ROOT / 'output/phase-05-13/preview-manifest.json')
    require(scene_ui['status'] == 'verified-scene-dialogues' and scene_ui['bundle_sha256'] == digest(daily_path), 'Scene dialogue acceptance/content mismatch')
    people = json.loads((ROOT / 'data/assets/dialogue-people-v1.json').read_text())
    require(digest(ROOT / people['license_path']) == people['license_sha256'], 'Character license text mismatch')
    require(len(people['items']) == scene_ui['people_downloaded'] == 4, 'Character download scope mismatch')
    for person in people['items']:
        asset = ROOT / 'apps/web/public' / person['path'].lstrip('/')
        require(digest(asset) == person['sha256'] and person['license'] == 'CC0-1.0' and person['source_url'].startswith('https://cdn.prod.website-files.com/'), 'Character source/license/hash missing')
        for node in ET.fromstring(asset.read_bytes()).iter():
            require(node.tag.split('}')[-1] not in ('script','foreignObject','image'), 'Unsafe SVG element')
            for key, value in node.attrib.items():
                require(not key.lower().startswith('on'), 'Unsafe SVG handler')
                if key.split('}')[-1] == 'href': require(value.startswith('#'), 'External SVG reference')
    scenes = json.loads((ROOT / 'data/assets/dialogue-scenes-v1.json').read_text())
    require(set(scenes['mappings']) == {c['id'] for c in daily_pack['courses']}, 'Dialogue scene coverage missing')
    portrait_paths = {x['path'] for x in people['items']}
    raster_paths = {x['path'] for x in asset_manifest['items']}
    for item in scenes['mappings'].values():
        require(len(item['actors']) == 2 and len(set(item['actors'])) == 2 and set(item['actors']) <= portrait_paths, 'Character identities missing')
        require(item.get('image') in raster_paths or item.get('art') in ('room','mall'), 'Untracked scene background')
        require(item['pictureHref'].startswith('/explore/'), 'Picture-learning companion missing')
    print('PASS: downloaded CC0 characters, SVG safety and shared picture-learning backgrounds')
    kitchen = json.loads((ROOT / 'output/phase-05-02a/source-manifest.json').read_text())
    require(kitchen['status'] == 'draft' and kitchen['published'] is False and kitchen.get('browser_checked') is True,
            'Kitchen review manuscript must remain a checked, unpublished draft')
    for name, expected in kitchen['files'].items():
        require(digest(ROOT / name) == expected, f'Kitchen draft preview receipt mismatch: {name}')
    print('PASS: unpublished kitchen manuscript, original SVG, local preview and current browser receipt')
    manuscript = json.loads((ROOT / 'data/editorial/content-batch-draft-v1.json').read_text())
    require(manuscript['status'] == 'draft' and manuscript['published'] is False and manuscript['manuscript_only'] is True, 'Background content must remain an unpublished manuscript')
    require(len(manuscript['groups']) == 3 and sum(len(g['entries']) for g in manuscript['groups']) == 24, 'Unexpected content manuscript scope')
    for group in manuscript['groups']:
        require(group['status'] == 'draft' and group['published'] is False, 'Draft group unexpectedly approved')
        require(len(group['entries']) == len({w['word'] for w in group['entries']}) == 8, 'Duplicate or missing manuscript words')
        diagram = (ROOT / group['diagram_path']).resolve()
        require(diagram.is_relative_to(ROOT / 'design/step-07') and digest(diagram) == group['diagram_sha256'], 'Draft diagram/source mismatch')
        for word in group['entries']:
            require(word['pos'] in ('noun', 'verb', 'adjective') and word['needs_review'], 'Manuscript sense/review boundary missing')
            require(not word['origin_note'] or word['origin_evidence'], 'Retained origin note lacks source')
            require(all(source['verified'] is False for source in word['source_candidates']), 'Raw source candidates must not be silently approved')
    verify_preview_receipt(ROOT / 'output/phase-05-04a/source-manifest.json')
    print('PASS: 3 isolated content manuscripts, 24 single-POS entries, unpublished boundary and reviewed preview receipts')
    print('Audit complete. Secret-pattern checks are limited; browser results above are recorded evidence, not a new browser run.')


if __name__ == '__main__':
    main()
