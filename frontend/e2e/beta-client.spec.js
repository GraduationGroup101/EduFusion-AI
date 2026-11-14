import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {clientEn,clientAr} from '../src/i18n/betaClient.js';
import {earlyAccessEn,earlyAccessAr} from '../src/i18n/earlyAccess.js';
const tools={question_generator:'document_generation',general_chat:'general_message',document_chat:'document_message',document_ingest:'document_ingest',lecture_source:'lecture_source',visual_source:'visual_source',lecture_chat:'lecture_message',lecture_quiz:'lecture_quiz',study_prepare:'lecture_source',study_chat:'lecture_message',study_quiz:'lecture_quiz',oral_session:'oral_session'};
const units={document_generation:2,general_message:15,document_message:6,document_ingest:1,lecture_source:1,visual_source:1,lecture_message:6,lecture_quiz:1,oral_session:1};
const operation={id:'77777777-7777-4777-8777-777777777777',feature:'general_message',kind:'general_message',status:'pending',created_at:'2026-11-09T10:00:00Z'};
async function mock(context,{lang='en',blocked=false,source=false,admin=false,accountTrial=false,fourTools=false}={}){
 const state={posts:[],requests:[],record:null,identity:{id:7,participant:'participant-7'},client:{ui_enabled:true,server_now:new Date().toISOString(),expires_at:new Date(Date.now()+86400000).toISOString(),revoked:false,expired:false,financial_state:blocked?'budget_exhausted':'checks_required',admission_state:blocked?'budget_exhausted':'checks_required',activation_held:true,launch_ready:false,
  allowances:Object.entries(units).map(([feature,base_units])=>({feature,base_units,extra_units:0,reserved_units:0,committed_units:0,remaining:base_units})),
  tools:Object.fromEntries(Object.entries(tools).map(([name,feature])=>[name,{feature,new_work_enabled:!blocked}])),
  lecture_source:source?{operation_id:'88888888-8888-4888-8888-888888888888',job_id:'beta-88888888-8888-4888-8888-888888888888',status:'committed'}:null,study:source?{id:'99999999-9999-4999-8999-999999999999'}:null,oral:null}};
 if(accountTrial){
  const allowed=fourTools?['general_chat','lecture_source','question_generator','oral_session']:['general_chat'];
  for(const [tool,setting] of Object.entries(state.client.tools)) if(!allowed.includes(tool)) setting.new_work_enabled=false;
 }
 await context.addInitScript(lang=>localStorage.setItem('edufusion:lang',lang),lang);
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!=='http://127.0.0.1:4177')return route.abort();if(!url.pathname.startsWith('/api/'))return route.continue();
  const path=url.pathname.slice(4);state.requests.push(path);let body={};let status=200;
  if(path==='/auth/me')body={user:{id:state.identity.id,role:admin?'admin':'learner',display_name:'Synthetic learner',is_active:true},...(!admin?{beta_participant:{id:state.identity.participant,account_trial:accountTrial}}:{})};
  else if(path==='/beta/me')body={participant:{id:state.identity.participant},client:state.client};
  else if(path==='/beta/client/operations')body={operations:state.record&&state.recordOwner===state.identity.participant?[state.record]:[],preparation:[],next_cursor:null};
  else if(path.startsWith('/beta/client/requests/')){const owned=state.record&&state.recordOwner===req.headers()['x-beta-participant'];body=owned?{operation:state.record}:{code:'beta_operation_not_found'};status=owned?200:404;}
  else if(path.startsWith('/beta/operations/')){body=state.record?.status==='completed'?{answer:'Saved owned answer'}:{code:'beta_operation_pending'};status=state.record?.status==='completed'?200:202;}
  else if(req.method()==='POST'){state.posts.push({path,key:req.headers()['idempotency-key'],body:req.postData()});state.record={...operation};state.recordOwner=req.headers()['x-beta-participant'];body={operation_id:operation.id};status=202;}
  else if(path==='/chatbot/documents')body={documents:[{id:'owned-document',title:'Owned notes'}]};
  else if(path.startsWith('/chatbot/history/')){
   if(req.method()==='DELETE'){state.historyCleared=true;body={success:true};}
   else body={messages:state.historyCleared?[]:[{id:'saved-answer',content:state.historyText?.(state.identity.id)||'Saved owned answer'}]};
  }
  else if(path.endsWith('/transcript'))return route.fulfill({status:200,contentType:'text/plain',body:'Saved owned transcript'});
  else if(path.endsWith('/chat'))body={messages:[{id:'saved-lecture',content:'Saved lecture answer'}]};
  else if(path.endsWith('/quizzes'))body={quizzes:[]};
  else if(path.endsWith('/messages'))body={messages:[{id:'study-answer',question:'Saved question',answer:'Saved Study answer'}]};
  else if(path.endsWith('/attempts'))body={attempts:[{id:'saved-attempt',score:1,total:1,feedback:[{id:'saved-question',type:'essay',prompt:'Saved Study question',explanation:'Saved Study explanation',answer:'Saved Study model answer',rubric:['Saved Study rubric']}]}]};
  else if(path.startsWith('/lecture-study/lectures/'))body={lecture:{id:state.client.study.id,title:'Owned lecture',status:'ready',summary:'Saved summary'}};
  else if(path==='/oral-exam/sessions')body={sessions:[]};
  else if(path==='/admin/beta-client/spend')body={ceiling_micro_usd:50000000,accounted_micro_usd:5000000,reported_micro_usd:200000,remaining_micro_usd:45000000,cohort_limit:5,launch_ready:false};
  else if(path.startsWith('/admin/beta-client/'))body={items:[],next_cursor:null};
  else if(path==='/beta/campaign')body={campaigns:[],enabled:false};
  // Snapshot before a synthetic delayed response so an account change cannot
  // silently turn the old request into the new account's fixture response.
  const serialized=JSON.stringify(body),override=await state.holdResponse?.({path,request:req,identity:state.identity.id});
  return route.fulfill({status:override?.status??status,contentType:'application/json',body:override?JSON.stringify(override.body):serialized});
 });return state;
}
test('refresh and concurrent tabs recover the same intent without a second POST',async({context,page})=>{
 const state=await mock(context);await page.goto('/dashboard/chatbot');await expect(page.getByLabel(clientEn['bc.question'])).toBeVisible();const second=await context.newPage();await second.goto('/dashboard/chatbot');await expect(second.getByLabel(clientEn['bc.question'])).toBeVisible();
 const dispatch=p=>p.evaluate(async()=>{const {betaWrite}=await import('/src/services/betaClient.js');try{await betaWrite('general_chat','/chatbot/chat',{question:'same',session_id:'private-beta',mode:'general',document_ids:[]});return 'sent';}catch{return 'recover';}});
 await Promise.all([dispatch(page),dispatch(second)]);expect(state.posts).toHaveLength(1);expect(state.posts[0].key).toMatch(/^[a-f0-9-]{36}$/);
 await page.reload();await expect(page.locator('.beta-workspace')).toBeVisible();await page.getByRole('button',{name:clientEn['bc.recover'],exact:true}).first().click();expect(state.posts).toHaveLength(1);
 state.record.status='completed';await page.getByRole('button',{name:clientEn['bc.refresh'],exact:true}).first().click();await page.getByRole('button',{name:'Open saved result',exact:true}).click();await expect(page.getByText('Saved owned answer').last()).toBeVisible();expect(state.posts).toHaveLength(1);
 const saved=await page.evaluate(async()=>{const {journal}=await import('/src/services/betaClient.js');return journal.list();});expect(JSON.stringify(saved)).not.toContain('question');expect(JSON.stringify(saved)).not.toContain('Saved owned answer');
});

