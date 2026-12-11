const crypto = require('node:crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { query, readQuery } = require('../db');
const { getStudentUserById, getUserById, registerLearner } = require('../db/queries');
const { findIdentity, linkIdentity, touchIdentity, unlinkIdentity } = require('../db/identities');
const { logAccountError } = require('../lib/accountError');
const { PostgresRateLimitStore } = require('../lib/rateLimitStore');
const { authenticate } = require('../middleware/auth');
const { cookieOptions, cookieSecure, createSession, resolveSession } = require('../lib/session');
const {
  GoogleSignInError,
  authorizationUrl,
  googleConfig,
  randomToken,
  sha256,
  verifyAuthorizationCode,
} = require('../lib/googleOAuth');

const router = express.Router();
const betaInvitations = require('../beta/invitations');
const earlyAccess = require('../beta/earlyAccess');
const earlyAccessTrial = require('../beta/earlyAccessTrial');
const freeTier = require('../freeTier');

const MINUTE = 60 * 1000;
// Time to choose a Google account, then to fill in the learner profile.
const START_TTL_MS = 10 * MINUTE;
const SIGNUP_TTL_MS = 30 * MINUTE;
const INTENTS = new Set(['login', 'signup', 'link', 'early_access']);
const FAILURE_PAGE = { login: '/login', signup: '/register', link: '/dashboard/account', early_access: '/beta/onboard' };

const flowCookieName = () => (cookieSecure() ? '__Host-ef_oauth' : 'ef_oauth');
const readFlowId = (req) => {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name === flowCookieName()) {
      const id = value.join('=');
      return /^[A-Za-z0-9_-]{43}$/.test(id) ? id : null;
    }
  }
  return null;
};
const clearFlowCookie = (res) => res.clearCookie(flowCookieName(), cookieOptions());

const relaxedLimits = ['development', 'test'].includes(process.env.NODE_ENV);
const limiter = (prefix, limit) => rateLimit({
  windowMs: 15 * MINUTE,
  limit: relaxedLimits ? 100 : limit,
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true,
  store: new PostgresRateLimitStore(prefix),
  message: { error: 'Too many attempts. Please wait a few minutes and try again.', code: 'rate_limited' },
});
const startLimiter = limiter('google-start', 30);
const signupLimiter = [limiter('google-signup', 10), rateLimit({
  windowMs: 24 * 60 * MINUTE,
  limit: relaxedLimits ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true,
  store: new PostgresRateLimitStore('google-signup-daily'),
  message: { error: 'Too many new accounts from this network today. Please try again tomorrow.', code: 'rate_limited' },
})];

// Only same-app paths are honoured as a destination after sign-in.
const safeReturnTo = (value) => (typeof value === 'string' && /^\/(?!\/)/.test(value) && !value.startsWith('/api')
  && value.length <= 500 && !/[\\\s]/.test(value) ? value : null);

// These endpoints can run without a session cookie, so the global cookie-only
// CSRF guard does not cover them; require the same-origin header here.
const requireAjax = (req, res, next) => (req.get('x-requested-with')
  ? next()
  : res.status(403).json({ error: 'Request blocked by cross-site protection', code: 'csrf_rejected' }));

const requireGoogle = (req, res, next) => (googleConfig().enabled
  ? next()
  : res.status(404).json({ error: 'Google sign-in is not configured', code: 'google_unavailable' }));

const loadOwner = (identity) => (identity.student_id != null
  ? getStudentUserById(identity.student_id)
  : getUserById(identity.app_user_id));

const redirectWithError = (res, intent, code) => {
  const page = FAILURE_PAGE[intent] || '/login';
  res.redirect(303, `${page}?google_error=${encodeURIComponent(code)}`);
};

