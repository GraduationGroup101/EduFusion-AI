# Architecture and technology

## Context and solution strategy

The browser is a presentation client. It calls the gateway API rather than receiving provider keys or database access. Cookies require a same-origin deployment of the frontend and /api. Google identity uses a server callback. The gateway routes requests into database queries, local processing modules and authenticated provider integrations. Logical ownership is preserved even where lecture content is physically shared.

![System context](../diagrams/system-context.svg)

The system context shows logical dependencies rather than live hosting inventory. Arrows represent browser interaction, HTTPS integration or database access. External service implementation belongs to its own codebase and is not inferred from names or historic architecture descriptions.

## Containers and database boundaries

![Container architecture](../diagrams/containers.svg)

The main PostgreSQL connection combines gateway-owned state and consumed academic tables. Lecture Study uses LEARNING_DATABASE_URL through a separate pool. Its owner_key and enrollment_id values reference main-domain identity logically; PostgreSQL does not enforce foreign keys across these connections. Transcript tools over saved LectureScribe jobs and the queued Lecture Study workspace are distinct processing paths.

The Node lecture worker acquires leased jobs from the learning store and communicates with engine.py by JSON lines over standard input/output. That engine calls a configurable Ollama-compatible endpoint and optionally a sentence-transformers encoder. No general-purpose Python HTTP microservice is implemented here. Optional local models may require a download and significant CPU/memory; they were not fetched in this audit.

## Components and cross-cutting behavior

![Gateway component architecture](../diagrams/components.svg)

Express registers auth, dashboard, chatbot, admin, student, question-generator, lecture-scribe, lecture-study, oral-exam and service warm-up routers. Global middleware applies configured CORS, response security headers, bounded JSON and cookie-write origin checks. Authentication resolves the session and active account on each HTTP request. Role checks and owner-scoped stores then narrow access. requestUpstream manages bounded provider work and sanitized errors; chatbot additionally has an overall deadline and cancellation signal.

Oral Exam attaches its WebSocket server to the long-running HTTP server in index.js. A serverless import of app.js does not by itself provide a persistent WebSocket server or periodic oral-session sweep. Hosts must support upgrade forwarding and the lifetime of active sockets.

## Actual stack

| Layer | Baseline dependency declarations | Responsibility |
| --- | --- | --- |
| Runtime | Root Node ^22.13.0 or >=24.0.0 | Gateway, tooling and worker |
| Frontend | React ^18.2.0, Router ^7.18.4, Vite ^8.3.1 | Routed lazy-loaded workspace |
| Presentation | Tailwind ^3.3.6, Framer Motion ^10.16.5, Recharts ^3.10.1, Lucide | Layout, motion, charts and icons |
| Transport | Axios ^1.20.0; Express ^4.22.3; ws ^8.22.0 | Browser HTTP, gateway and oral socket |
| Persistence | pg ^8.11.3 and PostgreSQL | Main and learning pools |
| Validation and identity | Zod ^4.6.5, bcryptjs ^3.0.3, google-auth-library ^10.9.1 | Structured outputs, credentials and OAuth |
| Testing | node:test, Supertest, PGlite, Vitest and Testing Library | Offline regression and component tests |
| Learning engine | Python; sentence-transformers >=3.4,<6 | Chunking, retrieval and model generation |

These are package manifest ranges, not a statement that every runtime currently uses the newest compatible version. Lockfiles determine reproducible JavaScript installation. jsonwebtoken remains a dependency for bounded legacy exchange and server-to-server signed chatbot identity; it is not the browser protected-API authentication mechanism.

## Constraints and quality tradeoffs

Provider latency dominates some interactions. Prediction and chat allow long waits; document generation permits 170 seconds. Such paths require host timeouts consistent with the application budgets. Cold starts and provider quotas remain visible failure modes. Durable caching reduces transcription dependence after successful storage but cannot reconstruct missing work that was never stored.

Owner-scoped rows simplify isolation without per-user databases. Shared transcripts save repeated work, which makes entitlement checks essential. PostgreSQL lease tokens fence old oral and worker operations; they do not guarantee network availability. Read retries are explicitly separate from arbitrary write retries because a lost acknowledgement may follow a committed write.

Evidence: [backend/src/app.js](../../backend/src/app.js), [backend/src/index.js](../../backend/src/index.js), [backend/src/db/index.js](../../backend/src/db/index.js), [backend/src/lectureStudy/database.js](../../backend/src/lectureStudy/database.js), [backend/scripts/lectureStudyWorker.js](../../backend/scripts/lectureStudyWorker.js), [services/lecture-study/engine.py](../../services/lecture-study/engine.py), [package.json](../../package.json), [backend/package.json](../../backend/package.json), [frontend/package.json](../../frontend/package.json).

[Documentation index](../README.md)
