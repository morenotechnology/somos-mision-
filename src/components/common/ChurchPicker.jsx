import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Church, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { officialChurches, findChurches, directoryRow } from '../../utils/churchCatalog';
import { api } from '../../api';
import { churchDisplayName } from '../../utils/churchDisplayName';
import './church-picker.css';

export default function ChurchPicker({ value, onChange, previous, initialQuery='', initialDistrict='', allowProposal=false }) {
  const [query, setQuery] = useState(initialQuery);
  const [district, setDistrict] = useState(initialDistrict);
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [limit,setLimit] = useState(8);
  const [draft,setDraft] = useState(null);
  const [fresh,setFresh] = useState(false);
  const id = useId();
  const input = useRef(null);
  const refocus = useRef(false);
  const selection = useRef(null);
  useEffect(() => {
    if (refocus.current) {
      refocus.current = false;
      (value ? selection : input).current?.focus();
    }
  }, [value]);
  useEffect(() => {
    let active = true;
    (async()=>{
      const base=await officialChurches();
      if(active) setRows(base);
      const extra=await (api.directoryAdditions?.() || []);
      if(active){setRows([...base,...extra.map(directoryRow)]);setFresh(true);}
    })().catch(() => { if (active) setFailed(true); });
    return () => { active=false; };
  }, [retry]);
  const matches = useMemo(() => findChurches(rows || [], query, district), [rows, query, district]);
  const showResults = query.trim().length >= 2 && !!rows;
  const place = row => [row.city, row.department].filter(Boolean).map(churchDisplayName).join(', ');
  if (value) return <div className="sede-selected">
    <div className="sede-selected__stamp" ref={selection} tabIndex={-1}><Check size={19}/> {value.proposed ? 'Iglesia propuesta · requiere revisión' : 'Sede seleccionada'}</div>
    <strong>{churchDisplayName(value.nombre)}</strong>
    <div className="sede-selected__place"><MapPin size={16}/>{place(value)}<span className="sede-district">Distrito {value.district}</span></div>
    <button type="button" onClick={() => {refocus.current=true;onChange(null);}}>Cambiar iglesia</button>
  </div>;
  if(draft) {
    const change=(field,val)=>setDraft(old=>({...old,[field]:val}));
    const valid=draft.nombre.trim().length>=3 && draft.city.trim().length>=2 && draft.department.trim().length>=2 && !!draft.district;
    return <div className="sede-proposal"><h3>Agregar mi iglesia</h3><p>Podrás participar mientras se verifica la sede. Solo aparecerá en el directorio si se aprueba.</p>
      {[['nombre','Nombre de la iglesia',120],['city','Municipio',80],['department','Departamento',80]].map(([key,label,len])=><label key={key}>{label}<input value={draft[key]} maxLength={len} onChange={e=>change(key,e.target.value)}/></label>)}
      <label>Distrito<select aria-label="Distrito" value={draft.district} onChange={e=>change('district',e.target.value)}><option value="">Selecciona el distrito</option>{Array.from({length:35},(_,i)=><option key={i} value={i+1}>Distrito {i+1}</option>)}</select></label>
      <div><button type="button" onClick={()=>setDraft(null)}>Volver a buscar</button><button type="button" disabled={!valid} onClick={()=>{refocus.current=true;onChange({...draft,proposed:true});setDraft(null);}}>Usar esta iglesia</button></div>
    </div>;
  }
  return <div className="sede-picker">
    {previous && <p className="sede-previous">Registro anterior: <strong>{churchDisplayName(previous)}</strong>. Confirma tu sede en el directorio.</p>}
    <label htmlFor={id}>Nombre de la iglesia o municipio</label>
    <div className="sede-search"><Search size={21} aria-hidden="true"/><input ref={input} id={id} type="search" value={query} onChange={e=>{setQuery(e.target.value); setLimit(8);}} placeholder="Ej. Cabecera del Llano o Bucaramanga" autoComplete="off" /></div>
    <div className="sede-tools"><span>Directorio IPUC</span><label className="sede-filter"><SlidersHorizontal size={15} aria-hidden="true"/><select aria-label="Filtrar por distrito" value={district} onChange={e=>{setDistrict(e.target.value);setLimit(8);}}><option value="">Todos los distritos</option>{Array.from({length:35},(_,i)=><option value={i+1} key={i}>Distrito {i+1}</option>)}</select><ChevronDown size={14} aria-hidden="true"/></label></div>
    <div role="status" className={showResults && matches.length ? 'sede-count' : 'sede-hint'}>
      {!(showResults && matches.length>0) && <Church size={22} aria-hidden="true"/>}
      {failed ? 'No pudimos cargar el directorio completo. Reintenta antes de proponer una sede.' : !rows || (showResults && !matches.length && !fresh) ? 'Cargando el directorio…' : !showResults ? 'Escribe al menos dos letras. Si hay iglesias con el mismo nombre, fíjate en el municipio y el distrito.' : matches.length ? (matches.length===1 ? '1 sede encontrada' : matches.length+' sedes encontradas') : 'No encontramos esa sede. Prueba con el municipio o cambia el distrito.'}
    </div>
    {failed && <button className="sede-more" type="button" onClick={()=>{setFailed(false);setRetry(n=>n+1);}}>Volver a cargar</button>}
    {allowProposal && api.directoryAdditions && fresh && !failed && showResults && !matches.length && <button className="sede-more" type="button" onClick={()=>setDraft({nombre:query.trim().slice(0,120),city:'',department:'',district})}>Agregar mi iglesia</button>}
    {showResults && matches.length>0 && <ul className="sede-results">{matches.slice(0,limit).map(row=><li key={row.id}><button type="button" onClick={()=>{refocus.current=true;onChange(row);}}>
      <MapPin size={19} aria-hidden="true"/><span className="sede-result-name"><strong>{churchDisplayName(row.nombre)}</strong><small>{place(row)}</small></span><span className="sede-district">Distrito {row.district}</span><ChevronRight className="sede-chevron" size={16} aria-hidden="true"/>
    </button></li>)}</ul>}
    {matches.length>limit && <button className="sede-more" type="button" onClick={()=>setLimit(n=>n+12)}>Ver más sedes <ChevronDown size={16}/></button>}
  </div>;
}
