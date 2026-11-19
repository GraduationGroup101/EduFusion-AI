require('dotenv').config();
const { setTimeout: delay } = require('node:timers/promises');
const { Processor } = require('./lectureStudyWorker');
const worker = require('../src/beta/studyWorker');
const { studyEnabled } = require('../src/beta/access');
const primary = require('../src/db');
const learning = require('../src/lectureStudy/database');
const { randomUUID } = require('node:crypto');
async function checkDatabase() {
  if (!learning.enabled()) throw new Error('Study database is not configured');
  await learning.transaction(async client => {
    await client.query('SET TRANSACTION READ ONLY');
    const { rows: [state] } = await client.query(`
      SELECT (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS verified_transport,
             has_table_privilege(current_user,'beta_study_workers','INSERT') AS can_insert,
             has_column_privilege(current_user,'beta_study_workers','heartbeat_at','UPDATE') AS can_update,
             EXISTS (SELECT 1 FROM beta_operator_learning_authority WHERE id) AS has_authority`);
    if (!state.verified_transport || !state.can_insert || !state.can_update || !state.has_authority)
      throw new Error('Study database privileges or TLS are unavailable');
  });
}

async function checkModel() {
  require('../src/beta/spend/credentials').key('BETA_ORAL_EXAM_API_KEY','ORAL_EXAM_API_KEY');
  const model = process.env.LECTURE_STUDY_MODEL || 'openai/gpt-oss-120b';
  if (model !== 'openai/gpt-oss-120b') throw new Error('Unsupported Study model');
  const response = await fetch('https://openrouter.ai/api/v1/models/' + model + '/endpoints', {
    redirect:'error', signal:AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Study model metadata is unavailable');
  const { data } = await response.json();
  const ready = data?.endpoints?.some(endpoint => endpoint.provider_name?.toLowerCase()==='groq'
    && Number(endpoint.pricing?.prompt)<=0.00000015 && Number(endpoint.pricing?.completion)<=0.00000060
    && Number(endpoint.pricing?.request)===0
    && endpoint.supported_parameters?.includes('response_format'));
  if (!ready) throw new Error('Configured Study model route is unavailable');
}

async function run() {
  if (process.argv.includes('--check-model')) return checkModel();
  if (process.argv.includes('--check-database')) {
    try { await checkDatabase(); }
    finally { await learning.close(); await primary.pool.end(); }
    return;
  }
  // --reconcile settles existing outboxes with gates closed and never runs AI.
  if (!studyEnabled() && !process.argv.includes('--reconcile')) return;
  const processor = new Processor();
  const workerId = randomUUID();
  const heartbeat = async () => {
    if (!process.argv.includes('--reconcile')) await learning.query('INSERT INTO beta_study_workers(id) VALUES ($1) ON CONFLICT(id) DO UPDATE SET heartbeat_at=clock_timestamp()', [workerId]);
  };
  let timer;
  let stopping = false;
  const stop = () => { stopping = true; processor.stop(); };
  process.once('SIGTERM', stop); process.once('SIGINT', stop);
  try {
    await heartbeat();
    timer = setInterval(() => heartbeat().catch(() => {}), 30000);
    do {
      await worker.cycle(process.argv.includes('--reconcile') ? null : processor, () => !stopping);
      if (!stopping && !process.argv.includes('--once')) await delay(5000);
    } while (!stopping && !process.argv.includes('--once'));
  } finally { if (timer) clearInterval(timer); processor.stop(); await learning.close(); await primary.pool.end(); }
}
if (require.main === module) run().catch(error => { console.error('Beta Study worker stopped:', error.code || error.name); process.exitCode = 1; });
module.exports = { run, checkDatabase, checkModel };
