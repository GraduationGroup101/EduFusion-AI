import { useLanguage, useT } from '../../i18n';
export default function ExamReport({report,status,generating,errorKey,onRetry}){
  const localize = useT();
  const { lang } = useLanguage();
  const error = errorKey ? localize(errorKey) : '';
  const percent = new Intl.NumberFormat(lang, { style: 'percent' });
  if(!report)return <div role="status"><p>{error||localize("examReport.preparing_your_evaluation")}</p><button className="btn-secondary" disabled={generating} aria-busy={generating} onClick={onRetry}>{generating?localize("examReport.generating_detailed_feedback"):localize("examReport.retry_detailed_feedback")}</button></div>;
  const commentary=report.commentary||(!report.version?{summary:report.summary}:null);
  const modern=report.version===1&&!report.legacy;
  return <>
    <div className="oral-score" aria-label={localize("examReport.final_score")}><strong>{report.score??'—'}</strong><span>{report.score==null?localize("examReport.not_scored"):localize("examReport.out_of_100")}</span></div>
    {modern&&<>
      <dl className="oral-coverage">
        <div><dt>{localize("examReport.core_performance")}</dt><dd>{report.core_score??'—'} / 100</dd></div><div><dt>{localize("examReport.bonus")}</dt><dd>+{report.bonus_score}</dd></div>
        <div><dt>{localize("examReport.required_concepts")}</dt><dd>{report.required_concepts}</dd></div><div><dt>{localize("examReport.completed_core_concepts")}</dt><dd>{report.completed_core_concepts} / {report.required_concepts}</dd></div>
        <div><dt>{localize("examReport.follow_up_questions")}</dt><dd>{report.follow_up_questions}</dd></div><div><dt>{localize("examReport.bonus_questions")}</dt><dd>{report.bonus_questions}</dd></div>
      </dl>
      {report.incomplete_coverage&&<p role="status">{localize("examReport.incomplete_coverage")} {report.termination_reason==='student_ended'?localize("examReport.you_ended_the_exam_early"):report.termination_reason==='time_limit'?localize("examReport.the_exam_time_expired"):localize("examReport.the_interview_ended_before_all_core")} {localize("examReport.your_score_uses_completed_assessed_concepts")}</p>}
      {(report.technical_interruptions>0||report.unassessed_answers>0)&&<p role="status">{localize("examReport.technical_interruptions_or_unfinished_assessments_limited")} {report.unassessed_answers} {localize("examReport.saved_answer_s_could_not_be")}</p>}
      {report.required_concepts<report.requested_concepts&&<p>{localize("examReport.the_material_supported")} {report.required_concepts} {localize("examReport.distinct_core_concepts_out_of_the")} {report.requested_concepts}.</p>}
    </>}
    <div className="oral-breakdown">{[['understanding','examReport.understanding'],['accuracy','examReport.accuracy'],['completeness','examReport.completeness'],['communication','examReport.communication']].map(([key,label])=><div key={key}><span>{localize(label)} {modern&&<small>{percent.format(report.weights[key])}</small>}</span><strong>{report[key]??'—'}</strong><progress value={report[key]||0} max="100" aria-label={localize(label)}/></div>)}</div>
    <div className="oral-feedback">{[['strengths','examReport.strengths'],['areasForImprovement','examReport.improvement'],['topicsCovered','examReport.topics']].map(([key,label])=><div key={key}><h3>{localize(label)}</h3><ul>{report[key]?.map((item,i)=><li key={i}>{item}</li>)}</ul></div>)}</div>
    {modern&&report.concepts?.length>0&&<details><summary>{localize("examReport.how_your_core_score_was_calculated")}</summary><p>{localize("examReport.each_concept_has_equal_weight_an")}</p><ul>{report.concepts.map(c=><li key={c.id}>{c.name}: {c.score} / 100</li>)}</ul></details>}
    <section aria-label={localize("examReport.overall_feedback")}><h3>{localize("examReport.overall_feedback")}</h3>{commentary?<><p>{commentary.summary}</p>{modern&&<div className="oral-feedback">{[['strengths','examReport.aiStrengths'],['areasForImprovement','examReport.aiSuggestions']].map(([key,label])=>commentary[key]?.length>0&&<div key={key}><h4>{localize(label)}</h4><ul>{commentary[key].map((item,i)=><li key={i}>{item}</li>)}</ul></div>)}</div>}</>:<div className="oral-feedback-state" role="status"><p>{report.score==null?localize("examReport.your_saved_answers_and_coverage_are"):localize("examReport.your_evaluation_is_complete")} {generating?localize("examReport.detailed_ai_feedback_is_being_prepared"):localize("examReport.detailed_ai_feedback_is_temporarily_unavailable")}</p>{error&&<p className="oral-hint">{error}</p>}<button className="btn-secondary" disabled={generating} aria-busy={generating} onClick={onRetry}>{generating?localize("examReport.generating_detailed_feedback"):localize("examReport.retry_detailed_feedback")}</button></div>}{status==='ready'&&!commentary&&<p>{report.summary}</p>}</section>
  </>;
}
