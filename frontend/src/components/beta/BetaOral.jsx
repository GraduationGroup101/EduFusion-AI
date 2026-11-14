import {useCallback,useEffect,useRef,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {useT,useLanguage} from '../../i18n';
import {useOralExamVoice} from '../../hooks/useOralExamVoice';
import {betaRead,betaOral} from '../../services/betaClient';
import {useBeta} from './BetaContext';
import {BetaFrame} from './BetaSummary';
import {useAuth} from '../../context/AuthContext';
import MaterialUpload, {MAX_MATERIAL_CHARS} from '../oralExam/MaterialUpload';
import {Panel,Field,LanguageField,Submit,isResume,fieldClass,useBetaAction,BetaOperations,messageKey} from './BetaOperations';
const ended=s=>['completed','timed_out','aborted','failed'].includes(s?.status);
export default function BetaOralPage() {
  const beta=useBeta(),t=useT(),{lang}=useLanguage();const [params,setParams]=useSearchParams();
  const trial=useAuth()?.user?.early_access_trial;
  const [materials,setMaterials]=useState([]);
  const [session,setSession]=useState(null),[history,setHistory]=useState([]),[text,setText]=useState(''),[title,setTitle]=useState(''),[source,setSource]=useState('text'),[language,setLanguage]=useState(lang),[error,setError]=useState(''),[busy,setBusy]=useState(false),[seconds,setSeconds]=useState(null);
  const create=useBetaAction('oral_session'),clock=useRef(null),snapshot=useRef(null),locked=useRef(false);
  const update=useCallback(next=>{
    const previous=snapshot.current;if(previous?.id===next.id&&ended(previous)&&!ended(next))return;
    const value=previous?.id===next.id?{...previous,...next}:next;
    if(value.expires_at&&next.server_now){const at=performance.now(),candidate=Math.max(0,(Date.parse(value.expires_at)-Date.parse(next.server_now))/1000),old=clock.current;
      const remaining=old?.id===value.id?Math.max(0,Math.min(candidate,old.seconds-(at-old.at)/1000)):candidate;
      clock.current={id:value.id,expires:value.expires_at,at,seconds:remaining};setSeconds(Math.ceil(remaining));}
    snapshot.current=value;setSession(value);
  },[]);
  const voice=useOralExamVoice(update);
  const id=params.get('session')||beta.data?.oral?.session_id;
  useEffect(()=>{
    if(!trial)return;
    let active=true;
    betaRead.oralMaterials().then(({data})=>{
      if(!active)return;
      const items=data.materials||[];
      setMaterials(items);
      const preset=items.find(item=>item.id===params.get(item.kind));
      if(preset)setSource(preset.id);
    }).catch(()=>{});
    return()=>{active=false;};
  },[trial,params,beta.data?.study?.id,beta.data?.lecture_source?.status]);
  const refresh=async()=>{setError('');try{const [saved,current]=await Promise.all([betaRead.oralSessions(),id?betaRead.oral(id):Promise.resolve(null)]);setHistory(saved.data.sessions||[]);if(current)update(current.data.session);}catch(e){setError(messageKey(e));}beta.refresh();};
  useEffect(()=>{let active=true;betaRead.oralSessions().then(({data})=>{if(active)setHistory(data.sessions||[]);}).catch(e=>{if(active)setError(messageKey(e));});return()=>{active=false;};},[]);
  useEffect(()=>{let active=true;if(id)betaRead.oral(id).then(({data})=>{if(active)update(data.session);}).catch(e=>{if(active)setError(messageKey(e));});return()=>{active=false;};},[id,update]);
  useEffect(()=>{const timer=setInterval(()=>{const c=clock.current;if(c)setSeconds(Math.ceil(Math.max(0,c.seconds-(performance.now()-c.at)/1000)));},1000);return()=>clearInterval(timer);},[]);
  const live=Boolean(beta.data?.tools?.oral_session?.new_work_enabled&&!beta.expired&&!beta.error&&!beta.storageError&&!beta.data?.oral?.paid_work_held);
  const run=async work=>{if(locked.current)return;locked.current=true;setBusy(true);setError('');try{await work();}catch(e){setError(messageKey(e));}finally{locked.current=false;setBusy(false);beta.refresh();}};
  const connect=()=>run(async()=>{
    if(!navigator.locks?.request)throw Object.assign(new Error('storage'),{code:'beta_storage_unavailable'});
    // Durable per-tab resume keys require working session storage as well.
    const probe='edufusion-beta-storage-probe';try{sessionStorage.setItem(probe,'ok');if(sessionStorage.getItem(probe)!=='ok')throw new Error('storage');sessionStorage.removeItem(probe);}catch{throw Object.assign(new Error('storage'),{code:'beta_storage_unavailable'});}
    const current=(await betaRead.oral(session.id)).data.session;update(current);
    if(ended(current))return;
    if(!await voice.checkMic())return;
    const active=current.status==='ready'?(await betaOral.start(current.id)).data.session:current;
    update(active);if(active.status==='active')voice.connect(active);
  });
  return <BetaFrame title={t('bc.oral')}><p>{t('bc.oralLimit')}</p>
    <Panel title={t('bc.answers')}><button type="button" className="button-outline" disabled={busy} onClick={refresh}>{t('bc.refresh')}</button>
      <ul className="space-y-2">{history.map(s=><li key={s.id}><button type="button" className="text-secondary underline text-start" onClick={()=>{voice.stop();setParams({session:s.id});}}>{s.material_title}</button></li>)}</ul>
    </Panel>
    {!session&&!beta.data?.oral&&<Panel title={t('bc.createExam')}><form className="space-y-3" onSubmit={async e=>{e.preventDefault();const selected=materials.find(item=>item.id===source);const material=source==='text'?{kind:'text',title,text}:trial?(selected&&{kind:selected.kind,id:selected.id}):{kind:'transcript',id:beta.data.lecture_source.job_id};
      if(!material)return;
      const data=await create.execute('/oral-exam/sessions',{source:material,language},{resume:isResume(e)});const sessionId=data?.session?.id||data?.session_id;if(sessionId){if(data.session)update(data.session);setParams({session:sessionId});}}}>
      {(trial?materials.length>0:beta.data?.lecture_source?.status==='committed')&&<Field label={t('bc.materialSource')}><select className={fieldClass} value={source} onChange={e=>setSource(e.target.value)}><option value="text">{t('bc.material')}</option>{trial?materials.map(item=><option key={item.id} value={item.id}>{item.title}</option>):<option value="transcript">{t('bc.scribe')}</option>}</select></Field>}
      {trial&&source==='text'&&<MaterialUpload disabled={busy} onExtracted={m=>{setText(m.text);setTitle(m.title);}} onCleared={()=>{setText('');setTitle('');}}/>}
      {source==='text'&&<><Field label={t('bc.materialTitle')}><input className={fieldClass} required maxLength={160} value={title} onChange={e=>setTitle(e.target.value)}/></Field><Field label={t('bc.material')}><textarea className={fieldClass} dir="auto" required minLength={100} maxLength={MAX_MATERIAL_CHARS} rows={6} value={text} onChange={e=>setText(e.target.value)}/></Field></>}
      <LanguageField value={language} onChange={setLanguage}/><Submit tool="oral_session" action={create} invalid={source==='text'&&(!title.trim()||text.trim().length<100)} label={t('bc.createExam')}/>
    </form>{create.feedback}</Panel>}
    {error&&<p role="alert">{t(error)}</p>}{beta.data?.oral?.paid_work_held&&<p role="status">{t('bc.uncertainHint')}</p>}
    {session&&<Panel title={session.material_title}>
      {session.status==='ready'&&<p>{t('bc.examReady')}</p>}
      {seconds!==null&&<p>{t('bc.originalTime')}: <output>{Math.floor(seconds/60).toLocaleString(lang)}:{String(seconds%60).padStart(2,'0')}</output></p>}
      {!ended(session)&&<div className="flex flex-wrap gap-3"><button type="button" className="button-primary" disabled={busy||!live||seconds===0||Boolean(voice.errorCode)} onClick={connect}>{t(session.status==='ready'?'bc.start':'bc.resume')}</button>
        {voice.mic&&<button type="button" className="button-outline" onClick={voice.toggleMute}>{t(voice.muted?'bc.unmute':'bc.mute')}</button>}
        <button type="button" className="button-outline" disabled={busy} onClick={()=>run(async()=>{voice.stop();const {data}=await betaOral.end(session.id);update(data.session);})}>{t('bc.end')}</button></div>}
      {voice.error&&<p role="alert">{t(voice.errorCode?messageKey({code:voice.errorCode}):'bc.voiceError')}</p>}
      {voice.question&&<p className="font-semibold" dir="auto">{voice.question}</p>}{voice.remark?.text&&<p dir="auto">{voice.remark.text}</p>}
      {session.turns?.map(turn=><article key={turn.id} className="border-b border-border py-3"><h3 dir="auto">{turn.sequence}. {turn.question}</h3><p dir="auto">{turn.transcript||t('bc.noAnswer')}</p>{turn.feedback&&<p dir="auto">{turn.feedback}</p>}{turn.exchanges?.map((e,i)=><p dir="auto" key={i}>{e.transcript} {e.reply}</p>)}</article>)}
      {ended(session)&&<><button type="button" className="button-outline" disabled={busy} onClick={()=>run(async()=>{await betaOral.feedback(session.id);update((await betaRead.oral(session.id)).data.session);})}>{t('bc.feedback')}</button>
        {session.evaluation&&<div className="space-y-2"><p dir="auto">{session.evaluation.commentary?.summary||session.evaluation.summary}</p>{Number.isFinite(session.evaluation.score)&&<p>{t('bc.score',{score:session.evaluation.score,total:100})}</p>}</div>}</>}
    </Panel>}<BetaOperations feature="oral_session"/>
  </BetaFrame>;
}
