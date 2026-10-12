// Phase 2 review gates. Synthetic-only disposable PostgreSQL 18.6; no production inputs.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Pool}=require('pg');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {migrate}=require('../scripts/migrate');
const {loadManifest}=require('../src/db/migrationManifest');
const {assertProductionSchema}=require('../src/db/schemaContract');
const target=process.env.PHASE2_TEST_DATABASE_URL;
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const fixtureOnly=()=>{
 assert.ok(target,'PHASE2_TEST_DATABASE_URL is required; never fall back to DATABASE_URL');
 const u=new URL(target);
 assert.ok(['localhost','127.0.0.1','[::1]'].includes(u.hostname));
 assert.match(u.pathname,/^\/phase2_synthetic(?:_[a-z0-9]+)?$/);
 assert.equal(u.username,'phase2_fixture_admin');
 if(process.env.PG_FIXTURE_CONTAINER)assert.match(process.env.PG_FIXTURE_CONTAINER,/^[a-zA-Z0-9_.-]+$/);
 else assert.ok(process.env.PG_NATIVE_TEST_BIN_DIR,'Explicit native test binary directory required');
 return u;
};
const snapshot=async pool=>{
 const tables=(await pool.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows;
 const data={};
 for(const {tablename} of tables){
  const rows=(await pool.query('SELECT to_jsonb(t)::text AS r FROM public."'+tablename+'" t ORDER BY to_jsonb(t)::text COLLATE "C"')).rows;
  data[tablename]={count:rows.length,sha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex')};
 }
 const sequences={};
 for(const {sequencename} of (await pool.query("SELECT sequencename FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename")).rows){
  sequences[sequencename]=(await pool.query('SELECT last_value::text,is_called FROM public."'+sequencename+'"')).rows[0];
 }
 const ordering=(await pool.query('SELECT id_student FROM students ORDER BY student_name,id_student')).rows;
 const comparison=(await pool.query("SELECT id_student,lower(student_name) AS lowered FROM students WHERE student_name >= 'A' ORDER BY id_student")).rows;
 return {data,sequences,ordering,comparison};
};
test('Source collation, synthetic restore and least-privilege rerun gates',{skip:!target},async t=>{
 const url=fixtureOnly();
 const pgTool=(tool,dbname,args,input)=>{
  assert.match(dbname,/^phase2_synthetic_[a-z0-9]+$/);
  const options={input,maxBuffer:16*1024*1024,timeout:60000};
  if(process.env.PG_FIXTURE_CONTAINER)return execFileSync('docker',['exec',...(input?['-i']:[]),process.env.PG_FIXTURE_CONTAINER,tool,'-U','phase2_fixture_admin','--dbname',dbname,...args],options);
  // Native fixture support does not waive the Linux-specific version/collation gate.
  assert.ok(path.isAbsolute(process.env.PG_NATIVE_TEST_BIN_DIR));
  return execFileSync(path.join(process.env.PG_NATIVE_TEST_BIN_DIR,tool+(process.platform==='win32'?'.exe':'')),['--host',url.hostname,'--port',url.port||'5432','--username','phase2_fixture_admin','--no-password','--dbname',dbname,...args],options);
 };
 const admin=new Pool({connectionString:target,ssl:false});const pools=[];
 const fresh=async()=>{
  const name='phase2_synthetic_'+randomUUID().replace(/-/g,'').slice(0,12);
  await admin.query('CREATE DATABASE "'+name+'" TEMPLATE template0');
  const u=new URL(url);u.pathname='/'+name;
  const pool=new Pool({connectionString:u.href,ssl:false});pools.push(pool);return {name,pool};
 };
 try{
  await t.test('18.6 Bookworm UTF8/libc en_US source collation is present and current',{skip:!process.env.PG_FIXTURE_CONTAINER},async()=>{
   const os=execFileSync('docker',['exec',process.env.PG_FIXTURE_CONTAINER,'cat','/etc/os-release'],{encoding:'utf8'});
   assert.match(os,/^ID=debian$/m);assert.match(os,/^VERSION_ID="12"$/m);assert.match(os,/^VERSION_CODENAME=bookworm$/m);
   assert.equal(execFileSync('docker',['exec',process.env.PG_FIXTURE_CONTAINER,'getconf','GNU_LIBC_VERSION'],{encoding:'utf8'}).trim(),'glibc 2.36');
   assert.match((await admin.query('SHOW server_version')).rows[0].server_version,/^18\.6(?:\s|$)/);
   const r=(await admin.query("SELECT pg_encoding_to_char(encoding) AS encoding,datlocprovider,datcollate,datctype,datcollversion,pg_database_collation_actual_version(oid) AS actual FROM pg_database WHERE datname=current_database()")).rows[0];
   assert.equal(r.encoding,'UTF8');assert.equal(r.datlocprovider,'c');
   for(const x of [r.datcollate,r.datctype])assert.equal(x,'en_US.UTF8');
   assert.equal(r.datcollversion,'2.36');assert.equal(r.actual,r.datcollversion);
   const behavior=(await admin.query(`SELECT 'Zebra' < 'alpha' AS locale_order,'Zebra' COLLATE "C" < 'alpha' AS byte_order,lower('Éclair') AS lowered,lower('العلم') AS arabic,char_length('عربي') AS characters`)).rows[0];
   assert.equal(behavior.locale_order,false);assert.equal(behavior.byte_order,true);
   assert.equal(behavior.lowered,'éclair');assert.equal(behavior.arabic,'العلم');assert.equal(behavior.characters,4);
   console.log('Synthetic source-compatible collation: UTF8/libc en_US/2.36');
  });

  await t.test('old secure-main and new readiness tolerate the controlled additive upgrade',async()=>{
   const legacy=await fresh();const manifest=loadManifest();
   await legacy.pool.query(manifest.baseline);
   for(const name of manifest.legacyNames)await legacy.pool.query('INSERT INTO edufusion_schema_migrations(name) VALUES($1)',[name]);
   const oldSource=execFileSync('git',['show','202e095c9ceaa937899ec4bad72a060bd7113492:backend/src/db/readiness.js'],{encoding:'utf8'});
   const oldModule={exports:{}};
   vm.runInNewContext(oldSource,{module:oldModule,__dirname:path.join(root,'src/db'),require:id=>{
    if(id==='node:fs')return {readdirSync:()=>manifest.legacyNames};
    if(id==='node:path')return path;
    if(id==='./index')return {readQuery:legacy.pool.query.bind(legacy.pool)};
    throw Error('Unexpected old readiness dependency');
   }});
   await oldModule.exports.assertDatabaseReady();
   const saved={NODE_ENV:process.env.NODE_ENV,DB_SCHEMA_PROFILE:process.env.DB_SCHEMA_PROFILE};
   process.env.NODE_ENV='test';process.env.DB_SCHEMA_PROFILE='production';
   const db=require('../src/db');const oldQuery=db.pool.query;db.pool.query=legacy.pool.query.bind(legacy.pool);
   try{
    const ready=require('../src/db/readiness').assertDatabaseReady;
    await assert.rejects(ready(),{code:'MIGRATIONS_PENDING'});
    await migrate({pool:legacy.pool,apply:true,expectedDatabase:legacy.name,adoptLegacy:true});
    await ready();await oldModule.exports.assertDatabaseReady();
   }finally{
    db.pool.query=oldQuery;
    for(const [key,value] of Object.entries(saved))value===undefined?delete process.env[key]:process.env[key]=value;
   }
  });
  const source=await fresh();
  await source.pool.query(fs.readFileSync(path.join(root,'schema/staging-role-policy.sql'),'utf8'));
  await migrate({pool:source.pool,apply:true,expectedDatabase:source.name,bootstrap:true,role:'edufusion_schema_owner'});
  await source.pool.query(fs.readFileSync(path.join(root,'schema/staging-runtime-grants.sql'),'utf8'));
  // Synthetic names are chosen to exercise English/Arabic/accented text. No real identities.
  for(const [i,name] of ['Alpha','alpha','Zebra','Éclair','E\u0301clair','أحمد','احمد','العلم','علم'].entries()){
   await source.pool.query('INSERT INTO students(id_student,student_name,pin_hash) VALUES($1,$2,$3)',[7000+i,name,'synthetic-only']);
  }
  await source.pool.query("INSERT INTO course_presentations(code_module,code_presentation,module_presentation_length) VALUES('SYN','2026',240); INSERT INTO enrollments(id_student,course_presentation_id) VALUES(7000,1); INSERT INTO predictions(enrollment_id,day_of_course,risk_probability,risk_level,at_risk,threshold_used) VALUES(1,60,0.5000,'MEDIUM',false,0.5)");
  for(let i=0;i<2;i++)await source.pool.query("INSERT INTO edufusion_scenario_applications(revision,id_student,enrollment_id,before_data,scenario) VALUES($1,7000,1,'{\"synthetic\":true}','{\"synthetic\":true}')",[randomUUID()]);
  await t.test('custom archive restores all synthetic rows, ledger, indexes and sequences',async()=>{
   const before=await snapshot(source.pool);const restore=await fresh();
   // pg_dump includes CREATE SCHEMA public after ACL changes. Remove ONLY the empty
   // default schema in this newly created synthetic target; no CASCADE or data deletion.
   assert.equal((await restore.pool.query("SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'")).rows[0].n,0);
   await restore.pool.query('DROP SCHEMA public');
   const archive=pgTool('pg_dump',source.name,['--format=custom','--schema=public','--no-owner','--no-acl']);
   assert.equal(archive.subarray(0,5).toString(),'PGDMP');
   pgTool('pg_restore',restore.name,['--single-transaction','--exit-on-error','--no-owner','--no-acl'],archive);
   archive.fill(0);
   await restore.pool.query(fs.readFileSync(path.join(root,'schema/staging-role-policy.sql'),'utf8'));
   await restore.pool.query(fs.readFileSync(path.join(root,'schema/staging-runtime-grants.sql'),'utf8'));
   await restore.pool.query(fs.readFileSync(path.join(root,'schema/staging-role-policy.sql'),'utf8'));
   const runtime=await restore.pool.connect();
   try{await runtime.query('SET ROLE edufusion_runtime');await assertProductionSchema(runtime.query.bind(runtime),{integrity:true});}
   finally{await runtime.query('RESET ROLE');runtime.release();}
   assert.deepEqual(await snapshot(restore.pool),before);
   const ledger=(await restore.pool.query('SELECT name,sha256 FROM edufusion_schema_migrations ORDER BY name')).rows;
   assert.deepEqual(ledger,loadManifest().files.map(({name,sha256})=>({name,sha256})));
   await migrate({pool:restore.pool,apply:true,expectedDatabase:restore.name});
   assert.deepEqual(await snapshot(restore.pool),before);
   assert.equal((await restore.pool.query('SELECT count(*)::int AS n FROM edufusion_scenario_applications')).rows[0].n,2);
   // nextval in a restored synthetic DB is intentional; source sequence remains untouched.
   assert.equal((await restore.pool.query("SELECT nextval('predictions_id_seq')::text AS n")).rows[0].n,'2');
  });

  await source.pool.query(fs.readFileSync(path.join(root,'schema/staging-role-policy.sql'),'utf8'));
  const grants=[
   ['direct academic UPDATE',"GRANT UPDATE ON enrollments TO edufusion_runtime"],
   ['Predict academic INSERT',"GRANT INSERT ON student_assessments TO edufusion_predict"],
   ['PUBLIC academic UPDATE',"GRANT UPDATE ON enrollments TO PUBLIC"],
   ['academic column UPDATE',"GRANT UPDATE(student_name) ON students TO edufusion_runtime"],
   ['unauthorized clock definition UPDATE',"GRANT UPDATE(max_day) ON academic_clocks TO edufusion_runtime"],
   ['academic column INSERT',"GRANT INSERT(final_result) ON enrollments TO edufusion_runtime"],
   ['Predict PIN column disclosure',"GRANT SELECT(pin_hash) ON students TO edufusion_predict"],
   ['sequence setval',"GRANT UPDATE ON SEQUENCE predictions_id_seq TO edufusion_predict"],
   ['unapproved sequence nextval',"GRANT USAGE ON SEQUENCE enrollments_id_seq TO edufusion_runtime"],
   ['PUBLIC sequence access',"GRANT SELECT ON SEQUENCE academic_clocks_id_seq TO PUBLIC"],
   ['public schema CREATE',"GRANT CREATE ON SCHEMA public TO edufusion_runtime"],
   ['PUBLIC schema CREATE',"GRANT CREATE ON SCHEMA public TO PUBLIC"],
   ['foreign schema USAGE',"CREATE SCHEMA fixture_private; GRANT USAGE ON SCHEMA fixture_private TO edufusion_runtime"],
   ['inherited academic UPDATE',"CREATE ROLE phase2_fixture_donor NOLOGIN; GRANT UPDATE ON enrollments TO phase2_fixture_donor; GRANT phase2_fixture_donor TO edufusion_runtime"],
   ['table delegation',"GRANT SELECT ON students TO edufusion_runtime WITH GRANT OPTION"],
   ['column delegation',"GRANT UPDATE(pin_hash) ON students TO edufusion_runtime WITH GRANT OPTION"],
   ['unsafe default ACL',"ALTER DEFAULT PRIVILEGES GRANT UPDATE ON TABLES TO PUBLIC"],
   ['database CREATE',"GRANT CREATE ON DATABASE \""+source.name+"\" TO edufusion_runtime"],
   ['database TEMP',"GRANT TEMP ON DATABASE \""+source.name+"\" TO edufusion_runtime"],
   ['unknown table access',"CREATE TABLE public.fixture_private(id int); GRANT SELECT ON fixture_private TO edufusion_runtime"],
  ];
  for(const [label,sql] of grants)await t.test('policy rejects '+label+' without repairing grants',async()=>{
   const c=await source.pool.connect();
   try{
    await c.query('BEGIN');await c.query(sql);
    if(label==='direct academic UPDATE')assert.equal((await c.query("SELECT has_table_privilege('edufusion_runtime','enrollments','UPDATE') AS allowed")).rows[0].allowed,true);
    await c.query('SAVEPOINT policy_audit');
    await assert.rejects(c.query(fs.readFileSync(path.join(root,'schema/staging-role-policy.sql'),'utf8')),{code:'P0001'});
    await c.query('ROLLBACK TO SAVEPOINT policy_audit');
    // A rejected policy must leave the unexpected grant for explicit review, not repair it.
    if(label==='direct academic UPDATE')assert.equal((await c.query("SELECT has_table_privilege('edufusion_runtime','enrollments','UPDATE') AS allowed")).rows[0].allowed,true);
   }finally{await c.query('ROLLBACK');c.release();}
  });
  await t.test('approved role policy rerun is idempotent and preserves restricted readiness',async()=>{
   const before=await snapshot(source.pool);
   await source.pool.query(fs.readFileSync(path.join(root,'schema/staging-role-policy.sql'),'utf8'));
   await source.pool.query(fs.readFileSync(path.join(root,'schema/staging-runtime-grants.sql'),'utf8'));
   await source.pool.query(fs.readFileSync(path.join(root,'schema/staging-role-policy.sql'),'utf8'));
   assert.deepEqual(await snapshot(source.pool),before);
   const c=await source.pool.connect();
   try{await c.query('SET ROLE edufusion_runtime');await assertProductionSchema(c.query.bind(c),{integrity:true});}
   finally{await c.query('RESET ROLE');c.release();}
  });
  const changes=[['MAXVALUE','MAXVALUE 100'],['MINVALUE','MINVALUE 0'],['START','START 2'],['INCREMENT','INCREMENT 2'],['CACHE','CACHE 2'],['CYCLE','CYCLE'],['OWNED BY','OWNED BY NONE'],['foreign OWNED BY','OWNED BY public.enrollments.id']];
  for(const [label,sql] of changes)await t.test('sequence '+label+' structural drift fails closed',async()=>{
   const c=await source.pool.connect();
   try{
    await c.query('BEGIN');await c.query('ALTER SEQUENCE predictions_id_seq '+sql);
    await assert.rejects(assertProductionSchema(c.query.bind(c),{integrity:true}),{code:'SCHEMA_SEQUENCE_DRIFT'});
   }finally{await c.query('ROLLBACK');c.release();}
  });
  await t.test('ordinary nextval advancement is not sequence structure drift',async()=>{
   const before=(await source.pool.query('SELECT last_value::text FROM predictions_id_seq')).rows[0].last_value;
   await source.pool.query("SELECT nextval('predictions_id_seq')");
   await assertProductionSchema(source.pool.query.bind(source.pool),{integrity:true});
   assert.notEqual((await source.pool.query('SELECT last_value::text FROM predictions_id_seq')).rows[0].last_value,before);
  });
 }finally{await Promise.all(pools.map(p=>p.end()));await admin.end();}
});
