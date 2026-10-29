# EduPredict academic risk integration

## Purpose inputs and outputs

EduPredict presents risk estimates for an authenticated student's academic enrollment and supports administrators reviewing current risk. Gateway queries consume course presentations, academic clocks, assessments, student assessments, VLE events, enrollments and prediction rows. Module/presentation parameters select an enrollment within the student's own query results. Names or arbitrary body student IDs do not override this boundary.

The actual result can contain risk_probability, risk_level, at_risk, threshold_used, recommended_action, explanation, model_confidence and data_completeness as supplied or stored. These names do not establish calibration, accuracy or a validated confidence interpretation. Current cached predictions match the enrollment's academic clock day and select the newest created_at.

## Actual workflow

GET /student/prediction checks enrollment and current-day cache, then calls the external student's prediction endpoint if needed. POST bypasses the gateway cache but still uses an upstream GET. The gateway does not select the external persistence route for a student refresh. Provider authentication is constructed server-side. Failures are categorized and logged with a request identifier without returning provider credential errors as successful predictions.

Admin paths can request an arbitrary student prediction, list current at-risk students and run a bounded demo batch. Only admin has those gateway permissions. Clock changes commit separately from batch regeneration, so a model outage returns warnings after a successful clock update.

## What-if workflow and isolation

A scenario stores simulated activity and assessment inputs, the course day, evidence snapshot and revision in edufusion_student_scenarios. The gateway compares saved state with current evidence and classifies it as current, needs_reevaluation, stale or invalid. Stale course day and invalid referenced assessments prevent evaluation. Evaluation calls the external /students/{id}/scenario-prediction integration and verifies the local evidence again before conditionally attaching the hypothetical result to the same revision.

The provider is expected to apply simulation to a copy of raw evidence and use its normal feature pipeline, as described by the integration contract. The provider implementation, features, model weights and training were not inspected here. Current gateway student routes do not write simulated scores or VLE events into academic source tables. The retained scenario applications table is historical schema; its existence does not authorize a current student apply operation.

## Ownership evaluation and limitations

This repository owns identity selection, current cache lookup, scenario validation, state persistence and result presentation. The prediction model, feature engineering, training set, splits, calibration and predictive metrics are external and not verified from available evidence. Demographic columns in a development schema do not prove a documented dataset provenance or an approved fairness policy.

Regression tests exercise ownership, scenario isolation, stale evidence, conflict handling and read-only upstream behavior. They measure engineering contracts, not real-world predictive performance. Before institutional use, obtain a versioned model card, dataset authorization, subgroup error analysis, calibration results and an intervention policy. These are proposed validation requirements rather than completed project achievements.

Evidence: [backend/src/routes/student.js](../../backend/src/routes/student.js), [backend/src/db/queries.js](../../backend/src/db/queries.js), [backend/src/db/scenarios.js](../../backend/src/db/scenarios.js), [backend/src/db/scenarioActual.js](../../backend/src/db/scenarioActual.js), [backend/test/platform.test.js](../../backend/test/platform.test.js), [frontend/src/pages/StudentPredictionPage.jsx](../../frontend/src/pages/StudentPredictionPage.jsx).

[Documentation index](../README.md)
