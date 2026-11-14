const express = require('express');
const rateLimit = require('express-rate-limit');
const { compareHash, rejectAfterHashDelay, verifyStudentPin } = require('../lib/studentPin');
const { text } = require('../lib/validation');
const {
  findStudentById,
  findUserByUsername,
  findUserCredentialsById,
  listRegisterableCoursePresentations,
  updateStudentPin,
  updateUserPassword,
} = require('../db/queries');
const { authenticate } = require('../middleware/auth');
const { logAccountError } = require('../lib/accountError');
const { googleConfig } = require('../lib/googleOAuth');
const { listUserIdentities } = require('../db/identities');
const { PostgresRateLimitStore } = require('../lib/rateLimitStore');
const { exchangeLegacySession } = require('../lib/legacySession');
const {
  clearSessionCookie,
  createSession,
  listUserSessions,
  revokeSession,
  revokeUserSession,
  revokeUserSessions,
} = require('../lib/session');

const router = express.Router();

// Only local development and tests get the relaxed budget; any other
// environment, including a misconfigured one, is strict.
const relaxedLimits = ['development', 'test'].includes(process.env.NODE_ENV);
const FIFTEEN_MINUTES = 15 * 60 * 1000;
const tooMany = { error: 'Too many attempts. Please wait a few minutes and try again.', code: 'rate_limited' };
const limiter = (prefix, limit, options = {}) => rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: relaxedLimits ? 100 : limit,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany,
  store: new PostgresRateLimitStore(prefix),
  // A counter outage must not lock every user out; the credential checks
  // behind the limiter still run, and the failure is logged.
  passOnStoreError: true,
  ...options,
});

