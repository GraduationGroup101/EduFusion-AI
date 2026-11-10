import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {useLanguage,useT} from '../../i18n';
import {getSessionUser,getSessionRevision,subscribeSessionIdentity} from '../../services/api';
import {consentStatus,consentOffer,saveConsent,withdrawConsent,recoverConsent} from '../../services/feedbackConsent';
const blank=()=>({analytics:false,manual_review:false,text_review:false});
const names=['analytics','manual_review','text_review'];
export default function FeedbackProcessingConsent(){
 const revision=useSyncExternalStore(subscribeSessionIdentity,getSessionRevision,getSessionRevision),user=getSessionUser();
 return user?.beta_participant_id?<ProcessingPage key={user.id+':'+user.beta_participant_id+':'+revision}/>:null;
}
function ProcessingPage(){
 const t=useT(),{lang}=useLanguage(),alive=useRef(true),generation=useRef(0),lock=useRef(false),heading=useRef(null);
 const [state,setState]=useState(null),[offer,setOffer]=useState(null),[choices,setChoices]=useState(blank),[ack,setAck]=useState(false),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false),[pending,setPending]=useState(false);
 const valid=epoch=>alive.current&&generation.current===epoch;
 const refresh=async()=>{
  const epoch=++generation.current;setError(false);
  try{const r=await consentStatus();if(valid(epoch))setState(r);}catch{if(valid(epoch))setError(true);}
 };
 useEffect(()=>{alive.current=true;refresh();return()=>{alive.current=false;generation.current++;};},[]); // Account/revision changes remount the entire consent workspace.
 useEffect(()=>{setAck(false);setReview(false);setChoices(blank());},[lang]);
 const act=async work=>{
  if(lock.current)return;lock.current=true;setBusy(true);setError(false);const epoch=++generation.current;
  try{const r=await work();if(valid(epoch)){setState(old=>({...r,accepting:old?.accepting&&r.processing_ready&&r.can_authorize!==false}));setPending(false);setOffer(null);setChoices(blank());setAck(false);setReview(false);heading.current?.focus();}}
  catch{if(valid(epoch)){setError(true);setPending(true);}}
  finally{lock.current=false;if(valid(epoch))setBusy(false);}
 };
 const prepare=async()=>{if(lock.current)return;lock.current=true;setBusy(true);const epoch=++generation.current;try{const r=await consentOffer();if(valid(epoch)){setOffer(r);setChoices(blank());setAck(false);setReview(false);setError(false);}}catch{if(valid(epoch))setError(true);}finally{lock.current=false;if(valid(epoch))setBusy(false);}};
 const n=(offer||state)?.notice?.[lang],current=state?.current;
 const body=selected=>({offer_id:offer?.offer_id||null,notice_version:(offer||state).notice_version,notice_hash:(offer||state).notice_hash,language:lang,...selected});
 return <section className="rounded-xl border border-border bg-surface p-4 space-y-4" aria-label={t('bfc.title')}>
  <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">{t('bfc.title')}</h2>
  {!state&&!error&&<p role="status">{t('bf.loading')}</p>}{error&&<p role="alert">{t('bfc.error')}</p>}{busy&&<p role="status">{t('bf.sending')}</p>}
  {n&&<><p className="font-semibold">{t('bfc.draft')}</p><details open={Boolean(offer)}><summary>{n.title}</summary><div className="space-y-3 mt-3"><p>{n.choice}</p>{names.map(name=><p key={name}>{n[name]}</p>)}<p>{n.boundaries}</p><p>{n.retention}</p><p>{n.withdrawal}</p><p>{n.review}</p><p>{t('bfc.notice')}: <bdi>{state.notice_version}</bdi></p></div></details></>}
  {state&&!state.accepting&&<p role="status">{t('bfc.closed')}</p>}
  {state&&<p role="status">{t(current?.action==='withdrawn'?'bfc.withdrawn':names.some(name=>state.eligible?.[name])?'bfc.saved':current&&names.some(name=>current[name])?'bfc.held':'bfc.none')}</p>}
  {current&&<p>{t('bfc.expiry')}: <time dateTime={current.expires_at}>{new Date(current.expires_at).toLocaleString(lang)}</time></p>}
  <div className="flex flex-wrap gap-3"><button type="button" className="button-outline" disabled={busy} onClick={refresh}>{t('bf.refresh')}</button>
   {state?.accepting&&!offer&&<button type="button" className="button-outline" disabled={busy} onClick={prepare}>{t('bfc.review')}</button>}
   {state&&<button type="button" className="button-outline" disabled={busy} onClick={()=>act(()=>saveConsent(body(blank()),{retry:pending,basis:current?.id||null}))}>{t('bfc.decline')}</button>}
   {(current||pending)&&<button type="button" className="button-outline" disabled={busy} onClick={()=>act(()=>withdrawConsent(lang,current?.id||null,{retry:pending}))}>{t('bfc.withdraw')}</button>}
   {pending&&<button type="button" className="button-outline" disabled={busy} onClick={()=>act(async()=>await recoverConsent('withdraw')||await recoverConsent('choice')||await consentStatus())}>{t('bfc.recover')}</button>}
  </div>
  {pending&&<p role="status">{t('bfc.pending')}</p>}
  {offer&&(review?<div className="space-y-3"><h3 className="font-semibold">{t('bfc.reviewTitle')}</h3><ul>{names.map(name=><li key={name}>{n[name]}: {choices[name]?'\u2713':'\u2014'}</li>)}</ul><button type="button" className="button-primary" disabled={busy} onClick={()=>act(()=>saveConsent(body(choices),{retry:pending,basis:current?.id||null}))}>{t('bfc.confirm')}</button><button type="button" className="button-outline" disabled={busy} onClick={()=>setReview(false)}>{t('bf.edit')}</button></div>:<form className="space-y-4" onSubmit={e=>{e.preventDefault();setReview(true);}}>
   <fieldset className="space-y-3"><legend className="font-semibold">{t('bfc.selection')}</legend>{names.map(name=><label key={name} className="flex items-start gap-3 p-2"><input type="checkbox" checked={choices[name]} disabled={busy||name==='text_review'&&!choices.manual_review} onChange={e=>setChoices(old=>({...old,[name]:e.target.checked,...(name==='manual_review'&&!e.target.checked?{text_review:false}:{})}))}/><span>{n[name]}</span></label>)}</fieldset>
   <label className="flex items-start gap-3 p-2"><input type="checkbox" required checked={ack} onChange={e=>setAck(e.target.checked)}/><span>{t('bfc.ack')}</span></label><button type="submit" className="button-primary" disabled={busy}>{t('bfc.review')}</button>
  </form>)}
 </section>;
}
