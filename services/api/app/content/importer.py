"""Pinned, offline, atomic raw-catalog import. It never creates reviewed senses."""
from collections import Counter
import csv
import hashlib
import json
from pathlib import Path

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import insert

from app.catalog.definitions import COLLECTIONS
from app.content import models as t
from app.content.normalization import checksum, normalize, stable_id

PARSER_VERSION = 'raw-catalog-v1'


def file_hash(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def prepare_import(root: Path):
    lock = json.loads((root / 'data/sources.lock.json').read_text())
    snapshots, records, memberships, lexemes = [], [], [], {}
    by_collection = {c['id']: {} for c in COLLECTIONS}
    duplicate = Counter()
    conflicts = Counter()
    scanned = {}

    def add(snapshot, row_number, raw, word, translation, phonetic, courses):
        key = normalize(word)
        if not key:
            raise ValueError('Selected source row has an empty word')
        lexeme_id = stable_id('lexeme', key)
        lexemes.setdefault(lexeme_id, dict(id=lexeme_id, normalized_key=key, lemma=word.strip(), language='en'))
        record = dict(id=stable_id('import', f'{snapshot["id"]}:{row_number}'), snapshot_id=snapshot['id'],
                      lexeme_id=lexeme_id, row_number=row_number, raw_payload=raw,
                      translation=translation.strip(), phonetic=phonetic.strip(), review_status='imported')
        records.append(record)
        for course in courses:
            prior = by_collection[course].get(key)
            if prior:
                duplicate[course] += 1
                conflicts[course] += prior['translation'] != record['translation']
            else:
                by_collection[course][key] = record
            memberships.append(dict(collection_id=course, record_id=record['id']))

    # Verify ALL upstream files/licenses before constructing a plan or mutating DB.
    for source in lock['sources']:
        for field in ('download', 'license_file'):
            item = source[field]
            if file_hash(root / item['path']) != item['sha256']:
                raise ValueError(f'Pinned source checksum mismatch: {source["id"]}/{field}')
        if source['license_name'] != 'MIT':
            raise ValueError('Unexpected upstream license')
    for source in lock['sources']:
        snapshot = dict(id=stable_id('snapshot', source['id'] + ':' + source['download']['sha256']),
                        source_id=source['id'], repository=source['repository'], revision=source['revision'],
                        license=source['license_name'], checksum=source['download']['sha256'], priority=2)
        snapshots.append(snapshot)
        count = 0
        with (root / source['download']['path']).open(encoding='utf-8-sig', newline='') as stream:
            if source['id'] == 'ecdict':
                reader = csv.DictReader(stream)
                if not {'word', 'translation', 'phonetic', 'tag'} <= set(reader.fieldnames or []):
                    raise ValueError('ECDICT schema drift')
                for ordinal, row in enumerate(reader, 2):
                    count += 1
                    courses = [course for course in ('ielts', 'toefl') if course in row['tag'].split()]
                    if courses:
                        add(snapshot, ordinal, row, row['word'], row['translation'], row['phonetic'], courses)
            elif source['id'] == 'cs-glossary':
                reader = csv.reader(stream, skipinitialspace=True)
                if [x.strip() for x in next(reader)] != ['Chinese', 'English']:
                    raise ValueError('CS glossary schema drift')
                for ordinal, row in enumerate(reader, 2):
                    if not row or not any(x.strip() for x in row):
                        continue
                    if len(row) != 2:
                        raise ValueError('Unexpected CS row width')
                    count += 1
                    zh, word = [x.strip() for x in row]
                    add(snapshot, ordinal, {'Chinese': zh, 'English': word}, word, zh, '', ['cs'])
            else:
                raise ValueError('Unsupported source; add a reviewed adapter first')
        scanned[source['id']] = count

    extension_path = root / 'data/editorial/cs-http-v1.json'
    extension = json.loads(extension_path.read_text())
    if extension['schema_version'] != 1 or extension['review_status'] != 'imported' or extension['license'] != 'LicenseRef-WordTree-Original':
        raise ValueError('Invalid project CS source metadata')
    digest = file_hash(extension_path)
    snapshot = dict(id=stable_id('snapshot', extension['source_id'] + ':' + digest),
                    source_id=extension['source_id'], repository='local:data/editorial/cs-http-v1.json',
                    revision=extension['revision'], license=extension['license'], checksum=digest, priority=0)
    snapshots.append(snapshot)
    for ordinal, row in enumerate(extension['entries'], 1):
        if not row.get('evidence') or row.get('domain') != 'networking':
            raise ValueError('CS expansion requires explicit domain and evidence')
        add(snapshot, ordinal, row, row['word'], row['translation'], '', ['cs'])
    scanned[extension['source_id']] = len(extension['entries'])
    manifest = dict(parser_version=PARSER_VERSION, snapshots=[s['id'] for s in snapshots])
    run_id = checksum(manifest)
    memberships = [dict(run_id=run_id, **item) for item in memberships]
    report = dict(schema_version=1, import_id=run_id, parser_version=PARSER_VERSION,
        source_rows_scanned=scanned, selected_source_records=len(records), unique_imported_lexemes=len(lexemes),
        collection_lexemes={c: len(rows) for c, rows in by_collection.items()},
        missing_translation={c: sum(not r['translation'] for r in rows.values()) for c, rows in by_collection.items()},
        missing_phonetic={c: sum(not r['phonetic'] for r in rows.values()) for c, rows in by_collection.items()},
        duplicate_candidates=dict(duplicate), conflicting_translations=dict(conflicts),
        ielts_toefl_overlap=len(by_collection['ielts'].keys() & by_collection['toefl'].keys()),
        sources=snapshots, publication='imported only; no automatic sense parsing or course publication')
    return dict(run_id=run_id, manifest=manifest, report=report, snapshots=snapshots,
                lexemes=list(lexemes.values()), records=records, memberships=memberships)


def insert_chunks(connection, table, rows):
    for start in range(0, len(rows), 250):
        connection.execute(insert(table).on_conflict_do_nothing(index_elements=list(table.primary_key.columns)), rows[start:start + 250])


def apply_import(connection, plan):
    # Serializes competing CLI imports. Current pointer changes only at commit.
    connection.execute(sa.text('SELECT pg_advisory_xact_lock(730031)'))
    for item in COLLECTIONS:
        stmt = insert(t.collections).values(**item)
        connection.execute(stmt.on_conflict_do_update(index_elements=['id'], set_={k: stmt.excluded[k] for k in item if k != 'id'}))
    insert_chunks(connection, t.snapshots, plan['snapshots'])
    insert_chunks(connection, t.lexemes, plan['lexemes'])
    insert_chunks(connection, t.records, plan['records'])
    insert_chunks(connection, t.runs, [dict(id=plan['run_id'], manifest=plan['manifest'], report=plan['report'])])
    insert_chunks(connection, t.import_memberships, plan['memberships'])
    stmt = insert(t.catalog_state).values(id=1, run_id=plan['run_id'])
    connection.execute(stmt.on_conflict_do_update(index_elements=['id'], set_={'run_id': stmt.excluded.run_id}))
    # This singleton never reaches normal auto-analyze thresholds. Without its
    # run_id statistics PostgreSQL estimated 25 matches instead of 5,040 and
    # chose thousands of random record lookups on the small production host.
    connection.exec_driver_sql('ANALYZE catalog_state')
    return plan['report']
