// Independent single-writer witness. No application/database dependencies or credentials.
// Provision the reviewed policy, keys, TLS and durable directory out of band.
const fs = require('node:fs');
const https = require('node:https');
const { createHash, createPublicKey, sign, verify, timingSafeEqual } = require('node:crypto');
const learner = require('./learner-policy.cjs');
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
    this.approvalKey=approvalKey;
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
    if (p.learner_profiles !== undefined) must(learner.valid(p),'learner_policy_invalid');
    must(createPublicKey(signingKey).asymmetricKeyType==='ed25519', 'signing_key');
    must(!createPublicKey(signingKey).export({type:'spki',format:'der'}).equals(createPublicKey(approvalKey).export({type:'spki',format:'der'})), 'independent_approver_required');
    this.sequence=0;this.head='0'.repeat(64);this.reservations=new Map();this.calls=new Map();this.consumed=new Set();this.activationNonces=new Set();
    this.journalHead='0'.repeat(64);this.poisoned=false;
    const lock=directory+'/writer.lock', journal=directory+'/journal.jsonl';
    fs.mkdirSync(directory,{recursive:true,mode:0o700});
    // No stale-lock takeover: an operator must fence the former writer first.
    this.lock=fs.openSync(lock,'wx',0o600);this.lockPath=lock;
    try {
      if(initialize) { const fd=fs.openSync(journal,'wx',0o600);fs.fsyncSync(fd);fs.closeSync(fd);
        if(process.platform!=='win32'){const parent=fs.openSync(directory,'r');try{fs.fsyncSync(parent);}finally{fs.closeSync(parent);}} }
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
    if(e.kind==='renewal') { this.validateRenewal(e.envelope);this.policy=e.envelope.claim;return; }
    if(e.kind==='activation') { must(!this.activationNonces.has(e.nonce),'activation_replay');this.activationNonces.add(e.nonce);return; }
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
    if(p.activation?.admission==='account_trial') must(this.activationApproved(),'activation_approval_required');
    must(input.v===1 && input.epoch===p.epoch && input.sequence===this.sequence && input.previous_head===this.head,'restore_or_sequence_hold');
    if(input.command==='activation')return this.activation(input);
    must(p.activation?.admission==='account_trial'?input.admission==='account_trial':input.admission===undefined,'activation_admission');
    const parent = this.reservations.get(input.reservation_id);
    const boundary = input.command==='reserve' ? input.boundary : parent?.boundary;
    const extra = p.learner_profiles && Object.hasOwn(p.learner_profiles, boundary) ? p.learner_profiles[boundary] : null;
    must(input.profile_id===(extra?.profile_id || p.profile_id) && integer(input.amount),'profile_binding');
    if(input.command==='reserve') {
      must(input.campaign_id===p.campaign_id && input.cohort_limit===5
        && learner.isMoney(input.pilot_ceiling) && learner.isMoney(input.participant_ceiling)
        && input.pilot_ceiling<=p.ceiling && input.participant_ceiling<=p.participant_ceiling
        && !parent,'reserve_binding');
      if (!extra) must(input.boundary===p.boundary && input.manifest===p.manifest && input.approval_evidence_digest===p.approval_evidence_digest
        && input.amount===p.amount && input.target_kind==='operation'
        && digest(input.pricing)===p.profile_id && digest(input.pricing.chatbot)===digest(p.transport),'reserve_binding');
      const rows=[...this.reservations.values()];
      if (extra) learner.checkReserve(input,extra,rows,digest,must);
      if (p.learner_profiles) learner.checkProviders(input,p,rows,must);
      must(!rows.some(r=>r.target_id===input.target_id),'duplicate_target');
      must(rows.reduce((n,r)=>n+r.amount,0)+input.amount<=Math.min(p.ceiling,input.pilot_ceiling),'campaign_limit');
      must(rows.filter(r=>r.participant_id===input.participant_id).reduce((n,r)=>n+r.amount,0)+input.amount<=Math.min(p.participant_ceiling,input.participant_ceiling),'participant_limit');
      if (!extra) must(rows.filter(r=>r.boundary===p.boundary && r.participant_id===input.participant_id).length<15,'participant_message_limit');
      must(new Set([...rows.map(r=>r.participant_id),input.participant_id]).size<=5,'cohort_limit');
    } else {
      must(input.command==='spend','manual_settlement_required');
      must(parent && parent.profile_id===input.profile_id && !this.calls.has(input.call_id),'spend_binding');
      if (extra) learner.checkSpend(input,parent,extra,[...this.calls.values()].filter(c=>c.input.reservation_id===input.reservation_id),must);
      else must(parent.target_id===input.target_id && input.amount===0 && input.call_key==='dispatch' && input.call_kind==='dispatch'
        && ![...this.calls.values()].some(c=>c.input.reservation_id===input.reservation_id)
        && !this.calls.has(input.call_id) && /^[a-f0-9]{64}$/.test(input.context?.subject || '')
        && /^[a-f0-9]{64}$/.test(input.context?.payload_digest || ''),'spend_binding');
    }
    const claim={v:1,kid:p.kid,command:input.command,epoch:p.epoch,sequence:this.sequence+1,previous_head:this.head,
      head:digest([this.head,input]),reservation_id:input.reservation_id,amount:input.amount,profile_id:input.profile_id,
      request_digest:digest(input),created:true,expires_at:new Date(Math.min(Date.now()+30000,Date.parse(p.expires_at))).toISOString(),
      bounds_verified:true,provider_controls_verified:true,
      ...(input.command==='spend'?{call_id:input.call_id,call_key:input.call_key,call_kind:input.call_kind,
        ...(input.call_kind==='dispatch' ? {subject:input.context.subject,payload_digest:input.context.payload_digest} : {}),
        target_id:input.target_id,
        ...(extra ? {boundary,producer_revision:extra.producer_revision,
          ...(Object.hasOwn(learner.chatbotCosts,boundary) ? {participant_id:parent.participant_id} : {})}
          : {credential_sha256:p.credential_sha256,transport:p.transport})}: {})};
    this.append({kind:'grant',input,claim});
    return {claim,signature:sign(null,Buffer.from(digest(claim)),this.signingKey).toString('base64url')};
  }
  consume(envelope) {
    const c=envelope?.claim,saved=this.calls.get(c?.call_id);
    must(!this.poisoned && saved && c.profile_id===(c.boundary===undefined ? this.policy.profile_id
      : this.policy.learner_profiles?.[c.boundary]?.profile_id)
      && digest(c)===digest(saved.claim) && !this.consumed.has(c.call_id)
      && Date.parse(c.expires_at)>Date.now() && Date.parse(this.policy.expires_at)>Date.now()
      && (saved.input.admission==='account_trial'
        ? this.policy.activation?.admission==='account_trial'&&this.activationApproved()
        : this.policy.activation?.admission!=='account_trial')
      && verify(null,Buffer.from(digest(c)),createPublicKey(this.signingKey),Buffer.from(envelope.signature,'base64url')),'permit_unavailable');
    this.append({kind:'consume',call:c.call_id});return {consumed:true,call_id:c.call_id};
  }
  activationApproved() {
    const p=this.policy,a=p.activation;
    if (!(a?.authorized===true && Date.parse(a.expires_at)>Date.now() && Date.parse(a.expires_at)<=Date.parse(p.expires_at)
      && /^[a-f0-9]{64}$/.test(a.external_evidence_sha256||'') && /^[a-f0-9]{64}$/.test(a.operator_acceptance_sha256||''))) return false;
    if (Object.hasOwn(a,'billing_risk')) {
      return a.billing_risk==='owner_accepted_residual_risk' && a.admission==='account_trial' && Boolean(p.learner_profiles)
        && !Object.hasOwn(a,'external_maximum_micro_usd');
    }
    return integer(a.external_maximum_micro_usd) && a.external_maximum_micro_usd>=p.ceiling && a.external_maximum_micro_usd<=50000000;
  }
  activation(input) {
    const p=this.policy,a=p.activation;
    must(this.activationApproved(),'activation_approval_required');
    const accountTrial=input.admission==='account_trial';
    must(accountTrial
      ? a.admission==='account_trial' && /^[a-f0-9]{64}$/.test(input.enrollment_digest||'')
      : input.admission===undefined && a.admission===undefined && input.enrollment_digest===undefined,'activation_admission');
    must(/^[a-f0-9-]{36}$/.test(input.nonce||'') && !this.activationNonces.has(input.nonce)
      && input.campaign_id===p.campaign_id && input.profile_id===p.profile_id && input.manifest===p.manifest
      && input.approval_evidence_digest===p.approval_evidence_digest && input.cohort_limit===5
      && integer(input.pilot_ceiling) && input.pilot_ceiling>0 && input.pilot_ceiling<=(p.learner_profiles?p.ceiling:Math.min(p.ceiling,1600000))
      && integer(input.participant_ceiling) && input.participant_ceiling>0 && input.participant_ceiling<=(p.learner_profiles?p.participant_ceiling:Math.min(p.participant_ceiling,320000))
      && (p.learner_profiles ? digest(input.profiles)===digest(learner.bindings(p)) : input.profiles===undefined),'activation_binding');
    const claim={v:1,kid:p.kid,command:'activation',nonce:input.nonce,request_digest:digest(input),epoch:p.epoch,
      campaign_id:p.campaign_id,profile_id:p.profile_id,sequence:this.sequence,head:this.head,
      external_controls_verified:true,activation_authorized:true,...(accountTrial?{admission:'account_trial'}:{}),
      ...(a.billing_risk?{billing_risk:a.billing_risk}:{}),
      expires_at:new Date(Math.min(Date.now()+15000,Date.parse(a.expires_at))).toISOString()};
    this.append({kind:'activation',nonce:input.nonce,request_digest:digest(input),claim});
    return {claim,signature:sign(null,Buffer.from(digest(claim)),this.signingKey).toString('base64url')};
  }
  validateRenewal(envelope) {
    const next=envelope.claim,old=this.policy;
    must(verify(null,Buffer.from(digest(next)),this.approvalKey,Buffer.from(envelope.signature,'base64url')),'renewal_signature');
    const mutable=new Set(['profile_id','approval_evidence_digest','expires_at','activation','supersedes','learner_profiles']);
    const fixed=p=>Object.fromEntries(Object.entries(p).filter(([key])=>!mutable.has(key)));
    must(next.supersedes===digest(old)&&digest(fixed(next))===digest(fixed(old))
      && /^[a-f0-9]{64}$/.test(next.profile_id)&&/^[a-f0-9]{64}$/.test(next.approval_evidence_digest)
      && Date.parse(next.expires_at)>Date.parse(old.expires_at),'renewal_binding');
    if (old.learner_profiles || next.learner_profiles) {
      must(learner.valid(next) && old.learner_profiles, 'learner_policy_invalid');
      const previous = learner.fixedProfiles(old), updated = learner.fixedProfiles(next);
      must(Object.entries(previous).every(([name, profile])=>Object.hasOwn(updated,name) && digest(updated[name])===digest(profile))
        && Object.keys(updated).every(name=>Object.hasOwn(previous,name) || Object.hasOwn(learner.chatbotCosts,name)), 'learner_policy_invalid');
    }
  }
  renew(envelope) {
    must(!this.poisoned,'io_hold');this.validateRenewal(envelope);
    must(Date.parse(envelope.claim.expires_at)>Date.now(),'renewal_expired');
    this.append({kind:'renewal',envelope});
  }
  close() { if(this.fd!==undefined){fs.closeSync(this.fd);this.fd=undefined;} if(this.lock!==undefined){fs.closeSync(this.lock);this.lock=undefined;fs.unlinkSync(this.lockPath);} }
}
function serve(config) {
  if(process.platform!=='win32') {
    for(const file of [process.env.WITNESS_CONFIG_FILE,config.signing_key_file,config.tls_key_file]) {
      const st=fs.lstatSync(file);must(st.isFile()&&!st.isSymbolicLink()&&(st.mode&0o077)===0
        && [0,process.getuid()].includes(st.uid),'private_file_permissions');
    }
    const st=fs.lstatSync(config.directory);must(st.isDirectory()&&!st.isSymbolicLink()
      && (st.mode&0o077)===0&&st.uid===process.getuid(),'private_state_permissions');
  }
  must(config.app_token?.length>=32 && config.producer_token?.length>=32 && config.app_token!==config.producer_token,'separate_tokens_required');
  const producerTokens = config.learner_producer_tokens || {};
  const tokens = [config.app_token, config.producer_token, ...Object.values(producerTokens)];
  must(Object.keys(producerTokens).every(name=>Object.hasOwn(learner.boundaries,name))
    && tokens.every(token=>typeof token==='string'&&token.length>=32) && new Set(tokens).size===tokens.length,'separate_tokens_required');
  const witness=new Witness({directory:config.directory,policy:JSON.parse(fs.readFileSync(config.policy_file)),
    approvalKey:fs.readFileSync(config.approval_key_file),signingKey:fs.readFileSync(config.signing_key_file),initialize:process.argv.includes('--initialize')});
  const server=https.createServer({key:fs.readFileSync(config.tls_key_file),cert:fs.readFileSync(config.tls_cert_file)},async(req,res)=>{
    try {
      if (req.method === 'GET' && req.url === '/status') {
        must(authenticate(req.headers.authorization, config.app_token), 'unauthorized');
        const held = witness.poisoned || Boolean(config.hold_file && fs.existsSync(config.hold_file));
        const policyCurrent = Date.parse(witness.policy.expires_at) > Date.now();
        res.writeHead(200, {'Content-Type':'application/json','Cache-Control':'no-store'});
        res.end(JSON.stringify({v:1, epoch:witness.policy.epoch, sequence:witness.sequence,
          head:witness.head, held, policy_current:policyCurrent}));
        return;
      }
      must(req.method==='POST' && ['/grant','/consume'].includes(req.url),'route');
      if (req.url==='/grant') must(authenticate(req.headers.authorization,config.app_token),'unauthorized');
      must(!config.hold_file || !fs.existsSync(config.hold_file),'operator_hold');
      const parts=[];let n=0;for await(const part of req){n+=part.length;must(n<=16384,'body_size');parts.push(part);}
      const input=JSON.parse(Buffer.concat(parts));
      if (req.url==='/consume') {
        const boundary = input?.claim?.boundary;
        const token = boundary === undefined ? config.producer_token : Object.hasOwn(producerTokens,boundary) && producerTokens[boundary];
        must(token && authenticate(req.headers.authorization,token),'unauthorized');
      }
      const result=req.url==='/grant'?witness.grant(input):witness.consume(input);
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(result));
    } catch { res.writeHead(409,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"code":"witness_hold"}'); }
  });
  server.requestTimeout=5000;server.headersTimeout=5000;server.maxConnections=16;
  server.listen(config.port,config.host || '127.0.0.1');
  const stop=()=>server.close(()=>{witness.close();process.exit(0);});process.on('SIGTERM',stop);process.on('SIGINT',stop);
  return {server,witness};
}
if(require.main===module) {
  const config=JSON.parse(fs.readFileSync(process.env.WITNESS_CONFIG_FILE));
  const index=process.argv.indexOf('--renew-policy');
  if(index>=0) {
    // Offline only: the exclusive writer lock requires a fenced/stopped service.
    const witness=new Witness({directory:config.directory,policy:JSON.parse(fs.readFileSync(config.policy_file)),
      approvalKey:fs.readFileSync(config.approval_key_file),signingKey:fs.readFileSync(config.signing_key_file)});
    try{witness.renew(JSON.parse(fs.readFileSync(process.argv[index+1])));}finally{witness.close();}
  } else serve(config);
}
module.exports={Witness,digest,serve};
