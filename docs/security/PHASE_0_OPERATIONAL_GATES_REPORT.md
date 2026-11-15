# Phase 0 operational gates — 2026-10-09

> **Dated evidence — retained for audit.** Host choices, migration inventories, readiness verdicts and observations below apply to the named revision/date, not automatically to current Staging. See [current architecture](../current-architecture.md) for the OVH/API deployment decision, subsequent evidence and incomplete pilot work. Historical values are preserved.

> Repository follow-up: [current Quiz/Lecture fixes, validation and publishing gates](PHASE_0_REPOSITORY_GATES_FOLLOWUP.md). That report supersedes repository-local findings below; this document retains the earlier dated operational evidence. Backup/restore remains **UNVERIFIED — requires authorized PostgreSQL access before production merge/deployment**.

**Verdict: Phase 0 is incomplete; Phase 2 is not safe to begin. The five draft PRs are not yet approved for coordinated production release.** Available Actions CI is green, the cross-repository service contracts passed isolated probes, and live read-only integrity evidence was refreshed. Actual backup/restore, continuity approval, automation control and remaining provider release gates are still open.

No PR was merged; nothing was deployed; no live settings, credentials, DNS or database data were changed. No migrations, provider commits, Phase 2 changes or model changes were made in this follow-up. Only documentation, sanitized evidence and synthetic diagnostic scripts were added to EduFusion's existing review branch. The approved review-branch-only Vercel exclusions remain in all three possible configuration roots; main/other branches are unaffected. This report supersedes the earlier implementation report's pending operational-check status, while retaining its historical validation evidence.

Evidence timestamps are UTC on October 8; the user's Asia/Hebron calendar date is October 9. Each SQL result has its own capture time. This is a point-in-time audit, not a continuous monitoring guarantee.

## 1. Final available CI and review revisions

