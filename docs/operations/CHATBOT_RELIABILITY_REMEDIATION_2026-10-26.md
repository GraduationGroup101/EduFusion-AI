# Academic Chatbot reliability remediation — local implementation

> **Dated evidence — retained for audit.** Host choices, migration inventories, readiness verdicts and observations below apply to the named revision/date, not automatically to current Staging. See [current architecture](../current-architecture.md) for the OVH/API deployment decision, subsequent evidence and incomplete pilot work. Historical values are preserved.

> Release decisions must use the subsequent [independent pre-release review](CHATBOT_RELIABILITY_PRE_RELEASE_REVIEW_2026-10-26.md). It found and fixed additional cancellation, deadline, parsing, retry-order and consumer defects. Its final receipt is 712 application tests passed plus 55 controller tests passed; the 679-test receipt below records the earlier implementation state. Staging remains blocked and publication/deployment is not authorized.

## A. Executive summary

Implementation is confined to two local `codex/chatbot-reliability` branches. Nothing has been committed, pushed, merged, deployed or reconfigured on the VPS. The existing main checkout and Chatbot integration checkout were preserved.

The changes distinguish generation failures from unavailable connectivity, preserve failed questions with explicit manual retry, recover connectivity through three bounded health retries, remove all writes from gateway health checks, and propagate sanitized error codes and request IDs across services. No automatic inference retry or capacity increase is introduced.

The six historic 1,200-token failures remain evidence of rejected generations. Their exact finish reasons were not retained; reasoning-budget exhaustion remains a hypothesis. The implementation records the missing metadata without recording prompts, answers, reasoning, credentials or identities. It does not claim to have reproduced the October 26 browser incident or validated live model quality.

## B. Baselines and root cause mapping

| Repository | Verified canonical baseline | Isolated worktree |
| --- | --- | --- |
| EduFusion-AI | `main` / `f5e3b9a93b38af203f2125df628bf4826c1565b8` | `C:/Users/HP/.codex/worktrees/chatbot-reliability/EduFusion-AI` |
| EduFusion-Chatbot | `codex/security-review-4ec4289` / `2fd89e15ae0f531bf54a5e9109b050a85d081d1a` | `C:/Users/HP/.codex/worktrees/chatbot-reliability-20261026` |

GitHub branch reads confirmed those refs before editing. Read-only SSH at `2026-10-26T11:19:43Z` confirmed the same running frontend/backend/chatbot revisions, image IDs and start times as the earlier investigation. The original main checkout contained only pre-existing untracked `.playwright-cli/`, `.playwright-mcp/` and `output/`; the original Chatbot checkout was clean at `639ea415...`. Neither was reset or switched. Installed local dependencies were reused; live credentials were not copied into the isolated worktrees.

| Diagnostic finding | Remediation |
| --- | --- |
| Returned generations rejected behind generic 503 | Typed completion validation and provider transport errors; no empty/partial HTTP 200 |
| All six rejected generations consumed 1,200 tokens | Preserve default 1,200; allow a reviewed 256–4,096 budget; record completion/reasoning tokens and visible length |
| Reasoning may consume the visible-answer budget | Low effort and reasoning exclusion only for OpenRouter `openai/gpt-oss-120b`; no model substitution |
| Frontend treats generation 5xx as Offline | Connectivity classification separated from failed-turn state |
| Offline does not recover; health race overwrites newer success | Versioned, abortable health requests; three retries after 5/15/30 seconds; timers cleaned on unmount |
| Failed answer is only a toast | Persistent localized error attached to the original question and explicit retry using original mode/document selection |
| Health provisions workspaces | Dedicated readiness request with no grant POST |
| Authentication can write during health | Read-only session resolution on the health route; expiry, revocation and account checks remain enforced |
| Misaligned timeout budgets | 6s chatbot readiness / 8s gateway health / 12s browser health; 45s shared chatbot deadline; 60s gateway subrequest / 80s route / 90s browser message |
| Single admission slot returns 429 | Preserve one slot; separate `chatbot_busy`, provider rate limiting and per-user request limits; bounded retry guidance |

## C. Changed files

### Main application

