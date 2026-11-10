const {Pool}=require('pg');
const db=require('../db');
const pools=new Map();
const fail=()=>{throw new Error('beta_feedback_admin_configuration');};
function config(kind,env=process.env){
 let url,primary;try{url=new URL(env[kind==='analytics'?'BETA_FEEDBACK_ANALYTICS_DATABASE_URL':'BETA_FEEDBACK_TRIAGE_DATABASE_URL']);primary=new URL(env.DATABASE_URL);}catch{fail();}
 const binding=u=>JSON.stringify([u.hostname,u.port||'5432',decodeURIComponent(u.pathname)]);
 if(!['postgres:','postgresql:'].includes(url.protocol)||url.search||primary.search&&primary.searchParams.get('host')||binding(url)!==binding(primary))fail();
 const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
 return {connectionString:url.href,max:2,connectionTimeoutMillis:10000,idleTimeoutMillis:10000,ssl:local&&env.BETA_FEEDBACK_ADMIN_DB_SSL==='false'?false:{rejectUnauthorized:true}};
}
function pool(kind){if(!pools.has(kind)){const p=new Pool(config(kind));p.on('error',()=>console.error('Feedback Admin database unavailable'));pools.set(kind,p);}return pools.get(kind);}
async function query(kind,sql,params){return pool(kind).query(sql,params);}
async function check(kind,auth){
 const [primary,result]=await Promise.all([db.readQuery('SELECT authority FROM beta_feedback_admin_authority WHERE id'),module.exports.query(kind,`SELECT public.${kind==='analytics'?'beta_feedback_analytics_api':'beta_feedback_triage_api'}($1,$2,$3::jsonb) AS data,
  (SELECT rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole FROM pg_roles WHERE rolname=current_user) AS unsafe,
  EXISTS(SELECT 1 FROM pg_roles WHERE rolname=ANY(ARRAY['edufusion_backend_runtime','edufusion_beta_feedback_maintenance','edufusion_beta_operator','edufusion_beta_monitor']) AND pg_has_role(oid,'MEMBER')) AS runtime,
  EXISTS(SELECT 1 FROM unnest(ARRAY['beta_feedback_submissions','beta_feedback_retention','beta_feedback_admin_authority','beta_feedback_admin_grants','beta_feedback_admin_release','beta_feedback_triage','beta_feedback_triage_commands','beta_feedback_admin_audit','beta_feedback_redactions','beta_feedback_notices','beta_feedback_processing_approvals','beta_feedback_processing_holds','beta_feedback_consent_offers','beta_feedback_consents','beta_feedback_consent_heads']) AS tables_(name)
   WHERE has_table_privilege(current_user,'public.'||name,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_any_column_privilege(current_user,'public.'||name,'SELECT,INSERT,UPDATE,REFERENCES'))
   OR has_schema_privilege(current_user,'public','CREATE') AS direct_access`,[auth,kind==='analytics'?'status':'authority',JSON.stringify(kind==='analytics'?{}:{purpose:'investigate_reported_issue'})])]);
 const row=result.rows[0];if(row?.data?.error)throw new Error(row.data.error);if(row?.unsafe||row?.runtime||row?.direct_access||!primary.rows[0]||row?.data?.authority!==primary.rows[0].authority)fail();
 return row.data;
}
async function close(){await Promise.all([...pools.values()].map(p=>p.end()));pools.clear();}
module.exports={query,check,close,config};
