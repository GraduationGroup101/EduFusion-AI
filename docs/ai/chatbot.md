# Chatbot academic and document assistance

## Routing and knowledge boundaries

The chatbot accepts a bounded question and conversation session identifier. Academic questions about a student's own standing are intercepted by academicAssistant and answered from authorized gateway records. A student's request for another student's records must fail the academic boundary. General university assistance is sent to the configured external chatbot. The general provider must not receive private academic exchanges from the local history scope.

Canonical identity mode uses a signed server-side identity exchange and a service-owned workspace. A conversation identifier is derived from the namespaced owner and local session ID. Document mode can include validated document UUIDs; upload, deletion, original-content download and lecture import go through gateway routes and the scoped external service. User interfaces do not choose arbitrary external owner identities.

## Private and shared knowledge

Private documents are uploaded as bounded binary bodies with a plain filename. Import from a lecture requires the caller's saved-job entitlement and uses already stored text, rather than triggering transcription or copying another database. Shared documents are readable to authenticated users where configured, while management is admin-only. Downloads carry a restrictive content security policy and attachment semantics.

The external service owns canonical non-academic conversation history, retrieval storage and revocation. Such answers are not duplicated into legacy local chat history. In legacy integration mode, the gateway scopes conversation IDs, sends only appropriate general history and persists completed exchanges locally. General chat rejects reserved lecture: session IDs to prevent cross-workspace history operations.

## Reliability and failure behavior

The chatbot has an overall 80000 ms deadline, including local authentication and storage; the health path has an 8000 ms budget. Cancellation aborts upstream work and prevents a subsequent provider operation from starting after the caller has gone away. Empty or malformed successful responses are typed invalid-provider failures, not empty successful answers. Retryability and Retry-After help the UI distinguish busy, timeout, identity and configuration failures.

Health is nonmutating readiness and does not initialize a workspace or invoke paid AI. Canonical health explicitly reports real_ai_verified=false. A ready dependency is not an answer-quality metric. The latest baseline commit hardens these failure mappings and browser recovery, which makes older reviews incomplete descriptions of the current contract.

## Models data and evaluation

The external university chatbot's current retrieval corpus, vector store contents, ranking, model, prompt and dataset provenance are not verified from available source. Local academic-assistant code can use a model-backed route/answer path and fallback factual formatting; inspect its provider configuration rather than naming the university chatbot's model from that code. No external architecture diagram here claims a MongoDB or Qdrant connection from the gateway; those stores appear in historical/operational descriptions of a separate deployment.

Tests cover canonical identity, document ownership, safe history scoping, unreachable dependencies, invalid responses, request deadlines and UI recovery. These do not measure academic answer correctness. Proposed evaluation should compare supported answers with source-grounded references, test refusal and cross-owner boundaries, and evaluate Arabic and English separately. Student records, uploaded documents and prompts may be sensitive; external retention and deletion evidence remains a deployment-specific gap.

Evidence: [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js), [backend/src/academicAssistant/index.js](../../backend/src/academicAssistant/index.js), [backend/src/lib/chatbotIdentity.js](../../backend/src/lib/chatbotIdentity.js), [backend/src/lib/chatScope.js](../../backend/src/lib/chatScope.js), [backend/src/lib/chatbotErrors.js](../../backend/src/lib/chatbotErrors.js), [backend/test/chatbotAuthDeadline.test.js](../../backend/test/chatbotAuthDeadline.test.js), [backend/test/chatbotCanonicalRoutes.test.js](../../backend/test/chatbotCanonicalRoutes.test.js), [frontend/src/hooks/useChatbotConnection.js](../../frontend/src/hooks/useChatbotConnection.js).

[Documentation index](../README.md)
