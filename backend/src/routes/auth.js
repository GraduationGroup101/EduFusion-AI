const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { verifyStudentPin } = require('../lib/studentPin');
const { text } = require('../lib/validation');
const {
  findStudentById,
  findUserByUsername,
} = require('../db/queries');
const { authenticate } = require('../middleware/auth');
const { logAccountError } = require('../lib/accountError');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 10 : 100,
  message: { error: 'Too many login attempts, please try again later' },
});

router.post('/login', loginLimiter, async (req, res) => {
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
        if (student && await verifyStudentPin(student, password)) {
          stage = 'student_token_creation';
          const token = jwt.sign(
            {
              id_student: student.id_student,
              username: String(student.id_student),
              role: 'student',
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
      }

      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (!user.is_active) {
      return res.status(401).json({ error: 'Account is deactivated' });
    }

    stage = 'application_password_verification';
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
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

// Personal identity/onboarding is a later phase. This old public boundary
// must not create or claim institutional student/enrollment source records.
router.get('/registration-courses', (_req,res) => res.json({courses:[],registration_enabled:false}));
router.post('/register-student', (_req,res) => res.status(403).json({
  error:'Public student registration is unavailable. Use your existing account or contact your institution.'
}));

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

router.post('/logout', authenticate, (req, res) => {
  res.json({ message: 'Logged out successfully' });
});

module.exports = router;
