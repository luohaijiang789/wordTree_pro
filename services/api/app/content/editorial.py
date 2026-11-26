"""Validate and import original, versioned editorial drafts, never publish them."""
from typing import Literal
import json

import sqlalchemy as sa
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator

from app.content import models as t
from app.content.importer import insert_chunks
from app.content.normalization import checksum, normalize, stable_id


class StrictModel(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)


class SenseDraft(StrictModel):
    word: str = Field(min_length=1, max_length=120)
    sense_key: str = Field(min_length=1, max_length=120)
    domain: str = Field(min_length=1, max_length=80)
    pos: str = Field(min_length=1, max_length=40)
    definition_zh: str = Field(min_length=1)
    definition_en: str = Field(min_length=1)
    evidence: list[HttpUrl] = Field(min_length=1)
    example_en: str = Field(min_length=1)
    example_zh: str = Field(min_length=1)
    prompt: str = Field(min_length=1)
    answer: list[str] = Field(min_length=1)
    rubric: str = Field(min_length=1)


class DiagramNode(StrictModel):
    word: str
    label: str
    x: float | None = Field(default=None, ge=0, le=100)
    y: float | None = Field(default=None, ge=0, le=100)
    label_y: float | None = Field(default=None, ge=4, le=96)
    side: Literal['left', 'right'] | None = None


class WordPart(StrictModel):
    text: str = Field(min_length=1, max_length=40)
    kind: Literal['prefix', 'root', 'suffix', 'base']
    meaning: str = Field(min_length=1, max_length=100)


class TeachingNote(StrictModel):
    memory: str = Field(min_length=1, max_length=600)
    parts: list[WordPart] | None = None
    caution: str | None = None
    phonetic: str | None = None
    phonetic_note: str | None = Field(default=None, max_length=500)
    syllables: list[str] | None = None
    origin_note: str | None = None
    origin_evidence: list[HttpUrl] | None = None


class OriginStage(StrictModel):
    label: str
    meaning: str


class OriginNote(StrictModel):
    summary: str = Field(min_length=1)
    stages: list[OriginStage] = Field(min_length=2, max_length=5)
    evidence: list[HttpUrl] = Field(min_length=1)


class DiagramCluster(StrictModel):
    id: str = Field(pattern=r'^[a-z][a-z0-9-]{0,39}$')
    label: str = Field(min_length=1, max_length=100)
    words: list[str] = Field(min_length=1, max_length=40)


class DiagramEdge(StrictModel):
    explanation: str | None = Field(default=None, max_length=800)
    source: str
    target: str
    label: str
    kind: Literal['word_family', 'contrast', 'topic', 'process'] | None = None


class DiagramDraft(StrictModel):
    root_word: str | None = Field(default=None, min_length=1, max_length=120)
    kind: Literal['table', 'flow', 'anatomy', 'branches', 'scene']
    title: str
    note: str
    nodes: list[DiagramNode] = Field(min_length=1, max_length=40)
    edges: list[DiagramEdge] = Field(max_length=100)
    clusters: list[DiagramCluster] | None = Field(default=None, max_length=10)
    layout: Literal['act', 're', 'able', 'bio', 'water-cycle', 'http', 'digital-neighborhood', 'resources', 'room', 'mall', 'kitchen', 'airport'] | None = None
    focus: str | None = None
    teaching: dict[str, TeachingNote] | None = None
    origin: OriginNote | None = None


