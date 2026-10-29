# EduPredict: academic risk prediction

## Purpose, inputs and outputs

EduPredict estimates how likely a student is to fail or withdraw from a course, early enough for the student to act. It is an EduFusion service that the team built and deployed separately from the gateway. Its model, training notebooks and FastAPI application live in the team's `GraduationGroup101/AI-Student-Predicting-` repository. This chapter describes the model and the gateway integration.

The gateway reads course presentations, academic clocks, assessments, student assessments, virtual learning environment (VLE) events, enrollments and prediction rows. Module and presentation parameters select an enrollment from the authenticated student's own records. A student name or a student ID in the request body cannot select another student's enrollment.

A prediction contains risk_probability, risk_level, at_risk, threshold_used, recommended_action, explanation, model_confidence and data_completeness. Cached predictions match the enrollment's academic clock day, and the gateway selects the newest created_at.

## Model and data

### Dataset and label

We trained the model on the Open University Learning Analytics Dataset (OULAD). The training pipeline reads its studentInfo, studentRegistration, studentAssessment, studentVle, assessments, vle and courses tables. The label at_risk is 1 when a student's final_result is Fail or Withdrawn, and 0 otherwise.

To support predictions at any point in a course, we built a temporal dataset. Each of the 32,593 student records produces one snapshot at course days 0, 30, 60, 90 and 150, for 162,965 rows. Each snapshot uses only the activity and assessments recorded up to that day.

### Features

The final model uses 31 features:

| Group | Features |
| --- | --- |
| Student and course | code_module, gender, disability, age band, highest education, Index of Multiple Deprivation (IMD) band, previous attempts, studied credits, module assessment count, course length |
| Time | days_into_course, snapshot_progress |
| VLE activity | total clicks, active days, clicks per day, quiz, forum and resource clicks, clicks before the course start, days since the last click, click trend, click consistency |
| Assessment | average score, average tutor-marked (TMA) and computer-marked (CMA) assessment scores, submitted and failed counts, submission rate, average days late, score trend, submission consistency |

Features that have no data yet at a snapshot stay missing, and LightGBM handles missing values natively. We removed the registration-timing features days_to_start and registered_early. The model had ranked days_to_start as its most important feature although its correlation with the label was only 0.056, and removing it lowered cross-validated F1 by only 0.0003. After the change, four of the five most important features describe student behavior: average days late, average TMA score, average score and quiz clicks.

### Algorithm and validation

The model is a LightGBM binary classifier (lightgbm 4.3.0) with a learning rate of 0.03, 63 leaves, a maximum depth of 8 and early stopping after 50 rounds without improvement. We validated it with five-fold StratifiedGroupKFold grouped by student, so all snapshots of one student stay in the same fold. The deployed model was then refit on all 162,965 rows with 499 trees, the mean best iteration across folds.

### Results

Mean cross-validated results over the five folds, at the classifier's default 0.5 cut-off:

| Metric | Mean | Standard deviation |
| --- | --- | --- |
| Accuracy | 0.7947 | 0.0061 |
| F1 | 0.7979 | 0.0062 |
| Recall | 0.7674 | 0.0057 |
| Precision | 0.8309 | 0.0075 |
| ROC-AUC | 0.8827 | 0.0044 |

Performance improves as a course progresses and more evidence becomes available:

| Course day | F1 | ROC-AUC |
| --- | --- | --- |
| 0 | 0.7075 | 0.7557 |
| 30 | 0.7624 | 0.8492 |
| 60 | 0.8083 | 0.8910 |
| 90 | 0.8338 | 0.9128 |
| 150 | 0.8812 | 0.9496 |

The service flags a student as at risk when the probability reaches 0.41. We chose this threshold because it gave the best F1 on a 20% student-level split (5,757 students), where it reached F1 0.8353, recall 0.8651 and precision 0.8075. The deployed model was refit on all students, including that split, so the cross-validated figures above are the out-of-sample estimate.

### Risk levels and explanations

| Probability | Risk level | Recommended action |
| --- | --- | --- |
| 0.70 or higher | HIGH | Contact student immediately |
| From the threshold to below 0.70 | MEDIUM | Monitor closely, send reminder |
| Below the threshold | LOW | No action needed |

The explanation lists plain-language reasons, such as days without activity. model_confidence reports the cross-validated F1 and ROC-AUC of the training snapshot day closest to the student's current day. It describes the model at that point in the course, not the individual prediction. data_completeness reports how many of the 31 features had data for the request.

## Prediction workflow

GET /student/prediction checks the enrollment and the current-day cache. On a cache miss, it calls the EduPredict service's /students/{id}/prediction route. The service builds the feature row from that enrollment's records and stores the result as a prediction row. POST bypasses the gateway cache but still calls the same read route.

The gateway adds the service credentials server-side. It categorizes failures and logs them with a request identifier, so a credential or service error never appears as a successful prediction.

Administrators can request a prediction for any student, list current at-risk students and run a bounded demonstration batch. Only the admin role has these gateway permissions. Clock changes commit separately from batch regeneration. A model outage after a successful clock update therefore returns warnings and keeps the new clock.

## What-if scenarios

A what-if scenario lets a student test a plan, such as more VLE activity or a higher assessment score, without changing real records. The gateway stores the simulated inputs, the course day, an evidence snapshot and a revision number in edufusion_student_scenarios. It compares the saved state with current evidence and classifies the scenario as current, needs_reevaluation, stale or invalid. A scenario from an earlier course day, or one that references an assessment that no longer applies, cannot be evaluated.

Evaluation calls the EduPredict service's /students/{id}/scenario-prediction route. Under the integration contract, the service applies the simulated inputs to a copy of the student's evidence and runs its normal feature pipeline. The gateway validates the returned probability, risk level and at_risk value. It then checks the local evidence again before it attaches the hypothetical result to the same scenario revision. Student routes never write simulated scores or VLE events into academic tables, and the gateway rejects any request to apply a scenario to academic records with HTTP 403.

## Limitations

The model uses demographic features, and the training repository does not yet include a subgroup error analysis or a probability calibration study. Gateway regression tests cover ownership, scenario isolation, stale evidence, conflict handling and read-only service calls.

Sources: [student routes](../../backend/src/routes/student.js), [academic queries](../../backend/src/db/queries.js), [scenario store](../../backend/src/db/scenarios.js), [scenario evidence checks](../../backend/src/db/scenarioActual.js), [platform tests](../../backend/test/platform.test.js), [prediction page](../../frontend/src/pages/StudentPredictionPage.jsx).

[Documentation index](../README.md)
