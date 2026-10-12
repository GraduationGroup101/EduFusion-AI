# Restricted 8GB staging profile — 2026-10-12

Target supplied by the user: Ubuntu 24.04 amd64, 4 vCPU, advertised 8GB RAM, 75GB NVMe, hosted generative AI/ASR/embedding/reranking APIs, no production traffic. This is an early Astra Phase 4 packaging subset. No Phase 2/3 schemas or identity changes are included. Existing LightGBM prediction remains local CPU inference; its artifact/features/numbers are unchanged. No local Whisper, Ollama or GPU inference is added.

## Concrete profile

Use deploy/dokploy/low-resource/*.compose.yaml and their matching placeholder-only *.env.example templates. Ten independently released units; all are image-only, with no build directive. sources.json records each copied base manifest's exact repository, local SHA and hash. Existing larger manifests remain available for comparison; do not mix their resource assumptions into this profile.

| Unit | Memory limit MiB | CPU ceiling | Notes |
|---|---:|---:|---|
| frontend | 64 | .25 | Nginx, same-origin API/WSS |
| backend | 384 | 1 | One Node process, heap ceiling 256MiB; Oral Exam included |
| admission | 64 | .25 | Private Nginx PDF/OCR concurrency gate |
| lecture | 1536 | 1.5 | Single Uvicorn and existing executor worker; JOB_MAX_ACTIVE=1; shm 512MiB |
| quiz | 640 | 1 | One Uvicorn; existing 40s disposable extraction timeout and 4MiB upload bound |
| predict | 512 | .75 | One process, unchanged model; BLAS/OpenMP threads already 1 |
| chatbot | 640 | 1 | One process, RAG_MAX_INFLIGHT=1; preserve retrieval/embedding/rerank profile |
| postgres | 768 | 1 | PG18, shared_buffers=128MB, work_mem=4MB, max_connections=40 |
| mongo | 512 | .5 | WiredTiger cache .25GiB; source-compatible version required for imports |
| qdrant | 512 | .5 | Synthetic small corpus only until actual collection size is known |

Total application/store limits: **5632MiB (5.5GiB)**. On an actual 8192MiB host, 2560MiB remains for OS, Dokploy, Traefik, Dokploy's own PostgreSQL/Redis and headroom. Advertised RAM is not Linux MemTotal: verify /proc/meminfo, baseline control-plane use and cgroup limits before admission. If less than 1792MiB remains outside these limits, or control plane approaches that budget, stop the full-stack test and adjust capacity/profile through review. This reserve is an estimate, not a measured Dokploy budget. CPU ceilings sum above 4 vCPU and are not reservations; heavy operations must be serialized. memswap_limit equals mem_limit; swapping cannot hide an oversized application. shm/tmpfs consumption is part of the cgroup memory limit, not additional free RAM.

No local builds on this VPS. GitHub Actions builds each service for linux/amd64, with full SOURCE_REVISION labels; retain same-SHA CI, dependency inventory, scan and image digest. Approved registry publication/credentials are a separate checkpoint: none exists from this task and no image was pushed. Use repository@sha256 references, not latest/branch tags. Dokploy pulls reviewed images without building, with Auto Deployment/webhooks OFF. Images for applications come from independent repos; the small admission image and Qdrant wrapper come from EduFusion. Keep old/new compatible image digests available. No deployment requires merging PR #37.

## Bound existing heavy work without rewriting it

Backend's low profile calls http://admission:10000 for Quiz and http://admission:11000 for Lecture. The private admission proxy forwards original method, URI, body and service/owner headers. It never creates credentials or skips provider authentication. A shared Nginx limit_conn zone admits one /generate or /visual-notes/jobs/{id}/export.pdf request at a time; excess requests receive 429, health and polling are outside that budget. Health of admission is distinct from provider readiness. It introduces no new public endpoint or host port.

JOB_MAX_ACTIVE=1 also bounds Lecture's asynchronous queued/running transcription work, which is not bounded by an HTTP connection after 202. A PDF/OCR request may overlap the single lecture job, so target-host peak tests must include this combination. Visual-notes generation uses a separate existing mechanism; its processing worker is not implicitly started. Full visual ingestion/approval is outside first core staging acceptance until that worker is explicitly enabled and budgeted. Existing notes/PDF export is retained. Direct private operator requests that bypass admission must be serialized; never expose provider ports publicly.

Chat's existing semaphore uses RAG_MAX_INFLIGHT=1. OCR compressed file size does not bound page count or decoded-image memory; first staging accepts reviewed synthetic one-page/small fixtures only, not arbitrary public uploads. No extraction or renderer behavior is changed to conceal OOM or browser failures. No silent fallback to a different model or retrieval mode is allowed. Oral admission/load must be measured with synthetic fixtures; no new production quota architecture is implemented.

## Storage and staging order

75GB advertised is approximately 69.85GiB before partitioning. Provisional disk budget: OS/control plane 14GiB, two retained release-image sets 12GiB, authoritative volumes 12GiB, media/OCR scratch 4GiB, WAL/log growth 4GiB, free/restore margin at least 18GiB (64GiB total). Measure actual image sizes and provider state before accepting these numbers. Unknown provider archives can exceed the entire budget. This capacity is plausible for a small synthetic lab; it is not approved for full historical imports. Large protected restores should use separately approved isolated operator capacity, not compete with the lab.

Persist external named PG18 parent /var/lib/postgresql, Lecture registry/cache/media, visual files, Mongo data/config, Qdrant data/snapshots and Chat disk index. Never down -v, prune volumes, create replacement empty production state or rebuild embeddings as a shortcut. PostgreSQL bootstrap of a new labelled synthetic database is distinct from application migrations; all application migrations/visual schema provisioning are explicit authorized operations. Backend image lacks the migration runner; Lecture sets VISUAL_NOTES_AUTO_INIT_SCHEMA=false. Chat may initialize existing application indexes/state at startup; this is a reason to deny it access to source production stores during rehearsal.

1. Approve host setup, registry/artifacts and isolated data/access/cost scope. Record actual RAM/disk/kernel/AppArmor and pinned Dokploy/Docker versions. Firewall SSH/dashboard to operators; stage HTTPS/WSS access restriction; no production DNS change.
2. Create only named staging networks/volumes and store bootstrap configuration. Start PostgreSQL, then Mongo and Qdrant; verify health, actual cgroup ceilings and persistence after replacement. Match source versions only if an import is separately approved; a synthetic empty store is labelled accordingly.
3. Explicitly authorize and prepare synthetic schemas/fixtures offline. Do not run a generic historical migrator automatically. Verify readiness against those fixtures.
4. Start Predict and Quiz, then Lecture and Chat (safe synthetic configuration, no restored pending jobs/callbacks). Health, provider authentication and ownership must pass.
5. Start admission, secured backend, frontend last. Confirm internal DNS, trusted Host to Quiz, callback HMAC/private HTTP allow setting, forwarding headers, HTTPS and Oral WSS upgrades/reconnect.
6. Keep optional lecture-study and visual workers/schedules OFF unless separately accepted. No heavy restore/backup/build alongside an exam or PDF/OCR test.
7. Measure peak cgroup memory, OOMKilled, CPU, disk scratch and free space under the bounded synthetic combination; finish recovery and restart tests. If limits fail, retain failure evidence and review capacity rather than weakening tests.

For each independent Compose unit, supply its own staging environment, run config validation without exposing values, then a separately approved Dokploy manual deploy. Automatic cross-unit depends_on is unavailable; an operator verifies each store/provider readiness before the next unit. Inspect actual generated networks: only frontend may reach Traefik ingress. Disable Dokploy's automatic isolated-network injection for these deliberately cross-unit external networks and inspect final networking; never inject ingress into stores. Runtime command, mounts and identities remain pinned in release evidence.

Rollback: drain heavy work and exams, stop only the affected application unit, restore its previous compatible immutable image/config using the same named volumes, verify health/auth/ownership and re-admit staging. No schema changes in this preparation, so no down migrations. Do not roll stores backward across incompatible database versions. OOM tests may fail jobs; preserve their evidence and use new synthetic fixture IDs, never repair historical records. Stop the stage instead of substituting a weaker pre-security gateway.

Official references: [Dokploy installation](https://docs.dokploy.com/docs/core/installation), [Compose networking utilities](https://docs.dokploy.com/docs/core/docker-compose/utilities), [Compose domains/prebuilt images](https://docs.dokploy.com/docs/core/docker-compose/domains), [Docker service memory/shm options](https://docs.docker.com/reference/compose-file/services/).
