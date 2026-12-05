"""Print one transactional SQL migration. Redirect stdout to a local file for psql or dashboard use."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
rows=json.loads((root/'src/data/ipuc-catalog.json').read_text())
def lit(x): return "'"+str(x).replace("'","''")+"'"
def batch(part):
    return 'insert into church_input values\n'+',\n'.join('('+','.join([str(key),lit('d'+str(d)),lit(n),lit(c),lit(p)])+')' for key,d,n,c,p in part)+';'
seed='\n'.join(batch(rows[i:i+250]) for i in range(0,len(rows),250))
stats=(root/'supabase/community_stats.sql').read_text().split('begin;\n',1)[1].rsplit('commit;',1)[0]
print((root/'supabase/official_churches.sql').read_text().replace('-- @CHURCH_INPUT@',seed).replace('-- @COMMUNITY_STATS@',stats))
