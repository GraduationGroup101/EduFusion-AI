import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarClock, CheckCircle2 } from 'lucide-react';
import { useLanguage, useT } from '../../i18n';
import { betaErrorKey } from '../../i18n/beta';
import { betaService } from '../../services/beta';

const levels = ['school', 'secondary', 'university', 'postgraduate', 'self_learner'];
const fieldClass = 'w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-light-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-secondary';

function Field({ label, children }) {
  return <label className="block space-y-1.5 text-sm font-semibold">
    <span>{label}</span>
    {children}
  </label>;
}

export default function EarlyAccessForm() {
  const t = useT();
  const { lang } = useLanguage();
  const [discovery, setDiscovery] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const successRef = useRef(null);

  useEffect(() => {
    let active = true;
    betaService.campaign().then(({ data }) => {
      if (active) setDiscovery(data);
    }).catch(() => {
      if (active) setDiscovery({ failed: true });
    });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (status === 'beta.sent') successRef.current?.focus();
  }, [status]);

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    values.name = values.name.trim();
    values.email = values.email.trim();
    values.intended_use = values.intended_use.trim();
    const invalid = !values.name ? 'name' : values.intended_use.length < 10 ? 'intended_use' : null;
    if (invalid) {
      setStatus(invalid === 'name' ? 'beta.nameRequired' : 'beta.intendedLength');
      form.elements.namedItem(invalid)?.focus();
      return;
    }
    sending.current = true;
    setBusy(true);
    setStatus('');
    try {
      await betaService.apply({ ...values, lang });
      setStatus('beta.sent');
    } catch (error) {
      const code = error.response?.data?.code;
      if (['beta_applications_closed', 'beta_not_found'].includes(code)) {
        setDiscovery(previous => ({ ...previous, campaigns: previous.campaigns.filter(item => item.id !== values.campaign_id) }));
        setStatus('beta.campaignChanged');
      } else if (code === 'beta_unavailable' && error.response?.status === 404) {
        setDiscovery({ enabled: false, campaigns: [] });
      } else {
        setStatus(betaErrorKey(code));
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const campaigns = discovery?.enabled ? discovery.campaigns : [];
  const held = discovery?.activation_available !== true;
  const sent = status === 'beta.sent';
  return <section className="space-y-5 text-light-accent">
    <div>
      <h1 id="auth-heading" className="font-display text-2xl font-bold">{t('beta.request')}</h1>
      {!sent && <p className="mt-1.5 text-sm leading-relaxed text-muted">{t('beta.notice')}</p>}
    </div>
    {sent ? (
      <div ref={successRef} tabIndex={-1} role="status" className="flex gap-3 rounded-2xl border border-secondary/30 bg-secondary/5 p-4">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-secondary" aria-hidden="true" />
        <div>
          <p className="font-semibold">{t('beta.sent')}</p>
          {held && <p className="mt-2 text-sm text-muted">{t('beta.invitationTiming')}</p>}
        </div>
      </div>
    ) : !discovery ? (
      <p role="status" className="rounded-xl border border-border bg-surface p-4 text-sm">{t('beta.busy')}</p>
    ) : discovery.failed ? (
      <div className="space-y-3">
        <p role="alert" className="text-sm">{t('beta.discoveryFailed')}</p>
        <button type="button" className="button-outline" onClick={() => {
          setDiscovery(null);
          setAttempt(previous => previous + 1);
        }}>{t('beta.retry')}</button>
      </div>
    ) : !campaigns.length ? (
      <div role="status" className="flex gap-3 rounded-2xl border border-border bg-surface p-4">
        <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-secondary" aria-hidden="true" />
        <div>
          <p className="font-semibold">{t('beta.closed')}</p>
          <p className="mt-1 text-sm text-muted">{t('beta.closedHelp')}</p>
        </div>
      </div>
    ) : (
      <form onSubmit={submit} onChange={() => setStatus('')} aria-busy={busy}>
        {status && <p role="alert" className="rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm text-accent">{t(status)}</p>}
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          {campaigns.length > 1 ? (
            <Field label={t('beta.campaign')}>
              <select name="campaign_id" className={fieldClass} required>
                {campaigns.map(campaign => <option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}
              </select>
            </Field>
          ) : <input type="hidden" name="campaign_id" value={campaigns[0].id} />}
          <Field label={t('beta.name')}>
            <input name="name" className={fieldClass} required maxLength={200} autoComplete="name" />
          </Field>
          <Field label={t('beta.email')}>
            <input name="email" className={fieldClass} dir="ltr" type="email" required maxLength={254} autoComplete="email" />
          </Field>
          <Field label={t('beta.education')}>
            <select name="education_level" className={fieldClass} required defaultValue="">
              <option value="" disabled>{t('beta.education.choose')}</option>
              {levels.map(level => <option key={level} value={level}>{t('beta.education.' + level)}</option>)}
            </select>
          </Field>
          <Field label={t('beta.intended')}>
            <textarea name="intended_use" className={fieldClass} dir="auto" rows={3} required minLength={10} maxLength={2000} />
          </Field>
          {held && <p className="text-sm leading-relaxed text-muted">{t('beta.invitationTiming')}</p>}
          <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-secondary/90 disabled:opacity-60">
            {t(busy ? 'beta.submitting' : 'beta.submit')}
            {!busy && <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />}
          </button>
        </fieldset>
      </form>
    )}
  </section>;
}
