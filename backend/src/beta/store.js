const { createHash, randomUUID } = require('node:crypto');
const db = require('../db');
const { enabled, policy } = require('./policy');

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

function requireEnabled() {
  if (!enabled()) fail('beta_disabled');
}

// Only call with an authenticated, server-resolved user. A missing row is
// ordinary account behavior. A lookup error must propagate to the caller.
async function findParticipant(user) {
  if (user?.role !== 'learner') return null;
  if (user.early_access_trial) return user.trialParticipant ?? null;
  const { rows } = await db.readQuery(
    'SELECT id, campaign_id, expires_at, revoked_at FROM public.beta_participants WHERE app_user_id = $1',
    [user.id],
  );
  return rows[0] ?? null;
}

async function lockParticipant(client, participantId) {
  const { rows } = await client.query(
    `SELECT p.expires_at, p.revoked_at, c.work_enabled, EXISTS (
              SELECT 1 FROM public.beta_applications a WHERE a.id=p.application_id AND a.account_user_id=p.app_user_id
            ) AS account_trial
       FROM public.beta_participants p JOIN public.beta_campaigns c ON c.id = p.campaign_id
      WHERE p.id = $1 FOR UPDATE OF p FOR SHARE OF c`,
    [participantId],
  );
  if (!rows[0]) fail('beta_participant_not_found');
  return rows[0];
}

async function checkAdmission(client, participant) {
  if (participant.revoked_at) fail('beta_revoked');
  const { rows } = await client.query('SELECT $1::timestamptz <= clock_timestamp() AS expired', [participant.expires_at]);
  if (rows[0].expired) fail('beta_trial_expired');
  if (!participant.work_enabled) fail('beta_work_paused');
}

function fingerprint({ feature, key, requestHash, videoId, durationSeconds, questionCount, sourceOperationId }) {
  if (!Object.hasOwn(policy, feature) || typeof key !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(key)
      || typeof requestHash !== 'string' || !/^[a-f0-9]{64}$/.test(requestHash)) fail('beta_invalid_operation');
  const limits = policy[feature];
  if (feature === 'lecture_source' || feature === 'visual_source') {
    if (typeof videoId !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(videoId)
        || !Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > limits.maxSeconds) {
      fail('beta_invalid_source');
    }
  } else if (videoId != null || durationSeconds != null) {
    fail('beta_invalid_operation');
  }
  if (limits.maxQuestions) {
    if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > limits.maxQuestions) {
      fail('beta_invalid_question_count');
    }
  } else if (questionCount != null) {
    fail('beta_invalid_operation');
  }
  // Duration is authoritative metadata, not part of the requested payload.
  const fields = [feature, requestHash, videoId ?? null, questionCount ?? null];
  if (sourceOperationId != null) fields.push(sourceOperationId);
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex');
}

async function recordEvent(client, operationId, event) {
  await client.query('INSERT INTO public.beta_usage_events(operation_id, event) VALUES ($1, $2)', [operationId, event]);
}

