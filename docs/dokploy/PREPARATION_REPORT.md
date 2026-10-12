# EduFusion Dokploy staging preparation — 2026-10-12

**Verdict: READY for code review; BLOCKED for complete-system staging launch and NO-GO for production.** Concrete packaging, manifests, offline release controls and operational guides are prepared on five local codex/dokploy-staging-preparation branches. No branch was pushed, no PR merged, no image published, no remote workflow dispatched, no deployment/host purchase/secrets/DNS/production database operation performed. This is the authorized early infrastructure subset of Astra Phase4, not completion of that phase or a replacement roadmap.

## Component matrix

READY means the local preparation artifact exists and its stated checks pass. It does not mean a Linux runtime has passed.

| Component | Preparation | Staging launch | Evidence / blocking gate |
|---|---|---|---|
| Frontend | READY | BLOCKED | Same-origin /api build and Nginx HTTPS forwarding/WSS; 176 tests + lint/build pass. Actual image, Traefik header trust, TLS, deep links and browser/WSS checks pending. |
| Backend / Oral Exam | READY | BLOCKED | Runtime starts Node without migrations; revision health; 279 tests pass including Oral regressions. Linux startup, restricted schema readiness, live WSS drain/reconnect and service-key configuration pending. |
| EduPredict | READY | BLOCKED | 149 tests + 120 exact numerical parity cases + synthetic auth contract pass. Linux LightGBM image/parity and restored PG role/schema checks pending. No model/feature-order change. |
| Independent Quiz | READY | BLOCKED | Private nezarYousef/question-generator-ai clone access verified. 55 tests pass, 2 skips; synthetic contract pass. Linux OCR/PDF fixture tests, image and reviewed upstream credentials pending. |
| LectureScribe | READY | BLOCKED | Persistent paths preserve unset legacy behavior; 478 tests/165 subtests, 30 PG18 tests, synthetic auth contract pass. Linux Chromium sandbox/PDF checks, complete source-state export, owner/key fingerprint/path reconciliation pending. |
| Chatbot | READY | BLOCKED | 762 tests, 2 skips; scoped synthetic gateway contract pass. Python3.12 Linux image, Mongo/Qdrant/index export grants/version/profile, startup effects and matched config pending. |
| PostgreSQL18 | READY (manifest/procedure) | BLOCKED | Existing encrypted backup/isolated restore remains verified for October10 snapshot; new synthetic PG18 tests pass. Target Linux restore/locale/roles, resource/sequence checks, recurring backup and expiry continuity pending. |
| MongoDB / Qdrant | READY (manifest/procedure) | BLOCKED | External volumes, private networks, health and auth specified. Actual source versions/topology/state access and aligned restore unknown; no empty production substitute allowed. |
| Visual worker | PARTIAL | BLOCKED | Separate opt-in profile/state/command. Existing remote mode packaged; exact local Whisper/GPU mode and state inventory require additional runtime validation. |
| Optional lecture-study worker | PARTIAL | BLOCKED | Separate opt-in image/profile/model cache; 15 Python tests pass. Existing worker provider adapter lacks verified gateway-auth handling; actual learning DB/Ollama/state/mode unverified. Not silently enabled or certified. |
| CI/CD / recovery | READY (dormant preparation) | BLOCKED for activation | Five build-only workflows, disabled immutable publishing workflows, dry-run apply adapter and 18 safety tests. No API/webhook enabled; installed Dokploy API, protected environments, registry grants and recovery/alerts unverified. |

## Exact source baseline and release artifacts

| Repository | Reviewed merged base SHA | Candidate runtime artifact |
|---|---|---|
| GraduationGroup101/EduFusion-AI | 202e095c9ceaa937899ec4bad72a060bd7113492 | backend/Dockerfile + frontend/Dockerfile; separate migration and optional study-worker image |
| GraduationGroup101/LectureScribe-AI | baab7ef488ff78e7cc10dc0398445a19a8196b38 | Dockerfile.dokploy; existing Render Dockerfile preserved except helper copy |
| BasemDaqarem/Final-Iug-Chat-Bot | 16e2a9b5c5c597ff4294e6a7caffe55d3852d149 | Dockerfile.dokploy + matching state-store releases |
| nezarYousef/EduPredict | b92197d1851e514c901176a94762836495698d8f | Dockerfile |
| nezarYousef/question-generator-ai | d357100c56a7f3491b3265330bbfb8b1aa4de6b3 | Existing Dockerfile with revision/health metadata |

