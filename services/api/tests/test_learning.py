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


def test_layered_release_retains_previous_versions_and_types_relations(learning_db):
    from app.content.learning import get_learning
    with learning_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            previous = get_learning(connection, 'ielts', 'act-family')
            document = deepcopy(previous['diagram'])
            report = publish_starter(connection, ROOT / 'data/editorial/learning-v2.json', ROOT / 'data/editorial/learning-v2.review.json')
            assert report['groups'] == 11 and report['entries'] == 89
            current = get_learning(connection, 'ielts', 'act-family')
            assert current['version'] == 2
            edges = current['diagram']['edges']
            assert ('active', 'activate') in {(e['source'], e['target']) for e in edges}
            assert ('activate', 'activation') in {(e['source'], e['target']) for e in edges}
            assert all(e['kind'] == 'word_family' for e in edges)
            assert connection.scalar(sa.select(t.diagrams.c.document).where(t.diagrams.c.id == connection.scalar(
                sa.select(t.groups.c.diagram_id).where(t.groups.c.id == previous['id'])))) == document
            ids = [node['revision_id'] for node in current['diagram']['nodes']]
            assert connection.scalar(sa.select(sa.func.count()).select_from(t.relations).where(
                t.relations.c.from_revision_id.in_(ids), t.relations.c.kind == 'word_family')) == 11
            assert len(list_learning(connection)) == 11
            assert len(get_learning(connection, 'ielts', 're-prefix')['diagram']['clusters']) == 3
        finally:
            transaction.rollback()


def test_memory_clusters_must_partition_the_selected_words():
    source = json.loads((ROOT / 'data/editorial/learning-v2.json').read_text())
    group = next(g for g in source['groups'] if g['slug'] == 're-prefix')
    group['diagram']['clusters'][0]['words'].append('restart')
    with pytest.raises(ValidationError, match='partition'):
        EditorialBundle.model_validate(source)


def test_kitchen_release_extends_content_and_counts_topics_not_old_versions(learning_db):
    from app.content.learning import get_learning
    from app.catalog.repository import published_groups
    with learning_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            report = publish_starter(connection, ROOT / 'data/editorial/learning-v3.json', ROOT / 'data/editorial/learning-v3.review.json')
            assert report['groups'] == 12 and report['entries'] == 99
            lesson = get_learning(connection, 'ielts', 'kitchen-map')
            assert lesson['category'] == 'pictures' and lesson['diagram']['layout'] == 'kitchen'
            assert len(lesson['words']) == 10
            notes = lesson['diagram']['teaching']
            assert notes['cupboard']['phonetic'] == 'ˈkʌb.əd'
            assert notes['drawer']['syllables'] == ['drawer']
            assert all('Cambridge' in n['phonetic_note'] for n in notes.values())
            assert all(w['word'] in w['answer'] and '___' in w['prompt'] for w in lesson['words'])
            counts = {c:len(published_groups(connection,c)) for c in ('ielts','toefl','cs')}
            assert counts == {'ielts':8,'toefl':2,'cs':2}
            assert len(list_learning(connection)) == 12
            before = connection.scalar(sa.select(sa.func.count()).select_from(t.revisions))
            publish_starter(connection, ROOT / 'data/editorial/learning-v3.json', ROOT / 'data/editorial/learning-v3.review.json')
            assert connection.scalar(sa.select(sa.func.count()).select_from(t.revisions)) == before
        finally:
            transaction.rollback()


def test_airport_release_keeps_contexts_distinct_and_previous_topics_unchanged(learning_db):
    from app.content.learning import get_learning
    from app.catalog.repository import published_groups
    with learning_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            publish_starter(connection, ROOT / 'data/editorial/learning-v4.json', ROOT / 'data/editorial/learning-v4.review.json')
            lesson = get_learning(connection, 'ielts', 'airport-map')
            assert lesson['category'] == 'pictures' and lesson['diagram']['layout'] == 'airport'
            assert len(lesson['words']) == 12
            notes = lesson['diagram']['teaching']
            assert '停机坪' in notes['runway']['caution']
            assert 'boarding pass' in notes['ticket']['caution']
            assert 'Oxford' in notes['conveyor']['phonetic_note']
            assert all(w['evidence'] and w['word'] in w['answer'] for w in lesson['words'])
            airport_counter = next(w for w in lesson['words'] if w['word'] == 'counter')
            mall_counter = next(w for w in get_learning(connection, 'ielts', 'mall-map')['words'] if w['word'] == 'counter')
            assert airport_counter['domain'] != mall_counter['domain']
            assert len(published_groups(connection,'ielts')) == 9
            assert len(list_learning(connection)) == 13
            assert sum(item['word_count'] for item in list_learning(connection)) == 111
        finally:
            transaction.rollback()


