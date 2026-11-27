"""A bounded, explicitly source-checked starter release. No automatic approval."""
from datetime import datetime, timezone
import hashlib
import json

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, distinct_on

from app.content import models as t
from app.content.editorial import apply_editorial, load_bundle
from app.content.normalization import checksum, stable_id


def checked_package(bundle_path, review_path):
    """Validate a package and its exact review without touching a database."""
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
    urls = set()
    for group in bundle.groups:
        urls.update(str(url) for sense in group.senses for url in sense.evidence)
        if group.diagram.guide:
            urls.update(map(str, group.diagram.guide.evidence))
        if group.diagram.origin:
            urls.update(map(str, group.diagram.origin.evidence))
        for note in (group.diagram.teaching or {}).values():
            urls.update(map(str, note.origin_evidence or []))
        if group.diagram.tree:
            urls.update(str(url) for edge in group.diagram.tree.edges for url in (edge.evidence or []))
    if not urls <= set(review.get('source_urls', [])):
        raise ValueError('The review source index does not cover this package')
    return bundle, review, digest


def publish_starter(connection, bundle_path, review_path):
    bundle, review, digest = checked_package(bundle_path, review_path)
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
    if document.get('image') or document['kind'] == 'anatomy' or document.get('layout') in ('room', 'mall', 'kitchen', 'airport'):
        return 'pictures'
    return 'concepts'


def published_query():
    invalid = sa.exists(sa.select(1).select_from(t.group_members.join(t.revisions)).where(
        t.group_members.c.group_id == t.groups.c.id, t.revisions.c.review_status != 'approved'))
    release_id = sa.select(t.releases.c.id).select_from(t.release_groups.join(t.releases)).where(
        t.release_groups.c.group_id == t.groups.c.id, t.releases.c.status == 'published').limit(1).correlate(t.groups).scalar_subquery()
    return sa.select(t.groups.c.id, t.groups.c.collection_id, t.groups.c.slug, t.groups.c.title,
        t.groups.c.kind, t.groups.c.version, t.groups.c.learning_goal,
        t.diagrams.c.document, release_id.label('release_id')).select_from(
        t.groups.join(t.diagrams, t.groups.c.diagram_id == t.diagrams.c.id)).where(
        t.groups.c.review_status == 'approved', release_id.is_not(None), ~invalid)


def directory_document():
    """Shared SQL projection: count/preview/labels, never the full teaching tree."""
    doc = t.diagrams.c.document
    return sa.func.jsonb_build_object('kind', doc['kind'], 'image', doc['image'],
            'layout', doc['layout'], 'focus', doc['focus'],
            'concept_kind', doc['guide']['kind'],
            'concept_questions', sa.func.coalesce(sa.func.jsonb_array_length(doc['guide']['questions']), 0),
            'aliases', sa.func.coalesce(doc['aliases'], sa.literal([], type_=JSONB)),
            'word_count', sa.func.jsonb_array_length(doc['nodes']),
            'preview_words', sa.func.jsonb_path_query_array(doc, sa.literal_column("'$.nodes[0 to 3].word'")),
            'branch_labels', sa.func.jsonb_path_query_array(doc, sa.literal_column(
                "'$.tree.edges[*] ? (@.source == $.tree.root_id).label'"))).cast(JSONB).label('document')


def published_rows(connection, metadata_only=False, directory_only=False):
    query = published_query()
    if metadata_only:
        # Counts and navigation need aliases, not every example/teaching/tree document.
        query = query.with_only_columns(t.groups.c.id, t.groups.c.collection_id,
            t.groups.c.slug, t.groups.c.title, t.groups.c.version,
            sa.func.jsonb_build_object('aliases', sa.func.coalesce(
                t.diagrams.c.document['aliases'], sa.literal([], type_=JSONB))).label('document'))
    elif directory_only:
        # The directory needs four preview words and the root branch labels, not
        # every teaching note and rule explanation. Extract only those fields in
        # SQL so a directory request never transfers every published tree.
        summary = directory_document()
        query = query.with_only_columns(t.groups.c.id, t.groups.c.collection_id,
            t.groups.c.slug, t.groups.c.title, t.groups.c.kind, t.groups.c.version,
            t.groups.c.learning_goal, summary)
    query = query.ext(distinct_on(t.groups.c.collection_id, t.groups.c.slug))
    rows = connection.execute(query.order_by(t.groups.c.collection_id, t.groups.c.slug, t.groups.c.version.desc())).mappings()
    latest = {}
    for row in rows:
        latest.setdefault((row['collection_id'], row['slug']), row)
    aliases = {(row['collection_id'], alias) for row in latest.values() for alias in row['document'].get('aliases', [])}
    return [row for key, row in latest.items() if key not in aliases]


