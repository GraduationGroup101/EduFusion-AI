# Background and related work

This chapter reviews five published university deployments that address the educational problems EduFusion targets: early-warning analytics, lecture transcription, conversational student support, AI-assisted question writing and oral assessment. It first summarizes the technical background that EduFusion builds on. It then compares each deployment with EduFusion and closes with the research gap that the project addresses.

We checked each case against its original publication or institutional report. The selection is purposive rather than a systematic review, so it does not establish that a feature is new worldwide. No external effect size, satisfaction percentage, cost figure or agreement statistic in this chapter is an EduFusion measurement or an expected EduFusion outcome. Chapter 4 describes how the team plans to measure EduFusion's own educational effect.

## Technical background

### Large language models

A large language model (LLM) is a neural network trained on large text collections to predict and generate text. Given instructions and context, an LLM can answer questions, summarize material, write questions and judge answers against criteria. EduFusion uses hosted LLM APIs from third parties, Groq and OpenRouter, and the Lecture Study engine can run a local model. LLM output can be fluent but wrong, so EduFusion constrains it with source material, strict JSON schemas and validation in the gateway.

### Retrieval-augmented generation

Retrieval-augmented generation (RAG) combines a retriever with a generator [1]. The retriever finds the passages most relevant to a question in a document collection. The generator then writes an answer conditioned on those passages, which grounds the answer in known sources and lets the system cite them. The EduFusion chatbot service splits uploaded documents into chunks, embeds them and ranks them with dense vector search combined with BM25 keyword ranking. Lecture Study applies the same idea to a saved lecture transcript and accepts only citations to the retrieved chunks.

### Speech-to-text and text-to-speech

Speech-to-text (STT), also called automatic speech recognition, converts spoken audio into text. Whisper is a widely used STT model trained on a large multilingual audio collection [2]. The team's LectureScribe service uses Faster-Whisper, an optimized Whisper implementation, to transcribe Arabic and English lectures. Text-to-speech (TTS) converts text into synthetic speech. The Oral Exam module uses ElevenLabs, a third-party API, for real-time STT of student answers and for TTS of the examiner's questions.

### Academic risk classification

Early-warning systems treat academic risk as a classification problem: given a student's records so far, estimate the probability that the student will fail or withdraw. The Open University Learning Analytics Dataset (OULAD) is a public dataset of student demographics, registrations, assessment results and virtual learning environment (VLE) activity built for this kind of research [3]. The team's EduPredict service trains a gradient-boosted decision tree classifier (LightGBM) on OULAD snapshots taken at several points in a course. It reports a risk probability, a risk level (low, medium or high) and explanations of the main risk signals.

### Question generation with controlled difficulty

Automatic question generation (AQG) creates assessment items from source text. Kurdi et al. [4] reviewed 93 AQG papers published between 2015 and early 2019. They found little work on generating questions of controlled difficulty, and they called for better experimental reporting and harmonized evaluation metrics. LLMs make generation easier, but the difficulty of a generated item still has to be measured rather than assumed. The EduFusion Quiz Generator lets the student choose a difficulty level (Easy, Medium or Hard); the [Quiz Generator chapter](../ai/lecturescribe-and-question-generator.md) describes how the gateway validates and forwards this choice.

## Case 1: StudentAnalyse (Czech Technical University)

**Reported results.** The Open University reports that the Faculty of Mechanical Engineering at the Czech Technical University (CTU) used StudentAnalyse with tutor interventions from 2015/16 to 2018/19 [5]. The historical first-year dropout and failure rate of 37% fell to 19% after the system was introduced. The university attributes 422 additional continuing students and CZK 27.9 million in funding income to the deployment. The underlying model was developed on 994 students in 2013/14 and verified on 917 students in 2014/15 [6]. This is an institutional impact account rather than a randomized trial, so it does not separate the effect of prediction from that of advising or cohort changes.

**Comparison with EduFusion.** Like StudentAnalyse, EduPredict estimates each student's academic risk from assessment and engagement evidence and presents it for human interpretation. Unlike the CTU deployment, EduFusion has no tutor intervention workflow and no recorded retention outcomes, and its model is trained on OULAD rather than on the university's own records. EduFusion adds what-if scenarios: a student can test a study plan, such as a higher assessment score, and see a hypothetical prediction that is stored separately and never changes academic records.

## Case 2: ClassTranscribe (University of Illinois)

