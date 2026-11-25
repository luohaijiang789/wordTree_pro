import json
import os
import subprocess
from uuid import uuid4

from fastapi.testclient import TestClient
from pydantic import ValidationError
import pytest
import sqlalchemy as sa
from sqlalchemy.engine import make_url

from app.catalog.definitions import COLLECTIONS
from app.config import ROOT, Settings
from app.content import models as t
from app.content.editorial import EditorialBundle, apply_editorial, load_bundle
from app.content.learning import publish_starter, list_learning
from app.database import PostgresDatabase
from app.main import create_app

BUNDLE = ROOT / 'data/editorial/learning-v1.json'
REVIEW = ROOT / 'data/editorial/learning-v1.review.json'


@pytest.fixture(scope='module')
def learning_db():
    url = make_url(Settings().database_url.get_secret_value())
    name = 'wordtree_content_test_' + uuid4().hex[:10]
    subprocess.run(['sudo', '-n', '-u', 'postgres', 'createdb', '--owner', url.username, name], check=True)
    test_url = url.set(database=name).render_as_string(hide_password=False)
    database = None
    try:
        migration = subprocess.run([str(ROOT / '.venv/bin/python'), '-m', 'alembic', '-c', 'services/api/alembic.ini', 'upgrade', 'head'],
            cwd=ROOT, env={**os.environ, 'DATABASE_URL': test_url, 'APP_ENV': 'test'}, capture_output=True)
        if migration.returncode:
            raise RuntimeError('Isolated content test migration failed; connection details withheld')
        database = PostgresDatabase(Settings(app_env='test', database_url=test_url))
        with database.engine.begin() as connection:
            connection.execute(t.collections.insert(), COLLECTIONS)
            publish_starter(connection, BUNDLE, REVIEW)
        yield database
    finally:
        if database:
            database.close()
        subprocess.run(['sudo', '-n', '-u', 'postgres', 'dropdb', name], check=True)


def test_checked_release_is_pinned_idempotent_and_public(learning_db):
    with learning_db.engine.begin() as connection:
        before = connection.scalar(sa.select(sa.func.count()).select_from(t.revisions))
        report = publish_starter(connection, BUNDLE, REVIEW)
        assert report['groups'] == 11 and report['entries'] == 89
        assert connection.scalar(sa.select(sa.func.count()).select_from(t.revisions)) == before
        lessons = list_learning(connection)
        assert {category: sum(row['category'] == category for row in lessons) for category in ['pictures', 'roots', 'concepts']} == {'pictures': 3, 'roots': 4, 'concepts': 4}
    with TestClient(create_app(Settings(app_env='test'), learning_db)) as client:
        assert len(client.get('/api/v1/learning/lessons').json()['items']) == 11
        body = client.get('/api/v1/learning/lessons/ielts/body-map')
        assert body.status_code == 200
        assert len(body.json()['words']) == 12
        assert all(node['x'] is not None and node['side'] in ['left', 'right'] for node in body.json()['diagram']['nodes'])
        act = client.get('/api/v1/learning/lessons/ielts/act-family').json()
        assert len(act['words']) == 12 and act['diagram']['origin']['evidence']
        note = act['diagram']['teaching']['react']
        assert '回应' in note['origin_note'] and note['phonetic'] and note['syllables'] == ['re', 'act']
        assert client.get('/api/v1/learning/lessons/ielts/not-published').status_code == 404


def test_changed_content_requires_new_source_check(learning_db, tmp_path):
    altered = json.loads(BUNDLE.read_text())
    altered['groups'][0]['title'] = 'Unreviewed changed content'
    path = tmp_path / 'changed.json'
    path.write_text(json.dumps(altered, ensure_ascii=False))
    with pytest.raises(ValueError, match='does not match'):
        with learning_db.engine.begin() as connection:
            publish_starter(connection, path, REVIEW)


def test_morphology_and_positions_are_validated():
    body = json.loads(BUNDLE.read_text())
    body['groups'][0]['diagram']['nodes'][0]['x'] = 300
    with pytest.raises(ValidationError):
        EditorialBundle.model_validate(body)
    body = json.loads(BUNDLE.read_text())
    root = next(g for g in body['groups'] if g['slug'] == 'act-family')
    root['diagram']['teaching']['act']['parts'][0]['text'] = 'fiction'
    with pytest.raises(ValidationError, match='reconstruct'):
        EditorialBundle.model_validate(body)


def test_release_can_extend_existing_drafts_without_overwriting_them(catalog_db):
    with catalog_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            original = connection.execute(sa.select(t.revisions.c.id, t.revisions.c.definition_zh, t.revisions.c.review_status)).all()
            publish_starter(connection, BUNDLE, REVIEW)
            for revision_id, definition, status in original:
                row = connection.execute(sa.select(t.revisions).where(t.revisions.c.id == revision_id)).mappings().one()
                assert row['definition_zh'] == definition and row['review_status'] == status
        finally:
            transaction.rollback()


def test_learning_release_hides_unapproved_groups_and_revisions(catalog_db):
    with catalog_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            manifest = apply_editorial(connection, load_bundle(BUNDLE))
            assert list_learning(connection) == []
            connection.execute(t.releases.update().where(t.releases.c.id == manifest['release_id']).values(
                status='published', reviewer_ref='isolated-test:partial-approval', approved_at=sa.func.now()))
            assert list_learning(connection) == []
            connection.execute(t.groups.update().values(review_status='approved'))
            # A published release and approved group still cannot expose draft revisions.
            assert list_learning(connection) == []
        finally:
            transaction.rollback()
