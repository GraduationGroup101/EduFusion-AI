// Financial envelopes are distinct from entitlement units. No production tariff
// or provider billing guarantee is shipped in this module.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const { configuredKey } = require('./credentials');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const boundaries = Object.freeze({
  document_generation: 'question_generator', general_message: 'general_chat',
  document_message: 'document_chat', document_ingest: 'document_ingest',
  lecture_source: 'scribe_video', visual_source: 'visual_video',
  lecture_message: 'lecture_chat', lecture_quiz: 'lecture_quiz', oral_session: 'oral_session',
});
const names = [...Object.values(boundaries), 'study_prepare', 'study_chat', 'study_quiz'];
const configuration = [
  'PRIVATE_BETA_CHATBOT_PILOT_ONLY',
  'QUESTION_GENERATOR_API_URL', 'QUESTION_GENERATOR_SERVICE_KEY', 'CHATBOT_API_URL',
  'CHATBOT_SIGNING_KEY_FILE', 'LECTURESCRIBE_API_URL', 'LECTURESCRIBE_GATEWAY_KEY',
  'PRIVATE_BETA_VIDEO_SIGNING_KEY', 'GROQ_API_KEY', 'GROQ_API_BASE_URL', 'GROQ_MODEL',
  'ORAL_EXAM_API_KEY', 'ORAL_EXAM_API_BASE_URL', 'ORAL_EXAM_MODEL', 'ELEVENLABS_API_KEY',
  'ELEVENLABS_EN_VOICE_ID', 'ELEVENLABS_AR_VOICE_ID', 'LECTURE_STUDY_OLLAMA_URL',
  'BETA_ORAL_EXAM_API_KEY', 'BETA_ELEVENLABS_API_KEY', 'BETA_GROQ_API_KEY',
  'LECTURE_STUDY_MODEL', 'LECTURE_STUDY_EMBEDDINGS', 'LECTURE_STUDY_GPU_LAYERS',
];
function manifest(boundary) {
  let signingKey = 'unconfigured';
  if(process.env.CHATBOT_SIGNING_KEY_FILE)try{signingKey=hash(fs.readFileSync(process.env.CHATBOT_SIGNING_KEY_FILE,'utf8'));}catch{signingKey='unavailable';}
  const effective = {
    BETA_ORAL_EXAM_API_KEY: configuredKey('BETA_ORAL_EXAM_API_KEY', 'ORAL_EXAM_API_KEY'),
    BETA_ELEVENLABS_API_KEY: configuredKey('BETA_ELEVENLABS_API_KEY', 'ELEVENLABS_API_KEY'),
  };
  return hash({ version: 1, boundary, signingKey,
    ...(boundary?.startsWith('study_') ? { studyTransport:'openrouter-groq-json-v1' } : {}),
    configuration: configuration.map(key => [key, hash((Object.hasOwn(effective, key) ? effective[key] : process.env[key]) || '')]) });
}
function usdToMicro(value) {
  const match=String(value).match(/^(\d{1,15})(?:\.(\d{1,30}))?(?:e([+-]?\d{1,2}))?$/i);
  if(!match)throw Object.assign(new Error('beta_spend_report_invalid'),{code:'beta_spend_report_invalid'});
  const coefficient=BigInt(match[1]+(match[2]||'')),shift=Number(match[3]||0)-(match[2]||'').length+6;
  const amount=shift>=0?coefficient*10n**BigInt(shift):(coefficient+10n**BigInt(-shift)-1n)/10n**BigInt(-shift);
  if(amount>9223372036854775807n)throw Object.assign(new Error('beta_spend_report_invalid'),{code:'beta_spend_report_invalid'});
  return amount.toString();
}
module.exports = { boundaries, names, hash, manifest, usdToMicro };