def test_expanded_able_keeps_distinct_families_and_original_topics(learning_db):
    from app.content.learning import get_learning
    with learning_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            report = publish_starter(connection, ROOT / 'data/editorial/learning-v5.json', ROOT / 'data/editorial/learning-v5.review.json')
            assert (report['groups'], report['entries']) == (13, 132)
            lesson = get_learning(connection, 'ielts', 'able-suffix')
            assert len(lesson['words']) == 29
            assert [w['word'] for w in lesson['words'][:3]] == ['ability', 'arable', 'disable']
            groups = lesson['diagram']['clusters']
            assert [len(g['words']) for g in groups] == [8, 8, 8, 5]
            assert len({w for g in groups for w in g['words']}) == 29
            notes = lesson['diagram']['teaching']
            assert '不能合并为同一个词源' in notes['able']['origin_note']
            assert '直接拼接' in notes['rehabilitate']['caution']
            assert '-ible' in notes['possible']['origin_note']
            assert '不是简单去 e' in notes['impossibility']['memory']
            assert all('___' in w['prompt'] and w['word'] in w['answer'] for w in lesson['words'])
            assert sum(item['word_count'] for item in list_learning(connection)) == 132
            assert len(get_learning(connection, 'ielts', 'act-family')['words']) == 12
        finally:
            transaction.rollback()


def test_one_morphological_core_per_lesson(learning_db):
    from app.content.learning import get_learning
    with learning_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            report = publish_starter(connection, ROOT / 'data/editorial/learning-v7.json', ROOT / 'data/editorial/learning-v7.review.json')
            assert (report['groups'], report['entries']) == (15, 132)
            suffix = get_learning(connection, 'ielts', 'able-suffix')
            ability = get_learning(connection, 'ielts', 'able-family')
            possible = get_learning(connection, 'ielts', 'possible-family')
            words = lambda lesson: {w['word'] for w in lesson['words']}
            assert [len(words(s)) for s in (suffix, ability, possible)] == [16, 8, 5]
            assert words(suffix).isdisjoint(words(ability)) and words(suffix).isdisjoint(words(possible))
            assert 'possible' not in words(suffix) and 'ability' not in words(suffix)
            assert ability['kind'] == possible['kind'] == 'word_family'
            assert suffix['kind'] == 'affix'
            assert len(list_learning(connection)) == 15
            assert sum(g['word_count'] for g in list_learning(connection)) == 132
        finally:
            transaction.rollback()


def test_able_rule_tree_has_a_single_root_and_explained_continuous_senses(learning_db):
    from app.content.learning import get_learning
    with learning_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            report = publish_starter(connection, ROOT / 'data/editorial/learning-v8.json', ROOT / 'data/editorial/learning-v8.review.json')
            assert (report['groups'], report['entries']) == (15, 131)
            lesson = get_learning(connection, 'ielts', 'able-family')
            diagram = lesson['diagram']
            assert diagram['root_word'] == 'able' and not diagram.get('clusters')
            assert len(lesson['words']) == 7 and len(diagram['edges']) == 6
            assert {(e['source'], e['target']) for e in diagram['edges']} == {
                ('able','ability'), ('ability','inability'), ('able','unable'),
                ('able','enable'), ('able','disable'), ('disable','disabled')}
            assert all(e['explanation'] for e in diagram['edges'])
            words = {w['word']:w for w in lesson['words']}
            assert 'rehabilitate' not in words and 'possible' not in words
            assert words['disabled']['definition_zh'] == '已禁用的'
            assert words['disabled']['domain'] == words['disable']['domain'] == 'ability-device-state'
            assert len(get_learning(connection,'ielts','able-suffix')['words']) == 16
        finally:
            transaction.rollback()


@pytest.mark.parametrize('broken', ['clusters', 'missing_rule', 'two_parents', 'cycle', 'no_explanation'])
def test_rule_tree_rejects_piles_and_unexplained_relations(broken):
    from app.content.editorial import GroupDraft
    group = deepcopy(next(g for g in json.loads((ROOT / 'data/editorial/learning-v8.json').read_text())['groups'] if g['slug']=='able-family'))
    diagram = group['diagram']
    if broken == 'clusters':
        diagram['clusters']=[{'id':'pile','label':'unrelated pile','words':[w['word'] for w in group['senses']]}]
    elif broken == 'missing_rule':
        diagram['edges'].pop()
    elif broken == 'two_parents':
        diagram['edges'][-1]['target']='ability'
    elif broken == 'cycle':
        diagram['edges'][0]['source']='inability'
    else:
        diagram['edges'][0].pop('explanation')
    with pytest.raises(ValidationError):
        GroupDraft.model_validate(group)