**Reported results.** Angrave et al. [7] describe three engineering courses that used ClassTranscribe, a system for searchable captioned video, transcripts and links to moments in a video. In a computer science course of 271 students, lowest-quartile performance was 3.3 percentile points higher than in earlier semesters. In separate surveys, 77% of 206 respondents found the system useful for exam preparation and 96% of 239 respondents recommended its continued use. The comparison is historical and the course also changed its teaching format, so the results do not isolate the effect of the tool.

**Comparison with EduFusion.** Like ClassTranscribe, LectureScribe gives students text transcripts of recorded lectures. Unlike ClassTranscribe, EduFusion does not yet provide course-wide search, timestamp deep links or instructor analytics, and it has no published accessibility evaluation. EduFusion extends transcript access with [visual study notes](../ai/visual-study-notes.md), which pair lettered slide frames with the lecturer's explanation, key takeaways and review questions, exportable as PDF. It also links each saved lecture to Lecture Study chat with citations, lecture quizzes and oral-exam practice.

## Case 3: Pounce (Georgia State University)

**Reported results.** Page and Gehlbach [8] report a 2016 randomized field trial of Pounce, a text-message assistant that sent personalized admissions reminders, answered questions and escalated difficult cases to staff. Among 7,489 admitted students, the 1,948 students who had already committed to Georgia State University enrolled on time 3.3 percentage points more often than the control group. The effect for students who had not committed was close to zero. The intervention combined outreach, answers and staff support, so it does not isolate the effect of the chat interface.

**Comparison with EduFusion.** Like Pounce, the EduFusion Academic Chatbot answers students' questions in natural language at any time. Unlike Pounce, the chatbot answers only when asked: it sends no outbound messages, tracks no admissions tasks and has no staff handoff. EduFusion adds RAG answers grounded in university documents and the student's own uploaded documents, and it answers questions about a student's academic standing from records that the student is authorized to read.

## Case 4: AI-assisted questions (University of British Columbia)

**Reported results.** Al-Najafi et al. [9] report a participant-blinded randomized trial at the University of British Columbia (UBC), conducted on 8 and 9 December 2024. It randomized 258 first-year medical students, 127 to an AI-generated exam and 131 to a student-written exam, each with 112 formative open-resource items written to the same objectives. ChatGPT generated the AI-assisted items and Gemini validated them. Preparation took 4.2 minutes per item with AI assistance and 19.6 minutes without, about 79% less time. AI-assisted items discriminated slightly less well between stronger and weaker students (0.19 versus 0.25). The trial was registered retrospectively on ClinicalTrials.gov (NCT07481162, 18 March 2026), and its low-stakes setting limits conclusions about summative exams.

**Comparison with EduFusion.** Like the UBC workflow, the Quiz Generator uses an LLM to write multiple-choice questions from source material. Unlike the UBC workflow, EduFusion has no curriculum-matched human review or second-model validation step; students practice directly with the generated items. The page sends the selected difficulty level, and level-aware generation in the Quiz Generator service is planned work. EduFusion adds self-service generation from a student's own PDF, DOCX, TXT or PPTX file, with multiple-choice, true/false and essay questions, a chosen question language and an interactive practice view.

## Case 5: Viva (NYU Stern)

**Reported results.** Ipeirotis and Rizakos [10] report voice-based oral assessments in two undergraduate cohorts at NYU Stern: 36 students in Fall 2025 and 37 in Spring 2026. A council of three LLMs graded each interview through deliberation, with rules for human audit. Perfect agreement pooled across five rubric dimensions rose from 29% to 74% in Fall and from 49% to 86% in Spring. These figures measure agreement between models, not the share of correctly graded students. The marginal grading cost was under one dollar per exam, excluding the voice subscription, authoring and human review, and formal blinded expert validation remains future work.

**Comparison with EduFusion.** Like Viva, the EduFusion Oral Exam asks spoken questions, follows up on answers and grades from the transcript. Unlike Viva, EduFusion uses one examiner model with criteria derived from the source material and a deterministic score calculation, and the team has not yet measured agreement with expert graders. EduFusion adds self-service ten-minute practice in English or Arabic on the student's own uploaded material or saved lecture, and the session resumes after a dropped connection.

## Summary of the reviewed systems

| System | Need addressed | Shared with EduFusion | EduFusion addition |
| --- | --- | --- | --- |
| StudentAnalyse | Early warning of academic risk | Risk estimate from assessment and engagement evidence | What-if scenarios kept separate from academic records |
| ClassTranscribe | Access to recorded lectures | Lecture transcripts | Visual study notes, lecture chat, quizzes and oral practice |
| Pounce | Student support by conversation | Natural-language answers to student questions | Document-grounded answers and owner-scoped academic standing |
| UBC trial | Faster question writing | LLM-generated multiple-choice questions | Self-service generation with difficulty and language choice |
| Viva | Scalable oral assessment | Spoken questions with transcript-based grading | Ten-minute bilingual practice that resumes after disconnection |

