const crypto = require('node:crypto');
const { query, readQuery } = require('../db');
const { getStudentUserById, getUserById } = require('../db/queries');
const earlyAccessTrial = require('../beta/earlyAccessTrial');

const HOUR = 60 * 60 * 1000;
// "Remember me" sessions survive a browser restart and slide for a week of
// inactivity; other sessions end with the browser or after 12 idle hours.
// Every session ends 30 days after sign-in regardless of activity.
const PERSISTENT_IDLE_MS = 7 * 24 * HOUR;
const BROWSER_IDLE_MS = 12 * HOUR;
const ABSOLUTE_MS = 30 * 24 * HOUR;
// Refreshing the idle deadline on every request would turn each read into a
// write; once every few minutes is precise enough.
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

const cookieSecure = (env = process.env) => (env.SESSION_COOKIE_SECURE
  ? env.SESSION_COOKIE_SECURE === 'true'
  : env.NODE_ENV === 'production');
// The __Host- prefix makes the browser refuse the cookie unless it is Secure,
// host-only and scoped to "/", so a sibling subdomain cannot plant or shadow it.
const cookieName = (env = process.env) => (cookieSecure(env) ? '__Host-ef_session' : 'ef_session');
const earlyAccessCookie = () => cookieSecure() ? '__Host-ef_early_access' : 'ef_early_access';
const scopedCookie = (scope) => scope === 'early_access' ? earlyAccessCookie() : cookieName();

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const parseCookies = (header) => {
  const cookies = {};
  for (const part of String(header || '').split(';')) {
    const index = part.indexOf('=');
    if (index < 1) continue;
    const name = part.slice(0, index).trim();
    if (!(name in cookies)) cookies[name] = part.slice(index + 1).trim();
  }
  return cookies;
};

const readSessionToken = (req, scope) => {
  const token = parseCookies(req.headers.cookie)[scopedCookie(scope)];
  return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
};

const cookieOptions = (maxAge) => ({
  httpOnly: true,
  secure: cookieSecure(),
  sameSite: 'lax',
  path: '/',
  ...(maxAge ? { maxAge } : {}),
});

const setSessionCookie = (res, token, persistent, idleExpiresAt, scope) => {
  res.cookie(scopedCookie(scope), token, cookieOptions(persistent
    ? Math.max(1000, new Date(idleExpiresAt).getTime() - Date.now())
    : undefined));
};

const clearSessionCookie = (res, scope) => res.clearCookie(scopedCookie(scope), cookieOptions());

const ownerOf = (user) => (user.role === 'student'
  ? { column: 'student_id', value: user.id_student }
  : { column: 'app_user_id', value: user.id });

// Starts a new session for the user and sets its cookie. Any session the
// request already carried is revoked first, so a token planted before sign-in
// (session fixation) never becomes authenticated.
const createSession = async (req, res, user, { persistent = false, authMethod = 'password', expiresAt = null, client = { query }, scope } = {}) => {
  const trial = scope === 'early_access_trial';
  if (Boolean(user.early_access_only) !== (scope === 'early_access' || trial)
    || (trial && (authMethod !== 'google' || user.is_active || !earlyAccessTrial.enabled()))) {
    throw new Error('Session scope does not match account');
  }
  const previous = readSessionToken(req, scope);
  if (previous) await client.query('UPDATE auth_sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL', [hashToken(previous)]);
  const token = crypto.randomBytes(32).toString('base64url');
  const owner = ownerOf(user);
  const idleMs = persistent ? PERSISTENT_IDLE_MS : BROWSER_IDLE_MS;
  const result = await client.query(
    `INSERT INTO auth_sessions (token_hash, ${owner.column}, persistent, auth_method, user_agent, idle_expires_at, absolute_expires_at${trial ? ', early_access_trial' : ''})
     VALUES ($1, $2, $3, $4, $5, LEAST(NOW() + ($6 * INTERVAL '1 millisecond'), $8::timestamptz), LEAST(NOW() + ($7 * INTERVAL '1 millisecond'), $8::timestamptz)${trial ? ', TRUE' : ''})
     RETURNING id, idle_expires_at`,
    [hashToken(token), owner.value, persistent, authMethod, String(req.get('user-agent') || '').slice(0, 300) || null, idleMs, ABSOLUTE_MS, expiresAt]
  );
  setSessionCookie(res, token, persistent, result.rows[0].idle_expires_at, scope);
  return { id: result.rows[0].id, persistent, auth_method: authMethod };
};

