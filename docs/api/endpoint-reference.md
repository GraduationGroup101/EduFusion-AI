# Complete HTTP endpoint inventory

This inventory includes 104 HTTP operations discovered from current router registrations and four explicitly expanded dynamic chatbot methods. Authentication labels state the route minimum; feature gates and ownership still apply. An admin viewing owned lecture content is an explicit exception to normal owner access. Provider signature refers to the timestamp/job/status authenticated completion callback.

## admin routes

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

## auth routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/auth/change-credential | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 242 |
| GET /api/auth/google/callback | public | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) line 122 |
| POST /api/auth/google/complete-signup | public | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) line 215 |
| DELETE /api/auth/google/link | authenticated | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) line 265 |
| GET /api/auth/google/pending | public | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) line 204 |
| POST /api/auth/google/start | public | [backend/src/routes/authGoogle.js](../../backend/src/routes/authGoogle.js) line 82 |
| POST /api/auth/legacy-session | public | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 126 |
| POST /api/auth/login | public | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 83 |
| POST /api/auth/logout | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 184 |
| POST /api/auth/logout-all | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 195 |
| GET /api/auth/me | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 166 |
| GET /api/auth/providers | public | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 145 |
| POST /api/auth/register-student | public | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 159 |
| GET /api/auth/registration-courses | public | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 150 |
| GET /api/auth/sessions | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 206 |
| DELETE /api/auth/sessions/:id | authenticated | [backend/src/routes/auth.js](../../backend/src/routes/auth.js) line 216 |

## chatbot routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/chatbot/chat | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 64 |
| GET /api/chatbot/documents | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 198 |
| POST /api/chatbot/documents | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 243 |
| DELETE /api/chatbot/documents/:id | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 252 |
| GET /api/chatbot/documents/:id/content | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 208 |
| POST /api/chatbot/documents/from-lecture/:jobId | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 257 |
| GET /api/chatbot/health | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 135 |
| DELETE /api/chatbot/history/:session_id | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 180 |
| GET /api/chatbot/history/:session_id | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 158 |
| GET /api/chatbot/shared/documents | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 212 |
| POST /api/chatbot/shared/documents | admin | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 223 |
| DELETE /api/chatbot/shared/documents/:id | admin | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 235 |
| GET /api/chatbot/shared/documents/:id | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 215 |
| PATCH /api/chatbot/shared/documents/:id | admin | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 235 |
| PUT /api/chatbot/shared/documents/:id | admin | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 223 |
| GET /api/chatbot/shared/documents/:id/content | authenticated | [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js) line 219 |

## dashboard routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/dashboard/course-stats | admin | [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js) line 68 |
| GET /api/dashboard/predictions/recent | admin | [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js) line 41 |
| GET /api/dashboard/risk-distribution | admin | [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js) line 55 |
| GET /api/dashboard/stats | admin | [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js) line 14 |
| GET /api/dashboard/student-summary | student | [backend/src/routes/dashboard.js](../../backend/src/routes/dashboard.js) line 27 |

## health routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/health | public | [backend/src/app.js](../../backend/src/app.js) line 28 |

## lecture-scribe routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-scribe/admin/saves | admin | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 162 |
| POST /api/lecture-scribe/callback | provider signature | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 39 |
| GET /api/lecture-scribe/health | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 57 |
| GET /api/lecture-scribe/jobs | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 147 |
| POST /api/lecture-scribe/jobs | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 93 |
| GET /api/lecture-scribe/jobs/:jobId | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 186 |
| DELETE /api/lecture-scribe/jobs/:jobId/chat | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 244 |
| GET /api/lecture-scribe/jobs/:jobId/chat | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 227 |
| POST /api/lecture-scribe/jobs/:jobId/chat | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 231 |
| GET /api/lecture-scribe/jobs/:jobId/quizzes | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 248 |
| POST /api/lecture-scribe/jobs/:jobId/quizzes | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 252 |
| GET /api/lecture-scribe/jobs/:jobId/transcript | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 202 |
| GET /api/lecture-scribe/tools/status | authenticated | [backend/src/routes/lectureScribe.js](../../backend/src/routes/lectureScribe.js) line 61 |

## lecture-study routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/lecture-study/admin/lectures | admin | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 57 |
| GET /api/lecture-study/admin/lectures/:id | admin | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 61 |
| POST /api/lecture-study/import | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 70 |
| GET /api/lecture-study/jobs/:id | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 143 |
| POST /api/lecture-study/jobs/:id/retry | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 144 |
| GET /api/lecture-study/lectures | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 53 |
| POST /api/lecture-study/lectures | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 64 |
| DELETE /api/lecture-study/lectures/:id | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 118 |
| GET /api/lecture-study/lectures/:id | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 116 |
| GET /api/lecture-study/lectures/:id/attempts | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 142 |
| DELETE /api/lecture-study/lectures/:id/messages | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 128 |
| GET /api/lecture-study/lectures/:id/messages | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 121 |
| POST /api/lecture-study/lectures/:id/messages | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 122 |
| GET /api/lecture-study/lectures/:id/quizzes | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 132 |
| POST /api/lecture-study/lectures/:id/quizzes | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 133 |
| GET /api/lecture-study/lectures/:id/recommendations | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 145 |
| GET /api/lecture-study/lectures/:id/transcript | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 117 |
| GET /api/lecture-study/quizzes/:id | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 137 |
| POST /api/lecture-study/quizzes/:id/attempts | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 138 |
| GET /api/lecture-study/status | authenticated | [backend/src/routes/lectureStudy.js](../../backend/src/routes/lectureStudy.js) line 45 |

## oral-exam routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/oral-exam/materials | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 24 |
| POST /api/oral-exam/materials/extract | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 39 |
| GET /api/oral-exam/sessions | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 52 |
| POST /api/oral-exam/sessions | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 53 |
| DELETE /api/oral-exam/sessions/:id | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 66 |
| GET /api/oral-exam/sessions/:id | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 62 |
| POST /api/oral-exam/sessions/:id/end | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 77 |
| POST /api/oral-exam/sessions/:id/evaluation | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 88 |
| POST /api/oral-exam/sessions/:id/start | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 70 |
| GET /api/oral-exam/status | authenticated | [backend/src/routes/oralExam.js](../../backend/src/routes/oralExam.js) line 22 |

## question-generator routes

| Method and path | Access | Source |
| --- | --- | --- |
| POST /api/question-generator/generate | authenticated | [backend/src/routes/questionGenerator.js](../../backend/src/routes/questionGenerator.js) line 27 |
| GET /api/question-generator/health | authenticated | [backend/src/routes/questionGenerator.js](../../backend/src/routes/questionGenerator.js) line 12 |

## ready routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/ready | public | [backend/src/app.js](../../backend/src/app.js) line 29 |

## services routes

| Method and path | Access | Source |
| --- | --- | --- |
| GET /api/services/warm-up | authenticated | [backend/src/routes/services.js](../../backend/src/routes/services.js) line 34 |

## student routes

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

The main API chapter explains payloads, failure variants and compatibility routes. Source line references identify registration; whole-router middleware and downstream validators must also be followed. OpenAPI responses intentionally leave external branch-dependent JSON unconstrained where a full stable DTO is not established.

[Documentation index](../README.md)
