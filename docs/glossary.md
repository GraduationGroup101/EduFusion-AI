# Glossary

| Term | Meaning |
| --- | --- |
| Actual prediction | An EduPredict risk prediction made from a student's current academic records, or the stored result for the same day |
| Baseline | The source commit (14d0063) that this document describes |
| C4 container | A deployable runtime building block in an architecture view; not necessarily a Docker container |
| Canonical chatbot mode | The chatbot integration in which the gateway sends a signed identity and the chatbot service keeps a separate workspace for each account |
| Difficulty | Two separate scales. Quiz Generator difficulty (Easy, Medium, Hard) is chosen by the student for each generated quiz and applies to the Quiz Generator only; lecture-transcript quizzes and Lecture Study quizzes do not take a difficulty level. Oral Exam turn difficulty (foundation, application, analysis) is set internally by the examiner for each turn. The two scales are not mapped to each other |
| EduFusion services | The services the team built, each in its own repository and deployed separately behind the gateway: the gateway itself, EduPredict, LectureScribe, the Quiz Generator and the university chatbot |
| Entitlement | An account's saved right to access a lecture job or shared content |
| Grounding | Limiting the context, citations and criteria a model uses to the selected source material |
| Hypothetical prediction | The result of an isolated what-if scenario; it never changes academic records |
| Learning domain | The separately configured database and worker state used by Lecture Study |
| Lease fence | A rotating database token that rejects writes from an outdated worker or socket |
| Lecture Study summary | Section summaries and concepts produced from the text of a stored lecture transcript |
| LectureScribe | The team's lecture-processing service; it transcribes YouTube lectures and builds visual study notes |
| Owner key | A namespaced identifier (`student:ID` or `user:ID`) that scopes data to one account |
| PGlite | A PostgreSQL-compatible engine that runs inside the automated tests |
| Quiz Generator | The EduFusion service and page (Arabic: «مولّد الاختبارات») that builds multiple-choice, true/false and essay questions from an uploaded document |
| Third-party API | An external service that EduFusion calls but does not build, such as Google OAuth, YouTube, ElevenLabs, Groq, OpenRouter, hosted language model APIs and email delivery |
| Visual study notes | LectureScribe notes built from a lecture video: the lecturer's explanation beside lettered slide frames, with key takeaways, review questions, the transcript and a PDF |

[Documentation index](README.md)
