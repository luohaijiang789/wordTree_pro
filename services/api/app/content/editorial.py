"""Validate and import original, versioned editorial drafts, never publish them."""
from typing import Literal
import json
import hashlib
from pathlib import Path
import re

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


class SceneImage(StrictModel):
    path: str = Field(pattern=r'^/learning/scenes/[a-z0-9-]+\.webp$')
    width: int = Field(ge=320, le=3840)
    height: int = Field(ge=320, le=3840)
    sha256: str = Field(pattern=r'^[a-f0-9]{64}$')
    alt: str = Field(min_length=1, max_length=600)
    kind: Literal['ai-generated-illustration']


class ConceptStep(StrictModel):
    id: str = Field(pattern=r'^[a-z][a-z0-9-]{0,39}$')
    title: str = Field(min_length=1, max_length=100)
    explanation_en: str = Field(min_length=1, max_length=1200)
    explanation_zh: str = Field(min_length=1, max_length=1200)
    example_en: str = Field(min_length=1, max_length=600)
    example_zh: str = Field(min_length=1, max_length=600)
    words: list[str] = Field(min_length=1, max_length=12)


class ConceptContrast(StrictModel):
    left: str
    right: str
    distinction_en: str = Field(min_length=1, max_length=600)
    distinction_zh: str = Field(min_length=1, max_length=600)


class ConceptOption(StrictModel):
    id: str = Field(pattern=r'^[a-z][a-z0-9-]{0,39}$')
    text_en: str = Field(min_length=1, max_length=400)
    explanation_zh: str = Field(min_length=1, max_length=600)


class ConceptQuestion(StrictModel):
    id: str = Field(pattern=r'^[a-z][a-z0-9-]{0,39}$')
    prompt_en: str = Field(min_length=1, max_length=700)
    prompt_zh: str = Field(min_length=1, max_length=700)
    hint_zh: str = Field(min_length=1, max_length=500)
    step_id: str
    words: list[str] = Field(min_length=1, max_length=12)
    options: list[ConceptOption] = Field(min_length=2, max_length=4)
    answer: str

    @model_validator(mode='after')
    def valid_answer(self):
        ids = [option.id for option in self.options]
        if len(set(ids)) != len(ids) or self.answer not in ids:
            raise ValueError('Concept answers must reference one unique option')
        if len({option.text_en.casefold() for option in self.options}) != len(ids):
            raise ValueError('Concept options must have distinct text')
        return self


class ConceptExpression(StrictModel):
    prompt_zh: str = Field(min_length=1, max_length=700)
    scaffold_en: str = Field(min_length=1, max_length=500)
    reference_en: str = Field(min_length=1, max_length=1000)
    reference_zh: str = Field(min_length=1, max_length=1000)
    checklist: list[str] = Field(min_length=2, max_length=5)


class ConceptGuide(StrictModel):
    kind: Literal['process', 'comparison', 'system']
    scenario_en: str = Field(min_length=1, max_length=1000)
    scenario_zh: str = Field(min_length=1, max_length=1000)
    takeaway_en: str = Field(min_length=1, max_length=400)
    takeaway_zh: str = Field(min_length=1, max_length=400)
    steps: list[ConceptStep] = Field(min_length=4, max_length=7)
    contrasts: list[ConceptContrast] = Field(min_length=2, max_length=5)
    questions: list[ConceptQuestion] = Field(min_length=4, max_length=8)
    expression: ConceptExpression
    evidence: list[HttpUrl] = Field(min_length=1, max_length=12)


class DiagramDraft(StrictModel):
    guide: ConceptGuide | None = None
    image: SceneImage | None = None
    tree: 'RuleTree | None' = None
    aliases: list[str] | None = Field(default=None, max_length=10)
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


class TreeNode(StrictModel):
    id: str = Field(pattern=r'^[a-z0-9][a-z0-9-]{0,99}$')
    kind: Literal['root', 'rule', 'word']
    word: str | None = None
    title: str | None = None
    meaning: str | None = None


class TreeEdge(StrictModel):
    source: str
    target: str
    label: str = Field(min_length=1, max_length=100)
    explanation: str = Field(min_length=1, max_length=800)
    basis: Literal['grouping', 'modern_form', 'historical']
    evidence: list[HttpUrl] | None = None


class RuleTree(StrictModel):
    root_id: str
    nodes: list[TreeNode] = Field(min_length=1, max_length=64)
    edges: list[TreeEdge] = Field(max_length=63)


