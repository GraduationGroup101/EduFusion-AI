import { interfaceErrorKey } from '../../i18n/interfaceErrors';
import { useT } from '../../i18n';
import {useEffect,useRef,useState} from 'react';
import {FileText,UploadCloud,X,AlertTriangle,CheckCircle} from 'lucide-react';
import {oralExamService as api} from '../../services/oralExam';

// Must match the server limits in backend/src/oralExam/ingest.
export const MAX_UPLOAD_BYTES=4*1024*1024;
export const MAX_MATERIAL_CHARS=90000;
// The examiner reads up to 24 evenly spaced ~1,400-character passages.
const SAMPLED_AFTER=24*1400;
const ACCEPT='.pdf,.doc,.docx,.pptx,.txt,.md,.markdown,application/msword,application/pdf,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation';

export const formatSize=bytes=>bytes<1024?`${bytes} B`:bytes<1024*1024?`${Math.round(bytes/1024)} KB`:`${(bytes/1024/1024).toFixed(1)} MB`;
const count=n=>n.toLocaleString('en-US');
const unitLabel=units=>units?`${units.count} ${units.kind}${units.count===1?'':'s'}`:null;
const errorText = (error) => error.code === 'ECONNABORTED' ? 'oralExam.errors.uploadTimeout' : interfaceErrorKey(error, error.response?.status === 415 ? 'oralExam.errors.image' : 'oralExam.errors.file');

export default function MaterialUpload({onExtracted,onCleared,disabled}){
  const localize = useT();
  const [file,setFile]=useState(null),[phase,setPhase]=useState('idle'),[progress,setProgress]=useState(0),[error,setError]=useState(''),[material,setMaterial]=useState(null),[dragging,setDragging]=useState(false);
  const input=useRef(null),abort=useRef(null);
  useEffect(()=>()=>{abort.current?.abort();abort.current=null;},[]);
  const busy=phase==='uploading'||phase==='extracting';
  async function choose(next){
    if(!next||busy)return;
    setFile({name:next.name,size:next.size});setError('');setMaterial(null);setProgress(0);
    if(next.size>MAX_UPLOAD_BYTES){setPhase('error');setError(localize("materialUpload.this_file_is_the_limit_is", { arg1: formatSize(next.size) }));return;}
    if(!next.size){setPhase('error');setError("materialUpload.this_file_is_empty");return;}
    const controller=new AbortController();abort.current=controller;setPhase('uploading');
    try{
      const {data}=await api.extract(next,{signal:controller.signal,onUploadProgress:e=>{
        if(controller.signal.aborted||abort.current!==controller)return;
        if(e.total)setProgress(Math.round(e.loaded/e.total*100));
        if(!e.total||e.loaded>=e.total)setPhase('extracting');
      }});
      if(controller.signal.aborted||abort.current!==controller)return;
      setMaterial(data.material);setPhase('done');onExtracted(data.material);
    }catch(e){
      if(abort.current!==controller)return;
      if(controller.signal.aborted){setPhase('idle');setFile(null);return;}
      setPhase('error');setError(errorText(e));
    }finally{if(abort.current===controller){abort.current=null;if(input.current)input.current.value='';}}
  }
  function clear(){abort.current?.abort();abort.current=null;setFile(null);setMaterial(null);setError('');setPhase('idle');if(input.current)input.current.value='';if(material)onCleared();}
  const drop=e=>{e.preventDefault();setDragging(false);if(!disabled)choose(e.dataTransfer.files?.[0]);};
  const cut=material?.truncation;
  return <div className="oral-upload">
    <span className="oral-upload-label" id="oral-upload-label">{localize("materialUpload.upload_study_material")}</span>
    <p className="oral-hint" id="oral-upload-formats">{localize("materialUpload.pdf_word_doc_or_docx_powerpoint")}</p>
    {!file&&<label className={`oral-dropzone ${dragging?'is-dragging':''}`} onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={drop}>
      <UploadCloud size={28} aria-hidden="true"/>
      <span><strong>{localize("materialUpload.choose_a_file")}</strong> {localize("materialUpload.or_drag_it_here")}</span>
      <input ref={input} className="oral-visually-hidden" type="file" accept={ACCEPT} disabled={disabled} aria-labelledby="oral-upload-label" aria-describedby="oral-upload-formats" onChange={e=>choose(e.target.files?.[0])}/>
    </label>}
    {file&&<div className={`oral-file ${phase==='error'?'is-error':''}`} aria-live="polite">
      <div className="oral-file-row">
        <FileText size={22} aria-hidden="true"/>
        <div className="oral-file-name"><strong dir="auto">{file.name}</strong><span className="oral-hint">{formatSize(file.size)}{material&&` · ${material.format_label}${unitLabel(material.units)?` · ${unitLabel(material.units)}`:''}`}</span></div>
        {busy
          ?<button type="button" className="btn-secondary" onClick={clear}>{localize("visualNotesSection.cancel")}</button>
          :<button type="button" className="oral-file-remove" onClick={clear} aria-label={localize("chatbot.remove", { arg1: file.name })}><X size={18}/></button>}
      </div>
      {phase==='uploading'&&<div role="status"><progress value={progress} max="100" aria-label={localize("materialUpload.upload_progress")}/> <span className="oral-hint">{localize("materialUpload.uploading")} {progress}%</span></div>}
      {phase==='extracting'&&<div role="status"><progress aria-label={localize("materialUpload.reading_document")}/> <span className="oral-hint">{localize("materialUpload.reading_the_document_and_extracting_its")}</span></div>}
      {phase==='error'&&<p className="oral-file-error" role="alert"><AlertTriangle size={16} aria-hidden="true"/> {localize(error)}</p>}
      {phase==='done'&&material&&<div className="oral-file-summary">
        <p><CheckCircle size={16} aria-hidden="true"/> {localize("materialUpload.extracted")} {count(material.characters)} {localize("materialUpload.characters_the_text_below_is_exactly")}</p>
        {cut&&<p className="oral-file-warning" role="status"><AlertTriangle size={16} aria-hidden="true"/> {localize("materialUpload.this_document_is_longer_than_the")} {count(MAX_MATERIAL_CHARS)}{localize("materialUpload.character_exam_limit")} {cut.kept_units?localize("materialUpload.only_s_of_are_included", { arg1: localize("materialUpload.units." + cut.kept_units.kind), arg2: cut.kept_units.from, arg3: cut.kept_units.to, arg4: cut.kept_units.of }):localize("materialUpload.only_the_first_of_characters_are", { arg1: count(cut.kept_characters), arg2: count(cut.original_characters) })}{localize("materialUpload.upload_the_remaining_part_separately_to")}</p>}
        {material.characters>SAMPLED_AFTER&&<p className="oral-hint">{localize("materialUpload.long_material_questions_are_drawn_from")}</p>}
      </div>}
      {!busy&&<button type="button" className="oral-file-change" onClick={()=>{clear();setTimeout(()=>input.current?.click());}}>{phase==='error'?localize("materialUpload.choose_another_file"):localize("materialUpload.change_file")}</button>}
    </div>}
  </div>;
}
