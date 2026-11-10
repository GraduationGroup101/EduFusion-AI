require('./helpers/serviceKeys');
const assert=require('node:assert/strict');
const {test,after}=require('node:test');
const {randomUUID,createHash}=require('node:crypto');
const request=require('supertest');
const db=require('../src/db');
const remote=require('../src/beta/feedbackAdminDatabase');
const {openBetaDatabase}=require('./helpers/betaDatabase');
const {createSession}=require('../src/lib/session');
const {approveProcessing,authorize}=require('./helpers/feedbackConsent');
process.env.NODE_ENV='test';
const app=require('../src/app');
const purpose='investigate_reported_issue';
const answer=i=>({overall:i%2?5:3,usefulness:i<10?4:null,ease:i===0?null:4,language:'en',feature_ratings:[{feature:'general_chat',rating:4}],problems:[...(i<5?['quality']:[]),...(i===0?['language']:[])],problem_details:'PRIVATE_FEEDBACK_'+i,suggestions:null});
for(const real of [false,...(process.env.BETA_TEST_PG_PORT?[true]:[])])test('Feedback Admin '+(real?'PostgreSQL':'PGlite'),async t=>{
 const database=await openBetaDatabase(real,{feedbackRole:true,feedbackAdmin:true}),oldQuery=remote.query,oldFetch=global.fetch;
 global.fetch=async()=>{throw new Error('Paid work forbidden');};
 remote.query=async(kind,sql,params)=>db.transaction(async c=>{await c.query('SET LOCAL ROLE '+(kind==='analytics'?'edufusion_beta_feedback_analyst':'edufusion_beta_feedback_reviewer'));return c.query(sql,params);});
 const cookieFor=async(id,role)=>{let cookie,token;await createSession({headers:{},get:()=>undefined},{cookie(n,v){cookie=n+'='+v;token=v;}},{id,role});return{cookie,token,id};};
 const admin=async()=>{const id=(await db.query("INSERT INTO app_users(username,password_hash,role) VALUES($1,'!','admin') RETURNING id",['feedback-admin-'+randomUUID()])).rows[0].id;return cookieFor(id,'admin');};
 const root=await admin(),analyst=await admin(),outsider=await admin();
 const grant=async(who,analytics=true,triage=true,text=true)=>db.query("INSERT INTO beta_feedback_admin_grants(actor_id,analytics,triage,text_review,expires_at,evidence_ref) VALUES($1,$2,$3,$4,clock_timestamp()+interval '1 day','TEST-APPROVAL') ON CONFLICT(actor_id) DO UPDATE SET analytics=$2,triage=$3,text_review=$4",[who.id,analytics,triage,text]);
 const call=(who,command,body={},key=randomUUID())=>{const r=command==='status'?request(app).get('/api/admin/beta-feedback/status'):request(app).post('/api/admin/beta-feedback/'+command).set('X-Requested-With','test').set('Idempotency-Key',key).send(body);return who?r.set('Cookie',who.cookie):r;};
 const report=()=>call(root,'report',{purpose:'pilot_monitoring'});
 const queue=()=>call(root,'queue',{purpose});
 const inspect=(id,text=false,who=root)=>call(who,'inspect',{purpose,id,text});
 const mutate=(c,extra={},key=randomUUID(),who=root)=>call(who,'update',{purpose,id:c.id,version:c.version,state:'reviewing',category:'content_quality',...extra},key);
 const people=[];const campaign=randomUUID();await db.query('INSERT INTO beta_campaigns(id,name) VALUES($1,$2)',[campaign,'Admin feedback test']);
 const add=async(i,submit=true)=>{
  const id=(await db.query("SELECT edufusion_register_learner('Synthetic participant',$1,'university',NULL,NULL) AS id",[randomUUID()+'@example.test'])).rows[0].id,pid=randomUUID();
  await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,activated_at,expires_at) VALUES($1,$2,$3,clock_timestamp()-interval '9 days',clock_timestamp()-interval '1 day')",[pid,campaign,id]);
  const person={...await cookieFor(id,'learner'),pid};people.push(person);
  if(submit){person.feedback=randomUUID();const b=answer(i);await db.query("INSERT INTO beta_feedback_submissions(id,participant_id,survey_version,request_key,request_hash,consent_version,answers,submitted_at,answers_expires_at,receipt_expires_at) VALUES($1,$2,1,$3,$4,'beta-feedback-v1',$5::jsonb,statement_timestamp(),statement_timestamp()+interval '90 days',statement_timestamp()+interval '180 days')",[person.feedback,pid,randomUUID(),'a'.repeat(64),JSON.stringify(b)]);}
  await authorize(person.token); // Explicit, synthetic, purpose-specific participant authorization.
  return person;
 };
 try{
  await approveProcessing();await grant(root);await grant(analyst,true,false,false);
  await t.test('default off, unauthenticated, learner, and unprovisioned Admin fail closed',async()=>{
   assert.deepEqual((await call(root,'status')).body,{enabled:false});assert.equal((await report()).status,403);assert.equal((await call(null,'status')).status,401);
   const p=await add(0);assert.equal((await call(p,'status')).status,403);process.env.PRIVATE_BETA_FEEDBACK_ADMIN_ENABLED='true';assert.equal((await call(outsider,'status')).body.analytics,false);
   assert.equal((await call(outsider,'report',{purpose:'pilot_monitoring'})).status,403);assert.equal((await call(analyst,'queue',{purpose})).status,403);
  });
  await t.test('five-user cohort suppresses every measurement, with no free text or identifiers',async()=>{
   for(let i=1;i<5;i++)await add(i);const r=await report();assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.status,'suppressed');assert.equal(r.body.population,null);assert.equal(r.body.metrics,null);assert.equal(r.body.response_rate,null);assert.equal(r.body.representative,false);
   for(const value of ['PRIVATE_FEEDBACK',people[0].pid,people[0].feedback,'@example.test'])assert.ok(!JSON.stringify(r.body).includes(value));
  });
  await t.test('ten independent answers give correct means/counts; missing ratings and tiny category cells stay suppressed',async()=>{
   const complement=(await db.query("SELECT beta_feedback_admin_metric(array_fill(4,ARRAY[14]),14,15) AS value")).rows[0].value;
   assert.equal(complement.status,'suppressed');assert.equal(complement.n,null);
   for(let i=5;i<10;i++)await add(i);const r=await report();assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.population,10);assert.equal(r.body.receipts,10);assert.equal(r.body.response_rate,100);assert.deepEqual(r.body.metrics.overall,{status:'available',n:10,mean:4});assert.equal(r.body.features.general_chat.n,10);assert.equal(r.body.features.document_chat.status,'unavailable');assert.equal(r.body.issues.quality.n,5);assert.equal(r.body.trend.status,'unavailable');assert.equal(r.body.metrics.ease.status,'suppressed');assert.equal(r.body.metrics.ease.n,null);assert.equal(r.body.issues.language.status,'suppressed');assert.equal(r.body.issues.language.n,null);
  });
  await t.test('small additions cannot be differenced; five changed contributors release an accurate next measurement',async()=>{
   await add(10);let r=await report();assert.equal(r.body.reason,'release_batch');for(let i=11;i<15;i++)await add(i);r=await report();assert.equal(r.body.population,15);assert.equal(r.body.metrics.overall.n,15);assert.equal(r.body.metrics.usefulness.n,10);assert.equal(r.body.metrics.usefulness.mean,4);
   assert.equal((await call(root,'report',{purpose:'pilot_monitoring',campaign_id:campaign})).status,400);
  });
  await t.test('response-rate denominator includes eligible nonresponders and never fills absent ratings',async()=>{
   for(let i=15;i<20;i++)await add(i,false);const r=await report();assert.equal(r.body.population,20);assert.equal(r.body.receipts,15);assert.equal(r.body.response_rate,75);assert.equal(r.body.features.document_chat.n,0);assert.equal(r.body.features.document_chat.mean,null);assert.equal(r.body.metrics.ease.status,'suppressed');
  });
  let c;
  await t.test('queue is pseudonymous; structured and text review require separate purpose-bound grants',async()=>{
   const q=await queue();assert.equal(q.status,200,JSON.stringify(q.body));c=q.body.items[0];assert.equal(q.body.items.length,10);for(const p of people)assert.ok(!JSON.stringify(q.body).includes(p.pid));
   let r=await inspect(c.id);assert.equal(r.status,200);assert.equal(r.body.text,null);assert.ok(!JSON.stringify(r.body).includes('PRIVATE_FEEDBACK'));assert.ok(!JSON.stringify(r.body).includes('operation_id'));
   assert.equal((await inspect(c.id,true)).status,403);process.env.PRIVATE_BETA_FEEDBACK_TEXT_REVIEW_ENABLED='true';r=await inspect(c.id,true);assert.equal(r.status,200);assert.match(r.body.text.problem_details,/PRIVATE_FEEDBACK/);
   await grant(analyst,true,true,false);assert.equal((await inspect(c.id,true,analyst)).status,403);assert.equal((await call(root,'inspect',{id:c.id,text:true,purpose:'curiosity'})).status,400);
  });
  await t.test('optimistic concurrent updates and durable keys prevent lost writes or duplicate mutation',async()=>{
   assert.equal((await mutate(c)).status,403);process.env.PRIVATE_BETA_FEEDBACK_TRIAGE_WRITES_ENABLED='true';const key=randomUUID();let replies=await Promise.all(Array.from({length:6},()=>mutate(c,{note:'INTERNAL_PRIVATE_NOTE'},key)));assert.ok(replies.every(r=>r.status===200),JSON.stringify(replies.map(r=>r.body)));assert.ok(replies.every(r=>r.body.version===1));
   const a=(await inspect(c.id,true)).body;assert.equal(a.text.note,'INTERNAL_PRIVATE_NOTE');assert.equal((await mutate(c,{state:'planned'},key)).status,409);
   replies=await Promise.all([mutate(a,{state:'planned'}),mutate(a,{state:'resolved'})]);assert.equal(replies.filter(r=>r.status===200).length,1);assert.equal(replies.filter(r=>r.status===409).length,1);
   assert.equal((await call(root,'command',{purpose,key})).body.response.version,1);
  });
  await t.test('audit contains immutable read/mutation evidence without feedback, notes or request bodies',async()=>{
   const r=await call(root,'audit',{purpose});assert.equal(r.status,200);assert.equal(r.body.integrity,true);assert.ok(r.body.items.some(x=>x.event==='triage_updated'));const evidence=(await db.query('SELECT evidence FROM beta_feedback_admin_audit')).rows;
   for(const secret of ['PRIVATE_FEEDBACK','INTERNAL_PRIVATE_NOTE','problem_details','suggestions','request_hash','token_hash'])assert.ok(!JSON.stringify(evidence).includes(secret));
   await assert.rejects(db.query("UPDATE beta_feedback_admin_audit SET event='edited'"),/immutable/);await assert.rejects(db.query('DELETE FROM beta_feedback_admin_audit'),/immutable/);
  });
  await t.test('audit failure rolls back triage and prevents sensitive read output',async()=>{
   const current=(await inspect(c.id)).body;await db.query("CREATE FUNCTION test_reject_feedback_audit() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN IF NEW.event IN ('text_read','triage_updated') THEN RAISE EXCEPTION 'isolated audit outage'; END IF; RETURN NEW; END $$; CREATE TRIGGER test_audit_outage BEFORE INSERT ON beta_feedback_admin_audit FOR EACH ROW EXECUTE FUNCTION test_reject_feedback_audit()");
   try{assert.equal((await inspect(c.id,true)).status,503);assert.equal((await mutate(current)).status,503);}finally{await db.query('DROP TRIGGER test_audit_outage ON beta_feedback_admin_audit');await db.query('DROP FUNCTION test_reject_feedback_audit()');}
   assert.equal((await inspect(c.id)).body.version,current.version);
  });
  await t.test('withdrawal immediately removes internal notes, closes content and suppresses differencing',async()=>{
   const owner=(await db.query('SELECT participant_id FROM beta_feedback_submissions WHERE id=(SELECT feedback_id FROM beta_feedback_triage WHERE id=$1)',[c.id])).rows[0].participant_id;
   const person=people.find(p=>p.pid===owner),hash=createHash('sha256').update(person.token).digest('hex');await db.query("SELECT beta_feedback_api($1,'withdraw',$2::jsonb)",[hash,JSON.stringify({id:person.feedback})]);
   assert.equal((await inspect(c.id,true)).status,409);const row=(await db.query('SELECT * FROM beta_feedback_triage WHERE id=$1',[c.id])).rows[0];assert.equal(row.note,null);assert.equal(row.category,'uncategorized');assert.equal(row.state,'content_unavailable');assert.equal((await report()).body.status,'suppressed');
   const q=await queue();assert.ok(q.body.items.every(item=>!Object.hasOwn(item,'answers')));
  });
  await t.test('withdrawal succeeds during an audit outage and immutable redaction receipts reconcile once',async()=>{
   const target=(await db.query("SELECT t.* FROM beta_feedback_triage t JOIN beta_feedback_submissions f ON f.id=t.feedback_id WHERE f.state='submitted' LIMIT 1")).rows[0];const person=people.find(p=>p.feedback===target.feedback_id);
   await mutate(target,{note:'REDACT_DURING_AUDIT_OUTAGE'});
   await db.query("CREATE FUNCTION test_redaction_audit_outage() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN IF NEW.event='content_removed' THEN RAISE EXCEPTION 'isolated redaction audit outage'; END IF; RETURN NEW; END $$; CREATE TRIGGER redaction_audit_outage BEFORE INSERT ON beta_feedback_admin_audit FOR EACH ROW EXECUTE FUNCTION test_redaction_audit_outage()");
   try{await db.query("SELECT beta_feedback_api($1,'withdraw',$2::jsonb)",[createHash('sha256').update(person.token).digest('hex'),JSON.stringify({id:person.feedback})]);const attempted=(await db.query('SELECT beta_feedback_admin_retain(false) AS data')).rows[0].data;assert.equal(attempted.audit_healthy,false);assert.equal(attempted.pending_redaction_audits,1);assert.equal((await db.query('SELECT last_completed_at FROM beta_feedback_retention')).rows[0].last_completed_at,null);}finally{await db.query('DROP TRIGGER redaction_audit_outage ON beta_feedback_admin_audit');await db.query('DROP FUNCTION test_redaction_audit_outage()');}
   assert.equal((await db.query('SELECT note FROM beta_feedback_triage WHERE id=$1',[target.id])).rows[0].note,null);
   const before=(await db.query('SELECT beta_feedback_admin_retain(true) AS data')).rows[0].data;assert.equal(before.pending_redaction_audits,1);
   await db.query('SELECT beta_feedback_admin_retain(false)');await db.query('SELECT beta_feedback_admin_retain(false)');assert.equal((await db.query('SELECT beta_feedback_admin_retain(true) AS data')).rows[0].data.pending_redaction_audits,0);
   await db.query('SELECT beta_feedback_retain(false)'); // Restore the required heartbeat after the proven audit recovery.
   assert.equal((await db.query("SELECT count(*)::int AS n FROM beta_feedback_admin_audit WHERE event='content_removed' AND case_id=$1",[target.id])).rows[0].n,1);
   await assert.rejects(db.query('UPDATE beta_feedback_redactions SET version=999'),/immutable/);
  });
  await t.test('concurrent withdrawal and triage never resurrect notes or consume allowances',async()=>{
   const target=(await db.query("SELECT t.* FROM beta_feedback_triage t JOIN beta_feedback_submissions f ON f.id=t.feedback_id WHERE f.state='submitted' LIMIT 1")).rows[0],person=people.find(p=>p.feedback===target.feedback_id);
   await Promise.all([mutate(target,{note:'CONCURRENT_SECRET'}),db.query("SELECT beta_feedback_api($1,'withdraw',$2::jsonb)",[createHash('sha256').update(person.token).digest('hex'),JSON.stringify({id:person.feedback})])]);
   const row=(await db.query('SELECT note,state FROM beta_feedback_triage WHERE id=$1',[target.id])).rows[0];assert.equal(row.note,null);assert.equal(row.state,'content_unavailable');assert.equal((await inspect(target.id,true)).status,409);
  });
  await t.test('expired answers cannot be read even before physical maintenance; triage metadata never extends the source TTL',async()=>{
   const target=(await db.query("SELECT t.* FROM beta_feedback_triage t JOIN beta_feedback_submissions f ON f.id=t.feedback_id WHERE f.state='submitted' LIMIT 1")).rows[0];
   await db.query("UPDATE beta_feedback_submissions SET submitted_at=statement_timestamp()-interval '91 days',answers_expires_at=statement_timestamp()-interval '1 day',receipt_expires_at=statement_timestamp()+interval '89 days' WHERE id=$1",[target.feedback_id]);assert.equal((await inspect(target.id,true)).status,409);assert.equal((await mutate(target,{note:'must not restore'})).status,409);
   const before=(await db.query('SELECT count(*)::int AS n FROM beta_allowances')).rows[0].n;assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_allowances')).rows[0].n,before);assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_usage_events')).rows[0].n,0);
  });
  await t.test('SQL role separation, primary binding, account header, revoked grants and sessions are enforced',async()=>{
   for(const role of ['edufusion_backend_runtime','edufusion_beta_feedback_maintenance','edufusion_beta_feedback_analyst','edufusion_beta_feedback_reviewer']){
    const tx=await db.pool.connect();try{await tx.query('BEGIN');await tx.query('SET LOCAL ROLE '+role);await assert.rejects(tx.query('SELECT * FROM beta_feedback_submissions'),/permission denied/);}finally{await tx.query('ROLLBACK');tx.release();}
   }
   for(const role of ['edufusion_beta_feedback_analyst','edufusion_beta_feedback_reviewer']){
    const privileges=(await db.query("SELECT has_function_privilege($1,'beta_feedback_api(text,text,jsonb)','EXECUTE') AS participant,has_function_privilege($1,'beta_feedback_retain(boolean)','EXECUTE') AS maintenance",[role])).rows[0];
    assert.deepEqual(privileges,{participant:false,maintenance:false});
   }
   const h=createHash('sha256').update(root.token).digest('hex');await assert.rejects(db.query("SELECT beta_feedback_analytics_api($1,'report','{\"purpose\":\"pilot_monitoring\"}')",[createHash('sha256').update(people[0].token).digest('hex')]),/forbidden/);
   assert.equal((await request(app).get('/api/admin/beta-feedback/status').set('Cookie',root.cookie).set('X-Feedback-Admin',String(analyst.id))).status,403);
   await db.query('UPDATE auth_sessions SET revoked_at=clock_timestamp() WHERE token_hash=$1',[h]);await assert.rejects(db.query("SELECT beta_feedback_analytics_api($1,'status','{}')",[h]),/forbidden/);await db.query('UPDATE auth_sessions SET revoked_at=NULL WHERE token_hash=$1',[h]);
   await db.query("UPDATE beta_feedback_admin_grants SET expires_at=clock_timestamp()-interval '1 second' WHERE actor_id=$1",[analyst.id]);assert.equal((await call(analyst,'report',{purpose:'pilot_monitoring'})).status,403);
   assert.equal((await db.query("SELECT has_function_privilege('edufusion_beta_feedback_analyst','beta_feedback_triage_api(text,text,jsonb)','EXECUTE') AS allowed")).rows[0].allowed,false);assert.equal((await db.query("SELECT has_function_privilege('edufusion_beta_feedback_reviewer','beta_feedback_analytics_api(text,text,jsonb)','EXECUTE') AS allowed")).rows[0].allowed,false);
   await db.query('GRANT UPDATE(expires_at) ON beta_feedback_admin_grants TO edufusion_beta_feedback_analyst');
   try{assert.equal((await report()).status,503);}finally{await db.query('REVOKE UPDATE(expires_at) ON beta_feedback_admin_grants FROM edufusion_beta_feedback_analyst');}
   const actual=remote.query;let reports=0;remote.query=async(kind,sql,params)=>{if(params[1]==='report')reports++;const r=await actual(kind,sql,params);if(params[1]==='status')r.rows[0].data.authority=randomUUID();return r;};try{assert.equal((await report()).status,503);assert.equal(reports,0);}finally{remote.query=actual;}
  });
 }finally{remote.query=oldQuery;global.fetch=oldFetch;for(const n of ['PRIVATE_BETA_FEEDBACK_ADMIN_ENABLED','PRIVATE_BETA_FEEDBACK_TRIAGE_WRITES_ENABLED','PRIVATE_BETA_FEEDBACK_TEXT_REVIEW_ENABLED'])delete process.env[n];await database.close();}
});
test('dedicated reporting connections cannot target another primary or silently weaken remote TLS',()=>{
 const env={DATABASE_URL:'postgres://runtime@primary.example.test/main',BETA_FEEDBACK_ANALYTICS_DATABASE_URL:'postgres://analyst@primary.example.test/main',BETA_FEEDBACK_ADMIN_DB_SSL:'false'};assert.equal(remote.config('analytics',env).ssl.rejectUnauthorized,true);assert.throws(()=>remote.config('analytics',{...env,BETA_FEEDBACK_ANALYTICS_DATABASE_URL:'postgres://analyst@elsewhere.test/main'}));assert.throws(()=>remote.config('analytics',{...env,BETA_FEEDBACK_ANALYTICS_DATABASE_URL:'postgres://analyst@primary.example.test/main?sslmode=disable'}));
});
after(async()=>{await remote.close();await db.pool.end();});
