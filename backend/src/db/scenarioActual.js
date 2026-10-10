const {createHash}=require('node:crypto');
const db=require('./index');

const conflict=()=>{throw Object.assign(new Error('The scenario or academic records changed. Save and evaluate the scenario again.'),{statusCode:409});};
// Include all model evidence, not only the summary displayed in the UI.
async function evidence(id,query=db.readQuery) {
  const enrollment=(await query('SELECT * FROM enrollments WHERE id=$1',[id])).rows[0];
  if(!enrollment)return null;
  const cp=enrollment.course_presentation_id;
  const snapshot={enrollment};
  for(const [name,sql,params] of [
    ['clock','SELECT current_day,max_day FROM academic_clocks WHERE course_presentation_id=$1',[cp]],
    ['course','SELECT * FROM course_presentations WHERE id=$1',[cp]],
    ['sites','SELECT * FROM vle_sites WHERE course_presentation_id=$1 ORDER BY id_site',[cp]],
    ['assessments','SELECT * FROM assessments WHERE course_presentation_id=$1 ORDER BY id_assessment',[cp]],
    ['activity','SELECT * FROM student_vle_events WHERE enrollment_id=$1 ORDER BY id',[id]],
    ['submissions','SELECT * FROM student_assessments WHERE enrollment_id=$1 ORDER BY id',[id]],
  ])snapshot[name]=(await query(sql,params)).rows;
  return {snapshot,hash:createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')};
}
function validatePrediction(value) {
  if(!value||!Number.isFinite(value.risk_probability)||value.risk_probability<0||value.risk_probability>1||
    !['LOW','MEDIUM','HIGH'].includes(value.risk_level)||![0,1,true,false].includes(value.at_risk)) {
    throw Object.assign(new Error('Invalid prediction result'),{statusCode:502});
  }
  return value;
}
// Historical applications remain immutable evidence. No application code may
// turn a hypothetical scenario into authoritative grades/activity/predictions.
async function applyActual() {
  throw Object.assign(new Error('Applying hypothetical scenarios to academic records is disabled'), {statusCode:403});
}
module.exports={evidence,validatePrediction,applyActual,conflict};
