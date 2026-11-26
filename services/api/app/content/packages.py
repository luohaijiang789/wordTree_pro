"""Independent editorial packages; preflight all inputs, then publish atomically."""
from pathlib import Path
import re

from app.content.editorial import EditorialBundle
from app.content.learning import checked_package, publish_starter


def package_paths(bundles=None, reviews=None, directory=None):
    if directory:
        if bundles or reviews:
            raise ValueError('Use explicit bundles or a directory, not both')
        paths = sorted(p for p in Path(directory).rglob('*.json')
                       if re.search(r'\.v[1-9][0-9]*\.json$', p.name))
    else:
        paths = [Path(p) for p in (bundles or [])]
    if not paths:
        raise ValueError('No versioned packages selected')
    if len({p.resolve() for p in paths}) != len(paths):
        raise ValueError('Duplicate package paths')
    if reviews and len(reviews) != len(paths):
        raise ValueError('Specify one review per explicit bundle, or let reviews be inferred')
    return [(path, Path(reviews[i]) if reviews else path.with_suffix('.review.json'))
            for i, path in enumerate(paths)]


def check_packages(paths):
    checked = [checked_package(bundle, review) for bundle, review in paths]
    groups = [group for bundle, _, _ in checked for group in bundle.groups]
    identities = [(g.collection_id, g.slug) for g in groups]
    if len(identities) != len(set(identities)):
        raise ValueError('Select exactly one version of each course per batch')
    # Reuse the existing alias and canonical-name constraints across packages.
    EditorialBundle(schema_version=1, author='package-preflight',
                    license='LicenseRef-WordTree-Original', review_status='draft', groups=groups)
    return [dict(bundle=str(bundle), review=str(review), bundle_sha256=digest,
                 groups=len(model.groups), entries=sum(len(g.senses) for g in model.groups))
            for (bundle, review), (model, _, digest) in zip(paths, checked)]


def publish_packages(connection, paths):
    check_packages(paths)
    # A savepoint also protects callers which catch an error inside their outer transaction.
    # The caller still controls the final commit of the whole batch.
    with connection.begin_nested():
        return [publish_starter(connection, bundle, review) for bundle, review in paths]
