# LectureScribe visual study notes: from lecture video to illustrated notes

Visual study notes turn a whole YouTube lecture video into an illustrated written summary. LectureScribe, the team's lecture-processing service, writes out the lecturer's explanation and places it beside the slides or video frames being explained. This chapter describes what the student receives, how LectureScribe builds the notes and how the EduFusion gateway integrates the feature.

## What the student gets

Each set of notes follows the lecture in order. Each chapter of the notes shows a slide, then a short written lesson that rebuilds what the lecturer taught about it, in the lecturer's order and with the lecturer's terms and examples. Points on a slide carry letters (A, B, C ...) that match the corresponding passages in the text. Each chapter closes with key takeaways and review questions with answers, derived from the lecture itself. The full transcript of what the lecturer said stays available beside the explanation. The complete notes can be downloaded as a PDF. The interface advises that lectures that show slides give the best results.

## Using visual study notes

On the LectureScribe page, the Visual study notes section asks for one YouTube lecture link and the lecture language (Detect automatically, Arabic or English). The student starts processing with Make visual notes. The section lists the student's own lectures and the stage each has reached:

| Stage shown | What LectureScribe is doing |
| --- | --- |
| Waiting in the queue | The request waits for the processing worker |
| Downloading the video | Fetching the video |
| Writing out what the lecturer says | Word-timed transcription |
| Finding the slides | Detecting slides and taking snapshots |
| Matching the speech to the slides | Aligning each word with the slide on screen |
| Planning the explanation | Estimating the cost of the explanation stage |
| Waiting to explain the slides | Waiting for approval of the explanation stage, or approved and waiting to start it |
| Explaining each slide | Writing the per-slide explanation |
| Saving the notes | Publishing the notes and images |
| Printing the PDF | Printing the notes as a PDF |
| Finishing | Deleting the downloaded video and audio |

While work is in progress, the list refreshes every six seconds. The interface advises that processing typically takes 5 to 15 minutes and continues if the student leaves the page. When the status shows Ready, Open notes opens the notes reader in a new tab. A stopped lecture can be retried with Try again. A lecture can be cancelled while it is queued or awaiting approval; the Cancel button appears only in those states. The section is hidden when the server reports the feature switched off. A notice explains when the processing worker is paused; queued lectures then start on their own once it resumes. The section's labels are in English.

## How LectureScribe builds the notes

LectureScribe's website takes requests and serves finished notes. A processing worker on the team's computer does the heavy work, and the two share a PostgreSQL database. The worker handles each request in the following stages and skips stages that an earlier run already finished.

1. Download. The worker downloads the video at no more than 720p and builds a small two-frames-per-second copy for scanning.
2. Transcription. The audio is transcribed in five-minute parts with Whisper (OpenRouter by default, or a local faster-whisper model). Every word keeps its time on the lecture clock.
3. Slide detection. A scan of the video finds stable screen intervals. It separates cursor movement from real edits, crops the slide out of the presentation editor and compares snapshots patch by patch. The comparison decides whether a change is a build step on the same slide, an edited version of the slide or a new slide. Each snapshot is taken from the original video.
4. Speech-to-slide alignment. Each word is assigned to the slide visible at the middle of its timing. The speech is then grouped into explanation units that start and end at sentence boundaries. Units shorter than 12 seconds or 20 words join a neighbor, and units longer than 150 seconds or 450 words are split.
5. Per-slide explanation. LectureScribe first estimates the cost of this stage. Requests from EduFusion students are approved automatically within the worker's cost limit. Each unit's speech and its slide images (at most three per request) then go to a vision-language model through OpenRouter. The model returns a fixed JSON format: teaching blocks (paragraph, definition, example, steps or comparison), elements marked on the slide, clarifications, takeaways and questions. Every block must cite the speech segments and images it is based on, and uncited blocks are dropped. A local optical character recognition (OCR) check confirms where each marked element sits on its slide image; elements whose position is not confirmed get no letter.
6. Assembly and publishing. Consecutive units on the same slide form one chapter. Takeaways (at most four) and questions (at most three) are gathered per chapter with duplicates removed. The notes, the review log and the cited images (as WebP, at most 1,280 pixels wide) are published to the database.
7. PDF. The worker prints the notes from the reader page with headless Chrome on A4 paper. Arabic text uses a print font that keeps the words searchable and copyable in the PDF.
8. Clean-up. The video, its scanning copy and the audio are deleted. The transcript and notes stay.

Generated diagrams follow the same rule as the text. Before a diagram is drawn, each node, arrow, table cell and chart point must be supported by the lecturer's speech or the slide text, and unsupported elements are removed. Every generated diagram starts as needing review.

## Visual study notes and Lecture Study summaries

EduFusion offers two different kinds of lecture summary:

| Feature | Input | Output |
| --- | --- | --- |
| Lecture Study summary | The text of a stored lecture transcript | Section summaries and concepts that support grounded chat and quizzes |
| Visual study notes | A lecture video, with its speech and slides | The explanation beside lettered slide frames, with takeaways, review questions, the transcript and a PDF |

## Gateway integration

The gateway exposes the feature under `/api/lecture-scribe/visual`. LectureScribe's default address is `https://lecturescribe-ai.onrender.com`, and `LECTURESCRIBE_API_URL` overrides it. Every route requires a signed-in account. The gateway accepts only HTTPS links on `youtube.com`, `www.youtube.com`, `m.youtube.com` or `youtu.be` that identify a single video. It forwards a normalized watch URL with the language (`auto`, `ar` or `en`) and full analysis. It identifies the student to LectureScribe with the gateway key and an opaque digest of the account, so each student sees only their own requests and notes. No student ID leaves the gateway.

For independent learners, creating and retrying a lecture count against the daily lecture allowance. Creation also passes the AI rate limiter, and opening notes counts against the daily AI allowance.

## Reader, files and limits

The notes reader is LectureScribe's own page. The gateway serves it on the EduFusion origin under the same prefix, so the student's session cookie authorizes its requests. The gateway rewrites the reader's file links to that prefix and inserts a `vn-base` meta tag. Only the reader's own files, the note JSON, images and PDFs are relayed. Static paths must match an allowlist and may not contain `..`. Job and request identifiers must be 32 lowercase hexadecimal characters.

Ordinary calls have a 30-second budget and status checks 15 seconds. Note JSON may be up to 16 MiB, and images and reader files up to 8 MiB. PDF downloads may be up to 48 MiB within 170 seconds. Notes are requested in final mode unless draft mode is asked for, and PDFs default to draft mode. LectureScribe outages and credential failures reach the student as a generic temporary-unavailability message.

## Testing and known limits

Gateway tests in `lectureVisual.test.js` and component tests in `VisualNotesSection.test.jsx` check per-account isolation, input validation, the reader and file allowlists, error mapping and the interface states against a simulated LectureScribe service.

Generated explanations can be wrong or incomplete, so students should check them against the lecture. The team has not yet measured slide-detection recall or alignment accuracy against human annotations.

Sources: [gateway routes](../../backend/src/routes/lectureVisual.js), [LectureScribe client](../../backend/src/lib/lectureScribe.js), [Visual study notes section](../../frontend/src/components/lectures/VisualNotesSection.jsx), [route tests](../../backend/test/lectureVisual.test.js), [component tests](../../frontend/src/test/VisualNotesSection.test.jsx), [LectureScribe visual notes worker](https://github.com/GraduationGroup101/LectureScribe-AI/blob/main/visual_notes/worker.py), [LectureScribe visual notes README](https://github.com/GraduationGroup101/LectureScribe-AI/blob/main/visual_notes/README.md).

[Documentation index](../README.md)