## Research gap and project contribution

The reviewed systems each address one need in isolation: risk prediction (StudentAnalyse), lecture access (ClassTranscribe), enrollment messaging (Pounce), question authoring (UBC trial) or oral grading (Viva). None of the five combines these in one bilingual (Arabic and English) platform where a student moves from a risk explanation to lecture notes, generated practice and voice-based oral revision on the same material. EduFusion contributes (1) an integrated learner workflow across six modules, (2) Arabic and English interfaces and generation, (3) source-grounded lecture quizzes and oral-exam criteria, and (4) isolated what-if risk scenarios that never alter academic records.

These are engineering contributions. Their effect on learning, retention or attainment has not yet been measured; Chapter 4 sets out the planned evaluation.

## Academic references

[1] P. Lewis et al., "Retrieval-augmented generation for knowledge-intensive NLP tasks," in Proc. Advances in Neural Information Processing Systems (NeurIPS), 2020, arXiv:2005.11401. [Online]. Available: https://arxiv.org/abs/2005.11401

[2] A. Radford, J. W. Kim, T. Xu, G. Brockman, C. McLeavey, and I. Sutskever, "Robust speech recognition via large-scale weak supervision," in Proc. 40th Int. Conf. Machine Learning (ICML), 2023, arXiv:2212.04356. [Online]. Available: https://arxiv.org/abs/2212.04356

[3] J. Kuzilek, M. Hlosta, and Z. Zdrahal, "Open University Learning Analytics dataset," Scientific Data, vol. 4, Art. no. 170171, 2017, doi: 10.1038/sdata.2017.171.

[4] G. Kurdi, J. Leo, B. Parsia, U. Sattler, and S. Al-Emari, "A systematic review of automatic question generation for educational purposes," Int. J. Artif. Intell. Educ., vol. 30, no. 1, pp. 121–204, 2020, doi: 10.1007/s40593-019-00186-y.

[5] The Open University, "Using predictive learning analytics to improve student retention," Computing Research impact case. Accessed: Oct. 29, 2026. [Online]. Available: https://computing-research.open.ac.uk/impact-cases/using-predictive-learning-analytics-to-improve-student-retention/

[6] Z. Zdrahal, M. Hlosta, and J. Kuzilek, "Analysing performance of first year engineering students," presented at the Data Literacy for Learning Analytics Workshop, LAK 2016, updated author manuscript. Accessed: Oct. 29, 2026. [Online]. Available: https://oro.open.ac.uk/58597/1/5FS-pub-final.pdf

[7] L. Angrave et al., "Improving student accessibility, equity, course performance, and lab skills: How introduction of ClassTranscribe is changing engineering education at the University of Illinois," in Proc. 2020 ASEE Virtual Annual Conf. Content Access, 2020, doi: 10.18260/1-2--34796.

[8] L. C. Page and H. Gehlbach, "How an artificially intelligent virtual assistant helps students navigate the road to college," AERA Open, vol. 3, no. 4, pp. 1–12, 2017, doi: 10.1177/2332858417749220.

[9] D. Al-Najafi et al., "Psychometric performance and student perceptions of AI- versus student-generated multiple-choice questions: A single-center randomized controlled trial," BMC Med. Educ., vol. 26, Art. no. 1376, 2026, doi: 10.1186/s12909-026-09671-0.

[10] P. Ipeirotis and K. Rizakos, "Scalable and personalized oral assessments using voice AI," arXiv:2603.18221v3, Jul. 2026, author manuscript associated with Commun. ACM, doi: 10.1145/3831714. [Online]. Available: https://arxiv.org/abs/2603.18221v3

Sources: [student routes](../../backend/src/routes/student.js), [scenario store](../../backend/src/db/scenarios.js), [chatbot routes](../../backend/src/routes/chatbot.js), [lecture library](../../backend/src/lectureLibrary/index.js), [visual notes proxy](../../backend/src/routes/lectureVisual.js), [Lecture Study engine](../../services/lecture-study/engine.py), [lecture tools](../../backend/src/lectureTools/index.js), [Quiz Generator route](../../backend/src/routes/questionGenerator.js), [oral exam grading](../../backend/src/oralExam/grading.js), [oral exam realtime session](../../backend/src/oralExam/realtime.js).

[Documentation index](../README.md)
