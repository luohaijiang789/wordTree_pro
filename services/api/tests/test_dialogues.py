"""Offline content integrity; no database fixture or live content writes."""
from copy import deepcopy
from pathlib import Path
import json
import pytest
from app.content.dialogues import DailyPack, checked_daily_pack
ROOT=Path(__file__).resolve().parents[3]
DATA=ROOT/'data/editorial/daily/conversations-v1.json'
REVIEW=DATA.with_name('conversations-v1.review.json')

def test_reviewed_daily_pack():
    p,_=checked_daily_pack(DATA,REVIEW)
    assert len(p.courses)==12
    assert sum(len(c.paths) for c in p.courses)==24
    assert sum(len(path.turns) for c in p.courses for path in c.paths)==192
    assert len([x for x in p.coverage if x.status=='planned'])==8

@pytest.mark.parametrize('mutation', ['role','alternate','slot','braces','answer','duplicate','coverage','planned'])
def test_rejects_unusable_courses(mutation):
    v=json.loads(DATA.read_text());c=v['courses'][0];p=c['paths'][0]
    if mutation=='role':p['turns'][0]['role']='missing'
    if mutation=='alternate':p['turns'][0]['role']=p['turns'][1]['role']
    if mutation=='slot':p['turns'][0]['line']['en']+=' {missing}'
    if mutation=='braces':p['turns'][0]['line']['en']+=' {broken'
    if mutation=='answer':p['check']['answer']='missing'
    if mutation=='duplicate':c['slots'][0]['options'][1]['id']=c['slots'][0]['options'][0]['id']
    if mutation=='coverage':v['coverage']=v['coverage'][1:]
    if mutation=='planned':v['coverage'][0]['status']='planned'
    with pytest.raises(ValueError):DailyPack.model_validate(v)

def test_review_binds_exact_bytes(tmp_path):
    changed=tmp_path/'bundle.json';changed.write_bytes(DATA.read_bytes()+b'\n')
    with pytest.raises(ValueError,match='hash mismatch'):checked_daily_pack(changed,REVIEW)

def test_incomplete_review_rejected(tmp_path):
    v=json.loads(REVIEW.read_text());v['checks']['role_tasks']=False
    review=tmp_path/'review.json';review.write_text(json.dumps(v))
    with pytest.raises(ValueError,match='Incomplete'):checked_daily_pack(DATA,review)
