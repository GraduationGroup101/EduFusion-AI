# Approval-order rollout proposal — UNAPPROVED

> **Historical readiness review at the recorded revisions.** Preserve its findings and NO-GO evidence; it does not establish today's deployment state. [Current architecture](../current-architecture.md) supersedes the old Witness/local-model requirements with the owner's hosted-API/PostgreSQL replacement decision, while explicitly retaining the incomplete/unmerged status. This update grants no launch approval.

**Do not execute this proposal from this review.** No merge, staging/production
migration, deployment, billing setting, participant activation, feedback processing
or launch flag is authorized. All changes below require their own review. No date
or approval is implied. The unconditional financial activation hold stays intact.

## Minimal independent remediation slices

| Priority / owner role | Separate bounded change | Required acceptance evidence |
| --- | --- | --- |
| P0 / frontend | Fix S-01 shared Beta client session-revision capture and stale response/error side effects, including Oral controls. Preserve durable account keys. | Real AuthContext delayed 401 A→B, A→B→A, rapid cross-tab switches, old Oral response and journal safety tests; legacy auth regression. |
| P0 / provider | Fix S-05 canonical transition UI test navigation-readiness race only. | Same assertions retained, focused and full provider CI green at exact head; no skipped/flaky-test quarantine. No paid requests. |
| P0 / privacy + product + backend | Approve a new bilingual notice/consent scope and implement explicit versioned processing eligibility. | Mixed v1/new consent, declined/revoked/expired/withdrawn cases, SQL/API suppression and stale browser tests. Legacy v1 never silently eligible. Legal/policy review recorded. |
| P0 / platform + database security | Review restricted logins/grants and migration package/controller proposal, separate from feature code. | Disposable three-database migration replay, exact digests, default-grant pollution, runtime/owner/operator separation, old-image compatibility and rollback tests. Learning runtime tested without owner grants. |
| P0 / finance + provider owners | Certify actual tariff envelopes and externally enforceable controls for every producer/charge; isolate Beta keys. | Restricted account-specific read-back, price/model/retry/throughput maxima, in-flight/late-charge bounds, all twenty allowances costed, no impact on legacy scope. No paid probe without separate authorization. |
| P0 / security + platform | Implement/review independent financial witness service and custody. | Lifetime append-only journal outside restore domains, registered producer profiles, reserve/spend/settle idempotency, no duplicate grants, outage/lost ACK/rollback/rotation drills, independent reviewer certification. |
| P0 / privacy operations | Install/review independent audit anchor and deletion replay mechanism, retention scheduling and bounded backup tail. | Content-free anchored evidence, least-privilege scheduler, redaction-backlog alarms, witness/audit custody separation and disposable restore/deletion replay with crashes. |
| P1 / recovery owners | Provider-specific terminal/invalid/unknown outcome runbooks and evidence adapters where possible. | Verified read-only lookup, actual producer fencing, immutable evidence, CAS, permanent uncertainty treatment, no unsupported refunds or financial releases. Explicit manual compensation authority. |
| P1 / QA + accessibility | Ephemeral mocked full-wire harness and independent bilingual/device acceptance. | Browser→API→separate Study worker/DB→mock provider flows, invite/OAuth mocks, WS deadlines, all expiry/failure/budget cases, screen-reader/zoom/mobile and account switching. No real service credentials. |
| P1 / operations | Rehearse canonical anonymous work transition and multi-replica incident shutdown. | Queued work held, processing stages fenced, old results readable, stale workers/old binaries cannot dispatch, no secret bypass, rollback keeps policy safe. |
| Final / independent reviewers | Repeat readiness review after evidence above. | Updated exact dependency graph, immutable run IDs, open findings disposition and separate five-person GO decision. Hold removal is a distinct explicitly reviewed action, never an automated consequence of green CI. |

These are proposed ownership roles, not assigned people or authorization to start
the next slices. The present PR implements none of the remediation.

## Infrastructure and credentials required

