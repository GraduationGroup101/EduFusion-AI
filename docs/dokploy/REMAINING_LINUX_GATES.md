# Remaining Linux gates — 2026-10-12

Preparation is complete locally; publication and Linux execution remain BLOCKED. The user selected tests-only: no WSL/Docker installation. No push, merge, deployment, production configuration change, migration, backup creation or provider-state import occurred. This remains Astra Phase 4 early preparation; Phase 0 operational gates remain open and Phases 2/3 are untouched.

## Publication and source evidence

| Repository | Local starting HEAD | Merged-main baseline | Publication verdict |
|---|---|---|---|
| LectureScribe | fb896d267eb37c2dfba5b89e17b5f54e71a4ab8c | baab7ef488ff78e7cc10dc0398445a19a8196b38 | **BLOCKED**: actual Render workspace not connected; current preview/hooks inventory unavailable. Historical main/previews-Off confirmation remains historical evidence. |
| Chatbot | fe621d847f6ed38a52b89ee46cbef87f42bab40b | 16e2a9b5c5c597ff4294e6a7caffe55d3852d149 | **BLOCKED**: actual Render and Basem Vercel project not connected. Main commit has a Vercel failure status linked to Basem's project; connected Nizar fork is a different repository. |

Fresh Git ls-remote and GitHub Actions review-branch queries: neither review ref exists remotely; both return zero workflow runs. Local gh is installed but unauthenticated. Do not dispatch another branch's checks and describe them as testing unpublished changes. A workflow_dispatch cannot execute code absent from its selected remote ref. No safe remote execution path was established with current access; no CI was triggered.

Chatbot's repository-only git.deploymentEnabled exclusion is exactly codex/dokploy-staging-preparation=false, with no overlapping true rule and main unchanged. This matches current [Vercel documentation](https://vercel.com/docs/project-configuration/git-configuration), but cannot establish unknown hosting hooks. Lecture render.yaml targets main; Chat render.yaml targets codex/cluster2-reviewed/checksPass. These source manifests do not certify live dashboard configuration. Before eventual publication, verify actual linked project/root directory, current branch/previews, every active deploy-capable workflow/hook and pre-push deployment baseline through newly authorized read-only access, then obtain separate push approval.

## Changes in this follow-up

- Lecture Dockerfile.dokploy.tests and its ignore file: include legacy Dockerfile/.dockerignore metadata inspected by tests; add test-only jsonschema dependency. Production image and renderer behavior are unchanged.
- Lecture tests/test_visual_notes_languages.py: report reader timeout/error and __VN_READY__ before dereferencing unavailable DOM. A test-only browser runner exposes Chromium launch stderr and rejects sandbox bypass. The failure remains a failure; no retry, timeout inflation, browser skip or sandbox bypass.
- Lecture tests/test_browser_readiness_diagnostics.py and deploy/tests/test_browser_packaging.py: cover original failure diagnostics and packaging.
- Lecture container-validation workflow: run every browser-test module twice independently, retaining failure, memory.peak and memory.events. Historical fixture-dependent full source suite is a separate gate; no real L01/L08 outputs are imported.
- Chat tests/container_state_fixture.py and test_container_state_fixture.py: guarded disposable-only Mongo sessions/owner isolation, Mongo/disk index caches and Qdrant exact vector/alias checks. Reject foreign URLs, database names and missing explicit opt-in before DB imports.
- Chat deploy/scripts/validate_container_state.sh and container-validation workflow: actual production entrypoint against private disposable Mongo/Qdrant, ready/live and rejected gateway requests, store replacement with retained named volumes, resource/OOM evidence. Cache synthetic 1024-dimensional vectors; no embeddings/chat generation. No change to production embedding/model semantics.
- Main deploy/scripts/validate_provider_state.sh: combined disposable provider startup, volumes, PG18 integration and read-only prepared-schema opening. Main validate_unpublished_providers.sh: repeat every browser module and remove cleanup of a fixed container name never created by that script.

