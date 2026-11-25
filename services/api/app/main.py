from contextlib import asynccontextmanager
import logging
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.concurrency import run_in_threadpool

from app.config import Settings, get_settings
from app.database import DatabaseProbe, PostgresDatabase
from app.health.router import router as health_router
from app.catalog.router import router as catalog_router
from app.content.router import router as learning_router

logger = logging.getLogger('wordtree')


def create_app(settings: Settings | None = None, database: DatabaseProbe | None = None):
    settings = settings or get_settings()
    database = database or PostgresDatabase(settings)

    @asynccontextmanager
    async def lifespan(_app):
        if isinstance(database, PostgresDatabase):
            await run_in_threadpool(database.prime)
        yield
        database.close()

    app = FastAPI(title='WordTree Pro API', version='0.2.0', lifespan=lifespan,
                  docs_url='/docs' if settings.app_env != 'production' else None,
                  redoc_url=None, openapi_url='/api/v1/openapi.json')
    app.state.database = database

    @app.middleware('http')
    async def request_id(request: Request, call_next):
        request.state.request_id = str(uuid4())
        response = await call_next(request)
        response.headers['X-Request-ID'] = request.state.request_id
        response.headers['X-Content-Type-Options'] = 'nosniff'
        return response

    @app.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, exception: StarletteHTTPException):
        detail = exception.detail if isinstance(exception.detail, dict) else {
            'code': 'not_found' if exception.status_code == 404 else 'request_failed',
            'message': '未找到对应内容。' if exception.status_code == 404 else '请求暂时无法完成。',
        }
        return JSONResponse(status_code=exception.status_code, content={
            'error': detail, 'request_id': request.state.request_id,
        })

    @app.exception_handler(Exception)
    async def unexpected_error(request: Request, exception: Exception):
        logger.error('request_failed request_id=%s error_type=%s', request.state.request_id, type(exception).__name__)
        return JSONResponse(status_code=500, content={
            'error': {'code': 'internal_error', 'message': '服务暂时不可用，请稍后重试。'},
            'request_id': request.state.request_id,
        }, headers={'X-Request-ID': request.state.request_id})

    app.include_router(health_router, prefix='/api/v1')
    app.include_router(catalog_router, prefix='/api/v1')
    app.include_router(learning_router, prefix='/api/v1')
    return app


app = create_app()
