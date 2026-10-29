# Literature Review Related Work and Educational Impact

## Purpose and evidence boundaries

This focused review examines all five university cases in the supplied EduFusion hackathon impact brief. It uses the brief as a discovery aid, then checks the cited original publications or institutional reports. Source verification was performed on 29 October 2026. This is a purposive related-work review, not an exhaustive systematic review or meta-analysis: no comprehensive database search, preregistered inclusion protocol or pooled effect estimate was performed.

Three evidence categories are kept separate. Published external findings describe other systems and populations. Verified EduFusion implementation describes source and offline engineering checks at the recorded commit. Proposed EduFusion evaluation describes work not yet performed. No external effect size, satisfaction percentage, cost figure or agreement statistic is an EduFusion measurement or an expected deployment outcome.

## Educational problems and causal pathways

The project addresses a sequence of practical needs: identifying academic difficulty, accessing recorded material, obtaining timely guidance, creating practice opportunities and explaining knowledge through dialogue. The plausible pathway is tool availability, appropriate use, useful learning or support action, and eventual educational outcome. Implementation establishes the first step only. A causal claim about retention or attainment also requires evidence that users received the intended intervention, a defensible comparator, measured outcomes and control of alternative explanations.

The five cases support investigation of these pathways, but they do not form a common experiment. A reported before-and-after retention change is not equivalent to a randomized enrollment effect. Survey recommendation is not attainment, item-writing speed is not learning gain, and agreement between models is not independent grading validity. Outcomes therefore remain separate rather than combined into a universal educational impact score.

## Case one StudentAnalyse at Czech Technical University

**Published evidence.** The Open University reports that CTU's Faculty of Mechanical Engineering used StudentAnalyse with tutor interventions in 2015/16–2018/19. Its historical average first-year dropout/failure rate of 37% was compared with 19% after implementation: an 18 percentage-point difference. The institution attributes 422 additional continuing students and CZK 27.9 million in funding income to the deployment. This is an institutional impact account, including a vice-dean's confirmation, rather than randomized evidence isolating prediction from advising or cohort changes [L1].

