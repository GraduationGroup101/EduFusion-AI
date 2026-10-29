# Independent learner guide

Public learners use Google signup when enabled. Start from /register, select Google, complete consent and enter your display name and education level. Age band and gender are optional. This creates an application account and learner profile; it creates no student record, course enrollment, grades or academic prediction history.

Sign in with the same Google identity. Learner accounts are Google-only: password login, credential creation and unlinking the sole Google identity are rejected. You can inspect/revoke sessions and sign out from Account. Existing institutional students should sign in to their existing account instead of creating a new learner and expecting its academic records to transfer.

Use the available chatbot, lecture library, visual notes, question generator, Lecture Study and Oral Exam workflows. Each still checks your own content entitlement and feature readiness. Select quiz difficulty and output language, answer objective practice items and compare essay responses with the model answer. Generated answers require review against the original source.

EduPredict in the learner navigation is an institutional information page. It does not authorize risk predictions or another student's academic data. The backend rejects learner access to student/admin academic routes. An optional course link in Lecture Study can only refer to an authenticated student's enrollment, not a learner-selected academic identifier.

Costly tools apply both per-learner and shared daily budgets stored in PostgreSQL. Defaults are 40 AI requests, three lecture operations, three oral exams and 20 uploads per learner; shared defaults are 2000, 100, 100 and 1000 respectively. Environment configuration can change these values. A shared-capacity response can occur before you reach your personal allowance. Retry after the indicated window rather than switching accounts to bypass limits.

For LectureScribe, submit one supported YouTube video and wait for preparation. Visual notes may show a separate request, reader and PDF depending on provider readiness. For Oral Exam, review the material, allow the microphone and remember that reconnect does not restart the ten-minute timer. These are practice tools, not certified academic grading or proof of educational improvement.

[Authentication source](../../backend/src/routes/authGoogle.js), [quota policy](../../backend/src/middleware/limits.js), [route boundaries](../../frontend/src/App.jsx).

[Documentation index](../README.md)
