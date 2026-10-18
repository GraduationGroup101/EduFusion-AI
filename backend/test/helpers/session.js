const crypto = require('node:crypto');
const { createSession } = require('../../src/lib/session');

// Starts a real server-side session for the owner ({id_student} or {id}) and
// returns the request headers a same-origin browser page would send with it.
// An owner that does not exist gets an unknown cookie, which the API rejects.
const sessionHeaders = async (owner, options = {}) => {
  const user = owner.id_student != null
    ? { role: 'student', id_student: owner.id_student }
    : { role: 'admin', id: owner.id };
  let cookie;
  const res = { cookie: (name, value) => { cookie = `${name}=${value}`; } };
  const req = { headers: {}, get: () => undefined };
  try {
    await createSession(req, res, user, options);
  } catch (error) {
    if (error.code !== '23503') throw error;
    cookie = `ef_session=${crypto.randomBytes(32).toString('base64url')}`;
  }
  return { Cookie: cookie, 'X-Requested-With': 'test' };
};

const sessionCookie = async (owner) => (await sessionHeaders(owner)).Cookie;

module.exports = { sessionHeaders, sessionCookie };
