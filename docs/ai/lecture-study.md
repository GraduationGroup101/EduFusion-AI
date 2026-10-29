# Lecture Study local retrieval and practice

## Inputs and preparation

Lecture Study is an optional workflow enabled by its feature flag and separate learning database. It accepts a validated lecture source or imports an owned LectureScribe job. Optional enrollment linkage is checked against the authenticated student's main database enrollment. Browser-supplied transcript text and arbitrary provider URLs are not trusted as import provenance.

A source_key deduplicates prepared content, while study_members scopes access. The queue records prepare, chat or quiz jobs with an owner request key. The worker acquires eligible jobs under a database lock, refreshes its lease and starts Python through JSONL standard I/O. It can recover stored transcripts before asking the external transcription service. Model or provider failure produces a failed/retryable job state rather than silently labeling work ready.

## Processing and retrieval

engine.py uses qwen2.5:7b-instruct by default at a configurable Ollama-compatible endpoint. The configuration is a default, not proof of the model installed on a host. With embeddings enabled, intfloat/multilingual-e5-small runs on CPU with normalized 384-dimensional embeddings and trust_remote_code=false. Queries and passages receive their appropriate prefixes. An explicit lexical mode is available; it does not justify claiming semantic retrieval.

Preparation chunks the transcript into at most 500 chunks, records stable chunk IDs and sections, produces section summaries and concepts, and validates citations. Chat combines lexical retrieval with compatible embeddings when present. It includes a bounded evidence selection of roughly 6000 characters and recent conversation context. Empty evidence can produce a no-evidence answer instead of invented citations. Generated JSON is checked again in Node before completion is stored.

The engine uses transcript language, or a script-based auto heuristic, and generates English or Arabic output. A heuristic based on script distribution is not a validated language-identification model. Prompt instructions treat evidence as quoted untrusted data, which reduces but does not eliminate prompt-injection and hallucination risk.

## Outputs and practice

Prepared lectures provide transcript, summary, sections, concepts and chunks. Chat returns an answer, citation identifiers and retrieval mode. Quizzes contain mcq, tf or essay items with prompts, choices where appropriate, answers, explanations, concepts and citations. Node validation checks requested counts, duplicate prompts, answer types, MCQ distinct choices and essay rubric presence.

Attempts are owner-scoped and idempotent. Recommendation routes aggregate objective feedback; a weak concept requires at least three graded observations and a correct fraction below 0.6. Linked current academic prediction data can be displayed as context. The response explicitly says academic_records_changed=false. This is a deterministic study recommendation rule, not a trained personalization model or evidence of improved outcomes.

## Operational constraints and evaluation

Jobs have lease tokens, automatic attempt limits and a separate retry budget. Daily usage is retained in study_usage so removing visible work does not reset the ledger. Content preparation can be long-running; worker heartbeat and stage changes are the useful readiness indicators. The engine's generation call allows a 240-second HTTP timeout; the queue and lease design must be considered alongside that budget.

The Python tests inject generation/embedding behavior and exercise normalization, retrieval and validation without downloading models. Gateway tests cover queue behavior, ownership, attempts, usage and membership. Real Ollama performance, embedding download integrity in an installed environment, retrieval recall and educational correctness were not measured in this audit. Hardware sizing, current local model availability and provider costs remain unverified.

Evidence: [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js), [backend/src/lectureStudy/store.js](../../backend/src/lectureStudy/store.js), [backend/src/lectureStudy/contracts.js](../../backend/src/lectureStudy/contracts.js), [backend/scripts/lectureStudyWorker.js](../../backend/scripts/lectureStudyWorker.js), [services/lecture-study/engine.py](../../services/lecture-study/engine.py), [services/lecture-study/test_engine.py](../../services/lecture-study/test_engine.py).

[Documentation index](../README.md)
