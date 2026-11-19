const {randomUUID}=require('node:crypto');
const {fingerprint}=require('../../lectureStudy/validation');
const witness=require('./witness');
const profile=require('./chatbotProfile');
const fail=()=>{throw Object.assign(new Error('beta_spend_external_guarantee_unverified'),{code:'beta_spend_external_guarantee_unverified'});};
const baseConfigured = () => ['PRIVATE_BETA_ENABLED','PRIVATE_BETA_SPEND_ENABLED',
    'PRIVATE_BETA_AI_ENABLED','PRIVATE_BETA_CHATBOT_ENABLED','PRIVATE_BETA_CLIENT_ENABLED',
    'PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED','PRIVATE_BETA_SPEND_LAUNCH_APPROVED'].every(k=>process.env[k]==='true');
const additionalBoundaries = Object.freeze(['question_generator','scribe_video','oral_session']);
const pilot = () => require('./pilot').enabled();
function configured({ accountTrial = false } = {}) {
  if (!baseConfigured()) return false;
  if (pilot()) return ['PRIVATE_BETA_QUESTION_GENERATOR_ENABLED','PRIVATE_BETA_VIDEO_ENABLED','PRIVATE_BETA_LECTURE_TOOLS_ENABLED',
    'PRIVATE_BETA_STUDY_ENABLED','PRIVATE_BETA_ORAL_ENABLED','PRIVATE_BETA_ORAL_SPEND_ENABLED'].every(k=>process.env[k]!=='true');
  return accountTrial && require('../access').questionGeneratorEnabled() && require('../access').videoEnabled()
    && require('../oral').spendEnabled();
}
const learnerBoundaries = Object.freeze(['general_chat', ...additionalBoundaries]);
function boundaries() {
  if (pilot()) return ['general_chat'];
  const access = require('../access');
  return [...learnerBoundaries,
    ...(access.videoEnabled() ? ['visual_video'] : []),
    ...(access.chatbotEnabled() ? ['document_ingest','document_chat'] : []),
    ...(access.lectureToolsEnabled() ? ['lecture_quiz','lecture_chat'] : []),
    ...(access.studyEnabled() && require('../../lectureStudy/database').enabled() && process.env.LEARNING_DATABASE_URL
      ? ['study_prepare','study_chat','study_quiz'] : [])];
}
const binding = pricing => ({ profile_id: pricing.id, manifest: pricing.manifest,
  approval_evidence_digest: fingerprint(pricing.evidence) });
const legacyConfigured = () => configured() && !require('../earlyAccessTrial').enabled();
// Called while holding the campaign lock; the fund lock serializes admission
// against budget changes and other campaign activations. Never caches approval.
async function assertActivation(client,campaignId,{accountTrial=null}={}) {
  if(!configured({accountTrial:Boolean(accountTrial)})||!client||!campaignId)fail();
  const campaign=(await client.query('SELECT * FROM beta_campaigns WHERE id=$1 FOR UPDATE',[campaignId])).rows[0];
  const trial=require('../earlyAccessTrial');
  const campaignOpen=accountTrial
    ? trial.configured() && trial.campaignId()===campaignId && campaign?.approvals_open && !campaign.activation_open && !campaign.invite_required
    : legacyConfigured() && campaign?.activation_open && campaign.invite_required;
  const fund=(await client.query('SELECT beta_pilot_activation_snapshot() AS data')).rows[0].data;
  if(!campaignOpen||campaign.capacity!==5||!campaign.work_enabled
    ||!fund||fund.paused||fund.epoch!==process.env.BETA_SPEND_EPOCH||fund.cohort_limit!==5
    ||pilot() && (Number(fund.ceiling)>profile.campaignCeiling||Number(fund.participant_ceiling)>profile.participantCeiling))fail();
  const count=(await client.query('SELECT count(*)::int AS n FROM beta_participants WHERE application_id IS NOT NULL')).rows[0].n;
  if(count>=5)fail();
  const pricing=await require('./index').profile(client,'general_chat');
  const profiles = {};
  if (!pilot()) {
    require('../oral').trialTransportReady();
    for (const boundary of additionalBoundaries) profiles[boundary] = binding(await require('./index').profile(client,boundary));
    for (const boundary of boundaries().filter(name=>!learnerBoundaries.includes(name))) {
      try { profiles[boundary] = binding(await require('./index').profile(client,boundary)); }
      catch (error) { if (error.code !== 'beta_spend_pricing') throw error; }
    }
  }
  if (accountTrial && require('./postgres').enabled()) {
    const profileIds = boundaries().map(boundary => boundary === 'general_chat'
      ? pricing.id : profiles[boundary]?.profile_id);
    if (profileIds.some(id => !id)) fail();
    await client.query('SELECT beta_database_spend_activation($1,$2,$3)', [campaignId, fund.epoch, profileIds]);
    return;
  }
  const input={v:1,command:'activation',nonce:randomUUID(),epoch:fund.epoch,campaign_id:campaignId,
    sequence:Number(fund.witness_sequence),previous_head:fund.witness_head,profile_id:pricing.id,
    manifest:pricing.manifest,approval_evidence_digest:fingerprint(pricing.evidence),
    pilot_ceiling:Number(fund.ceiling),participant_ceiling:Number(fund.participant_ceiling),cohort_limit:5,
    ...(accountTrial?{admission:'account_trial',enrollment_digest:fingerprint(accountTrial)}:{}),
    ...(!pilot()?{profiles}:{})};
  const claim=await witness.request(input);
  if(claim.v!==1||claim.command!=='activation'||claim.request_digest!==fingerprint(input)
    ||claim.nonce!==input.nonce||claim.epoch!==input.epoch||claim.sequence!==input.sequence
    ||claim.head!==input.previous_head||claim.campaign_id!==campaignId||claim.profile_id!==pricing.id
    ||claim.external_controls_verified!==true||claim.activation_authorized!==true
    ||(accountTrial && claim.admission!=='account_trial')
    ||!Number.isFinite(Date.parse(claim.expires_at))||Date.parse(claim.expires_at)<=Date.now()
    ||Date.parse(claim.expires_at)>Date.now()+30000)fail();
  return claim;
}
module.exports={configured,legacyConfigured,assertActivation,boundaries};
