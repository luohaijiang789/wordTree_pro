from copy import deepcopy
import json
import os
from pathlib import Path
import subprocess
from uuid import uuid4

from fastapi.testclient import TestClient
from pydantic import ValidationError
import pytest
from sqlalchemy.engine import make_url

from app.config import ROOT, Settings
from app.database import PostgresDatabase
from app.main import create_app
from app.catalog.definitions import COLLECTIONS
from app.content import models as tables
from app.content.editorial import EditorialBundle, SceneImage, load_bundle, verify_scene_assets
from app.content.learning import publish_starter

BUNDLE = ROOT / 'data/editorial/pictures/scenes-v1.json'
REVIEW = BUNDLE.with_suffix('.review.json')

@pytest.fixture(scope='module')
def scene_db():
    url = make_url(Settings().database_url.get_secret_value())
    name = 'wordtree_scene_test_' + uuid4().hex[:10]
    subprocess.run(['sudo','-n','-u','postgres','createdb','--owner',url.username,name],check=True)
    db = None
    try:
        value = url.set(database=name).render_as_string(hide_password=False)
        result = subprocess.run([str(ROOT/'.venv/bin/python'),'-m','alembic','-c','services/api/alembic.ini','upgrade','head'],cwd=ROOT,env={**os.environ,'DATABASE_URL':value,'APP_ENV':'test'},capture_output=True)
        if result.returncode: raise RuntimeError('Scene test database migration failed; connection details withheld')
        db = PostgresDatabase(Settings(app_env='test',database_url=value))
        with db.engine.begin() as c:
            c.execute(tables.collections.insert(),COLLECTIONS)
            publish_starter(c,BUNDLE,REVIEW)
        yield db
    finally:
        if db: db.close()
        subprocess.run(['sudo','-n','-u','postgres','dropdb',name],check=True)

def test_six_published_raster_scenes_classify_in_lists_pages_and_details(scene_db):
    with TestClient(create_app(Settings(app_env='test'),scene_db)) as client:
        listing = client.get('/api/v1/learning/lessons').json()['items']
        assert len(listing)==6 and sum(x['word_count'] for x in listing)==50
        assert all(x['category']=='pictures' and x['image']['path'].endswith('.webp') for x in listing)
        page = client.get('/api/v1/learning/directory?category=pictures&q=烧杯').json()
        assert page['total']==1 and page['items'][0]['slug']=='laboratory-scene'
        assert client.get('/api/v1/learning/directory?category=concepts').json()['total']==0
        detail = client.get('/api/v1/learning/lessons/toefl/laboratory-scene').json()
        assert detail['category']=='pictures' and len(detail['words'])==8
        assert detail['diagram']['image']['kind']=='ai-generated-illustration'
        assert 'revision_id' not in detail['diagram']['nodes'][0]

def test_every_new_scene_has_an_exact_local_image_and_full_word_references():
    b=load_bundle(BUNDLE)
    assert len(b.groups)==6
    verify_scene_assets(b)
    assert all(len(g.diagram.nodes)==len(g.senses) and g.diagram.image for g in b.groups)

@pytest.mark.parametrize('change',[{'path':'https://example.com/image.webp'},{'path':'/learning/scenes/../../secret.webp'},{'width':0},{'sha256':'not-a-hash'}])
def test_image_contract_rejects_remote_traversal_invalid_size_and_invalid_hash(change):
    image=load_bundle(BUNDLE).groups[0].diagram.image.model_dump()
    with pytest.raises(ValidationError): SceneImage.model_validate({**image,**change})

def test_scene_hash_mismatch_and_missing_file_are_rejected_before_publication():
    b=load_bundle(BUNDLE)
    b.groups[0].diagram.image.sha256='0'*64
    with pytest.raises(ValueError,match='exact hash'): verify_scene_assets(b)
    b=load_bundle(BUNDLE);b.groups[0].diagram.image.path='/learning/scenes/not-present.webp'
    with pytest.raises(ValueError,match='missing'): verify_scene_assets(b)

def test_scene_needs_visible_positions_and_cannot_override_legacy_layout():
    raw=json.loads(BUNDLE.read_text())
    for change in ['coordinate','layout','kind']:
        altered=deepcopy(raw)
        diagram=altered['groups'][0]['diagram']
        if change=='coordinate': diagram['nodes'][0]['x']=0
        if change=='layout': diagram['layout']='room'
        if change=='kind': diagram['kind']='flow'
        with pytest.raises(ValidationError): EditorialBundle.model_validate(altered)
