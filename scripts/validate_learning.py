"""Validate a local learning bundle without publishing or touching the database."""
import argparse
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'services/api'))
from app.content.editorial import load_bundle


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('bundle', type=Path)
    args = parser.parse_args()
    bundle = load_bundle(args.bundle)
    print(json.dumps({
        'status': 'structure-valid-not-published',
        'topics': len(bundle.groups),
        'entries': sum(len(group.senses) for group in bundle.groups),
        'trees': [{
            'slug': group.slug,
            'words': len(group.senses),
            'nodes': len(group.diagram.tree.nodes),
            'edges': len(group.diagram.tree.edges),
        } for group in bundle.groups if group.diagram.tree],
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
