# Phase 0 repository gates follow-up — 2026-10-09

> **Dated evidence — retained for audit.** Host choices, migration inventories, readiness verdicts and observations below apply to the named revision/date, not automatically to current Staging. See [current architecture](../current-architecture.md) for the OVH/API deployment decision, subsequent evidence and incomplete pilot work. Historical values are preserved.

This follow-up supersedes the Quiz/Lecture repository findings in the earlier operational report. Infrastructure and database inspection evidence there remains historical, not freshly reverified. No merge, deployment, production operation, migration or Phase 2 change is authorized or performed.

## Current outcome

Repository fixes and four offline integration probes are implemented locally. **Repository gates are not yet complete:** the new Quiz/Lecture workflows have not run on GitHub. Their commits must first be pushed to the existing PR branches after confirming that hosting integrations cannot deploy those branches. An owner-confirmation question is pending; no positive hosting-policy evidence has been received. An empty GitHub deployments response is insufficient proof about external hosting.

**Backup/restore: UNVERIFIED — requires authorized PostgreSQL access before production merge/deployment.** No further connection discovery or backup attempt was made. The [existing exact runbook](POSTGRESQL_18_BACKUP_RESTORE_RUNBOOK.md) remains required.

## Quiz root cause and correction

The generator's TrustedHost middleware only allowed localhost and 127.0.0.1; a valid authenticated call with `Host: question-generator:8000` therefore returned 400. `HOST` controls binding, not Host authorization.

`api/config.py` now parses `QUIZ_ALLOWED_HOSTS` as comma-separated exact DNS hostnames, retaining localhost/127.0.0.1. It normalizes case, trims entries and deduplicates. Empty explicit configuration, empty entries, schemes, ports, wildcards, invalid labels and excessive lengths fail startup without echoing configuration. `api/api_main.py` retains TrustedHost validation and disables implicit www redirects. Unconfigured service authentication still fails closed. Configure the real private service alias later; no live variable or ingress was changed.

`tests/test_trusted_hosts.py` covers development hosts, configured internal names, rejected hosts, malformed configuration, and authentication on an allowed internal host. Full clean Python 3.11 suite: **26 passed**; `pip check` passes. Local commit: `02de68ead80d3655ff37a68a9155808c10432d06`. Remote PR #1 still requires this commit.

## Lecture root causes and corrections

