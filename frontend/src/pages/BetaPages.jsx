import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Brand from '../components/Brand';
import { LanguageToggle, useLanguage, useT } from '../i18n';
import { betaErrorKey } from '../i18n/beta';
import { betaService } from '../services/beta';
import { startGoogleSignIn } from '../services/api';
import {useBeta} from '../components/beta/BetaContext';
import {BetaAccountView} from '../components/beta/BetaRoutes';

const fieldClass = 'w-full rounded-xl border border-border bg-surface p-3 text-light-accent';
function Frame({ title, children, embedded = false }) {
  const { dir, lang } = useLanguage();
  const t = useT();
  const Container = embedded ? 'section' : 'main';
  return <Container dir={dir} lang={lang} className={embedded ? 'space-y-6 text-light-accent' : 'min-h-screen bg-primary px-5 py-8 text-light-accent'}>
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

export function BetaRequest() {
  const t = useT();
  const { lang } = useLanguage();
  const [campaigns, setCampaigns] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', education_level: 'university', intended_use: '', campaign_id: '' });
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    betaService.campaign().then(({ data }) => {
      if (active) {
        setCampaigns(data.campaigns);
        setForm(previous => ({ ...previous, campaign_id: data.campaigns[0]?.id || '' }));
      }
    }).catch(() => { if (active) { setCampaigns([]); setStatus('beta.generic'); } });
    return () => { active = false; };
  }, []);
  const update = (name) => event => setForm(previous => ({ ...previous, [name]: event.target.value }));
  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    setStatus('');
    try { await betaService.apply({ ...form, lang }); setStatus('beta.sent'); }
    catch (error) { setStatus(betaErrorKey(error.response?.data?.code)); }
    finally { setBusy(false); }
  };
  return <Frame title={t('beta.request')}>
    {status && <p role={status === 'beta.sent' ? 'status' : 'alert'}>{t(status)}</p>}
    {campaigns === null ? <p role="status">{t('beta.busy')}</p> : !campaigns.length ? <p>{t('beta.closed')}</p> :
      status !== 'beta.sent' && <form onSubmit={submit} className="space-y-5">
        <Field label={t('beta.campaign')}><select className={fieldClass} value={form.campaign_id} onChange={update('campaign_id')}>
          {campaigns.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}
        </select></Field>
        <Field label={t('beta.name')}><input className={fieldClass} required maxLength={200} autoComplete="name" value={form.name} onChange={update('name')} /></Field>
        <Field label={t('beta.email')}><input className={fieldClass} required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={update('email')} /></Field>
        <Field label={t('beta.education')}><select className={fieldClass} value={form.education_level} onChange={update('education_level')}>
          {['school','secondary','university','postgraduate','self_learner'].map(level => <option key={level} value={level}>{t('beta.education.' + level)}</option>)}
        </select></Field>
        <Field label={t('beta.intended')}><textarea className={fieldClass} required minLength={10} maxLength={2000} value={form.intended_use} onChange={update('intended_use')} /></Field>
        <p className="text-sm text-muted">{t('beta.notice')}</p>
        <button className="button-primary" disabled={busy}>{t(busy ? 'beta.busy' : 'beta.submit')}</button>
      </form>}
  </Frame>;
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

