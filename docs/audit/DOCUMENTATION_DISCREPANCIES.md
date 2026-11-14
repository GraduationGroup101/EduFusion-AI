# Documentation discrepancies and evidence gaps

| Conflict or ambiguity | Current evidence | Correction and resolution |
| --- | --- | --- |
| Root opening says PostgreSQL/JWT while development instructions mention sessions | auth.js, session.js and cookie middleware | Root opening corrected; legacy exchange and server-to-server identity JWT separated from browser auth |
| Root says all training/retrieval/transcription/generation live outside the repository | engine.py, oral examiner/grounding/grading and lectureTools | Explain local orchestration/retrieval and external model ownership separately |
| Earlier local checkout created students through Google | Current authGoogle calls registerLearner after migration 021 | Updated to learner-only public Google signup; institutional student registration uses separate email verification |
| Advisor role suggests administrative dashboards | App.jsx and admin/dashboard requireRole admin | Advisor can authenticate but has no dedicated dashboard route; admin operations remain denied |
| Oral documentation/history contains token-era transport assumptions | realtime.js resolves httpOnly session cookie from upgrade | Current WebSocket uses cookie and hello; query/bearer token not current contract |
| Scenario application table implies a supported student apply action | POST scenarios actual returns 403 | Retain historical table; document fail-closed current route and isolated hypothetical state |
| README points to frontend/nginx.conf on a different branch | File absent from this baseline; Vite proxy exists | Same-origin proxy remains requirement; no claim of a complete proxy asset in this branch |
| Render/Vercel descriptions versus guarded Dokploy staging assets | Vercel export, Render defaults/workflows and guarded release source all coexist | Separate compatibility configuration, dated acceptance and live state; current host topology unverified |
| Shared academic and learning database descriptions are conflated | Separate database.js and learning migrations | Document two persistence domains; enrollment reference in learning is logical, not a cross-database FK |
| Old test/pass counts read as current | Checks rerun on refreshed main baseline | Initial 14d0063 results retained only as earlier observations; final results tied to current source |
| Chatbot health may be described as AI verification | Canonical health returns real_ai_verified=false | Readiness is nonmutating dependency status, not a paid answer or correctness test |
| Instant session revocation could be inferred for open oral sockets | Default socket resolver returns user but no expiry and heartbeat checks lease | HTTP requests revalidate identity; continuous open-socket revocation is not established |
| Formal predictive/generative effectiveness is implied by an AI feature | No model/dataset/study metrics inspected here | No fabricated accuracy, learning gain or formal scientific claim; proposed protocol separated |

These corrections describe the inspected commit. Dated reviews remain intact. Live configuration, external provider internals, model versions, dataset provenance, privacy retention, current backup recoverability, production readiness and formal accessibility remain not verified from available evidence.

[Documentation index](../README.md)
