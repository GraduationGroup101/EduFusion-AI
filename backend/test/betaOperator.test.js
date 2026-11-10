require('./helpers/serviceKeys');
const assert=require('node:assert/strict');
const {test,after}=require('node:test');
const {randomUUID,generateKeyPairSync,sign,createHash}=require('node:crypto');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const request=require('supertest');
const db=require('../src/db');
const learning=require('../src/lectureStudy/database');
const {openStudyDatabase}=require('./helpers/betaStudyDatabase');
const {createSession}=require('../src/lib/session');
const ledger=require('../src/beta/store');
const {policy}=require('../src/beta/policy');
const remote=require('../src/beta/operator/database');
const evidence=require('../src/beta/operator/evidence');
const service=require('../src/beta/operator/service');
const worker=require('../src/beta/studyWorker');
const study=require('../src/beta/study');
const local=require('../src/beta/studyLearning');
process.env.NODE_ENV='test';
process.env.LECTURE_STUDY_ENABLED='true';
process.env.LEARNING_DATABASE_URL='postgresql://synthetic@127.0.0.1/isolated_operator_learning';
const app=require('../src/app');
const flags=['PRIVATE_BETA_OPERATOR_ENABLED','PRIVATE_BETA_OPERATOR_WRITES_ENABLED','PRIVATE_BETA_OPERATOR_PROVIDER_LOOKUP_ENABLED','PRIVATE_BETA_OPERATOR_COMPENSATION_ENABLED','PRIVATE_BETA_OPERATOR_MONITOR_ENABLED'];
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'edufusion-operator-'));
const keys=generateKeyPairSync('ed25519');
const publicPath=path.join(dir,'public.json');
fs.writeFileSync(publicPath,JSON.stringify({fixture:{public_key:keys.publicKey.export({type:'spki',format:'pem'}),features:Object.keys(policy)}}));
process.env.BETA_OPERATOR_EVIDENCE_KEYS_FILE=publicPath;
const reason='Synthetic operator evidence review';
const text='Routers select paths across networks. Packets travel along these routes. '.repeat(8);
const prepared=()=>({summary:'Routers select paths.',concepts:['Routing'],chunks:[{id:'c0001',text,section:'s001',ordinal:0,embedding:null}],
  sections:[{id:'s001',title:'Routing',summary:'Routers select paths.',citations:['c0001']}]});
