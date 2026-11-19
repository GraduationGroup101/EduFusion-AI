const fs = require('node:fs');
const { randomUUID, createHash, createPublicKey, verify } = require('node:crypto');
const { z } = require('zod');
const { fingerprint } = require('../../lectureStudy/validation');
const { readSessionToken } = require('../../lib/session');
const database = require('../operator/database');
const { names, manifest } = require('./contracts');
const witness = require('./witness');
const fail = code => { throw Object.assign(new Error(code), { code }); };
const micro = z.number().int().min(0).max(50000000);
const reason = z.string().trim().min(10).max(500);
const uuid = z.string().uuid();
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const component = z.object({ unit: z.enum(['input_token','output_token','audio_second','video_second','character','request','fee']),
  maximum_units: z.number().int().min(1).max(100000000), rate_micro_usd: micro, per_units: z.number().int().min(1).max(100000000),
  provider:z.string().regex(/^[a-z0-9_-]{1,60}$/).optional(),provider_ceiling:micro.refine(n=>n>0).optional() }).strict();
const paidKinds={general_chat:['generation'],document_ingest:['embedding'],document_chat:['embedding','generation'],lecture_chat:['generation'],
  question_generator:['generation'],lecture_quiz:['generation'],scribe_video:['transcription','formatting'],visual_video:['transcription','vision']};
const callSchema=z.object({provider:z.string().regex(/^[a-z0-9_-]{1,60}$/),endpoint:z.url().refine(value=>{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash;}),
  model:z.string().min(1).max(200),credential_sha256:digest,maximum_calls:z.number().int().min(1).max(1000),maximum_micro_usd:micro}).strict();
const chatbotCosts = {
  general_chat: ['chatbot_generation','chatbot_storage'],
  document_ingest: ['chatbot_embedding','chatbot_storage'],
  document_chat: ['chatbot_embedding','chatbot_generation','chatbot_storage'],
  lecture_chat: ['chatbot_generation','chatbot_storage'],
};
const embedding = z.object({ credential_sha256:digest,
  profile:z.string().min(1).max(200), provider:z.string().regex(/^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/),
  prompt_micro_usd_per_million:micro.refine(n=>n>0) }).strict();
const profileSchema = z.object({ boundary: z.enum(names), manifest: digest, provider: z.string().regex(/^[a-z0-9_-]{1,60}$/),
  provider_ceiling: micro.refine(x => x > 0), feature_ceiling: micro.refine(x => x > 0),
  components: z.array(component).min(1).max(30), meters: z.object({ model: micro, tts: micro, stt: micro }).strict().optional(),
  sources: z.array(z.url().refine(x => x.startsWith('https:'))).min(1).max(10),
  bounds_sha256: digest, provider_controls_sha256: digest, expires_at: z.iso.datetime(),
  chatbot: z.record(z.string(),z.unknown()).optional(),
  calls:z.partialRecord(z.enum(['generation','embedding','transcription','formatting','vision']),callSchema).optional(),
  storage_sha256:digest.optional(), storage_evidence_sha256:digest.optional(), generation_key_sha256:digest.optional(),
  costs:z.partialRecord(z.enum(['chatbot_storage','chatbot_generation','chatbot_embedding']),micro).optional(), embedding:embedding.optional(),
  producer_revision: z.string().regex(/^[a-f0-9]{40}$/), description: z.string().min(20).max(2000) }).strict().superRefine((p,ctx)=>{
    if(p.calls){
      const allowed=paidKinds[p.boundary]||[];
      const amount=p.components.reduce((sum,c)=>sum+(BigInt(c.maximum_units)*BigInt(c.rate_micro_usd)+BigInt(c.per_units)-1n)/BigInt(c.per_units),0n);
      const allocations=new Map();
      for(const c of p.components){
        const provider=c.provider||p.provider;
        const cost=(BigInt(c.maximum_units)*BigInt(c.rate_micro_usd)+BigInt(c.per_units)-1n)/BigInt(c.per_units);
        allocations.set(provider,(allocations.get(provider)||0n)+cost);
      }
      const byProvider=new Map();
      const total=Object.entries(p.calls).reduce((sum,[kind,c])=>{
        if(!allowed.includes(kind))ctx.addIssue({code:'custom',path:['calls',kind],message:'Unsupported paid operation'});
        const maximum=BigInt(c.maximum_calls)*BigInt(c.maximum_micro_usd);
        byProvider.set(c.provider,(byProvider.get(c.provider)||0n)+maximum);
        return sum+maximum;
      },0n);
      if(Object.keys(p.calls).length!==allowed.length||total>amount||
        [...byProvider].some(([provider,maximum])=>!allocations.has(provider)||maximum>allocations.get(provider)))ctx.addIssue({code:'custom',path:['calls'],message:'Paid calls must fit the reserved price'});
    }
    if (![p.storage_sha256,p.storage_evidence_sha256,p.costs,p.embedding,p.generation_key_sha256].some(Boolean)) return;
    const keys=Object.hasOwn(chatbotCosts,p.boundary)?chatbotCosts[p.boundary]:null;
    const valid=keys && p.storage_sha256 && p.storage_evidence_sha256 && p.costs && Object.keys(p.costs).length===keys.length
      && keys.every(key=>Object.hasOwn(p.costs,key)) && Boolean(p.embedding)===keys.includes('chatbot_embedding')
      && Boolean(p.generation_key_sha256)===keys.includes('chatbot_generation');
    if(!valid)ctx.addIssue({code:'custom',path:['costs'],message:'Chatbot profile fields must match the approved boundary'});
  });
