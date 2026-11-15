const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkModel } = require('../scripts/betaStudyWorker');

test('Study readiness checks the approved OpenRouter route without inference', async t => {
  const names = ['ORAL_EXAM_API_KEY','BETA_ORAL_EXAM_API_KEY','LECTURE_STUDY_MODEL'];
  const saved = Object.fromEntries(names.map(name => [name,process.env[name]]));
  const fetch = global.fetch;
  t.after(() => {
    for (const [name,value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name]=value;
    }
    global.fetch = fetch;
  });
  delete process.env.ORAL_EXAM_API_KEY;
  delete process.env.BETA_ORAL_EXAM_API_KEY;
  await assert.rejects(checkModel(), {code:'beta_spend_credentials_required'});
  process.env.ORAL_EXAM_API_KEY = 'synthetic';
  delete process.env.LECTURE_STUDY_MODEL;
  let endpoints = [];
  global.fetch = async (target, options) => {
    assert.equal(target, 'https://openrouter.ai/api/v1/models/openai/gpt-oss-120b/endpoints');
    assert.equal(options.method, undefined);
    assert.equal(options.redirect, 'error');
    return Response.json({ data:{endpoints} });
  };
  await assert.rejects(checkModel(), /route is unavailable/);
  endpoints = [{provider_name:'Groq',pricing:{prompt:'0.00000015',completion:'0.0000006',request:'0'},
    supported_parameters:['response_format']}];
  await checkModel();
});
