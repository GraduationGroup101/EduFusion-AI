require('./helpers/serviceKeys');
process.env.NODE_ENV='test';
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const db=require('../src/db');
const {databaseTrial}=require('./helpers/databaseTrial');
const {inspect}=require('../certification/capabilities');
const admin=require('../src/beta/spend/admin');

test('registered call bounds pin targets and fit inside the existing reserved price',()=>{
  const base={boundary:'general_chat',manifest:'a'.repeat(64),provider:'openrouter',provider_ceiling:50000000,feature_ceiling:50000000,
    components:[{unit:'request',maximum_units:1,rate_micro_usd:1000,per_units:1}],sources:['https://billing.example.test/price'],
    bounds_sha256:'b'.repeat(64),provider_controls_sha256:'c'.repeat(64),producer_revision:'d'.repeat(40),
    expires_at:new Date(Date.now()+3600000).toISOString(),description:'Synthetic bounded provider profile',
    calls:{generation:{provider:'openrouter',endpoint:'https://openrouter.ai/api/v1/chat/completions',model:'openai/gpt-oss-120b',credential_sha256:'e'.repeat(64),maximum_calls:1,maximum_micro_usd:1000}}};
  assert.equal(admin.profileSchema.safeParse(base).success,true,JSON.stringify(admin.profileSchema.safeParse(base).error));
  assert.equal(admin.profileSchema.safeParse({...base,storage_sha256:'f'.repeat(64),storage_evidence_sha256:'f'.repeat(64),generation_key_sha256:'e'.repeat(64),costs:{chatbot_generation:1000,chatbot_storage:0}}).success,true);
  assert.equal(admin.profileSchema.safeParse({...base,calls:{generation:{...base.calls.generation,maximum_micro_usd:1001}}}).success,false);
  assert.equal(admin.profileSchema.safeParse({...base,calls:{generation:{...base.calls.generation,maximum_calls:2}}}).success,false);
  assert.equal(admin.profileSchema.safeParse({...base,calls:{embedding:base.calls.generation}}).success,false);
  assert.equal(admin.profileSchema.safeParse({...base,calls:{generation:{...base.calls.generation,provider:'unallocated'}}}).success,false);
  assert.equal(admin.profileSchema.safeParse({...base,calls:{generation:{...base.calls.generation,endpoint:'http://provider.test'}}}).success,false);
});
for(const real of process.env.BETA_TEST_PG_ONLY==='true'?[true]:[false,...(process.env.BETA_TEST_PG_PORT?[true]:[])]){
test('database spending narrow capabilities and final settlement on '+(real?'PostgreSQL':'PGlite'),async t=>{
 const f=await databaseTrial(real);t.after(()=>f.database.close());
 await t.test('runtime has exact guarded functions but no pricing,headroom,ticket or operator writes',async()=>{
   await db.transaction(async c=>{
     await c.query('SET LOCAL ROLE edufusion_backend_runtime');
     const result=await inspect(c,'primary','edufusion_backend_runtime');
     assert.deepEqual(result.violations,[]);
     for(const sql of ["UPDATE beta_spend_fund SET paused=false","INSERT INTO beta_database_spend_headroom(epoch,provider,remaining_micro_usd,ordinary_pending_micro_usd,observed_at,evidence_reference) VALUES(gen_random_uuid(),'x',1,0,now(),'synthetic proof')",
       "SELECT * FROM beta_database_spend_tickets","SELECT * FROM beta_database_spend_calls",
       "SELECT beta_database_spend_target(NULL,NULL,'{}',false)",
       "SELECT beta_database_spend_operator_command(NULL,gen_random_uuid(),'{}')"]){
       await c.query('SAVEPOINT denied');
       await assert.rejects(c.query(sql),{code:'42501'});
       await c.query('ROLLBACK TO SAVEPOINT denied');
     }
     await assert.rejects(c.query("SELECT beta_database_spend_admit(gen_random_uuid(),'operation',gen_random_uuid(),'general_chat',$1,gen_random_uuid(),$2)",[f.profileId,f.epoch]),/beta_spend_binding/);
   });
 });
 await t.test('unsigned operator final billing cannot settle an unclosed producer or change historical witness state',async()=>{
   const issued=await f.issue();
   const {createSession}=require('../src/lib/session');let token;
   await createSession({headers:{},get:()=>undefined},{cookie(_n,value){token=value;}},{id:f.actor,role:'admin'});
   const auth=createHash('sha256').update(token).digest('hex');
   const request=randomUUID();
   const command={command:'settle',reason:'Synthetic final bill and producer fencing review',epoch:f.epoch,reservation_id:issued.reservation,
     actual_micro_usd:0,provider_reference:'synthetic-final-bill',report_id:randomUUID(),
     evidence:{authority:'operator',reference:'Synthetic immutable final billing',sha256:'f'.repeat(64),producer_fenced:true,final_billing:true}};
   await db.query('UPDATE beta_spend_fund SET paused=true');
   const settle=()=>db.query('SELECT beta_database_spend_operator_command($1,$2,$3::jsonb) AS data',[auth,request,JSON.stringify(command)]);
   await assert.rejects(settle(),/beta_spend_outcome_unresolved/);
   await db.query("UPDATE beta_operations SET status='committed' WHERE id=$1",[issued.operation]);
   await assert.rejects(settle(),/beta_spend_outcome_unresolved/);
   await db.query("UPDATE beta_database_spend_tickets SET consumed_at=clock_timestamp(),completed_at=clock_timestamp(),outcome='completed' WHERE call_id=$1",[issued.parent]);
   const result=await settle();assert.equal(result.rows[0].data.command,'settle');
   assert.deepEqual((await settle()).rows[0].data,result.rows[0].data);
   assert.equal((await db.query('SELECT state FROM beta_spend_reservations WHERE id=$1',[issued.reservation])).rows[0].state,'released');
   assert.equal(BigInt((await db.query('SELECT witness_sequence FROM beta_spend_fund')).rows[0].witness_sequence),0n);
 });
});
}

