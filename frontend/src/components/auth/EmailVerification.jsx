import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Mail, ShieldCheck } from 'lucide-react';
import { authService } from '../../services/api';
import { useLanguage, useT } from '../../i18n';

const inputClass = (invalid) =>
  'mt-2 block w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-light-accent transition-colors focus:outline-none focus:ring-2 ' +
  (invalid ? 'border-accent focus:ring-accent/20' : 'border-border focus:border-secondary focus:ring-secondary/20');

const errorText = (t, err) => {
  const code = err.response?.data?.code;
  if (code === 'wrong_code') return t('verify.error.wrong', { left: err.response.data.attempts_left });
  if (['invalid_email', 'invalid_code', 'code_expired', 'resend_too_soon', 'rate_limited', 'registration_closed'].includes(code)) {
    return t(`verify.error.${code}`);
  }
  return err.response ? t('auth.error.unavailable') : t('auth.error.network');
};

/** Proves the student owns an email address before the profile form: send a
 *  6-digit code, then confirm it. Calls onVerified(email) once confirmed. */
export default function EmailVerification({ onVerified }) {
  const t = useT();
  const { lang } = useLanguage();
  const [stage, setStage] = useState('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const input = useRef(null);

  useEffect(() => { input.current?.focus(); }, [stage]);
  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const send = async (event) => {
    event?.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError(t('verify.error.invalid_email')); input.current?.focus(); return; }
    setBusy(true); setError('');
    try {
      const { data } = await authService.sendSignupCode(email.trim(), lang);
      setEmail(data.email);
      setCode('');
      setWait(data.resend_after_s || 60);
      setStage('code');
    } catch (err) {
      setError(errorText(t, err));
      if (err.response?.data?.code === 'resend_too_soon') setWait(err.response.data.retry_after_s || 60);
    } finally { setBusy(false); }
  };

  const verify = async (event) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) { setError(t('verify.error.invalid_code')); input.current?.focus(); return; }
    setBusy(true); setError('');
    try {
      const { data } = await authService.verifySignupCode(code);
      onVerified(data.email);
    } catch (err) {
      setError(errorText(t, err));
      setCode('');
      input.current?.focus();
    } finally { setBusy(false); }
  };

  const alert = error && (
    <p role="alert" className="flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/5 px-3 py-2.5 text-sm text-accent">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{error}
    </p>
  );

  return stage === 'email' ? (
    <form onSubmit={send} noValidate className="space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold text-light-accent"><Mail className="h-4 w-4 text-secondary" aria-hidden="true" />{t('verify.email.title')}</h2>
      <p className="text-sm text-light-accent/60">{t('verify.email.body')}</p>
      {alert}
      <div>
        <label htmlFor="verify-email" className="text-xs font-semibold uppercase tracking-wider text-light-accent/70">{t('profile.email')}</label>
        <input ref={input} id="verify-email" type="email" dir="ltr" autoComplete="email" value={email}
          onChange={(event) => { setEmail(event.target.value); setError(''); }}
          aria-invalid={Boolean(error)} className={`${inputClass(error)} text-start`} placeholder="name@example.com" />
      </div>
      <button type="submit" disabled={busy} aria-busy={busy}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-secondary py-3 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? t('verify.sending') : t('verify.send')}
      </button>
    </form>
  ) : (
    <form onSubmit={verify} noValidate className="space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold text-light-accent"><ShieldCheck className="h-4 w-4 text-secondary" aria-hidden="true" />{t('verify.code.title')}</h2>
      <p className="text-sm text-light-accent/60">{t('verify.code.body', { email })}</p>
      {alert}
      <div>
        <label htmlFor="verify-code" className="text-xs font-semibold uppercase tracking-wider text-light-accent/70">{t('verify.code.label')}</label>
        <input ref={input} id="verify-code" inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6}
          value={code} onChange={(event) => { setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
          aria-invalid={Boolean(error)} className={`${inputClass(error)} text-center font-mono text-2xl tracking-[0.5em]`} placeholder="••••••" />
      </div>
      <button type="submit" disabled={busy || code.length !== 6} aria-busy={busy}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-secondary py-3 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? t('verify.checking') : t('verify.confirm')}
      </button>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <button type="button" onClick={() => { setStage('email'); setError(''); }} className="text-light-accent/60 hover:text-light-accent">{t('verify.change')}</button>
        <button type="button" onClick={() => send()} disabled={busy || wait > 0} className="font-semibold text-secondary disabled:text-light-accent/40">
          {wait > 0 ? t('verify.resendIn', { seconds: wait }) : t('verify.resend')}
        </button>
      </div>
    </form>
  );
}
