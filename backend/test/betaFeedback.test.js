require('./helpers/serviceKeys');
const assert=require('node:assert/strict');
const {test,after}=require('node:test');
const {randomUUID,createHash}=require('node:crypto');
const request=require('supertest');
const db=require('../src/db');
const {openBetaDatabase}=require('./helpers/betaDatabase');
const {createSession}=require('../src/lib/session');
const ledger=require('../src/beta/store');
const {policy}=require('../src/beta/policy');
const {run}=require('../scripts/retainBetaFeedback');
const activationHold=require('../src/beta/spend').assertActivation;
process.env.NODE_ENV='test';
const app=require('../src/app');
const body=()=>({survey_version:1,consent_version:'beta-feedback-v1',consent:true,operation_id:null,answers:{overall:4,usefulness:5,ease:null,language:'en',feature_ratings:[{feature:'general_chat',rating:4}],problems:['recovery'],problem_details:'Synthetic issue',suggestions:null}});
for(const real of [false,...(process.env.BETA_TEST_PG_PORT?[true]:[])])test('Participant feedback '+(real?'PostgreSQL':'PGlite'),async t=>{
 const database=await openBetaDatabase(real,{feedbackRole:true}),savedFetch=global.fetch;
 global.fetch=async()=>{throw new Error('No paid network');};
 const fixture=async(beta=true,role='learner')=>{
  const userId=role==='learner'?(await db.query("SELECT edufusion_register_learner('Feedback fixture',$1,'university',NULL,NULL) AS id",[randomUUID()+'@example.test'])).rows[0].id:(await db.query("INSERT INTO app_users(username,password_hash,role) VALUES($1,'!',$2) RETURNING id",['feedback-'+randomUUID(),role])).rows[0].id;
  let cookie,token;await createSession({headers:{},get:()=>undefined},{cookie(n,v){cookie=n+'='+v;token=v;}},{id:userId,role});
  const owner={userId,cookie,token,id:randomUUID()};
  if(beta){const campaign=randomUUID();await db.query('INSERT INTO beta_campaigns(id,name,work_enabled) VALUES($1,$2,true)',[campaign,'Feedback']);await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,activated_at,expires_at,revoked_at) VALUES($1,$2,$3,clock_timestamp(),clock_timestamp()+interval '7 days',NULL)",[owner.id,campaign,userId]);for(const[f,p]of Object.entries(policy))await db.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES($1,$2,$3)',[owner.id,f,p.units]);}return owner;
 };
 const get=(o,path='status')=>request(app).get('/api/beta/feedback/'+path).set('Cookie',o.cookie);
 const post=(o,b=body(),key=randomUUID(),path='')=>request(app).post('/api/beta/feedback/'+path).set('Cookie',o.cookie).set('X-Requested-With','test').set('Idempotency-Key',key).send(b);
 const api=(o,cmd,arg={})=>db.query('SELECT beta_feedback_api($1,$2,$3::jsonb) AS data',[createHash('sha256').update(o.token).digest('hex'),cmd,JSON.stringify(arg)]).then(r=>r.rows[0].data);
 const fresh=()=>db.query('SELECT beta_feedback_retain(false)');
 try{
  const owner=await fixture(),foreign=await fixture(),legacy=await fixture(false),admin=await fixture(false,'admin');
  await t.test('default off; legacy, Admin and guests cannot collect or read participant feedback',async()=>{
   delete process.env.PRIVATE_BETA_FEEDBACK_ENABLED;
   assert.equal((await get(owner)).body.accepting,false);assert.equal((await post(owner)).body.code,'beta_feedback_closed');
   for(const o of [legacy,admin]){assert.equal((await get(o)).status,403);assert.equal((await post(o)).status,403);}
   assert.equal((await request(app).get('/api/beta/feedback/status')).status,401);
   assert.equal((await request(app).get('/api/auth/me').set('Cookie',legacy.cookie)).body.beta_participant,undefined);
   await db.query('ALTER TABLE beta_feedback_submissions RENAME TO beta_feedback_not_installed');try{const s=await get(owner);assert.equal(s.status,200);assert.equal(s.body.available,false);}finally{await db.query('ALTER TABLE beta_feedback_not_installed RENAME TO beta_feedback_submissions');}
  });
  process.env.PRIVATE_BETA_FEEDBACK_ENABLED='true';
  await t.test('retention maintenance is required; stale and future heartbeats fail closed',async()=>{
   assert.equal((await post(owner)).body.code,'beta_feedback_retention_unavailable');
   const dry=(await db.query('SELECT beta_feedback_retain(true) AS r')).rows[0].r;assert.equal(dry.dry_run,true);assert.equal((await get(owner)).body.can_submit,false);
   for(const delta of ["- interval '25 hours'","+ interval '1 hour'"]){await db.query('UPDATE beta_feedback_retention SET last_completed_at=clock_timestamp()'+delta);assert.equal((await get(owner)).body.can_submit,false);}
   await fresh();assert.equal((await get(owner)).body.can_submit,true);
  });
  await t.test('strict bounded consent, ratings and allowlists reject hidden attachments',async()=>{
   const invalid=[];let b=body();b.prompts=['private'];invalid.push(b);b=body();b.consent=false;invalid.push(b);b=body();b.answers.overall=6;invalid.push(b);b=body();b.answers.suggestions='x'.repeat(1001);invalid.push(b);b=body();b.answers.problem_details='\u0001';invalid.push(b);b=body();b.answers.feature_ratings.push(b.answers.feature_ratings[0]);invalid.push(b);b=body();b.answers.problems=['unknown'];invalid.push(b);
   for(const value of invalid)assert.equal((await post(foreign,value)).status,400);
   assert.equal((await post(foreign,body(),'invalid')).status,400);
   await assert.rejects(api(foreign,'submit',{key:randomUUID(),body:{...body(),extra:'no'}}),/beta_feedback_invalid_input/);
   assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_feedback_submissions')).rows[0].n,0);
  });
  // Reset only isolated test abuse counters before the concurrency exercise.
  await db.query("DELETE FROM auth_rate_limits WHERE key LIKE 'beta-feedback-%'");
  process.env.PRIVATE_BETA_ENABLED='true';
  const op=(await ledger.reserve({participantId:foreign.id,feature:'general_message',key:randomUUID(),requestHash:'f'.repeat(64)})).operation;
  await t.test('foreign operation IDs and cross-account reads cannot disclose or attach material',async()=>{
   const b=body();b.operation_id=op.id;assert.equal((await post(owner,b)).status,404);
   assert.deepEqual((await get(owner,'operations')).body.operations,[]);
   const choices=(await get(foreign,'operations')).body.operations;assert.equal(choices[0].id,op.id);assert.deepEqual(Object.keys(choices[0]).sort(),['created_at','feature','id','status']);
  });
  const before=(await db.query('SELECT * FROM beta_allowances ORDER BY participant_id,feature')).rows;
  const key=randomUUID();let receipt;
  await t.test('expired/revoked entitlement can submit once; concurrent requests settle one immutable receipt',async()=>{
   await db.query("UPDATE beta_participants SET activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '2 days',revoked_at=clock_timestamp() WHERE id=$1",[owner.id]);
   const replies=await Promise.all(Array.from({length:8},()=>post(owner,body(),key)));
   assert.equal(replies.filter(r=>r.status===201).length,1,JSON.stringify(replies.map(r=>r.body)));assert.ok(replies.every(r=>[200,201].includes(r.status)));
   receipt=replies[0].body.feedback;assert.ok(replies.every(r=>r.body.feedback.id===receipt.id));assert.equal(receipt.state,'submitted');assert.equal(receipt.operation,null);
   assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_feedback_submissions')).rows[0].n,1);
   assert.deepEqual((await db.query('SELECT * FROM beta_allowances ORDER BY participant_id,feature')).rows,before);
   assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_usage_events')).rows[0].n,1); // fixture reservation only
   await assert.rejects(activationHold(),/beta_spend_external_guarantee_unverified/);
   const ai=await request(app).post('/api/chatbot/chat').set('Cookie',owner.cookie).set('X-Requested-With','test').send({question:'never dispatch'});assert.equal(ai.status,403);assert.equal(ai.body.code,'beta_launch_pending');
  });
  await db.query("DELETE FROM auth_rate_limits WHERE key LIKE 'beta-feedback-%'");
  await t.test('lost acknowledgement recovery, changed input and alternate keys never overwrite answers',async()=>{
   assert.equal((await get(owner,'requests/'+key)).body.feedback.id,receipt.id);
   const changed=body();changed.answers.overall=1;assert.equal((await post(owner,changed,key)).body.code,'beta_feedback_idempotency_conflict');
   assert.equal((await post(owner)).body.code,'beta_feedback_already_submitted');
   assert.equal((await get(foreign,receipt.id)).status,404);assert.equal((await get(foreign,'requests/'+key)).status,404);
   const s=(await get(owner)).body;assert.equal(s.can_submit,false);assert.equal(s.receipt.answers.overall,4);
   const serialized=JSON.stringify(s);for(const field of ['request_hash','request_key','participant_id','token_hash','provider_response','prompt'])assert.ok(!serialized.includes(field));
   delete process.env.PRIVATE_BETA_FEEDBACK_ENABLED;assert.equal((await get(owner,receipt.id)).status,200);assert.equal((await post(owner,body(),key)).body.code,'beta_feedback_closed');process.env.PRIVATE_BETA_FEEDBACK_ENABLED='true';
  });
  await t.test('explicit owned operation link accepts metadata only and no AI state changes',async()=>{
   const b=body();b.operation_id=op.id;b.answers.language='ar';b.answers.suggestions='\u062a\u062c\u0631\u0628\u0629';const r=await post(foreign,b);assert.equal(r.status,201);assert.deepEqual(r.body.feedback.operation,{id:op.id,feature:'general_message'});assert.equal(r.body.feedback.answers.suggestions,b.answers.suggestions);
  });
  await t.test('withdrawal is idempotent, removes content and link, and cannot free another submission slot',async()=>{
   const r=await Promise.all(Array.from({length:4},()=>post(owner,{},randomUUID(),receipt.id+'/withdraw')));assert.ok(r.every(x=>x.status===200&&x.body.feedback.state==='withdrawn'&&x.body.feedback.answers===null));
   assert.equal((await post(foreign,{},randomUUID(),receipt.id+'/withdraw')).status,404);
   assert.equal((await post(owner,body(),key)).body.feedback.answers,null);assert.equal((await post(owner)).status,409);
   assert.equal((await db.query('SELECT answers,operation_id FROM beta_feedback_submissions WHERE id=$1',[receipt.id])).rows[0].answers,null);
  });
  await t.test('competing different keys, stale account headers and storage outages cannot duplicate or leak feedback',async()=>{
   const person=await fixture();const replies=await Promise.all(Array.from({length:8},()=>post(person)));
   assert.equal(replies.filter(r=>r.status===201).length,1);assert.equal(replies.filter(r=>r.status===409).length,7);
   assert.equal((await request(app).get('/api/beta/feedback/status').set('Cookie',person.cookie).set('X-Beta-Participant',foreign.id)).body.code,'beta_identity_changed');
   assert.equal((await get(person,'operations?cursor=invalid')).status,400);
   const query=db.pool.query;db.pool.query=async(sql,...args)=>{if(sql.includes('public.beta_feedback_api'))throw new Error('private SQL and credentials must not escape');return query.call(db.pool,sql,...args);};
   try{const r=await get(person);assert.equal(r.status,503);assert.deepEqual(r.body,{code:'beta_feedback_unavailable'});}finally{db.pool.query=query;}
   assert.equal((await get(person)).body.receipt.answers.overall,4);
  });
  await t.test('SQL capability enforces live sessions and denies direct runtime/maintenance access',async()=>{
   await assert.rejects(db.query("SELECT beta_feedback_api($1,'status','{}')",['0'.repeat(64)]),/beta_feedback_forbidden/);
   await assert.rejects(api(admin,'status'),/beta_feedback_forbidden/);
   assert.equal((await db.query("SELECT has_function_privilege('edufusion_beta_feedback_maintenance','beta_feedback_api(text,text,jsonb)','EXECUTE') AS allowed")).rows[0].allowed,false);
   const tx=await db.pool.connect();try{await tx.query('BEGIN');await tx.query('SET LOCAL ROLE edufusion_backend_runtime');
    await tx.query('SAVEPOINT denied');await assert.rejects(tx.query('SELECT * FROM beta_feedback_submissions'),/permission denied/);await tx.query('ROLLBACK TO denied');
    await assert.rejects(tx.query('SELECT beta_feedback_retain(false)'),/permission denied/);await tx.query('ROLLBACK TO denied');
    await assert.rejects(tx.query('SELECT beta_feedback_actor($1)',[createHash('sha256').update(owner.token).digest('hex')]),/permission denied/);await tx.query('ROLLBACK TO denied');
    assert.equal((await tx.query("SELECT beta_feedback_api($1,'status','{}') AS d",[createHash('sha256').update(owner.token).digest('hex')])).rows[0].d.has_submission,true);
   }finally{await tx.query('ROLLBACK');tx.release();}
   const rls=await db.pool.connect();try{await rls.query('BEGIN');await rls.query('GRANT SELECT ON beta_feedback_submissions TO edufusion_backend_runtime');await rls.query('SET LOCAL ROLE edufusion_backend_runtime');assert.equal((await rls.query('SELECT count(*)::int AS n FROM beta_feedback_submissions')).rows[0].n,0);}finally{await rls.query('ROLLBACK');rls.release();}
   const worker=await db.pool.connect();try{await worker.query('BEGIN');await worker.query('SET LOCAL ROLE edufusion_beta_feedback_maintenance');assert.equal((await run({env:{BETA_FEEDBACK_MAINTENANCE_DATABASE_URL:'postgres://maintenance@localhost/test'},poolFactory:()=>({query:(...args)=>worker.query(...args),end:async()=>{}})})).dry_run,true);await assert.rejects(worker.query('SELECT * FROM beta_feedback_submissions'),/permission denied/);}finally{await worker.query('ROLLBACK');worker.release();}
   await db.query('UPDATE app_users SET is_active=false WHERE id=$1',[owner.userId]);await assert.rejects(api(owner,'status'),/beta_feedback_forbidden/);await db.query('UPDATE app_users SET is_active=true WHERE id=$1',[owner.userId]);
   await db.query('UPDATE auth_sessions SET revoked_at=clock_timestamp() WHERE token_hash=$1',[createHash('sha256').update(owner.token).digest('hex')]);await assert.rejects(api(owner,'status'),/beta_feedback_forbidden/);await db.query('UPDATE auth_sessions SET revoked_at=NULL WHERE token_hash=$1',[createHash('sha256').update(owner.token).digest('hex')]);
  });
  await t.test('read expiry immediately masks answers; dry run, retention and transactional rollback are safe',async()=>{
   await db.query("UPDATE beta_feedback_submissions SET submitted_at=statement_timestamp()-interval '91 days',answers_expires_at=statement_timestamp()-interval '1 day',receipt_expires_at=statement_timestamp()+interval '89 days' WHERE participant_id=$1",[foreign.id]);
   const r=(await get(foreign)).body.receipt;assert.equal(r.state,'expired');assert.equal(r.answers,null);assert.equal(r.operation,null);
   const raw=()=>db.query('SELECT answers FROM beta_feedback_submissions WHERE participant_id=$1',[foreign.id]);assert.ok((await raw()).rows[0].answers);
   await db.query('SELECT beta_feedback_retain(true)');assert.ok((await raw()).rows[0].answers);
   const tx=await db.pool.connect();try{await tx.query('BEGIN');await tx.query('SELECT beta_feedback_retain(false)');await tx.query('ROLLBACK');}finally{tx.release();}assert.ok((await raw()).rows[0].answers);
   await fresh();assert.equal((await raw()).rows[0].answers,null);
   await db.query("UPDATE beta_feedback_submissions SET submitted_at=statement_timestamp()-interval '181 days',answers_expires_at=statement_timestamp()-interval '91 days',receipt_expires_at=statement_timestamp()-interval '1 day' WHERE participant_id=$1",[owner.id]);
   assert.equal((await get(owner,receipt.id)).status,404);await fresh();assert.equal((await get(owner)).body.has_submission,false);
  });
  await t.test('abuse limit and CSRF remain enforced without paid operations',async()=>{
   assert.equal((await request(app).post('/api/beta/feedback/').set('Cookie',owner.cookie).set('Origin','https://evil.test').send(body())).status,403);
   await db.query("DELETE FROM auth_rate_limits WHERE key LIKE 'beta-feedback-%'");const replies=[];for(let i=0;i<11;i++)replies.push(await post(owner,{consent:false}));assert.equal(replies.at(-1).status,429);assert.equal(replies.at(-1).body.code,'beta_feedback_rate_limited');
  });
 }finally{delete process.env.PRIVATE_BETA_FEEDBACK_ENABLED;global.fetch=savedFetch;await database.close();}
});
test('retention runner requires dedicated credentials, defaults to dry-run and refuses privileged roles',async()=>{
 await assert.rejects(run({env:{}}),/Dedicated/);await assert.rejects(run({apply:true,env:{}}),/disabled/);
 for(const override of [{privileged:true},{runtime:true},{data_access:true},{maintenance:false}])await assert.rejects(run({env:{BETA_FEEDBACK_MAINTENANCE_DATABASE_URL:'postgres://worker@localhost/test'},poolFactory:()=>({query:async()=>({rows:[{privileged:false,runtime:false,maintenance:true,...override}]}),end:async()=>{}})}),/least-privilege/);
 let params,config;const result=await run({env:{BETA_FEEDBACK_MAINTENANCE_DATABASE_URL:'postgres://worker@db.example.test/test'},poolFactory:c=>{config=c;return{query:async(sql,p)=>{if(p){params=p;return{rows:[{result:{dry_run:p[0]}}]};}return{rows:[{privileged:false,runtime:false,maintenance:true}]};},end:async()=>{}};}});assert.equal(config.ssl.rejectUnauthorized,true);assert.deepEqual(params,[true]);assert.equal(result.dry_run,true);
});
after(async()=>db.pool.end());