// Both login limiters count only failed attempts, so a class signing in from
// one campus address is not locked out. The per-account budget stops rotating
// IP addresses from guessing one student's PIN.
const loginLimiter = limiter('login-ip', 10, { skipSuccessfulRequests: true });
const accountLoginLimiter = limiter('login-account', 10, {
  skipSuccessfulRequests: true,
  keyGenerator: (req) => (typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase().slice(0, 100) : ''),
});
const credentialLimiter = limiter('credential-change', 10, {
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${req.user.role}:${req.user.id}`,
});

const MAX_SECRET_BYTES = 72;
// A sign-in with Google within this window counts as proof of identity, which
// is how a student who forgot their PIN sets a new one.
const RECENT_GOOGLE_SIGN_IN_MS = 10 * 60 * 1000;
const recentlyVerifiedWithGoogle = (session) => session.auth_method === 'google'
  && Date.now() - new Date(session.created_at).getTime() < RECENT_GOOGLE_SIGN_IN_MS;

const publicUser = (user) => (user.role === 'student'
  ? {
    id: user.id_student,
    id_student: user.id_student,
    username: String(user.id_student),
    student_name: user.student_name,
    role: 'student',
  }
  : user.role === 'learner'
    ? { id: user.id, username: user.username, display_name: user.display_name, role: 'learner' }
    : { id: user.id, username: user.username, role: user.role });

const invalidCredentials = (res) => res.status(401).json({ error: 'Invalid credentials', code: 'invalid_credentials' });
const accountDisabled = (res) => res.status(403).json({ error: 'This account is disabled', code: 'account_disabled' });

const parseStudentId = (value) => (/^\d{1,10}$/.test(value) && Number(value) > 0 && Number(value) <= 2147483647 ? Number(value) : null);

router.post('/login', loginLimiter, accountLoginLimiter, async (req, res) => {
  let stage = 'validate_credentials';
  try {
    const username = text(req.body?.username, 'Username', { max: 100 }).trim();
    const password = text(req.body?.password, 'Password', { max: 100000, trim: false });
    const persistent = req.body?.remember === true;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required', code: 'missing_fields' });
    }

    stage = 'application_account_lookup';
    const staff = await findUserByUsername(username);
    let account = null;
    if (staff) {
      // The password is checked before the account status, so whether an
      // account exists or is disabled is only revealed to its owner.
      stage = 'application_password_verification';
      // Public learners sign in with Google only; their stored hash matches
      // nothing, and they are refused here regardless.
      if (staff.role === 'learner') await rejectAfterHashDelay(password);
      else if (await compareHash(password, String(staff.password_hash ?? ''))) account = staff;
    } else {
      const studentId = parseStudentId(username);
      stage = 'student_account_lookup';
      const student = studentId ? await findStudentById(studentId) : null;
      stage = 'student_pin_verification';
      // A miss is made as slow as a wrong PIN, so timing does not reveal
      // which student IDs exist.
      if (!student) await rejectAfterHashDelay(password);
      else if (await verifyStudentPin(student, password)) account = { ...student, role: 'student' };
    }

    if (!account) return invalidCredentials(res);
    if (!account.is_active) return accountDisabled(res);

    stage = 'session_creation';
    await createSession(req, res, account, { persistent });
    res.json({ user: publicUser(account) });
  } catch (err) {
    logAccountError(stage, err);
    res.status(err.statusCode === 400 ? 400 : 503).json(err.statusCode === 400
      ? { error: err.message, code: 'invalid_request' }
      : { error: 'Account service is temporarily unavailable', code: 'unavailable' });
  }
});

router.post('/legacy-session', loginLimiter, async (req, res) => {
  // There is no session cookie yet, so enforce the same-origin check here too.
  const origin = req.get('origin');
  let sameOrigin = !origin;
  try { if (origin) sameOrigin = new URL(origin).host === req.get('host'); } catch { /* Reject malformed origins. */ }
  if (!req.get('x-requested-with') || !sameOrigin) {
    return res.status(403).json({ error: 'Request blocked by cross-site protection', code: 'csrf_rejected' });
  }
  try {
    if (!await exchangeLegacySession(req, res, req.body?.token)) return invalidCredentials(res);
    res.json({ exchanged: true });
  } catch (err) {
    logAccountError('legacy_session_exchange', err);
    res.status(503).json({ error: 'Account service is temporarily unavailable', code: 'unavailable' });
  }
});

// Anyone can create a public learner account with a verified Google identity
// (GOOGLE_SIGNUP_ENABLED=true). Students can sign up separately with a student
// ID, a PIN and an emailed verification code (PIN_SIGNUP_ENABLED=true, SMTP
// configured); only that path creates a student and needs the course list.
// Both are off by default.
const signupRoutes = require('./authSignup');
const { pinSignupEnabled } = signupRoutes;
const signupOpen = () => pinSignupEnabled();

router.get('/providers', async (_req, res) => {
  try {
    const google = googleConfig();
    const invitationRequired = await require('../beta/invitations').invitationRequired();
    res.json({ google: google.enabled, google_signup: google.signupEnabled && !invitationRequired, pin_signup: pinSignupEnabled() });
  } catch (error) {
    logAccountError('auth_providers', error);
    res.status(503).json({ code: 'unavailable', error: 'Account service is temporarily unavailable' });
  }
});

router.get('/registration-courses', async (_req, res) => {
  if (!signupOpen()) return res.json({ courses: [], registration_enabled: false });
  try {
    res.json({ courses: await listRegisterableCoursePresentations(), registration_enabled: true });
  } catch (err) {
    logAccountError('registration_courses_lookup', err);
    res.status(503).json({ error: 'Failed to load registration courses', code: 'unavailable' });
  }
});
// Email-verified student-ID sign-up: /signup/email, /signup/verify,
// /signup/pending and /register-student.
router.use(signupRoutes);

router.use('/google', require('./authGoogle'));

router.get('/me', authenticate, async (req, res) => {
  try {
    // Deployments approved only through 021 must retain ordinary login. A
    // missing optional schema differs from an outage, which still propagates.
    const betaInstalled=req.user.role==='learner'&&(await require('../db').readQuery("SELECT to_regclass('public.beta_participants') AS installed")).rows[0]?.installed;
    const betaParticipant=betaInstalled?await require('../beta/store').findParticipant(req.user):null;
    res.json({
      user: publicUser(req.user),
      ...(betaParticipant?{beta_participant:{id:betaParticipant.id,...(req.user.early_access_trial?{account_trial:true}:{})}}:{}),
      session: {
        id: req.authSession.id,
        auth_method: req.authSession.auth_method,
        persistent: req.authSession.persistent,
        recently_verified: recentlyVerifiedWithGoogle(req.authSession),
      },
      linked_providers: await listUserIdentities(req.user),
    });
  } catch (err) {
    logAccountError('session_profile', err);
    res.status(503).json({ error: 'Account service is temporarily unavailable', code: 'unavailable' });
  }
});

router.post('/logout', authenticate, async (req, res) => {
  try {
    await revokeSession(req.authSession.id);
    clearSessionCookie(res);
    res.json({ message: 'Signed out' });
  } catch (err) {
    logAccountError('session_revocation', err);
    res.status(503).json({ error: 'Account service is temporarily unavailable', code: 'unavailable' });
  }
});

router.post('/logout-all', authenticate, async (req, res) => {
  try {
    await revokeUserSessions(req.user);
    clearSessionCookie(res);
    res.json({ message: 'Signed out on every device' });
  } catch (err) {
    logAccountError('session_revocation', err);
    res.status(503).json({ error: 'Account service is temporarily unavailable', code: 'unavailable' });
  }
});

router.get('/sessions', authenticate, async (req, res) => {
  try {
    const sessions = await listUserSessions(req.user);
    res.json({ sessions: sessions.map((session) => ({ ...session, current: session.id === req.authSession.id })) });
  } catch (err) {
    logAccountError('session_listing', err);
    res.status(503).json({ error: 'Account service is temporarily unavailable', code: 'unavailable' });
  }
});

router.delete('/sessions/:id', authenticate, async (req, res) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id)) {
    return res.status(404).json({ error: 'Session not found', code: 'not_found' });
  }
  try {
    if (!await revokeUserSession(req.user, req.params.id)) {
      return res.status(404).json({ error: 'Session not found', code: 'not_found' });
    }
    if (req.params.id === req.authSession.id) clearSessionCookie(res);
    res.json({ message: 'Session signed out' });
  } catch (err) {
    logAccountError('session_revocation', err);
    res.status(503).json({ error: 'Account service is temporarily unavailable', code: 'unavailable' });
  }
});

const newSecret = (value, { name, min }) => {
  const secret = text(value, name, { min, max: 1000, trim: false });
  if (Buffer.byteLength(secret, 'utf8') > MAX_SECRET_BYTES) {
    throw Object.assign(new Error(`${name} must be at most ${MAX_SECRET_BYTES} bytes`), { statusCode: 400 });
  }
  return secret;
};

// Changes the signed-in user's PIN (students) or password (staff), then signs
// out every other session so a leaked old secret stops working everywhere.
router.post('/change-credential', authenticate, credentialLimiter, async (req, res) => {
  let stage = 'validate_credential_change';
  try {
    // A learner has no password to change: Google is their only sign-in.
    if (req.user.role === 'learner') {
      return res.status(403).json({ error: 'This account signs in with Google only', code: 'google_only_account' });
    }
    const student = req.user.role === 'student';
    const next = newSecret(req.body?.new_secret, student ? { name: 'PIN', min: 6 } : { name: 'Password', min: 12 });
    const current = typeof req.body?.current_secret === 'string' ? req.body.current_secret : '';

    if (!recentlyVerifiedWithGoogle(req.authSession)) {
      stage = 'current_credential_verification';
      const verified = student
        ? await verifyStudentPin(await findStudentById(req.user.id_student), current)
        : await compareHash(current, String((await findUserCredentialsById(req.user.id))?.password_hash ?? ''));
      if (!verified) {
        return res.status(401).json({ error: 'Current credential is incorrect', code: 'invalid_current_credential' });
      }
    }

    stage = 'credential_update';
    if (student) await updateStudentPin(req.user.id_student, next);
    else await updateUserPassword(req.user.id, next);
    await revokeUserSessions(req.user, { exceptId: req.authSession.id });
    res.json({ message: student ? 'PIN updated' : 'Password updated' });
  } catch (err) {
    if (err.statusCode === 400) return res.status(400).json({ error: err.message, code: 'invalid_request' });
    logAccountError(stage, err);
    res.status(503).json({ error: 'Account service is temporarily unavailable', code: 'unavailable' });
  }
});

module.exports = router;
module.exports.publicUser = publicUser;
