// Owned, read-only client projections. Never call a provider or settle a quota.
const db = require('../db');
const { policy } = require('./policy');
const access = require('./access');
const fail = code => { throw Object.assign(new Error(code), { code }); };
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
const tools = {
  question_generator:['document_generation',access.questionGeneratorEnabled],
  general_chat:['general_message',access.chatbotEnabled], document_chat:['document_message',access.chatbotEnabled],
  document_ingest:['document_ingest',access.chatbotEnabled], lecture_source:['lecture_source',access.videoEnabled],
  visual_source:['visual_source',access.videoEnabled], lecture_chat:['lecture_message',access.lectureToolsEnabled],
  lecture_quiz:['lecture_quiz',access.lectureToolsEnabled], study_prepare:['lecture_source',access.studyEnabled],
  study_chat:['lecture_message',access.studyEnabled], study_quiz:['lecture_quiz',access.studyEnabled],
  oral_session:['oral_session',()=>require('./oral').spendEnabled()],
};
async function snapshot(participant, { accountTrial = false, user } = {}) {
  const value = (await db.readQuery(`SELECT p.expires_at,p.revoked_at,c.work_enabled,clock_timestamp() AS server_now,
    p.expires_at<=clock_timestamp() AS expired,EXISTS(SELECT 1 FROM beta_operator_cases WHERE participant_id=p.id AND state<>'resolved') AS held,
    f.paused, (SELECT COALESCE(sum(accounted),0) FROM beta_spend_reservations)>=f.ceiling AS budget_exhausted
    FROM beta_participants p JOIN beta_campaigns c ON c.id=p.campaign_id CROSS JOIN beta_spend_fund f WHERE p.id=$1`,[participant.id])).rows[0];
  if(!value)fail('beta_operation_not_found');
  const rows = (await db.readQuery('SELECT feature,base_units,extra_units,reserved_units,committed_units FROM beta_allowances WHERE participant_id=$1 ORDER BY feature',[participant.id])).rows;
  const allowances = rows.map(row=>({...row,remaining:Math.max(0,row.base_units+row.extra_units-row.reserved_units-row.committed_units),
    max_seconds:policy[row.feature]?.maxSeconds??null,max_questions:policy[row.feature]?.maxQuestions??null}));
  const trial = require('./earlyAccessTrial');
  const allowed = require('./spend/contracts').boundaries;
  const toolBoundary = (tool,feature) => tool.startsWith('study_') ? tool : allowed[feature];
  const available = {};
  if (accountTrial && trial.configured() && !value.paused && value.work_enabled && !value.expired && !value.revoked_at && !value.held) {
    let studyOnline;
    await Promise.all(Object.entries(tools).map(async ([tool,[feature,enabled]])=>{
      const boundary = toolBoundary(tool,feature);
      if (!enabled() || !trial.allowsBoundary(boundary)) return;
      try {
        const pricing = await require('./spend').profile({ query:db.readQuery },boundary);
        if (boundary === 'oral_session') require('./oral').trialTransportReady();
        if (boundary.startsWith('study_')) {
          if (!require('./spend/postgres').enabled()) require('./spend/witness').producerConfig(boundary);
          studyOnline ||= require('./study').workerOnline().catch(()=>false);
          available[tool] = await studyOnline;
        } else {
          const producer = require('./spend/producer');
          available[tool] = Object.hasOwn(producer.paths,boundary) || producer.chatbotBoundaries.includes(boundary)
            ? await producer.available(boundary, pricing, user) : true;
        }
      } catch (error) { if (!['beta_spend_pricing','beta_spend_configuration','beta_spend_credentials_required'].includes(error.code)) throw error; }
    }));
  }
  const pricingReady = !accountTrial || Object.values(available).some(Boolean);
  const financial = value.budget_exhausted?'budget_exhausted':value.paused||!require('./spend').enabled()||!pricingReady?'financially_blocked':'checks_required';
  const state = value.revoked_at?'revoked':value.expired?'trial_expired':value.held?'reconciliation_required':!value.work_enabled?'campaign_paused':financial;
  const uiEnabled=process.env.PRIVATE_BETA_CLIENT_ENABLED==='true';
  const canRequest=uiEnabled&&!value.revoked_at&&!value.expired&&!value.held&&value.work_enabled&&financial==='checks_required';
  const source=(await db.readQuery("SELECT id,status FROM beta_operations WHERE participant_id=$1 AND feature='lecture_source' AND status<>'released' ORDER BY created_at LIMIT 1",[participant.id])).rows[0];
  const study=(await db.readQuery('SELECT id,source_operation_id FROM beta_study_bindings WHERE participant_id=$1 AND removed_at IS NULL',[participant.id])).rows[0];
  const oralBinding=(await db.readQuery("SELECT b.session_id,s.id AS owned_id,EXISTS(SELECT 1 FROM beta_oral_actions a WHERE a.session_id=b.session_id AND a.state<>'done') AS paid_work_held FROM beta_oral_sessions b JOIN beta_participants p ON p.id=b.participant_id LEFT JOIN edufusion_oral_exam_sessions s ON s.id=b.session_id AND s.user_id=p.app_user_id AND s.owner_key='user:'||p.app_user_id WHERE b.participant_id=$1",[participant.id])).rows[0];
  const inconsistent=oralBinding&&!oralBinding.owned_id;
  const oral=oralBinding?.owned_id?{session_id:oralBinding.session_id,paid_work_held:oralBinding.paid_work_held}:null;
  return {ui_enabled:uiEnabled,server_now:value.server_now,expires_at:value.expires_at,revoked:Boolean(value.revoked_at),expired:value.expired,
    admission_state:inconsistent?'reconciliation_required':state,financial_state:financial,launch_ready:false,activation_held:true,allowances,
    tools:Object.fromEntries(Object.entries(tools).map(([name,[feature,enabled]])=>[name,{feature,new_work_enabled:Boolean(canRequest&&!inconsistent&&enabled()
      && (accountTrial ? available[name] : !require('./spend/pilot').enabled()||name==='general_chat'))}])),
    lecture_source:source?{operation_id:source.id,job_id:'beta-'+source.id,status:source.status}:null,study:study||null,oral:oral||null};
}
function view(row) {
  const state=row.oral_held||row.study_state==='uncertain'||row.status==='reconciling'?'uncertain':['aborted','failed'].includes(row.oral_state)||row.study_state==='terminal'||row.http_status>=400||row.status==='released'?'failed':
    row.feature==='oral_session'?['completed','timed_out'].includes(row.oral_state)?'completed':'pending':row.study_state==='published'||row.status==='committed'&&row.http_status?'completed':'pending';
  return {id:row.id,feature:row.feature,kind:row.study_kind?'study_'+row.study_kind:row.feature,status:state,
    ledger_status:row.status,receipt_recorded:row.http_status!=null,http_status:row.http_status??null,
    created_at:row.created_at,updated_at:row.updated_at,source_operation_id:row.source_operation_id??null,
    resource:row.study_kind?{kind:'study',id:row.binding_id}:row.feature==='oral_session'?{kind:'oral',id:row.id}:
      row.feature==='lecture_source'?{kind:'lecture',id:'beta-'+row.id}:row.feature==='visual_source'?{kind:'visual',id:row.id.replaceAll('-','')}:null};
}
const select = `SELECT o.id,o.feature,o.status,o.source_operation_id,o.created_at,o.updated_at,r.http_status,
  s.status AS oral_state,EXISTS(SELECT 1 FROM beta_oral_actions a WHERE a.session_id=s.id AND a.state<>'done') AS oral_held,
  w.kind AS study_kind,w.state AS study_state,w.binding_id FROM beta_operations o LEFT JOIN beta_operation_results r ON r.operation_id=o.id AND r.participant_id=o.participant_id
  LEFT JOIN beta_study_work w ON w.operation_id=o.id AND w.participant_id=o.participant_id
  LEFT JOIN beta_participants p ON p.id=o.participant_id
  LEFT JOIN beta_oral_sessions b ON b.operation_id=o.id AND b.participant_id=o.participant_id LEFT JOIN edufusion_oral_exam_sessions s ON s.id=b.session_id AND s.user_id=p.app_user_id AND s.owner_key='user:'||p.app_user_id`;
