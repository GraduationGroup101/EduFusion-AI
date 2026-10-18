const { query, readQuery } = require('./index');

const ownerColumn = (user) => (user.role === 'student' ? ['student_id', user.id_student] : ['app_user_id', user.id]);

const findIdentity = async (provider, subject) => {
  const result = await readQuery(
    'SELECT id, student_id, app_user_id, email FROM auth_identities WHERE provider = $1 AND provider_subject = $2',
    [provider, subject]
  );
  return result.rows[0] || null;
};

const listUserIdentities = async (user) => {
  const [column, value] = ownerColumn(user);
  const result = await readQuery(
    `SELECT provider, email, created_at, last_login_at FROM auth_identities WHERE ${column} = $1 ORDER BY provider`,
    [value]
  );
  return result.rows;
};

// Links the identity to the user. Returns false when the identity already
// belongs to another account or the user already has one from this provider.
const linkIdentity = async (user, { provider, subject, email }, client = { query }) => {
  const [column, value] = ownerColumn(user);
  const result = await client.query(
    `INSERT INTO auth_identities (provider, provider_subject, email, email_verified, ${column})
     VALUES ($1, $2, $3, true, $4)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [provider, subject, email, value]
  );
  return result.rowCount === 1;
};

const unlinkIdentity = async (user, provider) => {
  const [column, value] = ownerColumn(user);
  const result = await query(`DELETE FROM auth_identities WHERE provider = $1 AND ${column} = $2`, [provider, value]);
  return result.rowCount > 0;
};

const touchIdentity = (id, email) => query('UPDATE auth_identities SET last_login_at = NOW(), email = $2 WHERE id = $1', [id, email]);

module.exports = { findIdentity, listUserIdentities, linkIdentity, unlinkIdentity, touchIdentity };
