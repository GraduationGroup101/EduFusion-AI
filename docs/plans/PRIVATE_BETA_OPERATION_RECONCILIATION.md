# Beta operation reconciliation before launch

This is an operational contract, not authorization to run production commands.
Phase 3A-7A now supplies a default-off Admin reconciliation API, immutable signed
evidence/audit, recovery adapters, retained Study fencing/outbox and monitor-only
alerts. Follow PRIVATE_BETA_PHASE_3A_7A_REVIEW.md for the current protected workflow,
evidence requirements and exact limitations. No scheduler, production role/key
installation or external delivery is enabled. All launch gates stay off.

Current 7A policy deliberately refuses refunds after dispatch: the existing
provider APIs cannot prove operation-specific no-work. Only fenced, never-sent
reservations with consistent journals can be released through the new workflow.
The broader post-dispatch transition described below remains a proposed contract
for future independently verified provider journals, not exposed authority.

## Current automatic behavior

The primary operation UUID fences gateway dispatch. It is also the canonical
Chatbot X-Request-ID for correlation, not a provider idempotency guarantee.
Reservation precedes inference/embedding/indexing; only a changed dispatch
transition permits the target POST. Target POSTs are never retried here.

Configuration, signing or individual-grant failure before the target starts is
confirmed no work for that operation. Its immutable error receipt and credit
release commit together. Repeating its key returns the same error and never
starts work; a later deliberate request uses a new key after the fault is fixed.
Provisioning may have created an empty workspace but cannot index a document.

Once target contact starts, a network error, timeout, status code, missing
history turn, failed indexing publication or malformed result is uncertain.
Even 403, 409, 429 and 503 are held: the service can revoke a source after
embedding/generation, and a mapped status does not prove no paid work. A known
provider rejection may be refunded only when separately verified as no work.

Unknown operations remain dispatched/reconciling with their units reserved.
The same key returns 202 and its operation ID. A new key cannot escape the held
unit or the lifetime cap. No lease expiry, retry timer, process restart, document
deletion, trial expiry or account login refunds it. Lost settlement replies are
recovered by reading the atomic terminal receipt rather than repeating a POST.

## Required review queue and evidence

Before launch, implement and rehearse an authenticated operator queue for every
reserved/dispatched/reconciling operation older than the maximum adapter
execution budget plus a reviewed grace period. Time is an alert threshold,
never evidence for a refund. Inventory orphan provider documents/vectors and
unpublished outputs as well as primary operations. Queue age, held units and
unresolved participant cases need monitoring, an assigned owner and escalation.

Each decision must preserve the operation/participant/feature/key fingerprint,
provider correlation, old status, verified provider outcome, reviewer identity,
timestamp, reason and evidence reference in an immutable audit. Sensitive
prompts, documents, keys and raw provider bodies must not be copied to logs.
The receipt's bounded internal context retains the case reference. The new
operator audit stores actor, command identity, before/after versions and balances,
signed evidence/fencing digests, reason and immutable decision response. Runtime
cannot author those records. Actual evidence packets need protected retention.

Do not infer completion from a similar question, matching document title, vector
existence alone or an empty history. The current service returns generated
document IDs and has no durable operation-ID lookup. History is bounded and
may be deleted; neither is sufficient proof to release an ambiguous request.
A durable provider operation journal/lookup or an approved fail-closed operator
resolution process must be reviewed and tested before real enrollment.

## Safe decision procedure

1. Close the affected adapter gate and pause the campaign. Preserve receipts,
   key bindings and balances. Quiesce/fence all processes that might still own
   the dispatch, and establish whether a remote worker can still publish. A
   primary row lock alone cannot stop a suspended old process from making its
   already-authorized POST. Gateway timeouts cannot stop remote inference.
2. Gather authoritative operation-specific evidence from the provider journal,
   publication state and authorized service owner. Escalate unknown outcomes;
   never call generation or embedding to discover whether it already happened.
3. Apply exactly one reviewed ledger transition under the participant lock,
   atomically with its terminal receipt and evidence reference. A lost database
   acknowledgement is resolved by reading back the receipt. An identical
   transition is idempotent; changed terminal content conflicts.
4. Read back balances, event and receipt; verify artifact ownership and live
   source authorization. Do not reopen flags while orphan work or unresolved
   uncertainty could grant a duplicate inference/indexing operation.

