const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const { migrate } = require('../scripts/migrate');
const { loadManifest } = require('../src/db/migrationManifest');
const { assertProductionSchema } = require('../src/db/schemaContract');
const root = path.join(__dirname, '..');
const target = process.env.PHASE2_TEST_DATABASE_URL;
const capture = async (pool) => {
  const tables = (await pool.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename<>'edufusion_schema_migrations' ORDER BY tablename")).rows;
  const hashes = {};
  for (const {tablename} of tables) hashes[tablename] = (await pool.query('SELECT count(*)::text AS count,md5(coalesce(string_agg(row_to_json(t)::text,\'\' ORDER BY row_to_json(t)::text),\'\')) AS hash FROM public."'+tablename+'" t')).rows[0];
  const sequences = {};
  for (const {sequencename} of (await pool.query("SELECT sequencename FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename")).rows) sequences[sequencename] = (await pool.query('SELECT last_value::text,is_called FROM public."'+sequencename+'"')).rows[0];
  return { hashes,sequences };
};
const legacy = async (pool) => {
  const {baseline,legacyNames} = loadManifest();
  await pool.query(baseline);
  for (const name of legacyNames) await pool.query("INSERT INTO edufusion_schema_migrations(name,applied_at) VALUES($1,'2026-10-10T00:00:00Z')",[name]);
  await pool.query("INSERT INTO students(id_student,student_name,pin_hash) VALUES(1001,'Synthetic student','synthetic-pin'); INSERT INTO course_presentations(code_module,code_presentation,module_presentation_length) VALUES('SYN','2026',240); INSERT INTO academic_clocks(course_presentation_id,max_day,current_day) VALUES(1,240,60); INSERT INTO enrollments(id_student,course_presentation_id,gender,disability,age_band,highest_education,imd_band,num_of_prev_attempts,studied_credits) VALUES(1001,1,'M','N','0-35','HE Qualification','50-60%',0,60); INSERT INTO assessments(id_assessment,course_presentation_id,assessment_type,date,weight) VALUES(10,1,'TMA',30,100); INSERT INTO student_assessments(enrollment_id,id_assessment,date_submitted,is_banked,score) VALUES(1,10,20,false,72); INSERT INTO vle_sites(id_site,course_presentation_id,activity_type) VALUES(20,1,'resource'); INSERT INTO student_vle_events(enrollment_id,id_site,date,sum_click) VALUES(1,20,20,5); INSERT INTO predictions(enrollment_id,day_of_course,risk_probability,risk_level,at_risk,threshold_used) VALUES(1,60,0.5,'MEDIUM',false,0.5)");
  for (let i=0;i<2;i++) await pool.query('INSERT INTO edufusion_scenario_applications(revision,id_student,enrollment_id,before_data,scenario) VALUES($1,1001,1,$2,$3)',[randomUUID(),JSON.stringify({synthetic:true}),JSON.stringify({synthetic:true})]);
};
test('PostgreSQL 18 schema, upgrades, locks, recovery and least-privilege contracts', { skip: !target }, async (t) => {
  const url = new URL(target);
  assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname),'Local disposable PostgreSQL only');
  assert.match(url.pathname,/^\/phase2_synthetic(?:_[a-z0-9]+)?$/,'Never point this suite at production or a restored academic database');
  const admin = new Pool({connectionString:target,ssl:false});
  const pools=[];
  const fresh = async () => {
    const name='phase2_synthetic_'+randomUUID().replace(/-/g,'').slice(0,12);
    await admin.query('CREATE DATABASE "'+name+'" TEMPLATE template0');
    const connection=new URL(target);connection.pathname='/'+name;
    const pool=new Pool({connectionString:connection.href,ssl:false});pools.push(pool);
    return {pool,name};
  };
  try {
    assert.match((await admin.query('SHOW server_version')).rows[0].server_version,/^18\./);
    await t.test('fresh bootstrap reproduces all production objects; plan/startup never writes',async()=>{
      const {pool,name}=await fresh();
      const plan=await migrate({pool});assert.equal(plan.mode,'plan');
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='public'")).rows[0].n,0);
      await assert.rejects(migrate({pool,apply:true,expectedDatabase:'wrong-target',bootstrap:true}),{code:'MIGRATION_DATABASE_CONFIRMATION'});
      await migrate({pool,apply:true,expectedDatabase:name,bootstrap:true});
      await assertProductionSchema(pool.query.bind(pool));
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='public'")).rows[0].n,24);
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM edufusion_schema_migrations WHERE sha256 IS NOT NULL")).rows[0].n,14);
      const before=await capture(pool);await migrate({pool,apply:true,expectedDatabase:name});assert.deepEqual(await capture(pool),before);
      process.env.NODE_ENV='test';process.env.JWT_SECRET='synthetic-native-readiness-secret-for-tests';process.env.DB_SCHEMA_PROFILE='production';
      const db=require('../src/db');const oldQuery=db.pool.query;db.pool.query=pool.query.bind(pool);
      try{const response=await require('supertest')(require('../src/app')).get('/api/ready');assert.equal(response.status,200);assert.deepEqual(response.body,{status:'ready'});assert.ok(response.headers['x-request-id']);}
      finally{db.pool.query=oldQuery;delete process.env.DB_SCHEMA_PROFILE;}
      await assert.rejects(migrate({pool,apply:true,expectedDatabase:name,bootstrap:true}),{code:'SCHEMA_BOOTSTRAP_REQUIRES_EMPTY'});
      await pool.query("UPDATE edufusion_schema_migrations SET sha256=repeat('0',64) WHERE name='001_core.sql'");
      await assert.rejects(migrate({pool}),{code:'MIGRATION_DATABASE_CHECKSUM'});
    });
    await t.test('legacy adoption preserves every synthetic row, historical application, timestamp and sequence',async()=>{
      const {pool,name}=await fresh();await legacy(pool);const before=await capture(pool);
      const oldLedger=(await pool.query('SELECT name,applied_at FROM edufusion_schema_migrations ORDER BY name')).rows;
      await assert.rejects(migrate({pool,apply:true,expectedDatabase:name}),{code:'MIGRATION_LEGACY_ATTESTATION_REQUIRED'});
      assert.deepEqual(await capture(pool),before);
      await migrate({pool,apply:true,expectedDatabase:name,adoptLegacy:true});
      assert.deepEqual(await capture(pool),before);
      assert.deepEqual((await pool.query("SELECT name,applied_at FROM edufusion_schema_migrations WHERE name<>'014_schema_integrity.sql' ORDER BY name")).rows,oldLedger);
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM edufusion_schema_migrations WHERE provenance='legacy_attested'")).rows[0].n,13);
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM edufusion_scenario_applications')).rows[0].n,2);
      await pool.query("INSERT INTO predictions(enrollment_id,day_of_course,risk_probability,risk_level,at_risk,threshold_used) VALUES(1,60,0.6,'HIGH',true,0.5) ON CONFLICT(enrollment_id,day_of_course) DO UPDATE SET risk_probability=EXCLUDED.risk_probability");
      assert.equal((await pool.query('SELECT risk_probability FROM predictions')).rows[0].risk_probability,'0.6000');
      assert.equal((await pool.query('SELECT module_total_assessments FROM prediction_base_view WHERE id_student=1001')).rows[0].module_total_assessments,'1');
      await assert.rejects(pool.query('INSERT INTO student_vle_events(enrollment_id,id_site,date,sum_click) VALUES(999,20,30,3)'),{code:'23503'});
      await assert.rejects(pool.query('INSERT INTO student_assessments(enrollment_id,id_assessment,date_submitted,score) VALUES(1,10,30,101)'),{code:'23514'});
    });
    await t.test('real SQL failure and terminated connection roll back DDL and ledger together',async()=>{
      const {pool,name}=await fresh();await legacy(pool);const before=await capture(pool);
      const failPool={connect:async()=>{const client=await pool.connect();const query=client.query.bind(client);const release=client.release.bind(client);client.release=(error)=>{client.query=query;release(error);};client.query=async(sql,args)=>{const result=await query(sql,args);if(typeof sql==='string'&&sql.includes('ADD COLUMN verified_at'))await query('SELECT 1/0');return result;};return client;}};
      await assert.rejects(migrate({pool:failPool,apply:true,expectedDatabase:name,adoptLegacy:true}),{code:'22012'});
      assert.deepEqual(await capture(pool),before);
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name='edufusion_schema_migrations' AND column_name='sha256'")).rows[0].n,0);
      const killPool={connect:async()=>{const client=await pool.connect();const query=client.query.bind(client);const release=client.release.bind(client);client.release=(error)=>{client.query=query;release(error);};const pid=(await query('SELECT pg_backend_pid() AS pid')).rows[0].pid;client.on('error',()=>{});client.query=async(sql,args)=>{const result=await query(sql,args);if(typeof sql==='string'&&sql.includes('ADD COLUMN verified_at')){await admin.query('SELECT pg_terminate_backend($1)',[pid]);await query('SELECT 1');}return result;};return client;}};
      await assert.rejects(migrate({pool:killPool,apply:true,expectedDatabase:name,adoptLegacy:true}));
      assert.deepEqual(await capture(pool),before);
      // Failed clients are discarded; retry with a fresh pool connection.
      const replacement=new Pool({connectionString:pool.options.connectionString,ssl:false});pools.push(replacement);
      await migrate({pool:replacement,apply:true,expectedDatabase:name,adoptLegacy:true});
      assert.deepEqual(await capture(replacement),before);
    });
    await t.test('concurrent migrators and strong locks fail boundedly; valid rerun succeeds',async()=>{
      const {pool,name}=await fresh();await legacy(pool);const locker=await pool.connect();
      await locker.query('BEGIN');await locker.query('SELECT pg_advisory_xact_lock(20260926)');
      await assert.rejects(migrate({pool,apply:true,expectedDatabase:name,adoptLegacy:true}),{code:'MIGRATION_BUSY'});
      await locker.query('ROLLBACK');await locker.query('BEGIN');await locker.query('LOCK TABLE edufusion_schema_migrations IN ACCESS EXCLUSIVE MODE');
      const start=Date.now();await assert.rejects(migrate({pool,apply:true,expectedDatabase:name,adoptLegacy:true}),{code:'55P03'});assert.ok(Date.now()-start<10000);
      await locker.query('ROLLBACK');locker.release();await migrate({pool,apply:true,expectedDatabase:name,adoptLegacy:true});
    });
    await t.test('optional learning migrations use a separate guarded, checksummed disposable database',async()=>{
      const {pool,name}=await fresh();
      const db={transaction:async work=>{const client=await pool.connect();try{await client.query('BEGIN');const value=await work(client);await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}}};
      const learning=require('../scripts/migrateLearning').migrate;
      assert.equal((await learning({db})).mode,'plan');
      await assert.rejects(learning({db,apply:true,expectedDatabase:name}),{code:'SCHEMA_BOOTSTRAP_REQUIRES_EMPTY'});
      await learning({db,apply:true,expectedDatabase:name,bootstrap:true});
      assert.equal((await pool.query('SELECT count(sha256)::int AS n FROM study_schema_migrations')).rows[0].n,5);
      assert.equal((await learning({db,apply:true,expectedDatabase:name})).applied.length,0);
      await pool.query('UPDATE study_schema_migrations SET sha256=NULL,provenance=NULL,verified_at=NULL');
      await assert.rejects(learning({db,apply:true,expectedDatabase:name}),{code:'LEARNING_LEGACY_AUDIT_REQUIRED'});
      await pool.query('DELETE FROM study_schema_migrations'); // Only this disposable synthetic database.
      await assert.rejects(learning({db,apply:true,expectedDatabase:name}),{code:'MIGRATION_EMPTY_LEDGER'});
    });
    await t.test('schema drift and unknown ledger entries fail closed',async()=>{
      const {pool,name}=await fresh();await legacy(pool);
      await pool.query('ALTER TABLE predictions ALTER COLUMN threshold_used DROP NOT NULL');
      await assert.rejects(migrate({pool,apply:true,expectedDatabase:name,adoptLegacy:true}),{code:'SCHEMA_COLUMN_DRIFT'});
      await pool.query("DELETE FROM edufusion_schema_migrations WHERE name='001_core.sql'");
      await assert.rejects(migrate({pool}),{code:'MIGRATION_OUT_OF_ORDER'});
      await pool.query("INSERT INTO edufusion_schema_migrations(name) VALUES('001_core.sql')");
      await pool.query("INSERT INTO edufusion_schema_migrations(name) VALUES('009_unknown.sql')");
      await assert.rejects(migrate({pool}),{code:'MIGRATION_UNKNOWN_APPLIED'});
    });
    await t.test('runtime/prediction roles cannot change academic evidence, schema, history or ledger',async()=>{
      const {pool,name}=await fresh();await pool.query(fs.readFileSync(path.join(root,'schema/staging-role-policy.sql'),'utf8'));
      await migrate({pool,apply:true,expectedDatabase:name,bootstrap:true,role:'edufusion_schema_owner'});
      await pool.query(fs.readFileSync(path.join(root,'schema/staging-runtime-grants.sql'),'utf8'));
      await pool.query("INSERT INTO students(id_student,student_name,pin_hash) VALUES(1001,'Synthetic','pin'); INSERT INTO course_presentations(code_module,code_presentation,module_presentation_length) VALUES('SYN','2026',240); INSERT INTO enrollments(id_student,course_presentation_id) VALUES(1001,1); INSERT INTO academic_clocks(course_presentation_id,max_day,current_day) VALUES(1,240,60)");
      const client=await pool.connect();
      try { for(const role of ['edufusion_runtime','edufusion_predict']){
        await client.query('SET ROLE '+role);
        await client.query('SELECT * FROM prediction_base_view LIMIT 0');
        assert.equal((await client.query('UPDATE academic_clocks SET current_day=current_day+1,last_tick_at=NOW(),updated_at=NOW() WHERE course_presentation_id=1')).rowCount,1);
        for(const sql of ['UPDATE student_assessments SET score=99','DELETE FROM student_vle_events','INSERT INTO students(id_student) VALUES(7777)','UPDATE enrollments SET final_result=\'Pass\'','DELETE FROM edufusion_scenario_applications','UPDATE edufusion_schema_migrations SET sha256=repeat(\'0\',64)','CREATE TABLE public.unapproved(id int)','SELECT setval(\'predictions_id_seq\',1)']) await assert.rejects(client.query(sql),{code:'42501'});
        if(role==='edufusion_runtime'){
          await client.query("UPDATE students SET pin_hash='synthetic-upgraded',pin_format='bcrypt' WHERE id_student=1001");
          await client.query("INSERT INTO edufusion_chat_history(owner_key,session_id,expires_at) VALUES('student:1001','synthetic',NOW()+interval '1 hour')");
          await assert.rejects(client.query("INSERT INTO predictions(enrollment_id,day_of_course,risk_probability,risk_level,at_risk,threshold_used) VALUES(1,60,0.5,'MEDIUM',false,0.5)"),{code:'42501'});
        }else{
          await assert.rejects(client.query('SELECT pin_hash FROM students'),{code:'42501'});
          await client.query("INSERT INTO predictions(enrollment_id,day_of_course,risk_probability,risk_level,at_risk,threshold_used) VALUES(1,60,0.5,'MEDIUM',false,0.5) ON CONFLICT(enrollment_id,day_of_course) DO UPDATE SET risk_probability=EXCLUDED.risk_probability");
        }
        await client.query('RESET ROLE');
      }
      } finally {client.release();}
      const guard=await pool.connect();
      try{await guard.query('BEGIN');await guard.query('GRANT edufusion_schema_owner TO edufusion_runtime');await assert.rejects(guard.query(fs.readFileSync(path.join(root,'schema/staging-role-policy.sql'),'utf8')),{code:'P0001'});}
      finally{await guard.query('ROLLBACK');guard.release();}
      await assertProductionSchema(pool.query.bind(pool));
      const roles=(await pool.query("SELECT rolcanlogin,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls FROM pg_roles WHERE rolname IN ('edufusion_runtime','edufusion_predict','edufusion_schema_owner','edufusion_migrator')")).rows;
      assert.equal(roles.length,4);assert.ok(roles.every(row=>Object.values(row).every(value=>value===false)));
    });
  }finally{await Promise.all(pools.map(pool=>pool.end()));await admin.end();}
});