const enabled = () => process.env.PRIVATE_BETA_SPEND_ADMIN_ENABLED === 'true';
const databaseCommand = name => process.env.PRIVATE_BETA_DATABASE_SPEND_ENABLED === 'true' && ['profile','report','settle'].includes(name);
const operatorEvidence = z.object({ reference: z.string().trim().min(10).max(500), sha256:digest,producer_fenced:z.boolean().optional(),final_billing:z.boolean().optional() }).strict();
function proof(evidence, { epoch, command, payload }) {
  const claim = z.object({ v: z.literal(1), kid: z.string().min(1).max(100), epoch: uuid,
    command: z.enum(['profile','limits','expand','report','settle']), payload_digest: digest,
    reference: z.string().min(10).max(200), evidence_sha256: digest, producer_fenced: z.boolean(),
    fence_sha256:digest.nullable(),scope:z.literal('all_local_and_remote_senders'),
    verdict: z.enum(['verified_bounds','pilot_review','reported_cost','final_billing']),
    issued_at: z.iso.datetime(), expires_at: z.iso.datetime() }).strict().parse(evidence?.claim);
  let registry;
  try { registry = JSON.parse(fs.readFileSync(process.env.BETA_SPEND_EVIDENCE_KEYS_FILE, 'utf8')); } catch { fail('beta_spend_evidence_key'); }
  const key = Object.hasOwn(registry,claim.kid) ? registry[claim.kid] : null; const now = Date.now();
  if (!key?.commands?.includes(command) || createPublicKey(key.public_key).asymmetricKeyType !== 'ed25519'
      || !/^[A-Za-z0-9_-]{86}$/.test(evidence.signature || '') || !verify(null, Buffer.from(fingerprint(claim)), key.public_key, Buffer.from(evidence.signature, 'base64url'))
      || claim.epoch !== epoch || claim.command !== command || claim.payload_digest !== fingerprint(payload)
      || Date.parse(claim.issued_at) > now || Date.parse(claim.expires_at) <= now
      || Date.parse(claim.expires_at) <= Date.parse(claim.issued_at) || Date.parse(claim.expires_at) - Date.parse(claim.issued_at) > 600000) fail('beta_spend_evidence');
  if (command === 'settle' && (!claim.producer_fenced || !claim.fence_sha256 || claim.verdict !== 'final_billing')) fail('beta_spend_evidence');
  if (command === 'profile' && claim.verdict !== 'verified_bounds' || command === 'expand' && claim.verdict !== 'pilot_review'
      || command === 'report' && claim.verdict !== 'reported_cost') fail('beta_spend_evidence');
  return evidence;
}
async function initialize(req) {
  if (!enabled()) fail('beta_spend_disabled');
  const token = readSessionToken(req); if (!token) fail('beta_spend_forbidden');
  const auth = createHash('sha256').update(token).digest('hex');
  await database.authority(auth); return auth;
}
async function report(req) {
  const auth = await initialize(req);
  const data = (await database.query('primary', 'SELECT beta_spend_read($1) AS data', [auth])).rows[0].data;
  const pilot=require('./pilot').enabled();
  const required=pilot?['general_chat']:names;
  const databaseMode=require('./postgres').enabled();
  const blockers = databaseMode ? ['protected_rollout_unverified','provider_acceptance_unverified']
    : pilot?['activation_requires_fresh_signed_witness']:['external_billing_guarantee_unverified', 'independent_witness_rollout_required', 'phase_7c_acceptance_pending'];
  if (data.fund.paused) blockers.push('fund_paused');
  if (!databaseMode && (!process.env.BETA_SPEND_WITNESS_URL || !process.env.BETA_SPEND_WITNESS_KEYS_FILE)) blockers.push('witness_unconfigured');
  if (process.env.BETA_SPEND_EPOCH !== data.fund.epoch) blockers.push('restore_epoch_unconfirmed');
  for (const boundary of required) if (!data.profiles.some(p => p.boundary === boundary && p.manifest === manifest(boundary) && Date.parse(p.expires_at) > Date.now())) blockers.push('pricing_missing_or_stale:' + boundary);
  const amounts = Object.fromEntries(names.map(boundary=>[boundary,Number(data.profiles.filter(p=>p.boundary===boundary && p.manifest===manifest(boundary) && Date.parse(p.expires_at)>Date.now())
    .sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.id.localeCompare(a.id))[0]?.amount)]));
  const perParticipant = Object.values(amounts).every(Number.isFinite) ? amounts.question_generator*2+amounts.general_chat*15+amounts.document_chat*6+amounts.document_ingest
    +amounts.scribe_video+amounts.visual_video+Math.max(amounts.lecture_chat,amounts.study_chat)*6+Math.max(amounts.lecture_quiz,amounts.study_quiz)
    +amounts.study_prepare+amounts.oral_session : null;
  if(perParticipant!==null && perParticipant*(databaseMode?5:20)>Number(data.fund.ceiling))blockers.push('full_allowances_exceed_target_budget');
  const remaining = Number(data.fund.ceiling) - Number(data.accounted_micro_usd);
  return { ...data, remaining_micro_usd: remaining, low_budget: remaining <= Number(data.fund.warning_remaining),
    hard_stop: remaining <= 0 || data.fund.paused, launch_ready: false, blockers,
    pilot_allowances_five_micro_usd:pilot&&Number.isFinite(amounts.general_chat)?amounts.general_chat*75:null,
    full_base_allowances_twenty_micro_usd:databaseMode||perParticipant===null?null:perParticipant*20,
    full_base_allowances_five_micro_usd:perParticipant===null?null:perParticipant*5,
    forecast_excludes_compensation:true,
    checkpoint: data.fund.cohort_limit === 5 ? 'five_participants_only' : 'expansion_review_recorded',
    oral_counter_is_external_cap: false };
}

