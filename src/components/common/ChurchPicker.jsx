import { useEffect, useId, useMemo, useState } from 'react';
import { officialChurches, findChurches } from '../../utils/churchCatalog';

export default function ChurchPicker({ value, onChange, previous, initialQuery='', initialDistrict='' }) {
  const [query, setQuery] = useState(initialQuery);
  const [district, setDistrict] = useState(initialDistrict);
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [limit,setLimit] = useState(8);
  const id = useId();
  useEffect(() => {
    let active = true;
    officialChurches().then(list => { if (active) setRows(list); }).catch(() => { if (active) setFailed(true); });
    return () => { active=false; };
  }, [retry]);
  const matches = useMemo(() => findChurches(rows || [], query, district), [rows, query, district]);
  if (value) return <div className="church-selected"><strong>{value.nombre}</strong><small>{value.city}, {value.department} · Distrito {value.district}</small><button type="button" onClick={() => onChange(null)}>Cambiar iglesia</button></div>;
  return <div className="church-picker">
    <label htmlFor={id}>Encuentra tu congregación</label>
    {previous && <small>Registro anterior: {previous}. Selecciona la sede del directorio para confirmarla.</small>}
    <input id={id} type="search" value={query} onChange={e=>{setQuery(e.target.value); setLimit(8);}} placeholder="Nombre de tu iglesia o municipio" autoComplete="off" />
    <label>Filtrar por distrito <select value={district} onChange={e=>{setDistrict(e.target.value);setLimit(8);}}><option value="">Todos los distritos</option>{Array.from({length:35},(_,i)=><option value={i+1} key={i}>{i+1}</option>)}</select></label>
    <small role="status">{failed ? 'No se pudo cargar el directorio.' : !rows ? 'Cargando directorio…' : query.trim().length<2 ? 'Escribe al menos dos letras. No se crean iglesias nuevas.' : matches.length ? matches.length+' coincidencias. Elige tu sede.' : 'Sin coincidencias. Prueba con el municipio u otro distrito.'}</small>
    {failed && <button type="button" onClick={()=>{setFailed(false);setRetry(n=>n+1);}}>Reintentar</button>}
    {matches.slice(0,limit).map(row=><button className="church-option" type="button" key={row.id} onClick={()=>onChange(row)}><strong>{row.nombre}</strong><small>{row.city}, {row.department} · Distrito {row.district}</small></button>)}
    {matches.length>limit && <button type="button" onClick={()=>setLimit(n=>n+12)}>Ver más coincidencias</button>}
  </div>;
}