// Starts a Google sign-in. Called from the page (not a plain link) so the
// same-origin header proves our page asked for it, then the page navigates to
// the returned URL.
router.post('/start', requireGoogle, requireAjax, startLimiter, async (req, res) => {
  try {
    const intent = req.body?.intent;
    if (!INTENTS.has(intent)) return res.status(400).json({ error: 'Unknown sign-in intent', code: 'invalid_request' });
    const onboardingHash = intent === 'early_access' ? await earlyAccess.grantByToken(req.body.onboardingToken) : null;
    const betaInvitationId = intent === 'signup' && req.body?.betaToken
      ? await betaInvitations.invitationByToken(req.body.betaToken) : null;
    if (intent === 'signup' && !betaInvitationId && await betaInvitations.invitationRequired()) {
      return res.status(403).json({ code: 'beta_invitation_required', error: 'Request beta access first' });
    }
    if (intent === 'signup' && !betaInvitationId && !googleConfig().signupEnabled) {
      return res.status(403).json({ error: 'Sign-up with Google is unavailable', code: 'signup_disabled' });
    }
    let actor = null;
    if (intent === 'link') {
      actor = (await resolveSession(req, res))?.user;
      if (!actor) return res.status(401).json({ error: 'Not signed in', code: 'unauthenticated' });
    }
    const flowId = randomToken();
    const state = randomToken();
    const nonce = randomToken();
    const codeVerifier = randomToken();
    await query(
      `INSERT INTO oauth_flows (id_hash, state_hash, intent, code_verifier, nonce, actor_student_id, actor_app_user_id, return_to, expires_at, beta_invitation_id, onboarding_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW() + ($9 * INTERVAL '1 millisecond'), $10, $11)`,
      [sha256(flowId), sha256(state), onboardingHash ? 'login' : intent, codeVerifier, nonce,
        actor?.role === 'student' ? actor.id_student : null,
        actor && actor.role !== 'student' ? actor.id : null,
        onboardingHash ? null : safeReturnTo(req.body?.returnTo), START_TTL_MS, betaInvitationId, onboardingHash]
    );
    res.cookie(flowCookieName(), flowId, cookieOptions(SIGNUP_TTL_MS));
    res.json({ url: authorizationUrl({ state, nonce, codeVerifier }) });
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ code: err.code, error: 'Account setup could not continue' });
    logAccountError('google_start', err);
    res.status(503).json({ error: 'Google sign-in is temporarily unavailable', code: 'google_unavailable' });
  }
});

const finishEarlyAccessSignIn = async (req, res, owner, profile) => {
  await earlyAccess.ownerForLogin(owner, profile.email);
  if (await earlyAccessTrial.participantFor(owner.id) || await earlyAccessTrial.enrollVerified(owner.id, profile)) {
    await createSession(req, res, owner, { authMethod: 'google', scope: 'early_access_trial' });
    return res.redirect(303, '/dashboard');
  }
  await createSession(req, res, owner, { authMethod: 'google', scope: 'early_access' });
  return res.redirect(303, '/beta/account');
};

// Monthly free tier: classify a public learner as soon as its verified Google
// identity exists. Best effort here: the authentication gate classifies again
// on every request and fails closed, so a missed call never leaves an account
// on legacy paid behaviour.
const classifyFreeTier = async (user) => {
  if (user?.role !== 'learner' || user.early_access_only) return;
  try { await freeTier.classify(user); }
  catch (error) { logAccountError('free_tier_classification', error.cause || error); }
};

const finishSignIn = async (req, res, identity, profile, flow) => {
  const owner = await loadOwner(identity);
  if (owner?.early_access_only && flow.intent === 'login') return finishEarlyAccessSignIn(req, res, owner, profile);
  if (!owner?.is_active) return redirectWithError(res, flow.intent, 'account_disabled');
  await classifyFreeTier(owner);
  await createSession(req, res, owner, { authMethod: 'google' });
  await touchIdentity(identity.id, profile.email);
  res.redirect(303, flow.return_to || '/dashboard');
};

