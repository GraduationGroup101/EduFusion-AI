const express = require('express');
const study = require('../beta/study');
const local = require('../beta/studyLearning');
const primary = require('../db');
const db = require('../lectureStudy/database');
const validate = require('../lectureStudy/validation');
const { studyEnabled } = require('../beta/access');
const { text, object, integer } = require('../lib/validation');
const { videoId } = require('../lib/lectureScribe');
const { aiLimiter, learnerBudget } = require('../middleware/limits');
const { sendError } = require('../beta/lectureTools');
const router = express.Router();
const wrap = fn => async (req, res) => {
  try { await fn(req, res); }
  catch (error) {
    if (error.code?.startsWith('beta_')) return sendError(res, error);
    const status = error.statusCode && error.statusCode < 500 ? error.statusCode : 503;
    return res.status(status).json({ error: status < 500 ? error.message : 'Lecture Study is temporarily unavailable' });
  }
};
router.get('/status', wrap(async (req, res) => {
  const configured = db.enabled() && Boolean(process.env.LEARNING_DATABASE_URL);
  const state = configured && (await primary.readQuery(`SELECT b.id AS retained,
    p.revoked_at IS NULL AND p.expires_at>clock_timestamp() AND c.work_enabled AS admissible
    FROM beta_participants p JOIN beta_campaigns c ON c.id=p.campaign_id
    LEFT JOIN beta_study_bindings b ON b.participant_id=p.id AND b.removed_at IS NULL WHERE p.id=$1`, [req.betaParticipant.id])).rows[0];
  const trial = req.user.early_access_trial;
  const aiEnabled = configured && studyEnabled() && state?.admissible && (!trial || await trialReady('study_prepare'));
  // Existing clients use enabled to decide whether to load the saved library.
  // Closing paid admission must not hide retained material or completed work.
  const retained = state?.retained;
  const online = aiEnabled && await study.workerOnline();
  res.json({ enabled: Boolean(aiEnabled || retained), ai_enabled: Boolean(aiEnabled), worker_online: Boolean(online) });
}));
async function trialReady(boundary) {
  if (!require('../beta/earlyAccessTrial').allowsBoundary(boundary)) return false;
  try {
    require('../beta/spend/witness').producerConfig(boundary);
    await require('../beta/spend').profile({query:primary.readQuery},boundary);
    return true;
  } catch (error) {
    if (['beta_spend_pricing','beta_spend_configuration'].includes(error.code)) return false;
    throw error;
  }
}
async function requireTrialWork(req,boundary) {
  if (req.user.early_access_trial && (!await trialReady(boundary) || !await study.workerOnline())) {
    throw Object.assign(new Error('beta_launch_pending'),{code:'beta_launch_pending'});
  }
}
router.use((_req, res, next) => db.enabled() && process.env.LEARNING_DATABASE_URL ? next()
  : res.status(503).json({ error: 'Lecture study has not been enabled yet' }));
