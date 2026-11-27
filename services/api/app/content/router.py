from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.catalog.router import engine, CollectionId
from app.content.editorial import DiagramDraft, SceneImage
from app.content.learning import list_learning, get_learning, paged_learning

router = APIRouter(prefix='/learning', tags=['learning-content'])


class LessonSummary(BaseModel):
    id: str
    collection_id: CollectionId
    slug: str
    title: str
    kind: str
    version: int
    learning_goal: str
    category: Literal['pictures', 'roots', 'concepts']
    word_count: int
    preview_words: list[str]
    focus: str
    layout: str | None
    diagram_kind: str
    image: SceneImage | None = None
    branch_labels: list[str] = []
    concept_kind: Literal['process', 'comparison', 'system'] | None = None
    concept_questions: int = 0


class LessonList(BaseModel):
    items: list[LessonSummary]


class LessonPage(LessonList):
    total: int
    page: int
    page_size: int


class LearningWord(BaseModel):
    id: str
    word: str
    pos: str
    domain: str
    definition_zh: str
    definition_en: str
    evidence: list[str]
    example_en: str
    example_zh: str
    prompt: str
    answer: list[str]
    rubric: str


class LessonDetail(BaseModel):
    id: str
    collection_id: CollectionId
    slug: str
    title: str
    kind: str
    version: int
    learning_goal: str
    release_id: str
    category: Literal['pictures', 'roots', 'concepts']
    diagram: DiagramDraft
    words: list[LearningWord]
    review_method: Literal['project-source-check']


@router.get('/lessons', response_model=LessonList, operation_id='list_learning_lessons')
def lessons(db=Depends(engine)):
    with db.connect() as connection:
        return {'items': list_learning(connection)}


@router.get('/directory', response_model=LessonPage, operation_id='page_learning_directory')
def directory(category: Literal['roots','pictures','concepts'] | None = 'roots',
              collection_id: CollectionId | None = None, q: str = Query('', max_length=80),
              page: int = Query(1, ge=1, le=10000), page_size: int = Query(12, ge=1, le=48),
              db=Depends(engine)):
    with db.connect() as connection:
        return paged_learning(connection, category, collection_id, q.strip(), page, page_size)


@router.get('/lessons/{collection_id}/{slug}', response_model=LessonDetail, operation_id='get_learning_lesson')
def lesson(collection_id: CollectionId, slug: str, db=Depends(engine)):
    with db.connect() as connection:
        result = get_learning(connection, collection_id, slug)
        if result is None:
            raise HTTPException(404)
        # Database documents pin revision IDs; they are validated on import.
        # The public rendering contract uses the selected word nodes, not SQL keys.
        doc = dict(result['diagram'])
        doc['nodes'] = [{k: v for k, v in node.items() if k != 'revision_id'} for node in doc['nodes']]
        doc['edges'] = [{k: v for k, v in edge.items() if k not in ('source_revision_id', 'target_revision_id')} for edge in doc['edges']]
        return dict(result, diagram=doc)
