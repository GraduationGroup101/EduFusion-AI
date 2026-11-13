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
const {createSession}=require('../src/lib/session');
const {setGoogleClientFactory}=require('../src/lib/googleOAuth');
process.env.NODE_ENV='test';
process.env.CHATBOT_API_URL='https://chatbot.synthetic.invalid';
const app=require('../src/app');
for(const real of process.env.BETA_TEST_PG_ONLY==='true'?[true]:[false,...(process.env.BETA_TEST_PG_PORT?[true]:[])])
for(const accountTrial of [false,true])test((accountTrial?'Account trial':'Invitation')+' activation evidence '+(real?'PostgreSQL':'PGlite'),async t=>{
 const saved={...process.env},original=witness.request,database=await openBetaDatabase(real,{spendFixtures:false});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pilot-activation-'));
 let w;
 try{
  const rsa=generateKeyPairSync('rsa',{modulusLength:2048});
  const rsaFile=path.join(dir,'chatbot.pem');fs.writeFileSync(rsaFile,rsa.privateKey.export({type:'pkcs8',format:'pem'}));
  Object.assign(process.env,{CHATBOT_SIGNING_KEY_FILE:rsaFile,CHATBOT_IDENTITY_MODE:'rs256',CHATBOT_JWT_ISSUER:'https://issuer.synthetic.invalid'});
  await assert.rejects(spend.assertActivation(),{code:'beta_spend_external_guarantee_unverified'});
  for(const k of ['PRIVATE_BETA_ENABLED','PRIVATE_BETA_CHATBOT_PILOT_ONLY','PRIVATE_BETA_SPEND_ENABLED','PRIVATE_BETA_AI_ENABLED','PRIVATE_BETA_CHATBOT_ENABLED','PRIVATE_BETA_CLIENT_ENABLED','PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED','PRIVATE_BETA_SPEND_LAUNCH_APPROVED'])process.env[k]='true';
  const epoch=(await db.query('SELECT epoch FROM beta_spend_fund')).rows[0].epoch;process.env.BETA_SPEND_EPOCH=epoch;
  const campaign=randomUUID();
  await db.query("INSERT INTO beta_campaigns(id,name,capacity,activation_open,invite_required,work_enabled) VALUES($1,'SYNTHETIC ONLY',5,true,true,true)",[campaign]);
  const admin=(await db.query("INSERT INTO app_users(username,password_hash,role) VALUES('synthetic-approver','!','admin') RETURNING id")).rows[0].id;
  const pricing={chatbot:profile.transport},id=digest(pricing),evidence={synthetic:true};
  await db.query("INSERT INTO beta_spend_profiles(id,boundary,manifest,amount,provider,provider_ceiling,feature_ceiling,profile,evidence,expires_at,actor_id) VALUES($1,'general_chat',$2,$3,'openrouter',1600000,1600000,$4,$5,clock_timestamp()+interval '1 hour',$6)",[id,manifest('general_chat'),profile.amount,JSON.stringify(pricing),JSON.stringify(evidence),admin]);
  await db.query('UPDATE beta_spend_fund SET paused=false,ceiling=1600000,participant_ceiling=320000');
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
  global.fetch=async(_url,options)=>{lastInput=JSON.parse(options.body);return new Response(JSON.stringify(w.grant(lastInput)));};
  const activate=()=>db.transaction(async c=>{await c.query('SET LOCAL ROLE edufusion_backend_runtime');return spend.assertActivation(c,campaign);});
  try{
   if (!accountTrial) await t.test('restricted runtime verifies signed independent approval without fund UPDATE privilege',async()=>{
    assert.equal((await activate()).activation_authorized,true);
    assert.throws(()=>w.grant(lastInput),/activation_binding/);
    assert.equal(w.sequence,0);
   });
   if (accountTrial) await t.test('existing account enrollment requires a separately signed admission policy',async()=>{
    Object.assign(process.env,{PRIVATE_BETA_APPLICATIONS_ENABLED:'true',PRIVATE_BETA_ACCOUNT_ONBOARDING_ENABLED:'true',
      PRIVATE_BETA_ACCOUNT_TRIAL_ENABLED:'true',PRIVATE_BETA_ACCOUNT_TRIAL_CAMPAIGN_ID:campaign,
      GOOGLE_CLIENT_ID:'synthetic.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'synthetic-only'});
    await db.query('UPDATE beta_campaigns SET activation_open=false,invite_required=false,approvals_open=true WHERE id=$1',[campaign]);
    const application=randomUUID(), email='account-trial@synthetic.invalid', subject='account-trial-synthetic';
    const owner=(await db.query("SELECT edufusion_register_early_access_learner('Synthetic',$1,'university') AS id",[email])).rows[0].id;
    await db.query("INSERT INTO auth_identities(provider,provider_subject,email,email_verified,app_user_id) VALUES('google',$1,$2,true,$3)",[subject,email,owner]);
    await db.query(`INSERT INTO beta_applications(id,campaign_id,name,email,education_level,intended_use,lang,status,decision_reserved,onboarding_authorized_by,account_user_id)
      VALUES($1,$2,'Synthetic',$3,'university','Synthetic test only','en','active',true,$4,$5)`,[application,campaign,email,admin,owner]);
    const trial=require('../src/beta/earlyAccessTrial');
    const enroll=()=>trial.enroll(admin,application,'Synthetic account trial authorization');
    assert.equal((await request(app).get('/api/beta/campaign')).body.activation_available,undefined);
    await assert.rejects(enroll(),{code:'ea_trial_financial_hold'});
    assert.equal(await trial.participantFor(owner),null);
    const legacy=w;
    const claim={...policy,activation:{...policy.activation,admission:'account_trial'}};
    const trialDir=path.join(dir,'account-trial');fs.mkdirSync(trialDir);
    w=new Witness({...config,directory:trialDir,initialize:true,policy:{claim,
      signature:sign(null,Buffer.from(digest(claim)),approver.privateKey).toString('base64url')}});
    try {
     await db.query('UPDATE beta_spend_fund SET paused=true');
     await assert.rejects(enroll(),{code:'ea_trial_financial_hold'});
     await db.query('UPDATE beta_spend_fund SET paused=false');
     const [first,second]=await Promise.all([enroll(),enroll()]);
     assert.equal(first,second);
     assert.equal((await trial.participantFor(owner)).id,first);
     assert.deepEqual((await db.query('SELECT feature,base_units FROM beta_allowances WHERE participant_id=$1',[first])).rows,
       [{feature:'general_message',base_units:15}]);
     assert.equal((await db.query("SELECT count(*)::int n FROM beta_review_events WHERE application_id=$1 AND action='activate_account_trial'",[application])).rows[0].n,1);
     assert.equal((await db.query('SELECT count(*)::int n FROM beta_spend_reservations')).rows[0].n,0);
     assert.deepEqual((await db.query('SELECT early_access_only,is_active FROM app_users WHERE id=$1',[owner])).rows[0],
       {early_access_only:true,is_active:false});
     const cookie=(role,scope,id=owner)=>{
      let result;
      return createSession({headers:{},get:()=>null},{cookie(name,value){result=name+'='+value;}},
       {role,id,early_access_only:scope==='early_access',is_active:scope!=='early_access'},
       {scope,authMethod:scope?'google':'password'}).then(()=>result);
     };
     const scoped=await cookie('learner','early_access');
     const adminCookie=await cookie('admin',undefined,admin);
     const route='/api/admin/beta/applications/'+application+'/enroll-account-trial';
     assert.equal((await request(app).post(route).set('Cookie',adminCookie).send({reason:'Missing CSRF header'})).status,403);
     assert.equal((await request(app).post(route).set('Cookie',scoped).set('X-Requested-With','test').send({reason:'Wrong session'})).status,401);
     const get=(path,cookie)=>request(app).get(path).set('Cookie',cookie);
     assert.equal((await get('/api/auth/me',scoped)).status,401);
     assert.equal((await get('/api/beta/onboarding/account',scoped)).body.account.trial_enrolled,true);
     let google;
     setGoogleClientFactory(()=>({getToken:async()=>({tokens:{id_token:'synthetic'}}),verifyIdToken:async()=>({getPayload:()=>google})}));
     const login=async emailClaim=>{
      const start=await request(app).post('/api/auth/google/start').set('X-Requested-With','test').send({intent:'login'});
      assert.equal(start.status,200);
      const url=new URL(start.body.url);
      google={sub:subject,email:emailClaim,email_verified:true,nonce:url.searchParams.get('nonce')};
      return request(app).get('/api/auth/google/callback').set('Cookie',start.headers['set-cookie'][0].split(';')[0])
       .query({code:'synthetic',state:url.searchParams.get('state')});
     };
     assert.match((await login('different@synthetic.invalid')).headers.location,/ea_email_mismatch/);
     const signedIn=await login(email);
     assert.equal(signedIn.headers.location,'/dashboard/beta');
     const trialCookie=signedIn.headers['set-cookie'].find(value=>value.startsWith('ef_session=')).split(';')[0];
     assert.deepEqual((await get('/api/auth/me',trialCookie)).body.beta_participant,{id:first,account_trial:true});
     for(const target of ['/api/admin/beta/campaigns','/api/chatbot/documents','/api/auth/sessions','/api/student/prediction']) {
      assert.equal((await get(target,trialCookie)).status,403,target);
     }
     for(const target of ['/api/question-generator/generate','/api/lecture-scribe/jobs','/api/oral-exam/sessions']) {
      assert.equal((await request(app).post(target).set('Cookie',trialCookie).set('X-Requested-With','test').send({})).status,403,target);
     }
     await assert.rejects(require('../src/oralExam/realtime').authenticate({headers:{cookie:trialCookie}}),{code:'beta_launch_pending'});
     // Use real provider identity signing, witness grant/consume and SQL ledger.
     // Only transport is synthetic. A missed route cannot make a real request.
     let sends=0, turn;
     const reply=(value)=>new Response(JSON.stringify(value));
     global.fetch=async(input,options)=>{
      const url=new URL(input);
      if(url.origin==='https://synthetic.invalid') return reply(w.grant(JSON.parse(options.body)));
      assert.equal(url.origin,new URL(process.env.CHATBOT_API_URL).origin);
      const identity=jwt.verify(options.headers.Authorization.slice(7),rsa.publicKey,{algorithms:['RS256']});
      assert.equal(identity.beta_participant,first);
      if(url.pathname==='/internal/individual-grant') return reply({ready:true});
      if(url.pathname.startsWith('/api/conversations/')) return reply({turns:turn?[turn]:[]});
      assert.equal(url.pathname,'/api/chat/gateway');
      const payload=JSON.parse(options.body);
      assert.equal(payload.mode,'general');
      assert.equal(w.consume(identity.beta_financial).consumed,true);
      sends++;
      turn={question:payload.question,answer:'Synthetic answer',sources:[],mode:'general',created_at:new Date().toISOString()};
      return reply({answer:turn.answer,sources:[],status:'answered'});
     };
     try {
      const me=await get('/api/beta/me',trialCookie);
      assert.equal(me.body.client.tools.general_chat.new_work_enabled,true);
      assert.equal(me.body.client.allowances[0].remaining,15);
      const key=randomUUID();
      const chat=(id=key,mode='general')=>request(app).post('/api/chatbot/chat').set('Cookie',trialCookie)
       .set('X-Requested-With','test').set('Idempotency-Key',id).send({question:'Explain a router',mode,session_id:'private-beta'});
      assert.equal((await chat(randomUUID(),'documents')).status,403);
      assert.equal((await chat()).body.answer,'Synthetic answer');
      assert.equal((await chat()).body.answer,'Synthetic answer');
      assert.ok((await get('/api/chatbot/history/private-beta',trialCookie)).body.messages.some(message=>message.content==='Synthetic answer'));
      assert.equal(sends,1);
      assert.equal((await get('/api/beta/me',trialCookie)).body.client.allowances[0].remaining,14);
      await db.query('UPDATE beta_spend_fund SET paused=true');
      assert.equal((await get('/api/beta/me',trialCookie)).body.client.tools.general_chat.new_work_enabled,false);
      assert.notEqual((await chat(randomUUID())).status,200);
      assert.equal(sends,1);
      await db.query('UPDATE beta_spend_fund SET paused=false');
      delete process.env.PRIVATE_BETA_ACCOUNT_TRIAL_ENABLED;
      assert.equal((await get('/api/auth/me',trialCookie)).status,401);
      process.env.PRIVATE_BETA_ACCOUNT_TRIAL_ENABLED='true';
     } finally {
      global.fetch=async(_url,options)=>new Response(JSON.stringify(w.grant(JSON.parse(options.body))));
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
