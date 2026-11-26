"""A bounded, explicitly source-checked starter release. No automatic approval."""
from datetime import datetime, timezone
import hashlib
import json

import sqlalchemy as sa

from app.content import models as t
from app.content.editorial import apply_editorial, load_bundle
from app.content.normalization import checksum, stable_id


def publish_starter(connection, bundle_path, review_path):
    bundle = load_bundle(bundle_path)
    review = json.loads(review_path.read_text())
    digest = hashlib.sha256(bundle_path.read_bytes()).hexdigest()
    keys = sorted(f'{g.collection_id}/{g.slug}/v{g.version}' for g in bundle.groups)
    if review.get('bundle_sha256') != digest or sorted(review.get('group_keys', [])) != keys:
        raise ValueError('Source review does not match this exact content version')
    required = {'definitions', 'examples', 'morphology', 'origin_vs_mnemonic', 'visual_positions', 'provenance'}
    if set(review.get('checks', {})) != required or not all(value is True for value in review['checks'].values()):
        raise ValueError('Incomplete source-check receipt')
    if review.get('method') != 'project-source-check' or not review.get('reviewer_ref'):
        raise ValueError('A truthful project source-check record is required')
    connection.execute(sa.text('SELECT pg_advisory_xact_lock(730031)'))
    result = apply_editorial(connection, bundle)
    release_id = result['release_id']
    release = connection.execute(sa.select(t.releases).where(t.releases.c.id == release_id)).mappings().one()
    manifest = release['manifest']
    if release['checksum'] != checksum(manifest):
        raise ValueError('Release manifest checksum mismatch')
    if release['status'] != 'published':
        revisions = manifest['sense_revision_ids']
        connection.execute(t.revisions.update().where(t.revisions.c.id.in_(revisions)).values(review_status='approved'))
        connection.execute(t.exercises.update().where(t.exercises.c.id.in_(manifest['exercise_ids'])).values(review_status='approved'))
        connection.execute(t.groups.update().where(t.groups.c.id.in_(manifest['group_ids'])).values(review_status='approved'))
        connection.execute(t.relations.update().where(t.relations.c.from_revision_id.in_(revisions), t.relations.c.to_revision_id.in_(revisions)).values(review_status='approved'))
        connection.execute(t.releases.update().where(t.releases.c.id == release_id).values(
            status='published', reviewer_ref=review['reviewer_ref'], approved_at=datetime.now(timezone.utc)))
    return dict(release_id=release_id, groups=len(bundle.groups), entries=sum(len(g.senses) for g in bundle.groups),
                status='published', review_method='project-source-check', bundle_sha256=digest)


def category(document):
    if document['kind'] == 'branches':
        return 'roots'
    if document['kind'] == 'anatomy' or document.get('layout') in ('room', 'mall', 'kitchen', 'airport'):
        return 'pictures'
    return 'concepts'


def published_query():
    invalid = sa.exists(sa.select(1).select_from(t.group_members.join(t.revisions)).where(
        t.group_members.c.group_id == t.groups.c.id, t.revisions.c.review_status != 'approved'))
    return sa.select(t.groups.c.id, t.groups.c.collection_id, t.groups.c.slug, t.groups.c.title,
        t.groups.c.kind, t.groups.c.version, t.groups.c.learning_goal,
        t.diagrams.c.document, t.releases.c.id.label('release_id')).select_from(
        t.groups.join(t.release_groups).join(t.releases).join(t.diagrams, t.groups.c.diagram_id == t.diagrams.c.id)).where(
        t.groups.c.review_status == 'approved', t.releases.c.status == 'published', ~invalid)


def list_learning(connection):
    rows = connection.execute(published_query().order_by(t.groups.c.collection_id, t.groups.c.slug, t.groups.c.version.desc())).mappings()
    seen, items = set(), []
    for row in rows:
        key = (row['collection_id'], row['slug'])
        if key in seen:
            continue
        seen.add(key)
        items.append({key: row[key] for key in ('id', 'collection_id', 'slug', 'title', 'kind', 'version', 'learning_goal')} | {
            'category': category(row['document']), 'word_count': len(row['document']['nodes']),
            'preview_words': [node['word'] for node in row['document']['nodes'][:4]],
            'focus': row['document'].get('focus', row['title']),
            'layout': row['document'].get('layout'), 'diagram_kind': row['document']['kind']})
    return items


def get_learning(connection, collection_id, slug):
    row = connection.execute(published_query().where(t.groups.c.collection_id == collection_id, t.groups.c.slug == slug)
        .order_by(t.groups.c.version.desc()).limit(1)).mappings().first()
    if row is None:
        return None
    members = connection.execute(sa.select(t.revisions, t.lexemes.c.lemma.label('word'), t.senses.c.sense_key, t.senses.c.domain,
        t.examples.c.text_en.label('example_en'), t.examples.c.text_zh.label('example_zh'),
        t.exercises.c.prompt, t.exercises.c.answer, t.exercises.c.rubric).select_from(
        t.group_members.join(t.revisions).join(t.senses).join(t.lexemes).join(t.examples, t.examples.c.revision_id == t.revisions.c.id)
        .join(t.exercises, t.exercises.c.revision_id == t.revisions.c.id)).where(
        t.group_members.c.group_id == row['id'], t.exercises.c.review_status == 'approved').order_by(t.group_members.c.position)).mappings()
    words = [{key: item[key] for key in ('id', 'word', 'pos', 'domain', 'definition_zh', 'definition_en', 'evidence',
        'example_en', 'example_zh', 'prompt', 'answer', 'rubric')} for item in members]
    if len(words) != len(row['document']['nodes']):
        raise ValueError('Incomplete published lesson')
    return {key: row[key] for key in ('id', 'collection_id', 'slug', 'title', 'kind', 'version', 'learning_goal', 'release_id')} | {
        'category': category(row['document']), 'diagram': row['document'], 'words': words, 'review_method': 'project-source-check'}