def list_learning(connection):
    items = []
    for row in published_rows(connection, directory_only=True):
        items.append({key: row[key] for key in ('id', 'collection_id', 'slug', 'title', 'kind', 'version', 'learning_goal')} | {
            'category': category(row['document']), 'word_count': row['document']['word_count'],
            'preview_words': row['document']['preview_words'][:4],
            'focus': row['document'].get('focus') or row['title'],
            'branch_labels': row['document']['branch_labels'][:4],
            'concept_kind': row['document'].get('concept_kind'), 'concept_questions': row['document'].get('concept_questions', 0),
            'layout': row['document'].get('layout'), 'diagram_kind': row['document']['kind'], 'image': row['document'].get('image')})
    return items


def paged_learning(connection, category_filter='roots', collection_id=None, q='', page=1, page_size=12):
    """Filter/paginate current visible summaries in SQL, including non-preview words."""
    doc = t.diagrams.c.document
    # Count/filter only lightweight identity fields. Build card previews after LIMIT.
    # Collection identity is stable across versions and alias owners. Restrict it
    # before the shared/materialized CTE so a CS filter need not decompress every
    # unrelated root document. Category/search still follow latest-version choice.
    published = published_query()
    if collection_id:
        published = published.where(t.groups.c.collection_id == collection_id)
    latest = published.with_only_columns(t.groups.c.id, t.groups.c.collection_id,
        t.groups.c.slug, t.groups.c.title, t.groups.c.kind, t.groups.c.version,
        t.groups.c.learning_goal, t.groups.c.diagram_id,
        doc['image'].label('image'), doc['kind'].astext.label('diagram_kind'), doc['layout'].astext.label('layout'),
        doc['focus'].astext.label('focus'), sa.func.coalesce(doc['aliases'], sa.literal([],type_=JSONB)).label('aliases')
    ).ext(distinct_on(t.groups.c.collection_id,t.groups.c.slug)).order_by(
        t.groups.c.collection_id,t.groups.c.slug,t.groups.c.version.desc()).cte('latest_lessons')
    owner = latest.alias('alias_owner')
    aliases = sa.select(owner.c.collection_id,
        sa.func.jsonb_array_elements_text(owner.c.aliases).label('slug')).cte('course_aliases')
    hidden = sa.exists(sa.select(1).select_from(aliases).where(aliases.c.collection_id == latest.c.collection_id,
        aliases.c.slug == latest.c.slug))
    category_column = sa.case((latest.c.diagram_kind == 'branches', 'roots'),
        (sa.or_(latest.c.diagram_kind == 'anatomy', latest.c.image.is_not(None), latest.c.layout.in_(['room','mall','kitchen','airport'])), 'pictures'),
        else_='concepts')
    query = sa.select(latest, category_column.label('category')).where(~hidden)
    if category_filter:
        query = query.where(category_column == category_filter)
    if collection_id:
        query = query.where(latest.c.collection_id == collection_id)
    if q:
        # Memberships pin the exact published revisions. Search beyond the four cover words.
        matches_word = sa.exists(sa.select(1).select_from(t.group_members.join(t.revisions).join(
            t.senses).join(t.lexemes)).where(t.group_members.c.group_id == latest.c.id,
                sa.or_(t.lexemes.c.normalized_key.contains((q.strip('-') or q).lower(), autoescape=True),
                       t.revisions.c.definition_zh.contains(q, autoescape=True))))
        query = query.where(sa.or_(latest.c.title.contains(q, autoescape=True),
            latest.c.slug.contains(q.lower(), autoescape=True),
            latest.c.focus.contains(q, autoescape=True), matches_word))
    total = connection.scalar(sa.select(sa.func.count()).select_from(query.subquery()))
    selected = query.order_by(latest.c.collection_id, latest.c.slug).offset(
        (page - 1) * page_size).limit(page_size).cte('directory_page')
    rows = connection.execute(sa.select(selected, directory_document()).select_from(
        selected.join(t.diagrams,selected.c.diagram_id == t.diagrams.c.id)).order_by(selected.c.collection_id,selected.c.slug)).mappings()
    items = []
    for row in rows:
        data = row['document']
        items.append({key:row[key] for key in ('id','collection_id','slug','title','kind','version','learning_goal','category')} | {
            'word_count':data['word_count'], 'preview_words':data['preview_words'],
            'focus':data.get('focus') or row['title'], 'branch_labels':data['branch_labels'][:4],
            'concept_kind':data.get('concept_kind'), 'concept_questions':data.get('concept_questions', 0),
            'layout':data.get('layout'), 'diagram_kind':data['kind'], 'image':data.get('image')})
    return dict(items=items, total=total, page=page, page_size=page_size)


def get_learning(connection, collection_id, slug):
    alias_match = t.diagrams.c.document['aliases'].contains([slug])
    row = connection.execute(published_query().where(t.groups.c.collection_id == collection_id,
        sa.or_(t.groups.c.slug == slug, alias_match)).order_by(
            sa.case((alias_match, 0), else_=1), t.groups.c.version.desc()).limit(1)).mappings().first()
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
