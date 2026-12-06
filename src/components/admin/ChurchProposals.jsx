import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import ChurchPicker from '../common/ChurchPicker';

export default function ChurchProposals({users,onReviewed}) {
  const [active,setActive]=useState(null),[busy,setBusy]=useState(false),[church,setChurch]=useState(null),[link,setLink]=useState(false);
  const pending=users.filter(u=>u.churchProposal?.status==='pending' && !(Number(u.congregationId)<0));
  function open(u){setActive(u?.id||null);setLink(false);setChurch(null);}
  async function decide(u,approve){
    if(busy || (approve && link && !church)) return;
    const p=u.churchProposal, name=link&&approve?church.nombre:p.nombre;
    if(!window.confirm(approve?'¿Confirmar «'+name+'» y asignarla a '+u.name+'?':'¿No aprobar «'+name+'»? La persona podrá elegir otra sede.')) return;
    setBusy(true);
    try {const id=await api.admin.reviewChurch(u.id,p.requestId,approve,link&&approve?church.id:null);
      onReviewed(u.id,approve?{...(link?church:p),id}:null);open(null);toast.success(approve?'Sede confirmada.':'Solicitud no aprobada.');}
    catch(e){toast.error(e.message || 'No se pudo guardar la revisión.');}finally{setBusy(false);}
  }
  return <section className="card p-5"><h3 className="font-bold">Iglesias propuestas · {pending.length}</h3>
    {!pending.length && <p>No hay iglesias nuevas pendientes de revisión.</p>}
    {pending.map(u=>{const p=u.churchProposal;return <div key={u.id} className="pastor-review"><div><strong>{p.nombre}</strong><p>{p.city}, {p.department} · Distrito {p.district}</p><small>Propuesta por {u.name}</small></div>
    {active!==u.id ? <button type="button" disabled={busy} onClick={()=>open(u)}>Revisar propuesta</button> : <fieldset disabled={busy} className="w-full space-y-3">
      <p>Verifica que la iglesia exista. Si la encuentras con otro nombre, vincula esa sede para no duplicarla.</p>
      <label><input type="checkbox" checked={link} onChange={e=>{setLink(e.target.checked);setChurch(null);}}/> Vincular una sede existente</label>
      {link && <ChurchPicker value={church} onChange={setChurch} initialQuery={p.city} initialDistrict={p.district}/>}
      <div className="flex gap-2 flex-wrap"><button type="button" disabled={busy||(link&&!church)} onClick={()=>decide(u,true)}>{link?'Aprobar y vincular':'Aprobar iglesia'}</button><button type="button" onClick={()=>decide(u,false)}>No aprobar</button><button type="button" onClick={()=>open(null)}>Cancelar</button></div>
    </fieldset>}</div>;})}</section>;
}
