-- S-02 additive consent capabilities. No approval, enablement or participant opt-in is seeded.
CREATE TABLE beta_feedback_notices(
 version TEXT PRIMARY KEY, content JSONB NOT NULL, content_hash TEXT NOT NULL CHECK(content_hash ~ '^[a-f0-9]{64}$'),
 UNIQUE(version,content_hash),CHECK(content_hash=encode(sha256(convert_to(content::text,'UTF8')),'hex'))
);
INSERT INTO beta_feedback_notices SELECT 'beta-feedback-processing-v2',v,encode(sha256(convert_to(v::text,'UTF8')),'hex') FROM (SELECT '{"version": "beta-feedback-processing-v2", "status": "proposed_for_human_policy_and_legal_review", "en": {"title": "Optional use of Private Beta feedback \u2014 proposed notice", "choice": "Submitting feedback uses the separate beta-feedback-v1 notice. The choices below are additional and optional. Declining or withdrawing them does not affect learning access, trial time, quotas, or the ability to submit feedback. Nothing is selected by default.", "analytics": "Allow restricted Admin analysis of my structured ratings, selected issue categories and retained submission status to evaluate the pilot and improve EduFusion. Reports describe only the authorized cohort, use conservative small-group suppression, and are not representative or guaranteed anonymous. No unrestricted exports or AI-generated summaries are included.", "manual_review": "Allow specifically authorized Admin reviewers to inspect my structured ratings and selected issues, categorize reported problems, assign triage and resolution states, and follow up internally for usability, accessibility and learning-quality review. Review uses a case reference rather than my name or email. Small cohorts may still permit identification.", "text_review": "Additionally allow specially authorized reviewers to read the optional problem details and suggestions I supplied and record bounded internal issue-resolution notes. This requires manual review permission. Without this separate choice, these text fields and internal text notes are unavailable to reviewers.", "boundaries": "No prompts, documents, recordings, transcripts, provider responses or sensitive account details are automatically attached. Only an operation I explicitly selected may be linked to my submission; Admin review does not receive its content or operation identifier. Feedback processing uses no paid AI services and cannot grant refunds, trial extensions or launch access.", "retention": "Answers remain limited to 90 days and submission receipts to 180 days from the original submission. A later authorization does not extend either period or restore deleted answers. Authorization evidence contains the exact notice version and hash, displayed language, choices and timestamps, not feedback text or browsing identifiers; it is retained no longer than the associated receipt, or 180 days for a pre-submission choice. Internal notes cannot outlive the answers. Restricted content-free Admin audit evidence has a 180-day limit. Encrypted restricted backups may retain deleted data for up to 30 additional days under the submission notice; deletions must be replayed before any restore is opened. These operational controls remain prerequisites requiring verification.", "withdrawal": "I can change these optional choices or withdraw all additional processing permission here. Feedback withdrawal separately deletes my answers and stops additional processing. Expired, withdrawn or revoked material is unavailable. Future reports and review must exclude it; previously viewed information cannot be made unseen. Removing an authorized contributor places aggregate release on a privacy hold until a separate review. Withdrawing does not reopen AI access.", "review": "PROPOSED WORDING: human policy/legal approval, independent consent-mechanism review, operational privacy/deletion prerequisites and separate activation authorization are required. A checkbox, Admin grant, feature flag or project-owner approval alone does not authorize processing."}, "ar": {"title": "\u0627\u0644\u0627\u0633\u062a\u062e\u062f\u0627\u0645 \u0627\u0644\u0627\u062e\u062a\u064a\u0627\u0631\u064a \u0644\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0627\u0644\u0646\u0633\u062e\u0629 \u0627\u0644\u062a\u062c\u0631\u064a\u0628\u064a\u0629 \u0627\u0644\u062e\u0627\u0635\u0629 \u2014 \u0625\u0634\u0639\u0627\u0631 \u0645\u0642\u062a\u0631\u062d", "choice": "\u064a\u062e\u0636\u0639 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0644\u0625\u0634\u0639\u0627\u0631 beta-feedback-v1 \u0627\u0644\u0645\u0646\u0641\u0635\u0644. \u0627\u0644\u062e\u064a\u0627\u0631\u0627\u062a \u0627\u0644\u062a\u0627\u0644\u064a\u0629 \u0625\u0636\u0627\u0641\u064a\u0629 \u0648\u0627\u062e\u062a\u064a\u0627\u0631\u064a\u0629. \u0644\u0627 \u064a\u0624\u062b\u0631 \u0631\u0641\u0636\u0647\u0627 \u0623\u0648 \u0633\u062d\u0628\u0647\u0627 \u0641\u064a \u0627\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 \u0627\u0644\u062a\u0639\u0644\u0645 \u0623\u0648 \u0645\u062f\u0629 \u0627\u0644\u062a\u062c\u0631\u0628\u0629 \u0623\u0648 \u0627\u0644\u062d\u0635\u0635 \u0623\u0648 \u0625\u0645\u0643\u0627\u0646\u064a\u0629 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0627\u062a. \u0644\u0627 \u064a\u064f\u062d\u062f\u062f \u0623\u064a \u062e\u064a\u0627\u0631 \u0645\u0633\u0628\u0642\u0627\u064b.", "analytics": "\u0623\u0633\u0645\u062d \u0628\u062a\u062d\u0644\u064a\u0644 \u0625\u062f\u0627\u0631\u064a \u0645\u0642\u064a\u062f \u0644\u062a\u0642\u064a\u064a\u0645\u0627\u062a\u064a \u0627\u0644\u0645\u0646\u0638\u0645\u0629 \u0648\u0641\u0626\u0627\u062a \u0627\u0644\u0645\u0634\u0643\u0644\u0627\u062a \u0627\u0644\u062a\u064a \u0627\u062e\u062a\u0631\u062a\u0647\u0627 \u0648\u062d\u0627\u0644\u0629 \u0627\u0644\u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0645\u062d\u062a\u0641\u0638 \u0628\u0647\u0627 \u0644\u062a\u0642\u064a\u064a\u0645 \u0627\u0644\u062a\u062c\u0631\u0628\u0629 \u0648\u062a\u062d\u0633\u064a\u0646 EduFusion. \u062a\u0635\u0641 \u0627\u0644\u062a\u0642\u0627\u0631\u064a\u0631 \u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629 \u0627\u0644\u0645\u0635\u0631\u062d \u0644\u0647\u0627 \u0641\u0642\u0637\u060c \u0648\u062a\u062d\u062c\u0628 \u0645\u062c\u0645\u0648\u0639\u0627\u062a \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0635\u063a\u064a\u0631\u0629 \u0628\u0635\u0648\u0631\u0629 \u062a\u062d\u0641\u0638\u064a\u0629\u060c \u0648\u0644\u0627 \u062a\u0645\u062b\u0644 \u0627\u0644\u062c\u0645\u064a\u0639 \u0648\u0644\u0627 \u062a\u0636\u0645\u0646 \u0625\u062e\u0641\u0627\u0621 \u0627\u0644\u0647\u0648\u064a\u0629. \u0644\u0627 \u064a\u0634\u0645\u0644 \u0630\u0644\u0643 \u0627\u0644\u062a\u0635\u062f\u064a\u0631 \u063a\u064a\u0631 \u0627\u0644\u0645\u0642\u064a\u062f \u0623\u0648 \u0627\u0644\u0645\u0644\u062e\u0635\u0627\u062a \u0627\u0644\u0645\u0648\u0644\u062f\u0629 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064a.", "manual_review": "\u0623\u0633\u0645\u062d \u0644\u0645\u0631\u0627\u062c\u0639\u064a\u0646 \u0625\u062f\u0627\u0631\u064a\u064a\u0646 \u0645\u062e\u0648\u0644\u064a\u0646 \u062a\u062d\u062f\u064a\u062f\u0627\u064b \u0628\u0641\u062d\u0635 \u062a\u0642\u064a\u064a\u0645\u0627\u062a\u064a \u0627\u0644\u0645\u0646\u0638\u0645\u0629 \u0648\u0627\u0644\u0645\u0634\u0643\u0644\u0627\u062a \u0627\u0644\u0645\u062e\u062a\u0627\u0631\u0629 \u0648\u062a\u0635\u0646\u064a\u0641 \u0627\u0644\u0645\u0634\u0643\u0644\u0627\u062a \u0648\u062a\u0639\u064a\u064a\u0646 \u062d\u0627\u0644\u0627\u062a \u0627\u0644\u0641\u0631\u0632 \u0648\u0627\u0644\u062d\u0644 \u0648\u0627\u0644\u0645\u062a\u0627\u0628\u0639\u0629 \u0627\u0644\u062f\u0627\u062e\u0644\u064a\u0629 \u0644\u0645\u0631\u0627\u062c\u0639\u0629 \u0633\u0647\u0648\u0644\u0629 \u0627\u0644\u0627\u0633\u062a\u062e\u062f\u0627\u0645 \u0648\u0625\u0645\u0643\u0627\u0646\u064a\u0629 \u0627\u0644\u0648\u0635\u0648\u0644 \u0648\u062c\u0648\u062f\u0629 \u0627\u0644\u062a\u0639\u0644\u0645. \u062a\u064f\u0633\u062a\u062e\u062f\u0645 \u0625\u062d\u0627\u0644\u0629 \u0644\u0644\u062d\u0627\u0644\u0629 \u0628\u062f\u0644\u0627\u064b \u0645\u0646 \u0627\u0633\u0645\u064a \u0623\u0648 \u0628\u0631\u064a\u062f\u064a \u0627\u0644\u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a. \u0642\u062f \u062a\u0638\u0644 \u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0627\u062a \u0627\u0644\u0635\u063a\u064a\u0631\u0629 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u062a\u0639\u0631\u0641 \u0639\u0644\u0649 \u0623\u0635\u062d\u0627\u0628\u0647\u0627.", "text_review": "\u0623\u0633\u0645\u062d \u0623\u064a\u0636\u0627\u064b \u0644\u0644\u0645\u0631\u0627\u062c\u0639\u064a\u0646 \u0627\u0644\u0645\u062e\u0648\u0644\u064a\u0646 \u0628\u0635\u0648\u0631\u0629 \u062e\u0627\u0635\u0629 \u0628\u0642\u0631\u0627\u0621\u0629 \u062a\u0641\u0627\u0635\u064a\u0644 \u0627\u0644\u0645\u0634\u0643\u0644\u0627\u062a \u0648\u0627\u0644\u0627\u0642\u062a\u0631\u0627\u062d\u0627\u062a \u0627\u0644\u0627\u062e\u062a\u064a\u0627\u0631\u064a\u0629 \u0627\u0644\u062a\u064a \u0642\u062f\u0645\u062a\u0647\u0627 \u0648\u062a\u0633\u062c\u064a\u0644 \u0645\u0644\u0627\u062d\u0638\u0627\u062a \u062f\u0627\u062e\u0644\u064a\u0629 \u0645\u062d\u062f\u0648\u062f\u0629 \u0644\u062d\u0644 \u0627\u0644\u0645\u0634\u0643\u0644\u0629. \u064a\u062a\u0637\u0644\u0628 \u0630\u0644\u0643 \u0627\u0644\u0633\u0645\u0627\u062d \u0628\u0627\u0644\u0645\u0631\u0627\u062c\u0639\u0629 \u0627\u0644\u064a\u062f\u0648\u064a\u0629. \u0645\u0646 \u062f\u0648\u0646 \u0647\u0630\u0627 \u0627\u0644\u062e\u064a\u0627\u0631 \u0627\u0644\u0645\u0646\u0641\u0635\u0644 \u0644\u0627 \u062a\u062a\u0627\u062d \u0647\u0630\u0647 \u0627\u0644\u062d\u0642\u0648\u0644 \u0627\u0644\u0646\u0635\u064a\u0629 \u0623\u0648 \u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0627\u0644\u062f\u0627\u062e\u0644\u064a\u0629 \u0627\u0644\u0646\u0635\u064a\u0629 \u0644\u0644\u0645\u0631\u0627\u062c\u0639\u064a\u0646.", "boundaries": "\u0644\u0627 \u062a\u064f\u0631\u0641\u0642 \u062a\u0644\u0642\u0627\u0626\u064a\u0627\u064b \u0645\u0637\u0627\u0644\u0628\u0627\u062a \u0623\u0648 \u0645\u0633\u062a\u0646\u062f\u0627\u062a \u0623\u0648 \u062a\u0633\u062c\u064a\u0644\u0627\u062a \u0623\u0648 \u0646\u0635\u0648\u0635 \u0645\u062d\u0627\u0636\u0631\u0627\u062a \u0623\u0648 \u0631\u062f\u0648\u062f \u0645\u0632\u0648\u062f\u064a\u0646 \u0623\u0648 \u0628\u064a\u0627\u0646\u0627\u062a \u062d\u0633\u0627\u0628 \u062d\u0633\u0627\u0633\u0629. \u0644\u0627 \u062a\u0631\u062a\u0628\u0637 \u0628\u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0625\u0644\u0627 \u0639\u0645\u0644\u064a\u0629 \u0627\u062e\u062a\u0631\u062a\u0647\u0627 \u0635\u0631\u0627\u062d\u0629\u061b \u0648\u0644\u0627 \u062a\u062a\u0644\u0642\u0649 \u0627\u0644\u0645\u0631\u0627\u062c\u0639\u0629 \u0627\u0644\u0625\u062f\u0627\u0631\u064a\u0629 \u0645\u062d\u062a\u0648\u0627\u0647\u0627 \u0623\u0648 \u0645\u0639\u0631\u0651\u0641\u0647\u0627. \u0644\u0627 \u062a\u0633\u062a\u062e\u062f\u0645 \u0645\u0639\u0627\u0644\u062c\u0629 \u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u062e\u062f\u0645\u0627\u062a \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064a \u0645\u062f\u0641\u0648\u0639\u0629 \u0648\u0644\u0627 \u062a\u0645\u0646\u062d \u0627\u0633\u062a\u0631\u062f\u0627\u062f \u062d\u0635\u0635 \u0623\u0648 \u062a\u0645\u062f\u064a\u062f \u062a\u062c\u0631\u0628\u0629 \u0623\u0648 \u0635\u0644\u0627\u062d\u064a\u0629 \u0625\u0637\u0644\u0627\u0642.", "retention": "\u062a\u0638\u0644 \u0627\u0644\u0625\u062c\u0627\u0628\u0627\u062a \u0645\u062d\u062f\u0648\u062f\u0629 \u0628\u062a\u0633\u0639\u064a\u0646 \u064a\u0648\u0645\u0627\u064b \u0648\u0625\u064a\u0635\u0627\u0644\u0627\u062a \u0627\u0644\u0625\u0631\u0633\u0627\u0644 \u0628\u0645\u0626\u0629 \u0648\u062b\u0645\u0627\u0646\u064a\u0646 \u064a\u0648\u0645\u0627\u064b \u0645\u0646 \u0627\u0644\u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0623\u0635\u0644\u064a. \u0644\u0627 \u064a\u0645\u062f\u062f \u0627\u0644\u0625\u0630\u0646 \u0627\u0644\u0644\u0627\u062d\u0642 \u0623\u064a\u0627\u064b \u0645\u0646 \u0627\u0644\u0645\u062f\u062a\u064a\u0646 \u0648\u0644\u0627 \u064a\u0633\u062a\u0639\u064a\u062f \u0627\u0644\u0625\u062c\u0627\u0628\u0627\u062a \u0627\u0644\u0645\u062d\u0630\u0648\u0641\u0629. \u062a\u062a\u0636\u0645\u0646 \u0623\u062f\u0644\u0629 \u0627\u0644\u0625\u0630\u0646 \u0625\u0635\u062f\u0627\u0631 \u0627\u0644\u0625\u0634\u0639\u0627\u0631 \u0648\u0628\u0635\u0645\u062a\u0647 \u0648\u0627\u0644\u0644\u063a\u0629 \u0627\u0644\u0645\u0639\u0631\u0648\u0636\u0629 \u0648\u0627\u0644\u062e\u064a\u0627\u0631\u0627\u062a \u0648\u0627\u0644\u062a\u0648\u0642\u064a\u062a\u0627\u062a\u060c \u0648\u0644\u0627 \u062a\u062a\u0636\u0645\u0646 \u0646\u0635 \u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0623\u0648 \u0645\u0639\u0631\u0651\u0641\u0627\u062a \u0627\u0644\u062a\u0635\u0641\u062d\u061b \u0648\u0644\u0627 \u062a\u064f\u062d\u0641\u0638 \u0628\u0639\u062f \u0627\u0646\u062a\u0647\u0627\u0621 \u0627\u0644\u0625\u064a\u0635\u0627\u0644 \u0627\u0644\u0645\u0631\u062a\u0628\u0637\u060c \u0623\u0648 \u0628\u0639\u062f \u0645\u0626\u0629 \u0648\u062b\u0645\u0627\u0646\u064a\u0646 \u064a\u0648\u0645\u0627\u064b \u0644\u062e\u064a\u0627\u0631 \u0633\u0627\u0628\u0642 \u0644\u0644\u0625\u0631\u0633\u0627\u0644. \u0644\u0627 \u062a\u062a\u062c\u0627\u0648\u0632 \u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0627\u0644\u062f\u0627\u062e\u0644\u064a\u0629 \u0639\u0645\u0631 \u0627\u0644\u0625\u062c\u0627\u0628\u0627\u062a. \u0644\u0623\u062f\u0644\u0629 \u0627\u0644\u062a\u062f\u0642\u064a\u0642 \u0627\u0644\u0625\u062f\u0627\u0631\u064a \u0627\u0644\u0645\u0642\u064a\u062f\u0629 \u0648\u0627\u0644\u062e\u0627\u0644\u064a\u0629 \u0645\u0646 \u0627\u0644\u0645\u062d\u062a\u0648\u0649 \u062d\u062f \u0645\u0626\u0629 \u0648\u062b\u0645\u0627\u0646\u064a\u0646 \u064a\u0648\u0645\u0627\u064b. \u0642\u062f \u062a\u0628\u0642\u0649 \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0645\u062d\u0630\u0648\u0641\u0629 \u0641\u064a \u0646\u0633\u062e \u0627\u062d\u062a\u064a\u0627\u0637\u064a\u0629 \u0645\u0634\u0641\u0631\u0629 \u0648\u0645\u0642\u064a\u062f\u0629 \u0644\u0645\u062f\u0629 \u062a\u0635\u0644 \u0625\u0644\u0649 \u062b\u0644\u0627\u062b\u064a\u0646 \u064a\u0648\u0645\u0627\u064b \u0625\u0636\u0627\u0641\u064a\u0627\u064b \u0648\u0641\u0642 \u0625\u0634\u0639\u0627\u0631 \u0627\u0644\u0625\u0631\u0633\u0627\u0644\u061b \u0648\u064a\u062c\u0628 \u0625\u0639\u0627\u062f\u0629 \u062a\u0637\u0628\u064a\u0642 \u0627\u0644\u062d\u0630\u0641 \u0642\u0628\u0644 \u0641\u062a\u062d \u0623\u064a \u0646\u0633\u062e\u0629 \u0645\u0633\u062a\u0639\u0627\u062f\u0629. \u062a\u0638\u0644 \u0647\u0630\u0647 \u0627\u0644\u0636\u0648\u0627\u0628\u0637 \u0627\u0644\u062a\u0634\u063a\u064a\u0644\u064a\u0629 \u0645\u062a\u0637\u0644\u0628\u0627\u062a \u0645\u0633\u0628\u0642\u0629 \u062a\u062d\u062a\u0627\u062c \u0625\u0644\u0649 \u0627\u0644\u062a\u062d\u0642\u0642.", "withdrawal": "\u064a\u0645\u0643\u0646\u0646\u064a \u062a\u063a\u064a\u064a\u0631 \u0647\u0630\u0647 \u0627\u0644\u062e\u064a\u0627\u0631\u0627\u062a \u0627\u0644\u0627\u062e\u062a\u064a\u0627\u0631\u064a\u0629 \u0623\u0648 \u0633\u062d\u0628 \u062c\u0645\u064a\u0639 \u0623\u0630\u0648\u0646\u0627\u062a \u0627\u0644\u0645\u0639\u0627\u0644\u062c\u0629 \u0627\u0644\u0625\u0636\u0627\u0641\u064a\u0629 \u0647\u0646\u0627. \u064a\u0624\u062f\u064a \u0633\u062d\u0628 \u0627\u0644\u0645\u0644\u0627\u062d\u0638\u0627\u062a\u060c \u0628\u0635\u0648\u0631\u0629 \u0645\u0646\u0641\u0635\u0644\u0629\u060c \u0625\u0644\u0649 \u062d\u0630\u0641 \u0627\u0644\u0625\u062c\u0627\u0628\u0627\u062a \u0648\u0625\u064a\u0642\u0627\u0641 \u0627\u0644\u0645\u0639\u0627\u0644\u062c\u0629 \u0627\u0644\u0625\u0636\u0627\u0641\u064a\u0629. \u0644\u0627 \u062a\u062a\u0627\u062d \u0627\u0644\u0645\u0648\u0627\u062f \u0627\u0644\u0645\u0646\u062a\u0647\u064a\u0629 \u0623\u0648 \u0627\u0644\u0645\u0633\u062d\u0648\u0628\u0629 \u0623\u0648 \u0627\u0644\u0645\u0644\u063a\u0627\u0629. \u064a\u062c\u0628 \u0627\u0633\u062a\u0628\u0639\u0627\u062f\u0647\u0627 \u0645\u0646 \u0627\u0644\u062a\u0642\u0627\u0631\u064a\u0631 \u0648\u0627\u0644\u0645\u0631\u0627\u062c\u0639\u0627\u062a \u0627\u0644\u0644\u0627\u062d\u0642\u0629\u061b \u0648\u0644\u0627 \u064a\u0645\u0643\u0646 \u0645\u062d\u0648 \u0645\u0627 \u0633\u0628\u0642 \u0623\u0646 \u0634\u0627\u0647\u062f\u0647 \u0634\u062e\u0635. \u062a\u0624\u062f\u064a \u0625\u0632\u0627\u0644\u0629 \u0645\u0633\u0627\u0647\u0645 \u0645\u0635\u0631\u062d \u0644\u0647 \u0625\u0644\u0649 \u062a\u0639\u0644\u064a\u0642 \u0646\u0634\u0631 \u0627\u0644\u0645\u062c\u0627\u0645\u064a\u0639 \u0644\u062d\u0645\u0627\u064a\u0629 \u0627\u0644\u062e\u0635\u0648\u0635\u064a\u0629 \u0625\u0644\u0649 \u062d\u064a\u0646 \u0645\u0631\u0627\u062c\u0639\u0629 \u0645\u0646\u0641\u0635\u0644\u0629. \u0644\u0627 \u064a\u0639\u064a\u062f \u0627\u0644\u0633\u062d\u0628 \u0641\u062a\u062d \u0627\u0644\u0648\u0635\u0648\u0644 \u0644\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064a.", "review": "\u0635\u064a\u0627\u063a\u0629 \u0645\u0642\u062a\u0631\u062d\u0629: \u064a\u0644\u0632\u0645 \u0627\u0639\u062a\u0645\u0627\u062f \u0628\u0634\u0631\u064a \u0644\u0644\u0633\u064a\u0627\u0633\u0629 \u0648\u0627\u0644\u0635\u064a\u0627\u063a\u0629 \u0627\u0644\u0642\u0627\u0646\u0648\u0646\u064a\u0629 \u0648\u0645\u0631\u0627\u062c\u0639\u0629 \u0645\u0633\u062a\u0642\u0644\u0629 \u0644\u0622\u0644\u064a\u0629 \u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0629 \u0648\u0627\u0633\u062a\u064a\u0641\u0627\u0621 \u0645\u062a\u0637\u0644\u0628\u0627\u062a \u0627\u0644\u062e\u0635\u0648\u0635\u064a\u0629 \u0648\u0627\u0644\u062d\u0630\u0641 \u0627\u0644\u062a\u0634\u063a\u064a\u0644\u064a\u0629 \u0648\u0625\u0630\u0646 \u062a\u0641\u0639\u064a\u0644 \u0645\u0646\u0641\u0635\u0644. \u0644\u0627 \u062a\u0643\u0641\u064a \u062e\u0627\u0646\u0629 \u0627\u062e\u062a\u064a\u0627\u0631 \u0623\u0648 \u0635\u0644\u0627\u062d\u064a\u0629 \u0625\u062f\u0627\u0631\u064a\u0629 \u0623\u0648 \u0639\u0644\u0645 \u0645\u064a\u0632\u0629 \u0623\u0648 \u0645\u0648\u0627\u0641\u0642\u0629 \u0645\u0627\u0644\u0643 \u0627\u0644\u0645\u0634\u0631\u0648\u0639 \u0648\u062d\u062f\u0647\u0627 \u0644\u0644\u0633\u0645\u0627\u062d \u0628\u0627\u0644\u0645\u0639\u0627\u0644\u062c\u0629."}}'::jsonb v) n;
CREATE TABLE beta_feedback_processing_approvals(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),notice_version TEXT NOT NULL REFERENCES beta_feedback_notices(version),
 notice_hash TEXT NOT NULL,policy_ref TEXT NOT NULL,mechanism_ref TEXT NOT NULL,privacy_ref TEXT NOT NULL,activation_ref TEXT NOT NULL,
 valid_from TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),expires_at TIMESTAMPTZ NOT NULL,
 FOREIGN KEY(notice_version,notice_hash) REFERENCES beta_feedback_notices(version,content_hash),CHECK(expires_at>valid_from),CHECK(least(length(policy_ref),length(mechanism_ref),length(privacy_ref),length(activation_ref))>=4),
 CHECK(greatest(length(policy_ref),length(mechanism_ref),length(privacy_ref),length(activation_ref))<=100),
 CHECK(policy_ref ~ '^[A-Za-z0-9][A-Za-z0-9:_./-]{3,99}$' AND mechanism_ref ~ '^[A-Za-z0-9][A-Za-z0-9:_./-]{3,99}$' AND privacy_ref ~ '^[A-Za-z0-9][A-Za-z0-9:_./-]{3,99}$' AND activation_ref ~ '^[A-Za-z0-9][A-Za-z0-9:_./-]{3,99}$')
);
CREATE TABLE beta_feedback_processing_holds(
 id BOOLEAN PRIMARY KEY DEFAULT true CHECK(id),blocked BOOLEAN NOT NULL DEFAULT true,aggregate_hold BOOLEAN NOT NULL DEFAULT false
);
INSERT INTO beta_feedback_processing_holds(id,aggregate_hold) VALUES(true,EXISTS(SELECT 1 FROM beta_feedback_admin_release));
CREATE TABLE beta_feedback_consent_offers(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),participant_id UUID NOT NULL REFERENCES beta_participants(id) ON DELETE CASCADE,
 notice_version TEXT NOT NULL REFERENCES beta_feedback_notices(version),notice_hash TEXT NOT NULL,
 feedback_id UUID REFERENCES beta_feedback_submissions(id) ON DELETE CASCADE,prior_consent_id BIGINT,
 offered_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),expires_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()+interval '15 minutes',
 FOREIGN KEY(notice_version,notice_hash) REFERENCES beta_feedback_notices(version,content_hash)
);
CREATE TABLE beta_feedback_consents(
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,participant_id UUID NOT NULL REFERENCES beta_participants(id) ON DELETE CASCADE,
 request_key UUID NOT NULL,request_hash TEXT NOT NULL CHECK(request_hash ~ '^[a-f0-9]{64}$'),
 notice_version TEXT NOT NULL REFERENCES beta_feedback_notices(version),notice_hash TEXT NOT NULL,
 language TEXT NOT NULL CHECK(language IN ('en','ar')),offer_id UUID UNIQUE,offered_at TIMESTAMPTZ,
 feedback_id UUID REFERENCES beta_feedback_submissions(id) ON DELETE CASCADE,scope TEXT NOT NULL CHECK(scope IN ('existing','future')),
 analytics BOOLEAN NOT NULL,manual_review BOOLEAN NOT NULL,text_review BOOLEAN NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('choice','withdrawn')),recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),expires_at TIMESTAMPTZ NOT NULL,
 FOREIGN KEY(notice_version,notice_hash) REFERENCES beta_feedback_notices(version,content_hash),
 UNIQUE(participant_id,request_key),CHECK(expires_at>recorded_at AND expires_at<=recorded_at+interval '180 days'),CHECK(NOT text_review OR manual_review),
 CHECK(action<>'withdrawn' OR NOT(analytics OR manual_review OR text_review)),
 CHECK(scope<>'existing' OR feedback_id IS NOT NULL)
);
CREATE TABLE beta_feedback_consent_heads(
 participant_id UUID PRIMARY KEY REFERENCES beta_participants(id) ON DELETE CASCADE,
 latest_id BIGINT NOT NULL REFERENCES beta_feedback_consents(id) ON DELETE CASCADE
);
-- Purging the latest receipt removes its head. An older retained authorization
-- can never become current again after refusal/withdrawal evidence expires.
CREATE FUNCTION beta_feedback_consent_head() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ BEGIN
 INSERT INTO public.beta_feedback_consent_heads VALUES(NEW.participant_id,NEW.id)
 ON CONFLICT(participant_id) DO UPDATE SET latest_id=EXCLUDED.latest_id WHERE beta_feedback_consent_heads.latest_id<EXCLUDED.latest_id;
 RETURN NEW;
