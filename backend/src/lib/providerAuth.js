// Provider credentials are distinct from browser JWTs and never enter responses.
// Identity headers are derived only from the authenticated DB-backed user.
const KEYS = { edupredict: 'EDUPREDICT_SERVICE_KEY', chatbot: 'CHATBOT_SERVICE_KEY', quiz: 'QUESTION_GENERATOR_SERVICE_KEY' };
const providerHeaders = (provider, user, env = process.env) => {
  const key = String(env[KEYS[provider]] || '').trim();
  if (key.length < 32) throw Object.assign(new Error('Provider service authentication is not configured'), { statusCode: 503 });
  const headers = { 'X-Service-Key': key };
  if (provider === 'edupredict') {
    if (user?.role === 'admin') headers['X-EduFusion-Role'] = 'admin';
    else if (user?.role === 'student' && Number.isSafeInteger(Number(user.id_student)) && Number(user.id_student) > 0) {
      headers['X-EduFusion-Role'] = 'student';
      headers['X-EduFusion-Student-Id'] = String(user.id_student);
    } else throw Object.assign(new Error('Prediction access is not permitted'), { statusCode: 403 });
  }
  return headers;
};
module.exports = { providerHeaders };