for(const real of process.env.BETA_TEST_PG_ONLY==='true'?[true]:[false,...(process.env.BETA_TEST_PG_PORT?[true]:[])]){
  test(real?'Operator isolated PostgreSQL security/recovery':'Operator isolated PGlite security/recovery',async t=>{
    const database=await openStudyDatabase(real);
    const originalQuery=remote.query,originalFetch=global.fetch;
    let externalCalls=0;
    global.fetch=async()=>{externalCalls++;throw new Error('Real provider work forbidden');};
    remote.query=async(kind,sql,params)=>{
      const role=kind==='monitor'?'edufusion_beta_monitor':'edufusion_beta_operator';
      return (kind==='learning'?learning:db).transaction(async client=>{await client.query('SET LOCAL ROLE '+role);return client.query(sql,params);});
    };
    const cookieFor=async user=>{let cookie;await createSession({headers:{},get:()=>undefined},{cookie(n,v){cookie=n+'='+v;}},user);return cookie;};
    const adminId=(await db.query("INSERT INTO app_users(username,password_hash,role) VALUES ($1,'!','admin') RETURNING id",['operator-'+randomUUID()])).rows[0].id;
    const admin={user:{id:adminId,role:'admin'},cookie:await cookieFor({id:adminId,role:'admin'})};
    const advisorId=(await db.query("INSERT INTO app_users(username,password_hash,role) VALUES ($1,'!','advisor') RETURNING id",['operator-'+randomUUID()])).rows[0].id;
    const advisor={user:{id:advisorId,role:'advisor'},cookie:await cookieFor({id:advisorId,role:'advisor'})};
    t.beforeEach(async()=>{await db.query('DELETE FROM auth_rate_limits WHERE key=$1',['beta-operator-admin:'+adminId]);});
    const enable=()=>{for(const flag of flags)process.env[flag]='true';delete process.env.PRIVATE_BETA_AI_ENABLED;delete process.env.PRIVATE_BETA_ORAL_SPEND_ENABLED;};
    const fixture=async(feature='document_generation',state='dispatched')=>{
      const userId=(await db.query("SELECT edufusion_register_learner('Operator fixture',$1,'university',NULL,NULL) AS id",[randomUUID()+'@example.test'])).rows[0].id;
      const owner={user:{id:userId,role:'learner',is_active:true},participantId:randomUUID(),campaignId:randomUUID()};owner.cookie=await cookieFor(owner.user);
      await db.query('INSERT INTO beta_campaigns(id,name,work_enabled) VALUES ($1,$2,true)',[owner.campaignId,'Operator fixture']);
      await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES ($1,$2,$3,clock_timestamp()+interval '7 days')",[owner.participantId,owner.campaignId,userId]);
      for(const [name,p]of Object.entries(policy))await db.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)',[owner.participantId,name,p.units]);
      process.env.PRIVATE_BETA_ENABLED='true';
      const options={participantId:owner.participantId,feature,key:randomUUID(),requestHash:'a'.repeat(64),
        ...(['lecture_source','visual_source'].includes(feature)?{videoId:'abcdefghijk',durationSeconds:600,sourceOptions:{language:'auto',clean:true}}:{}),
        ...(['document_generation','lecture_quiz'].includes(feature)?{questionCount:2}:{})};
      const {operation}=await ledger.reserve(options);owner.operation=operation;
      if(state!=='reserved')await ledger.transition({participantId:owner.participantId,operationId:operation.id,action:'dispatch'});
      await db.query('UPDATE beta_campaigns SET work_enabled=false WHERE id=$1',[owner.campaignId]);
      delete process.env.PRIVATE_BETA_ENABLED;enable();return owner;
    };
    const call=(who,method,url,body={},key=randomUUID())=>{
      const req=request(app)[method]('/api/admin/beta-reconciliation'+url).set('X-Requested-With','test');if(who?.cookie)req.set('Cookie',who.cookie);
      return method==='get'?req:req.set('Idempotency-Key',key).send(body);
    };
    const opened=async(owner,kind='operation',id=owner.operation.id)=>{const r=await call(admin,'post','/cases',{target_kind:kind,target_id:id,reason});assert.equal(r.status,200,JSON.stringify(r.body));return r.body.case_id;};
    const inspect=async id=>{const r=await call(admin,'get','/cases/'+id);assert.equal(r.status,200,JSON.stringify(r.body));return r.body;};
    const proofFor=async(id,action,probe)=>{
      const current=await inspect(id),authority=(await db.query('SELECT authority FROM beta_operator_authority')).rows[0].authority;
      const row=(await db.query('SELECT target_kind,target_id FROM beta_operator_cases WHERE id=$1',[id])).rows[0];
      const claim={v:1,kid:'fixture',authority,feature:current.feature,evidence_sha256:'e'.repeat(64),fence_sha256:action==='retain_unknown'?null:'f'.repeat(64),
        case_id:id,target_kind:row.target_kind,target_id:row.target_id,target_version:current.target_version,
        action,candidate_digest:action==='recover'?probe.candidate_digest:null,verdict:{recover:'durable_result',release_no_work:'no_work',terminal_paid_failure:'paid_invalid',retain_unknown:'unknown'}[action],
        producer_fenced:action!=='retain_unknown',scope:'all_local_and_remote_senders',reference:'synthetic/fenced-provider-evidence',nonce:randomUUID(),
        issued_at:new Date().toISOString(),expires_at:new Date(Date.now()+4*60000).toISOString()};
      return {claim,signature:sign(null,evidence.bytes(claim),keys.privateKey).toString('base64url')};
    };
    const planFor=async(id,action,probe)=>{const r=await call(admin,'post','/cases/'+id+'/plan',{action,reason,evidence:await proofFor(id,action,probe),...(probe?{probe_id:probe.probe_id}:{})});assert.equal(r.status,200,JSON.stringify(r.body));return r.body.plan_id;};
    const apply=async(id,plan,key=randomUUID())=>call(admin,'post','/cases/'+id+'/apply',{plan_id:plan,confirm:'RESOLVE '+id,reason},key);
    const balance=async(owner,feature=owner.operation.feature)=>(await db.query('SELECT reserved_units,committed_units,extra_units FROM beta_allowances WHERE participant_id=$1 AND feature=$2',[owner.participantId,feature])).rows[0];
    try{
      enable();
      await t.test('default off, authentication, Admin role, CSRF and live-launch barriers',async()=>{
        delete process.env.PRIVATE_BETA_OPERATOR_ENABLED;
        assert.equal((await call(admin,'get','/queue')).status,404);
        assert.equal((await call(null,'get','/queue')).status,401);assert.equal((await call(advisor,'get','/status')).status,403);
        enable();const owner=await fixture();assert.equal((await call(owner,'get','/queue')).status,403);
        const r=await request(app).post('/api/admin/beta-reconciliation/cases').set('Cookie',admin.cookie).send({});assert.equal(r.status,403);
        process.env.PRIVATE_BETA_AI_ENABLED='true';assert.equal((await call(admin,'post','/cases',{target_kind:'operation',target_id:owner.operation.id,reason})).status,409);enable();
        assert.equal(externalCalls,0);
      });
      await t.test('quarantine holds paid admission but preserves ownership and operation identity',async()=>{
        const owner=await fixture(),id=await opened(owner);const row=await inspect(id);assert.equal(row.operation_state,'dispatched');
        process.env.PRIVATE_BETA_ENABLED='true';
        await assert.rejects(ledger.reserve({participantId:owner.participantId,feature:'general_message',key:randomUUID(),requestHash:'b'.repeat(64)}),{code:'beta_operator_held'});
        await assert.rejects(ledger.transition({participantId:owner.participantId,operationId:owner.operation.id,action:'commit',receipt:{status:200,body:{forged:true}}}),{code:'beta_operator_held'});
        delete process.env.PRIVATE_BETA_ENABLED;
        assert.deepEqual(await balance(owner),{reserved_units:1,committed_units:0,extra_units:0});
        assert.equal(row.case.participant_id,owner.participantId);
      });
      await t.test('unsupported provider lookup never invents a result or treats absence as no work',async()=>{
        const owner=await fixture('general_message'),id=await opened(owner);
        const probe=await call(admin,'post','/cases/'+id+'/probe',{reason});assert.equal(probe.status,200,JSON.stringify(probe.body));assert.equal(probe.body.classification,'unsupported');
        assert.equal(externalCalls,0);const plan=await planFor(id,'retain_unknown');assert.equal((await apply(id,plan)).status,200);
        assert.equal((await inspect(id)).case.state,'permanent_uncertain');assert.equal((await balance(owner)).reserved_units,1);
      });
      await t.test('forged, stale, expired and unfenced evidence cannot refund a held operation',async()=>{
        const owner=await fixture(),id=await opened(owner),valid=await proofFor(id,'release_no_work');
        for(const change of [p=>{p.signature='A'.repeat(86);},p=>{p.claim.target_id=randomUUID();},p=>{p.claim.producer_fenced=false;},p=>{p.claim.expires_at=new Date(Date.now()-1000).toISOString();}]){
          const proof=structuredClone(valid);change(proof);if(proof.signature!=='A'.repeat(86))proof.signature=sign(null,evidence.bytes(proof.claim),keys.privateKey).toString('base64url');
          const r=await call(admin,'post','/cases/'+id+'/plan',{action:'release_no_work',evidence:proof,reason});assert.notEqual(r.status,200,JSON.stringify(r.body));
        }
        assert.deepEqual(await balance(owner),{reserved_units:1,committed_units:0,extra_units:0});
      });
      await t.test('confirmed no-work release is atomic, idempotent and cannot replay paid work',async()=>{
        const owner=await fixture('document_generation','reserved'),id=await opened(owner),plan=await planFor(id,'release_no_work'),key=randomUUID();
        const replies=await Promise.all(Array.from({length:6},()=>apply(id,plan,key)));
        assert.ok(replies.every(r=>r.status===200),JSON.stringify(replies.map(r=>r.body)));
        assert.equal((await balance(owner)).reserved_units,0);assert.equal((await db.query('SELECT status FROM beta_operations WHERE id=$1',[owner.operation.id])).rows[0].status,'released');
        assert.equal((await db.query("SELECT count(*)::int AS n FROM beta_operator_audit WHERE case_id=$1 AND event='apply'",[id])).rows[0].n,1);
        assert.equal((await apply(id,plan,key)).status,200);
        assert.equal((await call(admin,'post','/cases/'+id+'/apply',{plan_id:plan,confirm:'RESOLVE '+id,reason:'Different operator request'},key)).status,409);
      });
      await t.test('a duplicate paused before plan validation recovers its concurrently committed command',async()=>{
        const owner=await fixture('document_generation','reserved'),id=await opened(owner),plan=await planFor(id,'release_no_work'),key=randomUUID(),query=remote.query;
        let entered,release,paused=false;const reached=new Promise(resolve=>{entered=resolve;}),gate=new Promise(resolve=>{release=resolve;});
        remote.query=async(kind,sql,params)=>{if(!paused&&kind==='primary'&&sql.includes('beta_operator_read')&&params?.[1]==='case'){paused=true;entered();await gate;}return query(kind,sql,params);};
        try{const waiting=apply(id,plan,key).then(r=>r);await reached;const winner=await apply(id,plan,key);release();
          assert.equal(winner.status,200,JSON.stringify(winner.body));assert.equal((await waiting).status,200);assert.equal((await balance(owner)).reserved_units,0);
        }finally{release();remote.query=query;}
      });
      await t.test('a signature cannot manufacture a post-dispatch no-work guarantee',async()=>{
        const owner=await fixture(),id=await opened(owner),plan=await planFor(id,'release_no_work');
        const response=await apply(id,plan);assert.equal(response.status,409,JSON.stringify(response.body));assert.equal(response.body.code,'beta_operator_no_work_unproven');
        assert.equal((await balance(owner)).reserved_units,1);
        const unknown=await planFor(id,'retain_unknown');assert.equal((await apply(id,unknown)).status,200);
        assert.equal((await inspect(id)).case.state,'permanent_uncertain');
      });
      await t.test('registered evidence keys are feature scoped and require immutable evidence and fence hashes',async()=>{
        const owner=await fixture(),id=await opened(owner),proof=await proofFor(id,'terminal_paid_failure'),file=fs.readFileSync(publicPath,'utf8');
        fs.writeFileSync(publicPath,JSON.stringify({fixture:{public_key:keys.publicKey.export({type:'spki',format:'pem'}),features:['lecture_source']}}));
        try{assert.equal((await call(admin,'post','/cases/'+id+'/plan',{action:'terminal_paid_failure',evidence:proof,reason})).status,403);}
        finally{fs.writeFileSync(publicPath,file);}
        const changed=structuredClone(proof);changed.claim.fence_sha256=null;changed.signature=sign(null,evidence.bytes(changed.claim),keys.privateKey).toString('base64url');
        assert.equal((await call(admin,'post','/cases/'+id+'/plan',{action:'terminal_paid_failure',evidence:changed,reason})).status,403);
        assert.equal((await balance(owner)).reserved_units,1);
      });
      await t.test('queue covers every feature and rejects arbitrary provider URLs and result payloads',async()=>{
        const ids=[];for(const feature of Object.keys(policy)){const owner=await fixture(feature);ids.push(owner.operation.id);}
        const r=await call(admin,'get','/queue');assert.equal(r.status,200,JSON.stringify(r.body));
        assert.ok(ids.every(id=>r.body.items.some(item=>item.target_id===id)));
        assert.equal(JSON.stringify(r.body).includes('@example.test'),false);
        const owner=await fixture();assert.equal((await call(admin,'post','/cases',{target_kind:'operation',target_id:owner.operation.id,reason,url:'https://forged.test'})).status,400);
        const id=await opened(owner);assert.equal((await call(admin,'post','/cases/'+id+'/probe',{reason,result:{forged:true}})).status,400);
      });
      await t.test('queue and case pagination do not silently omit operations beyond the first page',async()=>{
        const owner=await fixture('general_message','reserved'),ids=[owner.operation.id];
        // Deliberate isolated orphan records also exercise the monitoring path;
        // no provider admission or real entitlement is created by this fixture.
        await db.query("UPDATE beta_allowances SET base_units=200,reserved_units=101 WHERE participant_id=$1 AND feature='general_message'",[owner.participantId]);
        for(let i=0;i<100;i++){const id=randomUUID();ids.push(id);await db.query("INSERT INTO beta_operations(id,participant_id,feature) VALUES ($1,$2,'general_message')",[id,owner.participantId]);}
        for(const id of ids)await opened(owner,'operation',id);
        for(const type of ['queue','cases']){
          let cursor=null;const seen=new Set();
          do{const r=await call(admin,'get','/'+type+(cursor?'?cursor='+cursor:''));assert.equal(r.status,200);
            for(const row of r.body.items)if(row.participant_id===owner.participantId){assert.equal(seen.has(row.target_id),false);seen.add(row.target_id);}
            cursor=r.body.next_cursor;
          }while(cursor);
          assert.equal(seen.size,101,type+' omitted records');
        }
      });
      await t.test('paid-invalid resolution consumes once; compensation requires explicit authorization and is one-time',async()=>{
        const owner=await fixture(),id=await opened(owner),plan=await planFor(id,'terminal_paid_failure');
        const results=await Promise.all(Array.from({length:6},()=>apply(id,plan)));
        assert.equal(results.filter(r=>r.status===200).length,1,JSON.stringify(results.map(r=>r.body)));
        assert.deepEqual(await balance(owner),{reserved_units:0,committed_units:1,extra_units:0});
        const body={reason,confirm:'COMPENSATE '+id,authorization_ref:'synthetic/authorized-replacement'};
        delete process.env.PRIVATE_BETA_OPERATOR_COMPENSATION_ENABLED;
        assert.equal((await call(admin,'post','/cases/'+id+'/compensate',body)).status,403);enable();
        const credits=await Promise.all(Array.from({length:6},()=>call(admin,'post','/cases/'+id+'/compensate',body)));
        assert.equal(credits.filter(r=>r.status===200).length,1,JSON.stringify(credits.map(r=>r.body)));
        assert.deepEqual(await balance(owner),{reserved_units:0,committed_units:1,extra_units:1});
        const read=await require('../src/beta/questionGenerator').readResult(owner.participantId,owner.operation.id);assert.equal(read.status,502);assert.equal(read.body.retryable,false);
        for(const feature of ['lecture_source','visual_source','document_ingest','oral_session']){
          const item=await fixture(feature),cid=await opened(item),plan=await planFor(cid,'terminal_paid_failure');
          assert.equal((await apply(cid,plan)).status,200);
          assert.equal((await call(admin,'post','/cases/'+cid+'/compensate',{...body,confirm:'COMPENSATE '+cid})).status,403);
          assert.equal((await balance(item)).extra_units,0);
        }
      });
      await t.test('stale snapshots and active campaigns cannot settle or erase evidence',async()=>{
        const owner=await fixture('document_generation','reserved'),id=await opened(owner),plan=await planFor(id,'release_no_work');
        await db.query("UPDATE beta_operations SET updated_at=clock_timestamp() WHERE id=$1",[owner.operation.id]);
        assert.equal((await apply(id,plan)).status,409);assert.equal((await balance(owner)).reserved_units,1);
        const newer=await planFor(id,'release_no_work');
        await db.query('UPDATE beta_campaigns SET work_enabled=true WHERE id=$1',[owner.campaignId]);
        assert.equal((await apply(id,newer)).status,409);
        await db.query('UPDATE beta_campaigns SET work_enabled=false WHERE id=$1',[owner.campaignId]);
        assert.equal((await apply(id,newer)).status,200);
      });
      await t.test('lost commit acknowledgements recover the immutable command response even after proof expiry',async()=>{
        const owner=await fixture('document_generation','reserved'),id=await opened(owner),plan=await planFor(id,'release_no_work'),key=randomUUID(),query=remote.query;let lost=true;
        remote.query=async(kind,sql,params)=>{const r=await query(kind,sql,params);if(lost&&sql.includes('beta_operator_command')&&JSON.parse(params[2]).command==='apply'){lost=false;throw new Error('lost COMMIT');}return r;};
        try{assert.equal((await apply(id,plan,key)).status,200);}
        finally{remote.query=query;}
        // Revoke the evidence key after settlement: the authenticated command
        // receipt remains a fact, not authority to execute another resolution.
        const file=process.env.BETA_OPERATOR_EVIDENCE_KEYS_FILE;delete process.env.BETA_OPERATOR_EVIDENCE_KEYS_FILE;
        try{assert.equal((await apply(id,plan,key)).status,200);}finally{process.env.BETA_OPERATOR_EVIDENCE_KEYS_FILE=file;}
        assert.equal((await balance(owner)).reserved_units,0);
      });
      await t.test('transaction failure rolls back settlement, allowance change, command and audit together',async()=>{
        const owner=await fixture('document_generation','reserved'),id=await opened(owner),plan=await planFor(id,'release_no_work'),query=remote.query;
        remote.query=async(kind,sql,params)=>{
          if(sql.includes('beta_operator_command')&&JSON.parse(params[2]).command==='apply')return db.transaction(async client=>{
            await client.query('SET LOCAL ROLE edufusion_beta_operator');await client.query(sql,params);throw new Error('synthetic transaction rollback');
          });return query(kind,sql,params);
        };
        try{assert.equal((await apply(id,plan)).status,503);}finally{remote.query=query;}
        assert.equal((await balance(owner)).reserved_units,1);
        assert.equal((await db.query("SELECT 1 FROM beta_operator_audit WHERE case_id=$1 AND event='apply'",[id])).rowCount,0);
        assert.equal((await apply(id,plan)).status,200);
      });
      await t.test('inconsistent balances require investigation rather than silent operator repair',async()=>{
        const owner=await fixture('document_generation','reserved'),id=await opened(owner),plan=await planFor(id,'release_no_work');
        await db.query("UPDATE beta_allowances SET reserved_units=2 WHERE participant_id=$1 AND feature='document_generation'",[owner.participantId]);
        const response=await apply(id,plan);assert.notEqual(response.status,200);assert.equal((await balance(owner)).reserved_units,2);
        assert.equal((await db.query('SELECT status FROM beta_operations WHERE id=$1',[owner.operation.id])).rows[0].status,'reserved');
      });
      await t.test('verified video lookup recovers owned transcripts and receipt atomically using GET only',async()=>{
        const owner=await fixture('lecture_source'),id=await opened(owner),fetch=global.fetch,calls=[];
        process.env.PRIVATE_BETA_VIDEO_SIGNING_KEY='synthetic-key-more-than-thirty-two-characters';
        global.fetch=async(url,options)=>{calls.push([url,options]);assert.ok(!options.method||options.method==='GET');assert.equal(options.redirect,'error');
          if(url.includes('/transcript?kind='))return new Response(text);
          return Response.json({protocol:1,operation_id:owner.operation.id,feature:'lecture_source',video_id:'abcdefghijk',duration_seconds:600,status:'done',
            job:{job_id:'beta-'+owner.operation.id,video_id:'abcdefghijk',status:'completed',mode:'formatted',title:'Routing'}});
        };
        try{
          const probe=await call(admin,'post','/cases/'+id+'/probe',{reason});assert.equal(probe.status,200,JSON.stringify(probe.body));assert.equal(probe.body.classification,'recoverable');
          assert.equal((await db.query('SELECT 1 FROM edufusion_lecture_jobs WHERE job_id=$1',['beta-'+owner.operation.id])).rowCount,0,'Probe cannot publish a new source');
          const plan=await planFor(id,'recover',probe.body);assert.equal((await apply(id,plan)).status,200);
          assert.deepEqual(await balance(owner),{reserved_units:0,committed_units:1,extra_units:0});
          const material=await require('../src/beta/lectureSource').material({user:owner.user,betaParticipant:{id:owner.participantId}},'beta-'+owner.operation.id);
          assert.equal(material.transcript,text);assert.equal(calls.length,6);
          assert.equal((await request(app).get('/api/beta/operations/'+owner.operation.id).set('Cookie',owner.cookie)).status,200);
        }finally{global.fetch=fetch;}
      });
      await t.test('provider binding mismatch cannot become a recovery candidate or authorize a refund',async()=>{
        const owner=await fixture('visual_source'),id=await opened(owner),fetch=global.fetch;
        global.fetch=async()=>Response.json({protocol:1,operation_id:randomUUID(),feature:'visual_source',video_id:'abcdefghijk',duration_seconds:600,status:'done',job:{id:'a'.repeat(32),video_id:'abcdefghijk'}});
        try{const probe=await call(admin,'post','/cases/'+id+'/probe',{reason});assert.equal(probe.body.classification,'inconsistent');assert.equal((await balance(owner)).reserved_units,1);}
        finally{global.fetch=fetch;}
        const saved=await fixture('visual_source');
        await ledger.transition({participantId:saved.participantId,operationId:saved.operation.id,action:'commit',receipt:{status:200,body:{id:saved.operation.id.replaceAll('-',''),status:'done'}}});
        const cid=await opened(saved);let available=false;
        global.fetch=async(_url,options)=>{assert.ok(!options.method||options.method==='GET');return Response.json({protocol:1,operation_id:saved.operation.id,feature:'visual_source',video_id:'abcdefghijk',duration_seconds:600,status:'done',
          job:{id:saved.operation.id.replaceAll('-',''),video_id:'abcdefghijk',status:available?'completed':'failed'}});};
        try{
          assert.equal((await call(admin,'post','/cases/'+cid+'/probe',{reason})).body.classification,'unavailable');
          available=true;const probe=await call(admin,'post','/cases/'+cid+'/probe',{reason});assert.equal(probe.body.classification,'recoverable');
          const plan=await planFor(cid,'recover',probe.body);assert.equal((await apply(cid,plan)).status,200);assert.equal((await balance(saved)).committed_units,1);
        }finally{global.fetch=fetch;}
      });
      await t.test('Chatbot archive verification uses canonical GETs without provisioning or paid routes',async()=>{
        const owner=await fixture('general_message'),identity=require('../src/lib/chatbotIdentity');
        const turn={question:'What selects paths?',answer:'Routers select paths.',sources:[],mode:'general',created_at:new Date().toISOString()};
        const turnHash=createHash('sha256').update(JSON.stringify([turn.question,turn.answer,turn.sources,turn.mode,turn.created_at])).digest('hex');
        await ledger.transition({participantId:owner.participantId,operationId:owner.operation.id,action:'commit',receipt:{status:200,body:{answer:turn.answer},context:{kind:'chat',conversation:'synthetic-conversation',turn:turnHash}}});
        const id=await opened(owner),rsa=generateKeyPairSync('rsa',{modulusLength:2048}),keyFile=path.join(dir,'synthetic-chatbot.pem');
        fs.writeFileSync(keyFile,rsa.privateKey.export({type:'pkcs8',format:'pem'}));
        const names=['CHATBOT_IDENTITY_MODE','CHATBOT_API_URL','CHATBOT_SIGNING_KEY_FILE','CHATBOT_JWT_ISSUER','CHATBOT_JWT_AUDIENCE'];
        const previous=Object.fromEntries(names.map(name=>[name,process.env[name]])),fetch=global.fetch;let reads=0;
        Object.assign(process.env,{CHATBOT_IDENTITY_MODE:'rs256',CHATBOT_API_URL:'https://chatbot.synthetic.test',CHATBOT_SIGNING_KEY_FILE:keyFile,
          CHATBOT_JWT_ISSUER:'https://edufusion.synthetic.test',CHATBOT_JWT_AUDIENCE:'operator-read-fixture'});
        global.fetch=async(url,options)=>{assert.equal(options.method,'GET');assert.equal(new URL(url).pathname,'/api/conversations/synthetic-conversation');
          const token=require('jsonwebtoken').verify(options.headers.Authorization.slice(7),rsa.publicKey,{algorithms:['RS256'],issuer:process.env.CHATBOT_JWT_ISSUER,audience:process.env.CHATBOT_JWT_AUDIENCE});
          assert.equal(token.sub,identity.claims(owner.user).sub);assert.equal(token.purpose,undefined);reads++;return Response.json({turns:[turn]});};
        try{
          delete process.env.PRIVATE_BETA_OPERATOR_PROVIDER_LOOKUP_ENABLED;
          assert.equal((await call(admin,'post','/cases/'+id+'/probe',{reason})).body.classification,'unsupported');assert.equal(reads,0);enable();
          const probe=await call(admin,'post','/cases/'+id+'/probe',{reason});assert.equal(probe.body.classification,'recoverable',JSON.stringify(probe.body));
          const plan=await planFor(id,'recover',probe.body);assert.equal((await apply(id,plan)).status,200);assert.equal(reads,2);
          await assert.rejects(identity.readExisting({user:owner.user},'/api/chat/gateway'),{code:'invalid_request'});
          assert.equal((await balance(owner)).committed_units,1);
        }finally{global.fetch=fetch;for(const name of names){if(previous[name]===undefined)delete process.env[name];else process.env[name]=previous[name];}fs.unlinkSync(keyFile);}
      });
      await t.test('separate Study publication recovery uses a retained fence and durable acknowledgement outbox',async()=>{
        const owner=await fixture('lecture_source');
        await ledger.transition({participantId:owner.participantId,operationId:owner.operation.id,action:'commit',receipt:{status:200,body:{status:'completed',job_id:'beta-'+owner.operation.id}}});
        await require('../src/db/appStore').saveJob(owner.user,{job_id:'beta-'+owner.operation.id,video_id:'abcdefghijk',status:'completed',title:'Routing'});
        await require('../src/db/lectureCache').saveTranscript('beta-'+owner.operation.id,'cleaned',text,{videoId:'abcdefghijk',language:'auto',mode:'formatted',formatVersion:'test'});
        await db.query('UPDATE beta_campaigns SET work_enabled=true WHERE id=$1',[owner.campaignId]);
        for(const flag of ['PRIVATE_BETA_ENABLED','PRIVATE_BETA_AI_ENABLED','PRIVATE_BETA_STUDY_ENABLED','PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED'])process.env[flag]='true';
        const req={user:owner.user,betaParticipant:{id:owner.participantId},get:()=>randomUUID()};
        const binding=await study.importSource(req,{});const queued=(await db.query('SELECT * FROM beta_study_work WHERE binding_id=$1',[binding])).rows[0];
        const work=await worker.claim(queued),ctx=await worker.context(work);await local.fence(work);await worker.admit(work,{sequence:1});
        await local.stage(work,worker.validated(work,prepared(),ctx));
        await db.query('UPDATE beta_campaigns SET work_enabled=false WHERE id=$1',[owner.campaignId]);
        delete process.env.PRIVATE_BETA_ENABLED;delete process.env.PRIVATE_BETA_STUDY_ENABLED;delete process.env.PRIVATE_BETA_CANONICAL_ADMISSION_REQUIRED;enable();
        const databaseQuery=remote.query;
        remote.query=async(kind,...args)=>{if(kind==='learning')throw new Error('secondary database outage');return databaseQuery(kind,...args);};
        let id;
        try{
          id=await opened(owner,'study_prepare',work.id);
          const unavailable=await call(admin,'post','/cases/'+id+'/probe',{reason});assert.equal(unavailable.body.classification,'unavailable');
          const uncertain=await planFor(id,'retain_unknown');assert.equal((await apply(id,uncertain)).status,200);
          assert.equal((await inspect(id)).case.state,'permanent_uncertain');
        }finally{remote.query=databaseQuery;}
        const probe=await call(admin,'post','/cases/'+id+'/probe',{reason});assert.equal(probe.body.classification,'recoverable',JSON.stringify(probe.body));
        await assert.rejects(local.stage(work,prepared()),{code:'beta_operator_held'});
        const plan=await planFor(id,'recover',probe.body);assert.equal((await apply(id,plan)).status,200);
        assert.equal((await inspect(id)).learning_ack_pending,true);
        const query=remote.query;remote.query=async(kind,...args)=>{if(kind==='learning')throw new Error('learning unavailable');return query(kind,...args);};
        try{assert.equal((await call(admin,'post','/cases/'+id+'/acknowledge',{reason})).status,503);}finally{remote.query=query;}
        assert.equal((await inspect(id)).learning_ack_pending,true);
        remote.query=async(kind,sql,params)=>{if(kind==='primary'&&sql.includes('beta_operator_command')&&JSON.parse(params[2]).command==='outbox_ack')throw new Error('primary unavailable after learning acknowledgement');return query(kind,sql,params);};
        try{assert.equal((await call(admin,'post','/cases/'+id+'/acknowledge',{reason})).status,503);}finally{remote.query=query;}
        assert.equal((await inspect(id)).learning_ack_pending,true);
        assert.equal((await call(admin,'post','/cases/'+id+'/acknowledge',{reason})).status,200);
        assert.equal((await inspect(id)).learning_ack_pending,false);
        const saved=(await db.query('SELECT * FROM beta_study_work WHERE id=$1',[work.id])).rows[0];assert.equal(saved.state,'published');
        assert.ok((await local.published(saved)).chunks.length);assert.equal((await balance(owner)).committed_units,1);
        assert.equal((await learning.query('SELECT 1 FROM beta_operator_study_fences WHERE work_id=$1',[work.id])).rowCount,1);
      });
      await t.test('least-privilege roles cannot forge audit evidence, alter quotas or call another role functions',async()=>{
        for(const [role,sql]of [
          ['edufusion_backend_runtime',"SELECT beta_operator_read('forged','queue',NULL)"],
          ['edufusion_beta_monitor',"SELECT beta_operator_read('forged','queue',NULL)"],
          ['edufusion_beta_operator','SELECT * FROM beta_allowances'],
          ['edufusion_beta_operator','UPDATE beta_allowances SET extra_units=extra_units+1'],
          ['edufusion_beta_operator','DELETE FROM beta_operator_audit'],
          ['edufusion_beta_operator',"INSERT INTO beta_operator_audit(event,data,previous_hash,digest) VALUES ('forged','{}','x','x')"],
        ])await assert.rejects(db.transaction(async client=>{await client.query('SET LOCAL ROLE '+role);await client.query(sql);}),/permission denied/);
        await assert.rejects(db.query('UPDATE beta_operator_audit SET data=data'),/beta_operator_immutable/);
        const chain=(await db.query("SELECT id,previous_hash,digest,encode(sha256(convert_to(previous_hash||data::text,'UTF8')),'hex')=digest AS valid FROM beta_operator_audit ORDER BY id")).rows;
        assert.ok(chain.every(row=>row.valid));assert.equal(chain[0].previous_hash,'0'.repeat(64));for(let i=1;i<chain.length;i++)assert.equal(chain[i].previous_hash,chain[i-1].digest);
      });
      await t.test('Oral uncertainty retains its session, clock and liabilities; confirmed decisions recover only a private sanitized archive',async()=>{
        const oral=require('../src/beta/oral'),material=require('../src/oralExam/material');
        for(const completed of [false,true]){
          const owner=await fixture('oral_session'),source=await material.resolveMaterial(owner.user,{kind:'text',title:'Routing',text});
          const {fingerprint}=require('../src/lectureStudy/validation');
          await db.query(`INSERT INTO edufusion_oral_exam_sessions(id,owner_key,user_id,request_key,source,material_title,context,language,status,started_at,expires_at)
            VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7::jsonb,'en','active',statement_timestamp(),statement_timestamp()+interval '10 minutes')`,
          [owner.operation.id,'user:'+owner.user.id,owner.user.id,randomUUID(),JSON.stringify(source.source),source.title,JSON.stringify(source.context)]);
          await db.query('INSERT INTO beta_oral_sessions(participant_id,session_id,operation_id,material_hash,pricing_profile,reserved_micro_usd) VALUES ($1,$2,$2,$3,$4,150000)',
            [owner.participantId,owner.operation.id,fingerprint(source),oral.profile()]);
          await ledger.transition({participantId:owner.participantId,operationId:owner.operation.id,action:'commit',receipt:{status:200,body:{session_id:owner.operation.id}}});
          const action=randomUUID(),result=completed?{next:{question:'What paths do routers select?',concept:'Routing',grading_criteria:['private-rubric']},assessment:null,core_concepts:['private-plan']}:null;
          await db.query('INSERT INTO beta_oral_actions(id,session_id,action_key,request_hash,state,result) VALUES ($1,$2,$3,$4,$5,$6::jsonb)',
            [action,owner.operation.id,'opening','a'.repeat(64),completed?'done':'uncertain',completed?JSON.stringify(result):null]);
          const paidCall=randomUUID();
          await db.transaction(c=>require('../src/beta/spend').meter(c,owner.participantId,owner.operation.id,paidCall,'model'));
          await db.query("INSERT INTO beta_oral_calls(id,action_id,kind,liability_micro_usd) VALUES ($1,$2,'model',150000)",[paidCall,action]);
          const before=(await db.query('SELECT started_at,expires_at FROM edufusion_oral_exam_sessions WHERE id=$1',[owner.operation.id])).rows[0];
          const id=await opened(owner,'oral_action',action);
          if(completed){
            const probe=await call(admin,'post','/cases/'+id+'/probe',{reason});assert.equal(probe.body.classification,'recoverable');
            const plan=await planFor(id,'recover',probe.body);assert.equal((await apply(id,plan)).status,200);
            assert.equal((await request(app).get('/api/beta/operations/'+action).set('Cookie',owner.cookie)).status,409);
            await db.query("UPDATE edufusion_oral_exam_sessions SET status='completed',ended_at=clock_timestamp() WHERE id=$1",[owner.operation.id]);
            await db.query("UPDATE beta_participants SET activated_at=statement_timestamp()-interval '9 days',expires_at=statement_timestamp()-interval '1 day' WHERE id=$1",[owner.participantId]);
            const read=await request(app).get('/api/beta/operations/'+action).set('Cookie',owner.cookie);assert.equal(read.status,200);assert.equal(read.body.question.question,result.next.question);
            assert.equal(JSON.stringify(read.body).includes('private-'),false);
            assert.equal((await request(app).get('/api/beta/operations/'+action).set('Cookie',advisor.cookie)).status,404);
          }else{
            const plan=await planFor(id,'terminal_paid_failure');assert.equal((await apply(id,plan)).status,200);
            assert.equal((await db.query('SELECT state FROM beta_oral_actions WHERE id=$1',[action])).rows[0].state,'terminal');
          }
          const after=(await db.query('SELECT started_at,expires_at FROM edufusion_oral_exam_sessions WHERE id=$1',[owner.operation.id])).rows[0];
          assert.deepEqual(after,before);assert.equal((await db.query('SELECT reserved_micro_usd FROM beta_oral_sessions WHERE session_id=$1',[owner.operation.id])).rows[0].reserved_micro_usd,150000);
          assert.deepEqual(await balance(owner),{reserved_units:0,committed_units:1,extra_units:0});
        }
      });
      await t.test('a contradictory Oral binding cannot fence or expose a different legacy account session',async()=>{
        const owner=await fixture('oral_session'),foreign=randomUUID(),lease=randomUUID();
        await db.query(`INSERT INTO edufusion_oral_exam_sessions(id,owner_key,user_id,request_key,source,material_title,context,language,status,started_at,expires_at,lease_token)
          VALUES ($1,$2,$3,$4,'{}','Legacy private material','{}','en','active',statement_timestamp(),statement_timestamp()+interval '10 minutes',$5)`,
          [foreign,'user:'+advisorId,advisorId,randomUUID(),lease]);
        await db.query('INSERT INTO beta_oral_sessions(participant_id,session_id,operation_id,material_hash,pricing_profile) VALUES ($1,$2,$3,$4,$4)',
          [owner.participantId,foreign,owner.operation.id,'a'.repeat(64)]);
        const response=await call(admin,'post','/cases',{target_kind:'operation',target_id:owner.operation.id,reason});
        assert.equal(response.status,409);assert.equal(response.body.code,'beta_operator_ownership_conflict');
        assert.equal((await db.query('SELECT lease_token FROM edufusion_oral_exam_sessions WHERE id=$1',[foreign])).rows[0].lease_token,lease);
        assert.equal((await db.query('SELECT 1 FROM beta_operator_cases WHERE target_id=$1',[owner.operation.id])).rowCount,0);
      });
      await t.test('monitor alerts are durable and deduplicated without provider or SMTP traffic',async()=>{
        const owner=await fixture();await db.query("UPDATE beta_operations SET created_at=clock_timestamp()-interval '1 hour' WHERE id=$1",[owner.operation.id]);
        await db.query("UPDATE beta_allowances SET reserved_units=2 WHERE participant_id=$1 AND feature='document_generation'",[owner.participantId]);
        // Force the owned alert beyond the first page. Earlier fixtures also
        // leave alerts, so a random UUID cannot assume first-page membership.
        await db.query(`INSERT INTO beta_operator_alerts(id,target_kind,target_id,code,severity)
          SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'operation',gen_random_uuid(),'synthetic_pagination','warning'
          FROM generate_series(1,101) n`);
        await db.query("INSERT INTO beta_operator_alerts(id,target_kind,target_id,code,severity) VALUES('ffffffff-ffff-4fff-8fff-ffffffffffff','operation',$1,'stuck_operation','warning')",[owner.operation.id]);
        const before=externalCalls,a=await service.monitor(),b=await service.monitor();assert.equal(a.enabled,true);assert.ok(a.codes.includes('stuck_operation'));assert.ok(a.codes.includes('ledger_inconsistent'));
        assert.equal(a.active_alerts,b.active_alerts);assert.equal(externalCalls,before);
        const alerts=await call(admin,'get','/alerts');assert.equal(alerts.status,200);assert.ok(alerts.body.items.length);
        const cid=await opened(owner);let page=alerts,pages=1,alert=page.body.items.find(a=>a.target_id===owner.operation.id);const cursors=new Set();
        while(!alert&&page.body.next_cursor){
          const cursor=page.body.next_cursor;assert.equal(cursors.has(cursor),false,'alert cursor must advance');cursors.add(cursor);
          page=await call(admin,'get','/alerts?cursor='+cursor);assert.equal(page.status,200);pages++;
          alert=page.body.items.find(a=>a.target_id===owner.operation.id);
        }
        assert.ok(pages>1,'fixture must exercise the API continuation');assert.ok(alert,'owned alert must be discoverable through all pages');
        assert.equal((await call(admin,'post','/cases/'+cid+'/alerts/'+alert.id+'/acknowledge',{reason})).status,200);
        assert.equal((await service.monitor()).active_alerts,a.active_alerts,'Acknowledgement cannot hide an unresolved condition');
        assert.equal(JSON.stringify(a).includes('@example.test'),false);
        delete process.env.PRIVATE_BETA_OPERATOR_MONITOR_ENABLED;assert.deepEqual(await service.monitor(),{enabled:false});enable();
        const disabled=require('node:child_process').execFileSync(process.execPath,[path.resolve(__dirname,'../scripts/betaReconciliationMonitor.js')],
          {windowsHide:true,timeout:15000,env:{...process.env,PRIVATE_BETA_OPERATOR_MONITOR_ENABLED:'false',
            DATABASE_URL:'postgresql://synthetic@127.0.0.1:9/no_database',BETA_MONITOR_DATABASE_URL:'postgresql://synthetic@127.0.0.1:9/no_operator'}}).toString();
        assert.ok(disabled.includes('"enabled":false'));
      });
      await t.test('revoked Admin sessions and changed authority cannot execute prepared plans',async()=>{
        const owner=await fixture('document_generation','reserved'),id=await opened(owner),plan=await planFor(id,'release_no_work'),query=remote.query;
        remote.query=async(kind,sql,params)=>{const value=await query(kind,sql,params);if(sql.includes("'authority'"))value.rows[0].data.value.authority=randomUUID();return value;};
        try{assert.equal((await apply(id,plan)).status,409);}finally{remote.query=query;}
        await db.query('UPDATE auth_sessions SET revoked_at=clock_timestamp() WHERE app_user_id=$1',[adminId]);assert.equal((await apply(id,plan)).status,401);
        admin.cookie=await cookieFor(admin.user);
        assert.equal((await apply(id,plan)).status,200);
      });
    }finally{
      remote.query=originalQuery;global.fetch=originalFetch;for(const flag of flags)delete process.env[flag];delete process.env.PRIVATE_BETA_ENABLED;delete process.env.PRIVATE_BETA_AI_ENABLED;
      await database.close();
    }
  });
}
after(async()=>{fs.unlinkSync(publicPath);fs.rmdirSync(dir);await db.pool.end();await remote.close();});