END $$;
CREATE TRIGGER feedback_consent_head AFTER INSERT ON beta_feedback_consents FOR EACH ROW EXECUTE FUNCTION beta_feedback_consent_head();
CREATE FUNCTION beta_feedback_account_consent_revoke() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE pid UUID; BEGIN
 IF TG_TABLE_NAME='beta_participants' THEN
  IF NEW.revoked_at IS NULL THEN RETURN NEW; END IF;pid:=NEW.id;
 ELSE
  IF NEW.is_active AND NEW.role='learner' THEN RETURN NEW; END IF;
  SELECT id INTO pid FROM public.beta_participants WHERE app_user_id=NEW.id;
 END IF;
 IF pid IS NULL THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM public.beta_feedback_consent_heads h JOIN public.beta_feedback_consents c ON c.id=h.latest_id WHERE h.participant_id=pid AND c.analytics) THEN
  UPDATE public.beta_feedback_processing_holds SET aggregate_hold=true WHERE id;
  DELETE FROM public.beta_feedback_admin_release;
 END IF;
 DELETE FROM public.beta_feedback_consent_heads WHERE participant_id=pid;
 DELETE FROM public.beta_feedback_consent_offers WHERE participant_id=pid;
 -- Do not lock cases while holding the account/participant UPDATE lock.
 -- Eligibility is revoked now; restricted maintenance redacts inaccessible notes.
 BEGIN PERFORM public.beta_feedback_admin_event(NULL,NULL,'participant_processing_revoked','{}'); EXCEPTION WHEN OTHERS THEN NULL; END;
 RETURN NEW;
