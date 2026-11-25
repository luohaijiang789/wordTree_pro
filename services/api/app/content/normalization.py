import hashlib
import json
import unicodedata
from uuid import NAMESPACE_URL, uuid5


def normalize(word: str) -> str:
    return unicodedata.normalize('NFKC', word).strip().casefold()


def stable_id(kind: str, value: str) -> str:
    return str(uuid5(NAMESPACE_URL, f'wordtree:{kind}:{value}'))


def checksum(value) -> str:
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
