import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { KeyRound, Laptop, LogOut, ShieldCheck, Smartphone } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import GoogleButton from '../components/auth/GoogleButton';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import { LanguageToggle, googleErrorKey, useLanguage, useT } from '../i18n';

// "Chrome on Windows" from a user-agent string; good enough to recognise a device.
export const describeDevice = (userAgent) => {
  if (!userAgent) return null;
  const browser = /Edg\//.test(userAgent) ? 'Edge'
    : /OPR\//.test(userAgent) ? 'Opera'
      : /Firefox\//.test(userAgent) ? 'Firefox'
        : /Chrome\//.test(userAgent) ? 'Chrome'
          : /Safari\//.test(userAgent) ? 'Safari' : null;
  const os = /Windows/.test(userAgent) ? 'Windows'
    : /Android/.test(userAgent) ? 'Android'
      : /iPhone|iPad/.test(userAgent) ? 'iOS'
        : /Mac OS X/.test(userAgent) ? 'macOS'
          : /Linux/.test(userAgent) ? 'Linux' : null;
  return [browser, os].filter(Boolean).join(' · ') || null;
};

const relativeTime = (value, lang) => {
  const seconds = Math.round((new Date(value).getTime() - Date.now()) / 1000);
  const format = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  for (const [unit, size] of [['day', 86400], ['hour', 3600], ['minute', 60]]) {
    if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  }
  return format.format(0, 'minute');
};

