"""SQLAlchemy Core schema. Historical migration DDL is frozen separately."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB
from app.database import Base

m = Base.metadata


def identity():
    return sa.Column('id', sa.String(64), primary_key=True)


def ref(name, target, **kwargs):
    return sa.Column(name, sa.String(64), sa.ForeignKey(target, ondelete='RESTRICT'), nullable=False, **kwargs)


def status():
    return sa.Column('review_status', sa.String(16), nullable=False, server_default='draft')


def review_check(name):
    return sa.CheckConstraint("review_status IN ('draft', 'in_review', 'approved')", name=name)


collections = sa.Table('collections', m, identity(),
    sa.Column('name', sa.Text, nullable=False), sa.Column('english_name', sa.Text, nullable=False),
    sa.Column('subtitle', sa.Text, nullable=False), sa.Column('description', sa.Text, nullable=False),
    sa.Column('themes', JSONB, nullable=False),
    sa.CheckConstraint("id IN ('ielts','toefl','cs')", name='collections_supported'))

snapshots = sa.Table('source_snapshots', m, identity(),
    sa.Column('source_id', sa.String(80), nullable=False), sa.Column('repository', sa.Text, nullable=False),
    sa.Column('revision', sa.String(80), nullable=False), sa.Column('license', sa.Text, nullable=False),
    sa.Column('checksum', sa.String(64), nullable=False), sa.Column('priority', sa.Integer, nullable=False),
    sa.UniqueConstraint('source_id', 'checksum', name='snapshot_source_checksum'))

lexemes = sa.Table('lexemes', m, identity(),
    sa.Column('normalized_key', sa.Text, nullable=False, unique=True),
    sa.Column('lemma', sa.Text, nullable=False),
    sa.Column('language', sa.String(8), nullable=False, server_default='en'))

records = sa.Table('import_records', m, identity(),
    ref('snapshot_id', 'source_snapshots.id'), ref('lexeme_id', 'lexemes.id'),
    sa.Column('row_number', sa.Integer, nullable=False), sa.Column('raw_payload', JSONB, nullable=False),
    sa.Column('translation', sa.Text, nullable=False), sa.Column('phonetic', sa.Text, nullable=False),
    sa.Column('review_status', sa.String(16), nullable=False, server_default='imported'),
    sa.CheckConstraint("review_status = 'imported'", name='import_is_not_review'),
    sa.UniqueConstraint('snapshot_id', 'row_number', name='record_source_row'))
sa.Index('ix_import_records_lexeme', records.c.lexeme_id)

runs = sa.Table('import_runs', m, identity(),
    sa.Column('manifest', JSONB, nullable=False), sa.Column('report', JSONB, nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))

import_memberships = sa.Table('import_memberships', m,
    ref('run_id', 'import_runs.id', primary_key=True),
    ref('collection_id', 'collections.id', primary_key=True),
    ref('record_id', 'import_records.id', primary_key=True))

catalog_state = sa.Table('catalog_state', m,
    sa.Column('id', sa.Integer, primary_key=True), ref('run_id', 'import_runs.id'),
    sa.CheckConstraint('id = 1', name='catalog_single_pointer'))

senses = sa.Table('senses', m, identity(), ref('lexeme_id', 'lexemes.id'),
    sa.Column('sense_key', sa.String(120), nullable=False), sa.Column('domain', sa.String(80), nullable=False),
    sa.UniqueConstraint('lexeme_id', 'sense_key', 'domain', name='sense_identity'))

revisions = sa.Table('sense_revisions', m, identity(), ref('sense_id', 'senses.id'),
    sa.Column('version', sa.Integer, nullable=False), sa.Column('pos', sa.String(40), nullable=False),
    sa.Column('definition_zh', sa.Text, nullable=False), sa.Column('definition_en', sa.Text, nullable=False),
    sa.Column('evidence', JSONB, nullable=False), status(),
    sa.CheckConstraint('version > 0', name='sense_positive_version'), review_check('sense_review_status'),
    sa.UniqueConstraint('sense_id', 'version', name='sense_version'))

memberships = sa.Table('collection_memberships', m,
    ref('collection_id', 'collections.id', primary_key=True), ref('sense_id', 'senses.id', primary_key=True))

examples = sa.Table('examples', m, identity(), ref('revision_id', 'sense_revisions.id'),
    sa.Column('text_en', sa.Text, nullable=False), sa.Column('text_zh', sa.Text, nullable=False),
    sa.Column('attribution', sa.Text, nullable=False))

relations = sa.Table('relations', m, identity(),
    ref('from_revision_id', 'sense_revisions.id'), ref('to_revision_id', 'sense_revisions.id'),
    sa.Column('kind', sa.String(24), nullable=False), sa.Column('evidence', sa.Text, nullable=False), status(),
    sa.CheckConstraint("kind IN ('word_family','contrast','topic','process')", name='relation_kind'),
    sa.CheckConstraint('from_revision_id <> to_revision_id', name='relation_no_self'), review_check('relation_review_status'))

assets = sa.Table('assets', m, identity(),
    sa.Column('kind', sa.String(16), nullable=False), sa.Column('storage_key', sa.Text, nullable=False),
    sa.Column('alt', sa.Text, nullable=False), sa.Column('license', sa.Text, nullable=False),
    sa.Column('author', sa.Text, nullable=False), sa.Column('checksum', sa.String(64), nullable=False),
    sa.CheckConstraint("kind IN ('diagram','image','audio')", name='asset_kind'),
    sa.CheckConstraint("length(alt) > 0 AND length(license) > 0", name='asset_attribution_required'))

sense_assets = sa.Table('sense_assets', m,
    ref('revision_id', 'sense_revisions.id', primary_key=True), ref('asset_id', 'assets.id', primary_key=True))

diagrams = sa.Table('diagram_documents', m, identity(), ref('asset_id', 'assets.id'),
    sa.Column('schema_version', sa.Integer, nullable=False), sa.Column('document', JSONB, nullable=False),
    sa.CheckConstraint('schema_version = 1', name='diagram_schema_version'))

groups = sa.Table('learning_groups', m, identity(), ref('collection_id', 'collections.id'),
    sa.Column('slug', sa.String(120), nullable=False), sa.Column('version', sa.Integer, nullable=False),
    sa.Column('title', sa.Text, nullable=False), sa.Column('kind', sa.String(24), nullable=False),
    sa.Column('learning_goal', sa.Text, nullable=False), ref('diagram_id', 'diagram_documents.id'), status(),
    sa.CheckConstraint("kind IN ('word_family','affix','compound','contrast','topic')", name='group_kind'),
    review_check('group_review_status'), sa.CheckConstraint('version > 0', name='group_positive_version'),
    sa.UniqueConstraint('collection_id', 'slug', 'version', name='group_version'))

group_members = sa.Table('group_members', m,
    ref('group_id', 'learning_groups.id', primary_key=True), ref('revision_id', 'sense_revisions.id', primary_key=True),
    sa.Column('position', sa.Integer, nullable=False),
    sa.UniqueConstraint('group_id', 'position', name='group_position'),
    sa.CheckConstraint('position >= 0', name='group_position_positive'))

exercises = sa.Table('exercises', m, identity(), ref('revision_id', 'sense_revisions.id'),
    sa.Column('version', sa.Integer, nullable=False), sa.Column('skill', sa.String(30), nullable=False),
    sa.Column('prompt', sa.Text, nullable=False), sa.Column('answer', JSONB, nullable=False),
    sa.Column('rubric', sa.Text, nullable=False), status(), review_check('exercise_review_status'),
    sa.CheckConstraint('version > 0', name='exercise_positive_version'))

releases = sa.Table('content_releases', m, identity(),
    sa.Column('status', sa.String(16), nullable=False, server_default='draft'),
    sa.Column('manifest', JSONB, nullable=False), sa.Column('checksum', sa.String(64), nullable=False),
    sa.Column('reviewer_ref', sa.Text), sa.Column('approved_at', sa.DateTime(timezone=True)),
    sa.CheckConstraint("status IN ('draft','in_review','published')", name='release_status'),
    sa.CheckConstraint("status <> 'published' OR (reviewer_ref IS NOT NULL AND length(trim(reviewer_ref)) > 0 AND approved_at IS NOT NULL)", name='release_approval_required'))

release_groups = sa.Table('release_groups', m,
    ref('release_id', 'content_releases.id', primary_key=True), ref('group_id', 'learning_groups.id', primary_key=True))