## Actual local results

These are Windows/source checks, **not Linux Docker results**. Exact logs are retained outside Git in the sibling remaining-linux-gates-2026-10-12 evidence directory.

- Lecture targeted boundary/runtime/diagnostic tests: **72 passed + 3 subtests**, 4.69s, one existing Starlette/httpx deprecation warning.
- Chat gateway/governance/Qdrant fake/fixture-guard tests: **25 passed, 1 skipped**, 3.17s. Skip is the explicitly opt-in live Qdrant contract, which requires the disposable service.
- Deployment/preparation tests: Lecture **11**, Chat **8**, main **32**, all passed.
- Actionlint for both changed workflows and bash -n for all three runners: passed. Actionlint shellcheck/pyflakes integrations were unavailable; bash syntax and Python checks are separate, not substitutes for runtime checks.
- Initial code-only full-source attempts failed collection due excluded historical/evaluation artifacts. Chat supplemental attempt: **736 passed, 6 failed, 31 errors, 2 skipped**, 17.25s. Remaining failures/errors reference omitted KB exports, sync payloads, frozen evaluation data, legacy runner code and example environment metadata. No production corpus was copied to satisfy them. This is not a green full-suite result or demonstrated business-code regression.
- First complete Lecture browser-module run: **63 passed, 1 failed, 1 skipped + 28 subtests**, 170.14s. Failure was the synthetic CLI test needing the committed public lecture catalogue metadata omitted by the filtered export. Added the catalogue after checking fields; no transcript/assets/student records were copied. **Final complete browser-module run: 64 passed, 1 skipped + 28 subtests, 285.71s**, one existing warning. Skip: absent private L01/L08 outputs. This single Windows pass does not resolve historical intermittency or certify two independent Linux runs.

Linux build/startup, Python 3.12 dependency compatibility, Chromium sandbox/Arabic fonts/PDF, actual PG18/Mongo/Qdrant connectivity, Linux volume ownership, repeated browser reliability and workload resource peaks are **UNVERIFIED**. Windows has no Docker executable and no WSL distribution. Future Ubuntu workflows are prepared, not published or run. No exact Linux log/run ID exists for these new checks.

## Reproducible Linux commands (execute only after authorization)

Use a dedicated build runner, not the 8GB application VPS. Transfer reviewed code-only contexts from the evidence directory without Git metadata, keys, .env, dumps or provider state. Context manifests record each file hash. Source/evaluation fixtures not in the filtered contexts remain explicitly outside coverage. Keep inherited credentials cleared (runners use env -i). No ports are published; synthetic stores use an internal Docker network. Builds/tagging stay local; no registry publication.

```bash
bash deploy/scripts/validate_unpublished_providers.sh /isolated/lecture-context /isolated/chat-context
# Pull only approved test store images; record resolved immutable digests.
docker pull mongo:8.0
docker pull qdrant/qdrant:v1.18.2
docker pull postgres:18-bookworm
bash deploy/scripts/validate_provider_state.sh \
  lecture-local-fixture chat-local-fixture chat-tests-local-fixture \
  lecture-tests-local-fixture mongo:8.0 qdrant/qdrant:v1.18.2 postgres:18-bookworm
```

For Chat's independent CI, after its two image builds:

```bash
bash deploy/scripts/validate_container_state.sh \
  chatbot:TESTED_SHA chatbot-tests:TESTED_SHA mongo:8.0 qdrant/qdrant:v1.18.2
```

Never replace TESTED_SHA with an untested branch head. Record image revision label, digest, dependency pip check, build time/bytes, test output, cgroup peak/events, OOMKilled and host memory/free disk. Scripts retain uniquely named synthetic volumes, remove only their fixture containers/network, and never prune unrelated data. Inspect retained objects before any separately approved removal. Public CDN downloads are required by PDF tests; no real provider credentials are supplied. A Chromium sandbox failure remains blocking: no privileged mode or --no-sandbox.

