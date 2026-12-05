import { useEffect, useId, useRef, useState } from 'react';
import { BookOpen, X, Church, Send, Camera, MessageCircle, UserCheck, Award } from 'lucide-react';
import './network-guide.css';

const chapters = [
  { label: 'Primeros pasos', title: 'Tu iglesia en la red', intro: 'El registro te conecta con tu congregación para participar desde tu sede.', entries: [
    [Church, 'Elige tu sede', 'En «Unirme ahora», completa tus datos. Busca tu iglesia por nombre o municipio y comprueba el distrito antes de elegir.'],
    [Send, 'Participa en Noticias', 'Reacciona, comenta o responde a otros miembros. Para compartir una publicación, usa el botón de compartir de la red.'],
    [Camera, 'Completa Mi perfil', 'Puedes subir tu foto, consultar tus insignias y corregir tu congregación. Los avisos y convocatorias están en la comunidad de WhatsApp de la portada.'],
  ]},
  { label: 'Pastores', title: 'Cómo verificar tu rol', intro: 'No necesitas una llave pastoral. La contraseña de tu cuenta sigue siendo privada.', entries: [
    [Church, 'Confirma que eres pastor', 'Al terminar el registro, elige «Soy pastor» y luego «Sí, solicito la verificación». También puedes elegir registrarte como multiplicador.'],
    [MessageCircle, 'Participa mientras esperas', 'Hasta que se revise tu solicitud, participas como multiplicador: puedes compartir noticias y completar misiones.'],
    [UserCheck, 'El equipo verifica tu solicitud', 'Un superadmin revisa tu identidad y congregación. Si te aprueba, tu rol cambia a pastor; si no, sigues como multiplicador. La aprobación no da permisos para editar noticias.'],
  ]},
  { label: 'Puntos XP', title: 'Qué suma puntos', intro: 'Tu total de XP determina tu nivel y tu puesto en el ranking.', entries: [
    [50, 'Compartir una publicación', 'Confirma el compartido en la red. La base habitual es de 50 XP y puede variar según la publicación y los bonos. Solo suma la primera vez.'],
    [140, 'Completar la misión semanal', 'Comparte un contenido de la coordinación indicada. Cada misión suma una vez por semana, desde el lunes (hora de Colombia).'],
    [400, 'Invitar con «Uno trae uno»', 'Comparte tu enlace de Mi perfil. Ganas los puntos cuando tu invitado se registra y comparte su primera publicación.'],
  ]},
];

export default function NetworkGuide({ onDismiss }) {
  const dialog = useRef(null);
  const panel = useRef(null);
  const tabs = useRef([]);
  const prefix = useId();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement;
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.documentElement.style.overflow = overflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  function select(next) {
    setIndex(next);
    if (panel.current) panel.current.scrollTop = 0;
  }
  function move(event, i) {
    const next = {ArrowRight:(i+1)%3,ArrowLeft:(i+2)%3,Home:0,End:2}[event.key];
    if (next === undefined) return;
    event.preventDefault(); select(next); tabs.current[next].focus();
  }
  return <dialog ref={dialog} className="red-guide" aria-labelledby={prefix+'title'}
    onCancel={e=>{e.preventDefault();onDismiss();}} onClick={e=>{if(e.target===dialog.current) onDismiss();}}>
    <div className="red-guide__sheet">
      <header className="red-guide__cover">
        <button type="button" className="red-guide__close" onClick={onDismiss} aria-label="Cerrar guía"><X size={21}/></button>
        <BookOpen size={24} aria-hidden="true"/>
        <h2 id={prefix+'title'}>Guía de la red</h2>
        <p>Misiones Nacionales · Red de los 5000 Amigos</p>
      </header>
      <div role="tablist" aria-label="Temas de la guía" className="red-guide__tabs">
        {chapters.map((c,i)=><button ref={el=>{tabs.current[i]=el;}} type="button" key={c.label} role="tab"
          id={prefix+'tab'+i} aria-controls={prefix+'panel'+i} aria-selected={i===index} tabIndex={i===index?0:-1}
          onKeyDown={e=>move(e,i)} onClick={()=>select(i)}>{c.label}</button>)}
      </div>
      <div ref={panel} className="red-guide__read">
        {chapters.map((c,i)=><section key={c.label} role="tabpanel" id={prefix+'panel'+i} aria-labelledby={prefix+'tab'+i} tabIndex="0" hidden={i!==index}>
          <h3>{c.title}</h3><p className="red-guide__intro">{c.intro}</p>
          <dl>{c.entries.map(([mark,title,body])=>{
            const Icon = typeof mark === 'number' ? null : mark;
            return <div key={title}><dt>{Icon ? <Icon size={20} aria-hidden="true"/> : <span className="red-guide__xp">{mark} <small>XP</small></span>}<strong>{title}</strong></dt><dd>{body}</dd></div>;
          })}</dl>
          {i===1 && <p className="red-guide__note"><Church size={18} aria-hidden="true"/> El contador de la portada incluye a pastores y multiplicadores activos, sin duplicarlos.</p>}
          {i===2 && <p className="red-guide__note"><Award size={18} aria-hidden="true"/> En Mi perfil puedes ver tus insignias ganadas y las que aún están bloqueadas.</p>}
        </section>)}
      </div>
      <footer className="red-guide__foot"><span>{index+1} de {chapters.length}</span>
        <button type="button" onClick={()=>{ if(index===chapters.length-1) {onDismiss();return;} select(index+1);tabs.current[index+1].focus(); }}>{index===chapters.length-1 ? 'Listo' : 'Siguiente: '+chapters[index+1].label}</button>
      </footer>
    </div>
  </dialog>;
}
