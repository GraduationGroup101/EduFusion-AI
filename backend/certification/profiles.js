// PROPOSED disposable-only role profiles. Not an approved provisioning script.
// Existing migration ACLs remain independently exercised; these grants supply
// legacy runtime and separate-database permissions which migrations do not set.
const primaryRoles = ['edufusion_backend_runtime', 'edufusion_beta_operator', 'edufusion_beta_monitor',
  'edufusion_beta_feedback_maintenance', 'edufusion_beta_feedback_analyst', 'edufusion_beta_feedback_reviewer'];
const studyRoles = ['dbcert_study_runtime', 'dbcert_study_worker'];
const providerRoles = ['dbcert_provider_api', 'dbcert_provider_worker'];
const legacyRead = ['edufusion_schema_migrations', 'app_users', 'course_presentations', 'academic_clocks',
  'enrollments', 'assessments', 'vle_sites', 'student_vle_events', 'student_assessments', 'predictions'];
const legacyWrite = ['edufusion_chat_history', 'edufusion_lecture_jobs', 'edufusion_student_scenarios',
  'edufusion_clock_commands', 'edufusion_oral_exam_sessions', 'edufusion_oral_exam_turns',
  'edufusion_lecture_transcripts', 'edufusion_lecture_quizzes', 'edufusion_scenario_applications'];
const studyLegacy = ['study_lectures', 'study_members', 'study_chunks', 'study_jobs', 'study_messages',
  'study_quizzes', 'study_attempts', 'study_workers', 'study_usage'];
const quote = x => '"' + x.replaceAll('"', '""') + '"';
async function provision(client, kind) {
  if (kind === 'primary') {
    await client.query(`GRANT SELECT ON ${legacyRead.join(',')} TO edufusion_backend_runtime;
      GRANT SELECT(id_student,student_name,email,pin_hash,pin_format,is_active,created_at) ON students TO edufusion_backend_runtime;
      GRANT SELECT,INSERT,UPDATE,DELETE ON ${legacyWrite.join(',')} TO edufusion_backend_runtime;`);
    // Legacy durable result IDs are UUIDs. No academic sequence grant.
  } else if (kind === 'learning') {
    for (const role of studyRoles) {
      await client.query(`GRANT SELECT ON study_schema_migrations,beta_operator_learning_authority,beta_operator_study_fences TO ${role};
        GRANT SELECT,INSERT,UPDATE,DELETE ON ${studyLegacy.join(',')} TO ${role};
        GRANT SELECT,INSERT ON beta_study_lectures,beta_study_jobs,beta_study_publications,beta_study_attempts,beta_study_workers TO ${role};
        GRANT UPDATE(state,token,lease_until,started_at,inference_count) ON beta_study_jobs TO ${role};
        GRANT UPDATE(acknowledged_at) ON beta_study_publications TO ${role};
        GRANT UPDATE(heartbeat_at) ON beta_study_workers TO ${role};`);
    }
  } else {
    for (const role of providerRoles) await client.query(`GRANT SELECT,INSERT ON beta_video_operations TO ${role};
      GRANT UPDATE(status,claim_token,data) ON beta_video_operations TO ${role}`);
  }
}
module.exports = { primaryRoles, studyRoles, providerRoles, legacyRead, legacyWrite, studyLegacy, provision, quote };
