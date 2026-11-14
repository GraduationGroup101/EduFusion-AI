const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {generateKeyPairSync,sign,randomUUID}=require('node:crypto');
const {Witness,digest}=require('../../financial-witness/index.cjs');
const profile=require('../src/beta/spend/chatbotProfile');
function fixture(limits={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'separate-witness-'));
  const signer=generateKeyPairSync('ed25519'),approver=generateKeyPairSync('ed25519');
  const pricing={chatbot:profile.transport};
  const p={v:1,kid:'test-only',epoch:randomUUID(),campaign_id:randomUUID(),profile_id:digest(pricing),manifest:'a'.repeat(64),
    approval_evidence_digest:'b'.repeat(64),boundary:'general_chat',amount:profile.amount,
    participant_limit:5,participant_ceiling:profile.participantCeiling,ceiling:profile.campaignCeiling,
    expires_at:new Date(Date.now()+60000).toISOString(),bounds_reference:'SYNTHETIC mock only',provider_controls_reference:'SYNTHETIC mock only',
    transport:profile.transport,credential_sha256:'c'.repeat(64),...limits};
  const config={directory:dir,signingKey:signer.privateKey.export({type:'pkcs8',format:'pem'}),
    approvalKey:approver.publicKey.export({type:'spki',format:'pem'}),
    policy:{claim:p,signature:sign(null,Buffer.from(digest(p)),approver.privateKey).toString('base64url')}};
  const w=new Witness({...config,initialize:true});
  const reserve=(participant='participant-a',overrides={})=>({v:1,command:'reserve',sequence:w.sequence,previous_head:w.head,epoch:p.epoch,
    reservation_id:randomUUID(),target_id:randomUUID(),target_kind:'operation',participant_id:participant,campaign_id:p.campaign_id,
    boundary:'general_chat',profile_id:p.profile_id,manifest:p.manifest,pricing,approval_evidence_digest:p.approval_evidence_digest,
    pilot_ceiling:p.ceiling,participant_ceiling:p.participant_ceiling,cohort_limit:5,amount:profile.amount,...overrides});
  return {w,p,config,reserve,approve:claim=>({claim,signature:sign(null,Buffer.from(digest(claim)),approver.privateKey).toString('base64url')}),close:()=>{w.close();fs.rmSync(dir,{recursive:true,force:true});}};
}

