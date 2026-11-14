# HTTP endpoint inventory

The gateway registers 121 HTTP operation patterns, listed below by route group. The list includes the dynamically expanded visual study notes actions and PDF paths. It also includes one constrained static-asset family, shown as /front/:file, which can match an allowlisted nested path. The Access column gives the minimum access level of each route; feature gates and owner checks apply after it. Each Source line number marks the registering statement or its enclosing loop. The HTTP API chapter describes the request contracts of the principal operations.

## Administration routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/admin/clock | admin | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) line 45 |
| POST /api/admin/clock/reset | admin | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) line 65 |
| POST /api/admin/clock/reset-all | admin | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) line 63 |
| POST /api/admin/clock/tick | admin | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) line 64 |
| POST /api/admin/clock/tick-all | admin | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) line 62 |
| GET /api/admin/predictions/risk-counts | admin | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) line 30 |
| POST /api/admin/predictions/run-demo | admin | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) line 33 |
| GET /api/admin/students/:id_student/prediction | admin | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) line 36 |
| GET /api/admin/students/at-risk | admin | [backend/src/routes/admin.js](../../backend/src/routes/admin.js) line 21 |

## Authentication routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/auth/change-credential | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 253 |
| GET /api/auth/google/callback | public | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) line 129 |
| POST /api/auth/google/complete-signup | public | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) line 222 |
| DELETE /api/auth/google/link | authenticated | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) line 262 |
| GET /api/auth/google/pending | public | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) line 211 |
| POST /api/auth/google/start | public | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) line 89 |
| POST /api/auth/legacy-session | public | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 131 |
| POST /api/auth/login | public | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 85 |
| POST /api/auth/logout | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 195 |
| POST /api/auth/logout-all | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 206 |
| GET /api/auth/me | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 177 |
| GET /api/auth/providers | public | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 157 |
| POST /api/auth/register-student | public | [backend/src/routes/authSignup.js](../../backend/src/routes/authSignup.js) line 175 |
| GET /api/auth/registration-courses | public | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 162 |
| GET /api/auth/sessions | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 217 |
| DELETE /api/auth/sessions/:id | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 227 |
| POST /api/auth/signup/email | public | [backend/src/routes/authSignup.js](../../backend/src/routes/authSignup.js) line 86 |
| GET /api/auth/signup/pending | public | [backend/src/routes/authSignup.js](../../backend/src/routes/authSignup.js) line 163 |
| POST /api/auth/signup/verify | public | [backend/src/routes/authSignup.js](../../backend/src/routes/authSignup.js) line 119 |

## Chatbot routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/chatbot/chat | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 65 |
| GET /api/chatbot/documents | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 199 |
| POST /api/chatbot/documents | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 244 |
| DELETE /api/chatbot/documents/:id | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 253 |
| GET /api/chatbot/documents/:id/content | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 209 |
| POST /api/chatbot/documents/from-lecture/:jobId | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 258 |
| GET /api/chatbot/health | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 136 |
| DELETE /api/chatbot/history/:session_id | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 181 |
| GET /api/chatbot/history/:session_id | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 159 |
| GET /api/chatbot/shared/documents | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 213 |
| POST /api/chatbot/shared/documents | admin | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 224 |
| DELETE /api/chatbot/shared/documents/:id | admin | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 236 |
| GET /api/chatbot/shared/documents/:id | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 216 |
| PATCH /api/chatbot/shared/documents/:id | admin | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 236 |
| PUT /api/chatbot/shared/documents/:id | admin | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 224 |
| GET /api/chatbot/shared/documents/:id/content | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 220 |

## Dashboard routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/dashboard/course-stats | admin | [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js) line 68 |
| GET /api/dashboard/predictions/recent | admin | [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js) line 41 |
| GET /api/dashboard/risk-distribution | admin | [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js) line 55 |
| GET /api/dashboard/stats | admin | [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js) line 14 |
| GET /api/dashboard/student-summary | student | [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js) line 27 |

## Health routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/health | public | [backend/src/app.js](../../backend/src/app.js) line 30 |

## LectureScribe routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-scribe/admin/saves | admin | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 163 |
| POST /api/lecture-scribe/callback | LectureScribe service signature | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 40 |
| GET /api/lecture-scribe/health | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 58 |
| GET /api/lecture-scribe/jobs | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 148 |
| POST /api/lecture-scribe/jobs | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 94 |
| GET /api/lecture-scribe/jobs/:jobId | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 187 |
| DELETE /api/lecture-scribe/jobs/:jobId/chat | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 245 |
| GET /api/lecture-scribe/jobs/:jobId/chat | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 228 |
| POST /api/lecture-scribe/jobs/:jobId/chat | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 232 |
| GET /api/lecture-scribe/jobs/:jobId/quizzes | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 249 |
| POST /api/lecture-scribe/jobs/:jobId/quizzes | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 253 |
| GET /api/lecture-scribe/jobs/:jobId/transcript | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 203 |
| GET /api/lecture-scribe/tools/status | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 62 |

