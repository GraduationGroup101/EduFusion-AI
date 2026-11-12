const {randomUUID}=require('node:crypto');
const db=require('../db');
const store=require('./store');
const oral=require('../beta/oral');
const {fingerprint}=require('../lectureStudy/validation');
const conversation=require('./conversation');
async function attach(ws,user,initial,hello,{model,audio}){
  let session=initial,token,stream,busy=false,closed=false,heartbeat,deadline,streamTimer;
  const abort=new AbortController();
  let windowStart=Date.now(),bytes=0;
  const send=value=>{if(ws.readyState===1&&ws.bufferedAmount<3*1024*1024)ws.send(JSON.stringify(value));};
  const problem=error=>{stopStream();if(token)store.interruption(session.id,token,'beta_paid_work_held').catch(()=>{});send({type:'error',message:'Paid work is paused. Saved progress and the original timer are preserved.',retryable:false,code:error.code||'beta_oral_uncertain'});};
  const live=()=>oral.admission(session.id,token,true);
  function stopStream(){clearTimeout(streamTimer);const current=stream;stream=null;current?.close();}
  function scheduleDeadline(row){
    const remaining=new Date(row.expires_at)-new Date(row.server_now);
    deadline=setTimeout(()=>finish('time_limit').catch(problem),Math.max(1,remaining));
  }
  ws.on('close',()=>{closed=true;stopStream();abort.abort();clearInterval(heartbeat);clearTimeout(deadline);if(token)store.release(session.id,token).catch(()=>{});});
  async function finish(reason='student_ended'){
    if(reason==='time_limit'){
      const saved=await store.finish(user,session.id,reason,token);
      if(closed)return;
      if(saved.status==='active'){
        if(saved.lease_token===token)scheduleDeadline(saved);
        else ws.close(4001,'Connection resumed');
        return;
      }
    }
    stopStream();abort.abort();clearInterval(heartbeat);clearTimeout(deadline);
    if(reason!=='time_limit')await store.finish(user,session.id,reason,token);
    session=await store.ensureCore(user,session.id);
    send({type:'closing',text:conversation.closing(session.language)});
    send({type:'ended',session:store.publicView(session)});ws.close(1000,'Exam ended');
  }
  async function speak(){
    session=await store.get(user,session.id);
    const turn=session.turns.at(-1);if(!turn)return;
    send({type:'question',question:turn.question,sequence:turn.sequence,kind:'question',remark:'',transition:turn.transition||''});
    try{
      const data=await oral.action(session,'tts:'+fingerprint([session.language,turn.question]),{text:turn.question},async()=>
        (await audio.speak(turn.question,session.language,abort.signal)).toString('base64'),{token});
      await live();send({type:'state',state:'speaking'});send({type:'audio',audio:data,sequence:turn.sequence});
    }catch(error){problem(error);send({type:'audio_unavailable',sequence:turn.sequence});}
  }
  async function advance(text=null){
    if(busy||closed)return;busy=true;
    try{
      stopStream();await live();session=await store.get(user,session.id);
      const turn=session.turns.at(-1);
      const heard=text===null?null:conversation.classify(text);
      const intent=text===null?'answer':conversation.resolve(heard,turn?.exchanges);
      if(intent!=='answer'){
        await store.recordExchange(session.id,token,turn.sequence,{kind:conversation.KIND[intent],transcript:text,
          reply:conversation.reply(intent,session.language,turn.question,null)});
        await speak();return;
      }
      if(text!==null)await store.recordAnswer(session.id,token,turn.sequence,text);
      const forceAnswer=text!==null&&heard!==null;
      const input={text,sequence:turn?.sequence||0,exchanges:turn?.exchanges?.length||0,forceAnswer};
      const decision=await oral.action(session,text===null?'opening':'answer:'+fingerprint(input),input,
        ()=>model.next(session,text,abort.signal,{forceAnswer}),{token});
      if(text!==null&&decision.intent&&decision.intent!=='answer'){
        if(forceAnswer)throw new Error('Beta assessment required');
        await store.recordExchange(session.id,token,turn.sequence,{kind:conversation.KIND[decision.intent],transcript:text,
          reply:conversation.reply(decision.intent,session.language,turn.question,decision.reply)});
        await speak();return;
      }
      if(text!==null&&!decision.assessment)throw new Error('Beta assessment required');
      await store.commit(session.id,token,turn?.sequence||0,text,decision);
      session=await store.get(user,session.id);
      if(session.status!=='active'||!decision.next)return finish('exam_completed');
      await speak();
    }catch(error){problem(error);}finally{busy=false;}
  }
  async function listen(){
    if(stream||busy||closed)return;
    session=await store.get(user,session.id);await live();
    if(closed||abort.signal.aborted)return;
    const turn=session.turns.at(-1);if(!turn||turn.transcript)return;
    const key='stt:'+turn.sequence+':'+(turn.exchanges?.length||0);
    send({type:'state',state:'connecting_audio'});
    oral.action(session,key,{sequence:turn.sequence},()=>oral.transport('stt',100000,()=>new Promise((resolve,reject)=>{
      if(closed||abort.signal.aborted){reject(new Error('Audio connection closed'));return;}
      let settled=false;
      const close=()=>{if(!settled){settled=true;reject(new Error('STT outcome uncertain'));}raw.close();};
      const raw=audio.transcriber({language:session.language,signal:abort.signal,onPartial:()=>{},
        onError:()=>{if(!settled){settled=true;reject(new Error('STT outcome uncertain'));}},
        onFinal:text=>{if(!settled){settled=true;raw.close();stream=null;clearTimeout(streamTimer);resolve(String(text).trim());}}});
      stream={close,send:bytes=>raw.send(bytes)};
      streamTimer=setTimeout(close,90000);
      raw.opened.then(()=>send({type:'state',state:'listening'}),reject);
    })),{token,persist:async(client,text)=>{
      if(!text||text.length>8000)throw new Error('Invalid STT output');
      const valid=await client.query("SELECT 1 FROM edufusion_oral_exam_sessions WHERE id=$1 AND lease_token=$2 AND status='active' AND expires_at>clock_timestamp() AND lease_until>clock_timestamp() FOR UPDATE",[session.id,token]);
      if(!valid.rowCount)throw new Error('STT lease lost');
      const row=await client.query('UPDATE edufusion_oral_exam_turns SET transcript=$3,answered_at=clock_timestamp() WHERE session_id=$1 AND sequence=$2 AND assessment IS NULL AND (transcript IS NULL OR transcript=$3)',[session.id,turn.sequence,text]);
      if(!row.rowCount)throw new Error('STT transcript conflict');
    }}).then(text=>advance(text),problem);
  }
  try{
    const b=await oral.bound(session.id);if(!b||'user:'+b.app_user_id!==session.owner_key)throw new Error('Exam not owned');
    if(session.status!=='active'){send({type:'ended',session:store.publicView(await store.ensureCore(user,session.id))});ws.close(1000);return;}
    await oral.admission(session.id,null,true);
    if(closed||ws.readyState!==1)return;
    const claim=await store.claim(user,session.id,hello.connectionKey||randomUUID(),hello.connectionAttempt||1);token=claim.token;
    if(closed||ws.readyState!==1){await store.release(session.id,token);return;}
    session=await store.get(user,session.id);
    if(closed||ws.readyState!==1)return;
    send({type:'welcome',session:store.publicView(session)});
    scheduleDeadline(session);
    heartbeat=setInterval(async()=>{try{await live();const value=await store.renew(session.id,token);if(!value)throw new Error('Lease lost');send({type:'clock',expires_at:value.expires_at,server_now:value.server_now});}catch(error){stopStream();abort.abort();problem(error);ws.close(4500,'Paid admission closed');}},5000);
    ws.on('message',(raw,binary)=>{(async()=>{
      if(closed||abort.signal.aborted)return;
      if(Date.now()-windowStart>=1000){bytes=0;windowStart=Date.now();}bytes+=raw.length;
      if(bytes>100000)return ws.close(4508);
      if(binary){if(raw.length>6400||raw.length%2)return ws.close(4508);await live();
        if(!stream)return;
        const sent=await db.query(`UPDATE beta_oral_sessions b SET audio_bytes=audio_bytes+$2 FROM edufusion_oral_exam_sessions s
          WHERE b.session_id=$1 AND s.id=b.session_id AND s.lease_token=$3 AND s.lease_until>clock_timestamp() AND s.status='active' AND s.expires_at>clock_timestamp()
          AND b.audio_bytes+$2<=LEAST(600,EXTRACT(EPOCH FROM clock_timestamp()-s.started_at)+2)*32000`,[session.id,raw.length,token]);
        if(!sent.rowCount)return ws.close(4508);stream.send(raw);return;}
      const msg=JSON.parse(raw);
      if(msg.type==='end')return finish();
      if(['played','playback_failed'].includes(msg.type)&&msg.sequence===session.turns.at(-1)?.sequence)return listen();
    })().catch(problem);});
    if(!session.turns.length)await advance();
    else if(session.turns.at(-1).transcript&&!session.turns.at(-1).assessment)await advance(session.turns.at(-1).transcript);
    else await speak();
  }catch(error){problem(error);ws.close(4403,'Beta exam unavailable');}
}
module.exports={attach};
