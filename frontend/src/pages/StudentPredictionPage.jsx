import { interfaceErrorKey } from '../i18n/interfaceErrors';
import { useLanguage, useT } from '../i18n';
import PageHeader from '../components/ui/PageHeader';
import StatusBadge, { statusLabel } from '../components/ui/StatusBadge';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import ScenarioBuilder from '../components/edupredict/ScenarioBuilder';
import ScenarioResults from '../components/edupredict/ScenarioResults';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { BookOpen, Eraser, RefreshCw, Save, Sparkles } from 'lucide-react';
import { studentService } from '../services/api';
import { buildPayload, defaultForm, describeChanges, formFromInputs, formatPercent, hasChanges } from '../lib/scenario';

const USABLE_STATES = ['current', 'needs_reevaluation'];

// The model service may describe a reason as text or as {feature, description};
// either way the student sees readable text, never a crashed page.
const reasonList = (value) => (Array.isArray(value) ? value : [])
  .map((item) => (typeof item === 'string' ? item : item?.description || item?.text || item?.feature || ''))
  .map((item) => String(item).trim()).filter(Boolean);

export default function StudentPredictionPage() {
  const localize = useT();
  const { lang } = useLanguage();
  const [enrollments, setEnrollments] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [scenario, setScenario] = useState(null);
  const [status, setStatus] = useState(null);
  const [scenarioPrediction, setScenarioPrediction] = useState(null);
  const [scenarioError, setScenarioError] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const predictionRequest = useRef(null);
  const scenarioRequest = useRef(null);
  const scenarioPredictionRequest = useRef(null);

  const selected = useMemo(
    () => enrollments.find((item) => String(item.enrollment_id) === String(selectedId)),
    [enrollments, selectedId]
  );
  const payload = selected && form ? buildPayload(form, selected) : null;
  const canSave = Boolean(payload && hasChanges(payload));
  const busy = saving || deleting || selecting;
  // The existing owner-scoped plan selection is persisted by the API. Keep
  // original predictions as evidence; adoption changes only the displayed view.
  const scenarioActive = Boolean(scenario?.plan && scenarioPrediction && !scenarioError && USABLE_STATES.includes(status?.state));
  const displayedPrediction = scenarioActive ? scenarioPrediction : prediction;

  const loadData = async (signal) => {
    setLoading(true);
    try {
      const { data } = await studentService.getPredictionData({ signal });
      if (signal.aborted) return;
      const rows = data.enrollments || [];
      setEnrollments(rows);
      if (rows[0]) setSelectedId(rows[0].enrollment_id);
    } catch (err) {
      if (!signal.aborted) toast.error(localize(interfaceErrorKey(err, "studentPrediction.failed_to_load_your_data")));
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  };

  const runPrediction = async (target = selected, force = false) => {
    if (!target) return;
    predictionRequest.current?.abort();
    const controller = new AbortController();
    predictionRequest.current = controller;
    setLoading(true);
    try {
      const { data } = await studentService.getPrediction({
        code_module: target.code_module,
        code_presentation: target.code_presentation,
        force: force ? 1 : 0,
      }, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setPrediction(data);
      toast.success(data.cached ? localize("studentPrediction.current_prediction_loaded") : localize("studentPrediction.prediction_updated"));
    } catch (err) {
      if (!controller.signal.aborted) toast.error(localize(interfaceErrorKey(err, "studentPrediction.failed_to_run_prediction")));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const evaluateScenario = async (enrollmentId) => {
    scenarioPredictionRequest.current?.abort();
    const controller = new AbortController();
    scenarioPredictionRequest.current = controller;
    setScenarioPrediction(null);
    setScenarioError('');
    try {
      const { data } = await studentService.getScenarioPrediction(enrollmentId, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setScenarioPrediction(data);
      if (data.status) setStatus(data.status);
    } catch (err) {
      if (controller.signal.aborted) return;
      const body = err.response?.data;
      // A stale or invalid scenario is a state, not an outage: show it as such.
      if (body?.status?.state) setStatus(body.status);
      else setScenarioError(localize("studentPrediction.hypothetical_risk_could_not_be_evaluated"));
    }
  };

  // Shared by "Save & evaluate" and by updating a stale scenario to today.
  const applyScenario = async (inputs, { reevaluating = false } = {}) => {
    if (!selected) return;
    scenarioRequest.current?.abort();
    scenarioPredictionRequest.current?.abort();
    setScenarioPrediction(null);
    setScenarioError('');
    const enrollmentId = selected.enrollment_id;
    setSaving(true);
    try {
      const { data } = await studentService.saveScenario(enrollmentId, inputs);
      setScenario(data.scenario);
      setStatus({ state: 'current', reasons: [], based_on_day: data.scenario.based_on_day, current_day: data.scenario.based_on_day });
      setForm(formFromInputs(selected, data.scenario.inputs));
      toast.success(reevaluating ? localize("studentPrediction.scenario_updated_your_academic_records_are") : localize("studentPrediction.scenario_saved_your_academic_records_are"));
      await evaluateScenario(enrollmentId);
    } catch (err) {
      const message = localize(interfaceErrorKey(err, 'studentPrediction.errors.save'));
      if (reevaluating && err.response?.status === 400) {
        setStatus((previous) => ({ ...(previous || {}), state: 'invalid', reasons: [message] }));
      } else {
        toast.error(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const saveData = () => { if (payload) applyScenario(payload); };
  const reevaluate = () => { if (scenario) applyScenario(scenario.inputs, { reevaluating: true }); };
  const clearControls = () => { if (selected) setForm(defaultForm(selected)); };

  const clearScenarioState = () => {
    scenarioPredictionRequest.current?.abort();
    setScenario(null);
    setStatus(null);
    setScenarioPrediction(null);
    setScenarioError('');
    if (selected) setForm(defaultForm(selected));
  };

  const deleteSaved = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await studentService.deleteScenario(selected.enrollment_id);
      clearScenarioState();
      setConfirmDelete(false);
      toast.success(localize("studentPrediction.scenario_deleted_your_actual_prediction_is"));
    } catch (err) {
      if (err.response?.status === 404) {
        clearScenarioState();
        setConfirmDelete(false);
        toast.success(localize("studentPrediction.scenario_already_removed_your_actual_prediction"));
      } else {
        toast.error(localize(interfaceErrorKey(err, "studentPrediction.failed_to_delete_the_scenario")));
      }
    } finally {
      setDeleting(false);
    }
  };

  const togglePlan = async () => {
    if (!selected || !scenario) return;
    const adopting = !scenario.plan;
    setSelecting(true);
    try {
      const { data } = await studentService.setScenarioPlan(selected.enrollment_id, adopting);
      setScenario(data.scenario);
      toast.success(adopting ? localize("studentPrediction.scenario_selected_as_your_current_prediction") : localize("studentPrediction.original_prediction_selected_your_saved_scenario"));
    } catch (err) {
      toast.error(localize(interfaceErrorKey(err, "studentPrediction.failed_to_update_the_learning_plan")));
    } finally {
      setSelecting(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    scenarioRequest.current = controller;
    if (selected) {
      setForm(defaultForm(selected));
      setPrediction(null);
      setScenario(null);
      setStatus(null);
      setScenarioPrediction(null);
      setScenarioError('');
      runPrediction(selected);
      studentService.getScenario(selected.enrollment_id, { signal: controller.signal }).then(({ data }) => {
        if (controller.signal.aborted) return;
        const saved = data.scenario?.data || null;
        setScenario(saved);
        setStatus(data.status || null);
        if (saved) {
          setForm(formFromInputs(selected, saved.inputs));
          if(saved.prediction_available && (saved.applied_at||data.status?.state==='current'))setScenarioPrediction({...saved.prediction,based_on_day:saved.based_on_day});
          else if (!saved.applied_at&&(!data.status || USABLE_STATES.includes(data.status.state))) evaluateScenario(selected.enrollment_id);
        }
      }).catch((error) => {
        if (!controller.signal.aborted) toast.error(localize(interfaceErrorKey(error, "studentPrediction.saved_scenario_could_not_be_loaded")));
      });
    }
    return () => { controller.abort(); predictionRequest.current?.abort(); scenarioPredictionRequest.current?.abort(); };
  }, [selected]);

  const evidence = selected ? [
    [localize('studentPrediction.evidence.day'), selected.current_day],
    [localize('studentPrediction.evidence.interactions'), selected.total_clicks],
    [localize('studentPrediction.evidence.active'), selected.active_days],
    [localize('studentPrediction.evidence.since'), selected.days_since_last_click ?? '—'],
    [localize('studentPrediction.evidence.score'), Number(selected.avg_score || 0).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })],
    [localize('studentPrediction.evidence.submitted'), selected.num_submitted],
    [localize('studentPrediction.evidence.rate'), Number(selected.submission_rate || 0).toLocaleString(lang, { style: 'percent' })],
    [localize('studentPrediction.evidence.late'), Number(selected.avg_days_late || 0).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })],
  ] : [];
  const pendingChanges = payload ? describeChanges(payload, selected, localize) : [];

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="EduPredict" icon={BookOpen} description={localize("studentPrediction.choose_your_current_prediction_from_your")}>
        <button onClick={() => runPrediction(selected, true)} disabled={loading || !selected} className="flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm text-light-accent disabled:opacity-60"><RefreshCw className={loading ? 'animate-spin' : ''} size={16} />{localize("studentPrediction.rerun_actual_prediction")}</button>
      </PageHeader>

      <div className="glass rounded-2xl p-5 glow-border space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="space-y-2 md:col-span-1">
            <span className="text-xs font-mono uppercase text-light-accent/50">{localize("dashboardHome.course")}</span>
            <select
              value={selectedId}
              disabled={busy}
              onChange={(event) => setSelectedId(event.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-light-accent focus:outline-none focus:border-secondary"
            >
              {enrollments.map((item) => (
                <option key={item.enrollment_id} value={item.enrollment_id}>
                  {item.code_module} / {item.code_presentation}
                </option>
              ))}
            </select>
          </label>
        </div>

        {selected ? (
          <>
            <div>
              <p className="text-xs font-mono uppercase text-light-accent/45 mb-2">{localize("studentPrediction.your_records_today")}</p>
              <div className="evidence-grid">
                {evidence.map(([label, value]) => (
                  <div key={label} className="evidence-cell"><p>{label}</p><p>{value}</p></div>
                ))}
              </div>
            </div>

            {scenario?.plan && !scenarioActive && (
              <p role="status" className="text-sm text-light-accent/65">{localize("studentPrediction.your_selected_scenario_is")} {scenarioError || !USABLE_STATES.includes(status?.state) ? localize("studentPrediction.unavailable_or_needs_updating") : localize("studentPrediction.loading")}{localize("studentPrediction.showing_your_original_prediction_until_it")}</p>
            )}
            {displayedPrediction ? (
              <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-border bg-surface/40 p-5 space-y-4" aria-label={scenarioActive ? localize("studentPrediction.active_scenario_prediction") : localize("studentPrediction.actual_academic_prediction")}>
                <div className="flex flex-wrap items-center gap-3">
                  <Sparkles className="w-5 h-5 text-accent" aria-hidden="true" />
                  <h2 className="font-display font-semibold text-light-accent">{scenarioActive ? localize("studentPrediction.current_prediction_saved_scenario") : localize("studentPrediction.actual_academic_prediction")}</h2>
                  <StatusBadge status={scenarioActive ? 'warning' : 'success'}>{scenarioActive ? localize("studentPrediction.active_hypothetical") : localize("studentPrediction.from_real_records")}</StatusBadge>
                  {scenarioActive && <button type="button" className="button-outline" onClick={togglePlan} disabled={busy}>{localize("studentPrediction.use_original_prediction")}</button>}
                  {!scenario?.plan && scenarioPrediction && USABLE_STATES.includes(status?.state) && <button type="button" className="button-outline" onClick={togglePlan} disabled={busy}>{localize("studentPrediction.use_saved_scenario_as_current_prediction")}</button>}
                </div>
                {scenarioActive && <p className="text-sm text-light-accent/65">{localize("studentPrediction.this_saved_what_if_estimate_is")}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs font-mono uppercase text-light-accent/45">{localize("adminPages.risk_level")}</p>
                    <p className="text-2xl font-display font-bold text-light-accent">{statusLabel(displayedPrediction.risk_level, localize)}</p>
                  </div>
                  <div>
                    <p className="text-xs font-mono uppercase text-light-accent/45">{localize("dashboardHome.probability")}</p>
                    <p className="text-2xl font-display font-bold text-light-accent">{formatPercent(displayedPrediction.risk_probability, lang)}</p>
                  </div>
                  <div>
                    <p className="text-xs font-mono uppercase text-light-accent/45">{localize("studentPrediction.at_risk")}</p>
                    <p className="text-2xl font-display font-bold text-light-accent">{displayedPrediction.at_risk ? localize("placeholders.yes") : localize("placeholders.no")}</p>
                  </div>
                  <div>
                    <p className="text-xs font-mono uppercase text-light-accent/45">{localize("dashboardHome.day")}</p>
                    <p className="text-2xl font-display font-bold text-light-accent">{displayedPrediction.based_on_day ?? displayedPrediction.day_of_course ?? displayedPrediction.model_confidence?.day_of_course ?? selected.current_day}</p>
                  </div>
                </div>
                {reasonList(displayedPrediction.explanation).length > 0 && (
                  <div>
                    <p className="text-xs font-mono uppercase text-light-accent/45 mb-2">{localize("placeholders.reasons")}</p>
                    <ul className="space-y-2">
                      {reasonList(displayedPrediction.explanation).map((item, index) => (
                        <li key={index} className="rounded-xl border border-border bg-surface/70 px-4 py-3 text-sm text-light-accent/75">{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </motion.section>
            ) : (
              <p className="text-sm text-light-accent/50">{loading ? localize("studentPrediction.loading_your_actual_prediction") : localize("studentPrediction.your_actual_prediction_is_not_available")}</p>
            )}
          </>
        ) : (
          <div className="h-24 flex items-center justify-center text-light-accent/40">
            {loading ? localize("dashboardHome.loading") : localize("dashboardHome.no_enrollments_found")}
          </div>
        )}
      </div>

      {selected && form && (
        <div className="glass rounded-2xl p-5 glow-border space-y-5">
          <div>
            <h2 className="font-display font-semibold text-light-accent">{localize("studentPrediction.what_would_you_like_to_explore")}</h2>
            <p className="text-sm text-light-accent/65 mt-1">{localize("studentPrediction.build_a_what_if_scenario_in")}</p>
          </div>

          <ScenarioBuilder row={selected} form={form} onChange={setForm} disabled={busy} />

          <div className="scenario-actions">
            <button type="button" onClick={saveData} disabled={busy || !canSave} className="button-primary-sm" title={canSave ? undefined : localize("studentPrediction.choose_at_least_one_change_first")}>
              <Save size={14} aria-hidden="true" />
              {saving ? localize("studentPrediction.saving") : localize("studentPrediction.save_evaluate_scenario")}
            </button>
            <button type="button" onClick={clearControls} disabled={busy} className="button-outline">
              <Eraser size={14} aria-hidden="true" />{localize("studentPrediction.clear_controls")}
            </button>
            {!canSave && <span className="text-xs text-light-accent/50">{localize("studentPrediction.choose_at_least_one_change_to")}</span>}
            {canSave && scenario && pendingChanges.length > 0 && <span className="text-xs text-light-accent/50">{localize("studentPrediction.saving_replaces_your_current_saved_scenario")}</span>}
          </div>
        </div>
      )}

      {selected && (
        <ScenarioResults
          row={selected}
          prediction={prediction}
          scenario={scenario}
          status={status}
          scenarioPrediction={scenarioPrediction}
          scenarioError={scenarioError}
          busy={busy}
          onReevaluate={reevaluate}
          onDelete={() => setConfirmDelete(true)}
          onTogglePlan={togglePlan}
        />
      )}

      <ConfirmDialog
        open={confirmDelete}
        title={localize("studentPrediction.delete_this_what_if_scenario")}
        description={localize("studentPrediction.only_the_saved_scenario_is_removed")}
        confirmLabel={localize("studentPrediction.delete_scenario")}
        busy={deleting}
        onConfirm={deleteSaved}
        onCancel={() => setConfirmDelete(false)}
      >
        {scenario && describeChanges(scenario.inputs || {}, selected, localize).length > 0 && (
          <ul>{describeChanges(scenario.inputs || {}, selected, localize).map((change) => <li key={change}>{change}</li>)}</ul>
        )}
      </ConfirmDialog>
    </div>
  );
}