END $$;
CREATE TRIGGER feedback_account_consent_revoke AFTER UPDATE OF is_active,role ON app_users FOR EACH ROW EXECUTE FUNCTION beta_feedback_account_consent_revoke();
CREATE TRIGGER feedback_participant_consent_revoke AFTER UPDATE OF revoked_at ON beta_participants FOR EACH ROW EXECUTE FUNCTION beta_feedback_account_consent_revoke();
CREATE INDEX beta_feedback_consent_latest ON beta_feedback_consents(participant_id,id DESC);
CREATE INDEX beta_feedback_consent_expiry ON beta_feedback_consents(expires_at);
CREATE INDEX beta_feedback_offer_expiry ON beta_feedback_consent_offers(expires_at);
DO $$ DECLARE t TEXT; BEGIN
 FOREACH t IN ARRAY ARRAY['beta_feedback_notices','beta_feedback_processing_approvals','beta_feedback_processing_holds','beta_feedback_consent_offers','beta_feedback_consents','beta_feedback_consent_heads'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);
 END LOOP;
END $$;
CREATE FUNCTION beta_feedback_notice_immutable() RETURNS TRIGGER LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$ BEGIN
 RAISE EXCEPTION 'beta_feedback_notice_immutable' USING ERRCODE='42501';
END $$;
CREATE TRIGGER immutable_feedback_notice BEFORE UPDATE OR DELETE ON beta_feedback_notices FOR EACH ROW EXECUTE FUNCTION beta_feedback_notice_immutable();
CREATE TRIGGER immutable_feedback_processing_approval BEFORE UPDATE OR DELETE ON beta_feedback_processing_approvals FOR EACH ROW EXECUTE FUNCTION beta_feedback_notice_immutable();
CREATE FUNCTION beta_feedback_consent_immutable() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ BEGIN
 IF TG_OP='DELETE' AND (OLD.expires_at<=clock_timestamp()
 OR NOT EXISTS(SELECT 1 FROM public.beta_participants WHERE id=OLD.participant_id)
 OR OLD.scope='existing' AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_submissions WHERE id=OLD.feedback_id)) THEN RETURN OLD; END IF;
 RAISE EXCEPTION 'beta_feedback_consent_immutable' USING ERRCODE='42501';
