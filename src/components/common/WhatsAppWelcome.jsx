import { useEffect, useRef, useState } from 'react';
import { MessageCircle, ArrowUpRight, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import guideUrl from '../../../output/pdf/Guia-Red-5000-Amigos.pdf?url';
import { communityUrl } from '../../utils/communityDirectory';

const configured = import.meta.env.VITE_WHATSAPP_CHANNEL_URL?.trim();
const destination = /^https:\/\/(www\.)?whatsapp\.com\/channel\/[\w-]+\/?$/i.test(configured || '') ? {url:configured, name:'canal'} : {url:communityUrl, name:'comunidad'};
const title = destination.name==='canal' ? 'Haz parte del canal de WhatsApp' : 'Haz parte de la comunidad de WhatsApp';
const key = 'sm:whatsapp-welcome:v1:'+destination.url.split('?')[0];
const link = <a className="network-action" href={destination.url} target="_blank" rel="noopener noreferrer">Abrir WhatsApp <ArrowUpRight size={18}/></a>;

export function LandingWhatsApp() {
  return <section className="network-invite"><MessageCircle size={32} aria-hidden="true"/><div><h2>{title}</h2><p>Recibe convocatorias y noticias de la Red de los 5000 Amigos.</p><a className="underline" href={guideUrl} download="Guia-Red-5000-Amigos.pdf">Descargar la guía de la red (PDF)</a></div>{link}</section>;
}
export default function WhatsAppWelcome() {
  const dialog=useRef(null);
  const [never,setNever]=useState(false);
  const [done,setDone]=useState(()=>{try{return localStorage.getItem(key)==='off';}catch{return false;}});
  const {pathname}=useLocation();
  const skip=['/reset-password','/restablecer-contrasena','/auth/callback','/recuperar','/forgot-password'].includes(pathname);
  useEffect(()=>{
    const el=dialog.current;
    if (!el || done || skip) return;
    el.showModal();
    return ()=>{ if(el.open) el.close(); };
  },[done,skip]);
  function dismiss(){
    if(never) {try{localStorage.setItem(key,'off');}catch{/* Browser privacy mode. */}}
    setDone(true);
  }
  if(done || skip) return null;
  return <dialog className="network-dialog" ref={dialog} aria-labelledby="network-welcome-title" onCancel={e=>{e.preventDefault();dismiss();}}>
    <button type="button" className="network-close" aria-label="Cerrar invitación" onClick={dismiss}><X/></button>
    <MessageCircle size={32} aria-hidden="true"/><h2 id="network-welcome-title">{title}</h2><p>Encuentra los avisos y las próximas reuniones de la red.</p>
    <label><input type="checkbox" checked={never} onChange={e=>setNever(e.target.checked)}/> No recordármelo más en este dispositivo</label>
    <div><a className="network-action" href={destination.url} target="_blank" rel="noopener noreferrer" onClick={dismiss}>Abrir WhatsApp <ArrowUpRight size={18}/></a><button type="button" onClick={dismiss}>Ahora no</button></div>
  </dialog>;
}
