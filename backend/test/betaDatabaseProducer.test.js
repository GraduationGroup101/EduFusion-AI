require('./helpers/serviceKeys');
process.env.NODE_ENV='test';
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const request=require('supertest');
const db=require('../src/db');
const {databaseTrial}=require('./helpers/databaseTrial');
const app=require('../src/app');

for(const real of process.env.BETA_TEST_PG_ONLY==='true'?[true]:[false,...(process.env.BETA_TEST_PG_PORT?[true]:[])]){
test('Database producer admission and receipts on '+(real?'PostgreSQL':'PGlite'),async t=>{
  const names=['PRIVATE_BETA_DATABASE_SPEND_ENABLED','BETA_SPEND_EPOCH','BETA_DATABASE_SPEND_CHATBOT_TOKEN','BETA_DATABASE_SPEND_QUIZ_TOKEN','BETA_DATABASE_SPEND_LECTURE_TOKEN'];
  const saved=Object.fromEntries(names.map(n=>[n,process.env[n]]));
  const fixture=await databaseTrial(real);
  const {epoch,issue,target}=fixture;
  process.env.PRIVATE_BETA_DATABASE_SPEND_ENABLED='true';process.env.BETA_SPEND_EPOCH=epoch;
  process.env.BETA_DATABASE_SPEND_CHATBOT_TOKEN='synthetic-chatbot-redemption-credential';
  process.env.BETA_DATABASE_SPEND_QUIZ_TOKEN='synthetic-quiz-redemption-credential';
  process.env.BETA_DATABASE_SPEND_LECTURE_TOKEN='synthetic-lecture-redemption-credential';
  t.after(async()=>{for(const n of names){if(saved[n]===undefined)delete process.env[n];else process.env[n]=saved[n];}await fixture.database.close();});
  const send=(path,body,token=process.env.BETA_DATABASE_SPEND_CHATBOT_TOKEN)=>request(app).post('/internal/beta/database-spend/'+path).set('Authorization','Bearer '+token).send(body);
  const action=(claim,extra={})=>({...claim,call_key:'generation:1',kind:'generation',request_digest:'e'.repeat(64),target,...extra});
  const ticket=await issue();
  await t.test('a provider call requires consumed operation authority and a matching target',async()=>{
    assert.equal((await send('call',action(ticket.claim))).status,409);
    assert.equal((await send('consume',ticket.claim)).status,200);
    assert.equal((await send('consume',ticket.claim)).status,409);
    assert.equal((await send('call',action(ticket.claim,{target:{...target,model:'foreign'}}))).status,409);
    assert.equal((await send('call',action(ticket.claim),process.env.BETA_DATABASE_SPEND_QUIZ_TOKEN)).status,403);
  });
  let child;
  await t.test('one paid key is never authorized twice, even when the acknowledgement is lost',async()=>{
    const result=await send('call',action(ticket.claim));
    assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.authorized,true);child=result.body.call_id;
    assert.match(child,/^[a-f0-9-]{36}$/);
    assert.equal((await send('call',action(ticket.claim))).status,409);
    assert.equal((await send('call',action(ticket.claim,{call_key:'generation:2'}))).status,409);
  });
  await t.test('confirmed receipt is bound and immutable, but recording it never frees liability',async()=>{
    const receipt={...ticket.claim,call_id:child,request_digest:'e'.repeat(64),outcome:'confirmed',provider_reference:'synthetic-provider-result-1',actual_micro_usd:11,usage:{input_tokens:10,output_tokens:2,audio_seconds:9.2}};
    assert.equal((await send('report',{...receipt,request_digest:'f'.repeat(64)})).status,409);
    assert.equal((await send('report',receipt)).status,200);
    assert.equal((await send('report',receipt)).status,200);
    assert.equal((await send('report',{...receipt,actual_micro_usd:0})).status,409);
    const r=(await db.query('SELECT state,accounted FROM beta_spend_reservations WHERE id=$1',[ticket.reservation])).rows[0];
    assert.equal(r.state,'dispatched');assert.equal(Number(r.accounted),10000);
    assert.equal((await send('complete',{...ticket.claim,outcome:'completed'})).status,200);
    assert.equal((await send('complete',{...ticket.claim,outcome:'completed'})).status,200);
    assert.equal((await send('call',action(ticket.claim,{call_key:'generation:3'}))).status,409);
  });
  await t.test('unknown outcomes retain their envelope and block further billable work',async()=>{
    const next=await issue();await send('consume',next.claim);
    const result=await send('call',action(next.claim));assert.equal(result.status,200);
    const unknown={...next.claim,call_id:result.body.call_id,request_digest:'e'.repeat(64),outcome:'uncertain'};
    assert.equal((await send('report',unknown)).status,200);
    await require('../src/beta/spend').observe(next.operation,'completed');
    const r=(await db.query('SELECT state,accounted FROM beta_spend_reservations WHERE id=$1',[next.reservation])).rows[0];
    assert.equal(r.state,'uncertain');assert.equal(Number(r.accounted),10000);
    assert.equal((await send('call',action(next.claim,{call_key:'generation:2'}))).status,409);
  });
});
}

test('unreported paid children hold admission even when result publication succeeds',async t=>{
  for(const close of [false,true])await t.test(close?'completion before receipt':'lost report and completion',async()=>{
    const f=await databaseTrial(false);
    const vars=['PRIVATE_BETA_DATABASE_SPEND_ENABLED','BETA_SPEND_EPOCH','BETA_DATABASE_SPEND_CHATBOT_TOKEN'];
    const old=Object.fromEntries(vars.map(n=>[n,process.env[n]]));
    Object.assign(process.env,{PRIVATE_BETA_DATABASE_SPEND_ENABLED:'true',BETA_SPEND_EPOCH:f.epoch,BETA_DATABASE_SPEND_CHATBOT_TOKEN:'synthetic-unreported-producer-token'});
    const send=(path,body)=>request(app).post('/internal/beta/database-spend/'+path).set('Authorization','Bearer '+process.env.BETA_DATABASE_SPEND_CHATBOT_TOKEN).send(body);
    try{
      const issued=await f.issue();
      assert.equal((await send('consume',issued.claim)).status,200);
      assert.equal((await send('call',{...issued.claim,call_key:'generation:1',kind:'generation',request_digest:'e'.repeat(64),target:f.target})).status,200);
      if(close)assert.equal((await send('complete',{...issued.claim,outcome:'completed'})).status,200);
      await require('../src/beta/spend').observe(issued.operation,'completed');
      assert.equal((await db.query('SELECT state FROM beta_spend_reservations WHERE id=$1',[issued.reservation])).rows[0].state,'uncertain');
      await assert.rejects(db.query('SELECT beta_database_spend_check($1,$2)',[f.participant,f.epoch]),/beta_spend_monitor_hold/);
    }finally{for(const n of vars){if(old[n]===undefined)delete process.env[n];else process.env[n]=old[n];}await f.database.close();}
  });
});

after(()=>db.pool.end());
