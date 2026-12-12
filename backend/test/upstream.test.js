const assert=require('node:assert/strict');
const {test}=require('node:test');
const {requestUpstream}=require('../src/lib/upstream');
test('a deadline also cancels a stalled response body',async()=>{
  const original=global.fetch;
  global.fetch=async(url,{signal})=>new Response(new ReadableStream({start(controller){signal.addEventListener('abort',()=>controller.error(Object.assign(new Error('aborted'),{name:'AbortError'})));}}));
  try{await assert.rejects(requestUpstream(null,'https://provider.test',{},{timeoutMs:30}),{name:'AbortError'});}
  finally{global.fetch=original;}
});
test('POST requests are never retried automatically',async()=>{
  const original=global.fetch;let calls=0;
  global.fetch=async()=>{calls++;return new Response('{}',{status:503});};
  try{assert.equal((await requestUpstream(null,'https://provider.test',{method:'POST'},{retries:3})).status,503);assert.equal(calls,1);}
  finally{global.fetch=original;}
});

test('gateway rejects redirects and stops before dispatch on disconnect', async t => {
  const send = t.mock.method(global, 'fetch', async (_, options) => {
    assert.equal(options.redirect, 'error');
    return new Response('ok');
  });
  await requestUpstream(null, 'https://provider.test', {method:'POST', redirect:'follow'});
  await assert.rejects(requestUpstream({res:{destroyed:true}}, 'https://provider.test'), {name:'AbortError'});
  assert.equal(send.mock.callCount(), 1);
});
test('oversized streaming responses are cancelled', async t => {
  let cancelled = false;
  t.mock.method(global, 'fetch', async () => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(9)); },
    cancel() { cancelled = true; },
  })));
  await assert.rejects(requestUpstream(null,'https://provider.test',{}, {maxBytes:8}), {statusCode:502});
  assert.equal(cancelled,true);
});
