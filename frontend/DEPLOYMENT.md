# Dokploy staging frontend

> **Current lifecycle:** Use the existing [guarded Staging controller](../deploy/staging-cicd/README.md) for reviewed exact-revision releases. [Current architecture](../docs/current-architecture.md) distinguishes deployed evidence from source configuration. This is the existing same-origin frontend; do not create split-site cookie authentication or include provider credentials in Vite builds.

This Dockerfile produces a production static server for **EduFusion staging**. Its
proxy explicitly targets `edufusion-stagingbackend-gubtpa:5000`; review that upstream
before reusing it for another environment. Build context must be `frontend/`.

Dokploy settings:

- Source: reviewed frontend branch/commit in GraduationGroup101/EduFusion-AI.
- Build Path: `/frontend`; Build Type: Dockerfile; Dockerfile: `Dockerfile`;
  Docker Context Path: `./frontend` (relative to repository root in Dokploy 0.30.8);
  Docker Build Stage: empty (final stage). Build Path locates the Dockerfile; it does
  not make `.` use the frontend directory as Docker's context.
- Native Auto Deploy: keep disabled under the guarded controller lifecycle. Do not change Backend source or bypass its release gates.
- Only `dokploy-network`; no database network, mounts, database URLs or provider keys.
- Container port: 8080, internal only. Add an approved HTTPS domain through Traefik;
  do not publish the container port directly to the host.
- No environment, build args or build secrets are required. Browser routing is `/api`.
  Source copies are explicit, and environment files are excluded from the build context.

The build pins Node and unprivileged Nginx image digests, installs from package-lock,
checks Nginx syntax and ships only dist assets and the server configuration. Nginx runs
as UID 101. Container health tests `/healthz`; it does not establish Backend readiness.

The API location preserves the full `/api` URI and query, uses Docker DNS at request
time, disables proxy caching/retry and supports WebSocket Upgrade. Hashed assets can be
cached; index.html is no-store; deep SPA routes fall back to index.html. Access logging
is off so request paths, query strings and authorization material do not enter access logs.

Forwarded client/protocol headers rely on the existing trusted Traefik edge sanitizing
incoming headers. Keep this listener internal. It preserves the edge's forwarding chain
without adding a hop, allowing the accepted Backend proxy-trust setting to stay unchanged.
Verify edge forwarded-header settings before public routing. Do not treat arbitrary
container callers as trusted public clients.

The Docker build disables automatic service warm-up and the external chatbot admin
destination using public Vite flags. This avoids waking deferred external deployments.
Defaults for builds that do not set these flags remain unchanged. Chat and lecture pages
still use the Backend gateway and can report unavailable until those services are ready.

Verification without credentials or writes:

1. Require one healthy frontend task, UID 101, no published host port, and only the
   intended Docker network.
2. Check `/`, `/login` and a nested SPA path return the built index document. Missing
   `/assets/` files must return 404, not the SPA document. Hidden files must be denied.
3. Check `/api/health` and `/api/ready` return Backend HTTP 200 through this proxy, and
   unauthenticated `/api/auth/me` returns 401. Backend errors must not become SPA HTML.
4. Check index no-store, immutable assets and security headers; check failed WebSocket
   authorization reaches the Backend and is rejected. Keep Oral Exam disabled: a rejected
   handshake validates routing/denial, not a functioning paid voice session.
5. After hostname approval, verify DNS, TLS, HTTP redirect and the actual browser origin.
   Privately verify login and dashboard using an approved test account; never log JWTs.
6. Oral Exam WebSockets additionally require an approved Backend origin allowlist before
   enabling voice. Do not enable it or invoke paid provider APIs as part of deployment.

Recovery for this new frontend: remove public exposure or stop **only** the frontend
through Dokploy if verification fails. Keep source/failed deployment for diagnosis;
do not alter the working Backend, database, Quiz Generator or EduPredict. After initial
acceptance retain the verified frontend image before any subsequent replacement.
