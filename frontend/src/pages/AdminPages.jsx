import { interfaceErrorKey } from '../i18n/interfaceErrors';
import { useLanguage, useT } from '../i18n';
import { formatPercent } from '../lib/scenario';
import PageHeader from '../components/ui/PageHeader';
import StatusBadge from '../components/ui/StatusBadge';
import EmptyState from '../components/ui/EmptyState';
import BrandedLoader from '../components/ui/BrandedLoader';
import { lazy,Suspense,useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Clock,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { adminService } from '../services/api';
const AcademicChatbot=lazy(()=>import('./ChatbotPage'));
const SharedKnowledge=lazy(()=>import('../components/SharedKnowledge'));


export function AtRiskStudentsPage() {
  const localize = useT();
  const { lang } = useLanguage();
  const [students, setStudents] = useState([]);
  const [query, setQuery] = useState('');
  const [course, setCourse] = useState('');
  const [page, setPage] = useState(1);
  const [loadError, setLoadError] = useState('');
  const requestVersion = useRef(0);
  const pageSize = 15;
  const filteredStudents = students.filter(row => String(row.id_student).includes(query.trim()) && (!course || row.code_module === course));
  const pageCount = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleStudents = filteredStudents.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const [riskLevel, setRiskLevel] = useState('HIGH');
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);

  const loadStudents = async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await adminService.getAtRiskStudents({ risk_level: riskLevel, limit: 100 });
      if (version !== requestVersion.current) return;
      setStudents(data.students || []);
      setPage(1);
    } catch (err) {
      if (version !== requestVersion.current) return;
      setLoadError(localize("adminPages.we_could_not_refresh_these_results"));
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  };

  const runBatch = async () => {
    setRunning(true);
    try {
      const { data } = await adminService.runDemoPredictions(150);
      toast.success(localize("adminPages.updated_predictions", { arg1: data.total_students }));
      await loadStudents();
    } catch (err) {
      toast.error(localize(interfaceErrorKey(err, "adminPages.failed_to_run_predictions")));
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [riskLevel]);

  return (
    <div className="p-6 space-y-6">
      <PageHeader title={localize("adminPages.at_risk_students")} icon={AlertTriangle} description={localize("adminPages.identify_students_who_may_benefit_from")}>
        <button onClick={runBatch} disabled={running} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-secondary text-white text-sm font-medium disabled:opacity-60">
          {running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} {localize("adminPages.run_demo_batch")}
        </button>
      </PageHeader>
      <div className="data-toolbar">
        <label className="field-label">{localize("adminPages.search_student_id")}<input value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder={localize("placeholders.enter_a_student_id")} type="search" /></label>
        <label className="field-label">{localize("adminPages.risk_level")}<select value={riskLevel} onChange={e => { setRiskLevel(e.target.value); setPage(1); setCourse(''); }}><option value="HIGH">{localize("adminPages.high_risk")}</option><option value="MEDIUM">{localize("adminPages.medium_risk")}</option><option value="LOW">{localize("adminPages.low_risk")}</option></select></label>
        <label className="field-label">{localize("dashboardHome.course")}<select value={course} onChange={e => { setCourse(e.target.value); setPage(1); }}><option value="">{localize("adminPages.all_loaded_courses")}</option>{[...new Set(students.map(row => row.code_module))].sort().map(code => <option key={code}>{code}</option>)}</select></label>
        <button onClick={loadStudents} disabled={loading} className="px-4 py-2 border border-border text-sm">{loading ? localize("adminPages.refreshing") : localize("adminPages.refresh")}</button>
      </div>
      {loadError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{loadError}</p>}

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-5 glow-border">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle className="w-5 h-5 text-accent" />
          <h2 className="font-display font-semibold text-light-accent">{localize("adminPages.latest_results")}</h2>
        </div>
        {loading ? (
          <div role="status" className="h-32 flex items-center justify-center text-light-accent/40">{localize("adminPages.loading_results")}</div>
        ) : students.length === 0 && !query.trim() && !course ? (
          <EmptyState icon={Search} title={localize("adminPages.no_risk_students_right_now", { arg1: riskLevel.toLowerCase() })} description={localize("adminPages.choose_another_risk_level_or_run")} />
        ) : filteredStudents.length === 0 ? (
          <EmptyState icon={Search} title={localize("adminPages.no_matching_students")} description={localize("adminPages.try_another_student_id_course_or")} />
        ) : (
          <div className="table-scroll" role="region" aria-label={localize("adminPages.student_risk_results")} tabIndex={0}>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-start border-b border-border">
                  {['adminPages.studentId', 'dashboardHome.course', 'dashboardHome.day', 'adminPages.risk', 'dashboardHome.probability', 'dashboardHome.action', 'adminPages.updated'].map((h) => (
                    <th key={h} className="pb-3 pr-4 text-xs font-mono text-light-accent/50 uppercase">{localize(h)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {visibleStudents.map((row) => (
                  <tr key={`${row.enrollment_id}-${row.day_of_course}`} className="hover:bg-secondary/5">
                    <td className="py-3 pe-4 font-medium text-light-accent"><bdi dir="ltr">{row.id_student}</bdi></td>
                    <td className="py-3 pe-4 text-light-accent/70"><bdi dir="ltr">{row.code_module} / {row.code_presentation}</bdi></td>
                    <td className="py-3 pe-4 font-mono text-light-accent/70">{row.day_of_course}</td>
                    <td className="py-3 pe-4"><StatusBadge status={row.risk_level} /></td>
                    <td className="py-3 pe-4 font-mono text-light-accent/80">{formatPercent(row.risk_probability, lang)}</td>
                    <td className="py-3 pe-4 text-light-accent/55 text-xs table-action">{row.recommended_action || '-'}</td>
                    <td className="py-3 pe-4 text-light-accent/40 font-mono text-xs">{new Date(row.created_at).toLocaleString(lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && <div className="table-pagination">
          <p role="status">{filteredStudents.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filteredStudents.length)} {localize("adminPages.of")} {filteredStudents.length} {localize("adminPages.matching_results_up_to_100_loaded")}</p>
          <div className="flex items-center gap-3"><button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{localize("lectureScribe.previous")}</button><span>{localize("adminPages.page")} {currentPage} {localize("adminPages.of")} {pageCount}</span><button disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>{localize("lectureScribe.next")}</button></div>
        </div>}
      </motion.div>
    </div>
  );
}

export function ChatbotFilesPage() {
  const localize = useT();
  return <>
    <Suspense fallback={<BrandedLoader variant="panel" label={localize("adminPages.loading_shared_knowledge")} />}><SharedKnowledge/></Suspense>
    <Suspense fallback={<BrandedLoader variant="panel" label={localize("adminPages.loading_academic_chatbot")} />}><AcademicChatbot/></Suspense>
  </>;
}

export function AcademicClockPage() {
  const localize = useT();
  const [clocks, setClocks] = useState([]);
  const [clockError, setClockError] = useState('');
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [globalDay, setGlobalDay] = useState(60);

  const loadClocks = async () => {
    setLoading(true);
    setClockError('');
    try {
      const { data } = await adminService.getClocks();
      setClocks(data.clocks || []);
    } catch (err) {
      setClockError(localize("adminPages.academic_clocks_could_not_be_refreshed"));
    } finally {
      setLoading(false);
    }
  };

  const recomputePredictions = async () => {
    const { data } = await adminService.runDemoPredictions(150);
    return data;
  };

  const tickAll = async (days) => {
    setRunning(true);
    try {
      const { data } = await adminService.tickAllClocks(days);
      (data.warnings || []).forEach((message) => toast(message));
      toast.success(localize("adminPages.updated_clocks_and_recomputed_predictions", { arg1: data.updatedClocks, arg2: data.predictions?.total_students || 0 }));
      await loadClocks();
    } catch (err) {
      toast.error(localize(interfaceErrorKey(err, "adminPages.failed_to_update_clocks_and_predictions")));
    } finally {
      setRunning(false);
    }
  };

  const resetAll = async (day) => {
    setRunning(true);
    try {
      const { data } = await adminService.resetAllClocks(day);
      (data.warnings || []).forEach((message) => toast(message));
      toast.success(localize("adminPages.reset_clocks_to_day_and_recomputed", { arg1: data.updatedClocks, arg2: day, arg3: data.predictions?.total_students || 0 }));
      await loadClocks();
    } catch (err) {
      toast.error(localize(interfaceErrorKey(err, "adminPages.failed_to_reset_clocks_and_predictions")));
    } finally {
      setRunning(false);
    }
  };

  const runPredictions = async () => {
    setRunning(true);
    try {
      const data = await recomputePredictions();
      toast.success(localize("adminPages.recomputed_predictions", { arg1: data.total_students }));
    } catch (err) {
      toast.error(localize(interfaceErrorKey(err, "adminPages.failed_to_run_predictions")));
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    loadClocks();
  }, []);

  return (
    <div className="p-6 space-y-6">
      <PageHeader title={localize("adminPages.academic_clock")} icon={Clock} description={localize("adminPages.set_the_simulated_academic_day_and")}>
        <button onClick={loadClocks} disabled={loading} className="px-4 py-2 border border-border text-sm">{loading ? localize("adminPages.refreshing") : localize("adminPages.refresh")}</button>
      </PageHeader>
      {clockError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{clockError}</p>}
      <section className="glass p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-sm text-muted">{localize("adminPages.current_simulated_day")}</p><p className="text-3xl font-semibold mt-1">{loading ? '…' : !clocks.length ? localize("adminPages.not_available") : new Set(clocks.map(clock => clock.current_day)).size === 1 ? clocks[0].current_day : localize("adminPages.varies_by_course")}</p></div>
          <StatusBadge status="neutral">{localize("adminPages.applies_to_all_course_clocks")}</StatusBadge>
        </div>
        <p className="text-sm text-muted">{localize("adminPages.changing_the_day_automatically_recomputes_demo")}</p>
        <div className="data-toolbar">
          <label className="field-label">{localize("adminPages.set_academic_day")}<input type="number" min="0" value={globalDay} onChange={e => setGlobalDay(e.target.value)} className="w-36" /></label>
          <button disabled={running} onClick={() => resetAll(Number(globalDay))} className="flex items-center gap-2 px-4 py-2 bg-secondary text-white text-sm font-medium"><RotateCcw size={16}/>{running ? localize("adminPages.updating") : localize("adminPages.set_all_clocks")}</button>
          <button disabled={running} onClick={() => tickAll(1)} className="px-4 py-2 border border-border text-sm">{localize("adminPages.advance_1_day")}</button>
          <button disabled={running} onClick={() => tickAll(10)} className="px-4 py-2 border border-border text-sm">{localize("adminPages.advance_10_days")}</button>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-border"><button onClick={runPredictions} disabled={running} className="px-4 py-2 border border-border text-sm">{localize("adminPages.update_predictions")}</button><p className="text-xs text-muted">{localize("adminPages.refresh_predictions_without_changing_the_day")}</p></div>
      </section>

      <div className="glass rounded-2xl p-5 glow-border">
        <h2 className="font-display font-semibold text-light-accent mb-4">{localize("adminPages.clock_snapshot")}</h2>
        {loading ? (
          <div role="status" className="h-24 flex items-center justify-center text-light-accent/40">{localize("adminPages.loading_clocks")}</div>
        ) : clocks.length === 0 ? (
          <EmptyState icon={Clock} title={localize("adminPages.no_course_clocks_available")} description={localize("adminPages.refresh_to_check_for_course_clocks")} />
        ) : (
          <div className="table-scroll" role="region" aria-label={localize("adminPages.course_clock_snapshot")} tabIndex={0}>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-start border-b border-border">
                  {['dashboardHome.course', 'adminPages.currentDay', 'adminPages.maxDay', 'adminPages.progress'].map((h) => (
                    <th key={h} className="pb-3 pr-4 text-xs font-mono text-light-accent/50 uppercase">{localize(h)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {clocks.map((clock) => {
                  const pct = clock.max_day > 0 ? Math.min(100, Math.max(0, Math.round((clock.current_day / clock.max_day) * 100))) : 0;
                  return (
                    <tr key={clock.id}>
                      <td className="py-3 pe-4 text-light-accent font-medium">{clock.code_module} / {clock.code_presentation}</td>
                      <td className="py-3 pe-4 text-light-accent/75 font-mono">{clock.current_day}</td>
                      <td className="py-3 pe-4 text-light-accent/55 font-mono">{clock.max_day}</td>
                      <td className="py-3 pe-4">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-32 rounded-full bg-surface-2 overflow-hidden">
                            <div className="h-full bg-secondary" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs text-light-accent/50 font-mono">{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
