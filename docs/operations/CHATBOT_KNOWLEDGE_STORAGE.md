# Independent shared-knowledge review — 2026-10-24

Reviewed Chatbot `8612a45d040aa94f21561ea57aa187eb41e767ad` and platform `2722c71fcd385a38cd734b0c001963103f7f2188`, without reading live records or credentials or changing the worktrees/runtime.

## Findings

1. **Long-lecture chat contract mismatch.** `backend/src/lectureTools/index.js:54` budgets 40 chunks of 1,500 characters, then line 57 joins them with three-character separators. A long transcript can produce 60,117 characters. Chatbot `app/models.py:35` accepts at most 60,000 characters, so otherwise valid long-lecture Ask requests return 422. Budget separators inside the existing 60,000 limit and add a regression that validates the final serialized transcript length.
2. **Replacement fails at the supported 100-document quota.** Chatbot `app/api.py:189` calls ordinary upload while the old shared document is active; `app/service.py:33` refuses uploads at 100. Replacing an existing document must reserve a validated replacement slot rather than count it as document 101.
3. **Interrupted shared replacement is not atomic.** The new document becomes active inside upload, and only afterward `api.py:193` tombstones the old document. A process crash between those two writes leaves both source versions active after restart. A durable replacement marker/finalization protocol or atomic metadata publication is needed before claiming crash-safe replacement. This is a consistency issue, not a demonstrated privilege bypass.

No cross-student or shared-administrator privilege bypass was found in the reviewed paths. Shared management uses a separate signed audience/purpose, canonical Backend admin authorization, a short token lifetime, and server-derived shared scope. Personal and shared Mongo filters and Qdrant filters stay separate. Deleted sources are rechecked before returning/persisting an answer, and source-dependent history is filtered again on later reads. This review is not a complete penetration test.

## Physical storage architecture

New uploads retain original bytes as the MongoDB document's BSON binary `original` field. The application does not create a named original-file path in its ephemeral root. Metadata, extracted chunks, ownership/publication state and conversations live in the dedicated `edufusion_chatbot_staging` Mongo database. Older documents created before original-byte retention can legitimately have no downloadable original.

The Mongo Docker volume is `edufusion-staging-chatbot-mongo-data`, mounted at `/data/db`. The verified host mountpoint is `/var/lib/docker/volumes/edufusion-staging-chatbot-mongo-data/_data`. Those files are Mongo/WiredTiger database files, not one file per original upload; retrieve an original through the authenticated download API instead of modifying database files.

Qdrant volume `edufusion-staging-chatbot-qdrant-data` is mounted at `/qdrant/storage`; its verified host mountpoint is `/var/lib/docker/volumes/edufusion-staging-chatbot-qdrant-data/_data`. Qdrant stores embedding vectors and scoped identifiers, including mode/owner/document/chunk/profile. It does not store the original bytes or source text. A vector-volume-only backup is insufficient.

Application rebuilds/recreation must retain those two external volume names. Do not run `docker compose down --volumes`, Docker prune, or an initialization script against a replacement empty database. Existing application recreation evidence should compare Mongo/Qdrant container IDs and original/vector hashes, with no provider request needed.

## Consistent backup procedure

A raw tar of a live Mongo/Qdrant data directory is **not** a reliable database backup. Use either authenticated database-native snapshots with a coordinated publication boundary or the following short, explicitly scheduled cold-backup procedure. No backup/stop operation was executed in this review.

1. Select a root-owned backup directory outside both volume mountpoints, mode 0700, using a unique timestamp. Disable new application admissions during the maintenance window; ensure no accepted upload/generation remains in flight. Do not expose gateway/API/database passwords.
2. Record the existing Compose file, application image ID/source revision, Mongo/Qdrant image digests, full container specs and volume metadata into root-only files. Private environment files/public/private signing-key files must be backed up encrypted or under the existing private backup policy; do not print them or upload them as CI artifacts.
3. Stop only `edufusion-staging-chatbot`, then cleanly stop `edufusion-staging-chatbot-mongo` and `edufusion-staging-chatbot-qdrant`. Verify they exited cleanly. Leave Backend, PostgreSQL, LectureScribe and other workloads running. Do not remove any container/volume.
4. Resolve each mountpoint using `docker volume inspect`, then verify its resolved path equals the expected named-volume `_data` directory. Archive each stopped volume separately with numeric ownership, permissions and timestamps preserved. Hash the resulting archives and save a manifest containing image digests, volume names, file sizes, checksums and tool versions. Protect the archives as sensitive: the Mongo backup includes every document original and conversation.
5. Start the same Mongo/Qdrant containers; verify local readiness/authentication, then start the same Chatbot container and verify `/live`, `/ready`, shared-document metadata and private student isolation without generating or embedding anything. Verify prior container/image/volume identities. Record downtime and verification results.
6. Copy the encrypted archives/manifest to a separately protected backup destination controlled by the owner. The live OVH disk alone is not protection against VPS/disk loss. Retain existing backups until a restore test succeeds.

## Restore verification and activation

Never test restore by overwriting the live volumes. Verify archive checksums, create separately named staging restore volumes, populate them with numeric ownership preserved, and start isolated Mongo/Qdrant containers using the exact backed-up image versions and existing secret policy. Use an internal network, no published ports, no application/provider network egress and bounded resources. Verify database document/original hashes, vector counts/dimensions/profile and representative ownership-filtered queries. Do not enumerate or print document text.

Only after a successful restore test and an explicitly selected recovery window should the operator stop the Chatbot application and switch its storage mounts to the restored volumes. Retain the original volumes intact as rollback. Update the saved Dokploy/Compose metadata and verified rollback specification together; otherwise a later deployment can silently reconnect the old volumes. Cross-database recovery must restore Mongo and Qdrant from the same publication checkpoint. An inconsistent pair must not trigger an automatic paid reindex.

## Management interface

The platform implementation exposes Shared Knowledge Base on `/dashboard/admin/chatbot-files`. Administrators can upload a supported text document, inspect extracted text, download the retained original, rename, replace and delete it. Only general Chatbot retrieves shared sources; personal document mode remains owner-scoped. Document processing uses the configured paid embedding provider, so a production/shared-corpus import is distinct from non-billable management and requires the owner's authorized operational scope.