END $$;
CREATE TRIGGER immutable_feedback_consent BEFORE UPDATE OR DELETE ON beta_feedback_consents FOR EACH ROW EXECUTE FUNCTION beta_feedback_consent_immutable();

CREATE FUNCTION beta_feedback_processing_ready() RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM public.beta_feedback_processing_approvals a JOIN public.beta_feedback_notices n
 ON n.version=a.notice_version AND n.content_hash=a.notice_hash
 WHERE n.version='beta-feedback-processing-v2' AND a.valid_from<=clock_timestamp() AND a.expires_at>clock_timestamp())
 AND EXISTS(SELECT 1 FROM public.beta_feedback_processing_holds WHERE id AND NOT blocked)
 AND EXISTS(SELECT 1 FROM public.beta_feedback_retention WHERE id AND last_completed_at<=clock_timestamp() AND last_completed_at>clock_timestamp()-interval '24 hours');
$$;
CREATE FUNCTION beta_feedback_processing_eligible(pid UUID,purpose TEXT,feedback UUID DEFAULT NULL) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE c public.beta_feedback_consents; BEGIN
 IF NOT public.beta_feedback_processing_ready() THEN RETURN false; END IF;
 PERFORM 1 FROM public.beta_participants p JOIN public.app_users u ON u.id=p.app_user_id
 WHERE p.id=pid AND p.revoked_at IS NULL AND p.activated_at IS NOT NULL AND u.is_active AND u.role='learner' FOR SHARE OF p,u;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO c FROM public.beta_feedback_consents WHERE participant_id=pid AND id=(SELECT latest_id FROM public.beta_feedback_consent_heads WHERE participant_id=pid);
 IF c.id IS NULL OR c.action<>'choice' OR c.expires_at<=clock_timestamp() OR c.notice_version<>'beta-feedback-processing-v2'
 OR c.notice_hash<>(SELECT content_hash FROM public.beta_feedback_notices WHERE version='beta-feedback-processing-v2') THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM public.beta_feedback_submissions f WHERE f.participant_id=pid AND
 (f.state<>'submitted' OR f.answers IS NULL OR f.answers_expires_at<=clock_timestamp() OR f.receipt_expires_at<=clock_timestamp()
 OR c.scope='existing' AND c.feedback_id<>f.id OR c.scope='future' AND f.submitted_at<c.recorded_at)) THEN RETURN false; END IF;
 IF NOT (CASE purpose WHEN 'analytics' THEN c.analytics WHEN 'manual_review' THEN c.manual_review WHEN 'text_review' THEN c.manual_review AND c.text_review ELSE false END) THEN RETURN false; END IF;
 IF feedback IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_submissions f WHERE f.id=feedback AND f.participant_id=pid
 AND f.receipt_expires_at>clock_timestamp() AND f.state='submitted' AND f.answers IS NOT NULL AND f.answers_expires_at>clock_timestamp()
 AND (c.scope='existing' AND c.feedback_id=f.id OR c.scope='future' AND f.submitted_at>=c.recorded_at)) THEN RETURN false; END IF;
 RETURN true;
END $$;

-- Preserve the exact v1 participant capability; its implementation is now private.
ALTER FUNCTION beta_feedback_api(TEXT,TEXT,JSONB) RENAME TO beta_feedback_participant_v1;
CREATE FUNCTION beta_feedback_consent_state(pid UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE n public.beta_feedback_notices; c public.beta_feedback_consents; BEGIN
 SELECT * INTO n FROM public.beta_feedback_notices WHERE version='beta-feedback-processing-v2';
 SELECT * INTO c FROM public.beta_feedback_consents WHERE participant_id=pid AND id=(SELECT latest_id FROM public.beta_feedback_consent_heads WHERE participant_id=pid);
 RETURN jsonb_build_object('notice',n.content,'notice_version',n.version,'notice_hash',n.content_hash,
  'processing_ready',public.beta_feedback_processing_ready(),
  'can_authorize',EXISTS(SELECT 1 FROM public.beta_participants p JOIN public.app_users u ON u.id=p.app_user_id WHERE p.id=pid AND p.revoked_at IS NULL AND u.is_active AND u.role='learner')
   AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_submissions f WHERE f.participant_id=pid AND (f.state<>'submitted' OR f.answers_expires_at<=clock_timestamp() OR f.receipt_expires_at<=clock_timestamp())),
  'current',CASE WHEN c.id IS NOT NULL AND c.expires_at>clock_timestamp() THEN jsonb_build_object('id',c.id::text,'notice_version',c.notice_version,'notice_hash',c.notice_hash,
   'language',c.language,'analytics',c.analytics,'manual_review',c.manual_review,'text_review',c.text_review,'action',c.action,'recorded_at',c.recorded_at,'expires_at',c.expires_at) ELSE NULL END,
  'eligible',jsonb_build_object('analytics',public.beta_feedback_processing_eligible(pid,'analytics'),'manual_review',public.beta_feedback_processing_eligible(pid,'manual_review'),'text_review',public.beta_feedback_processing_eligible(pid,'text_review')));
