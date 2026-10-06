const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { compareHash, rejectAfterHashDelay, verifyStudentPin } = require('../lib/studentPin');
const { registration, validate, text } = require('../lib/validation');
const {
  findStudentById,
  findUserByUsername,
  listRegisterableCoursePresentations,
  registerStudentWithEnrollment,
  revokeStudentSessions,
} = require('../db/queries');
const { authenticate } = require('../middleware/auth');
const { logAccountError } = require('../lib/accountError');

const router = express.Router();
const EDUPREDICT_BASE = process.env.EDUPREDICT_API_URL || 'https://edupredict-api-6ob5.onrender.com';

const { requestUpstream } = require('../lib/upstream');
const PREDICTION_SEED_TIMEOUT_MS = Number(process.env.PREDICTION_SEED_TIMEOUT_MS || 4000);
const fetchWithTimeout = (url, timeoutMs) => requestUpstream(null, url, {}, { timeoutMs });

// Hosted deployments always get the strict budget, even if NODE_ENV was left
// at the example file's "development".
const strictLimits = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL || process.env.RENDER);
const LOGIN_FAILURE_LIMIT = strictLimits ? 10 : 100;
const loginMessage = { error: 'Too many login attempts, please try again later' };
// Successful sign-ins are not counted, so a class behind one campus address can
// still log in; only failed guesses spend the budget.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: LOGIN_FAILURE_LIMIT, skipSuccessfulRequests: true,
  standardHeaders: true, legacyHeaders: false, message: loginMessage,
});
// Per-account budget: rotating IP addresses cannot keep guessing one student's PIN.
const accountLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: LOGIN_FAILURE_LIMIT, skipSuccessfulRequests: true,
  standardHeaders: true, legacyHeaders: false, message: loginMessage,
  keyGenerator: (req) => `account:${typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase().slice(0, 100) : ''}`,
});

router.post('/login', loginLimiter, accountLoginLimiter, async (req, res) => {
  let stage = 'validate_credentials';
  try {
    const username = text(req.body?.username, 'Username', { max: 100 });
    const password = text(req.body?.password, 'Password', { max: 100000, trim: false });

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const cleanUsername = username.trim();
    stage = 'application_account_lookup';
    const user = await findUserByUsername(cleanUsername);
    if (!user) {
      const numericStudentId = /^\d+$/.test(cleanUsername) && Number.isSafeInteger(Number(cleanUsername)) && Number(cleanUsername) > 0 && Number(cleanUsername) <= 2147483647 ? Number(cleanUsername) : NaN;
      if (!Number.isNaN(numericStudentId)) {
        stage = 'student_account_lookup';
        const student = await findStudentById(numericStudentId);
        stage = 'student_pin_verification';
        if (!student) await rejectAfterHashDelay(password);
        else if (await verifyStudentPin(student, password)) {
          if (!student.is_active) return res.status(401).json({ error: 'Account is deactivated' });
          stage = 'student_token_creation';
          const token = jwt.sign(
            {
              id_student: student.id_student,
              username: String(student.id_student),
              role: 'student',
              tv: student.token_version,
            },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
          );

          return res.json({
            token,
            user: {
              id: student.id_student,
              id_student: student.id_student,
              username: String(student.id_student),
              student_name: student.student_name,
              role: 'student',
            },
            message: 'Login successful',
          });
        }
      } else {
        await rejectAfterHashDelay(password);
      }

      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // The password is checked first so an account's status is only revealed to
    // someone who already knows its credentials.
    stage = 'application_password_verification';
    const isValid = await compareHash(password, String(user.password_hash ?? ''));
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (!user.is_active) {
      return res.status(401).json({ error: 'Account is deactivated' });
    }

    stage = 'application_token_creation';
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: { id: user.id, username: user.username, role: user.role },
      message: 'Login successful',
    });
  } catch (err) {
    logAccountError(stage, err);
    res.status(err.statusCode || 503).json({
      error: err.statusCode === 400 ? err.message : 'Account service is temporarily unavailable',
    });
  }
});

router.get('/registration-courses', async (req, res) => {
  try {
    const courses = await listRegisterableCoursePresentations();
    res.json({ courses });
  } catch (err) {
    logAccountError('registration_courses_lookup', err);
    res.status(500).json({ error: 'Failed to load registration courses' });
  }
});

const registrationLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many registration attempts. Please try again later.' } });
router.post('/register-student', registrationLimiter, validate(registration), async (req, res) => {
  try {
    const registered = await registerStudentWithEnrollment(req.body);

    // The account already exists at this point. Seeding a first prediction is a
    // nice-to-have, so it runs on a short budget: if the prediction service is
    // warm the student lands on a populated dashboard, and if it is still waking
    // up we return immediately and let the request finish warming it in the
    // background instead of holding the signup open.
    const params = new URLSearchParams({
      code_module: registered.code_module,
      code_presentation: registered.code_presentation,
    });
    const predictionUrl = `${EDUPREDICT_BASE}/students/${registered.id_student}/prediction?${params}`;

    const warnings = [];
    try {
      const response = await fetchWithTimeout(predictionUrl, PREDICTION_SEED_TIMEOUT_MS);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        warnings.push(data.detail || data.error || 'Initial prediction could not be generated');
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        warnings.push('The prediction service is starting up — your first prediction will appear shortly.');
        // Keep the warm-up going without blocking the response.
        fetchWithTimeout(predictionUrl, 80000).then((response) => response.body?.cancel?.()).catch(() => {});
      } else {
        warnings.push('Initial prediction could not be generated');
      }
    }

    const token = jwt.sign(
      {
        id_student: registered.id_student,
        username: String(registered.id_student),
        role: 'student',
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      token,
      user: {
        id: registered.id_student,
        id_student: registered.id_student,
        username: String(registered.id_student),
        student_name: req.body.student_name,
        role: 'student',
      },
      warnings,
      message: 'Student registered successfully',
    });
  } catch (err) {
    console.error('Student registration error:', err);
    res.status(err.statusCode || 503).json({ error: err.statusCode ? err.message : 'Registration service is temporarily unavailable' });
  }
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

router.post('/logout', authenticate, async (req, res) => {
  try {
    if (req.user.id_student != null) await revokeStudentSessions(req.user.id_student);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    logAccountError('student_session_revocation', err);
    res.status(503).json({ error: 'Account service is temporarily unavailable' });
  }
});

module.exports = router;