async function operations(participant,cursor=null) {
  if(cursor!==null&&!uuid(cursor))fail('beta_invalid_input');
  const rows=(await db.readQuery(select+' WHERE o.participant_id=$1 AND ($2::uuid IS NULL OR o.id>$2) ORDER BY o.id LIMIT 100',[participant.id,cursor])).rows;
  const preparation=cursor===null?(await db.readQuery("SELECT id,'lecture_source' AS feature,state AS study_state,'prepare' AS study_kind,binding_id,created_at,updated_at,NULL AS status,NULL AS http_status FROM beta_study_work WHERE participant_id=$1 AND kind='prepare'",[participant.id])).rows.map(view):[];
  return {operations:rows.map(view),preparation,next_cursor:rows.length===100?rows.at(-1).id:null};
}
async function request(participant,key,kind) {
  if(typeof key!=='string'||!/^[A-Za-z0-9_-]{8,100}$/.test(key))fail('beta_invalid_input');
  // A Study preparation is the sole derivation of the existing canonical
  // lecture, not a second quota operation. Resolve that owned derivation only.
  if(kind==='study_prepare') {
    const row=(await db.readQuery("SELECT id,'lecture_source' AS feature,state AS study_state,'prepare' AS study_kind,binding_id,created_at,updated_at,NULL AS status,NULL AS http_status FROM beta_study_work WHERE participant_id=$1 AND kind='prepare'",[participant.id])).rows[0];
    if(!row)fail('beta_operation_not_found');return view(row);
  }
  const row=(await db.readQuery(select+' JOIN beta_operation_keys k ON k.operation_id=o.id AND k.participant_id=o.participant_id WHERE o.participant_id=$1 AND k.request_key=$2',[participant.id,key])).rows[0];
  if(!row)fail('beta_operation_not_found');return view(row);
}
// Public codes disclose a category, never provider bodies, credentials or SQL.
function errorCode(error) {
  const code=[error?.code,error?.message].find(value=>typeof value==='string'&&/^beta_[a-z_]+$/.test(value));
  if(['beta_spend_exhausted','beta_spend_participant_limit','beta_spend_provider_limit','beta_spend_feature_limit'].includes(code))return 'beta_budget_exhausted';
  if(code?.startsWith('beta_spend_'))return 'beta_financially_blocked';
  return code;
}
module.exports={snapshot,operations,request,errorCode};
