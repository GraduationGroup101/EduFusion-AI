const jwt = require('jsonwebtoken');
const { getStudentUserById, getUserById } = require('../db/queries');
const { logAccountError } = require('../lib/accountError');

// Tokens are only ever signed with HS256 here; refuse any other algorithm.
const verifyAccessToken = (token) => jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

// Student tokens carry the session version they were issued at (`tv`); logout
// bumps it, so older tokens stop working. Tokens from before versioning count as 0.
const loadSessionUser = async (claims) => {
  if (!Object.hasOwn(claims, 'id_student')) return getUserById(claims.id);
  const user = await getStudentUserById(claims.id_student);
  if (!user) return null;
  const { token_version: version, ...student } = user;
  return (claims.tv ?? 0) === version ? student : null;
};

const authenticate = async (req, res, next) => {
  let stage = 'token_verification';
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    const hasStudentId = Object.prototype.hasOwnProperty.call(decoded, 'id_student');
    stage = hasStudentId ? 'student_session_lookup' : 'application_session_lookup';
    const user = await loadSessionUser(decoded);

    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'User not found or inactive' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    if (['JsonWebTokenError', 'NotBeforeError'].includes(err.name)) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    logAccountError(stage, err);
    return res.status(503).json({ error: 'Account service is temporarily unavailable' });
  }
};

const requireRole = (roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
};

module.exports = { authenticate, requireRole, verifyAccessToken, loadSessionUser };
