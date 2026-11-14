const required = ['question_generator', 'scribe_video', 'oral_session'];
const boundaries = Object.freeze({ question_generator: 2, scribe_video: 1, oral_session: 1,
  visual_video: 1, lecture_quiz: 1, study_prepare: 1, study_chat: 6, study_quiz: 1,
  document_ingest: 1, document_chat: 6, lecture_chat: 6 });
const inferenceLimits = Object.freeze({ study_prepare:90, study_chat:3, study_quiz:10 });
const quota = name => ({study_quiz:'lecture_quiz',study_chat:'lecture_chat'})[name] || name;
const chatbotCosts = Object.freeze({ document_ingest:['chatbot_embedding','chatbot_storage'],
  document_chat:['chatbot_embedding','chatbot_generation','chatbot_storage'],
  lecture_chat:['chatbot_generation','chatbot_storage'] });
const isDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const isMoney = value => Number.isSafeInteger(value) && value > 0 && value <= 50000000;
const sameKeys = (value, keys) => value && Object.keys(value).sort().join() === [...keys].sort().join();

function validProfile(profile, boundary) {
  const meters = profile?.meters;
  return profile && isDigest(profile.profile_id) && isDigest(profile.manifest)
    && isDigest(profile.approval_evidence_digest) && Number.isSafeInteger(profile.amount) && profile.amount >= 0
    && isMoney(profile.feature_ceiling) && profile.amount <= profile.feature_ceiling
    && /^[a-f0-9]{40}$/.test(profile.producer_revision)
    && Array.isArray(profile.allocations) && profile.allocations.length > 0
    && profile.allocations.every(a => /^[a-z0-9_-]{1,60}$/.test(a.provider) && Number.isSafeInteger(a.amount) && a.amount >= 0
      && isMoney(a.ceiling) && a.amount <= a.ceiling)
    && new Set(profile.allocations.map(a => a.provider)).size === profile.allocations.length
    && profile.allocations.reduce((sum, a) => sum + a.amount, 0) === profile.amount
    && (boundary === 'oral_session'
      ? sameKeys(meters, ['model', 'stt', 'tts']) && Object.values(meters).every(amount => isMoney(amount) && amount <= profile.amount)
      : meters === undefined);
}

function valid(policy) {
  const profiles = policy.learner_profiles;
  const chat = policy.learner_chat_allocations;
  return policy.activation?.admission === 'account_trial' && profiles
    && required.every(name=>Object.hasOwn(profiles,name)) && Object.keys(profiles).every(name=>Object.hasOwn(boundaries,name))
    && (!['study_chat','study_quiz'].some(name=>Object.hasOwn(profiles,name)) || Object.hasOwn(profiles,'study_prepare'))
    && Array.isArray(chat) && chat.length === 1 && /^[a-z0-9_-]{1,60}$/.test(chat[0].provider)
    && chat[0].amount === policy.amount && isMoney(chat[0].ceiling) && chat[0].ceiling >= chat[0].amount
    && Object.entries(profiles).every(([name, profile]) => validProfile(profile, name))
    && new Set([policy.profile_id, ...Object.values(profiles).map(p => p.profile_id)]).size === Object.keys(profiles).length + 1;
}

function bindings(policy) {
  return Object.fromEntries(Object.entries(policy.learner_profiles).map(([name, profile]) => [name, {
    profile_id: profile.profile_id, manifest: profile.manifest, approval_evidence_digest: profile.approval_evidence_digest,
  }]));
}

function fixedProfiles(policy) {
  return Object.fromEntries(Object.entries(policy.learner_profiles).map(([name, profile]) => {
    const { profile_id, approval_evidence_digest, ...fixed } = profile;
    return [name, fixed];
  }));
}

function checkReserve(input, profile, rows, digest, must) {
  must(input.target_kind === (input.boundary === 'study_prepare' ? 'study' : 'operation') && input.manifest === profile.manifest
    && input.amount === profile.amount && input.approval_evidence_digest === profile.approval_evidence_digest
    && digest(input.pricing) === profile.profile_id && input.pricing.producer_revision === profile.producer_revision
    && (input.boundary !== 'oral_session' || digest(input.pricing.meters) === digest(profile.meters)), 'reserve_binding');
  const costs = chatbotCosts[input.boundary];
  if (costs) {
    must(input.pricing.boundary === input.boundary && sameKeys(input.pricing.costs,costs)
      && costs.every(name=>Number.isSafeInteger(input.pricing.costs[name]) && input.pricing.costs[name]>=0)
      && profile.allocations.length === 2
      && profile.allocations.some(a=>a.provider==='chatbot_storage' && a.amount===input.pricing.costs.chatbot_storage)
      && profile.allocations.some(a=>a.provider==='openrouter' && a.amount===
        (input.pricing.costs.chatbot_generation || 0)+(input.pricing.costs.chatbot_embedding || 0))
      && isDigest(input.pricing.storage_sha256) && isDigest(input.pricing.storage_evidence_sha256), 'chatbot_cost_binding');
  }
  const sameBoundary = rows.filter(r => r.boundary === input.boundary);
  must(rows.filter(r => r.participant_id === input.participant_id && quota(r.boundary) === quota(input.boundary)).length
    < boundaries[input.boundary], 'participant_feature_limit');
  must(sameBoundary.reduce((sum, r) => sum + r.amount, input.amount) <= profile.feature_ceiling, 'feature_limit');
}

function checkProviders(input, policy, rows, must) {
  const allocations = boundary => boundary === 'general_chat'
    ? policy.learner_chat_allocations : policy.learner_profiles[boundary].allocations;
  for (const allocation of allocations(input.boundary)) {
    const limits = ['general_chat', ...Object.keys(policy.learner_profiles)].flatMap(allocations).filter(a => a.provider === allocation.provider);
    const held = rows.reduce((sum, r) => sum + (allocations(r.boundary).find(a => a.provider === allocation.provider)?.amount || 0), 0);
    must(held + allocation.amount <= Math.min(...limits.map(a => a.ceiling)), 'provider_limit');
  }
}

function checkSpend(input, reservation, profile, calls, must) {
  must(input.target_id === reservation.target_id && !calls.some(c => c.input.call_key === input.call_key), 'spend_binding');
  if (reservation.boundary === 'oral_session') {
    const meter = Object.hasOwn(profile.meters, input.call_kind) && profile.meters[input.call_kind];
    must(meter && input.amount === meter && isDigest(input.call_key)
      && calls.reduce((sum, call) => sum + call.input.amount, input.amount) <= reservation.amount, 'meter_binding');
    return;
  }
  const inferenceLimit = inferenceLimits[reservation.boundary];
  if (inferenceLimit) {
    const context = input.context;
    const sequence = calls.length + 1;
    must(input.call_kind === 'inference' && input.amount === 0 && input.call_key === `inference:${sequence}`
      && sequence <= inferenceLimit && context?.sequence === sequence && ['embedding','generation'].includes(context.purpose)
      && /^[a-f0-9-]{36}$/.test(context.worker_token || '')
      && (!calls.length || calls[0].input.context.worker_token === context.worker_token), 'inference_binding');
    return;
  }
  must(input.amount === 0 && input.call_key === 'dispatch' && input.call_kind === 'dispatch' && !calls.length
    && isDigest(input.context?.subject) && isDigest(input.context?.payload_digest), 'spend_binding');
}

module.exports = { valid, bindings, fixedProfiles, checkReserve, checkProviders, checkSpend, isMoney, boundaries, chatbotCosts };