router.get('/callback', requireGoogle, async (req, res) => {
  const flowId = readFlowId(req);
  let intent = 'login';
  try {
    if (!flowId) return redirectWithError(res, intent, 'flow_expired');
    // Claim the flow once: a replayed or parallel callback finds no row.
    const claimed = await query(
      `UPDATE oauth_flows SET stage = 'done'
        WHERE id_hash = $1 AND stage = 'started' AND expires_at > NOW()
        RETURNING intent, state_hash, code_verifier, nonce, actor_student_id, actor_app_user_id, return_to, beta_invitation_id, onboarding_hash`,
      [sha256(flowId)]
    );
    const flow = claimed.rows[0];
    if (!flow) { clearFlowCookie(res); return redirectWithError(res, intent, 'flow_expired'); }
    intent = flow.onboarding_hash ? 'early_access' : flow.intent;
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const stateMatches = crypto.timingSafeEqual(Buffer.from(sha256(state)), Buffer.from(flow.state_hash));
    if (!stateMatches) { clearFlowCookie(res); return redirectWithError(res, intent, 'flow_expired'); }
    // The user closed or declined Google's consent screen: just go back.
    if (req.query.error || typeof req.query.code !== 'string') {
      clearFlowCookie(res);
      return res.redirect(303, FAILURE_PAGE[intent]);
    }

    const profile = await verifyAuthorizationCode({ code: req.query.code, codeVerifier: flow.code_verifier, nonce: flow.nonce });
    if (intent === 'early_access') {
      const id = await earlyAccess.activate(flow.onboarding_hash, profile, sha256(flowId));
      clearFlowCookie(res);
      return await finishEarlyAccessSignIn(req, res, await getUserById(id), profile);
    }
    const identity = await findIdentity('google', profile.subject);

    if (intent === 'link') {
      clearFlowCookie(res);
      const actor = flow.actor_student_id != null
        ? await getStudentUserById(flow.actor_student_id)
        : await getUserById(flow.actor_app_user_id);
      // The account that started linking must still be the one signed in here.
      const current = (await resolveSession(req, res))?.user;
      const sameAccount = actor && current && actor.role === current.role && actor.id === current.id;
      if (!sameAccount) return redirectWithError(res, intent, 'flow_expired');
      const ownsIdentity = identity && (actor.role === 'student'
        ? identity.student_id === actor.id_student
        : identity.app_user_id === actor.id);
      if (identity && !ownsIdentity) return redirectWithError(res, intent, 'google_already_linked');
      if (!identity && !await linkIdentity(actor, { provider: 'google', ...profile })) {
        return redirectWithError(res, intent, 'google_already_linked');
      }
      return res.redirect(303, '/dashboard/account?linked=google');
    }

    if (identity) {
      clearFlowCookie(res);
      return await finishSignIn(req, res, identity, profile, flow);
    }
    if (flow.beta_invitation_id) {
      const learnerId = await betaInvitations.activate(flow.beta_invitation_id, profile, sha256(flowId));
      const learner = await getUserById(learnerId);
      await createSession(req, res, learner, { authMethod: 'google' });
      clearFlowCookie(res);
      return res.redirect(303, '/dashboard/beta');
    }
    if (intent === 'login') { clearFlowCookie(res); return redirectWithError(res, intent, 'google_not_linked'); }
    if (await betaInvitations.invitationRequired()) {
      clearFlowCookie(res);
      return res.redirect(303, '/beta/request');
    }
    if (!googleConfig().signupEnabled) { clearFlowCookie(res); return redirectWithError(res, intent, 'signup_disabled'); }

    // New student: keep the verified Google identity until the profile is completed.
    await query(
      `UPDATE oauth_flows SET stage = 'pending_signup', pending_profile = $2, expires_at = NOW() + ($3 * INTERVAL '1 millisecond')
        WHERE id_hash = $1`,
      [sha256(flowId), JSON.stringify(profile), SIGNUP_TTL_MS]
    );
    res.redirect(303, '/auth/google/complete');
  } catch (err) {
    clearFlowCookie(res);
    if (err.code?.startsWith('ea_') || (intent === 'early_access' && err.statusCode)) {
      return redirectWithError(res, 'early_access', err.code);
    }
    if (err.code?.startsWith('beta_')) return res.redirect(303, '/beta/activate?error=' + encodeURIComponent(err.code));
    if (err instanceof GoogleSignInError) {
      if (err.code === 'google_unavailable') logAccountError('google_callback', err.cause || err);
      return redirectWithError(res, intent, err.code);
    }
    logAccountError('google_callback', err);
    redirectWithError(res, intent, 'google_unavailable');
  }
});