// One unit per logical operation. A caller supplies a hash of its canonical
// payload and trusted metadata. No raw request content is stored here.
async function reserve(input) {
  requireEnabled();
  require('./spend/pilot').assertFeature(input.feature);
  if (input.persist !== undefined && typeof input.persist !== 'function') fail('beta_invalid_operation');
  const hash = fingerprint(input);
  const { participantId, feature, key, videoId = null, durationSeconds = null, questionCount = null, sourceOptions = null, sourceOperationId = null } = input;
  if (sourceOperationId !== null && (!['lecture_message', 'lecture_quiz'].includes(feature)
      || typeof sourceOperationId !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(sourceOperationId))) fail('beta_invalid_operation');
  if (sourceOptions !== null && (!['lecture_source', 'visual_source'].includes(feature)
      || !sourceOptions || !['auto', 'ar', 'en'].includes(sourceOptions.language) || typeof sourceOptions.clean !== 'boolean'
      || Object.keys(sourceOptions).sort().join(',') !== 'clean,language')) fail('beta_invalid_operation');
  return db.transaction(async (client) => {
    const participant = await lockParticipant(client, participantId);
    await require('./operator/holds').assertUnheld(participantId,client);
    const replay = await client.query(
      `SELECT o.*, k.request_hash FROM public.beta_operation_keys k
        JOIN public.beta_operations o ON o.id = k.operation_id
       WHERE k.participant_id = $1 AND k.request_key = $2`, [participantId, key],
    );
    if (replay.rows[0]) {
      const { request_hash: savedHash, ...operation } = replay.rows[0];
      if (savedHash !== hash) fail('beta_idempotency_conflict');
      if (input.persist) await input.persist(client, operation);
      return { operation, created: false };
    }
    await checkAdmission(client, participant);
    if (participant.account_trial && require('./spend/postgres').enabled()) {
      // Same participant → campaign → fund order as paid dispatch. A known
      // hold must not debit the allowance of a new operation.
      const {rows:[row]}=await client.query('SELECT beta_spend_runtime_fund() AS fund');
      if (!row?.fund || row.fund.paused) fail('beta_spend_paused');
      if (row.fund.epoch !== process.env.BETA_SPEND_EPOCH) fail('beta_spend_restore_hold');
    }
    if (sourceOperationId !== null) {
      const source = await client.query("SELECT 1 FROM beta_operations o JOIN beta_operation_results r ON r.operation_id=o.id AND r.participant_id=o.participant_id WHERE o.id=$1 AND o.participant_id=$2 AND o.feature='lecture_source' AND o.status='committed' AND r.http_status BETWEEN 200 AND 299", [sourceOperationId, participantId]);
      if (!source.rowCount) fail('beta_source_required');
    }

    let operation;
    if (videoId) {
      const existing = await client.query(
        `SELECT * FROM public.beta_operations
          WHERE participant_id = $1 AND feature = $2 AND video_id = $3 AND status <> 'released'`,
        [participantId, feature, videoId],
      );
      operation = existing.rows[0];
      if (operation && sourceOptions !== null && (operation.source_options?.language !== sourceOptions.language
          || operation.source_options?.clean !== sourceOptions.clean)) fail('beta_idempotency_conflict');
    }
    const created = !operation;
    if (created) {
      const balance = await client.query(
        `UPDATE public.beta_allowances SET reserved_units = reserved_units + 1
          WHERE participant_id = $1 AND feature = $2
            AND reserved_units::bigint + committed_units < base_units::bigint + extra_units`,
        [participantId, feature],
      );
      if (!balance.rowCount) fail('beta_quota_exhausted');
      const result = await client.query(
        `INSERT INTO public.beta_operations(id, participant_id, feature, video_id, duration_seconds, question_count, source_options, source_operation_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8) RETURNING *`,
        [randomUUID(), participantId, feature, videoId, durationSeconds, questionCount, sourceOptions === null ? null : JSON.stringify(sourceOptions), sourceOperationId],
      );
      operation = result.rows[0];
      await recordEvent(client, operation.id, 'reserved');
    }
    await client.query(
      `INSERT INTO public.beta_operation_keys(participant_id, request_key, request_hash, operation_id)
       VALUES ($1, $2, $3, $4)`, [participantId, key, hash, operation.id],
    );
    if (input.persist) await input.persist(client, operation);
    return { operation, created };
  });
}

const transitions = {
  dispatch: { from: ['reserved'], to: 'dispatched' },
  uncertain: { from: ['dispatched'], to: 'reconciling' },
  commit: { from: ['dispatched', 'reconciling'], to: 'committed' },
  commitCached: { from: ['reserved'], to: 'committed' },
  cancel: { from: ['reserved'], to: 'released' },
  releaseConfirmedFailure: { from: ['dispatched', 'reconciling'], to: 'released' },
};