const loadOwner = (row) => (row.student_id != null ? getStudentUserById(row.student_id) : getUserById(row.app_user_id));

// Resolves the request's session and its user, sliding the idle deadline when
// due. Returns null for a missing, expired or revoked session or inactive user.
const resolveSession = async (req, res, { touch = true, scope } = {}) => {
  const token = readSessionToken(req, scope);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const result = await readQuery(
    `SELECT id, student_id, app_user_id, persistent, auth_method, created_at, last_seen_at, NOW() AS server_now, early_access_trial
       FROM auth_sessions
      WHERE token_hash = $1 AND revoked_at IS NULL AND idle_expires_at > NOW() AND absolute_expires_at > NOW()`,
    [tokenHash]
  );
  const row = result.rows[0];
  if (!row) return null;
  let user = await loadOwner(row);
  if (scope === 'early_access') {
    if (!user?.early_access_only || user.is_active || row.auth_method !== 'google' || row.early_access_trial) return null;
  } else if (row.early_access_trial) {
    if (!user?.early_access_only || user.is_active || user.role !== 'learner' || row.auth_method !== 'google') return null;
    const participant = await earlyAccessTrial.participantFor(user.id);
    if (!participant) return null;
    user = { ...user, early_access_trial: true, trialParticipant: participant };
  } else if (!user?.is_active || user.early_access_only) return null;
  if (touch && new Date(row.server_now) - new Date(row.last_seen_at) >= TOUCH_INTERVAL_MS) {
    const idleMs = row.persistent ? PERSISTENT_IDLE_MS : BROWSER_IDLE_MS;
    const touched = await query(
      `UPDATE auth_sessions
          SET last_seen_at = NOW(), idle_expires_at = LEAST(absolute_expires_at, NOW() + ($2 * INTERVAL '1 millisecond'))
        WHERE token_hash = $1 AND revoked_at IS NULL
        RETURNING idle_expires_at`,
      [tokenHash, idleMs]
    );
    if (res && row.persistent && touched.rows[0]) setSessionCookie(res, token, true, touched.rows[0].idle_expires_at, scope);
  }
  return {
    user,
    session: {
      id: row.id,
      persistent: row.persistent,
      auth_method: row.auth_method,
      created_at: row.created_at,
    },
  };
};

const revokeSession = async (sessionId) => {
  await query('UPDATE auth_sessions SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL', [sessionId]);
};

// Revokes every session of the user, optionally keeping one (the caller's).
const revokeUserSessions = async (user, { exceptId = null } = {}) => {
  const owner = ownerOf(user);
  const result = await query(
    `UPDATE auth_sessions SET revoked_at = NOW()
      WHERE ${owner.column} = $1 AND revoked_at IS NULL AND ($2::uuid IS NULL OR id <> $2::uuid)`,
    [owner.value, exceptId]
  );
  return result.rowCount;
};

const revokeUserSession = async (user, sessionId) => {
  const owner = ownerOf(user);
  const result = await query(
    `UPDATE auth_sessions SET revoked_at = NOW() WHERE id = $1 AND ${owner.column} = $2 AND revoked_at IS NULL`,
    [sessionId, owner.value]
  );
  return result.rowCount > 0;
};

const listUserSessions = async (user) => {
  const owner = ownerOf(user);
  const result = await readQuery(
    `SELECT id, persistent, auth_method, user_agent, created_at, last_seen_at
       FROM auth_sessions
      WHERE ${owner.column} = $1 AND revoked_at IS NULL AND idle_expires_at > NOW() AND absolute_expires_at > NOW()
      ORDER BY last_seen_at DESC`,
    [owner.value]
  );
  return result.rows;
};

module.exports = {
  cookieName,
  cookieSecure,
  cookieOptions,
  parseCookies,
  readSessionToken,
  createSession,
  resolveSession,
  revokeSession,
  revokeUserSessions,
  revokeUserSession,
  listUserSessions,
  clearSessionCookie,
};
