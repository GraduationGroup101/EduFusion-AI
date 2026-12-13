import { interfaceErrorKey } from '../i18n/interfaceErrors';
import { useLanguage, useT } from '../i18n';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {Mic,MicOff,Clock,BookOpen,ArrowRight,RotateCcw,CheckCircle,Loader2} from 'lucide-react';
import {lectureScribeService} from '../services/api';
import PageHeader from '../components/ui/PageHeader';
import {oralExamService as api} from '../services/oralExam';
import {useOralExamVoice} from '../hooks/useOralExamVoice';
import MaterialUpload from '../components/oralExam/MaterialUpload';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import ExamReport from '../components/oralExam/ExamReport';
import '../styles/oral-exam.css';

const message = (error) => interfaceErrorKey(error, 'oralExam.errors.load');
const terminal=s=>s&&!['ready','active'].includes(s.status);
const labels = new Set(["closing","idle","connecting","connecting_audio","thinking","speaking","listening","reconnecting","error","ended"]);
const remarkLabels = new Set(["closing","transition","repeat","clarification","nudge","retry"]);
const exchangeLabels = new Set(["repeat","clarification","nudge","retry"]);
// Safe reason codes from the gateway, in student-facing words. None of these
// imply that answers were lost.
const feedbackErrors = new Set(["model_unavailable","model_auth","invalid_model_output","timeout","network"]);
const feedbackError = (code) => 'oralExam.feedbackError.' + (feedbackErrors.has(code) ? code : 'default');

function pollStatus(id,onSession,maxTicks=Infinity){
  const controller=new AbortController();
  let busy=false,ticks=0;
  const timer=setInterval(async()=>{
    if(++ticks>=maxTicks)clearInterval(timer);
    if(busy)return;
    busy=true;
    try{
      const {data}=await api.get(id,{signal:controller.signal});
      if(!controller.signal.aborted)onSession(data.session);
    }catch{/* A later tick can recover a failed status read. */}
    finally{busy=false;}
  },2000);
  return ()=>{clearInterval(timer);controller.abort();};
}

