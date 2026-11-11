require('./helpers/serviceKeys');
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {generateKeyPairSync,sign,randomUUID}=require('node:crypto');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const db=require('../src/db');
const {openBetaDatabase}=require('./helpers/betaDatabase');
const {Witness,digest}=require('../../financial-witness/index.cjs');
const spend=require('../src/beta/spend');
const profile=require('../src/beta/spend/chatbotProfile');
const witness=require('../src/beta/spend/witness');
const {manifest}=require('../src/beta/spend/contracts');
for(const real of process.env.BETA_TEST_PG_ONLY==='true'?[true]:[false,...(process.env.BETA_TEST_PG_PORT?[true]:[])])test('activation evidence '+(real?'PostgreSQL':'PGlite'),async t=>{
 const saved={...process.env},original=witness.request,database=await openBetaDatabase(real,{spendFixtures:false});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pilot-activation-'));
 let w;
 try{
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
   await t.test('restricted runtime verifies signed independent approval without fund UPDATE privilege',async()=>{
    assert.equal((await activate()).activation_authorized,true);
    assert.throws(()=>w.grant(lastInput),/activation_binding/);
    assert.equal(w.sequence,0);
   });
   await t.test('expired approval, refusal, pause, wrong epoch and missing profile fail closed',async()=>{
    const approval=w.policy.activation;w.policy.activation={...approval,authorized:false};await assert.rejects(activate());w.policy.activation=approval;
    process.env.BETA_SPEND_EPOCH=randomUUID();await assert.rejects(activate());process.env.BETA_SPEND_EPOCH=epoch;
    await db.query('UPDATE beta_spend_fund SET paused=true');await assert.rejects(activate());await db.query('UPDATE beta_spend_fund SET paused=false');
    w.policy.activation={...approval,expires_at:new Date(0).toISOString()};await assert.rejects(activate());w.policy.activation=approval;
    const url=process.env.CHATBOT_API_URL;process.env.CHATBOT_API_URL='https://changed.synthetic.invalid';await assert.rejects(activate());if(url===undefined)delete process.env.CHATBOT_API_URL;else process.env.CHATBOT_API_URL=url;
    await db.query('UPDATE beta_spend_fund SET ceiling=50000000');await assert.rejects(activate());await db.query('UPDATE beta_spend_fund SET ceiling=1600000');
    process.env.PRIVATE_BETA_ORAL_ENABLED='true';await assert.rejects(activate());delete process.env.PRIVATE_BETA_ORAL_ENABLED;
   });
   await t.test('lost acknowledgement rolls back, replay cannot authorize a fresh challenge, restart retains audit',async()=>{
    const prior=await activate();witness.request=async()=>prior;await assert.rejects(activate());witness.request=original;
    global.fetch=async()=>{throw new Error('mock witness outage');};await assert.rejects(activate());
    const count=w.activationNonces.size;w.close();w=new Witness(config);assert.equal(w.activationNonces.size,count);
   });
   await t.test('five concurrent verified Google fixtures activate atomically; replay and a sixth learner are refused',async()=>{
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
    assert.equal(results.filter(r=>r.status==='fulfilled').length,5);
    assert.equal(results.filter(r=>r.status==='rejected').length,1);
    await assert.rejects((await make(6))());
    const rows=(await db.query("SELECT a.base_units,extract(epoch FROM p.expires_at-p.activated_at)::int AS seconds FROM beta_participants p JOIN beta_allowances a ON a.participant_id=p.id WHERE a.feature='general_message'")).rows;
    assert.equal(rows.length,5);assert.ok(rows.every(r=>r.base_units===15&&r.seconds===604800));
   });
  }finally{global.fetch=originalFetch;}
 }finally{w?.close();witness.request=original;for(const k of Object.keys(process.env))if(!(k in saved))delete process.env[k];Object.assign(process.env,saved);await database.close();fs.rmSync(dir,{recursive:true,force:true});}
});
after(()=>db.pool.end());
