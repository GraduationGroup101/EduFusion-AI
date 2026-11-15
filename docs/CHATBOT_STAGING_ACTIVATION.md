# Chatbot staging integration

> **Dated activation plan, not current runtime inventory.** The original NOT-deployed status and setup sequence below apply to their recorded review. [Current architecture](current-architecture.md) and [source evidence](architecture-evidence.md#chatbot) cover the current canonical service, explicit OpenRouter embedding contract and storage ownership. Do not infer present deployment or provider readiness from this historical plan.

Status on 2026-10-23: implemented on development branches; NOT deployed.
Paid model, audio and transcription acceptance is PENDING MANUAL.

## Identity contract

Set CHATBOT_IDENTITY_MODE=rs256 only with a verified private Chatbot origin in
CHATBOT_API_URL, CHATBOT_JWT_ISSUER, CHATBOT_JWT_AUDIENCE=edufusion-chatbot and
CHATBOT_SIGNING_KEY_FILE pointing to a read-only mounted RSA private key (2048+
bits). Only the Backend holds the private key; Chatbot mounts the public key.
Never use a browser token or legacy Render gateway as this service identity.

The active canonical account determines a namespace-separated subject and
personal workspace. Short-lived RS256 provisioning tokens use a distinct
audience and may only create an absent individual grant. Revoked grants are
never reactivated and institutional grants are never rewritten. Each operation
reloads the grant. The browser always uses same-origin /api/chatbot.

General tutoring and document retrieval are explicit modes. Academic questions
remain in the existing academic assistant. General history never contains
document-derived turns; document history retains revocable source provenance.
Uploads are raw binary, limited to 2 MiB. Transcript imports require ownership
before reading one existing cached transcript; they never start transcription.

## Activation prerequisites

1. Confirm sustained acceptable host CPU/load/steal and responsive Docker,
   not merely Swarm leader status. The last audit observed 36–37% steal, a
   container-list timeout and intermittent Backend 502s. Do not deploy then.
2. Reinspect and privately back up existing Dokploy application/Compose records,
   images, environment, mount and network specifications. Keep Auto Deploy off.
3. Finish LectureScribe first. Its saved zero replicas protect against Dokploy
   Reload dropping hardening. Standard Reload is not a supported activation
   method until the reconstructed service preserves all required settings.
4. Provision dedicated MongoDB and Qdrant with named persistent volumes,
   authentication, resource limits and private networking only. Use database
   edufusion_chatbot_staging and collection edufusion_chatbot_staging_v1. Never
   discover or import old IUG data. Verify backups and synthetic persistence.
5. Select and verify an embedding endpoint/model contract explicitly. The
   current adapter expects task-aware embeddings and exact configured dimensions;
   an arbitrary OpenRouter endpoint must not be assumed compatible. Changing
   embedding model/dimensions requires a new matching profile and collection.
6. Build pinned, reviewed revisions, verify non-root/read-only root/capability
   drop/no-new-privileges/resource limits; validate /live and /ready, JWT
   audience/issuer/expiry, revoked grant and two synthetic-user isolation.
7. Attach the Backend to the service private network, mount the signing key,
   preserve EduPredict/Oral/Question Generator settings and rollback image.
   Deploy one service at a time; verify frontend and accepted integrations.
8. Real model answers, embedding uploads, Arabic/English audio and transcription
   are manual acceptance only. Infrastructure readiness is not AI verification.

No protected PostgreSQL migration or permission change is required by this
adapter. No runtime secrets belong in this document or repository.
