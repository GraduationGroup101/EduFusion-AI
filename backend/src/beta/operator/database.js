const {Pool}=require('pg');
const primary=require('../../db');
const pools=new Map();
const fail=code=>{throw Object.assign(new Error(code),{code});};
function pool(kind){
  const key={primary:'BETA_OPERATOR_DATABASE_URL',learning:'BETA_OPERATOR_LEARNING_DATABASE_URL',monitor:'BETA_MONITOR_DATABASE_URL'}[kind];
  if(!key||!process.env[key])fail('beta_operator_configuration');
  if(pools.has(kind))return pools.get(kind);
  const url=new URL(process.env[key]);
  if(!['postgres:','postgresql:'].includes(url.protocol)||url.pathname.length<2)fail('beta_operator_configuration');
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if(process.env.BETA_OPERATOR_DB_SSL==='false'&&!local)fail('beta_operator_configuration');
  for(const flag of ['sslmode','sslcert','sslkey','sslrootcert'])url.searchParams.delete(flag);
  const value=new Pool({connectionString:url.href,max:3,connectionTimeoutMillis:10000,idleTimeoutMillis:10000,
    ssl:process.env.BETA_OPERATOR_DB_SSL==='false'?false:{rejectUnauthorized:true,
      ...(process.env.BETA_OPERATOR_DB_SSL_CA?{ca:process.env.BETA_OPERATOR_DB_SSL_CA.replace(/\\n/g,'\n')}:{})}});
  value.on('error',()=>console.error(JSON.stringify({event:'beta_operator_database_unavailable',database:kind})));
  pools.set(kind,value);return value;
}
async function query(kind,sql,params){return pool(kind).query(sql,params);}
async function transaction(kind, work) {
  const client = await pool(kind).connect();
  try { await client.query('BEGIN'); const result = await work(client); await client.query('COMMIT'); return result; }
  catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}
async function authority(auth){
  const [a,b]=await Promise.all([
    primary.readQuery('SELECT authority FROM beta_operator_authority WHERE id'),
    module.exports.query('primary',`SELECT beta_operator_read($1,'authority',NULL) AS data,
      (SELECT rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole FROM pg_roles WHERE rolname=current_user) AS unsafe,
      pg_has_role(current_user,'edufusion_backend_runtime','MEMBER') AS ordinary`,[auth])]);
  if(b.rows[0]?.unsafe||b.rows[0]?.ordinary)fail('beta_operator_unsafe_role');
  if(!a.rows[0]||a.rows[0].authority!==b.rows[0]?.data?.value?.authority)fail('beta_operator_authority_mismatch');
  return a.rows[0].authority;
}
async function learningAuthority(){
  const a=await require('../../lectureStudy/database').query('SELECT authority FROM beta_operator_learning_authority WHERE id');
  const b=await module.exports.query('learning',`SELECT beta_operator_study_read(NULL) AS data,
    (SELECT rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole FROM pg_roles WHERE rolname=current_user) AS unsafe,
    EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime' AND pg_has_role(oid,'MEMBER')) AS ordinary`);
  if(b.rows[0]?.unsafe||b.rows[0]?.ordinary)fail('beta_operator_unsafe_role');
  if(!a.rows[0]||a.rows[0].authority!==b.rows[0]?.data?.authority)fail('beta_operator_authority_mismatch');
}
async function monitorAuthority(){
  const a=await primary.readQuery('SELECT authority FROM beta_operator_authority WHERE id');
  const b=await module.exports.query('monitor',`SELECT beta_operator_monitor_authority() AS authority,
    (SELECT rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole FROM pg_roles WHERE rolname=current_user) AS unsafe,
    EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime' AND pg_has_role(oid,'MEMBER')) AS ordinary`);
  if(b.rows[0]?.unsafe||b.rows[0]?.ordinary)fail('beta_operator_unsafe_role');
  if(!a.rows[0]||a.rows[0].authority!==b.rows[0]?.authority)fail('beta_operator_authority_mismatch');
}
async function close(){await Promise.all([...pools.values()].map(p=>p.end()));pools.clear();}
module.exports={query,transaction,authority,learningAuthority,monitorAuthority,close,fail};
