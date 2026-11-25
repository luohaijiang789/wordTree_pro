"""Download pinned, licensed sources and build three local vocabulary collections.

Standard library only. No upstream code is executed. Re-run offline with --offline.
"""
import argparse
import csv
import hashlib
import json
import sqlite3
import unicodedata
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'data/raw'
OUT = ROOT / 'data/processed'
SOURCES = [
    {'id': 'ecdict', 'repository': 'skywind3000/ECDICT',
     'revision': '39cfb9672c0906b63569e0453c2e6abfb9ab182a',
     'file': 'ecdict.csv', 'license': 'LICENSE', 'license_name': 'MIT'},
    {'id': 'cs-glossary', 'repository': 'CompPsyUnion/translate-skill',
     'revision': '88128882f47e89125303de497165cda7d99e2423',
     'file': '.agents/skills/translate-skill/resources/glossary_cs.csv',
     'license': 'LICENSE', 'license_name': 'MIT'},
]


def key(word):
    return unicodedata.normalize('NFKC', word).strip().casefold()


def write_json(path, content):
    path.write_text(json.dumps(content, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def fetch(source, remote, target, offline):
    url = f"https://raw.githubusercontent.com/{source['repository']}/{source['revision']}/{remote}"
    if not target.exists():
        if offline:
            raise FileNotFoundError(f'Offline source missing: {target}')
        request = urllib.request.Request(url, headers={'User-Agent': 'WordTreePro-source-import/0.1'})
        temporary = target.with_suffix(target.suffix + '.part')
        with urllib.request.urlopen(request, timeout=120) as response, temporary.open('wb') as out:
            while chunk := response.read(1024 * 1024):
                out.write(chunk)
        temporary.replace(target)
    return {'url': url, 'path': str(target.relative_to(ROOT)),
            'sha256': hashlib.sha256(target.read_bytes()).hexdigest(), 'bytes': target.stat().st_size}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--offline', action='store_true')
    args = parser.parse_args()
    RAW.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    notices = ROOT / 'data/licenses'
    notices.mkdir(parents=True, exist_ok=True)
    manifest = {'schema_version': 1, 'sources': [], 'built_at': datetime.now(timezone.utc).isoformat()}
    previous = ROOT / 'data/sources.lock.json'
    locked = json.loads(previous.read_text()) if previous.exists() else None
    for source in SOURCES:
        record = dict(source)
        record['download'] = fetch(source, source['file'], RAW / f"{source['id']}.csv", args.offline)
        record['license_file'] = fetch(source, source['license'], notices / f"{source['id']}-LICENSE.txt", args.offline)
        if locked:
            old = next((s for s in locked['sources'] if s['id'] == source['id'] and s['revision'] == source['revision']), None)
            if old:
                for field in ['download', 'license_file']:
                    if old[field]['sha256'] != record[field]['sha256']:
                        raise ValueError(f"Source checksum mismatch: {source['id']} {field}")
        license_text = (notices / f"{source['id']}-LICENSE.txt").read_text()
        if not license_text.startswith('MIT License'):
            raise ValueError(f"Unexpected license: {source['id']}")
        manifest['sources'].append(record)

    collections = {'ielts': {}, 'toefl': {}, 'cs': {}}
    quality = {'ecdict_rows': 0, 'blank_word': 0, 'duplicate_memberships': Counter(),
               'conflicting_duplicates': Counter(), 'missing_translation': Counter(), 'missing_phonetic': Counter()}
    with (RAW / 'ecdict.csv').open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.DictReader(stream)
        assert {'word', 'phonetic', 'translation', 'tag'} <= set(reader.fieldnames or [])
        for row in reader:
            quality['ecdict_rows'] += 1
            word = row['word'].strip()
            if not word:
                quality['blank_word'] += 1
                continue
            tags = row['tag'].split()
            for course in ('ielts', 'toefl'):
                if course not in tags:
                    continue
                normalized = key(word)
                record = {'id': normalized, 'word': word, 'phonetic': row['phonetic'],
                          'translation': row['translation'], 'definition': row.get('definition', ''),
                          'pos': row.get('pos', ''), 'tags': tags, 'source_id': 'ecdict',
                          'review_status': 'imported', 'visuals': [], 'relations': []}
                if normalized in collections[course]:
                    quality['duplicate_memberships'][course] += 1
                    if collections[course][normalized]['translation'] != record['translation']:
                        quality['conflicting_duplicates'][course] += 1
                    continue  # Stable first-source-row policy; report every collision.
                collections[course][normalized] = record
    with (RAW / 'cs-glossary.csv').open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.reader(stream, skipinitialspace=True)
        for row in reader:
            if not row or not any(cell.strip() for cell in row):
                continue
            if len(row) != 2:
                raise ValueError(f'Unexpected CS glossary row: {row}')
            chinese, english = [c.strip() for c in row]
            if english.casefold() in ('english', 'english term'):
                continue
            normalized = key(english)
            if normalized in collections['cs']:
                quality['duplicate_memberships']['cs'] += 1
                if collections['cs'][normalized]['translation'] != chinese:
                    quality['conflicting_duplicates']['cs'] += 1
                continue
            collections['cs'][normalized] = {'id': normalized, 'word': english, 'translation': chinese,
                'phonetic': '', 'definition': '', 'pos': '', 'tags': ['cs'], 'source_id': 'cs-glossary',
                'review_status': 'imported', 'visuals': [], 'relations': []}

    database = sqlite3.connect(OUT / 'vocabulary.sqlite3')
    with database:
        database.executescript('DROP TABLE IF EXISTS entries; CREATE TABLE entries '
                              '(course TEXT NOT NULL, word_key TEXT NOT NULL, word TEXT NOT NULL, '
                              'translation TEXT NOT NULL, source_id TEXT NOT NULL, payload TEXT NOT NULL, '
                              'PRIMARY KEY (course, word_key));')
        for course, entries in collections.items():
            words = sorted(entries.values(), key=lambda w: w['id'])
            assert words, f'Empty collection: {course}'
            quality['missing_translation'][course] = sum(not w['translation'] for w in words)
            quality['missing_phonetic'][course] = sum(not w['phonetic'] for w in words)
            write_json(OUT / f'{course}.json', words)
            database.executemany('INSERT INTO entries VALUES (?,?,?,?,?,?)', [
                (course, w['id'], w['word'], w['translation'], w['source_id'], json.dumps(w, ensure_ascii=False)) for w in words])
        assert database.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
    database.close()
    quality['counts'] = {course: len(entries) for course, entries in collections.items()}
    quality['ielts_toefl_overlap'] = len(collections['ielts'].keys() & collections['toefl'].keys())
    quality['notes'] = ['考试归属依据上游标签，并非官方考试完整词表。',
        '计算机术语是种子词库，未覆盖整个计算机学科；不使用通用释义替代专业义项。',
        '所有导入词条尚待教学审核；没有自动生成或推断词根关系。',
        '缺失字段保留为空，不伪造音标、例句或配图。']
    write_json(OUT / 'quality.json', quality)
    write_json(previous, manifest)
    write_json(ROOT / 'data/catalog.json', {'schema_version': 1, 'counts': quality['counts'],
        'quality': quality, 'files': {k: f'data/processed/{k}.json' for k in collections},
        'sources': [{'id': s['id'], 'repository': s['repository'], 'revision': s['revision'], 'license': s['license_name']} for s in SOURCES]})
    print(json.dumps(quality, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
