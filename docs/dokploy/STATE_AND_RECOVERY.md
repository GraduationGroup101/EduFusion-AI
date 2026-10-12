# State preservation, backups and server-loss recovery

All commands below are future operator procedures. No production copy, new credential, migration, scheduled task or backup upload was performed in this preparation.

## Authoritative state inventory

| Store | Persistent target | Preserve and verify before application startup |
|---|---|---|
| Main PostgreSQL 18 | external POSTGRES_DATA_VOLUME → /var/lib/postgresql | 24-table baseline, view, IDs, academic evidence, both historical scenario applications, schemas, grants/roles, sequences, migration ledger, database locale/extensions |
| Learning PostgreSQL, if used | separate logical database/role | study_* tables/jobs/usage/embeddings; actual live catalog and consumer status UNVERIFIED |
| Visual-notes PG/SQLite | separate logical visual DB; visual volume for file fallback | vn_requests/vn_lectures/vn_assets/vn_workers, reviews, pending approvals, versions; no boot-time schema conversion |
| Lecture state | external LECTURE_STATE_VOLUME → /var/lib/lecturescribe | jobs.json, transcript_cache.json, OutputForWhisper, OutputForOllama, downloads; file hashes, persisted job paths, key fingerprints and owners |
| Visual notes files/worker | external VISUAL_STATE_VOLUME → /var/lib/visual-notes | data, jobs, work, source videos, manifests, assets, outputs, reviews and partial processing; original processing computer inventory |
| Chat MongoDB | MONGO_DATA_VOLUME + MONGO_CONFIG_VOLUME | main/uploaded/runtime DBs, collections, indexes, users, sessions, source catalogs, permissions, publication state and embedding indexes |
| Chat Qdrant | QDRANT_DATA_VOLUME + QDRANT_SNAPSHOTS_VOLUME | collections/shards, point IDs/vectors/payloads, dimension/distance/profile metadata, aliases, source-version references |
| Chat disk index | CHAT_INDEX_VOLUME → /var/lib/chatbot/index | disk index and governance snapshots even when fallback; same INDEX_BACKEND/VECTOR_BACKEND and embedding profile |
| Optional model stores | LECTURE_MODEL_VOLUME; separately inventoried Ollama/Whisper artifacts | exact model/hash, tokenizer, revision and vector dimension; never download a different model silently |
| Secrets/control plane | separate protected custody | app JWT/session/admin/provider keys, key overlap, signed callback continuity, Dokploy config/registry references, SSH recovery and backup recipient/private identity custody |

Lecture's optional LECTURE_STATE_DIR defaults to legacy paths when unset. The Dokploy image directs registry/cache/media to its mounted directory; /app/OutputForWhisper, /app/OutputForOllama and /app/downloads aliases preserve common historical /app absolute and relative paths. This does not prove all live paths match: inventory arbitrary/Windows/other-host paths before import. Do not alter historical ownership or job JSON automatically. The API remains one process and may resume queued work at startup. In-memory callback deliveries are not a durable queue; drain or preserve the original sender until reconciled.

No application image contains historical provider data or credentials. The new Lecture image excludes deploy_data; restore its existing contents into the mounted visual data directory instead of replacing it with an empty reader bundle. Chat keeps its original Mongo/Qdrant engine; nothing in this task switches legacy/shadow/qdrant mode, rebuilds an index, republishes a catalog or re-embeds data.

**Existing access is insufficient to migrate Lecture/Chat state independently.** Code access is verified; their actual hosting/state grants, current file inventory, Mongo topology/version and Qdrant version/snapshot/export rights are not. A fresh empty provider is prohibited as a production substitute. Synthetic new stores are permitted only in an explicitly labelled isolated staging environment.

## Existing verified backup

The October 10 main PostgreSQL recovery evidence remains valid for its captured snapshot: run edufusion-20261010T203149Z, 119,517 rows / 24 tables, all constraints/indexes/sequences and 13 ledger records compared, both scenario applications preserved. Ciphertext SHA-256: **062d462fcb4b12c6943194e10bbed67cb1a86c506c48229bfbe4653502c45611**. Independent private Drive copy and separately held age identity were verified in the earlier task. Neither that archive nor its identity was opened or changed here. This is not evidence of continuous backup or provider recovery.

## Proposed recurring procedure (disabled until approved)

