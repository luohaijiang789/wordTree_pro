from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

CollectionId = Literal['ielts', 'toefl', 'cs']
router = APIRouter(prefix='/catalog', tags=['catalog'])


class Collection(BaseModel):
    id: CollectionId
    name: str
    english_name: str
    subtitle: str
    description: str
    themes: list[str]
    publication_status: Literal['preparing'] = 'preparing'


class CollectionList(BaseModel):
    items: list[Collection]


COLLECTIONS = [
    Collection(id='ielts', name='雅思', english_name='IELTS', subtitle='语言与世界',
               description='连接词族、话题与搭配，为阅读理解和准确表达建立联系。',
               themes=['环境与社会', '词根与词族', '表达与搭配']),
    Collection(id='toefl', name='托福', english_name='TOEFL', subtitle='探索与学术',
               description='在学术段落与过程图中理解概念，读懂因果、对比和论证。',
               themes=['地球科学', '学术词族', '讲座与阅读']),
    Collection(id='cs', name='计算机英语', english_name='Computer Science', subtitle='代码与思考',
               description='把术语放进文档、流程与代码，理解专业含义和使用边界。',
               themes=['网络与系统', '数据与算法', '工程与文档']),
]


def require_ready(request: Request):
    state = request.app.state.database.check()
    if not (state.connected and state.migrated):
        raise HTTPException(503, detail={'code': 'service_unavailable', 'message': '词库服务暂时不可用，请稍后重试。'})


@router.get('/collections', response_model=CollectionList, dependencies=[Depends(require_ready)], operation_id='list_collections')
def list_collections():
    return CollectionList(items=COLLECTIONS)


@router.get('/collections/{collection_id}', response_model=Collection, dependencies=[Depends(require_ready)], operation_id='get_collection')
def get_collection(collection_id: CollectionId):
    return next(item for item in COLLECTIONS if item.id == collection_id)