END $$;

CREATE FUNCTION beta_feedback_api(auth_hash TEXT,command TEXT,arg JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE pid UUID:=public.beta_feedback_actor(auth_hash); n public.beta_feedback_notices; f public.beta_feedback_submissions;
 offer public.beta_feedback_consent_offers; c public.beta_feedback_consents; previous public.beta_feedback_consents;
 key UUID; digest TEXT; any_choice BOOLEAN; result JSONB; at TIMESTAMPTZ; bound TIMESTAMPTZ; BEGIN
 IF command NOT IN ('consent_status','consent_offer','consent_choice','consent_withdraw','consent_request') THEN
  IF command='withdraw' THEN PERFORM pg_advisory_xact_lock(7947034); END IF;
  RETURN public.beta_feedback_participant_v1(auth_hash,command,arg);
 END IF;
 IF arg IS NULL OR jsonb_typeof(arg)<>'object' THEN RAISE EXCEPTION 'beta_feedback_invalid_input'; END IF;
 SELECT * INTO n FROM public.beta_feedback_notices WHERE version='beta-feedback-processing-v2';
 IF command='consent_status' THEN
  IF arg<>'{}'::jsonb THEN RAISE EXCEPTION 'beta_feedback_invalid_input'; END IF;
  RETURN public.beta_feedback_consent_state(pid);
 ELSIF command='consent_request' THEN
  SELECT * INTO c FROM public.beta_feedback_consents WHERE participant_id=pid AND request_key=(arg->>'key')::uuid AND expires_at>clock_timestamp();
  IF c.id IS NULL THEN RAISE EXCEPTION 'beta_feedback_not_found'; END IF;
  RETURN public.beta_feedback_consent_state(pid);
 END IF;
 -- Pin participant state before taking the campaign fence or writing a head.
 -- Revocation can then clear heads without a participant/head lock inversion.
 PERFORM 1 FROM public.beta_participants WHERE id=pid FOR SHARE;
 -- Same fence for consent changes, withdrawals and every Admin processing path.
 PERFORM pg_advisory_xact_lock(7947034);
 PERFORM pg_advisory_xact_lock(hashtext('beta-feedback:'||pid::text));
 SELECT * INTO f FROM public.beta_feedback_submissions WHERE participant_id=pid AND survey_version=1 FOR UPDATE;
 IF command='consent_offer' THEN
  IF arg<>'{}'::jsonb THEN RAISE EXCEPTION 'beta_feedback_invalid_input'; END IF;
  IF NOT public.beta_feedback_processing_ready() OR NOT EXISTS(SELECT 1 FROM public.beta_participants WHERE id=pid AND revoked_at IS NULL) THEN RAISE EXCEPTION 'beta_feedback_processing_closed'; END IF;
  IF f.id IS NOT NULL AND (f.state<>'submitted' OR f.answers_expires_at<=clock_timestamp()) THEN RAISE EXCEPTION 'beta_feedback_content_unavailable'; END IF;
  INSERT INTO public.beta_feedback_consent_offers(participant_id,notice_version,notice_hash,feedback_id,prior_consent_id) VALUES(pid,n.version,n.content_hash,f.id,(SELECT id FROM public.beta_feedback_consents WHERE participant_id=pid AND id=(SELECT latest_id FROM public.beta_feedback_consent_heads WHERE participant_id=pid))) RETURNING * INTO offer;
  RETURN public.beta_feedback_consent_state(pid)||jsonb_build_object('offer_id',offer.id,'offer_expires_at',offer.expires_at,'feedback_id',offer.feedback_id);
 END IF;
 key:=(arg->>'key')::uuid;
 IF key IS NULL OR arg->>'language' NOT IN ('en','ar') OR arg->>'language' IS NULL THEN RAISE EXCEPTION 'beta_feedback_invalid_input'; END IF;
 digest:=encode(sha256(convert_to(arg::text,'UTF8')),'hex');
 SELECT * INTO c FROM public.beta_feedback_consents WHERE participant_id=pid AND request_key=key;
 IF c.id IS NOT NULL THEN
  IF c.request_hash<>digest THEN RAISE EXCEPTION 'beta_feedback_idempotency_conflict'; END IF;
  RETURN public.beta_feedback_consent_state(pid);
 END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(arg) k WHERE k<>ALL(CASE command WHEN 'consent_withdraw' THEN ARRAY['key','language'] ELSE ARRAY['key','language','offer_id','notice_version','notice_hash','analytics','manual_review','text_review'] END))
 THEN RAISE EXCEPTION 'beta_feedback_invalid_input'; END IF;
 SELECT * INTO previous FROM public.beta_feedback_consents WHERE participant_id=pid AND id=(SELECT latest_id FROM public.beta_feedback_consent_heads WHERE participant_id=pid);
 IF command='consent_choice' THEN
  IF arg->>'notice_version' IS DISTINCT FROM n.version OR arg->>'notice_hash' IS DISTINCT FROM n.content_hash
   OR jsonb_typeof(arg->'analytics') IS DISTINCT FROM 'boolean' OR jsonb_typeof(arg->'manual_review') IS DISTINCT FROM 'boolean' OR jsonb_typeof(arg->'text_review') IS DISTINCT FROM 'boolean'
   OR arg->'text_review'='true'::jsonb AND arg->'manual_review'<>'true'::jsonb THEN RAISE EXCEPTION 'beta_feedback_invalid_input'; END IF;
  any_choice:=(arg->>'analytics')::boolean OR (arg->>'manual_review')::boolean OR (arg->>'text_review')::boolean;
  IF any_choice THEN
   IF NOT public.beta_feedback_processing_ready() OR NOT EXISTS(SELECT 1 FROM public.beta_participants WHERE id=pid AND revoked_at IS NULL) THEN RAISE EXCEPTION 'beta_feedback_processing_closed'; END IF;
   SELECT * INTO offer FROM public.beta_feedback_consent_offers WHERE id=(arg->>'offer_id')::uuid AND participant_id=pid AND expires_at>clock_timestamp() FOR UPDATE;
   IF offer.id IS NULL OR offer.notice_version<>n.version OR offer.notice_hash<>n.content_hash OR offer.feedback_id IS DISTINCT FROM f.id
    OR offer.prior_consent_id IS DISTINCT FROM previous.id
    OR EXISTS(SELECT 1 FROM public.beta_feedback_consents WHERE offer_id=offer.id)
    OR f.id IS NOT NULL AND (f.state<>'submitted' OR f.answers_expires_at<=clock_timestamp()) THEN RAISE EXCEPTION 'beta_feedback_consent_stale'; END IF;
  END IF;
 END IF;
 at:=clock_timestamp();bound:=least(COALESCE(f.receipt_expires_at,at+interval '180 days'),at+interval '180 days');
 IF bound<=at THEN RAISE EXCEPTION 'beta_feedback_content_unavailable'; END IF;
 INSERT INTO public.beta_feedback_consents(participant_id,request_key,request_hash,notice_version,notice_hash,language,offer_id,offered_at,feedback_id,scope,analytics,manual_review,text_review,action,recorded_at,expires_at)
 VALUES(pid,key,digest,n.version,n.content_hash,arg->>'language',offer.id,offer.offered_at,f.id,CASE WHEN f.id IS NULL THEN 'future' ELSE 'existing' END,
  command='consent_choice' AND COALESCE((arg->>'analytics')::boolean,false),command='consent_choice' AND COALESCE((arg->>'manual_review')::boolean,false),command='consent_choice' AND COALESCE((arg->>'text_review')::boolean,false),
  CASE WHEN command='consent_withdraw' THEN 'withdrawn' ELSE 'choice' END,at,bound) RETURNING * INTO c;
 -- Stop release after a contributor leaves; deleting fingerprints must not permit a fresh differencing release.
 IF COALESCE(previous.analytics,false) AND NOT c.analytics THEN
  UPDATE public.beta_feedback_processing_holds SET aggregate_hold=true WHERE id;
  DELETE FROM public.beta_feedback_admin_release;
 END IF;
 IF previous.id IS NULL THEN UPDATE public.beta_feedback_triage SET note=NULL,category='uncategorized',state='content_unavailable',version=version+1
  WHERE feedback_id=f.id AND (note IS NOT NULL OR state<>'content_unavailable'); END IF;
 IF NOT c.text_review THEN UPDATE public.beta_feedback_triage SET note=NULL,version=version+1 WHERE feedback_id=f.id AND note IS NOT NULL; END IF;
 IF NOT c.manual_review THEN UPDATE public.beta_feedback_triage SET note=NULL,category='uncategorized',state='content_unavailable',version=version+1 WHERE feedback_id=f.id AND state<>'content_unavailable'; END IF;
 IF c.manual_review THEN UPDATE public.beta_feedback_triage SET state='new',version=version+1
  WHERE feedback_id=f.id AND state='content_unavailable'; END IF;
 RETURN public.beta_feedback_consent_state(pid);
