import { useLanguage, useT } from '../../i18n';
import { ArrowDown, ArrowUp, Flag, FlagOff, Minus, RefreshCw, Trash2 } from 'lucide-react';
import StatusBadge, { statusLabel } from '../ui/StatusBadge';
import { compareRisk, describeChanges, formatPercent, planSteps } from '../../lib/scenario';

const STATES = {
  applied: { badge: 'success' },
  current: { badge: 'success' },
  needs_reevaluation: { badge: 'warning', tone: 'neutral' },
  stale: { badge: 'warning', tone: 'warning' },
  invalid: { badge: 'error', tone: 'danger' },
};

const DeltaIcon = ({ direction }) => {
  const Icon = direction === 'lower' ? ArrowDown : direction === 'higher' ? ArrowUp : Minus;
  return <Icon size={22} aria-hidden="true" />;
};

export default function ScenarioResults({ row, prediction, scenario, status, scenarioPrediction, scenarioError, busy = false, onReevaluate, onDelete, onTogglePlan }) {
  const localize = useT();
  const { lang } = useLanguage();
  if (!scenario) return null;
  const state = STATES[status?.state] ? status.state : 'current';
  const copy = STATES[state];
  const usable = state === 'current' || state === 'needs_reevaluation' || state === 'applied';
  const comparison = !scenario.applied_at && usable && prediction && scenarioPrediction ? compareRisk(prediction.risk_probability, scenarioPrediction.risk_probability) : null;
  const changes = describeChanges(scenario.inputs || {}, row, localize);
  const steps = planSteps(scenario.inputs || {}, row, localize);

  return (
    <div className="space-y-4">
      <section className="glass rounded-2xl p-5 space-y-4" aria-label={localize("scenarioResults.saved_scenario")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display font-semibold text-light-accent">{localize("scenarioResults.saved_what_if_scenario")}</h2>
            <StatusBadge status={copy.badge}>{localize("scenario.state." + state)}</StatusBadge>
          </div>
          <p className="text-xs text-light-accent/50">{localize("scenarioResults.built_on_course_day")} {scenario.based_on_day}</p>
        </div>
        {changes.length ? (
          <ul className="space-y-1 text-sm text-light-accent/80 list-disc pl-5">{changes.map((change) => <li key={change}>{change}</li>)}</ul>
        ) : (
          <p className="text-sm text-light-accent/60">{localize("scenarioResults.this_scenario_makes_no_changes_so")}</p>
        )}
        {state !== 'current' && state !== 'applied' && (
          <div className={`status-banner ${copy.tone}`} role="status">
            <strong>{localize("scenario.stateTitle." + state)}</strong>
            {(status?.reasons || []).map((reason) => <span key={reason}>{reason}</span>)}
            {state === 'stale' && <span>{localize("scenarioResults.its_estimate_is_hidden_because_the")}</span>}
            {state === 'invalid' && <span>{localize("scenarioResults.build_a_new_scenario_above_or")}</span>}
            {state === 'needs_reevaluation' && <span>{localize("scenarioResults.the_estimate_below_already_uses_today")}</span>}
          </div>
        )}
        <div className="scenario-actions">
          {state === 'stale' && (
            <button type="button" className="button-primary-sm" onClick={onReevaluate} disabled={busy}><RefreshCw size={14} aria-hidden="true" />{localize("scenarioResults.update_to_day")} {status.current_day}</button>
          )}
          {state === 'needs_reevaluation' && !scenario.applied_at && (
            <button type="button" className="button-primary-sm" onClick={onReevaluate} disabled={busy}><RefreshCw size={14} aria-hidden="true" />{localize("scenarioResults.re_evaluate_with_today_s_records")}</button>
          )}
          <button type="button" className="button-danger-outline" onClick={onDelete} disabled={busy}><Trash2 size={14} aria-hidden="true" />{localize("studentPrediction.delete_scenario")}</button>
          {scenario.applied_at && <p className="text-sm">{localize("scenarioResults.applied_to_actual_records_create_a")}</p>}
        </div>
      </section>

      {scenarioError && <p role="alert" className="status-banner warning">{scenarioError}</p>}

      {comparison && (
        <section className="glass rounded-2xl p-5 space-y-4" aria-label={localize("scenarioResults.scenario_comparison")}>
          <h2 className="font-display font-semibold text-light-accent">{localize("scenarioResults.current_vs_scenario")}</h2>
          <div className="compare-grid">
            <div className="compare-cell actual">
              <p className="compare-label">{localize("scenarioResults.current_risk")}</p>
              <p className="compare-value">{formatPercent(prediction.risk_probability, lang)}</p>
              <div><StatusBadge status={prediction.risk_level} /></div>
              <p className="text-xs text-light-accent/50">{localize("scenarioResults.from_your_real_academic_records")}</p>
            </div>
            <div className="compare-cell scenario">
              <p className="compare-label">{localize("scenarioResults.scenario_risk")}</p>
              <p className="compare-value">{formatPercent(scenarioPrediction.risk_probability, lang)}</p>
              <div><StatusBadge status={scenarioPrediction.risk_level} /></div>
              <p className="text-xs text-light-accent/50">{localize("scenarioResults.hypothetical_from_your_saved_changes")}</p>
            </div>
            <div className="compare-cell delta">
              <p className="compare-label">{localize("scenarioResults.change")}</p>
              <p className={`compare-value compare-delta ${comparison.direction}`}>
                <DeltaIcon direction={comparison.direction} />
                <span>{comparison.direction === 'same' ? localize("scenarioResults.no_change") : localize("scenarioResults.points", { arg1: comparison.points })}</span>
              </p>
              <p className="text-xs text-light-accent/50">
                {comparison.direction === 'same' ? localize("scenarioResults.the_model_estimates_about_the_same") : localize("scenarioResults.the_model_estimates_a_risk_in", { arg1: comparison.direction })}
              </p>
            </div>
          </div>
          <p className="compare-note">
            {localize("scenarioResults.if_your_academic_evidence_looked_like")} {formatPercent(scenarioPrediction.risk_probability, lang)} {localize("scenarioResults.risk_instead_of")} {formatPercent(prediction.risk_probability, lang)}{localize("scenarioResults.this_is_a_model_estimate_for")}
          </p>
        </section>
      )}

      {usable && scenarioPrediction && (
        <section className="hypothetical-card p-5 space-y-3" aria-label={localize("scenarioResults.hypothetical_scenario_prediction")}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display font-semibold text-light-accent">{localize("scenarioResults.hypothetical_scenario_prediction")}</h2>
            <StatusBadge status={scenario.applied_at ? 'success' : 'warning'}>{scenario.applied_at ? localize("scenarioResults.applied") : localize("scenarioResults.hypothetical")}</StatusBadge>
          </div>
          <p className="text-sm text-light-accent/65">{localize("scenarioResults.estimated_from_your_saved_what_if")} {scenarioPrediction.based_on_day}. {scenario.applied_at ? localize("scenarioResults.this_result_was_saved_to_your") : localize("scenarioResults.your_actual_prediction_and_academic_records")}</p>
          <div className="evidence-grid">
            <div className="evidence-cell"><p>{localize("adminPages.risk_level")}</p><p>{statusLabel(scenarioPrediction.risk_level, localize)}</p></div>
            <div className="evidence-cell"><p>{localize("dashboardHome.probability")}</p><p>{formatPercent(scenarioPrediction.risk_probability, lang)}</p></div>
            <div className="evidence-cell"><p>{localize("studentPrediction.at_risk")}</p><p>{scenarioPrediction.at_risk ? localize("placeholders.yes") : localize("placeholders.no")}</p></div>
          </div>
          {(scenarioPrediction.explanation || []).length > 0 && (
            <ul className="space-y-2">{scenarioPrediction.explanation.map((item, index) => <li key={index} className="rounded-xl border border-border bg-surface/70 px-4 py-3 text-sm text-light-accent/75">{item}</li>)}</ul>
          )}
        </section>
      )}

      {usable && !scenario.applied_at && (
        <section className="glass rounded-2xl p-5 space-y-3" aria-label={localize("scenarioResults.learning_plan")}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display font-semibold text-light-accent">{scenario.plan ? localize("scenarioResults.your_learning_plan") : localize("scenarioResults.keep_this_as_a_plan")}</h2>
            {scenario.plan && <StatusBadge status="success">{localize("scenarioResults.adopted")}</StatusBadge>}
          </div>
          <p className="text-sm text-light-accent/65">
            {localize("scenarioResults.saving_or_evaluating_a_scenario_does")} {scenario.plan
              ? localize("scenarioResults.this_scenario_is_selected_as_your")
              : localize("scenarioResults.adopting_this_plan_also_selects_its")}
          </p>
          {steps.length > 0 ? (
            <ol className="space-y-1 text-sm text-light-accent/80 list-decimal pl-5">{steps.map((step) => <li key={step}>{step}</li>)}</ol>
          ) : (
            <p className="text-sm text-light-accent/60">{localize("scenarioResults.this_scenario_has_no_forward_looking")}</p>
          )}
          <div className="scenario-actions">
            <button type="button" className="button-outline" onClick={onTogglePlan} disabled={busy || (!scenario.plan && !scenarioPrediction)}>
              {scenario.plan ? <><FlagOff size={14} aria-hidden="true" />{localize("scenarioResults.remove_learning_plan")}</> : <><Flag size={14} aria-hidden="true" />{localize("scenarioResults.use_as_my_learning_plan")}</>}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