test('signed tariff renewal preserves liabilities, sequence and replay fences across restart',()=>{
 const f=fixture();try{
  f.w.grant(f.reserve());const head=f.w.head;
  const next={...f.p,profile_id:'e'.repeat(64),approval_evidence_digest:'f'.repeat(64),supersedes:digest(f.p),expires_at:new Date(Date.now()+120000).toISOString()};
  assert.throws(()=>f.w.renew(f.approve({...next,ceiling:50000000})),/renewal_binding/);
  f.w.renew(f.approve(next));assert.equal(f.w.head,head);assert.equal(f.w.reservations.size,1);
  assert.throws(()=>f.w.renew(f.approve(next)),/renewal_binding/);
  f.w.close();const resumed=new Witness(f.config);
  try{assert.equal(resumed.policy.profile_id,next.profile_id);assert.equal(resumed.sequence,1);assert.equal(resumed.reservations.size,1);}finally{resumed.close();}
 }finally{f.close();}
});
test('witness independently authorizes 75 bounded operations, single-use producer permits and restart replay',()=>{
  const f=fixture();try{
    for(let i=0;i<75;i++) {
      const r=f.reserve('participant-'+Math.floor(i/15));f.w.grant(r);
      const input={v:1,command:'spend',sequence:f.w.sequence,previous_head:f.w.head,epoch:f.p.epoch,
        reservation_id:r.reservation_id,target_id:r.target_id,profile_id:f.p.profile_id,call_id:randomUUID(),call_key:'dispatch',call_kind:'dispatch',
        amount:0,context:{subject:'d'.repeat(64),payload_digest:'e'.repeat(64)}};
      if(i===14)assert.throws(()=>f.w.grant(f.reserve('participant-0')),/participant_limit/);
      const permit=f.w.grant(input);assert.equal(f.w.consume(permit).consumed,true);
      assert.throws(()=>f.w.consume(permit),/permit_unavailable/);
    }
    assert.equal(f.w.sequence,150);assert.equal(f.w.consumed.size,75);
    assert.throws(()=>f.w.grant(f.reserve('participant-0')),/campaign_limit/);
    assert.throws(()=>f.w.grant(f.reserve('participant-5')),/cohort_limit|campaign_limit/);
    assert.throws(()=>new Witness(f.config),/EEXIST/);
    const head=f.w.head;f.w.close();const restarted=new Witness(f.config);
    try {assert.equal(restarted.head,head);assert.equal(restarted.consumed.size,75);
      assert.throws(()=>restarted.grant(f.reserve('participant-0',{sequence:0,previous_head:'0'.repeat(64)})),/restore_or_sequence_hold/);
    }finally{restarted.close();}
  }finally{f.close();}
});
test('witness never trusts larger application ceilings, unknown profiles, insufficient approvals or corrupted logs',()=>{
  const f=fixture({ceiling:profile.amount});try{
    assert.throws(()=>f.w.grant(f.reserve('a',{amount:profile.amount+1})),/reserve_binding/);
    assert.throws(()=>f.w.grant(f.reserve('a',{profile_id:'f'.repeat(64)})),/profile_binding/);
    assert.throws(()=>f.w.grant(f.reserve('a',{boundary:'oral_session'})),/reserve_binding/);
    assert.throws(()=>f.w.grant(f.reserve('a',{pilot_ceiling:50000000})),/reserve_binding/);
    f.w.grant(f.reserve());assert.throws(()=>f.w.grant(f.reserve('b')),/campaign_limit/);
    f.w.close();fs.appendFileSync(f.config.directory+'/journal.jsonl','partial');
    assert.throws(()=>new Witness(f.config),/journal_torn/);
  }finally{f.close();}
});

