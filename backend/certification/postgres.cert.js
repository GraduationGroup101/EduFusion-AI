// Explicitly invoked by the isolated PostgreSQL 18 CI job, never app startup.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const { openCluster, replay } = require('./disposable');
const { root, manifest, verifyPackage, digest } = require('./package');
const { primaryRoles, studyRoles, providerRoles, provision, quote } = require('./profiles');
const { inspect } = require('./capabilities');
const runtime = 'edufusion_backend_runtime';
const id = () => randomUUID();
const auth = 'd'.repeat(64);
const denied = (pool, sql, args) => assert.rejects(pool.query(sql,args), { code: '42501' });
async function readonlyLegacy(pool) {
  await pool.query(`SELECT owner_key,session_id,messages FROM edufusion_chat_history WHERE owner_key='user:1';
    SELECT job_id,kind,content FROM edufusion_lecture_transcripts;
    SELECT id,owner_key,questions FROM edufusion_lecture_quizzes;
    SELECT id,username,role FROM app_users;
    SELECT id_student,student_name,pin_hash FROM students`);
}
async function ready(pool, legacy = false) {
  const module = { exports: {} };
  const names = (legacy ? manifest.legacy.migrations : manifest.migrations.primary.map(e=>path.basename(e.path)));
  const file = path.join(root, legacy ? manifest.legacy.readiness.fixture : 'backend/src/db/readiness.js');
  vm.runInNewContext(fs.readFileSync(file,'utf8'), { module, __dirname: path.dirname(file), require: name => {
    if (name === 'node:fs') return { readdirSync: () => names };
    if (name === 'node:path') return path;
    if (name === './index') return { readQuery: pool.query.bind(pool) };
    throw new Error('unexpected readiness dependency');
  } }, { filename: file });
  await module.exports.assertDatabaseReady();
}
async function seedLegacy(owner) {
  await owner.query(`INSERT INTO app_users(username,password_hash,role) VALUES('synthetic-admin','!','admin');
    INSERT INTO students(id_student,student_name,pin_hash,pin_format) VALUES(70001,'Synthetic student','!','bcrypt');
    INSERT INTO edufusion_chat_history(owner_key,session_id,messages,expires_at) VALUES('user:1','saved','[{"role":"assistant","content":"SYNTHETIC_SAVED"}]',now()+interval '1 day');
    INSERT INTO edufusion_lecture_transcripts(job_id,kind,content) VALUES('synthetic-archive','cleaned','SYNTHETIC_TRANSCRIPT');
    INSERT INTO edufusion_lecture_quizzes(id,owner_key,job_id,language,questions) VALUES('${id()}','user:1','synthetic-archive','en','[]');
    INSERT INTO auth_sessions(token_hash,app_user_id,idle_expires_at,absolute_expires_at) SELECT '${auth}',id,now()+interval '1 day',now()+interval '2 days' FROM app_users WHERE username='synthetic-admin'`);
}
async function seedBeta(owner, feedback = false) {
  const campaign = id(), participant = id(), operation = id();
  const user = (await owner.query("SELECT edufusion_register_learner('Synthetic','certification@example.test','university',NULL,NULL) AS id")).rows[0].id;
  await owner.query('INSERT INTO beta_campaigns(id,name) VALUES($1,$2)',[campaign,'Synthetic closed campaign']);
  await owner.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,activated_at,expires_at) VALUES($1,$2,$3,now()-interval '8 days',now()-interval '1 day')",[participant,campaign,user]);
  await owner.query("INSERT INTO beta_allowances(participant_id,feature,base_units,reserved_units) VALUES($1,'general_message',15,1)",[participant]);
  await owner.query("INSERT INTO beta_operations(id,participant_id,feature) VALUES($1,$2,'general_message')",[operation,participant]);
  await owner.query("INSERT INTO beta_usage_events(operation_id,event) VALUES($1,'reserved')",[operation]);
  await owner.query("INSERT INTO beta_operation_keys(participant_id,request_key,request_hash,operation_id) VALUES($1,'synthetic-retry',$2,$3)",[participant,'a'.repeat(64),operation]);
  if (feedback) await owner.query(`INSERT INTO beta_feedback_submissions(id,participant_id,survey_version,request_key,request_hash,consent_version,answers,submitted_at,answers_expires_at,receipt_expires_at)
    VALUES($1,$2,1,gen_random_uuid(),$3,'beta-feedback-v1',$4::jsonb,statement_timestamp(),statement_timestamp()+interval '90 days',statement_timestamp()+interval '180 days')`,
  [id(),participant,'b'.repeat(64),JSON.stringify({overall:4,usefulness:3,ease:4,language:'en',feature_ratings:[],problems:[],problem_details:null,suggestions:null})]);
  return { participant, operation, user };
}
async function fingerprint(pool, names) {
  const result = {};
  for (const table of names) result[table] = (await pool.query(`SELECT to_jsonb(t) AS data FROM ${quote(table)} t ORDER BY to_jsonb(t)::text`)).rows.map(r=>r.data);
  return result;
}

