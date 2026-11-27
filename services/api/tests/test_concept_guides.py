"""Concept cases are versioned editorial content, not UI-only or raw imported words."""
from copy import deepcopy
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
from app.content.editorial import GroupDraft
from app.content.learning import checked_package, publish_starter, paged_learning, get_learning
from app.database import PostgresDatabase
from app.main import create_app

BUNDLE = ROOT / 'data/editorial/concepts/courses-v1.json'
REVIEW = BUNDLE.with_suffix('.review.json')


def test_complete_concept_pack_has_pinned_sources_and_coherent_examples():
    bundle, review, digest = checked_package(BUNDLE, REVIEW)
    assert len(bundle.groups) == 7
    assert sum(len(g.senses) for g in bundle.groups) == 56
    assert sum(len(g.diagram.guide.steps) for g in bundle.groups) == 31
    assert sum(len(g.diagram.guide.questions) for g in bundle.groups) == 28
    assert sum(bool(n.phonetic) for g in bundle.groups for n in g.diagram.teaching.values()) == 34
    assert {g.collection_id for g in bundle.groups} == {'cs', 'ielts', 'toefl'}
    for group in bundle.groups:
        assert len(group.diagram.guide.contrasts) >= 2
        assert group.diagram.guide.expression.checklist
        assert len({q.answer for q in group.diagram.guide.questions}) >= 2
        assert all('___' in s.prompt and s.word in s.answer for s in group.senses)
        assert all(e.explanation for e in group.diagram.edges)
        assert not group.diagram.image and not group.diagram.tree


@pytest.mark.parametrize('problem', [
    'missing-word', 'unknown-word', 'duplicate-step', 'duplicate-question',
    'unknown-step', 'unknown-question-word', 'unknown-answer', 'duplicate-option',
    'duplicate-option-text', 'http-evidence', 'same-comparison-word',
    'unknown-comparison-word', 'scene-guide', 'duplicate-step-word',
])
def test_invalid_concept_references_cannot_be_published(problem):
    group = deepcopy(json.loads(BUNDLE.read_text())['groups'][0])
    guide = group['diagram']['guide']
    if problem == 'missing-word': guide['steps'][0]['words'].pop()
    elif problem == 'unknown-word': guide['steps'][0]['words'].append('not-in-this-course')
    elif problem == 'duplicate-step': guide['steps'][1]['id'] = guide['steps'][0]['id']
    elif problem == 'duplicate-question': guide['questions'][1]['id'] = guide['questions'][0]['id']
    elif problem == 'unknown-step': guide['questions'][0]['step_id'] = 'old-step'
    elif problem == 'unknown-question-word': guide['questions'][0]['words'].append('old-word')
    elif problem == 'unknown-answer': guide['questions'][0]['answer'] = 'absent'
    elif problem == 'duplicate-option': guide['questions'][0]['options'][1]['id'] = 'a'
    elif problem == 'duplicate-option-text': guide['questions'][0]['options'][1]['text_en'] = guide['questions'][0]['options'][0]['text_en']
    elif problem == 'http-evidence': guide['evidence'][0] = 'http://example.org/unverified'
    elif problem == 'same-comparison-word': guide['contrasts'][0]['right'] = guide['contrasts'][0]['left']
    elif problem == 'unknown-comparison-word': guide['contrasts'][0]['left'] = 'absent'
    elif problem == 'scene-guide': group['diagram']['kind'] = 'scene'
    elif problem == 'duplicate-step-word': guide['steps'][0]['words'].append(guide['steps'][0]['words'][0])
    with pytest.raises(ValidationError): GroupDraft.model_validate(group)


def test_guide_sources_are_included_in_exact_review_coverage(tmp_path):
    bundle = json.loads(BUNDLE.read_text())
    bundle['groups'][0]['diagram']['guide']['evidence'].append('https://example.org/not-reviewed')
    path = tmp_path / 'changed.json'
    path.write_text(json.dumps(bundle, ensure_ascii=False))
    import hashlib
    review = json.loads(REVIEW.read_text())
    review['bundle_sha256'] = hashlib.sha256(path.read_bytes()).hexdigest()
    review_path = tmp_path / 'review.json'; review_path.write_text(json.dumps(review))
    with pytest.raises(ValueError, match='source index'):
        checked_package(path, review_path)


