const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');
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
  return token ? { protocol: 'postgresql', ticket: token } : { protocol: 'postgresql', call_id: callId };
}

async function redeem(req, res) {
  if (!enabled()) return res.sendStatus(404);
  const parsed = claim.safeParse(req.body);
  if (!parsed.success) return res.sendStatus(400);
  const input = parsed.data;
  const tokens = Object.fromEntries(['CHATBOT','QUIZ','LECTURE'].map(sender =>
    [sender, process.env[`BETA_DATABASE_SPEND_${sender}_TOKEN`]]));
  const expected = tokens[senders[input.boundary]];
  const authorization = req.get('Authorization');
  if (!expected || expected.length < 32 || Object.values(tokens).filter(token => token===expected).length!==1 ||
    !authorization || !timingSafeEqual(Buffer.from(hash(authorization),'hex'),Buffer.from(hash('Bearer '+expected),'hex'))) {
    return res.sendStatus(403);
  }
  try {
    const { rows } = await db.query('SELECT beta_database_spend_consume($1,$2,$3,$4,$5,$6,$7) AS call_id',
      [epoch(),hash(input.ticket),input.boundary,input.profile_id,input.producer_revision,input.subject,input.payload_digest]);
    if (!rows[0]?.call_id) return res.sendStatus(503);
    return res.json({ consumed:true, call_id:rows[0].call_id });
  } catch (error) {
    return res.sendStatus(error.message==='beta_spend_required' ? 409 : 503);
  }
}

module.exports = { enabled, admit, take, redeem };
