const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { transaction } = require('../db');
const { getStudentUserById, getUserById } = require('../db/queries');
const { createSession } = require('./session');

// Only the exchange endpoint accepts old credentials, with their original
// expiry. A consumed token remains consumed after logout/session cleanup.
const exchangeLegacySession = async (req, res, token) => {
  if (typeof token !== 'string' || token.length > 4096 || !process.env.JWT_SECRET) return false;
  let decoded;
  try { decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }); }
  catch { return false; }
  if (!decoded || typeof decoded !== 'object' || !Number.isInteger(decoded.iat) || !Number.isInteger(decoded.exp)
      || decoded.iat > Math.floor(Date.now() / 1000)
      || decoded.exp <= decoded.iat || decoded.exp - decoded.iat > 86400) return false;
  const student = Object.hasOwn(decoded, 'id_student');
  const id = student ? decoded.id_student : decoded.id;
  if (!/^[1-9]\d{0,18}$/.test(String(id)) || BigInt(id) > 9223372036854775807n
      || (student && BigInt(id) > 2147483647n)) return false;
  const user = student ? await getStudentUserById(id) : await getUserById(id);
  if (!user?.is_active || (student && user.role !== 'student')) return false;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  return transaction(async (client) => {
    const claimed = await client.query(
      `INSERT INTO auth_legacy_exchanges(token_hash, expires_at)
       SELECT $1, to_timestamp($2) FROM auth_legacy_cutover
        WHERE singleton AND to_timestamp($3) <= issued_before
          AND NOW() < issued_before + INTERVAL '24 hours'
       ON CONFLICT DO NOTHING RETURNING token_hash`, [tokenHash, decoded.exp, decoded.iat]
    );
    if (!claimed.rowCount) return false;
    await createSession(req, res, user, { expiresAt: new Date(decoded.exp * 1000), client });
    return true;
  });
};

module.exports = { exchangeLegacySession };
