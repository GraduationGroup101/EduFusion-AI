import Brand from '../components/Brand';
import EarlyAccessForm from '../components/beta/EarlyAccessForm';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import {
  Eye, EyeOff, Lock, User, ArrowRight, ArrowLeft,
  Building2, AlertCircle, MessageSquare, Youtube, FileQuestion, TrendingUp, KeyRound,
} from 'lucide-react';
import { authService, clearReturnTo, peekReturnTo } from '../services/api';
import { LanguageToggle, googleErrorKey, useLanguage, useT } from '../i18n';
import GoogleButton from '../components/auth/GoogleButton';
import { authErrorKey } from '../services/authErrors';

const BRAND_POINTS = [
  { icon: TrendingUp, label: 'EduPredict', key: 'brand.edupredict' },
  { icon: Youtube, label: 'LectureScribe', key: 'brand.lecturescribe' },
  { icon: MessageSquare, label: 'Academic Chatbot', key: 'brand.chatbot' },
  { icon: FileQuestion, label: 'Quiz Generator', key: 'brand.quiz' },
];

const SLOW_SIGN_IN_MS = 8000;


const inputClass = (invalid) =>
  'w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-light-accent ' +
  'placeholder-light-accent/30 transition-colors focus:outline-none focus:ring-2 ' +
  (invalid ? 'border-accent focus:border-accent focus:ring-accent/20' : 'border-border focus:border-secondary focus:ring-secondary/20');

/** A labelled field with an optional hint and an inline error tied to the input. */
const Field = ({ id, label, hint, error, children }) => (
  <div>
    <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wider text-light-accent/70">{label}</label>
    <div className="mt-2">{children}</div>
    {error
      ? <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-accent"><AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{error}</p>
      : hint && <p id={`${id}-hint`} className="mt-1.5 text-xs leading-relaxed text-light-accent/45">{hint}</p>}
  </div>
);

const describedBy = (id, error, hint) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

