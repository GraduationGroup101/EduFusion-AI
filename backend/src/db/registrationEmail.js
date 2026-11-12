// Serialize account creation for an email across onboarding, public Google
// signup, PIN signup, and paid invitation activation (same lock namespace).
const lockRegistrationEmail = (client, email) =>
  client.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['beta-email:' + email.toLowerCase()]);

async function checkRestrictedEmail(client, email) {
  if (!email) return;
  await lockRegistrationEmail(client, email);
  const existing = await client.query(
    'SELECT 1 FROM learner_profiles p JOIN app_users u ON u.id=p.app_user_id WHERE lower(p.email)=$1 AND u.early_access_only',
    [email.toLowerCase()]);
  if (existing.rowCount) throw Object.assign(new Error('This email already belongs to an account'), {
    code: 'email_taken', statusCode: 409,
  });
}

module.exports = { lockRegistrationEmail, checkRestrictedEmail };
