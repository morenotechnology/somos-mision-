import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { api } from './api';
import { useAppStore } from './store/useAppStore';
import WhatsAppWelcome from './components/common/WhatsAppWelcome';
import NetworkGuide from './components/common/NetworkGuide';
import { hasDirectoryChurch } from './utils/churchAssignment';
import './registration-network.css';
import AppLayout from './components/layout/AppLayout';
import { canPublish, isSuperadmin } from './utils/permissions';

const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ChurchWelcome = lazy(() => import('./components/common/ChurchWelcome'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Hub = lazy(() => import('./pages/Hub'));
const Publish = lazy(() => import('./pages/Publish'));
const Ranking = lazy(() => import('./pages/Ranking'));
const Missions = lazy(() => import('./pages/Missions'));
const Profile = lazy(() => import('./pages/Profile'));
const Admin = lazy(() => import('./pages/Admin'));
const NotFound = lazy(() => import('./pages/NotFound'));

function PageLoader() {
  return (
    <div className="h-screen flex items-center justify-center bg-[#F5F7FA]">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-4 border-[#1A237E] border-t-[#D4AF37] rounded-full animate-spin" />
        <p className="text-[#475569] text-sm font-medium">Cargando...</p>
      </div>
    </div>
  );
}

function AuthBootstrap() {
  const bootstrapAuth = useAppStore((state) => state.bootstrapAuth);
  const loginFromApi = useAppStore((state) => state.loginFromApi);
  const setAuthReady = useAppStore((state) => state.setAuthReady);

  useEffect(() => {
    bootstrapAuth();
    const subscription = api.auth.onAuthStateChange(async (_event, session) => {
      if (!session?.user) {
        loginFromApi({ user: null, session: null, sharedContentIds: [], completedMissionIds: [] });
        setAuthReady(true);
        return;
      }
      try {
        const payload = await api.auth.getSession();
        if (payload?.user) loginFromApi(payload);
      } finally {
        setAuthReady(true);
      }
    });

    return () => subscription?.unsubscribe?.();
  }, [bootstrapAuth, loginFromApi, setAuthReady]);

  return null;
}

function ProtectedRoute({ children }) {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const authReady = useAppStore((state) => state.authReady);

  if (!authReady) return <PageLoader />;
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function SuperAdminRoute({ children }) {
  const currentUser = useAppStore((state) => state.currentUser);
  return isSuperadmin(currentUser) ? children : <Navigate to="/noticias" replace />;
}

function EditorRoute({ children }) {
  const currentUser = useAppStore(state => state.currentUser);
  return canPublish(currentUser) ? children : <Navigate to="/noticias" replace />;
}

function HomeRoute() {
  const authReady = useAppStore((state) => state.authReady);
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);

  if (!authReady) return <PageLoader />;
  return isAuthenticated ? <Navigate to="/noticias" replace /> : <Landing previewOnly />;
}

const noChurchPrompt = new Set(['/guia','/register','/registro','/crear-cuenta','/login','/ingresar','/signin','/reset-password','/restablecer-contrasena','/auth/callback','/recuperar','/forgot-password']);

function EntryPrompts() {
  const {pathname} = useLocation();
  const ready = useAppStore(s => s.authReady);
  const user = useAppStore(s => s.currentUser);
  const deferred = useAppStore(s => s.churchDeferredFor);
  const pending = ready && user?.id && deferred !== user.id && !hasDirectoryChurch(user) && user.churchProposal?.status !== 'pending' && !noChurchPrompt.has(pathname.replace(/\/+$/, ''));
  return <>
    <WhatsAppWelcome suspended={!ready || Boolean(pending)} />
    {pending && <Suspense fallback={null}><ChurchWelcome key={user.id} user={user} /></Suspense>}
  </>;
}

function AppSurfaces() {
  const location = useLocation();
  const navigate = useNavigate();
  const guide = location.pathname.replace(/\/+$/, '') === '/guia';
  const background = guide && location.state?.guideBackground;
  return (
    <>
      <AuthBootstrap />
      <EntryPrompts />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: '#0F172A',
            color: '#fff',
            borderRadius: '12px',
            fontSize: '14px',
            fontFamily: 'Inter, sans-serif',
            boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
          },
          success: { iconTheme: { primary: '#D4AF37', secondary: '#0F172A' } },
        }}
      />
      <Suspense fallback={<PageLoader />}>
        <Routes location={background || location}>
          <Route path="/guia" element={<Landing previewOnly />} />
          <Route path="/" element={<HomeRoute />} />
          <Route path="/home" element={<HomeRoute />} />
          <Route path="/inicio" element={<HomeRoute />} />
          <Route path="/saber-mas" element={<Landing />} />
          <Route path="/ver-mas" element={<Navigate to="/saber-mas" replace />} />
          <Route path="/saber-mas/*" element={<Navigate to="/saber-mas" replace />} />
          <Route path="/conoce-mas" element={<Navigate to="/saber-mas" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/ingresar" element={<Navigate to="/login" replace />} />
          <Route path="/signin" element={<Navigate to="/login" replace />} />
          <Route path="/register" element={<Register />} />
          <Route path="/registro" element={<Navigate to="/register" replace />} />
          <Route path="/crear-cuenta" element={<Navigate to="/register" replace />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/recuperar" element={<Navigate to="/forgot-password" replace />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/restablecer-contrasena" element={<Navigate to="/reset-password" replace />} />
          <Route path="/auth/callback" element={<Login />} />

          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route path="/dashboard" element={<Navigate to="/noticias" replace />} />
            <Route path="/dashboard/*" element={<Navigate to="/noticias" replace />} />
            <Route path="/inicio-app" element={<Navigate to="/noticias" replace />} />
            <Route path="/hub" element={<Hub />} />
            <Route path="/hub/*" element={<Navigate to="/hub" replace />} />
            <Route path="/noticias" element={<Hub />} />
            <Route path="/noticias/*" element={<Navigate to="/noticias" replace />} />
            <Route path="/contenido" element={<Navigate to="/noticias" replace />} />
            <Route path="/contenidos" element={<Navigate to="/noticias" replace />} />
            <Route path="/publicaciones" element={<Navigate to="/noticias" replace />} />
            <Route path="/publicar" element={<EditorRoute><Publish /></EditorRoute>} />
            <Route path="/ranking" element={<Ranking />} />
            <Route path="/ranking/*" element={<Navigate to="/ranking" replace />} />
            <Route path="/hall" element={<Navigate to="/ranking" replace />} />
            <Route path="/hall-de-honor" element={<Navigate to="/ranking" replace />} />
            <Route path="/missions" element={<Missions />} />
            <Route path="/missions/*" element={<Navigate to="/missions" replace />} />
            <Route path="/misiones" element={<Navigate to="/missions" replace />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/*" element={<Navigate to="/profile" replace />} />
            <Route path="/perfil" element={<Navigate to="/profile" replace />} />
            <Route path="/admin" element={<SuperAdminRoute><Admin /></SuperAdminRoute>} />
            <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      {guide && <NetworkGuide onDismiss={() => background ? navigate(-1) : navigate('/', { replace:true })} />}
    </>
  );
}

export default function App() {
  return <BrowserRouter><AppSurfaces /></BrowserRouter>;
}
