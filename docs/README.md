# EduFusion AI documentation

Version 1.0, issued 29 October 2026. The documentation describes commit 14d0063 of the EduFusion AI repository.

Start with the [complete technical documentation](official/EDUFUSION_PROJECT_DOCUMENTATION.md), the [executive summary](official/EXECUTIVE_SUMMARY.md) or the [fact sheet](official/PROJECT_FACT_SHEET.md). The complete document is generated from the chapter files listed below by `scripts/documentation/build_documentation.py`.

## Chapters

1. [Introduction](product/overview.md)
2. [Background and related work](research/literature-review-and-educational-impact.md)
3. [Requirements and use cases](product/requirements-and-use-cases.md)
4. [Project methodology](research/methodology-and-evidence.md)
5. [System architecture and technology](architecture/overview.md)
6. [Architecture decisions](architecture/decisions/README.md)
7. [Data architecture: ownership and lifecycle](database/overview.md)
8. [HTTP API: authentication and contracts](api/overview.md)
9. [Registration and learner access](api/registration-and-learner-access.md)
10. [Oral Exam WebSocket protocol](api/websocket-reference.md)
11. [Security, privacy and threat assessment](security/security-architecture.md)
12. [EduPredict: academic risk prediction](ai/edupredict.md)
13. [LectureScribe transcription and the Quiz Generator](ai/lecturescribe-and-question-generator.md)
14. [LectureScribe visual study notes: from lecture video to illustrated notes](ai/visual-study-notes.md)
15. [Academic Chatbot](ai/chatbot.md)
16. [Lecture Study: local retrieval and practice](ai/lecture-study.md)
17. [Oral Exam: adaptive voice practice and scoring](ai/oral-exam.md)
18. [Frontend: routing, state and accessibility](frontend/architecture.md)
19. [Runtime interaction sequences](architecture/runtime-sequences.md)
20. [Deployment, operations and recovery](operations/deployment-and-runbooks.md)
21. [Testing, results and limitations](testing/testing-and-validation.md)

## Appendices

- Appendix A: [Student guide (university-enrolled)](guides/student-and-learner-guide.md)
- Appendix B: [Independent learner guide](guides/learner-guide.md)
- Appendix C: [Administrator guide](guides/administrator-and-advisor-guide.md)
- Appendix D: [Arabic user guide (دليل المستخدم باللغة العربية)](guides/user-guide-ar.md)
- Appendix E: [Developer onboarding and repository structure](guides/developer-onboarding.md)
- Appendix F: [Database schema dictionary](database/schema-reference.md)
- Appendix G: [Migration inventory](database/migrations.md)
- Appendix H: [HTTP endpoint inventory](api/endpoint-reference.md)
- Appendix I: [Configuration variable reference](operations/configuration-reference.md)
- Appendix J: [Test file inventory](testing/test-inventory.md)
- Appendix K: [Requirements traceability matrix](audit/COVERAGE_MATRIX.md)
- Appendix L: [Glossary](glossary.md)

## Machine-readable references

- [OpenAPI 3.1 specification](api/openapi.yaml)
- [Diagram sources](diagrams/README.md)