export default function Auth({ mode = 'login' }) {
  const reduceMotion = useReducedMotion();
  const [form, setForm] = useState({ username: '', password: '', remember: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  const [providers, setProviders] = useState({ google: false, google_signup: false });
  const { login, isAuthenticated } = useAuth();
  const { lang, dir } = useLanguage();
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);
  const noticeShown = useRef(false);
  // Where to land after sign-in, fixed when the page opens.
  const redirectTo = useRef(null);
  if (redirectTo.current === null) redirectTo.current = location.state?.from || peekReturnTo() || '/dashboard';
  const navigated = useRef(false);

  // The only navigation after sign-in: whichever way the session was
  // established (this form, Google, another tab), land where the visitor was going.
  useEffect(() => {
    if (!isAuthenticated || navigated.current) return;
    navigated.current = true;
    clearReturnTo();
    navigate(redirectTo.current, { replace: true });
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    let cancelled = false;
    authService.providers()
      .then(({ data }) => { if (!cancelled) setProviders(data); })
      .catch(() => { /* Without the list, only PIN sign-in is offered. */ });
    return () => { cancelled = true; };
  }, []);

  // Notices handed over in the URL (an ended session or a Google sign-in that
  // could not finish) are shown once, then removed so a refresh does not repeat them.
  useEffect(() => {
    if (noticeShown.current) return;
    const expired = searchParams.get('expired');
    const googleError = searchParams.get('google_error');
    if (!expired && !googleError) return;
    noticeShown.current = true;
    if (expired) toast(t('auth.expired'), { icon: '🔒' });
    if (googleError) setFormError(t(googleErrorKey(googleError)));
    const next = new URLSearchParams(searchParams);
    next.delete('expired');
    next.delete('google_error');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, t]);

  useEffect(() => {
    if (!loading) { setSlow(false); return undefined; }
    const timer = setTimeout(() => setSlow(true), SLOW_SIGN_IN_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  const legacyRegistration = mode === 'register';
  const tabs = [
    { key: 'login', path: '/login', label: t('auth.tab.login') },
    { key: 'early-access', path: '/beta/request', label: t('beta.request') },
  ];
  const switchMode = (tab) => {
    if (tab.key !== mode) navigate(tab.path, { state: location.state });
  };
  const onTabKeyDown = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[1] : tabs.find(tab => tab.key !== mode);
    document.getElementById('auth-tab-' + next.key)?.focus();
    switchMode(next);
  };

  const update = (field) => (event) => {
    const value = field === 'remember' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setFormError('');
  };

  const trackCapsLock = (event) => setCapsLock(Boolean(event.getModifierState?.('CapsLock')));

  const handleLogin = async (event) => {
    event.preventDefault();
    const nextErrors = {
      username: form.username.trim() ? undefined : t('auth.error.username'),
      password: form.password ? undefined : t('auth.error.password'),
    };
    setErrors(nextErrors);
    if (nextErrors.username) { usernameRef.current?.focus(); return; }
    if (nextErrors.password) { passwordRef.current?.focus(); return; }
    setLoading(true);
    setFormError('');
    try {
      await login(form.username.trim(), form.password, form.remember);
      toast.success(t('auth.welcome'));
    } catch (err) {
      setFormError(t(authErrorKey(err)));
      setForm((prev) => ({ ...prev, password: '' }));
      passwordRef.current?.focus();
    } finally {
      setLoading(false);
    }
  };

  const returnTo = redirectTo.current === '/dashboard' ? undefined : redirectTo.current;

  return (
    <div dir={dir} lang={lang} className={`auth-page auth-${mode} min-h-screen bg-primary lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]`}>
      {/* ---------- Form panel ---------- */}
      <main className="auth-form-panel flex min-h-screen flex-col px-5 py-8 sm:px-8" aria-labelledby="auth-heading">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 lg:hidden">
            <Brand />
          </Link>
          <Link to="/" className="hidden items-center gap-1.5 text-xs text-light-accent/50 transition-colors hover:text-light-accent lg:inline-flex">
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />{t('auth.home')}
          </Link>
          <LanguageToggle />
        </div>

        <div className={`auth-form-content mx-auto w-full py-10 ${mode === 'register' ? 'max-w-lg' : 'max-w-md'}`}>
          {!legacyRegistration && (
            <div role="tablist" aria-label={t('auth.tabs')} className="mb-8 inline-flex max-w-full rounded-xl border border-border bg-surface p-1">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  id={`auth-tab-${tab.key}`}
                  type="button"
                  role="tab"
                  aria-selected={mode === tab.key}
                  aria-controls="auth-panel"
                  tabIndex={mode === tab.key ? 0 : -1}
                  onClick={() => switchMode(tab)}
                  onKeyDown={onTabKeyDown}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-secondary ${
                    mode === tab.key ? 'bg-secondary text-white shadow-sm' : 'text-muted hover:text-light-accent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          <div
            id={legacyRegistration ? undefined : 'auth-panel'}
            role={legacyRegistration ? undefined : 'tabpanel'}
            aria-labelledby={legacyRegistration ? undefined : `auth-tab-${mode}`}
          >
            <motion.div
              key={mode}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
            >
              {mode === 'login' ? (
                /* ---------------- Sign in ---------------- */
                <form onSubmit={handleLogin} className="space-y-6" noValidate>
                  <div>
                    <h1 id="auth-heading" className="font-display text-2xl font-bold text-light-accent">{t('auth.login.title')}</h1>
                    <p className="mt-1.5 text-sm text-light-accent/55">{t('auth.login.subtitle')}</p>
                  </div>

                  {formError && (
                    <p role="alert" className="flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/5 px-3 py-2.5 text-sm text-accent">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      {formError}
                    </p>
                  )}

                  <Field id="auth-username" label={t('auth.username')} hint={t('auth.username.hint')} error={errors.username}>
                    <span className="relative block">
                      <User className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-light-accent/35" aria-hidden="true" />
                      <input
                        ref={usernameRef}
                        id="auth-username"
                        name="username"
                        type="text"
                        inputMode="text"
                        value={form.username}
                        onChange={update('username')}
                        aria-invalid={Boolean(errors.username)}
                        aria-describedby={describedBy('auth-username', errors.username, t('auth.username.hint'))}
                        className={`${inputClass(errors.username)} ps-10`}
                        placeholder={t('auth.username.placeholder')}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                      />
                    </span>
                  </Field>

                  <Field id="auth-password" label={t('auth.password')} error={errors.password}
                    hint={capsLock ? t('auth.capsLock') : undefined}>
                    <span className="relative block">
                      <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-light-accent/35" aria-hidden="true" />
                      <input
                        ref={passwordRef}
                        id="auth-password"
                        name="password"
                        type={showPass ? 'text' : 'password'}
                        value={form.password}
                        onChange={update('password')}
                        onKeyDown={trackCapsLock}
                        onKeyUp={trackCapsLock}
                        aria-invalid={Boolean(errors.password)}
                        aria-describedby={describedBy('auth-password', errors.password, capsLock)}
                        className={`${inputClass(errors.password)} pe-11 ps-10`}
                        placeholder={t('auth.password.placeholder')}
                        autoComplete="current-password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((prev) => !prev)}
                        className="absolute end-3 top-1/2 -translate-y-1/2 text-light-accent/40 transition-colors hover:text-light-accent"
                        aria-label={showPass ? t('auth.password.hide') : t('auth.password.show')}
                        aria-pressed={showPass}
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </span>
                  </Field>

                  <div>
                    <label className="flex cursor-pointer items-start gap-2.5 text-sm text-light-accent/75">
                      <input type="checkbox" name="remember" checked={form.remember} onChange={update('remember')}
                        className="mt-0.5 h-4 w-4 rounded border-border accent-secondary" aria-describedby="auth-remember-hint" />
                      <span>
                        {t('auth.remember')}
                        <span id="auth-remember-hint" className="mt-0.5 block text-xs text-light-accent/45">{t('auth.remember.hint')}</span>
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    aria-busy={loading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-secondary py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-60"
                  >
                    {loading ? t('auth.submitting') : t('auth.submit')}
                    {!loading && <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />}
                  </button>
                  {slow && <p role="status" className="text-center text-xs text-light-accent/55">{t('auth.slow')}</p>}

                  {providers.google && (
                    <>
                      <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-light-accent/40" aria-hidden="true">
                        <span className="h-px flex-1 bg-border" />{t('auth.or')}<span className="h-px flex-1 bg-border" />
                      </div>
                      <GoogleButton intent="login" returnTo={returnTo} label={t('auth.google')} />
                    </>
                  )}

                  <details className="group rounded-xl border border-border bg-surface px-4 py-3">
                    <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-light-accent/70">
                      <KeyRound className="h-4 w-4 text-secondary" aria-hidden="true" />{t('auth.forgot')}
                    </summary>
                    <p className="mt-2 text-xs leading-relaxed text-light-accent/55">{t('auth.forgot.body')}</p>
                  </details>

                  {providers.pin_signup && (
                    <Link to="/register/student" className="block text-center text-sm font-semibold text-secondary hover:underline">
                      {t('auth.register.pin')}
                    </Link>
                  )}
                </form>
              ) : mode === 'early-access' ? (
                <EarlyAccessForm />
              ) : providers.google_signup || providers.pin_signup ? (
                /* ---------------- Register (Google and/or student ID) ---------------- */
                <section className="space-y-6">
                  <div>
                    <h1 id="auth-heading" className="font-display text-2xl font-bold text-light-accent">{t('auth.register.title')}</h1>
                    <p className="mt-1.5 text-sm text-light-accent/55">{t(providers.google_signup ? 'google.signup.subtitle' : 'auth.register.pin.hint')}</p>
                  </div>
                  {formError && (
                    <p role="alert" className="flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/5 px-3 py-2.5 text-sm text-accent">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{formError}
                    </p>
                  )}
                  {providers.google_signup && (
                    <>
                      <ol className="space-y-3 text-sm text-light-accent/70">
                        {['google.signup.step1', 'google.signup.step2', 'google.signup.step3'].map((key, index) => (
                          <li key={key} className="flex items-start gap-3">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary/10 text-xs font-bold text-secondary">{index + 1}</span>
                            <span className="pt-0.5">{t(key)}</span>
                          </li>
                        ))}
                      </ol>
                      <GoogleButton intent="signup" label={t('google.signup.button')} />
                    </>
                  )}
                  {providers.google_signup && providers.pin_signup && (
                    <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-light-accent/40" aria-hidden="true">
                      <span className="h-px flex-1 bg-border" />{t('auth.or')}<span className="h-px flex-1 bg-border" />
                    </div>
                  )}
                  {providers.pin_signup && (
                    <Link to="/register/student"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-secondary py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5">
                      <User className="h-4 w-4" aria-hidden="true" />{t('auth.register.pin')}
                    </Link>
                  )}
                  <p className="text-center text-sm text-light-accent/50">
                    <Link to="/login" state={location.state} className="font-semibold text-secondary hover:underline">{t('auth.tab.login')}</Link>
                  </p>
                </section>
              ) : (
                /* ---------------- Registration closed ---------------- */
                <section className="space-y-5">
                  <h1 id="auth-heading" className="font-display text-2xl font-bold text-light-accent">{t('auth.register.closed.title')}</h1>
                  <p className="text-light-accent/65">{t('auth.register.closed.body')}</p>
                  <div className="flex gap-3 rounded-xl border border-border bg-surface p-4">
                    <Building2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-secondary" aria-hidden="true" />
                    <p className="text-xs leading-relaxed text-light-accent/55">{t('auth.access')}</p>
                  </div>
                  {formError && <p role="alert" className="text-accent">{formError}</p>}
                  <Link to="/beta/request" state={location.state} className="button-outline">{t('beta.request')}</Link>
                  <Link to="/login" state={location.state} className="ms-3 font-semibold text-secondary hover:underline">{t('auth.tab.login')}</Link>
                </section>
              )}
            </motion.div>
          </div>
        </div>
      </main>

      {/* ---------- Brand panel ---------- */}
      <aside className="auth-brand-panel relative hidden bg-gradient-to-br from-[#123F37] to-[#176F60] lg:flex lg:flex-col">
        <div className="grid-pattern pointer-events-none absolute inset-0 opacity-[0.08]" aria-hidden="true" />

        <Link to="/" className="relative flex items-center gap-2.5">
          <span className="auth-logo-full"><Brand full /></span>
          <span className="auth-logo-compact"><Brand /></span>
        </Link>

        <div className="auth-marketing relative max-w-md">
          <h2 className="font-display text-3xl font-bold leading-tight text-white">{t('brand.title')}</h2>
          <p className="mt-5 text-white/75 leading-relaxed">{t('brand.body')}</p>
          <ul className="mt-9 space-y-5">
            {BRAND_POINTS.map((point) => (
              <li key={point.label} className="flex items-start gap-3.5">
                <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <point.icon className="h-4 w-4 text-white/85" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{point.label}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/55">{t(point.key)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <footer className="auth-legal-links relative flex flex-wrap gap-3 text-xs text-white/90">
          <Link to="/privacy" className="hover:text-white hover:underline">{t('legal.privacy')}</Link>
          <Link to="/terms" className="hover:text-white hover:underline">{t('legal.terms')}</Link>
        </footer>
      </aside>
    </div>
  );
}
