"""Validate the reviewed, static daily dialogue artifact before a web release."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'services/api'))
from app.content.dialogues import checked_daily_pack
if __name__=='__main__':
    pack,review=checked_daily_pack(ROOT/'data/editorial/daily/conversations-v1.json',ROOT/'data/editorial/daily/conversations-v1.review.json')
    print(f'Reviewed {len(pack.courses)} courses, {sum(len(c.paths) for c in pack.courses)} paths, {sum(len(p.turns) for c in pack.courses for p in c.paths)} bilingual turns; canonical SHA256 {review["canonical_sha256"]}')
    import json, hashlib
    from app.content.learning import checked_package
    academic=ROOT/'data/editorial/concepts/courses-v1.json'
    academic_pack,academic_review,raw_hash=checked_package(academic,academic.with_suffix('.review.json'))
    catalog=json.loads((academic.parent/'catalog-v1.review.json').read_text())
    from app.content.dialogues import canonical_digest
    publication=json.loads((ROOT/'output/phase-05-10/publication.json').read_text())
    assert catalog['status']=='approved-for-project-publication' and catalog['method']=='existing-published-academic-catalog'
    assert catalog['bundle_sha256']==raw_hash and catalog['canonical_sha256']==canonical_digest(json.loads(academic.read_text()))
    assert catalog['source_release_id']==publication['release_id'] and catalog['bundle_sha256']==publication['bundle_sha256']
    assert sorted(catalog['course_keys'])==sorted(academic_review['group_keys']) and len(academic_pack.groups)==7
    print('Verified existing published seven-course academic catalog; original data and database publication unchanged.')