class GroupDraft(StrictModel):
    collection_id: Literal['ielts', 'toefl', 'cs']
    slug: str = Field(pattern=r'^[a-z0-9-]{1,100}$')
    version: int = Field(ge=1)
    title: str = Field(min_length=1)
    kind: Literal['word_family', 'affix', 'compound', 'contrast', 'topic']
    learning_goal: str = Field(min_length=1)
    senses: list[SenseDraft] = Field(min_length=1, max_length=40)
    diagram: DiagramDraft

    @model_validator(mode='after')
    def validate_references(self):
        words = {normalize(s.word) for s in self.senses}
        nodes = {normalize(n.word) for n in self.diagram.nodes}
        if len(words) != len(self.senses) or nodes != words or len(nodes) != len(self.diagram.nodes):
            raise ValueError('Diagram nodes must uniquely reference exactly the group senses')
        if any(normalize(e.source) not in nodes or normalize(e.target) not in nodes for e in self.diagram.edges):
            raise ValueError('Dangling diagram edge')
        if self.diagram.clusters:
            cluster_ids = [cluster.id for cluster in self.diagram.clusters]
            clustered = [normalize(word) for cluster in self.diagram.clusters for word in cluster.words]
            if len(cluster_ids) != len(set(cluster_ids)) or len(clustered) != len(set(clustered)) or set(clustered) != words:
                raise ValueError('Clusters must uniquely partition all group words')
        if self.diagram.root_word:
            root = normalize(self.diagram.root_word)
            edges = self.diagram.edges
            if self.diagram.kind != 'branches' or root not in words or self.diagram.clusters:
                raise ValueError('A rule tree needs one word root and no arbitrary clusters')
            if len(edges) != len(words) - 1 or any(e.kind != 'word_family' or not e.label or not e.explanation for e in edges):
                raise ValueError('Every rule-tree link needs a word-family rule and explanation')
            parents = [normalize(e.target) for e in edges]
            if len(set(parents)) != len(parents) or set(parents) != words - {root}:
                raise ValueError('Every non-root word needs exactly one parent')
            reached = {root}
            for _ in words:
                reached.update(normalize(e.target) for e in edges if normalize(e.source) in reached)
            if reached != words:
                raise ValueError('Every rule-tree word must be reachable from the root')
        if self.diagram.kind == 'anatomy'  and any(n.x is None or n.y is None or n.label_y is None or n.side is None for n in self.diagram.nodes):
            raise ValueError('Anatomy labels require bounded positions and a side')
        if self.diagram.layout in ('room', 'mall', 'kitchen', 'airport', 'digital-neighborhood') and any(n.x is None or n.y is None for n in self.diagram.nodes):
            raise ValueError('Picture scenes require a bounded position for every label')
        if self.diagram.teaching:
            if set(self.diagram.teaching) != words:
                raise ValueError('Teaching notes must match the selected senses')
            for word, note in self.diagram.teaching.items():
                if note.parts and normalize(''.join(part.text for part in note.parts)) != word:
                    raise ValueError('Teaching decomposition must reconstruct the spelling')
                if note.syllables and normalize(''.join(note.syllables)) != word:
                    raise ValueError('Syllable teaching annotation must reconstruct the spelling')
                if note.origin_note and not note.origin_evidence:
                    raise ValueError('Origin claims require explicit evidence')
                if note.origin_evidence and any(url.scheme != 'https' for url in note.origin_evidence):
                    raise ValueError('Origin evidence must use HTTPS')
        if self.diagram.origin and any(url.scheme != 'https' for url in self.diagram.origin.evidence):
            raise ValueError('Origin evidence must use HTTPS')
        for sense in self.senses:
            if any(url.scheme != 'https' for url in sense.evidence):
                raise ValueError('Evidence must use HTTPS')
            if normalize(sense.word) not in [normalize(answer) for answer in sense.answer]:
                raise ValueError('Cloze answer must include the target word')
        return self


class EditorialBundle(StrictModel):
    schema_version: Literal[1]
    author: str
    license: Literal['LicenseRef-WordTree-Original']
    review_status: Literal['draft']
    groups: list[GroupDraft] = Field(min_length=1)

    @model_validator(mode='after')
    def unique_groups(self):
        keys = [(g.collection_id, g.slug, g.version) for g in self.groups]
        if len(keys) != len(set(keys)):
            raise ValueError('Duplicate editorial group identity')
        return self


def load_bundle(path):
    return EditorialBundle.model_validate_json(path.read_text())


def immutable_insert(connection, table, row):
    existing = connection.execute(sa.select(table).where(table.c.id == row['id'])).mappings().first()
    if existing:
        if any(existing[key] != value for key, value in row.items() if key not in ('review_status', 'status')):
            raise ValueError(f'Existing {table.name} version differs; create a new version instead')
    else:
        connection.execute(table.insert().values(**row))


def insert_members(connection, table, rows):
    for row in rows:
        identity = [table.c[column.name] == row[column.name] for column in table.primary_key.columns]
        existing = connection.execute(sa.select(table).where(*identity)).mappings().first()
        if existing:
            if dict(existing) != row:
                raise ValueError('Existing group membership differs; create a new version')
        else:
            connection.execute(table.insert().values(**row))


