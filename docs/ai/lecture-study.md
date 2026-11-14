# Lecture Study: local retrieval and practice

## Inputs and preparation

Lecture Study turns a stored lecture transcript into a study space with a summary, a lecture chat and practice quizzes. It is an optional workflow, enabled by its feature flag, with its own learning database. Its engine lives in this repository under services/lecture-study and runs a local language model.

Lecture Study summarizes the text of a stored transcript into sections and concepts. Visual study notes are a different feature: LectureScribe turns a lecture video into notes beside lettered slide frames, described in [Visual study notes](visual-study-notes.md).

Lecture Study accepts a validated lecture source or imports a LectureScribe job that the student owns. An optional course link is checked against the student's enrollment in the main database. For an import, the gateway trusts only the stored LectureScribe job as the source, not transcript text or arbitrary URLs sent by the browser.

A source_key deduplicates prepared content, and study_members controls who can open it. The queue records prepare, chat and quiz jobs with an owner request key. A worker claims each eligible job under a database lock with a lease, a time-limited claim that it renews while the job runs. The worker starts the Python engine and exchanges JSON Lines (JSONL) messages over standard input and output. It reuses a stored transcript when one exists before it asks the team's LectureScribe service. A model failure marks the job as failed or retryable, never as ready.

## Processing and retrieval

The engine uses qwen2.5:7b-instruct by default through an Ollama-compatible endpoint. Operators can change the model with LECTURE_STUDY_MODEL. With embeddings enabled, intfloat/multilingual-e5-small runs on the CPU and produces normalized 384-dimensional embeddings, with trust_remote_code=false. Queries and passages receive their matching prefixes. A lexical mode, which matches words only, is also available.

Preparation splits the transcript into chunks with stable IDs and sections, and rejects a lecture that produces more than 500 chunks. It then produces section summaries and concepts and validates their citations. Chat combines lexical retrieval with the embeddings when they are present. Each answer uses a bounded evidence selection of about 6,000 characters plus recent conversation context. When no evidence matches, the engine returns a no-evidence answer without citations. The Node gateway checks the generated JSON again before it stores the result.

The engine follows the transcript language, or detects it from the script of the text, and answers in English or Arabic. Prompts mark the lecture evidence as quoted, untrusted data to reduce prompt injection.

## Outputs and practice

A prepared lecture provides the transcript, summary, sections, concepts and chunks. Chat returns an answer, citation identifiers and the retrieval mode. Quizzes contain multiple-choice (mcq), true/false (tf) or essay items with prompts, choices where needed, answers, explanations, concepts and citations. The gateway checks the requested item count, duplicate prompts, answer types, distinct multiple-choice options and the presence of an essay rubric.

Quiz attempts belong to their owner and are idempotent. The recommendation route aggregates objective feedback. A concept counts as weak when it has at least three graded answers and fewer than 60% of them are correct. When weak concepts exist, the response suggests next steps, such as reviewing the cited lecture sections. A linked EduPredict prediction can appear as context, and the response states academic_records_changed=false. Recommendations follow this fixed rule rather than a trained personalization model.

## Operational constraints

Jobs have lease tokens, automatic attempt limits and a separate retry budget. Daily usage is kept in study_usage, so deleting visible work does not reset a student's usage count. Preparing a long lecture can take time; worker heartbeats and stage changes show progress. Each generation call allows a 240-second HTTP timeout.

## Evaluation

The Python tests replace generation and embedding with test doubles and check normalization, retrieval and validation without downloading models. Gateway tests cover the queue, ownership, attempts, usage and membership. Retrieval recall, answer correctness and performance on a production Ollama host have not yet been measured.

Sources: [Lecture Study routes](../../backend/src/routes/lectureStudy.js), [study store](../../backend/src/lectureStudy/store.js), [contracts](../../backend/src/lectureStudy/contracts.js), [worker](../../backend/scripts/lectureStudyWorker.js), [engine](../../services/lecture-study/engine.py), [engine tests](../../services/lecture-study/test_engine.py).

[Documentation index](../README.md)