| Draft PR | Audited source head | Remote CI/check status | Qualification |
|---|---|---|---|
| [EduFusion #38](https://github.com/GraduationGroup101/EduFusion-AI/pull/38) | `3179ffe725aa33ccb95d51563d5c3db11068c522` | **PASS** — `verify` | [Run 37845558615](https://github.com/GraduationGroup101/EduFusion-AI/actions/runs/37845558615); completed 21:19:03Z |
| [EduPredict #5](https://github.com/nezarYousef/EduPredict/pull/5) | `8dcb44db04d4a734905eace59d1f8acea686cc6c` | **PASS** — Python 3.11.9 tests/equivalence | [Run 37845042647](https://github.com/nezarYousef/EduPredict/actions/runs/37845042647); completed 21:13:08Z |
| [Quiz Generator #1](https://github.com/GraduationGroup101/question-generator-ai/pull/1) | `f72f29a58a3d53ded14970edada963e52df6f3d6` | **NO CI AVAILABLE** | Empty check rollup and workflow catalog; local tests are not remote CI |
| [LectureScribe #49](https://github.com/GraduationGroup101/LectureScribe-AI/pull/49) | `f50ee8cc4919313d372aa2b2244eaf5646a7d2e6` | **NO CI AVAILABLE** | Empty test checks; dependency-graph integration is not a test workflow; local full-suite failures remain |
| [Chatbot #10](https://github.com/BasemDaqarem/Final-Iug-Chat-Bot/pull/10) | `658574ec0795cbb695f2ec0c03b3b58cb793a515` | Actions **PASS**; hosting check **BLOCKED** | [PR run 37845162401](https://github.com/BasemDaqarem/Final-Iug-Chat-Bot/actions/runs/37845162401) and push run 37845138862: tests + production-smoke pass. Vercel records FAILURE with “Deployment was blocked” |

All five are OPEN/DRAFT and were reported MERGEABLE; this means Git compatibility, not release approval. No Phase 0/1 Actions regression was found requiring code edits. The table pins the functional heads assessed; the later documentation-only EduFusion commit must also pass its normal CI before approval. [Machine-readable checks](operational-gates/2026-10-09/pr-checks.json).

Previous complete repository validation: EduFusion 279 backend + 171 frontend + 15 Python tests, lint/build and production dependency audits passed; EduPredict 149 tests plus 120 exact parity cases passed; Quiz 5 passed; Lecture 60 targeted tests plus 3 subtests passed, full suite 467 passed / 3 failed / 9 skipped / 155 subtests; Chatbot 762 passed / 2 skipped plus 54 golden contracts. These results remain historical evidence from the implementation task. Fresh follow-up tests used actual gateway header helpers and provider routers, and re-examined Lecture's failures; no production AI or database writes were invoked.

## 2. Backup status

**UNVERIFIED: no native database backup was produced.** The confirmed Render workspace supports read-only SQL but not `pg_dump`. There is no authorized local service/passfile/configuration, and the user explicitly instructed us to document the procedure instead of acquiring credentials or constructing URLs. Native PostgreSQL backup/restore and encryption tooling are not currently available in this workspace PATH.

Read-only catalog capture confirms PostgreSQL **18.6**, UTF-8 / libc `en_US.UTF8`, database size **28,915,391 bytes**, 24 public tables, one view, eight sequences and 49 valid/ready indexes. There are 23 PK, 21 FK, 22 CHECK, 9 UNIQUE and 115 NOT NULL constraints; all are validated. No user functions/triggers, large objects, foreign servers, subscriptions or enabled RLS were found; extension `plpgsql` is present. `demo_enrollments` lacks a PK and is preserved. The app owner has CREATEDB/CREATEROLE; least-privilege separation remains future work.

Fresh counts/digests covered **119,517 rows**. All 21 FK queries and 22 check-violation queries returned zero; assessed academic invariants returned zero violations. A later SELECT-only sequence check confirmed all eight ascending owned sequences have a next candidate above their current maximum ID, without advancing/resetting them. **Two historical scenario applications remain.** These checks do not certify legitimacy of historical academic edits or completeness of unrelated stores.

The exact future procedure is [PostgreSQL 18 backup/restore runbook](POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md): full custom-format dump; same exported snapshot for data/schema manifests; password-free role export; separate database/default grants; encryption and independent off-server storage; download/decrypt/checksum test; and isolated restore acceptance. A successful SQL inspection is not a backup.

## 3. Restore rehearsal status

**UNVERIFIED: no production-derived archive was restored.** No synthetic empty-database exercise is presented as production recovery. Source counts/hash/FK were captured within one query snapshot; catalog, check constraints and sequence state were separate transactions. The committed files are inspection evidence, not a frozen backup manifest.

Later acceptance requires fresh source/target table-set and count/hash equality using the dump's exported snapshot, full schema/default/nullability/owner/grant comparison, FK/check/index/view/sequence verification, migration-ledger equality, academic invariants and isolated feature smoke. Sequences are not MVCC and must match the archive's SEQUENCE SET values, not a later live read or row counts. The 13 ledger filenames match existing migration filenames, but original applied SQL checksums are **UNVERIFIED** because the ledger has no content hashes. Fresh migrations alone do not reproduce the authoritative academic schema.

## 4. Expiry and continuity decision

Current Render database `dpg-datc2n6k1f9s73fmi6c0-a` is available, free, PostgreSQL 18, without HA/read replicas/pooler. Exact expiry is **2026-10-28T19:34:52.070797Z**, or **2026-10-28 21:34:52 Asia/Hebron**. It currently allows all IPv4 sources. No change was made. One observed connection against a 100-connection limit is not a capacity test. [Sanitized infrastructure evidence](operational-gates/2026-10-09/render-infrastructure.json).

The owner must resolve continuity **before that timestamp, with safety margin for backup and rehearsal**. Safest bridge if Dokploy is not ready is a separately authorized extension of the existing Render instance; this retains the current authoritative data while the selected target is prepared. Alternatively authorize a fully rehearsed Dokploy cutover before expiry. If neither is approved, export verified encrypted off-server backups before expiry and explicitly accept outage; this protects recovery, not availability. No upgrade, purchase, export or migration was performed.

Render documents 30-day free database expiry, loss of access at expiry and a subsequent 14-day upgrade grace period before deletion; free databases lack managed backups. The grace period is not a continuity strategy or an independently verified deletion timestamp for this instance. [Render free PostgreSQL](https://render.com/docs/free), [Render backups](https://render.com/docs/postgresql-backups).

The final primary is **PostgreSQL 18 inside Dokploy on the same VPS**, private only, with persistent volume, separate controlled migrations, runtime/migrator separation where practical, pooling/disk/DB monitoring and encrypted off-server backups. [Architecture decision](POSTGRESQL_TARGET_DECISION.md). The full approved plan's former external-managed-primary selection was updated; current provider-store facts were retained.

## 5. Auto-deployment risks by repository

| Repository | Confirmed integration/trigger | Preview/review-branch evidence | Required control before future merge |
|---|---|---|---|
| EduFusion | Render frontend `srv-d998dagk1i2s73dqt2jg`: main commit auto-deploy **ON**. Render backend `srv-d998b91o3t8c73f1mtr0`: **OFF**. Two accessible Vercel projects are frontend/backend | Both Render previews OFF. All three repo Vercel configs exclude only `codex/phase-0-1-security-foundation`; other branches default enabled. Vercel live Git/root/ignored-build settings are not exposed by available metadata | Owner must control Render frontend main deploy and every Vercel main trigger; confirm effective project roots and exclusions. Keep migrations out of accidental startup deployment; Render backend currently starts with `npm run migrate && npm start` |
| EduPredict | Render `srv-d8fdf6mk1jcs73e3e69g`: main commit auto-deploy **ON**, root `deliverable` | Render previews OFF; tracked branch main. Other integrations UNVERIFIED | Disable/control main commit deployment under separate authorization before merge; prepare coordinated key/gateway rollout |
| Quiz | No Render service in the confirmed workspace; no CI/workflows or classic hooks visible | Other Render/Vercel workspaces/GitHub App integrations and branch triggers **UNVERIFIED** | Owner inventory and positive control of every hosting integration before push/merge; absence from one workspace is not proof of no deployment |
| LectureScribe | No matching service in the confirmed workspace; no test workflow | Other hosting/workspaces/previews/GitHub Apps **UNVERIFIED** | Same owner control; preserve existing callback/job state and key compatibility |
| Chatbot | Vercel GitHub integration attempted preview for this exact head; deployment ID 6946906952 records failure “Deployment was blocked” | Actions pass. Chatbot team API access returned 403; CLI returned “specified scope does not exist.” No successful preview was evidenced. Main/branch/root/ignored-build settings **UNVERIFIED** | Team owner must verify and control production + preview triggers. Do not authorize/retry the blocked preview as a check fix; permissions changes can enable an unintended deployment |

Classic hook listings were empty where readable (main, predict, quiz, lecture); Chatbot hooks API returned 404. GitHub Apps do not have to appear as classic webhooks. Accessible Vercel frontend/backend production records remained READY from Oct 4; those records do not establish current branch policies. No live policies were edited.

Main CI tests PRs/pushes to main; scheduled Database maintenance (02:30 UTC) and Render keepalive (10-minute schedule) are independently opt-in/dispatch workflows. Lecture sync is a separate writer opt-in in keepalive. They were not dispatched; live enablement is UNVERIFIED. Chatbot's historical catalog entry “Render semantic smoke” has no readable default-ref workflow file, so its current runnable definition is UNVERIFIED. Enumerate schedules, GitHub App installations, deploy hooks and preview credential scopes with each owner before a controlled release.

## 6. Server-only key configuration matrix

Use independent random service secrets from secure custody; do not reuse browser JWTs, admin tokens or provider API credentials. **No live value was read, set or rotated.**

| Main server variable | Provider requiring the same value | Header/actor boundary | Rotation contract |
|---|---|---|---|
| `EDUPREDICT_SERVICE_KEY` | EduPredict API: `EDUPREDICT_SERVICE_KEY` | `X-Service-Key`, then trusted `X-EduFusion-Role` and `X-EduFusion-Student-Id`; actor taken from main's authenticated user | Single key: pause/drain affected requests and coordinate both sides; no overlapping-key capability exists |
| `QUESTION_GENERATOR_SERVICE_KEY` | Quiz API: `QUESTION_GENERATOR_SERVICE_KEY` | `X-Service-Key`; no browser actor becomes trusted | Single key; maintenance rotation |
| `CHATBOT_SERVICE_KEY` | Chatbot API: `CHATBOT_SERVICE_KEY` | `X-Service-Key` on `/api/chat/gateway`; still a public-knowledge guest principal | Single key; maintenance rotation |
| `LECTURESCRIBE_GATEWAY_KEY` | Lecture API: comma-separated `GATEWAY_KEYS` containing that value | `X-Gateway-Key` + opaque `X-Gateway-User`; provider checks key before ownership context | Provider supports trimmed old/new overlap, but main callback verifier accepts only its current key; do not rotate with old jobs/callbacks outstanding |

Main requires at least 32 characters for these service keys; the first three providers enforce the corresponding minimum. Lecture's existing provider key list accepts nonempty legacy keys; the gateway's 32-character minimum must be enforced operationally. Use matching, whitespace-free values. Worker/sync callers needing lecture data must receive only their required gateway credentials and matching pseudonymous owner scope.

Fresh actual-header-helper/real-router probes returned 401 for missing/wrong/forged identity without service authentication and 503 for absent configured keys. EduPredict foreign student access returned 403. Authentication rejection happened before mocked model/pipeline work. Public health remains public by design; keys do not turn arbitrary browser requests into trusted actors.

Built frontend assets were scanned for the four service-variable names and service/gateway header names; none occurred. Service-helper imports remain backend-only. This proves the inspected build boundary, **not** the absence of secrets in uninspectable live frontend environment values. Never put keys in `VITE_*`, frontend responses, error messages or client fetches.

Lecture rotation deserves special care: submitted jobs retain the original gateway-key fingerprint; callbacks are HMAC-signed with that corresponding key. Provider overlap alone does not make callback rotation safe. Drain/settle old-key jobs and retries while the old callback verifier still operates; keep provider overlap until old gateways/jobs retire, then coordinate the main key switch. Exact live outstanding jobs/retries are UNVERIFIED. The three single-key providers require a coordinated pause; zero-downtime overlap would need a separate reviewed change, not a configuration assumption.

## 7. Cross-repository release contracts

Source comparison and the local [cross-repository probe](operational-gates/2026-10-09/operational-contract-probe.py) generated headers through EduFusion's actual `providerHeaders`/`gatewayHeaders`, then exercised actual provider HTTP routers. Results: [JSON](operational-gates/2026-10-09/cross-repository-probes.json). DB/model/extraction/generation/catalog edges were mocked with synthetic data; no production network or paid-provider work occurred. This is more than independent repository tests, but is not a real Traefik/Dokploy end-to-end rehearsal.

| Pair | Paths/methods and response | Fresh result / compatibility |
|---|---|---|
| EduFusion ↔ EduPredict | GET `/students/{id}/prediction` calculates only; POST same path explicitly persists. Student/scenario routes require service key then actor ownership | Matching GET/POST both 200 and equal result; GET 0 writes / POST 1 write. Foreign ID 403; missing/wrong/forged actor 401; unconfigured 503 |
| EduFusion ↔ Quiz | POST `/generate`, multipart file + counts; JSON `questions` retained | Matching request 200, auth negatives 401, unconfigured 503, scratch cleanup verified. Internal/public Host 400 remains a proxy gate |
| EduFusion ↔ Lecture | POST `/jobs` returns 202; GET `/jobs/{id}` returns existing detail/transcript contract; owner headers generated by main | Matching create 202/detail 200, missing/wrong/actor-only 401, unconfigured 503; provider old/new overlap accepted |
| EduFusion ↔ Chatbot | POST `/api/chat/gateway`; question, opaque conversation ID, filtered public history | 200; principal/catalog remained guest/public only; history accepted; auth negatives 401/unconfigured 503. Provider adds timestamp/truncates history for prompt, intentionally preserving user/assistant pairs |

Exact server URLs to provision later: `EDUPREDICT_API_URL`, `QUESTION_GENERATOR_API_URL`, `LECTURESCRIBE_API_URL`, `CHATBOT_API_URL`; lecture callback URL `LECTURESCRIBE_CALLBACK_URL`. Live values are UNVERIFIED. EduPredict's default URL references an older Render hostname, so explicitly configure the confirmed intended service instead of relying on fallback. Main lecture/chat helpers retain legacy hostname rewrites; validate effective URLs in release config. No URL or callback was changed.

Timeout/bounds review: EduPredict and Chatbot main request timeout ~80 s versus frontend ~90 s; chat health ~20/25 s; Quiz ~170/180 s; Lecture enqueue ~60 s, detail ~20 s and transcript ~30 s, frontend default ~90 s. Lecture callbacks use ~30 s per attempt and retries at 5/30/120/300/600 s. Actual host/proxy/serverless duration limits remain UNVERIFIED, particularly Quiz's synchronous 170 s path. Existing bounds differ: main Quiz upload 4 MB versus provider 20 MB default; main counts up to 50 versus provider clamping to 10; legacy `.doc`/`.ppt` accepted at main are not in provider defaults. These require explicit staging acceptance, not silent behavior changes in this task.

| Mixed revisions | Result / safety |
|---|---|
| Old main → new EduPredict | 401, missing key/actor boundary |
| New main → old EduPredict | New explicit POST may be 404; old GET may persist. **Unsafe** |
| Old main → new Quiz | 401, missing key |
| New main → old Quiz | Existing request can work but provider remains anonymously exposed. **Unsafe release completion** |
| Old main → new Lecture | Works only if existing valid gateway key configured; otherwise 401 |
| New main → old Lecture | Existing request can work, but anonymous provider ingress persists. **Unsafe release completion** |
| Old main → new Chatbot | Legacy guest path still exists, but old gateway private-history leakage persists. **Unsafe** |
| New main → old Chatbot | Gateway path 404; no insecure fallback |

Treat all five as one coordinated release. Missing/mismatched key must cause controlled unavailability, not anonymous fallback. EduPredict model artifacts/feature ordering/numerical behavior were unchanged; initial exact numerical parity remains the release gate. TestClient probes do not substitute for real model parity or live connectivity.

To reproduce offline, use each provider's installed isolated development environment and explicit paths:

```text
python operational-contract-probe.py edupredict <EduPredict-checkout> <EduFusion-checkout>
python operational-contract-probe.py quiz <Quiz-checkout> <EduFusion-checkout>
python operational-contract-probe.py lecture <Lecture-checkout> <EduFusion-checkout>
python operational-contract-probe.py chat <Chatbot-checkout> <EduFusion-checkout>
python operational-lecture-diagnostic.py <Lecture-checkout>
```

The scripts use hardcoded public fake keys and synthetic data; run in isolated development environments, not production processes. Preserve recorded package versions and audited SHAs.

## 8. Quiz Host / proxy gate

**Confirmed Dokploy staging blocker:** `api/api_main.py` hardcodes `TrustedHostMiddleware(allowed_hosts=["localhost", "127.0.0.1"])`. Actual router probe with valid credentials and `Host: question-generator:8000` returns **400**; public proxy Host also returns 400. `api/config.py`'s `HOST` is a bind address and does not configure the allowlist. A main process calling ordinary internal service DNS will fail.

Small future resolution: reviewed allowlist configuration including the exact internal alias (`question-generator`) and loopback health names, with tests for matching internal Host and rejection of hostile Host. `QUIZ_ALLOWED_HOSTS` would be a **new proposed** variable, not an existing setting. Alternatively a validated private proxy may rewrite Host to a currently accepted value while retaining mandatory service auth. No `*`, no public provider exposure and no credential forwarding from browsers. Start the API on `0.0.0.0` inside its private container; `127.0.0.1` binding alone is not reachable between containers.

No provider patch/push was necessary for this planning gate: Dokploy is not being implemented, and provider deployment controls remain UNVERIFIED. The exact allowlist/ingress topology must be settled before its staging release. Do not claim its current config is Dokploy-ready.

## 9. LectureScribe baseline failures

[Diagnostic evidence](operational-gates/2026-10-09/lecture-failure-diagnostic.json) records FastAPI 0.143.0, Starlette 1.7.0, OpenCV headless 5.0.0.93, NumPy 2.2.6 and no Pillow in the isolated environment. The three failures were also reproduced at pre-change `c27fa929fc07e268564e1f412828b7da26a29763` in the same environment. Current requirements leave relevant dependencies unpinned; cross-version behavior remains UNVERIFIED.

| Test | Classification and concrete cause | Smallest correct resolution |
|---|---|---|
| `tests/test_visual_notes_phase5.py::ApiTests::test_old_routes_are_unchanged` | Dependency-sensitive brittle route introspection: `_IncludedRouter` has no `.path`. OpenAPI plus Mount inspection confirms all eight old paths remain. Its later anonymous `/jobs` assertion is also obsolete under Phase 1, even though the earlier failure masks it | Inspect documented OpenAPI paths plus mounts, authenticate the valid jobs-list assertion, explicitly require anonymous 401. Keep the security gate; then record/pin the tested dependency set in focused baseline maintenance |
| `tests/test_visual_notes_review_fixes.py::SemanticChangeTests::test_going_to_another_slide_and_back_is_not_cursor_movement` | Baseline visual figure-grouping semantics mismatch, not proven environment-only or new auth regression | Clarify intended distinct-slide versus local-edit behavior; retain fixture expectation and add discriminating cases before a localized grouping correction |
| Same class `test_a_parked_cursor_with_a_recorder_halo_is_not_an_edit` | Same baseline grouping cause; not demonstrated frame loss/cursor detection regression | Same localized resolution with separate cursor/halo and genuine small-edit cases; do not weaken expectations just to pass |

For both visual cases, `scan_proxy` retains three holds, `build_states` retains three states, and `group_figures` emits one figure with a “local added/edit” variant for the middle state. `visual_notes/visual_extraction.py::relation` classifies A→B as edit; `group_figures` attaches B as a variant. The image is preserved, but figure boundaries differ from the two-figure/no-variant test contract. This is a product-quality/semantic release gate, not a claim that the slide was dropped. Do not redesign Visual Notes, hide/skip failures or arbitrarily change expected results. No Lecture commit/push was made while hosting controls remain unverified. Full-suite release validation remains **FAIL** until correctly resolved or an explicitly scoped baseline exception is approved by the owner; no exception was inferred here.

## 10. Remaining UNVERIFIED evidence and private-network model

Remaining evidence gaps: native backup completeness and actual restore; off-server ciphertext/decryption/key custody; measured RPO/RTO; approved expiry decision; other provider workspaces, deployed revisions and stores; effective Vercel Git settings/project roots/duration limits; GitHub App deployments and preview secret scopes; schedule enablement; live matching service keys/URLs (without disclosing values); outstanding lecture callback/retry state; actual isolated proxy/TLS/WSS/upload end-to-end behavior; supported Lecture dependency matrix; original applied migration contents; real source-data historical legitimacy; Dokploy server resources/pooling/retention; Mongo/Qdrant/visual-note/file-store recovery. Read-only inspection access cannot prove these by inference.

Conceptual future names/ports (choices to validate, **not** a deployed Compose specification):

| Service | Internal endpoint | Exposure/state |
|---|---|---|
| Static frontend | `frontend:80` | Public HTTPS through Traefik |
| Canonical API + Oral realtime | `backend:5000` | Public HTTPS/WSS through Traefik; preserve `/api/...` and `/api/oral-exam/realtime` |
| EduPredict | `edupredict:8000` | Private only; pinned model; authorized DB access |
| Quiz | `question-generator:8000` | Private only; bind/TrustedHost gate above |
| Lecture | `lecturescribe:8000` | Private only; explicit future port/bind, persistent job/transcript state; current visual-notes launcher uses its own `$PORT` default 10000 |
| Chatbot gateway | `chatbot:8000` | Private only behind canonical API, preserve Mongo/Qdrant initially |
| Workers/indexers | No ingress port | Private provider/DB/storage connections only; bounded jobs |
| PostgreSQL 18 | `postgres:5432` | Private project network, no host port; persistent parent volume; off-server backups |
| Pooler if measurements justify it | `pgbouncer:6432` | Private only; choose/test session versus transaction pooling against app semantics |

Use a dedicated project network and explicit Traefik attachment only for intended frontend/API ingress; do not assume a shared Dokploy network isolates databases between unrelated projects. Optional Qdrant/Mongo/Ollama remain private if hosted locally; existing remote stores stay inventory facts until separately planned. Callback URLs must remain reachable from the chosen provider topology (HTTPS canonical API or a separately validated private path), with exact HMAC/owner binding. No network changes were made. [Dokploy production hardening](https://docs.dokploy.com/docs/core/guides/production-hardening), [Compose](https://docs.dokploy.com/docs/core/docker-compose).

## 11. Exact blockers before merge

1. **MUST:** demonstrate full backup + isolated restore + independent encrypted recovery, and approve continuity before the exact expiry deadline. Protected academic source records cannot depend on an untested export.
2. **MUST:** positively inventory/control every auto-deploy/preview path, including Render frontend/EduPredict and both main Vercel projects plus Chatbot. Merging must not accidentally deploy a mixed release. This requires a later owner-authorized settings action, not an assumption from missing hooks.
3. **MUST:** designate release owner and freeze the five compatible revisions/key/URL/callback matrix; approve maintenance-based single-key rotation and callback draining; agree safe merge/deploy/forward-fix procedure.
4. **MUST:** resolve Lecture's brittle/stale auth test and the two baseline semantic failures correctly, or obtain an explicit narrow owner-approved release exception after impact assessment. Establish reproducible validation for Quiz/Lecture (prefer focused CI once pushing is safe); no tests were hidden or waivers assumed.
5. **MUST:** main's latest documentation head and any subsequent Phase 0/1 maintenance changes pass required remote checks; provider heads remain pinned and independently reviewed. Resolve Chatbot hosting check administratively without triggering a preview, or explicitly document it as non-required when production automation has been controlled. Do not treat blocked hosting as failing Actions code tests.

Quiz's Host change is specifically a **Dokploy staging/deployment** blocker, not a reason to rewrite the generator or begin migration during review. These blockers prevent approving the set as ready for coordinated production release; Git can technically merge earlier, but that does not satisfy the requested operational gate.

## 12. Exact blockers before deployment

All merge blockers plus: verified matching server-only keys and effective URLs; fully isolated staging run through the actual target proxy/Host/TLS/WSS/callback topology; Quiz Host/bind configuration; actual proxy/serverless timeout admission; full feature regression matrix with realistic model parity; lecture job/callback draining; authoritative store/backup coverage for every enabled provider; and explicit later deployment authorization.

Do not run production migrations blindly from backend startup. Inspect pending migrations and live ledger/schema read-only, validate in a restored clone, and require a controlled migration step. Phase 0/1 adds **no migration**; do not invent a destructive schema update for deployment. Keep current academic records and all historical evidence intact. No exposure of PostgreSQL/provider ports is acceptable as a shortcut to staging connectivity.

## 13. Conditional safe merge order

**No merge is currently authorized.** After blockers close and auto-deploy is demonstrably held, merge the focused provider PRs first: Chatbot #10 (additive gateway), Lecture #49 (validated boundary/remaining tests), Quiz #1, EduPredict #5; then EduFusion #38. Quiz/EduPredict ordering relative to each other is not technically important while deployment is held. Record resulting merge SHAs and regenerate the release manifest. Do not rely on merging order to provide safe mixed-runtime compatibility.

## 14. Conditional safe deployment order

This is a future controlled **Phase 0/1 release**, not permission to deploy or to migrate to Dokploy now:

1. Verify backup/restore and continuity; positively hold automation, schedules and preview writers; prepare immutable compatible artifacts and secure config. Inspect ledger and require controlled migration validation; no new Phase 0/1 migrations exist.
2. If useful, pre-stage the additive Chatbot gateway with the matching service key; keep existing production traffic behavior assessed. This does not close the old main privacy defect by itself.
3. Enter a maintenance/admission pause for affected tools; drain Lecture jobs/callbacks, Oral sessions and background writers. Keep the old callback path/key until outstanding work is settled. Do not launch old/new incompatible writers concurrently.
4. Deploy protected EduPredict, Quiz and Lecture with matching service credentials and verified URLs/Host configuration, then deploy the compatible main backend within that pause. Unavailable between steps is safer than removing auth for compatibility. Validate internal calls, ownership, GET/POST semantics and scope with synthetic isolated/read-only smoke as appropriate.
5. Deploy frontend after backend/provider compatibility is confirmed. Validate student/admin behavior, hypothetical scenarios, lecture→quiz/oral, Oral reconnect/grading, prediction numerical parity and public/private chat. Re-enable the single intended scheduler/writer set and traffic only after acceptance.
6. Monitor provider errors/latency, 401/403/503, callback retries, database health and semantic regressions. Retain compatible secured rollback artifacts and backups. A later Dokploy migration needs its own authorized, rehearsed plan.

## 15. Phase 0 completeness

**NO.** Current source/schema/writer inventories and read-only integrity evidence are available; available Actions CI and local service-boundary probes passed. Demonstrated recovery, expiry continuity approval, provider/store/automation inventory and Lecture/Quiz operational gates are still incomplete. Documentation of a procedure does not count as completing it.

## 16. Phase 2 readiness and rollback

**NO — do not begin Phase 2.** Next action is owner-operated PostgreSQL backup/isolated restore using the runbook, alongside read-only hosting-owner inventory and a continuity decision. Once automation is controlled, resolve only the focused baseline release gates and repeat affected validation. Reassess all five as one secured release; do not start identity/schema refactoring while these gates are open.

Current follow-up rollback is documentation-only: revert this report/evidence/decision commit if needed; retain the user-selected architecture decision in the authoritative plan. There is no data rollback or migration. For the future Phase 0/1 release, prefer forward fixes or a previously reviewed **secured compatible** artifact set. If no secured set exists, pause affected endpoints and repair; do not roll back to anonymous providers, source-writing scenarios, public enrollment creation, write-on-GET or private-history leakage. Keep production academic evidence, the two historical scenario applications, credentials and schema intact. Restore a DB only for a demonstrated incident with separate authorization and reconciled post-backup writes, never automatically because an app release failed.

## Evidence and documentation changes

- [Read-only catalog and SQL](operational-gates/2026-10-09/database-catalog.json), [integrity/digests](operational-gates/2026-10-09/data-integrity.json), [check violations](operational-gates/2026-10-09/check-constraints.json), [sequence state](operational-gates/2026-10-09/sequence-state.json), [sequence non-reuse](operational-gates/2026-10-09/sequence-integrity.json), paired inspection SQL in the same directory.
- [Render metadata](operational-gates/2026-10-09/render-infrastructure.json), [PR check snapshot](operational-gates/2026-10-09/pr-checks.json), [cross-repository probes](operational-gates/2026-10-09/cross-repository-probes.json), [Lecture diagnostic](operational-gates/2026-10-09/lecture-failure-diagnostic.json), reproducible synthetic scripts.
- [Backup/restore runbook](POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md) and [same-VPS PostgreSQL decision](POSTGRESQL_TARGET_DECISION.md); targeted updates to the approved full plan outside the repository. No existing migration SQL, source handlers, model artifacts or provider branches changed.
