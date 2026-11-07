const TRIAL_SECONDS = 7 * 24 * 60 * 60;
const ORAL_SESSION_SECONDS = 600;

const policy = Object.freeze(Object.fromEntries(Object.entries({
  lecture_source: { units: 1, maxSeconds: 3600 },
  visual_source: { units: 1, maxSeconds: 900 },
  general_message: { units: 15 },
  document_ingest: { units: 1 },
  document_message: { units: 6 },
  lecture_message: { units: 6 },
  lecture_quiz: { units: 1, maxQuestions: 10 },
  document_generation: { units: 2, maxQuestions: 10 },
  oral_session: { units: 1, maxSeconds: ORAL_SESSION_SECONDS },
}).map(([feature, limits]) => [feature, Object.freeze(limits)])));

const enabled = () => process.env.PRIVATE_BETA_ENABLED === 'true';

module.exports = { policy, enabled, TRIAL_SECONDS, ORAL_SESSION_SECONDS };
