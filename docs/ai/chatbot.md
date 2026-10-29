# Academic Chatbot

## Routing and knowledge boundaries

The Academic Chatbot answers two kinds of questions. The gateway's academic assistant answers questions about a student's own academic standing from records the student is authorized to read. All other questions go to the EduFusion chatbot service, a retrieval-augmented generation (RAG) service that the team built in the `GraduationGroup101/EduFusion-Chatbot` repository and deployed separately from the gateway.

Each request carries a bounded question and a conversation session identifier. A student who asks about another student's records receives a refusal in English or Arabic, and only the student's own records are shared. Administrators can ask about a named student or request the current at-risk list. Learner accounts have no academic record, so their questions go to the chatbot service. Private academic exchanges stay in the gateway's local history and are not sent to the chatbot service.

The academic assistant uses the Groq API, a third-party model API, to classify the question and word the answer. When the model is unavailable, the assistant still answers with deterministic wording built from the same records.

## Identity and workspaces

In identity mode (CHATBOT_IDENTITY_MODE=rs256), the gateway signs a short-lived RS256 token for each call to the chatbot service. The token carries a hashed owner subject and a personal workspace, and it expires after 120 seconds. The chatbot service accepts a request only with a valid token and an active grant stored in its own database. A first request can provision an absent personal workspace with a separate 45-second token.

The conversation identifier is derived from the namespaced owner and the local session ID. Document mode can include validated document UUIDs. Upload, deletion, original-content download and lecture import go through gateway routes. The browser never chooses an owner identity for the chatbot service.

## Private and shared documents

Students upload private documents as binary bodies of up to 2 MiB with a plain filename. The chatbot service accepts TXT, Markdown, JSON and text-based PDF files. Importing a lecture requires that the caller owns the saved LectureScribe job. The import uses the transcript text already stored, so it starts no new transcription.

Shared documents are readable by authenticated users where configured, and only administrators manage them. Downloads carry a restrictive content security policy and an attachment disposition.

## Retrieval pipeline

The chatbot service starts with no academic content and loads no bundled corpus. Its retrieval flow has five stages:

1. Contextual chunking of each uploaded document.
2. Normalized embeddings for each chunk.
3. Dense retrieval in a Qdrant vector store combined with BM25 keyword ranking.
4. Reciprocal-rank fusion of the two result lists.
5. A grounded completion from a hosted language model.

When retrieval finds no relevant evidence, the service returns a no_source status without calling the model. Operators configure the embedding and chat models through environment variables; both run on third-party model APIs. Document metadata, access grants and conversation history live in the service's MongoDB database. The gateway does not connect to MongoDB or Qdrant directly.

## Conversation history

In identity mode, the chatbot service owns non-academic conversation history, retrieval storage and document revocation. The gateway does not copy those answers into its local chat history. When identity mode is off, the gateway scopes conversation IDs, sends only general history and stores completed exchanges locally. General chat rejects session IDs that start with lecture:, because those conversations belong to the lecture workspace.

## Reliability and failure behavior

A chatbot request has an overall deadline of 80,000 ms, including local authentication and storage. The health check has an 8,000 ms budget. When the caller leaves, cancellation stops the pending work and no further model call starts. Empty or malformed responses become typed invalid-response failures instead of empty answers. Retry hints and the Retry-After header let the interface distinguish busy, timeout, identity and configuration failures.

The health check does not create a workspace or call a paid model. In identity mode it reports real_ai_verified=false, which means it confirms connectivity, not answer quality.

## Evaluation

Gateway tests cover identity mode, document ownership, history scoping, unreachable dependencies, invalid responses, request deadlines and interface recovery. The chatbot service has its own tests for workspace isolation, shared knowledge, authentication, reliability and the vector store contract. Answer correctness in Arabic and English has not yet been measured against source-grounded references.

Sources: [chatbot routes](../../backend/src/routes/chatbot.js), [academic assistant](../../backend/src/academicAssistant/index.js), [chatbot identity](../../backend/src/lib/chatbotIdentity.js), [chat scope](../../backend/src/lib/chatScope.js), [chatbot errors](../../backend/src/lib/chatbotErrors.js), [deadline tests](../../backend/test/chatbotAuthDeadline.test.js), [identity route tests](../../backend/test/chatbotCanonicalRoutes.test.js), [connection hook](../../frontend/src/hooks/useChatbotConnection.js).

[Documentation index](../README.md)
