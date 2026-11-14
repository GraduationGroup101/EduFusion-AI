# LectureScribe transcription and the Quiz Generator

LectureScribe and the Quiz Generator are EduFusion services built by the team. Each lives in its own repository and runs as a separately deployed service behind the EduFusion gateway. LectureScribe turns a YouTube lecture into text, and the Quiz Generator turns a course document into practice questions. This chapter describes what each service does and how the gateway integrates it. The LectureScribe visual study notes feature has its own chapter.

## LectureScribe transcription

### From YouTube lecture to text

LectureScribe accepts one YouTube video and produces a raw transcript and, optionally, a cleaned transcript. Its pipeline downloads the audio with yt-dlp, converts it with FFmpeg and transcribes it with Whisper. OpenRouter's hosted Whisper is the default transcription backend, and a local faster-whisper model is the fallback. The lecture language is `auto`, `ar` or `en`. With `auto`, LectureScribe transcribes each five-minute audio part, lets the parts vote on the spoken language and re-transcribes parts that came back in a minority language. Nothing is translated: Arabic speech stays in Arabic script and English technical terms stay in Latin script.

Two processing modes exist. Fast output (`clean: false`) splits the Whisper text into sentences and paragraphs with deterministic rules and calls no language model. Better formatting (`clean: true`, the gateway default) adds headings and paragraphs with a hosted language model through OpenRouter, with a local Ollama model as fallback. A chunk that the model mistranslates, truncates or drops falls back to the deterministic layout for that chunk only.

### Gateway integration and transcript reuse

The gateway accepts HTTPS links only from an allowlist of YouTube hosts. It extracts one video identifier and submits a normalized watch URL, so every URL form of the same video maps to one lecture. A playlist link never submits a whole playlist: a link without a single video identifier is rejected, and so is any other host.

Before starting new work, the gateway looks for stored text that matches the video, requested language, processing mode and known format version. It can grant the caller access to that stored text or attach the caller to a job already in progress. A stored access right is called an entitlement. The compatibility check keeps an older translated or unknown-format result from being shown as a fresh transcription in the lecture's own language. A reused job is still limited to the caller's own entitlement.

The gateway sends new work to LectureScribe with its gateway key and, when configured, a callback URL. The browser polls the gateway's saved-job routes. LectureScribe signs each callback with a timestamp, job identifier and status. When a job completes, the gateway stores the finished text before it acknowledges the callback, and it reports a failed transcript fetch as an error instead of a stored completion. The script `syncLectureJobs.js` recovers jobs whose callback never arrived. Text that EduFusion has stored stays available after LectureScribe removes its own copy of the job.

### Outputs and access

Saved jobs expose status, progress, processing mode, title, language and the transcript kinds available (raw and cleaned). Transcript reads return `text/plain`. Students and learners read only the jobs they hold an entitlement for. Administrators can browse the whole saved library. Gateway tests in `lectureLibrary.test.js` and `lectureReliability.test.js` check URL normalization, compatible reuse, per-account access, signed callbacks and persistence against simulated LectureScribe responses.

Transcripts can contain misheard words, especially for technical terms and mixed Arabic and English speech. The team has not yet measured word error rate for Arabic or English lectures.

## Quiz Generator

### Request and validation

The Quiz Generator page accepts one nonempty PDF, DOCX, TXT or PPTX file of at most 4 MiB in a multipart request. The fields `num_mcq`, `num_tf` and `num_essay` are integers from 0 to 10, and at least one question must be requested. The gateway validates the request and forwards it to the Quiz Generator service with a server-side service key. The generation request has a 170-second budget, and the quiz health check has a 60-second budget. For independent learners, each generation counts against the daily upload allowance.

The Quiz Generator service extracts the document text and prompts a pretrained, instruction-tuned language model served through Ollama for each question type. The model is set by `OLLAMA_MODEL`, and the repository default is `qwen2.5:7b-instruct`. EduFusion does not train or fine-tune models.

### Difficulty levels and question language

The page offers a three-step Difficulty slider with Easy, Medium and Hard; the default is Medium. The interface describes each level:

| Level | Hint shown on the page |
| --- | --- |
| Easy | Recall key facts and definitions. |
| Medium | Explain and apply the main ideas. |
| Hard | Analyze, compare and solve multi-step problems. |

The Question language choice offers Same as file, Arabic and English. The page always sends the chosen difficulty. It sends the language only when the student picks Arabic or English. The gateway accepts only the exact lowercase values `easy`, `medium` and `hard` for difficulty and `auto`, `ar` and `en` for language. Any other value, including `HARD` or an empty string, is rejected with HTTP 400 before the Quiz Generator service is called. When a field is omitted, the service keeps its own default.

In the Quiz Generator service repository, the `/generate` endpoint reads the file and the three counts. It detects the document language and writes the questions in that language. The page and gateway already send and validate the selected level; the service's handling of the difficulty and language fields is planned work.

Difficulty selection applies to the Quiz Generator (document upload) only. Quizzes built from a saved lecture transcript and Lecture Study quizzes do not take a difficulty level. The Oral Exam uses a separate internal scale (foundation, application, analysis), described in its own chapter and in the glossary.

### Practice view and results

On a successful response, the gateway parses the generated text into practice items and adds them to the response as `quiz`. When the text does not follow the expected layout, `quiz` is `null` and the page shows the original text. The gateway relays the rest of the service's JSON unchanged. The Practice view scores multiple-choice and true/false answers in the browser and does not save them. Essay questions show a model answer for self-comparison. The Text view shows the generated questions as text and lets the student copy them.

Generated questions can contain wrong answers, weak distractors or unsupported premises. Students should check them against the source document.

## Saved transcript tools

`lectureTools/index.js` provides grounded chat and practice questions over a stored transcript. When the canonical chatbot mode is enabled (`CHATBOT_IDENTITY_MODE=rs256`), it calls the configured chatbot and Quiz Generator services. Otherwise, it sends requests to Groq's hosted model API with `GROQ_API_KEY`. The context budget is 60,000 characters. For longer transcripts, the tool selects the most relevant passages by word overlap instead of sending the whole transcript. Quizzes are stored per owner. These tools are separate from the Lecture Study engine, which has its own chapter.

Sources: [LectureScribe routes](../../backend/src/routes/lectureScribe.js), [LectureScribe client](../../backend/src/lib/lectureScribe.js), [lecture library](../../backend/src/lectureLibrary/index.js), [job recovery script](../../backend/scripts/syncLectureJobs.js), [Quiz Generator route](../../backend/src/routes/questionGenerator.js), [quiz text parser](../../backend/src/lectureTools/quizText.js), [saved transcript tools](../../backend/src/lectureTools/index.js), [Quiz Generator page](../../frontend/src/pages/Placeholders.jsx), [practice view](../../frontend/src/components/quiz/PracticeQuiz.jsx), [API client](../../frontend/src/services/api.js), [library tests](../../backend/test/lectureLibrary.test.js), [reliability tests](../../backend/test/lectureReliability.test.js), [gateway platform tests](../../backend/test/platform.test.js), [Quiz Generator page tests](../../frontend/src/test/QuestionGenerator.test.jsx).

[Documentation index](../README.md)