test('four-tool policy binds each producer, shares provider caps and limits Oral meter delegation',()=>{
 const pricing=Object.fromEntries(['question_generator','scribe_video','oral_session'].map(boundary=>[boundary,{
  boundary,producer_revision:'f'.repeat(40),...(boundary==='oral_session'?{meters:{model:70,tts:20,stt:10}}:{})}]));
 const profiles=Object.fromEntries(Object.entries(pricing).map(([name,p])=>[name,{
  profile_id:digest(p),manifest:'a'.repeat(64),approval_evidence_digest:'b'.repeat(64),producer_revision:p.producer_revision,
  amount:100,feature_ceiling:1000,allocations:[{provider:name==='oral_session'?'voice':'shared',amount:100,ceiling:200}],
  ...(p.meters?{meters:p.meters}:{})}]));
 const f=fixture({learner_profiles:profiles,learner_chat_allocations:[{provider:'chat',amount:profile.amount,ceiling:100000}],
  activation:{admission:'account_trial',authorized:true,expires_at:new Date(Date.now()+30000).toISOString(),
   external_evidence_sha256:'a'.repeat(64),operator_acceptance_sha256:'b'.repeat(64),external_maximum_micro_usd:1600000}});
 try{
  const reserve=(name,overrides={})=>f.reserve('learner',{boundary:name,profile_id:profiles[name].profile_id,pricing:pricing[name],
   amount:100,admission:'account_trial',...overrides});
  assert.throws(()=>f.w.grant(reserve('question_generator',{pricing:{...pricing.question_generator,producer_revision:'e'.repeat(40)}})),/reserve_binding/);
  const quiz=reserve('question_generator');f.w.grant(quiz);
  f.w.grant(reserve('scribe_video'));
  assert.throws(()=>f.w.grant(reserve('question_generator')),/provider_limit/);
  const exam=reserve('oral_session');f.w.grant(exam);
  const child=(kind,amount,key)=>({v:1,command:'spend',epoch:f.p.epoch,sequence:f.w.sequence,previous_head:f.w.head,
   reservation_id:exam.reservation_id,target_id:exam.target_id,profile_id:exam.profile_id,call_id:randomUUID(),
   call_key:key.repeat(64),call_kind:kind,amount,admission:'account_trial'});
  assert.throws(()=>f.w.grant(child('model',69,'a')),/meter_binding/);
  const grant=f.w.grant(child('model',70,'a'));assert.equal(f.w.consume(grant).consumed,true);
  assert.throws(()=>f.w.consume(grant),/permit_unavailable/);
  assert.throws(()=>f.w.grant(child('model',70,'a')),/spend_binding/);
  assert.throws(()=>f.w.grant(child('model',70,'b')),/meter_binding/);
  f.w.grant(child('tts',20,'c'));f.w.grant(child('stt',10,'d'));
  assert.throws(()=>f.w.grant(child('stt',10,'e')),/meter_binding/);
  const next={...f.p,supersedes:digest(f.p),expires_at:new Date(Date.now()+120000).toISOString(),
   learner_profiles:{...profiles,oral_session:{...profiles.oral_session,profile_id:'e'.repeat(64),approval_evidence_digest:'d'.repeat(64)}}};
  assert.throws(()=>f.w.renew(f.approve({...next,learner_profiles:{...next.learner_profiles,
   oral_session:{...next.learner_profiles.oral_session,amount:101}}})),/learner_policy_invalid/);
  const pricingForLecture={boundary:'lecture_chat',producer_revision:'f'.repeat(40),storage_sha256:'a'.repeat(64),
   storage_evidence_sha256:'b'.repeat(64),costs:{chatbot_generation:21101,chatbot_storage:0}};
  const lecture={profile_id:digest(pricingForLecture),manifest:'a'.repeat(64),approval_evidence_digest:'b'.repeat(64),
   producer_revision:'f'.repeat(40),amount:21101,feature_ceiling:500000,
   allocations:[{provider:'openrouter',amount:21101,ceiling:500000},{provider:'chatbot_storage',amount:0,ceiling:500000}]};
  const expanded={...next,learner_profiles:{...next.learner_profiles,lecture_chat:lecture}};
  assert.throws(()=>f.w.renew(f.approve({...expanded,learner_profiles:{...expanded.learner_profiles,
   visual_video:{...lecture,profile_id:'7'.repeat(64)}}})),/learner_policy_invalid/);
  f.w.renew(f.approve(expanded));
  assert.equal(f.w.reservations.size,3);
  assert.throws(()=>f.w.grant(child('tts',20,'f')),/profile_binding/);
  f.w.grant(f.reserve('learner',{boundary:'lecture_chat',profile_id:lecture.profile_id,pricing:pricingForLecture,
   amount:lecture.amount,admission:'account_trial'}));
  f.w.close();
  const restored=new Witness(f.config);
  try {
   assert.equal(restored.policy.learner_profiles.lecture_chat.profile_id,lecture.profile_id);
   assert.equal(restored.reservations.size,4);
   const removal={...next,supersedes:digest(expanded),expires_at:new Date(Date.now()+180000).toISOString()};
   assert.throws(()=>restored.renew(f.approve(removal)),/learner_policy_invalid/);
  } finally { restored.close(); }
 }finally{f.close();}
});

