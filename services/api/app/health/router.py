from typing import Literal
from fastapi import APIRouter, Request, Response
from pydantic import BaseModel

router = APIRouter(prefix='/health', tags=['health'])


class LiveStatus(BaseModel):
    status: Literal['ok'] = 'ok'
    service: str = 'wordtree-api'
    version: str = '0.2.0'


class ReadyStatus(BaseModel):
    status: Literal['ok', 'unavailable']
    database: Literal['connected', 'unavailable']
    migrations: Literal['current', 'pending', 'unavailable']


@router.get('/live', response_model=LiveStatus, operation_id='get_liveness')
def live():
    return LiveStatus()


@router.get('/ready', response_model=ReadyStatus, responses={503: {'model': ReadyStatus}}, operation_id='get_readiness')
def ready(request: Request, response: Response):
    state = request.app.state.database.check()
    response.headers['Cache-Control'] = 'no-store'
    response.status_code = 200 if state.connected and state.migrated else 503
    return ReadyStatus(
        status='ok' if response.status_code == 200 else 'unavailable',
        database='connected' if state.connected else 'unavailable',
        migrations='current' if state.migrated else ('pending' if state.connected else 'unavailable'),
    )
