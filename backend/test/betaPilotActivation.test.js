require('./helpers/serviceKeys');
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {generateKeyPairSync,sign,randomUUID}=require('node:crypto');
const request=require('supertest');
const jwt=require('jsonwebtoken');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const db=require('../src/db');
const {openBetaDatabase}=require('./helpers/betaDatabase');
const {Witness,digest}=require('../../financial-witness/index.cjs');
const spend=require('../src/beta/spend');
const profile=require('../src/beta/spend/chatbotProfile');
const witness=require('../src/beta/spend/witness');
const {manifest}=require('../src/beta/spend/contracts');
const {policy:allowancePolicy,TRIAL_SECONDS}=require('../src/beta/policy');
const {createSession}=require('../src/lib/session');
const {setGoogleClientFactory}=require('../src/lib/googleOAuth');
process.env.NODE_ENV='test';
process.env.CHATBOT_API_URL='https://chatbot.synthetic.invalid';
process.env.QUESTION_GENERATOR_API_URL='https://quiz.synthetic.invalid';
process.env.LECTURESCRIBE_API_URL='https://scribe.synthetic.invalid';
const app=require('../src/app');
for(const real of process.env.BETA_TEST_PG_ONLY==='true'?[true]:[false,...(process.env.BETA_TEST_PG_PORT?[true]:[])])
for(const scenario of ['invitation','account','learner'])test(scenario+' activation evidence '+(real?'PostgreSQL':'PGlite'),async t=>{
 const accountTrial=scenario!=='invitation', fourTools=scenario==='learner';
 const openDatabase=fourTools?require('./helpers/betaStudyDatabase').openStudyDatabase:openBetaDatabase;
 const saved={...process.env},original=witness.request,database=await openDatabase(real,{spendFixtures:false});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pilot-activation-'));
 let w;
 try{
  // The shared HTTP burst limiter survives each fixture database. Give the
  // PostgreSQL fixture its own user IDs so it exercises fresh account counters.
  const fixtureOffset = 10000 * (1 + ['invitation','account','learner'].indexOf(scenario) + (real ? 3 : 0));
  await db.query("SELECT setval(pg_get_serial_sequence('app_users','id'),$1)",[fixtureOffset]);
  const rsa=generateKeyPairSync('rsa',{modulusLength:2048});
  const rsaFile=path.join(dir,'chatbot.pem');fs.writeFileSync(rsaFile,rsa.privateKey.export({type:'pkcs8',format:'pem'}));
  Object.assign(process.env,{CHATBOT_SIGNING_KEY_FILE:rsaFile,CHATBOT_IDENTITY_MODE:'rs256',CHATBOT_JWT_ISSUER:'https://issuer.synthetic.invalid'});
  await assert.rejects(spend.assertActivation(),{code:'beta_spend_external_guarantee_unverified'});
  for(const k of ['PRIVATE_BETA_ENABLED','PRIVATE_BETA_CHATBOT_PILOT_ONLY','PRIVATE_BETA_SPEND_ENABLED','PRIVATE_BETA_AI_ENABLED','PRIVATE_BETA_CHATBOT_ENABLED','PRIVATE_BETA_CLIENT_ENABLED','PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED','PRIVATE_BETA_SPEND_LAUNCH_APPROVED'])process.env[k]='true';
  const oral=require('../src/beta/oral');
  if(fourTools){
   delete process.env.PRIVATE_BETA_CHATBOT_PILOT_ONLY;
   for(const key of ['QUESTION_GENERATOR_ENABLED','VIDEO_ENABLED','CANONICAL_ADMISSION_REQUIRED','ORAL_ENABLED','ORAL_SPEND_ENABLED','ORAL_PRICING_APPROVED','LECTURE_TOOLS_ENABLED','STUDY_ENABLED'])process.env['PRIVATE_BETA_'+key]='true';
   Object.assign(process.env,{PRIVATE_BETA_VIDEO_SIGNING_KEY:'v'.repeat(32),LECTURESCRIBE_GATEWAY_KEY:'l'.repeat(32),ORAL_EXAM_ENABLED:'true',EDUFUSION_SOURCE_REVISION:'f'.repeat(40),
    ORAL_EXAM_API_KEY:'synthetic-legacy-model',ELEVENLABS_API_KEY:'synthetic-legacy-voice',ELEVENLABS_EN_VOICE_ID:'synthetic-en',ELEVENLABS_AR_VOICE_ID:'synthetic-ar',
    BETA_ORAL_EXAM_API_KEY:'synthetic-trial-model',BETA_ELEVENLABS_API_KEY:'synthetic-trial-voice',BETA_SPEND_WITNESS_PRODUCER_TOKEN:'p'.repeat(32)});
   process.env.PRIVATE_BETA_ORAL_PRICING_PROFILE_SHA256=oral.profile();
   Object.assign(process.env,{LECTURE_STUDY_ENABLED:'true',LEARNING_DATABASE_URL:'postgresql://synthetic@127.0.0.1/isolated_learning',
    BETA_SPEND_WITNESS_STUDY_PREPARE_TOKEN:'a'.repeat(32),BETA_SPEND_WITNESS_STUDY_CHAT_TOKEN:'b'.repeat(32),BETA_SPEND_WITNESS_STUDY_QUIZ_TOKEN:'c'.repeat(32)});
   await require('../src/lectureStudy/database').query('INSERT INTO beta_study_workers(id) VALUES($1)',[randomUUID()]);
  }
  const epoch=(await db.query('SELECT epoch FROM beta_spend_fund')).rows[0].epoch;process.env.BETA_SPEND_EPOCH=epoch;
  const campaign=randomUUID();
  await db.query("INSERT INTO beta_campaigns(id,name,capacity,activation_open,invite_required,work_enabled) VALUES($1,'SYNTHETIC ONLY',5,true,true,true)",[campaign]);
  const admin=(await db.query("INSERT INTO app_users(username,password_hash,role) VALUES('synthetic-approver','!','admin') RETURNING id")).rows[0].id;
  const pricing={chatbot:profile.transport},id=digest(pricing),evidence={synthetic:true};
  await db.query("INSERT INTO beta_spend_profiles(id,boundary,manifest,amount,provider,provider_ceiling,feature_ceiling,profile,evidence,expires_at,actor_id) VALUES($1,'general_chat',$2,$3,'openrouter',1600000,1600000,$4,$5,clock_timestamp()+interval '1 hour',$6)",[id,manifest('general_chat'),profile.amount,JSON.stringify(pricing),JSON.stringify(evidence),admin]);
  await db.query('UPDATE beta_spend_fund SET paused=false,ceiling=1600000,participant_ceiling=320000');
  const extraProfiles={};
  if(fourTools){
   await db.query('UPDATE beta_spend_fund SET ceiling=50000000,participant_ceiling=5000000');
   for(const [boundary,amount] of [['question_generator',50000],['scribe_video',60000],['oral_session',2000000],
    ['visual_video',60000],['lecture_quiz',50000],['study_prepare',120000],['study_chat',30000],['study_quiz',40000],
    ['document_ingest',10000],['document_chat',20000],['lecture_chat',30000]]){
    const producer_revision='f'.repeat(40),meters=boundary==='oral_session'?{model:150000,tts:1200000,stt:100000}:undefined;
    const costs={document_ingest:{chatbot_embedding:10000,chatbot_storage:0},document_chat:{chatbot_embedding:1000,chatbot_generation:19000,chatbot_storage:0},
     lecture_chat:{chatbot_generation:30000,chatbot_storage:0}}[boundary];
    const data={producer_revision,boundary,...(meters?{meters}:{}),...(costs?{costs,storage_sha256:'a'.repeat(64),storage_evidence_sha256:'b'.repeat(64)}:{})}, profileId=digest(data);
    const descriptor={profile_id:profileId,manifest:manifest(boundary),approval_evidence_digest:digest(evidence),producer_revision,
     amount,feature_ceiling:15000000,allocations:costs?[{provider:'openrouter',amount,ceiling:1600000},{provider:'chatbot_storage',amount:0,ceiling:15000000}]
      :[{provider:boundary,amount,ceiling:15000000}],...(meters?{meters}:{})};
    extraProfiles[boundary]=descriptor;
    await db.query('INSERT INTO beta_spend_profiles(id,boundary,manifest,amount,provider,provider_ceiling,feature_ceiling,profile,evidence,expires_at,actor_id) VALUES($1,$2,$3,$4,$2,15000000,15000000,$5,$6,clock_timestamp()+interval \'1 hour\',$7)',
     [profileId,boundary,descriptor.manifest,amount,JSON.stringify(data),JSON.stringify(evidence),admin]);
   }
  }
  const signer=generateKeyPairSync('ed25519'),approver=generateKeyPairSync('ed25519');
  const policy={v:1,kid:'synthetic',epoch,campaign_id:campaign,profile_id:id,manifest:manifest('general_chat'),approval_evidence_digest:digest(evidence),boundary:'general_chat',amount:21101,
   participant_limit:5,participant_ceiling:320000,ceiling:1600000,expires_at:new Date(Date.now()+3600000).toISOString(),
   credential_sha256:'c'.repeat(64),transport:profile.transport,bounds_reference:'SYNTHETIC',provider_controls_reference:'SYNTHETIC',
   activation:{authorized:true,external_evidence_sha256:'a'.repeat(64),operator_acceptance_sha256:'b'.repeat(64),external_maximum_micro_usd:1600000,expires_at:new Date(Date.now()+600000).toISOString()}};
  const config={directory:dir,policy:{claim:policy,signature:sign(null,Buffer.from(digest(policy)),approver.privateKey).toString('base64url')},approvalKey:approver.publicKey.export({type:'spki',format:'pem'}),signingKey:signer.privateKey.export({type:'pkcs8',format:'pem'})};
  w=new Witness({...config,initialize:true});
  let lastInput;
  // Only transport is mocked: use the actual independent witness and signature verifier.
  const originalFetch=global.fetch;
  const keyFile=path.join(dir,'public.json');fs.writeFileSync(keyFile,JSON.stringify({synthetic:signer.publicKey.export({type:'spki',format:'pem'})}));
  Object.assign(process.env,{BETA_SPEND_WITNESS_URL:'https://synthetic.invalid/grant',BETA_SPEND_WITNESS_TOKEN:'x'.repeat(32),BETA_SPEND_WITNESS_KEYS_FILE:keyFile});
  const quote=boundary=>({protocol:1,boundary,profile_id:extraProfiles[boundary].profile_id,revision:extraProfiles[boundary].producer_revision,witness_consume:true});
  const json=value=>new Response(JSON.stringify(value));
  const witnessFetch=async(input,options)=>{
   const url=new URL(input);
   if(fourTools&&url.pathname.endsWith('/ready'))return json(quote(url.hostname.startsWith('quiz')
    ? (url.pathname.includes('/lecture/')?'lecture_quiz':'question_generator') : (url.pathname.includes('/visual/')?'visual_video':'scribe_video')));
   assert.equal(url.origin,'https://synthetic.invalid');
   if(url.pathname==='/consume')return json(w.consume(JSON.parse(options.body)));
   lastInput=JSON.parse(options.body);return json(w.grant(lastInput));
  };
  global.fetch=witnessFetch;
  const activate=()=>db.transaction(async c=>{await c.query('SET LOCAL ROLE edufusion_backend_runtime');return spend.assertActivation(c,campaign);});
  try{
   if (!accountTrial) await t.test('restricted runtime verifies signed independent approval without fund UPDATE privilege',async()=>{
    assert.equal((await activate()).activation_authorized,true);
    assert.throws(()=>w.grant(lastInput),/activation_binding/);
    assert.equal(w.sequence,0);
   });
   if (accountTrial) await t.test('verified Google sign-in enrolls the same account only under signed trial admission',async()=>{
    Object.assign(process.env,{PRIVATE_BETA_APPLICATIONS_ENABLED:'true',PRIVATE_BETA_ACCOUNT_ONBOARDING_ENABLED:'true',
      PRIVATE_BETA_ACCOUNT_TRIAL_ENABLED:'true',PRIVATE_BETA_ACCOUNT_TRIAL_CAMPAIGN_ID:campaign,
      GOOGLE_CLIENT_ID:'synthetic.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'synthetic-only'});
    await db.query('UPDATE beta_campaigns SET activation_open=false,invite_required=false,approvals_open=true,applications_open=true WHERE id=$1',[campaign]);
    const application=randomUUID(), email='account-trial@synthetic.invalid', subject='account-trial-synthetic';
    const owner=(await db.query("SELECT edufusion_register_early_access_learner('Synthetic',$1,'university') AS id",[email])).rows[0].id;
    await db.query("INSERT INTO auth_identities(provider,provider_subject,email,email_verified,app_user_id) VALUES('google',$1,$2,true,$3)",[subject,email,owner]);
    await db.query(`INSERT INTO beta_applications(id,campaign_id,name,email,education_level,intended_use,lang,status,decision_reserved,onboarding_authorized_by,account_user_id)
      VALUES($1,$2,'Synthetic',$3,'university','Synthetic test only','en','active',true,$4,$5)`,[application,campaign,email,admin,owner]);
    const trial=require('../src/beta/earlyAccessTrial');
    const google=new Map();
    setGoogleClientFactory(()=>({getToken:async({code})=>({tokens:{id_token:code}}),
      verifyIdToken:async({idToken})=>({getPayload:()=>google.get(idToken)})}));
    const login=async (emailClaim, { googleSubject=subject, onboardingToken, verified=true }={})=>{
     const start=await request(app).post('/api/auth/google/start').set('X-Requested-With','test')
      .send(onboardingToken?{intent:'early_access',onboardingToken}:{intent:'login'});
     assert.equal(start.status,200);
     const url=new URL(start.body.url), code=randomUUID();
     google.set(code,{sub:googleSubject,email:emailClaim,email_verified:verified,nonce:url.searchParams.get('nonce')});
     return request(app).get('/api/auth/google/callback').set('Cookie',start.headers['set-cookie'][0].split(';')[0])
      .query({code,state:url.searchParams.get('state')});
    };
    const sessionCookie=(res,name='ef_session')=>res.headers['set-cookie'].find(value=>value.startsWith(name+'=')).split(';')[0];
    assert.equal((await request(app).get('/api/beta/campaign')).body.activation_available,undefined);
    assert.match((await login('different@synthetic.invalid')).headers.location,/ea_email_mismatch/);
    assert.match((await login(email,{verified:false})).headers.location,/email_unverified/);
    const accountOnly=await login(email);
    assert.equal(accountOnly.headers.location,'/beta/account');
    assert.equal(await trial.participantFor(owner),null);
    const legacy=w;
    const approval={...policy.activation,admission:'account_trial'};
    if(fourTools){
     delete approval.external_maximum_micro_usd;
     approval.billing_risk='owner_accepted_residual_risk';
    }
    const claim={...policy,activation:approval,
     ...(fourTools?{ceiling:50000000,participant_ceiling:5000000,learner_profiles:extraProfiles,
      learner_chat_allocations:[{provider:'openrouter',amount:policy.amount,ceiling:1600000}]}:{})};
    const trialDir=path.join(dir,'account-trial');fs.mkdirSync(trialDir);
    w=new Witness({...config,directory:trialDir,initialize:true,policy:{claim,
      signature:sign(null,Buffer.from(digest(claim)),approver.privateKey).toString('base64url')}});
    try {
     await db.query('UPDATE beta_spend_fund SET paused=true');
     assert.equal((await login(email)).headers.location,'/beta/account');
     assert.equal(await trial.participantFor(owner),null);
     await db.query('UPDATE beta_spend_fund SET paused=false');
     const [signedIn,parallel]=await Promise.all([login(email),login(email)]);
     assert.equal(signedIn.headers.location,'/dashboard');
     assert.equal(parallel.headers.location,'/dashboard');
     const first=(await trial.participantFor(owner)).id;
     const allowanceRows=(await db.query('SELECT feature,base_units FROM beta_allowances WHERE participant_id=$1',[first])).rows;
     assert.deepEqual(Object.fromEntries(allowanceRows.map(row=>[row.feature,row.base_units])),
       Object.fromEntries(Object.entries(allowancePolicy).map(([feature,allowance])=>[feature,allowance.units])));
     assert.equal((await db.query('SELECT extract(epoch FROM expires_at-activated_at)::int AS seconds FROM beta_participants WHERE id=$1',[first])).rows[0].seconds,TRIAL_SECONDS);
     assert.equal((await db.query("SELECT count(*)::int n FROM beta_review_events WHERE application_id=$1 AND action='activate_account_trial'",[application])).rows[0].n,1);
     assert.equal((await db.query('SELECT count(*)::int n FROM beta_spend_reservations')).rows[0].n,0);
     assert.deepEqual((await db.query('SELECT early_access_only,is_active FROM app_users WHERE id=$1',[owner])).rows[0],
       {early_access_only:true,is_active:false});
     const newEmail='new-account-trial@synthetic.invalid', newSubject='new-account-trial-synthetic';
     assert.equal((await request(app).post('/api/beta/applications').set('X-Requested-With','test').send({
      campaign_id:campaign,email:newEmail,name:'Synthetic Applicant',education_level:'university',
      intended_use:'Verify account setup and trial admission.',lang:'ar',
     })).status,202);
     const newApplication=(await db.query('SELECT id FROM beta_applications WHERE campaign_id=$1 AND email=$2',[campaign,newEmail])).rows[0].id;
     assert.match((await login(newEmail,{googleSubject:newSubject})).headers.location,/google_not_linked/);
     let adminCookie;
     await createSession({headers:{},get:()=>null},{cookie(name,value){adminCookie=name+'='+value;}},{role:'admin',id:admin});
     const manage=action=>request(app).post('/api/admin/beta/applications/'+newApplication+'/'+action)
      .set('Cookie',adminCookie).set('X-Requested-With','test').send({reason:'Synthetic approval integration test'});
     assert.equal((await manage('approve')).status,200);
     const setup=await manage('authorize-account');
     assert.equal(setup.status,201);
     const newSignIn=await login(newEmail,{googleSubject:newSubject,onboardingToken:setup.body.token});
     assert.equal(newSignIn.headers.location,'/dashboard');
     const newParticipant=(await request(app).get('/api/auth/me').set('Cookie',sessionCookie(newSignIn))).body.beta_participant;
     assert.equal(newParticipant.account_trial,true);
     assert.notEqual(newParticipant.id,first);
     assert.deepEqual((await db.query('SELECT action FROM beta_review_events WHERE application_id=$1 ORDER BY action',[newApplication])).rows.map(row=>row.action),
       ['activate_account','activate_account_trial','approve','authorize_account']);
     const scoped=sessionCookie(accountOnly,'ef_early_access');
     const get=(path,cookie)=>request(app).get(path).set('Cookie',cookie);
     assert.equal((await get('/api/auth/me',scoped)).status,401);
     assert.equal((await get('/api/beta/onboarding/account',scoped)).body.account.trial_enrolled,true);
     const trialCookie=sessionCookie(signedIn);
     assert.deepEqual((await get('/api/auth/me',trialCookie)).body.beta_participant,{id:first,account_trial:true});
     assert.deepEqual((await get('/api/auth/me',sessionCookie(parallel))).body.beta_participant,{id:first,account_trial:true});
     for(const target of ['/api/admin/beta/campaigns','/api/chatbot/shared/documents','/api/auth/sessions','/api/student/prediction',...(fourTools?[]:['/api/chatbot/documents'])]) {
      assert.equal((await get(target,trialCookie)).status,403,target);
     }
     for(const target of fourTools?[]:['/api/question-generator/generate','/api/lecture-scribe/jobs','/api/oral-exam/sessions']) {
      assert.equal((await request(app).post(target).set('Cookie',trialCookie).set('X-Requested-With','test').send({})).status,403,target);
     }
     const realtime=require('../src/oralExam/realtime');
     if(fourTools)assert.equal(String((await realtime.authenticate({headers:{cookie:trialCookie}})).user.id),String(owner));
     else await assert.rejects(realtime.authenticate({headers:{cookie:trialCookie}}),{code:'beta_launch_pending'});
     // Use real provider identity signing, witness grant/consume and SQL ledger.
     // Only transport is synthetic. A missed route cannot make a real request.
     let sends=0;
     const turns=new Map(), documents=new Map();
     const dispatched=new Map();
     const reply=(value)=>new Response(JSON.stringify(value));
     global.fetch=async(input,options)=>{
      const url=new URL(input);
      if(url.origin==='https://synthetic.invalid' || fourTools&&url.pathname.endsWith('/ready')&&!url.pathname.startsWith('/internal/beta/chatbot/')) return witnessFetch(input,options);
      if(fourTools&&url.hostname==='quiz.synthetic.invalid'){
       assert.ok(['/internal/beta/generate','/internal/beta/generate/lecture'].includes(url.pathname));
       const isLecture=url.pathname.endsWith('/lecture');
       const envelope=JSON.parse(Buffer.from(options.headers['X-EduFusion-Financial-Permit'],'base64url'));
       assert.equal(envelope.claim.boundary,isLecture?'lecture_quiz':'question_generator');
       assert.equal(w.consume(envelope).consumed,true);
       const name=isLecture?'lecture_quiz':'quiz';dispatched.set(name,(dispatched.get(name)||0)+1);
       return reply({success:true,questions:'[ Multiple Choice Questions ]\nQ1: What selects routes?\nA) Router\nB) Cable\nC) Screen\nD) Keyboard\nAnswer: A'});
      }
      if(fourTools&&url.hostname==='scribe.synthetic.invalid'){
       if(url.pathname.startsWith('/visual-notes/jobs/')) return reply({id:url.pathname.split('/')[3],status:'completed'});
       const [token]=options.headers['X-EduFusion-Video-Admission'].split('.');
       const claim=JSON.parse(Buffer.from(token,'base64url'));
       const result={protocol:1,authority:'youtube-extractor-v1',live_status:'not_live',video_id:claim.video_id,duration_seconds:600};
       if(url.pathname.endsWith('/inspect'))return reply(result);
       const visual=claim.feature==='visual_source';
       if(url.pathname.includes('/trial/operations')){
        const envelope=JSON.parse(Buffer.from(options.headers['X-EduFusion-Financial-Permit'],'base64url'));
        assert.equal(envelope.claim.boundary,visual?'visual_video':'scribe_video');
        assert.equal(envelope.claim.target_id,claim.operation_id);
        assert.equal(w.consume(envelope).consumed,true);
        const name=visual?'visual':'lecture';dispatched.set(name,(dispatched.get(name)||0)+1);
       }
       if(url.pathname.endsWith('/transcript'))return new Response('Synthetic owned transcript about routers. '.repeat(8));
       return reply({...result,operation_id:claim.operation_id,feature:claim.feature,status:'done',
        job:{...(visual?{id:claim.operation_id.replaceAll('-','')}:{}),video_id:claim.video_id,status:'completed',mode:'formatted',title:'Synthetic lecture'}});
      }
      assert.equal(url.origin,new URL(process.env.CHATBOT_API_URL).origin);
      const identity=jwt.verify(options.headers.Authorization.slice(7),rsa.publicKey,{algorithms:['RS256']});
      assert.ok([first,newParticipant.id].includes(identity.beta_participant));
      if(url.pathname.startsWith('/internal/beta/chatbot/')) return reply(quote(url.pathname.split('/')[4]));
      if(url.pathname==='/internal/individual-grant') return reply({ready:true});
      if(url.pathname.startsWith('/api/conversations/')) return reply({turns:turns.get(identity.sub)||[]});
      const owned=documents.get(identity.sub);
      if(url.pathname==='/api/documents'&&options.method!=='POST') return reply({documents:owned?[owned]:[]});
      if(url.pathname.startsWith('/api/documents/')) {
       assert.equal(url.pathname,'/api/documents/'+owned.id);
       return reply(owned);
      }
      const pay=(boundary,payload)=>{
       const permit=identity.beta_financial;
       assert.equal(permit.claim.boundary,boundary);
       assert.equal(permit.claim.target_id,options.headers['X-Request-ID']);
       assert.equal(permit.claim.participant_id,identity.beta_participant);
       assert.equal(permit.claim.payload_digest,digest(payload));
       assert.equal(w.consume(permit).consumed,true);
       dispatched.set(boundary,(dispatched.get(boundary)||0)+1);
      };
      if(url.pathname==='/api/documents') {
       const filename=url.searchParams.get('filename');
       pay('document_ingest',{filename,content_sha256:require('node:crypto').createHash('sha256').update(options.body).digest('hex')});
       const doc={id:randomUUID(),title:filename,chunks:1};documents.set(identity.sub,doc);return reply(doc);
      }
      if(url.pathname==='/api/lecture/answer') {
       const payload=JSON.parse(options.body);pay('lecture_chat',payload);
       if(payload.question==='Unknown provider result') throw new Error('synthetic timeout');
       return reply({answer:'Routers select paths.',sources:['Synthetic owned transcript']});
      }
      assert.equal(url.pathname,'/api/chat/gateway');
      const payload=JSON.parse(options.body);
      if(payload.mode==='documents') pay('document_chat',payload);
      else {assert.equal(w.consume(identity.beta_financial).consumed,true);sends++;}
      const turn={question:payload.question,answer:'Synthetic answer',sources:payload.document_ids,mode:payload.mode,created_at:new Date().toISOString()};
      turns.set(identity.sub,[...(turns.get(identity.sub)||[]),turn]);
      return reply({answer:turn.answer,sources:turn.sources,status:'answered'});
     };
     try {
      const me=await get('/api/beta/me',trialCookie);
      assert.equal(me.body.client.tools.general_chat.new_work_enabled,true);
      const remaining=client=>client.allowances.find(allowance=>allowance.feature==='general_message').remaining;
      assert.equal(remaining(me.body.client),allowancePolicy.general_message.units);
      const tools=fourTools?['general_chat','question_generator','lecture_source','oral_session','visual_source','lecture_quiz','study_prepare','study_chat','study_quiz','document_ingest','document_chat','lecture_chat']:['general_chat'];
      assert.deepEqual(Object.entries(me.body.client.tools).filter(([,value])=>value.new_work_enabled).map(([tool])=>tool).sort(),tools.sort());
      const key=randomUUID();
      const chat=(id=key,mode='general')=>request(app).post('/api/chatbot/chat').set('Cookie',trialCookie)
       .set('X-Requested-With','test').set('Idempotency-Key',id).send({question:'Explain a router',mode,session_id:'private-beta'});
      if(!fourTools)assert.equal((await chat(randomUUID(),'documents')).status,403);
      assert.equal((await chat()).body.answer,'Synthetic answer');
      assert.equal((await chat()).body.answer,'Synthetic answer');
      assert.ok((await get('/api/chatbot/history/private-beta',trialCookie)).body.messages.some(message=>message.content==='Synthetic answer'));
      assert.equal(sends,1);
      if(fourTools){
       const consumeCount=w.consumed.size;
       const write=(path,key=randomUUID())=>request(app).post(path).set('Cookie',trialCookie).set('X-Requested-With','test').set('Idempotency-Key',key);
       const quizKey=randomUUID(), quiz=()=>write('/api/question-generator/generate',quizKey)
        .field('num_mcq','1').field('num_tf','0').field('num_essay','0').attach('file',Buffer.from('Synthetic notes on routers.'),'notes.txt');
       const generated=await quiz();assert.equal(generated.status,200,JSON.stringify(generated.body));
       assert.equal((await quiz()).status,200);
       assert.equal(dispatched.get('quiz'),1);
       const lecture=await write('/api/lecture-scribe/jobs').send({youtube_url:'https://youtu.be/01234567890',language:'en',clean:true});
       assert.equal(lecture.status,200,JSON.stringify(lecture.body));
       assert.equal(dispatched.get('lecture'),1);
       assert.match((await get('/api/lecture-scribe/jobs/'+lecture.body.job_id+'/transcript',trialCookie)).text,/owned transcript/);
       const exam=await write('/api/oral-exam/sessions').send({language:'en',source:{kind:'text',title:'Routing',text:'Routers select routes across networks. '.repeat(10)}});
       assert.equal(exam.status,201,JSON.stringify(exam.body));
       const sessionId=exam.body.session.id;
       assert.equal((await write('/api/oral-exam/sessions/'+sessionId+'/start').send({})).status,200);
       const session=await require('../src/oralExam/store').get({id:owner,role:'learner'},sessionId);
       const action=()=>oral.action(session,'synthetic-exam-action',{},async()=>{
        for(const [kind,cost] of [['model',150000],['tts',1000],['stt',100000]]) await oral.transport(kind,cost,async()=>{
         assert.equal(w.consumed.size,consumeCount+3+['model','tts','stt'].indexOf(kind));
         dispatched.set(kind,(dispatched.get(kind)||0)+1);
        });
        return {ok:true};
       });
       assert.deepEqual(await action(),{ok:true});
       assert.deepEqual(await action(),{ok:true});
       assert.deepEqual([...dispatched.values()],[1,1,1,1,1]);
       const visual=await write('/api/lecture-scribe/visual/requests').send({youtube_url:'https://youtu.be/01234567891',language:'en'});
       assert.equal(visual.status,200,JSON.stringify(visual.body));
       assert.equal(dispatched.get('visual'),1);
       const asset='/api/lecture-scribe/visual/visual-notes/jobs/'+visual.body.job.id;
       assert.equal((await get(asset,trialCookie)).status,200);
       assert.equal((await get(asset,sessionCookie(newSignIn))).status,404);
       const extracted=await write('/api/oral-exam/materials/extract')
        .attach('file',Buffer.from('Routers select routes across networks. '.repeat(10)),'routing.txt');
       assert.equal(extracted.status,200,JSON.stringify(extracted.body));
       assert.match(extracted.body.material.text,/Routers select routes/);
       const quizPath='/api/lecture-scribe/jobs/'+lecture.body.job_id+'/quizzes', lectureKey=randomUUID();
       const generateLecture=()=>write(quizPath,lectureKey).send({num_mcq:1,num_tf:0,num_essay:0,language:'en'});
       const nativeQuiz=await generateLecture();
       assert.equal(nativeQuiz.status,201,JSON.stringify(nativeQuiz.body));
       assert.equal((await generateLecture()).status,201);
       assert.equal(dispatched.get('lecture_quiz'),1);
       const imported=await write('/api/lecture-study/import').send({job_id:lecture.body.job_id});
       assert.equal(imported.status,202,JSON.stringify(imported.body));
       const worker=require('../src/beta/studyWorker');
       const processStudy={stop(){},async run(context,progress,admit){
        const before=w.consumed.size;
        await admit({sequence:1,purpose:'generation'});
        assert.equal(w.consumed.size,before+1);
        if(context.kind==='chat')return {answer:'Routers select paths.',citations:['c0001'],retrieval_mode:'lexical'};
        if(context.kind==='quiz')return {questions:[{id:'q1',type:'mcq',prompt:'What selects the route?',choices:['Router','Cable','Monitor','Keyboard'],
         answer:0,explanation:'Routers select paths.',concept:'Routing',citations:['c0001'],rubric:[]}]};
        return {summary:'Routers select paths.',concepts:['Routing'],sections:[{id:'s001',title:'Routing',summary:'Routers select paths.',citations:['c0001']}],
         chunks:[{id:'c0001',text:context.lecture.transcript,section:'s001',ordinal:0,embedding:null}]};
       }};
       const workByKind=async (kind,participant=first)=>(await db.query('SELECT * FROM beta_study_work WHERE participant_id=$1 AND kind=$2',[participant,kind])).rows[0];
       await worker.execute(await workByKind('prepare'),processStudy);
       assert.equal((await workByKind('prepare')).state,'published');
       const studyPath='/api/lecture-study/lectures/'+imported.body.lecture.id;
       assert.equal((await write(studyPath+'/messages').send({question:'What is routing?'})).status,202);
       await worker.execute(await workByKind('chat'),processStudy);
       assert.equal((await workByKind('chat')).state,'published');
       const other=sessionCookie(newSignIn);
       const writeOther=(path,key=randomUUID())=>request(app).post(path).set('Cookie',other).set('X-Requested-With','test').set('Idempotency-Key',key);
       const uploadKey=randomUUID();
       const upload=()=>write('/api/chatbot/documents?filename=routers.txt',uploadKey)
        .set('Content-Type','application/octet-stream').send(Buffer.from('Synthetic personal notes about routers.'));
       const uploaded=await upload();
       assert.equal(uploaded.status,201,JSON.stringify(uploaded.body));
       assert.equal((await upload()).body.id,uploaded.body.id);
       const ownedTranscript='/api/chatbot/documents/from-lecture/'+lecture.body.job_id;
       assert.equal((await write(ownedTranscript).send({})).status,429);
       assert.equal((await writeOther(ownedTranscript).send({})).status,404);
       const askDocument=(writeBy,key=randomUUID())=>writeBy('/api/chatbot/chat',key)
        .send({question:'Explain routing in my notes',mode:'documents',document_ids:[uploaded.body.id]});
       assert.equal((await askDocument(writeOther)).status,404);
       const documentKey=randomUUID();
       for(let i=0;i<6;i++){
        const response=await askDocument(write,i===0?documentKey:randomUUID());
        assert.equal(response.status,200,JSON.stringify(response.body));
       }
       assert.equal((await askDocument(write,documentKey)).status,200);
       assert.equal((await askDocument(write)).status,429);
       const direct='/api/lecture-scribe/jobs/'+lecture.body.job_id+'/chat', directKey=randomUUID();
       const askDirect=(key,question='How are packets routed?')=>write(direct,key).send({question});
       assert.equal((await askDirect(directKey)).status,200);
       assert.equal((await askDirect(directKey)).status,200);
       for(let i=0;i<4;i++){
        const response=await askDirect(randomUUID(),'Question '+i);
        assert.equal(response.status,200,JSON.stringify(response.body));
       }
       assert.equal((await askDirect(randomUUID(),'Quota shared with Study')).body.code,'beta_quota_exhausted');
       assert.equal(dispatched.get('lecture_chat'),5);
       assert.equal(dispatched.get('document_chat'),6);
       assert.equal(dispatched.get('document_ingest'),1);
       assert.equal((await write(studyPath+'/quizzes').send({mcq:1,tf:0,essay:0})).status,429);
       const otherLecture=await writeOther('/api/lecture-scribe/jobs').send({youtube_url:'https://youtu.be/01234567892',language:'en',clean:true});
       assert.equal(otherLecture.status,200);
       const importer=()=>writeOther('/api/chatbot/documents/from-lecture/'+otherLecture.body.job_id,uploadKey).send({});
       const importedDoc=await importer();
       assert.equal(importedDoc.status,201,JSON.stringify(importedDoc.body));
       assert.equal((await importer()).body.id,importedDoc.body.id);
       assert.equal(dispatched.get('document_ingest'),2);
       const otherStudy=await writeOther('/api/lecture-study/import').send({job_id:otherLecture.body.job_id});
       assert.equal(otherStudy.status,202);
       await worker.execute(await workByKind('prepare',newParticipant.id),processStudy);
       const generatedStudy=await writeOther('/api/lecture-study/lectures/'+otherStudy.body.lecture.id+'/quizzes').send({mcq:1,tf:0,essay:0});
       assert.equal(generatedStudy.status,202);
       await worker.execute(await workByKind('quiz',newParticipant.id),processStudy);
       const studyQuiz=await workByKind('quiz',newParticipant.id);
       assert.equal(studyQuiz.state,'published');
       assert.equal((await writeOther('/api/lecture-study/quizzes/'+studyQuiz.id+'/attempts').send({answers:{q1:0}})).status,200);
       assert.equal((await writeOther('/api/lecture-scribe/jobs/'+otherLecture.body.job_id+'/quizzes')
        .send({num_mcq:1,num_tf:0,num_essay:0,language:'en'})).status,429);
       const lostKey=randomUUID();
       const lost=()=>writeOther('/api/lecture-scribe/jobs/'+otherLecture.body.job_id+'/chat',lostKey).send({question:'Unknown provider result'});
       assert.equal((await lost()).status,202);
       assert.ok([202,403].includes((await lost()).status));
       assert.equal(dispatched.get('lecture_chat'),6);
      }
      assert.equal(remaining((await get('/api/beta/me',trialCookie)).body.client),allowancePolicy.general_message.units-1);
      await db.query("UPDATE beta_allowances SET committed_units=base_units WHERE participant_id=$1 AND feature='general_message'",[first]);
      assert.equal((await chat(randomUUID())).body.code,'beta_quota_exhausted');
      assert.equal(sends,1);
      await db.query("UPDATE beta_allowances SET committed_units=1 WHERE participant_id=$1 AND feature='general_message'",[first]);
      await db.query('UPDATE beta_spend_fund SET paused=true');
      assert.equal((await get('/api/beta/me',trialCookie)).body.client.tools.general_chat.new_work_enabled,false);
      assert.notEqual((await chat(randomUUID())).status,200);
      assert.equal(sends,1);
      await db.query('UPDATE beta_spend_fund SET paused=false');
      await db.query("UPDATE beta_participants SET activated_at=now()-interval '8 days',expires_at=now()-interval '1 day' WHERE id=$1",[first]);
      assert.equal((await get('/api/beta/me',trialCookie)).body.client.expired,true);
      // Exercise expiry separately from the burst window advanced above.
      await require('../src/middleware/limits').aiLimiter[0].resetKey('user:'+owner);
      assert.equal((await chat(randomUUID())).body.code,'beta_trial_expired');
      assert.equal(sends,1);
      delete process.env.PRIVATE_BETA_ACCOUNT_TRIAL_ENABLED;
      assert.equal((await get('/api/auth/me',trialCookie)).status,401);
      process.env.PRIVATE_BETA_ACCOUNT_TRIAL_ENABLED='true';
     } finally {
      global.fetch=witnessFetch;
     }
    } finally {
     w.close();w=legacy;
    }
   });
   if (!accountTrial) await t.test('expired approval, refusal, pause, wrong epoch and missing profile fail closed',async()=>{
    const approval=w.policy.activation;w.policy.activation={...approval,authorized:false};await assert.rejects(activate());w.policy.activation=approval;
    process.env.BETA_SPEND_EPOCH=randomUUID();await assert.rejects(activate());process.env.BETA_SPEND_EPOCH=epoch;
    await db.query('UPDATE beta_spend_fund SET paused=true');await assert.rejects(activate());await db.query('UPDATE beta_spend_fund SET paused=false');
    w.policy.activation={...approval,expires_at:new Date(0).toISOString()};await assert.rejects(activate());w.policy.activation=approval;
    const url=process.env.CHATBOT_API_URL;process.env.CHATBOT_API_URL='https://changed.synthetic.invalid';await assert.rejects(activate());if(url===undefined)delete process.env.CHATBOT_API_URL;else process.env.CHATBOT_API_URL=url;
    await db.query('UPDATE beta_spend_fund SET ceiling=50000000');await assert.rejects(activate());await db.query('UPDATE beta_spend_fund SET ceiling=1600000');
    process.env.PRIVATE_BETA_ORAL_ENABLED='true';await assert.rejects(activate());delete process.env.PRIVATE_BETA_ORAL_ENABLED;
   });
   if (!accountTrial) await t.test('lost acknowledgement rolls back, replay cannot authorize a fresh challenge, restart retains audit',async()=>{
    const prior=await activate();witness.request=async()=>prior;await assert.rejects(activate());witness.request=original;
    global.fetch=async()=>{throw new Error('mock witness outage');};await assert.rejects(activate());
    const count=w.activationNonces.size;w.close();w=new Witness(config);assert.equal(w.activationNonces.size,count);
   });
   if (!accountTrial) await t.test('five concurrent verified Google fixtures activate atomically; replay and a sixth learner are refused',async()=>{
    process.env.PRIVATE_BETA_APPLICATIONS_ENABLED='true';
    global.fetch=async(_url,options)=>new Response(JSON.stringify(w.grant(JSON.parse(options.body))));
    const invitations=require('../src/beta/invitations');
    const make=async n=>{
     const application=randomUUID(),invitation=randomUUID(),flow=digest(randomUUID()),email=`pilot${n}@synthetic.invalid`;
     await db.query("INSERT INTO beta_applications(id,campaign_id,name,email,education_level,intended_use,lang,status) VALUES($1,$2,'Synthetic learner',$3,'university','Synthetic test only','en','approved')",[application,campaign,email]);
     await db.query('INSERT INTO beta_invitations(id,application_id,token_hash) VALUES($1,$2,$3)',[invitation,application,digest(randomUUID())]);
     await db.query("INSERT INTO oauth_flows(id_hash,state_hash,intent,stage,code_verifier,nonce,beta_invitation_id,expires_at) VALUES($1,$1,'signup','done','synthetic','synthetic',$2,clock_timestamp()+interval '10 minutes')",[flow,invitation]);
     return ()=>invitations.activate(invitation,{subject:'synthetic-google-'+n,email,emailVerified:true,name:'Synthetic'},flow);
    };
    const calls=[];for(let n=0;n<5;n++)calls.push(await make(n));
    const results=await Promise.allSettled([...calls,calls[0]].map(call=>call()));
    assert.equal(results.filter(r=>r.status==='fulfilled').length,5,results.filter(r=>r.status==='rejected').map(r=>r.reason.code||r.reason.message).join(', '));
    assert.equal(results.filter(r=>r.status==='rejected').length,1);
    await assert.rejects((await make(6))());
    const rows=(await db.query("SELECT a.base_units,extract(epoch FROM p.expires_at-p.activated_at)::int AS seconds FROM beta_participants p JOIN beta_allowances a ON a.participant_id=p.id WHERE a.feature='general_message'")).rows;
    assert.equal(rows.length,5);assert.ok(rows.every(r=>r.base_units===15&&r.seconds===604800));
   });
  }finally{global.fetch=originalFetch;}
 }finally{w?.close();witness.request=original;for(const k of Object.keys(process.env))if(!(k in saved))delete process.env[k];Object.assign(process.env,saved);await database.close();fs.rmSync(dir,{recursive:true,force:true});}
});
after(()=>db.pool.end());
