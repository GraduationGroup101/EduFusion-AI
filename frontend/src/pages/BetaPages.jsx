import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Brand from '../components/Brand';
import { LanguageToggle, useLanguage, useT } from '../i18n';
import { betaErrorKey } from '../i18n/beta';
import { betaService } from '../services/beta';
import { startGoogleSignIn } from '../services/api';
import {useBeta} from '../components/beta/BetaContext';
import {BetaAccountView} from '../components/beta/BetaRoutes';

const fieldClass = 'w-full rounded-xl border border-border bg-primary p-3 text-sm text-light-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-secondary';
const campaignFlags = ['applications_open', 'approvals_open', 'activation_open', 'invite_required'];
function Frame({ title, children, embedded = false }) {
  const { dir, lang } = useLanguage();
  const t = useT();
  const Container = embedded ? 'section' : 'main';
  return <Container dir={dir} lang={lang} className={embedded ? 'px-4 py-6 text-light-accent sm:px-6 sm:py-7' : 'min-h-screen bg-primary px-5 py-8 text-light-accent'}>
    <div className="mx-auto max-w-3xl space-y-6">
      {!embedded && <header className="flex items-center justify-between gap-4"><Link to="/"><Brand /></Link><LanguageToggle /></header>}
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      {children}
      {!embedded && <Link to="/login" className="block text-secondary underline">{t('beta.back')}</Link>}
    </div>
  </Container>;
}
function Field({ label, children }) {
  return <label className="block space-y-2"><span>{label}</span>{children}</label>;
}

export function BetaActivate() {
  const t = useT();
  const [params] = useSearchParams();
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') || '');
  const [available,setAvailable]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{let active=true;betaService.campaign().then(({data})=>{if(active)setAvailable(data.activation_available===true);}).catch(()=>{});return()=>{active=false;};},[]);
  useEffect(() => {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    const tag = document.createElement('meta');
    tag.name = 'referrer';
    tag.content = 'no-referrer';
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);
  return <Frame title={t('beta.activate')}>
    {!available&&<p role="status">{t('bc.activationHeld')}</p>}
    {available&&/^[A-Za-z0-9_-]{43}$/.test(token)&&<button className="button-primary" disabled={busy} onClick={async()=>{
      setBusy(true);setError('');try{await startGoogleSignIn('signup','/dashboard/beta',token);}catch(e){setError(betaErrorKey(e.response?.data?.code));setBusy(false);}
    }}>{t(busy?'beta.busy':'beta.google')}</button>}
    {error&&<p role="alert">{t(error)}</p>}
    {params.get('error') && <p role="alert">{t(betaErrorKey(params.get('error')))}</p>}
    {!/^[A-Za-z0-9_-]{43}$/.test(token)&&<p>{t('beta.missingToken')}</p>}
  </Frame>;
}

export function BetaAccount() {
  const t = useT();
  const beta=useBeta();
  const [status, setStatus] = useState('beta.busy');
  useEffect(() => {
    let active = true;
    betaService.me().then(({ data }) => { if (active) setStatus(data.participant ? 'beta.pending' : 'beta.existing'); })
      .catch(() => { if (active) setStatus('beta.generic'); });
    return () => { active = false; };
  }, []);
  return beta?<BetaAccountView/>:<Frame embedded title={t('beta.activate')}><p role="status">{t(status)}</p></Frame>;
}

const statusStyle = {
  pending: 'bg-amber-50 text-amber-900',
  approved: 'bg-teal-50 text-teal-900',
  rejected: 'bg-rose-50 text-rose-900',
  active: 'bg-emerald-50 text-emerald-900',
};

