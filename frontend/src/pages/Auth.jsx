import Brand from '../components/Brand';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import {
  Eye, EyeOff, Lock, User, ArrowRight,
  Building2, AlertCircle, MessageSquare, Youtube, FileQuestion, TrendingUp,
} from 'lucide-react';

const BRAND_POINTS = [
  { icon: TrendingUp, label: 'EduPredict', text: 'See your academic risk before the final grade does.' },
  { icon: Youtube, label: 'LectureScribe', text: 'Recorded lectures as clean, readable transcripts.' },
  { icon: MessageSquare, label: 'Academic Chatbot', text: 'University answers in plain language.' },
  { icon: FileQuestion, label: 'Quiz Generator', text: 'Practice questions from your own notes.' },
];

const inputClass =
  'w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-light-accent ' +
  'placeholder-light-accent/30 transition-colors focus:border-secondary focus:outline-none ' +
  'focus:ring-2 focus:ring-secondary/20';

/** A labelled field with an always-visible one-line explanation of what the value means. */
const Field = ({ label, hint, optional = false, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="flex items-center gap-2">
      <span className="text-xs font-semibold uppercase tracking-wider text-light-accent/70">{label}</span>
      {optional && (
        <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-light-accent/45">
          Optional
        </span>
      )}
    </span>
    <span className="mt-2 block">{children}</span>
    {hint && <span className="mt-1.5 block text-xs leading-relaxed text-light-accent/45">{hint}</span>}
  </label>
);

export default function Auth({ mode: initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectTo = location.state?.from || '/dashboard';
  const expiredNotified = useRef(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (isAuthenticated) navigate(redirectTo, { replace: true });
  }, [isAuthenticated, navigate, redirectTo]);

  // The API layer redirects here with ?expired=1 when a stored token is rejected.
  useEffect(() => {
    if (searchParams.get('expired') && !expiredNotified.current) {
      expiredNotified.current = true;
      toast('Your session expired — please sign in again.', { icon: '🔒' });
    }
  }, [searchParams]);

  const switchMode = (next) => {
    setMode(next);
    navigate(next === 'login' ? '/login' : '/register', { replace: true, state: location.state });
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    if (!form.username.trim() || !form.password) {
      setLoginError('Enter your student ID (or username) and your PIN.');
      return;
    }
    setLoading(true);
    setLoginError('');
    try {
      await login(form.username.trim(), form.password);
      toast.success('Welcome back!');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      // Shown inside the form, next to the fields, so it cannot be missed.
      const status = err.response?.status;
      setLoginError(status === 401 ? 'That student ID or PIN is not correct. Check both and try again.'
        : status === 429 ? 'Too many attempts. Wait a minute, then try again.'
        : !err.response || status >= 500 ? 'We could not reach EduFusion. Check your connection and try again.'
        : err.response?.data?.error || 'Sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`auth-page auth-${mode} min-h-screen bg-primary lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]`}>
      {/* ---------- Form panel ---------- */}
      <main className="auth-form-panel flex min-h-screen flex-col px-5 py-8 sm:px-8" tabIndex={0} aria-label={mode === 'login' ? 'Sign in form' : 'Registration form'}>
        <div className="flex items-center justify-between lg:hidden">
          <Link to="/" className="flex items-center gap-2.5">
            <Brand />
          </Link>
          <Link to="/" className="text-xs text-light-accent/50 hover:text-light-accent">
            ← Home
          </Link>
        </div>

        <div className={`auth-form-content mx-auto w-full py-10 ${mode === 'register' ? 'max-w-2xl' : 'max-w-md'}`}>
          <div className="hidden justify-end lg:flex">
            <Link to="/" className="text-xs text-light-accent/45 transition-colors hover:text-light-accent">
              ← Back to home
            </Link>
          </div>

          {/* Mode switch */}
          <div className="mb-8 inline-flex rounded-xl border border-border bg-surface p-1">
            {[
              { key: 'login', label: 'Sign in' },
              { key: 'register', label: 'Create account' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => switchMode(tab.key)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  mode === tab.key
                    ? 'bg-secondary text-white shadow-sm'
                    : 'text-light-accent/55 hover:text-light-accent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              {mode === 'login' ? (
                /* ---------------- Sign in ---------------- */
                <form onSubmit={handleLogin} className="space-y-6">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-light-accent">Welcome back</h1>
                    <p className="mt-1.5 text-sm text-light-accent/55">
                      Sign in to reach your dashboard and tools.
                    </p>
                  </div>

                  <Field label="Student ID or username" hint="Students sign in with the ID they registered with. Staff use their assigned username.">
                    <span className="relative block">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-light-accent/35" />
                      <input
                        type="text"
                        value={form.username}
                        onChange={(e) => { setLoginError(''); setForm((prev) => ({ ...prev, username: e.target.value })); }}
                        aria-invalid={Boolean(loginError)}
                        className={`${inputClass} pl-10`}
                        placeholder="e.g. 120210627"
                        autoComplete="username"
                      />
                    </span>
                  </Field>

                  <Field label="PIN or password">
                    <span className="relative block">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-light-accent/35" />
                      <input
                        type={showPass ? 'text' : 'password'}
                        value={form.password}
                        onChange={(e) => { setLoginError(''); setForm((prev) => ({ ...prev, password: e.target.value })); }}
                        aria-invalid={Boolean(loginError)}
                        className={`${inputClass} pl-10 pr-11`}
                        placeholder="Enter your PIN or password"
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-light-accent/40 transition-colors hover:text-light-accent"
                        aria-label={showPass ? 'Hide password' : 'Show password'}
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </span>
                  </Field>

                  {loginError && (
                    <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      {loginError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-60"
                    style={{ background: '#087F75' }}
                  >
                    {loading ? 'Signing in…' : 'Sign in'}
                    {!loading && <ArrowRight className="h-4 w-4" />}
                  </button>

                  <p className="text-center text-sm text-light-accent/50">
                    No account yet?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-semibold text-secondary hover:underline"
                    >
                      Create one
                    </button>
                  </p>

                  <div className="flex gap-3 rounded-xl border border-border bg-surface p-4">
                    <Building2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-secondary" />
                    <p className="text-xs leading-relaxed text-light-accent/55">
                      Sign in with your existing account. Contact your institution if you need access.
                    </p>
                  </div>
                </form>
              ) : (
                /* ---------------- Register ---------------- */
                <section className="space-y-5" aria-label="Registration availability">
                  <h1 className="font-display text-2xl font-bold text-light-accent">Registration is unavailable</h1>
                  <p className="text-light-accent/65">Use your existing student account. Contact your institution if you need access to academic records.</p>
                  <button type="button" className="button-outline" onClick={() => switchMode('login')}>Sign in</button>
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* ---------- Brand panel ---------- */}
      <aside
        className="auth-brand-panel relative hidden lg:flex lg:flex-col"
        style={{ background: 'linear-gradient(145deg, #123F37, #176F60)' }}
      >
        <div className="grid-pattern pointer-events-none absolute inset-0 opacity-[0.08]" aria-hidden="true" />

        <Link to="/" className="relative flex items-center gap-2.5">
          <span className="auth-logo-full"><Brand full /></span>
          <span className="auth-logo-compact"><Brand /></span>
        </Link>

        <div className="auth-marketing relative max-w-md">
          <h2 className="font-display text-3xl font-bold leading-tight text-white">
            A little clarity. A lot more possibility.
          </h2>

          <p className="mt-5 text-white/75 leading-relaxed">Your lectures, questions, and next steps. Connected in one learning space.</p>
          <ul className="mt-9 space-y-5">
            {BRAND_POINTS.map((point) => (
              <li key={point.label} className="flex items-start gap-3.5">
                <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <point.icon className="h-4 w-4 text-white/85" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{point.label}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/55">{point.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="auth-project-note relative text-xs leading-relaxed text-white/40">
          Graduation project · Computer Engineering Department · Islamic University of Gaza
        </p>
      </aside>
    </div>
  );
}