export function AdminBeta() {
  const t = useT();
  const { lang } = useLanguage();
  const [campaigns, setCampaigns] = useState([]);
  const [selected, setSelected] = useState('');
  const [settings, setSettings] = useState({});
  const [applications, setApplications] = useState([]);
  const [offset, setOffset] = useState(0);
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const loadCampaigns = async () => {
    const { data } = await betaService.campaigns();
    setCampaigns(data.campaigns);
    return data.campaigns;
  };
  useEffect(() => {
    let active = true;
    betaService.campaigns().then(({ data }) => {
      if (active) { setCampaigns(data.campaigns); setSelected(data.campaigns[0]?.id || ''); }
    }).catch(error => { if (active) setStatus(betaErrorKey(error.response?.data?.code)); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    setSettings(campaigns.find(c => c.id === selected) || {});
    if (selected) betaService.applications(selected, offset).then(({ data }) => { if (active) setApplications(data.applications); })
      .catch(error => { if (active) setStatus(betaErrorKey(error.response?.data?.code)); });
    return () => { active = false; };
  }, [selected, campaigns, offset]);
  const mutate = async (operation) => {
    setBusy(true);
    setStatus('');
    try { await operation(); setStatus('beta.saved'); }
    catch (error) { setStatus(betaErrorKey(error.response?.data?.code)); }
    finally {
      try { await loadCampaigns(); } catch { setStatus('beta.generic'); }
      setBusy(false);
    }
  };
  return <Frame embedded title={t('beta.admin')}>
    <Link className="text-secondary underline" to="/dashboard/admin/beta-reports">{t('bc.admin')}</Link>
    <p>{t('beta.reviewSafety')}</p>
    {status && <p role="status">{t(status)}</p>}
    <Field label={t('beta.reason')}><input className={fieldClass} maxLength={500} required value={reason} onChange={event => setReason(event.target.value)} /></Field>
    <form className="flex flex-wrap gap-3" onSubmit={event => {
      event.preventDefault();
      mutate(async () => { const result = await betaService.configure(null, { name, reason }); setSelected(result.data.id); setOffset(0); });
    }}>
      <Field label={t('beta.name')}><input className={fieldClass} value={name} required maxLength={120} onChange={event => setName(event.target.value)} /></Field>
      <button className="button-outline" disabled={busy || !reason.trim()}>{t('beta.create')}</button>
    </form>
    <Field label={t('beta.campaign')}><select className={fieldClass} value={selected} onChange={event => { setSelected(event.target.value); setOffset(0); }}>
      <option value="">—</option>{campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select></Field>
    {selected && <form className="space-y-3 rounded-xl border border-border p-4" onSubmit={event => {
      event.preventDefault();
      mutate(() => betaService.configure(selected, { ...settings, reason }));
    }}>
      <Field label={t('beta.capacity')}><input className={fieldClass} type="number" min={1} max={20} required value={settings.capacity || 5} onChange={event => setSettings(previous => ({ ...previous, capacity: Number(event.target.value) }))} /></Field>
      {['applications_open','approvals_open','activation_open','invite_required'].map(flag =>
        <label key={flag} className="flex items-center gap-3"><input type="checkbox" checked={Boolean(settings[flag])}
          onChange={event => setSettings(previous => ({ ...previous, [flag]: event.target.checked }))} />{t('beta.' + flag)}</label>)}
      <button className="button-primary" disabled={busy || !reason.trim()}>{t('beta.save')}</button>
    </form>}
    {applications.map(application => <article key={application.id} className="space-y-3 rounded-xl border border-border bg-surface p-5">
      <h2 className="font-semibold">{application.name}</h2><p dir="ltr">{application.email}</p>
      <p>{t('beta.education.' + application.education_level)}</p><p className="whitespace-pre-wrap break-words">{application.intended_use}</p>
      <p>{t(application.status === 'pending' ? 'beta.pendingStatus' : 'beta.' + application.status)}</p>
      {application.invitation_id && <div className="text-sm">
        <p>{t('beta.delivery')} — {t('beta.delivery.' + application.delivery_status)}</p>
        <p>{t('beta.expires')} — {new Date(application.expires_at).toLocaleString(lang)}</p>
      </div>}
      {application.status !== 'active' && <div className="flex flex-wrap gap-3">
        {['approve','reject', ...(application.status === 'approved' ? ['resend'] : [])].map(action =>
          <button key={action} type="button" className="button-outline" disabled={busy || !reason.trim()}
            onClick={() => mutate(() => betaService.review(application.id, action, reason))}>{t('beta.' + action)}</button>)}
        {application.delivery_status === 'pending' && <button type="button" className="button-outline" disabled={busy}
          onClick={() => mutate(() => betaService.send(application.invitation_id))}>{t('beta.send')}</button>}
      </div>}
    </article>)}
    {selected && <div className="flex gap-3">
      <button className="button-outline" disabled={offset === 0 || busy} onClick={() => setOffset(offset - 50)}>{t('beta.previous')}</button>
      <button className="button-outline" disabled={applications.length < 50 || busy} onClick={() => setOffset(offset + 50)}>{t('beta.next')}</button>
    </div>}
  </Frame>;
}
