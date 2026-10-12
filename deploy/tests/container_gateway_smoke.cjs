// Production image, isolated synthetic network only.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
(async () => {
  assert.equal(fs.existsSync('/app/scripts/migrate.js'),false);
  assert.ok(fs.readdirSync('/app/migrations').some(x=>x.endsWith('.sql')));
  const base='http://frontend-fixture:8080';
  assert.equal((await fetch(base+'/healthz')).status,200);
  assert.equal((await fetch(base+'/dashboard/deep-link')).status,200);
  const health=await fetch(base+'/api/health');assert.equal(health.status,200);
  assert.equal((await health.json()).revision,process.env.APP_REVISION);
  assert.equal((await fetch(base+'/api/ready')).status,503);
  assert.equal((await fetch(base+'/api/student/me')).status,401);
  await new Promise((resolve,reject)=>{
    const req=http.get(base+'/api/oral-exam/realtime',{headers:{Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Version':'13','Sec-WebSocket-Key':'dGhlIHNhbXBsZSBub25jZQ==',Origin:'https://forged.invalid'}},res=>{try{assert.equal(res.statusCode,403);res.resume();resolve();}catch(e){reject(e);}});
    req.on('upgrade',(_,socket)=>{socket.destroy();reject(new Error('Forged origin was accepted'));});req.on('error',reject);req.setTimeout(5000,()=>req.destroy(new Error('Upgrade rejection timeout')));
  });
  console.log('PASS: proxy health, SPA, revision, unavailable schema, auth and WebSocket rejection');
})().catch(error=>{console.error(error.message);process.exitCode=1;});
