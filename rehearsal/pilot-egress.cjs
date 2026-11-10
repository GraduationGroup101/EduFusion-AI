// Disposable rehearsal containment, loaded before any application code.
const fs = require('node:fs');
const net = require('node:net');
const dns = require('node:dns');
const ports = new Set([4179,4180,4181,4182,4183,4184,4186,55439]);
if(process.env.REHEARSAL_LABEL==='regression'){
  const listen=net.Server.prototype.listen;
  net.Server.prototype.listen=function(...args){
    const register=()=>{const address=this.address();if(address?.port)ports.add(address.port);};
    this.once('listening',register);const server=listen.apply(this,args);register();return server;
  };
}
const local = host => ['localhost','127.0.0.1','::1','::ffff:127.0.0.1'].includes(String(host).replace(/^\[|\]$/g,''));
const record = event => fs.appendFileSync(process.env.REHEARSAL_EGRESS_LOG,JSON.stringify({process:process.env.REHEARSAL_LABEL,...event})+'\n');
function reject(host,port,transport) {
  record({event:'blocked',host:String(host),port:Number(port)||null,transport});
  throw Object.assign(new Error('REHEARSAL_EGRESS_BLOCKED'),{code:'REHEARSAL_EGRESS_BLOCKED'});
}
const connect=net.Socket.prototype.connect;
net.Socket.prototype.connect=function(...args){
  const [options]=Array.isArray(args[0])?args[0]:net._normalizeArgs(args);
  if(options.path){if(!String(options.path).startsWith('\\\\.\\pipe\\'))reject('pipe',0,'socket');}
  else {
    const host=options.host||'localhost',port=Number(options.port);
    if(!local(host)||!ports.has(port))reject(host,port,'socket');
    record({event:'allowed_socket',host,port});
  }
  return connect.apply(this,args);
};
const localLookup=host=>local(host)||['0.0.0.0','::','0000:0000:0000:0000:0000:0000:0000:0000'].includes(host);
const lookup=dns.lookup;
dns.lookup=function(host,...args){if(!localLookup(host))reject(host,0,'dns');return lookup.call(this,host,...args);};
const lookupPromise=dns.promises.lookup;
dns.promises.lookup=async function(host,...args){if(!localLookup(host))reject(host,0,'dns-promise');return lookupPromise.call(this,host,...args);};
const originalFetch=global.fetch;
global.fetch=async function(input,...args){
  const url=new URL(typeof input==='string'||input instanceof URL?input:input.url);
  const port=Number(url.port|| (url.protocol==='https:'?443:80));
  if(!['http:','https:'].includes(url.protocol)||!local(url.hostname)||!ports.has(port))reject(url.hostname,port,'fetch');
  record({event:'allowed_fetch',host:url.hostname,port,path:url.pathname});
  return originalFetch(input,...args);
};
