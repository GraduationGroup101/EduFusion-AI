# Developer onboarding and repository structure

This guide helps a new developer run EduFusion locally, find their way around the repository and run the checks before a change is merged. Each task lists its goal, numbered steps and the expected result.

## Prerequisites

- Node.js `^22.13.0` or `>=24.0.0`, as the root `package.json` requires. The backend and frontend packages declare `^22.12.0`; the stricter root range applies to the complete checkout.
- A separate PostgreSQL instance for development.
- Python 3 in an isolated environment, only if you work on Lecture Study.

## Set up a local development environment

Goal: run the gateway and the web interface on your own machine.

1. Install the dependencies from the three committed lockfiles with `npm run install:all`.
2. Copy `backend/.env.example` to a private `backend/.env`.
3. Set `DATABASE_URL` to your development database. For a local database without TLS, set `DB_SSL=false`. Remote connections verify certificates and accept a private certificate authority through `DB_SSL_CA`.
4. Set `FRONTEND_URL` to the development interface. Leave third-party API keys empty when you run the offline tests. Production values belong only in the deployment environment, never in an example file or test fixture.
5. Check that `DATABASE_URL` points to the development database, then apply the main migrations with `npm run migrate --prefix backend`.
6. Optionally choose a local `DEMO_ADMIN_PASSWORD` and load demonstration data with `npm run seed --prefix backend`. The repository contains no default password, and the seed script refuses to run in production.
7. Start `npm run dev:backend` and `npm run dev:frontend` in two terminals.
8. Open `http://localhost:3000`. Vite forwards `/api` requests and WebSocket upgrades to the local gateway, so sign in through this address.
9. Open `/api/health` and `/api/ready` through the same address.

Expected result: both checks respond, and a test account can sign in. Exercise a disposable account before you enable optional modules.

## Enable Google sign-in

Goal: test Google sign-in and learner signup locally.

1. In Google Cloud, create an OAuth client of type "Web application" and register the exact redirect URI `${APP_ORIGIN}/api/auth/google/callback`.
2. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `APP_ORIGIN` (defaults to `FRONTEND_URL`) in `backend/.env`. Optionally list the allowed Google Workspace domains in `GOOGLE_ALLOWED_DOMAINS`.
3. To test public learner signup, also set `GOOGLE_SIGNUP_ENABLED=true`. Student-ID registration is switched on separately with `PIN_SIGNUP_ENABLED`.

Expected result: the sign-in page shows **Continue with Google**, and the callback returns to the local interface.

## Enable Lecture Study

Goal: run lecture preparation, chat and practice questions locally.

1. Configure the separate learning database and apply its migrations with `npm run migrate:learning --prefix backend`.
2. Install the requirements of `services/lecture-study` in an isolated Python environment and configure the local model.
3. Start the worker with `npm run worker:lectures --prefix backend`.

Expected result: the LectureScribe page shows **Save lecture**, and saved lectures move through their preparation stages. Generation requests call configured AI services and count against those services' quotas.

## Repository structure

| Folder | Purpose |
| --- | --- |
| `backend/src/routes` | 13 route files, including the nested signup, Google and visual-notes routers and the health and readiness checks |
| `backend/src/db` | Main connection pool, academic queries, scenarios, clocks, durable application state and cache |
| `backend/src/oralExam` | Material ingestion, examiner, grounding, grading, persistence, voice integration and WebSocket transport |
| `backend/src/lectureStudy` | Separate connection pool, ownership checks, queue, contracts and validation |
| `backend/scripts` | Main and learning migrations, seed, cleanup, backups, worker and live verification utilities |
| `backend/migrations` | 21 SQL files that create 27 tables |
| `backend/learning-migrations` | Four SQL files that create nine learning tables |
| `frontend/src` | React routes, contexts, hooks, service adapters, pages, reusable UI and the Arabic and English dictionaries |
| `frontend/public/brand` | Transparent EduFusion logo images |
| `services/lecture-study` | Local Python JSONL engine and its unit tests |
| `deploy/staging-cicd` | Guarded staging controller and opt-in storage and migration adapters |
| `.github/workflows` | Continuous integration, database maintenance and keep-alive workflows |
| `docs` | Project documentation, including API, oral exam and Lecture Study references and dated review reports |

## Find your way through the code

Goal: trace a feature from the browser to the database.

1. Start at `frontend/src/App.jsx` for the routes and `frontend/src/services/api.js` for the browser's API calls.
2. Open `backend/src/app.js`, which registers the HTTP routers. `backend/src/index.js` attaches the long-running WebSocket transport.
3. Follow a route's validation into its store and queries.
4. Find the tests next to their runtime area: backend tests under `backend/test`, frontend tests under `frontend/src/test`.

Expected result: you can name the page, route, store and test for the feature you change. The main migrations and the learning migrations have independent runners. `deploy/staging-cicd` holds the guarded staging release controller, which runs on the staging server under a systemd timer; its offline tests run on a developer machine.

## Run the checks before a merge

Goal: confirm that a change keeps every test passing.

1. Run `npm run check` for lint, backend tests, frontend tests and the production build.
2. Run `python -m unittest discover -s services/lecture-study -p "test_*.py"` and the matching command for `deploy/staging-cicd`.

Expected result: all suites pass. The JavaScript integration tests use an isolated PGlite database and mocked AI services. Run cleanup, migrate, seed, backup, keep-alive and live verification scripts only against an environment whose target you have confirmed.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `/api/health` responds but `/api/ready` reports a failure | A migration has not been applied. | Apply the missing migrations with `npm run migrate --prefix backend`. |
| Sign-in fails when the browser calls the gateway on a different site | The session cookie is not sent across sites, even when CORS allows the request. | Use the frontend address `http://localhost:3000`, which forwards `/api` to the gateway. |
| Lecture Study status stays unavailable | The learning database or the worker is not running. | Configure the learning connection and start `npm run worker:lectures --prefix backend`. |
| One tool reports that it is switched off | That optional module is not configured. | Configure the module; the rest of the gateway keeps working. |
| A module fails because a third-party API key is missing | The key is absent from `backend/.env`. | Add the key to your private `backend/.env`; keys never go into source files. |

Sources: [root package](../../package.json), [environment example](../../backend/.env.example), [seed script](../../backend/scripts/seed.js), [main migrations](../../backend/scripts/migrate.js), [learning migrations](../../backend/scripts/migrateLearning.js), [Vite configuration](../../frontend/vite.config.js), [route registration](../../backend/src/app.js), [server start](../../backend/src/index.js).

[Documentation index](../README.md)
