import sqlalchemy as sa
from app.content import models as t
from app.content.normalization import normalize


def active_records():
    # The pointer has exactly one key. Restrict it explicitly so PostgreSQL does
    # not estimate hundreds of pointer rows or scan every historical batch.
    return t.import_memberships.join(t.catalog_state, sa.and_(
        t.catalog_state.c.id == 1,
        t.import_memberships.c.run_id == t.catalog_state.c.run_id,
    )).join(t.records, t.import_memberships.c.record_id == t.records.c.id)


def published_groups(connection, collection_id):
    from app.content.learning import published_rows
    return [{key: item[key] for key in ('id', 'title', 'version')}
            for item in published_rows(connection, metadata_only=True) if item['collection_id'] == collection_id]


def list_collections(connection):
    result = []
    # Counts are immutable facts of the active import manifest, committed with
    # its memberships. Do not rescan the raw-payload heap on every navigation.
    report = connection.scalar(sa.select(t.runs.c.report).select_from(t.runs.join(
        t.catalog_state, t.runs.c.id == t.catalog_state.c.run_id)).where(t.catalog_state.c.id == 1))
    counts = report['collection_lexemes'] if report else {}
    from app.content.learning import published_rows
    visible = published_rows(connection, metadata_only=True)
    for item in connection.execute(sa.select(t.collections).order_by(sa.case((t.collections.c.id == 'ielts', 0), (t.collections.c.id == 'toefl', 1), else_=2))).mappings():
        imported = counts.get(item['id'], 0)
        published = sum(row['collection_id'] == item['id'] for row in visible)
        result.append(dict(item, imported_lexemes=imported, published_groups=published, publication_status='available' if published else 'preparing'))
    return result


def list_entries(connection, collection_id, q, page, page_size):
    query = sa.select(t.lexemes.c.id.label('lexeme_id'), t.lexemes.c.lemma.label('word'), t.records.c.translation,
        t.records.c.phonetic, t.records.c.review_status, t.snapshots.c.source_id, t.snapshots.c.revision.label('source_revision'),
        t.snapshots.c.license, t.snapshots.c.checksum.label('source_checksum'),
        sa.func.row_number().over(partition_by=t.lexemes.c.id, order_by=(t.snapshots.c.priority, t.records.c.id)).label('rank')
    ).select_from(active_records().join(t.lexemes, t.records.c.lexeme_id == t.lexemes.c.id).join(
        t.snapshots, t.records.c.snapshot_id == t.snapshots.c.id)).where(t.import_memberships.c.collection_id == collection_id)
    if q:
        # Bind parameters and escape %, _ and the escape character as literal text.
        query = query.where(sa.or_(t.lexemes.c.normalized_key.contains(normalize(q), autoescape=True), t.records.c.translation.contains(q, autoescape=True)))
    ranked = query.subquery()
    filtered = sa.select(ranked).where(ranked.c.rank == 1).subquery()
    total = connection.scalar(sa.select(sa.func.count()).select_from(filtered))
    rows = connection.execute(sa.select(filtered).order_by(filtered.c.word, filtered.c.lexeme_id).offset((page - 1) * page_size).limit(page_size)).mappings()
    return dict(items=[{k: v for k, v in row.items() if k != 'rank'} for row in rows], total=total, page=page, page_size=page_size,
                review_status='imported', notice='原始导入词表，释义未经过教学审核，不代表可学习课程。')
