// Independent single-writer witness. No application/database dependencies or credentials.
// Provision the reviewed policy, keys, TLS and durable directory out of band.
const fs = require('node:fs');
const https = require('node:https');
const { createHash, createPublicKey, sign, verify, timingSafeEqual } = require('node:crypto');
function canonical(v) { return Array.isArray(v) ? v.map(canonical) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k,canonical(v[k])])) : v; }
const digest = v => createHash('sha256').update(JSON.stringify(canonical(v))).digest('hex');
const must = (v, code) => { if (!v) throw new Error(code); };
const integer = v => Number.isSafeInteger(v) && v >= 0;
function authenticate(actual, token) { const a=Buffer.from(actual || ''), b=Buffer.from('Bearer '+token);
  return a.length===b.length && timingSafeEqual(a,b); }
class Witness {
  constructor({ directory, policy, approvalKey, signingKey, initialize=false }) {
    this.directory=directory; this.policy=policy.claim; this.signingKey=signingKey;
    must(createPublicKey(approvalKey).asymmetricKeyType==='ed25519'
      && verify(null,Buffer.from(digest(this.policy)),approvalKey,Buffer.from(policy.signature,'base64url')), 'policy_signature');
    const p=this.policy;
    must(p.v===1 && p.boundary==='general_chat' && /^[a-f0-9]{64}$/.test(p.profile_id)
      && /^[a-f0-9]{64}$/.test(p.approval_evidence_digest) && p.participant_limit===5
      && integer(p.ceiling) && p.ceiling>0 && p.ceiling<=50000000
      && integer(p.participant_ceiling) && p.participant_ceiling>0 && p.amount===21101
      && /^[a-f0-9]{64}$/.test(p.credential_sha256 || '')
      && p.bounds_reference && p.provider_controls_reference && p.transport, 'policy_invalid');
    const t=p.transport;
    must(t.model==='openai/gpt-oss-120b' && t.provider==='groq' && t.input_tokens===131072 && t.output_tokens===2400
      && t.question_bytes===4000 && t.context_bytes===8192 && t.prompt_usd_per_million==='0.15'
      && t.completion_usd_per_million==='0.60' && t.maximum_micro_usd===21101 && t.embeddings===false && t.byok===false,'transport_policy');
    must(createPublicKey(signingKey).asymmetricKeyType==='ed25519', 'signing_key');
    this.sequence=0;this.head='0'.repeat(64);this.reservations=new Map();this.calls=new Map();this.consumed=new Set();
    this.journalHead='0'.repeat(64);this.poisoned=false;
    const lock=directory+'/writer.lock', journal=directory+'/journal.jsonl';
    fs.mkdirSync(directory,{recursive:true,mode:0o700});
    // No stale-lock takeover: an operator must fence the former writer first.
    this.lock=fs.openSync(lock,'wx',0o600);this.lockPath=lock;
    try {
      if(initialize) { const fd=fs.openSync(journal,'wx',0o600);fs.closeSync(fd); }
      const raw=fs.readFileSync(journal,'utf8');
      must(raw==='' || raw.endsWith('\n'),'journal_torn');
      for(const line of raw.split('\n').filter(Boolean)) {
        const row=JSON.parse(line);must(row.previous===this.journalHead && row.hash===digest({previous:row.previous,event:row.event}),'journal_corrupt');
        must(verify(null,Buffer.from(row.hash),createPublicKey(signingKey),Buffer.from(row.signature,'base64url')),'journal_signature');
        this.apply(row.event);this.journalHead=row.hash;
      }
      this.fd=fs.openSync(journal,'a',0o600);
      if(raw==='') { must(initialize,'journal_not_initialized');this.append({kind:'genesis',policy:digest(p)}); }
    } catch(e) { this.close();throw e; }
  }
  apply(e) {
    if(e.kind==='genesis') { must(e.policy===digest(this.policy),'policy_changed');return; }
    if(e.kind==='consume') { must(this.calls.has(e.call) && !this.consumed.has(e.call),'consume_corrupt');this.consumed.add(e.call);return; }
    must(e.kind==='grant' && e.claim.sequence===this.sequence+1 && e.claim.previous_head===this.head,'sequence_corrupt');
    this.sequence=e.claim.sequence;this.head=e.claim.head;
    if(e.input.command==='reserve')this.reservations.set(e.input.reservation_id,e.input);
    else this.calls.set(e.input.call_id,{input:e.input,claim:e.claim});
  }
  append(event) {
    const row={previous:this.journalHead,event};row.hash=digest(row);
    row.signature=sign(null,Buffer.from(row.hash),this.signingKey).toString('base64url');
    try { const data=Buffer.from(JSON.stringify(row)+'\n');let offset=0;
      while(offset<data.length){const n=fs.writeSync(this.fd,data,offset,data.length-offset);must(n>0,'journal_short_write');offset+=n;}
      fs.fsyncSync(this.fd);this.apply(event);this.journalHead=row.hash; }
    catch(e) { this.poisoned=true;throw e; }
  }
  grant(input) {
    const p=this.policy;
    must(!this.poisoned && Date.parse(p.expires_at)>Date.now(),'policy_expired_or_io_hold');
    must(input.v===1 && input.epoch===p.epoch && input.sequence===this.sequence && input.previous_head===this.head,'restore_or_sequence_hold');
    must(input.profile_id===p.profile_id && integer(input.amount),'profile_binding');
    if(input.command==='reserve') {
      must(input.boundary===p.boundary && input.manifest===p.manifest && input.approval_evidence_digest===p.approval_evidence_digest
        && input.amount===p.amount && input.campaign_id===p.campaign_id && input.target_kind==='operation'
        && digest(input.pricing)===p.profile_id && digest(input.pricing.chatbot)===digest(p.transport) && input.cohort_limit===5
        && input.pilot_ceiling<=p.ceiling && input.participant_ceiling<=p.participant_ceiling
        && !this.reservations.has(input.reservation_id),'reserve_binding');
      const rows=[...this.reservations.values()];
      must(!rows.some(r=>r.target_id===input.target_id),'duplicate_target');
      must(rows.reduce((n,r)=>n+r.amount,0)+input.amount<=Math.min(p.ceiling,input.pilot_ceiling),'campaign_limit');
      must(rows.filter(r=>r.participant_id===input.participant_id).reduce((n,r)=>n+r.amount,0)+input.amount<=Math.min(p.participant_ceiling,input.participant_ceiling),'participant_limit');
      must(new Set([...rows.map(r=>r.participant_id),input.participant_id]).size<=5,'cohort_limit');
    } else {
      must(input.command==='spend','manual_settlement_required');
      const r=this.reservations.get(input.reservation_id);
      must(r && r.target_id===input.target_id && input.amount===0 && input.call_key==='dispatch' && input.call_kind==='dispatch'
        && ![...this.calls.values()].some(c=>c.input.reservation_id===input.reservation_id)
        && !this.calls.has(input.call_id) && /^[a-f0-9]{64}$/.test(input.context?.subject || '')
        && /^[a-f0-9]{64}$/.test(input.context?.payload_digest || ''),'spend_binding');
    }
    const claim={v:1,kid:p.kid,command:input.command,epoch:p.epoch,sequence:this.sequence+1,previous_head:this.head,
      head:digest([this.head,input]),reservation_id:input.reservation_id,amount:input.amount,profile_id:p.profile_id,
      request_digest:digest(input),created:true,expires_at:new Date(Math.min(Date.now()+30000,Date.parse(p.expires_at))).toISOString(),
      bounds_verified:true,provider_controls_verified:true,
      ...(input.command==='spend'?{call_id:input.call_id,call_key:input.call_key,call_kind:input.call_kind,
        subject:input.context.subject,payload_digest:input.context.payload_digest,target_id:input.target_id,
        credential_sha256:p.credential_sha256,transport:p.transport}: {})};
    this.append({kind:'grant',input,claim});
    return {claim,signature:sign(null,Buffer.from(digest(claim)),this.signingKey).toString('base64url')};
  }
  consume(envelope) {
    const c=envelope?.claim,saved=this.calls.get(c?.call_id);
    must(!this.poisoned && saved && digest(c)===digest(saved.claim) && !this.consumed.has(c.call_id)
      && Date.parse(c.expires_at)>Date.now() && Date.parse(this.policy.expires_at)>Date.now()
      && verify(null,Buffer.from(digest(c)),createPublicKey(this.signingKey),Buffer.from(envelope.signature,'base64url')),'permit_unavailable');
    this.append({kind:'consume',call:c.call_id});return {consumed:true,call_id:c.call_id};
  }
  close() { if(this.fd!==undefined){fs.closeSync(this.fd);this.fd=undefined;} if(this.lock!==undefined){fs.closeSync(this.lock);this.lock=undefined;fs.unlinkSync(this.lockPath);} }
}
function serve(config) {
  must(config.app_token?.length>=32 && config.producer_token?.length>=32 && config.app_token!==config.producer_token,'separate_tokens_required');
  const witness=new Witness({directory:config.directory,policy:JSON.parse(fs.readFileSync(config.policy_file)),
    approvalKey:fs.readFileSync(config.approval_key_file),signingKey:fs.readFileSync(config.signing_key_file),initialize:process.argv.includes('--initialize')});
  const server=https.createServer({key:fs.readFileSync(config.tls_key_file),cert:fs.readFileSync(config.tls_cert_file)},async(req,res)=>{
    try {
      must(req.method==='POST' && ['/grant','/consume'].includes(req.url),'route');
      must(authenticate(req.headers.authorization,req.url==='/grant'?config.app_token:config.producer_token),'unauthorized');
      const parts=[];let n=0;for await(const part of req){n+=part.length;must(n<=16384,'body_size');parts.push(part);}
      const input=JSON.parse(Buffer.concat(parts));const result=req.url==='/grant'?witness.grant(input):witness.consume(input);
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(result));
    } catch { res.writeHead(409,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"code":"witness_hold"}'); }
  });
  server.requestTimeout=5000;server.headersTimeout=5000;server.maxConnections=16;
  server.listen(config.port,config.host || '127.0.0.1');
  const stop=()=>server.close(()=>{witness.close();process.exit(0);});process.on('SIGTERM',stop);process.on('SIGINT',stop);
  return {server,witness};
}
if(require.main===module)serve(JSON.parse(fs.readFileSync(process.env.WITNESS_CONFIG_FILE)));
module.exports={Witness,digest,serve};
