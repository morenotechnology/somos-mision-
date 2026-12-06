import { useEffect, useRef, useState } from 'react';
import { Check, Church } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useAppStore } from '../../store/useAppStore';
import { hasDirectoryChurch } from '../../utils/churchAssignment';
import { cleanProfileContact } from '../../utils/profileContact';
import ChurchPicker from './ChurchPicker';
import './church-welcome.css';

export default function ChurchWelcome({ user }) {
  const dialog = useRef(null);
  const saving = useRef(false);
  const [church, setChurch] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const defer = useAppStore(s => s.deferChurchForVisit);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  async function confirm() {
    if (!church || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const saved = await api.perfiles.update(user.id, church.proposed ? {churchProposal:church} : { congregationId: church.id }, { onlyIfChurchPending: true });
      const store = useAppStore.getState();
      if (store.currentUser?.id !== user.id) return;
      if (saved?.id !== user.id || (!hasDirectoryChurch(saved) && saved.churchProposal?.status!=='pending')) throw new Error('Sede sin confirmar');
      store.setCurrentUser(saved);
      toast.success(saved.churchProposal?.status==='pending' ? 'Solicitud de iglesia enviada.' : Number(saved.congregationId) === church.id ? 'Tu sede quedó confirmada.' : 'Tu perfil ya tenía una sede confirmada. Se conservó esa sede.');
    } catch {
      setError('No pudimos confirmar la sede. Revisa tu conexión y vuelve a intentarlo.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <dialog ref={dialog} className="church-welcome" aria-labelledby="confirm-church-title" aria-describedby="confirm-church-intro"
    onCancel={e=>{e.preventDefault();if(!saving.current) defer();}}>
    <div className="church-welcome__body">
      <header><Church size={25} aria-hidden="true"/>
        <h2 id="confirm-church-title" tabIndex={-1} autoFocus>Confirma tu iglesia</h2>
        <p id="confirm-church-intro">Elige la sede del directorio IPUC que debe aparecer en tu perfil.</p>
      </header>
      <fieldset disabled={busy}>
        {user.churchProposal?.status==='rejected' && <p className="sede-previous">No se aprobó «{user.churchProposal.nombre}». Puedes elegir otra sede o corregir los datos.</p>}
        <ChurchPicker allowProposal previous={cleanProfileContact(user.congregation)} value={church} onChange={value=>{setChurch(value);setError('');}} />
      </fieldset>
      {error && <p className="church-welcome__error" role="alert">{error}</p>}
    </div>
    <footer>
      <button type="button" onClick={defer} disabled={busy}>Más tarde</button>
      <button type="button" onClick={confirm} disabled={!church || busy}><Check size={17} aria-hidden="true"/>{busy ? 'Guardando…' : church?.proposed ? 'Enviar solicitud' : 'Confirmar mi sede'}</button>
    </footer>
  </dialog>;
}
