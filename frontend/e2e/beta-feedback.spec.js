import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {feedbackEn,feedbackAr} from '../src/i18n/betaFeedback.js';
const id='77777777-7777-4777-8777-777777777777';
const receiptId=owner=>'00000000-0000-4000-8000-'+String(owner).padStart(12,'0');
const deferred=()=>{let resolve;const promise=new Promise(yes=>{resolve=yes;});return {promise,resolve};};
const stored=(owner,text)=>({key:receiptId(owner),receipt:{id:receiptId(owner),submitted_at:new Date().toISOString(),answers_expires_at:new Date(Date.now()+90*86400000).toISOString(),receipt_expires_at:new Date(Date.now()+180*86400000).toISOString(),state:'submitted',answers:{overall:4,usefulness:null,ease:null,language:'en',feature_ratings:[],problems:[],problem_details:null,suggestions:text},operation:null}});
async function mock(context,{lang='en',enabled=true,participant=true}={}){
 const state={posts:[],reads:[],identity:7,records:new Map(),enabled};
 await context.addInitScript(lang=>localStorage.setItem('edufusion:lang',lang),lang);
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());if(u.origin!=='http://127.0.0.1:4177')return route.abort();if(!u.pathname.startsWith('/api/'))return route.continue();
  const path=u.pathname.slice(4);await state.beforeAdmission?.({path,request:req});
  const identity=state.identity,record=state.records.get(identity);let body={},status=200;state.reads.push(path);
  // Match the canonical server's shared-cookie/header fence. A queued request
  // from account 7 cannot become account 8's submission when the cookie changes.
  if(req.headers()['x-beta-participant']&&req.headers()['x-beta-participant']!=='participant-'+identity)return route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({code:'beta_identity_changed'})});
  if(path==='/auth/me')body={user:{id:state.identity,role:'learner',display_name:'Synthetic learner',is_active:true},...(participant?{beta_participant:{id:'participant-'+state.identity}}:{})};
  else if(path==='/beta/me')body={participant:{id:'participant-'+state.identity},client:{ui_enabled:true,server_now:new Date().toISOString(),expires_at:new Date(Date.now()-86400000).toISOString(),expired:true,revoked:false,activation_held:true,launch_ready:false,financial_state:'budget_exhausted',tools:{},allowances:[],oral:null}};
  else if(path==='/beta/client/operations')body={operations:[],preparation:[],next_cursor:null};
  else if(path==='/beta/feedback/status')body={available:true,accepting:state.enabled,can_submit:state.enabled&&!record,has_submission:Boolean(record),receipt:record?.receipt||null};
  else if(path==='/beta/feedback/operations')body={operations:[{id,feature:'general_message',status:'committed',created_at:new Date().toISOString()}],next_cursor:null};
  else if(path.startsWith('/beta/feedback/requests/')){status=record?.key===path.split('/').at(-1)?200:404;body=status===200?{feedback:record.receipt}:{code:'beta_feedback_not_found'};}
  else if(req.method()==='POST'){
   const b=req.postDataJSON(),key=req.headers()['idempotency-key'];state.posts.push({path,key,body:b,identity:state.identity});
   if(path.endsWith('/withdraw')){if(record?.receipt.id!==path.split('/').at(-2)){status=404;body={code:'beta_feedback_not_found'};}else{record.receipt={...record.receipt,state:'withdrawn',answers:null,operation:null};body={feedback:record.receipt};}}
   else if(path==='/beta/feedback'){
    if(record){body={code:'beta_feedback_already_submitted'};status=409;}
    else{const receipt={...stored(identity,'').receipt,answers:b.answers,operation:b.operation_id?{id:b.operation_id,feature:'general_message'}:null};state.records.set(identity,{key,receipt});body={feedback:receipt};status=201;}
   }else{body={code:'paid_route_forbidden'};status=403;}
  }
  const serialized=JSON.stringify(body),override=await state.holdResponse?.({path,identity,request:req});
  return route.fulfill({status:override?.status??status,contentType:'application/json',body:override?JSON.stringify(override.body):serialized});
 });return state;
}
async function fill(page,d){await page.getByLabel(d['bf.overall']+' *',{exact:true}).selectOption('4');await page.getByLabel(d['bf.consent'],{exact:true}).check();}
for(const lang of ['en','ar'])for(const width of [360,1280])test(`feedback ${lang} ${width}px consent, recovery, withdrawal and accessibility`,async({context,page})=>{
 const d=lang==='ar'?feedbackAr:feedbackEn,state=await mock(context,{lang});await page.setViewportSize({width,height:900});await page.goto('/dashboard/beta/feedback');const ws=page.locator('.beta-workspace');await expect(ws).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');await expect(ws).toHaveAttribute('lang',lang);
 await expect(page.getByLabel(d['bf.overall']+' *',{exact:true})).toBeVisible();expect(state.reads).not.toContain('/beta/feedback/operations');
 await page.getByRole('button',{name:d['bf.review'],exact:true}).click();expect(state.posts).toHaveLength(0);await expect(page.getByRole('heading',{name:d['bf.reviewTitle']})).toHaveCount(0);
 const axe=async()=>{const r=await new AxeBuilder({page}).include('.beta-workspace').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(r.violations).toEqual([]);};await axe();
 await fill(page,d);await page.getByLabel(d['bf.suggestions'],{exact:true}).fill(lang==='ar'?'\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0644\u0644\u062a\u062d\u0633\u064a\u0646':'Synthetic improvement');await page.getByRole('button',{name:d['bf.review'],exact:true}).click();await expect(page.getByRole('heading',{name:d['bf.reviewTitle']})).toBeFocused();await page.keyboard.press('Tab');await expect(page.getByRole('button',{name:d['bf.submit'],exact:true})).toBeFocused();await page.keyboard.press('Enter');await expect(page.getByRole('heading',{name:d['bf.saved']})).toBeVisible();
 expect(state.posts).toHaveLength(1);expect(state.posts[0].body.operation_id).toBeNull();expect(state.posts[0].body.answers.language).toBe(lang);expect(state.posts[0].key).toMatch(/^[a-f0-9-]{36}$/);expect(Object.keys(state.posts[0].body).sort()).toEqual(['answers','consent','consent_version','operation_id','survey_version']);
 state.enabled=false;await page.reload();await expect(page.getByRole('heading',{name:d['bf.saved']})).toBeVisible();expect(state.posts).toHaveLength(1);await axe();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(await ws.locator('h1,h2,form,article,textarea,select').evaluateAll(nodes=>nodes.filter(n=>{const r=n.getBoundingClientRect();return r.left< -1||r.right>innerWidth+1;}).map(n=>n.tagName))).toEqual([]);
 await page.screenshot({path:'../output/playwright/feedback-'+lang+'-'+width+'.png',fullPage:true});
 await page.getByRole('button',{name:d['bf.withdraw'],exact:true}).click();await page.getByRole('button',{name:d['bf.confirmWithdraw'],exact:true}).click();await expect(page.getByText(d['bf.withdrawn'],{exact:true})).toBeVisible();await axe();expect(state.posts.filter(p=>p.path==='/beta/feedback')).toHaveLength(1);
});
test('feedback concurrent tabs and browser refresh dispatch once, with no answer drafts in storage',async({context,page})=>{
 const state=await mock(context);await page.goto('/dashboard/beta/feedback');await expect(page.getByLabel(feedbackEn['bf.overall']+' *')).toBeVisible();const second=await context.newPage();await second.goto('/dashboard/beta/feedback');await expect(second.getByLabel(feedbackEn['bf.overall']+' *')).toBeVisible();
 const dispatch=p=>p.evaluate(async()=>{const {submitFeedback}=await import('/src/services/betaFeedback.js');try{await submitFeedback({survey_version:1,consent_version:'beta-feedback-v1',consent:true,operation_id:null,answers:{overall:4,usefulness:null,ease:null,language:'en',feature_ratings:[],problems:[],problem_details:null,suggestions:'Private synthetic feedback'}});return 'confirmed';}catch{return 'recover';}});
 await Promise.all([dispatch(page),dispatch(second)]);expect(state.posts).toHaveLength(1);await page.reload();await expect(page.getByText('Private synthetic feedback',{exact:true})).toBeVisible();expect(state.posts).toHaveLength(1);
 const stored=await page.evaluate(async()=>{const {feedbackIntent}=await import('/src/services/betaFeedback.js');const {journal}=await import('/src/services/betaClient.js');return {intent:await feedbackIntent(),ai:await journal.list(),local:Object.values(localStorage),session:Object.values(sessionStorage)};});expect(JSON.stringify(stored)).not.toContain('Private synthetic feedback');expect(stored.ai).toEqual([]);expect(stored.intent.key).toBe(state.posts[0].key);
});
test('feedback account switch hides previous answers and preserves separate retry IDs',async({context,page})=>{
 const state=await mock(context);await page.goto('/dashboard/beta/feedback');await fill(page,feedbackEn);await page.getByLabel(feedbackEn['bf.suggestions'],{exact:true}).fill('Owned feedback seven');await page.getByRole('button',{name:feedbackEn['bf.review'],exact:true}).click();await page.getByRole('button',{name:feedbackEn['bf.submit'],exact:true}).click();await expect(page.getByText('Owned feedback seven',{exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:feedbackEn['bf.saved'],exact:true})).toBeVisible();
 const switchTo=async value=>{state.identity=value;await page.evaluate(()=>{const c=new BroadcastChannel('edufusion-auth');c.postMessage({type:'login'});c.close();});await expect.poll(()=>page.evaluate(async()=>{const {getSessionUser}=await import('/src/services/api.js');return getSessionUser()?.id;})).toBe(value);};
 await switchTo(8);await expect(page.getByText('Owned feedback seven',{exact:true})).toHaveCount(0);await expect(page.getByLabel(feedbackEn['bf.overall']+' *')).toHaveValue('');expect(await page.evaluate(async()=>{const {feedbackIntent}=await import('/src/services/betaFeedback.js');return feedbackIntent();})).toBeNull();
 await switchTo(7);await expect(page.getByText('Owned feedback seven',{exact:true})).toBeVisible();expect(state.posts).toHaveLength(1);
 expect(await page.evaluate(async()=>{const {feedbackIntent}=await import('/src/services/betaFeedback.js');return (await feedbackIntent()).key;})).toBe(state.posts[0].key);
});
test('delayed auth responses and rapid switches clear old feedback before verification completes',async({context,page})=>{
 const state=await mock(context);for(const owner of [7,8,9])state.records.set(owner,stored(owner,'Owned feedback '+owner));
 await page.goto('/dashboard/beta/feedback');await expect(page.getByText('Owned feedback 7',{exact:true})).toBeVisible();
 const gate=deferred(),arrived=deferred();state.holdResponse=async({path,identity})=>{if(path==='/auth/me'&&identity===8){arrived.resolve();await gate.promise;}};
 const notify=()=>page.evaluate(()=>{const c=new BroadcastChannel('edufusion-auth');c.postMessage({type:'login'});c.close();});
 const current=()=>page.evaluate(async()=>{const {getSessionUser}=await import('/src/services/api.js');return getSessionUser()?.id??null;});
 state.identity=8;await notify();await arrived.promise;await expect(page.getByText('Owned feedback 7',{exact:true})).toHaveCount(0);await expect.poll(current).toBeNull();
 state.identity=9;await notify();await expect.poll(current).toBe(9);await expect(page.getByText('Owned feedback 9',{exact:true})).toBeVisible();gate.resolve();
 state.holdResponse=null;
 for(const next of [7,8,9,8,7]){state.identity=next;await notify();await expect.poll(current).toBe(next);await expect(page.getByText('Owned feedback '+next,{exact:true})).toBeVisible();for(const other of [7,8,9].filter(x=>x!==next))await expect(page.getByText('Owned feedback '+other,{exact:true})).toHaveCount(0);}
 expect(state.posts).toHaveLength(0);
});
test('a delayed old recovery is fenced even after switching back to the original account',async({context,page})=>{
 const state=await mock(context);state.records.set(7,stored(7,'Old seven response'));await page.goto('/dashboard/beta/feedback');await expect(page.getByText('Old seven response',{exact:true})).toBeVisible();
 const gate=deferred(),arrived=deferred();let taken=false;state.holdResponse=async({path,identity})=>{if(path==='/beta/feedback/status'&&identity===7&&!taken){taken=true;arrived.resolve();await gate.promise;}};
 await page.evaluate(()=>{window.oldFeedbackRead=import('/src/services/betaFeedback.js').then(m=>m.feedbackStatus()).then(()=> 'stale accepted',e=>e.code);});await arrived.promise;
 for(const next of [8,7]){state.identity=next;if(next===7)state.records.get(7).receipt={...state.records.get(7).receipt,state:'withdrawn',answers:null};await page.evaluate(()=>{const c=new BroadcastChannel('edufusion-auth');c.postMessage({type:'login'});c.close();});await expect.poll(()=>page.evaluate(async()=>{const {getSessionUser}=await import('/src/services/api.js');return getSessionUser()?.id;})).toBe(next);}
 await expect(page.getByText(feedbackEn['bf.withdrawn'],{exact:true})).toBeVisible();gate.resolve();expect(await page.evaluate(()=>window.oldFeedbackRead)).toBe('beta_identity_changed');await expect(page.getByText('Old seven response',{exact:true})).toHaveCount(0);expect(state.posts).toHaveLength(0);
});
test('an in-flight submission cannot be assigned to the next account; foreign recovery and withdrawal fail',async({context,page})=>{
 const state=await mock(context);await page.goto('/dashboard/beta/feedback');await fill(page,feedbackEn);await page.getByLabel(feedbackEn['bf.suggestions'],{exact:true}).fill('Queued seven feedback');await page.getByRole('button',{name:feedbackEn['bf.review'],exact:true}).click();
 const gate=deferred(),arrived=deferred();state.beforeAdmission=async({path,request})=>{if(path==='/beta/feedback'&&request.method()==='POST'){arrived.resolve();await gate.promise;}};
 await page.getByRole('button',{name:feedbackEn['bf.submit'],exact:true}).click();await arrived.promise;
 state.identity=8;await page.evaluate(()=>{const c=new BroadcastChannel('edufusion-auth');c.postMessage({type:'login'});c.close();});await expect.poll(()=>page.evaluate(async()=>{const {getSessionUser}=await import('/src/services/api.js');return getSessionUser()?.id;})).toBe(8);gate.resolve();
 await expect(page.getByLabel(feedbackEn['bf.overall']+' *')).toHaveValue('');await expect(page.getByText('Queued seven feedback',{exact:true})).toHaveCount(0);expect(state.records.has(8)).toBe(false);
 expect(await page.evaluate(async()=>{const m=await import('/src/services/betaFeedback.js');return {intent:await m.feedbackIntent(),recovery:await m.recoverFeedback(),withdrawal:await m.withdrawFeedback('00000000-0000-4000-8000-000000000007').then(()=> 'unexpected',e=>e.response.status)};})).toEqual({intent:null,recovery:null,withdrawal:404});
 expect(state.records.has(7)).toBe(false);expect(state.posts.filter(p=>p.path==='/beta/feedback')).toHaveLength(0);
});
test('a delayed old feedback 401 cannot sign out or redirect the new participant',async({context,page})=>{
 const state=await mock(context);state.records.set(7,stored(7,'Expired account seven response'));await page.goto('/dashboard/beta/feedback');await expect(page.getByText('Expired account seven response',{exact:true})).toBeVisible();
 const gate=deferred(),arrived=deferred();state.holdResponse=async({path,identity})=>{if(path==='/beta/feedback/status'&&identity===7){arrived.resolve();await gate.promise;return {status:401,body:{code:'unauthenticated'}};}};
 await page.evaluate(()=>{window.oldFeedbackRead=import('/src/services/betaFeedback.js').then(m=>m.feedbackStatus()).then(()=> 'stale accepted',e=>e.code);});await arrived.promise;
 state.identity=8;await page.evaluate(()=>{const c=new BroadcastChannel('edufusion-auth');c.postMessage({type:'login'});c.close();});await expect(page.getByLabel(feedbackEn['bf.overall']+' *')).toHaveValue('');gate.resolve();
 expect(await page.evaluate(()=>window.oldFeedbackRead)).toBe('beta_identity_changed');expect(await page.evaluate(async()=>{const {getSessionUser}=await import('/src/services/api.js');return getSessionUser()?.id;})).toBe(8);expect(new URL(page.url()).pathname).toBe('/dashboard/beta/feedback');await expect(page.getByText('Expired account seven response',{exact:true})).toHaveCount(0);
});
test('feedback explicit operation linking is opt-in; closed collection has no new form',async({context,page})=>{
 const state=await mock(context);await page.goto('/dashboard/beta');await page.getByRole('link',{name:feedbackEn['bf.entry'],exact:true}).click();await page.getByLabel(feedbackEn['bf.link'],{exact:true}).check();await page.getByLabel(feedbackEn['bf.operation'],{exact:true}).selectOption(id);await fill(page,feedbackEn);await page.getByRole('button',{name:feedbackEn['bf.review'],exact:true}).click();await page.getByRole('button',{name:feedbackEn['bf.submit'],exact:true}).click();await expect(page.getByRole('heading',{name:feedbackEn['bf.saved']})).toBeVisible();expect(state.posts[0].body.operation_id).toBe(id);expect(state.posts.every(p=>p.path.startsWith('/beta/feedback'))).toBe(true);
 state.identity=8;state.enabled=false;await page.reload();await expect(page.getByText(feedbackEn['bf.closed'],{exact:true})).toBeVisible();await expect(page.getByLabel(feedbackEn['bf.overall']+' *')).toHaveCount(0);
});
