import { interfaceErrorKey } from '../../i18n/interfaceErrors';
import { useT } from '../../i18n';
import { translate } from '../../i18n/resources';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ListChecks, MessageSquare, RefreshCw, Trash2, Users } from 'lucide-react';
import LectureWorkspace from './LectureWorkspace';
import AdminLectureViewer from './AdminLectureViewer';
import { ownerName } from './AdminLectureSaves';
import ConfirmDialog from '../ui/ConfirmDialog';
import {useAuth} from '../../context/AuthContext';
import { lectureStudyService as service } from '../../services/lectureStudy';
import { studentService } from '../../services/api';
const button='inline-flex items-center gap-2 border border-border px-3 py-2 text-sm hover:border-accent disabled:opacity-40';
// New lectures go to the study queue only while a worker can prepare them; otherwise
// the page transcribes directly (LectureScribe) and the library can import it later.
const available=(status)=>Boolean(status?.enabled&&status?.worker_online);
const memberName=(member)=>member.type==='student'&&member.name?`${member.name} (#${member.id})`:ownerName(member);
/** "Saved by Amal (#800), Badr (#801) +3" for an administrator's lecture card.
 *  Members who removed the lecture (`removed_at`) are kept by the API for the record
 *  but are not counted or named as current savers. */
export const savedBy=(lecture, t = (key, vars) => translate("en", key, vars))=>{
  const members=(lecture.members||[]).filter(member=>!member.removed_at),shown=members.slice(0,3).map(memberName);
  const more=Math.max(0,(lecture.member_count??members.length)-shown.length);
  if (shown.length) return t('lectures.library.saved', { names: shown.join(', '), more: more ? ' +' + more : '' });
  if (more) return t(more === 1 ? 'lectures.library.savedOne' : 'lectures.library.savedMany', { count: more });
  return t('lectures.library.none');
};

export function LectureCourseSelect({enabled,value,onChange}) {
  const localize = useT();
  const [courses,setCourses]=useState([]);
  const role=useAuth()?.user?.role;
  useEffect(() => {
    if (!enabled || role!=='student') return;
    const controller=new AbortController();
    studentService.getPredictionData({signal:controller.signal}).then(({data}) => {
      if (!controller.signal.aborted) setCourses(data.enrollments||[]);
    }).catch(() => {});
    return () => controller.abort();
  },[enabled,role]);
  if (!enabled || !courses.length) return null;
  return <label className="block text-sm font-semibold">{localize("lectureLibrary.course_for_study_recommendations")}
    <select className="block mt-2 border border-border p-2" value={value||''} onChange={(event) => onChange(event.target.value?Number(event.target.value):null)}>
      <option value="">{localize("lectureLibrary.personal_lecture")}</option>{courses.map((course) => <option key={course.enrollment_id} value={course.enrollment_id}>{course.code_module} · {course.code_presentation}</option>)}
    </select>
  </label>;
}