test('database finance readiness does not require or contact a Witness',async t=>{
  const operator=require('../src/beta/operator/database');const witness=require('../src/beta/spend/witness');
  const saved={query:operator.query,authority:operator.authority,status:witness.status,admin:process.env.PRIVATE_BETA_SPEND_ADMIN_ENABLED,mode:process.env.PRIVATE_BETA_DATABASE_SPEND_ENABLED};
  process.env.PRIVATE_BETA_SPEND_ADMIN_ENABLED='true';process.env.PRIVATE_BETA_DATABASE_SPEND_ENABLED='true';
  let contacts=0;witness.status=async()=>{contacts++;throw new Error('No Witness in database mode');};
  operator.authority=async()=>{};operator.query=async()=>({rows:[{data:{fund:{paused:true,epoch:'a'.repeat(36),ceiling:50000000,participant_ceiling:5000000,cohort_limit:5,warning_remaining:5000000},profiles:[],accounted_micro_usd:0}}]});
  t.after(()=>{operator.query=saved.query;operator.authority=saved.authority;witness.status=saved.status;for(const [k,v]of [['PRIVATE_BETA_SPEND_ADMIN_ENABLED',saved.admin],['PRIVATE_BETA_DATABASE_SPEND_ENABLED',saved.mode]]){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
  const req={headers:{cookie:'ef_session='+'x'.repeat(43)}};
  const ready=await admin.readiness(req);assert.equal(contacts,0);assert.equal(ready.protocol,'postgresql');assert.equal(ready.witness.required,false);
  const report=await admin.report(req);assert.equal(report.blockers.some(b=>/witness|signed/.test(b)),false);assert.equal(report.hard_stop,true);
});

after(()=>db.pool.end());
