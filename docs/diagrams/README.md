# Architecture and runtime diagrams

These 17 diagrams represent the inspected implementation and configuration boundaries. SVG images are generated from diagrams.json using scripts/documentation/render_diagrams.cjs. Mermaid companions provide editable text-based views of the same relationships. Neither representation asserts live hosting state.

- [System context](system-context.svg) ([Mermaid](system-context.mmd))
- [Container architecture](containers.svg) ([Mermaid](containers.mmd))
- [Gateway components](components.svg) ([Mermaid](components.mmd))
- [Deployment configuration and evidence](deployment.svg) ([Mermaid](deployment.mmd))
- [Academic domain declared relationships](academic-erd.svg) ([Mermaid](academic-erd.mmd))
- [Gateway identity and oral relationships](gateway-erd.svg) ([Mermaid](gateway-erd.mmd))
- [Learning domain declared relationships](learning-erd.svg) ([Mermaid](learning-erd.mmd))
- [Google sign in and registration](seq-google.svg) ([Mermaid](seq-google.mmd))
- [Institutional student sign in](seq-student-login.svg) ([Mermaid](seq-student-login.mmd))
- [Actual academic prediction](seq-actual.svg) ([Mermaid](seq-actual.mmd))
- [Hypothetical scenario evaluation](seq-scenario.svg) ([Mermaid](seq-scenario.mmd))
- [Lecture transcription and persistence](seq-transcript.svg) ([Mermaid](seq-transcript.mmd))
- [Lecture Study queue and retrieval](seq-study.svg) ([Mermaid](seq-study.mmd))
- [Chatbot question routing](seq-chatbot.svg) ([Mermaid](seq-chatbot.mmd))
- [Document question generation](seq-quiz.svg) ([Mermaid](seq-quiz.mmd))
- [Oral preparation voice and evaluation](seq-oral.svg) ([Mermaid](seq-oral.mmd))
- [Guarded staging release](seq-release.svg) ([Mermaid](seq-release.mmd))

Academic, identity/oral and learning ER diagrams are subsets of declared relationships; the complete schema appendix contains every constraint and index. Textual owner keys and cross-database enrollment references are logical links rather than foreign keys.
