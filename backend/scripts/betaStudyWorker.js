require('dotenv').config();
const { setTimeout: delay } = require('node:timers/promises');
const { Processor } = require('./lectureStudyWorker');
const worker = require('../src/beta/studyWorker');
const { studyEnabled } = require('../src/beta/access');
const primary = require('../src/db');
const learning = require('../src/lectureStudy/database');
const { randomUUID } = require('node:crypto');
async function run() {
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
module.exports = { run };