const pendingSignup = async (req) => {
  const flowId = readFlowId(req);
  if (!flowId) return null;
  const result = await readQuery(
    "SELECT pending_profile FROM oauth_flows WHERE id_hash = $1 AND stage = 'pending_signup' AND expires_at > NOW()",
    [sha256(flowId)]
  );
  const profile = result.rows[0]?.pending_profile;
  return profile ? { flowId, profile: typeof profile === 'string' ? JSON.parse(profile) : profile } : null;
};

router.get('/pending', requireGoogle, async (req, res) => {
  try {
    const pending = await pendingSignup(req);
    if (!pending) return res.status(404).json({ error: 'No sign-up in progress', code: 'flow_expired' });
    res.json({ email: pending.profile.email, name: pending.profile.name });
  } catch (err) {
    logAccountError('google_pending', err);
    res.status(503).json({ error: 'Account service is temporarily unavailable', code: 'unavailable' });
  }
});

router.post('/complete-signup', requireGoogle, requireAjax, signupLimiter, async (req, res) => {
  let stage = 'google_pending_lookup';
  try {
    if (await betaInvitations.invitationRequired()) {
      return res.status(403).json({ code: 'beta_invitation_required', error: 'Request beta access first' });
    }
    if (!googleConfig().signupEnabled) return res.status(403).json({ error: 'Sign-up with Google is unavailable', code: 'signup_disabled' });
    const pending = await pendingSignup(req);
    if (!pending) return res.status(410).json({ error: 'The Google sign-up expired. Please start again.', code: 'flow_expired' });
    const { profile, flowId } = pending;

    // New Google accounts are public learners: an application account with a
    // learning profile, never a student, an enrollment or academic records.
    stage = 'google_learner_registration';
    const learnerId = await registerLearner(req.body, profile.email, {
      afterInsert: async (client, id) => {
        // Consume the pending sign-up in the same transaction as the account.
        const claimed = await client.query(
          "UPDATE oauth_flows SET stage = 'done' WHERE id_hash = $1 AND stage = 'pending_signup' AND expires_at > NOW() RETURNING id_hash",
          [sha256(flowId)]
        );
        if (!claimed.rowCount) throw Object.assign(new Error('flow_expired'), { statusCode: 410, code: 'flow_expired' });
        const linked = await linkIdentity({ role: 'learner', id }, { provider: 'google', ...profile }, client);
        if (!linked) throw Object.assign(new Error('google_already_linked'), { statusCode: 409, code: 'google_already_linked' });
      },
    });

    stage = 'google_session_creation';
    const learner = await getUserById(learnerId);
    // After the account and its verified identity are committed together.
    await classifyFreeTier(learner);
    await createSession(req, res, learner, { authMethod: 'google' });
    clearFlowCookie(res);
    res.status(201).json({
      user: { id: learner.id, username: learner.username, display_name: learner.display_name, role: 'learner' },
    });
  } catch (err) {
    if (err.statusCode && err.statusCode < 500) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code || 'invalid_request' });
    }
    logAccountError(stage, err);
    res.status(503).json({ error: 'Registration service is temporarily unavailable', code: 'unavailable' });
  }
});

router.delete('/link', authenticate, async (req, res) => {
  try {
    // Google is a learner's only way to sign in; unlinking would lock them out.
    if (req.user.role === 'learner') {
      return res.status(403).json({ error: 'This account signs in with Google only', code: 'google_only_account' });
    }
    if (!await unlinkIdentity(req.user, 'google')) return res.status(404).json({ error: 'Google is not linked', code: 'not_found' });
    res.json({ message: 'Google unlinked' });
  } catch (err) {
    logAccountError('google_unlink', err);
    res.status(503).json({ error: 'Account service is temporarily unavailable', code: 'unavailable' });
  }
});

module.exports = router;
