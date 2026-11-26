"""Check the versioned practice pack and its exact source-review binding, offline."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def main():
    path = ROOT / 'data/editorial/practice/contrast-v1.json'
    pack = json.loads(path.read_text())
    review = json.loads(path.with_suffix('.review.json').read_text())
    assert pack['schema_version'] == 1 and pack['license'] == 'LicenseRef-WordTree-Original'
    assert review['method'] == 'project-source-check' and review['bundle_sha256'] == hashlib.sha256(path.read_bytes()).hexdigest()
    source = ROOT / pack['source_bundle']
    assert source.resolve().is_relative_to(ROOT / 'data/editorial')
    assert pack['source_bundle_sha256'] == hashlib.sha256(source.read_bytes()).hexdigest()
    groups = {(g['collection_id'],g['slug']): g for g in json.loads(source.read_text())['groups']}
    ids = set()
    for item in pack['items']:
        assert item['id'] not in ids
        ids.add(item['id'])
        g = groups[item['collection_id'],item['lesson_slug']]
        senses = {s['word']:s for s in g['senses']}
        assert item['answer'] == item['target'] and item['target'] in item['options']
        assert len(set(item['options'])) == len(item['options']) and 2 <= len(item['options']) <= 5
        assert set(item['options']) <= senses.keys()
        assert item['evidence'] == senses[item['target']]['evidence']
        assert item['prompt'].strip() and item['explanation'].strip()
    assert review['items'] == len(ids)
    print(f'PASS: {len(ids)} original contextual distinctions; source hash, review hash, exact course references and options checked.')
    print('This is structural/provenance validation, not independent expert review or a learning-effect test.')

if __name__ == '__main__':
    main()
