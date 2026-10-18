import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { WifiOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage, useT } from '../../i18n';
import BrandedLoader from '../ui/BrandedLoader';

function SessionUnavailable({ onRetry }) {
  const t = useT();
  const { dir, lang } = useLanguage();
  return (
    <main dir={dir} lang={lang} className="flex min-h-screen items-center justify-center bg-primary px-5">
      <section role="alert" className="max-w-sm text-center">
        <WifiOff className="mx-auto h-8 w-8 text-secondary" aria-hidden="true" />
        <h1 className="mt-4 font-display text-xl font-bold text-light-accent">{t('session.offline.title')}</h1>
        <p className="mt-2 text-sm text-light-accent/60">{t('session.offline.body')}</p>
        <button type="button" onClick={onRetry} className="mt-6 rounded-xl bg-secondary px-5 py-2.5 text-sm font-semibold text-white">
          {t('session.retry')}
        </button>
      </section>
    </main>
  );
}

function Forbidden() {
  const t = useT();
  useEffect(() => { toast.error(t('session.forbidden'), { id: 'forbidden-route' }); }, [t]);
  return <Navigate to="/dashboard" replace />;
}

export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, loading, bootError, restore, user } = useAuth();
  const location = useLocation();
  const t = useT();

  // While the session is verified, show the current brand rather than a
  // placeholder icon, so there is no flash of an old identity.
  if (loading) return <BrandedLoader variant="screen" label={t('session.checking')} />;

  // The API could not be reached: offer a retry rather than a sign-in form
  // that would fail the same way.
  if (bootError) return <SessionUnavailable onRetry={restore} />;

  if (isAuthenticated && allowedRoles && !allowedRoles.includes(user?.role)) return <Forbidden />;

  // Remember where they were headed so signing in returns there, instead of
  // always landing on the dashboard index.
  return isAuthenticated
    ? children
    : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}
