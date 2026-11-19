const { createHash, randomBytes, randomUUID, timingSafeEqual } = require('node:crypto');
const { z } = require('zod');
const db = require('../../db');
const enabled = () => process.env.PRIVATE_BETA_DATABASE_SPEND_ENABLED === 'true';
const hash = value => createHash('sha256').update(value).digest('hex');
const epoch = () => process.env.BETA_SPEND_EPOCH;
const senders = Object.freeze({
  general_chat:'CHATBOT', document_ingest:'CHATBOT', document_chat:'CHATBOT', lecture_chat:'CHATBOT',
  question_generator:'QUIZ', lecture_quiz:'QUIZ', scribe_video:'LECTURE', visual_video:'LECTURE',
});
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const claim = z.object({
  ticket:z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  boundary:z.enum(Object.keys(senders)), profile_id:digest, subject:digest, payload_digest:digest,
  producer_revision:z.string().regex(/^[a-f0-9]{40}$/),
}).strict();
const target = z.object({
  provider:z.string().regex(/^[a-z0-9_-]{1,60}$/),
  endpoint:z.url().refine(value => { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash; }),
  model:z.string().trim().min(1).max(200),
}).strict();
const call = claim.extend({
  call_key:z.string().regex(/^[a-zA-Z0-9:_.-]{1,100}$/),
  kind:z.enum(['generation','embedding','transcription','formatting','vision']),
  request_digest:digest, target,
}).strict();
const receipt = claim.extend({
  call_id:z.uuid(), request_digest:digest, outcome:z.enum(['confirmed','uncertain']),
  provider_reference:z.string().regex(/^[\x20-\x7e]{1,200}$/).optional(),
  actual_micro_usd:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  usage:z.object({...Object.fromEntries(['input_tokens','output_tokens','characters','requests']
    .map(key=>[key,z.number().int().min(0).max(1000000000).optional()])),audio_seconds:z.number().finite().min(0).max(1000000000).optional()}).strict().optional(),
}).strict().refine(value => value.outcome !== 'confirmed' ||
  value.provider_reference !== undefined && value.actual_micro_usd !== undefined);
const completion = claim.extend({ outcome:z.enum(['completed','uncertain']) }).strict();

async function admit(client, participantId, kind, operationId, boundary, pricingId, reservationId) {
  const { rows } = await client.query('SELECT beta_database_spend_admit($1,$2,$3,$4,$5,$6,$7) AS id',
    [participantId, kind, operationId, boundary, pricingId, reservationId, epoch()]);
  return rows[0].id;
}
async function take(client, participantId, targetId, manifest, { callId, key, kind, liability, context }) {
  const token = kind === 'dispatch' ? randomBytes(32).toString('base64url') : null;
  await client.query('SELECT beta_database_spend_take($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
    [participantId, targetId, epoch(), manifest, callId, key, kind, liability,
      token && hash(token), token && context.subject, token && context.payload_digest]);
  if (!token) return { protocol:'postgresql', call_id:callId };
  const row = (await client.query(`SELECT r.boundary,r.profile_id,p.profile->>'producer_revision' AS revision
    FROM beta_spend_reservations r JOIN beta_spend_profiles p ON p.id=r.profile_id
    WHERE r.participant_id=$1 AND r.target_id=$2`,[participantId,targetId])).rows[0];
  return { protocol:'postgresql', ticket:token, boundary:row.boundary, profile_id:row.profile_id,
    subject:context.subject, payload_digest:context.payload_digest, producer_revision:row.revision,
    participant_id:participantId, operation_id:targetId };
}
function authenticate(req, boundary) {
  const tokens = Object.fromEntries(['CHATBOT','QUIZ','LECTURE'].map(sender =>
    [sender, process.env[`BETA_DATABASE_SPEND_${sender}_TOKEN`]]));
  const expected = tokens[senders[boundary]];
  const authorization = req.get('Authorization');
  return expected?.length >= 32 && Object.values(tokens).filter(token => token === expected).length === 1
    && typeof authorization === 'string'
    && timingSafeEqual(Buffer.from(hash(authorization),'hex'),Buffer.from(hash('Bearer '+expected),'hex'));
}
const binding = value => Object.fromEntries(['boundary','profile_id','subject','payload_digest','producer_revision'].map(key=>[key,value[key]]));
function handler(schema, work) {
  return async (req,res) => {
    if (!enabled()) return res.sendStatus(404);
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    const input = parsed.data;
    if (!authenticate(req,input.boundary)) return res.sendStatus(403);
    try { return res.json(await work(input)); }
    catch (error) { return res.sendStatus(/^beta_spend_|^beta_database_/.test(error.message) ? 409 : 503); }
  };
}
const redeem = handler(claim, async input => {
  const { rows } = await db.query('SELECT beta_database_spend_consume($1,$2,$3,$4,$5,$6,$7) AS call_id',
    [epoch(),hash(input.ticket),input.boundary,input.profile_id,input.producer_revision,input.subject,input.payload_digest]);
  if (!rows[0]?.call_id) throw new Error('beta_spend_required');
  return { consumed:true, call_id:rows[0].call_id };
});
const authorize = handler(call, async input => {
  const id=randomUUID();
  await db.query('SELECT beta_database_spend_call($1,$2,$3::jsonb,$4,$5,$6,$7,$8::jsonb)',
    [epoch(),hash(input.ticket),JSON.stringify(binding(input)),id,input.call_key,input.kind,input.request_digest,JSON.stringify(input.target)]);
  return {authorized:true,call_id:id};
});
const report = handler(receipt, async input => {
  const data=Object.fromEntries(['outcome','provider_reference','actual_micro_usd','usage'].filter(key=>input[key]!==undefined).map(key=>[key,input[key]]));
  await db.query('SELECT beta_database_spend_report($1,$2,$3::jsonb,$4,$5,$6::jsonb)',
    [epoch(),hash(input.ticket),JSON.stringify(binding(input)),input.call_id,input.request_digest,JSON.stringify(data)]);
  return {reported:true,call_id:input.call_id};
});
const complete = handler(completion, async input => {
  const {rows}=await db.query('SELECT beta_database_spend_complete($1,$2,$3::jsonb,$4) AS call_id',
    [epoch(),hash(input.ticket),JSON.stringify(binding(input)),input.outcome]);
  return {completed:true,call_id:rows[0].call_id};
});
module.exports = { enabled, admit, take, redeem, authorize, report, complete };
