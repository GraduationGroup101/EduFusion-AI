import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {consentEn,consentAr} from '../src/i18n/feedbackConsent.js';
import {feedbackEn,feedbackAr} from '../src/i18n/betaFeedback.js';
const require=createRequire(import.meta.url),notice=require('../../backend/src/beta/feedbackProcessingNotice.json');
async function mock(context,{lang='en',enabled=true}={}){
 const s={identity:7,enabled,posts:[],records:new Map(),decisions:new Map(),offers:new Map(),sequence:0};
 const status=owner=>({notice,notice_version:notice.version,notice_hash:'a'.repeat(64),accepting:s.enabled,processing_ready:s.enabled,current:s.records.get(owner)||null,eligible:Object.fromEntries(['analytics','manual_review','text_review'].map(k=>[k,Boolean(s.enabled&&s.records.get(owner)?.[k])]))});
 await context.addInitScript(lang=>localStorage.setItem('edufusion:lang',lang),lang);
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!=='http://127.0.0.1:4177')return route.abort();if(!url.pathname.startsWith('/api/'))return route.continue();
  const owner=s.identity,path=url.pathname.slice(4);let body={},code=200;
  if(req.headers()['x-beta-participant']&&req.headers()['x-beta-participant']!=='participant-'+owner)return route.fulfill({status:403,json:{code:'beta_identity_changed'}});
  if(path==='/auth/me')body={user:{id:owner,role:'learner',display_name:'Synthetic',is_active:true},beta_participant:{id:'participant-'+owner}};
  else if(path==='/beta/me')body={participant:{id:'participant-'+owner},client:{ui_enabled:true,server_now:new Date().toISOString(),expires_at:new Date(Date.now()-86400000).toISOString(),expired:true,revoked:false,activation_held:true,launch_ready:false,financial_state:'budget_exhausted',tools:{},allowances:[],oral:null}};
  else if(path==='/beta/client/operations')body={operations:[],preparation:[],next_cursor:null};
  else if(path==='/beta/feedback/status')body={processing_consent:true,available:true,accepting:false,can_submit:false,has_submission:true,receipt:{id:randomUUID(),state:'submitted',consent_version:'beta-feedback-v1',submitted_at:new Date().toISOString(),answers_expires_at:new Date(Date.now()+86400000).toISOString(),receipt_expires_at:new Date(Date.now()+90*86400000).toISOString(),answers:{overall:4,usefulness:null,ease:null,feature_ratings:[],problems:[],problem_details:null,suggestions:'Saved v1 feedback'},operation:null}};
  else if(path==='/beta/feedback/consent/status')body=status(owner);
  else if(path.startsWith('/beta/feedback/consent/requests/')){
   if(s.decisions.has(owner+':'+path.split('/').at(-1)))body=status(owner);else{code=404;body={code:'beta_feedback_not_found'};}
  }else if(req.method()==='POST'&&path.startsWith('/beta/feedback/consent/')){
   const value=req.postDataJSON(),key=req.headers()['idempotency-key'];s.posts.push({owner,path,key,body:value});
   if(path.endsWith('/offer')){
    if(!s.enabled){code=403;body={code:'beta_feedback_processing_closed'};}
    else{const id=randomUUID();s.offers.set(id,{owner,prior:s.records.get(owner)?.id});body={...status(owner),offer_id:id,offer_expires_at:new Date(Date.now()+900000).toISOString(),feedback_id:null};}
   }else{
    const identity=owner+':'+key;
    if(!s.decisions.has(identity)){
     const offered=s.offers.get(value.offer_id),any=value.analytics||value.manual_review||value.text_review;
     if(any&&(!s.enabled||offered?.owner!==owner||offered.prior!==s.records.get(owner)?.id)){code=409;body={code:'beta_feedback_consent_stale'};}
     else{const withdrawn=path.endsWith('/withdraw');s.records.set(owner,{...value,id:String(++s.sequence),action:withdrawn?'withdrawn':'choice',analytics:withdrawn?false:value.analytics,manual_review:withdrawn?false:value.manual_review,text_review:withdrawn?false:value.text_review,expires_at:new Date(Date.now()+90*86400000).toISOString()});s.decisions.set(identity,true);}
    }
    if(code===200)body=status(owner);
    if(s.loseAck){s.loseAck=false;return route.abort();}
   }
  }else if(req.method()==='POST'){code=403;body={code:'no_ai_admission'};}
  const serialized=JSON.stringify(body);await s.delay?.({path,owner});return route.fulfill({status:code,contentType:'application/json',body:serialized});
 });return s;
}
async function prepare(page,d,n){
 const region=page.getByRole('region',{name:d['bfc.title']});await region.getByRole('button',{name:d['bfc.review'],exact:true}).click();
 for(const key of ['analytics','manual_review','text_review'])await expect(region.getByLabel(n[key],{exact:true})).not.toBeChecked();
 await expect(region.getByLabel(n.text_review,{exact:true})).toBeDisabled();await region.getByLabel(n.analytics,{exact:true}).check();await region.getByLabel(n.manual_review,{exact:true}).check();await expect(region.getByLabel(n.text_review,{exact:true})).toBeEnabled();
 await region.getByLabel(d['bfc.ack'],{exact:true}).check();await region.getByRole('button',{name:d['bfc.review'],exact:true}).click();return region;
}
for(const lang of ['en','ar'])for(const width of [360,1280])test('optional consent '+lang+' '+width+'px is separate, accessible and never opens AI',async({context,page})=>{
 const d=lang==='ar'?consentAr:consentEn,f=lang==='ar'?feedbackAr:feedbackEn,n=notice[lang],s=await mock(context,{lang,enabled:false});await page.setViewportSize({width,height:900});await page.goto('/dashboard/beta/feedback');
 const region=page.getByRole('region',{name:d['bfc.title']});await expect(region.getByText(d['bfc.closed'],{exact:true})).toBeVisible();await expect(region.getByText(d['bfc.draft'],{exact:true})).toBeVisible();await expect(region.getByRole('button',{name:d['bfc.review'],exact:true})).toHaveCount(0);await expect(page.getByText('Saved v1 feedback',{exact:true})).toBeVisible();expect(s.posts).toHaveLength(0);
 s.enabled=true;await region.getByRole('button',{name:f['bf.refresh'],exact:true}).click();await prepare(page,d,n);expect(s.posts.filter(x=>x.path.endsWith('/choice'))).toHaveLength(0);
 await region.getByRole('button',{name:d['bfc.confirm'],exact:true}).click();await expect(region.getByText(d['bfc.saved'],{exact:true})).toBeVisible();
 const posted=s.posts.find(x=>x.path.endsWith('/choice'));expect(posted.body).toMatchObject({notice_version:notice.version,language:lang,analytics:true,manual_review:true,text_review:false});expect(posted.key).toMatch(/^[a-f0-9-]{36}$/);
 await page.reload();await expect(region.getByText(d['bfc.saved'],{exact:true})).toBeVisible();await expect(page.getByText('Saved v1 feedback',{exact:true})).toBeVisible();await expect(page.locator('.beta-workspace')).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');
 const axe=await new AxeBuilder({page}).include('.beta-workspace').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(axe.violations).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await region.getByRole('button',{name:d['bfc.withdraw'],exact:true}).click();await expect(region.getByText(d['bfc.withdrawn'],{exact:true})).toBeVisible();expect(s.posts.every(x=>x.path.startsWith('/beta/feedback/consent/'))).toBe(true);
});
test('lost consent acknowledgement and refresh recover the same identity without a second decision POST',async({context,page})=>{
 const s=await mock(context);await page.goto('/dashboard/beta/feedback');const region=await prepare(page,consentEn,notice.en);s.loseAck=true;
 await region.getByRole('button',{name:consentEn['bfc.confirm'],exact:true}).click();await expect(region.getByText(consentEn['bfc.saved'],{exact:true})).toBeVisible();await page.reload();await expect(region.getByText(consentEn['bfc.saved'],{exact:true})).toBeVisible();
 const r=await page.evaluate(async()=>{const {recoverConsent}=await import('/src/services/feedbackConsent.js');return recoverConsent();});expect(r.current.analytics).toBe(true);expect(s.posts.filter(x=>x.path.endsWith('/choice'))).toHaveLength(1);
});
test('account changes discard a delayed previous consent response through A -> B -> A',async({context,page})=>{
 const s=await mock(context);s.records.set(7,{id:'old-seven',analytics:true,manual_review:false,text_review:false,action:'choice',expires_at:new Date(Date.now()+86400000).toISOString()});
 await page.goto('/dashboard/beta/feedback');const region=page.getByRole('region',{name:consentEn['bfc.title']});await expect(region.getByText(consentEn['bfc.saved'],{exact:true})).toBeVisible();
 let release,arrived;const held=new Promise(resolve=>{release=resolve;}),seen=new Promise(resolve=>{arrived=resolve;});s.delay=async({path,owner})=>{if(path==='/beta/feedback/consent/status'&&owner===7){arrived();await held;}};
 await page.evaluate(()=>{import('/src/services/feedbackConsent.js').then(m=>m.consentStatus()).catch(()=>{});});await seen;
 const switchTo=async id=>{s.identity=id;await page.evaluate(()=>{const c=new BroadcastChannel('edufusion-auth');c.postMessage({type:'login'});c.close();});await expect.poll(()=>page.evaluate(async()=>{const{getSessionUser}=await import('/src/services/api.js');return getSessionUser()?.id;})).toBe(id);};
 await switchTo(8);await expect(region.getByText(consentEn['bfc.none'],{exact:true})).toBeVisible();await expect(region.getByText(consentEn['bfc.saved'],{exact:true})).toHaveCount(0);
 s.records.delete(7);s.delay=null;await switchTo(7);await expect(region.getByText(consentEn['bfc.none'],{exact:true})).toBeVisible();release();await expect(region.getByText(consentEn['bfc.saved'],{exact:true})).toHaveCount(0);expect(s.posts).toHaveLength(0);
});