for(const lang of ['en','ar']) test('Early Access uses the learner dashboard and four tool routes in '+lang,async({context,page})=>{
 const dict=lang==='ar'?clientAr:clientEn;
 const earlyAccess=lang==='ar'?earlyAccessAr:earlyAccessEn;
 const state=await mock(context,{lang,accountTrial:true,fourTools:true});
 await page.setViewportSize({width:360,height:850});
 await page.goto('/dashboard/edupredict');
 await expect(page).toHaveURL(/\/dashboard$/);
 const dashboard=page.getByRole('main');
 for(const path of ['/dashboard/chatbot','/dashboard/lecturescribe','/dashboard/question-gen','/dashboard/oral-exam']) {
   await expect(dashboard.locator(`a[href="${path}"]`)).toBeVisible();
 }
 await expect(page.getByRole('link',{name:/EduPredict/i})).toHaveCount(0);
 await page.goto('/dashboard/beta');
 const workspace=page.locator('.beta-workspace');
 await expect(workspace).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');
 await expect(workspace.getByRole('heading',{name:dict['bc.feature.general_message']})).toBeVisible();
 await expect(workspace.getByRole('heading',{name:dict['bc.feature.document_generation']})).toBeVisible();
 await expect(workspace.getByText(earlyAccess['ea.trialUnavailable'],{exact:true})).toHaveCount(Object.keys(units).length-4);
 await page.goto('/dashboard/chatbot');
 await expect(page.getByLabel(dict['bc.question'],{exact:true})).toBeVisible();
 await expect(page.getByRole('combobox')).toHaveCount(0);
 await expect(page.getByLabel(dict['bc.file'],{exact:true})).toHaveCount(0);
 await page.getByLabel(dict['bc.question'],{exact:true}).fill('Explain routers');
 await page.getByRole('button',{name:dict['bc.send'],exact:true}).click();
 await expect.poll(()=>state.posts.length).toBe(1);
 expect(JSON.parse(state.posts[0].body).mode).toBe('general');
 expect(state.requests).not.toContain('/chatbot/documents');
 await page.getByRole('button',{name:lang==='ar'?/مسح/:/^Clear$/i}).click();
 await expect(page.getByText('Saved owned answer')).toHaveCount(0);
 expect(state.historyCleared).toBe(true);
 await page.goto('/dashboard/lecturescribe');
 await expect(page.getByLabel(dict['bc.youtube'],{exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:dict['bc.visual'],exact:true})).toHaveCount(0);
 await page.goto('/dashboard/question-gen');
 await expect(page.getByLabel(dict['bc.file'],{exact:true})).toBeVisible();
 await page.goto('/dashboard/oral-exam');
 await expect(page.getByLabel(dict['bc.material'],{exact:true})).toBeVisible();
});