These are source baselines, **not claims of live revisions**. Local candidate commits must pass both existing CI and new Container validation before release; use the resulting image digest and full commit in the release record. Never deploy a mutable main/latest reference. See changed-files.json for exact new/modified paths and provider candidate SHAs.

## Compatibility findings and smallest fixes prepared

1. Mixed production revisions remain unresolved by this local work. Fresh accessible Render history still showed backend 8475d0e4f98f52bd5f5ce71d2f1c8cf9651a15e4 (deploy dep-db0vn1dg1s2s73fsmje0) and Predict b92197d1851e514c901176a94762836495698d8f (dep-db5957avcj2c73efigr0). Prior Vercel/Quiz/Lecture/Chat observations are historical evidence; their current live commit/key equality is not newly certified. No production repair is claimed.
2. The candidate backend privately calls predict:8000, quiz:10000, lecture:10000 and chatbot:8000. Quiz uses the independently deployed private fork, not an assumed bundled endpoint. Exact gateway/provider key pairs and wire headers are in ENVIRONMENT_AND_CICD.md. Values have not been retrieved or matched. Synthetic contracts validate code compatibility, not live credentials.
3. Backend boot no longer depends on executing migrations in the new image. The migration image refuses to do anything by default and remains a separately authorized operation. No migration or SQL file was edited or added.
4. Lecture jobs/cache/media get an optional absolute mounted root; unset behavior remains identical. Legacy /app media aliases are preserved in the new image. Existing jobs, key fingerprints, arbitrary paths, visual files and callback state must be inventoried and reconciled before import. Merely building a fresh image cannot preserve inaccessible state.
5. Existing Lecture PDF support gets Chromium/fonts/native dependencies and Linux regression gates. Earlier local browser failures did not reproduce; Linux sandbox/CDN behavior remains unverified. See LINUX_PDF_READINESS.md. No renderer feature or sandbox is disabled.
6. Frontend routes API and Oral WSS through a single HTTPS ingress. Backend trusts exactly the two reviewed proxy hops; topology/client-IP spoof tests remain mandatory. Callback HTTP on the private bridge requires explicit existing CALLBACK_ALLOW_HTTP configuration and retains the signed callback; otherwise use verified HTTPS.
7. Existing Phase1 no-Apply-as-Actual, authenticated prediction read/write semantics, scoped chat history, owner isolation and registration boundaries remain unchanged. The protected model SHA256 is 29dcd923ff9024a9966f84c8c9f5ff5fca71d0f6daf94d75fc498a9d2ae35757. No academic records, applied migrations, model artifacts or two historical scenario applications were altered.

## Actual local validation

| Check | Result | Limits |
|---|---|---|
| npm run check | PASS: 279 backend + 176 frontend tests, lint and build | Windows dependencies; not Linux image or live browser |
| Main lecture-study Python suite | PASS: 15 | Existing optional worker integration remains blocked |
| Lecture full suite | PASS: 478 + 165 subtests; 8 skips | Seven DB skips covered below; private L01/L08 fixture unavailable |
| Lecture isolated PostgreSQL18 suite | PASS: 30 | New disposable loopback fixture; stopped after run; no production connection |
| Chat suite | PASS: 762, 2 skips | Local Python3.10; Docker target3.12 remains unverified |
| Predict suite / parity | PASS:149 /120 exact cases | AST/SQL parity and model hash checked; Linux execution pending |
| Quiz suite | PASS:55, 2 skips | Native Linux fixtures still require execution |
| Gateway/provider contract probes | PASS: all four | Synthetic keys, mocked stores/AI; no paid calls or real records |
| New preparation/release safety tests | PASS:18 | Offline negative checks; no Dokploy call |
| New Lecture path tests | PASS:3 | Included in full run; strengthened rejection-message assertion rerun |
| Compose CLI / invariants | PASS:11 manifests | Official Compose5.6.0 config only; synthetic interpolation; service env-file resolution deliberately disabled |
| Linux Docker image/build/runtime | UNVERIFIED / BLOCKED | Host has no Docker engine/WSL distro; no remote CI dispatch |