The PG fixture initializes schema explicitly for tests; real application startup remains VISUAL_NOTES_AUTO_INIT_SCHEMA=false and backend starts node without its migration runner. Chat's EXISTING auth.ensure_indexes startup backfills missing user_id and creates indexes. Lecture's EXISTING startup resumes queued jobs. Therefore restored production stores must remain application-stopped/outbound-blocked pending writer review; no claim that all provider startup is read-only. Do not initialize an empty store as replacement for production.

## 8GB profile: measured versus estimated

Reuse deploy/dokploy/low-resource unchanged: frontend64, backend384, admission64, Lecture1536, Quiz640, Predict512, Chat640, PG768, Mongo512, Qdrant512 MiB. Total **5632MiB**, nominal host/control-plane allowance **2560MiB**. These are ceilings and estimates, not measured peaks. Lecture shm512MiB counts inside its1536 cap. JOB_MAX_ACTIVE=1, one Lecture executor, shared PDF/OCR admission limit1, Chat RAG_MAX_INFLIGHT=1, optional study/visual workers disabled pending their separate budget gates. Existing local LightGBM CPU inference remains unchanged.

Earlier measured GitHub Linux idle main containers at different caps: backend38.41MiB, frontend3.391MiB, PG29.64MiB. They do not certify current384/64/768 settings or peak system capacity. No Lecture/Chat Linux memory, CPU or image-size measurements exist yet. Require actual MemTotal/control-plane footprint, >=1792MiB host/control margin under the budget gate, no OOM events, bounded combined PDF/OCR/lecture workloads, and measured peak load before capacity acceptance. 4vCPU/8GB/75GB remains a **conditional restricted synthetic staging** recommendation, not proven production restore capacity. Sequential builds stay on CI. Source Mongo/Qdrant/Lecture bytes and corpus-dependent RAM are unknown; the75GB disk assumption cannot certify historical-state import.

## Production-state preservation blockers

| State | Independently verified export/recovery | Remaining preservation gate |
|---|---|---|
| EduFusion PG18 | Oct10 encrypted snapshot + independent copy + isolated restore verified; local ciphertext checksum reconfirmed | Fresh authorized native backup, recurring upload/alerts, target Linux restore, expiry continuity |
| Lecture jobs/transcripts/cache/downloads/output | UNVERIFIED | Actual Render disk/local processing-computer access, paths/owners/sizes, writer/callback inventory and consistent encrypted export |
| Lecture visual-note DB/files | UNVERIFIED | Determine authoritative Neon/SQLite/database source, export rights, paired DB/assets/version manifest and restore |
| Chat Mongo main/uploaded/runtime | UNVERIFIED | Authorized native dump access/topology/version/roles/indexes, collection counts/hashes and isolated restore |
| Chat Qdrant | UNVERIFIED | Snapshot/export permission, actual version/collections/aliases/vector profile/point counts and matched restore |
| Chat disk index/governance files | UNVERIFIED | Actual path/owner/size/export and source-profile match |

Git source and disposable CI stores close none of these production recovery gates. New synthetic staging volumes are separately labeled and never used for production traffic.

## PostgreSQL freshness and expiry

Snapshot started **2026-10-10T20:31:49.350890Z**, backup completed **20:38:42.986829Z**. At this audit it is approximately46 hours old. Existing ciphertext remains1,301,139bytes, SHA256 **062d462fcb4b12c6943194e10bbed67cb1a86c506c48229bfbe4653502c45611**. No decryption/key read or archive mutation occurred. Historical snapshot recovery remains PASS; the proposed24h RPO/26h freshness alarm would currently fail.

