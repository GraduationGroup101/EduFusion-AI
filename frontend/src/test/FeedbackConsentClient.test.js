import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {webcrypto} from 'node:crypto';
import {TextEncoder} from 'node:util';
import api,{setSessionUser,getSessionRevision} from '../services/api';
import * as journal from '../services/betaJournal';
import {consentStatus,consentOffer,saveConsent,withdrawConsent,recoverConsent} from '../services/feedbackConsent';
const user=id=>({id,role:'learner',beta_participant_id:'participant-'+id});
const result={current:{id:'1',analytics:true},eligible:{analytics:true},processing_ready:true};
const missing=()=>({response:{status:404}});
const body={offer_id:'one-time',notice_version:'beta-feedback-processing-v2',notice_hash:'a'.repeat(64),language:'en',analytics:true,manual_review:false,text_review:false};
beforeEach(()=>{vi.stubGlobal('indexedDB',new IDBFactory());vi.stubGlobal('crypto',webcrypto);vi.stubGlobal('TextEncoder',TextEncoder);setSessionUser(user(7));vi.spyOn(api,'get').mockRejectedValue(missing());vi.spyOn(api,'post').mockResolvedValue({data:result});});
afterEach(async()=>{await journal.closeJournal();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('persists one account-scoped metadata-only identity across concurrent calls and refresh recovery',async()=>{
 const outcomes=await Promise.allSettled(Array.from({length:12},()=>saveConsent(body)));expect(outcomes.some(r=>r.status==='fulfilled')).toBe(true);expect(api.post).toHaveBeenCalledTimes(1);
 const config=api.post.mock.calls[0][2];expect(config.sessionRevision).toBe(getSessionRevision());expect(config.headers['X-Beta-Participant']).toBe('participant-7');
 await journal.closeJournal();api.get.mockResolvedValue({data:result});expect(await recoverConsent()).toEqual(result);expect(api.get.mock.calls.at(-1)[0]).toContain(config.headers['Idempotency-Key']);expect(api.post).toHaveBeenCalledTimes(1);
 const records=await journal.localIntents('feedback-consent-v2|learner:7:participant-7');expect(records).toHaveLength(1);expect(Object.keys(records[0]).sort()).toEqual(['created_at','fingerprint','id','key','scope','slot','state']);expect(JSON.stringify(records)).not.toContain('notice_hash');
});
it('lost acknowledgement recovers through GET and never authorizes another POST',async()=>{
 api.post.mockRejectedValue(new Error('lost ack'));api.get.mockResolvedValue({data:result});expect(await saveConsent(body)).toEqual(result);expect(await saveConsent(body,{retry:true})).toEqual(result);expect(api.post).toHaveBeenCalledTimes(1);
});
it('unconfirmed choices require explicit retry of the same offer/key and cannot be replaced by a new offer',async()=>{
 api.post.mockRejectedValueOnce(new Error('outage'));await expect(saveConsent(body)).rejects.toThrow('outage');
 const key=api.post.mock.calls[0][2].headers['Idempotency-Key'];await expect(saveConsent({...body,offer_id:'different'},{retry:true})).rejects.toMatchObject({code:'beta_feedback_recovery_required'});expect(api.post).toHaveBeenCalledTimes(1);
 await saveConsent(body,{retry:true});expect(api.post.mock.calls[1][2].headers['Idempotency-Key']).toBe(key);
});
it('a new explicitly reviewed offer gets a new identity; withdrawal is separate and bound to current revision',async()=>{
 await saveConsent(body);await saveConsent({...body,offer_id:'next-offer'});expect(api.post.mock.calls[1][2].headers['Idempotency-Key']).not.toBe(api.post.mock.calls[0][2].headers['Idempotency-Key']);
 await withdrawConsent('en','1');await withdrawConsent('en','2');expect(api.post.mock.calls[3][2].headers['Idempotency-Key']).not.toBe(api.post.mock.calls[2][2].headers['Idempotency-Key']);
});
it.each(['status','offer','choice','withdraw','recovery'])('rejects late %s success and error across A -> B -> A',async action=>{
 for(const failure of [false,true]){
  await journal.closeJournal();vi.stubGlobal('indexedDB',new IDBFactory());api.get.mockRejectedValue(missing());api.post.mockResolvedValue({data:result});
  if(action==='recovery'){api.post.mockResolvedValue({data:result});await saveConsent({...body,offer_id:'recover-'+failure});}
  let finish;const delayed=()=>new Promise((resolve,reject)=>{finish=value=>failure?reject(value):resolve(value);});
  if(['choice','withdraw','offer'].includes(action))api.post.mockImplementationOnce(delayed);else api.get.mockImplementationOnce(delayed);
  const run={status:consentStatus,offer:consentOffer,choice:()=>saveConsent({...body,offer_id:'delayed-'+failure}),withdraw:()=>withdrawConsent('en','late-'+failure),recovery:recoverConsent}[action];
  const pending=run(),rejected=expect(pending).rejects.toMatchObject({code:'beta_identity_changed'});
  await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));const before=await journal.localIntents('feedback-consent-v2|learner:7:participant-7');
  setSessionUser(user(8));expect(await recoverConsent()).toBeNull();setSessionUser(user(7));finish(failure?{response:{status:401}}:{data:result});await rejected;
  const after=await journal.localIntents('feedback-consent-v2|learner:7:participant-7');expect(after).toEqual(before);
  if(action==='choice')api.get.mockResolvedValue({data:result});
 }
});