| File | Purpose |
| --- | --- |
| `backend/src/lib/chatbotErrors.js` | Owned error messages, stable codes/statuses, bounded retry hints and sanitized correlation logging |
| `backend/src/lib/chatbotIdentity.js` | Read-only readiness, error-envelope mapping, correlation/deadline forwarding; normal provisioning retained |
| `backend/src/lib/session.js` | Optional suppression of session touch/expiry writes |
| `backend/src/lib/upstream.js` | Combine caller, route and transport cancellation signals |
| `backend/src/middleware/auth.js` | Honor server-side read-only authentication; distinguish account-store failures |
| `backend/src/middleware/limits.js` | Add a stable request-rate-limit code without increasing limits |
| `backend/src/routes/chatbot.js` | Route deadlines, pure health, error propagation and empty-answer rejection |
| `frontend/src/hooks/useChatbotConnection.js` | Bounded recovery, stale-result protection, cancellation and cleanup |
| `frontend/src/services/chatbotErrors.js` | Safe Arabic/English failure messages and connectivity classification |
| `frontend/src/services/api.js` | Abort signals and aligned health timeout; same-origin request contract retained |
| `frontend/src/services/apiDiagnostics.js` | Suppress intentional cancellation warnings |
| `frontend/src/pages/ChatbotPage.jsx` | Persistent failed turns, manual retry, cooldown and service/message-state separation |
| `backend/test/chatbotReliability.test.js` | Actual authentication/identity/router integration against mocked stores and transport |
| `backend/test/chatbotRoute.test.js` | Verify the additive sanitized legacy error envelope |
| `frontend/src/test/ChatbotWorkspace.test.jsx` | Recovery, races, retry, duplicate prevention, cancellation, access failures and localization |
| `frontend/src/test/chatbotGateway.test.js` | Same-origin contract, timeouts and cancellation options |
| This report | Implementation evidence and proposed rollout |

### Chatbot

| File | Purpose |
| --- | --- |
| `app/reliability.py` | Public error contract, correlation context, deadline and exception shielding |
| `app/providers.py` | Completion/embedding validation, single-attempt generation, typed transport errors and sanitized diagnostics |
| `app/settings.py` | Validated budget, reasoning and deadline settings with safe defaults |
| `app/api.py` | Typed failures, validation redaction, busy guidance, health separation and offloaded provisioning |
| `app/service.py` | Check the shared deadline before permission rechecks and answer persistence |
| `app/storage.py` | Bound MongoDB connect/socket waits |
| `app/vectors.py` | Use the remaining request budget and check expiry |
| `.env.example` | Document optional settings; no live environment changes |
| `tests/conftest.py` | Reject external network connections during tests |
| `tests/test_reliability.py` | Mocked transport, generation, privacy, deadline, readiness and concurrency coverage |
| `tests/test_bounded_answer.py`, `tests/test_processing.py` | Assert one attempt and rejection of partial answers |
| `tests/test_auth_and_input.py`, `tests/test_isolation.py`, `tests/test_shared_knowledge.py` | Retain privacy/isolation assertions under the corrected unexpected-error HTTP 500 contract |
| `docs/RELIABILITY.md` | Provider and API behavior, settings and compatibility notes |

No dependency manifests, CI/CD workflows, proxy configuration, migrations or capacity limits were changed.

## D. Technical implementation

### Generation and provider errors

Only a structurally valid, nonempty completed answer is returned. `finish_reason=length` is `generation_truncated`, even if visible content is empty because reasoning consumed the output budget. Missing/unsupported finish reasons, malformed JSON and invalid embeddings remain failures. Partial text is never published or stored as a successful answer.

Generation makes one provider call. The old `CHAT_ANSWER_MAX_ATTEMPTS` values 1/2 remain accepted for configuration compatibility, but no longer enable a second paid attempt. `CHAT_MAX_COMPLETION_TOKENS` defaults to 1200 and is limited to 256–4096. No budget increase has been applied. `CHAT_REASONING_EFFORT` defaults to `low` and is sent only to the observed OpenRouter model; an empty value preserves provider defaults. `reasoning.exclude=true` prevents separate reasoning content from being requested for display. Other compatible models/endpoints receive no new reasoning parameters.

Sanitized generation events include request ID, operation, provider HTTP status, normalized finish reason, completion/reasoning-token counts, visible character length, failure category and elapsed milliseconds. Raw provider error messages, prompts, answers, reasoning and authorization values are excluded. HTTP-200 provider error envelopes are also recognized. Provider 401 is distinct from provider 402/403 access denial; neither becomes a browser-session 401.

