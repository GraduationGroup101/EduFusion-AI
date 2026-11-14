import {useEffect,useState} from 'react';
import {useT,useLanguage} from '../../i18n';
import {betaRead,betaAttempt} from '../../services/betaClient';
import {useBeta} from './BetaContext';
import {useAuth} from '../../context/AuthContext';
import {BetaFrame} from './BetaSummary';
import TranscriptView from '../lectures/TranscriptView';
import {Panel,Field,Counts,LanguageField,Result,Submit,isResume,fieldClass,validCounts,useBetaAction,BetaOperations,messageKey} from './BetaOperations';
function VideoForm({visual=false}) {
  const t=useT(),{lang}=useLanguage();const [url,setUrl]=useState(''),[language,setLanguage]=useState(lang),[mode,setMode]=useState('formatted');
  const tool=visual?'visual_source':'lecture_source',action=useBetaAction(tool);
  return <Panel title={t(visual?'bc.visual':'bc.scribe')}><p>{t(visual?'bc.visualLimit':'bc.scribeLimit')}</p>
    <form className="space-y-3" onSubmit={e=>{e.preventDefault();action.execute(visual?'/lecture-scribe/visual/requests':'/lecture-scribe/jobs',
      {youtube_url:url.trim(),language,...(visual?{}:{clean:mode==='formatted',skip_audio_cache:false,use_cached_outputs:true})},{resume:isResume(e)});}}>
      <Field label={t('bc.youtube')}><input className={fieldClass} type="url" dir="ltr" required value={url} onChange={e=>setUrl(e.target.value)}/></Field><LanguageField value={language} onChange={setLanguage} autoLabel="lectureScribe.detect_automatically"/>
      {!visual&&<Field label={t('lectureScribe.processing_mode')}><select className={fieldClass} value={mode} onChange={e=>setMode(e.target.value)}>
        <option value="formatted">{t('lectureScribe.modeFormatted')}</option><option value="fast">{t('lectureScribe.modeFast')}</option>
      </select></Field>}
      <Submit tool={tool} action={action} invalid={!url.trim()} label={t('bc.process')}/>
    </form>{action.feedback}<Result body={action.result}/>
  </Panel>;
}
function LectureTools({jobId, quizOnly=false}) {
  const t=useT(),{lang}=useLanguage();const [question,setQuestion]=useState(''),[counts,setCounts]=useState({mcq:3,tf:0,essay:0}),[history,setHistory]=useState([]),[quizzes,setQuizzes]=useState([]),[language,setLanguage]=useState(lang),[error,setError]=useState('');
  const chat=useBetaAction('lecture_chat'),quiz=useBetaAction('lecture_quiz');
  const load=async()=>{setError('');try{const [a,b]=await Promise.all([quizOnly?null:betaRead.lectureHistory(jobId),betaRead.quizzes(jobId)]);setHistory(a?.data.messages||[]);setQuizzes(b.data.quizzes||[]);}catch(e){setError(messageKey(e));}};
  useEffect(()=>{let active=true;Promise.all([quizOnly?null:betaRead.lectureHistory(jobId),betaRead.quizzes(jobId)]).then(([a,b])=>{if(active){setHistory(a?.data.messages||[]);setQuizzes(b.data.quizzes||[]);}}).catch(e=>{if(active)setError(messageKey(e));});return()=>{active=false;};},[jobId,quizOnly]);
  return <>{!quizOnly&&<Panel title={t('bc.lectureChat')}><p>{t('bc.shared')}</p><button type="button" className="button-outline" onClick={load}>{t('bc.refresh')}</button>
    {error&&<p role="alert">{t(error)}</p>}{history.map((m,i)=><p dir="auto" className="whitespace-pre-wrap break-words" key={m.id||i}>{m.content}</p>)}
    <form className="space-y-3" onSubmit={async e=>{e.preventDefault();const data=await chat.execute('/lecture-scribe/jobs/'+jobId+'/chat',{question:question.trim()},{resume:isResume(e)});if(data&&!data.code){setQuestion('');await load();}}}>
      <Field label={t('bc.question')}><textarea className={fieldClass} dir="auto" required maxLength={2000} value={question} onChange={e=>setQuestion(e.target.value)}/></Field>
      <Submit tool="lecture_chat" action={chat} invalid={!question.trim()} label={t('bc.send')}/>
    </form>{chat.feedback}<Result body={chat.result}/></Panel>}
    <Panel title={t('bc.lectureQuiz')}><form className="space-y-3" onSubmit={async e=>{e.preventDefault();if(validCounts(counts)){await quiz.execute('/lecture-scribe/jobs/'+jobId+'/quizzes',{num_mcq:counts.mcq,num_tf:counts.tf,num_essay:counts.essay,language},{resume:isResume(e)});await load();}}}>
      <Counts value={counts} onChange={setCounts}/><LanguageField value={language} onChange={setLanguage}/><Submit tool="lecture_quiz" action={quiz} invalid={!validCounts(counts)} label={t('bc.generate')}/>
    </form>{quizOnly&&error&&<p role="alert">{t(error)}</p>}{quiz.feedback}{quizzes.map(q=><Result key={q.id} body={{quiz:q}}/>)}</Panel></>;
}
export function StudyFeedback({attempt}) {
  const t=useT();const valid=Number.isFinite(attempt.score)&&Number.isFinite(attempt.total);
  return <details className="rounded-xl border border-border p-3"><summary className="cursor-pointer">{valid?t('bc.score',{score:attempt.score,total:attempt.total}):t('bc.unavailable')}</summary>
    {(attempt.feedback||[]).map((row,i)=><article key={row.id||i} className="border-t border-border py-3 space-y-2" dir="auto">
      <p>{row.prompt}</p><p>{row.explanation}</p>
      {typeof row.answer==='string'&&<p className="whitespace-pre-wrap">{row.answer}</p>}
      {row.type==='mcq'&&Number.isInteger(row.answer)&&typeof row.choices?.[row.answer]==='string'&&<p>{row.choices[row.answer]}</p>}
      {row.type==='tf'&&typeof row.answer==='boolean'&&<p>{t('quiz.practice.'+String(row.answer))}</p>}
      {Array.isArray(row.rubric)&&<ul className="list-disc list-inside">{row.rubric.filter(item=>typeof item==='string').map((item,index)=><li key={index}>{item}</li>)}</ul>}
    </article>)}
  </details>;
}
function StudyQuiz({quiz}) {
  const t=useT();const [answers,setAnswers]=useState({}),[attempt,setAttempt]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  return <form className="space-y-4" onSubmit={async e=>{e.preventDefault();if(busy)return;setBusy(true);setError('');try{const {data}=await betaAttempt(quiz.id,answers);setAttempt(data.attempt);}catch(e){setError(messageKey(e));}finally{setBusy(false);}}}>
    {quiz.questions.map((q,index)=><fieldset className="rounded-xl border border-border p-3" key={q.id}><legend dir="auto">{index+1}. {q.prompt}</legend>
      {q.type==='essay'?<textarea className={fieldClass} aria-label={t('quiz.practice.answerLabel',{n:index+1})} dir="auto" maxLength={4000} value={answers[q.id]||''} onChange={e=>setAnswers({...answers,[q.id]:e.target.value})}/>:
        (q.type==='tf'?[true,false]:q.choices.map((_c,i)=>i)).map(value=><label className="flex items-center gap-2 p-2" key={String(value)}><input type="radio" required name={quiz.id+q.id} checked={answers[q.id]===value} onChange={()=>setAnswers({...answers,[q.id]:value})}/><span dir="auto">{q.type==='tf'?t('quiz.practice.'+String(value)):q.choices[value]}</span></label>)}
    </fieldset>)}
    <button className="button-outline" disabled={busy}>{t('bc.submitAnswers')}</button>{error&&<p role="alert">{t(error)}</p>}
    {attempt&&<StudyFeedback attempt={attempt}/>}
  </form>;
}
function StudyPanel({jobId}) {
  const beta=useBeta(),t=useT();const id=beta.data?.study?.id;
  const prepare=useBetaAction('study_prepare'),chat=useBetaAction('study_chat'),generate=useBetaAction('study_quiz');
  const [content,setContent]=useState(null),[messages,setMessages]=useState([]),[quizzes,setQuizzes]=useState([]),[question,setQuestion]=useState(''),[counts,setCounts]=useState({mcq:3,tf:0,essay:0}),[quiz,setQuiz]=useState(null),[attempts,setAttempts]=useState([]),[error,setError]=useState('');
  const load=async()=>{if(!id)return;setError('');try{const [a,b,c,d]=await Promise.all([betaRead.studyLecture(id),betaRead.studyMessages(id),betaRead.studyQuizzes(id),betaRead.studyAttempts(id)]);setContent(a.data.lecture);setMessages(b.data.messages||[]);setQuizzes(c.data.quizzes||[]);setAttempts(d.data.attempts||[]);}catch(e){setError(messageKey(e));}};
  useEffect(()=>{let active=true;if(id)Promise.all([betaRead.studyLecture(id),betaRead.studyMessages(id),betaRead.studyQuizzes(id),betaRead.studyAttempts(id)]).then(([a,b,c,d])=>{if(active){setContent(a.data.lecture);setMessages(b.data.messages||[]);setQuizzes(c.data.quizzes||[]);setAttempts(d.data.attempts||[]);}}).catch(e=>{if(active)setError(messageKey(e));});return()=>{active=false;};},[id]);
  return <Panel title={t('bc.study')}><p>{t('bc.studyHint')}</p><p>{t('bc.shared')}</p>
    {!id&&<button type="button" className="button-primary" disabled={prepare.busy||!beta.can('study_prepare')} onClick={()=>prepare.execute('/lecture-study/import',{job_id:jobId})}>{t('bc.studyImport')}</button>}
    {prepare.feedback}{id&&<button type="button" className="button-outline" onClick={load}>{t('bc.refresh')}</button>}{error&&<p role="alert">{t(error)}</p>}
    {content&&<><h3 className="font-semibold" dir="auto">{content.title}</h3><p dir="auto" className="whitespace-pre-wrap">{content.summary}</p>
      {content.status!=='ready'&&<p role="status">{t(content.status==='failed'?'bc.uncertainHint':'bc.pendingHint')}</p>}
      {messages.map(m=><article key={m.id} className="border-b border-border py-2"><p dir="auto">{m.question}</p><p dir="auto">{m.answer}</p></article>)}
      <form className="space-y-3" onSubmit={async e=>{e.preventDefault();const result=await chat.execute('/lecture-study/lectures/'+id+'/messages',{question:question.trim()},{resume:isResume(e)});if(result){setQuestion('');await load();}}}>
        <Field label={t('bc.question')}><textarea className={fieldClass} dir="auto" maxLength={2000} required value={question} onChange={e=>setQuestion(e.target.value)}/></Field><Submit tool="study_chat" action={chat} invalid={!question.trim()||content.status!=='ready'} label={t('bc.send')}/>
      </form>{chat.feedback}
      <form className="space-y-3" onSubmit={async e=>{e.preventDefault();if(validCounts(counts)){await generate.execute('/lecture-study/lectures/'+id+'/quizzes',counts,{resume:isResume(e)});await load();}}}>
        <Counts value={counts} onChange={setCounts}/><Submit tool="study_quiz" action={generate} invalid={!validCounts(counts)||content.status!=='ready'} label={t('bc.generate')}/>
      </form>{generate.feedback}
      <div className="flex flex-wrap gap-3">{quizzes.map(q=><button type="button" className="button-outline" key={q.id} onClick={async()=>{try{setQuiz((await betaRead.studyQuiz(q.id)).data.quiz);}catch(e){setError(messageKey(e));}}}>{t('bc.lectureQuiz')}</button>)}</div>
      {quiz&&<StudyQuiz key={quiz.id} quiz={quiz}/>}{attempts.map(a=><StudyFeedback key={a.id} attempt={a}/>)}
    </>}
  </Panel>;
}
export default function BetaLecturePage() {
  const beta=useBeta(),t=useT();const [transcript,setTranscript]=useState(null),[error,setError]=useState('');
  const trial=useAuth()?.user?.early_access_trial;
  const source=beta.data?.lecture_source,jobId=source?.status==='committed'?source.job_id:null;
  const loadTranscript=async()=>{
    setError('');setTranscript(null);
    const [cleaned,raw]=await Promise.allSettled([betaRead.transcript(jobId,'cleaned'),betaRead.transcript(jobId,'raw')]);
    if(cleaned.status==='rejected'&&raw.status==='rejected'){setError(messageKey(cleaned.reason));return;}
    setTranscript({jobId,cleaned:cleaned.value?.data,raw:raw.value?.data});
  };
  const tools=beta.data?.tools;
  const visual=!trial||tools?.visual_source?.new_work_enabled;
  const lectureQuiz=!trial||tools?.lecture_quiz?.new_work_enabled||beta.operations.some(op=>op.kind==='lecture_quiz');
  const lectureChat=!trial||tools?.lecture_chat?.new_work_enabled||beta.operations.some(op=>op.kind==='lecture_message');
  const study=!trial||tools?.study_prepare?.new_work_enabled||beta.data?.study;
  return <BetaFrame title={t('bc.scribe')}><div className={visual ? 'grid gap-5 lg:grid-cols-2' : undefined}><VideoForm/>{visual&&<VideoForm visual/>}</div>
    {jobId?<><Panel title={t('bc.transcript')}><button type="button" className="button-outline" onClick={loadTranscript}>{t('bc.transcript')}</button>{error&&<p role="alert">{t(error)}</p>}{transcript?.jobId===jobId&&<TranscriptView {...transcript}/>}</Panel>{(lectureQuiz||lectureChat)&&<LectureTools key={jobId} jobId={jobId} quizOnly={!lectureChat}/>} {study&&<StudyPanel jobId={jobId}/>}</>:<p>{t('bc.noSource')}</p>}
    <BetaOperations/>
  </BetaFrame>;
}
