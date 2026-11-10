import {useEffect,useState} from 'react';
import {useLanguage,useT,LanguageToggle} from '../i18n';
import api from '../services/api';
export default function BetaAdminReports() {
  const t=useT(),{lang,dir}=useLanguage();const [section,setSection]=useState('spend'),[data,setData]=useState(null),[error,setError]=useState(false),[busy,setBusy]=useState(false);
  const valid=data=>section==='spend'?['ceiling_micro_usd','accounted_micro_usd','reported_micro_usd','remaining_micro_usd','cohort_limit'].every(k=>data[k]!=null&&Number.isFinite(Number(data[k]))):Array.isArray(data.items);
  const load=async(cursor=null)=>{setBusy(true);setError(false);try{const response=await api.get('/admin/beta-client/'+section,{baseURL:'/api',params:cursor?{cursor}:{}});if(!valid(response.data))throw new Error('invalid');setData(previous=>cursor?{...response.data,section,items:[...previous.items,...response.data.items]}:{...response.data,section});}catch{setError(true);}finally{setBusy(false);}};
  useEffect(()=>{let alive=true;setData(null);setError(false);api.get('/admin/beta-client/'+section,{baseURL:'/api'}).then(({data})=>{if(alive){if(!valid(data))throw new Error('invalid');setData({...data,section});}}).catch(()=>{if(alive)setError(true);});return()=>{alive=false;};},[section]);
  const money=value=>new Intl.NumberFormat(lang,{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:6}).format(Number(value)/1000000);
  return <section lang={lang} dir={dir} className="beta-workspace space-y-5"><header className="flex flex-wrap justify-between items-center gap-3"><h1 className="text-2xl font-bold">{t('bc.admin')}</h1><LanguageToggle/></header>
    <p>{t('bc.adminHint')}</p><p role="status">{t('bc.activationHeld')}</p>
    <label className="block">{t('bc.status')}<select className="w-full rounded-xl border border-border p-3 mt-2" value={section} onChange={e=>setSection(e.target.value)}>{['spend','queue','cases','alerts'].map(s=><option key={s} value={s}>{t(s==='spend'?'bc.internalFund':'bc.'+s)}</option>)}</select></label>
    <button type="button" className="button-outline" disabled={busy} onClick={()=>load()}>{t('bc.refresh')}</button>
    {error&&<p role="alert">{t('bc.disabled')}</p>}
    {data?.section===section&&section==='spend'&&<div className="rounded-xl border border-border bg-surface p-4 space-y-3"><h2 className="font-semibold">{t('bc.internalFund')}</h2>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">{[['bc.total',data.ceiling_micro_usd],['bc.accounted',data.accounted_micro_usd],['bc.reported',data.reported_micro_usd],['bc.headroom',data.remaining_micro_usd]].map(([label,value])=><div key={label}><dt>{t(label)}</dt><dd>{money(value)}</dd></div>)}<div><dt>{t('bc.cohort')}</dt><dd>{Number(data.cohort_limit).toLocaleString(lang)}</dd></div><div><dt>{t('bc.readiness')}</dt><dd>{t('bc.notReady')}</dd></div></dl>
      <p>{t('bc.guarantee')}</p>
    </div>}
    {data?.section===section&&section!=='spend'&&<div className="space-y-3">{!data.items.length&&<p>{t('bc.empty')}</p>}{data.items.map((item,i)=><article className="rounded-xl border border-border p-4 space-y-2" key={item.id||item.target_id||i}>
      <p>{item.feature?t('bc.feature.'+item.feature):t('bc.'+section)}</p><p className="break-all" dir="ltr">{item.id||item.target_id}</p><p>{t(item.state==='resolved'?'bc.completed':item.state==='permanent_uncertain'?'bc.uncertain':'bc.pending')}</p>
      {section==='alerts'&&<p>{t(item.severity==='critical'?'bc.critical':'bc.warning')}: {t('bc.operatorAlert')}</p>}
    </article>)}{data.next_cursor&&<button type="button" className="button-outline" disabled={busy} onClick={()=>load(data.next_cursor)}>{t('bc.more')}</button>}</div>}
  </section>;
}
