import { it, expect, vi } from 'vitest';
import api, { adminService, clearSession, getSessionUser, getSessionRevision, lectureScribeService, peekReturnTo, setSessionUser, studentService } from '../services/api';
it('prediction reads use GET and explicit regeneration uses POST without provider credentials', async () => {
  const adapter = api.defaults.adapter, seen = [];
  api.defaults.adapter = async config => { seen.push(config); return {data:{},status:200,statusText:'OK',headers:{},config}; };
  try {
    await studentService.getPrediction({code_module:'DEMO',code_presentation:'2026'});
    await studentService.getPrediction({code_module:'DEMO',code_presentation:'2026',force:1});
    expect(seen.map(config => config.method)).toEqual(['get','post']);
    expect(seen.every(config => !config.headers['X-Service-Key'] && !config.headers['X-Gateway-Key'])).toBe(true);
  } finally { api.defaults.adapter = adapter; }
});
it('relies on the session cookie: no bearer token, and the same-origin header on every request', async () => {
  const seen=[];
  const adapter=api.defaults.adapter;
  api.defaults.adapter=async(config)=>{seen.push(config.headers);return {data:{},status:200,statusText:'OK',headers:{},config};};
  try {
    localStorage.setItem('token','legacy');
    await api.post('/health');
    expect(seen[0].Authorization).toBeUndefined();
    expect(seen[0]['X-Requested-With']).toBe('XMLHttpRequest');
    clearSession();
    expect(localStorage.getItem('token')).toBeNull();
  } finally { api.defaults.adapter=adapter; }
});
it('a rejected session remembers the page so sign-in can return to it', async () => {
  const adapter=api.defaults.adapter,warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
  const replace=vi.fn();
  const original=window.location;
  Object.defineProperty(window,'location',{configurable:true,value:{...original,pathname:'/dashboard/oral-exam',search:'?job=7',replace}});
  api.defaults.adapter=async config=>{throw Object.assign(new Error('expired'),{config,response:{status:401}});};
  try {
    setSessionUser({id:5});
    await expect(api.get('/student/prediction')).rejects.toThrow('expired');
    expect(replace).toHaveBeenCalledWith('/login?expired=1');
    expect(peekReturnTo()).toBe('/dashboard/oral-exam?job=7');
    expect(getSessionUser()).toBeNull();
  } finally {
    Object.defineProperty(window,'location',{configurable:true,value:original});
    api.defaults.adapter=adapter;warn.mockRestore();sessionStorage.clear();
  }
});
it('an unrelated LectureScribe 502 preserves authentication and identifies the failed service',async()=>{
  const adapter=api.defaults.adapter,warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
  setSessionUser({id:3,role:'student'});
  api.defaults.adapter=async config=>{throw Object.assign(new Error('provider failed'),{config,response:{status:502}});};
  try {
    await expect(lectureScribeService.health()).rejects.toThrow('provider failed');
    expect(getSessionUser()).toEqual({id:3,role:'student'});
    expect(warn).toHaveBeenCalledWith('API request failed: '+JSON.stringify({category:'service_unavailable',status:502,service:'lecture-scribe'}));
  } finally {api.defaults.adapter=adapter;warn.mockRestore();localStorage.clear();}
});
it('keeps the clock idempotency key after an uncertain result', async () => {
  const keys=[];let attempts=0;
  api.defaults.adapter=async(config)=>{keys.push(config.headers['Idempotency-Key']);if(attempts++===0)throw new Error('connection lost');return {data:{},status:200,statusText:'OK',headers:{},config};};
  setSessionUser({id:1});
  await expect(adminService.tickAllClocks(1)).rejects.toThrow();
  await adminService.tickAllClocks(1);
  expect(keys[0]).toBe(keys[1]);expect(sessionStorage.length).toBe(0);
});
it('a stale feedback 401 cannot clear or redirect a new session, including a switch back',async()=>{
 const adapter=api.defaults.adapter,warn=vi.spyOn(console,'warn').mockImplementation(()=>{}),replace=vi.fn(),original=window.location;
 Object.defineProperty(window,'location',{configurable:true,value:{...original,pathname:'/dashboard/beta/feedback',replace}});
 let finish;api.defaults.adapter=config=>new Promise((_resolve,reject)=>{finish=()=>reject(Object.assign(new Error('old session expired'),{config,response:{status:401}}));});
 try{
  setSessionUser({id:7,role:'learner',beta_participant_id:'participant-7'});const request=api.get('/beta/feedback/status',{sessionRevision:getSessionRevision()});const rejected=expect(request).rejects.toThrow('old session expired');await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));
  setSessionUser({id:8,role:'learner',beta_participant_id:'participant-8'});setSessionUser({id:7,role:'learner',beta_participant_id:'participant-7'});finish();await rejected;
  expect(getSessionUser().id).toBe(7);expect(replace).not.toHaveBeenCalled();expect(peekReturnTo()).toBeNull();
 }finally{Object.defineProperty(window,'location',{configurable:true,value:original});api.defaults.adapter=adapter;warn.mockRestore();setSessionUser(null);}
});
it('rejects an explicitly stale revision before the adapter without affecting the current session',async()=>{
 const adapter=api.defaults.adapter,send=vi.fn(),warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
 try{
  setSessionUser({id:7,role:'learner',beta_participant_id:'participant-7'});const revision=getSessionRevision();
  setSessionUser(null);setSessionUser({id:7,role:'learner',beta_participant_id:'participant-7'});api.defaults.adapter=send;
  await expect(api.post('/oral-exam/sessions/owned/start',{}, {sessionRevision:revision})).rejects.toMatchObject({code:'beta_identity_changed'});
  expect(send).not.toHaveBeenCalled();expect(getSessionUser().id).toBe(7);
 }finally{api.defaults.adapter=adapter;warn.mockRestore();setSessionUser(null);}
});
