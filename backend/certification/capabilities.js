const { primaryRoles, studyRoles, providerRoles } = require('./profiles');
const runtime = 'edufusion_backend_runtime';
const table = (select = [], insert = [], update = {}) => ({ select, insert, update });
const primary = table(
  ['beta_campaigns','beta_participants','beta_allowances','beta_operations','beta_operation_keys','beta_usage_events',
    'beta_operation_results','beta_applications','beta_invitations','beta_invitation_mail','beta_review_events',
    'beta_study_bindings','beta_study_work','beta_oral_sessions','beta_oral_actions','beta_oral_calls',
    'beta_operator_authority','beta_operator_cases','beta_operator_recovered_artifacts',
    'beta_spend_fund','beta_spend_profiles','beta_spend_reservations','beta_spend_meters','beta_spend_dispatches'],
  ['beta_campaigns','beta_participants','beta_allowances','beta_operations','beta_operation_keys','beta_usage_events',
    'beta_operation_results','beta_invitations','beta_invitation_mail','beta_review_events',
    'beta_study_bindings','beta_study_work'],
  { beta_campaigns: ['lock_marker','capacity','applications_open','approvals_open','activation_open','invite_required'],
    beta_participants: ['lock_marker'], beta_allowances: ['reserved_units','committed_units'],
    beta_operations: ['status','updated_at'],
    beta_applications: ['status','decision_reserved','onboarding_hash','onboarding_authorized_by',
      'onboarding_authorized_at','onboarding_expires_at','account_user_id'],
    beta_invitations: ['consumed_at','revoked_at'],
    beta_invitation_mail: ['encrypted_token','status','updated_at'], beta_study_bindings: ['epoch','chat_epoch','removed_at'],
    beta_study_work: ['state','token','lease_until','started_at','inference_count','result_digest','receipt','settlement_acked_at','updated_at'],
    beta_oral_sessions: ['reserved_micro_usd','audio_bytes'], beta_oral_actions: ['state','result'], beta_oral_calls: ['state'] });
