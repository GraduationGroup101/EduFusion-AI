// Metadata only: never persist files, prompts, answers, cookies or provider data.
const NAME='edufusion-beta-client-v1';
const terminal=new Set(['completed','failed']);
let opening;
export const journalError=code=>Object.assign(new Error(code),{code,response:{data:{code},status:409}});
function database() {
  if(!globalThis.indexedDB)return Promise.reject(journalError('beta_storage_unavailable'));
  if(!opening)opening=new Promise((resolve,reject)=>{
    const request=indexedDB.open(NAME,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('intents',{keyPath:'id'});
    request.onerror=()=>{opening=null;reject(journalError('beta_storage_unavailable'));};
    request.onblocked=()=>{opening=null;reject(journalError('beta_storage_unavailable'));};
    request.onsuccess=()=>{request.result.onversionchange=()=>{request.result.close();opening=null;};resolve(request.result);};
  });
  return opening;
}
async function transaction(scope,slot,mutate,guard) {
  guard?.assert();
  const db=await database();
  guard?.assert();
  return new Promise((resolve,reject)=>{
    let result;
    let failure;
    let tx;
    try{tx=db.transaction('intents','readwrite',{durability:'strict'});}catch{reject(journalError('beta_storage_unavailable'));return;}
    // Keep the revision out of durable keys. Abort an active write if identity
    // changes between checking the response and IndexedDB committing it.
    const abort=error=>{failure=error;try{tx.abort();}catch{/* A completed commit cannot be undone. */}};
    const unsubscribe=guard?.subscribe(()=>{try{guard.assert();}catch(error){abort(error);}});
    const store=tx.objectStore('intents'),request=store.get(scope+'|'+slot);
    request.onsuccess=()=>{try{guard?.assert();result=mutate(request.result,store);}catch(error){abort(error);}};
    tx.oncomplete=()=>{unsubscribe?.();try{guard?.assert();resolve(result);}catch(error){reject(error);}};
    tx.onerror=tx.onabort=()=>{unsubscribe?.();reject(failure||journalError('beta_storage_unavailable'));};
  });
}
export const claimIntent=(scope,slot,fingerprint,expectedKey=null,guard)=>transaction(scope,slot,(previous,store)=>{
  if(expectedKey&&previous?.key!==expectedKey)throw journalError('beta_recovery_required');
  if(previous&&(previous.fingerprint===fingerprint||!terminal.has(previous.state)))return {record:previous,created:false};
  const record={id:scope+'|'+slot,scope,slot,fingerprint,key:crypto.randomUUID(),state:'submitting',created_at:new Date().toISOString()};
  store.put(record);return {record,created:true};
},guard);
export const updateIntent=(scope,slot,key,patch,guard)=>transaction(scope,slot,(previous,store)=>{
  if(!previous||previous.key!==key)throw journalError('beta_identity_changed');
  // Explicit allowlist prevents accidental persistence of response/prompt bodies.
  const safe=Object.fromEntries(['state','operation_id','error_code'].filter(k=>Object.hasOwn(patch,k)).map(k=>[k,patch[k]]));
  const record={...previous,...safe};store.put(record);return record;
},guard);
export const readIntent=(scope,slot,guard)=>transaction(scope,slot,previous=>previous||null,guard);
export const newIntent=(scope,slot,guard)=>transaction(scope,slot,(previous,store)=>{
  if(previous&&!terminal.has(previous.state))throw journalError('beta_recovery_required');
  store.delete(scope+'|'+slot);
},guard);
export async function localIntents(scope,guard) {
  guard?.assert();const db=await database();guard?.assert();return new Promise((resolve,reject)=>{
    const tx=db.transaction('intents','readonly'),r=tx.objectStore('intents').getAll();
    r.onsuccess=()=>{try{guard?.assert();resolve(r.result.filter(row=>row.scope===scope));}catch(error){reject(error);}};r.onerror=()=>reject(journalError('beta_storage_unavailable'));
  });
}
export async function fingerprint(body) {
  const bytes=async value=>{
    if(value instanceof Blob){const buffer=typeof value.arrayBuffer==='function'?await value.arrayBuffer():await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsArrayBuffer(value);});
      return ['file',value.name||'',value.type,value.size,await digest(buffer)];}
    if(value instanceof FormData){const entries=[];for(const [key,entry]of value.entries())entries.push([key,await bytes(entry)]);return entries.sort(([a],[b])=>a.localeCompare(b));}
    if(Array.isArray(value))return Promise.all(value.map(bytes));
    if(value&&typeof value==='object')return Object.fromEntries(await Promise.all(Object.keys(value).sort().map(async key=>[key,await bytes(value[key])])));
    return value??null;
  };
  const digest=async buffer=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),b=>b.toString(16).padStart(2,'0')).join('');
  if(!crypto.subtle)throw journalError('beta_storage_unavailable');
  return digest(new TextEncoder().encode(JSON.stringify(await bytes(body))));
}
export async function closeJournal(){if(opening)(await opening).close();opening=null;}
