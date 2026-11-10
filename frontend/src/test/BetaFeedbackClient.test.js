import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {webcrypto} from 'node:crypto';
import {TextEncoder} from 'node:util';
import api,{setSessionUser} from '../services/api';
import * as journal from '../services/betaJournal';
import {betaScope} from '../services/betaClient';
import {submitFeedback,recoverFeedback,feedbackIntent,withdrawFeedback,feedbackStatus,feedbackOperations} from '../services/betaFeedback';
const missing=()=>Object.assign(new Error('missing'),{response:{status:404}});
const body={consent:true,answers:{overall:4,suggestions:'Private feedback text'}};
const receipt={id:'owned',state:'submitted',answers:body.answers};
beforeEach(()=>{vi.stubGlobal('indexedDB',new IDBFactory());vi.stubGlobal('crypto',webcrypto);vi.stubGlobal('TextEncoder',TextEncoder);setSessionUser({id:7,role:'learner',beta_participant_id:'participant-7'});vi.spyOn(api,'get').mockRejectedValue(missing());vi.spyOn(api,'post').mockResolvedValue({data:{feedback:receipt},status:201});});
afterEach(async()=>{await journal.closeJournal();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('admits one POST across concurrent callers with stable key and separate metadata-only storage',async()=>{
 const outcomes=await Promise.allSettled(Array.from({length:16},()=>submitFeedback(body)));expect(outcomes.some(r=>r.status==='fulfilled')).toBe(true);expect(api.post).toHaveBeenCalledTimes(1);
 const record=await feedbackIntent();expect(JSON.stringify(record)).not.toContain('Private feedback');expect(record.fingerprint).toMatch(/^[a-f0-9]{64}$/);expect(record.key).toBe(api.post.mock.calls[0][2].headers['Idempotency-Key']);expect(api.post.mock.calls[0][2].baseURL).toBe('/api');expect(api.post.mock.calls[0][2].headers['X-Beta-Participant']).toBe('participant-7');expect(await journal.localIntents(betaScope())).toEqual([]);
});
it('refresh only recovers via GET; a lost acknowledgement retains the original key',async()=>{
 api.post.mockRejectedValueOnce(new Error('lost'));await expect(submitFeedback(body)).rejects.toThrow('lost');const first=await feedbackIntent();await journal.closeJournal();
 await expect(recoverFeedback()).rejects.toThrow();expect(api.post).toHaveBeenCalledTimes(1);await expect(submitFeedback(body)).rejects.toMatchObject({code:'beta_feedback_recovery_required'});
 await expect(submitFeedback({...body,answers:{overall:1}},{retry:true})).rejects.toMatchObject({code:'beta_feedback_recovery_required'});
 await submitFeedback(body,{retry:true});expect(api.post.mock.calls[1][2].headers['Idempotency-Key']).toBe(first.key);
 api.get.mockResolvedValue({data:{feedback:receipt}});expect(await recoverFeedback()).toEqual(receipt);expect(api.post).toHaveBeenCalledTimes(2);
});
it('uses a verified owned receipt after lost acknowledgement, never claims an unsaved draft was submitted',async()=>{
 api.post.mockRejectedValue(new Error('outage'));api.get.mockResolvedValue({data:{receipt:{...receipt,answers:{overall:1}}}});expect((await submitFeedback(body)).answers.overall).toBe(1);expect(api.post).toHaveBeenCalledTimes(1);
});
it('does not automatically retry on outages or reset keys for expired receipts',async()=>{
 api.post.mockRejectedValue(new Error('outage'));await expect(submitFeedback(body)).rejects.toThrow();api.get.mockRejectedValue({response:{status:503}});await expect(submitFeedback(body,{retry:true})).rejects.toMatchObject({code:'beta_feedback_recovery_required'});expect(api.post).toHaveBeenCalledTimes(1);
});
it('allows an explicitly corrected draft only after a typed canonical validation rejection',async()=>{
 api.post.mockRejectedValueOnce({response:{status:400,data:{code:'beta_feedback_invalid_input'}}});await expect(submitFeedback(body)).rejects.toBeDefined();const first=await feedbackIntent();expect(first.state).toBe('failed');
 await submitFeedback({...body,answers:{overall:3,suggestions:'Corrected'}});expect(api.post).toHaveBeenCalledTimes(2);expect((await feedbackIntent()).key).not.toBe(first.key);
});
it('account switching isolates stored identifiers and discards a late response',async()=>{
 let finish;api.post.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const pending=submitFeedback(body);await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));const original=await feedbackIntent();setSessionUser({id:8,role:'learner',beta_participant_id:'participant-8'});finish({data:{feedback:receipt}});await expect(pending).rejects.toMatchObject({code:'beta_identity_changed'});expect(await feedbackIntent()).toBeNull();setSessionUser({id:7,role:'learner',beta_participant_id:'participant-7'});expect((await feedbackIntent()).key).toBe(original.key);
});
it('fails closed without durable storage and protects late withdrawal responses',async()=>{
 vi.stubGlobal('indexedDB',undefined);await expect(submitFeedback(body)).rejects.toMatchObject({code:'beta_storage_unavailable'});expect(api.post).not.toHaveBeenCalled();
 let finish;api.post.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const p=withdrawFeedback('owned');setSessionUser(null);finish({data:{feedback:receipt}});await expect(p).rejects.toMatchObject({code:'beta_identity_changed'});
});
it.each(['status','operations','recovery','submission','withdrawal'])('discards late %s across a rapid 7 -> 8 -> 7 switch while preserving the original key',async action=>{
 if(action==='recovery')await submitFeedback(body);
 const original=await feedbackIntent();let finish;
 const held=()=>new Promise(resolve=>{finish=resolve;});
 if(['submission','withdrawal'].includes(action))api.post.mockImplementation(held);else api.get.mockImplementation(held);
 const pending=({status:feedbackStatus,operations:feedbackOperations,recovery:recoverFeedback,submission:()=>submitFeedback(body),withdrawal:()=>withdrawFeedback('owned')})[action]();
 const rejected=expect(pending).rejects.toMatchObject({code:'beta_identity_changed'});
 await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));const record=original||await feedbackIntent();
 setSessionUser({id:8,role:'learner',beta_participant_id:'participant-8'});expect(await feedbackIntent()).toBeNull();
 setSessionUser({id:7,role:'learner',beta_participant_id:'participant-7'});finish({data:{feedback:receipt,receipt,operations:[]}});await rejected;
 if(record)expect((await feedbackIntent()).key).toBe(record.key);
});
