"""Export the actual FastAPI contract without contacting the database."""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'services/api'))
from app.main import app

(root / 'services/api/openapi.json').write_text(json.dumps(app.openapi(), ensure_ascii=False, indent=2) + '\n')
print('Exported services/api/openapi.json')