test('Early Access shows released lecture capabilities and keeps direct transcript chat held',async({context,page})=>{
 const state=await mock(context,{lang:'ar',accountTrial:true,fourTools:true,source:true});
 for(const tool of ['visual_source','lecture_quiz','study_prepare','study_chat','study_quiz'])state.client.tools[tool].new_work_enabled=true;
 await page.goto('/dashboard/lecturescribe');
 await expect(page.getByRole('heading',{name:clientAr['bc.visual'],exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:clientAr['bc.lectureQuiz'],exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:clientAr['bc.study'],exact:true})).toBeVisible();
 await expect(page.getByText('Saved Study answer')).toBeVisible();
 await page.getByRole('button',{name:clientAr['bc.transcript'],exact:true}).click();
 await expect(page.getByRole('tab')).toHaveCount(2);
 await expect(page.getByRole('tabpanel')).toContainText('Saved owned transcript');
 await expect(page.getByRole('heading',{name:clientAr['bc.lectureChat'],exact:true})).toHaveCount(0);
 expect(state.requests.some(path=>/^\/lecture-scribe\/jobs\/[^/]+\/chat$/.test(path))).toBe(false);
});

test('Early Access shows the enabled private document and direct transcript tools',async({context,page})=>{
 const state=await mock(context,{accountTrial:true,fourTools:true,source:true});
 for(const tool of ['document_ingest','document_chat','lecture_chat'])state.client.tools[tool].new_work_enabled=true;
 await page.goto('/dashboard/chatbot');
 await expect(page.getByRole('button',{name:clientEn['bc.import']})).toBeVisible();
 await expect(page.getByLabel(clientEn['bc.file'],{exact:true})).toBeVisible();
 await page.getByLabel(clientEn['bc.status'],{exact:true}).selectOption('documents');
 await page.getByLabel(clientEn['bc.chooseDoc']).selectOption('owned-document');
 await page.getByLabel(clientEn['bc.question'],{exact:true}).fill('What is in my notes?');
 await page.getByRole('button',{name:clientEn['bc.send'],exact:true}).click();
 await expect.poll(()=>state.posts.length).toBe(1);
 expect(JSON.parse(state.posts[0].body).document_ids).toEqual(['owned-document']);
 await page.goto('/dashboard/lecturescribe');
 const direct=page.getByRole('heading',{name:clientEn['bc.lectureChat'],exact:true}).locator('..');
 await direct.getByLabel(clientEn['bc.question']).fill('What does this transcript say?');
 await direct.getByRole('button',{name:clientEn['bc.send'],exact:true}).click();
 await expect.poll(()=>state.posts.length).toBe(2);
 expect(state.posts[1].path).toBe('/lecture-scribe/jobs/'+state.client.lecture_source.job_id+'/chat');
});

