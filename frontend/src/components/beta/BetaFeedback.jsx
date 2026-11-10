import {useCallback,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {Link} from 'react-router-dom';
import FeedbackProcessingConsent from './FeedbackProcessingConsent';
import {useAuth} from '../../context/AuthContext';
import {useLanguage,useT} from '../../i18n';
import {BetaFrame} from './BetaSummary';
import {feedbackStatus,feedbackOperations,feedbackIntent,recoverFeedback,submitFeedback,withdrawFeedback} from '../../services/betaFeedback';
import {getSessionUser,getSessionRevision,subscribeSessionIdentity} from '../../services/api';
export const features=['question_generator','general_chat','document_upload','document_chat','lecture_scribe','visual_notes','lecture_chat','lecture_quiz','lecture_study','oral_exam'];
export const problems=['usability','unavailable','slow','quality','quota','budget','recovery','language','accessibility','other'];
const field='w-full rounded-lg border border-border bg-surface p-3 text-light-accent';
const card='rounded-xl border border-border bg-surface p-4 space-y-4';
const errorKey=error=>({beta_feedback_invalid_input:'invalid',beta_feedback_forbidden:'forbidden',beta_feedback_closed:'closed',beta_feedback_retention_unavailable:'maintenance',beta_feedback_already_submitted:'conflict',beta_feedback_idempotency_conflict:'changed',beta_feedback_recovery_required:'changed',beta_feedback_rate_limited:'limited',beta_feedback_not_found:'missing'}[error.response?.data?.code||error.code]||'error');
export function FeedbackEntry(){
 const t=useT(),[visible,setVisible]=useState(false);
 useEffect(()=>{let alive=true;feedbackStatus().then(s=>{if(alive)setVisible(s.accepting===true||s.has_submission===true);}).catch(()=>{});return()=>{alive=false;};},[]);
 return visible?<Link className="button-outline inline-block" to="/dashboard/beta/feedback">{t('bf.entry')}</Link>:null;
}
export default function BetaFeedback(){
 const {user}=useAuth(),t=useT();
 const revision=useSyncExternalStore(subscribeSessionIdentity,getSessionRevision,getSessionRevision);
 const session=getSessionUser();
 if(user?.role!=='learner'||!user.beta_participant_id)return <p role="alert">{t('bf.forbidden')}</p>;
 // Hide all participant state as soon as the session is invalidated, before a
 // delayed /me response or a batched AuthContext render can publish a new user.
 if(session?.role!==user.role||session?.id!==user.id||session?.beta_participant_id!==user.beta_participant_id)return <p role="status">{t('bf.loading')}</p>;
 return <FeedbackPage key={user.id+':'+user.beta_participant_id+':'+revision}/>;
}
function Rating({name,label,value,onChange,required=false}){
 const t=useT(),{lang}=useLanguage();
 return <div className="space-y-2"><label className="block" htmlFor={'feedback-rating-'+name}>{label}{required?' *':''}</label><select id={'feedback-rating-'+name} className={field} name={name} required={required} value={value??''} onChange={e=>onChange(e.target.value===''?null:Number(e.target.value))}>
  <option value="">{t(required?'bf.choose':'bf.na')}</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n.toLocaleString(lang)}</option>)}
 </select></div>;
}
function Answers({answers,operation}){
 const t=useT(),{lang}=useLanguage();if(!answers)return null;
 return <div className="space-y-4"><dl className="space-y-2">{['overall','usefulness','ease'].map(name=><div key={name}><dt className="font-semibold">{t('bf.'+name)}</dt><dd>{answers[name]?.toLocaleString(lang)||t('bf.na')}</dd></div>)}</dl>
  <h3 className="font-semibold">{t('bf.featureLegend')}</h3><ul>{answers.feature_ratings.map(r=><li key={r.feature}>{t('bf.feature.'+r.feature)}: {r.rating.toLocaleString(lang)}</li>)}</ul>
  <h3 className="font-semibold">{t('bf.problems')}</h3><ul>{answers.problems.map(p=><li key={p}>{t('bf.problem.'+p)}</li>)}</ul>
  {['problem_details','suggestions'].map(name=>answers[name]&&<div key={name}><h3 className="font-semibold">{t('bf.'+name)}</h3><p className="whitespace-pre-wrap break-words" dir="auto">{answers[name]}</p></div>)}
  {operation&&<p className="break-words">{t('bf.operation')}: {operation.feature&&t('bc.feature.'+operation.feature)} <bdi>{operation.id}</bdi></p>}
 </div>;
}
function FeedbackPage(){
 const t=useT(),{lang}=useLanguage(),focus=useRef(null),reviewFocus=useRef(null),withdrawFocus=useRef(null),formRef=useRef(null),wasReview=useRef(false),alive=useRef(true),lock=useRef(false);
 const [state,setState]=useState(null),[receipt,setReceipt]=useState(null),[pending,setPending]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(null),[review,setReview]=useState(null),[confirm,setConfirm]=useState(false);
 const [answers,setAnswers]=useState({overall:null,usefulness:null,ease:null,feature_ratings:[],problems:[],problem_details:'',suggestions:''});
 const [consent,setConsent]=useState(false),[link,setLink]=useState(false),[operation,setOperation]=useState(''),[operations,setOperations]=useState([]),[cursor,setCursor]=useState(null),[opError,setOpError]=useState(false);
 const refresh=useCallback(async()=>{
  setError(null);try{const s=await feedbackStatus();if(!alive.current)return;setState(s);setReceipt(s.receipt||null);
   const local=await feedbackIntent();if(!alive.current)return;setPending(Boolean(local&&local.state!=='failed'&&!s.receipt));
   if(local&&local.state!=='failed'&&!s.receipt){try{const recovered=await recoverFeedback();if(alive.current){setReceipt(recovered);setPending(false);}}catch(e){if(alive.current)setError(errorKey(e));}}
  }catch(e){if(alive.current)setError(errorKey(e));}
 },[]);
 useEffect(()=>{alive.current=true;refresh();return()=>{alive.current=false;};},[refresh]);
 useEffect(()=>{const target=confirm?withdrawFocus.current:receipt?focus.current:review?reviewFocus.current:wasReview.current?formRef.current?.querySelector('select'):null;target?.focus();wasReview.current=Boolean(review);},[receipt,review,confirm]);
 const load=async(next=null)=>{setOpError(false);try{const r=await feedbackOperations(next);if(alive.current){setOperations(old=>next?[...old,...r.operations]:r.operations);setCursor(r.next_cursor);}}catch{if(alive.current)setOpError(true);}};
 const change=(name,value)=>setAnswers(old=>({...old,[name]:value}));
 const rate=(feature,rating)=>setAnswers(old=>({...old,feature_ratings:[...old.feature_ratings.filter(r=>r.feature!==feature),...(rating?[{feature,rating}]:[])]}));
 const send=async()=>{
  if(lock.current)return;lock.current=true;setBusy(true);setError(null);
  try{const saved=await submitFeedback(review,{retry:pending});if(alive.current){setReceipt(saved);setPending(false);setReview(null);setAnswers({overall:null,usefulness:null,ease:null,feature_ratings:[],problems:[],problem_details:'',suggestions:''});setConsent(false);}}
  catch(e){if(alive.current){setError(errorKey(e));setPending(!(e.response?.status===400&&e.response.data?.code==='beta_feedback_invalid_input'));}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 };
 const withdraw=async()=>{if(lock.current)return;lock.current=true;setBusy(true);try{const r=await withdrawFeedback(receipt.id);if(alive.current){setReceipt(r);setConfirm(false);setError(null);}}catch(e){if(alive.current)setError(errorKey(e));}finally{lock.current=false;if(alive.current)setBusy(false);}};
 return <BetaFrame title={t('bf.title')}>
  <p>{t('bf.intro')}</p><section className={card} aria-label={t('bf.privacy')}><h2 className="text-xl font-semibold">{t('bf.privacy')}</h2><p>{t('bf.notice')}</p><p>{t('bf.retention')}</p><p>{t('bf.access')}</p><p>{t('bf.draft')}</p></section>
  {state?.processing_consent&&<FeedbackProcessingConsent/>}
  <button className="button-outline" type="button" disabled={busy} onClick={refresh}>{t('bf.refresh')}</button>
  {error&&<p role="alert">{t('bf.'+error)}</p>}{busy&&<p role="status">{t('bf.sending')}</p>}
  {!state&&!error&&<p role="status">{t('bf.loading')}</p>}
  {receipt?<section className={card} aria-label={t('bf.viewTitle')}>
   <h2 ref={focus} tabIndex={-1} className="text-xl font-semibold">{t(receipt.state==='submitted'?'bf.saved':'bf.viewTitle')}</h2>
   <p role="status">{t(receipt.state==='submitted'?'bf.thanks':receipt.state==='withdrawn'?'bf.withdrawn':'bf.expired')}</p>
   <dl className="space-y-2">{[['submitted_at','submitted'],['answers_expires_at','expires'],['receipt_expires_at','receiptExpires']].map(([key,label])=><div key={key}><dt>{t('bf.'+label)}</dt><dd><time dateTime={receipt[key]}>{new Date(receipt[key]).toLocaleString(lang)}</time></dd></div>)}</dl>
   <Answers answers={receipt.answers} operation={receipt.operation}/>
   {receipt.state==='submitted'&&(confirm?<div className="space-y-3"><h3 ref={withdrawFocus} tabIndex={-1}>{t('bf.withdrawConfirm')}</h3><button type="button" className="button-outline" disabled={busy} onClick={withdraw}>{t('bf.confirmWithdraw')}</button><button type="button" className="button-outline" disabled={busy} onClick={()=>setConfirm(false)}>{t('bf.cancel')}</button></div>:<button type="button" className="button-outline" onClick={()=>setConfirm(true)}>{t('bf.withdraw')}</button>)}
  </section>:<>
   {pending&&<p role="status">{t('bf.pending')}</p>}
   {state?.can_submit===true?(review?<section className={card}><h2 ref={reviewFocus} tabIndex={-1} className="text-xl font-semibold">{t('bf.reviewTitle')}</h2><Answers answers={review.answers} operation={review.operation_id?{id:review.operation_id}:null}/><button className="button-primary" type="button" disabled={busy} onClick={send}>{t(pending?'bf.retry':'bf.submit')}</button><button className="button-outline" type="button" disabled={busy} onClick={()=>setReview(null)}>{t('bf.edit')}</button></section>:<form ref={formRef} className={card} onSubmit={e=>{e.preventDefault();setError(null);setReview({survey_version:1,consent_version:'beta-feedback-v1',consent:true,operation_id:link&&operation?operation:null,answers:{...answers,language:lang,problem_details:answers.problem_details.trim()||null,suggestions:answers.suggestions.trim()||null}});}}>
    <p id="feedback-scale">{t('bf.scale')}</p><div aria-describedby="feedback-scale" className="grid gap-4 md:grid-cols-3">{['overall','usefulness','ease'].map(name=><Rating key={name} name={name} label={t('bf.'+name)} value={answers[name]} required={name==='overall'} onChange={v=>change(name,v)}/>)}</div>
    <fieldset className="space-y-4"><legend className="font-semibold">{t('bf.featureLegend')}</legend><div className="grid gap-4 sm:grid-cols-2">{features.map(f=><Rating key={f} name={f} label={t('bf.feature.'+f)} value={answers.feature_ratings.find(r=>r.feature===f)?.rating} onChange={v=>rate(f,v)}/>)}</div></fieldset>
    <fieldset><legend className="font-semibold mb-3">{t('bf.problems')}</legend><div className="grid gap-3 sm:grid-cols-2">{problems.map(p=><label className="flex items-start gap-3 p-2" key={p}><input type="checkbox" checked={answers.problems.includes(p)} onChange={e=>change('problems',e.target.checked?[...answers.problems,p]:answers.problems.filter(x=>x!==p))}/><span>{t('bf.problem.'+p)}</span></label>)}</div></fieldset>
    {['problem_details','suggestions'].map(name=><div key={name}><label className="block space-y-2"><span>{t('bf.'+name)}</span><textarea className={field} dir="auto" rows={3} maxLength={name==='problem_details'?500:1000} value={answers[name]} aria-describedby={'count-'+name} onChange={e=>change(name,e.target.value)}/></label><p id={'count-'+name} className="text-sm">{t('bf.count',{count:answers[name].length.toLocaleString(lang),max:(name==='problem_details'?500:1000).toLocaleString(lang)})}</p></div>)}
    <label className="flex gap-3 p-2"><input type="checkbox" checked={link} aria-describedby="feedback-link-help" onChange={e=>{setLink(e.target.checked);setOperation('');if(e.target.checked)load();}}/><span>{t('bf.link')}</span></label><p id="feedback-link-help">{t('bf.linkHelp')}</p>
    {link&&<div className="space-y-3"><div className="space-y-2"><label className="block" htmlFor="feedback-operation">{t('bf.operation')}</label><select id="feedback-operation" className={field} value={operation} onChange={e=>setOperation(e.target.value)}><option value="">{t('bf.none')}</option>{operations.map(o=><option value={o.id} key={o.id}>{t('bc.feature.'+o.feature)} / {o.id}</option>)}</select></div>{cursor&&<button type="button" className="button-outline" onClick={()=>load(cursor)}>{t('bf.more')}</button>}{opError&&<><p role="alert">{t('bf.operationsError')}</p><button type="button" className="button-outline" onClick={()=>load()}>{t('bf.loadOperations')}</button></>}</div>}
    <label className="flex gap-3 p-2"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>{t('bf.consent')}</span></label><button type="submit" className="button-primary">{t('bf.review')}</button>
   </form>):state&&<p role="status">{t('bf.closed')}</p>}
  </>}
 </BetaFrame>;
}