const partialInsert = {
  beta_applications: ['id','campaign_id','name','email','education_level','intended_use','lang','status','created_at'],
  beta_oral_sessions: ['participant_id','session_id','operation_id','material_hash','pricing_profile'],
  beta_oral_actions: ['id','session_id','action_key','request_hash'], beta_oral_calls: ['id','action_id','kind','liability_micro_usd'],
  beta_operator_incidents: ['target_kind','target_id','code'],
};
const functions = {
  [runtime]: ['beta_database_spend_activation(uuid,uuid,text[])','beta_database_spend_admit(uuid,text,uuid,text,text,uuid,uuid)',
    'beta_database_spend_consume(uuid,text,text,text,text,text,text)','beta_database_spend_take(uuid,uuid,uuid,text,uuid,text,text,bigint,text,text,text)',
    'beta_database_spend_call(uuid,text,jsonb,uuid,text,text,text,jsonb)','beta_database_spend_report(uuid,text,jsonb,uuid,text,jsonb)',
    'beta_database_spend_complete(uuid,text,jsonb,text)','beta_pilot_activation_snapshot()','beta_spend_child(uuid,uuid,text,text,bigint,jsonb)','beta_spend_reserve(uuid,text,uuid,text,text,uuid)',
    'beta_spend_dispatch(uuid,bigint,text,jsonb)','beta_spend_runtime_fund()','beta_spend_observe(uuid,text)',
    'beta_spend_meter(uuid,uuid,text)','beta_spend_provider_cost(uuid,text,bigint)','beta_feedback_api(text,text,jsonb)',
    'edufusion_register_early_access_learner(text,text,text)'],
  edufusion_beta_operator: ['beta_database_spend_operator_command(text,uuid,jsonb)','beta_operator_command(text,uuid,jsonb)','beta_operator_read(text,text,uuid)',
    'beta_spend_read(text)','beta_spend_admin(text,uuid,jsonb)','beta_spend_cached(text,uuid,text)',
    'beta_spend_lock(text)','beta_spend_command_lock(text,uuid)','beta_spend_final_target(text,uuid)','beta_spend_queue(text,uuid)'],
  edufusion_beta_monitor: ['beta_operator_monitor()','beta_operator_monitor_authority()','beta_spend_monitor()'],
  edufusion_beta_feedback_maintenance: ['beta_feedback_retain(boolean)','beta_feedback_admin_retain(boolean)'],
  edufusion_beta_feedback_analyst: ['beta_feedback_analytics_api(text,text,jsonb)'],
  edufusion_beta_feedback_reviewer: ['beta_feedback_triage_api(text,text,jsonb)'],
};
function policy(kind, role) {
  if (kind === 'primary') return { tables: role === runtime ? primary : table(), functions: functions[role] || [] };
  if (kind === 'provider') return { tables: table(['beta_video_operations'], ['beta_video_operations'], { beta_video_operations: ['status','claim_token','data'] }), functions: [] };
  if (role === 'edufusion_beta_operator') return { tables: table(), functions: ['beta_operator_study_fence(uuid,uuid,text)','beta_operator_study_read(uuid)','beta_operator_study_ack(uuid,uuid,uuid,text)'] };
  return { tables: table(['beta_operator_learning_authority','beta_operator_study_fences','beta_study_lectures','beta_study_jobs','beta_study_publications','beta_study_attempts','beta_study_workers'],
    ['beta_study_lectures','beta_study_jobs','beta_study_publications','beta_study_attempts','beta_study_workers'],
    { beta_study_jobs: ['state','token','lease_until','started_at','inference_count'], beta_study_publications: ['acknowledged_at'], beta_study_workers: ['heartbeat_at'] }), functions: [] };
}
async function inspect(pool, kind, capability) {
  const violations = [];
  const p = policy(kind, capability);
  const identity = (await pool.query(`SELECT current_user AS name,r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolreplication,r.rolbypassrls,
    has_schema_privilege(current_user,'public','CREATE') AS ddl,
    EXISTS(SELECT 1 FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND pg_has_role(c.relowner,'USAGE')) AS owns,
    EXISTS(SELECT 1 FROM pg_roles x WHERE x.rolname=ANY($1::text[]) AND x.rolname<>$2 AND pg_has_role(x.oid,'MEMBER')) AS mixed
    FROM pg_roles r WHERE rolname=current_user`, [[...primaryRoles,...studyRoles,...providerRoles], capability])).rows[0];
  for (const flag of ['rolsuper','rolcreaterole','rolcreatedb','rolreplication','rolbypassrls','ddl','owns','mixed']) if (identity[flag]) violations.push('identity:' + flag);
  const grants = (await pool.query(`SELECT c.relname AS name,a.attname AS column,
    has_column_privilege(current_user,c.oid,a.attnum,'SELECT') AS s,
    has_column_privilege(current_user,c.oid,a.attnum,'INSERT') AS i,
    has_column_privilege(current_user,c.oid,a.attnum,'UPDATE') AS u,
    has_column_privilege(current_user,c.oid,a.attnum,'REFERENCES') AS ref,
    has_table_privilege(current_user,c.oid,'DELETE,TRUNCATE,TRIGGER') AS destructive
    FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
    WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p') AND c.relname LIKE 'beta_%'
    ORDER BY c.relname,a.attnum`)).rows;
  for (const g of grants) {
    const select = p.tables.select.includes(g.name) || kind === 'primary' && capability === runtime && g.name === 'beta_feedback_admin_authority' && ['id','authority'].includes(g.column);
    const insert = p.tables.insert.includes(g.name) || kind === 'primary' && capability === runtime && (partialInsert[g.name] || []).includes(g.column);
    const update = (p.tables.update[g.name] || []).includes(g.column);
    for (const [actual,expected,name] of [[g.s,select,'SELECT'],[g.i,insert,'INSERT'],[g.u,update,'UPDATE'],[g.ref,false,'REFERENCES'],[g.destructive,false,'DESTRUCTIVE']]) {
      if (actual !== expected) violations.push(`${g.name}.${g.column}:${name}:${actual ? 'excess' : 'missing'}`);
    }
  }
  const executable = (await pool.query(`SELECT p.oid::regprocedure::text AS name FROM pg_proc p
    WHERE p.pronamespace='public'::regnamespace
      AND (p.proname LIKE 'beta_%' OR p.proname IN ('edufusion_register_early_access_learner','edufusion_check_paid_invitation_scope'))
      AND has_function_privilege(current_user,p.oid,'EXECUTE') ORDER BY 1`)).rows.map(r=>r.name);
  for (const fn of new Set([...executable,...p.functions])) if (executable.includes(fn) !== p.functions.includes(fn)) violations.push('function:' + fn);
  const sequences = (await pool.query(`SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='S' AND relname LIKE 'beta_%'
    AND has_sequence_privilege(current_user,oid,'USAGE,SELECT,UPDATE')`)).rows;
  for (const s of sequences) violations.push('sequence:' + s.relname);
  return { identity, violations, columns: grants.length, executable };
}
module.exports = { inspect, policy };