- Daily 02:00 UTC: PostgreSQL 18 native custom backup with schema/roles-without-passwords/sequence/ledger manifests. Use a protected service/passfile, not a credential-bearing shell argument. Export a consistent snapshot and use it for pg_dump and all per-table count/hash comparisons; do not claim same-snapshot verification from independent live queries.
- For every academic/learning/visual database, include its own native archive and identity/locale/extension inventory. Do not put dumps or identity files inside Git or application images.
- age-encrypt using the approved **public recipient**, with binary-safe file descriptors/pipelines. Use pipefail and atomic completion markers; a partial stream is never a successful backup. Plaintext temporary work, if needed for verified manifests, must be protected/encrypted and access-restricted. The private age identity never resides on the VPS or in a scheduled job.
- Transfer only ciphertext and its SHA-256 to an independently approved private off-server destination. Existing private Drive destination is approved for encrypted main backups, but unattended uploader authorization on a new VPS has not been established. Do not assume a desktop Drive connector is a VPS service credential. Alternative S3-compatible storage needs destination/access/cost approval.
- Independently download the ciphertext and compare SHA-256. Missing/short/stale archive, failed upload, checksum mismatch or absent completion marker raises an alert. Encrypt provider-state bundles under the same custody policy only after their data/storage permissions are confirmed.
- Proposed retention: 14 daily, 8 weekly, 3 monthly; storage/privacy approval required before activating deletions. Keep the last independently restored archive regardless of a failed new run. RPO target 24h, stale alarm at 26h; no claim that WAL/PITR is configured.
- Monthly and before data-affecting releases: restore an independent ciphertext copy into isolated PostgreSQL 18/Linux with matching extensions and locale, then compare schema, rows, deterministic canonical hashes, FK/CHECK validity, indexes, sequences, grants and exact migration ledger. The existing Windows restore does not certify Linux collation behavior.

Provider consistency: stop/drain writers and capture an aligned multi-store checkpoint. Mongo: use topology-compatible mongodump/mongorestore with authentication/grants/index inventory; oplog consistency is not available for every topology/options combination. Qdrant: source-version-compatible collection snapshots plus a separate alias/config manifest; collection snapshots alone do not preserve aliases. File volumes: quiesced archive/checksum manifest; do not treat a live database filesystem tar as a logical-consistency backup. Dokploy volume backups are supplementary, not proof of cross-store recovery.

## If the VPS dies tomorrow

1. Fence the failed host from traffic/writes; if it returns, it must not rejoin as another writer.
2. Use separately approved replacement Ubuntu capacity. Restore operator access, pinned Docker/Dokploy version, network/volume names and immutable registry artifacts from the release manifest.
3. Retrieve off-server encrypted main/provider snapshots and manifests; verify checksums, decrypt only in the restricted recovery environment using separately held identity.
4. Restore PG, Mongo, Qdrant aliases/profile and all file/model volumes with their original identities/ownership. Verify all counts/hashes/integrity/sequence/grant/ledger and cross-store source references before starting apps.
5. Restore secrets through approved secure references; preserve session/JWT and provider key overlap. No admin reset or student credential rewriting.
6. Start stores → private providers → backend → frontend → explicitly drained/reconciled workers/schedules once. Verify health, authentication, ownership, model parity, callback delivery, Oral reconnect and academic invariance with synthetic fixtures.
7. After separate traffic-switch approval, admit users. Measure actual total RTO (provisioning, retrieval, restores, state reconciliation and verification), not just pg_restore duration. Record any RPO gap and reconcile later legitimate writes before old infrastructure retirement.

## October 28 continuity

Render expiry: **2026-10-28T19:34:52.070797Z**. Select the eventual private same-VPS PostgreSQL 18 target as Astra approved. If a complete Linux restore/cutover rehearsal and single-writer release are not accepted by October 21, seek separate approval to retain/upgrade the **existing** Render database temporarily. Verify continuity no later than October 26 19:34 UTC. Do not rely on a deletion grace period for service availability and do not rush Phase 2 identity/schema changes into the move.

References: [PostgreSQL pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html), [Mongo backup tool](https://www.mongodb.com/docs/database-tools/mongodump/), [Qdrant snapshots](https://qdrant.tech/documentation/operations/snapshots/), [Dokploy backups](https://docs.dokploy.com/docs/core/backups), [Render expiry](https://render.com/docs/free).

Oct12 current access/size evidence and exact recurring procedure: RECURRING_RECOVERY.md. Fresh metadata confirms main database28,915,391bytes and unchanged Oct28 expiry; no new native export or provider-state capture was performed.
