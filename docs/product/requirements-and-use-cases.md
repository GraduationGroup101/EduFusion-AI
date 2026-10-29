# Requirements and use cases

All requirements below are reverse engineered acceptance statements from the implementation. They are not a signed institutional requirements baseline. Existing tests are behavioral evidence; they do not establish service-level objectives for a live environment.

| ID | Functional requirement | Access and acceptance boundary |
| --- | --- | --- |
| FR-001 | Authenticate existing accounts | Staff password or student PIN; inactive accounts rejected after credential verification |
| FR-002 | Manage Google identity | Feature-gated start, callback, completion, link and unlink; provider subject identifies the account |
| FR-003 | Revoke sessions | Current, other owned session and all-device sign-out; no cross-owner revocation |
| FR-004 | Show actual academic prediction | Student's owned enrollment; current-day cache or read-only upstream inference |
| FR-005 | Evaluate hypothetical evidence | Save per-enrollment scenario; stale/invalid evidence rejected; never apply to academic records |
| FR-006 | Administer academic time | Admin-only idempotent tick/reset; provider regeneration may return a warning after a committed change |
| FR-007 | Answer academic and general questions | Academic queries handled within gateway records; general queries routed through configured chatbot contract |
| FR-008 | Transcribe a lecture | Canonical single HTTPS YouTube video; own entitlement; compatible durable transcript reuse |
| FR-009 | Generate document questions | Nonempty supported upload at most 4 MiB; 0–10 questions per supported type, at least one overall |
| FR-010 | Study a lecture | Separate learning store, worker jobs, grounded chat, quizzes, attempts and recommendations |
| FR-011 | Conduct oral practice | Prepare source, start fixed ten-minute deadline, cookie-authenticated WebSocket, durable turns and final feedback |
| FR-012 | Manage shared knowledge | Canonical chatbot mode; admin writes and authenticated reads |

| ID | Quality requirement inferred from code | Limit of evidence |
| --- | --- | --- |
| NFR-001 | Enforce account and owner boundaries server-side | Offline negative-access tests; no penetration certification |
| NFR-002 | Bound request sizes and waits | JSON 128 KiB; module-specific upload and provider budgets; no measured throughput objective |
| NFR-003 | Persist state across browser reconnects | Session, scenario, lecture and oral state in PostgreSQL; deployment durability depends on host backups |
| NFR-004 | Offer English and Arabic UI | Translation dictionaries and direction handling; no WCAG conformance audit |
| NFR-005 | Preserve academic truth during simulations | Separate scenario JSON and conflict checks; external model internals unverified |
| NFR-006 | Require reviewed release provenance | Exact-SHA successful push CI and immutable image checks; policy installation remains operational evidence |
| NFR-007 | Make documentation reproducible | Pinned baseline, generated inventories and reproducible export script |

## Use cases

UC-01 Student sign-in: enter student identifier and PIN on /login. The server validates credentials, checks active status and creates a session. The workspace requests /auth/me before showing protected content. Invalid credentials return 401; database or account-service failure is a distinct unavailable state. A restored session must not be treated as signed out merely because its lookup timed out.

UC-02 Google registration: registration must be enabled; the browser starts signup, completes Google's consent and returns through the callback. An unlinked identity becomes a pending signup. Completing the academic profile, enrollment and provider identity is atomic. This flow is enrollment-based; operators must assess institutional eligibility separately.

UC-03 What-if plan: a student selects an enrollment, inspects actual evidence, saves simulated changes and requests a hypothetical prediction. The service verifies ownership and evidence freshness, calls the external scenario endpoint and writes the result only if scenario revision and academic evidence remain current. The student can adopt a personal plan or delete the scenario. The retained /actual URL returns 403.

UC-04 Lecture practice: submit a video, poll its saved job, open stored transcript, then use lecture chat, quizzes or Oral Exam. Reusing shared content still creates or checks an account entitlement. Removing a study membership removes access and personal artifacts while retaining the fact that the source was saved.

UC-05 Admin operation: inspect risk lists and current clocks; send an idempotency key for clock changes. A successful clock update followed by failed regeneration remains a committed clock operation with warnings. Repeating that key must not advance time twice.

UC-06 Oral Exam recovery: after start, connect with sessionId and optionally a browser connection capability plus a strictly newer attempt number. A new lease fences old writes. Reconnect continues the original deadline and stored progression; it does not restart ten minutes. End the exam before requesting report retry.

Evidence: [backend/src/routes/student.js](../../backend/src/routes/student.js), [backend/src/routes/auth.js](../../backend/src/routes/auth.js), [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js), [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js), [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js), [backend/src/routes/admin.js](../../backend/src/routes/admin.js).

[Documentation index](../README.md)
