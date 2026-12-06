import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { referralCode } from '../utils/referral';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../api';
import ChurchPicker from '../components/common/ChurchPicker';
import GuideLink from '../components/common/GuideLink';
import { churchDisplayName } from '../utils/churchDisplayName';
import BrandLogo from '../components/common/BrandLogo';
import { useAppStore } from '../store/useAppStore';

const steps = [
  { label: 'Cuenta', desc: 'Datos de acceso' },
  { label: 'Iglesia', desc: 'Directorio IPUC' },
  { label: 'Participación', desc: 'Confirma tu rol' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RegisterBrandPanel() {
  return (
    <aside className="auth-brand-panel auth-brand-panel-register">
      <img src="/media/colombia-red-dorada.jpg" alt="" aria-hidden="true" className="auth-brand-map" />
      <div className="auth-brand-overlay" />
      <div className="auth-brand-content">
        <div className="auth-brand-lockup">
          <span><BrandLogo decorative /></span>
          <strong>Misiones Nacionales</strong>
        </div>
        <div className="auth-brand-copy">
          <p>Red de los 5000 Amigos</p>
          <h2>Tu iglesia en la red.</h2>
          <span>Conecta con Misiones Nacionales desde tu congregación.</span>
        </div>
      </div>
    </aside>
  );
}

function AuthInput({ icon: Icon, as = 'input', children, ...props }) {
  const Control = as;
  return (
    <div className="auth-input-wrap">
      <Icon size={17} />
      <Control className="auth-input" {...props}>{children}</Control>
    </div>
  );
}

function FieldGroup({ label, children }) {
  return (
    <label className="auth-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export default function Register() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const invitation = referralCode(params.get('ref'));
  const { loginFromApi } = useAppStore();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [betaModal, setBetaModal] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'multiplicador',
  });
  const [church, setChurch] = useState(null);
  const [pastorChoice, setPastorChoice] = useState('');
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const validateStep = (stepToValidate = step) => {
    if (stepToValidate === 0 && (!form.name || !form.email || !form.phone || !form.password)) {
      toast.error('Completa todos los datos de la cuenta');
      return false;
    }
    if (stepToValidate === 0 && !EMAIL_PATTERN.test(form.email.trim())) {
      toast.error('Ingresa un correo válido');
      return false;
    }
    if (stepToValidate === 0 && form.password.length < 8) {
      toast.error('La contraseña debe tener mínimo 8 caracteres');
      return false;
    }
    if (stepToValidate === 1 && !church) { toast.error('Selecciona tu sede o solicita agregar tu iglesia.'); return false; }
    if (stepToValidate === 2 && form.role === 'pastor' && !pastorChoice) { toast.error('Confirma cómo quieres registrarte.'); return false; }
    return true;
  };

  const validateRegistration = () => {
    for (const stepIndex of [0, 1, 2]) {
      if (!validateStep(stepIndex)) {
        setStep(stepIndex);
        return false;
      }
    }
    return true;
  };

  const finishRegistration = () => {
    if (!betaModal) return;
    setBetaModal(null);
    navigate(betaModal.needsEmailConfirmation ? '/login' : '/noticias');
  };

  const handleSubmit = async () => {
    if (!validateRegistration()) return;
    setLoading(true);
    try {
      const pastorRequested = form.role === 'pastor' && pastorChoice === 'yes';
      const result = await api.auth.register({ ...form, role: 'multiplicador', pastorRequested,
        referralCode: invitation, district: 'd'+church.district, congregation: church.proposed ? undefined : church.nombre, congregationId: church.id, churchProposal:church.proposed ? church : undefined });
      if (pastorRequested) toast.success('Solicitud recibida. Tu rol pastoral queda pendiente de aprobación.');
      if (result.needsEmailConfirmation) {
        setBetaModal({
          needsEmailConfirmation: true,
          email: form.email.trim(),
        });
        return;
      }
      loginFromApi(result);
      navigate('/noticias');
    } catch (error) {
      toast.error(error.message || 'No se pudo completar el registro');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <RegisterBrandPanel />
      <section className="auth-form-panel">
        <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }} className="auth-card auth-card-register">
          <div className="register-toplinks"><button type="button" onClick={() => navigate('/')} className="auth-back-button">
            <ArrowLeft size={16} />
            Volver al inicio
          </button><GuideLink className="network-guide-link"><BookOpen size={17}/> Guía de la red</GuideLink></div>

          <div className="auth-mobile-brand">
            <span><BrandLogo decorative /></span>
            <strong>Misiones Nacionales</strong>
          </div>

          <div className="auth-card-header">
            {invitation && <p className="auth-eyebrow">Uno trae uno · Registro por invitación</p>}
            <h1>{['Únete a la red','Encuentra tu iglesia','Tu participación'][step]}</h1>
            <p>{['Crea tu cuenta para participar desde tu congregación.','Busca tu sede. Si no aparece, puedes proponerla.','Confirma cómo participarás desde tu iglesia.'][step]}</p>
          </div>

          <nav className="registro-steps" aria-label="Pasos del registro">
            {steps.map((item, index) => {
              const active = index === step;
              const done = index < step;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    if (index <= step) setStep(index);
                  }}
                  disabled={index > step}
                  aria-current={active ? 'step' : undefined}
                  className={`${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}
                >
                  <span>{done ? <CheckCircle size={15} /> : index + 1}</span>
                  <strong>{item.label}</strong>
                </button>
              );
            })}
          </nav>

          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.24 }} className="auth-form">
              {step === 0 && (
                <>
                  <FieldGroup label="Nombre completo">
                    <AuthInput icon={User} value={form.name} onChange={(event) => set('name', event.target.value)} placeholder="Carlos Andres Perez" />
                  </FieldGroup>
                  <FieldGroup label="Correo electrónico">
                    <AuthInput icon={Mail} type="email" value={form.email} onChange={(event) => set('email', event.target.value)} placeholder="tu@correo.com" />
                  </FieldGroup>
                  <FieldGroup label="Teléfono / WhatsApp">
                    <AuthInput icon={Phone} value={form.phone} onChange={(event) => set('phone', event.target.value)} placeholder="+57 300 000 0000" />
                  </FieldGroup>
                  <FieldGroup label="Contraseña">
                    <AuthInput icon={Lock} type="password" value={form.password} onChange={(event) => set('password', event.target.value)} placeholder="Minimo 8 caracteres" />
                  </FieldGroup>
                </>
              )}

              {step === 1 && <ChurchPicker allowProposal value={church} onChange={setChurch} />}
              {step === 2 && <>
                <FieldGroup label="¿Cómo participas en la red?"><AuthInput as="select" icon={ShieldCheck} value={form.role} onChange={e=>{set('role',e.target.value);setPastorChoice('');}}><option value="multiplicador">Soy multiplicador</option><option value="pastor">Soy pastor</option></AuthInput></FieldGroup>
                {form.role === 'pastor' && <fieldset className="pastor-confirm"><legend>¿Eres pastor?</legend><p>La aprobación de tu rol pastoral se realiza después del registro. Mientras tanto, puedes participar como multiplicador.</p>
                <label><input type="radio" name="pastor" checked={pastorChoice==='yes'} onChange={()=>setPastorChoice('yes')}/> Sí, solicito la verificación</label>
                <label><input type="radio" name="pastor" checked={pastorChoice==='no'} onChange={()=>setPastorChoice('no')}/> No, registrarme como multiplicador</label></fieldset>}
                <small className="registro-resumen">{churchDisplayName(church?.nombre)} · {churchDisplayName(church?.city)} · Distrito {church?.district}</small>
              </>}
            </motion.div>
          </AnimatePresence>

          <div className="auth-register-actions">
            <button type="button" onClick={() => (step > 0 ? setStep((value) => value - 1) : navigate('/login'))} className="auth-light-button">
              <ArrowLeft size={16} />
              Atrás
            </button>

            {step < steps.length - 1 ? (
              <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.985 }} type="button" disabled={step===1 && !church} onClick={() => validateStep() && setStep((value) => value + 1)} className="auth-submit-button is-compact">
                Continuar
                <ArrowRight size={17} />
              </motion.button>
            ) : (
              <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.985 }} type="button" onClick={handleSubmit} disabled={loading} className="auth-submit-button is-compact is-gold">
                {loading ? <span className="auth-spinner is-dark" /> : <><CheckCircle size={17} /> Completar registro</>}
              </motion.button>
            )}
          </div>

          <p className="auth-switch">
            ¿Ya tienes cuenta?
            <button type="button" onClick={() => navigate('/login')}>Iniciar sesión</button>
          </p>
        </motion.div>

        <AnimatePresence>
          {betaModal && (
            <>
              <motion.div
                className="auth-beta-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
              <motion.div
                className="auth-beta-modal-shell"
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18, scale: 0.96 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
                  <div className="auth-beta-modal is-email-confirm">
                  <div className="auth-beta-pill">Verificación pendiente</div>
                  <div className="auth-beta-badge">
                    <Mail size={26} />
                  </div>
                  <p className="auth-beta-kicker">Confirma tu correo</p>
                  <h3>Revisa tu correo para activar la cuenta</h3>
                  <p>Abre el enlace de confirmación que enviamos a este correo. Si no aparece, revisa también la carpeta de spam:</p>
                  <div className="auth-email-callout">
                    <Mail size={16} />
                    {betaModal.email}
                  </div>
                  <button type="button" className="auth-submit-button auth-beta-cta" onClick={finishRegistration}>
                    Volver al inicio de sesión
                    <ArrowRight size={17} />
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </section>
    </main>
  );
}
