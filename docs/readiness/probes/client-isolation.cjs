/* Audit-only observation probe. No API, OAuth, SMTP or paid provider calls.
 * Run from the repository root: node docs/readiness/probes/client-isolation.cjs
 * Requires frontend dependencies and installed Chrome (override AUDIT_BROWSER_CHANNEL).
 * Unsafe observations are evidence of a defect, NOT passing safety assertions.
 */
const {spawn} = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const {chromium} = require(path.join(root, 'frontend/node_modules/@playwright/test'));
const origin = 'http://127.0.0.1:4189';
async function main() {
  const server = spawn(process.execPath, [path.join(root, 'frontend/node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '4189', '--strictPort'], {cwd:path.join(root,'frontend'), windowsHide:true, stdio:'pipe'});
  let browser;
  try {
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Local Vite startup timeout')),30000);
      server.stdout.on('data',data=>{if(data.toString().includes('4189')){clearTimeout(timer);resolve();}});
      server.once('exit',code=>{clearTimeout(timer);reject(new Error('Vite exited: '+code));});
    });
    browser=await chromium.launch({channel:process.env.AUDIT_BROWSER_CHANNEL||'chrome',headless:true});
    const page=await browser.newPage();
    await page.route('**/*',route=>{
      const request=route.request();
      if(!request.url().startsWith(origin+'/'))return route.abort();
      if(request.isNavigationRequest())return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><body>Local isolation probe</body></html>'});
      if(new URL(request.url()).pathname.startsWith('/api/'))return route.abort();
      return route.continue();
    });
    await page.goto(origin+'/login');
    const observations=await page.evaluate(async()=>{
      const session=await import('/src/services/api.js');
      const client=await import('/src/services/betaClient.js');
      const a={role:'Student',id:7,beta_participant_id:'00000000-0000-4000-8000-000000000007'};
      const b={role:'Student',id:8,beta_participant_id:'00000000-0000-4000-8000-000000000008'};
      let respond,config;
      session.default.defaults.adapter=c=>{config=c;return new Promise((resolve,reject)=>{respond={resolve,reject};});};
      session.setSessionUser(a);
      const pending=client.betaGet('/beta/audit-probe').then(()=>({accepted:true}),error=>({accepted:false,code:error.code||null}));
      session.setSessionUser(b);
      const revisionPresent=config.sessionRevision!==undefined;
      respond.reject(Object.assign(new Error('Synthetic stale 401'),{config,response:{status:401,data:{},config}}));
      await pending;
      const stale401ClearedNewAccount=session.getSessionUser()===null;
      session.setSessionUser(a);
      const aba=client.betaGet('/beta/audit-probe').then(()=>({accepted:true}),error=>({accepted:false,code:error.code||null}));
      session.setSessionUser(b);session.setSessionUser(a);
      respond.resolve({data:{synthetic:true},status:200,headers:{},config});
      const abaResult=await aba;
      session.setSessionUser(a);
      const oral=client.betaOral.start('synthetic-session').then(()=>({accepted:true}),error=>({accepted:false,code:error.code||null}));
      session.setSessionUser(b);
      respond.resolve({data:{session:{id:'synthetic-session'}},status:200,headers:{},config});
      const oralResult=await oral;
      return {revisionPresent,stale401ClearedNewAccount,abaAccepted:abaResult.accepted,oralAcceptedAfterAccountChange:oralResult.accepted,transport:'in-memory axios adapter; zero HTTP API dispatches'};
    });
    console.log(JSON.stringify({probe:'client-isolation',observations},null,2));
  } finally {
    if(browser)await browser.close();
    server.kill();
  }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
