require('./helpers/serviceKeys');
const assert=require('node:assert/strict');
const {test,after}=require('node:test');
const {randomUUID}=require('node:crypto');
const request=require('supertest');
const db=require('../src/db');
const {openBetaDatabase}=require('./helpers/betaDatabase');
const {createSession}=require('../src/lib/session');
const {policy}=require('../src/beta/policy');
const ledger=require('../src/beta/store');
const client=require('../src/beta/client');
const activationHold=require('../src/beta/spend').assertActivation;
process.env.NODE_ENV='test';
const app=require('../src/app');
for(const real of [false,...(process.env.BETA_TEST_PG_PORT?[true]:[])])test('Client owned contracts '+(real?'PostgreSQL':'PGlite'),async t=>{
 const database=await openBetaDatabase(real),savedFetch=global.fetch;global.fetch=async()=>{throw new Error('Paid network forbidden');};
 const fixture=async(beta=true)=>{const userId=(await db.query("SELECT edufusion_register_learner('Client fixture',$1,'university',NULL,NULL) AS id",[randomUUID()+'@example.test'])).rows[0].id;let cookie;await createSession({headers:{},get:()=>undefined},{cookie(n,v){cookie=n+'='+v;}},{id:userId,role:'learner'});const owner={userId,cookie,id:randomUUID()};if(beta){const campaign=randomUUID();await db.query('INSERT INTO beta_campaigns(id,name,work_enabled) VALUES ($1,$2,true)',[campaign,'Client']);await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES ($1,$2,$3,clock_timestamp()+interval '7 days')",[owner.id,campaign,userId]);for(const [f,p]of Object.entries(policy))await db.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)',[owner.id,f,p.units]);}return owner;};
 const get=(owner,path)=>request(app).get('/api'+path).set('Cookie',owner.cookie);
 try{
  process.env.PRIVATE_BETA_ENABLED='true';
  await t.test('legacy account /me remains unchanged and no Beta projection is invented',async()=>{const owner=await fixture(false);const me=await get(owner,'/auth/me');assert.equal(me.status,200);assert.equal(me.body.beta_participant,undefined);assert.equal((await get(owner,'/beta/me')).body.client,undefined);assert.equal((await get(owner,'/beta/client/operations')).status,404);});
  await t.test('ordinary login restoration still works before optional migration 022',async()=>{const person=await fixture(false);await db.query('ALTER TABLE beta_participants RENAME TO beta_participants_not_installed');try{const me=await get(person,'/auth/me');assert.equal(me.status,200,JSON.stringify(me.body));assert.equal(me.body.beta_participant,undefined);}finally{await db.query('ALTER TABLE beta_participants_not_installed RENAME TO beta_participants');}});
  const owner=await fixture(),foreign=await fixture();
  await t.test('authenticated marker and authoritative limits are read-only and default off',async()=>{delete process.env.PRIVATE_BETA_CLIENT_ENABLED;const me=await get(owner,'/auth/me');assert.equal(me.body.beta_participant.id,owner.id);const response=await get(owner,'/beta/me');assert.equal(response.status,200,JSON.stringify(response.body));assert.equal(response.headers['cache-control'],'no-store');const v=response.body.client;assert.equal(v.ui_enabled,false);assert.equal(v.activation_held,true);assert.equal(v.launch_ready,false);assert.ok(Object.values(v.tools).every(t=>!t.new_work_enabled));for(const a of v.allowances){assert.equal(a.remaining,policy[a.feature].units);assert.equal(a.max_seconds,policy[a.feature].maxSeconds??null);assert.equal(a.max_questions,policy[a.feature].maxQuestions??null);}assert.equal(v.tools.study_chat.feature,v.tools.lecture_chat.feature);assert.equal(v.tools.study_quiz.feature,v.tools.lecture_quiz.feature);});
  const key=randomUUID(),reserved=await ledger.reserve({participantId:owner.id,feature:'general_message',key,requestHash:'a'.repeat(64)}),id=reserved.operation.id;
  await t.test('concurrent owned lookups do not mutate allowances, money or usage events',async()=>{const before=(await db.query('SELECT * FROM beta_allowances WHERE participant_id=$1 ORDER BY feature',[owner.id])).rows;const events=(await db.query('SELECT count(*) FROM beta_usage_events')).rows;const replies=await Promise.all(Array.from({length:12},()=>get(owner,'/beta/client/requests/'+key)));assert.ok(replies.every(r=>r.status===200),JSON.stringify(replies[0].body));assert.equal(replies[0].body.operation.id,id);assert.equal(replies[0].body.operation.status,'pending');assert.deepEqual((await db.query('SELECT * FROM beta_allowances WHERE participant_id=$1 ORDER BY feature',[owner.id])).rows,before);assert.deepEqual((await db.query('SELECT count(*) FROM beta_usage_events')).rows,events);assert.ok(!JSON.stringify(replies).includes('a'.repeat(64)));assert.equal((await get(foreign,'/beta/client/requests/'+key)).status,404);assert.equal((await get(owner,'/beta/client/operations?cursor=invalid')).status,400);});
  await t.test('account-switch header is rejected before any AI admission',async()=>{const response=await request(app).post('/api/chatbot/chat').set('Cookie',owner.cookie).set('X-Requested-With','test').set('X-Beta-Participant',foreign.id).send({question:'never dispatch'});assert.equal(response.status,403);assert.equal(response.body.code,'beta_identity_changed');});
  await t.test('expired and revoked users retain owned operation metadata',async()=>{await db.query("UPDATE beta_participants SET activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day',revoked_at=clock_timestamp() WHERE id=$1",[owner.id]);const v=(await get(owner,'/beta/me')).body.client;assert.equal(v.admission_state,'revoked');assert.ok(Object.values(v.tools).every(t=>!t.new_work_enabled));assert.equal((await get(owner,'/beta/client/requests/'+key)).status,200);assert.equal((await get(owner,'/beta/client/operations')).body.operations.length,1);});
  await t.test('database outages never masquerade as unknown requests',async()=>{const read=db.readQuery;db.readQuery=async(sql,...args)=>{if(sql.includes('beta_operation_keys'))throw new Error('outage');return read(sql,...args);};try{assert.equal((await get(owner,'/beta/client/requests/'+key)).status,503);}finally{db.readQuery=read;}});
  await t.test('public financial categories redact provider details',()=>{for(const code of ['beta_spend_exhausted','beta_spend_participant_limit','beta_spend_feature_limit','beta_spend_provider_limit'])assert.equal(client.errorCode({message:code}),'beta_budget_exhausted');assert.equal(client.errorCode({code:'beta_spend_witness_unavailable'}),'beta_financially_blocked');assert.equal(client.errorCode({message:'SQL or credentials'}),undefined);});
  await t.test('Admin report adapter rejects Learners and has no mutation endpoint',async()=>{assert.equal((await get(owner,'/admin/beta-client/spend')).status,403);assert.equal((await request(app).post('/api/admin/beta-client/spend').set('Cookie',owner.cookie).set('X-Requested-With','test').send({})).status,403);});
  await t.test('Admin summaries whitelist fields and do not expose privileged evidence',async()=>{
   const userId=(await db.query("INSERT INTO app_users(username,password_hash,role) VALUES ($1,'!','admin') RETURNING id",['client-admin-'+randomUUID()])).rows[0].id;
   let cookie;await createSession({headers:{},get:()=>undefined},{cookie(n,v){cookie=n+'='+v;}},{id:userId,role:'admin'});const admin={cookie};
   const operator=require('../src/beta/operator/service'),spend=require('../src/beta/spend/admin');const original={list:operator.list,report:spend.report,enabled:spend.enabled};
   process.env.PRIVATE_BETA_OPERATOR_ENABLED='true';operator.list=async()=>({items:[{id:randomUUID(),target_id:randomUUID(),target_kind:'operation',feature:'general_message',state:'permanent_uncertain',code:'provider_failure',severity:'critical',evidence:{signing_key:'forbidden-secret'},body:{answer:'private-answer'},request_hash:'private-hash'}],next_cursor:null});spend.enabled=()=>true;spend.report=async()=>({fund:{ceiling:50000000,cohort_limit:5,signing_key:'forbidden-secret'},accounted_micro_usd:100,reported_micro_usd:50,remaining_micro_usd:49999900,provider_credentials:'forbidden-secret',hard_stop:true,low_budget:false});
   try{for(const section of ['queue','cases','alerts','spend']){const r=await get(admin,'/admin/beta-client/'+section);assert.equal(r.status,200,JSON.stringify(r.body));for(const secret of ['forbidden-secret','private-answer','private-hash','evidence','signing_key','provider_credentials'])assert.ok(!JSON.stringify(r.body).includes(secret));assert.equal(r.headers['cache-control'],'no-store');}const r=await get(admin,'/admin/beta-client/spend');assert.equal(r.body.external_billing_guarantee,false);assert.equal(r.body.activation_held,true);assert.equal(r.body.launch_ready,false);assert.equal((await request(app).post('/api/admin/beta-client/spend').set('Cookie',cookie).set('X-Requested-With','test').send({})).status,404);delete process.env.PRIVATE_BETA_OPERATOR_ENABLED;assert.equal((await get(admin,'/admin/beta-client/queue')).status,404);}
   finally{operator.list=original.list;spend.report=original.report;spend.enabled=original.enabled;}
  });
  await t.test('Oral parent commitment is not a completed exam and restored foreign bindings are held',async()=>{
   const person=await fixture(),key=randomUUID();const {operation}=await ledger.reserve({participantId:person.id,feature:'oral_session',key,requestHash:'b'.repeat(64)});
   await db.query("INSERT INTO edufusion_oral_exam_sessions(id,owner_key,user_id,request_key,source,material_title,context,language) VALUES($1,$2,$3,$4,'{}','Private exam','{}','en')",[operation.id,'user:'+person.userId,person.userId,key]);
   await db.query('INSERT INTO beta_oral_sessions(participant_id,session_id,operation_id,material_hash,pricing_profile) VALUES($1,$2,$2,$3,$3)',[person.id,operation.id,'a'.repeat(64)]);
   await db.query("UPDATE beta_operations SET status='committed' WHERE id=$1",[operation.id]);
   assert.equal((await get(person,'/beta/client/requests/'+key)).body.operation.status,'pending');
   await db.query("INSERT INTO beta_oral_actions(id,session_id,action_key,request_hash) VALUES($1,$2,'opening',$3)",[randomUUID(),operation.id,'c'.repeat(64)]);
   assert.equal((await get(person,'/beta/client/requests/'+key)).body.operation.status,'uncertain');
   await db.query("UPDATE beta_oral_actions SET state='done',result='{}' WHERE session_id=$1",[operation.id]);
   await db.query("UPDATE edufusion_oral_exam_sessions SET status='failed' WHERE id=$1",[operation.id]);
   assert.equal((await get(person,'/beta/client/requests/'+key)).body.operation.status,'failed');
   await db.query('UPDATE edufusion_oral_exam_sessions SET user_id=$2,owner_key=$3 WHERE id=$1',[operation.id,foreign.userId,'user:'+foreign.userId]);
   const projection=(await get(person,'/beta/me')).body.client;assert.equal(projection.oral,null);assert.equal(projection.admission_state,'reconciliation_required');assert.ok(Object.values(projection.tools).every(t=>!t.new_work_enabled));
   const result=await get(person,'/beta/operations/'+operation.id);assert.notEqual(result.status,200);assert.ok(!JSON.stringify(result.body).includes('Private exam'));
  });
  await t.test('unconditional activation hold survives all client settings',async()=>{process.env.PRIVATE_BETA_CLIENT_ENABLED='true';process.env.PRIVATE_BETA_SPEND_LAUNCH_APPROVED='true';await assert.rejects(activationHold(),/beta_spend_external_guarantee_unverified/);});
 }finally{global.fetch=savedFetch;await database.close();}
});
after(async()=>db.pool.end());
