const fs=require('node:fs');
const {createPublicKey,verify}=require('node:crypto');
const {z}=require('zod');
const {fingerprint}=require('../../lectureStudy/validation');
const {fail}=require('./database');
const uuid=z.string().uuid(),digest=z.string().regex(/^[a-f0-9]{64}$/);
const reference=z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]{7,159}$/);
const claim=z.object({v:z.literal(1),kid:z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),authority:uuid,
  feature:z.enum(Object.keys(require('../policy').policy)),evidence_sha256:digest,fence_sha256:digest.nullable(),
  case_id:uuid,target_kind:z.enum(['operation','study_prepare','oral_action']),target_id:uuid,target_version:digest,
  action:z.enum(['recover','release_no_work','terminal_paid_failure','retain_unknown']),
  candidate_digest:digest.nullable(),verdict:z.enum(['durable_result','no_work','paid_invalid','unknown']),
  producer_fenced:z.boolean(),scope:z.literal('all_local_and_remote_senders'),
  reference,nonce:uuid,issued_at:z.iso.datetime(),expires_at:z.iso.datetime()}).strict();
const envelope=z.object({claim,signature:z.string().regex(/^[A-Za-z0-9_-]{86}$/)}).strict();
function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  return value;
}
function bytes(value){return Buffer.from(JSON.stringify(canonical(value)));}
function check(input,expected,now){
  const value=envelope.parse(input),c=value.claim;
  let keys,key;
  try{keys=JSON.parse(fs.readFileSync(process.env.BETA_OPERATOR_EVIDENCE_KEYS_FILE,'utf8'));
    const entry=Object.hasOwn(keys,c.kid)?keys[c.kid]:null;
    if(!entry||!Array.isArray(entry.features)||!entry.features.includes(c.feature)||typeof entry.public_key!=='string'
      ||!entry.public_key.startsWith('-----BEGIN PUBLIC KEY-----'))fail('beta_operator_evidence_key');
    key=createPublicKey(entry.public_key);}
  catch{fail('beta_operator_evidence_key');}
  if(key.asymmetricKeyType!=='ed25519'||!verify(null,bytes(c),key,Buffer.from(value.signature,'base64url')))fail('beta_operator_evidence_signature');
  const instant=+new Date(now);
  if(!Number.isFinite(instant)||+new Date(c.issued_at)>instant+30000||+new Date(c.expires_at)<=instant
    ||+new Date(c.expires_at)<=+new Date(c.issued_at)||+new Date(c.expires_at)-new Date(c.issued_at)>10*60*1000)fail('beta_operator_evidence_expired');
  for(const [name,wanted]of Object.entries(expected))if(c[name]!==wanted)fail('beta_operator_evidence_mismatch');
  const verdict={recover:'durable_result',release_no_work:'no_work',terminal_paid_failure:'paid_invalid',retain_unknown:'unknown'}[c.action];
  if(c.verdict!==verdict||c.action!=='retain_unknown'&&(!c.producer_fenced||!c.fence_sha256))fail('beta_operator_fence_required');
  return {value,digest:fingerprint(value)};
}
module.exports={check,bytes,reference,digest,uuid};