## Visual study notes routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-scribe/visual/front/:file | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 135 |
| POST /api/lecture-scribe/visual/open | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 109 |
| GET /api/lecture-scribe/visual/reader | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 121 |
| GET /api/lecture-scribe/visual/requests | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 85 |
| POST /api/lecture-scribe/visual/requests | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 90 |
| POST /api/lecture-scribe/visual/requests/:rid/cancel | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 99 |
| POST /api/lecture-scribe/visual/requests/:rid/retry | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 99 |
| GET /api/lecture-scribe/visual/status | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 74 |
| GET /api/lecture-scribe/visual/visual-notes/health | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 145 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 150 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/assets/:name | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 165 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/export.pdf | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 173 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/notes | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 157 |
| GET /api/lecture-scribe/visual/visual-notes/jobs/:job/notes.pdf | authenticated | [backend/src/routes/lectureVisual.js](../../backend/src/routes/lectureVisual.js) line 173 |

## Lecture Study routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-study/admin/lectures | admin | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 58 |
| GET /api/lecture-study/admin/lectures/:id | admin | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 62 |
| POST /api/lecture-study/import | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 71 |
| GET /api/lecture-study/jobs/:id | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 144 |
| POST /api/lecture-study/jobs/:id/retry | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 145 |
| GET /api/lecture-study/lectures | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 54 |
| POST /api/lecture-study/lectures | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 65 |
| DELETE /api/lecture-study/lectures/:id | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 119 |
| GET /api/lecture-study/lectures/:id | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 117 |
| GET /api/lecture-study/lectures/:id/attempts | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 143 |
| DELETE /api/lecture-study/lectures/:id/messages | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 129 |
| GET /api/lecture-study/lectures/:id/messages | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 122 |
| POST /api/lecture-study/lectures/:id/messages | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 123 |
| GET /api/lecture-study/lectures/:id/quizzes | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 133 |
| POST /api/lecture-study/lectures/:id/quizzes | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 134 |
| GET /api/lecture-study/lectures/:id/recommendations | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 146 |
| GET /api/lecture-study/lectures/:id/transcript | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 118 |
| GET /api/lecture-study/quizzes/:id | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 138 |
| POST /api/lecture-study/quizzes/:id/attempts | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 139 |
| GET /api/lecture-study/status | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 46 |

## Oral Exam routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/oral-exam/materials | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 25 |
| POST /api/oral-exam/materials/extract | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 40 |
| GET /api/oral-exam/sessions | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 53 |
| POST /api/oral-exam/sessions | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 54 |
| DELETE /api/oral-exam/sessions/:id | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 67 |
| GET /api/oral-exam/sessions/:id | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 63 |
| POST /api/oral-exam/sessions/:id/end | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 78 |
| POST /api/oral-exam/sessions/:id/evaluation | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 89 |
| POST /api/oral-exam/sessions/:id/start | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 71 |
| GET /api/oral-exam/status | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 23 |

## Quiz Generator routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/question-generator/generate | authenticated | [backend/src/routes/questionGenerator.js](../../backend/src/routes/questionGenerator.js) line 43 |
| GET /api/question-generator/health | authenticated | [backend/src/routes/questionGenerator.js](../../backend/src/routes/questionGenerator.js) line 14 |

POST /api/question-generator/generate takes a multipart file (PDF, DOCX, TXT or PPTX, at most 4 MiB) and num_mcq, num_tf and num_essay (0-10 each, at least one). It also takes an optional difficulty (easy, medium or hard) and an optional language (auto, ar or en). The gateway rejects any other option value with 400 before it calls the Quiz Generator service.

## Readiness routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/ready | public | [backend/src/app.js](../../backend/src/app.js) line 31 |

## Services routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/services/warm-up | authenticated | [backend/src/routes/services.js](../../backend/src/routes/services.js) line 34 |

## Student routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/student/prediction | student | [backend/src/routes/student.js](../../backend/src/routes/student.js) line 174 |
| POST /api/student/prediction | student | [backend/src/routes/student.js](../../backend/src/routes/student.js) line 176 |
| GET /api/student/prediction-data | student | [backend/src/routes/student.js](../../backend/src/routes/student.js) line 28 |
| PUT /api/student/prediction-data/:enrollment_id | student | [backend/src/routes/student.js](../../backend/src/routes/student.js) line 51 |
| DELETE /api/student/scenarios/:enrollment_id | student | [backend/src/routes/student.js](../../backend/src/routes/student.js) line 61 |
| GET /api/student/scenarios/:enrollment_id | student | [backend/src/routes/student.js](../../backend/src/routes/student.js) line 52 |
| PUT /api/student/scenarios/:enrollment_id | student | [backend/src/routes/student.js](../../backend/src/routes/student.js) line 49 |
| POST /api/student/scenarios/:enrollment_id/actual | student | [backend/src/routes/student.js](../../backend/src/routes/student.js) line 85 |
| PATCH /api/student/scenarios/:enrollment_id/plan | student | [backend/src/routes/student.js](../../backend/src/routes/student.js) line 71 |
| GET /api/student/scenarios/:enrollment_id/prediction | student | [backend/src/routes/student.js](../../backend/src/routes/student.js) line 89 |

[Documentation index](../README.md)
