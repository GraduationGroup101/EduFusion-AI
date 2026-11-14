# System architecture and technology

## Context and solution strategy

We designed the browser as a presentation client. It calls the gateway API and never receives service keys or database access. Session cookies require the frontend and `/api` to share one origin. Google sign-in completes through a server-side callback. The gateway turns each request into database queries, local processing steps or authenticated calls to other services. Each data domain keeps a single logical owner, even where lecture content is physically shared between users.

## EduFusion services and third-party APIs

This chapter uses two terms consistently.

- **EduFusion services** are the services the team built. The gateway (this repository) serves the web application, Oral Exam and Lecture Study. EduPredict, LectureScribe, the Quiz Generator and the university chatbot run as separately deployed EduFusion services behind the gateway. Each of these four services keeps its internal pipeline in its own repository; this chapter documents how the gateway integrates with them.
- **Third-party APIs** are external services that EduFusion calls: Google OAuth for sign-in, YouTube for lecture video metadata, ElevenLabs for speech-to-text and text-to-speech, Groq and OpenRouter for hosted language models, a configurable Ollama-compatible model endpoint (hosted or local) for Lecture Study, and an SMTP provider for email delivery.

![System context](../diagrams/system-context.svg)

The system context figure shows logical dependencies between the browser, the gateway, EduFusion services, third-party APIs and PostgreSQL. Arrows represent browser interaction, HTTPS integration or database access.

## Containers and database boundaries

![Container architecture](../diagrams/containers.svg)

The main PostgreSQL connection holds both gateway-owned state and the academic tables the gateway reads. Lecture Study uses `LEARNING_DATABASE_URL` through a separate connection pool. Its `owner_key` and `enrollment_id` values refer to main-database identities at the application level only. PostgreSQL does not enforce foreign keys across the two connections. Transcript tools over saved LectureScribe jobs and the queued Lecture Study workspace are separate processing paths.

The Node lecture worker claims jobs from the learning database under a lease. A lease is a time-limited claim recorded with a random token; only the holder of the current token can complete the job. The worker exchanges JSON lines with `engine.py` over standard input and output. The engine calls a configurable Ollama-compatible model endpoint and, optionally, a sentence-transformers encoder. Lecture Study does not run a separate Python HTTP service. Optional local models need a one-time download and significant CPU and memory.

## Components and cross-cutting behavior

![Gateway component architecture](../diagrams/components.svg)

Express registers routers for authentication, dashboard, chatbot, administration, student records, the Quiz Generator, LectureScribe, LectureScribe visual notes, Lecture Study, Oral Exam and service warm-up. Global middleware applies configured cross-origin resource sharing (CORS), security response headers and a 128 KB JSON body limit. A same-origin check rejects cookie-authenticated write requests from foreign pages. Authentication resolves the session and the active account on every HTTP request. Role checks and owner-scoped stores then narrow access. A shared request helper bounds the duration of calls to other services and returns sanitized errors. Chatbot requests also have an overall deadline and a cancellation signal.

Oral Exam attaches its WebSocket server to the long-running HTTP server started in `index.js`. Oral Exam therefore needs a persistent Node process that forwards WebSocket upgrades and keeps active sockets open. Importing `app.js` into a serverless function provides the HTTP API only, without the WebSocket server or the periodic sweep of expired oral sessions.

## Technology stack

| Layer | Declared dependency ranges | Responsibility |
| --- | --- | --- |
| Runtime | Root Node ^22.13.0 or >=24.0.0 | Gateway, tooling and worker |
| Frontend | React ^18.2.0, Router ^7.18.4, Vite ^8.3.1 | Routed, lazy-loaded workspace |
| Presentation | Tailwind ^3.3.6, Framer Motion ^10.16.5, Recharts ^3.10.1, Lucide | Layout, motion, charts and icons |
| Transport | Axios ^1.20.0; Express ^4.22.3; ws ^8.22.0 | Browser HTTP, gateway and oral socket |
| Persistence | pg ^8.11.3 and PostgreSQL | Main and learning pools |
| Validation and identity | Zod ^4.6.5, bcryptjs ^3.0.3, google-auth-library ^10.9.1 | Structured outputs, credentials and OAuth |
| Testing | node:test, Supertest, PGlite, Vitest and Testing Library | Offline regression and component tests |
| Learning engine | Python; sentence-transformers >=3.4,<6 | Chunking, retrieval and model generation |

The table lists the version ranges declared in the package manifests. The lockfiles pin the exact JavaScript versions for reproducible installation. The gateway uses `jsonwebtoken` for two narrow purposes: the bounded exchange of legacy tokens and the signed server-to-server identity sent to the chatbot service. Browser requests to protected APIs authenticate with the session cookie, not with a JSON Web Token (JWT).

## Constraints and quality tradeoffs

Response time from the AI services dominates some interactions. Prediction and chat allow long waits, and document question generation allows up to 170 seconds. Hosting timeouts must therefore match these application budgets. Cold starts and API quotas remain the most visible failure modes. Durable transcript caching removes repeated transcription once a transcript is stored.

Owner-scoped rows isolate users without a database per user. Shared transcripts avoid repeated work, so the gateway returns a transcript only to a user who owns a saved job for it (an entitlement check) or to an administrator. PostgreSQL lease tokens stop stale oral connections and stale worker runs from overwriting newer state. The query helper retries only reads that the caller declares safe. It never retries writes, because a lost acknowledgement can follow a write that has already committed.

Sources: [backend/src/app.js](../../backend/src/app.js), [backend/src/index.js](../../backend/src/index.js), [backend/src/config.js](../../backend/src/config.js), [backend/src/middleware/csrf.js](../../backend/src/middleware/csrf.js), [backend/src/db/index.js](../../backend/src/db/index.js), [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js), [backend/scripts/lectureStudyWorker.js](../../backend/scripts/lectureStudyWorker.js), [services/lecture-study/engine.py](../../services/lecture-study/engine.py), [backend/src/oralExam/voice.js](../../backend/src/oralExam/voice.js), [backend/src/lib/mailer.js](../../backend/src/lib/mailer.js), [package.json](../../package.json), [backend/package.json](../../backend/package.json), [frontend/package.json](../../frontend/package.json).

[Documentation index](../README.md)
