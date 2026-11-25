from fastapi.testclient import TestClient
import pytest
from app.main import create_app
from app.config import Settings
from app.database import DatabaseState


class Probe:
    def __init__(self, connected=True, migrated=True):
        self.result = DatabaseState(connected, migrated)
        self.closed = False

    def check(self):
        return self.result

    def close(self):
        self.closed = True


@pytest.mark.parametrize('connected,migrated,status', [(True, True, 200), (True, False, 503), (False, False, 503)])
def test_readiness_tracks_database_and_migration(connected, migrated, status):
    probe = Probe(connected, migrated)
    with TestClient(create_app(Settings(app_env='test'), probe)) as client:
        response = client.get('/api/v1/health/ready')
        assert response.status_code == status
        assert response.headers['cache-control'] == 'no-store'
        assert response.headers['x-request-id']
        assert client.get('/api/v1/health/live').status_code == 200
        assert client.get('/api/v1/catalog/collections').status_code == status
    assert probe.closed


def test_catalog_has_three_directions_without_fabricated_learning_counts():
    with TestClient(create_app(Settings(app_env='test'), Probe())) as client:
        body = client.get('/api/v1/catalog/collections').json()
        assert {item['id'] for item in body['items']} == {'ielts', 'toefl', 'cs'}
        assert all(item['publication_status'] == 'preparing' for item in body['items'])
        assert all('mastered' not in item and 'learned' not in item for item in body['items'])
        assert client.get('/api/v1/catalog/collections/cs').json()['english_name'] == 'Computer Science'
        assert client.get('/api/v1/catalog/collections/unknown').status_code == 422


def test_failure_responses_have_traceable_ids_without_credentials():
    with TestClient(create_app(Settings(app_env='test'), Probe(False, False))) as client:
        response = client.get('/api/v1/catalog/collections')
        assert response.json()['error']['code'] == 'service_unavailable'
        assert response.json()['request_id'] == response.headers['x-request-id']
        assert 'DATABASE_URL' not in response.text and 'password' not in response.text
        assert client.get('/api/v1/missing').status_code == 404


def test_production_does_not_serve_development_docs():
    settings = Settings(app_env='production', database_url='postgresql+psycopg://example:example@localhost/example')
    with TestClient(create_app(settings, Probe())) as client:
        assert client.get('/docs').status_code == 404
