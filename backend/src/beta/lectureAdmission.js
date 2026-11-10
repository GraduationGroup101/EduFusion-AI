// Private server-side permits. Browser JSON/headers cannot create these entries.
const db = require('../db');
const ledger = require('./store');
const { lectureToolsEnabled } = require('./access');
const { material, digest, fail } = require('./lectureSource');
const permits = new WeakMap();
function callHash(feature, input) {
  return digest(JSON.stringify([feature, String(input.title || ''), input.transcript,
    feature === 'lecture_message' ? [input.question, input.history || []]
      : [input.wanted.mcq, input.wanted.tf, input.wanted.essay, input.language || 'auto']]));
}
function issue(req, operation, source, input) {
  const work = { user: req.user, betaParticipant: req.betaParticipant, chatbotRequestId: operation.id,
    chatbotDeadline: Date.now() + 175000 };
  permits.set(work, { operation, source, callHash: callHash(operation.feature, input), ready: false, sent: false });
  return work;
}
async function live(req, permit, feature) {
  await require('./operator/holds').assertUnheld(req.betaParticipant.id);
  if (!lectureToolsEnabled()) fail('beta_launch_pending');
  if (!permit || permit.operation.feature !== feature || permit.operation.participant_id !== req.betaParticipant?.id) fail('beta_provider_admission_required');
  const result = await db.readQuery(`SELECT 1 FROM beta_operations o JOIN beta_participants p ON p.id=o.participant_id
    JOIN beta_campaigns c ON c.id=p.campaign_id JOIN app_users u ON u.id=p.app_user_id
    WHERE o.id=$1 AND p.id=$2 AND o.feature=$3 AND u.is_active AND u.role='learner'
    AND o.source_operation_id=$4 AND o.status='dispatched' AND p.revoked_at IS NULL
    AND p.expires_at>clock_timestamp() AND c.work_enabled`,
  [permit.operation.id, req.betaParticipant.id, feature, permit.source.id]);
  if (!result.rowCount) fail('beta_provider_admission_required');
  const source = await material(req, permit.source.jobId);
  if (source.sourceDigest !== permit.source.sourceDigest) fail('beta_source_changed');
}
async function validateCall(req, feature, input) {
  const participant = await ledger.findParticipant(req?.user);
  if (!participant) return false;
  const permit = permits.get(req);
  if (!permit || callHash(feature, input) !== permit.callHash) fail('beta_provider_admission_required');
  await live(req, permit, feature);
  permit.ready = true;
  return true;
}
async function take(req, feature) {
  const participant = await ledger.findParticipant(req?.user);
  if (!participant) return false;
  const permit = permits.get(req);
  if (!permit?.ready || permit.sent) fail('beta_provider_admission_required');
  await live(req, permit, feature);
  await require('./spend').take(req.betaParticipant.id, permit.operation.id);
  permit.sent = true;
  return true;
}
module.exports = { issue, validateCall, take, sent: req => permits.get(req)?.sent === true };
