# Architecture and runtime diagrams

The documentation uses these 18 diagrams. `scripts/documentation/render_diagrams.cjs` generates each SVG image and its Mermaid source from `diagrams.json`.

- [System context](system-context.svg) ([Mermaid](system-context.mmd))
- [Container architecture](containers.svg) ([Mermaid](containers.mmd))
- [Gateway components](components.svg) ([Mermaid](components.mmd))
- [Deployment configuration](deployment.svg) ([Mermaid](deployment.mmd))
- [Academic data model](academic-erd.svg) ([Mermaid](academic-erd.mmd))
- [Gateway identity and Oral Exam data model](gateway-erd.svg) ([Mermaid](gateway-erd.mmd))
- [Learning data model](learning-erd.svg) ([Mermaid](learning-erd.mmd))
- [Google sign-in and registration](seq-google.svg) ([Mermaid](seq-google.mmd))
- [Institutional student sign-in](seq-student-login.svg) ([Mermaid](seq-student-login.mmd))
- [Actual academic prediction](seq-actual.svg) ([Mermaid](seq-actual.mmd))
- [Hypothetical scenario evaluation](seq-scenario.svg) ([Mermaid](seq-scenario.mmd))
- [Lecture transcription and persistence](seq-transcript.svg) ([Mermaid](seq-transcript.mmd))
- [Lecture Study queue and retrieval](seq-study.svg) ([Mermaid](seq-study.mmd))
- [Chatbot question routing](seq-chatbot.svg) ([Mermaid](seq-chatbot.mmd))
- [Visual study notes](seq-visual-notes.svg) ([Mermaid](seq-visual-notes.mmd))
- [Quiz Generator question generation](seq-quiz.svg) ([Mermaid](seq-quiz.mmd))
- [Oral preparation voice and evaluation](seq-oral.svg) ([Mermaid](seq-oral.mmd))
- [Guarded staging release](seq-release.svg) ([Mermaid](seq-release.mmd))

The three data-model diagrams show the main relationships only. Appendix F lists every table, constraint and index. Text owner keys and references between databases are logical links, not foreign keys.
