import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb';
import {webcrypto} from 'node:crypto';
import {TextEncoder} from 'node:util';
import api,{getSessionRevision,getSessionUser,setSessionUser} from '../services/api';
import {betaGet,betaWrite,recover,betaAttempt,betaOral,journal as clientJournal} from '../services/betaClient';
import * as journal from '../services/betaJournal';

const a={id:7,role:'learner',beta_participant_id:'participant-7'};
const b={id:8,role:'learner',beta_participant_id:'participant-8'};
const scope='learner:7:participant-7',body={question:'Synthetic question'};
const actions=['read','write','recover','attempt','start','end','feedback'];
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const response=(config,data={},status=200)=>({config,data,status,headers:{},statusText:'Mock'});
const failure=(config,status)=>Object.assign(new Error(status?'Synthetic HTTP failure':'Synthetic lost acknowledgement'),{config,...(status?{response:{config,status,data:{}}}:{})});
const completed={operation:{id:'operation-7',status:'completed'},operation_id:'operation-7',session:{id:'session-7'},attempt:{score:1,total:1}};
const observe=promise=>promise.then(value=>({value}),error=>({error}));
let originalAdapter,originalLocation,replace,seen,handler,updated;
beforeEach(()=>{
 vi.stubGlobal('indexedDB',new IDBFactory());vi.stubGlobal('crypto',webcrypto);vi.stubGlobal('TextEncoder',TextEncoder);
 setSessionUser(a);originalAdapter=api.defaults.adapter;originalLocation=window.location;replace=vi.fn();seen=[];
 Object.defineProperty(window,'location',{configurable:true,value:{...originalLocation,pathname:'/dashboard/chatbot',search:'',replace}});
 handler=config=>config.method==='get'?Promise.reject(failure(config,404)):Promise.resolve(response(config,{operation_id:'operation-7'},202));
 api.defaults.adapter=config=>{seen.push(config);return handler(config);};
 vi.spyOn(console,'warn').mockImplementation(()=>{});updated=vi.fn();window.addEventListener('edufusion-beta-updated',updated);
});
afterEach(async()=>{
 await journal.closeJournal();api.defaults.adapter=originalAdapter;window.removeEventListener('edufusion-beta-updated',updated);
 Object.defineProperty(window,'location',{configurable:true,value:originalLocation});vi.restoreAllMocks();vi.unstubAllGlobals();setSessionUser(null);
});
async function prepare(name){
 if(name==='recover'){const {record}=await journal.claimIntent(scope,'general_chat','hash');return ()=>recover(record);}
 return {read:()=>betaGet('/beta/me'),write:()=>betaWrite('general_chat','/chatbot/chat',body),attempt:()=>betaAttempt('quiz-7',{q:true}),
  start:()=>betaOral.start('session-7'),end:()=>betaOral.end('session-7'),feedback:()=>betaOral.feedback('session-7')}[name];
}
async function held(name){
 const run=await prepare(name),gate=deferred();handler=()=>gate.promise;
 const revision=getSessionRevision(),outcome=observe(run());await vi.waitFor(()=>expect(seen).toHaveLength(1));
 return {gate,revision,outcome,config:seen[0],before:await journal.localIntents(scope)};
}
it.each(actions)('%s attaches its captured revision; delayed 401 cannot clear or redirect a newer account',async name=>{
 const request=await held(name);setSessionUser(b);const current=getSessionRevision();request.gate.reject(failure(request.config,401));
 expect((await request.outcome).error).toMatchObject({code:'beta_identity_changed'});
 expect(request.config.sessionRevision).toBe(request.revision);expect(request.config.headers['X-Beta-Participant']).toBe(a.beta_participant_id);
 expect(getSessionUser()).toEqual(b);expect(getSessionRevision()).toBe(current);expect(replace).not.toHaveBeenCalled();
 expect(sessionStorage.getItem('edufusion:returnTo')).toBeNull();expect(await journal.localIntents(scope)).toEqual(request.before);
 expect(seen).toHaveLength(1);expect(updated).not.toHaveBeenCalled();
});
it.each(actions)('%s rejects an A -> B -> A stale success without journal changes or follow-up requests',async name=>{
 const request=await held(name);setSessionUser(b);setSessionUser(a);request.gate.resolve(response(request.config,completed));
 expect((await request.outcome).error).toMatchObject({code:'beta_identity_changed'});
 expect(await journal.localIntents(scope)).toEqual(request.before);expect(seen).toHaveLength(1);expect(updated).not.toHaveBeenCalled();expect(getSessionUser()).toEqual(a);
});
it.each(actions)('%s discards stale errors across logout/login without marking an operation uncertain or retrying',async name=>{
 const request=await held(name);setSessionUser(null);setSessionUser(a);request.gate.reject(failure(request.config,503));
 expect((await request.outcome).error).toMatchObject({code:'beta_identity_changed'});
 expect(await journal.localIntents(scope)).toEqual(request.before);expect(seen).toHaveLength(1);expect(updated).not.toHaveBeenCalled();
});
it('a stale recovery 404 never authorizes an explicit retry POST',async()=>{
 const hash=await journal.fingerprint({path:'/chatbot/chat',body});const {record}=await journal.claimIntent(scope,'general_chat',hash);
 const gate=deferred();handler=config=>config.method==='get'?gate.promise:Promise.resolve(response(config,completed));
 const outcome=observe(betaWrite('general_chat','/chatbot/chat',body,{resume:true}));await vi.waitFor(()=>expect(seen).toHaveLength(1));
 setSessionUser(b);setSessionUser(a);gate.reject(failure(seen[0],404));expect((await outcome).error).toMatchObject({code:'beta_identity_changed'});
 expect(seen.every(c=>c.method==='get')).toBe(true);expect(await journal.readIntent(scope,'general_chat')).toEqual(record);
});
it('a completed result GET retains the original revision throughout nested recovery',async()=>{
 await journal.claimIntent(scope,'general_chat',await journal.fingerprint({path:'/chatbot/chat',body}));
 const gate=deferred();handler=config=>config.url.includes('/requests/')?Promise.resolve(response(config,completed)):gate.promise;
 const outcome=observe(betaWrite('general_chat','/chatbot/chat',body));await vi.waitFor(()=>expect(seen).toHaveLength(2));
 const before=await journal.readIntent(scope,'general_chat');setSessionUser(b);setSessionUser(a);gate.resolve(response(seen[1],{answer:'Stale answer'}));
 expect((await outcome).error).toMatchObject({code:'beta_identity_changed'});expect(await journal.readIntent(scope,'general_chat')).toEqual(before);
 expect(seen.every(c=>c.method==='get')).toBe(true);expect(updated).not.toHaveBeenCalled();
});
it('lost acknowledgements recover with the same durable account key after reopening storage and returning to A',async()=>{
 handler=config=>Promise.reject(failure(config,config.method==='get'?404:undefined));
 await expect(betaWrite('general_chat','/chatbot/chat',body)).rejects.toThrow('Synthetic lost acknowledgement');
 const original=await journal.readIntent(scope,'general_chat');expect(original.state).toBe('uncertain');await journal.closeJournal();
 setSessionUser(b);expect(await clientJournal.read('general_chat')).toBeNull();setSessionUser(a);
 handler=config=>Promise.resolve(response(config,config.url.includes('/requests/')?completed:{answer:'Recovered owned answer'}));
 expect((await betaWrite('general_chat','/chatbot/chat',body,{resume:true})).data.answer).toBe('Recovered owned answer');
 const recovered=await journal.readIntent(scope,'general_chat');expect(recovered).toMatchObject({key:original.key,state:'completed',operation_id:'operation-7'});
 expect(recovered).not.toHaveProperty('sessionRevision');expect(seen.filter(c=>c.method==='post')).toHaveLength(1);
 expect(seen.filter(c=>c.method==='post')[0].headers['Idempotency-Key']).toBe(original.key);
});
it.each(['write','attempt'])('%s cannot create an intent if identity changes while hashing',async name=>{
 const gate=deferred();vi.spyOn(crypto.subtle,'digest').mockReturnValue(gate.promise);
 const run=await prepare(name),outcome=observe(run());setSessionUser(b);setSessionUser(a);gate.resolve(new Uint8Array(32).buffer);
 expect((await outcome).error).toMatchObject({code:'beta_identity_changed'});expect(await journal.localIntents(scope)).toEqual([]);expect(seen).toEqual([]);
});
it('an identity change during a journal completion transaction aborts the update',async()=>{
 const request=await held('write'),put=IDBObjectStore.prototype.put;
 vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(value,...rest){const result=put.call(this,value,...rest);if(value.state==='completed'){setSessionUser(b);setSessionUser(a);}return result;});
 request.gate.resolve(response(request.config,completed));expect((await request.outcome).error).toMatchObject({code:'beta_identity_changed'});
 expect(await journal.localIntents(scope)).toEqual(request.before);expect(seen).toHaveLength(1);expect(updated).not.toHaveBeenCalled();
});
it('an identity change during initial intent persistence aborts before paid dispatch',async()=>{
 const put=IDBObjectStore.prototype.put;
 vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(value,...rest){const result=put.call(this,value,...rest);setSessionUser(b);setSessionUser(a);return result;});
 await expect(betaWrite('general_chat','/chatbot/chat',body)).rejects.toMatchObject({code:'beta_identity_changed'});
 expect(await journal.localIntents(scope)).toEqual([]);expect(seen).toEqual([]);
});