The linked updated KMi manuscript describes model development using 994 students in 2013/14, verification using 917 in 2014/15 and subsequent tutor intervention cohorts. Its credit/progression context explains why academic milestones mattered [L2]. The impact report's longer deployment window must not be confused with the manuscript's four-year analysis. [L1](https://computing-research.open.ac.uk/impact-cases/using-predictive-learning-analytics-to-improve-student-retention/), [L2](https://oro.open.ac.uk/58597/1/5FS-pub-final.pdf).

**Comparison with EduFusion.** EduPredict similarly exposes academic evidence and risk to support human interpretation. EduFusion's student what-if plan additionally separates simulated evidence from institutional records. The gateway has admin risk lists, but a complete advisor case-management/intervention delivery workflow and recorded retention outcomes are not established. The CTU model, milestone rules and data are not the verified internals of EduPredict. The engineering contribution to investigate is whether isolated scenarios and explicit evidence freshness help students plan without corrupting academic truth; its educational value remains a testable hypothesis.

## Case two ClassTranscribe at the University of Illinois

**Published evidence.** Angrave et al. (2020) describe three engineering-course cases using searchable captioned video, transcripts and video-moment links. The CS course had 271 students and changed its instructional delivery. Lowest-quartile performance was reported 3.3 percentile points above earlier semesters. Separate surveys reported 77% exam-preparation usefulness among 206 responses and 96% recommending reuse among 239. These denominators are not the CS cohort size. Historical comparisons, changed teaching format and self-selected use limit causal attribution; perceived usefulness is not a measured learning gain [L3]. [Publisher record](https://peer.asee.org/34796), [institutional full text](https://publish.illinois.edu/ilearngroup/files/2020/05/ASEE-2020-ClassTranscribe.pdf).

**Comparison with EduFusion.** LectureScribe supplies durable transcript access and lecture-specific practice; the queued Lecture Study engine adds summaries, chunk retrieval and citations. This is a meaningful content-access analogy. It does not establish feature parity with ClassTranscribe's accessible player, course-wide search, timestamp deep links, instructor analytics or documented disability access. A transcript endpoint alone does not prove that any of those interfaces exists. EduFusion should test locating a specified explanation, source navigation, transcription errors and task completion with diverse learners, separately from later retention or examination outcomes.

## Case three Pounce at Georgia State University

**Published evidence.** Page and Gehlbach's 2017 article reports a 2016 randomized field trial of personalized admissions SMS, task-linked reminders, answers and staff escalation. Among 7,489 admitted students, assignment was stratified by prior commitment to GSU; the committed subgroup numbered 1,948. Its on-time GSU enrollment effect was +3.3 percentage points, with standard error 0.016 in Table 6. Relative to the subgroup control enrollment of 84.6%, this is approximately 21.4% lower non-enrollment, not a 21-point gain. Effects for uncommitted admits were essentially zero. The intervention combines outreach and support; it does not isolate a generic chat interface or establish later degree completion [L4]. [Original article](https://journals.sagepub.com/doi/full/10.1177/2332858417749220).

**Comparison with EduFusion.** EduFusion offers reactive university/document questions and protected academic answers. The inspected code does not implement Pounce's admissions task records, personalized outbound SMS campaign or documented staff handoff workflow. Google signup is an account/enrollment operation, not an enrollment-support intervention of the studied kind. The closest contribution to evaluate is trustworthy, owner-scoped access to academic information; a future outreach study would first need an implemented delivery and escalation workflow. Claims about reducing university administration workload require timed staff measurements, not extrapolation from another chatbot.

## Case four AI assisted questions at the University of British Columbia

**Published evidence.** Al-Najafi et al. (2026) report a participant-blinded, single-center randomized trial conducted on 8–9 December 2024. It randomized 258 first-year medical students, 127/131 by arm, to 112-item formative open-resource exams built by two teams of senior students using identical objectives. ChatGPT generated and Gemini validated AI-assisted items. Mean preparation time was 4.2 versus 19.6 minutes per item; the rounded-means reduction is 78.6%, approximately 79%. Student-written items had higher discrimination, 0.25 versus 0.19; non-significant perception differences do not establish equivalence. Retrospective registration, a student-author comparator and the low-stakes setting constrain inference; neither perceived preparedness nor high-stakes validity was improved by assumption [L5]. [Original article](https://link.springer.com/article/10.1186/s12909-026-09671-0).

**Comparison with EduFusion.** EduFusion generates questions from documents or saved lecture evidence, validates supported counts and stores practice artifacts in the relevant workflow. This does not reproduce the trial's curriculum-matched, human-supervised development protocol, two-model validation or medical exam design. The 79% figure cannot be applied to the gateway's response time or an instructor's end-to-end authoring work. An appropriate evaluation should log source preparation, generation, review, correction and rejected items, then assess usable-item yield and item quality against a declared human comparator. Different question types and languages need their own evaluation.

## Case five Viva at NYU Stern

**Published evidence.** Ipeirotis and Rizakos report two undergraduate cohorts, 36 students in Fall 2025 and 37 in Spring 2026. Voice interviews were graded by a three-model council with deliberation and human-audit rules. Perfect agreement pooled across five rubric dimensions rose from 29% to 74% in Fall and 49% to 86% in Spring. These are dimension-level model-agreement rates, not percentages of correctly graded students. Under-one-dollar marginal grading excludes the voice subscription, authoring and human review; the Spring grading cost is estimated. Formal blinded expert validation remained future work. The inspected version is arXiv v3, dated 26 July 2026; its record identifies a Communications of the ACM publication [L6]. [Versioned manuscript](https://arxiv.org/html/2603.18221v3).

**Comparison with EduFusion.** Both systems use spoken follow-up and transcript-based assessment, but EduFusion uses a ten-minute practice session with source-grounded criteria, persisted leases and deterministic score aggregation. It does not implement the reported three-model deliberative council. Its transport resilience tests and arithmetic grading tests do not measure agreement with experts. No comparable per-exam billing evidence or student cohort exists in this audit. A defensible contribution to investigate is reproducible practice feedback under interruption, with separate tests of semantic grading validity, audio transcription errors and equitable interaction in English and Arabic.

## Verification of the supplied brief

| Case | Primary evidence checked | Qualification applied to the brief |
| --- | --- | --- |
| StudentAnalyse | University impact account and updated KMi manuscript | Institutional attribution and intervention package; manuscript and longer impact windows distinguished |
| ClassTranscribe | Publisher record and Illinois-hosted paper | Survey denominators separated from course cohort; historic comparison kept distinct from causal effect |
| Pounce | Original AERA Open article, methods and outcome tables | Committed subgroup and absolute versus relative change retained |
| AI question generation | Original BMC Medical Education article, methods, feasibility and limitations | Publication date separated from intervention date; comparator and review costs stated |
| Viva | Versioned full manuscript and arXiv publication metadata | Cohort-specific dimension agreement, limited validity evidence and marginal cost scope preserved |

The supplied document was reviewed as research material. Its presentation labels do not make all five cases randomized experiments. Some DOI resolver endpoints were inaccessible; publisher, institution or author-manuscript alternatives supplied the original evidence. The separately published ACM version was not independently read, so the detailed Viva extraction is pinned to v3.

## Defensible gaps and candidate contributions

These are gaps in the evidence available for this EduFusion implementation, not claims that no other researcher has addressed them. The five selected cases are insufficient to establish global novelty. A broader systematic search and a prior-art review would be required before describing any feature as a first or unique contribution.

The platform offers an opportunity to study integration across risk explanation, content-based practice and voice revision while preserving account and data boundaries. That integration is implemented at the engineering level; its contribution to learning remains unmeasured. Candidate questions include whether students distinguish hypothetical from actual predictions, whether grounded citations help them correct misconceptions, and whether interruption-resilient oral sessions preserve both usable feedback and confidence in the process.

A second gap concerns applicability to the actual user setting. EduFusion has Arabic/English support, but no bilingual controlled learning study, dialect fairness evidence or full accessibility assessment is established. Separate analyses should consider proficiency, transcription quality, reading direction, assistive technology and access to audio equipment without assuming that a language toggle resolves those issues.

A third gap is the relationship between technical reliability and educational validity. Owner isolation, structured JSON and correct score arithmetic are necessary safeguards, yet they cannot prove correct content, calibrated risk or valid oral assessment. Evaluation should retain these layers as separate outcomes so an improved error rate is not relabeled a learning gain.

## Proposed EduFusion educational evaluation

Before collecting student data, obtain appropriate institutional review, consent, data-processing agreements and an accessible participation alternative. Register primary outcomes, assignment, exclusions, analysis and missing-data handling in advance. Choose sample size through a justified power or precision analysis; none is invented here. Use authorized de-identified fixtures for preliminary engineering work.

| Proposed study | Comparator and primary measurement | Additional validity checks |
| --- | --- | --- |
| Risk understanding and planning | Existing evidence display versus scenario-assisted workflow; correct interpretation and planning-task performance | Verify actual/hypothetical distinction, stale-data handling, subgroup calibration only with external model evidence |
| Lecture navigation and practice | Video/transcript baseline versus supported study tools; time and accuracy locating an explanation | Source correctness, accessibility, delayed knowledge measure and use logs |
| University assistance | Existing information access versus the implemented reactive assistant; verified task completion and staff time | Answer support, escalation design if added, privacy failures and language differences |
| Question authoring | Declared human-author process versus source-based generation plus full review; minutes per accepted item | Blinded expert quality, correction/rejection rate and psychometric evidence if used in assessment |
| Oral practice | Declared human-rubric or standard-practice comparator; blinded expert agreement and feedback quality | Transcription error, incomplete coverage, reconnect behavior, repeated-session stability and subgroup fairness |

Retention and attainment need longer follow-up and an intervention design appropriate to those endpoints. Operational costs should include voice, model calls, retries, setup, review, hosting and support. Analyze uncertainty and adverse outcomes alongside benefits. Until these studies exist, EduFusion can be described as an implemented platform with tested engineering behavior and literature-motivated evaluation questions; educational impact remains proposed.

## Academic references

[L1] The Open University. (n.d.). Using predictive learning analytics to improve student retention. Computing Research institutional impact case. [Source](https://computing-research.open.ac.uk/impact-cases/using-predictive-learning-analytics-to-improve-student-retention/). Accessed 29 October 2026.

[L2] Zdrahal, Z., Hlosta, M., & Kuzilek, J. (2016; updated institutional manuscript). Analysing performance of first year engineering students. Data Literacy for Learning Analytics Workshop, LAK 2016. The hosted KMi update includes later intervention evidence; its independent revision date is not established. [Manuscript](https://oro.open.ac.uk/58597/1/5FS-pub-final.pdf).

[L3] Angrave, L., Jensen, K., Zhang, Z., Mahipal, C., Mussulman, D., Schmitz, C. D., Baird, R. T., Liu, H., Sui, R., Wu, M. S., & Kooper, R. (2020). Improving student accessibility, equity, course performance, and lab skills: How introduction of ClassTranscribe is changing engineering education at the University of Illinois. 2020 ASEE Virtual Annual Conference Content Access. [doi:10.18260/1-2--34796](https://doi.org/10.18260/1-2--34796).

[L4] Page, L. C., & Gehlbach, H. (2017). How an artificially intelligent virtual assistant helps students navigate the road to college. AERA Open, 3(4), 1–12. [doi:10.1177/2332858417749220](https://doi.org/10.1177/2332858417749220).

[L5] Al-Najafi, D., Krause, K. D., Wang, Y., Zuo, Q. K., Koblanski, M. E., Leong, C. J., Schmidt, E., Faran, M., Verma, V., Vyas, R., Campbell, M., Hwang, J., Deng, J., & Palepu, A. (2026). Psychometric performance and student perceptions of AI- versus student-generated multiple-choice questions: A single-center randomized controlled trial. BMC Medical Education, 26, Article 1376. [doi:10.1186/s12909-026-09671-0](https://doi.org/10.1186/s12909-026-09671-0).

[L6] Ipeirotis, P., & Rizakos, K. (2026). Scalable and personalized oral assessments using voice AI. arXiv:2603.18221v3. Author manuscript associated with Communications of the ACM, [doi:10.1145/3831714](https://doi.org/10.1145/3831714). [Versioned source](https://arxiv.org/abs/2603.18221v3).

Implementation comparison evidence: [backend/src/routes/student.js](../../backend/src/routes/student.js), [backend/src/db/scenarios.js](../../backend/src/db/scenarios.js), [backend/src/routes/chatbot.js](../../backend/src/routes/chatbot.js), [backend/src/lectureLibrary/index.js](../../backend/src/lectureLibrary/index.js), [services/lecture-study/engine.py](../../services/lecture-study/engine.py), [backend/src/lectureTools/index.js](../../backend/src/lectureTools/index.js), [backend/src/oralExam/grading.js](../../backend/src/oralExam/grading.js), [backend/src/oralExam/realtime.js](../../backend/src/oralExam/realtime.js).

[Documentation index](../README.md)
