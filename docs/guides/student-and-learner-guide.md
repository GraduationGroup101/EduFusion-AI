# Student and learner user guide

## Access prerequisites

An institutional student needs an active existing student account and its PIN, or a Google identity previously linked to that account. Google signup appears only when enabled and creates a student/enrollment profile in this baseline. Independent learner registration without academic enrollment is not implemented at this commit. A visitor who only wants a learner account should ask the project owner about availability instead of using an unrelated student identifier.

## Sign in and account management

Open /login on the EduFusion frontend, enter your student identifier and PIN and choose Remember me only on an appropriate device. If Google is already linked, choose Google sign-in. A Google account is not matched to an existing student by email alone. New Google registration, when offered, requires the academic profile and an available course. A declined, expired or unlinked Google flow returns a specific message; restart from the correct account page.

In Account, inspect sessions, sign out another owned device, sign out everywhere or change your PIN. A current credential is normally required; a recent verified Google sign-in can satisfy the reset proof. New student PINs require at least six characters and at most 72 UTF-8 bytes. Keep the PIN private and sign out after use. Account disablement and network unavailability require different operator assistance.

## Understand actual risk and try a plan

Open My prediction and select an enrollment. Read actual academic evidence and the displayed course day before interpreting risk. Refresh requests a current actual prediction; it does not create simulated grades. If no owned enrollment is available, the page cannot provide an academic prediction simply because the navigation exists.

Create a what-if scenario with activity/score/timing presets or supported custom inputs. Save it, then evaluate the hypothetical result. It remains separate from actual academic history. If the course day moved or evidence changed, rebuild the scenario. Adopt it as a personal learning plan or delete it when finished. There is no supported student action to apply simulated results to institutional grades.

## Study and practice

For a lecture, submit one HTTPS YouTube video in LectureScribe, choose supported language/processing and wait for the job. Open the saved transcript; durable text can remain available when the provider is offline. Lecture-specific chat and quizzes depend on their enabled processing path. Lecture Study preparation can take longer and exposes a job stage; avoid creating repeated jobs to bypass a reported limit.

For Question Generator, select a supported document within 4 MiB and at least one requested question, with at most ten per type. Review generated questions and answers against the source. For Chatbot, ask a focused question, select available document scope if applicable and inspect the answer's evidence. Do not submit another person's private records.

For Oral Exam, select owned ready material, paste notes or extract supported document text, review that text, choose English/Arabic and start. Allow microphone permission on a secure supported browser. The timer continues during reconnect. Read the displayed question if speech playback fails. End the session and wait for feedback; report generation can be retried after the exam ends. A practice score is not an institutional mark.

## Errors and limits

Sign in again after an expired session. Retry an unavailable dependency when the interface offers it; changing accounts does not reset a shared provider quota. A 404 for a private resource can mean missing entitlement. Source text errors can propagate into generated questions and oral scoring. Contact an authorized administrator for enrollment/account issues; no support address or guaranteed response time is invented here.

Evidence: [frontend/src/pages/Auth.jsx](../../frontend/src/pages/Auth.jsx), [frontend/src/pages/AccountPage.jsx](../../frontend/src/pages/AccountPage.jsx), [frontend/src/pages/StudentPredictionPage.jsx](../../frontend/src/pages/StudentPredictionPage.jsx), [frontend/src/pages/LectureScribePage.jsx](../../frontend/src/pages/LectureScribePage.jsx), [frontend/src/pages/OralExamPage.jsx](../../frontend/src/pages/OralExamPage.jsx), [backend/src/routes/auth.js](../../backend/src/routes/auth.js).

[Documentation index](../README.md)
