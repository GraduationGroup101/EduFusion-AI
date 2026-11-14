import {useEffect,useId,useState} from 'react';
import {useLanguage,useT} from '../../i18n';
import {betaRead,clearBetaChat,deleteBetaDocument} from '../../services/betaClient';
import {useBeta} from './BetaContext';
import {useAuth} from '../../context/AuthContext';
import {BetaFrame} from './BetaSummary';
import {Panel,Field,Counts,LanguageField,Result,Submit,isResume,fieldClass,validCounts,useBetaAction,BetaOperations,messageKey} from './BetaOperations';
export function BetaQuestionPage() {
  const t=useT(),{lang}=useLanguage();const [file,setFile]=useState(null),[counts,setCounts]=useState({mcq:3,tf:0,essay:0}),[language,setLanguage]=useState(lang),[difficulty,setDifficulty]=useState('medium');
  const action=useBetaAction('question_generator');
  const fileHintId=useId(),validFile=Boolean(file&&file.size>0&&file.size<=4*1024*1024&&/\.(pdf|docx|txt|pptx)$/i.test(file.name));
  return <BetaFrame title={t('bc.feature.document_generation')}><Panel title={t('bc.generate')}>
    <form className="space-y-4" onSubmit={async e=>{e.preventDefault();if(!validFile||!validCounts(counts))return;const body=new FormData();body.append('file',file);for(const type of ['mcq','tf','essay'])body.append('num_'+type,String(counts[type]));body.append('difficulty',difficulty);body.append('language',language);await action.execute('/question-generator/generate',body,{resume:isResume(e)});}}>
      <Field label={t('bc.file')}><input className={fieldClass} type="file" accept=".pdf,.docx,.txt,.pptx" aria-describedby={fileHintId} aria-invalid={file&&!validFile?true:undefined} required onChange={e=>setFile(e.target.files?.[0]||null)}/></Field>
      <p id={fileHintId} className="text-sm text-muted" role={file&&!validFile?'alert':undefined}>{t('bc.questionFileHint')}</p>
      <Counts value={counts} onChange={setCounts}/><LanguageField value={language} onChange={setLanguage} autoLabel="quiz.language.auto"/>
      <Field label={t('quiz.difficulty')}><select className={fieldClass} value={difficulty} onChange={e=>setDifficulty(e.target.value)}>{['easy','medium','hard'].map(value=><option key={value} value={value}>{t('quiz.difficulty.'+value)}</option>)}</select></Field>
      <Submit tool="question_generator" action={action} invalid={!validFile||!validCounts(counts)} label={t('bc.generate')}/>
    </form>{action.feedback}<Result body={action.result}/>
  </Panel><BetaOperations feature="document_generation"/></BetaFrame>;
}
export function BetaChatPage() {
  const trial=useAuth()?.user?.early_access_trial;
  const beta=useBeta(),t=useT();const [mode,setMode]=useState('general'),[question,setQuestion]=useState(''),[documents,setDocuments]=useState([]),[selected,setSelected]=useState([]),[messages,setMessages]=useState([]),[file,setFile]=useState(null),[readError,setReadError]=useState(''),[clearing,setClearing]=useState(false);
  const documentChat=!trial||beta.data?.tools?.document_chat?.new_work_enabled;
  const documentIngest=!trial||beta.data?.tools?.document_ingest?.new_work_enabled;
  const activeMode=documentChat?mode:'general';
  const slot=activeMode==='general'?'general_chat':'document_chat',action=useBetaAction(slot),ingest=useBetaAction('document_ingest');
  // A stable owned conversation handle. The backend derives the canonical
  // conversation UUID from this handle and the authenticated account.
  const conversation='private-beta';
  const readDocuments=!trial||documentChat||documentIngest||beta.operations.some(op=>op.kind==='document_ingest');
  const load=async()=>{setReadError('');try{const [history,docs]=await Promise.all([betaRead.history(conversation),readDocuments?betaRead.documents():null]);setMessages(history.data.messages||[]);setDocuments(docs?.data.documents||[]);}catch(error){setReadError(messageKey(error));}};
  const clear=async()=>{
    setClearing(true);setReadError('');
    try{await clearBetaChat(conversation);setMessages([]);action.setResult(null);}
    catch(error){setReadError(messageKey(error));}
    finally{setClearing(false);}
  };
  const remove=async id=>{
    setReadError('');
    try{await deleteBetaDocument(id);setSelected(ids=>ids.filter(value=>value!==id));action.setResult(null);await load();}
    catch(error){setReadError(messageKey(error));}
  };
  useEffect(()=>{let active=true;Promise.all([betaRead.history(conversation),readDocuments?betaRead.documents():null]).then(([history,docs])=>{if(active){setMessages(history.data.messages||[]);setDocuments(docs?.data.documents||[]);}}).catch(error=>{if(active)setReadError(messageKey(error));});return()=>{active=false;};},[readDocuments]);
  return <BetaFrame title={t('nav.chatbot')}>
    <div className="grid gap-5 lg:grid-cols-2"><Panel title={t('bc.history')}>
      <button type="button" className="button-outline" disabled={clearing} onClick={load}>{t('bc.refresh')}</button>
      {trial&&<button type="button" className="button-outline" disabled={clearing||action.busy||!messages.length} onClick={clear}>{t('chatbot.clear')}</button>}
      {readError&&<p role="alert">{t(readError)}</p>}
      {!messages.length&&<p>{t('bc.noHistory')}</p>}{messages.map((m,i)=><p key={m.id||i} dir="auto" className="whitespace-pre-wrap break-words border-b border-border pb-2">{m.content}</p>)}
      <form className="space-y-3" onSubmit={async e=>{e.preventDefault();if(clearing||!question.trim())return;const data=await action.execute('/chatbot/chat',{question:question.trim(),session_id:conversation,mode:activeMode,document_ids:activeMode==='documents'?selected:[]},{resume:isResume(e)});if(data&&!data.code){setQuestion('');await load();}}}>
        {documentChat&&<Field label={t('bc.status')}><select className={fieldClass} value={activeMode} onChange={e=>setMode(e.target.value)}><option value="general">{t('bc.general')}</option><option value="documents">{t('bc.documents')}</option></select></Field>}
        {activeMode==='documents'&&<fieldset className="space-y-2"><legend>{t('bc.chooseDoc')}</legend>
          <p>{t('chatbot.select_up_to_20_or_leave')}</p>
          {documents.map(d=><label key={d.id} className="flex items-center gap-2" dir="auto">
            <input type="checkbox" checked={selected.includes(d.id)} disabled={!selected.includes(d.id)&&selected.length>=20}
              onChange={e=>setSelected(ids=>e.target.checked?[...ids,d.id]:ids.filter(id=>id!==d.id))}/>{d.title}
          </label>)}
        </fieldset>}
        <Field label={t('bc.question')}><textarea className={fieldClass} dir="auto" value={question} maxLength={2000} required onChange={e=>setQuestion(e.target.value)}/></Field>
        <Submit tool={slot} action={action} invalid={clearing||!question.trim()} label={t('bc.send')}/>
      </form>{action.feedback}<Result body={action.result}/>
    </Panel>{(documentIngest||documents.length>0)&&<Panel title={t('bc.feature.document_ingest')}>
      <ul className="space-y-2">{documents.map(d=><li className="flex flex-wrap items-center gap-3 break-words" key={d.id}>
        <a className="text-secondary underline" href={'/api/chatbot/documents/'+encodeURIComponent(d.id)+'/content'} download>{d.title}</a>
        <button type="button" className="button-outline" disabled={action.busy||ingest.busy||clearing}
          aria-label={t('chatbot.delete',{arg1:d.title})} onClick={()=>remove(d.id)}>{t('oralExam.delete')}</button>
      </li>)}</ul>
      {documentIngest&&<form className="space-y-3" onSubmit={async e=>{e.preventDefault();if(file){await ingest.execute('/chatbot/documents?filename='+encodeURIComponent(file.name),file,{resume:isResume(e),headers:{'Content-Type':'application/octet-stream'}});await load();}}}>
        <Field label={t('bc.file')}><input type="file" className={fieldClass} required accept=".pdf,.txt,.md,.json" onChange={e=>setFile(e.target.files?.[0]||null)}/></Field>
        <p>{t('chatbot.text_pdf_txt_md_or_json')}</p>
        <Submit tool="document_ingest" action={ingest} invalid={!file||file.size>2*1024*1024} label={t('bc.upload')}/>
      </form>}
      {documentIngest&&beta.data?.lecture_source?.status==='committed'&&<button type="button" className="button-outline" disabled={ingest.busy||!beta.can('document_ingest')} onClick={async()=>{await ingest.execute('/chatbot/documents/from-lecture/'+encodeURIComponent(beta.data.lecture_source.job_id),{});await load();}}>{t('bc.import')}</button>}
      {ingest.feedback}
    </Panel>}</div><BetaOperations/>
  </BetaFrame>;
}
