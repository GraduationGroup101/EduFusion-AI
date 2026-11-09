import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {webcrypto} from 'node:crypto';
import {TextEncoder} from 'node:util';
import api,{setSessionUser} from '../services/api';
import {adminFeedback as service} from '../services/feedbackAdmin';
import {closeJournal} from '../services/betaJournal';
const body={id:'case-id',purpose:'quality_review',version:0,state:'reviewing',category:'content_quality',note:'PRIVATE INTERNAL NOTE'};
beforeEach(()=>{vi.stubGlobal('indexedDB',new IDBFactory());vi.stubGlobal('crypto',webcrypto);vi.stubGlobal('TextEncoder',TextEncoder);setSessionUser({id:7,role:'admin'});vi.spyOn(api,'get').mockResolvedValue({data:{enabled:true}});vi.spyOn(api,'post').mockImplementation(async(path)=>({data:path.endsWith('/command')?{response:null}:{id:'case-id',version:1,state:'reviewing'}}));});
afterEach(async()=>{await closeJournal();vi.restoreAllMocks();vi.unstubAllGlobals();setSessionUser(null);});
it('uses durable account-scoped keys with no notes or answers persisted, and admits one concurrent mutation',async()=>{
 await Promise.allSettled(Array.from({length:12},()=>service.update(body)));expect(api.post.mock.calls.filter(([path])=>path.endsWith('/update'))).toHaveLength(1);
 const stored=await service.local();expect(stored[0].scope).toBe('feedback-admin-v1|7');expect(JSON.stringify(stored)).not.toContain('PRIVATE INTERNAL NOTE');expect(api.post.mock.calls[0][2].headers['X-Feedback-Admin']).toBe('7');
});
it('resolves lost acknowledgements by receipt and never automatically sends another update',async()=>{
 api.post.mockImplementation(async(path)=>{if(path.endsWith('/update'))throw new Error('lost');return {data:{response:{id:'case-id',version:1,state:'reviewing'}}};});expect((await service.update(body)).version).toBe(1);expect(api.post.mock.calls.filter(([path])=>path.endsWith('/update'))).toHaveLength(1);
});
it('rejects changed pending content and preserves each Admin request identity across switching',async()=>{
 api.post.mockImplementation(async(path)=>{if(path.endsWith('/update'))throw new Error('outage');return {data:{response:null}};});await expect(service.update(body)).rejects.toThrow();const first=(await service.local())[0];await expect(service.update({...body,note:'changed'})).rejects.toMatchObject({code:'beta_feedback_admin_recovery_required'});
 setSessionUser({id:8,role:'admin'});expect(await service.local()).toEqual([]);await expect(service.recover(first,'quality_review')).rejects.toMatchObject({code:'beta_feedback_admin_identity_changed'});setSessionUser({id:7,role:'admin'});expect((await service.local())[0].key).toBe(first.key);
});
it.each(['report','queue','inspect','audit','update'])('fences delayed %s replies across rapid Admin switching',async command=>{
 let finish;api.post.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const pending=command==='update'?service.update(body):command==='inspect'?service.inspect('case-id','quality_review',true):service[command]('quality_review');const rejected=expect(pending).rejects.toMatchObject({code:'beta_feedback_admin_identity_changed'});await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));setSessionUser({id:8,role:'admin'});setSessionUser({id:7,role:'admin'});finish({data:{PRIVATE:'old response'}});await rejected;
});
it('refuses participant credentials and fails closed before writing without durable storage',async()=>{
 setSessionUser({id:8,role:'learner'});await expect(service.status()).rejects.toMatchObject({code:'beta_feedback_admin_identity_changed'});setSessionUser({id:7,role:'admin'});vi.stubGlobal('indexedDB',undefined);await expect(service.update(body)).rejects.toMatchObject({code:'beta_storage_unavailable'});expect(api.post).not.toHaveBeenCalled();
});
