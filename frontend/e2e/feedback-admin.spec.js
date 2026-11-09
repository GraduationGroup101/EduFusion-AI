import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {feedbackAdminEn as en,feedbackAdminAr as ar} from '../src/i18n/feedbackAdmin.js';
const id='11111111-1111-4111-8111-111111111111';
const metric={status:'available',n:10,mean:4};
const unavailable={status:'unavailable',n:0,mean:null};
const suppressed={status:'suppressed',n:null,mean:null};
const report=()=>({status:'available',population:15,receipts:10,response_rate:66.7,live_answers:10,withdrawn:0,expired:0,as_of:new Date().toISOString(),metrics:{overall:metric,usefulness:suppressed,ease:unavailable},features:{general_chat:metric,document_chat:unavailable},issues:{quality:{status:'available',n:5},language:{status:'suppressed',n:null}},trend:{status:'unavailable',reason:'insufficient_independent_periods',periods:null},representative:false});
async function mock(context,{lang='en',enabled=true,role='admin'}={}){
 const state={identity:7,role,enabled,posts:[],report:{status:'suppressed',reason:'small_cohort'},version:0,note:null,commands:new Map()};
 await context.addInitScript(lang=>localStorage.setItem('edufusion:lang',lang),lang);
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());if(u.origin!=='http://127.0.0.1:4177')return route.abort();if(!u.pathname.startsWith('/api/'))return route.continue();
  const path=u.pathname.slice(4),owner=state.identity;let status=200,body={};
  if(path==='/auth/me')body={user:{id:owner,role:state.role,is_active:true,display_name:'Synthetic Admin'}};
  else if(path.startsWith('/admin/beta-feedback')){
   if(state.role!=='admin'||req.headers()['x-feedback-admin']!==String(owner))return route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({code:'beta_feedback_admin_forbidden'})});
   if(path.endsWith('/status'))body={enabled:state.enabled,analytics:state.enabled,triage:state.enabled,text_review:state.enabled,writes:state.enabled};
   else if(req.method()==='POST'){
    const input=req.postDataJSON(),key=req.headers()['idempotency-key'];state.posts.push({path,body:input,key,owner});
    if(path.endsWith('/report'))body=state.report;
    else if(path.endsWith('/queue'))body={items:[{id,state:state.version?'reviewing':'new',version:state.version,content_status:'available'}],next_cursor:null};
    else if(path.endsWith('/inspect'))body={id,state:'new',category:'uncategorized',version:state.version,ratings:{overall:4,usefulness:null,ease:3,feature_ratings:[{feature:'general_chat',rating:4}],problems:['quality']},server_now:new Date().toISOString(),view_until:new Date(Date.now()+60000).toISOString(),text:input.text?{problem_details:'Private issue '+owner,suggestions:null,note:state.note}:null};
    else if(path.endsWith('/update')){if(input.version!==state.version){status=409;body={code:'beta_feedback_admin_version_conflict'};}else{state.version++;state.note=input.note;body={id,version:state.version,state:input.state};state.commands.set(owner+':'+key,body);}}
    else if(path.endsWith('/command'))body={response:state.commands.get(owner+':'+input.key)||null};
    else if(path.endsWith('/audit'))body={integrity:true,items:[{id:'1',actor_id:owner,case_id:id,event:'structured_read',evidence:{at:new Date().toISOString(),meta:{purpose:input.purpose}}}],next_cursor:null};
   }
  }else if(req.method()==='POST')throw new Error('Unexpected mutation outside feedback: '+path);
  const serialized=JSON.stringify(body);await state.hold?.({path,owner,request:req});return route.fulfill({status,contentType:'application/json',body:serialized});
 });return state;
}
for(const lang of ['en','ar'])for(const width of [360,1280])test(`Admin feedback ${lang} ${width}px suppression, triage, keyboard and accessibility`,async({context,page})=>{
 const d=lang==='ar'?ar:en,state=await mock(context,{lang});await page.setViewportSize({width,height:900});await page.goto('/dashboard/admin/beta-feedback');const ws=page.locator('.beta-workspace');await expect(ws).toHaveAttribute('lang',lang);await expect(ws).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');
 await expect(page.getByRole('button',{name:d['bfa.loadQueue'],exact:true})).toBeDisabled();expect(state.posts).toHaveLength(0);await page.getByRole('button',{name:d['bfa.loadReport'],exact:true}).click();await expect(page.getByText(d['bfa.small'],{exact:true})).toBeVisible();state.report=report();await page.getByRole('button',{name:d['bfa.loadReport'],exact:true}).click();await expect(page.getByRole('heading',{name:d['bfa.report'],exact:true})).toBeVisible();await expect(page.getByText(d['bfa.noTrend'],{exact:true})).toBeVisible();
 const axe=async()=>{const r=await new AxeBuilder({page}).include('.beta-workspace').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(r.violations).toEqual([]);};await axe();
 await page.getByLabel(d['bfa.purpose'],{exact:true}).selectOption('quality_review');await page.getByRole('button',{name:d['bfa.loadQueue'],exact:true}).click();await page.getByRole('button',{name:d['bfa.inspect'],exact:true}).click();await expect(page.getByRole('button',{name:d['bfa.readText'],exact:true})).toBeDisabled();await expect(page.getByText('Private issue 7',{exact:true})).toHaveCount(0);await page.getByLabel(d['bfa.textConfirm'],{exact:true}).check();await page.getByRole('button',{name:d['bfa.readText'],exact:true}).click();await expect(page.getByText('Private issue 7',{exact:true})).toBeVisible();await axe();
 await page.getByLabel(d['bfa.state'],{exact:true}).selectOption('reviewing');await page.getByLabel(d['bfa.category'],{exact:true}).selectOption('content_quality');await page.getByLabel(d['bfa.note'],{exact:true}).fill('Bounded internal note');await page.getByRole('button',{name:d['bfa.save'],exact:true}).focus();await page.keyboard.press('Enter');await expect(page.getByText(d['bfa.saved'].replace('{version}','1'),{exact:true})).toBeVisible();await expect(page.getByText('Private issue 7',{exact:true})).toHaveCount(0);
 const updates=state.posts.filter(p=>p.path.endsWith('/update'));expect(updates).toHaveLength(1);expect(updates[0].key).toMatch(/^[a-f0-9-]{36}$/);expect(updates[0].body.purpose).toBe('quality_review');
 const stored=await page.evaluate(async()=>{const {adminFeedback}=await import('/src/services/feedbackAdmin.js');return {records:await adminFeedback.local(),local:Object.values(localStorage),session:Object.values(sessionStorage)};});for(const text of ['Private issue 7','Bounded internal note'])expect(JSON.stringify(stored)).not.toContain(text);
 await page.getByRole('button',{name:d['bfa.loadAudit'],exact:true}).click();await expect(page.getByText(d['bfa.chainGood'],{exact:true})).toBeVisible();await axe();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(await ws.locator('h1,h2,form,select,textarea').evaluateAll(nodes=>nodes.filter(n=>{const r=n.getBoundingClientRect();return r.left< -1||r.right>innerWidth+1;}).map(n=>n.tagName))).toEqual([]);await page.screenshot({path:'../output/playwright/feedback-admin-'+lang+'-'+width+'.png',fullPage:true});
});
test('Admin feedback is default off and participant routes cannot render it',async({context,page})=>{
 const state=await mock(context,{enabled:false});await page.goto('/dashboard/admin/beta-feedback');await expect(page.getByText(en['bfa.disabled'],{exact:true})).toBeVisible();expect(state.posts).toHaveLength(0);state.role='learner';await page.reload();await expect(page).toHaveURL(/\/dashboard$/);await expect(page.getByRole('heading',{name:en['bfa.title'],exact:true})).toHaveCount(0);expect(state.posts).toHaveLength(0);
});
test('Admin switching clears sensitive content and rejects delayed old reviews across a switch back',async({context,page})=>{
 const state=await mock(context);await page.goto('/dashboard/admin/beta-feedback');await page.getByLabel(en['bfa.purpose'],{exact:true}).selectOption('quality_review');await page.getByRole('button',{name:en['bfa.loadQueue'],exact:true}).click();await page.getByRole('button',{name:en['bfa.inspect'],exact:true}).click();await page.getByLabel(en['bfa.textConfirm'],{exact:true}).check();await page.getByRole('button',{name:en['bfa.readText'],exact:true}).click();await expect(page.getByText('Private issue 7',{exact:true})).toBeVisible();
 let release,arrive;const gate=new Promise(r=>{release=r;}),arrived=new Promise(r=>{arrive=r;});state.hold=async({path,owner})=>{if(path.endsWith('/inspect')&&owner===7){arrive();await gate;}};
 await page.evaluate(()=>{window.oldAdminReview=import('/src/services/feedbackAdmin.js').then(m=>m.adminFeedback.inspect('11111111-1111-4111-8111-111111111111','quality_review',true)).then(()=> 'stale',e=>e.code);});await arrived;
 for(const next of [8,7]){state.identity=next;await page.evaluate(()=>{const c=new BroadcastChannel('edufusion-auth');c.postMessage({type:'login'});c.close();});await expect.poll(()=>page.evaluate(async()=>{const {getSessionUser}=await import('/src/services/api.js');return getSessionUser()?.id;})).toBe(next);await expect(page.getByText('Private issue 7',{exact:true})).toHaveCount(0);}
 release();expect(await page.evaluate(()=>window.oldAdminReview)).toBe('beta_feedback_admin_identity_changed');await expect(page.getByLabel(en['bfa.purpose'],{exact:true})).toHaveValue('');expect(state.posts.filter(p=>p.path.endsWith('/update'))).toHaveLength(0);
});
