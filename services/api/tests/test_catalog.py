from copy import deepcopy
import json

from fastapi.testclient import TestClient
from pydantic import ValidationError
import pytest
import sqlalchemy as sa
from sqlalchemy.exc import DBAPIError

from app.config import Settings
from app.main import create_app
from app.catalog.repository import list_collections, list_entries
from app.content import models as t
from app.content.editorial import EditorialBundle, apply_editorial
from app.content.importer import apply_import
from app.content.normalization import normalize, stable_id


def counts(connection):
    return {table.name: connection.scalar(sa.select(sa.func.count()).select_from(table)) for table in
            (t.lexemes, t.records, t.import_memberships, t.senses, t.revisions, t.groups, t.exercises, t.releases)}


def test_real_import_is_idempotent_and_shared_spelling_is_deduplicated(catalog_db, import_plan, bundle):
    with catalog_db.engine.begin() as connection:
        before = counts(connection)
        apply_import(connection, import_plan)
        apply_editorial(connection, bundle)
        assert counts(connection) == before
        assert before['sense_revisions'] == 13 and before['learning_groups'] == 3
        shared = connection.scalar(sa.select(sa.func.count()).select_from(t.lexemes).where(t.lexemes.c.normalized_key == 'port'))
        assert shared == 1
        assert import_plan['report']['collection_lexemes'] == {'ielts': 5040, 'toefl': 6974, 'cs': 56}
        assert import_plan['report']['ielts_toefl_overlap'] == 2911
        for collection, expected in import_plan['report']['collection_lexemes'].items():
            actual = connection.scalar(sa.select(sa.func.count(sa.distinct(t.records.c.lexeme_id))).select_from(
                t.import_memberships.join(t.records, t.import_memberships.c.record_id == t.records.c.id)).where(
                t.import_memberships.c.run_id == import_plan['run_id'], t.import_memberships.c.collection_id == collection))
            assert actual == expected


def test_public_raw_search_pagination_and_draft_isolation(catalog_db):
    with TestClient(create_app(Settings(app_env='test'), catalog_db)) as client:
        response = client.get('/api/v1/catalog/collections')
        assert response.status_code == 200
        assert {item['id']: item['imported_lexemes'] for item in response.json()['items']} == {'ielts': 5040, 'toefl': 6974, 'cs': 56}
        for item in response.json()['items']:
            assert item['published_groups'] == 0 and item['publication_status'] == 'preparing'
            assert client.get(f'/api/v1/catalog/collections/{item["id"]}/groups').json() == {'items': []}
        path = '/api/v1/catalog/collections/cs/entries'
        first = client.get(path, params={'page_size': 2}).json()
        second = client.get(path, params={'page': 2, 'page_size': 2}).json()
        assert first['total'] == 56 and first['review_status'] == 'imported'
        assert {x['lexeme_id'] for x in first['items']}.isdisjoint({x['lexeme_id'] for x in second['items']})
        result = client.get(path, params={'q': ' ＰＯＲＴ '}).json()
        assert result['total'] == 1 and result['items'][0]['source_id'] == 'wordtree-cs-http'
        assert '端点' in result['items'][0]['translation']
        assert client.get(path, params={'q': '端点'}).json()['total'] == 1
        assert client.get(path, params={'q': '%'}).json()['total'] == 0
        assert client.get(path, params={'q': "' OR 1=1 --"}).json()['total'] == 0
        assert client.get(path, params={'page': 0}).status_code == 422
        assert client.get(path, params={'page_size': 51}).status_code == 422
        assert client.get(path, params={'q': 'a' * 81}).status_code == 422
        assert client.get('/api/v1/catalog/collections/unknown').status_code == 422
        assert client.get('/api/v1/content/drafts').status_code == 404


def test_failed_import_rolls_back_and_keeps_active_catalog(catalog_db, import_plan):
    with catalog_db.engine.connect() as connection:
        before = counts(connection)
        pointer = connection.scalar(sa.select(t.catalog_state.c.run_id))
    broken = deepcopy(import_plan)
    broken['records'].append(dict(broken['records'][0], id=stable_id('test', 'broken'), row_number=99999999, lexeme_id='nonexistent'))
    with pytest.raises(DBAPIError):
        with catalog_db.engine.begin() as connection:
            apply_import(connection, broken)
    with catalog_db.engine.connect() as connection:
        assert counts(connection) == before
        assert connection.scalar(sa.select(t.catalog_state.c.run_id)) == pointer


