# EduFusion AI executive summary

EduFusion AI combines academic risk prediction, university and academic assistance, lecture transcription and study, document question generation and adaptive oral practice. Students use their own academic enrollments; administrators inspect aggregate risk, control academic clocks and manage shared knowledge. The current Google onboarding flow creates a public learner without academic records. Optional email-verified student-ID registration creates a student enrollment. Dedicated advisor dashboards are not implemented.

A React frontend communicates with an Express gateway through same-origin HTTP and an Oral Exam WebSocket. PostgreSQL stores academic and gateway state; a separate learning database and leased worker support local Python retrieval and generation. External providers supply predictive inference, university chatbot behavior, transcription, independent quiz generation, language-model reasoning and voice processing. Local code owns validation, state, access boundaries and substantial learning/oral orchestration.

The documentation records current offline test outcomes, full route and migration inventories, schema constraints, architecture and runtime diagrams, user guidance and operational procedures. It does not equate mock-provider tests or historical staging acceptance with present provider availability or scientific validation. The focused literature review verifies five external university cases and compares their methods and limitations with the implemented modules. Published outcomes remain separate from EduFusion engineering results and proposed evaluation. No application, database schema, credential, deployment target or model behavior was changed for documentation.


[Complete official report](EDUFUSION_PROJECT_DOCUMENTATION.md) · [Documentation index](../README.md)
