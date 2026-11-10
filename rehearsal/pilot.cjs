// Disposable General Chatbot wire rehearsal. No production source is patched.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),https=require('node:https');
const {spawn,execFileSync}=require('node:child_process');
const {randomUUID,generateKeyPairSync,createHash,sign}=require('node:crypto');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),state=path.join(__dirname,process.argv[2]||'pilot-state-01');
fs.mkdirSync(state,{recursive:true});
const systemKeys=new Set(['PATH','SYSTEMROOT','WINDIR','COMSPEC','PATHEXT','TEMP','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','PROGRAMFILES','PROGRAMFILES(X86)','PROGRAMDATA','SYSTEMDRIVE','HOMEDRIVE','HOMEPATH','NUMBER_OF_PROCESSORS','PROCESSOR_ARCHITECTURE']);
for(const key of Object.keys(process.env))if(!systemKeys.has(key.toUpperCase()))delete process.env[key];
process.env.REHEARSAL_EGRESS_LOG=path.join(state,'egress.jsonl');process.env.REHEARSAL_LABEL='orchestrator';
process.env.NODE_OPTIONS='--require '+path.join(__dirname,'pilot-egress.cjs');
require('./pilot-egress.cjs');
const {Pool}=require('../backend/node_modules/pg');
const jwt=require('../backend/node_modules/jsonwebtoken');
const {chromium,expect}=require('../frontend/node_modules/@playwright/test');
const {openCluster}=require('../backend/certification/disposable');
const {provision}=require('../backend/certification/profiles');
const {fingerprint}=require('../backend/src/lectureStudy/validation');
const pgBin='C:/Program Files/PostgreSQL/18/bin';
const pgData=path.join(state,'pg');
const result={base:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),status:'RUNNING',synthetic:true,scenarios:[],services:[],outbound:{},commands:[]};
const children=[],servers=[],contexts=[];let cluster,database,browser,pgStarted=false;
const checks=(name,data={})=>{result.scenarios.push({name,status:'PASS',...data});console.log('PASS '+name);save();};
const save=()=>fs.writeFileSync(path.join(state,'evidence.json'),JSON.stringify(result,null,2));
const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
const body=async req=>{const chunks=[];for await(const c of req)chunks.push(c);return Buffer.concat(chunks);};
async function listen(server,port){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});servers.push(server);}
function command(file,args){result.commands.push([path.basename(file),...args.map(a=>a===pgData?'<disposable PGDATA>':a)]);const fd=fs.openSync(path.join(state,'command-'+result.commands.length+'.log'),'w');try{return execFileSync(file,args,{cwd:root,encoding:'utf8',windowsHide:true,stdio:['ignore',fd,fd]});}finally{fs.closeSync(fd);}}
function child(label,args,extra={}){
 const log=fs.openSync(path.join(state,label+'.log'),'w');const p=spawn(process.execPath,args,{cwd:label==='frontend'?path.join(root,'frontend'):root,env:{...process.env,...extra,REHEARSAL_LABEL:label},windowsHide:true,stdio:['ignore',log,log]});
 fs.closeSync(log);children.push(p);result.services.push({name:label,pid:p.pid,command:[path.basename(process.execPath),...args.map(a=>a.replace(root,'<workspace>'))]});return p;
}
async function waitHttp(url){for(let n=0;n<120;n++){try{const r=await fetch(url);if(r.ok)return;}catch{}await new Promise(r=>setTimeout(r,250));}throw new Error('Service never ready: '+url);}
const provider={paidRequests:[],logical:new Map(),history:new Map(),calls:[],duplicates:0};
const witness={sequence:0,head:'0'.repeat(64),reservations:new Map(),calls:new Map(),journal:[]};
const proxy={posts:[],dropped:[],dropQuestion:'Lost acknowledgement rehearsal'};
const publicBase='http://127.0.0.1:4179';
async function main(){
 const foundation='c2912b2521c5982800b07123a6f795bb8439ee6e';
 assert.equal(result.base,process.argv[3] || foundation,'EduFusion head changed');
 assert.equal(execFileSync('git',['merge-base',foundation,'HEAD'],{cwd:root,encoding:'utf8'}).trim(),foundation);
 assert.equal(fs.existsSync(path.join(root,'backend/.env')),false);assert.equal(fs.existsSync(path.join(root,'frontend/.env')),false);
 command(path.join(pgBin,'initdb.exe'),['-D',pgData,'-U','postgres','--auth=scram-sha-256','--encoding=UTF8','--no-locale','--pwfile',(()=>{const f=path.join(state,'pg-password.txt');fs.writeFileSync(f,'rehearsal-synthetic-only');return f;})()]);
 command(path.join(pgBin,'pg_ctl.exe'),['-D',pgData,'-l',path.join(state,'postgres.log'),'-o','-p 55439 -h 127.0.0.1','-w','start']);pgStarted=true;
 process.env.DBCERT_DISPOSABLE='yes';process.env.DBCERT_TEST_PG_PORT='55439';process.env.DBCERT_TEST_PG_PASSWORD='rehearsal-synthetic-only';
 cluster=await openCluster();await cluster.roles();database=await cluster.database('primary');
 const owner=database.owner,ownerOptions=owner.options;
 process.env.DATABASE_URL=`postgresql://${ownerOptions.user}:${ownerOptions.password}@127.0.0.1:55439/${database.name}`;process.env.DB_SSL='false';
 const db=require('../backend/src/db');await require('../backend/scripts/migrate').migrate();
 await provision(owner,'primary');
 assert.equal((await owner.query('SHOW server_version_num')).rows[0].server_version_num.startsWith('18'),true);
 result.database={name:database.name,version:(await owner.query('SELECT version() AS version')).rows[0].version,migrations:(await owner.query('SELECT name FROM edufusion_schema_migrations ORDER BY name')).rows.map(r=>r.name)};
 const admin=(await owner.query("INSERT INTO app_users(username,password_hash,role) VALUES('synthetic-rehearsal-admin','!','admin') RETURNING id")).rows[0].id;
 const campaign=randomUUID();await owner.query("INSERT INTO beta_campaigns(id,name,work_enabled) VALUES($1,'SYNTHETIC LOCAL REHEARSAL',true)",[campaign]);
 const {policy}=require('../backend/src/beta/policy');const {createSession}=require('../backend/src/lib/session');
 const people=[];
 for(let i=1;i<=5;i++){
   const uid=(await owner.query("SELECT edufusion_register_learner($1,$2,'university',NULL,NULL) AS id",['Synthetic Student '+i,`student${i}@rehearsal.invalid`])).rows[0].id;
   const pid=randomUUID();await owner.query("INSERT INTO beta_participants(id,campaign_id,app_user_id,expires_at) VALUES($1,$2,$3,clock_timestamp()+interval '7 days')",[pid,campaign,uid]);
   for(const [feature,p]of Object.entries(policy))await owner.query('INSERT INTO beta_allowances(participant_id,feature,base_units) VALUES($1,$2,$3)',[pid,feature,p.units]);
   let token;await createSession({headers:{},get:()=>undefined},{cookie(_n,v){token=v;}},{id:uid,role:'learner'});people.push({uid,pid,token});
 }
 const rsa=generateKeyPairSync('rsa',{modulusLength:2048}),ed=generateKeyPairSync('ed25519');
 const rsaFile=path.join(state,'synthetic-rsa.pem'),witnessKeys=path.join(state,'synthetic-witness-public.json');
 fs.writeFileSync(rsaFile,rsa.privateKey.export({type:'pkcs8',format:'pem'}));
 fs.writeFileSync(witnessKeys,JSON.stringify({synthetic:ed.publicKey.export({type:'spki',format:'pem'})}));
 const tlsKey=path.join(state,'synthetic-tls.key'),tlsCert=path.join(state,'synthetic-tls.crt');
 const tlsConfig=path.join(state,'synthetic-tls.cnf');
 fs.writeFileSync(tlsConfig,'[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=EduFusion Local Synthetic Witness\n[ext]\nbasicConstraints=critical,CA:TRUE\nsubjectAltName=IP:127.0.0.1,DNS:localhost\nsubjectKeyIdentifier=hash\nauthorityKeyIdentifier=keyid:always\nkeyUsage=critical,digitalSignature,keyEncipherment,keyCertSign,cRLSign\n');
 command('C:/Program Files/Git/usr/bin/openssl.exe',['req','-x509','-newkey','rsa:2048','-nodes','-days','2','-keyout',tlsKey,'-out',tlsCert,'-config',tlsConfig]);
 command('C:/Program Files/Git/usr/bin/openssl.exe',['verify','-CAfile',tlsCert,tlsCert]);
 const witnessToken=randomUUID()+randomUUID();
 const witnessFault={down:false};
 await listen(https.createServer({key:fs.readFileSync(tlsKey),cert:fs.readFileSync(tlsCert)},async(req,res)=>{
  if(witnessFault.down)return json(res,503,{code:'synthetic_witness_outage'});
  const bytes=await body(req);
  const target=https.request({host:'127.0.0.1',port:4186,path:'/grant',method:'POST',ca:fs.readFileSync(tlsCert),headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});
  target.on('error',()=>json(res,503,{code:'witness_unavailable'}));target.end(bytes);
 }),4181);
 await listen(http.createServer(async(req,res)=>{
  if(req.url==='/catalog')return json(res,200,{data:{id:'openai/gpt-oss-120b',endpoints:[{tag:'groq',context_length:131072,
    supported_parameters:['max_tokens'],pricing:{prompt:'0.00000015',completion:'0.00000060',discount:0}}]}});
  try{
   assert.equal(req.url,'/completions');const input=JSON.parse((await body(req)).toString());
   assert.equal(input.model,'openai/gpt-oss-120b');assert.equal(input.max_tokens,2400);
   assert.deepEqual(input.provider,{only:['groq'],order:['groq'],allow_fallbacks:false,require_parameters:true,max_price:{prompt:0.15,completion:0.60}});
   assert.ok(Buffer.byteLength(JSON.stringify(input.messages))<=8192);
   const operation=req.headers['x-request-id'],question=input.messages.at(-1).content;
   assert.equal(provider.logical.has(operation),false,'duplicate mock inference');
   const answer='LOCAL MOCK ANSWER: '+question;provider.logical.set(operation,answer);provider.paidRequests.push({operation,question});provider.calls.push({operation});
   json(res,200,{id:'gen-synthetic',choices:[{message:{content:answer},finish_reason:'stop'}],usage:{prompt_tokens:50,completion_tokens:20,cost:0}});
  }catch(e){json(res,409,{error:e.message});}
 }),4184);
 await listen(http.createServer(async(req,res)=>{
   const bytes=await body(req);const isChat=req.method==='POST'&&req.url==='/api/chatbot/chat';
   const input=isChat?JSON.parse(bytes.toString()):{};
   const record=isChat?{key:req.headers['idempotency-key'],question:input.question}:null;if(record)proxy.posts.push(record);
   const upstream=http.request({host:'127.0.0.1',port:4183,path:req.url,method:req.method,headers:req.headers},r=>{
     const parts=[];r.on('data',p=>parts.push(p));r.on('end',()=>{
       if(record)record.status=r.statusCode;
       let code;try{code=JSON.parse(Buffer.concat(parts).toString()).code;}catch{}
       fs.appendFileSync(path.join(state,'api-transactions.jsonl'),JSON.stringify({method:req.method,path:req.url,status:r.statusCode,key:req.headers['idempotency-key'],code})+'\n');
       if(isChat&&input.question===proxy.dropQuestion&&!proxy.dropped.length&&r.statusCode===200){proxy.dropped.push(record);res.destroy();return;}
       res.writeHead(r.statusCode,r.headers);res.end(Buffer.concat(parts));
     });
   });upstream.on('error',()=>{if(!res.destroyed)json(res,502,{error:'rehearsal upstream unavailable'});});upstream.end(bytes);
 }),4182);
 const login=await cluster.credential(database,'edufusion_backend_runtime');
 const runtimeUrl=`postgresql://${login.config.user}:${login.config.password}@127.0.0.1:55439/${database.name}`;
 const env={NODE_ENV:'test',DATABASE_URL:runtimeUrl,DB_SSL:'false',APP_ORIGIN:publicBase,FRONTEND_URL:publicBase,
  SESSION_COOKIE_SECURE:'false',CHATBOT_API_URL:'http://127.0.0.1:4180',CHATBOT_IDENTITY_MODE:'rs256',CHATBOT_JWT_ISSUER:publicBase,CHATBOT_JWT_AUDIENCE:'rehearsal-chatbot',CHATBOT_SIGNING_KEY_FILE:rsaFile,
  PRIVATE_BETA_CHATBOT_PILOT_ONLY:'true',PRIVATE_BETA_ENABLED:'true',PRIVATE_BETA_AI_ENABLED:'true',PRIVATE_BETA_CHATBOT_ENABLED:'true',PRIVATE_BETA_CLIENT_ENABLED:'true',PRIVATE_BETA_SPEND_ENABLED:'true',
  BETA_SPEND_WITNESS_URL:'https://127.0.0.1:4181',BETA_SPEND_WITNESS_TOKEN:witnessToken,BETA_SPEND_WITNESS_KEYS_FILE:witnessKeys,NODE_EXTRA_CA_CERTS:tlsCert,
  EDUPREDICT_API_URL:'http://127.0.0.1:4180',LECTURESCRIBE_API_URL:'http://127.0.0.1:4180',QUESTION_GENERATOR_API_URL:'http://127.0.0.1:4180',
  EDUPREDICT_SERVICE_KEY:'synthetic-edupredict-key-0000000000',CHATBOT_SERVICE_KEY:'synthetic-chatbot-key-000000000000',QUESTION_GENERATOR_SERVICE_KEY:'synthetic-qg-key-0000000000000000',LECTURESCRIBE_GATEWAY_KEY:'synthetic-lecture-key-000000000000'};
 Object.assign(process.env,env);process.env.DATABASE_URL=runtimeUrl;
 const contract=require('../backend/src/beta/spend/contracts'),manifest=contract.manifest('general_chat');
 const envelope=require('../backend/src/beta/spend/chatbotProfile');
 const profile={synthetic_approval:true,description:'Verified public tariff, synthetic provider-control attestations only',
   components:envelope.components,chatbot:envelope.transport,manifest,boundary:'general_chat'};
 const profileId=fingerprint(profile),approval={synthetic:true,not_launch_authorization:true};
 await owner.query(`INSERT INTO beta_spend_profiles(id,boundary,manifest,amount,provider,provider_ceiling,feature_ceiling,profile,evidence,expires_at,actor_id)
   VALUES($1,'general_chat',$2,$5,'openrouter',1600000,1600000,$3,$6,clock_timestamp()+interval '2 hours',$4)`,[profileId,manifest,JSON.stringify(profile),admin,envelope.amount,JSON.stringify(approval)]);
 const fund=(await owner.query('UPDATE beta_spend_fund SET paused=false,ceiling=$1,participant_ceiling=$2,warning_remaining=50000 RETURNING *',[envelope.campaignCeiling,envelope.participantCeiling])).rows[0];
 env.BETA_SPEND_EPOCH=fund.epoch;process.env.BETA_SPEND_EPOCH=fund.epoch;
 const witnessDir=path.join(state,'independent-witness');fs.mkdirSync(witnessDir);
 const approver=generateKeyPairSync('ed25519');const producerToken=randomUUID()+randomUUID(),betaKey='synthetic-beta-only-nonbillable';
 const witnessPolicy={v:1,kid:'synthetic',epoch:fund.epoch,campaign_id:campaign,profile_id:profileId,manifest,
   approval_evidence_digest:fingerprint(approval),boundary:'general_chat',amount:envelope.amount,participant_limit:5,
   participant_ceiling:envelope.participantCeiling,ceiling:envelope.campaignCeiling,expires_at:new Date(Date.now()+7200000).toISOString(),
   bounds_reference:'Synthetic local mock enforcement; public tariff only',provider_controls_reference:'Synthetic mock NO external billing authorization',
   transport:envelope.transport,credential_sha256:createHash('sha256').update(betaKey).digest('hex')};
 const paths={policy_file:path.join(witnessDir,'policy.json'),approval_key_file:path.join(witnessDir,'approver.pem'),signing_key_file:path.join(witnessDir,'signer.pem'),tls_key_file:tlsKey,tls_cert_file:tlsCert};
 fs.writeFileSync(paths.policy_file,JSON.stringify({claim:witnessPolicy,signature:sign(null,Buffer.from(fingerprint(witnessPolicy)),approver.privateKey).toString('base64url')}));
 fs.writeFileSync(paths.approval_key_file,approver.publicKey.export({type:'spki',format:'pem'}));fs.writeFileSync(paths.signing_key_file,ed.privateKey.export({type:'pkcs8',format:'pem'}));
 const configFile=path.join(witnessDir,'config.json');fs.writeFileSync(configFile,JSON.stringify({...paths,directory:path.join(witnessDir,'journal'),app_token:witnessToken,producer_token:producerToken,port:4186}));
 child('independent-witness',[path.join(root,'financial-witness/index.cjs'),'--initialize'],{WITNESS_CONFIG_FILE:configFile});
 const publicKeyFile=path.join(state,'synthetic-chatbot-public.pem');fs.writeFileSync(publicKeyFile,rsa.publicKey.export({type:'spki',format:'pem'}));
 const python='C:/Documents/EduFusion-Chatbot/.venv/Scripts/python.exe',source='C:/Users/HP/.codex/worktrees/chatbot-reliability-20261026';
 const providerHead=execFileSync('git',['rev-parse','HEAD'],{cwd:source,encoding:'utf8'}).trim();
 assert.equal(providerHead,process.argv[4] || '12af18293abac62382351e2e9d6cf9faaf754cf9','Chatbot head changed');
 result.compatibility={edufusionHead:result.base,chatbotHead:providerHead,foundation};
 const log=fs.openSync(path.join(state,'canonical-chatbot.log'),'w');
 const chatbot=spawn(python,[path.join(__dirname,'pilot-provider.py')],{cwd:source,windowsHide:true,env:{...process.env,CHATBOT_SOURCE:source,
   CHATBOT_JWT_ISSUER:publicBase,CHATBOT_PUBLIC_KEY_FILE:publicKeyFile,BETA_WITNESS_KEYS_FILE:witnessKeys,
   BETA_CHAT_API_KEY:betaKey,BETA_WITNESS_CONSUME_URL:'https://127.0.0.1:4186/consume',BETA_WITNESS_PRODUCER_TOKEN:producerToken,
   BETA_WITNESS_CA_FILE:tlsCert,PY_EGRESS_LOG:path.join(state,'python-egress-blocked.log')},stdio:['ignore',log,log]});
 fs.closeSync(log);children.push(chatbot);await waitHttp('http://127.0.0.1:4180/ready');
 result.services.push({name:'real canonical FastAPI Chatbot; mocked Mongo and OpenRouter IO',pid:chatbot.pid});
 result.syntheticAttestations={pricing:'21101 micro-USD reserved; public Groq tariff; zero actual billing',witness:'local TLS + Ed25519, bounds_verified/provider_controls_verified assert ONLY this fake provider',participants:'five fixture-seeded learner accounts, no invitation activation',activation:'real unconditional hold unchanged'};
 result.enabledTestFlags=Object.keys(env).filter(k=>k.startsWith('PRIVATE_BETA_')&&env[k]==='true');
 const roles=(await login.pool.query(`SELECT current_user,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls,has_schema_privilege(current_user,'public','CREATE') AS schema_create FROM pg_roles WHERE rolname=current_user`)).rows[0];
 for(const flag of ['rolsuper','rolcreatedb','rolcreaterole','rolbypassrls','schema_create'])assert.equal(roles[flag],false);
 result.database.runtimeRole=roles;
 await assert.rejects(login.pool.query('SELECT * FROM beta_feedback_submissions'),{code:'42501'});
 await assert.rejects(require('../backend/src/beta/spend').assertActivation(),{code:'beta_spend_external_guarantee_unverified'});
 const backend=child('backend',[path.join(__dirname,'backend.cjs')],env);await waitHttp('http://127.0.0.1:4183/api/ready');assert.equal(backend.exitCode,null);
 child('frontend',[path.join(root,'frontend/node_modules/vite/bin/vite.js'),'--config',path.join(__dirname,'vite.config.mjs'),'--configLoader','native','--host','127.0.0.1','--port','4179','--strictPort'],env);await waitHttp(publicBase);
 result.services.push({name:'PostgreSQL 18',port:55439},{name:'mock OpenRouter completions/catalog',port:4184},{name:'synthetic signed witness (TLS verified)',port:4181},{name:'transparent ACK-loss proxy',port:4182});
 checks('actual services ready; restricted runtime; original activation hold intact');
 // Negative probe executes in the exact backend process envelope/preload.
 child('negative-egress-probe',['-e',`(async()=>{for(const url of ['https://api.openai.com/v1/models','https://api.groq.com/openai/v1/models']){try{await fetch(url);process.exitCode=1;}catch(e){if(e.code!=='REHEARSAL_EGRESS_BLOCKED')throw e;}}})()`],env);
 browser=await chromium.launch({headless:true,args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-default-browser-check','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
 const browserRequests=[],browserBlocked=[];
 async function account(p){
   const context=await browser.newContext({baseURL:publicBase,serviceWorkers:'block',viewport:{width:1280,height:900}});contexts.push(context);
   await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==publicBase){browserBlocked.push(u.origin);return route.abort('blockedbyclient');}return route.continue();});
   await context.addCookies([{name:'ef_session',value:p.token,url:publicBase,httpOnly:true,sameSite:'Lax',secure:false}]);
   await context.addInitScript(()=>localStorage.setItem('edufusion:lang','en'));
   const page=await context.newPage();page.on('pageerror',error=>fs.appendFileSync(path.join(state,'browser-errors.log'),String(error)+'\n'));page.on('request',r=>{if(r.url().includes('/api/'))browserRequests.push({method:r.method(),path:new URL(r.url()).pathname,key:r.headers()['idempotency-key']});});
   return {context,page,p};
 }
 const a=await account(people[0]);await a.page.goto('/dashboard/chatbot');await expect(a.page.getByLabel('Question',{exact:true})).toBeVisible({timeout:30000});
 await a.page.getByLabel('Question',{exact:true}).fill('Explain routers rehearsal');
 await expect(a.page.getByRole('button',{name:'Send question',exact:true})).toBeEnabled({timeout:15000});await a.page.getByRole('button',{name:'Send question',exact:true}).click();
 await expect(a.page.getByText('LOCAL MOCK ANSWER: Explain routers rehearsal',{exact:true}).first()).toBeVisible({timeout:30000});
 assert.equal(provider.paidRequests.length,1);assert.equal(provider.logical.size,1);
 let op=(await owner.query('SELECT o.*,r.body,r.context FROM beta_operations o JOIN beta_operation_results r ON r.operation_id=o.id WHERE o.participant_id=$1',[people[0].pid])).rows[0];
 assert.equal(op.status,'committed');assert.equal(op.body.answer,'LOCAL MOCK ANSWER: Explain routers rehearsal');
 assert.deepEqual((await owner.query("SELECT reserved_units,committed_units FROM beta_allowances WHERE participant_id=$1 AND feature='general_message'",[people[0].pid])).rows[0],{reserved_units:0,committed_units:1});
 const firstOperation=op.id;await a.page.screenshot({path:path.join(state,'first-answer.png'),fullPage:true});
 checks('browser message -> real authentication/quota/witness/provider -> durable receipt -> rendered answer',{operation:firstOperation,providerDispatches:1});
 await a.page.reload();await expect(a.page.getByText('LOCAL MOCK ANSWER: Explain routers rehearsal',{exact:true}).first()).toBeVisible({timeout:15000});assert.equal(provider.paidRequests.length,1);
 checks('refresh reads saved result with no second dispatch');
 await a.page.getByRole('button',{name:'Start a separate request',exact:true}).first().click();
 await a.page.getByLabel('Question',{exact:true}).fill(proxy.dropQuestion);await expect(a.page.getByRole('button',{name:'Send question',exact:true})).toBeEnabled();await a.page.getByRole('button',{name:'Send question',exact:true}).click();
 await expect.poll(()=>proxy.dropped.length,{timeout:20000}).toBe(1);
 await expect.poll(()=>provider.paidRequests.length).toBe(2);
 await expect(a.page.getByRole('button',{name:'Open saved result',exact:true})).toHaveCount(2,{timeout:15000});
 const retry=await a.page.evaluate(async question=>{
   const client=await import('/src/services/betaClient.js');const before=await client.journal.read('general_chat');
   const response=await client.betaWrite('general_chat','/chatbot/chat',{question,session_id:'private-beta',mode:'general',document_ids:[]},{resume:true});
   const after=await client.journal.read('general_chat');return {before,after,answer:response.data.answer};
 },proxy.dropQuestion);
 assert.equal(retry.before.key,proxy.dropped[0].key);assert.equal(retry.after.key,retry.before.key);assert.equal(retry.answer,'LOCAL MOCK ANSWER: '+proxy.dropQuestion);
 assert.equal(proxy.posts.filter(p=>p.key===retry.before.key).length,1);assert.equal(provider.paidRequests.length,2);
 await a.page.reload();await expect(a.page.getByText('LOCAL MOCK ANSWER: '+proxy.dropQuestion,{exact:true}).first()).toBeVisible({timeout:15000});assert.equal(provider.paidRequests.length,2);
 checks('lost HTTP acknowledgement + explicit client retry + refresh recover original IndexedDB key without another POST',{key:retry.before.key,physicalPosts:1});
 const b=await account(people[1]);
 const api=async(who,method,url,data,key)=>{const r=await who.context.request[method](url,{...(data?{data}:{}),headers:{'X-Requested-With':'XMLHttpRequest',...(key?{'Idempotency-Key':key}:{})}});return {status:r.status(),body:await r.json()};};
 assert.equal((await api(b,'get','/api/beta/operations/'+firstOperation)).status,404);
 assert.equal((await api(b,'get','/api/beta/client/requests/'+retry.before.key+'?kind=general_chat')).status,404);
 assert.deepEqual((await api(b,'get','/api/chatbot/history/private-beta')).body.messages,[]);
 const anonymous=await browser.newContext({baseURL:publicBase});contexts.push(anonymous);assert.equal((await anonymous.request.get('/api/beta/operations/'+firstOperation)).status(),401);
 const csrf=await a.context.request.post('/api/chatbot/chat',{data:{question:'Must reject',session_id:'private-beta'},headers:{Origin:'https://evil.invalid','Idempotency-Key':randomUUID()}});assert.equal(csrf.status(),403);
 checks('second account, anonymous caller and cross-site write denied; no foreign history disclosed');
 const accounting=Number((await owner.query('SELECT sum(accounted) AS total FROM beta_spend_reservations')).rows[0].total);
 await owner.query('UPDATE beta_spend_fund SET ceiling=$1 WHERE id',[accounting]);
 const budgetKey=randomUUID(),budgetBody={question:'Budget rejection rehearsal',session_id:'private-beta',mode:'general',document_ids:[]};
 const refused=await api(b,'post','/api/chatbot/chat',budgetBody,budgetKey);assert.equal(refused.status,403);assert.equal(refused.body.code,'beta_budget_exhausted');assert.equal(provider.paidRequests.length,2);
 assert.equal((await api(a,'get','/api/beta/operations/'+firstOperation)).body.answer,'LOCAL MOCK ANSWER: Explain routers rehearsal');
 await a.page.reload();await expect(a.page.getByRole('button',{name:'Send question',exact:true})).toBeDisabled();await expect(a.page.getByText('LOCAL MOCK ANSWER: Explain routers rehearsal',{exact:true}).first()).toBeVisible();
 checks('real campaign budget exhaustion blocks new dispatch while owned saved results remain readable',{remainingFeatureQuotaBeforeRefusal:15,code:refused.body.code});
 // Restore only the fault-injected synthetic ceiling. Do not reset/delete any
 // ledger/counter/operation/receipt. Resume the same refused operation/key.
 await owner.query('UPDATE beta_spend_fund SET ceiling=1600000 WHERE id');
 assert.equal((await api(b,'post','/api/chatbot/chat',budgetBody,budgetKey)).status,200);
 // Failure injection changes only this disposable ledger/network proxy.
 const faultRequest=async(question)=>{const key=randomUUID(),data={question,session_id:'private-beta',mode:'general',document_ids:[]};return {key,data};};
 const studentFault=await faultRequest('Per-student budget refusal');const beforeFault=provider.paidRequests.length;
 await owner.query('UPDATE beta_spend_fund SET participant_ceiling=1 WHERE id');
 const studentDenied=await api(b,'post','/api/chatbot/chat',studentFault.data,studentFault.key);
 assert.equal(studentDenied.body.code,'beta_budget_exhausted');assert.ok(beforeFault*envelope.amount<1600000);assert.equal(provider.paidRequests.length,beforeFault);
 await owner.query('UPDATE beta_spend_fund SET participant_ceiling=320000 WHERE id');
 assert.equal((await api(b,'post','/api/chatbot/chat',studentFault.data,studentFault.key)).status,200);
 checks('per-student USD ceiling rejects with quota remaining; same-key resume after synthetic fault removed');
 const outage=await faultRequest('Independent witness outage');const beforeOutage=provider.paidRequests.length;witnessFault.down=true;
 const outageDenied=await api(b,'post','/api/chatbot/chat',outage.data,outage.key);
 assert.ok(outageDenied.status>=400);assert.equal(provider.paidRequests.length,beforeOutage);witnessFault.down=false;
 assert.equal((await api(b,'post','/api/chatbot/chat',outage.data,outage.key)).status,200);
 checks('separate witness outage fails closed before inference');
 const restore=await faultRequest('Restore skew protection');const beforeRestore=provider.paidRequests.length;
 const checkpoint=(await owner.query('SELECT witness_sequence,witness_head FROM beta_spend_fund')).rows[0];
 await owner.query("UPDATE beta_spend_fund SET witness_sequence=0,witness_head=$1 WHERE id",['0'.repeat(64)]);
 const stale=await api(b,'post','/api/chatbot/chat',restore.data,restore.key);assert.ok(stale.status>=400);assert.equal(provider.paidRequests.length,beforeRestore);
 await owner.query('UPDATE beta_spend_fund SET witness_sequence=$1,witness_head=$2 WHERE id',[checkpoint.witness_sequence,checkpoint.witness_head]);
 assert.equal((await api(b,'post','/api/chatbot/chat',restore.data,restore.key)).status,200);
 checks('primary restore skew cannot roll back independent durable witness; no extra paid dispatch');
 const latest=(await owner.query('SELECT witness_sequence,witness_head FROM beta_spend_fund')).rows[0];
 const oversized={v:1,command:'reserve',epoch:fund.epoch,sequence:Number(latest.witness_sequence),previous_head:latest.witness_head,
  reservation_id:randomUUID(),target_id:randomUUID(),target_kind:'operation',participant_id:people[0].pid,campaign_id:campaign,
  boundary:'general_chat',profile_id:profileId,manifest,pricing:profile,approval_evidence_digest:fingerprint(approval),
  amount:envelope.amount+1,pilot_ceiling:1600000,participant_ceiling:320000,cohort_limit:5};
 const boundStatus=await new Promise((resolve,reject)=>{const r=https.request({host:'127.0.0.1',port:4181,method:'POST',ca:fs.readFileSync(tlsCert),headers:{Authorization:'Bearer '+witnessToken,'Content-Type':'application/json'}},reply=>{reply.resume();reply.on('end',()=>resolve(reply.statusCode));});r.on('error',reject);r.end(JSON.stringify(oversized));});
 assert.equal(boundStatus,409);checks('independent witness rejects dispatch liability above approved bound');
 assert.equal((await api(b,'post','/api/chatbot/chat',{question:'Must not embed',mode:'documents',document_ids:[]},randomUUID())).body.code,'beta_launch_pending');
 checks('other Beta paid modes remain blocked server-side');
 const all=[a,b];for(const person of people.slice(2))all.push(await account(person));
 const duplicateKey=randomUUID(),duplicateBody={question:'Concurrent same-key rehearsal',session_id:'private-beta',mode:'general',document_ids:[]};
 const countBefore=provider.paidRequests.length;
 const duplicates=await Promise.all(Array.from({length:4},()=>api(all[2],'post','/api/chatbot/chat',duplicateBody,duplicateKey)));
 assert.ok(duplicates.every(r=>[200,202].includes(r.status)),JSON.stringify(duplicates));
 assert.equal(provider.paidRequests.length,countBefore+1);
 checks('concurrent identical Idempotency-Key has one provider call and one debit');
 for(let i=0;i<all.length;i++){
   const current=(await owner.query("SELECT committed_units FROM beta_allowances WHERE participant_id=$1 AND feature='general_message'",[people[i].pid])).rows[0].committed_units;
   const requests=Array.from({length:15-current+4},(_,j)=>api(all[i],'post','/api/chatbot/chat',{question:`Participant ${i+1} allowance message ${j}`,session_id:'private-beta',mode:'general',document_ids:[]},randomUUID()));
   const replies=await Promise.all(requests);const success=replies.filter(r=>r.status===200),denied=replies.filter(r=>r.body.code==='beta_quota_exhausted');
   assert.equal(success.length,15-current,JSON.stringify(replies));assert.equal(denied.length,4,JSON.stringify(replies));
 }
 const balances=(await owner.query("SELECT participant_id,base_units,reserved_units,committed_units FROM beta_allowances WHERE feature='general_message' ORDER BY participant_id")).rows;
 assert.equal(balances.length,5);for(const v of balances)assert.deepEqual([v.base_units,v.reserved_units,v.committed_units],[15,0,15]);
 assert.equal(provider.paidRequests.length,75);assert.equal(provider.logical.size,75);assert.equal(provider.duplicates,0);
 checks('five accounts concurrently enforce 15 lifetime messages each; over-quota requests never dispatch',{balances,totalMockDispatches:75});
 await owner.query("UPDATE beta_participants SET activated_at=statement_timestamp()-interval '8 days',expires_at=statement_timestamp()-interval '1 day' WHERE id=$1",[people[0].pid]);
 const expired=await api(a,'post','/api/chatbot/chat',{question:'Expired participant new work',session_id:'private-beta',mode:'general',document_ids:[]},randomUUID());assert.equal(expired.body.code,'beta_trial_expired');assert.equal(provider.paidRequests.length,75);
 assert.equal((await api(a,'get','/api/beta/operations/'+firstOperation)).status,200);await a.page.reload();await expect(a.page.getByRole('button',{name:'Send question',exact:true})).toBeDisabled();await expect(a.page.getByText('LOCAL MOCK ANSWER: Explain routers rehearsal',{exact:true}).first()).toBeVisible();
 await a.page.screenshot({path:path.join(state,'expired-saved-results.png'),fullPage:true});
 checks('expired trial cannot dispatch; authenticated browser still shows saved answers',{code:expired.body.code});
 const counts=(await owner.query(`SELECT (SELECT count(*)::int FROM beta_operations) AS operations,(SELECT count(*)::int FROM beta_operation_results) AS receipts,
  (SELECT count(*)::int FROM beta_usage_events WHERE event='committed') AS committed_events,(SELECT count(*)::int FROM beta_spend_reservations) AS financial_reservations,
  (SELECT count(*)::int FROM beta_spend_dispatches) AS dispatch_permits,(SELECT count(*)::int FROM beta_feedback_processing_approvals) AS feedback_approvals`)).rows[0];
 assert.deepEqual(counts,{operations:75,receipts:75,committed_events:75,financial_reservations:75,dispatch_permits:75,feedback_approvals:0});
 result.database.finalCounts=counts;result.provider={physicalPaidRequests:75,logicalPaidDispatches:75,duplicates:0,totalRequests:provider.calls.length};const journal=fs.readFileSync(path.join(witnessDir,'journal/journal.jsonl'),'utf8').trim().split('\n').map(JSON.parse);result.witness={signedGrants:journal.filter(r=>r.event.kind==='grant').length,consumed:journal.filter(r=>r.event.kind==='consume').length,persistentJournal:true,separateProcess:true,approvalsSynthetic:true};assert.equal(result.witness.signedGrants,150);assert.equal(result.witness.consumed,75);
 result.proxy={paidPosts:proxy.posts.length,dropped:proxy.dropped,secondPostsForLostKey:proxy.posts.filter(p=>p.key===retry.before.key).length};result.browser={apiRequests:browserRequests.length,apiResponseInterception:false,blockedExternalOrigins:[...new Set(browserBlocked)]};
 const guardLogs=fs.readFileSync(process.env.REHEARSAL_EGRESS_LOG,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l));
 const blocked=guardLogs.filter(x=>x.event==='blocked');assert.equal(blocked.filter(x=>x.process==='negative-egress-probe').length,2);assert.equal(blocked.filter(x=>x.process!=='negative-egress-probe').length,0);
 const connections=guardLogs.filter(x=>x.event==='allowed_socket');assert.ok(connections.every(x=>['127.0.0.1','localhost','::1','::ffff:127.0.0.1'].includes(x.host)));
 result.outbound={realBillableConnections:0,enforcedNodeLoopbackAllowlist:true,negativeProbesBlocked:2,unexpectedApplicationExternalAttempts:0,allowedSocketConnections:connections.length,browserOriginAllowlist:true};
 checks('zero outbound billable traffic: Node fetch/socket/DNS guard and browser origin allowlist verified');
 assert.equal(fs.existsSync(path.join(state,'python-egress-blocked.log')),false);result.budgets={studentUSD:0.32,campaignUSD:1.60,perOperationMicroUSD:21101,accountedMicroUSD:Number((await owner.query('SELECT sum(accounted) AS n FROM beta_spend_reservations')).rows[0].n)};result.status='PASS';
 await cluster.admin.query('CREATE DATABASE edufusion_beta_test');
 const regressionEnv={...process.env,BETA_TEST_PG_ONLY:'true',BETA_TEST_PG_PORT:'55439',BETA_TEST_PG_PASSWORD:'rehearsal-synthetic-only',
   REHEARSAL_LABEL:'regression',REHEARSAL_EGRESS_LOG:path.join(state,'postgres-regression-egress.jsonl')};
 for(const k of Object.keys(regressionEnv))if(k.startsWith('PRIVATE_BETA_') || k.startsWith('BETA_SPEND_'))delete regressionEnv[k];
 const regressionLog=fs.openSync(path.join(state,'postgres-regression.log'),'w');
 try{execFileSync(process.execPath,['--test','--test-concurrency=1','backend/test/betaChatbot.test.js','backend/test/betaSpend.test.js','backend/test/betaPilotWitness.test.js',
   'backend/test/chatbotIdentity.test.js','backend/test/chatbotCanonicalRoutes.test.js','backend/test/chatbotAuthDeadline.test.js'],
   {cwd:root,env:regressionEnv,windowsHide:true,stdio:['ignore',regressionLog,regressionLog]});}finally{fs.closeSync(regressionLog);}
 await cluster.admin.query('DROP DATABASE edufusion_beta_test');
 checks('focused PostgreSQL 18, witness, transport, authorization and legacy regressions passed');
 await db.pool.end();
}
main().catch(e=>{result.status='FAIL';result.error={message:e.message,stack:e.stack};console.error(e.stack);process.exitCode=1;}).finally(async()=>{
 if(result.status==='FAIL'){
 try{if(database)fs.writeFileSync(path.join(state,'failed-database.json'),JSON.stringify({operations:(await database.owner.query('SELECT id,status,feature FROM beta_operations')).rows,spend:(await database.owner.query('SELECT id,state,amount,accounted FROM beta_spend_reservations')).rows},null,2));}catch{}
 for(const context of contexts)for(const p of context.pages()){try{fs.writeFileSync(path.join(state,'failure-page.txt'),await p.locator('body').innerText());await p.screenshot({path:path.join(state,'failure.png'),fullPage:true});}catch{}}
 fs.writeFileSync(path.join(state,'failed-provider.json'),JSON.stringify({paid:provider.paidRequests,calls:provider.calls}));
 }
 for(const context of contexts)await context.close().catch(()=>{});if(browser)await browser.close().catch(()=>{});
 for(const p of children){if(p.exitCode===null)p.kill();}
 for(const p of children)if(p.exitCode===null)await Promise.race([new Promise(r=>p.once('exit',r)),new Promise(r=>setTimeout(r,3000))]);
 for(const server of servers){server.closeAllConnections?.();await new Promise(r=>server.close(r));}
 try{await require('../backend/src/db').pool.end();}catch{}
 if(cluster)await cluster.close().catch(e=>{result.cleanupError=e.message;process.exitCode=1;});
 if(pgStarted)try{command(path.join(pgBin,'pg_ctl.exe'),['-D',pgData,'-m','fast','-w','stop']);}catch(e){result.cleanupError=e.message;}
 result.servicesStopped=true;save();console.log('REHEARSAL '+result.status+' evidence='+path.join(state,'evidence.json'));
 // If a failed setup left an application-owned Pool, terminate only this runner.
 setTimeout(()=>process.exit(process.exitCode||0),100).unref();
});
