# Visual study notes integration

Visual study notes are a separate LectureScribe-owned processing path exposed through /api/lecture-scribe/visual. The gateway authenticates the user, validates a single supported YouTube source and derives opaque provider identity headers server-side. A user can list, create, cancel or retry their own provider requests, open a completed lecture as a note job, and access the reader, note JSON, approved assets and PDFs.

The upstream service owns note extraction, slide analysis, lettered annotations, takeaways, questions, assembly, storage and PDF rendering. Those algorithms and model identities are not implemented or inspected in this repository. The gateway relays their contracts rather than claiming its local Lecture Study engine generated the visual material.

The reader HTML and allowlisted static files are served on the application origin under the visual prefix. The gateway rewrites approved frontend links and inserts the reader base metadata. File paths are allowlisted and reject traversal; job/request identifiers use fixed 32-character hexadecimal validation. The regex static route represents an allowlisted remainder path, not a general arbitrary-file proxy.

Provider calls normally have a 30-second budget. Note JSON permits a 16 MiB response, approved assets up to 8 MiB and PDF downloads up to 48 MiB with a 170-second budget. A missing upstream health route reports the feature disabled; readiness also reports worker/PDF availability. Learner lecture/AI budgets apply to the relevant creation/retry/open actions.

Visual explanations and slide interpretations can be wrong or incomplete. Provider worker availability, visual grounding accuracy, accessibility of the upstream reader and copyright/consent for supplied material require separate assessment. Offline route/component tests establish proxy and UI contracts, not OCR/vision quality or learning gain.

[Gateway proxy](../../backend/src/routes/lectureVisual.js), [frontend section](../../frontend/src/components/lectures/VisualNotesSection.jsx), [route tests](../../backend/test/lectureVisual.test.js).

[Documentation index](../README.md)
