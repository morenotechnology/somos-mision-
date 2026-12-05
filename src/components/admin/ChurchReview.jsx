import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import ChurchPicker from '../common/ChurchPicker';
import { foldChurch } from '../../utils/churchCatalog';

export default function ChurchReview({users,onAssigned}) {
  const [query,setQuery]=useState(''),[target,setTarget]=useState(null),[church,setChurch]=useState(null),[busy,setBusy]=useState(false),[limit,setLimit]=useState(15);
  const unresolved=useMemo(()=>users.filter(u=>!(Number(u.congregationId)<0)),[users]);
  const rows=unresolved.filter(u=>foldChurch([u.name,u.congregation,u.districtName].join(' ')).includes(foldChurch(query)));
  async function save(){
    if(!church||busy)return;
    setBusy(true);
    try {await api.admin.assignLegacyChurch(target.id,church.id); onAssigned(target.id,church);setTarget(null);setChurch(null);toast.success('Congregación confirmada.');}
    catch(e){toast.error(e.message || 'No se pudo guardar.');}finally{setBusy(false);}
  }
  return <section className="card p-5"><h3 className="font-bold">Iglesias por confirmar · {unresolved.length}</h3>
  <p>El nombre anterior se conserva hasta que la persona o el equipo confirme su sede.</p>
  {target ? <div className="space-y-3 mt-4"><strong>{target.name}</strong><ChurchPicker key={target.id} previous={target.congregation} initialQuery={target.congregation?.startsWith('Sin ') ? '' : target.congregation} initialDistrict={target.district?.replace(/^d/,'')} value={church} onChange={setChurch}/>
  <div className="pastor-review"><button type="button" disabled={!church || busy} onClick={save}>Confirmar sede seleccionada</button><button type="button" disabled={busy} onClick={()=>setTarget(null)}>Cancelar</button></div></div> :
  <><label className="church-picker mt-4">Buscar persona o iglesia<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(15);}}/></label>
  {rows.slice(0,limit).map(u=><div className="pastor-review" key={u.id}><div><strong>{u.name}</strong><p>{u.congregation} · {u.districtName}</p></div><button type="button" onClick={()=>{setTarget(u);setChurch(null);}}>Revisar sede</button></div>)}
  {!rows.length && <p className="mt-4">No hay perfiles pendientes con ese filtro.</p>}{rows.length>limit && <button className="underline mt-4" type="button" onClick={()=>setLimit(n=>n+15)}>Mostrar más perfiles</button>}</>}
  </section>;
}