| Resource | Boundary / required evidence | Current state |
| --- | --- | --- |
| Primary database | Migration owner separate from ordinary runtime; approved package; restricted Admin/maintenance/operator/monitor capability logins; verified TLS; no feedback table grants to runtime. | SQL/tests exist; operational provisioning unverified. |
| Learning Database | Separate worker credentials and minimum table/column/function privileges; primary authority binding, dual journal monitoring and controlled backup/recovery. | Additive 005/006 exist; owner-based tests do not prove deployed role configuration. |
| LectureScribe database + artifacts | Approved provider SQL, fenced API/workers, persistent artifact backup, canonical-only new paid public work, old-result access. | Provider Draft stack; fresh UI acceptance fails. |
| Financial witness | Independent lifetime durable journal; authenticated endpoint; pinned signing public keys; separate private-key custody; reviewed pricing/producer registry and restore policy. | Contract/client/test fixture only. |
| Audit/deletion anchor | Independent append-only retention and access policy; bounded content-free records; verification and deletion replay. | Not installed/rehearsed. |
| Provider credentials | Beta-only constrained keys/accounts, no frontend secrets, exact provider scopes and enforceable controls/read-back; revocation and rotation. | No actual account controls verified. |
| Scheduler/alerts | Dedicated maintenance/monitor identities; heartbeat SLA; alert recipients and incident owner; dry-run review before any apply approval. | Scripts and alert records exist; certified operation absent. |
| OAuth/mail | Approved callback/redirect/DNS/delivery configuration, encrypted outbox key custody, consent text and token redaction. | Mocks only; no messages or real exchanges in review. |
| Backups | Approved restricted deletion tail, encrypted storage/custody, restore authority and content deletion replay before reads reopen. | Documented intent; no operational rehearsal evidence. |

The existing scheduled database-maintenance workflow is not proof of the dedicated
Beta retention/anchor process. Do not point the ordinary runtime or generic cleanup
at privileged retention functions to fill this gap.

## Proposed approval and rollout order

1. **Resolve policy and evidence gaps with launch closed.** Review consent,
   financial account isolation, actual provider controls, incident authority and
   data-retention/backup policy. Obtain scoped consent implementation approval.
   If a strict total bound cannot be established, retain NO-GO and document the
   exact residual exposure for a separate explicit financial decision.
2. **Review merge graph without promotion.** Oldest-to-newest EduFusion and
   independent provider order is in DEPENDENCIES.md. Pin code and SQL digests;
   re-review each retargeted/squashed child diff. No branch merge itself approves
   migration or activates a campaign.
3. **Certify schema/role package in disposable environments.** Rehearse baseline
   and upgrade histories, restricted grants, idempotence, previous-image behavior,
   new-image readiness, worker drain and additive rollback strategy. Approve the
   protected controller allowlist/package in a separate review. Never bypass its
   refusal because feature flags are off.
4. **Seek explicit staging authorization later.** Keep all collection, AI,
   application/mail and activation flags off; stop paid producers. Retain the
   serving compatible image while approved schema/roles are installed. Primary
   022–033, Learning 005–006 and provider 001 belong to different authorities.
   Verify all three histories/grants before promoting their consumers. Run only
   mocked/synthetic acceptance unless separately authorized otherwise.
5. **Rehearse failure and restoration before production approval.** Restore primary,
   Learning and provider stores at deliberately skewed points, with independent
   financial/audit anchors retained. Reapply deletion and expiry, reconcile remote
   jobs and old worker tokens, verify no money/credit/consent resets, then test read
   ownership. Keep all paid work closed during replay. Never repair by dropping a
   ledger, zeroing a counter or deleting the secondary fence.
6. **Prepare a separate production change request.** Include exact image/SQL/key
   revisions, restricted credential evidence, rollback plan, alerts/runbooks and
   legacy compatibility. Require explicit deployment and migration approval;
   default-off is a safety condition, not such approval.
7. **Only after a new readiness decision, seek five-person pilot authorization.**
   Require consent, financial guarantee/exposure disposition, witness certification,
   provider ingress/cutover and operator ownership. Removing the unconditional
   activation hold must be an independently reviewed change, not part of this audit.
   Enable nothing automatically from test results or Admin triage actions.
8. **Checkpoint five before fifteen more.** Review final/uncertain external costs,
   internal liabilities, safety incidents, participant consent/withdrawal and
   recovery. Explicit signed expansion review must authorize twenty; the same
   lifetime $50 fund is not reset or replenished by a new campaign or restored DB.

## Shutdown and rollback principles

Kill new admission and paid continuations; preserve authenticated read access to
available owned results. Drain/fence producers before operator decisions. Stop
feedback collection and Admin processing when consent, retention or audit health
is unresolved. Roll application code back only to an image tested against the
additive schema; retain ledgers, durable receipts, audit/deletion events and
provider result access. A provider process can already have spent money when an
API call fails. Do not automatically refund, restart work or lower a fund total.

## Required next review decision

Reviewers should accept or revise this audit's findings and split the proposed
remediations. The only recommendation made now is **NO-GO**. This is not the final
Beta launch and does not authorize implementing the above follow-ups in this slice.