def test_generic_trees_merge_able_and_suffix_without_losing_words_or_other_modules(learning_db):
    from app.content.learning import get_learning
    from app.catalog.repository import published_groups
    with learning_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            # Exercise an actual upgrade, so the retired published suffix still exists.
            publish_starter(connection, ROOT / 'data/editorial/learning-v8.json', ROOT / 'data/editorial/learning-v8.review.json')
            report = publish_starter(connection, ROOT / 'data/editorial/learning-v9.json', ROOT / 'data/editorial/learning-v9.review.json')
            assert (report['groups'], report['entries']) == (14, 131)
            listing = list_learning(connection)
            assert len(listing) == 14 and sum(g['word_count'] for g in listing) == 131
            assert len(published_groups(connection, 'ielts')) == 10
            assert not any(item['slug'] == 'able-suffix' for item in listing)
            able = get_learning(connection, 'ielts', 'able-family')
            alias = get_learning(connection, 'ielts', 'able-suffix')
            assert alias['id'] == able['id'] and alias['slug'] == 'able-family'
            assert len(able['words']) == 23 and len(able['diagram']['tree']['nodes']) == 27
            assert {'able', 'ability', 'enable', 'readable', 'viable'} <= {w['word'] for w in able['words']}
            assert 'possible' not in {w['word'] for w in able['words']}
            for item in listing:
                lesson = get_learning(connection, item['collection_id'], item['slug'])
                if item['category'] == 'roots':
                    assert lesson['diagram']['tree'] and not lesson['diagram'].get('clusters')
                    assert all(e['explanation'] for e in lesson['diagram']['tree']['edges'])
            # Publications are immutable and idempotent.
            assert publish_starter(connection, ROOT / 'data/editorial/learning-v9.json', ROOT / 'data/editorial/learning-v9.review.json') == report
        finally:
            transaction.rollback()


@pytest.mark.parametrize('broken', ['duplicate_id', 'missing_word', 'duplicate_word', 'cycle', 'missing_explanation', 'historical_without_source', 'dangling_edge', 'fake_word', 'empty_rule'])
def test_generic_tree_rejects_invalid_node_edge_data(broken):
    from app.content.editorial import GroupDraft
    group = deepcopy(next(g for g in json.loads((ROOT / 'data/editorial/learning-v9.json').read_text())['groups'] if g['slug']=='able-family'))
    tree = group['diagram']['tree']
    if broken == 'duplicate_id': tree['nodes'][1]['id'] = tree['nodes'][0]['id']
    elif broken == 'missing_word': tree['nodes'].pop()
    elif broken == 'duplicate_word': tree['nodes'][-1]['word'] = 'able'
    elif broken == 'cycle': tree['edges'][0]['source'] = 'inability'
    elif broken == 'missing_explanation': tree['edges'][0]['explanation'] = ' '
    elif broken == 'historical_without_source': next(e for e in tree['edges'] if e['basis']=='historical').pop('evidence')
    elif broken == 'dangling_edge': tree['edges'][0]['source'] = 'missing'
    elif broken == 'empty_rule':
        tree['nodes'].append({'id':'empty-rule','kind':'rule','title':'empty','meaning':'empty'})
        tree['edges'].append({'source':tree['root_id'],'target':'empty-rule','label':'empty','explanation':'empty','basis':'grouping'})
    else: tree['nodes'][0]['word'] = 'madeup'
    with pytest.raises(ValidationError): GroupDraft.model_validate(group)


def package_file(tmp_path, group, name):
    import hashlib
    source = json.loads((ROOT / 'data/editorial/learning-v9.json').read_text())
    source['groups'] = [deepcopy(group)]
    bundle_path = tmp_path / (name + '.v1.json')
    review_path = bundle_path.with_suffix('.review.json')
    bundle_path.write_text(json.dumps(source, ensure_ascii=False))
    review = json.loads((ROOT / 'data/editorial/learning-v9.review.json').read_text())
    review.update(bundle_sha256=hashlib.sha256(bundle_path.read_bytes()).hexdigest(),
                  reviewer_ref='isolated-test-only', group_keys=[f"{group['collection_id']}/{group['slug']}/v{group['version']}"])
    review_path.write_text(json.dumps(review))
    return bundle_path, review_path


