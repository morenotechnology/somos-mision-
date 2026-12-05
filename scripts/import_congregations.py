"""Rebuild the public catalogue from the four approved Excel columns (no member data)."""
import hashlib
import json
import sys
from pathlib import Path
from openpyxl import load_workbook

root = Path(__file__).resolve().parents[1]
ws = load_workbook(sys.argv[1], data_only=True, read_only=True).active
rows = iter(ws.values)
assert next(rows) == ('Distrito', 'Congregación', 'Municipio', 'Departamento')
catalog = {}
for district, name, city, department in rows:
    assert isinstance(district, int) and 1 <= district <= 35
    assert all(isinstance(v, str) and v.strip() for v in (name, city, department))
    fields = [district, *(' '.join(v.split()) for v in (name, city, department))]
    # Negative, JS-safe IDs never consume/collide with the legacy identity sequence.
    key = -1-int(hashlib.sha256(json.dumps(fields, ensure_ascii=False).encode()).hexdigest()[:12], 16)
    assert key not in catalog or catalog[key] == fields
    catalog[key] = fields
out = [[key, *row] for key, row in sorted(catalog.items(), key=lambda item: item[1])]
(root/'src/data/ipuc-catalog.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(len(out), 'unique churches')
