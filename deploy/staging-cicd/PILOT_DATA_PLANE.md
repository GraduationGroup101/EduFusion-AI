# Staging pilot stores and private connections

> **Transition status — 15 November 2026:** [Current architecture](../../docs/current-architecture.md) takes precedence for the pilot decision. PR #94 verified an isolated OVH PostgreSQL 18.6 rehearsal with synthetic data; it did not establish accepted live auxiliary stores, service logins or paid inference. The intended pilot uses hosted APIs and no independent Financial Witness/signatures; [Draft PR #95](https://github.com/GraduationGroup101/EduFusion-AI/pull/95) is implementing the replacement and is not fully merged or deployed. Preserve historical configuration/journal evidence.

This package covers the existing OVH PostgreSQL 18 instance, two empty
auxiliary databases, and the existing Study worker. It does not run academic
migrations, modify Migration 037, publish a database port, change the six
guarded deployment targets, or start paid work.

## Review and rehearse

1. Verify the accepted Backend and LectureScribe image receipts and the
   migration manifest. Obtain the actual LectureScribe
   `migrations/001_beta_video_operations.sql` from the accepted producer
   revision. Its normalized digest must match the certification manifest.
2. Run `pilot_store_rehearsal.sh` with the accepted PostgreSQL image ID and the
   verified LectureScribe migration path. It starts a disposable, networkless
   PostgreSQL instance with tmpfs storage and synthetic TLS/SCRAM credentials.
3. For live DDL, use the existing root-owned approval and release lock
   `/run/lock/edufusion-staging-release.lock`. The installed Backend adapter is
   scoped to the academic database and does not approve auxiliary databases.
   Obtain a separate operator approval record for the exact SQL/package
   digests and intended databases. Preserve the verified encrypted backup
   and password-free role inventory before live work.
4. Run `pilot_store_roles.sql`, then `pilot_store_databases.sql`, as the
   authorized cluster operator connected to `edufusion_academic_protected`.
   The two new databases use `template0`. All new roles start as NOLOGIN.
   If either new database name already exists or a statement fails, inspect the
   retained state before resuming. Do not drop or reinitialize either database as
   a retry.
5. Generate each owner-only migration with `pilot_store_package.py`. Apply
   `learning` under `SET ROLE edufusion_study_owner` in
   `edufusion_staging_learning`. Apply `provider --provider-sql PATH` under
   `SET ROLE edufusion_lecture_trial_owner` in
   `edufusion_staging_lecture_trial`. The packages require exact database and
   owner names, check migration digests, and apply schema and grants in one
   transaction. Record the two ledgers and actual privilege checks.

## Verified TLS and credential handoff

Use native PostgreSQL TLS on the private Docker network with a certificate
whose SAN matches the exact internal hostname in the DSNs. Keep the CA signing
key outside the PostgreSQL container and distribute its public certificate to
clients. Keep the leaf private key root/PostgreSQL-only. Rehearse the same
configuration and preserve the existing academic listener, volume, and
authentication rules. Prepend narrow `hostssl` SCRAM rules matching database,
role and private source subnet, followed by explicit reject rules for the
new roles on all other connections, before existing fallback rules.

After the protected server change passes, issue distinct SCRAM passwords to
the new database service roles through the existing secret custody. Test the
correct CA and hostname, wrong hostname, wrong CA, plaintext rejection, and
cross-database rejection with the actual restricted logins. Never grant
ordinary runtime membership in `edufusion_beta_operator` or
`edufusion_beta_monitor`. Supply `BETA_OPERATOR_DATABASE_URL`,
`BETA_MONITOR_DATABASE_URL` and `BETA_OPERATOR_LEARNING_DATABASE_URL` only to
their intended processes. Supply the CA via `BETA_OPERATOR_DB_SSL_CA` and
`LEARNING_DB_SSL_CA`. LectureScribe's `PRIVATE_BETA_VIDEO_DATABASE_URL` must use
libpq `sslmode=verify-full` and its mounted public CA. Apply any changed service
configuration through the protected same-image workflow. Retain the other
flags, image pins and preflight baselines.

## Study implementation gap and historical Witness checks

Build `backend/Dockerfile --target study-worker` from the accepted Backend
source and verify its revision and immutable image. The worker uses the
existing engine's lexical mode in this image. Use the same reviewed
`LECTURE_STUDY_EMBEDDINGS=false` configuration on Backend when registering
these Study profiles. **Main still calls Ollama; its hosted API migration is pending.** Do not provision local Qwen/Ollama as a Staging prerequisite. The draft Study API work in PR #95 needs completion, review and deployment acceptance. Lexical retrieval does not replace generation. See [Codex follow-up](../../docs/architecture-follow-up.md#lecture-study-hosted-api-migration). For the non-inference database check, run `node scripts/betaStudyWorker.js --check-database` from the
worker image with its restricted Learning credential. This checks encrypted
transport and heartbeat permissions in a read-only transaction without
starting a worker or inference. The normal worker still requires its existing
Study launch gates and independent admission for every model call.

The following paragraph describes the retained historical/main Witness design, not the intended pilot prerequisite. Do not provision it as a workaround for the incomplete PostgreSQL replacement, disable existing guards, or delete prior journal evidence.

Historically, on the independently administered OVH host, the procedure used the existing
`financial-witness/edufusion-financial-witness.service`. Keep the journal on
its private persistent storage, preserve the existing journal and genesis
policy if present, and keep the operator hold in place. Application operators
receive the client token and public verification key. Producers receive
separate consume tokens. A separate financial approver supplies the signed
policy and pricing evidence. The protected finance API's read-only readiness
endpoint compares the journal head and lists current pricing contracts. A
healthy probe grants no work and cannot authorize an enrollment.