Detailed timestamps, exit codes and local log hashes: validation-evidence.json; final parser output: compose-validation.json; tool checksum: tooling-evidence.json. Python dependency deprecation warnings remain; no test failure was hidden. All test data was isolated/synthetic. Existing private logs/backups are not copied into Git.

## Access and unavoidable dependencies

All five source repositories are locally accessible, including the private Quiz fork via the existing authorized Git credential manager. Provider code can be reviewed and later submitted through normal PRs. No additional source access is assumed.

Existing connected hosting access does not establish full Lecture/Chat state export or control. Current live full revisions, matching service secrets, Mongo/Qdrant source versions/topology/grants, unpublished corpora/index profiles, complete Lecture files/pending work and original worker machines remain UNVERIFIED. Production independence under our accounts requires authorized state export/import and custody, not merely repository access. No owner was contacted and no existing secret was retrieved.

Target VPS access/Dokploy version, registry permissions, off-server unattended uploader and alert destination have not been established. These block target operation, not local artifact review. Synthetic staging can proceed after separate authorization without importing real student data; full migration cannot bypass these state gates.

## Deployment / rollback / approval checkpoint

Exact procedure is STAGING_RUNBOOK.md: reviewed same-SHA CI and immutable images → approved isolated host/networks/volumes → compatible stores → verified synthetic fixtures or separately restricted restore → private providers → backend → frontend → drained/reconciled optional workers → TLS/WSS/auth/ownership/data-invariance/recovery/load acceptance. Application updates affect one release unit and retain all external volumes. Production and staging use independent environments, networks, credentials and state.

Rollback changes only the affected service to the last **secured compatible** image/config. Stop admission and drain Oral exams/Lecture work first; single-process state prevents an unqualified zero-downtime promise. Do not restore a database for an app error, run down migrations, revert to the unsafe old gateway, or reconnect a stale Render DB after target writes. Fence/reconcile writers before any data rollback. Initial releases are manual; future CI-gated automatic staging is prepared but disabled.

**Next safe action:** review these local branches, then separately authorize safe publication/Linux container CI after checking current hosting branch/preview triggers. Do not push blindly to a repo whose preview behavior is unknown. Resolve Linux failures and state-access gates; select the approved target host and synthetic scope. The next production-affecting checkpoint must name exact images, host/environment, configuration references (no values), state/backup evidence, writer/admission plan, cost ceiling and rollback set. This report grants no such approval.

## Expiry, sizing and roadmap

Recommend **8vCPU /32GB RAM /400GB NVMe**, with off-VPS CI builds and measured heavy-job concurrency. Core memory ceilings total14.75GiB; optional local AI may need64GB/GPU. Storage remains conditional on actual provider-state sizes. See VPS_SIZING.md.

Preserve the verified October10 encrypted snapshot and independent copy. Recurring daily encrypted backups, independent download/checksum, monthly Linux restore and alert delivery are still pending. Render expiry is October28 19:34:52UTC; decide continuity by October21 and verify it by October26. If the target is not accepted, seek a separately approved extension of the existing Render database rather than an unsafe rushed cutover.

ASTRA_ROADMAP_STATUS.md retains original Phases0–8 and dependencies. Phase0 operational recovery/continuity and Phase1 live configuration are incomplete; Phase2 schema/delivery, Phase3 identity/usage and Phase6 workspaces remain future work. Networks/volumes are environment-scoped and support later unified identity, Personal/Organization workspaces, RBAC, subscriptions/quotas and scoped knowledge without per-tenant infrastructure. No new business abstractions were introduced.

## October 12 publication review

See [PUBLICATION_REVIEW.md](PUBLICATION_REVIEW.md) for the current publication verdict, review fixes and Linux CI limitations. New container CI runs on codex/dokploy-staging-preparation; no production deployment workflow is enabled. Lecture Dokploy sets VISUAL_NOTES_AUTO_INIT_SCHEMA=false; its existing schema must be prepared/restored separately.
