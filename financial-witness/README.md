# Chatbot-only witness (not launch approval)

> **Superseded design; retained implementation/audit evidence — 15 November 2026.** The intended pilot no longer requires independent financial signatures or a Financial Witness. Main still contains these gates; preserve journals, receipts and old liabilities. [Current architecture](../docs/current-architecture.md#financial-witness-history-and-replacement) and [Codex follow-up](../docs/architecture-follow-up.md#postgresql-spending-admission) describe the PostgreSQL replacement in Draft PR #95, which is not fully merged or deployed. These procedures are not current pilot setup instructions.

This is the existing financial witness protocol's independent single-writer
implementation, not another application spending ledger. Primary PostgreSQL
retains reservations, quotas, settlement and authorized budget controls. The
witness retains only authorization/fencing evidence and never automatically
releases liability, refunds uncertain calls or retries inference. Activation requires
a separate independently signed authorization and fresh, replay-protected challenge.

Run with Node 22.18+ using `WITNESS_CONFIG_FILE=/private/witness.json node index.cjs`.
The operator uses `--initialize` exactly once for a newly approved epoch/journal.
No journal or policy is generated automatically. No production policy is supplied.

The config specifies `directory`, `policy_file`, `approval_key_file`,
`signing_key_file`, `tls_key_file`, `tls_cert_file`, `app_token`, `producer_token`,
`host` and `port`. Tokens must differ and contain at least 32 characters. The
application receives only the grant token and public verification key. Only the
canonical Chatbot producer receives the consume token; it receives no signing key.

**Required operating boundary:** deploy under a separate OS/service identity and
administration domain, with a private durable volume outside application backup
and restore, independently supplied TLS, restricted network access, and 0600
secret/config files and a 0700 journal directory (equivalent ACLs on Windows).
The ordinary application must have no file, process, deployment, approval-key,
signing-key or backup access. A separate local process with synthetic test keys
demonstrates the protocol, not that production isolation has been installed.

`policy_file` is `{claim,signature}`. A separate financial approver signs the
canonical SHA256 of the claim using Ed25519. The claim pins `v:1`, `kid`, `epoch`,
`campaign_id`, `boundary:general_chat`, approved `profile_id` and `manifest`,
`approval_evidence_digest`, `amount:21101`, `participant_limit:5`,
`participant_ceiling`, `ceiling`, `expires_at`, `credential_sha256`, `transport`,
`bounds_reference` and `provider_controls_reference`. Transport must match
`backend/src/beta/spend/chatbotProfile.js`. The approved existing financial
profile includes the same transport in `chatbot`. Changing ceilings requires a separate review; never reset the journal to reuse
funds. Signed pricing renewal is appended offline while the service is fenced,
preserving epoch, ceilings, liabilities and replay history. Primary budget controls can lower
limits within the witness's independently approved ceilings.

Approval references must point to actual verified bounds and external account
controls, including absence of BYOK, top-ups, fees and late/concurrent billing
exposure. A signature or checkbox cannot establish these facts. The test harness
explicitly signs only synthetic mock-provider controls. It does not authorize
OpenRouter spending. `assertActivation()` verifies fresh independent evidence under database locks;
flags alone cannot satisfy it. See [pilot installation](PILOT_ACTIVATION.md).

`POST /grant` accepts the current reserve/spend protocol and fsyncs signed,
hash-linked journal evidence before replying. Unknown outcomes remain charged
at their full reserved ceiling. `POST /consume`, using the separate producer
token, fsyncs the single-use producer fence before any inference. Consumption
does not advance the application's financial sequence. A lost acknowledgement
fails closed; the producer must never retry paid work. `settle` deliberately
fails closed pending manual producer fencing and a reviewed settlement procedure.

`GET /status` requires the application grant token and returns the epoch, sequence,
ledger head, policy freshness and hold state over TLS. It never appends to the
journal or issues a grant. Use the Admin's `GET /api/admin/beta-spend/readiness`
to compare the independent journal against the paused primary fund and get the
current manifest for each signed pricing profile. The service holds its own
signing private key and receives only the independent approver's public key.

Only one process can open a journal. Stale locks, torn/corrupt journals, sequence
skew and missing state require an operator to fence the old producer and review
the original evidence. Never auto-take over a lock, truncate the journal,
restore witness state with an application backup or copy old permits to a new
epoch. Primary restore-skew tests prove rejection, not protection against an
administrator rolling back both independent systems together.

For the pilot, configure `PRIVATE_BETA_CHATBOT_PILOT_ONLY=true` **only after
separate authorization** alongside the existing opt-in flags. It blocks other
financial boundaries and paid Beta routes; it does not activate participants.
The canonical producer requires an approved OpenRouter key without BYOK. Existing
learner-trial deployments can reuse `CHAT_API_KEY` and reserve
`BETA_CHAT_API_KEY` for an optional override. The legacy invitation pilot
continues to require its separately reviewed external maximum. The producer also
needs `BETA_WITNESS_KEYS_FILE`,
`BETA_WITNESS_CONSUME_URL` (HTTPS `/consume`),
`BETA_WITNESS_PRODUCER_TOKEN` and optional `BETA_WITNESS_CA_FILE`.

The proposed public tariff reserves the provider's entire 131,072-token context
at $0.15/M plus 2,400 output tokens at $0.60/M, rounding each component upward:
19,661 + 1,440 = 21,101 micro-USD. This avoids relying on an estimated tokenizer
ratio: the provider's context ceiling is included in liability even though the
client context is further limited to 8,192 UTF-8 JSON bytes. Fifteen requests
reserve $0.316515; rounding upward to cents gives $0.32/student and $1.60/five.
Published route metadata is checked before each dispatch; routing also specifies
the same maximum prices, Groq only, required parameter support and no fallback.
Embeddings, shared retrieval, tools and plugins are absent from the Beta path.
The $48.40 difference is headroom, **not proof of a $50 external billing ceiling**.
