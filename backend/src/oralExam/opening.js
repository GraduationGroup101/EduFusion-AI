const examiner=require('./examiner');
const store=require('./store');

// Prepares a ready session's opening decision in the background, so "Start"
// only has to speak it. One preparation per session per process; a failure
// leaves the exam to generate its first question live, as before.
const pending=new Map();
const enabled=()=>process.env.ORAL_EXAM_PREPARE_FIRST?process.env.ORAL_EXAM_PREPARE_FIRST!=='false':process.env.NODE_ENV!=='test';
function prepare(user,id,{model=examiner,timeoutMs=120000}={}) {
  if(pending.has(id))return pending.get(id);
  const work=(async()=>{
    const session=await store.get(user,id);
    if(session.status!=='ready'||session.turns.length)return null;
    if(session.context.prepared_first)return session.context.prepared_first;
    const decision=await model.prepareFirst(session,AbortSignal.timeout(timeoutMs));
    await store.savePrepared(id,decision);
    return decision;
  })().catch(error=>{console.error('Oral exam opening preparation failed:',examiner.diagnostic('prepare_first',error,0));return null;});
  pending.set(id,work);
  work.finally(()=>setTimeout(()=>pending.delete(id),60000).unref());
  return work;
}
// The saved opening decision, or one still being prepared by this process
// (waited for at most waitMs). Null means: generate the first question live.
async function prepared(session,waitMs=45000) {
  if(session.context?.prepared_first)return session.context.prepared_first;
  const work=pending.get(session.id);
  if(!work)return null;
  let timer;
  try{return await Promise.race([work,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),waitMs);})]);}
  finally{clearTimeout(timer);}
}
module.exports={prepare,prepared,enabled};