Fresh Render read-only metadata: available, PostgreSQL18, expires **2026-10-28T19:34:52.070797Z**. Do not wait for expiry. Obtain a continuity decision byOct21; verify retained source or fully approved replacement byOct26. If VPS/cutover/recovery gates are unfinished, separately approve a Render retention/upgrade bridge. No hosting change is authorized here.

Safest next backup is a separately approved repeat of docs/dokploy/RECURRING_RECOVERY.md: operator supplies an existing protected native PostgreSQL service/passfile location; never extract/construct credentials from hosting env. Read-only exported consistent snapshot, matching PG18 tools, binary-safe pg_dump stream into age using PUBLIC recipient only, encrypted manifest/count/hash/FK/check/index/sequence/ledger evidence, roles/grants without password hashes when authorized. Finish encrypted archive atomically, local checksum and decryption/integrity check using protected custody, upload only ciphertext to the already approved private off-server destination, download/checksum independent copy, isolated PG18 restore with outbound callbacks disabled and all acceptance comparisons. Never copy production data into public staging or print row contents. Credential material was removed after the prior task; fresh native access is unavailable. Render read-only SQL is not a full native backup.

Proposed recurring schedule remains inactive: daily02UTC, stale alarm26h, monthly isolated restore, approved14daily/8weekly/3monthly retention. No task/schedule/uploader credentials or paid storage were created. Unattended off-server upload access and alert delivery require separate approval; desktop Drive access does not establish VPS automation capability.

## First manual isolated Dokploy staging checklist

1. Separate approval for VPS purchase/provision and manual staging operations. No production DNS/branches/webhooks/auto-deploy connection.
2. Resolve safe publication/read-only hosting permissions, then separately authorize branch publication and exact-SHA Linux CI; alternatively approve an independent isolated build host. Obtain green remaining provider gates before representing the entire platform as ready. Registry publication is a separate explicitly approved artifact step; do not build on the application VPS.
3. Pin all compatible images by immutable digest/revision, preserve prior images and reviewed env/volume/network manifest; install Ubuntu24.04/Dokploy under the approved host-hardening runbook. Measure actual RAM/disk/control plane.
4. Create clearly synthetic environment-scoped volumes/private networks. Start PG18 then Mongo/Qdrant; explicitly create ONLY disposable fixture schema/data. Never attach production sources or restore private records into public staging.
5. Run the Linux scripts above on approved prebuilt images, including replacement persistence, auth, ready/live, Arabic/English PDF and two complete browser-module samples. Record all failures rather than retrying to obtain green.
6. Start provider units, private admission proxy, backend (Oral included), frontend/Traefik. Review Dokploy final generated networks/labels so only frontend ingress is public; avoid automatically attaching stores to ingress. Verify rejected direct provider access, same-origin HTTPS/WSS/proxy headers, callback HMAC/private routing and scoped owner tests with synthetic principals. Paid external AI acceptance requires separate authorization; skipped generation is not claimed working.
7. Capture resource peaks/OOM/storage growth under bounded synthetic workloads and restart tests. No auto migrations, no extra replicas or optional workers. Run encrypted synthetic recovery and manual digest rollback against unchanged volumes.
8. Only after Linux/integration/recovery acceptance approve the next staging release. Production-state exports and continuity remain separate Phase0/5 gates; no production migration/cutover is authorized.

Rollback for these unpushed preparation edits: revert only the listed follow-up files/commits, retaining prior reviewed preparation. For eventual synthetic staging: stop affected app, restore previous immutable image/env configuration against the SAME synthetic volume bindings, validate health/auth; no down -v, prune, schema downgrade or academic-data repair.

Local follow-up commit artifacts (unpublished): Lecture **efd32fc1fb2547964cf605f202f4338ae29711d5**; Chat **30fec14ea5ea144f9dc1b3cde4f15550a8cdb8f8**. Source tests described above exercised these file contents before committing; no Linux result is implied. Main guide/runner follow-up commit is recorded in the outside-Git final evidence manifest.
