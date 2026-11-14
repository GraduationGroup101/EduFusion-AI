const fail = () => { throw Object.assign(new Error('beta_spend_credentials_required'), { code:'beta_spend_credentials_required' }); };
const shared = new Set(['BETA_ORAL_EXAM_API_KEY', 'BETA_ELEVENLABS_API_KEY']);
function configuredKey(name, ordinary) {
  return process.env[name]?.trim() || (shared.has(name) ? process.env[ordinary]?.trim() : undefined);
}
function key(name, ordinary) {
  const value = configuredKey(name, ordinary);
  if (!value || (!shared.has(name) && value === process.env[ordinary]?.trim())) fail();
  return value;
}
function headers(provider) {
  const mapping = { openrouter:['BETA_ORAL_EXAM_API_KEY','ORAL_EXAM_API_KEY'],groq:['BETA_GROQ_API_KEY','GROQ_API_KEY'] }[provider.name];
  if (!mapping) fail();
  return {...provider.headers(),Authorization:'Bearer '+key(...mapping)};
}
function speechKey() {
  return require('../oral').current() ? key('BETA_ELEVENLABS_API_KEY','ELEVENLABS_API_KEY') : process.env.ELEVENLABS_API_KEY;
}
module.exports = { key, headers, speechKey, configuredKey };
