# EduFusion AI

EduFusion brings academic-risk prediction, university and document chat, lecture transcription, Visual Notes, quiz generation, Lecture Study and voice practice into one authenticated React dashboard with an Express Backend Gateway.

**Start with [Current architecture and pilot status](docs/current-architecture.md).** It distinguishes implemented source, dated verified Staging evidence, owner decisions, pending migrations and historical designs. The current deployment strategy uses existing server-side API credentials and the existing OVH VPS, Docker Swarm, Dokploy and guarded deployment controller. Local Ollama or a locally hosted generative LLM is not a Staging or Early Access prerequisite. Lecture Study still has an Ollama-specific implementation; its hosted-API migration is pending.

The pilot remains **5 approved learners, 7 days, nine original allowances, $50 overall budget and a $5 spending ceiling per learner**. Admin approval and Google onboarding are retained. The intended pilot no longer requires independent financial signatures or a Financial Witness. [Draft PR #95](https://github.com/GraduationGroup101/EduFusion-AI/pull/95) is implementing PostgreSQL spending admission; it is not fully merged or deployed. Documentation changes do not open paid access.

## Documentation

| Document | Purpose |
| --- | --- |
| [Current architecture](docs/current-architecture.md) | Canonical components, providers, identities, storage, deployment, exact pilot allowances and evidence status |
| [Implementation follow-up for Codex](docs/architecture-follow-up.md) | Source/documentation mismatches requiring separate reviewed code changes |
| [Gateway contracts](docs/api-contracts.md) | HTTP boundaries, ownership, error semantics and provider modes |
| [Sessions and Google](docs/security/AUTH_SESSIONS_AND_GOOGLE.md) | Cookie sessions, OAuth and academic/public account separation |
| [Account onboarding](docs/operations/EARLY_ACCESS_ACCOUNT_ONBOARDING.md) | Admin authorization and restricted Google account setup |
| [Lecture Study](docs/lecture-study-integration.md) | Learning database, queue, citations and pending API migration |
| [Oral Exam](docs/oral-exam.md) | OpenRouter model, ElevenLabs voice and ten-minute sessions |
| [Guarded Staging controller](deploy/staging-cicd/README.md) | Exact-revision release, backup/restore, migration and rollback gates |
| [Frontend deployment](frontend/DEPLOYMENT.md) | Same-origin static frontend, API/WebSocket proxy and private networking |

Historical reviews and rollout records remain in `docs/reviews`, `docs/readiness`, `docs/plans` and `docs/operations`. Their dated results do not establish current deployment state; the canonical architecture takes precedence for current owner decisions.

## Local development

Use Node **22.13+** or **24+** and the committed lockfiles:

```sh
npm run install:all
```

Copy `backend/.env.example` to an ignored `backend/.env`, configure a development PostgreSQL database and the required service URLs. The example still contains historical Render endpoints and local Study settings; these are source defaults, not the OVH deployment inventory. Never put provider keys in `VITE_*` variables or commit environment values. See the [configuration map](docs/current-architecture.md#configuration-and-secret-ownership).

The browser and `/api` must share one origin. Vite proxies `/api` locally; the deployed frontend uses nginx behind Traefik. Authentication uses server-side sessions in an httpOnly cookie, not browser bearer JWTs. Google uses server-side credentials and `${APP_ORIGIN}/api/auth/google/callback`.

For a loopback database without TLS, set `DB_SSL=false`. Remote connections verify certificates; supply `DB_SSL_CA` for a private CA. Connection-string `sslmode` does not override the gateway's verification policy.

Apply migrations **only to the intended development database**:

```sh
npm run migrate --prefix backend
```

For a new development database, set `DEMO_ADMIN_PASSWORD` and run `npm run seed --prefix backend`. The username is `demo-admin`; no default password is committed and production seeding is blocked. Learning migrations are separate (`npm run migrate:learning --prefix backend`) and require a different database. Staging migrations belong to the guarded controller, not this development sequence.

Run in separate terminals:

```sh
npm run dev:backend
npm run dev:frontend
```

Frontend: `http://localhost:3000`; backend: `http://localhost:5000`. Keep the frontend API base at `/api`. Enabling Lecture Study requires its separate storage and worker; the current engine cannot be switched to OpenRouter merely by changing its URL. Follow the [migration note](docs/architecture-follow-up.md#lecture-study-hosted-api-migration) before enabling it for the intended pilot.

## Checks and maintenance

```sh
npm run check
npm audit --prefix backend
npm audit --prefix frontend
```

`check` runs ESLint, gateway tests, frontend tests and a production build. Database integration tests use isolated PGlite and provider mocks. They establish contracts and isolation, not real provider quality or current Staging readiness. The controller and Study Python suites are separate; see their operational documents.

`npm run cleanup --prefix backend` removes expired chat rows and old clock commands. Learning cleanup, backups and restores are separate commands described in [Lecture Study](docs/lecture-study-integration.md). Existing optional database-maintenance, Render keep-alive and lecture-sync workflows are opt-in compatibility mechanisms; their presence does not describe the current OVH topology.

## Source layout and data boundaries

```text
frontend/                 React/Vite interface, session client and nginx delivery
backend/src/routes/       Authenticated Express API and role checks
backend/src/oralExam/     Voice sessions, provider adapters and assessment
backend/src/lectureStudy/ Learning database, ownership and durable jobs
backend/src/beta/         Applications, approvals, trial quotas and spending gates
backend/migrations/      Academic/gateway migration ledger and upgrades
services/lecture-study/   Python retrieval/generation engine (API migration pending)
deploy/staging-cicd/      Guarded OVH release controller and protected adapters
financial-witness/       Retained implementation of the superseded witness design
```

Academic records and gateway-owned sessions/history live in PostgreSQL. Study content lives in a separate Learning PostgreSQL database; Chatbot owns MongoDB/Qdrant; LectureScribe owns persistent video artifacts. EduPredict is an independently deployed **LightGBM prediction service**, not an OpenRouter LLM. Public learners have no institutional student row or academic access. See the canonical document for ownership and route details.
