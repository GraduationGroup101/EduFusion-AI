const boundaries = Object.freeze({ question_generator: 2, scribe_video: 1, oral_session: 1 });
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
  return policy.activation?.admission === 'account_trial' && sameKeys(profiles, Object.keys(boundaries))
    && Array.isArray(chat) && chat.length === 1 && /^[a-z0-9_-]{1,60}$/.test(chat[0].provider)
    && chat[0].amount === policy.amount && isMoney(chat[0].ceiling) && chat[0].ceiling >= chat[0].amount
    && Object.entries(profiles).every(([name, profile]) => validProfile(profile, name))
    && new Set([policy.profile_id, ...Object.values(profiles).map(p => p.profile_id)]).size === 4;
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
  must(input.target_kind === 'operation' && input.manifest === profile.manifest
    && input.amount === profile.amount && input.approval_evidence_digest === profile.approval_evidence_digest
    && digest(input.pricing) === profile.profile_id && input.pricing.producer_revision === profile.producer_revision
    && (input.boundary !== 'oral_session' || digest(input.pricing.meters) === digest(profile.meters)), 'reserve_binding');
  const sameBoundary = rows.filter(r => r.boundary === input.boundary);
  must(sameBoundary.filter(r => r.participant_id === input.participant_id).length < boundaries[input.boundary], 'participant_feature_limit');
  must(sameBoundary.reduce((sum, r) => sum + r.amount, input.amount) <= profile.feature_ceiling, 'feature_limit');
}

function checkProviders(input, policy, rows, must) {
  const allocations = boundary => boundary === 'general_chat'
    ? policy.learner_chat_allocations : policy.learner_profiles[boundary].allocations;
  for (const allocation of allocations(input.boundary)) {
    const limits = ['general_chat', ...Object.keys(boundaries)].flatMap(allocations).filter(a => a.provider === allocation.provider);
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
  must(input.amount === 0 && input.call_key === 'dispatch' && input.call_kind === 'dispatch' && !calls.length
    && isDigest(input.context?.subject) && isDigest(input.context?.payload_digest), 'spend_binding');
}

module.exports = { valid, bindings, fixedProfiles, checkReserve, checkProviders, checkSpend, isMoney };
