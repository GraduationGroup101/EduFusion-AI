require('./helpers/serviceKeys');
const assert=require('node:assert/strict');
const {test,after}=require('node:test');
const {randomUUID}=require('node:crypto');
const {once}=require('node:events');
const request=require('supertest');
const WebSocket=require('ws');
const db=require('../src/db');
const {openBetaDatabase}=require('./helpers/betaDatabase');
const {createSession}=require('../src/lib/session');
const {policy}=require('../src/beta/policy');
const oral=require('../src/beta/oral');
const store=require('../src/oralExam/store');
const examiner=require('../src/oralExam/examiner');
const opening=require('../src/oralExam/opening');
const g=require('../src/oralExam/grounding');
const {attachRealtime}=require('../src/oralExam/realtime');
process.env.NODE_ENV='test';process.env.ORAL_EXAM_ENABLED='true';
process.env.LEARNER_DAILY_ORAL_EXAMS='100';
process.env.LEARNERS_DAILY_ORAL_EXAMS='1000';
for(const key of ['ORAL_EXAM_API_KEY','ELEVENLABS_API_KEY','ELEVENLABS_EN_VOICE_ID','ELEVENLABS_AR_VOICE_ID'])process.env[key]='synthetic-only';
const app=require('../src/app');
const flags=['PRIVATE_BETA_ENABLED','PRIVATE_BETA_AI_ENABLED','PRIVATE_BETA_ORAL_ENABLED','PRIVATE_BETA_ORAL_SPEND_ENABLED','PRIVATE_BETA_ORAL_PRICING_APPROVED'];
const enable=()=>{for(const flag of flags)process.env[flag]='true';process.env.PRIVATE_BETA_ORAL_PRICING_PROFILE_SHA256=oral.profile();};
const input={language:'en',source:{kind:'text',title:'Routing',text:'Routers select paths across networks. Switches connect devices. '.repeat(20)}};
for(const real of process.env.BETA_TEST_PG_ONLY==='true'?[true]:[false,...(process.env.BETA_TEST_PG_PORT?[true]:[])]){
  test(real?'Oral PostgreSQL safety':'Oral PGlite safety',async t=>{
    const database=await openBetaDatabase(real);
    if(real)await db.query("SELECT setval(pg_get_serial_sequence('app_users','id'),60000,false)");
    const originalFetch=global.fetch;
    global.fetch=async()=>{throw new Error('External paid network forbidden');};
    let modelCalls=0,speechCalls=0,sttCalls=0,sttFinal,unknown=false,modelGate;
    const model={...examiner,async next(session,text){return oral.transport('model',150000,async()=>{
      modelCalls++;if(modelGate)await modelGate;if(unknown)throw new Error('unknown provider outcome');
      if(text===null){const criterion=g.catalog(session.context.chunks)[0],citation=criterion.chunk_id||session.context.chunks[0].id;
        const q=g.rubric({question:'What paths do routers select?',concept:'Routers',question_type:'initial',difficulty:'foundation',citations:[citation],criterion_ids:[criterion.id],follow_up_reason:''},session.context.chunks);
        return {intent:'answer',assessment:null,next:q,core_concepts:[{name:'Routers',citations:[citation]}],transition:null};}
      const turn=session.turns.at(-1);
      return {intent:'answer',assessment:g.assess({grounding:{citations:turn.citations,criteria:turn.grading_criteria.map(c=>({criterion_id:c.id,level:'met',answer_quote:text}))},communication:'clear'},turn,g.evidenceFor(session),text,'en'),next:null,transition:null};
    });}};
    const audio={speak:async text=>oral.transport('tts',Math.max(1,text.length*1000),async()=>{speechCalls++;return Buffer.from('ID3synthetic');}),
      transcriber:({onFinal})=>{sttCalls++;sttFinal=onFinal;return {opened:Promise.resolve(),close(){},send(){return true;}};}};
    const server=app.listen(0,'127.0.0.1');await once(server,'listening');
    const realtime=attachRealtime(server,{examiner:model,voice:audio});
    const port=server.address().port;
    const fixture=async(beta=true)=>{
      const userId=(await db.query("SELECT edufusion_register_learner('Oral fixture',$1,'university',NULL,NULL) AS id",[randomUUID()+'@example.test'])).rows[0].id;
      let cookie;await createSession({headers:{},get:()=>undefined},{cookie(n,v){cookie=n+'='+v;}},{id:userId,role:'learner'});
      const owner={cookie,userId,user:{id:userId,role:'learner',is_active:true}};
      if(!beta)return owner;
      owner.participantId=randomUUID();owner.campaignId=randomUUID();
      await db.query('INSERT INTO beta_campaigns(id,name,work_enabled) VALUES ($1,$2,true)',[owner.campaignId,'Oral']);
      await db.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES ($1,$2,$3,clock_timestamp()+interval '7 days')",[owner.participantId,owner.campaignId,userId]);
      for(const [feature,p]of Object.entries(policy))await db.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES ($1,$2,$3)',[owner.participantId,feature,p.units]);
      return owner;
    };
    const api=(owner,method,path,body={},key=randomUUID())=>{const call=request(app)[method]('/api/oral-exam'+path).set('Cookie',owner.cookie).set('X-Requested-With','test');return method==='get'?call:call.set('Idempotency-Key',key).send(body);};
    const create=async owner=>{const response=await api(owner,'post','/sessions',input);assert.equal(response.status,201,JSON.stringify(response.body));owner.id=response.body.session.id;return store.get(owner.user,owner.id);};
    const start=async owner=>{await create(owner);const result=await api(owner,'post','/sessions/'+owner.id+'/start');assert.equal(result.status,200,JSON.stringify(result.body));return store.get(owner.user,owner.id);};
    const budget=async owner=>(await db.query('SELECT * FROM beta_oral_sessions WHERE session_id=$1',[owner.id])).rows[0];
    const balances=async owner=>(await db.query("SELECT reserved_units,committed_units FROM beta_allowances WHERE participant_id=$1 AND feature='oral_session'",[owner.participantId])).rows[0];
    const sockets=new Set();
    const connect=async(owner,key=randomUUID(),attempt=1)=>{
      const socket=new WebSocket('ws://127.0.0.1:'+port+'/api/oral-exam/realtime',{origin:'http://127.0.0.1:'+port,headers:{Cookie:owner.cookie}});
      sockets.add(socket);const messages=[];socket.on('message',value=>messages.push(JSON.parse(value)));await once(socket,'open');
      socket.send(JSON.stringify({type:'hello',sessionId:owner.id,connectionKey:key,connectionAttempt:attempt}));
      return {socket,messages,key};
    };
    const wait=async(fn)=>{for(let i=0;i<160;i++){const result=fn();if(result)return result;await new Promise(r=>setTimeout(r,25));}throw new Error('Mock socket deadline');};
    const close=async client=>{if(client.socket.readyState===3)return;const done=once(client.socket,'close');client.socket.close();await done;};
    try{
      enable();
      await t.test('default-off gates deny creation/start/spending and extraction bypass',async()=>{
        const owner=await fixture();
        for(const flag of flags.slice(0,3)){delete process.env[flag];assert.equal((await api(owner,'post','/sessions',input)).status,403);enable();}
        await create(owner);
        for(const flag of flags.slice(3)){delete process.env[flag];assert.equal((await api(owner,'post','/sessions/'+owner.id+'/start')).status,403);enable();}
        assert.equal((await api(owner,'post','/materials/extract')).status,403);
        assert.equal(modelCalls+speechCalls+sttCalls,0);
      });
      await t.test('concurrent duplicate keys reserve one session; new keys, deletion and alternate start cannot grant another',async()=>{
        const owner=await fixture(),key=randomUUID();
        const replies=await Promise.all(Array.from({length:12},()=>api(owner,'post','/sessions',input,key)));
        assert.ok(replies.every(r=>r.status===201),JSON.stringify(replies.map(r=>r.body)));
        assert.equal(new Set(replies.map(r=>r.body.session.id)).size,1);owner.id=replies[0].body.session.id;
        assert.equal((await api(owner,'post','/sessions',input)).status,429);
        assert.equal((await api(owner,'post','/sessions',{...input,language:'ar'},key)).status,409);
        assert.equal((await api(owner,'delete','/sessions/'+owner.id)).status,409);
        await assert.rejects(store.start(owner.user,owner.id),{statusCode:403});
        assert.deepEqual(await balances(owner),{reserved_units:1,committed_units:0});
        const starts=await Promise.all(Array.from({length:8},()=>api(owner,'post','/sessions/'+owner.id+'/start')));
        assert.ok(starts.every(r=>r.status===200),JSON.stringify(starts.map(r=>r.body)));
        assert.equal(new Set(starts.map(r=>r.body.session.expires_at)).size,1);
        const row=await store.get(owner.user,owner.id);assert.equal(+new Date(row.expires_at)-new Date(row.started_at),600000);
        assert.deepEqual(await balances(owner),{reserved_units:0,committed_units:1});
      });
      await t.test('too little trial time and foreign/unknown material are refused without paid work',async()=>{
        const owner=await fixture(),stranger=await fixture();await create(owner);
        assert.equal((await api(stranger,'get','/sessions/'+owner.id)).status,404);
        assert.equal((await api(stranger,'post','/sessions',{language:'en',source:{kind:'transcript',id:'foreign'}})).status,404);
        await db.query("UPDATE beta_participants SET expires_at=clock_timestamp()+interval '5 minutes' WHERE id=$1",[owner.participantId]);
        assert.equal((await api(owner,'post','/sessions/'+owner.id+'/start')).status,403);
        const ready=await store.get(owner.user,owner.id);assert.equal(ready.status,'ready');
        const before=modelCalls;await opening.prepare(owner.user,owner.id);assert.equal(modelCalls,before);
      });
      await t.test('cached actions recover lost progress without repeating calls; pending actions remain fenced',async()=>{
        const owner=await fixture(),session=await start(owner);let calls=0;
        const run=()=>oral.transport('model',150000,async()=>{calls++;return {answer:'durable'};});
        assert.deepEqual(await oral.action(session,'durable',{},run),{answer:'durable'});
        assert.deepEqual(await oral.action(session,'durable',{},run),{answer:'durable'});assert.equal(calls,1);
        await assert.rejects(oral.action(session,'unknown',{},()=>oral.transport('model',150000,async()=>{calls++;throw new Error('unknown target outcome');})));
        await assert.rejects(oral.action(session,'unknown',{},run),{code:'beta_oral_uncertain'});
        await assert.rejects(oral.action(session,'another',{},run),{code:'beta_oral_uncertain'});assert.equal(calls,2);
        assert.equal((await budget(owner)).reserved_micro_usd,300000);
        await db.query("UPDATE beta_oral_actions SET state='terminal',error_code='provider_uncertain',operator_evidence='synthetic-fenced-provider-evidence' WHERE session_id=$1 AND action_key='unknown'",[owner.id]);
        await assert.rejects(oral.action(session,'unknown',{},run),{code:'beta_oral_terminal'});
        assert.equal((await budget(owner)).reserved_micro_usd,300000);assert.equal((await api(owner,'post','/sessions',input)).status,429);
        const fenced=await fixture(),fencedSession=await start(fenced);let release,entered;
        const gate=new Promise(resolve=>{release=resolve;}),started=new Promise(resolve=>{entered=resolve;});
        const late=assert.rejects(oral.action(fencedSession,'late',{},async()=>{entered();await gate;return 'late';}),{code:'beta_oral_fenced'});
        await started;
        await db.query("UPDATE beta_oral_actions SET state='terminal',error_code='result_lost',operator_evidence='synthetic-terminal-fence' WHERE session_id=$1",[fenced.id]);
        release();await late;
        assert.equal((await db.query('SELECT state FROM beta_oral_actions WHERE session_id=$1',[fenced.id])).rows[0].state,'terminal');
      });
      await t.test('concurrent spend reservations cannot exceed the fixed ceiling or reset after errors',async()=>{
        const owner=await fixture(),session=await start(owner);let sent=0;
        await db.query('UPDATE beta_oral_sessions SET ceiling_micro_usd=150000 WHERE session_id=$1',[owner.id]);
        const replies=await Promise.allSettled(Array.from({length:10},(_,i)=>oral.action(session,'race'+i,{},()=>oral.transport('model',150000,async()=>{sent++;return 'ok';}))));
        assert.equal(sent,1);assert.ok(replies.some(r=>r.status==='fulfilled'));
        assert.equal((await budget(owner)).reserved_micro_usd,150000);
        await assert.rejects(oral.action(session,'over',{},()=>oral.transport('model',150000,async()=>{sent++;})));assert.equal(sent,1);
      });
      await t.test('lost action settlement acknowledgement recovers the durable result without another call',async()=>{
        const owner=await fixture(),session=await start(owner),transaction=db.transaction;let sent=0;
        db.transaction=async fn=>{let committed=false;const result=await transaction(client=>fn({query:async(...args)=>{if(args[0].includes("UPDATE beta_oral_actions SET state='done'"))committed=true;return client.query(...args);}}));if(committed)throw new Error('lost COMMIT');return result;};
        try{assert.deepEqual(await oral.action(session,'lost',{},()=>oral.transport('model',150000,async()=>{sent++;return {saved:true};})),{saved:true});}
        finally{db.transaction=transaction;}
        assert.deepEqual(await oral.action(session,'lost',{},()=>{sent++;}),{saved:true});assert.equal(sent,1);
      });
      await t.test('lost session start acknowledgement resumes the same committed deadline',async()=>{
        const owner=await fixture();await create(owner);const transaction=db.transaction;let lost=true;
        db.transaction=async fn=>{let start=false;const value=await transaction(client=>fn({query:async(...args)=>{
          if(args[0].includes("SET status='active',started_at=statement_timestamp()"))start=true;
          return client.query(...args);
        }}));if(start&&lost){lost=false;throw new Error('Lost start COMMIT');}return value;};
        try{assert.equal((await api(owner,'post','/sessions/'+owner.id+'/start')).status,200);}
        finally{db.transaction=transaction;}
        const saved=await store.get(owner.user,owner.id);assert.equal(saved.status,'active');
        assert.equal((await api(owner,'post','/sessions/'+owner.id+'/start')).body.session.expires_at,new Date(saved.expires_at).toISOString());
        assert.deepEqual(await balances(owner),{reserved_units:0,committed_units:1});
      });
      await t.test('canonical source ownership is required again before each new paid action',async()=>{
        const owner=await fixture(),stranger=await fixture(),ledger=require('../src/beta/store');
        const {operation}=await ledger.reserve({participantId:owner.participantId,feature:'lecture_source',key:randomUUID(),requestHash:'a'.repeat(64),videoId:'abcdefghijk',durationSeconds:600,sourceOptions:{language:'auto',clean:true}});
        const job='beta-'+operation.id;
        await ledger.transition({participantId:owner.participantId,operationId:operation.id,action:'dispatch'});
        await ledger.transition({participantId:owner.participantId,operationId:operation.id,action:'commit',receipt:{status:200,body:{status:'completed',job_id:job}}});
        await require('../src/db/appStore').saveJob(owner.user,{job_id:job,video_id:'abcdefghijk',status:'completed',title:'Routing'});
        await require('../src/db/lectureCache').saveTranscript(job,'cleaned',input.source.text,{videoId:'abcdefghijk',language:'auto',mode:'formatted',formatVersion:'test'});
        const body={language:'en',source:{kind:'transcript',id:job}};
        assert.equal((await api(stranger,'post','/sessions',body)).status,404);
        const created=await api(owner,'post','/sessions',body);assert.equal(created.status,201);owner.id=created.body.session.id;
        assert.equal((await api(owner,'post','/sessions/'+owner.id+'/start')).status,200);
        const session=await store.get(owner.user,owner.id);let sent=0;
        await db.query('DELETE FROM edufusion_lecture_jobs WHERE job_id=$1',[job]);
        await assert.rejects(oral.action(session,'revoked-source',{},()=>{sent++;}),{code:'beta_source_required'});
        assert.equal(sent,0);
      });
      await t.test('pricing changes and unsupported models fail closed before provider dispatch',async()=>{
        const owner=await fixture(),session=await start(owner),voice=process.env.ELEVENLABS_EN_VOICE_ID;
        process.env.ELEVENLABS_EN_VOICE_ID='unreviewed-voice';let sent=0;
        try{await assert.rejects(oral.action(session,'profile-changed',{},()=>{sent++;}));}
        finally{process.env.ELEVENLABS_EN_VOICE_ID=voice;enable();}
        assert.equal(sent,0);assert.equal((await budget(owner)).reserved_micro_usd,0);
        const modelName=process.env.ORAL_EXAM_MODEL;
        process.env.ORAL_EXAM_MODEL='not-approved';
        try{await assert.rejects(oral.action(session,'wrong-model',{},()=>{sent++;}));}
        finally{if(modelName===undefined)delete process.env.ORAL_EXAM_MODEL;else process.env.ORAL_EXAM_MODEL=modelName;enable();}
        assert.equal(sent,0);
      });
      await t.test('actual ElevenLabs TTS validates audio, caches it and retains charges on invalid responses',async()=>{
        const owner=await fixture(),session=await start(owner),voice=require('../src/oralExam/voice');let sent=0;
        const fetch=async(_url,options)=>{sent++;assert.equal(options.headers['xi-api-key'],process.env.BETA_ELEVENLABS_API_KEY);return new Response(Buffer.from('ID3fake'),{headers:{'Content-Type':'audio/mpeg'}});};
        const run=async()=>(await voice.speak('A question','en',new AbortController().signal,fetch)).toString('base64');
        assert.equal(await oral.action(session,'real-tts',{},run),Buffer.from('ID3fake').toString('base64'));
        await oral.action(session,'real-tts',{},run);assert.equal(sent,1);
        await assert.rejects(oral.action(session,'invalid-tts',{},()=>voice.speak('Another','en',new AbortController().signal,async()=>{sent++;return Response.json({bad:true});})));
        assert.equal(sent,2);assert.equal((await budget(owner)).reserved_micro_usd,17000);
      });
      await t.test('real OpenRouter transport is price/body bounded, single-attempt and retains invalid output uncertainty',async()=>{
        const owner=await fixture(),session=await start(owner);let calls=0;const previous=global.fetch;
        global.fetch=async(url,options)=>{calls++;assert.equal(options.headers.Authorization,'Bearer '+process.env.BETA_ORAL_EXAM_API_KEY);assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');const data=JSON.parse(options.body);assert.deepEqual(data.provider.max_price,{prompt:1,completion:1,request:0});assert.equal(data.provider.allow_fallbacks,false);return Response.json({id:'generation-synthetic',usage:{cost:'1.1e-6'},choices:[{message:{content:'not-json'}}]});};
        try{await assert.rejects(oral.action(session,'model-invalid',{},()=>examiner.jsonModel([],{operation:'test',schemaName:'test',schema:{},contract:{parse:x=>x}})));}
        finally{global.fetch=previous;}
        assert.equal(calls,1);assert.equal((await budget(owner)).reserved_micro_usd,150000);
        const observed=await db.query('SELECT o.actual_micro_usd FROM beta_spend_provider_observations o JOIN beta_spend_meters m ON m.id=o.call_id JOIN beta_spend_reservations r ON r.id=m.reservation_id WHERE r.target_id=$1',[owner.id]);
        assert.equal(Number(observed.rows[0].actual_micro_usd),2);
        await assert.rejects(oral.action(session,'after-invalid',{},()=>Promise.resolve('must not run')),{code:'beta_oral_uncertain'});
      });
      await t.test('WebSocket reconnect reuses opening/audio and never changes session time or credits',async()=>{
        const owner=await fixture();const session=await start(owner),before=modelCalls,speech=speechCalls;
        const a=await connect(owner);await wait(()=>a.messages.find(m=>m.type==='audio'));
        assert.equal(modelCalls,before+1);assert.equal(speechCalls,speech+1);
        await close(a);
        const b=await connect(owner,a.key,2);await wait(()=>b.messages.find(m=>m.type==='audio'));
        assert.equal(modelCalls,before+1);assert.equal(speechCalls,speech+1);
        assert.equal(b.messages.find(m=>m.type==='welcome').session.expires_at,new Date(session.expires_at).toISOString());
        const after=await store.get(owner.user,owner.id);assert.equal(+new Date(after.started_at),+new Date(session.started_at));
        assert.deepEqual(await balances(owner),{reserved_units:0,committed_units:1});await close(b);
        const financial=await db.query('SELECT accounted FROM beta_spend_reservations WHERE target_id=$1',[owner.id]);
        assert.equal(financial.rowCount,1);assert.equal(Number(financial.rows[0].accounted),100000);
        assert.equal((await db.query('SELECT count(*)::int AS n FROM beta_spend_meters m JOIN beta_spend_reservations r ON r.id=m.reservation_id WHERE r.target_id=$1',[owner.id])).rows[0].n,2);
      });
      await t.test('concurrent reconnect during generation recovers the confirmed decision without duplicate inference',async()=>{
        const owner=await fixture();await start(owner);const before=modelCalls;
        let release;modelGate=new Promise(resolve=>{release=resolve;});
        let a,b,c;
        try{
          a=await connect(owner);await wait(()=>modelCalls===before+1);
          b=await connect(owner,a.key,2);await wait(()=>b.messages.find(m=>m.type==='error'));
          release();modelGate=null;
          for(let i=0;i<120;i++){if((await db.query("SELECT 1 FROM beta_oral_actions WHERE session_id=$1 AND action_key='opening' AND state='done'",[owner.id])).rowCount)break;await new Promise(r=>setTimeout(r,25));}
          c=await connect(owner,a.key,3);await wait(()=>c.messages.find(m=>m.type==='audio'));
          assert.equal(modelCalls,before+1);
        }finally{release();modelGate=null;for(const client of [a,b,c])if(client)await close(client);}
      });
      await t.test('uncertain opening generation never automatically repeats on WebSocket reconnect',async()=>{
        const owner=await fixture();await start(owner);const before=modelCalls;
        unknown=true;const first=await connect(owner);
        try{await wait(()=>first.messages.find(m=>m.type==='error'));}finally{unknown=false;await close(first);}
        const again=await connect(owner,first.key,2);await wait(()=>again.messages.find(m=>m.type==='error'));
        assert.equal(modelCalls,before+1);await close(again);
      });
      await t.test('disconnect while a lease claim is waiting releases the claim without provider work',async()=>{
        const owner=await fixture();await start(owner);const before=modelCalls+speechCalls+sttCalls,claim=store.claim;
        let entered,release;const claimed=new Promise(resolve=>{entered=resolve;}),gate=new Promise(resolve=>{release=resolve;});
        store.claim=async(...args)=>{const value=await claim(...args);entered();await gate;return value;};
        try{
          const client=await connect(owner);await claimed;await close(client);release();
          for(let i=0;i<80;i++){if(!(await store.get(owner.user,owner.id)).lease_token)break;await new Promise(resolve=>setTimeout(resolve,25));}
          assert.equal((await store.get(owner.user,owner.id)).lease_token,null);assert.equal(modelCalls+speechCalls+sttCalls,before);
        }finally{release();store.claim=claim;}
      });
      await t.test('uncertain STT disconnect cannot open another paid stream on reconnect',async()=>{
        const owner=await fixture();await start(owner);const client=await connect(owner);
        await wait(()=>client.messages.find(m=>m.type==='audio'));client.socket.send(JSON.stringify({type:'played',sequence:1}));
        await wait(()=>client.messages.find(m=>m.state==='listening'));const before=sttCalls;await close(client);
        const retry=await connect(owner,client.key,2);await wait(()=>retry.messages.find(m=>m.type==='audio'));
        retry.socket.send(JSON.stringify({type:'played',sequence:1}));await wait(()=>retry.messages.find(m=>m.type==='error'));
        assert.equal(sttCalls,before);await close(retry);
      });
      await t.test('STT transcript, assessed answers and deterministic feedback remain readable after expiry',async()=>{
        const owner=await fixture();await start(owner);const client=await connect(owner);
        await wait(()=>client.messages.find(m=>m.type==='audio'));client.socket.send(JSON.stringify({type:'played',sequence:1}));
        await wait(()=>client.messages.find(m=>m.state==='listening'));sttFinal('Routers select paths across networks.');
        await wait(()=>client.messages.find(m=>m.type==='ended'));
        const row=await store.get(owner.user,owner.id);assert.equal(row.turns[0].transcript,'Routers select paths across networks.');assert.ok(row.turns[0].assessment);
        const original=global.fetch;let evaluations=0;
        global.fetch=async()=>{evaluations++;return Response.json({choices:[{message:{content:JSON.stringify({summary:'practice',strength_ids:[],improvement_ids:[]})}}]});};
        const complete=store.completeFeedback;let lost=true;
        store.completeFeedback=async(...args)=>{const result=await complete(...args);if(lost){lost=false;throw new Error('Lost feedback COMMIT');}return result;};
        try{assert.equal((await api(owner,'post','/sessions/'+owner.id+'/evaluation')).status,200);assert.equal((await api(owner,'post','/sessions/'+owner.id+'/evaluation')).status,200);}
        finally{global.fetch=original;store.completeFeedback=complete;}
        assert.equal(evaluations,1);
        assert.equal((await store.pendingEvaluations()).some(s=>s.id===owner.id),false);
        const before=modelCalls+speechCalls+sttCalls;
        await db.query("UPDATE beta_participants SET activated_at=clock_timestamp()-interval '9 days',expires_at=clock_timestamp()-interval '1 day' WHERE id=$1",[owner.participantId]);
        for(const flag of flags)delete process.env[flag];
        try{const read=await api(owner,'get','/sessions/'+owner.id);assert.equal(read.status,200);assert.ok(read.body.session.evaluation);assert.equal(read.body.session.turns[0].transcript,row.turns[0].transcript);
          assert.equal((await api(owner,'post','/sessions/'+owner.id+'/evaluation')).status,200);}
        finally{enable();}
        assert.equal(modelCalls+speechCalls+sttCalls,before);
      });
      await t.test('kill switch, campaign revocation, expiry and stale socket tokens stop paid boundaries',async()=>{
        for(const stop of [
          async()=>{delete process.env.PRIVATE_BETA_ORAL_SPEND_ENABLED;},
          owner=>db.query('UPDATE beta_participants SET revoked_at=clock_timestamp() WHERE id=$1',[owner.participantId]),
          owner=>db.query('UPDATE beta_campaigns SET work_enabled=false WHERE id=$1',[owner.campaignId]),
          owner=>db.query("UPDATE edufusion_oral_exam_sessions SET started_at=statement_timestamp()-interval '11 minutes',expires_at=statement_timestamp()-interval '1 minute' WHERE id=$1",[owner.id]),
        ]){const owner=await fixture(),session=await start(owner);await stop(owner);let calls=0;await assert.rejects(oral.action(session,'blocked',{},()=>{calls++;return 'no';}));assert.equal(calls,0);enable();}
        const owner=await fixture(),session=await start(owner),key=randomUUID();const a=await store.claim(owner.user,owner.id,key,1);await store.claim(owner.user,owner.id,key,2);
        await assert.rejects(oral.action(session,'stale',{},()=>Promise.resolve('no'),{token:a.token}),{code:'beta_oral_fenced'});
      });
      await t.test('deadline notification waits for database expiry and preserves the timeout reason',async()=>{
        const owner=await fixture(),session=await start(owner);
        const {token}=await store.claim(owner.user,owner.id,randomUUID(),1);
        const early=await store.finish(owner.user,owner.id,'time_limit',token);
        assert.equal(early.status,'active');
        assert.equal(early.lease_token,token);
        assert.equal(+new Date(early.expires_at),+new Date(session.expires_at));
        await db.query("UPDATE edufusion_oral_exam_sessions SET started_at=statement_timestamp()-interval '11 minutes',expires_at=statement_timestamp()-interval '1 minute' WHERE id=$1",[owner.id]);
        const expired=await store.finish(owner.user,owner.id,'time_limit',token);
        assert.equal(expired.status,'timed_out');
        assert.equal(expired.termination_reason,'time_limit');
        assert.equal(+new Date(expired.ended_at),+new Date(expired.expires_at));
        assert.equal(expired.lease_token,null);
      });
      await t.test('foreign WebSocket, expired reconnect and exhausted audio budget cannot open more paid work',async()=>{
        const owner=await fixture(),stranger=await fixture();await start(owner);stranger.id=owner.id;const before=modelCalls+sttCalls+speechCalls;
        const foreign=await connect(stranger);await wait(()=>foreign.messages.find(m=>m.type==='error'));await close(foreign);
        assert.equal(modelCalls+sttCalls+speechCalls,before);
        await db.query("UPDATE edufusion_oral_exam_sessions SET started_at=statement_timestamp()-interval '9 minutes 59 seconds',expires_at=statement_timestamp()+interval '1 second' WHERE id=$1",[owner.id]);
        const expiring=await connect(owner);await wait(()=>expiring.messages.find(m=>m.type==='ended'));await close(expiring);
        const spent=modelCalls+sttCalls+speechCalls;
        const expired=await connect(owner);await wait(()=>expired.messages.find(m=>m.type==='ended'));await close(expired);
        assert.equal(modelCalls+sttCalls+speechCalls,spent);assert.equal((await store.get(owner.user,owner.id)).status,'timed_out');
        const audioOwner=await fixture();await start(audioOwner);const client=await connect(audioOwner);
        await wait(()=>client.messages.find(m=>m.type==='audio'));client.socket.send(JSON.stringify({type:'played',sequence:1}));
        await wait(()=>client.messages.find(m=>m.state==='listening'));
        await db.query('UPDATE beta_oral_sessions SET audio_bytes=19200000 WHERE session_id=$1',[audioOwner.id]);
        const closing=once(client.socket,'close');client.socket.send(Buffer.alloc(6400));assert.equal((await closing)[0],4508);
        assert.equal((await budget(audioOwner)).audio_bytes,19200000);
      });
      await t.test('runtime cannot reset identities, price ceilings or durable action keys',async()=>{
        const owner=await fixture();await start(owner);
        for(const column of ['session_id','operation_id','ceiling_micro_usd','material_hash','pricing_profile'])await assert.rejects(db.transaction(async client=>{
          await client.query('SET LOCAL ROLE edufusion_backend_runtime');await client.query(`UPDATE beta_oral_sessions SET ${column}=${column} WHERE session_id=$1`,[owner.id]);
        }),/permission denied/);
        for(const column of ['id','action_key','request_hash','operator_evidence'])await assert.rejects(db.transaction(async client=>{
          await client.query('SET LOCAL ROLE edufusion_backend_runtime');await client.query(`UPDATE beta_oral_actions SET ${column}=${column} WHERE session_id=$1`,[owner.id]);
        }),/permission denied/);
        await assert.rejects(db.transaction(async client=>{
          await client.query('SET LOCAL ROLE edufusion_backend_runtime');
          await client.query("INSERT INTO beta_oral_actions(id,session_id,action_key,request_hash,state,error_code,operator_evidence) VALUES ($1,$2,'forged','x','terminal','result_lost','unreviewed')",[randomUUID(),owner.id]);
        }),/permission denied/);
      });
      await t.test('legacy users retain independent repeatable creation and native start behavior',async()=>{
        const owner=await fixture(false);const a=await api(owner,'post','/sessions',input),b=await api(owner,'post','/sessions',input);
        assert.equal(a.status,201);assert.equal(b.status,201);assert.notEqual(a.body.session.id,b.body.session.id);
        assert.equal((await api(owner,'post','/sessions/'+a.body.session.id+'/start')).status,200);
        assert.equal((await db.query('SELECT 1 FROM beta_oral_sessions WHERE session_id=$1',[a.body.session.id])).rowCount,0);
      });
    }finally{for(const socket of sockets)socket.terminate();realtime.close();await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});global.fetch=originalFetch;for(const flag of flags)delete process.env[flag];await database.close();}
  });
}
after(()=>db.pool.end());