export default function OralExamPage(){
  const localize = useT();
  const { lang } = useLanguage();
  const [params,setParams]=useSearchParams();
  const [deleting,setDeleting]=useState(null);
  const [enabled,setEnabled]=useState(null),[materials,setMaterials]=useState([]),[history,setHistory]=useState([]),[selected,setSelected]=useState(''),[text,setText]=useState(''),[customTitle,setTitle]=useState(null),[selectedLanguage,setLanguage]=useState(null),[fromFile,setFromFile]=useState(false);
  const title = customTitle ?? localize('oralExam.defaultTitle');
  const language = selectedLanguage ?? lang;
  const [session,setSession]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[remaining,setRemaining]=useState(600),[warning,setWarning]=useState(''),[notice,setNotice]=useState('');
  // Feedback generation has its own explicit state so a retry is always visible:
  // idle → generating → (report appears | failed with a reason, retryable).
  const [feedback,setFeedback]=useState({state:'idle',error:''});
  // True from the moment the student ends the exam until the gateway confirms
  // it, so the live view is replaced immediately rather than after feedback.
  const [ending,setEnding]=useState(false);
  const requestKey=useRef(null),clock=useRef(null),alive=useRef(true),sessionState=useRef(null),evaluating=useRef(null);
  const update=useCallback(snapshot=>{
    if(!alive.current)return;
    const previous=sessionState.current;
    if(previous?.id===snapshot.id&&terminal(previous)&&!terminal(snapshot))return;
    // A status read can publish the report before the evaluation request returns.
    if(previous?.id===snapshot.id&&previous.evaluation_status==='ready'&&snapshot.evaluation_status!=='ready')return;
    if(snapshot.evaluation_status==='ready'&&evaluating.current===snapshot.id)evaluating.current=null;
    if(snapshot.expires_at&&snapshot.server_now){
      const at=performance.now(),candidate=Math.max(0,(new Date(snapshot.expires_at)-new Date(snapshot.server_now))/1000);
      const before=clock.current;
      const seconds=before?.id===snapshot.id&&before.expiresAt===snapshot.expires_at?Math.max(0,Math.min(candidate,before.seconds-(at-before.at)/1000)):candidate;
      clock.current={id:snapshot.id,expiresAt:snapshot.expires_at,at,seconds};setRemaining(Math.ceil(seconds));
    }
    const next=previous?.id===snapshot.id?{...previous,...snapshot}:snapshot;
    sessionState.current=next;setSession(next);
  },[]);
  const voice=useOralExamVoice(update);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{
    let cancelled=false;
    api.status().then(async({data})=>{
      if(cancelled)return;setEnabled(data.enabled);
      if(!data.enabled)return;
      const results=await Promise.allSettled([api.materials(params.get('lecture')),api.sessions()]);
      if(cancelled)return;
      if(results[0].status==='fulfilled'){
        const sources=results[0].value.data.materials;setMaterials(sources);
        const preset=sources.find(m=>(m.kind==='lecture'&&m.id===params.get('lecture'))||(m.kind==='transcript'&&m.id===params.get('transcript')));
        if(preset){
          setSelected(`${preset.kind}:${preset.id}`);
          if(['ar','en'].includes(preset.language))setLanguage(preset.language);
          setNotice(localize("oralExam.is_selected_press_prepare_exam_to", { arg1: preset.title }));
        }else if(params.get('transcript'))await loadLecture(params.get('transcript'));
        if(results[0].value.data.library_unavailable)setWarning('oralExam.libraryUnavailable');
      }else setWarning('oralExam.materialsUnavailable');
      if(results[1].status==='fulfilled')setHistory(results[1].value.data.sessions);
    }).catch(e=>{if(!cancelled)setError(message(e));});
    // A lecture opened from LectureScribe that is not in this account's list
    // (for example an administrator reviewing a student's lecture) is copied
    // in as text, so the exam can still be prepared in one click.
    async function loadLecture(jobId){
      const read=kind=>lectureScribeService.getTranscript(jobId,kind).then(({data})=>String(data||'').trim());
      try{
        const [job,content]=await Promise.all([lectureScribeService.getJob(jobId).then(({data})=>data).catch(()=>({})),read('cleaned').catch(()=>read('raw'))]);
        if(cancelled)return;
        if(content.length<100)throw new Error('Transcript too short');
        setText(content.slice(0,90000));setTitle(String(job.title||localize('lectures.transcriptTitle')).slice(0,160));
        const spoken=job.detected_language||job.language;
        if(['ar','en'].includes(spoken))setLanguage(spoken);
        setNotice(localize("oralExam.the_lecture_text_is_copied_below"));
      }catch{if(!cancelled)setWarning('oralExam.lectureUnavailable');}
    }
    return()=>{cancelled=true;};
  },[]); // Initial selection only; the session query changes during the exam.
  const sessionId=params.get('session');
  useEffect(()=>{
    if(!sessionId)return;
    let cancelled=false;
    api.get(sessionId).then(({data})=>{if(!cancelled)update(data.session);}).catch(e=>{if(!cancelled)setError(message(e));});
    return()=>{cancelled=true;};
  },[sessionId,update]);
  useEffect(()=>{
    if(session?.status!=='active')return;
    const timer=setInterval(()=>{if(clock.current)setRemaining(Math.max(0,Math.ceil(clock.current.seconds-(performance.now()-clock.current.at)/1000)));},250);
    let cancelled=false,pollTimer,controller;
    const poll=async()=>{
      controller=new AbortController();
      try{const {data}=await api.get(session.id,{signal:controller.signal});if(!cancelled)update(data.session);}
      catch{/* Socket recovery and the local clock continue through HTTP outages. */}
      finally{if(!cancelled)pollTimer=setTimeout(poll,10000);}
    };
    pollTimer=setTimeout(poll,10000);
    return()=>{cancelled=true;controller?.abort();clearInterval(timer);clearTimeout(pollTimer);};
  },[session?.id,session?.status,update]);
  useEffect(()=>{if(terminal(session)&&voice.state!=='closing')voice.stop();},[session?.status,voice.state,voice.stop]);
  // The server writes the first question while the student reads the
  // instructions; follow it so the screen can say when the examiner is ready.
  useEffect(()=>{
    if(session?.status!=='ready'||session.first_question_ready!==false)return;
    return pollStatus(session.id,update,45);
  },[session?.id,session?.status,session?.first_question_ready,update]);
  // One evaluation request at a time, whether it comes from the automatic
  // first attempt or from the Retry button. The outcome is always shown.
  const requestFeedback=useCallback(async id=>{
    if(evaluating.current===id)return;
    evaluating.current=id;setFeedback({state:'generating',error:''});
    try{
      const {data}=await api.evaluate(id);
      // A result for a session the student has since left is ignored.
      if(!alive.current||evaluating.current!==id)return;
      update(data.session);
      const outcome=data.evaluation?.status||(data.session.evaluation_status==='ready'?'ready':'failed');
      if(outcome==='failed')setFeedback({state:'failed',error:feedbackError(data.evaluation?.error||data.session.evaluation_error)});
      else setFeedback({state:outcome==='pending'?'generating':'idle',error:''});
    }catch(e){if(alive.current&&evaluating.current===id)setFeedback({state:'failed',error:message(e)});}
    finally{if(evaluating.current===id)evaluating.current=null;}
  },[update]);
  // Reset feedback state when the student opens another exam, before any
  // automatic request for the new one runs.
  useEffect(()=>{setFeedback({state:'idle',error:''});evaluating.current=null;},[session?.id]);
  useEffect(()=>{
    if(!terminal(session)||session.evaluation_status!=='pending')return;
    requestFeedback(session.id);
  },[session?.id,session?.status,session?.evaluation_status,requestFeedback]);
  useEffect(()=>{
    if(!terminal(session)||session.evaluation_status!=='pending')return;
    return pollStatus(session.id,next=>{
      update(next);
      if(next.evaluation_status!=='pending')setFeedback({state:'idle',error:''});
    });
  },[session?.id,session?.status,session?.evaluation_status,update]);
  async function run(work, fallback = 'oralExam.errors.load'){if(busy)return;setBusy(true);setError('');try{await work();}catch(e){if(alive.current)setError(interfaceErrorKey(e, fallback));}finally{if(alive.current)setBusy(false);}}
  async function deleteExam(){
    const id=deleting.id;
    await api.remove(id);
    setHistory(items=>items.filter(item=>item.id!==id));setDeleting(null);
    if(session?.id===id){voice.stop();evaluating.current=null;sessionState.current=null;setSession(null);setParams({});requestKey.current=null;}
  }
  async function prepare(){
    let source;
    if(selected){const material=materials.find(m=>`${m.kind}:${m.id}`===selected);source={kind:material.kind,id:material.id};}
    else source={kind:'text',title,text};
    const body={source,language},signature=JSON.stringify(body);
    if(requestKey.current?.signature!==signature)requestKey.current={signature,key:crypto.randomUUID()};
    const {data}=await api.create(body,requestKey.current.key);update(data.session);setParams({session:data.session.id});
  }
  async function start(){
    if(!await voice.checkMic())return;
    try{const {data}=await api.start(session.id);update(data.session);voice.connect(data.session);}catch(e){voice.stop();throw e;}
  }
  async function reconnect(){
    if(!await voice.checkMic())return;
    const {data}=await api.get(session.id);update(data.session);
    if(data.session.status==='active')voice.connect(data.session);else voice.stop();
  }
  async function end(){
    voice.stop();setEnding(true);setFeedback({state:'generating',error:''});
    try{
      const {data}=await api.end(session.id);update(data.session);
      if(data.evaluation?.status==='failed')setFeedback({state:'failed',error:feedbackError(data.evaluation.error)});
      else if(data.evaluation?.status==='ready'||data.session.evaluation_status==='ready')setFeedback({state:'idle',error:''});
    }catch(e){setFeedback({state:'idle',error:''});throw e;}
    finally{if(alive.current)setEnding(false);}
  }
  const report=session?.evaluation;
  const generating=feedback.state==='generating';

  // After an exam on a saved transcript, continue with that lecture's other tools.
  const transcriptId=session?.source?.kind==='transcript'?session.source.id:null;
  const lectureLink=tool=>`/dashboard/lecturescribe?job=${encodeURIComponent(transcriptId)}&tool=${tool}`;
  const direction=session?.language==='ar'?'rtl':'auto';
  return <div className="oral-exam-page">
    <PageHeader title={localize("oralExam.oral_exam")} description={localize("oralExam.turn_what_you_ve_learned_into")}><span className="oral-duration"><Clock size={16}/>{localize("oralExam.10_minutes_maximum")}</span></PageHeader>
    {(error||voice.error)&&<div className="oral-notice" role="alert">{error ? localize(error) : voice.error}</div>}
    {enabled===null&&!error&&<p role="status">{localize("oralExam.loading_your_exam_workspace")}</p>}
    {enabled===false&&<section className="oral-panel"><h2>{localize("oralExam.oral_exam_is_being_prepared")}</h2><p>{localize("oralExam.your_other_learning_tools_are_available")}</p><Link to="/dashboard/lecturescribe">{localize("oralExam.open_lecturescribe")}</Link></section>}
    {enabled&&!session&&<>
      <section className="oral-panel oral-setup"><div><span className="oral-eyebrow">{localize("oralExam.01_your_material")}</span><h2>{localize("oralExam.what_would_you_like_to_explore")}</h2><p>{localize("oralExam.choose_a_completed_lecture_or_bring")}</p>{notice&&<p className="oral-hint" role="status"><CheckCircle size={15}/> {notice}</p>}{warning&&<p role="status">{localize(warning)}</p>}
        <label>{localize("oralExam.saved_lecture")}<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">{localize("oralExam.use_my_own_text")}</option>{materials.map(m=><option key={`${m.kind}:${m.id}`} value={`${m.kind}:${m.id}`}>{m.title}</option>)}</select></label>
        {!selected&&<><MaterialUpload disabled={busy} onExtracted={m=>{setText(m.text);setTitle(m.title);setFromFile(true);}} onCleared={()=>{setText('');setTitle(null);setFromFile(false);}}/><label>{localize("oralExam.material_title")}<input dir="auto" value={title} maxLength={160} onChange={e=>setTitle(e.target.value)}/></label><label>{fromFile?localize("oralExam.extracted_material_the_exam_uses_exactly"):localize("oralExam.or_paste_your_study_material")}<textarea dir="auto" rows={fromFile?12:7} value={text} maxLength={90000} onChange={e=>setText(e.target.value)} placeholder={localize("oralExam.paste_at_least_100_characters_of")}/></label><p className="oral-hint oral-count">{text.trim().length.toLocaleString(lang)} {localize("oralExam.90_000_characters")}{text.trim().length<100?localize("oralExam.at_least_100_needed"):''}</p></>}
        <label>{localize("oralExam.exam_language")}<select value={language} onChange={e=>setLanguage(e.target.value)}><option value="en">{localize("lectureScribe.english")}</option><option value="ar">العربية</option></select></label>
        <button className="button-primary" disabled={busy||(!selected&&text.trim().length<100)} onClick={()=>run(prepare)}>{localize("oralExam.prepare_exam")} <ArrowRight size={17}/></button>
      </div><aside className="oral-guide"><BookOpen size={32}/><h3>{localize("oralExam.a_conversation_about_understanding")}</h3><p>{localize("oralExam.one_question_at_a_time_follow")}</p><ol><li>{localize("oralExam.choose_material_you_ve_studied")}</li><li>{localize("oralExam.check_your_microphone")}</li><li>{localize("oralExam.speak_naturally_and_review_your_feedback")}</li></ol><p className="oral-hint">{localize("oralExam.your_voice_is_sent_to_a")}</p></aside></section>
      {history.length>0&&<section className="oral-panel"><h2>{localize("oralExam.your_recent_exams")}</h2><div className="oral-history">{history.map(s=><div className="oral-history-row" key={s.id}><button onClick={()=>setParams({session:s.id})}><bdi>{s.material_title}</bdi><span>{localize('oralExam.history.' + (['ready', 'active', 'timed_out', 'completed', 'ended'].includes(s.status) ? s.status : 'unknown'))} <ArrowRight size={16}/></span></button>{s.status!=='active'&&<button className="oral-delete" aria-label={localize("chatbot.delete", { arg1: s.material_title })} disabled={busy} onClick={()=>setDeleting(s)}>{localize("oralExam.delete")}</button>}</div>)}</div></section>}
    </>}
    {session?.status==='ready'&&<section className="oral-panel oral-ready"><span className="oral-eyebrow">{localize("oralExam.02_before_you_begin")}</span><h2>{session.material_title}</h2><p>{localize("oralExam.find_a_quiet_spot_your_examiner")}</p><div className="oral-ready-facts"><span><Clock/>{localize("oralExam.up_to_10_minutes")}</span><span>{voice.mic?<CheckCircle/>:<Mic/>}{voice.mic?localize("oralExam.microphone_ready"):localize("oralExam.microphone_not_checked")}</span>{session.first_question_ready===true&&<span role="status"><CheckCircle/>{localize("oralExam.first_question_ready")}</span>}{session.first_question_ready===false&&<span role="status"><Loader2 className="animate-spin"/>{localize("oralExam.preparing_your_first_question")}</span>}</div><p>{localize("oralExam.the_timer_starts_when_you_start")}</p><div className="oral-actions"><button className="btn-secondary" onClick={()=>run(voice.checkMic)} disabled={busy}>{localize("oralExam.check_microphone")}</button><button className="button-primary" onClick={()=>run(start)} disabled={busy}>{localize("oralExam.start_oral_exam")} <ArrowRight size={17}/></button></div></section>}
    {voice.state==='closing'&&<section className="oral-panel" role="status" dir={direction}><h2>{localize("oralExam.closing_the_exam")}</h2><p>{voice.remark?.text}</p></section>}
    {session?.status==='active'&&!ending&&voice.state!=='closing'&&<section className="oral-panel oral-live"><div className="oral-live-top"><span>{session.material_title}</span><span dir="ltr" className={`oral-timer ${remaining<=60?'is-ending':''}`} aria-label={localize("oralExam.time_remaining")}><Clock size={17}/>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</span></div><div className={`oral-orb ${voice.state==='speaking'||voice.state==='listening'?'is-active':''}`}><Mic size={38}/></div><p className="oral-eyebrow" role="status">{localize('oralExam.voice.' + (labels.has(voice.state) ? voice.state : 'idle'))}</p>{voice.remark&&<p className="oral-remark" dir={direction} role="status" aria-label={localize('oralExam.remark.' + (remarkLabels.has(voice.remark.kind) ? voice.remark.kind : 'transition'))}><span className="oral-remark-kind">{localize('oralExam.remark.' + (remarkLabels.has(voice.remark.kind) ? voice.remark.kind : 'transition'))}</span>{voice.remark.text}</p>}<h2 dir={direction}>{voice.question||session.turns?.at(-1)?.question||localize("oralExam.your_examiner_is_getting_ready")}</h2><>{voice.audioUnavailable&&<p className="oral-hint" role="status">{localize("oralExam.audio_is_temporarily_unavailable_you_can")}</p>}</><p className="oral-hint">{voice.muted?localize("oralExam.microphone_muted"):voice.state==='listening'?localize("oralExam.pause_briefly_when_you_finish_your"):localize("oralExam.listen_to_the_question_before_answering")}</p><div className="oral-actions"><button className="btn-secondary" onClick={voice.toggleMute} disabled={!voice.mic}>{voice.muted?<MicOff size={18}/>:<Mic size={18}/>} {voice.muted?localize("oralExam.unmute"):localize("oralExam.mute")}</button>{['idle','error'].includes(voice.state)&&<button className="button-primary" onClick={()=>run(reconnect)} disabled={busy}><RotateCcw size={17}/>{localize("oralExam.reconnect")}</button>}<button className="btn-secondary" onClick={()=>run(end)} disabled={busy}>{localize("oralExam.end_exam")}</button></div></section>}
    {(terminal(session)||ending)&&<section className="oral-panel oral-results"><span className="oral-eyebrow">{localize("oralExam.your_exam_review")}</span><h2>{session.material_title}</h2><p>{session.status==='timed_out'?localize("oralExam.your_ten_minute_exam_has_ended"):localize("oralExam.your_exam_has_ended")}</p><p dir={direction}>{session.closing_message}</p><ExamReport report={report} status={session.evaluation_status} generating={generating} errorKey={feedback.state==='failed'?feedback.error:session.evaluation_status==='failed'?feedbackError(session.evaluation_error):''} onRetry={()=>requestFeedback(session.id)}/>{transcriptId&&<nav className="oral-actions" aria-label={localize("oralExam.continue_with_this_lecture")}><Link className="btn-secondary" to={lectureLink('chat')}>{localize("oralExam.ask_this_lecture_about_weak_topics")}</Link><Link className="btn-secondary" to={lectureLink('quiz')}>{localize("oralExam.practice_questions_on_this_lecture")}</Link></nav>}
      <details><summary>{localize("oralExam.review_questions_and_answers")}</summary>{session.turns?.map(t=><article key={t.id}><h3 dir={direction}>{t.sequence}. {t.question}</h3>{t.exchanges?.map((e,i)=><p key={i} className="oral-exchange" dir={direction}><span className="oral-remark-kind">{localize(exchangeLabels.has(e.kind) ? 'oralExam.exchange.' + e.kind : 'oralExam.examiner')}</span>{e.transcript?<q>{e.transcript}</q>:null} <span className="oral-hint">{localize("oralExam.examiner_2")} {e.reply}</span></p>)}<p dir={direction}>{t.transcript||localize("oralExam.no_completed_answer_recorded")}</p>{t.feedback&&<p className="oral-hint">{t.feedback}</p>}</article>)}</details></section>}
    <ConfirmDialog open={Boolean(deleting)} title={localize("oralExam.delete_this_exam")} description={localize("oralExam.this_permanently_deletes_the_exam_its")} confirmLabel={localize("oralExam.delete_exam")} busy={busy} onCancel={()=>{if(!busy)setDeleting(null);}} onConfirm={()=>run(deleteExam, "oralExam.errors.delete")}/>
    {session&&session.status!=='active'&&<button className="oral-back" disabled={busy} onClick={()=>setDeleting(session)}>{localize("oralExam.delete_exam")}</button>}
    {session&&session.status!=='active'&&<button className="oral-back" onClick={()=>{voice.stop();sessionState.current=null;setSession(null);setParams({});requestKey.current=null;setError('');api.sessions().then(({data})=>setHistory(data.sessions)).catch(e=>setError(message(e)));}}>{localize("oralExam.choose_material_for_another_exam")}</button>}
  </div>;
}