function ApplicationReview({ application, approvalsOpen, deliveryAvailable, busy, mutate }) {
  const t = useT();
  const { lang } = useLanguage();
  const [reason, setReason] = useState('');
  const { id, name, email, education_level, intended_use, status, invitation_id, delivery_status, expires_at } = application;
  const review = (action) => mutate(async () => {
    await betaService.review(id, action, reason.trim());
    setReason('');
  });
  return <article className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="break-words font-display text-lg font-bold" dir="auto">{name}</h3>
        <p className="break-all text-sm text-muted"><bdi>{email}</bdi></p>
      </div>
      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle[status]}`}>
        {t(status === 'pending' ? 'beta.pendingStatus' : 'beta.' + status)}
      </span>
    </div>
    <dl className="space-y-2 text-sm">
      <div><dt className="font-semibold">{t('beta.education')}</dt><dd>{t('beta.education.' + education_level)}</dd></div>
      <div><dt className="font-semibold">{t('beta.intended')}</dt><dd className="whitespace-pre-wrap break-words" dir="auto">{intended_use}</dd></div>
      {invitation_id && <div className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-2">
        <div><dt className="font-semibold">{t('beta.delivery')}</dt><dd>{t('beta.delivery.' + delivery_status)}</dd></div>
        <div><dt className="font-semibold">{t('beta.expires')}</dt><dd><time dateTime={expires_at}>{new Date(expires_at).toLocaleString(lang)}</time></dd></div>
      </div>}
    </dl>
    {status !== 'active' && (
      <div className="space-y-3 border-t border-border pt-4">
        <Field label={t('beta.reason')}>
          <input className={fieldClass} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {status !== 'approved' && <button type="button" className="button-primary" disabled={busy || !reason.trim() || !approvalsOpen}
            onClick={() => review('approve')}>{t('beta.approve')}</button>}
          {status !== 'rejected' && <button type="button" className="button-outline" disabled={busy || !reason.trim()}
            onClick={() => review('reject')}>{t('beta.reject')}</button>}
          {status === 'approved' && <button type="button" className="button-outline" disabled={busy || !reason.trim() || !approvalsOpen}
            onClick={() => review('resend')}>{t('beta.resend')}</button>}
          {delivery_status === 'pending' && <button type="button" className="button-outline"
            disabled={busy || !deliveryAvailable || Boolean(application.revoked_at || application.consumed_at) || !(Date.parse(expires_at) > Date.now())}
            onClick={() => mutate(() => betaService.send(invitation_id))}>{t('beta.send')}</button>}
        </div>
      </div>
    )}
  </article>;
}

export function AdminBeta() {
  const t = useT();
  const [catalog, setCatalog] = useState(null);
  const [selected, setSelected] = useState('');
  const [results, setResults] = useState(null);
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [catalogError, setCatalogError] = useState('');
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const campaigns = catalog?.campaigns ?? [];
  const campaign = campaigns.find(item => item.id === selected) ?? campaigns[0];
  const campaignId = campaign?.id;
  const resultKey = `${campaignId}:${offset}:${revision}`;
  const current = results?.key === resultKey ? results : null;

  useEffect(() => {
    let active = true;
    betaService.campaigns().then(({ data }) => {
      if (active) { setCatalog(data); setCatalogError(''); }
    }).catch(error => {
      if (active) setCatalogError(betaErrorKey(error.response?.data?.code));
    });
    return () => { active = false; };
  }, [revision]);

  useEffect(() => {
    if (!campaignId) return;
    let active = true;
    betaService.applications(campaignId, offset).then(({ data }) => {
      if (active) setResults({ key: resultKey, applications: data.applications });
    }).catch(error => {
      if (active) setResults({ key: resultKey, error: betaErrorKey(error.response?.data?.code) });
    });
    return () => { active = false; };
  }, [campaignId, offset, resultKey]);

  const reload = () => setRevision(previous => previous + 1);
  const mutate = async (operation) => {
    setBusy(true);
    setNotice(null);
    try {
      await operation();
      setNotice({ key: 'beta.saved' });
    } catch (error) {
      setNotice({ key: betaErrorKey(error.response?.data?.code), error: true });
    } finally {
      reload();
      setBusy(false);
    }
  };
  const activationConfigured = catalog?.activation_configured === true && campaign?.activation_open && campaign.invite_required;
  const deliveryAvailable = activationConfigured && catalog?.mail_enabled === true;
  return <Frame embedded title={t('beta.admin')}>
    <div className="space-y-3">
      <p className="text-sm text-muted">{t('beta.adminIntro')}</p>
      <Link className="text-sm font-semibold text-secondary underline" to="/dashboard/admin/beta-reports">{t('bc.admin')}</Link>
      {notice && <p role={notice.error ? 'alert' : 'status'} className="rounded-xl border border-border bg-surface p-3 text-sm">{t(notice.key)}</p>}
    </div>
    {catalogError ? (
      <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
        <p role="alert">{t(catalogError)}</p>
        <button type="button" className="button-outline" onClick={reload}>{t('beta.retry')}</button>
      </div>
    ) : !catalog ? <p role="status">{t('beta.busy')}</p> : (
      <>
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5" aria-labelledby="beta-campaign-heading">
          <h2 id="beta-campaign-heading" className="font-display text-lg font-bold">{t('beta.campaigns')}</h2>
          {campaign ? <>
            <Field label={t('beta.campaign')}>
              <select className={fieldClass} disabled={busy} value={campaignId} onChange={event => {
                setSelected(event.target.value);
                setOffset(0);
                setNotice(null);
              }}>
                {campaigns.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </Field>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <span className="font-semibold">{t(campaign.applications_open ? 'beta.intakeOpen' : 'beta.intakeClosed')}</span>
              <span className="text-muted">{t('beta.capacity')} <strong>{campaign.capacity}</strong></span>
            </div>
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-secondary">{t('beta.settings')}</summary>
              <form key={JSON.stringify([campaignId, campaign.capacity, ...campaignFlags.map(flag => campaign[flag]), revision])} className="mt-4 space-y-3" onSubmit={event => {
                event.preventDefault();
                const fields = new FormData(event.currentTarget);
                const capacity = Number(fields.get('capacity'));
                const settings = Object.fromEntries(campaignFlags.filter(flag => fields.has(flag) !== campaign[flag])
                  .map(flag => [flag, fields.has(flag)]));
                if (capacity !== campaign.capacity) settings.capacity = capacity;
                mutate(() => betaService.configure(campaignId, { ...settings, reason: fields.get('reason') }));
              }}>
                <Field label={t('beta.capacity')}><input className={fieldClass} name="capacity" type="number" min={1} max={20} required defaultValue={campaign.capacity} /></Field>
                {campaignFlags.map(flag => (
                  <label key={flag} className="flex items-start gap-3 text-sm">
                    <input name={flag} className="mt-1 accent-secondary" type="checkbox" defaultChecked={campaign[flag]} />{t('beta.' + flag)}
                  </label>
                ))}
                <p className="text-sm text-muted">{t('beta.reviewSafety')}</p>
                <Field label={t('beta.settingsReason')}><input name="reason" className={fieldClass} required maxLength={500} /></Field>
                <button type="submit" className="button-primary" disabled={busy}>{t('beta.save')}</button>
              </form>
            </details>
          </> : <p className="text-sm text-muted">{t('beta.noCampaigns')}</p>}
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-secondary">{t('beta.create')}</summary>
            <form key={revision} className="mt-4 space-y-3" onSubmit={event => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              mutate(async () => {
                const { data } = await betaService.configure(null, { name: fields.get('name'), reason: fields.get('reason') });
                setSelected(data.id);
                setOffset(0);
              });
            }}>
              <Field label={t('beta.campaignName')}><input name="name" className={fieldClass} required maxLength={120} /></Field>
              <Field label={t('beta.settingsReason')}><input name="reason" className={fieldClass} required maxLength={500} /></Field>
              <button type="submit" className="button-outline" disabled={busy}>{t('beta.create')}</button>
            </form>
          </details>
        </section>
        {campaign && <section aria-labelledby="beta-review-heading" className="space-y-4">
          <div>
            <h2 id="beta-review-heading" className="font-display text-lg font-bold">{t('beta.reviewQueue')}</h2>
            {!deliveryAvailable && <p className="mt-1 text-sm text-muted">{t(activationConfigured ? 'beta.error.beta_mail_disabled' : 'beta.deliveryHeld')}</p>}
          </div>
          {current?.error ? (
            <div className="space-y-3"><p role="alert">{t(current.error)}</p><button type="button" className="button-outline" onClick={reload}>{t('beta.retry')}</button></div>
          ) : !current ? <p role="status">{t('beta.busy')}</p>
            : current.applications.length === 0 ? <p className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">{t('beta.noApplications')}</p>
            : current.applications.map(application => (
              <ApplicationReview key={application.id} application={application} approvalsOpen={campaign.approvals_open}
                deliveryAvailable={deliveryAvailable} busy={busy} mutate={mutate} />
            ))}
          {current?.applications && (offset > 0 || current.applications.length === 50) && <div className="flex flex-wrap gap-3">
            <button type="button" className="button-outline" disabled={offset === 0 || busy} onClick={() => setOffset(offset - 50)}>{t('beta.previous')}</button>
            <button type="button" className="button-outline" disabled={current.applications.length < 50 || busy} onClick={() => setOffset(offset + 50)}>{t('beta.next')}</button>
          </div>}
        </section>}
      </>
    )}
  </Frame>;
}