| Verified outcome | Resolution |
| --- | --- |
| Reserved and never dispatched, all producers fenced | cancel; a later logical request needs a fresh key |
| Dispatched/reconciling; affirmative proof target work never ran and cannot later publish | releaseConfirmedFailure with a sanitized 4xx/5xx immutable receipt; unit refunded once, original key stays terminal |
| Valid successful result recovered by operation identity | commit result and debit atomically; attach canonical recovery context; recheck source/owner access on every response |
| Completed paid work with permanently invalid/unrecoverable output, producer fenced and evidence reviewed | commit a sanitized terminal 502 beta_result_unavailable receipt with retryable=false and opaque evidence reference; consume the held unit once, expose no invalid text, never rerun the original key |
| Source deleted/revoked after successful work | retain the committed debit; deny receipt delivery; never restore ingestion credit through delete/re-add |
| Outcome cannot be established or producer cannot be fenced | retain reservation, quarantine/escalate the operation; do not invent a success, release or redispatch |

The invalid-output terminal path is exercised using synthetic operator evidence
in automated tests. Runtime clients cannot request reconciliation transitions.
It prevents an endlessly pending UI while retaining the original paid-work
fence. Any goodwill replacement allowance requires a separately authorized,
audited product decision; it must never overwrite the original operation or
silently retry it. A paid-but-invalid provider answer is not a confirmed
no-work failure. The compensation policy must be approved before launch.

## Response access and acceptance rehearsal

Chat answer receipts bind the exact service history turn, including transitive
source provenance, mode and creation time. Each replay re-reads the service's
safe history. Document receipts re-read the document under the current canonical
identity. Deleted/cleared/evicted history, source revocation or provider outage
can make an otherwise committed answer unavailable. Return a safe denial or
service failure, not the stored answer. Receipt reads do no embedding or AI.
The static no-source response contains application-owned text only.

Rehearse crashes before/after dispatch, target acceptance, remote publication,
receipt insertion and COMMIT acknowledgement. Include permanently invalid
output, a late publisher, duplicate operator commands, changed evidence,
provider outages, trial expiry and source deletion during generation/replay.
Demonstrate that a reviewer can either recover a result or quarantine/settle it
without a second paid call or duplicate charge. Reliable provider operation
lookup, worker fencing, protected operator tooling, audit/monitoring and this
rehearsal are prerequisites for lifting the activation and AI launch gates.

## Lecture Study's two-database contract

Study additionally owns primary `beta_study_work` and the independent learning
inference/publication journals. Follow PRIVATE_BETA_PHASE_3A_5_REVIEW.md. A
generic ledger-only operator transition is insufficient: settlement must update
the primary Study receipt/state in the same transaction as the ledger. A reviewed
paid-invalid resolution uses a sanitized terminal failure receipt and retains its
consumed unit, immutable key and both execution fences. Preparation has no new
quota debit; resolving it must not refund the already-consumed Scribe source or
authorize another independent lecture.

Only an expired job with no inference evidence can be reclaimed automatically.
Per-call admission commits markers in both databases before acknowledging Python.
A staged valid result can be reconciled after a lost acknowledgement without
inference. A missing result after possible inference, contradictory restored
journals, or permanently invalid output stays quarantined until producer fencing
and evidence review. There is no browser reset, paid retry or TTL refund. Do not
erase either journal to repair the other or resume workers after a skewed restore
without the approved rehearsal. Protected operator tooling, evidence handling,
monitoring and compensation decisions remain launch blockers.

## Oral Exam's retained session and provider liabilities

Follow PRIVATE_BETA_PHASE_3A_6_REVIEW.md. Start commits the one session unit and
native ten-minute deadline atomically. All later actions/calls refer to that same
session. Do not use a generic ledger refund to reset a binding, timer, speech
budget, price profile, operation key or spent unit.

`beta_oral_calls` records intent/liability before each model, TTS or STT transport.
Its done state alone is not evidence of validated output. An action's done result
can recover a confirmed decision/audio/transcript; a lost feedback acknowledgement
can read the native report. A disconnected/expired stream, malformed result,
missing action result or lost remote acknowledgement retains its full cost hold.
No timeout automatically grants another stream, provider attempt or session.

Before resolution, close the spend/campaign gates and fence local processes and
remote speech streams. Obtain operation-specific, sanitized billing/publication
evidence without executing inference. Permanently paid-invalid/lost output can
be recorded as a terminal action with constrained error code and opaque evidence
reference only by a separately authorized operator. Runtime cannot update that
evidence field; synthetic tests cover terminal refusal and retained cost/session.
Unknown work that cannot be fenced stays quarantined. Protected tooling, provider
operation lookup/termination guarantees, alerts, retention and compensation policy
are still launch blockers. No real operator action is performed by this PR.