END $$;

ALTER FUNCTION beta_feedback_retain(BOOLEAN) RENAME TO beta_feedback_retain_v1;
CREATE FUNCTION beta_feedback_retain(dry_run BOOLEAN DEFAULT true) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result JSONB; decisions BIGINT; offers BIGINT; BEGIN
 PERFORM pg_advisory_xact_lock(7947034);
 result:=public.beta_feedback_retain_v1(dry_run);
 SELECT count(*) INTO decisions FROM public.beta_feedback_consents WHERE expires_at<=clock_timestamp();
 SELECT count(*) INTO offers FROM public.beta_feedback_consent_offers WHERE expires_at<=clock_timestamp();
 IF dry_run IS FALSE THEN
  DELETE FROM public.beta_feedback_consent_offers WHERE expires_at<=clock_timestamp();
  DELETE FROM public.beta_feedback_consents WHERE expires_at<=clock_timestamp();
 END IF;
 RETURN result||jsonb_build_object('expired_consent_receipts',decisions,'expired_consent_offers',offers);
END $$;


-- Audit evidence stays immutable. Review projections never reveal ineligible case references or metadata.
CREATE FUNCTION beta_feedback_consent_audit_view(e public.beta_feedback_admin_audit) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE permitted BOOLEAN; value JSONB; BEGIN
 permitted:=e.case_id IS NULL OR EXISTS(SELECT 1 FROM public.beta_feedback_triage t JOIN public.beta_feedback_submissions f ON f.id=t.feedback_id
 WHERE t.id=e.case_id AND public.beta_feedback_processing_eligible(f.participant_id,'manual_review',f.id));
 value:=to_jsonb(e)-'expires_at';
 IF NOT permitted THEN RETURN (value-'actor_id'-'case_id'-'evidence'-'event')||jsonb_build_object('event','restricted','evidence',jsonb_build_object('redacted',true)); END IF;
 RETURN jsonb_set(value,'{evidence,meta}',COALESCE(e.evidence->'meta','{}')-'case_ids');