async function readiness(req) {
  const auth = await initialize(req);
  const data = (await database.query('primary', 'SELECT beta_spend_read($1) AS data', [auth])).rows[0].data;
  const fund = data.fund;
  const evidenceKeys = Boolean(process.env.BETA_SPEND_EVIDENCE_KEYS_FILE);
  const databaseMode=require('./postgres').enabled();
  const witnessState = databaseMode ? {required:false} : await witness.status().then(remote => ({
    reachable: true,
    current_policy: remote.policy_current,
    held: remote.held,
    ledger_matches: remote.epoch === fund.epoch && remote.epoch === process.env.BETA_SPEND_EPOCH
      && remote.sequence === Number(fund.witness_sequence) && remote.head === fund.witness_head,
  }), () => ({ reachable: false }));
  return {
    fund_paused: fund.paused,
    protocol:databaseMode?'postgresql':'witness',
    evidence_keys_configured: databaseMode?false:evidenceKeys,
    witness: witnessState,
    pricing_contracts: names.map(boundary => {
      const expected = manifest(boundary);
      const current = (data.profiles || []).filter(p => p.boundary === boundary
        && p.manifest === expected && Date.parse(p.expires_at) > Date.now());
      return { boundary, manifest: expected, registered_profile_ids: current.map(p => p.id) };
    }),
  };
}
async function command(req) {
  const auth = await initialize(req);
  if (process.env.PRIVATE_BETA_SPEND_ADMIN_WRITES_ENABLED !== 'true') fail('beta_spend_disabled');
  const body = z.object({ command: z.enum(['pause','profile','limits','expand','report','settle']), reason,
    epoch: uuid.optional(), evidence: z.unknown().optional(), payload: z.record(z.string(),z.unknown()).optional() }).strict().parse(req.body);
  if(require('./postgres').enabled()&&!['pause','profile','report','settle'].includes(body.command))fail('beta_spend_pilot_policy');
  const key = uuid.parse(req.get('Idempotency-Key')); const payload = body.payload || {};
  // Check the immutable command response before revalidating an expired proof.
  const clientHash = fingerprint(body);
  const cached = await database.query('primary', 'SELECT beta_spend_cached($1,$2,$3) AS data', [auth, key, clientHash]);
  if (cached.rows[0].data) return cached.rows[0].data;
  let input = { command: body.command, reason: body.reason, client_request_hash: clientHash, approval_payload:payload };
  if (body.command !== 'pause') {
    if (process.env.PRIVATE_BETA_AI_ENABLED === 'true' || process.env.PRIVATE_BETA_ORAL_SPEND_ENABLED === 'true') fail('beta_spend_launch_live');
    const evidence = databaseCommand(body.command)
      ? { ...operatorEvidence.parse(body.evidence), authority:'operator' }
      : proof(body.evidence, { epoch: body.epoch, command: body.command, payload });
    input = { ...input, epoch: uuid.parse(body.epoch), evidence };
  }
  if (body.command === 'profile') {
    const p = profileSchema.parse(payload);
    if (databaseCommand('profile') && paidKinds[p.boundary] && !p.calls) fail('beta_spend_pricing');
    if (p.manifest !== manifest(p.boundary) || Date.parse(p.expires_at) <= Date.now() || Date.parse(p.expires_at) > Date.now() + 86400000) fail('beta_spend_pricing');
    const amount = p.components.reduce((sum, c) => sum + (BigInt(c.maximum_units) * BigInt(c.rate_micro_usd) + BigInt(c.per_units) - 1n) / BigInt(c.per_units), 0n);
    if (amount > 50000000n || p.boundary === 'oral_session' && (!p.meters || Object.values(p.meters).some(n => BigInt(n) > amount))) fail('beta_spend_pricing');
    const allocations = new Map();
    for(const c of p.components) {
      const provider=c.provider || p.provider,ceiling=c.provider_ceiling || p.provider_ceiling;
      const part=Number((BigInt(c.maximum_units)*BigInt(c.rate_micro_usd)+BigInt(c.per_units)-1n)/BigInt(c.per_units));
      const previous=allocations.get(provider) || {provider,amount:0,ceiling};
      previous.amount+=part;previous.ceiling=Math.min(previous.ceiling,ceiling);allocations.set(provider,previous);
    }
    if (p.costs && (allocations.size!==2 || allocations.get('chatbot_storage')?.amount!==p.costs.chatbot_storage
      || allocations.get('openrouter')?.amount!==(p.costs.chatbot_generation||0)+(p.costs.chatbot_embedding||0))) fail('beta_spend_pricing');
    input = { ...input, ...p, id: fingerprint(p), amount: Number(amount), profile: p, allocations:[...allocations.values()] };
  } else if (body.command === 'limits') input = { ...input, ...z.object({ ceiling: micro.refine(n => n > 0), participant_ceiling: micro.refine(n => n > 0), warning_remaining: micro }).strict().parse(payload) };
  else if (body.command === 'expand') z.object({ confirm: z.literal('APPROVE FIFTEEN ADDITIONAL PARTICIPANTS'), review_reference: z.string().min(10).max(200) }).strict().parse(payload);
  else if (['report','settle'].includes(body.command)) {
    const p = z.object({ reservation_id: uuid, actual_micro_usd: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER), provider_reference: z.string().min(1).max(200) }).strict().parse(payload);
    input = { ...input, ...p, report_id: randomUUID() };
    if (body.command === 'settle' && !databaseCommand('settle')) {
      // Hold the same fund lock across witness adjustment and the primary commit.
      // A lost reply leaves the witness ahead; later work must quarantine it.
      return database.transaction('primary', async client => {
        const fund = (await client.query('SELECT beta_spend_command_lock($1,$2) AS data', [auth,key])).rows[0].data.fund;
        const saved=(await client.query('SELECT beta_spend_cached($1,$2,$3) AS data',[auth,key,clientHash])).rows[0].data;
        if(saved)return saved;
        await client.query('SELECT beta_spend_final_target($1,$2)',[auth,p.reservation_id]);
        input.witness = await witness.grant({ v: 1, command: 'settle', epoch: body.epoch, sequence: Number(fund.witness_sequence),
          previous_head: fund.witness_head, reservation_id: p.reservation_id, amount: p.actual_micro_usd,
          evidence_digest: fingerprint(body.evidence) });
        return (await client.query('SELECT beta_spend_admin($1,$2,$3::jsonb) AS data', [auth, key, JSON.stringify(input)])).rows[0].data;
      });
    }
  }
  const sql = databaseCommand(body.command)
    ? 'SELECT beta_database_spend_operator_command($1,$2,$3::jsonb) AS data'
    : 'SELECT beta_spend_admin($1,$2,$3::jsonb) AS data';
  try { return (await database.query('primary', sql, [auth, key, JSON.stringify(input)])).rows[0].data; }
  catch (error) { const saved = (await database.query('primary', 'SELECT beta_spend_cached($1,$2,$3) AS data', [auth,key,clientHash])).rows[0].data;
    if (saved) return saved; throw error; }
}
async function queue(req) {
  const auth=await initialize(req),cursor=req.query.cursor===undefined?null:uuid.parse(req.query.cursor);
  const rows=(await database.query('primary','SELECT beta_spend_queue($1,$2) AS data',[auth,cursor])).rows[0].data;
  return {rows,next_cursor:rows.length===100?rows.at(-1).id:null};
}
module.exports = { enabled, report, queue, command, proof, profileSchema, readiness };
