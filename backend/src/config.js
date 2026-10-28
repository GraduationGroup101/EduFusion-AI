const { getAllowedOrigins } = require('./lib/corsOrigins');
const validateEnvironment = (env = process.env) => {
  const issues = [];
  try { getAllowedOrigins(env); } catch (error) { issues.push(error.message); }
  if (!env.DATABASE_URL) issues.push('DATABASE_URL is required');
  if (env.SESSION_COOKIE_SECURE !== undefined && !['true','false'].includes(env.SESSION_COOKIE_SECURE)) issues.push('SESSION_COOKIE_SECURE must be true or false');
  if (env.NODE_ENV === 'production' && env.SESSION_COOKIE_SECURE === 'false') issues.push('Session cookies must be Secure in production');
  for (const key of ['DATABASE_URL','CHATBOT_API_URL','EDUPREDICT_API_URL','LECTURESCRIBE_API_URL','QUESTION_GENERATOR_API_URL']) {
    if (!env[key]) continue;
    try {
      const url = new URL(env[key]);
      if (key === 'DATABASE_URL' ? !['postgres:','postgresql:'].includes(url.protocol) : !['http:','https:'].includes(url.protocol)) issues.push(`Invalid ${key} protocol`);
    } catch { issues.push(`Invalid ${key}`); }
  }
  if (env.DB_SSL !== undefined && !['true','false'].includes(env.DB_SSL)) issues.push('DB_SSL must be true or false');
  if (Boolean(String(env.GOOGLE_CLIENT_ID || '').trim()) !== Boolean(String(env.GOOGLE_CLIENT_SECRET || '').trim())) issues.push('GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together');
  if (env.SMTP_PORT !== undefined && !/^\d{2,5}$/.test(env.SMTP_PORT)) issues.push('SMTP_PORT must be a port number');
  if (env.SMTP_SECURE !== undefined && !['true','false'].includes(env.SMTP_SECURE)) issues.push('SMTP_SECURE must be true or false');
  if (Boolean(String(env.SMTP_HOST || '').trim()) !== Boolean(String(env.MAIL_FROM || '').trim())) issues.push('SMTP_HOST and MAIL_FROM must be set together');
  if (env.PIN_SIGNUP_ENABLED !== undefined && !['true','false'].includes(env.PIN_SIGNUP_ENABLED)) issues.push('PIN_SIGNUP_ENABLED must be true or false');
  if (env.GOOGLE_SIGNUP_ENABLED !== undefined && !['true','false'].includes(env.GOOGLE_SIGNUP_ENABLED)) issues.push('GOOGLE_SIGNUP_ENABLED must be true or false');
  if (env.APP_ORIGIN !== undefined) {
    try {
      const url = new URL(env.APP_ORIGIN);
      if (!['http:','https:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash) issues.push('APP_ORIGIN must be an origin such as https://edufusion.example');
      else if (env.NODE_ENV === 'production' && url.protocol !== 'https:') issues.push('APP_ORIGIN must use https in production');
    } catch { issues.push('Invalid APP_ORIGIN'); }
  }
  for (const [key, value] of Object.entries(env)) {
    if (/^LEARNERS?_DAILY_[A-Z_]+$/.test(key) && value !== '' && !/^\d{1,7}$/.test(value)) issues.push(`${key} must be a whole number`);
  }
  if (env.TRUST_PROXY !== undefined && !/^[0-3]$/.test(env.TRUST_PROXY)) issues.push('TRUST_PROXY must be a hop count from 0 to 3');
  if (env.PREDICTION_SEED_TIMEOUT_MS && (!/^\d+$/.test(env.PREDICTION_SEED_TIMEOUT_MS) || Number(env.PREDICTION_SEED_TIMEOUT_MS)>10000 || Number(env.PREDICTION_SEED_TIMEOUT_MS)<100)) issues.push('Invalid PREDICTION_SEED_TIMEOUT_MS');
  if (issues.length) throw new Error(issues.join('; '));
};
// Settings a hosted deployment runs without, at a real cost worth announcing.
const environmentWarnings = (env = process.env) => {
  const warnings = [];
  if ((env.VERCEL || env.RENDER) && !String(env.LECTURESCRIBE_GATEWAY_KEY ?? '').trim()) {
    warnings.push('LECTURESCRIBE_GATEWAY_KEY is not set: LectureScribe requests fail closed and completion callbacks cannot be authenticated');
  }
  return warnings;
};
module.exports = { validateEnvironment, environmentWarnings };