test('signed account-trial risk acceptance replaces only the external maximum attestation',()=>{
 const pricing=Object.fromEntries(['question_generator','scribe_video','oral_session'].map(boundary=>[boundary,{
  boundary,producer_revision:'f'.repeat(40),...(boundary==='oral_session'?{meters:{model:70,tts:20,stt:10}}:{})}]));
 const profiles=Object.fromEntries(Object.entries(pricing).map(([boundary,price])=>[boundary,{
  profile_id:digest(price),manifest:'a'.repeat(64),approval_evidence_digest:'b'.repeat(64),
  producer_revision:price.producer_revision,amount:100,feature_ceiling:1000,
  allocations:[{provider:'synthetic',amount:100,ceiling:200}],...(price.meters?{meters:price.meters}:{})}]));
 const activation={admission:'account_trial',authorized:true,expires_at:new Date(Date.now()+30000).toISOString(),
  external_evidence_sha256:'a'.repeat(64),operator_acceptance_sha256:'b'.repeat(64),billing_risk:'owner_accepted_residual_risk'};
 const f=fixture({ceiling:50000000,participant_ceiling:5000000,learner_profiles:profiles,
  learner_chat_allocations:[{provider:'chat',amount:profile.amount,ceiling:50000000}],activation});
 const open=overrides=>new Witness({...f.config,policy:f.approve({...f.p,activation:{...activation,...overrides}}),initialize:false});
 try{
  const input={v:1,command:'activation',nonce:randomUUID(),epoch:f.p.epoch,sequence:0,previous_head:'0'.repeat(64),
   campaign_id:f.p.campaign_id,profile_id:f.p.profile_id,manifest:f.p.manifest,
   approval_evidence_digest:f.p.approval_evidence_digest,cohort_limit:5,pilot_ceiling:50000000,participant_ceiling:5000000,
   admission:'account_trial',enrollment_digest:'e'.repeat(64),profiles:require('../../financial-witness/learner-policy.cjs').bindings(f.p)};
  assert.throws(()=>f.w.grant({...input,participant_ceiling:5000001}),/activation_binding/);
  assert.throws(()=>f.w.grant({...input,cohort_limit:6}),/activation_binding/);
  assert.equal(f.w.grant(input).claim.billing_risk,activation.billing_risk);
  assert.throws(()=>f.w.grant(input),/activation_binding/);
  const next={...f.p,supersedes:digest(f.p),expires_at:new Date(Date.now()+120000).toISOString()};
  for(const overrides of [{billing_risk:undefined},{external_maximum_micro_usd:50000000},
   {external_evidence_sha256:''},{operator_acceptance_sha256:''},{authorized:false},{expires_at:new Date(0).toISOString()}]) {
   const candidate=f.approve({...next,activation:{...activation,...overrides}});
   const dir=fs.mkdtempSync(path.join(os.tmpdir(),'invalid-billing-acceptance-'));
   let w;
   try {
    w=new Witness({...f.config,directory:dir,policy:candidate,initialize:true});
    assert.throws(()=>w.grant({...input,nonce:randomUUID()}),/activation_approval_required/);
    assert.throws(()=>w.grant(f.reserve('learner',{admission:'account_trial'})),/activation_approval_required/);
   } finally {w?.close();fs.rmSync(dir,{recursive:true,force:true});}
  }
  f.w.close();
  assert.throws(()=>new Witness({...f.config,policy:{...f.config.policy,claim:{...f.p,activation:{...activation,authorized:false}}}}),/policy_signature/);
  const resumed=open({});
  try{assert.throws(()=>resumed.grant(input),/activation_binding/);}finally{resumed.close();}
 }finally{f.close();}
});

