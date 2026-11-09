import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {webcrypto} from 'node:crypto';
import {TextEncoder} from 'node:util';
import api,{setSessionUser} from '../services/api';
import * as journal from '../services/betaJournal';
import {betaWrite,betaRead,betaOral,betaAttempt,betaScope} from '../services/betaClient';
const missing=()=>Object.assign(new Error('missing'),{response:{status:404}});
beforeEach(()=>{vi.stubGlobal('indexedDB',new IDBFactory());vi.stubGlobal('crypto',webcrypto);vi.stubGlobal('TextEncoder',TextEncoder);setSessionUser({id:7,role:'learner',beta_participant_id:'participant-7'});vi.spyOn(api,'get').mockRejectedValue(missing());vi.spyOn(api,'post').mockResolvedValue({status:202,data:{operation_id:'operation-7'}});});
afterEach(async()=>{await journal.closeJournal();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('serializes concurrent tabs before dispatch and retains metadata across a module reload',async()=>{
 const claims=await Promise.all(Array.from({length:24},()=>journal.claimIntent(betaScope(),'general_chat','hash')));
 expect(claims.filter(c=>c.created)).toHaveLength(1);expect(new Set(claims.map(c=>c.record.key)).size).toBe(1);
 await journal.closeJournal();vi.resetModules();const reloaded=await import('../services/betaJournal');
 expect((await reloaded.readIntent(betaScope(),'general_chat')).key).toBe(claims[0].record.key);await reloaded.closeJournal();
});
it('makes one POST for competing same-slot requests and only GETs when recovering',async()=>{
 const results=await Promise.allSettled(Array.from({length:12},()=>betaWrite('general_chat','/chatbot/chat',{question:'private question'})));
 expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);expect(api.post).toHaveBeenCalledTimes(1);
 const config=api.post.mock.calls[0][2];expect(config.baseURL).toBe('/api');expect(config.headers['X-Beta-Participant']).toBe('participant-7');expect(config.headers['Idempotency-Key']).toMatch(/^[a-f0-9-]{36}$/);
 await expect(betaWrite('general_chat','/chatbot/chat',{question:'different'})).rejects.toMatchObject({code:'beta_recovery_required'});expect(api.post).toHaveBeenCalledTimes(1);
 const stored=await journal.localIntents(betaScope());expect(JSON.stringify(stored)).not.toContain('private question');expect(Object.keys(stored[0]).sort()).toEqual(['created_at','fingerprint','id','key','operation_id','scope','slot','state'].sort());
});
it('keeps a lost acknowledgement uncertain; explicit exact retry uses the original key',async()=>{
 api.post.mockRejectedValueOnce(new Error('lost acknowledgement'));
 await expect(betaWrite('document_ingest','/chatbot/documents?filename=a.txt','secret')).rejects.toThrow();const record=await journal.readIntent(betaScope(),'document_ingest');expect(record.state).toBe('uncertain');
 await expect(betaWrite('document_ingest','/chatbot/documents?filename=a.txt','secret')).rejects.toMatchObject({code:'beta_recovery_required'});
 await expect(betaWrite('document_ingest','/chatbot/documents?filename=b.txt','secret',{resume:true})).rejects.toMatchObject({code:'beta_recovery_required'});
 expect(api.post).toHaveBeenCalledTimes(1);
 await betaWrite('document_ingest','/chatbot/documents?filename=a.txt','secret',{resume:true});expect(api.post.mock.calls[1][2].headers['Idempotency-Key']).toBe(record.key);
});
it('reopens completed receipts instead of calling the producer again',async()=>{
 await betaWrite('general_chat','/chatbot/chat',{question:'same'});api.get.mockImplementation(async path=>path.includes('/requests/')?{data:{operation:{id:'owned',status:'completed'}}}:{data:{answer:'saved'},status:200});
 expect((await betaWrite('general_chat','/chatbot/chat',{question:'same'})).data.answer).toBe('saved');expect(api.post).toHaveBeenCalledTimes(1);
});
it.each(['beta_budget_exhausted','beta_quota_exhausted','beta_trial_expired','beta_revoked','beta_financially_blocked'])('retains the key on %s without claiming a refund or result',async code=>{
 api.post.mockRejectedValue({response:{status:403,data:{code}}});await expect(betaWrite('general_chat','/chatbot/chat',{question:'a'})).rejects.toBeDefined();const record=await journal.readIntent(betaScope(),'general_chat');expect(record).toMatchObject({state:'uncertain',error_code:code});await expect(journal.newIntent(betaScope(),'general_chat')).rejects.toMatchObject({code:'beta_recovery_required'});
});
it('fails closed when durable storage is unavailable, before POST',async()=>{vi.stubGlobal('indexedDB',undefined);await expect(betaWrite('general_chat','/chatbot/chat',{question:'a'})).rejects.toMatchObject({code:'beta_storage_unavailable'});expect(api.post).not.toHaveBeenCalled();});
it('cannot carry an intent across account switches',async()=>{const hash=await journal.fingerprint({a:1});await journal.claimIntent(betaScope(),'general_chat',hash);setSessionUser({id:8,role:'learner',beta_participant_id:'participant-8'});expect(await journal.readIntent(betaScope(),'general_chat')).toBeNull();setSessionUser(null);await expect(betaWrite('general_chat','/chatbot/chat',{})).rejects.toMatchObject({code:'beta_identity_changed'});expect(api.post).not.toHaveBeenCalled();});
it('discards a late paid response after the authenticated account changes',async()=>{let finish;api.post.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const pending=betaWrite('general_chat','/chatbot/chat',{question:'same'});await vi.waitFor(()=>expect(api.post).toHaveBeenCalledTimes(1));setSessionUser({id:8,role:'learner',beta_participant_id:'participant-8'});finish({status:200,data:{answer:'old account answer'}});await expect(pending).rejects.toMatchObject({code:'beta_identity_changed'});expect(await journal.readIntent(betaScope(),'general_chat')).toBeNull();});
it('discards a late completed-result recovery after an account switch',async()=>{await betaWrite('general_chat','/chatbot/chat',{question:'same'});let finish;api.get.mockImplementation(path=>path.includes('/requests/')?Promise.resolve({data:{operation:{id:'owned',status:'completed'}}}):new Promise(resolve=>{finish=resolve;}));const pending=betaWrite('general_chat','/chatbot/chat',{question:'same'});await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));setSessionUser({id:8,role:'learner',beta_participant_id:'participant-8'});finish({status:200,data:{answer:'old account saved result'}});await expect(pending).rejects.toMatchObject({code:'beta_identity_changed'});expect(api.post).toHaveBeenCalledTimes(1);});
it('hashes paths, file bytes, names and sorted payloads without saving the content',async()=>{const a=new File(['secret'],'a.txt',{type:'text/plain'}),b=new File(['changed'],'a.txt',{type:'text/plain'});expect(await journal.fingerprint(a)).not.toBe(await journal.fingerprint(b));expect(await journal.fingerprint(a)).not.toBe(await journal.fingerprint(new File(['secret'],'b.txt',{type:'text/plain'})));expect(await journal.fingerprint({b:2,a:1})).toBe(await journal.fingerprint({a:1,b:2}));});
it('encodes owned read IDs and only uses same-origin Oral actions',async()=>{api.get.mockResolvedValue({data:{}});await betaRead.oral('../foreign?x=1');await betaOral.start('owned');await betaOral.end('owned');await betaOral.feedback('owned');expect(api.get.mock.calls[0][0]).toBe('/oral-exam/sessions/..%2Fforeign%3Fx%3D1');expect(api.post.mock.calls.every(c=>c[2].baseURL==='/api')).toBe(true);});
it('uses a stable key for deterministic saved-quiz grading',async()=>{api.post.mockResolvedValue({data:{attempt:{score:1,total:1}}});await betaAttempt('quiz',{q:true});await betaAttempt('quiz',{q:true});expect(api.post.mock.calls[0][2].headers['Idempotency-Key']).toBe(api.post.mock.calls[1][2].headers['Idempotency-Key']);});