router.get('/lectures', wrap(async (req, res) => {
  const offset = integer(req.query.offset ?? 0, 'Offset', 0, 100000);
  const rows = (await primary.readQuery('SELECT id FROM beta_study_bindings WHERE participant_id=$1 AND removed_at IS NULL OFFSET $2 LIMIT 20', [req.betaParticipant.id, offset])).rows;
  res.json({ lectures: await Promise.all(rows.map(row => study.lecture(req, row.id))), offset });
}));
const importSource = route => wrap(async (req, res) => {
  await requireTrialWork(req,'study_prepare');
  object(req.body);
  let requested;
  if (route === 'import') requested = { jobId: text(req.body.job_id, 'Job ID', { max: 200 }), enrollmentId: req.body.enrollment_id || null };
  else {
    const source = validate.source(req.body);
    requested = { videoId: videoId(source.youtube_url), language: req.body.language, enrollmentId: source.enrollment_id };
  }
  const id = await study.importSource(req, requested);
  const { work } = await study.preparation(req, id);
  if (work.state === 'terminal') return res.status(work.receipt.status).json(work.receipt.body);
  const lecture = await study.lecture(req, id);
  res.status(work.state === 'published' ? 200 : 202).json({ lecture, job: study.jobView(work) });
});
router.post('/lectures', aiLimiter, learnerBudget('lecture'), importSource('url'));
router.post('/import', aiLimiter, learnerBudget('lecture'), importSource('import'));
router.get('/lectures/:id', wrap(async (req, res) => res.json({ lecture: await study.lecture(req, validate.id(req.params.id)) })));
router.get('/lectures/:id/transcript', wrap(async (req, res) => {
  const { binding, source } = await study.binding(req, validate.id(req.params.id));
  res.json({ transcript: { id: binding.id, title: source.title, language: source.language, transcript: source.transcript, raw_transcript: null } });
}));
router.delete('/lectures/:id', wrap(async (req, res) => { await study.tombstone(req, validate.id(req.params.id), true); res.json({ success: true }); }));
router.get('/lectures/:id/messages', wrap(async (req, res) => res.json({ messages: await study.messages(req, validate.id(req.params.id)) })));
router.delete('/lectures/:id/messages', wrap(async (req, res) => { await study.tombstone(req, validate.id(req.params.id), false); res.json({ success: true }); }));
router.post('/lectures/:id/messages', aiLimiter, wrap(async (req, res) => {
  await requireTrialWork(req,'study_chat');
  object(req.body);
  const result = await study.enqueue(req, validate.id(req.params.id), 'chat', { question: text(req.body.question, 'Question', { max: 2000 }) });
  res.status(result.status).json(result.body);
}));
router.get('/lectures/:id/quizzes', wrap(async (req, res) => {
  const rows = await study.visibleWork(req, validate.id(req.params.id), 'quiz');
  const quizzes = await Promise.all(rows.map(async work => { await local.published(work); return { id: work.id, lecture_id: work.binding_id, version: 1, created_at: new Date(work.created_at).toISOString() }; }));
  res.json({ quizzes });
}));
router.post('/lectures/:id/quizzes', aiLimiter, wrap(async (req, res) => {
  await requireTrialWork(req,'study_quiz');
  const result = await study.enqueue(req, validate.id(req.params.id), 'quiz', validate.counts(req.body));
  res.status(result.status).json(result.body);
}));
router.get('/quizzes/:id', wrap(async (req, res) => res.json({ quiz: validate.publicQuiz(await study.quiz(req, validate.id(req.params.id))) })));
router.post('/quizzes/:id/attempts', wrap(async (req, res) => {
  object(req.body);
  const quiz = await study.quiz(req, validate.id(req.params.id));
  const { binding } = await study.binding(req, quiz.lecture_id);
  res.json({ attempt: await local.submitAttempt(req, binding, quiz, study.key(req), object(req.body.answers)) });
}));
router.get('/lectures/:id/attempts', wrap(async (req, res) => {
  const { binding } = await study.binding(req, validate.id(req.params.id));
  res.json({ attempts: await local.attempts(binding) });
}));
router.get('/lectures/:id/recommendations', wrap(async (req, res) => {
  const { binding } = await study.binding(req, validate.id(req.params.id));
  const concepts = new Map();
  for (const attempt of await local.attempts(binding)) for (const item of attempt.feedback) {
    if (item.correct === null) continue;
    const entry = concepts.get(item.concept) || { concept: item.concept, correct: 0, total: 0, citations: item.citations || [] };
    entry.total++; if (item.correct) entry.correct++; concepts.set(item.concept, entry);
  }
  res.json({ weak_concepts: [...concepts.values()].filter(item => item.total >= 3 && item.correct / item.total < 0.6),
    course: null, prediction: null, steps: ['Review the cited lecture sections'], academic_records_changed: false });
}));
router.get('/jobs/:id', wrap(async (req, res) => {
  const result = await study.readOperation(req, validate.id(req.params.id));
  res.status(result.status >= 400 ? result.status : 200).json(result.body);
}));
// Retry is recovery of the same durable ID. It never resets inference fences.
router.post('/jobs/:id/retry', aiLimiter, learnerBudget('lecture'), wrap(async (req, res) => {
  const result = await study.readOperation(req, validate.id(req.params.id));
  res.status(result.status).json(result.body);
}));
router.use((_req, res) => res.status(404).json({ code: 'beta_operation_not_found' }));
module.exports = router;