1. FastAPI 0.137.0 changed router inclusion to a tree; `_IncludedRouter` has no public `.path` contract. The failure reproduced with FastAPI 0.143.0 / Starlette 1.7.0. The test now compares public OpenAPI paths plus static mounts, retains the exact eight legacy paths and tests anonymous jobs rejection plus authenticated success. It also removes the previously masked stale expectation that anonymous jobs listing should succeed. Production routes/authentication were not weakened. [Official release notes](https://fastapi.tiangolo.com/release-notes/#01370).
2. Both visual failures came from `relation()` admitting sparse, distant changed patches as a local edit. History at `cc0c75803b392f5cf6f4d1d468ab6cad8e361351` and predecessor `c66f59c431461d8e6937464f27faa4aa03edc5a4` establishes the local-variant versus new-figure distinction. The existing 10% bounding-box bound now applies to the combined extent, rather than every patch independently. Pure builds/removals and genuine nearby digit/sign edits retain their behavior. Original failing expectations were not changed.
3. Two discriminating regressions verify distant added content produces a distinct figure (including A/B/A return) while nearby digits still form a variant. Extraction version increases to 3 to identify new output semantics. No existing output is reprocessed or removed. No Visual Notes redesign.

Focused visual/router validation: **28 passed, 7 subtests**. Complete original Python 3.10 environment: **472 passed, 9 skipped, 155 subtests**. Final clean Python 3.11 run at `67781364bd062d95a601eb4be4d0a5c132a78c26`: **473 passed, 8 skipped, 155 subtests**, 197.15 seconds; `pip check` passes. Seven skips require PostgreSQL, supplied by the new CI service; one requires private L01/L08 outputs absent from Git. JSON-schema coverage now runs. The Starlette/httpx deprecation warning remains; it is not a failing assertion.

An intermediate Python 3.11 run (started while the additional schema dependency was still being installed) had **468 passed, 4 failed, 9 skipped, 155 subtests**, 914.22 seconds. Browser/export failures included drawing timeout, missing fonts, Chrome startup and a missing temporary export path. An isolated sound-export reproduction reported missing fonts while Mermaid/KaTeX rendered; the same test subsequently passed in Python 3.10. A separate background-thread warning exposed a synthetic accepted job escaping fixture lifetime. Test fixtures now wait within a bounded timeout for real jobs to complete before global configuration changes; 13 deployment-contract tests pass. The final run used the fully installed environment and a dedicated temporary root, passed every browser/PDF test, and had no background-thread warning. Production PDF code/readiness requirements were not changed. The individual cause of the transient missing export directory remains **UNVERIFIED**; no causal certainty is claimed from a later passing run.

Local Lecture follow-up commits: `5f232d6407a795ab32f819919070e7905bddccc5` (three baseline fixes/CI) and `67781364bd062d95a601eb4be4d0a5c132a78c26` (fixture lifetime). Remote PR #49 still requires both.

## CI

Both new workflows use Python 3.11, Ubuntu 24.04, commit-pinned official checkout/setup-python actions, read-only contents permissions, dependency caching and full available pytest suites. Pull requests and main pushes trigger tests only. There is no deploy job, production secret reference or paid-provider call. YAML/trigger/permission checks pass locally. Direct tested dependencies are pinned in `requirements-ci.txt`; this is not a fully locked transitive dependency graph. Production requirements are unchanged.

Lecture installs ffmpeg/fonts and explicitly checks Chrome, Node, media and PDF dependencies. It includes jsonschema and a disposable PostgreSQL 18 service for seven existing store tests. The synthetic test database is unrelated to production and does not constitute a backup/restore rehearsal. Never use a production TEST_DATABASE_URL: existing tests clear fixture tables. Private L01/L08 output is not in Git; its existing conditional test is the expected remaining CI skip, subject to actual CI verification.

Existing browser tests access pinned public Mermaid/KaTeX CDN assets and Google Fonts. Font/network availability can make rendering tests fail, as the intermediate run demonstrated. These assertions remain enabled; CI failure must be investigated, not waived or hidden with a browser-skip variable. Installing OS fonts does not replace those external web assets.

**Quiz CI: NOT RUN on new local commit. Lecture CI: NOT RUN on new local changes.** These are open gates, not passing results.

## Cross-repository compatibility

[Fresh probe evidence](operational-gates/2026-10-09-repository/cross-repository-probes.json) uses the actual EduFusion header helpers at `254b2d526ba573e8bb911bda6027bc0d710f42b6`, actual provider routers, synthetic keys/data and mocked database/model/paid-provider edges. The reproducible probe now sets its working directory explicitly for provider-relative static assets.

| Pair | Verified results |
|---|---|
| EduPredict | GET and POST prediction return equal 200 results; GET zero writes, POST one write; foreign student 403; unauthenticated/wrong/forged actor 401; missing configuration 503 |
| Quiz | POST generate 200 with matching `X-Service-Key`; configured internal Host 200, unapproved Host 400; auth negatives 401; missing configuration 503; temporary files cleaned |
| Lecture | POST jobs 202 and GET detail 200 with generated gateway headers; auth negatives 401; missing configuration 503; existing overlapping provider-key support retained |
| Chatbot | POST gateway 200; guest principal and public-only catalog; history response contract retained; auth negatives 401; missing configuration 503 |

No endpoint, method, service header, response or timeout contract was unnecessarily changed. The new Quiz hostname variable is the only new provider setting. The [operational report](PHASE_0_OPERATIONAL_GATES_REPORT.md#7-cross-repository-release-contracts) retains the exact environment/header/timeout matrix and mixed-version incompatibilities. Effective deployed URLs, keys and real proxy duration limits remain UNVERIFIED. These offline probes do not validate live networking or substitute for the unchanged EduPredict numerical parity suite.

## Remaining gates and rollback

Repository gates: push the two reviewed provider commits once non-deployment is confirmed; run and inspect both new Actions workflows; resolve any genuine CI-environment failures; update exact head/check evidence. Existing main #38 CI is green at 254b2d5; documentation follow-up must pass its normal checks after publication. No new migrations or identity/workspace/subscription tables were introduced.

Operational gates remain independent: demonstrated encrypted off-server backup and restore, continuity before the recorded Render expiry, hosting automation control, compatible server-only keys/URLs, callback draining, provider state-store recovery and isolated real-proxy staging. Chatbot's previously blocked Vercel check must not be retried as a test fix. No deployment was intentionally invoked; inaccessible hosting records prevent a global no-deployment certification.

Exact changed files in this follow-up:

- Quiz: `.github/workflows/ci.yml`, `requirements-ci.txt`, `api/config.py`, `api/api_main.py`, `tests/test_trusted_hosts.py`, `README.md`.
- Lecture: `.github/workflows/ci.yml`, `requirements-ci.txt`, `visual_notes/visual_extraction.py`, `tests/test_visual_notes_phase5.py`, `tests/test_visual_notes_review_fixes.py`, `tests/test_visual_notes_deploy.py`, `tests/test_visual_notes_phase5_review.py`, `docs/PHASE_1_SERVICE_BOUNDARY.md`.
- EduFusion: this follow-up report, the historical report's supersession note, the offline probe's host/cwd correction and fresh sanitized evidence. No frontend/backend production handler, model artifact, migration SQL or authoritative schema changed in this follow-up. EduPredict and Chatbot source are unchanged.

[Machine-readable validation summary](operational-gates/2026-10-09-repository/local-validation.json) preserves local revisions, test results and the intermediate failure qualification. Local logs are represented by checksums; a summary is not a substitute for remote CI.

Rollback these local follow-up commits independently of the Phase 1 security boundaries. Reverting only the visual correction restores previous grouping for future extraction; stored output/data stays intact. Do not restore anonymous provider access, write-on-GET, source-writing scenarios, public enrollment creation or private-chat leakage. CI/docs-only rollback requires no database rollback. Historical scenario applications and all academic records remain untouched.

**Overall Phase 0: incomplete. Phase 2 implementation: do not begin.** The next database stage remains a separate design proposal followed by reviewed additive migrations, not work authorized here.