test('Study grants keep the existing inference sequence and share the native lecture quiz allowance',()=>{
 const names=['question_generator','scribe_video','oral_session','lecture_quiz','study_prepare','study_quiz'];
 const pricing=Object.fromEntries(names.map(boundary=>[boundary,{boundary,producer_revision:'f'.repeat(40),
  ...(boundary==='oral_session'?{meters:{model:70,tts:20,stt:10}}:{})}]));
 const profiles=Object.fromEntries(Object.entries(pricing).map(([name,p])=>[name,{
  profile_id:digest(p),manifest:'a'.repeat(64),approval_evidence_digest:'b'.repeat(64),producer_revision:p.producer_revision,
  amount:100,feature_ceiling:1000,allocations:[{provider:name,amount:100,ceiling:1000}],...(p.meters?{meters:p.meters}:{})}]));
 const f=fixture({learner_profiles:profiles,learner_chat_allocations:[{provider:'chat',amount:profile.amount,ceiling:100000}],
  activation:{admission:'account_trial',authorized:true,expires_at:new Date(Date.now()+30000).toISOString(),
   external_evidence_sha256:'a'.repeat(64),operator_acceptance_sha256:'b'.repeat(64),external_maximum_micro_usd:1600000}});
 try{
  const reserve=(name,targetKind='operation')=>f.reserve('learner',{boundary:name,profile_id:profiles[name].profile_id,pricing:pricing[name],
   amount:100,target_kind:targetKind,admission:'account_trial'});
  f.w.grant(reserve('study_quiz'));
  assert.throws(()=>f.w.grant(reserve('lecture_quiz')),/participant_feature_limit/);
  assert.throws(()=>f.w.grant(reserve('study_prepare')),/reserve_binding/);
  const prepare=reserve('study_prepare','study');f.w.grant(prepare);
  const worker=randomUUID();
  const child=(sequence,token=worker)=>({v:1,command:'spend',epoch:f.p.epoch,sequence:f.w.sequence,previous_head:f.w.head,
   reservation_id:prepare.reservation_id,target_id:prepare.target_id,profile_id:prepare.profile_id,call_id:randomUUID(),
   call_key:'inference:'+sequence,call_kind:'inference',amount:0,admission:'account_trial',context:{sequence,purpose:'generation',worker_token:token}});
  assert.throws(()=>f.w.grant(child(2)),/inference_binding/);
  const permit=f.w.grant(child(1));assert.equal(f.w.consume(permit).consumed,true);
  assert.throws(()=>f.w.grant(child(2,randomUUID())),/inference_binding/);
  f.w.grant(child(2));
 }finally{f.close();}
});
test('proposed prices produce conservative configurable 32-cent student / 160-cent campaign ceilings',()=>{
  assert.equal(profile.amount,21101);assert.equal(profile.participantCeiling,320000);assert.equal(profile.campaignCeiling,1600000);
  const pilot=require('../src/beta/spend/pilot');const saved=process.env.PRIVATE_BETA_CHATBOT_PILOT_ONLY;
  try {process.env.PRIVATE_BETA_CHATBOT_PILOT_ONLY='true';pilot.assertFeature('general_message');
    assert.throws(()=>pilot.assertFeature('document_ingest'),{code:'beta_launch_pending'});
  }finally{if(saved===undefined)delete process.env.PRIVATE_BETA_CHATBOT_PILOT_ONLY;else process.env.PRIVATE_BETA_CHATBOT_PILOT_ONLY=saved;}
});

test('Chatbot-only admission rejects alternate paid routes and Oral WebSockets while ordinary accounts retain access',async()=>{
  const db=require('../src/db'),original=db.readQuery;
  const name='PRIVATE_BETA_CHATBOT_PILOT_ONLY',saved=process.env[name];
  try {
    process.env[name]='true';db.readQuery=async()=>({rows:[{id:randomUUID()}]});
    const access=require('../src/beta/access'),user={id:999,role:'learner'};
    for(const req of [{method:'WS',originalUrl:'/api/oral-exam/realtime'},
      {method:'POST',originalUrl:'/api/chatbot/documents',body:{}},
      {method:'POST',originalUrl:'/api/lecture-study/lectures',body:{}}]) {
      await assert.rejects(access.assertBetaLaunchReady(user,req),{code:'beta_launch_pending'});
    }
    db.readQuery=async()=>({rows:[]});
    assert.equal(await access.assertBetaLaunchReady(user,{method:'WS',originalUrl:'/api/oral-exam/realtime'}),null);
  } finally {db.readQuery=original;if(saved===undefined)delete process.env[name];else process.env[name]=saved;}
});
