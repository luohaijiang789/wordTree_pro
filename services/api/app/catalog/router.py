from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel
from app.catalog import repository

CollectionId = Literal['ielts', 'toefl', 'cs']
router = APIRouter(prefix='/catalog', tags=['catalog'])


class Collection(BaseModel):
    id: CollectionId
    name: str
    english_name: str
    subtitle: str
    description: str
    themes: list[str]
    imported_lexemes: int
    published_groups: int
    publication_status: Literal['preparing', 'available']


class CollectionList(BaseModel):
    items: list[Collection]


class ImportedEntry(BaseModel):
    lexeme_id: str
    word: str
    translation: str
    phonetic: str
    review_status: Literal['imported']
    source_id: str
    source_revision: str
    license: str
    source_checksum: str


class EntryPage(BaseModel):
    items: list[ImportedEntry]
    total: int
    page: int
    page_size: int
    review_status: Literal['imported']
    notice: str


class PublishedGroup(BaseModel):
    id: str
    title: str
    version: int


class GroupList(BaseModel):
    items: list[PublishedGroup]


def require_ready(request: Request):
    state = request.app.state.database.check()
    if not (state.connected and state.migrated):
        raise HTTPException(503, detail={'code': 'service_unavailable', 'message': '词库服务暂时不可用，请稍后重试。'})


def engine(request: Request, _=Depends(require_ready)):
    return request.app.state.database.engine


@router.get('/collections', response_model=CollectionList, operation_id='list_collections')
def list_collections(db=Depends(engine)):
    with db.connect() as connection:
        return {'items': repository.list_collections(connection)}


@router.get('/collections/{collection_id}', response_model=Collection, operation_id='get_collection')
def get_collection(collection_id: CollectionId, db=Depends(engine)):
    with db.connect() as connection:
        item = next((item for item in repository.list_collections(connection) if item['id'] == collection_id), None)
        if item is None:
            raise HTTPException(404)
        return item


@router.get('/collections/{collection_id}/entries', response_model=EntryPage, operation_id='list_imported_entries')
def entries(collection_id: CollectionId, q: str = Query(default='', max_length=80),
            page: int = Query(default=1, ge=1, le=10000), page_size: int = Query(default=20, ge=1, le=50), db=Depends(engine)):
    with db.connect() as connection:
        return repository.list_entries(connection, collection_id, q.strip(), page, page_size)


@router.get('/collections/{collection_id}/groups', response_model=GroupList, operation_id='list_published_groups')
def groups(collection_id: CollectionId, db=Depends(engine)):
    with db.connect() as connection:
        return {'items': repository.published_groups(connection, collection_id)}
