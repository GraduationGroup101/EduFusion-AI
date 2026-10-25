# EduFusion Shared Knowledge Base — operator guide

## Add and manage documents

1. Sign in to **https://staging.edufusion.tech** with an existing administrator account.
2. Open **Academic Chatbot** in the administrator sidebar, or visit `/dashboard/admin/chatbot-files`.
3. In **Shared Knowledge Base**, select **Upload shared document**. Choose a nonempty UTF-8 TXT, MD, JSON or text PDF, up to 2 MiB. Image-only PDFs are not supported by this Chatbot parser; the separate Question Generator retains its OCR pipeline.
4. Wait for processing to finish. The document appears with its title, original byte size and indexed chunk count. A failed request is not automatically resubmitted. Uploading/replacing uses the configured embedding provider and incurs its usage charge.
5. **View text** shows the extracted indexed text. **Download original** returns the uploaded bytes through the authenticated Backend. **Rename** changes the display title without re-embedding. **Replace file** indexes the replacement before publishing it; a failed replacement keeps the previous source available. **Delete** requires confirmation and removes it from retrieval, original downloads and source-dependent history.
6. Signed-in students use **Academic Chatbot → General tutoring and shared knowledge**. Relevant published shared sources can be cited. **My documents** remains private to the signed-in account; uploading there does not publish a shared document.

Only canonical administrators may upload, replace, rename or delete shared documents. The Backend verifies the active account on every request and issues a separate 45-second shared-management token. A student-supplied role or owner field cannot grant management access. The shared collection is intentionally empty after the synthetic acceptance test; no legacy corpus was migrated.

## Storage on OVH

All originals, metadata, chunks, conversations and vectors reside on the OVH VPS. There is no dependency on Basem's document storage.

| Data | Location |
| --- | --- |
| Original uploaded bytes | BSON binary `original` field in MongoDB database `edufusion_chatbot_staging`, collection `documents` |
| Document metadata, extracted chunks, state, owner/scope, replacement markers | Same MongoDB document |
| Canonical grants and conversation histories | MongoDB `grants` and `conversations` collections |
| MongoDB physical storage | Docker volume `edufusion-staging-chatbot-mongo-data`, mounted `/data/db`; host `/var/lib/docker/volumes/edufusion-staging-chatbot-mongo-data/_data` |
| Embeddings and scoped document/chunk/profile identifiers | Qdrant collection `edufusion_chatbot_staging_v1`; source text/originals are not stored in vector payloads |
| Qdrant physical storage | Docker volume `edufusion-staging-chatbot-qdrant-data`, mounted `/qdrant/storage`; host `/var/lib/docker/volumes/edufusion-staging-chatbot-qdrant-data/_data` |

MongoDB's physical files are database/WiredTiger files, **not one named file per uploaded PDF**. Use **Download original** to retrieve the original; do not edit files inside the volume. Older private uploads created before original-byte retention may have only extracted chunks, so a missing old original must not be reconstructed or claimed to exist.

The two storage containers and external named volumes are independent of application image rebuilds. Acceptance verified the original-file, metadata and actual 1536-dimensional embedding hashes across application recreation, then verified the retained state across a subsequent application image update. MongoDB/Qdrant were not recreated. Deletion of the synthetic shared fixture was verified in both stores afterward.

## Processing and retrieval

The existing bounded parser converts text/JSON/text-PDF content into contextual chunks. Original bytes are retained locally; chunk text is sent to the configured `openai/text-embedding-3-small` endpoint, and normalized 1536-dimensional vectors are persisted in Qdrant with the configured profile. MongoDB publication moves pending data to active only after vector insertion. Shared replacements use durable publication markers so interrupted cleanup does not expose both versions or revive an old source after deleting a successor.

General-chat retrieval selects only the server-derived shared scope. Private document retrieval uses the canonical individual owner; institution/course scopes remain separate. Both Mongo authorization and Qdrant filters apply before ranking. Answers combine dense retrieval with lexical ranking and retain source provenance. Deleted/replaced sources are reauthorized before response/history reuse. Empty shared knowledge still permits ordinary general tutoring; it does not fall back to a legacy corpus or another student's files.

AI processing uses the existing external model providers. **Document storage remains on OVH**, but embedding/answer requests necessarily transmit their bounded input to the configured AI provider. Secrets never reach the frontend.

## Back up and restore

Keep MongoDB and Qdrant from the **same publication checkpoint**. A raw archive of a live database directory is not a reliable backup.

The committed operator script is `deploy/staging-cicd/backup_shared_storage.py`. Use the root-owned OVH helper at `/usr/local/lib/edufusion-staging-cicd/backup_shared_storage.py`, during a short staging maintenance window with no in-flight upload/generation. It holds the same global lock as automated staging releases, so a backup and deployment cannot run together:

```sh
sudo python3 /usr/local/lib/edufusion-staging-cicd/backup_shared_storage.py --execute --maintenance-approved
```

It stops only the Chatbot application and its two stores cleanly, archives both verified volume paths with ownership preserved, records hashes/private specs under `/var/backups/edufusion-shared-knowledge/<timestamp>/`, then starts the **same containers** and checks local readiness. It never deletes volumes or requests AI. The archives include document originals and conversations: keep the directory root-only and copy encrypted backups to a separate owner-controlled backup destination. Do not place them in Git or public CI artifacts.

To restore: verify both archive checksums, populate **separately named restore volumes**, and boot isolated storage containers using the recorded image versions and secret policy, with no public ports or provider egress. Verify original-byte hashes, metadata/vector counts, dimensions/profile and ownership filters. Only after that restore test and a selected recovery window, point the Chatbot at the restored volume pair. Retain the original volumes and preceding image/spec as rollback. Update Dokploy's saved Compose metadata to match. Never run `down --volumes`, prune, or overwrite the original volumes.

The backup script and restore procedure are reviewed and tested offline; a cold-backup/isolated-restore exercise has **not** been executed in this continuation. Application recreation/image-update persistence was exercised without restarting the stores. Do not treat deployment persistence as a completed backup recovery drill.
