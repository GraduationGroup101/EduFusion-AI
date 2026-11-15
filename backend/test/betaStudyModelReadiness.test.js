const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkModel } = require('../scripts/betaStudyWorker');

test('Study model readiness checks inventory without inference', async t => {
  const url = process.env.LECTURE_STUDY_OLLAMA_URL;
  const model = process.env.LECTURE_STUDY_MODEL;
  const fetch = global.fetch;
  t.after(() => {
    for (const [name,value] of Object.entries({LECTURE_STUDY_OLLAMA_URL:url,LECTURE_STUDY_MODEL:model})) {
      if (value === undefined) delete process.env[name];
      else process.env[name]=value;
    }
    global.fetch = fetch;
  });
  delete process.env.LECTURE_STUDY_OLLAMA_URL;
  await assert.rejects(checkModel(), /endpoint is not configured/);
  process.env.LECTURE_STUDY_OLLAMA_URL = 'http://ollama.synthetic.test/';
  process.env.LECTURE_STUDY_MODEL = 'synthetic:installed';
  let inventory = [];
  global.fetch = async (target, options) => {
    assert.equal(target.href, 'http://ollama.synthetic.test/api/tags');
    assert.equal(options.method, undefined);
    assert.equal(options.redirect, 'error');
    return Response.json({ models:inventory });
  };
  await assert.rejects(checkModel(), /not installed/);
  inventory = [{ name:'synthetic:installed', digest:'a'.repeat(64) }];
  await checkModel();
});