export default function LectureLibrary({focusLecture,onAvailabilityChange}) {
  const localize = useT();
  const {user}=useAuth();
  const isAdmin=user?.role==='admin';
  const [scope,setScope]=useState(isAdmin?'all':'mine');
  const global=isAdmin&&scope==='all';
  const [status,setStatus]=useState(null);
  const [lectures,setLectures]=useState([]);
  const [offset,setOffset]=useState(0);
  const [opened,setOpened]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [removing,setRemoving]=useState(null);
  const [removeBusy,setRemoveBusy]=useState(false);
  const close=useCallback(() => setOpened(null),[]);
  const load=useCallback(async () => {
    setBusy(true);
    try {
      const {data}=await service.status();setStatus(data);onAvailabilityChange?.(available(data));
      if (data.enabled) {const result=await (global?service.adminList(offset):service.list(offset));setLectures(result.data.lectures);}
      setError('');
    } catch(error) {setError(interfaceErrorKey(error, "lectureLibrary.saved_lecture_tools_are_temporarily_unavailable"));}
    finally {setBusy(false);}
  },[offset,onAvailabilityChange,global]);
  useEffect(() => {
    let alive=true;
    const initialize=async () => {
      try {
        const {data}=await service.status();
        if (!alive) return;
        setStatus(data);onAvailabilityChange?.(available(data));
        if (data.enabled) {
          const response=await (global?service.adminList(offset):service.list(offset));
          if (alive) {setLectures(response.data.lectures);setError('');}
        }
      } catch(error) {if(alive)setError(interfaceErrorKey(error, "lectureLibrary.saved_lecture_tools_are_temporarily_unavailable"));}
    };
    initialize();
    const timer=setInterval(() => {if(!document.hidden&&alive)initialize();},15000);
    return () => {alive=false;clearInterval(timer);};
  },[offset,onAvailabilityChange,global]);
  // A lecture the page asks to show is opened once: paging, changing scope or
  // closing the drawer must not reopen it.
  const loadLatest=useRef(load);
  loadLatest.current=load;
  const focused=useRef(null);
  useEffect(() => {
    if (!focusLecture?.id || focused.current===focusLecture) return;
    focused.current=focusLecture;
    setOpened(focusLecture);
    if(global)setScope('mine');else loadLatest.current();
  },[focusLecture,global]);
  const remove=async () => {
    if(!removing)return;
    setRemoveBusy(true);
    try {await service.remove(removing.id);setRemoving(null);if(opened?.id===removing.id)setOpened(null);await load();}
    catch(error){setRemoving(null);setError(interfaceErrorKey(error, "lectureLibrary.unable_to_remove_lecture"));}
    finally{setRemoveBusy(false);}
  };
  if(!error&&!status?.enabled)return null;
  return <section className="glass glow-border p-5 space-y-4" aria-label={localize("lectureLibrary.saved_lecture_library")}>
    <header className="flex items-center justify-between gap-3">
      <div><h2 className="font-display text-xl font-semibold">{global?localize("lectureLibrary.all_saved_lectures"):localize("lectureLibrary.your_saved_lectures")}</h2>
        <p className="text-sm text-light-accent/60 mt-1">{global?localize("lectureLibrary.view_lecture_summaries_and_transcripts_across"):localize("lectureLibrary.revisit_your_notes_ask_questions_and")}</p></div>
      <button type="button" className={button} onClick={load} disabled={busy} aria-label={localize("lectureLibrary.refresh_saved_lectures")}><RefreshCw size={16}/></button>
    </header>
    {error && <p role="alert" className="text-red-700 text-sm">{localize(error)}</p>}
    {isAdmin&&<nav aria-label={localize("lectureLibrary.lecture_library_scope")} className="flex flex-wrap gap-2">
      {[['all','lectures.library.all'],['mine','lectures.library.mine']].map(([value,label])=><button type="button" key={value} className={button}
        aria-pressed={scope===value} onClick={()=>{setScope(value);setOffset(0);setOpened(null);}}>{localize(label)}</button>)}
    </nav>}
    {status?.enabled && !status.worker_online && <p role="status" className="text-sm bg-amber-50 p-3">{localize("lectureLibrary.local_processing_is_offline_saved_content")}</p>}
    {status?.storage_warning && <p role="status" className="text-sm text-amber-700">{localize("lectureLibrary.learning_storage_is_approaching_its_free")}</p>}
    {status?.enabled && !lectures.length && <p className="text-sm text-light-accent/60">{localize("lectureLibrary.add_a_lecture_using_the_form")}</p>}
    <div className="grid md:grid-cols-2 gap-3">{lectures.map((lecture) => <article key={lecture.id} className="rounded-xl border border-border p-4">
      <h3 dir="auto" className="font-semibold break-words">{lecture.title}</h3>
      <p className="text-xs text-light-accent/60 mt-1">{lecture.status} · {lecture.stage}</p>
      {global&&<p className="text-xs text-light-accent/70 mt-1 flex items-start gap-1.5"><Users size={13} className="mt-0.5 shrink-0" aria-hidden="true"/><span className="min-w-0 break-words">{savedBy(lecture, localize)}</span></p>}
      <div className="flex flex-wrap gap-2 mt-3">
        {global?<button className={button} onClick={()=>setOpened({id:lecture.id,admin:true})}><BookOpen size={15}/>{localize("lectureLibrary.view_transcript_and_summary")}</button>:<>
        <button className={button} onClick={() => setOpened({id:lecture.id,tab:'summary'})}><BookOpen size={15}/>{localize("lectureLibrary.summary")}</button>
        <button className={button} onClick={() => setOpened({id:lecture.id,tab:'chat'})}><MessageSquare size={15}/>{localize("lectureScribe.ask_this_lecture")}</button>
        <button className={button} onClick={() => setOpened({id:lecture.id,tab:'quiz'})}><ListChecks size={15}/>{localize("lectureScribe.generate_questions")}</button>
        <button className={button} aria-label={'Remove '+lecture.title+' from library'} onClick={() => setRemoving(lecture)}><Trash2 size={15}/></button>
        </>}
      </div>
    </article>)}</div>
    {status?.enabled && <div className="flex gap-2">
      <button className={button} disabled={offset===0} onClick={() => setOffset(Math.max(0,offset-20))}>{localize("lectureScribe.previous")}</button>
      <button className={button} disabled={lectures.length<20} onClick={() => setOffset(offset+20)}>{localize("lectureScribe.next")}</button>
    </div>}
    {opened && (opened.admin?<AdminLectureViewer key={opened.id} lectureId={opened.id} onClose={close}/>:<LectureWorkspace key={opened.id} lectureId={opened.id} initialTab={opened.tab} onClose={close}/>)}
    <ConfirmDialog open={Boolean(removing)} title={localize("lectureLibrary.remove_this_lecture_from_your_library")} confirmLabel={localize("lectureLibrary.remove_lecture")} busy={removeBusy}
      description={localize("lectureLibrary.will_leave_your_library_with_your", { arg1: removing?.title||'' })}
      onConfirm={remove} onCancel={() => setRemoving(null)}/>
  </section>;
}
