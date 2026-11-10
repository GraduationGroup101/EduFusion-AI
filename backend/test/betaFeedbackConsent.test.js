require('./helpers/serviceKeys');
const assert=require('node:assert/strict');
const {test,after}=require('node:test');
const {randomUUID,createHash}=require('node:crypto');
const request=require('supertest');
const db=require('../src/db');
const remote=require('../src/beta/feedbackAdminDatabase');
const {openBetaDatabase}=require('./helpers/betaDatabase');
const {approveProcessing,authorize,command}=require('./helpers/feedbackConsent');
const {createSession}=require('../src/lib/session');
const notice=require('../src/beta/feedbackProcessingNotice.json');
process.env.NODE_ENV='test';
const app=require('../src/app');
const purpose='investigate_reported_issue';
for(const real of [false,...(process.env.BETA_TEST_PG_PORT?[true]:[])])test('Versioned feedback consent '+(real?'PostgreSQL':'PGlite'),async t=>{
 const database=await openBetaDatabase(real,{feedbackRole:true,feedbackAdmin:true}),oldQuery=remote.query,oldFetch=global.fetch;
 global.fetch=async()=>{throw new Error('No paid network');};
 remote.query=async(kind,sql,args)=>db.transaction(async c=>{await c.query('SET LOCAL ROLE '+(kind==='analytics'?'edufusion_beta_feedback_analyst':'edufusion_beta_feedback_reviewer'));return c.query(sql,args);});
 const campaign=randomUUID();await db.query('INSERT INTO beta_campaigns(id,name) VALUES($1,$2)',[campaign,'Synthetic consent']);
 const session=async(id,role)=>{let cookie,token;await createSession({headers:{},get:()=>undefined},{cookie(n,v){cookie=n+'='+v;token=v;}},{id,role});return{id,cookie,token};};
 const participant=async(submit=true,rating=4)=>{
  const id=(await db.query("SELECT edufusion_register_learner('Synthetic',$1,'university',NULL,NULL) AS id",[randomUUID()+'@example.test'])).rows[0].id,pid=randomUUID();
  await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,activated_at,expires_at) VALUES($1,$2,$3,clock_timestamp()-interval '8 days',clock_timestamp()-interval '1 day')",[pid,campaign,id]);
  const p={...await session(id,'learner'),pid};
  if(submit){p.feedback=randomUUID();await db.query("INSERT INTO beta_feedback_submissions(id,participant_id,survey_version,request_key,request_hash,consent_version,answers,submitted_at,answers_expires_at,receipt_expires_at) VALUES($1,$2,1,$3,$4,'beta-feedback-v1',$5::jsonb,statement_timestamp(),statement_timestamp()+interval '90 days',statement_timestamp()+interval '180 days')",[p.feedback,pid,randomUUID(),'e'.repeat(64),JSON.stringify({overall:rating,usefulness:null,ease:3,language:'en',feature_ratings:[],problems:['usability'],problem_details:'PRIVATE_TEXT',suggestions:null})]);}
  return p;
 };
 const adminId=(await db.query("INSERT INTO app_users(username,password_hash,role) VALUES($1,'!','admin') RETURNING id",['consent-admin-'+randomUUID()])).rows[0].id;
 const admin=await session(adminId,'admin');await db.query("INSERT INTO beta_feedback_admin_grants VALUES($1,true,true,true,clock_timestamp()+interval '1 day','SYNTHETIC-GRANT')",[admin.id]);
 const post=(p,path,body,key=randomUUID())=>request(app).post('/api/beta/feedback/consent/'+path).set('Cookie',p.cookie).set('X-Requested-With','test').set('Idempotency-Key',key).send(body);
 const get=p=>request(app).get('/api/beta/feedback/consent/status').set('Cookie',p.cookie);
 const staff=(cmd,body={purpose})=>request(app).post('/api/admin/beta-feedback/'+cmd).set('Cookie',admin.cookie).set('X-Requested-With','test').set('Idempotency-Key',randomUUID()).send(body);
 const choices=(s,extra={})=>({offer_id:s.offer_id||null,notice_version:s.notice_version,notice_hash:s.notice_hash,language:'en',analytics:true,manual_review:false,text_review:false,...extra});
 const people=[];let owner,old,offer,caseId,ownerKey;
 try{
  owner=await participant();old=await participant(true,1);
  await t.test('proposed bilingual notice is immutable and flags/grants cannot authorize processing',async()=>{
   const s=(await get(owner)).body;assert.deepEqual(s.notice,notice);assert.match(s.notice_hash,/^[a-f0-9]{64}$/);assert.equal(s.accepting,false);assert.equal(s.current,null);
   assert.equal((await post(owner,'offer',{})).status,403);
   process.env.PRIVATE_BETA_FEEDBACK_ADMIN_ENABLED='true';process.env.PRIVATE_BETA_FEEDBACK_TEXT_REVIEW_ENABLED='true';process.env.PRIVATE_BETA_FEEDBACK_TRIAGE_WRITES_ENABLED='true';
   assert.equal((await staff('report',{purpose:'pilot_monitoring'})).body.code,'beta_feedback_admin_processing_closed');assert.equal((await staff('queue')).status,403);
   const hash=createHash('sha256').update(admin.token).digest('hex');assert.equal((await db.query("SELECT beta_feedback_analytics_api($1,'report','{\"purpose\":\"pilot_monitoring\"}') AS d",[hash])).rows[0].d.error,'beta_feedback_admin_processing_closed');
   await assert.rejects(db.query("UPDATE beta_feedback_notices SET content='{}'"),/immutable/);
   assert.equal((await db.query('SELECT count(*)::int n FROM beta_feedback_consents')).rows[0].n,0);
   await db.query('UPDATE beta_feedback_processing_holds SET blocked=false');
   await db.query('SELECT beta_feedback_retain(false)');
   await db.query("INSERT INTO beta_feedback_processing_approvals(notice_version,notice_hash,policy_ref,mechanism_ref,privacy_ref,activation_ref,valid_from,expires_at) SELECT version,content_hash,'SYNTHETIC-EXPIRED','SYNTHETIC-MECHANISM','SYNTHETIC-PRIVACY','SYNTHETIC-ACTIVATION',clock_timestamp()-interval '2 days',clock_timestamp()-interval '1 day' FROM beta_feedback_notices");
   assert.equal((await get(owner)).body.processing_ready,false,'an expired approval does not satisfy readiness');

  });
  await t.test('historical v1 stays excluded even after operational prerequisites and reviewer flags are satisfied',async()=>{
   await approveProcessing();assert.equal((await staff('queue')).body.items.length,0);const r=(await staff('report',{purpose:'pilot_monitoring'})).body;assert.equal(r.status,'suppressed');assert.equal(r.population,null);
   assert.equal((await get(owner)).body.accepting,false);assert.equal((await post(owner,'offer',{})).status,403);
   const s=(await get(old)).body;assert.equal((await post(old,'choice',choices(s,{analytics:false}))).status,200);
   assert.equal((await get(old)).body.eligible.analytics,false);
   process.env.PRIVATE_BETA_FEEDBACK_PROCESSING_CONSENT_ENABLED='true';
  });
  await t.test('explicit purpose choices bind exact offered notice and owned existing feedback without changing original retention',async()=>{
   const before=(await db.query('SELECT * FROM beta_feedback_submissions WHERE id=$1',[owner.feedback])).rows[0];
   offer=(await post(owner,'offer',{})).body;assert.equal(offer.feedback_id,owner.feedback);
   assert.equal((await post(owner,'choice',choices(offer,{notice_hash:'0'.repeat(64)}))).status,400);
   assert.equal((await post(old,'choice',choices(offer))).body.code,'beta_feedback_consent_stale');
   assert.equal((await post(owner,'choice',choices(offer,{offer_id:null}))).body.code,'beta_feedback_consent_stale');
   assert.equal((await post(owner,'choice',choices(offer,{text_review:true}))).status,400);
   const key=ownerKey=randomUUID(),b=choices(offer);const replies=await Promise.all(Array.from({length:6},()=>post(owner,'choice',b,key)));assert.ok(replies.every(r=>r.status===200),JSON.stringify(replies.map(r=>r.body)));
   assert.equal((await db.query('SELECT count(*)::int n FROM beta_feedback_consents WHERE participant_id=$1',[owner.pid])).rows[0].n,1);
   assert.equal((await post(owner,'choice',b)).body.code,'beta_feedback_consent_stale');
   assert.equal((await request(app).get('/api/beta/feedback/consent/requests/'+key).set('Cookie',old.cookie)).status,404);
   const after=(await db.query('SELECT * FROM beta_feedback_submissions WHERE id=$1',[owner.feedback])).rows[0];assert.deepEqual(after,before);assert.equal(after.consent_version,'beta-feedback-v1');
   assert.equal((await staff('queue')).body.items.length,0);
   const stored=(await db.query('SELECT * FROM beta_feedback_consents WHERE participant_id=$1',[owner.pid])).rows[0];assert.ok(stored.offered_at);for(const bad of ['PRIVATE_TEXT','token_hash','@example.test','password'])assert.ok(!JSON.stringify(stored).includes(bad));
   await assert.rejects(db.query('UPDATE beta_feedback_consents SET analytics=false'),/immutable/);
   await assert.rejects(db.query('DELETE FROM beta_feedback_consents'),/immutable/);
  });
  await t.test('manual structured review and optional text/note review need independent participant choices',async()=>{
   await authorize(owner.token,{analytics:true,manual_review:true,text_review:false});
   caseId=(await staff('queue')).body.items[0].id;
   const a=(await staff('inspect',{purpose,id:caseId,text:false})).body;assert.equal(a.text,null);assert.equal(a.ratings.overall,4);
   assert.equal((await staff('inspect',{purpose,id:caseId,text:true})).status,403);
   assert.equal((await staff('update',{purpose,id:caseId,version:a.version,state:'reviewing',category:'usability',note:'NO_PERMISSION'})).status,403);
   await authorize(owner.token);
   const text=(await staff('inspect',{purpose,id:caseId,text:true})).body;assert.equal(text.text.problem_details,'PRIVATE_TEXT');
  });
  await t.test('mixed consent versions exclude unconsented ratings and keep truthful denominators/suppression',async()=>{
   for(let i=0;i<9;i++){const p=await participant();await authorize(p.token);people.push(p);}
   const r=(await staff('report',{purpose:'pilot_monitoring'})).body;assert.equal(r.population,10);assert.equal(r.receipts,10);assert.equal(r.metrics.overall.mean,4);assert.equal(r.metrics.overall.n,10);assert.equal(r.denominator,'current_authorized_beta_learners');assert.equal(r.numerator,'authorized_live_feedback_receipts');assert.ok(!JSON.stringify(r).includes('PRIVATE_TEXT'));
   for(let i=0;i<5;i++){const p=await participant(false);await authorize(p.token);people.push(p);}
   const next=(await staff('report',{purpose:'pilot_monitoring'})).body;assert.equal(next.population,15);assert.equal(next.receipts,10);assert.equal(next.response_rate,66.7);
  });
  await t.test('withdrawal fences old offers, old success receipts and concurrent triage; re-consent cannot revive deleted answers',async()=>{
   const pending=(await post(owner,'offer',{})).body;
   const before=(await staff('inspect',{purpose,id:caseId})).body;
   const replies=await Promise.all([post(owner,'withdraw',{language:'ar'}),staff('update',{purpose,id:caseId,version:before.version,state:'reviewing',category:'usability',note:'PRIVATE_NOTE'})]);assert.equal(replies[0].status,200);
   assert.equal((await get(owner)).body.eligible.manual_review,false);
   const recovered=await request(app).get('/api/beta/feedback/consent/requests/'+ownerKey).set('Cookie',owner.cookie);assert.equal(recovered.body.eligible.analytics,false);assert.equal((await staff('inspect',{purpose,id:caseId,text:true})).status,409);
   const triage=(await db.query('SELECT * FROM beta_feedback_triage WHERE id=$1',[caseId])).rows[0];assert.equal(triage.note,null);assert.equal(triage.state,'content_unavailable');
   assert.equal((await post(owner,'choice',choices(pending))).body.code,'beta_feedback_consent_stale');
   assert.equal((await staff('report',{purpose:'pilot_monitoring'})).body.reason,'consent_release_hold');
   const audit=(await staff('audit')).body;assert.equal(audit.integrity,true);assert.ok(!JSON.stringify(audit.items).includes(caseId),'ineligible case references are redacted from audit projections');

   await authorize(owner.token);assert.equal((await get(owner)).body.eligible.manual_review,true);assert.equal((await staff('inspect',{purpose,id:caseId})).body.state,'new');
   await command(owner.token,'withdraw',{id:owner.feedback});assert.equal((await get(owner)).body.eligible.analytics,false);
   assert.equal((await post(owner,'offer',{})).body.code,'beta_feedback_content_unavailable');
   assert.equal((await db.query('SELECT answers FROM beta_feedback_submissions WHERE id=$1',[owner.feedback])).rows[0].answers,null);
  });
  await t.test('rollback leaves no decision or consumed offer; deletion cascades preserve existing privacy behavior',async()=>{
   const p=people[4],offered=await command(p.token,'consent_offer'),key=randomUUID();
   const hash=createHash('sha256').update(p.token).digest('hex');
   const before=(await get(p)).body.current.id,tx=await db.pool.connect();
   try{await tx.query('BEGIN');await tx.query('SET LOCAL ROLE edufusion_backend_runtime');await tx.query("SELECT beta_feedback_api($1,'consent_choice',$2::jsonb)",[hash,JSON.stringify({...choices(offered),key})]);await tx.query('ROLLBACK');}finally{tx.release();}
   assert.equal((await get(p)).body.current.id,before);
   const current=await command(p.token,'consent_choice',{...choices(offered),key});assert.notEqual(current.current.id,before);
   await db.query('DELETE FROM beta_participants WHERE id=$1',[p.pid]);
   assert.equal((await db.query('SELECT count(*)::int n FROM beta_feedback_consents WHERE participant_id=$1',[p.pid])).rows[0].n,0);
  });
  await t.test('expiry, revocation and refusal cannot fall back to an older authorization',async()=>{
   const p=people[0];const offered=await command(p.token,'consent_offer');await post(p,'withdraw',{language:'en'});
   await db.query('UPDATE beta_participants SET revoked_at=clock_timestamp() WHERE id=$1',[p.pid]);await db.query('UPDATE beta_participants SET revoked_at=NULL WHERE id=$1',[p.pid]);assert.equal((await get(p)).body.eligible.analytics,false);
   assert.equal((await post(p,'choice',choices(offered))).body.code,'beta_feedback_consent_stale');
   await authorize(p.token);await db.query('UPDATE app_users SET is_active=false WHERE id=$1',[p.id]);await db.query('UPDATE app_users SET is_active=true WHERE id=$1',[p.id]);assert.equal((await get(p)).body.eligible.analytics,false);
   const q=people[1];await db.query("UPDATE beta_feedback_submissions SET submitted_at=statement_timestamp()-interval '91 days',answers_expires_at=statement_timestamp()-interval '1 day',receipt_expires_at=statement_timestamp()+interval '89 days' WHERE id=$1",[q.feedback]);assert.equal((await get(q)).body.eligible.analytics,false);assert.equal((await post(q,'offer',{})).status,409);
   // A latest expired refusal must never expose an earlier unexpired grant after retention.
   const c=(await db.query('SELECT * FROM beta_feedback_consents WHERE participant_id=$1 ORDER BY id DESC LIMIT 1',[people[2].pid])).rows[0];
   await db.query("INSERT INTO beta_feedback_consents(participant_id,request_key,request_hash,notice_version,notice_hash,language,feedback_id,scope,analytics,manual_review,text_review,action,recorded_at,expires_at) VALUES($1,$2,$3,$4,$5,'en',$6,'existing',false,false,false,'choice',clock_timestamp()-interval '2 days',clock_timestamp()-interval '1 day')",[c.participant_id,randomUUID(),'a'.repeat(64),c.notice_version,c.notice_hash,c.feedback_id]);
   assert.equal((await get(people[2])).body.eligible.analytics,false);await db.query('SELECT beta_feedback_retain(false)');assert.equal((await get(people[2])).body.eligible.analytics,false);
  });
  await t.test('concurrent account revocation and a case-locked review have no lock inversion',async()=>{
   const p=await participant();await authorize(p.token);
   const c=(await db.query("INSERT INTO beta_feedback_triage(feedback_id,note) VALUES($1,'REVOKED_NOTE') RETURNING *",[p.feedback])).rows[0];
   if(real){
    const tx=await db.pool.connect(),revoker=await db.pool.connect();
    try{
     await tx.query('BEGIN');await tx.query('SELECT pg_advisory_xact_lock(7947034)');
     await tx.query('SELECT id FROM beta_feedback_submissions WHERE id=$1 FOR SHARE',[p.feedback]);
     await tx.query('SELECT id FROM beta_feedback_triage WHERE id=$1 FOR UPDATE',[c.id]);
     await revoker.query('BEGIN');await revoker.query('SELECT id FROM beta_participants WHERE id=$1 FOR UPDATE',[p.pid]);
     const checked=tx.query("SELECT beta_feedback_processing_eligible($1,'manual_review',$2) AS eligible",[p.pid,p.feedback]).then(value=>({value}),error=>({error}));
     await revoker.query('UPDATE beta_participants SET revoked_at=clock_timestamp() WHERE id=$1',[p.pid]);
     await revoker.query('COMMIT');const result=await checked;assert.ifError(result.error);assert.equal(result.value.rows[0].eligible,false);
    }finally{await revoker.query('ROLLBACK');revoker.release();await tx.query('ROLLBACK');tx.release();}
   }else await db.query('UPDATE beta_participants SET revoked_at=clock_timestamp() WHERE id=$1',[p.pid]);
   assert.equal((await get(p)).body.eligible.text_review,false);
   await db.query('SELECT beta_feedback_admin_retain(false)');
   const row=(await db.query('SELECT * FROM beta_feedback_triage WHERE id=$1',[c.id])).rows[0];assert.equal(row.note,null);assert.equal(row.state,'content_unavailable');
  });
  await t.test('account/session ownership, stale offers, credential privileges and operational holds fail closed',async()=>{
   const p=people[3],s=await command(p.token,'consent_offer');await db.query("UPDATE beta_feedback_consent_offers SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",[s.offer_id]);assert.equal((await post(p,'choice',choices(s))).body.code,'beta_feedback_consent_stale');
   const stolen=await request(app).post('/api/beta/feedback/consent/withdraw').set('Cookie',old.cookie).set('X-Requested-With','test').set('X-Beta-Participant',owner.pid).set('Idempotency-Key',randomUUID()).send({language:'en'});assert.equal(stolen.body.code,'beta_identity_changed');
   for(const role of ['edufusion_backend_runtime','edufusion_beta_feedback_analyst','edufusion_beta_feedback_reviewer','edufusion_beta_feedback_maintenance']){
    const row=(await db.query("SELECT has_function_privilege($1,'beta_feedback_participant_v1(text,text,jsonb)','EXECUTE') hidden,has_function_privilege($1,'beta_feedback_processing_eligible(uuid,text,uuid)','EXECUTE') helper,has_table_privilege($1,'beta_feedback_consents','SELECT,INSERT,UPDATE,DELETE') direct,has_table_privilege($1,'beta_feedback_processing_approvals','INSERT,UPDATE') approval",[role])).rows[0];assert.deepEqual(row,{hidden:false,helper:false,direct:false,approval:false});
   }
   await db.query('UPDATE beta_feedback_processing_holds SET blocked=true');assert.equal((await staff('queue')).status,403);assert.equal((await get(p)).body.accepting,false);
   delete process.env.PRIVATE_BETA_FEEDBACK_PROCESSING_CONSENT_ENABLED;assert.equal((await post(p,'withdraw',{language:'en'})).status,200);
   const evidence=(await db.query('SELECT evidence FROM beta_feedback_admin_audit')).rows;assert.ok(!JSON.stringify(evidence).includes('PRIVATE_TEXT'));assert.ok(!JSON.stringify(evidence).includes('PRIVATE_NOTE'));
   assert.equal((await db.query('SELECT count(*)::int n FROM beta_usage_events')).rows[0].n,0);
  });
 }finally{remote.query=oldQuery;global.fetch=oldFetch;for(const key of ['PRIVATE_BETA_FEEDBACK_PROCESSING_CONSENT_ENABLED','PRIVATE_BETA_FEEDBACK_ADMIN_ENABLED','PRIVATE_BETA_FEEDBACK_TEXT_REVIEW_ENABLED','PRIVATE_BETA_FEEDBACK_TRIAGE_WRITES_ENABLED'])delete process.env[key];await database.close();}
});
after(async()=>{await remote.close();await db.pool.end();});