def apply_editorial(connection, bundle):
    group_ids, revision_ids, exercise_ids, diagram_ids = [], [], [], []
    for group in bundle.groups:
        gid = stable_id('group', f'{group.collection_id}:{group.slug}:v{group.version}')
        did = stable_id('diagram', gid)
        aid = stable_id('asset', did)
        pinned = []
        for position, sense in enumerate(group.senses):
            key = normalize(sense.word)
            lid = stable_id('lexeme', key)
            sid = stable_id('sense', f'{lid}:{sense.domain}:{sense.sense_key}')
            rid = stable_id('sense-revision', f'{sid}:v{group.version}')
            insert_chunks(connection, t.lexemes, [dict(id=lid, normalized_key=key, lemma=sense.word, language='en')])
            immutable_insert(connection, t.senses, dict(id=sid, lexeme_id=lid, sense_key=sense.sense_key, domain=sense.domain))
            immutable_insert(connection, t.revisions, dict(id=rid, sense_id=sid, version=group.version,
                pos=sense.pos, definition_zh=sense.definition_zh, definition_en=sense.definition_en,
                evidence=[str(url) for url in sense.evidence], review_status='draft'))
            insert_chunks(connection, t.memberships, [dict(collection_id=group.collection_id, sense_id=sid)])
            immutable_insert(connection, t.examples, dict(id=stable_id('example', rid), revision_id=rid,
                text_en=sense.example_en, text_zh=sense.example_zh, attribution=bundle.author + '; original example'))
            eid = stable_id('exercise', f'{rid}:cloze:v{group.version}')
            immutable_insert(connection, t.exercises, dict(id=eid, revision_id=rid, version=group.version,
                skill='context', prompt=sense.prompt, answer=sense.answer, rubric=sense.rubric, review_status='draft'))
            exercise_ids.append(eid)
            revision_ids.append(rid)
            pinned.append((rid, position))
        doc = group.diagram.model_dump(mode='json', exclude_none=True)
        # Replace word-only references with pinned sense-revision IDs.
        ids = {normalize(s.word): rid for s, (rid, _) in zip(group.senses, pinned)}
        for node in doc['nodes']:
            node['revision_id'] = ids[normalize(node['word'])]
        for edge in doc['edges']:
            edge['source_revision_id'], edge['target_revision_id'] = ids[normalize(edge['source'])], ids[normalize(edge['target'])]
        immutable_insert(connection, t.assets, dict(id=aid, kind='diagram', storage_key=f'editorial://{group.slug}/v{group.version}',
            alt=group.diagram.title + '；' + group.diagram.note, license=bundle.license, author=bundle.author, checksum=checksum(doc)))
        immutable_insert(connection, t.diagrams, dict(id=did, asset_id=aid, schema_version=1, document=doc))
        immutable_insert(connection, t.groups, dict(id=gid, collection_id=group.collection_id, slug=group.slug,
            version=group.version, title=group.title, kind=group.kind, learning_goal=group.learning_goal, diagram_id=did, review_status='draft'))
        insert_members(connection, t.group_members, [dict(group_id=gid, revision_id=rid, position=position) for rid, position in pinned])
        insert_chunks(connection, t.sense_assets, [dict(revision_id=rid, asset_id=aid) for rid, _ in pinned])
        for index, edge in enumerate(doc['edges']):
            immutable_insert(connection, t.relations, dict(id=stable_id('relation', f'{did}:{index}'),
                from_revision_id=edge['source_revision_id'], to_revision_id=edge['target_revision_id'], kind=edge.get('kind') or ('process' if group.collection_id == 'toefl' else 'topic'),
                evidence=group.diagram.note + ' / ' + edge['label'], review_status='draft'))
        group_ids.append(gid)
        diagram_ids.append(did)
    manifest = dict(schema_version=1, group_ids=sorted(group_ids), sense_revision_ids=sorted(set(revision_ids)),
                    exercise_ids=sorted(exercise_ids), diagram_ids=sorted(diagram_ids))
    release_id = checksum(manifest)
    immutable_insert(connection, t.releases, dict(id=release_id, status='draft', manifest=manifest, checksum=checksum(manifest)))
    insert_members(connection, t.release_groups, [dict(release_id=release_id, group_id=gid) for gid in group_ids])
    return dict(groups=len(group_ids), sense_revisions=len(set(revision_ids)), exercises=len(exercise_ids),
                diagrams=len(diagram_ids), release_id=release_id, status='draft', published=0)
