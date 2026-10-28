const crypto = require('node:crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { query, readQuery } = require('../db');
const { getStudentUserById, registerStudentWithEnrollment } = require('../db/queries');
const { findIdentity, linkIdentity } = require('../db/identities');
const { logAccountError } = require('../lib/accountError');
const { PostgresRateLimitStore } = require('../lib/rateLimitStore');
const { cookieOptions, cookieSecure, createSession } = require('../lib/session');
const { mailAvailable, sendAlreadyRegistered, sendVerificationCode } = require('../lib/mailer');

const router = express.Router();

const MINUTE = 60 * 1000;
// Time to type the emailed code, then to complete the academic profile.
const CODE_TTL_MS = 10 * MINUTE;
const PROFILE_TTL_MS = 30 * MINUTE;
const RESEND_AFTER_MS = MINUTE;
const MAX_ATTEMPTS = 5;
const EMAIL_PATTERN = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

// Student-ID sign-up is open only when enabled and email can be delivered:
// every new account must prove it owns an address first.
const pinSignupEnabled = () => process.env.PIN_SIGNUP_ENABLED === 'true' && mailAvailable();

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const codeHash = (idHash, code) => sha256(`${idHash}:${code}`);
const randomToken = () => crypto.randomBytes(32).toString('base64url');
const randomCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

const cookieName = () => (cookieSecure() ? '__Host-ef_signup' : 'ef_signup');
const readFlowId = (req) => {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name === cookieName()) {
      const id = value.join('=');
      return /^[A-Za-z0-9_-]{43}$/.test(id) ? id : null;
    }
  }
  return null;
};
const clearFlowCookie = (res) => res.clearCookie(cookieName(), cookieOptions());

const relaxedLimits = ['development', 'test'].includes(process.env.NODE_ENV);
const limiter = (prefix, limit, options = {}) => rateLimit({
  windowMs: 15 * MINUTE,
  limit: relaxedLimits ? 100 : limit,
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true,
  store: new PostgresRateLimitStore(prefix),
  message: { error: 'Too many attempts. Please wait a few minutes and try again.', code: 'rate_limited' },
  ...options,
});
const sendIpLimiter = limiter('signup-email-ip', 10);
const sendAddressLimiter = limiter('signup-email-address', 3, {
  keyGenerator: (req) => (typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : ''),
});
const verifyLimiter = limiter('signup-verify', 30, { skipSuccessfulRequests: true });
const registerLimiter = limiter('pin-signup', 10);

const closed = (res) => res.status(403).json({
  error: 'Public student registration is unavailable. Use your existing account or contact your institution.',
  code: 'registration_closed',
});

// None of these routes has a session yet, so the cookie-only CSRF guard does
// not cover them: require the same-origin header so a cross-site page cannot
// send codes or sign a visitor in to a forged account.
const guard = (req, res, next) => {
  if (!pinSignupEnabled()) return closed(res);
  if (!req.get('x-requested-with')) {
    return res.status(403).json({ error: 'Request blocked by cross-site protection', code: 'csrf_rejected' });
  }
  next();
};

const unavailable = (res, stage, err) => {
  logAccountError(stage, err);
  res.status(503).json({ error: 'Registration service is temporarily unavailable', code: 'unavailable' });
};

// Sends a one-time code to the address. The answer is the same whether or not
// the address is already registered (that owner gets a notice instead), so the
// endpoint cannot be used to discover who has an account.
router.post('/signup/email', guard, sendIpLimiter, sendAddressLimiter, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const lang = req.body?.lang === 'ar' ? 'ar' : 'en';
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address', code: 'invalid_email' });
  }
  try {
    const recent = await readQuery(
      `SELECT 1 FROM email_verifications WHERE email = $1 AND created_at > NOW() - ($2 * INTERVAL '1 millisecond')`,
      [email, RESEND_AFTER_MS]
    );
    if (recent.rowCount) {
      return res.status(429).json({ error: 'Wait a minute before requesting another code', code: 'resend_too_soon', retry_after_s: 60 });
    }
    const flowId = randomToken();
    const idHash = sha256(flowId);
    const code = randomCode();
    const taken = await findIdentity('email', email);
    // A placeholder code nobody receives keeps both cases identical in the DB.
    await query(
      `INSERT INTO email_verifications (id_hash, email, code_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + ($4 * INTERVAL '1 millisecond'))`,
      [idHash, email, codeHash(idHash, taken ? randomToken() : code), CODE_TTL_MS]
    );
    if (taken) await sendAlreadyRegistered(email, lang);
    else await sendVerificationCode(email, code, lang);
    res.cookie(cookieName(), flowId, cookieOptions(PROFILE_TTL_MS));
    res.json({ sent: true, email, resend_after_s: RESEND_AFTER_MS / 1000, expires_in_s: CODE_TTL_MS / 1000 });
  } catch (err) {
    unavailable(res, 'signup_email_send', err);
  }
});

