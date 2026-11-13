const fs = require('node:fs');
const path = require('node:path');
const { readQuery } = require('./index');

const requiredMigrations = fs.readdirSync(path.join(__dirname, '../../migrations'))
  .filter((file) => /^\d+.*\.sql$/.test(file));

const assertDatabaseReady = async () => {
  const applied = await readQuery('SELECT name FROM edufusion_schema_migrations');
  const names = new Set(applied.rows.map((row) => row.name));
  const missing = requiredMigrations.filter((name) => !names.has(name));
  if (missing.length) {
    throw Object.assign(new Error(`Missing migrations: ${missing.join(', ')}`), { code: 'MIGRATIONS_PENDING' });
  }
  // Check the live student schema too: a ledger alone cannot detect drift.
  await readQuery('SELECT id_student, student_name, pin_hash, pin_format, is_active, created_at FROM students LIMIT 0');
  await readQuery('SELECT id, token_hash, student_id, app_user_id, idle_expires_at, absolute_expires_at, revoked_at FROM auth_sessions LIMIT 0');
  await readQuery('SELECT early_access_trial FROM auth_sessions LIMIT 0');
  await readQuery('SELECT id, provider, provider_subject, student_id, app_user_id FROM auth_identities LIMIT 0');
  await readQuery('SELECT id_hash, email, code_hash, attempts, expires_at, verified_at, consumed_at FROM email_verifications LIMIT 0');
  await readQuery('SELECT key, hits, reset_at FROM auth_rate_limits LIMIT 0');
  await readQuery('SELECT app_user_id, display_name, email, education_level FROM learner_profiles LIMIT 0');
  await readQuery('SELECT id_hash, state_hash, stage, actor_student_id, actor_app_user_id FROM oauth_flows LIMIT 0');
  await readQuery('SELECT onboarding_hash FROM oauth_flows LIMIT 0');
  await readQuery('SELECT decision_reserved, onboarding_hash, onboarding_expires_at, account_user_id FROM beta_applications LIMIT 0');
  await readQuery('SELECT early_access_only FROM app_users LIMIT 0');
  await readQuery('SELECT issued_before FROM auth_legacy_cutover LIMIT 0');
  await readQuery('SELECT token_hash, expires_at FROM auth_legacy_exchanges LIMIT 0');
  await readQuery('SELECT 1 FROM edufusion_clock_commands LIMIT 1');
  await readQuery('SELECT lease_client_id, lease_client_attempt FROM edufusion_oral_exam_sessions LIMIT 0');
};

module.exports = { assertDatabaseReady };
