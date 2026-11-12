import { useT } from '../../i18n';
import { useId } from 'react';
import { BookOpen, ClipboardList, MousePointerClick } from 'lucide-react';
import {
  ACTIVITY_PRESETS, ASSESSMENT_TYPES, TIMING_PRESETS,
  activityFromPreset, buildPayload, clamp, describeChanges, describeLateness, elapsedDays,
  latestAssessment, maxExtraClicks, missingAssessment, missingAssessmentTypes, toNumber, totalExtraClicks,
} from '../../lib/scenario';

const Segmented = ({ name, legend, options, value, onChange, disabled }) => (
  <fieldset className="segmented" disabled={disabled}>
    <legend>{legend}</legend>
    <div className="segmented-options">
      {options.map((option) => (
        <label key={option.id} title={option.title}>
          <input type="radio" name={name} value={option.id} checked={value === option.id} disabled={option.disabled}
            onChange={() => onChange(option.id)} />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  </fieldset>
);

const NumberField = ({ label, value, onChange, min = 0, max, hint, disabled }) => (
  <label className="field-label">
    <span>{label}</span>
    <input type="number" inputMode="numeric" min={min} max={max} value={value ?? ''} disabled={disabled}
      onChange={(event) => {
        const next = event.target.value;
        if (next === '') { onChange(''); return; }
        const parsed = Math.trunc(Number(next));
        if (Number.isFinite(parsed)) onChange(clamp(parsed, min, max));
      }} />
    {hint && <small>{hint}</small>}
  </label>
);

const ScoreControl = ({ label, value, onChange, current, disabled }) => {
  const localize = useT();
  const id = useId();
  const score = clamp(toNumber(value), 0, 100);
  return (
    <div className="score-control">
      <div className="score-control-head">
        <label htmlFor={`${id}-range`}>{label}</label>
        {current !== null && current !== undefined && <span>{localize("scenarioBuilder.now")} {current}</span>}
      </div>
      <input id={`${id}-range`} type="range" min={0} max={100} step={1} value={score} disabled={disabled}
        aria-valuetext={localize("scenarioBuilder.out_of_100", { arg1: score })} onChange={(event) => onChange(Number(event.target.value))} />
      <input aria-label={localize("scenarioBuilder.exact_value", { arg1: label })} type="number" inputMode="numeric" min={0} max={100} value={score} disabled={disabled}
        onChange={(event) => {
          const parsed = Math.trunc(Number(event.target.value));
          if (Number.isFinite(parsed)) onChange(clamp(parsed, 0, 100));
        }} />
    </div>
  );
};

const Section = ({ icon: Icon, step, title, intro, now, children }) => {
  const id = useId();
  return (
    <section className="scenario-section" aria-labelledby={id}>
      <header>
        <span className="scenario-step" aria-hidden="true">{Icon ? <Icon size={16} /> : step}</span>
        <div>
          <h3 id={id}>{title}</h3>
          <p>{intro}</p>
          {now && <p className="scenario-now">{now}</p>}
        </div>
      </header>
      <div className="scenario-section-body space-y-4">{children}</div>
    </section>
  );
};

const timingOptions = (maxDelay, includeKeep, t) => [
  ...(includeKeep ? [{ id: 'keep', label: t('scenario.timing.keep') }] : []),
  ...TIMING_PRESETS.map((preset) => ({
    id: preset.id, label: t("scenario.timing." + preset.id),
    disabled: preset.delay !== undefined && preset.delay > maxDelay,
    title: preset.delay !== undefined && preset.delay > maxDelay ? t(maxDelay === 1 ? 'scenario.timing.impossibleOne' : 'scenario.timing.impossibleMany', { count: maxDelay }) : undefined,
  })),
];

const describeActivityNow = (row, t) => {
  const since = row.days_since_last_click;
  const days = toNumber(row.active_days);
  const when = t(Number(since) === 0 ? 'scenarioBuilder.activityToday' : Number(since) === 1 ? 'scenarioBuilder.activityAgoOne' : 'scenarioBuilder.activityAgoMany', { count: since });
  const last = since == null ? '' : t('scenarioBuilder.lastActive', { when });
  return t(days === 1 ? 'scenarioBuilder.nowActivityOne' : 'scenarioBuilder.nowActivityMany', { interactions: toNumber(row.total_clicks), days, last });
};

export default function ScenarioBuilder({ row, form, onChange, disabled = false }) {
  const localize = useT();
  const currentDay = toNumber(row?.current_day);
  const activity = { quiz_clicks: form.quiz_clicks, forum_clicks: form.forum_clicks, resource_clicks: form.resource_clicks, activity_days: form.activity_days };
  const extra = totalExtraClicks(activity);
  const payload = buildPayload(form, row);
  const changes = describeChanges(payload, row, localize);
  const missing = missingAssessmentTypes(row);
  const chosenType = missing.includes(form.submission?.type) ? form.submission.type : missing[0];
  const missingInfo = chosenType ? missingAssessment(row, chosenType) : null;

  const setPreset = (id) => {
    // Custom starts from something sensible instead of zeros.
    const values = id === 'custom' ? (extra > 0 ? activity : activityFromPreset(row, 'little')) : activityFromPreset(row, id);
    onChange({ ...form, activityPreset: id, ...values });
  };
  const setActivity = (key, value) => onChange({ ...form, activityPreset: 'custom', [key]: value });
  const setAssessment = (type, patch) => onChange({ ...form, [type]: { ...form[type], ...patch } });
  const setSubmission = (patch) => onChange({ ...form, submission: { ...form.submission, ...patch } });

  return (
    <div className="space-y-4">
      <Section icon={MousePointerClick} step={1} title={localize("scenarioBuilder.study_activity")}
        intro={localize("scenarioBuilder.extraActivity")}
        now={describeActivityNow(row, localize)}>
        <Segmented name="activity-preset" legend={localize("scenarioBuilder.howMuch")} disabled={disabled} value={form.activityPreset} onChange={setPreset}
          options={ACTIVITY_PRESETS.map((preset) => ({ id: preset.id, label: preset.label, title: preset.hint }))} />
        {form.activityPreset !== 'none' && (
          <p className="scenario-now" aria-live="polite">
            {localize("scenarioBuilder.scenario")} <strong>+{extra} {localize("scenarioBuilder.interactions")}</strong> {localize("scenarioBuilder.spread_over_the_last")} {activity.activity_days} {localize("scenarioBuilder.day")}{activity.activity_days === 1 ? '' : 's'}
            {extra > 0 && localize("lectureScribe.message", { arg1: ['quiz_clicks', 'forum_clicks', 'resource_clicks'].filter((key) => activity[key] > 0).map((key) => `${localize("scenario.activityType." + key)} +${activity[key]}`).join(' · ') })}.
          </p>
        )}
        {form.activityPreset === 'custom' && (
          <div className="scenario-fields">
            <NumberField label={localize("scenarioBuilder.extra_quiz_interactions")} value={form.quiz_clicks} max={maxExtraClicks(row)} disabled={disabled} hint={localize("scenarioBuilder.up_to", { arg1: maxExtraClicks(row).toLocaleString() })} onChange={(value) => setActivity('quiz_clicks', value)} />
            <NumberField label={localize("scenarioBuilder.extra_forum_interactions")} value={form.forum_clicks} max={maxExtraClicks(row)} disabled={disabled} hint={localize("scenarioBuilder.up_to", { arg1: maxExtraClicks(row).toLocaleString() })} onChange={(value) => setActivity('forum_clicks', value)} />
            <NumberField label={localize("scenarioBuilder.extra_study_material_interactions")} value={form.resource_clicks} max={maxExtraClicks(row)} disabled={disabled} hint={localize("scenarioBuilder.up_to", { arg1: maxExtraClicks(row).toLocaleString() })} onChange={(value) => setActivity('resource_clicks', value)} />
            <NumberField label={localize("scenarioBuilder.spread_over_the_last_days")} value={form.activity_days} min={1} max={elapsedDays(row)} disabled={disabled} hint={localize("scenarioBuilder.up_to_days_so_far", { arg1: elapsedDays(row) })} onChange={(value) => setActivity('activity_days', value === '' ? '' : value)} />
          </div>
        )}
      </Section>

      {ASSESSMENT_TYPES.some((type) => latestAssessment(row, type)) && (
        <Section icon={BookOpen} step={2} title={localize("scenarioBuilder.latest_graded_work")}
          intro={localize("scenarioBuilder.adjustAssessment")}>
          {ASSESSMENT_TYPES.map((type) => {
            const latest = latestAssessment(row, type);
            if (!latest) return null;
            const label = type.toUpperCase();
            const control = form[type];
            return (
              <div key={type} className="scenario-subcard">
                <h4>{localize("scenario.assessment." + type)}</h4>
                <p className="scenario-now">
                  {localize("scenarioBuilder.now_scored")} <strong>{latest.score}</strong> {localize("scenarioBuilder.out_of_100_submitted")} <strong>{describeLateness(latest.lateDays, localize)}</strong>
                  {latest.submitted !== null && latest.due !== null ? localize("scenarioBuilder.day_due_day", { arg1: latest.submitted, arg2: latest.due }) : ''}.
                </p>
                <Segmented name={`${type}-score`} legend={localize("scenarioBuilder.score")} disabled={disabled} value={control.scoreMode}
                  options={[{ id: 'keep', label: localize("scenarioBuilder.keep", { arg1: latest.score }) }, { id: 'change', label: localize("scenarioBuilder.try_a_different_score") }]}
                  onChange={(scoreMode) => setAssessment(type, { scoreMode })} />
                {control.scoreMode === 'change' && (
                  <ScoreControl label={localize("scenarioBuilder.scenario_score", { arg1: label })} value={control.score} current={latest.score} disabled={disabled} onChange={(score) => setAssessment(type, { score })} />
                )}
                <Segmented name={`${type}-timing`} legend={localize("scenarioBuilder.submissionTiming")} disabled={disabled} value={control.timing}
                  options={timingOptions(latest.maxDelay, true, localize)}
                  onChange={(timing) => setAssessment(type, { timing, delay: clamp(toNumber(control.delay), 0, latest.maxDelay) })} />
                {control.timing === 'custom' && (
                  <NumberField label={localize("scenarioBuilder.days_after_the_due_date", { arg1: label })} value={control.delay} min={0} max={latest.maxDelay} disabled={disabled}
                    hint={localize("scenarioBuilder.0_means_on_the_due_day", { arg1: latest.maxDelay, arg2: currentDay })} onChange={(delay) => setAssessment(type, { delay })} />
                )}
              </div>
            );
          })}
        </Section>
      )}

      <Section icon={ClipboardList} step={3} title={localize("scenarioBuilder.missed_assessment")}
        intro={missing.length
          ? localize("scenarioBuilder.missedIntro")
          : localize("scenarioBuilder.futureIntro")}
        now={missingInfo ? localize("scenarioBuilder.missedNow", { type: chosenType, due: missingInfo.due }) : localize("scenarioBuilder.noMissed")}>
        {missingInfo && (
          <>
            <Segmented name="submission" legend={localize("scenarioBuilder.submission")} disabled={disabled} value={form.submission.enabled ? 'add' : 'skip'}
              options={[{ id: 'skip', label: localize("scenarioBuilder.leave_it_unsubmitted") }, { id: 'add', label: localize("scenarioBuilder.add_a_submission") }]}
              onChange={(value) => setSubmission({ enabled: value === 'add', type: chosenType })} />
            {form.submission.enabled && (
              <>
                {missing.length > 1 && (
                  <label className="field-label">
                    <span>{localize("scenarioBuilder.which_assessment")}</span>
                    <select value={chosenType} disabled={disabled} onChange={(event) => setSubmission({ type: event.target.value, delay: 0, timing: 'on_time' })}>
                      {missing.map((type) => <option key={type} value={type}>{type} {localize("scenarioBuilder.due_day")} {missingAssessment(row, type).due})</option>)}
                    </select>
                  </label>
                )}
                <ScoreControl label={localize("scenarioBuilder.scenario_score", { arg1: chosenType })} value={form.submission.score} disabled={disabled} onChange={(score) => setSubmission({ score })} />
                <Segmented name="submission-timing" legend={localize("scenarioBuilder.submissionTiming")} disabled={disabled} value={form.submission.timing}
                  options={timingOptions(missingInfo.maxDelay, false, localize)}
                  onChange={(timing) => setSubmission({ timing, delay: clamp(toNumber(form.submission.delay), 0, missingInfo.maxDelay) })} />
                {form.submission.timing === 'custom' && (
                  <NumberField label={localize("scenarioBuilder.days_after_the_due_date", { arg1: chosenType })} value={form.submission.delay} min={0} max={missingInfo.maxDelay} disabled={disabled}
                    hint={localize("scenarioBuilder.0_means_on_the_due_day", { arg1: missingInfo.maxDelay, arg2: currentDay })} onChange={(delay) => setSubmission({ delay })} />
                )}
              </>
            )}
          </>
        )}
      </Section>

      <div className="scenario-summary" aria-live="polite">
        <strong>{localize("scenarioBuilder.your_scenario")}</strong>
        {changes.length ? (
          <ul>{changes.map((change) => <li key={change}>{change}</li>)}</ul>
        ) : (
          <p className="mt-1 text-light-accent/60">{localize("scenarioBuilder.no_changes_yet_pick_an_option")}</p>
        )}
      </div>
    </div>
  );
}
