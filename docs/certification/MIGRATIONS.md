# Pinned three-database migration package

Review-only proposal. NOT migration approval. All hashes below are SHA-256 of
the original Git blob bytes. Every blob uses LF. The verifier also accepts a
CRLF checkout after LF normalization, matching the protected controller. It
rejects every other content change and any added/missing/reordered filename.

- EduFusion source: 3dd711bf91b318b707d410d4cb867a589c5d8793 (Draft #82).
- Provider source: 6147630ba68fbce62e32d0ff900246b6585d20cc (Draft #67).
- Legacy source probe: c2ba489e3cc7fd3ab53365e1a7a1ddf4ac51f3b1.

The provider SQL fixture is an exact pinned copy for isolated tests; provider
code/repository is unchanged. No network provider or database is queried by the
suite. The manifest records repository, commit, original path and fixture path.

PR edges: EduFusion #82 (3dd711bf91b318b707d410d4cb867a589c5d8793) -> #81
(6c7891c1dd0131a8c95782d7147322031a65f82f); provider #67
(6147630ba68fbce62e32d0ff900246b6585d20cc) -> #66
(42ac7011e1baa2645df15361765fd377d0c0a999). This remediation branches from
#82 exactly; it does not retarget or modify the provider stack.

## Dependency order

Primary baseline through 021 -> 022 foundation -> 023 application/lock-column fix
-> 024 results -> 025 chat recovery -> 026 video options -> 027 shared source
-> 028 Study outbox -> 029 Oral -> 030 reconciliation -> 031 spending ->
032 participant feedback -> 033 Admin capabilities -> 034 processing consent.

Learning 001 -> 002 retry budget -> 003 usage backfill -> 004 member removal
-> 005 Beta outboxes -> 006 operator fences. Provider canonical 001 is independent
DDL, required before any canonical Beta provider admission. Primary 028 and
Learning 005 must be installed together before Study code can use the Beta path;
primary 030 and Learning 006 are needed before cross-database operator recovery.
Primary 031, then 032-034 must exist before corresponding new application paths.
No atomic transaction spans databases; hold all producers and gates closed until
every independent schema/role/authority check passes.

The protected staging controller remains byte-pinned and ends at 021. It rejects
this package. A separate protected controller review/installation is mandatory.
The manifest/controller pin is evidence, not an instruction to add approvals.

## Primary

| Order | Original path | SHA-256 |
|---|---|---|
| 1 | backend/migrations/001_core.sql | c3df91834623ad30c0540ff8da2ff357da5f6b1df6e4630569093648d918c213 |
| 2 | backend/migrations/002_gateway_state.sql | a15c4930c511b4b0c16126d7ac4acb7868c3f3ae046cb892d77407ec80a0e586 |
| 3 | backend/migrations/003_clock_commands.sql | 7d23030d755b8f0b9cbc43a0128e18052dc016b6761f65f22ab5d510e8caf5c5 |
| 4 | backend/migrations/004_pin_format.sql | 0d39eb0b65b9dbf0ef32b4b32cb52bdd8c98faa9ec9ea76158e4552926c649ad |
| 5 | backend/migrations/005_oral_exam.sql | fa1aed557d0022a7700bb640928cb5f2c6d0916d2052f956d2b88844a72d5d9c |
| 6 | backend/migrations/006_lecture_tools.sql | c516cf0da6e2073e3ae370bede8916b50918ad564a2171216e196112986fd89d |
| 7 | backend/migrations/007_oral_exam_connection.sql | 448bcb2fcc96b7ea02c2df1686a1add56bfb60ff57719c8e8a13a177f15375bb |
| 8 | backend/migrations/007_oral_exam_conversation.sql | 0cf3aaa36447d8b4b1d33fd1c115e367035370b57b5923593fbd5eedc273b751 |
| 9 | backend/migrations/008_oral_exam_connection_attempt.sql | 1126a9e4754237e19c49d3e88c5c125037ffa1b07789d05b447e4d52d3585ed3 |
| 10 | backend/migrations/010_scenario_applications.sql | c84f4deab36ada0ad48e94c48c5203795be7c99ad76c5b9b8e532d64dd05c9dd |
| 11 | backend/migrations/011_oral_exam_evaluation.sql | 870b20753df20d29d4d6ab6a84755b4f284084fd7e801d4d3bb054606b4c09e0 |
| 12 | backend/migrations/012_lecture_library.sql | 5d774c31d4df410c2f938b886ee88931e3d97e6c6051bf33e8976c6fa719b46f |
| 13 | backend/migrations/012_oral_exam_grounding.sql | 19dae0339131cb9a8c8b1ef4ef20d2d0cf232609d5238c88fe2435d689000e90 |
| 14 | backend/migrations/013_student_active.sql | 3dff202328d4a999a94f6d6262270d81841f2ef7c0b2eb8da647fb9b0a164cad |
| 15 | backend/migrations/015_auth_sessions.sql | 7239c02a0425a4987d013f0478edc3c4d5a6efc55cf72d02e58a6016cb9e49f8 |
| 16 | backend/migrations/016_auth_identities.sql | dcf2e778cb1eff5beda3d451e7527c5a5f290287121cf607bc5a4b5802c27258 |
| 17 | backend/migrations/017_auth_runtime_compatibility.sql | 7bb9ba757b4aa78b25179f92fd05a3adcef8b099006bb495a31cc4bd09faeb28 |
| 18 | backend/migrations/018_legacy_session_exchange.sql | ec1a1a942aeb89e14eb26785feab4bd211ef8a62f450a1b2fec5d0f03c7ea9b8 |
| 19 | backend/migrations/019_student_registration.sql | 64a7737e46e6114797fc92b0d7752f9a26eba87d9f71e9342b3c517cb6002bd5 |
| 20 | backend/migrations/020_email_verification.sql | 3c48f675ae502b01213b077f20dc6069d367fee4fe39ca9feb4565a79cb9b8d7 |
| 21 | backend/migrations/021_public_learners.sql | 58c8068fd67d46e70eec0425c50aed5fc9bb20d0f60aa099a282b4d89b8d9aa7 |
| 22 | backend/migrations/022_beta_foundation.sql | dee4dd72ba37dc016836e6bdea2732f29ec1c0ba2d2f3af844aa4fa8736c7eb7 |
| 23 | backend/migrations/023_beta_applications.sql | 1c0a17837a971d272b121df57df9da49906663d91aba3ae4fc6a92006e549e3c |
| 24 | backend/migrations/024_beta_operation_results.sql | 8bc4c9eb0bc1948264a414f89c440a5535d579887a5d199b2d44f809031795ab |
| 25 | backend/migrations/025_beta_chatbot_receipts.sql | 6eb6c7aff798932cef94005f8883e8e9a224efd89d5979aa50be338050172691 |
| 26 | backend/migrations/026_beta_video_options.sql | e59858f9c921a70f7a42d4cfcd0daf1c89da1e1d2d8f87bf579f9d8800d10abd |
| 27 | backend/migrations/027_beta_lecture_tool_source.sql | 97ef22b228d66b5d2f8ccbd8e297b2dfbe6468222b746e3ea3087242847df2e7 |
| 28 | backend/migrations/028_beta_study_outbox.sql | 0958e1dab8f6756cef319bb6298167bd4c6a3f5c757e8ff805e39c24c48fd433 |
| 29 | backend/migrations/029_beta_oral_exam.sql | 7259f3ace34b2cd9e9cec6df1f7205f548ccef75fe05b38285f6bb8e5f140807 |
| 30 | backend/migrations/030_beta_operator_reconciliation.sql | 43a7fc48644fb1248999ae7cf6bd12c3faa2b120c7b3f217b856e41426a488e1 |
| 31 | backend/migrations/031_beta_campaign_spend.sql | 1c582a2dc06478e177d1fce3aef43aa2bd341e06c3de242767f04168a3ab714c |
| 32 | backend/migrations/032_beta_participant_feedback.sql | aa9af81e7b515c0427e5bbbc4c8df748c0adc8a104c683f133704fe880737aaf |
| 33 | backend/migrations/033_beta_feedback_admin.sql | db6433c94bb8a48e3379640122991fe0da211e2ca62f58ba7adaff3e53aca7e0 |
| 34 | backend/migrations/034_beta_feedback_processing_consent.sql | 3c6826a77c16c718bf9f7964b389db35e6283aa399c0cd0a2e3040b6d6272ff1 |

## Learning

| Order | Original path | SHA-256 |
|---|---|---|
| 1 | backend/learning-migrations/001_lecture_study.sql | a96ecbfcfdfa33a7c960eb639b5d1f8ebb7e2925176367cdc278a9efdc761476 |
| 2 | backend/learning-migrations/002_retry_budget.sql | 1bf78eb01c02e3b0b9256c7ec6ba3f8057f4a460abfda284eb0963cd9147cc53 |
| 3 | backend/learning-migrations/003_usage_ledger.sql | fed35e6f0a37b9eb5b8d174f8769cca95ec39675a4e08eb2f9968173add56a8f |
| 4 | backend/learning-migrations/004_member_removal.sql | 704d1b54d477c89b64d207dea9bdbef6ca94e56c9deb1b23334aab866c6c022f |
| 5 | backend/learning-migrations/005_beta_study_outboxes.sql | 02de78eab472430583d0a3f531df4bee0955dbaf63427274f474ebe46957071c |
| 6 | backend/learning-migrations/006_beta_operator_fences.sql | 0b07e9b5e7b580946de17a274b823ec74450510843019169e9c8e81de5b00fa6 |

## Provider

| Order | Original path | SHA-256 |
|---|---|---|
| 1 | migrations/001_beta_video_operations.sql | 3cb029fb3958d7303ef18bb0c4efd83fef4dc0adb0160b65cb187f3567edcb7d |

Controller SHA-256: 5ba6f596687d620ecc8f0bd3d64ba9c18afa3d96a8f7ccaceb9b02160c0da187.

There are 34 primary files, despite historical duplicate numeric prefixes
007 and 012 and historical numbering gaps. Sort full filenames lexicographically;
do not rename, renumber, rewrite or infer a numeric-only sequence.
032/033/034 and all historical migration source files are unchanged.