test('three-database restricted credential certification (disposable PostgreSQL 18 only)', { timeout: 180000 }, async t => {
  verifyPackage();
  const cluster = await openCluster();
  let primary, learning, provider, accounts = {}, beta;
  try {
    await t.test('missing roles permit schema installation but late provisioning cannot recover skipped grants', async () => {
      const d = await cluster.database('primary'); await replay(d);
      await cluster.roles();
      await provision(d.owner,'primary');
      const login = await cluster.credential(d,runtime);
      const check = await inspect(login.pool,'primary',runtime);
      assert.ok(check.violations.includes('function:beta_feedback_api(text,text,jsonb)'));
      await denied(login.pool,"SELECT beta_feedback_api(NULL,'status','{}')");
      await replay(d); // Name-only replay intentionally cannot repair conditional grants.
      await denied(login.pool,"SELECT beta_feedback_api(NULL,'status','{}')");
      await assert.rejects(ready(login.pool),{code:'42501'}); // Legacy conditional grants were skipped too.
    });
    await t.test('owner migration principal has no cluster administration; complete baseline replay is repeatable', async () => {
      primary = await cluster.database('primary'); learning = await cluster.database('learning'); provider = await cluster.database('provider');
      for (const d of [primary,learning,provider]) {
        assert.equal((await d.owner.query('SELECT rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls AS unsafe FROM pg_roles WHERE rolname=current_user')).rows[0].unsafe,false);
        await denied(d.owner,"CREATE ROLE forbidden_certificate_role");
        await replay(d); await replay(d);
        if(d.kind!=='primary') {
          const role=d.kind==='learning'?studyRoles[0]:providerRoles[0];
          const missing=await cluster.credential(d,role);
          await denied(missing.pool,'SELECT * FROM '+(d.kind==='learning'?'beta_study_jobs':'beta_video_operations'));
        }
        await provision(d.owner,d.kind);
      }
      assert.equal((await primary.owner.query('SELECT count(*)::int n FROM edufusion_schema_migrations')).rows[0].n,manifest.migrations.primary.length);
      assert.equal((await learning.owner.query('SELECT count(*)::int n FROM study_schema_migrations')).rows[0].n,6);
      assert.equal((await provider.owner.query('SELECT count(*)::int n FROM dbcert_provider_migrations')).rows[0].n,1);
      await seedLegacy(primary.owner); beta = await seedBeta(primary.owner,true);
    });
    await t.test('all capabilities use real isolated LOGIN credentials with exact Beta table/column/function/sequence ACLs', async () => {
      for (const [d, roles] of [[primary,primaryRoles],[learning,[...studyRoles,'edufusion_beta_operator']],[provider,providerRoles]]) {
        for (const role of roles) {
          const a = await cluster.credential(d,role); accounts[d.kind+':'+role] = a;
          const check = await inspect(a.pool,d.kind,role);
          assert.deepEqual(check.violations,[],d.kind+':'+role+' '+JSON.stringify(check));
          const sequences=(await a.pool.query(`SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='S'
            AND has_sequence_privilege(current_user,oid,'USAGE,SELECT,UPDATE') ORDER BY relname`)).rows.map(r=>r.relname);
          assert.deepEqual(sequences,d.kind==='primary'&&role===runtime?['auth_identities_id_seq']:[]);
          t.diagnostic(`${d.kind}/${role}: ${check.columns} column ACLs, ${check.executable.length} Beta functions, no direct Beta sequences`);
          for (const sql of ['CREATE TABLE public.forbidden_probe(id int)','CREATE SCHEMA forbidden_probe',
            'CREATE TEMP TABLE forbidden_temp(id int)','CREATE ROLE forbidden_probe', 'CREATE DATABASE forbidden_probe',
            "ALTER SYSTEM SET work_mem='8MB'", "SELECT pg_read_file('postgresql.conf')",
            'ALTER TABLE beta_'+(d.kind==='provider'?'video_operations':d.kind==='learning'?'study_jobs':'operations')+' ADD COLUMN forbidden int',
            'SET ROLE '+quote(d.ownerName)]) await denied(a.pool,sql);
          const other = role===runtime?'edufusion_beta_operator':runtime;
          await denied(a.pool,'SET ROLE '+other);
          await denied(a.pool,'SET ROLE '+role);
        }
      }
    });
    await t.test('runtime can lock quota rows and read saved material but cannot change identities, limits, evidence or academic data', async () => {
      const p = accounts['primary:'+runtime].pool;
      await ready(p); await ready(p,true); await readonlyLegacy(p);
      const tx = await p.connect();
      try { await tx.query('BEGIN');
        await tx.query('SELECT * FROM beta_participants WHERE id=$1 FOR UPDATE',[beta.participant]);
        await tx.query('UPDATE beta_allowances SET reserved_units=reserved_units WHERE participant_id=$1',[beta.participant]);
        await tx.query('COMMIT');
      } catch(e) { await tx.query('ROLLBACK'); throw e; } finally { tx.release(); }
      for (const sql of ["UPDATE beta_participants SET id=gen_random_uuid()",'UPDATE beta_campaigns SET id=gen_random_uuid()',
        'UPDATE beta_allowances SET base_units=100','UPDATE beta_allowances SET extra_units=100',
        'DELETE FROM beta_usage_events','TRUNCATE beta_operations',"UPDATE beta_operations SET source_options='{}'",
        'SELECT * FROM beta_feedback_submissions','SELECT * FROM beta_feedback_consents','SELECT * FROM beta_feedback_processing_approvals',
        'SELECT * FROM beta_feedback_admin_grants','SELECT * FROM beta_operator_audit','UPDATE beta_spend_fund SET paused=false',
        "SELECT nextval('beta_feedback_consents_id_seq')",'DELETE FROM students',"UPDATE enrollments SET final_result='Pass'",
        "SELECT nextval('enrollments_id_seq')"]) await denied(p,sql);
      await p.query("SELECT beta_spend_runtime_fund()");
      await p.query('INSERT INTO beta_operator_incidents(target_kind,target_id,code) VALUES($1,$2,$3)',['operation',beta.operation,'provider_failure']);
    });
    await t.test('runtime onboarding can create only a restricted account and cannot issue it a paid invitation', async () => {
      const p = accounts['primary:'+runtime].pool;
      const tx = await p.connect();
      try {
        await tx.query('BEGIN');
        const { id: ownerId } = (await tx.query(`SELECT edufusion_register_early_access_learner(
          'Synthetic account only','account-only@example.test','university') AS id`)).rows[0];
        assert.deepEqual((await tx.query('SELECT role,is_active,early_access_only FROM app_users WHERE id=$1',[ownerId])).rows[0],
          { role: 'learner', is_active: false, early_access_only: true });
        await tx.query('SAVEPOINT invalid_trial_scope');
        await assert.rejects(tx.query(`INSERT INTO auth_sessions(token_hash,app_user_id,idle_expires_at,absolute_expires_at,early_access_trial)
          VALUES($1,$2,now()+interval '1 hour',now()+interval '1 day',true)`,['e'.repeat(64),ownerId]),{code:'23514'});
        await tx.query('ROLLBACK TO SAVEPOINT invalid_trial_scope');
        await tx.query(`INSERT INTO auth_sessions(token_hash,app_user_id,idle_expires_at,absolute_expires_at,early_access_trial,auth_method)
          VALUES($1,$2,now()+interval '1 hour',now()+interval '1 day',true,'google')`,['e'.repeat(64),ownerId]);
        const campaign = id(), application = id();
        await tx.query("INSERT INTO beta_campaigns(id,name) VALUES($1,'Account-only rollback fixture')",[campaign]);
        await tx.query(`INSERT INTO beta_applications(id,campaign_id,name,email,education_level,intended_use,lang)
          VALUES($1,$2,'Synthetic account only','account-only@example.test','university','Restricted account fixture','en')`,[application,campaign]);
        await tx.query(`UPDATE beta_applications SET status='active',decision_reserved=true,
          onboarding_authorized_by=$2,account_user_id=$3 WHERE id=$1`,[application,beta.user,ownerId]);
        await tx.query('SAVEPOINT paid_invitation');
        await assert.rejects(tx.query('INSERT INTO beta_invitations(id,application_id,token_hash) VALUES($1,$2,$3)',
          [id(),application,'c'.repeat(64)]), { code: '23514' });
        await tx.query('ROLLBACK TO SAVEPOINT paid_invitation');
        await denied(tx,'UPDATE app_users SET early_access_only=false,is_active=true WHERE id=$1',[ownerId]);
      } finally { await tx.query('ROLLBACK'); tx.release(); }
    });
    await t.test('operator/spend/monitor functions work through their own capabilities and deny unauthenticated commands', async () => {
      const op = accounts['primary:edufusion_beta_operator'].pool, monitor=accounts['primary:edufusion_beta_monitor'].pool;
      const a=(await op.query("SELECT beta_operator_read($1,'authority',NULL) AS a",[auth])).rows[0].a;
      assert.ok(JSON.stringify(a).includes('authority'));
      assert.ok((await op.query('SELECT beta_spend_read($1) AS data',[auth])).rows[0].data);
      await denied(op,"SELECT beta_operator_read(NULL,'authority',NULL)");
      await denied(op,'SELECT beta_spend_read(NULL)');
      assert.ok((await monitor.query('SELECT beta_operator_monitor_authority() AS a')).rows[0].a);
      assert.ok((await monitor.query('SELECT beta_operator_monitor() AS a')).rows[0].a);
      assert.ok((await monitor.query('SELECT beta_spend_monitor() AS a')).rows[0].a);
      for (const p of [op,monitor]) for (const sql of ['SELECT * FROM beta_spend_audit','SELECT * FROM beta_operator_commands','SELECT * FROM auth_sessions',
        'UPDATE beta_allowances SET committed_units=0','SELECT beta_feedback_api(NULL,\'status\',\'{}\')']) await denied(p,sql);
    });
    await t.test('034 seeds no consent, approvals, processing or activation; maintenance cannot act as participant/reviewer', async () => {
      const row=(await primary.owner.query(`SELECT (SELECT count(*)::int FROM beta_feedback_consents) AS consents,
        (SELECT count(*)::int FROM beta_feedback_processing_approvals) AS approvals,
        (SELECT blocked FROM beta_feedback_processing_holds WHERE id) AS blocked,
        (SELECT paused FROM beta_spend_fund WHERE id) AS paused`)).rows[0];
      assert.deepEqual(row,{consents:0,approvals:0,blocked:true,paused:true});
      assert.equal((await primary.owner.query('SELECT bool_or(work_enabled OR activation_open OR applications_open OR approvals_open) AS open FROM beta_campaigns')).rows[0].open,false);
      await primary.owner.query(`INSERT INTO beta_feedback_admin_grants(actor_id,analytics,triage,text_review,expires_at,evidence_ref)
        SELECT id,true,true,false,now()+interval '1 day','SYNTHETIC-CERTIFICATION' FROM app_users WHERE username='synthetic-admin'`);
      const maintenance=accounts['primary:edufusion_beta_feedback_maintenance'].pool;
      assert.ok((await maintenance.query('SELECT beta_feedback_retain(true) AS d')).rows[0].d);
      assert.ok((await maintenance.query('SELECT beta_feedback_admin_retain(true) AS d')).rows[0].d);
      const before=await fingerprint(primary.owner,['beta_feedback_submissions','beta_feedback_consents','beta_feedback_processing_approvals']);
      for(const role of ['edufusion_beta_feedback_analyst','edufusion_beta_feedback_reviewer']) {
        const p=accounts['primary:'+role].pool;
        for(const sql of ["SELECT beta_feedback_api(NULL,'status','{}')",'SELECT beta_feedback_retain(false)',
          'SELECT * FROM beta_feedback_submissions','SELECT * FROM beta_feedback_consents','SELECT * FROM beta_feedback_admin_audit']) await denied(p,sql);
        const fn=role.endsWith('analyst')?'beta_feedback_analytics_api':'beta_feedback_triage_api';
        const data=(await p.query(`SELECT ${fn}($1,$2,$3::jsonb) AS d`,[auth,role.endsWith('analyst')?'report':'queue',JSON.stringify({purpose:role.endsWith('analyst')?'pilot_monitoring':'investigate_reported_issue'})])).rows[0].d;
        assert.equal(data.error,'beta_feedback_admin_processing_closed','staff authority cannot authorize participant processing');
      }
      assert.deepEqual(await fingerprint(primary.owner,Object.keys(before)),before);
      await denied(maintenance,"SELECT beta_feedback_api(NULL,'status','{}')");
      await denied(maintenance,"SELECT beta_feedback_triage_api(NULL,'queue','{}')");
    });
    await t.test('Study API/worker can import, fence and publish using restricted columns; operator tombstones survive worker access', async () => {
      const p=accounts['learning:dbcert_study_runtime'].pool,w=accounts['learning:dbcert_study_worker'].pool,op=accounts['learning:edufusion_beta_operator'].pool;
      const lecture=id(),job=id(),token=id(),cid=id(),hash='a'.repeat(64);
      await p.query("INSERT INTO beta_study_lectures(id,participant_id,source_operation_id,source_digest,owner_key,source) VALUES($1,$2,$3,$4,'user:synthetic','{}')",[lecture,id(),beta.operation,hash]);
      await p.query("INSERT INTO beta_study_jobs(id,lecture_id,manifest,manifest_digest) VALUES($1,$2,'{}',$3)",[job,lecture,hash]);
      await w.query("UPDATE beta_study_jobs SET state='running',token=$2,lease_until=now()+interval '5 minutes',started_at=now(),inference_count=1 WHERE id=$1",[job,token]);
      await w.query("INSERT INTO beta_study_publications(id,token,result,digest) VALUES($1,$2,'{\"saved\":true}',$3)",[job,token,hash]);
      await op.query('SELECT beta_operator_study_fence($1,$2,$3)',[job,cid,hash]);
      assert.ok((await op.query('SELECT beta_operator_study_read($1) AS d',[job])).rows[0].d.fence);
      await op.query('SELECT beta_operator_study_ack($1,$2,$3,$4)',[job,cid,token,hash]);
      for(const pool of [p,w]) for(const sql of ['DELETE FROM beta_study_jobs',"UPDATE beta_study_lectures SET source='{}'",
        'UPDATE beta_study_jobs SET manifest_digest=repeat(\'b\',64)','DELETE FROM beta_operator_study_fences',
        'SELECT beta_operator_study_fence(NULL,NULL,NULL)']) await denied(pool,sql);
      await denied(op,'SELECT * FROM beta_study_publications');
      assert.equal((await p.query('SELECT result FROM beta_study_publications WHERE id=$1',[job])).rows[0].result.saved,true);
    });
    await t.test('provider API/worker can accept once, claim once and recover; identity/policy mutation and deletion are denied', async () => {
      const p=accounts['provider:dbcert_provider_api'].pool,w=accounts['provider:dbcert_provider_worker'].pool,oid=id();
      const sql="INSERT INTO beta_video_operations(id,subject,feature,video_id,payload_hash,policy,status,data) VALUES($1,'synthetic-owner','visual_source','abcdefghijk','hash','policy','queued','{}') ON CONFLICT DO NOTHING";
      const accepted=await Promise.all(Array.from({length:12},()=>p.query(sql,[oid])));assert.equal(accepted.reduce((n,r)=>n+r.rowCount,0),1);
      const claim="UPDATE beta_video_operations SET status='processing',claim_token=$2 WHERE id=(SELECT id FROM beta_video_operations WHERE id=$1 AND status='queued' FOR UPDATE SKIP LOCKED) AND status='queued' RETURNING id";
      const claimed=await Promise.all(Array.from({length:12},()=>w.query(claim,[oid,id()])));assert.equal(claimed.reduce((n,r)=>n+r.rowCount,0),1);
      await w.query("UPDATE beta_video_operations SET status='done',data='{\"saved\":true}' WHERE id=$1",[oid]);
      assert.equal((await p.query('SELECT data FROM beta_video_operations WHERE id=$1',[oid])).rows[0].data,'{"saved":true}');
      for(const pool of [p,w])for(const sql of ["UPDATE beta_video_operations SET id='other'","UPDATE beta_video_operations SET subject='other'",
        "UPDATE beta_video_operations SET policy='other'",'DELETE FROM beta_video_operations','TRUNCATE beta_video_operations'])await denied(pool,sql);
    });
    await t.test('credentials cannot connect across databases, and login membership revocation closes existing SQL sessions', async () => {
      for(const a of Object.values(accounts)) {
        const wrong=a.config.database===primary.name?learning:primary;
        const p=new Pool({...a.config,database:wrong.name});
        try{await denied(p,'SELECT current_user');}finally{await p.end();}
      }
      const a=await cluster.credential(primary,'edufusion_beta_feedback_maintenance');
      const client=await a.pool.connect();
      try {
        await client.query('SELECT beta_feedback_retain(true)');
        await cluster.admin.query('REVOKE edufusion_beta_feedback_maintenance FROM '+quote(a.user));
        await denied(client,'SELECT beta_feedback_retain(true)');
        await denied(client,'SET ROLE edufusion_beta_feedback_maintenance');
      } finally { client.release(); }
    });
    for(const through of ['021','023','027','031','032','033','035','036','037']) await t.test('upgrade from applied '+through+' retains archived content, counters, receipts and history',async()=>{
      const d=await cluster.database('primary');await replay(d,{through});await seedLegacy(d.owner);
      const names=['app_users','students','auth_sessions','edufusion_chat_history','edufusion_lecture_transcripts','edufusion_lecture_quizzes'];
      if(through>='023'){await seedBeta(d.owner,through>='032');names.push('beta_allowances','beta_usage_events','beta_operation_keys');}
      if(through>='032')names.push('beta_feedback_submissions');
      if(through==='033') {
        await d.owner.query("SELECT beta_feedback_admin_event(NULL,NULL,'synthetic_preserved','{}')");
        await d.owner.query("INSERT INTO beta_feedback_redactions(case_id,version,reason) VALUES($1,1,'withdrawn')",[id()]);
        await d.owner.query("INSERT INTO beta_feedback_admin_release(id,published_at,population,receipts,answers,expires_at) VALUES(true,now(),'[]','[]','{}',now()+interval '1 day')");
        names.push('beta_feedback_admin_audit','beta_feedback_redactions','beta_feedback_admin_release');
      }
      const before=await fingerprint(d.owner,names);await replay(d);
      const after=await fingerprint(d.owner,names);
      for (const account of after.app_users) {
        assert.equal(account.early_access_only, false);
        if (through < '036') delete account.early_access_only;
      }
      for (const session of after.auth_sessions) {
        assert.equal(session.early_access_trial, false);
        if (through < '037') delete session.early_access_trial;
      }
      assert.deepEqual(after,before);
      if(through==='033')assert.equal((await d.owner.query('SELECT aggregate_hold FROM beta_feedback_processing_holds WHERE id')).rows[0].aggregate_hold,true);
      await provision(d.owner,'primary');const a=await cluster.credential(d,runtime);await ready(a.pool,true);await ready(a.pool);await readonlyLegacy(a.pool);
    });
    await t.test('failed upgrade rolls back the whole pending package, preserves evidence and supports retry without destructive down migration',async()=>{
      const d=await cluster.database('primary');await replay(d,{through:'032'});await seedLegacy(d.owner);await seedBeta(d.owner,true);
      const names=['edufusion_schema_migrations','beta_allowances','beta_usage_events','beta_feedback_submissions'];
      const before=await fingerprint(d.owner,names);
      await assert.rejects(replay(d,{failAfter:'034'}),{code:'22012'});assert.deepEqual(await fingerprint(d.owner,names),before);
      assert.equal((await d.owner.query("SELECT to_regclass('public.beta_feedback_consents') AS table")).rows[0].table,null);
      await replay(d);assert.equal((await d.owner.query('SELECT count(*)::int n FROM beta_feedback_consents')).rows[0].n,0);
      await assert.rejects(d.owner.query(fs.readFileSync(path.join(root,manifest.migrations.primary.at(-1).path),'utf8')));
      assert.deepEqual(await fingerprint(d.owner,['beta_feedback_submissions']),{beta_feedback_submissions:before.beta_feedback_submissions});
    });
    await t.test('Learning upgrades backfill legacy usage once and retain completed material/results',async()=>{
      for(const through of ['001','004']) {
        const d=await cluster.database('learning');await replay(d,{through});const lecture=id(),job=id();
        await d.owner.query("INSERT INTO study_lectures(id,source_key,youtube_url,language,title,status,transcript) VALUES($1,'synthetic-source','https://example.test/synthetic','en','Synthetic','ready','SYNTHETIC_ARCHIVE')",[lecture]);
        await d.owner.query("INSERT INTO study_jobs(id,owner_key,lecture_id,version,kind,request_key,status,result) VALUES($1,'user:synthetic',$2,1,'chat','legacy-key','completed','{\"saved\":true}')",[job,lecture]);
        const before=(await d.owner.query('SELECT id,owner_key,lecture_id,result,status FROM study_jobs')).rows;
        await replay(d);await replay(d);assert.deepEqual((await d.owner.query('SELECT id,owner_key,lecture_id,result,status FROM study_jobs')).rows,before);
        assert.equal((await d.owner.query('SELECT transcript FROM study_lectures')).rows[0].transcript,'SYNTHETIC_ARCHIVE');
        // 003 backfills only pre-003 rows; application code accounts for new jobs.
        assert.equal((await d.owner.query('SELECT coalesce(sum(requests),0)::int n FROM study_usage')).rows[0].n,through==='001'?1:0);
      }
    });
    await t.test('old source readiness accepts additive schemas; new source rejects pending SQL but does not certify missing Beta grants',async()=>{
      const d=await cluster.database('primary');await replay(d,{through:'021'});await provision(d.owner,'primary');const a=await cluster.credential(d,runtime);
      await ready(a.pool,true);await assert.rejects(ready(a.pool),{code:'MIGRATIONS_PENDING'});
      await replay(d);await ready(a.pool);
      await d.owner.query('REVOKE EXECUTE ON FUNCTION beta_feedback_api(text,text,jsonb) FROM edufusion_backend_runtime');
      try{await ready(a.pool);assert.ok((await inspect(a.pool,'primary',runtime)).violations.includes('function:beta_feedback_api(text,text,jsonb)'));}
      finally{await d.owner.query('GRANT EXECUTE ON FUNCTION beta_feedback_api(text,text,jsonb) TO edufusion_backend_runtime');}
    });
    await t.test('cross-database schema mismatch is detected even though the current Study status query accepts incomplete history',async()=>{
      const d=await cluster.database('learning');await replay(d,{through:'004'});
      const applied=(await d.owner.query('SELECT name FROM study_schema_migrations')).rows.map(r=>r.name);
      assert.equal(manifest.migrations.learning.filter(e=>!applied.includes(path.basename(e.path))).length,2);
      await d.owner.query('SELECT 1 FROM study_schema_migrations LIMIT 1');
      await assert.rejects(d.owner.query('SELECT 1 FROM beta_operator_study_fences'),{code:'42P01'});
      const empty=await cluster.database('provider');await assert.rejects(empty.owner.query('SELECT * FROM beta_video_operations'),{code:'42P01'});
    });
    await t.test('broad/default privilege pollution is rejected; 032-034 still protect participant answers and consent',async()=>{
      const d=await cluster.database('primary');
      await d.owner.query(`ALTER DEFAULT PRIVILEGES GRANT ALL ON TABLES TO ${primaryRoles.join(',')};
        ALTER DEFAULT PRIVILEGES GRANT ALL ON SEQUENCES TO ${primaryRoles.join(',')};
        ALTER DEFAULT PRIVILEGES GRANT ALL ON FUNCTIONS TO ${primaryRoles.join(',')}`);
      await replay(d);await provision(d.owner,'primary');
      for(const role of [runtime,'edufusion_beta_feedback_maintenance','edufusion_beta_feedback_analyst','edufusion_beta_feedback_reviewer']) {
        const a=await cluster.credential(d,role);
        await denied(a.pool,'SELECT * FROM beta_feedback_consents');await denied(a.pool,'SELECT * FROM beta_feedback_processing_approvals');
        await denied(a.pool,'SELECT * FROM beta_feedback_submissions');await denied(a.pool,"SELECT nextval('beta_feedback_consents_id_seq')");
        const check=await inspect(a.pool,'primary',role);
        if(role.endsWith('analyst')||role.endsWith('reviewer'))assert.deepEqual(check.violations,[]);
        else assert.ok(check.violations.some(v=>v.includes('excess')||v.startsWith('sequence:')),'unsafe defaults must prevent certification');
      }
      const a=await cluster.credential(d,'edufusion_beta_feedback_analyst');
      await d.owner.query('GRANT CREATE ON SCHEMA public TO PUBLIC');
      assert.ok((await inspect(a.pool,'primary','edufusion_beta_feedback_analyst')).violations.includes('identity:ddl'));
      await d.owner.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC');
      // RLS still protects feedback rows, but an excessive table privilege is
      // not an acceptable role profile and must reject this polluted install.
      const excess=await cluster.credential(d,'edufusion_beta_operator');
      assert.equal((await excess.pool.query("SELECT has_table_privilege(current_user,'beta_feedback_submissions','SELECT') AS allowed")).rows[0].allowed,true);
      assert.ok((await inspect(excess.pool,'primary','edufusion_beta_operator')).violations.some(v=>v.startsWith('beta_feedback_submissions.')));
    });
    await t.test('mixed capability memberships and database-owner credentials are rejected by the proposal gate',async()=>{
      const a=await cluster.credential(primary,'edufusion_beta_feedback_analyst');
      await cluster.admin.query('GRANT edufusion_beta_operator TO '+quote(a.user)+' WITH INHERIT TRUE, SET FALSE');
      assert.ok((await inspect(a.pool,'primary','edufusion_beta_feedback_analyst')).violations.includes('identity:mixed'));
      await cluster.admin.query('REVOKE edufusion_beta_operator FROM '+quote(a.user));
      assert.deepEqual((await inspect(a.pool,'primary','edufusion_beta_feedback_analyst')).violations,[]);
      assert.ok((await inspect(primary.owner,'primary',runtime)).violations.includes('identity:owns'));
    });
    t.diagnostic('source pins primary='+manifest.edufusion.commit+' provider='+manifest.provider.commit+' manifest='+digest(JSON.stringify(manifest)));
  } finally { await cluster.close(); }
});