test('Early Access can review and copy a saved quiz without new provider work',async({context,page})=>{
 const state=await mock(context,{accountTrial:true,fourTools:true});
 await context.grantPermissions(['clipboard-read','clipboard-write']);
 state.record={...operation,kind:'document_generation',feature:'document_generation',status:'completed'};
 state.recordOwner=state.identity.participant;
 state.holdResponse=({path})=>path==='/beta/operations/'+operation.id?{status:200,body:{questions:'Synthetic question text',quiz:{questions:[{id:'q001',type:'mcq',prompt:'What selects a route?',choices:['Router','Cable','Screen','Keyboard'],answer_index:0}]}}}:null;
 await page.goto('/dashboard/question-gen');
 await page.getByRole('button',{name:clientEn['bc.open'],exact:true}).click();
 await page.getByRole('button',{name:'Copy questions'}).click();
 await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe('Synthetic question text');
 await page.getByRole('button',{name:'Text view'}).click();
 await expect(page.getByText('Synthetic question text')).toBeVisible();
 await page.getByRole('button',{name:'Practice view'}).click();
 await expect(page.getByText('Router',{exact:true})).toBeVisible();
 expect(state.posts).toHaveLength(0);
});

const gate=()=>{let release;const promise=new Promise(resolve=>{release=resolve;});return {promise,release};};
const currentAccount=page=>page.evaluate(async()=>(await import('/src/services/api.js')).getSessionUser()?.id);
async function announceAccount(state,sender,pages,id){
 state.identity={id,participant:'participant-'+id};
 await sender.evaluate(()=>{const channel=new BroadcastChannel('edufusion-auth');channel.postMessage({type:'login'});channel.close();});
 for(const view of pages)await expect.poll(()=>currentAccount(view)).toBe(id);
}
test('a delayed shared Beta 401 cannot clear or redirect a new account verified through cross-tab AuthContext',async({context,page})=>{
 const state=await mock(context);state.historyText=id=>'Owned history '+id;await page.goto('/dashboard/chatbot');await expect(page.getByLabel(clientEn['bc.question'],{exact:true})).toBeVisible();
 const second=await context.newPage();await second.goto('/dashboard/chatbot');await expect.poll(()=>currentAccount(second)).toBe(7);
 const held=gate();let received=false;state.holdResponse=async({path})=>{if(path==='/beta/session-isolation-probe'){received=true;await held.promise;return {status:401,body:{code:'unauthenticated'}};}};
 await page.evaluate(async()=>{const {betaGet}=await import('/src/services/betaClient.js');window.__s01=betaGet('/beta/session-isolation-probe').then(()=>({accepted:true}),error=>({code:error.code}));});
 await expect.poll(()=>received).toBe(true);await announceAccount(state,second,[page,second],8);held.release();
 expect(await page.evaluate(()=>window.__s01)).toEqual({code:'beta_identity_changed'});
 await expect.poll(()=>currentAccount(page)).toBe(8);await expect(page).toHaveURL(/\/dashboard\/chatbot/);await expect(page.getByLabel(clientEn['bc.question'],{exact:true})).toBeVisible();
 await expect(page.getByText('Owned history 8',{exact:true})).toBeVisible();await expect(page.getByText('Owned history 7',{exact:true})).toHaveCount(0);
 expect(state.posts).toHaveLength(0);expect(await page.evaluate(()=>sessionStorage.getItem('edufusion:returnTo'))).toBeNull();
});
test('rapid cross-tab A B A switches discard a paid success; refresh recovers the original key without another POST',async({context,page})=>{
 const state=await mock(context);state.historyText=id=>'Owned history '+id;await page.goto('/dashboard/chatbot');await expect(page.getByLabel(clientEn['bc.question'],{exact:true})).toBeVisible();
 const second=await context.newPage();await second.goto('/dashboard/chatbot');await expect.poll(()=>currentAccount(second)).toBe(7);
 const held=gate();state.holdResponse=async({path})=>{
  if(path==='/auth/me')await new Promise(resolve=>setTimeout(resolve,50));
  if(path==='/chatbot/chat'){await held.promise;return {status:200,body:{operation_id:operation.id,answer:'STALE_PAID_RESPONSE'}};}
 };
 await page.getByLabel(clientEn['bc.question'],{exact:true}).fill('Synthetic delayed question');await page.getByRole('button',{name:clientEn['bc.send'],exact:true}).click();
 await expect.poll(()=>state.posts.length).toBe(1);
 const readJournal=()=>page.evaluate(async()=>(await import('/src/services/betaJournal.js')).readIntent('learner:7:participant-7','general_chat'));
 const original=await readJournal();expect(original.state).toBe('submitting');
 for(const id of [8,7,8,7]){await announceAccount(state,second,[page,second],id);await expect(page.getByText('Owned history '+id,{exact:true})).toBeVisible();await expect(page.getByText('Owned history '+(id===7?8:7),{exact:true})).toHaveCount(0);}
 const delivered=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/chatbot/chat');
 held.release();await (await delivered).finished();
 expect(await readJournal()).toEqual(original);await expect(page.getByText('STALE_PAID_RESPONSE',{exact:true})).toHaveCount(0);
 await page.reload();await expect(page.getByLabel(clientEn['bc.question'],{exact:true})).toBeVisible();expect(await readJournal()).toEqual(original);
 state.record.status='completed';await page.getByRole('button',{name:clientEn['bc.recover'],exact:true}).last().click();
 await expect.poll(async()=>(await readJournal()).state).toBe('completed');expect((await readJournal()).key).toBe(original.key);expect(state.posts).toHaveLength(1);
 expect(state.posts[0].key).toBe(original.key);await expect(page.getByText('STALE_PAID_RESPONSE',{exact:true})).toHaveCount(0);
});
test('refresh and account switching preserve the original account operation key',async({context,page})=>{
 const state=await mock(context);await page.goto('/dashboard/chatbot');await page.getByLabel(clientEn['bc.question']).fill('Synthetic question');await page.getByRole('button',{name:clientEn['bc.send'],exact:true}).click();await expect.poll(()=>state.posts.length).toBe(1);
 const readJournal=()=>page.evaluate(async()=>{const {journal}=await import('/src/services/betaClient.js');return journal.list();});await page.reload();await expect.poll(()=>currentAccount(page)).toBe(7);await expect.poll(async()=>(await readJournal())[0]?.key).toBe(state.posts[0].key);const original=(await readJournal())[0];
 const switchAccount=async id=>{state.identity={id,participant:'participant-'+id};await page.evaluate(()=>{const channel=new BroadcastChannel('edufusion-auth');channel.postMessage({type:'login'});channel.close();});await expect.poll(()=>page.evaluate(async()=>{const {getSessionUser}=await import('/src/services/api.js');return getSessionUser()?.id;})).toBe(id);};
 await switchAccount(8);await expect.poll(readJournal).toEqual([]);await expect(page.getByText(operation.id,{exact:true})).toHaveCount(0);expect(await page.evaluate(async original=>{const {recover}=await import('/src/services/betaClient.js');try{await recover(original);return 'unexpected';}catch(e){return e.code;}},original)).toBe('beta_identity_changed');
 await switchAccount(7);await page.reload();await expect.poll(()=>currentAccount(page)).toBe(7);await expect.poll(async()=>(await readJournal())[0]?.key).toBe(original.key);await page.getByRole('button',{name:clientEn['bc.recover'],exact:true}).first().click();expect(state.posts).toHaveLength(1);
});
for(const lang of ['en','ar'])for(const width of [360,1280])test(`${lang} ${width}px forms, keyboard, archives and accessibility`,async({context,page})=>{
 await mock(context,{lang,blocked:true,source:true});await page.setViewportSize({width,height:900});const dict=lang==='ar'?clientAr:clientEn;
 for(const path of ['question-gen','chatbot','lecturescribe','oral-exam','beta']){
  await page.goto('/dashboard/'+path);const workspace=page.locator('.beta-workspace').first();await expect(workspace).toBeVisible();await expect(workspace).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');await expect(workspace).toHaveAttribute('lang',lang);await expect(workspace.getByText(dict['bc.budget'],{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const clipped=await workspace.locator('h1,h2,form,article').evaluateAll(nodes=>nodes.filter(n=>{const r=n.getBoundingClientRect();return r.left< -1||r.right>innerWidth+1||n.scrollWidth>n.clientWidth+1;}).map(n=>({tag:n.tagName,width:n.clientWidth,scroll:n.scrollWidth,text:n.textContent.slice(0,60)})));expect(clipped).toEqual([]);
  const results=await new AxeBuilder({page}).include('.beta-workspace').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(results.violations).toEqual([]);
  await page.keyboard.press('Tab');expect(await page.evaluate(()=>document.activeElement?.tagName)).not.toBe('BODY');
  if(path==='question-gen'){await expect(page.getByLabel(dict['bc.file'])).toHaveAttribute('accept','.pdf,.docx,.txt,.pptx');await expect(page.getByLabel(dict['bc.file'])).toHaveAccessibleDescription(dict['bc.questionFileHint']);}
  if(path==='chatbot'){await expect(page.getByText('Saved owned answer')).toBeVisible();await page.getByLabel(dict['bc.status'],{exact:true}).selectOption('documents');const select=page.getByLabel(dict['bc.chooseDoc']);await expect(select.locator('option').first()).toHaveText('\u2014');expect(await select.locator('option').first().evaluate(n=>Array.from(n.textContent,c=>c.codePointAt(0)))).toEqual([0x2014]);await expect(select).toHaveValue('');}
  if(path==='lecturescribe'){await expect(page.getByText('Saved Study answer')).toBeVisible();await page.getByRole('button',{name:dict['bc.transcript'],exact:true}).click();await expect(page.getByText('Saved owned transcript')).toBeVisible();await page.getByText(dict['bc.score'].replace('{score}','1').replace('{total}','1'),{exact:true}).click();await expect(page.getByText('Saved Study explanation')).toBeVisible();await expect(page.getByText('Saved Study model answer')).toBeVisible();}
 }
 await page.screenshot({path:`../output/playwright/beta-${lang}-${width}.png`,fullPage:true});
});
test('tool forms use canonical contracts, count limits and the sole committed Study source',async({context,page})=>{
 const state=await mock(context,{source:true});await page.goto('/dashboard/question-gen');await page.getByLabel(clientEn['bc.file']).setInputFiles({name:'notes.doc',mimeType:'application/msword',buffer:Buffer.from('Unsupported notes')});await expect(page.getByRole('button',{name:clientEn['bc.generate'],exact:true})).toBeDisabled();await expect(page.getByLabel(clientEn['bc.file'])).toHaveAttribute('aria-invalid','true');expect(state.posts).toHaveLength(0);await page.getByLabel(clientEn['bc.file']).setInputFiles({name:'notes.pptx',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation',buffer:Buffer.from('Synthetic notes')});await page.getByRole('button',{name:clientEn['bc.generate'],exact:true}).click();await expect.poll(()=>state.posts.length).toBe(1);expect(state.posts[0].path).toBe('/question-generator/generate');
 state.record=null;await page.goto('/dashboard/lecturescribe');await expect(page.getByText('Saved Study answer')).toBeVisible();expect(state.requests).toContain('/lecture-study/lectures/'+state.client.study.id);expect(state.posts.every(p=>p.key)).toBe(true);
});
test('protected Admin reports are read-only and state that internal funds are no guarantee',async({context,page})=>{
 const state=await mock(context,{admin:true});await page.goto('/dashboard/admin/beta-reports');await expect(page.getByRole('heading',{name:clientEn['bc.admin']})).toBeVisible();await expect(page.getByText(clientEn['bc.guarantee'])).toBeVisible();for(const section of ['queue','cases','alerts']){await page.getByRole('combobox').selectOption(section);await expect(page.getByText(clientEn['bc.empty'])).toBeVisible();}expect(state.posts).toHaveLength(0);
});
test('activation route is inert even with a syntactically valid invitation',async({context,page})=>{const state=await mock(context);await page.goto('/beta/activate#token='+'a'.repeat(43));await expect(page.getByRole('status')).toHaveText(clientEn['bc.activationHeld']);await expect(page.getByRole('button',{name:'Activate with Google'})).toHaveCount(0);expect(state.posts).toHaveLength(0);expect(new URL(page.url()).hash).toBe('');});
for(const lang of ['en','ar'])test(`explicit gated Google onboarding ${lang} keeps financial refusal visible`,async({context,page})=>{
 await mock(context,{lang});await page.setViewportSize({width:360,height:900});let posts=0;
 await context.route('**/api/beta/campaign',r=>r.fulfill({json:{enabled:true,campaigns:[],activation_available:true}}));
 await context.route('**/api/auth/google/start',async r=>{posts++;expect(r.request().postDataJSON().betaToken).toBe('a'.repeat(43));await r.fulfill({status:403,json:{code:'beta_spend_external_guarantee_unverified'}});});
 await page.goto('/beta/activate#token='+'a'.repeat(43));const button=page.getByRole('button',{name:lang==='en'?'Activate with Google':'التفعيل باستخدام Google'});
 await expect(button).toBeVisible();expect(posts).toBe(0);expect(new URL(page.url()).hash).toBe('');
 await button.click();await expect(page.getByRole('alert')).toBeVisible();expect(posts).toBe(1);
});
for(const tool of ['general_chat','document_chat','document_ingest','lecture_source','visual_source','lecture_chat','lecture_quiz','study_prepare','study_chat','study_quiz','oral_session'])test(`${tool} dispatches through its canonical Beta contract`,async({context,page})=>{
 const state=await mock(context,{source:true});if(tool==='study_prepare')state.client.study=null;
 const chat=tool.startsWith('document')||tool==='general_chat';await page.goto('/dashboard/'+(chat?'chatbot':tool==='oral_session'?'oral-exam':'lecturescribe'));
 const panel=title=>page.getByRole('heading',{level:2,name:title,exact:true}).locator('..');
 if(tool==='general_chat'||tool==='document_chat'){
  if(tool==='document_chat'){await page.getByLabel(clientEn['bc.status'],{exact:true}).selectOption('documents');await page.getByLabel(clientEn['bc.chooseDoc']).selectOption('owned-document');}
  await page.getByLabel(clientEn['bc.question'],{exact:true}).fill('Synthetic question');await page.getByRole('button',{name:clientEn['bc.send'],exact:true}).click();
 }else if(tool==='document_ingest'){await page.getByLabel(clientEn['bc.file'],{exact:true}).setInputFiles({name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic notes')});await page.getByRole('button',{name:clientEn['bc.upload'],exact:true}).click();
 }else if(tool==='lecture_source'||tool==='visual_source'){const view=panel(clientEn[tool==='lecture_source'?'bc.scribe':'bc.visual']);await view.getByLabel(clientEn['bc.youtube']).fill('https://www.youtube.com/watch?v=abcdefghijk');if(tool==='lecture_source')await view.locator('select').filter({has:page.locator('option[value="fast"]')}).selectOption('fast');await view.getByRole('button',{name:clientEn['bc.process']}).click();
 }else if(tool==='lecture_chat'||tool==='study_chat'){const view=panel(clientEn[tool==='lecture_chat'?'bc.lectureChat':'bc.study']);await view.getByLabel(clientEn['bc.question'],{exact:true}).fill('Synthetic lecture question');await view.getByRole('button',{name:clientEn['bc.send']}).click();
 }else if(tool==='lecture_quiz'||tool==='study_quiz'){await panel(clientEn[tool==='lecture_quiz'?'bc.lectureQuiz':'bc.study']).getByRole('button',{name:clientEn['bc.generate'],exact:true}).click();
 }else if(tool==='study_prepare'){await page.getByRole('button',{name:clientEn['bc.studyImport']}).click();
 }else{await page.getByLabel(clientEn['bc.materialTitle']).fill('Synthetic source');await page.getByLabel(clientEn['bc.material'],{exact:true}).fill('Synthetic authenticated study material. '.repeat(10));await page.getByRole('button',{name:clientEn['bc.createExam'],exact:true}).click();}
 await expect.poll(()=>state.posts.length).toBe(1);const paths={general_chat:'/chatbot/chat',document_chat:'/chatbot/chat',document_ingest:'/chatbot/documents',lecture_source:'/lecture-scribe/jobs',visual_source:'/lecture-scribe/visual/requests',lecture_chat:'/lecture-scribe/jobs/'+state.client.lecture_source.job_id+'/chat',lecture_quiz:'/lecture-scribe/jobs/'+state.client.lecture_source.job_id+'/quizzes',study_prepare:'/lecture-study/import',study_chat:'/lecture-study/lectures/'+state.client.study?.id+'/messages',study_quiz:'/lecture-study/lectures/'+state.client.study?.id+'/quizzes',oral_session:'/oral-exam/sessions'};
 expect(state.posts[0].path).toBe(paths[tool]);expect(state.posts[0].key).toMatch(/^[a-f0-9-]{36}$/);await page.reload();await expect(page.locator('.beta-workspace')).toBeVisible();expect(state.posts).toHaveLength(1);
 if(tool==='lecture_source')expect(JSON.parse(state.posts[0].body).clean).toBe(false);
});
