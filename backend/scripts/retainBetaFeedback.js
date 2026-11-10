// One-shot maintenance. Nothing schedules or executes this in deployed services.
const {Pool}=require('pg');
async function run({apply=false,env=process.env,poolFactory=config=>new Pool(config)}={}) {
  if(apply&&env.PRIVATE_BETA_FEEDBACK_RETENTION_ENABLED!=='true')throw new Error('Feedback retention apply is disabled');
  let url;try{url=new URL(env.BETA_FEEDBACK_MAINTENANCE_DATABASE_URL);}catch{throw new Error('Dedicated feedback maintenance database URL required');}
  if(!['postgres:','postgresql:'].includes(url.protocol))throw new Error('Invalid maintenance database protocol');
  const local=['127.0.0.1','localhost','[::1]'].includes(url.hostname);
  if(url.search)throw new Error('Set maintenance TLS through the runner; URL options are not accepted');
  const pool=poolFactory({connectionString:url.toString(),ssl:local?false:{rejectUnauthorized:true},max:1});
  try{
    const {rows:[role]}=await pool.query(`SELECT r.rolsuper OR r.rolbypassrls OR r.rolcreatedb OR r.rolcreaterole AS privileged,
      pg_has_role(current_user,'edufusion_backend_runtime','MEMBER') AS runtime,
      pg_has_role(current_user,'edufusion_beta_feedback_maintenance','MEMBER') AS maintenance,
      has_table_privilege(current_user,'public.beta_feedback_submissions','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        OR has_table_privilege(current_user,'public.beta_feedback_retention','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        OR has_schema_privilege(current_user,'public','CREATE') AS data_access
      FROM pg_roles r WHERE rolname=current_user`);
    if(!role||role.privileged||role.runtime||role.data_access||!role.maintenance)throw new Error('Use a dedicated least-privilege feedback maintenance login');
    await pool.query('BEGIN');
    try {
      const result=(await pool.query('SELECT public.beta_feedback_retain($1) AS result',[!apply])).rows[0].result;
      const installed=(await pool.query("SELECT to_regprocedure('public.beta_feedback_admin_retain(boolean)') AS installed")).rows[0]?.installed;
      if(installed)result.admin_retention=(await pool.query('SELECT public.beta_feedback_admin_retain($1) AS result',[!apply])).rows[0].result;
      await pool.query('COMMIT');return result;
    }catch(error){await pool.query('ROLLBACK');throw error;}
  }finally{await pool.end();}
}
if(require.main===module){
  const args=process.argv.slice(2);
  if(args.some(a=>a!=='--apply')){console.error('Usage: node scripts/retainBetaFeedback.js [--apply]');process.exitCode=1;}
  else run({apply:args.includes('--apply')}).then(result=>{console.log(JSON.stringify(result));if(result.admin_retention?.audit_healthy===false)process.exitCode=1;}).catch(()=>{console.error('Feedback retention failed; no credentials or feedback are logged. Investigate using the approved maintenance runbook.');process.exitCode=1;});
}
module.exports={run};