END $$;
CREATE OR REPLACE FUNCTION beta_feedback_analytics_api(auth_hash TEXT,command TEXT,arg JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT:=public.beta_feedback_admin_actor(auth_hash); g public.beta_feedback_admin_grants;
 population JSONB; receipts JSONB; answer_members JSONB; live_data JSONB; baseline public.beta_feedback_admin_release;
 total INTEGER; live INTEGER; submitted INTEGER; withdrawn INTEGER; expired INTEGER; counts_safe BOOLEAN;
 release_reason TEXT; result JSONB; metrics JSONB:='{}'; feature_data JSONB:='{}'; issues JSONB:='{}';
 name TEXT; vals INTEGER[]; issue_n INTEGER; until_ TIMESTAMPTZ; periods JSONB; trend JSONB;
BEGIN
 SELECT * INTO g FROM public.beta_feedback_admin_grants WHERE actor_id=actor AND expires_at>clock_timestamp() FOR SHARE;
 IF command='status' THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'status_read','{}');
  RETURN jsonb_build_object('authority',(SELECT authority FROM public.beta_feedback_admin_authority WHERE id),'processing_ready',public.beta_feedback_processing_ready(),'analytics',COALESCE(g.analytics,false) AND public.beta_feedback_processing_ready(),'triage',COALESCE(g.triage,false) AND public.beta_feedback_processing_ready(),'text_review',COALESCE(g.text_review,false) AND public.beta_feedback_processing_ready());
 END IF;
 IF NOT COALESCE(g.analytics,false) THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'read_denied',jsonb_build_object('surface','analytics'));
  RETURN jsonb_build_object('error','beta_feedback_admin_forbidden');
 END IF;
 IF command<>'report' OR arg IS NULL OR arg<>'{"purpose":"pilot_monitoring"}'::jsonb THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 PERFORM pg_advisory_xact_lock(7947034);
 IF NOT public.beta_feedback_processing_ready() THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'processing_held','{}');
  RETURN jsonb_build_object('error','beta_feedback_admin_processing_closed');
 END IF;
 IF EXISTS(SELECT 1 FROM public.beta_feedback_processing_holds WHERE id AND aggregate_hold) THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'report_read',jsonb_build_object('purpose','pilot_monitoring','result','suppressed'));
  RETURN jsonb_build_object('status','suppressed','reason','consent_release_hold','population',NULL,'receipts',NULL,'response_rate',NULL,'live_answers',NULL,'withdrawn',NULL,'expired',NULL,'metrics',NULL,'features',NULL,'issues',NULL,'trend',NULL,'as_of',NULL,'representative',false);
 END IF;
 -- One global survey, no caller-selected cohort, date, language or feature slices.
 -- All measures use this one MVCC snapshot; concurrent withdrawal cannot mix
 -- denominators from one version with ratings from a later version. live_data
 -- exists only in function memory and is never stored or returned.
 WITH eligible AS (SELECT p.id FROM public.beta_participants p JOIN public.app_users u ON u.id=p.app_user_id
  WHERE u.is_active AND u.role='learner' AND p.activated_at<=clock_timestamp() AND public.beta_feedback_processing_eligible(p.id,'analytics')), retained AS (
  SELECT f.id,f.participant_id,f.state,f.submitted_at,f.answers_expires_at,f.receipt_expires_at,
   f.answers-'problem_details'-'suggestions'-'language' AS answers,CASE WHEN f.state='withdrawn' THEN 'withdrawn' WHEN f.state='submitted' AND f.answers_expires_at>clock_timestamp() THEN 'live' ELSE 'expired' END AS visibility
  FROM public.beta_feedback_submissions f JOIN eligible p ON p.id=f.participant_id WHERE f.survey_version=1 AND f.receipt_expires_at>clock_timestamp() AND public.beta_feedback_processing_eligible(f.participant_id,'analytics',f.id))
 SELECT (SELECT COALESCE(jsonb_object_agg(id::text,'eligible'),'{}') FROM eligible),
  COALESCE(jsonb_object_agg(participant_id::text,id::text||':'||visibility),'{}'),
  COALESCE(jsonb_object_agg(participant_id::text,encode(sha256(convert_to((answers-'problem_details'-'suggestions'-'language')::text,'UTF8')),'hex')) FILTER(WHERE visibility='live'),'{}'),
  COALESCE(jsonb_agg(jsonb_build_object('answers',answers,'submitted_at',submitted_at)) FILTER(WHERE visibility='live'),'[]'),
  count(*) FILTER(WHERE visibility='live'),count(*),count(*) FILTER(WHERE visibility='withdrawn'),count(*) FILTER(WHERE visibility='expired'),min(receipt_expires_at)
 INTO population,receipts,answer_members,live_data,live,submitted,withdrawn,expired,until_ FROM retained;
 SELECT count(*) INTO total FROM jsonb_object_keys(population);
 PERFORM pg_advisory_xact_lock(7947034);
 SELECT * INTO baseline FROM public.beta_feedback_admin_release WHERE id FOR UPDATE;
 IF total<10 OR live BETWEEN 1 AND 9 THEN release_reason:='small_cohort';
 ELSIF baseline.id IS NOT NULL AND baseline.expires_at>clock_timestamp() AND (
   public.beta_feedback_admin_delta(baseline.population,population) BETWEEN 1 AND 4 OR
   public.beta_feedback_admin_delta(baseline.receipts,receipts) BETWEEN 1 AND 4 OR
   public.beta_feedback_admin_delta(baseline.answers,answer_members) BETWEEN 1 AND 4) THEN release_reason:='release_batch';
 END IF;
 IF release_reason IS NOT NULL THEN
  result:=jsonb_build_object('status','suppressed','reason',release_reason,'population',NULL,'receipts',NULL,'response_rate',NULL,'live_answers',NULL,'withdrawn',NULL,'expired',NULL,'metrics',NULL,'features',NULL,'issues',NULL,'trend',NULL,'as_of',NULL);
 ELSE
  IF baseline.id IS NULL OR baseline.expires_at<=clock_timestamp() OR baseline.population<>population OR baseline.receipts<>receipts OR baseline.answers<>answer_members THEN
   INSERT INTO public.beta_feedback_admin_release(id,published_at,population,receipts,answers,expires_at)
   VALUES(true,clock_timestamp(),population,receipts,answer_members,COALESCE(until_,clock_timestamp()+interval '180 days'))
   ON CONFLICT(id) DO UPDATE SET published_at=EXCLUDED.published_at,population=EXCLUDED.population,receipts=EXCLUDED.receipts,answers=EXCLUDED.answers,expires_at=EXCLUDED.expires_at RETURNING * INTO baseline;
  END IF;
  counts_safe:=(live=0 OR live>=5) AND (withdrawn=0 OR withdrawn>=5) AND (expired=0 OR expired>=5) AND (total-submitted=0 OR total-submitted>=5);
  FOREACH name IN ARRAY ARRAY['overall','usefulness','ease'] LOOP
   SELECT array_agg((f.answers->>name)::int) FILTER(WHERE jsonb_typeof(f.answers->name)='number') INTO vals FROM jsonb_to_recordset(live_data) AS f(answers JSONB,submitted_at TIMESTAMPTZ);
   metrics:=metrics||jsonb_build_object(name,public.beta_feedback_admin_metric(vals,live,total));
  END LOOP;
  FOREACH name IN ARRAY ARRAY['question_generator','general_chat','document_upload','document_chat','lecture_scribe','visual_notes','lecture_chat','lecture_quiz','lecture_study','oral_exam'] LOOP
   SELECT array_agg((r->>'rating')::int) INTO vals FROM jsonb_to_recordset(live_data) AS f(answers JSONB,submitted_at TIMESTAMPTZ) CROSS JOIN LATERAL jsonb_array_elements(f.answers->'feature_ratings') r
    WHERE r->>'feature'=name;
   feature_data:=feature_data||jsonb_build_object(name,public.beta_feedback_admin_metric(vals,live,total));
  END LOOP;
  FOREACH name IN ARRAY ARRAY['usability','unavailable','slow','quality','quota','budget','recovery','language','accessibility','other'] LOOP
   SELECT count(*) INTO issue_n FROM jsonb_to_recordset(live_data) AS f(answers JSONB,submitted_at TIMESTAMPTZ) WHERE f.answers->'problems' ? name;
   issues:=issues||jsonb_build_object(name,jsonb_build_object('status',CASE WHEN live=0 THEN 'unavailable' WHEN issue_n BETWEEN 1 AND 4 OR live-issue_n BETWEEN 1 AND 4 OR total-issue_n BETWEEN 1 AND 4 THEN 'suppressed' ELSE 'available' END,'n',CASE WHEN live=0 OR issue_n BETWEEN 1 AND 4 OR live-issue_n BETWEEN 1 AND 4 OR total-issue_n BETWEEN 1 AND 4 THEN NULL ELSE issue_n END));
  END LOOP;
  -- No trend is drawn from the 20-person pilot. Three disjoint completed UTC
  -- weeks each need 20 independent live answers before descriptive means exist.
  WITH bins AS (SELECT date_trunc('week',f.submitted_at AT TIME ZONE 'UTC') AS week,count(*) AS n,round(avg((f.answers->>'overall')::numeric),1) AS mean
   FROM jsonb_to_recordset(live_data) AS f(answers JSONB,submitted_at TIMESTAMPTZ) WHERE f.submitted_at<date_trunc('week',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
   GROUP BY 1 ORDER BY 1 LIMIT 3)
  SELECT CASE WHEN count(*)=3 AND min(n)>=20 THEN jsonb_agg(jsonb_build_object('week',week,'n',n,'mean',mean) ORDER BY week) ELSE NULL END INTO periods FROM bins;
  trend:=jsonb_build_object('status',CASE WHEN periods IS NULL THEN 'unavailable' ELSE 'available' END,'reason',CASE WHEN periods IS NULL THEN 'insufficient_independent_periods' ELSE NULL END,'periods',periods);
  result:=jsonb_build_object('status','available','reason',NULL,'population',total,'receipts',CASE WHEN counts_safe THEN submitted END,'response_rate',CASE WHEN counts_safe THEN round(100.0*submitted/total,1) END,
   'live_answers',CASE WHEN counts_safe THEN live END,'withdrawn',NULL,'expired',NULL,'excluded_status_counts','unavailable','metrics',metrics,'features',feature_data,'issues',issues,'trend',trend,'as_of',baseline.published_at);
 END IF;
 PERFORM public.beta_feedback_admin_event(actor,NULL,'report_read',jsonb_build_object('purpose','pilot_monitoring','result',result->>'status'));
 RETURN result||jsonb_build_object('minimum_responses',10,'minimum_cell',5,'minimum_release_batch',5,'representative',false,'denominator','current_authorized_beta_learners','numerator','authorized_live_feedback_receipts');
END $$;

CREATE OR REPLACE FUNCTION beta_feedback_triage_api(auth_hash TEXT,command TEXT,arg JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor BIGINT:=public.beta_feedback_admin_actor(auth_hash); g public.beta_feedback_admin_grants;
 c public.beta_feedback_triage; entry public.beta_feedback_submissions; saved public.beta_feedback_triage_commands;
 purpose TEXT:=arg->>'purpose'; key UUID; hash TEXT; result JSONB; items JSONB; target UUID; cursor UUID; before_ BIGINT;
 text_ BOOLEAN; allowed BOOLEAN; unavailable BOOLEAN; p RECORD; previous TEXT; bad BOOLEAN:=false;
BEGIN
 SELECT * INTO g FROM public.beta_feedback_admin_grants WHERE actor_id=actor AND expires_at>clock_timestamp() FOR SHARE;
 IF NOT COALESCE(g.triage,false) THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'read_denied',jsonb_build_object('surface','triage'));
  RETURN jsonb_build_object('error','beta_feedback_admin_forbidden');
 END IF;
 IF arg IS NULL OR jsonb_typeof(arg)<>'object' OR purpose NOT IN ('investigate_reported_issue','accessibility_review','quality_review') OR purpose IS NULL THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(arg) k WHERE k<>ALL(CASE command
  WHEN 'authority' THEN ARRAY['purpose'] WHEN 'queue' THEN ARRAY['purpose','cursor'] WHEN 'audit' THEN ARRAY['purpose','before']
  WHEN 'command' THEN ARRAY['purpose','key'] WHEN 'inspect' THEN ARRAY['purpose','id','text']
  WHEN 'update' THEN ARRAY['purpose','id','version','state','category','note','key'] ELSE ARRAY[]::text[] END)) THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 IF command='authority' THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'status_read','{}');
  RETURN jsonb_build_object('authority',(SELECT authority FROM public.beta_feedback_admin_authority WHERE id));
 END IF;
 PERFORM pg_advisory_xact_lock(7947034);
 IF NOT public.beta_feedback_processing_ready() THEN
  PERFORM public.beta_feedback_admin_event(actor,NULL,'processing_held','{}');
  RETURN jsonb_build_object('error','beta_feedback_admin_processing_closed');
 END IF;
 IF command='queue' THEN
  cursor:=(arg->>'cursor')::uuid;
  INSERT INTO public.beta_feedback_triage(feedback_id) SELECT id FROM public.beta_feedback_submissions
   WHERE state='submitted' AND answers_expires_at>clock_timestamp() AND receipt_expires_at>clock_timestamp() AND public.beta_feedback_processing_eligible(participant_id,'manual_review',id) ON CONFLICT(feedback_id) DO NOTHING;
  SELECT COALESCE(jsonb_agg(to_jsonb(q) ORDER BY q.id),'[]') INTO items FROM (
   SELECT t.id,t.version,CASE WHEN src.state<>'submitted' OR src.answers_expires_at<=clock_timestamp() THEN 'content_unavailable' ELSE t.state END AS state,
    CASE WHEN src.state='withdrawn' THEN 'withdrawn' WHEN src.state<>'submitted' OR src.answers_expires_at<=clock_timestamp() THEN 'expired' ELSE 'available' END AS content_status
   FROM public.beta_feedback_triage t JOIN public.beta_feedback_submissions src ON src.id=t.feedback_id
   WHERE src.receipt_expires_at>clock_timestamp() AND public.beta_feedback_processing_eligible(src.participant_id,'manual_review',src.id) AND (cursor IS NULL OR t.id>cursor) ORDER BY t.id LIMIT 10) q;
  PERFORM public.beta_feedback_admin_event(actor,NULL,'queue_read',jsonb_build_object('purpose',purpose,'case_ids',(SELECT jsonb_agg(x->'id') FROM jsonb_array_elements(items) x)));
  RETURN jsonb_build_object('items',items,'next_cursor',CASE WHEN jsonb_array_length(items)=10 THEN items->9->>'id' ELSE NULL END);
 ELSIF command='audit' THEN
  before_:=(arg->>'before')::bigint;
  FOR p IN SELECT * FROM public.beta_feedback_admin_audit ORDER BY id LOOP
   IF p.digest<>encode(sha256(convert_to(p.previous_hash||p.evidence::text,'UTF8')),'hex') OR (previous IS NOT NULL AND p.previous_hash<>previous) THEN bad:=true; END IF;previous:=p.digest;
  END LOOP;
  SELECT COALESCE(jsonb_agg(public.beta_feedback_consent_audit_view(q) ORDER BY q.id DESC),'[]') INTO items FROM
   (SELECT * FROM public.beta_feedback_admin_audit WHERE before_ IS NULL OR id<before_ ORDER BY id DESC LIMIT 20) q;
  PERFORM public.beta_feedback_admin_event(actor,NULL,'audit_read',jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('items',items,'integrity',NOT bad,'next_cursor',CASE WHEN jsonb_array_length(items)=20 THEN items->19->>'id' ELSE NULL END);
 ELSIF command='command' THEN
  SELECT * INTO saved FROM public.beta_feedback_triage_commands WHERE actor_id=actor AND request_id=(arg->>'key')::uuid AND expires_at>clock_timestamp();
  IF saved.request_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_triage t JOIN public.beta_feedback_submissions f ON f.id=t.feedback_id
   WHERE t.id=(saved.response->>'id')::uuid AND public.beta_feedback_processing_eligible(f.participant_id,'manual_review',f.id)) THEN saved.response:=NULL; END IF;
  PERFORM public.beta_feedback_admin_event(actor,(saved.response->>'id')::uuid,'command_read',jsonb_build_object('purpose',purpose,'version',saved.response->'version'));
  RETURN jsonb_build_object('response',saved.response);
 END IF;
 IF command NOT IN ('inspect','update') THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 target:=(arg->>'id')::uuid;
 SELECT * INTO c FROM public.beta_feedback_triage WHERE id=target;
 SELECT * INTO entry FROM public.beta_feedback_submissions WHERE id=c.feedback_id AND receipt_expires_at>clock_timestamp() FOR SHARE;
 IF entry.id IS NULL THEN
  PERFORM public.beta_feedback_admin_event(actor,target,'case_not_found',jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('error','beta_feedback_admin_not_found');
 END IF;
 SELECT * INTO c FROM public.beta_feedback_triage WHERE id=target FOR UPDATE;
 unavailable:=entry.state<>'submitted' OR entry.answers_expires_at<=clock_timestamp() OR NOT public.beta_feedback_processing_eligible(entry.participant_id,'manual_review',entry.id);
 IF unavailable THEN
  PERFORM public.beta_feedback_admin_event(actor,target,'content_unavailable',jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('error','beta_feedback_admin_content_unavailable');
 END IF;
 text_:=COALESCE((arg->>'text')::boolean,false) OR (command='update' AND arg ? 'note');
 IF text_ AND (NOT COALESCE(g.text_review,false) OR NOT public.beta_feedback_processing_eligible(entry.participant_id,'text_review',entry.id)) THEN
  PERFORM public.beta_feedback_admin_event(actor,target,'text_denied',jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('error','beta_feedback_admin_forbidden');
 END IF;
 IF command='inspect' THEN
  PERFORM public.beta_feedback_admin_event(actor,target,CASE WHEN text_ THEN 'text_read' ELSE 'structured_read' END,jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('id',c.id,'version',c.version,'state',c.state,'category',c.category,
   'ratings',entry.answers-'problem_details'-'suggestions'-'language','server_now',clock_timestamp(),'view_until',least(entry.answers_expires_at,clock_timestamp()+interval '60 seconds'),
   'text',CASE WHEN text_ THEN jsonb_build_object('problem_details',entry.answers->'problem_details','suggestions',entry.answers->'suggestions','note',c.note) ELSE NULL END);
 END IF;
 IF (arg->>'version') IS NULL OR arg->>'state' NOT IN ('new','reviewing','planned','resolved','dismissed') OR arg->>'state' IS NULL
  OR arg->>'category' NOT IN ('uncategorized','usability','availability','performance','content_quality','quota_information','budget_information','recovery','localization','accessibility','other') OR arg->>'category' IS NULL
  OR arg->>'note' IS NOT NULL AND (jsonb_typeof(arg->'note')<>'string' OR length(arg->>'note')>500) THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 key:=(arg->>'key')::uuid;
 IF key IS NULL THEN RAISE EXCEPTION 'beta_feedback_admin_invalid_input'; END IF;
 hash:=encode(sha256(convert_to((arg-'key')::text,'UTF8')),'hex');
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||key::text,7947035));
 SELECT * INTO saved FROM public.beta_feedback_triage_commands WHERE actor_id=actor AND request_id=key;
 IF saved.request_id IS NOT NULL THEN
  IF saved.request_hash<>hash THEN RAISE EXCEPTION 'beta_feedback_admin_idempotency_conflict'; END IF;
  PERFORM public.beta_feedback_admin_event(actor,target,'command_replayed',jsonb_build_object('purpose',purpose));
  RETURN saved.response;
 END IF;
 IF c.version<>(arg->>'version')::integer THEN
  PERFORM public.beta_feedback_admin_event(actor,target,'version_conflict',jsonb_build_object('purpose',purpose));
  RETURN jsonb_build_object('error','beta_feedback_admin_version_conflict');
 END IF;
 UPDATE public.beta_feedback_triage SET state=arg->>'state',category=arg->>'category',note=CASE WHEN arg ? 'note' THEN nullif(btrim(arg->>'note'),'') ELSE note END,version=version+1 WHERE id=c.id RETURNING * INTO c;
 result:=jsonb_build_object('id',c.id,'version',c.version,'state',c.state);
 INSERT INTO public.beta_feedback_triage_commands(actor_id,request_id,request_hash,response) VALUES(actor,key,hash,result);
 PERFORM public.beta_feedback_admin_event(actor,c.id,'triage_updated',jsonb_build_object('purpose',purpose,'version',c.version,'state',c.state,'note_changed',arg ? 'note'));
 RETURN result;
END $$;


-- Preserve the previous retention capability, adding consent-loss redaction.
ALTER FUNCTION beta_feedback_admin_retain(BOOLEAN) RENAME TO beta_feedback_admin_retain_v1;
CREATE FUNCTION beta_feedback_admin_retain(dry_run BOOLEAN DEFAULT true) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result JSONB; cases BIGINT; notes BIGINT; BEGIN
 PERFORM pg_advisory_xact_lock(7947034);
 result:=public.beta_feedback_admin_retain_v1(dry_run);
 SELECT count(*) INTO cases FROM public.beta_feedback_triage t JOIN public.beta_feedback_submissions f ON f.id=t.feedback_id
 WHERE (t.note IS NOT NULL OR t.category<>'uncategorized' OR t.state<>'content_unavailable')
 AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_consent_heads h JOIN public.beta_feedback_consents c ON c.id=h.latest_id
 WHERE h.participant_id=f.participant_id AND c.manual_review AND c.action='choice' AND c.expires_at>clock_timestamp());
 SELECT count(*) INTO notes FROM public.beta_feedback_triage t JOIN public.beta_feedback_submissions f ON f.id=t.feedback_id
 WHERE t.note IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_consent_heads h JOIN public.beta_feedback_consents c ON c.id=h.latest_id
 WHERE h.participant_id=f.participant_id AND c.manual_review AND c.text_review AND c.action='choice' AND c.expires_at>clock_timestamp());
 IF dry_run IS FALSE THEN
  UPDATE public.beta_feedback_triage t SET note=NULL,category='uncategorized',state='content_unavailable',version=version+1
  FROM public.beta_feedback_submissions f WHERE f.id=t.feedback_id
  AND (t.note IS NOT NULL OR t.category<>'uncategorized' OR t.state<>'content_unavailable')
  AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_consent_heads h JOIN public.beta_feedback_consents c ON c.id=h.latest_id
   WHERE h.participant_id=f.participant_id AND c.manual_review AND c.action='choice' AND c.expires_at>clock_timestamp());
  UPDATE public.beta_feedback_triage t SET note=NULL,version=version+1 FROM public.beta_feedback_submissions f WHERE f.id=t.feedback_id
  AND t.note IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.beta_feedback_consent_heads h JOIN public.beta_feedback_consents c ON c.id=h.latest_id
   WHERE h.participant_id=f.participant_id AND c.manual_review AND c.text_review AND c.action='choice' AND c.expires_at>clock_timestamp());
  BEGIN PERFORM public.beta_feedback_admin_event(NULL,NULL,'consent_retention_applied',jsonb_build_object('redacted_cases',cases,'redacted_notes',notes));
  EXCEPTION WHEN OTHERS THEN
   UPDATE public.beta_feedback_retention SET last_completed_at=NULL WHERE id;
   result:=result||jsonb_build_object('audit_healthy',false);
  END;
 END IF;
 RETURN result||jsonb_build_object('consent_redacted_cases',cases,'consent_redacted_notes',notes);
