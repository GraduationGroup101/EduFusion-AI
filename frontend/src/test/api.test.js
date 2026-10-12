import { it, expect, vi } from 'vitest';
import api, { adminService, lectureScribeService, studentService } from '../services/api';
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
it('uses the current stored token and removes an obsolete default', async () => {
  const seen=[];
  api.defaults.adapter=async(config)=>{seen.push(config.headers.Authorization);return {data:{},status:200,statusText:'OK',headers:{},config};};
  api.defaults.headers.common.Authorization='Bearer obsolete';
  localStorage.setItem('token','new');await api.get('/health');
  localStorage.removeItem('token');await api.get('/health');
  expect(seen).toEqual(['Bearer new',undefined]);
});
it('an unrelated LectureScribe 502 preserves authentication and identifies the failed service',async()=>{
  const adapter=api.defaults.adapter,warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
  localStorage.setItem('token','healthy-exam-auth');
  api.defaults.adapter=async config=>{throw Object.assign(new Error('provider failed'),{config,response:{status:502}});};
  try {
    await expect(lectureScribeService.health()).rejects.toThrow('provider failed');
    expect(localStorage.getItem('token')).toBe('healthy-exam-auth');
    expect(warn).toHaveBeenCalledWith('API request failed: '+JSON.stringify({category:'service_unavailable',status:502,service:'lecture-scribe'}));
  } finally {api.defaults.adapter=adapter;warn.mockRestore();localStorage.clear();}
});
it('keeps the clock idempotency key after an uncertain result', async () => {
  const keys=[];let attempts=0;
  api.defaults.adapter=async(config)=>{keys.push(config.headers['Idempotency-Key']);if(attempts++===0)throw new Error('connection lost');return {data:{},status:200,statusText:'OK',headers:{},config};};
  localStorage.setItem('user',JSON.stringify({id:1}));
  await expect(adminService.tickAllClocks(1)).rejects.toThrow();
  await adminService.tickAllClocks(1);
  expect(keys[0]).toBe(keys[1]);expect(sessionStorage.length).toBe(0);
});

it.each([403,503])('a %s denial/outage preserves the signed-in session',async status=>{
  const adapter=api.defaults.adapter,warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
  localStorage.setItem('token','synthetic-session');localStorage.setItem('user',JSON.stringify({id:1001,role:'student'}));
  api.defaults.adapter=async config=>{throw Object.assign(new Error('synthetic failure'),{config,response:{status,data:{error:'Service unavailable'}}});};
  try{await expect(api.get('/student/prediction')).rejects.toThrow('synthetic failure');expect(localStorage.getItem('token')).toBe('synthetic-session');expect(JSON.parse(localStorage.getItem('user')).id).toBe(1001);}
  finally{api.defaults.adapter=adapter;warn.mockRestore();localStorage.clear();}
});
