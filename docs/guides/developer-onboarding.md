# Developer onboarding and safe local setup

## Prerequisites

Use Node 22.13 or later within the root supported ranges and a separate authorized PostgreSQL development instance. Install the dependencies from all three committed lockfiles with npm run install:all. The root requirement is slightly stricter than backend/frontend's declared Node 22.12 minimum; use the root requirement for the complete checkout.

Copy backend/.env.example to a private backend/.env. Set DATABASE_URL for the development instance. For a local database without TLS, explicitly use DB_SSL=false; remote connections verify certificates and can accept a private CA through DB_SSL_CA. Configure FRONTEND_URL for the development UI. Keep external keys absent when running offline tests. Never copy production values into an example file or test fixture.

## First local run

1. Apply the main migrations with npm run migrate --prefix backend only after confirming the development target.
2. Optionally seed demo data with a locally chosen DEMO_ADMIN_PASSWORD and npm run seed --prefix backend. No default password is committed; seed is blocked in production.
3. Start npm run dev:backend and npm run dev:frontend in separate terminals.
4. Open http://localhost:3000. Vite proxies /api and WebSocket upgrades to the local gateway. Use the frontend origin for browser sign-in.
5. Check /api/health and /api/ready through the same origin. Exercise a disposable account before enabling external modules.

To enable Google, configure the client pair, APP_ORIGIN, optional allowed domains and exact /api/auth/google/callback URI in the authorized provider project. Public signup is separately controlled. To enable Lecture Study, configure the separate learning database, apply migrate:learning, install its requirements in an isolated Python environment, configure the local model and start npm run worker:lectures --prefix backend. Avoid generation requests until their provider use is authorized.

## Repository navigation

Start at frontend/src/App.jsx and services/api.js for browser flows; backend/src/app.js registers HTTP routers and backend/src/index.js attaches long-running transport. Follow route validation into stores and queries. Main migrations and learning migrations have independent runners. Tests sit with their respective runtime domains. deploy/staging-cicd contains offline-testable release tooling, not an invitation to operate an installed controller from a developer laptop.

## Verification commands

Run npm run check for lint, backend tests, frontend tests and production build. Run python -m unittest discover -s services/lecture-study -p "test_*.py" and the analogous deploy/staging-cicd command. Existing JavaScript integration tests use isolated PGlite and mocked providers. Avoid cleanup, migrate, seed, backup, keep-alive and live verification scripts in an environment whose target is unknown.

## Common setup errors

A missing migration can leave health green and ready red. A direct browser call to a different-site gateway can fail cookie authentication even when CORS appears permissive. Learning status requires its own connection and heartbeat. Optional tool-disabled responses do not mean the complete gateway is unavailable. Unavailable provider keys should produce a controlled module failure, not a reason to hardcode keys or weaken authentication.

Evidence: [package.json](../../package.json), [backend/.env.example](../../backend/.env.example), [backend/scripts/seed.js](../../backend/scripts/seed.js), [backend/scripts/migrate.js](../../backend/scripts/migrate.js), [backend/scripts/migrateLearning.js](../../backend/scripts/migrateLearning.js), [frontend/vite.config.js](../../frontend/vite.config.js), [backend/src/index.js](../../backend/src/index.js).

[Documentation index](../README.md)