END $$;

-- Restore only the pre-existing participant/maintenance entry points. Helpers,
-- notices, approvals, offers and evidence have no ordinary runtime/direct grants.
DO $$ DECLARE role_ TEXT; fn RECORD; t TEXT; BEGIN
 FOREACH role_ IN ARRAY ARRAY['PUBLIC','edufusion_backend_runtime','edufusion_beta_feedback_maintenance','edufusion_beta_feedback_analyst','edufusion_beta_feedback_reviewer','edufusion_beta_operator','edufusion_beta_monitor'] LOOP
  IF role_='PUBLIC' OR EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_) THEN
   FOREACH t IN ARRAY ARRAY['beta_feedback_notices','beta_feedback_processing_approvals','beta_feedback_processing_holds','beta_feedback_consent_offers','beta_feedback_consents','beta_feedback_consent_heads'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM %s',t,CASE WHEN role_='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_) END);
   END LOOP;
   FOR fn IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
    AND p.proname IN ('beta_feedback_consent_immutable','beta_feedback_account_consent_revoke','beta_feedback_consent_head','beta_feedback_notice_immutable','beta_feedback_processing_ready','beta_feedback_processing_eligible','beta_feedback_participant_v1','beta_feedback_consent_state','beta_feedback_api','beta_feedback_admin_retain_v1','beta_feedback_admin_retain','beta_feedback_retain_v1','beta_feedback_retain','beta_feedback_consent_audit_view') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %s',fn.signature,CASE WHEN role_='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_) END);
   END LOOP;
   REVOKE ALL ON SEQUENCE beta_feedback_consents_id_seq FROM PUBLIC;
   IF role_<>'PUBLIC' THEN EXECUTE format('REVOKE ALL ON SEQUENCE public.beta_feedback_consents_id_seq FROM %I',role_); END IF;
  END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_backend_runtime') THEN GRANT EXECUTE ON FUNCTION beta_feedback_api(TEXT,TEXT,JSONB) TO edufusion_backend_runtime; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='edufusion_beta_feedback_maintenance') THEN GRANT EXECUTE ON FUNCTION beta_feedback_retain(BOOLEAN),beta_feedback_admin_retain(BOOLEAN) TO edufusion_beta_feedback_maintenance; END IF;
END $$;
