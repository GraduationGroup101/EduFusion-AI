require('./helpers/serviceKeys');
const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { randomUUID, generateKeyPairSync, sign } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');
const db = require('../src/db');
const { openBetaDatabase } = require('./helpers/betaDatabase');
const { createSession } = require('../src/lib/session');
const ledger = require('../src/beta/store');
const spend = require('../src/beta/spend');
const contracts = require('../src/beta/spend/contracts');
const operator = require('../src/beta/operator/database');
const { fingerprint } = require('../src/lectureStudy/validation');
const { policy } = require('../src/beta/policy');
process.env.NODE_ENV = 'test';
const app = require('../src/app');
const reason = 'Synthetic financial controls review';
for (const real of process.env.BETA_TEST_PG_ONLY === 'true' ? [true] : [false, ...(process.env.BETA_TEST_PG_PORT ? [true] : [])]) {
  test(real ? 'Beta spend isolated PostgreSQL' : 'Beta spend isolated PGlite', async t => {
    const database = await openBetaDatabase(real,{spendFixtures:false});
    const original = { fetch:global.fetch,query:operator.query,transaction:operator.transaction };
    const savedEnv = {...process.env};
    const keys = generateKeyPairSync('ed25519'); const dir = fs.mkdtempSync(path.join(os.tmpdir(),'beta-finance-'));
    const publicKey = keys.publicKey.export({type:'spki',format:'pem'});
    const keyFile = path.join(dir,'evidence.json'), witnessFile = path.join(dir,'witness.json');
    fs.writeFileSync(keyFile,JSON.stringify({finance:{public_key:publicKey,commands:['profile','limits','expand','report','settle']}}));
    fs.writeFileSync(witnessFile,JSON.stringify({finance:publicKey}));
    Object.assign(process.env,{ PRIVATE_BETA_ENABLED:'true',PRIVATE_BETA_SPEND_ENABLED:'true',PRIVATE_BETA_SPEND_ADMIN_ENABLED:'true',
      PRIVATE_BETA_SPEND_ADMIN_WRITES_ENABLED:'true',BETA_SPEND_EVIDENCE_KEYS_FILE:keyFile,BETA_SPEND_WITNESS_KEYS_FILE:witnessFile,
      BETA_SPEND_WITNESS_URL:'https://spend-witness.synthetic.test',BETA_SPEND_WITNESS_TOKEN:'synthetic-witness-token-'.repeat(3) });
    delete process.env.PRIVATE_BETA_AI_ENABLED; delete process.env.PRIVATE_BETA_ORAL_SPEND_ENABLED;
    process.env.BETA_SPEND_EPOCH = (await db.query('SELECT epoch FROM beta_spend_fund')).rows[0].epoch;
    operator.query = async (_kind,sql,params) => db.transaction(async client => {await client.query('SET LOCAL ROLE edufusion_beta_operator');return client.query(sql,params);});
    let lastSqlError;
    operator.transaction = async (_kind,work) => db.transaction(async client => {await client.query('SET LOCAL ROLE edufusion_beta_operator');try{return await work(client);}catch(error){lastSqlError=error.message;throw error;}});
    const cookieFor = async user => { let cookie; await createSession({headers:{},get:()=>undefined},{cookie(n,v){cookie=n+'='+v;}},user);return cookie; };
    const adminId = (await db.query("INSERT INTO app_users(username,password_hash,role) VALUES($1,'!','admin') RETURNING id",['finance-'+randomUUID()])).rows[0].id;
    const adminCookie = await cookieFor({id:adminId,role:'admin'});
    const api = (method,body={},key=randomUUID(),cookie=adminCookie) => {
      const call = request(app)[method]('/api/admin/beta-spend'+(method==='post'?'/commands':''));
      if(cookie)call.set('Cookie',cookie);return method==='get'?call:call.set('X-Requested-With','test').set('Idempotency-Key',key).send(body);
    };
    const signed = (command,payload,overrides={}) => {
      const claim = {v:1,kid:'finance',epoch:process.env.BETA_SPEND_EPOCH,command,payload_digest:fingerprint(payload),
        reference:'synthetic/immutable-financial-evidence',evidence_sha256:'e'.repeat(64),producer_fenced:true,
        fence_sha256:'f'.repeat(64),scope:'all_local_and_remote_senders',
        verdict:command==='profile'?'verified_bounds':command==='expand'?'pilot_review':command==='report'?'reported_cost':'final_billing',
        issued_at:new Date().toISOString(),expires_at:new Date(Date.now()+60000).toISOString(),...overrides};
      return {claim,signature:sign(null,Buffer.from(fingerprint(claim)),keys.privateKey).toString('base64url')};
    };
    const command = (name,payload={},proof=signed(name,payload),key=randomUUID()) => api('post',{command:name,reason,epoch:process.env.BETA_SPEND_EPOCH,payload,evidence:proof},key);
    const install = async (boundary='general_chat',amount=1000,changes={}) => {
      const payload = {boundary,manifest:contracts.manifest(boundary),provider:'synthetic',provider_ceiling:50000000,feature_ceiling:50000000,
        components:[{unit:'request',maximum_units:1,rate_micro_usd:amount,per_units:1}],sources:['https://billing.synthetic.test/fixture'],
        bounds_sha256:'b'.repeat(64),provider_controls_sha256:'c'.repeat(64),producer_revision:'a'.repeat(40),
        expires_at:new Date(Date.now()+3600000).toISOString(),description:'Synthetic test units; these are not real AI prices.',
        ...(boundary==='oral_session'?{meters:{model:50,tts:100,stt:50}}:{}),...changes};
      const response = await command('profile',payload);assert.equal(response.status,200,JSON.stringify(response.body)); return fingerprint(payload);
    };
    const fixture = async (feature='general_message') => {
      const id = (await db.query("SELECT edufusion_register_learner('Finance fixture',$1,'university',NULL,NULL) AS id",[randomUUID()+'@example.test'])).rows[0].id;
      const pid=randomUUID(),cid=randomUUID();await db.query("INSERT INTO beta_campaigns(id,name) VALUES($1,'Financial fixture')",[cid]);
      await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES($1,$2,$3,clock_timestamp()+interval '7 days')",[pid,cid,id]);
      for(const [name,p]of Object.entries(policy))await db.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES($1,$2,$3)',[pid,name,p.units]);
      const operation=(await ledger.reserve({participantId:pid,feature,key:randomUUID(),requestHash:'a'.repeat(64),
        ...(['lecture_source','visual_source'].includes(feature)?{videoId:'abcdefghijk',durationSeconds:600}:{}),
        ...(['document_generation','lecture_quiz'].includes(feature)?{questionCount:1}:{})}).catch(error=>{if(error.code!=='beta_work_paused')throw error;return null;}));
      return {pid,cid,id,operation:operation?.operation};
    };
    const activateFixture = async (feature='general_message') => {
      const owner=await fixture(feature);await db.query('UPDATE beta_campaigns SET work_enabled=true WHERE id=$1',[owner.cid]);
      owner.operation=(await ledger.reserve({participantId:owner.pid,feature,key:randomUUID(),requestHash:'a'.repeat(64),
        ...(['lecture_source','visual_source'].includes(feature)?{videoId:'abcdefghijk',durationSeconds:600}:{}),
        ...(['document_generation','lecture_quiz'].includes(feature)?{questionCount:1}:{})})).operation;return owner;
    };
    const dispatch = owner => ledger.transition({participantId:owner.pid,operationId:owner.operation.id,action:'dispatch'});
    const reserveRow = async owner => (await db.query('SELECT * FROM beta_spend_reservations WHERE target_id=$1',[owner.operation.id])).rows[0];
    let sequence=0,head='0'.repeat(64),witnessCalls=0,mode='normal';const seen=new Set();
    const syncWitness = async () => {const f=(await db.query('SELECT * FROM beta_spend_fund')).rows[0];sequence=Number(f.witness_sequence);head=f.witness_head;};
    global.fetch = async (url,options) => {
      assert.equal(String(url),'https://spend-witness.synthetic.test/');witnessCalls++;assert.equal(options.redirect,'error');
      const input=JSON.parse(options.body);
      if(mode==='outage')throw new Error('Synthetic outage');
      const grantKey=[input.command,input.reservation_id,input.call_key||''].join(':');
      if(input.sequence!==sequence||input.previous_head!==head||seen.has(grantKey))return new Response('{}',{status:409});
      const previous=head;sequence++;head=fingerprint([head,input]);seen.add(grantKey);
      const claim={v:1,kid:'finance',command:input.command,epoch:input.epoch,sequence,previous_head:previous,head,created:true,
        profile_id:input.profile_id,bounds_verified:true,provider_controls_verified:true,
        call_id:input.call_id,call_key:input.call_key,call_kind:input.call_kind,
        reservation_id:input.reservation_id,amount:input.amount,request_digest:fingerprint(input),expires_at:new Date(Date.now()+30000).toISOString()};
      if(mode==='lost_ack')throw new Error('Witness retained liability; reply lost');
      if(mode==='wrong_amount')claim.amount++;
      const signature=sign(null,Buffer.from(fingerprint(claim)),keys.privateKey).toString('base64url');
      return new Response(JSON.stringify({claim,signature:mode==='bad_signature'?'A'.repeat(86):signature}));
    };
    const pauseAll = async () => {await db.query('UPDATE beta_campaigns SET work_enabled=false');await db.query('UPDATE beta_spend_fund SET paused=true');};
    try {
      await t.test('default-off fund, unverified tariffs and all-flags activation cannot launch',async()=>{
        const f=(await db.query('SELECT * FROM beta_spend_fund')).rows[0];assert.equal(f.paused,true);assert.equal(f.cohort_limit,5);assert.equal(Number(f.ceiling),50000000);
        await assert.rejects(spend.assertActivation(),{code:'beta_spend_external_guarantee_unverified'});
        process.env.PRIVATE_BETA_SPEND_LAUNCH_APPROVED='true';await assert.rejects(spend.assertActivation(),{code:'beta_spend_external_guarantee_unverified'});
        const owner=await activateFixture();await assert.rejects(dispatch(owner),{code:'beta_spend_pricing'});assert.equal(witnessCalls,0);await pauseAll();
      });
      await t.test('reported USD preserves tiny charges and rounds upward without floating multiplication',async()=>{
        for(const [usd,expected]of [[0,'0'],[1e-7,'1'],['1.1e-6','2'],['0.12345600001','123457'],['49.9999999','50000000'],['51','51000000']])assert.equal(contracts.usdToMicro(usd),expected);
        for(const usd of [-1,Infinity,NaN,'unavailable'])assert.throws(()=>contracts.usdToMicro(usd),{code:'beta_spend_report_invalid'});
      });
      await t.test('Admin session, CSRF, no-store and dedicated role enforce protected reporting',async()=>{
        assert.equal((await api('get',{},randomUUID(),null)).status,401);
        const owner=await fixture();const cookie=await cookieFor({id:owner.id,role:'learner'});
        assert.equal((await api('get',{},randomUUID(),cookie)).status,403);
        assert.equal((await request(app).post('/api/admin/beta-spend/commands').set('Cookie',adminCookie).send({command:'pause',reason})).status,403);
        const result=await api('get');assert.equal(result.status,200);assert.equal(result.headers['cache-control'],'no-store');assert.equal(result.body.launch_ready,false);
      });
      await t.test('paused readiness reports matching pricing contracts without granting or changing the ledger', async () => {
        const endpoint = '/api/admin/beta-spend/readiness';
        await request(app).get(endpoint).expect(401);
        const originalStatus = require('../src/beta/spend/witness').status;
        const response = await request(app).get(endpoint).set('Cookie', adminCookie).expect(200);
        assert.equal(response.headers['cache-control'], 'no-store');
        assert.equal(response.body.fund_paused, true);
        assert.deepEqual(response.body.witness, {reachable: false});
        assert.equal(response.body.pricing_contracts.length, contracts.names.length);
        assert.ok(response.body.pricing_contracts.every(x => x.manifest === contracts.manifest(x.boundary)));
        const { epoch, witness_head } = (await db.query('SELECT epoch,witness_head FROM beta_spend_fund')).rows[0];
        const witnessService = require('../src/beta/spend/witness');
        witnessService.status = async () => ({epoch, sequence: 0, head: witness_head, held: true, policy_current: true});
        try {
          const ready = await request(app).get(endpoint).set('Cookie', adminCookie).expect(200);
          assert.deepEqual(ready.body.witness, {reachable: true, current_policy: true, held: true, ledger_matches: true});
          const pricing = ready.body.pricing_contracts.find(x => x.boundary === 'general_chat');
          assert.deepEqual(pricing.registered_profile_ids, []);
          witnessService.status = async () => ({epoch, sequence: 1, head: witness_head, held: true, policy_current: true});
          const mismatch = await request(app).get(endpoint).set('Cookie', adminCookie).expect(200);
          assert.equal(mismatch.body.witness.ledger_matches, false);
          assert.equal(witnessCalls, 0);
        } finally { witnessService.status = originalStatus; }
      });
      await t.test('unsigned, altered, stale and wrong-purpose pricing evidence is rejected',async()=>{
        assert.equal((await command('profile',{},{})).status,400);
        const payload={ceiling:50000000,participant_ceiling:5000000,warning_remaining:5000000};
        assert.equal((await command('limits',payload,signed('limits',payload,{payload_digest:'f'.repeat(64)}))).status,403);
        assert.equal((await command('limits',payload,signed('limits',payload,{expires_at:new Date(Date.now()-1000).toISOString()}))).status,403);
        await install();
      });
      await t.test('signed Chatbot document profiles retain the exact producer hash and split allocations',async()=>{
        const input={boundary:'document_chat',manifest:contracts.manifest('document_chat'),provider:'openrouter',
          provider_ceiling:50000000,feature_ceiling:50000000, producer_revision:'a'.repeat(40),
          components:[{unit:'request',maximum_units:1,rate_micro_usd:21102,per_units:1},
            {unit:'fee',maximum_units:1,rate_micro_usd:1,per_units:1,provider:'chatbot_storage'}],
          sources:['https://billing.synthetic.test/fixture'],bounds_sha256:'b'.repeat(64),provider_controls_sha256:'c'.repeat(64),
          storage_sha256:'d'.repeat(64),storage_evidence_sha256:'e'.repeat(64),generation_key_sha256:'f'.repeat(64),
          costs:{chatbot_generation:21101,chatbot_embedding:1,chatbot_storage:1},
          embedding:{credential_sha256:'a'.repeat(64),profile:'synthetic:openrouter',provider:'openai',prompt_micro_usd_per_million:20000},
          expires_at:new Date(Date.now()+3600000).toISOString(),description:'Synthetic document generation, embedding and retention evidence.'};
        const incomplete={...input};
        delete incomplete.storage_evidence_sha256;
        assert.equal((await command('profile',incomplete)).status,400);
        const badAllocation={...input,costs:{...input.costs,chatbot_storage:2}};
        const mismatched=await command('profile',badAllocation);
        assert.equal(mismatched.status,503);
        assert.equal(mismatched.body.code,'beta_spend_pricing');
        const good=await command('profile',input);
        assert.equal(good.status,200,JSON.stringify(good.body));
        const id=fingerprint(input);
        const row=(await db.query('SELECT profile FROM beta_spend_profiles WHERE id=$1',[id])).rows[0];
        assert.equal(fingerprint(row.profile),id);
        assert.deepEqual((await db.query('SELECT provider,amount::int AS amount FROM beta_spend_profile_providers WHERE profile_id=$1 ORDER BY provider',[id])).rows,
          [{provider:'chatbot_storage',amount:1},{provider:'openrouter',amount:21102}]);
      });
      await t.test('runtime cannot edit limits, prices, evidence, receipts or audits',async()=>{
        await db.transaction(async c=>{await c.query('SET LOCAL ROLE edufusion_backend_runtime');
          for(const sql of ['UPDATE beta_spend_fund SET paused=false','DELETE FROM beta_spend_profiles','DELETE FROM beta_spend_audit',
            "INSERT INTO beta_spend_commands VALUES(1,gen_random_uuid(),'x','{}')",'SELECT beta_spend_read(\'x\')']) {
            await c.query('SAVEPOINT denied');await assert.rejects(c.query(sql),{code:'42501'});await c.query('ROLLBACK TO denied');
          }
        });
      });
      await t.test('concurrent same-operation requests obtain one financial and one quota dispatch',async()=>{
        await db.query('UPDATE beta_spend_fund SET paused=false');const owner=await activateFixture();const before=witnessCalls;
        const results=await Promise.allSettled(Array.from({length:12},()=>dispatch(owner)));
        assert.equal(results.filter(r=>r.status==='fulfilled'&&r.value.changed).length,1,JSON.stringify(results.map(r=>r.status==='rejected'?{code:r.reason.code,message:r.reason.message}:r.value)));
        assert.equal(witnessCalls-before,1);assert.equal(Number((await reserveRow(owner)).accounted),1000);
        assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_spend_reservations WHERE target_id=$1',[owner.operation.id])).rows[0].n,1);
        await spend.assertLive(owner.pid,owner.operation.id);
      });
      await t.test('cross-campaign concurrency cannot exceed one shared pilot fund',async()=>{
        const owners=await Promise.all(Array.from({length:10},()=>activateFixture()));
        const current=Number((await db.query('SELECT COALESCE(sum(accounted),0) AS n FROM beta_spend_reservations')).rows[0].n);
        await db.query('UPDATE beta_spend_fund SET ceiling=$1',[current+3000]);
        const results=await Promise.allSettled(owners.map(dispatch));assert.equal(results.filter(r=>r.status==='fulfilled'&&r.value.changed).length,3);
        assert.equal(Number((await db.query('SELECT sum(accounted) AS n FROM beta_spend_reservations')).rows[0].n),current+3000);
        // Owner-only synthetic reset; no production command raises the $50 fund.
        await db.query('UPDATE beta_spend_fund SET ceiling=50000000');
      });
      await t.test('participant ceilings reserve in-flight liabilities before paid work',async()=>{
        const owner=await activateFixture();await db.query('UPDATE beta_spend_fund SET participant_ceiling=999');
        const before=witnessCalls;await assert.rejects(dispatch(owner),/beta_spend_participant_limit/);assert.equal(witnessCalls,before);
        await db.query('UPDATE beta_spend_fund SET participant_ceiling=5000000');
      });
      await t.test('wrong owner or cheaper alternate boundary cannot obtain a reservation',async()=>{
        const owner=await activateFixture(),other=await activateFixture();
        await assert.rejects(spend.prepare({participantId:other.pid,operationId:owner.operation.id,feature:'general_message'}),/beta_spend_binding/);
        await pauseAll();await install('document_ingest');await db.query('UPDATE beta_spend_fund SET paused=false');await db.query('UPDATE beta_campaigns SET work_enabled=true WHERE id=$1',[owner.cid]);
        await assert.rejects(spend.prepare({participantId:owner.pid,operationId:owner.operation.id,boundary:'document_ingest'}),/beta_spend_binding/);
      });
      await t.test('alternate direct SQL dispatch cannot bypass admission',async()=>{
        const owner=await activateFixture();await assert.rejects(db.query("UPDATE beta_operations SET status='dispatched' WHERE id=$1",[owner.operation.id]),/beta_spend_required/);
      });
      await t.test('actual HTTP dispatch permits are one-time across retries and restored heads',async()=>{
        const owner=await activateFixture();await dispatch(owner);const old=(await db.query('SELECT * FROM beta_spend_fund')).rows[0];
        await spend.take(owner.pid,owner.operation.id);const fresh=(await db.query('SELECT * FROM beta_spend_fund')).rows[0],before=witnessCalls;
        await assert.rejects(spend.take(owner.pid,owner.operation.id),{code:'beta_spend_already_admitted'});assert.equal(witnessCalls,before);
        await db.query('UPDATE beta_spend_fund SET witness_sequence=$1,witness_head=$2',[old.witness_sequence,old.witness_head]);
        await assert.rejects(spend.take(owner.pid,owner.operation.id,{key:'another-dispatch'}),/beta_spend_binding/);
        // Restore the exact synthetic signed checkpoint, never the witness.
        await db.query('UPDATE beta_spend_fund SET witness_sequence=$1,witness_head=$2',[fresh.witness_sequence,fresh.witness_head]);
      });
      await t.test('lost witness acknowledgement retains durable money and never repeats paid dispatch',async()=>{
        const owner=await activateFixture();mode='lost_ack';await assert.rejects(dispatch(owner));mode='normal';
        const row=await reserveRow(owner);assert.equal(row.state,'reserved');assert.equal(Number(row.accounted),1000);
        await assert.rejects(dispatch(owner),/beta_spend_witness_unavailable/);
        assert.equal((await db.query('SELECT status FROM beta_operations WHERE id=$1',[owner.operation.id])).rows[0].status,'reserved');
        await syncWitness();
      });
      await t.test('primary rollback after witness success cannot erase its durable reservation',async()=>{
        const owner=await activateFixture();const input={participantId:owner.pid,operationId:owner.operation.id,feature:'general_message'};
        await spend.prepare(input);
        await assert.rejects(db.transaction(async client=>{await spend.admit(client,input);throw new Error('Synthetic primary commit failure');}),/Synthetic primary/);
        assert.equal((await reserveRow(owner)).state,'reserved');await assert.rejects(dispatch(owner),/beta_spend_witness_unavailable/);await syncWitness();
      });
      await t.test('provider/witness outage retains the reservation; malformed signed grants do not dispatch',async()=>{
        for(const failure of ['outage','wrong_amount','bad_signature']){
          const owner=await activateFixture();mode=failure;await assert.rejects(dispatch(owner));mode='normal';
          assert.equal((await reserveRow(owner)).state,'reserved');await syncWitness();
        }
      });
      await t.test('restored primary head and wrong authority epoch fail closed',async()=>{
        const owner=await activateFixture();const fund=(await db.query('SELECT * FROM beta_spend_fund')).rows[0];
        await dispatch(owner);await db.query('UPDATE beta_spend_fund SET witness_sequence=$1,witness_head=$2',[fund.witness_sequence,fund.witness_head]);
        const other=await activateFixture();await assert.rejects(dispatch(other),/beta_spend_witness_unavailable/);
        const epoch=process.env.BETA_SPEND_EPOCH;process.env.BETA_SPEND_EPOCH=randomUUID();await assert.rejects(dispatch(other),{code:'beta_spend_restore_hold'});process.env.BETA_SPEND_EPOCH=epoch;
        await syncWitness();
      });
      await t.test('pricing drift and expiration stop new work without altering lifetime allowances',async()=>{
        const owner=await activateFixture();const before=(await db.query('SELECT * FROM beta_allowances WHERE participant_id=$1 ORDER BY feature',[owner.pid])).rows;
        const key=process.env.GROQ_MODEL;process.env.GROQ_MODEL='synthetic-drift';await assert.rejects(dispatch(owner),{code:'beta_spend_pricing'});
        if(key===undefined)delete process.env.GROQ_MODEL;else process.env.GROQ_MODEL=key;
        assert.deepEqual((await db.query('SELECT * FROM beta_allowances WHERE participant_id=$1 ORDER BY feature',[owner.pid])).rows,before);
      });
      await t.test('provider and feature ceilings cannot be bypassed by a different campaign',async()=>{
        await pauseAll();await install('document_chat',1000,{provider:'synthetic-low-provider',provider_ceiling:999});
        await db.query('UPDATE beta_spend_fund SET paused=false');let owner=await activateFixture('document_message');
        await assert.rejects(dispatch(owner),/beta_spend_provider_limit/);
        await pauseAll();await install('question_generator',1000,{provider:'synthetic-qg',feature_ceiling:999});
        await db.query('UPDATE beta_spend_fund SET paused=false');owner=await activateFixture('document_generation');
        await assert.rejects(dispatch(owner),/beta_spend_feature_limit/);
      });
      await t.test('a profile that expires in flight cannot admit a continuation',async()=>{
        await pauseAll();await install('document_ingest',1000,{expires_at:new Date(Date.now()+1500).toISOString()});
        await db.query('UPDATE beta_spend_fund SET paused=false');const owner=await activateFixture('document_ingest');await dispatch(owner);
        await new Promise(resolve=>setTimeout(resolve,1550));
        await assert.rejects(spend.assertLive(owner.pid,owner.operation.id),{code:'beta_spend_required'});
      });
      await t.test('Oral calls meter verified liabilities inside one session hold and retain actual observations',async()=>{
        await pauseAll();await install('oral_session',200);await db.query('UPDATE beta_spend_fund SET paused=false');
        const owner=await activateFixture('oral_session');await dispatch(owner);const row=await reserveRow(owner);
        const meter=(id,kind)=>db.transaction(c=>spend.meter(c,owner.pid,owner.operation.id,id,kind));
        const calls=[randomUUID(),randomUUID()];for(const id of calls)await meter(id,'tts');
        await assert.rejects(meter(randomUUID(),'model'),/beta_spend_session_limit/);
        await assert.rejects(meter(calls[0],'tts'),/beta_spend_already_admitted/);
        await db.query('SELECT beta_spend_provider_cost($1,$2,$3)',[calls[0],'synthetic/generation-1',90]);
        await db.query('SELECT beta_spend_provider_cost($1,$2,$3)',[calls[0],'synthetic/generation-1',90]);
        assert.equal(Number((await reserveRow(owner)).accounted),200);
        await db.query('SELECT beta_spend_provider_cost($1,$2,$3)',[calls[1],'synthetic/generation-2',300]);
        assert.equal((await db.query('SELECT paused FROM beta_spend_fund')).rows[0].paused,true);
        assert.equal(Number((await db.query('SELECT accounted FROM beta_spend_reservations WHERE id=$1',[row.id])).rows[0].accounted),390);
      });
      await t.test('an Oral continuation after primary counter rollback requires the independent witness',async()=>{
        await pauseAll();await install('oral_session',500);await db.query('UPDATE beta_spend_fund SET paused=false');
        const owner=await activateFixture('oral_session');await dispatch(owner);const old=(await db.query('SELECT * FROM beta_spend_fund')).rows[0];
        await db.transaction(c=>spend.meter(c,owner.pid,owner.operation.id,randomUUID(),'model'));
        const fresh=(await db.query('SELECT * FROM beta_spend_fund')).rows[0];
        await db.query('UPDATE beta_spend_fund SET witness_sequence=$1,witness_head=$2',[old.witness_sequence,old.witness_head]);
        await assert.rejects(db.transaction(c=>spend.meter(c,owner.pid,owner.operation.id,randomUUID(),'model')),/beta_spend_witness_unavailable/);
        assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_spend_dispatches WHERE reservation_id=(SELECT id FROM beta_spend_reservations WHERE target_id=$1)',[owner.operation.id])).rows[0].n,1);
        await db.query('UPDATE beta_spend_fund SET witness_sequence=$1,witness_head=$2',[fresh.witness_sequence,fresh.witness_head]);
      });
      await t.test('OpenRouter and ElevenLabs reuse configured keys while other provider separation remains enforced',async()=>{
        const credentials=require('../src/beta/spend/credentials'),provider=require('../src/oralExam/modelProvider').oralExam;
        delete process.env.ORAL_EXAM_API_KEY;delete process.env.BETA_ORAL_EXAM_API_KEY;
        assert.throws(()=>credentials.headers(provider),{code:'beta_spend_credentials_required'});
        process.env.ORAL_EXAM_API_KEY='synthetic-legacy-key';
        process.env.ELEVENLABS_API_KEY='synthetic-voice-key';delete process.env.BETA_ELEVENLABS_API_KEY;
        assert.equal(credentials.headers(provider).Authorization,'Bearer synthetic-legacy-key');
        assert.equal(credentials.key('BETA_ELEVENLABS_API_KEY','ELEVENLABS_API_KEY'),'synthetic-voice-key');
        const manifest=contracts.manifest('oral_session');
        const oralProfile=require('../src/beta/oral').profile();
        process.env.BETA_ORAL_EXAM_API_KEY='synthetic-legacy-key';
        process.env.BETA_ELEVENLABS_API_KEY='synthetic-voice-key';
        assert.equal(contracts.manifest('oral_session'),manifest);
        assert.equal(require('../src/beta/oral').profile(),oralProfile);
        assert.equal(credentials.headers(provider).Authorization,'Bearer synthetic-legacy-key');
        process.env.BETA_ORAL_EXAM_API_KEY='synthetic-isolated-beta-key';assert.equal(credentials.headers(provider).Authorization,'Bearer synthetic-isolated-beta-key');
        assert.notEqual(contracts.manifest('oral_session'),manifest);
        assert.equal(provider.headers().Authorization,'Bearer synthetic-legacy-key');
        const groq={name:'groq',headers:()=>({})};
        const oldGroq=process.env.GROQ_API_KEY,oldBetaGroq=process.env.BETA_GROQ_API_KEY;
        process.env.GROQ_API_KEY=process.env.BETA_GROQ_API_KEY='synthetic-groq-key';
        assert.throws(()=>credentials.headers(groq),{code:'beta_spend_credentials_required'});
        if(oldGroq===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=oldGroq;
        if(oldBetaGroq===undefined)delete process.env.BETA_GROQ_API_KEY;else process.env.BETA_GROQ_API_KEY=oldBetaGroq;
        delete process.env.BETA_ELEVENLABS_API_KEY;delete process.env.ELEVENLABS_API_KEY;
        delete process.env.BETA_ORAL_EXAM_API_KEY;delete process.env.ORAL_EXAM_API_KEY;
      });
      await t.test('kill switch stops paid continuation but completed results remain readable',async()=>{
        await db.query('UPDATE beta_spend_fund SET paused=false');const owner=await activateFixture();await dispatch(owner);await db.query('UPDATE beta_spend_fund SET paused=true');
        await assert.rejects(spend.assertLive(owner.pid,owner.operation.id),{code:'beta_spend_required'});
        await ledger.transition({participantId:owner.pid,operationId:owner.operation.id,action:'commit',receipt:{status:200,body:{answer:'Existing owned result'}}});
        assert.equal(Number((await reserveRow(owner)).accounted),1000);assert.equal((await reserveRow(owner)).state,'completed');
      });
      await t.test('low-budget, stuck-liability and missing-pricing alerts are retained and deduplicated',async()=>{
        await db.query('UPDATE beta_spend_fund SET warning_remaining=50000000');
        await db.query("UPDATE beta_spend_reservations SET created_at=clock_timestamp()-interval '20 minutes' WHERE state='reserved'");
        await db.transaction(async c=>{await c.query('SET LOCAL ROLE edufusion_beta_monitor');const a=(await c.query('SELECT beta_spend_monitor() AS data')).rows[0].data;assert.ok(a.active.includes('budget_low'));assert.ok(a.active.includes('financial_outcome_pending'));});
        const before=(await db.query("SELECT count(*) AS n FROM beta_operator_alerts WHERE target_kind='budget'")).rows[0].n;
        await db.query('SELECT beta_spend_monitor()');assert.equal((await db.query("SELECT count(*) AS n FROM beta_operator_alerts WHERE target_kind='budget'")).rows[0].n,before);
      });
      await t.test('unsigned expansion and incomplete pilot cannot approve a twenty-person cohort',async()=>{
        await pauseAll();await assert.rejects(db.query("INSERT INTO beta_campaigns(id,name,capacity) VALUES($1,'Too early',20)",[randomUUID()]),/beta_spend_checkpoint_required/);
        const payload={confirm:'APPROVE FIFTEEN ADDITIONAL PARTICIPANTS',review_reference:'synthetic/pilot-checkpoint'};
        const response=await command('expand',payload);assert.equal(response.status,409);assert.equal((await db.query('SELECT cohort_limit FROM beta_spend_fund')).rows[0].cohort_limit,5);
      });
      await t.test('reported costs never refund uncertain liabilities; final settlement requires fenced evidence and witness',async()=>{
        const row=(await db.query("SELECT * FROM beta_spend_reservations WHERE state='completed' LIMIT 1")).rows[0];
        const payload={reservation_id:row.id,actual_micro_usd:100,provider_reference:'synthetic/final-invoice'};
        const report=await command('report',payload);assert.equal(report.status,200,JSON.stringify(report.body));
        assert.equal(Number((await db.query('SELECT accounted FROM beta_spend_reservations WHERE id=$1',[row.id])).rows[0].accounted),1000);
        assert.equal((await command('settle',payload,signed('settle',payload,{producer_fenced:false}))).status,403);
        const proof=signed('settle',payload),key=randomUUID(),before=witnessCalls;
        const results=await Promise.all(Array.from({length:3},()=>command('settle',payload,proof,key)));
        for(const result of results)assert.equal(result.status,200,JSON.stringify(result.body)+' '+lastSqlError);
        assert.equal(witnessCalls-before,1);
        assert.equal(Number((await db.query('SELECT accounted FROM beta_spend_reservations WHERE id=$1',[row.id])).rows[0].accounted),100);
      });
      await t.test('an unresolved paid outcome cannot free money even with a signed billing assertion',async()=>{
        const row=(await db.query("SELECT * FROM beta_spend_reservations WHERE state='reserved' LIMIT 1")).rows[0];
        const payload={reservation_id:row.id,actual_micro_usd:0,provider_reference:'synthetic/not-final'},before=witnessCalls;
        const response=await command('settle',payload);assert.equal(response.status,409,JSON.stringify(response.body));assert.equal(witnessCalls,before);
        assert.equal(Number((await db.query('SELECT accounted FROM beta_spend_reservations WHERE id=$1',[row.id])).rows[0].accounted),Number(row.amount));
        const queue=await request(app).get('/api/admin/beta-spend/reservations').set('Cookie',adminCookie);assert.equal(queue.status,200);assert.ok(queue.body.rows.some(r=>r.id===row.id));
      });
      await t.test('immutable Admin responses recover a lost reply without repeating a decision',async()=>{
        const key=randomUUID(),body={command:'pause',reason};const first=await api('post',body,key);assert.equal(first.status,200);
        assert.deepEqual((await api('post',body,key)).body,first.body);
        assert.equal((await api('post',{...body,reason:'Changed financial command request'},key)).status,409);
        await assert.rejects(db.query("UPDATE beta_spend_audit SET event='hidden'"),{code:'42501'});
        await assert.rejects(db.query("DELETE FROM beta_spend_profiles"),{code:'42501'});
      });
      await t.test('a finalized five-user pilot still needs signed explicit expansion review',async()=>{
        await pauseAll();
        // Synthetic finalized pilot input. The application has no bulk-settle
        // endpoint; earlier cases verify real evidence and retained holds.
        await db.query("UPDATE beta_spend_reservations SET state='settled'");
        const owners=[];
        for(let i=0;i<6;i++){
          const owner=await fixture(),application=randomUUID();
          await db.query(`INSERT INTO beta_applications(id,campaign_id,name,email,education_level,intended_use,lang,status)
            VALUES($1,$2,'Pilot',$3,'university','Synthetic completed pilot','en','active')`,[application,owner.cid,randomUUID()+'@example.test']);
          if(i<5){await db.query('UPDATE beta_participants SET application_id=$2 WHERE id=$1',[owner.pid,application]);owners.push(owner);}
          else {
            // UPDATE cannot create an activation seat; the canonical INSERT
            // guard is exercised with a separate fresh learner below.
            owners.push({...owner,application});
          }
        }
        const extra=(await db.query("SELECT edufusion_register_learner('Pilot limit',$1,'university',NULL,NULL) AS id",[randomUUID()+'@example.test'])).rows[0].id;
        await assert.rejects(db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,application_id,expires_at) VALUES($1,$2,$3,$4,clock_timestamp()+interval '7 days')",[randomUUID(),owners[5].cid,extra,owners[5].application]),/beta_spend_checkpoint_required/);
        const payload={confirm:'APPROVE FIFTEEN ADDITIONAL PARTICIPANTS',review_reference:'synthetic/five-user-final-review'};
        assert.equal((await command('expand',payload)).status,200);assert.equal((await db.query('SELECT cohort_limit FROM beta_spend_fund')).rows[0].cohort_limit,20);
        await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,application_id,expires_at) VALUES($1,$2,$3,$4,clock_timestamp()+interval '7 days')",[randomUUID(),owners[5].cid,extra,owners[5].application]);
        assert.equal((await command('expand',payload)).status,409);
      });
      await t.test('ordinary accounts have no financial admission or new quota requirement',async()=>{
        const before=witnessCalls;const id=(await db.query("SELECT edufusion_register_learner('Legacy',$1,'university',NULL,NULL) AS id",[randomUUID()+'@example.test'])).rows[0].id;
        assert.equal(await ledger.findParticipant({id,role:'learner'}),null);assert.equal(witnessCalls,before);
        const report=await api('get');assert.equal(report.body.launch_ready,false);assert.equal(report.body.oral_counter_is_external_cap,false);
      });
    } finally {
      global.fetch=original.fetch;operator.query=original.query;operator.transaction=original.transaction;
      for(const key of Object.keys(process.env))if(!(key in savedEnv))delete process.env[key];Object.assign(process.env,savedEnv);
      fs.unlinkSync(keyFile);fs.unlinkSync(witnessFile);fs.rmdirSync(dir);await database.close();
    }
  });
}
after(()=>db.pool.end());