def test_version_changes_and_unapproved_publication_are_rejected(catalog_db, bundle):
    changed = bundle.model_copy(deep=True)
    changed.groups[0].senses[0].definition_zh = 'Changed meaning with the same version'
    with pytest.raises(ValueError, match='new version'):
        with catalog_db.engine.begin() as connection:
            apply_editorial(connection, changed)
    with pytest.raises(DBAPIError):
        with catalog_db.engine.begin() as connection:
            connection.execute(t.revisions.update().values(definition_en='overwrite'))
    with pytest.raises(DBAPIError):
        with catalog_db.engine.begin() as connection:
            connection.execute(t.releases.update().values(status='published'))


def test_specialized_sense_and_assets_pin_correct_revision(catalog_db):
    with catalog_db.engine.connect() as connection:
        result = connection.execute(sa.select(t.revisions.c.id, t.revisions.c.definition_zh, t.senses.c.domain).select_from(
            t.revisions.join(t.senses).join(t.lexemes)).where(t.lexemes.c.normalized_key == 'port')).mappings().one()
        assert result['domain'] == 'networking' and '端点' in result['definition_zh']
        assert connection.scalar(sa.select(sa.func.count()).select_from(t.sense_assets).where(t.sense_assets.c.revision_id == result['id'])) == 1
        assert connection.scalar(sa.select(sa.func.count()).select_from(t.records).where(t.records.c.review_status != 'imported')) == 0


def test_editorial_schema_rejects_missing_evidence_or_dangling_diagram(bundle):
    data = bundle.model_dump(mode='json')
    data['groups'][0]['senses'][0]['evidence'] = []
    with pytest.raises(ValidationError):
        EditorialBundle.model_validate(data)
    data = bundle.model_dump(mode='json')
    data['groups'][1]['diagram']['edges'][0]['target'] = 'not-a-sense'
    with pytest.raises(ValidationError):
        EditorialBundle.model_validate(data)


def test_different_meanings_share_spelling_but_not_revisions_or_assets(catalog_db):
    # Roll back this additional meaning; it is a test of the model, not a lesson.
    with catalog_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            lid = stable_id('lexeme', 'port')
            sid = stable_id('test-sense', 'port-harbor')
            rid = stable_id('test-revision', 'port-harbor-v1')
            connection.execute(t.senses.insert().values(id=sid, lexeme_id=lid, sense_key='harbor', domain='geography'))
            connection.execute(t.revisions.insert().values(id=rid, sense_id=sid, version=1, pos='noun', definition_zh='港口', definition_en='A harbor.', evidence=['https://example.org/test'], review_status='draft'))
            assert connection.scalar(sa.select(sa.func.count()).select_from(t.senses).where(t.senses.c.lexeme_id == lid)) == 2
            assert connection.scalar(sa.select(sa.func.count()).select_from(t.sense_assets).where(t.sense_assets.c.revision_id == rid)) == 0
        finally:
            transaction.rollback()


def test_reused_prepared_catalog_queries_remain_bounded(catalog_db):
    # Exercise generic prepared plans, which differ from a one-off EXPLAIN.
    with catalog_db.engine.begin() as connection:
        connection.execute(sa.text('SET LOCAL plan_cache_mode = force_generic_plan'))
        connection.execute(sa.text("SET LOCAL statement_timeout = '1000ms'"))
        for _ in range(8):
            assert {row['id']: row['imported_lexemes'] for row in list_collections(connection)} == {'ielts': 5040, 'toefl': 6974, 'cs': 56}
            assert list_entries(connection, 'cs', 'port', 1, 20)['total'] == 1


def test_active_catalog_pointer_has_statistics_for_bounded_lookups(catalog_db):
    with catalog_db.engine.connect() as connection:
        assert connection.scalar(sa.text("SELECT count(*) FROM pg_stats WHERE schemaname='public' AND tablename='catalog_state' AND attname='run_id'")) == 1
