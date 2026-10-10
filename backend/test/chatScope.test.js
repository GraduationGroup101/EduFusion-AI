const assert = require('node:assert/strict');
const { test } = require('node:test');
const { toGuestHistory } = require('../src/lib/chatScope');
const exchange = (label, scope='general', provenance='university_guest') => [
  {role:'user',content:`question:${label}`,scope,provenance},
  {role:'assistant',content:`answer:${label}`,scope,provenance},
];
test('only server-classified general exchanges after the last private boundary are forwarded', () => {
  const history=[...exchange('old'),...exchange('grades','academic','edufusion_private'),...exchange('new')];
  assert.deepEqual(toGuestHistory(history),[{user:'question:new',assistant:'answer:new'}]);
  for (const scope of ['lecture','private','academic',undefined]) {
    assert.deepEqual(toGuestHistory([...exchange('old'),...exchange('secret',scope || 'unknown'),...exchange('safe')]),[{user:'question:safe',assistant:'answer:safe'}]);
  }
  assert.deepEqual(toGuestHistory([{role:'user',content:'legacy'},{role:'assistant',content:'private records'}]),[]);
  const forged=exchange('forged'); forged[1].source='edufusion_records';
  assert.deepEqual(toGuestHistory(forged),[]);
  assert.deepEqual(toGuestHistory([...exchange('safe'),{role:'user',content:'unpaired'}]),[]);
});