def test_directory_pages_current_courses_and_searches_words_outside_preview(learning_db):
    from app.content.learning import paged_learning
    with learning_db.engine.connect() as connection:
        transaction = connection.begin()
        try:
            publish_starter(connection, ROOT / 'data/editorial/learning-v9.json', ROOT / 'data/editorial/learning-v9.review.json')
            pages = [paged_learning(connection, page=n, page_size=2) for n in [1,2,3]]
            assert all(p['total']==5 for p in pages)
            assert [len(p['items']) for p in pages]==[2,2,1]
            assert len({item['slug'] for p in pages for item in p['items']})==5
            assert not any(item['slug']=='able-suffix' for p in pages for item in p['items'])
            for query in ['DISABLED', '禁用']:
                found = paged_learning(connection, q=query)
                assert found['total']==1 and found['items'][0]['slug']=='able-family'
                assert 'disabled' not in found['items'][0]['preview_words']
            assert paged_learning(connection, collection_id='toefl')['total']==1
            assert paged_learning(connection, category_filter='pictures')['total']==5
            assert paged_learning(connection, category_filter='concepts', collection_id='cs')['total']==2
            assert 'able-family' in {item['slug'] for item in paged_learning(connection,q='-able')['items']}
            assert paged_learning(connection, q='%')['total']==0
            assert paged_learning(connection, q='_')['total']==0
            assert paged_learning(connection, page=100)['items']==[]
        finally:
            transaction.rollback()
    with TestClient(create_app(Settings(app_env='test'), learning_db)) as client:
        for suffix in ['page=0','page_size=49','q='+'a'*81,'collection_id=other','category=other']:
            assert client.get('/api/v1/learning/directory?'+suffix).status_code==422
        assert client.get('/api/v1/learning/directory').json()['total']==4


def test_independent_packages_preflight_and_atomic_incremental_publication(learning_db, tmp_path):
    from app.content.packages import package_paths, check_packages, publish_packages
    from app.content.learning import get_learning
    groups={g['slug']:g for g in json.loads((ROOT/'data/editorial/learning-v9.json').read_text())['groups']}
    one=package_file(tmp_path, groups['able-family'], 'able')
    two=package_file(tmp_path, groups['possible-family'], 'possible')
    paths=package_paths(directory=tmp_path)
    assert len(check_packages(paths))==2
    with learning_db.engine.connect() as connection:
        transaction=connection.begin()
        try:
            reports=publish_packages(connection, paths)
            assert [r['groups'] for r in reports]==[1,1]
            assert len(get_learning(connection,'ielts','able-family')['words'])==23
            assert len(get_learning(connection,'ielts','possible-family')['words'])==5
            assert publish_packages(connection, paths)==reports
        finally:
            transaction.rollback()
    with pytest.raises(ValueError): check_packages([one,one])
    # A later immutable-version conflict must undo the earlier valid publication.
    bad=deepcopy(groups['act-family']);bad['version']=1;bad['senses'][0]['definition_zh']='测试冲突，不用于生产'
    bad_path=package_file(tmp_path,bad,'conflict')
    with learning_db.engine.begin() as connection:
        with pytest.raises(ValueError):
            publish_packages(connection,[two,bad_path])
        assert get_learning(connection,'ielts','possible-family') is None
    with learning_db.engine.connect() as connection:
        assert get_learning(connection,'ielts','possible-family') is None
    review=json.loads(two[1].read_text());review['source_urls']=[];two[1].write_text(json.dumps(review))
    with pytest.raises(ValueError, match='source index'): check_packages([two])


def test_directory_defaults_remain_bounded_when_courses_exceed_a_page(learning_db, tmp_path):
    from app.content.packages import publish_packages
    from app.content.learning import paged_learning
    template=next(g for g in json.loads((ROOT/'data/editorial/learning-v9.json').read_text())['groups'] if g['slug']=='possible-family')
    paths=[]
    for index in range(13):
        group=deepcopy(template);group['slug']=f'directory-fixture-{index:02d}'
        paths.append(package_file(tmp_path,group,group['slug']))
    with learning_db.engine.connect() as connection:
        transaction=connection.begin()
        try:
            publish_packages(connection,paths)
            first=paged_learning(connection);second=paged_learning(connection,page=2)
            assert first['total']==second['total']==17
            assert [len(first['items']),len(second['items'])]==[12,5]
            assert len({item['id'] for item in first['items']+second['items']})==17
            assert all(len(item['preview_words'])<=4 and 'diagram' not in item and 'words' not in item for item in first['items'])
            assert len(json.dumps(first['items'],ensure_ascii=False))<20000
        finally:
            transaction.rollback()