@pytest.fixture(scope='module')
def concept_db():
    url = make_url(Settings().database_url.get_secret_value())
    name = 'wordtree_concept_test_' + uuid4().hex[:10]
    subprocess.run(['sudo', '-n', '-u', 'postgres', 'createdb', '--owner', url.username, name], check=True)
    database = None
    try:
        test_url = url.set(database=name).render_as_string(hide_password=False)
        result = subprocess.run([str(ROOT / '.venv/bin/python'), '-m', 'alembic', '-c', 'services/api/alembic.ini', 'upgrade', 'head'], cwd=ROOT,
            env={**os.environ, 'DATABASE_URL': test_url, 'APP_ENV': 'test'}, capture_output=True)
        if result.returncode: raise RuntimeError('Isolated concept test migration failed; connection details withheld')
        database = PostgresDatabase(Settings(app_env='test', database_url=test_url))
        with database.engine.begin() as conn:
            conn.execute(t.collections.insert(), COLLECTIONS)
            publish_starter(conn, ROOT / 'data/editorial/learning-v9.json', ROOT / 'data/editorial/learning-v9.review.json')
            publish_starter(conn, BUNDLE, REVIEW)
        yield database
    finally:
        if database: database.close()
        subprocess.run(['sudo', '-n', '-u', 'postgres', 'dropdb', name], check=True)


def test_new_versions_keep_old_courses_and_other_modules(concept_db):
    with concept_db.engine.connect() as conn:
        result = paged_learning(conn, 'concepts')
        assert result['total'] == 7
        assert all(item['word_count'] == 8 and item['concept_questions'] == 4 for item in result['items'])
        assert {item['concept_kind'] for item in result['items']} == {'process','comparison','system'}
        assert [paged_learning(conn, 'concepts', c)['total'] for c in ['cs','ielts','toefl']] == [3,2,2]
        assert paged_learning(conn, 'pictures')['total'] == 5
        assert paged_learning(conn, 'roots')['total'] == 5
        http = get_learning(conn, 'cs', 'http-messages')
        assert http['version'] == 3 and len(http['diagram']['guide']['questions']) == 4
        assert conn.scalar(sa.select(sa.func.count()).select_from(t.groups).where(t.groups.c.slug == 'http-messages')) == 2
        summary = result['items'][0]
        assert 'guide' not in summary and 'steps' not in summary
        assert not get_learning(conn, 'ielts', 'body-map')['diagram'].get('guide')


def test_concept_directory_searches_non_preview_words_and_paginates(concept_db):
    with concept_db.engine.connect() as conn:
        result = paged_learning(conn, 'concepts', q='入渗')
        assert result['total'] == 1 and result['items'][0]['slug'] == 'water-cycle'
        assert 'infiltration' not in result['items'][0]['preview_words']
        pages = [paged_learning(conn, 'concepts', page=p, page_size=3) for p in [1,2,3]]
        assert [len(page['items']) for page in pages] == [3,3,1]
        assert len({item['id'] for page in pages for item in page['items']}) == 7


def test_api_returns_pinned_guide_and_republishing_is_idempotent(concept_db):
    with concept_db.engine.begin() as conn:
        before = conn.scalar(sa.select(sa.func.count()).select_from(t.revisions))
        first = publish_starter(conn, BUNDLE, REVIEW)
        second = publish_starter(conn, BUNDLE, REVIEW)
        assert first == second and first['groups'] == 7 and first['entries'] == 56
        assert conn.scalar(sa.select(sa.func.count()).select_from(t.revisions)) == before
    with TestClient(create_app(Settings(app_env='test'), concept_db)) as client:
        course = client.get('/api/v1/learning/lessons/toefl/research-evidence')
        assert course.status_code == 200
        assert len(course.json()['diagram']['guide']['steps']) == 5
        summary = client.get('/api/v1/learning/directory?category=concepts&collection_id=cs').json()
        assert summary['total'] == 3 and all(item['concept_questions'] == 4 for item in summary['items'])
