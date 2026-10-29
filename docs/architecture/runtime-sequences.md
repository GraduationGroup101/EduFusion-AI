# Runtime interaction sequences

## Google sign in and registration

Linked identities sign in directly. Unlinked Google signup requires enabled registration and creates an independent learner profile; login does not match email to an existing student. Student-ID signup separately verifies email.

![Google sign in and registration](../diagrams/seq-google.svg)

Evidence: [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js).

## Institutional student sign in

Invalid credentials return 401; unavailable account storage returns a separate service failure.

![Institutional student sign in](../diagrams/seq-student-login.svg)

Evidence: [backend/src/routes/auth.js](../../backend/src/routes/auth.js).

## Actual academic prediction

POST refresh bypasses the gateway cache while still selecting read-only upstream inference. The browser never selects an arbitrary student owner.

![Actual academic prediction](../diagrams/seq-actual.svg)

Evidence: [backend/src/routes/student.js](../../backend/src/routes/student.js).

## Hypothetical scenario evaluation

Stale or invalid evidence stops evaluation; no student path applies simulated values to academic source records.

![Hypothetical scenario evaluation](../diagrams/seq-scenario.svg)

Evidence: [backend/src/routes/student.js](../../backend/src/routes/student.js).

## Lecture transcription and persistence

The callback is asynchronous relative to submission; its acknowledgement waits for durable transcript persistence.

![Lecture transcription and persistence](../diagrams/seq-transcript.svg)

Evidence: [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js).

## Lecture Study queue and retrieval

The Node worker talks JSONL to Python and the configured model. Main-domain enrollment validation precedes optional linking; no database FK crosses domains.

![Lecture Study queue and retrieval](../diagrams/seq-study.svg)

Evidence: [backend/scripts/lectureStudyWorker.js](../../backend/scripts/lectureStudyWorker.js).

## Chatbot question routing

Canonical non-academic history stays with the external service. Academic/private history is excluded from the legacy general provider payload.

![Chatbot question routing](../diagrams/seq-chatbot.svg)

Evidence: [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js).

## Document question generation

Generation is synchronous under a 170-second gateway budget; provider extraction and model internals are external.

![Document question generation](../diagrams/seq-quiz.svg)

Evidence: [backend/src/routes/questionGenerator.js](../../backend/src/routes/questionGenerator.js).

## Oral preparation voice and evaluation

External speech/model calls do not own the gateway lease. The original deadline and stored assessment survive reconnect.

![Oral preparation voice and evaluation](../diagrams/seq-oral.svg)

Evidence: [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js).

## Guarded staging release

This diagram describes committed controller behavior. It does not establish that the disabled review policy is installed or any current deployment is healthy.

![Guarded staging release](../diagrams/seq-release.svg)

Evidence: [deploy/staging-cicd/guarded_release.py](../../deploy/staging-cicd/guarded_release.py).

[Documentation index](../README.md)
