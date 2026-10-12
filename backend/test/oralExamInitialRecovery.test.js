const assert=require('node:assert/strict');
const {test,before,after}=require('node:test');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
const {PGlite}=require('@electric-sql/pglite');
const WebSocket=require('ws');
process.env.NODE_ENV='test';process.env.JWT_SECRET='isolated-initial-recovery-secret-32-characters';
process.env.ORAL_EXAM_ENABLED='true';
for(const key of ['ORAL_EXAM_API_KEY','ELEVENLABS_API_KEY','ELEVENLABS_EN_VOICE_ID','ELEVENLABS_AR_VOICE_ID'])process.env[key]='test-only';
const db=require('../src/db'),store=require('../src/oralExam/store'),examiner=require('../src/oralExam/examiner'),grounding=require('../src/oralExam/grounding');
const opening=require('../src/oralExam/opening');
const user={id_student:941};
const original={query:db.pool.query,connect:db.pool.connect,fetch:global.fetch};
let database,server,realtime;
before(async()=>{
 database=await PGlite.create();
 db.pool.query=async(sql,params=[])=>{const r=!params.length&&sql.split(';').length>2?(await database.exec(sql)).at(-1):await database.query(sql,params);return {rows:r.rows||[],rowCount:r.affectedRows||r.rows?.length||0};};
 let tail=Promise.resolve();db.pool.connect=async()=>{const previous=tail;let release;tail=new Promise(r=>release=r);await previous;return {query:db.pool.query,release};};
 await require('../scripts/migrate').migrate({ apply:true, fixture:true });await database.query("INSERT INTO students(id_student,student_name,pin_hash) VALUES(941,'Initial recovery fixture','hash')");
 server=require('node:http').createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
 realtime=require('../src/oralExam/realtime').attachRealtime(server,{authenticate:async()=>({user,expires:Date.now()+3600000}),examiner,
 voice:{speak:async()=>Buffer.from('ID3fixture'),transcriber:()=>({opened:Promise.resolve(),send:()=>true,close(){}})}});
});
after(async()=>{realtime.close();await new Promise(r=>server.close(r));global.fetch=original.fetch;db.pool.query=original.query;db.pool.connect=original.connect;await database.close();await db.pool.end();});
const response=value=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(value)}}]}));
for(const language of ['en','ar'])for(const code of ['invalid_core_plan','unsupported_question_meaning'])for(const prepared of [false,true]){
 test(language+' '+code+' '+(prepared?'prepared':'live')+' produces an active grounded exam over WebSocket',async()=>{
  const text=language==='ar'?'الموجهات تنقل الحزم بين الشبكات. العناوين تحدد وجهة الحزم.':'Routers forward packets between networks. Addresses identify packet destinations.';
  const chunks=[{id:'text-1',section:'Source',text}];
  const row=await store.create(user,{source:{kind:'text',digest:randomUUID()},title:'Recovery fixture',context:{chunks}},language,randomUUID());
  let generations=0,judgments=0;
  global.fetch=async(_url,options)=>{
   const body=JSON.parse(options.body);
   if(body.response_format.json_schema.name==='source_support'){judgments++;return response({supported:false});}
   generations++;
   return response({intent:'answer',reply:null,assessment:null,transition:null,
    core_concepts:[{name:'Quantum teleportation',citations:[code==='invalid_core_plan'?'text-1:0':'text-1']}],
    next:{question:'Explain quantum teleportation.',concept:'Quantum teleportation',question_type:'initial',difficulty:'foundation',citations:['text-1'],criterion_ids:['text-1:0'],follow_up_reason:''}});
  };
  if(prepared){const d=await opening.prepare(user,row.id);assert.ok(d?.next);assert.equal((await store.get(user,row.id)).status,'ready');}
  const started=await store.start(user,row.id);
  const ws=new WebSocket('ws://127.0.0.1:'+server.address().port+'/api/oral-exam/realtime',{origin:'http://localhost:3000'});
  const events=[];ws.on('message',raw=>events.push(JSON.parse(raw)));const closed=once(ws,'close');
  try{
   await once(ws,'open');ws.send(JSON.stringify({type:'hello',sessionId:row.id,token:'fixture',connectionKey:randomUUID(),connectionAttempt:1}));
   const deadline=Date.now()+7000;
   while(!events.some(e=>e.type==='question')&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));
   assert.ok(events.some(e=>e.type==='question'),JSON.stringify(events));
   const audioDeadline=Date.now()+2000;
   while(!events.some(e=>e.type==='audio')&&Date.now()<audioDeadline)await new Promise(r=>setTimeout(r,10));
   assert.ok(events.some(e=>e.type==='audio'));
   ws.send(JSON.stringify({type:'played',sequence:1}));
   const listeningDeadline=Date.now()+2000;
   while(!events.some(e=>e.type==='state'&&e.state==='listening')&&Date.now()<listeningDeadline)await new Promise(r=>setTimeout(r,10));
   assert.ok(events.some(e=>e.type==='state'&&e.state==='listening'));
   assert.equal(ws.readyState,WebSocket.OPEN);assert.equal(events.some(e=>e.type==='error'),false);
   const saved=await store.get(user,row.id);assert.equal(saved.status,'active');assert.equal(saved.turns.length,1);
   assert.equal(+new Date(saved.expires_at),+new Date(started.expires_at));
   assert.equal(generations,2);assert.equal(judgments,code==='unsupported_question_meaning'?2:0);
   grounding.validatePlan(saved.context.core_plan,chunks,saved.context.oral_policy.required_concepts);
   grounding.storedRubric(saved.turns[0],chunks);
   assert.doesNotMatch(saved.turns[0].question,/quantum|teleportation/i);
   assert.equal(saved.turns[0].assessment,null);
  }finally{ws.close(1000);await closed;await store.finish(user,row.id);}
 });
}
test('no usable evidence fails closed and aborted generation cannot recover',async()=>{
 const now=Date.now();const s={language:'en',turns:[],expires_at:new Date(now+600000).toISOString(),context:{grounding_version:2,chunks:[{id:'text-1',text:'x'}],oral_policy:{required_concepts:5}}};
 global.fetch=async()=>response({invalid:true});
 await assert.rejects(()=>examiner.next(s,null),{name:'ZodError'});
 const controller=new AbortController();controller.abort();await assert.rejects(()=>examiner.next(s,null,controller.signal),{name:'AbortError'});
});