function CredentialForm({ student, recentGoogle }) {
  const t = useT();
  const kind = student ? 'pin' : 'password';
  const minimum = student ? 6 : 12;
  const [values, setValues] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const refs = { current: useRef(null), next: useRef(null), confirm: useRef(null) };

  const update = (field) => (event) => {
    setValues((prev) => ({ ...prev, [field]: event.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const next = {
      current: recentGoogle || values.current ? undefined : t('account.error.current'),
      next: values.next.length >= minimum ? undefined : t(`account.error.short.${kind}`),
      confirm: values.confirm === values.next ? undefined : t('account.error.mismatch'),
    };
    setErrors(next);
    const firstInvalid = ['current', 'next', 'confirm'].find((field) => next[field]);
    if (firstInvalid) { refs[firstInvalid].current?.focus(); return; }
    setSaving(true);
    try {
      await authService.changeCredential(values.current, values.next);
      setValues({ current: '', next: '', confirm: '' });
      toast.success(t(`account.saved.${kind}`));
    } catch (err) {
      if (err.response?.data?.code === 'invalid_current_credential') {
        setErrors({ current: t('account.error.invalid_current_credential') });
        refs.current.current?.focus();
      } else toast.error(t('account.error.generic'));
    } finally {
      setSaving(false);
    }
  };

  const field = (name, label, autoComplete, hint) => (
    <div>
      <label htmlFor={`credential-${name}`} className="field-label">{label}</label>
      <input
        ref={refs[name]}
        id={`credential-${name}`}
        type="password"
        dir="ltr"
        value={values[name]}
        onChange={update(name)}
        autoComplete={autoComplete}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `credential-${name}-error` : hint ? `credential-${name}-hint` : undefined}
        className="mt-2 block w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-start focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
      />
      {errors[name]
        ? <p id={`credential-${name}-error`} className="mt-1.5 text-xs font-medium text-accent">{errors[name]}</p>
        : hint && <p id={`credential-${name}-hint`} className="mt-1.5 text-xs text-light-accent/50">{hint}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="glass space-y-4 rounded-2xl p-5">
      <h2 className="flex items-center gap-2 font-semibold text-light-accent"><KeyRound className="h-4 w-4 text-secondary" aria-hidden="true" />{t(`account.change.${kind}`)}</h2>
      {recentGoogle
        ? <p className="rounded-xl bg-secondary/5 px-3 py-2 text-xs text-light-accent/70">{t('account.recentGoogle')}</p>
        : field('current', t(`account.current.${kind}`), 'current-password')}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('next', t(`account.new.${kind}`), 'new-password', t(`account.rule.${kind}`))}
        {field('confirm', t(`account.confirm.${kind}`), 'new-password')}
      </div>
      <button type="submit" disabled={saving} className="button-primary-sm">{saving ? t('account.saving') : t('account.save')}</button>
    </form>
  );
}

function Sessions() {
  const t = useT();
  const { lang } = useLanguage();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await authService.sessions();
      setSessions(data.sessions);
    } catch { setSessions([]); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const revoke = async (id) => {
    try {
      await authService.revokeSession(id);
      toast.success(t('account.sessions.signedOut'));
      load();
    } catch { toast.error(t('account.error.generic')); }
  };

  const signOutEverywhere = async () => {
    await logout({ everywhere: true });
    navigate('/login', { replace: true });
    toast.success(t('logout.done'));
  };

  return (
    <section className="glass rounded-2xl p-5" aria-labelledby="sessions-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="sessions-heading" className="flex items-center gap-2 font-semibold text-light-accent"><Laptop className="h-4 w-4 text-secondary" aria-hidden="true" />{t('account.sessions')}</h2>
        <button type="button" onClick={signOutEverywhere} className="button-danger-outline"><LogOut className="h-4 w-4" aria-hidden="true" />{t('account.sessions.signOutAll')}</button>
      </div>
      <ul className="mt-4 divide-y divide-border">
        {(sessions || []).map((session) => {
          const device = describeDevice(session.user_agent) || t('account.unknownDevice');
          const Icon = /Android|iOS/.test(device) ? Smartphone : Laptop;
          return (
            <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-start gap-3">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-light-accent/50" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-light-accent">
                    {device}
                    {session.current && <span className="ms-2 rounded-md bg-secondary/10 px-1.5 py-0.5 text-[11px] font-semibold text-secondary">{t('account.sessions.current')}</span>}
                    {session.persistent && <span className="ms-2 text-[11px] text-light-accent/50">{t('account.sessions.remembered')}</span>}
                  </p>
                  <p className="mt-0.5 text-xs text-light-accent/55">
                    {t('account.sessions.lastActive', { time: relativeTime(session.last_seen_at, lang) })}
                    {' · '}{t('account.sessions.signedIn', { time: relativeTime(session.created_at, lang) })}
                    {session.auth_method === 'google' && ` · ${t('account.sessions.google')}`}
                  </p>
                </div>
              </div>
              {!session.current && <button type="button" onClick={() => revoke(session.id)} className="button-outline">{t('account.sessions.signOut')}</button>}
            </li>
          );
        })}
      </ul>
      {sessions && sessions.length <= 1 && <p className="mt-2 text-xs text-light-accent/50">{t('account.sessions.empty')}</p>}
    </section>
  );
}

function GoogleLink({ linked, onChange, required }) {
  const t = useT();
  const unlink = async () => {
    try {
      await authService.unlinkGoogle();
      toast.success(t('account.google.unlinked'));
      onChange();
    } catch { toast.error(t('account.error.generic')); }
  };
  return (
    <section className="glass rounded-2xl p-5" aria-labelledby="google-heading">
      <h2 id="google-heading" className="font-semibold text-light-accent">{t('account.google')}</h2>
      <p className="mt-1.5 text-sm text-light-accent/60">
        {linked ? t('account.google.linked', { email: linked.email || 'Google' }) : t('account.google.notLinked')}
      </p>
      <div className="mt-4 max-w-xs">
        {linked && required
          ? <p className="text-xs text-light-accent/55">{t('account.google.only')}</p>
          : linked
          ? <button type="button" onClick={unlink} className="button-outline">{t('account.google.unlink')}</button>
          : <GoogleButton intent="link" label={t('account.google.link')} />}
      </div>
    </section>
  );
}

export default function AccountPage() {
  const t = useT();
  const { dir, lang } = useLanguage();
  const { user } = useAuth();
  const [me, setMe] = useState(null);
  const [providers, setProviders] = useState({ google: false });
  const [searchParams, setSearchParams] = useSearchParams();

  const loadMe = useCallback(() => {
    authService.me().then(({ data }) => setMe(data)).catch(() => {});
  }, []);

  useEffect(() => {
    loadMe();
    authService.providers().then(({ data }) => setProviders(data)).catch(() => {});
  }, [loadMe]);

  // Outcome of a Google link round-trip, handed back in the URL once.
  useEffect(() => {
    const linked = searchParams.get('linked');
    const error = searchParams.get('google_error');
    if (!linked && !error) return;
    if (linked) toast.success(t('account.google.justLinked'));
    if (error) toast.error(t(googleErrorKey(error)));
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, t]);

  const google = me?.linked_providers?.find((provider) => provider.provider === 'google');
  const learner = user?.role === 'learner';

  return (
    <div dir={dir} lang={lang} className="space-y-6">
      <PageHeader title={t('account.title')} icon={ShieldCheck} description={t('account.subtitle')}>
        <LanguageToggle />
      </PageHeader>

      <section className="glass rounded-2xl p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-light-accent/50">{t('account.profile')}</p>
        <p className="mt-1 text-lg font-semibold text-light-accent">{user?.student_name || user?.display_name || user?.username}</p>
        <p className="text-sm text-light-accent/60">{t(`account.role.${user?.role}`)} · <span dir="ltr">{learner ? google?.email : user?.username}</span></p>
      </section>

      {/* A learner signs in with Google only: no password to set, nothing to unlink. */}
      {!learner && <CredentialForm student={user?.role === 'student'} recentGoogle={Boolean(me?.session?.recently_verified)} />}
      {providers.google && <GoogleLink linked={google} onChange={loadMe} required={learner} />}
      <Sessions />
    </div>
  );
}
