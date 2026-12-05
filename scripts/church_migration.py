"""Print one transactional SQL migration. Redirect stdout to a local file for psql or dashboard use."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
rows=json.loads((root/'src/data/ipuc-catalog.json').read_text())
assert len(rows)==5189 and len({row[0] for row in rows})==5189
assert all(isinstance(i,int) and -(2**53)<i<0 and isinstance(d,int) and 1<=d<=35 and all(isinstance(x,str) and x.strip() for x in (n,c,p)) for i,d,n,c,p in rows)
seed=json.dumps(rows,ensure_ascii=False,separators=(',',':'))
assert '$church_rows$' not in seed and '$load_churches$' not in seed
stats=(root/'supabase/community_stats.sql').read_text().split('begin;\n',1)[1].rsplit('commit;',1)[0]
print((root/'supabase/official_churches.sql').read_text().replace('-- @CHURCH_INPUT@',seed).replace('-- @COMMUNITY_STATS@',stats))