DiagramDraft.model_rebuild()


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
        if self.diagram.aliases and (self.slug in self.diagram.aliases or any(not re.fullmatch(r'[a-z0-9-]{1,100}', alias) for alias in self.diagram.aliases)):
            raise ValueError('Aliases must be valid distinct course slugs')
        if self.diagram.guide:
            guide = self.diagram.guide
            if self.diagram.kind not in ('flow', 'table') or self.diagram.tree or self.diagram.image:
                raise ValueError('Concept guides need a flow or comparison diagram')
            ids = [step.id for step in guide.steps]
            question_ids = [question.id for question in guide.questions]
            if len(ids) != len(set(ids)) or len(question_ids) != len(set(question_ids)):
                raise ValueError('Concept step and question IDs must be unique')
            covered = {normalize(word) for step in guide.steps for word in step.words}
            if covered != words:
                raise ValueError('Concept steps must cover exactly the course senses')
            for step in guide.steps:
                if len(set(map(normalize, step.words))) != len(step.words):
                    raise ValueError('Concept step words must be distinct')
            if any(normalize(c.left) not in words or normalize(c.right) not in words or normalize(c.left) == normalize(c.right) for c in guide.contrasts):
                raise ValueError('Concept comparisons must reference two different course words')
            for question in guide.questions:
                if question.step_id not in ids or not set(map(normalize, question.words)) <= words:
                    raise ValueError('Concept questions must reference current steps and words')
            if any(url.scheme != 'https' for url in guide.evidence):
                raise ValueError('Concept evidence must use HTTPS')
        if self.diagram.tree:
            tree = self.diagram.tree
            ids = {n.id for n in tree.nodes}
            word_nodes = [normalize(n.word) for n in tree.nodes if n.kind == 'word' and n.word]
            if self.diagram.kind != 'branches' or self.diagram.root_word or self.diagram.clusters or self.diagram.edges:
                raise ValueError('A generic tree replaces legacy root/cluster/edge layouts')
            if len(ids) != len(tree.nodes) or tree.root_id not in ids or len(tree.edges) != len(ids) - 1:
                raise ValueError('A tree needs unique nodes, one root and n-1 edges')
            if set(word_nodes) != words or len(word_nodes) != len(words):
                raise ValueError('Tree word nodes must match exactly the selected senses')
            if any((n.kind == 'word' and (not n.word or n.title or n.meaning)) or (n.kind != 'word' and (n.word or not n.title or not n.meaning)) for n in tree.nodes):
                raise ValueError('Word cards reference senses; root/rule cards need a title and meaning')
            parents = [e.target for e in tree.edges]
            if len(set(parents)) != len(parents) or set(parents) != ids - {tree.root_id} or any(e.source not in ids for e in tree.edges):
                raise ValueError('Every non-root tree node needs exactly one valid parent')
            reached = {tree.root_id}
            for _ in ids:
                reached.update(e.target for e in tree.edges if e.source in reached)
            if reached != ids:
                raise ValueError('Tree nodes must be reachable, without cycles or disconnected words')
            useful = {n.id for n in tree.nodes if n.kind == 'word'}
            for _ in ids:
                useful.update(e.source for e in tree.edges if e.target in useful)
            if useful != ids:
                raise ValueError('Every rule branch must lead to a word')
            if any(e.basis == 'historical' and not e.evidence for e in tree.edges):
                raise ValueError('Historical tree links need explicit sources')
            if any(url.scheme != 'https' for e in tree.edges for url in (e.evidence or [])):
                raise ValueError('Tree evidence must use HTTPS')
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
        if self.diagram.image:
            if self.diagram.kind != 'scene' or self.diagram.layout is not None:
                raise ValueError('Raster scenes use the shared scene renderer, without a legacy layout')
            if any(n.x is None or n.y is None or not 4 <= n.x <= 96 or not 4 <= n.y <= 96 for n in self.diagram.nodes):
                raise ValueError('Raster scene labels need bounded, visible positions')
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
        canonical = {(g.collection_id, g.slug) for g in self.groups}
        aliases = [(g.collection_id, alias) for g in self.groups for alias in (g.diagram.aliases or [])]
        if len(aliases) != len(set(aliases)) or set(aliases) & canonical:
            raise ValueError('Aliases must have one canonical destination and not hide a bundled course')
        return self


def verify_scene_assets(bundle):
    public = Path(__file__).resolve().parents[4] / 'apps/web/public'
    for group in bundle.groups:
        image = group.diagram.image
        if image:
            asset = public / image.path.lstrip('/')
            if not asset.is_file() or hashlib.sha256(asset.read_bytes()).hexdigest() != image.sha256:
                raise ValueError('Scene image is missing or its exact hash changed')


def load_bundle(path):
    bundle = EditorialBundle.model_validate_json(path.read_text())
    verify_scene_assets(bundle)
    return bundle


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
    verify_scene_assets(bundle)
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
