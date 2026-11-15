# Independent Beta spend witness — version 1, not installed

> **Superseded financial design; preserve for audit.** The intended pilot uses existing infrastructure/credentials and no independent financial signatures or Financial Witness. Main implementation still contains Witness checks. [Current architecture](../current-architecture.md#financial-witness-history-and-replacement) records the incomplete PostgreSQL replacement in Draft PR #95; this contract is not the current deployment requirement.

The primary PostgreSQL ledger cannot establish that a restored copy contains all
previous external spending. A second table, a restored authority UUID, a cached
balance, Redis with the same rollback domain, or an expiring lock is insufficient.
Phase 7B therefore implements a client for an **independent, durable witness**.
No witness service, account, key, production tariff, billing limit or deployment
is created by this PR. Its implementation and operational certification remain
launch dependencies. Real activation is unconditionally held in `spend.assertActivation`.

## Required server semantics

The separately reviewed witness must keep an append-only lifetime journal outside
the primary/learning restore domains. It must authenticate its caller, verify a
registered pilot epoch, authorize immutable pricing/producer/account contracts,
serialize the **whole pilot**, and retain reservations indefinitely. It must not
reset on a date, a campaign change, key rotation, application retry or restore.

One pilot fund covers both the first five and the additional fifteen participants,
all campaigns, providers, in-flight work and permanently uncertain outcomes.
Admission must check the primary requested ceiling (never over 50,000,000
micro-USD), independently maintained participant/provider/feature allocations,
and the reviewed five- or twenty-person cohort. Its pricing registry must verify
the exact profile digest, deployed producer revision, configuration/credential
bindings, maxima and provider-side enforcement. A submitted profile or signature
from the gateway is not self-certification of a real billing cap.

For each authenticated `reserve`, atomically compare `sequence`/`previous_head`,
reject an already granted reservation/target, retain its maximum liability, and
advance the journal once. A duplicate is **never** another dispatch permission.
For each `spend` child, require the existing parent grant, compare the same global
head, reject its canonical call key/ID if previously granted, and advance once.
HTTP work has one `dispatch` key; Oral keys bind the action key/input/kind/call
index; Study keys bind the original job's inference sequence. Retain independent
per-session meter totals and Study admission limits inside the parent envelope.
The child's amount delegates the parent's existing hold; it does not reserve or
charge that amount a second time. Unknown child outcomes cannot be reissued.
For `settle`, require independently verified final aggregate billing and the
immutable producer-fencing evidence; account for late charges, every covered
provider and all adjustments. Do not infer no work from an absent result or a
zero current dashboard reading. A settlement may reveal an overrun; record it
and stop rather than enforcing a fictitious invoice ceiling.

The witness must reconcile a primary rollback without silently rewinding itself,
reissuing grants, or releasing money. A restore rehearsal must cover witness
ahead/behind, lost acknowledgements, partial primary/learning restores, retained
remote jobs and provider billing delays. Its independent journal and the provider
records are required for the protected 7A/7B operator process. No automatic
repair, TTL refund, HTTP retry or paid work is permitted.

## Wire contract

The backend sends one HTTPS POST to the fixed configured
`BETA_SPEND_WITNESS_URL`; redirects and automatic retries are disabled. The
bearer token is server-only, at least 32 characters. Timeout is five seconds;
responses are limited to 32 KiB. No prompt, answer, audio or provider key is sent.

A reserve request contains `v:1`, `command:"reserve"`, pilot `epoch`, current
`sequence` and `previous_head`, financial `reservation_id`, canonical target
kind/ID, participant/campaign IDs, boundary, `profile_id`, manifest, complete
pricing envelope, approval-evidence digest, maximum `amount`, pilot ceiling,
participant ceiling and cohort limit. Amounts are integer micro-USD, not tokens,
credits or floating-point dollars. Profile components express maximum units and
an explicitly documented rational micro-USD tariff; each term is rounded upward.
Zero requires verified zero-priced bounds; no free-tier availability is assumed.

A settlement request contains the same epoch/head/sequence, reservation ID,
`command:"settle"`, final aggregate amount and signed-evidence digest. It is sent
only while the fund/campaigns and paid switches are closed, the original outcome
is terminal, relevant 7A holds are resolved and producers are fenced. Oral
sessions must have ended; their actions must be done/terminal. A final assertion
must not undercut previously observed costs.

A `spend` request binds the parent reservation/profile, original target, canonical
`call_id`, `call_key`, `call_kind` and delegated `amount`. Study additionally binds
sequence, purpose and worker token. The witness must enforce the parent maxima,
child idempotency and producer contract even if primary/learning counters were
restored. Zero-amount HTTP/Study children are permits against their already held
aggregate job envelope, not a claim that the work is free.

The response is `{claim,signature}`. Claims contain:

- `v:1`, `kid`, matching command/epoch/reservation ID/amount;
- `request_digest`: SHA-256 of recursively key-sorted UTF-8 JSON request;
- exactly the next `sequence`, matching `previous_head`, a 64-hex new `head`;
- `created:true`, and a short `expires_at` (at most 60 seconds in the future);
- for reserves, matching `profile_id`, `bounds_verified:true` and
  `provider_controls_verified:true`.
- for spend children, matching `call_id`, `call_key` and `call_kind`.

The Ed25519 signature covers the **UTF-8 64-character SHA-256 hex fingerprint
of the canonical claim**, not decoded hash bytes. Public keys are pinned in
`BETA_SPEND_WITNESS_KEYS_FILE` as `kid: PEM_PUBLIC_KEY`; private keys never belong
in EduFusion. A signed claim authenticates the witness's statement, not the
truth of an unsupported external pricing or fencing assertion. Certification
must independently establish its semantics and account bindings.

## Primary ordering and failure handling

1. Validate ownership, trial, source, quota state and signed current profile.
2. Commit the primary financial reservation before any witness request. All
   reservations count at full liability against the same locked fund.
3. With the primary fund lock, obtain/verify one witness grant; atomically record
   its receipt/head with the operation's quota dispatch (or Study worker claim).
4. Only the successful dispatch winner can request the one HTTP `spend` child
   and cross the existing provider permit. Every Oral transport and every Study
   inference also needs a distinct signed child before paid work/IPC acknowledgement.
   Recheck kill switches, pricing, source/worker leases and session bounds there.
   A parent grant alone cannot authorize restored local counters. Remote worker enforcement and
   external caps must be independently certified; the client protocol does not
   magically add them to current providers.
5. Quota commit, cached results, provider failures and timeout do not free money.
   Lost witness/COMMIT replies leave a reserved liability or a durable dispatched
   receipt. A stale witness head fails closed. Archives remain readable.
6. Final financial settlement uses the same command/fund lock order and an
   independently witnessed adjustment before one atomic primary audit/receipt.
   Duplicate Admin commands recover their immutable response; changed input
   conflicts. A lost adjustment reply cannot authorize another adjustment or AI
   request. Preserve the hold and use operator reconciliation.

Do not install a synthetic witness, bypass flag, unsigned callback, refundable
timeout, or same-database substitute in production. Test witnesses and their
explicit journal resets exist only in disposable automated fixtures.