Relevant primary references: [OpenRouter reasoning budget semantics](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens), [OpenRouter error envelopes](https://openrouter.ai/docs/api/reference/errors-and-debugging), [OpenAI gpt-oss effort levels](https://github.com/openai/gpt-oss/blob/main/README.md#highlights).

### Public contract

Successful request/response shapes are retained. Chatbot errors retain string `detail`; gateway errors retain string `error`. Added fields are `code`, `request_id`, `retryable` and optional `retry_after_seconds`; `X-Request-ID` links the gateway and chatbot. Incoming browser text cannot become a log field or replace an application-owned public error message.

| Error family | HTTP behavior |
| --- | --- |
| Truncated/empty/invalid generation | 502 with a specific generation/provider code |
| Provider timeout / request deadline | 504; distinct codes |
| Provider rate limit / local admission busy / per-user rate limit | 429; distinct codes and retry guidance |
| Provider credential or access failure | 502; administrator/support guidance, no user logout |
| Chatbot unreachable or not ready | 503; connectivity recovery allowed |
| Application session/account-store failure | Existing user 401/403, or typed account-service 503; does not certify chatbot outage |
| Invalid request / unauthorized resource / changed sources | 400/422, 403, 404, 409 or 413 as appropriate |
| Unexpected internal application exception | Sanitized 500; no raw exception or stack in public responses |

### Health, deadlines and capacity

`/live` checks process responsiveness. `/ready` performs Mongo ping and Qdrant profile reads. Authenticated `/api/chatbot/health` calls only `/ready`, performs no provisioning and suppresses session-touch writes. It still validates active, unexpired, unrevoked ownership and reports `real_ai_verified=false`. Readiness does not prove inference availability.

The provider call has an absolute async timeout of at most 30 seconds, shortened by the shared 45-second request budget. Sequential embedding and generation share that budget; it resets neither between batches nor stages. Mongo operations have 3-second connection/socket bounds; Qdrant uses the remaining budget. Expiry is rechecked before saving answers. Synchronous storage/vector work cannot be forcibly interrupted safely, so its I/O bounds remain relevant; the gateway route adds an independent absolute response deadline. Client cancellation is forwarded and classified separately. No live Nginx/Traefik change is required; the existing 180-second Nginx limit exceeds the application limits.

The semaphore remains one slot with no queue or concurrency increase. Rejected work receives `chatbot_busy` and a 5-second retry hint. Provider 429 is separately identified. Neither backend nor frontend automatically resubmits inference.

### Student experience

Failed questions stay visible with a persistent Arabic/English explanation. Explicit retry reuses the original question, mode and document selection without adding a duplicate question bubble. Busy/cooldown state prevents accidental repeated submissions. Timed-out questions warn that an answer may have completed before the response was lost. Permanent access/configuration errors direct the student to support rather than repeatedly submitting the same failed request.

Connection checks are independently versioned and abortable. A stale initial failure cannot overwrite a newer successful chatbot operation. A successful local academic-record answer does not certify chatbot availability. Recovery uses three health-only retries at 5/15/30-second intervals, then stops until another user action. Authorization denial does not trigger polling; temporary account-store failure uses the same bounded recovery without displaying Offline.

## E. Validation

Final result: **679 automated tests passed; one opt-in real-store test skipped. No final test failed.** All tests use synthetic identities and mocked providers. Production was never substituted for missing local infrastructure.

| Working directory | Exact command | Final result |
| --- | --- | --- |
| Main worktree | `npm test --prefix backend` | 337 passed; 0 failed; 0 skipped |
| Main worktree | `npm test --prefix frontend -- --reporter=dot --maxWorkers=2` | 217 passed across 25 files; 0 failed |
| Chatbot worktree | `$env:RUN_APPROVED_SYNTHETIC_STORES='0'` followed by `& 'C:\Users\HP\.codex\worktrees\chatbot-integration-20261023\.venv311\Scripts\python.exe' -B -m pytest -q --tb=short` | 125 passed; 1 skipped; 1 existing deprecation warning |
| Chatbot worktree | `& 'C:\Users\HP\.codex\worktrees\chatbot-integration-20261023\.venv311\Scripts\python.exe' -B scripts/smoke.py` | Passed: empty boot, live, unready and unauthenticated behavior without stores/providers |
| Main worktree | `npm run lint` | Passed |
| Main worktree | `npm run build` | Passed |
| Both worktrees | `git diff --check` | Passed |
| Chatbot worktree | Python `ast.parse` over every `app/*.py` and `tests/*.py` file | Passed: 33 files; no bytecode files written |
| Both worktrees | Secret-like literal scan over changed/new source and documentation | Passed; no credential-like literal found |

The real-store skip is `test_real_scoped_vectors_and_mongo_restart`: it requires separately approved, pre-provisioned disposable MongoDB/Qdrant services. No such services were created or substituted. Python has no configured formatter/linter in this repository; syntax parsing and whitespace/diff checks were performed rather than claiming an unexecuted formatter pass.

Coverage includes complete/truncated/empty/malformed and Arabic/English completions, reasoning-heavy responses, malformed embeddings, HTTP 401/402/403/429/500/503/504, transport/read/absolute timeouts, HTTP-200 error bodies, redacted logging, unchanged tenant/revocation boundaries, concurrent admission rejection, no health writes, user-session versus provider authentication, bounded recovery, stale health races, retry snapshots, unmount cancellation and intentional cancellation. Local backend/frontend logs and full reviewable patches are under `output/chatbot-reliability/`.

## F. Remaining risks and limitations

- Historical truncation was inferred, not proven. New diagnostics resolve that gap only after an approved future deployment and naturally occurring traffic.
- Low reasoning effort is documented and tested as a request contract, but its real educational quality, latency and truncation rate have not been evaluated through live inference. Approval is needed before any billable acceptance test.
- The single inference/upload slot remains a throughput limit. No production capacity change or load test is included.
- An explicit retry after an ambiguous lost connection can consume another generation; no distributed idempotency store was added. There is no automatic retry, and timeout wording explains the uncertainty.
- Failed-turn state persists in the mounted workspace, not across reloads. Successful conversation storage and access rules remain unchanged.
- Real-store restart/restore testing and container-image builds were not performed by this change. Existing tenant/revocation fixtures and empty-boot validation remain covered locally.
- The existing Starlette/httpx deprecation warning is a dependency-runtime observation. No package upgrade is included.
- A full production request/access-log history is still unavailable; this task does not identify every possible network/infrastructure incident.

## G. Proposed staging rollout — do not execute under this authorization

1. Review both uncommitted diffs and the validation receipt. Obtain separate approval for commits, publication/PRs, merges and release. The existing controller watches canonical refs; do not publish to those refs while assuming it cannot deploy.
2. At release approval, re-read live revisions, release receipts, controller status and image pins. If they differ from the baseline below, stop and reconcile before selecting rollback artifacts. Confirm no other release/build is active and reserve a quiet window.
3. Record immutable previous images and original service/Compose specifications. Confirm existing backup/restore evidence and Mongo/Qdrant volume identities. No schema migration or new live environment variable is required for the default behavior.
4. Produce approved immutable images from reviewed commits using the existing build/CI gates, with source labels. Do not bypass the guarded controller or enable native Dokploy Auto Deploy. Keep secrets, provider/model selection, networks, volumes and concurrency limits unchanged.
5. Release the Chatbot first through its existing guarded Compose adapter. It must replace only the chatbot application container and preserve Mongo/Qdrant containers and volumes. Verify internal `/live` and `/ready`, the immutable image/source label, and storage identities. A brief interruption is possible because there is one application container.
6. Release the backend through its existing guarded Swarm adapter. Verify authenticated health returns 200/`real_ai_verified=false`, produces no workspace POST or session touch, and preserves unauthenticated rejection and student/admin resource boundaries. Any login/ownership acceptance writes must be separately approved and use disposable authorized fixtures.
7. Release the frontend through its existing adapter. Reopen the page with the new asset version. Verify initial readiness, responsive layout and preserved history. Test failures/recovery against an isolated mock environment, not by injecting faults into live services.
8. Use existing logs and ordinary traffic to observe stable error codes, request IDs and sanitized generation metadata. A paid Arabic/English inference acceptance test is not included; obtain separate approval for its precise request and cost limit if needed.
9. Stop on failed health, ownership, privacy or resource gates. Roll back the affected adapter to its saved immutable image and complete original service specification, then verify saved Dokploy pins and accepted receipts agree. Preserve volumes and data; no database rollback/migration is needed. Restore frontend/backend/chatbot together if a mixed-version issue is observed. Use the existing reviewed recovery procedure rather than ad-hoc Compose/Swarm updates that leave pins inconsistent.

Baseline rollback images, subject to re-verification at release time:

| Target | Previously running image |
| --- | --- |
| Chatbot | `sha256:0a18615857804aaa80a427fd92776bf72537be1090cfd4dfaf70172cdc259623` |
| Backend | `sha256:2dea464bc26438bc906d9c8bcfd0605ef7b4797be7440d093977dd524162bc19` |
| Frontend | `sha256:5a2a883fe7d7a1b4ff4db75769c3341280c4d47aaaeaa3b61906cb6d42b340da` |

Backend/frontend interruption depends on their approved Swarm update policy; zero downtime is not claimed. Old/new success payloads and health paths remain compatible, but older layers cannot fully interpret the new error categories until all three components are released.

## H. Safety boundary

Only isolated local source, tests, build artifacts and this report were changed. VPS operations were read-only Docker metadata inspections over the existing SSH identity. No live health route with writes was invoked, no live database was modified, no model/embedding request was made, and no paid AI credits were consumed. No real secret was printed. No commits, pushes, PRs, merges, deployment triggers, container restarts or production/staging configuration changes are part of this implementation.

Closing read-only verification at **2026-10-26T12:36:45Z** found unchanged running images, source revisions, container IDs and start times: backend `184a7a8a1964`, frontend `64de80473b84`, chatbot `7b29001f4727`, MongoDB `dbf97953e096`, Qdrant `947d97ededf2`; all restart counts remain zero. Original main and Chatbot checkout branches, HEADs and source status still match the preserved baseline.

**Completion gate: implementation and local verification are complete. Await explicit approval before committing, publishing, creating PRs, merging, changing configuration or deploying.**