router.post('/signup/verify', guard, verifyLimiter, async (req, res) => {
  const flowId = readFlowId(req);
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!flowId) return res.status(410).json({ error: 'The code expired. Request a new one.', code: 'code_expired' });
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the 6-digit code', code: 'invalid_code' });
  try {
    const idHash = sha256(flowId);
    // Count the attempt before comparing, so parallel guesses share one budget.
    const counted = await query(
      `UPDATE email_verifications SET attempts = attempts + 1
        WHERE id_hash = $1 AND verified_at IS NULL AND consumed_at IS NULL AND expires_at > NOW() AND attempts < $2
        RETURNING email, code_hash, attempts`,
      [idHash, MAX_ATTEMPTS]
    );
    const row = counted.rows[0];
    if (!row) return res.status(410).json({ error: 'The code expired. Request a new one.', code: 'code_expired' });
    const expected = Buffer.from(row.code_hash);
    const actual = Buffer.from(codeHash(idHash, code));
    if (!crypto.timingSafeEqual(expected, actual)) {
      return res.status(400).json({
        error: 'That code is not correct', code: 'wrong_code', attempts_left: Math.max(0, MAX_ATTEMPTS - row.attempts),
      });
    }
    await query(
      `UPDATE email_verifications SET verified_at = NOW(), expires_at = NOW() + ($2 * INTERVAL '1 millisecond') WHERE id_hash = $1`,
      [idHash, PROFILE_TTL_MS]
    );
    res.json({ verified: true, email: row.email });
  } catch (err) {
    unavailable(res, 'signup_email_verify', err);
  }
});

const verifiedFlow = async (req) => {
  const flowId = readFlowId(req);
  if (!flowId) return null;
  const result = await readQuery(
    `SELECT email FROM email_verifications
      WHERE id_hash = $1 AND verified_at IS NOT NULL AND consumed_at IS NULL AND expires_at > NOW()`,
    [sha256(flowId)]
  );
  return result.rows[0] ? { idHash: sha256(flowId), email: result.rows[0].email } : null;
};

router.get('/signup/pending', async (req, res) => {
  try {
    const flow = pinSignupEnabled() ? await verifiedFlow(req) : null;
    if (!flow) return res.status(404).json({ error: 'No verified email', code: 'email_unverified' });
    res.json({ email: flow.email });
  } catch (err) {
    unavailable(res, 'signup_email_pending', err);
  }
});

// Creates the student account for the verified email, in one transaction with
// consuming the verification and linking the email as a sign-in identity.
router.post('/register-student', guard, registerLimiter, async (req, res) => {
  let stage = 'pin_signup_email_check';
  try {
    const flow = await verifiedFlow(req);
    if (!flow) return res.status(403).json({ error: 'Verify your email address first', code: 'email_unverified' });

    stage = 'pin_signup_registration';
    const registered = await registerStudentWithEnrollment({ ...req.body, email: flow.email }, {
      afterInsert: async (client, created) => {
        const consumed = await client.query(
          `UPDATE email_verifications SET consumed_at = NOW()
            WHERE id_hash = $1 AND verified_at IS NOT NULL AND consumed_at IS NULL AND expires_at > NOW()`,
          [flow.idHash]
        );
        if (!consumed.rowCount) throw Object.assign(new Error('Verify your email address again'), { statusCode: 410, code: 'code_expired' });
        const linked = await linkIdentity({ role: 'student', id_student: created.id_student },
          { provider: 'email', subject: flow.email, email: flow.email }, client);
        if (!linked) throw Object.assign(new Error('This email already belongs to an account'), { statusCode: 409, code: 'email_taken' });
      },
    });

    stage = 'pin_signup_session_creation';
    const student = await getStudentUserById(registered.id_student);
    await createSession(req, res, student);
    clearFlowCookie(res);
    res.status(201).json({
      user: {
        id: student.id_student,
        id_student: student.id_student,
        username: String(student.id_student),
        student_name: student.student_name,
        role: 'student',
      },
    });
  } catch (err) {
    if (err.statusCode && err.statusCode < 500) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code || 'invalid_request' });
    }
    unavailable(res, stage, err);
  }
});

module.exports = router;
module.exports.pinSignupEnabled = pinSignupEnabled;
