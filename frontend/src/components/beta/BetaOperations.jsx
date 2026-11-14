import {cloneElement,useId,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {useLanguage,useT} from '../../i18n';
import {clientErrorKey} from '../../i18n/betaClient';
import {betaRead,betaWrite,journal,recover} from '../../services/betaClient';
import {useBeta} from './BetaContext';
import PracticeQuiz from '../quiz/PracticeQuiz';
export const fieldClass='w-full rounded-xl border border-border bg-surface p-3 text-light-accent';
export function Field({label,children}){const id=useId();return <div className="block space-y-1"><label htmlFor={id} className="text-sm font-medium">{label}</label>{cloneElement(children,{id})}</div>;}
export function Panel({title,children}){return <section className="space-y-4 rounded-2xl border border-border bg-white p-4 sm:p-5"><h2 className="text-lg font-semibold">{title}</h2>{children}</section>;}
export const messageKey=error=>clientErrorKey(error?.response?.data?.code||error?.code);
export function useBetaAction(slot) {
  const beta=useBeta(),t=useT(),locked=useRef(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState(null),[pending,setPending]=useState(false);
  const execute=async(path,body,options)=>{
    if(beta.expired||(options?.resume?!beta.data?.tools?.[slot]?.new_work_enabled:!beta.can(slot))){
      const allowance=beta.data?.allowances.find(a=>a.feature===beta.data?.tools?.[slot]?.feature);
      setError(beta.storageError?'bc.storage':beta.data?.revoked?'bc.revoked':beta.expired||beta.data?.expired?'bc.expired':beta.data?.financial_state==='budget_exhausted'?'bc.budget':beta.data?.financial_state==='financially_blocked'?'bc.financial':allowance?.remaining===0?'bc.quota':'bc.paused');return null;
    }
    if(locked.current)return null;locked.current=true;setBusy(true);setError('');setPending(false);
    try{const response=await betaWrite(slot,path,body,options);setPending(response.status===202);setResult(response.status===202?null:response.data);return response.data;}
    catch(failure){setError(messageKey(failure));return null;}
    finally{locked.current=false;setBusy(false);beta.refresh();}
  };
  return {busy,result,pending,execute,setResult,feedback:<>
    {busy&&<p role="status">{t('bc.working')}</p>}{pending&&<p role="status">{t('bc.pendingHint')}</p>}{error&&<p role="alert">{t(error)}</p>}
  </>};
}
export function LanguageField({value,onChange,autoLabel}){const t=useT();return <Field label={t('bc.language')}><select className={fieldClass} value={value} onChange={e=>onChange(e.target.value)}>{autoLabel&&<option value="auto">{t(autoLabel)}</option>}<option value="en">English</option><option value="ar">العربية</option></select></Field>;}
export function Counts({value,onChange}) {
  const t=useT();return <fieldset className="space-y-2"><legend className="text-sm">{t('bc.count')}</legend><div className="grid grid-cols-3 gap-2">{['mcq','tf','essay'].map(type=><Field key={type} label={t('quiz.type.'+type)}><input className={fieldClass} type="number" min="0" max="10" required value={value[type]} onChange={e=>onChange({...value,[type]:Number(e.target.value)})}/></Field>)}</div></fieldset>;
}
export const validCounts=value=>Object.values(value).every(n=>Number.isInteger(n)&&n>=0&&n<=10)&&Object.values(value).reduce((a,b)=>a+b,0)>=1&&Object.values(value).reduce((a,b)=>a+b,0)<=10;
export function Submit({tool,action,label,invalid=false}) {
  const beta=useBeta(),t=useT(),old=beta.local.find(row=>row.slot===tool);
  const allowance=beta.data?.allowances.find(a=>a.feature===beta.data?.tools?.[tool]?.feature);
  return <div className="flex flex-wrap gap-3"><button className="button-primary" disabled={action.busy||invalid||!beta.can(tool)}>{label}</button>
    {tool!=='study_prepare'&&allowance?.remaining===0&&<p className="w-full text-sm" role="status">{t('bc.quota')}</p>}
    {old&&!old.operation_id&&!['completed','failed'].includes(old.state)&&<button type="submit" name="resume" className="button-outline" disabled={action.busy||invalid||beta.expired||beta.storageError||!beta.data?.tools?.[tool]?.new_work_enabled}>{t('bc.resubmit')}</button>}
  </div>;
}
export const isResume=event=>event.nativeEvent?.submitter?.name==='resume';
export function Result({body}) {
  const t=useT();if(!body)return null;
  const questions=body.quiz?.questions,answer=body.answer||body.job?.result?.answer;
  return <section className="space-y-3" aria-label={t('bc.completed')}>
    {questions?.length?<PracticeQuiz key={body.quiz.id||JSON.stringify(questions)} questions={questions}/>:body.questions&&<pre dir="auto" className="whitespace-pre-wrap break-words">{body.questions}</pre>}
    {typeof answer==='string'&&<p dir="auto" className="whitespace-pre-wrap break-words">{answer}</p>}
    {body.job_id&&<Link className="text-secondary underline" to={'/dashboard/lecturescribe?job='+encodeURIComponent(body.job_id)}>{t('bc.transcript')}</Link>}
    {body.session_id&&<Link className="text-secondary underline" to={'/dashboard/oral-exam?session='+encodeURIComponent(body.session_id)}>{t('bc.oral')}</Link>}
    {body.job?.id&&/^[a-f0-9]{32}$/.test(body.job.id)&&<a className="text-secondary underline" href={'/api/lecture-scribe/visual/reader?job='+body.job.id+'&embed=1'} target="_blank" rel="noopener noreferrer">{t('bc.reader')}</a>}
  </section>;
}
export function BetaOperations({feature}) {
  const beta=useBeta(),t=useT(),{lang}=useLanguage();const [busy,setBusy]=useState(''),[error,setError]=useState(''),[result,setResult]=useState(null);
  if(!beta)return null;
  const rows=beta.operations.filter(o=>!feature||o.feature===feature),locals=beta.local.filter(o=>(!feature||beta.data?.tools[o.slot]?.feature===feature)&&!rows.some(r=>r.id===o.operation_id)&&!o.slot.startsWith('study_attempt:'));
  const open=async(record,local=false)=>{
    if(busy)return;setBusy(record.id);setError('');setResult(null);
    try{const operation=local?await recover(record):record;const response=await betaRead.result(operation.id);
      if(response.status===202)setError(operation.status==='uncertain'?'bc.uncertainHint':'bc.pendingHint');else setResult(response.data);
    }catch(failure){setError(messageKey(failure));}finally{setBusy('');beta.refresh();}
  };
  return <Panel title={t('bc.operations')}>
    {!rows.length&&!locals.length&&<p>{t('bc.empty')}</p>}
    {rows.map(row=><article className="rounded-xl border border-border p-3 space-y-2" key={row.id}>
      <p className="font-semibold">{t('bc.feature.'+row.feature)} — {t('bc.'+row.status)}</p><p className="text-xs break-all" dir="ltr">{row.id}</p>
      <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString(lang)}</time>
      <p className="text-sm">{t(row.status==='uncertain'?'bc.uncertainHint':row.status==='failed'?'bc.failedHint':row.status==='pending'?'bc.pendingHint':'bc.saved')}</p>
      <button type="button" className="button-outline" disabled={Boolean(busy)} onClick={()=>open(row)}>{t(row.status==='completed'?'bc.open':'bc.recover')}</button>
      {['completed','failed'].includes(row.status)&&!['lecture_source','visual_source','document_ingest','oral_session'].includes(row.feature)&&beta.local.some(local=>local.operation_id===row.id&&local.slot!=='study_prepare')&&
        <button type="button" className="button-outline" onClick={async()=>{try{await journal.new(beta.local.find(local=>local.operation_id===row.id).slot);beta.refresh();}catch(e){setError(messageKey(e));}}}>{t('bc.new')}</button>}
    </article>)}
    {locals.map(row=><article className="rounded-xl border border-border p-3 space-y-2" key={row.id}><p>{t('bc.'+(row.state==='submitting'?'pending':row.state))}</p>
      <p>{t(row.error_code?clientErrorKey(row.error_code):'bc.pendingHint')}</p><button type="button" className="button-outline" disabled={Boolean(busy)} onClick={()=>open(row,true)}>{t('bc.recover')}</button>
      {['completed','failed'].includes(row.state)&&<button type="button" className="button-outline" onClick={async()=>{try{await journal.new(row.slot);beta.refresh();}catch(e){setError(messageKey(e));}}}>{t('bc.new')}</button>}
    </article>)}
    {beta.cursor&&<button type="button" className="button-outline" onClick={beta.more}>{t('bc.more')}</button>}
    {error&&<p role="status">{t(error)}</p>}<Result body={result}/>
  </Panel>;
}
