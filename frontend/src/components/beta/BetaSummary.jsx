import {Link} from 'react-router-dom';
import {useEffect,useState} from 'react';
import {useLanguage,useT,LanguageToggle} from '../../i18n';
import {useBeta} from './BetaContext';
export function BetaFrame({title,children}) {
  const {lang,dir}=useLanguage();const t=useT();
  return <section className="beta-workspace space-y-5 text-light-accent" lang={lang} dir={dir}>
    <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-2xl font-bold">{title}</h1><LanguageToggle/></header>
    <BetaStatus/>{children}<p className="text-sm text-muted">{t('bc.saved')}</p>
  </section>;
}
export function BetaStatus() {
  const beta=useBeta(),t=useT(),{lang}=useLanguage();const [now,setNow]=useState(0);
  useEffect(()=>{const start=performance.now();setNow(0);const id=setInterval(()=>setNow(performance.now()-start),1000);return()=>clearInterval(id);},[beta?.data?.server_now]);
  if(!beta)return null;
  if(!beta.data)return <div role="status">{t(beta.error?'bc.unavailable':'bc.loading')}<button type="button" className="button-outline" onClick={beta.refresh}>{t('bc.refresh')}</button></div>;
  const state=beta.data,seconds=Math.max(0,(Date.parse(state.expires_at)-Date.parse(state.server_now)-now)/1000);
  return <aside className="rounded-xl border border-border bg-surface p-4 space-y-2" aria-label={t('bc.title')}>
    <div className="flex flex-wrap justify-between gap-3"><strong>{t(state.revoked?'bc.revoked':state.expired||seconds===0?'bc.expired':'bc.active')}</strong><Link className="text-secondary underline" to="/dashboard/beta">{t('bc.account')}</Link></div>
    <p>{t('bc.remaining')}: {t('bc.time',{hours:Math.floor(seconds/3600).toLocaleString(lang),minutes:Math.floor(seconds%3600/60).toLocaleString(lang)})}</p>
    <p>{t('bc.expires')}: <time dateTime={state.expires_at}>{new Date(state.expires_at).toLocaleString(lang)}</time></p>
    <p role="status">{t(state.financial_state==='budget_exhausted'?'bc.budget':state.financial_state==='financially_blocked'?'bc.financial':Object.values(state.tools||{}).some(tool=>tool.new_work_enabled)?'bc.checks':'bc.paused')}</p>
    {beta.error&&<p role="alert">{t('bc.unavailable')}</p>}{beta.storageError&&<p role="alert">{t('bc.storage')}</p>}
    {beta.cursor&&<p role="status">{t('bc.incomplete')}</p>}
    <button type="button" className="button-outline" onClick={beta.refresh}>{t('bc.refresh')}</button>
  </aside>;
}
export function BetaAllowances({restrictedTrial=false}) {
  const beta=useBeta(),t=useT(),{lang}=useLanguage();
  return <section className="space-y-3"><h2 className="text-xl font-semibold">{t('bc.allowances')}</h2><p>{t('bc.shared')}</p>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{(beta?.data?.allowances||[]).map(a=><article className="rounded-xl border border-border bg-surface p-4" key={a.feature}>
      <h3 className="font-semibold">{t('bc.feature.'+a.feature)}</h3>
      {restrictedTrial && !Object.values(beta?.data?.tools || {}).some(tool=>tool.feature===a.feature && tool.new_work_enabled)
        && <p className="text-sm text-muted">{t('ea.trialUnavailable')}</p>}
      <dl className="grid grid-cols-2 gap-2 mt-3">
        {[['bc.total',a.base_units+a.extra_units],['bc.used',a.committed_units],['bc.held',a.reserved_units],['bc.left',a.remaining]].map(([label,value])=><div key={label}><dt className="text-sm text-muted">{t(label)}</dt><dd>{Number.isInteger(value)?value.toLocaleString(lang):'—'}</dd></div>)}
      </dl></article>)}</div></section>;
}