// Only dispatch when changed is true. A lost dispatch acknowledgement is an
// ambiguous outcome for reconciliation, never permission to dispatch again.
// releaseConfirmedFailure requires affirmative evidence of non-completion.
async function transition({ participantId, operationId, action, receipt, persist, costBoundary }) {
  if (!Object.hasOwn(transitions, action)) fail('beta_invalid_operation');
  if (persist !== undefined && (action !== 'commit' || receipt === undefined || typeof persist !== 'function')) fail('beta_invalid_operation');
  if (action === 'dispatch') requireEnabled();
  let receiptJson;
  let contextJson;
  if (receipt !== undefined) {
    if (!['commit', 'releaseConfirmedFailure'].includes(action) || !Number.isInteger(receipt?.status)
        || !(receipt.status >= 200 && receipt.status <= 299 || receipt.status >= 400 && receipt.status <= 599)
        || (action === 'releaseConfirmedFailure' && receipt.status < 400)
        || !receipt.body || typeof receipt.body !== 'object' || Array.isArray(receipt.body)) fail('beta_invalid_receipt');
    receiptJson = JSON.stringify(receipt.body);
    if (Buffer.byteLength(receiptJson) > 1048576) fail('beta_invalid_receipt');
    const context = receipt.context ?? {};
    if (!context || typeof context !== 'object' || Array.isArray(context)) fail('beta_invalid_receipt');
    contextJson = JSON.stringify(context);
    if (Buffer.byteLength(contextJson) > 16384) fail('beta_invalid_receipt');
  }
  const { from, to } = transitions[action];
  if (action === 'dispatch') {
    const current = (await db.readQuery('SELECT feature,status FROM beta_operations WHERE id=$1 AND participant_id=$2',[operationId,participantId])).rows[0];
    if (current?.status === 'reserved') {
      await db.transaction(async client => {
        const participant = await lockParticipant(client,participantId);
        await require('./operator/holds').assertUnheld(participantId,client);
        await checkAdmission(client,participant);
      });
      await require('./spend').prepare({participantId,operationId,feature:current.feature,boundary:costBoundary});
    }
  }
  return db.transaction(async (client) => {
    const participant = await lockParticipant(client, participantId);
    if(action!=='uncertain')await require('./operator/holds').assertUnheld(participantId,client);
    const result = await client.query(
      'SELECT * FROM public.beta_operations WHERE participant_id = $1 AND id = $2', [participantId, operationId],
    );
    const operation = result.rows[0];
    if (!operation) fail('beta_operation_not_found');
    if (operation.status === to) {
      if (receipt !== undefined) {
        const saved = await client.query(
          `SELECT 1 FROM beta_operation_results WHERE participant_id=$1 AND operation_id=$2
           AND http_status=$3 AND body=$4::jsonb AND context=$5::jsonb`, [participantId, operationId, receipt.status, receiptJson, contextJson],
        );
        if (!saved.rowCount) fail('beta_operation_conflict');
      }
      return { operation, changed: false };
    }
    if (!from.includes(operation.status)) fail('beta_operation_conflict');
    if (action === 'dispatch') {
      await checkAdmission(client, participant);
      await require('./spend').admit(client, { participantId, operationId, feature: operation.feature, boundary: costBoundary });
    }
    if (receipt !== undefined) {
      await client.query(
        'INSERT INTO beta_operation_results(participant_id,operation_id,http_status,body,context) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb)',
        [participantId, operationId, receipt.status, receiptJson, contextJson],
      );
    }
    if (persist) await persist(client);
    if (to === 'committed' || to === 'released') {
      const balance = await client.query(
        `UPDATE public.beta_allowances
            SET reserved_units = reserved_units - 1, committed_units = committed_units + $3
          WHERE participant_id = $1 AND feature = $2 AND reserved_units > 0`,
        [participantId, operation.feature, to === 'committed' ? 1 : 0],
      );
      if (!balance.rowCount) fail('beta_ledger_inconsistent');
    }
    const updated = await client.query(
      'UPDATE public.beta_operations SET status = $2, updated_at = clock_timestamp() WHERE id = $1 RETURNING *',
      [operationId, to],
    );
    await recordEvent(client, operationId, to);
    if (to === 'reconciling') await require('./spend').observe(operationId, 'uncertain', client);
    if (to === 'committed' && operation.feature !== 'oral_session') await require('./spend').observe(operationId, 'completed', client);
    return { operation: updated.rows[0], changed: true };
  });
}

module.exports = { findParticipant, reserve, transition };
