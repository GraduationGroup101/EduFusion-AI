import axios from 'axios';
import { reportApiFailure } from './apiDiagnostics';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 90000,
});
// Sign-in lives in an httpOnly session cookie the page cannot read. The API
// accepts cookie-authenticated writes only with this header, which a page on
// another site cannot add without a CORS preflight the API refuses.
api.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest';

/** Routes a signed-out visitor is allowed to sit on without being bounced to /login. */
const PUBLIC_PATHS = ['/', '/login', '/register', '/beta/request', '/beta/activate'];
export const RETURN_TO_KEY = 'edufusion:returnTo';

// The signed-in user is kept in memory only; services that need the id read it here.
let sessionUser = null;
let sessionRevision = 0;
const identityListeners = new Set();
const identity = user => user ? JSON.stringify([user.role,user.id,user.beta_participant_id]) : null;
export const setSessionUser = (user) => {
  const changed = identity(user) !== identity(sessionUser);
  if (changed) sessionRevision++;
  sessionUser = user;
  if (changed) for (const notify of identityListeners) notify();
};
export const getSessionUser = () => sessionUser;
// An in-memory fence, never part of durable operation/request identities.
export const getSessionRevision = () => sessionRevision;
export const subscribeSessionIdentity = notify => { identityListeners.add(notify); return () => identityListeners.delete(notify); };
export const isSessionRevisionCurrent = revision => revision === getSessionRevision();

// Only explicitly fenced requests participate. Legacy requests keep their
// existing authentication behavior. A queued old request cannot dispatch under
// a newer cookie merely because its original account later signs in again.
api.interceptors.request.use(config => {
  if (!isSessionRevisionCurrent(config.sessionRevision)) {
    throw Object.assign(new Error('beta_identity_changed'), {code:'beta_identity_changed',config});
  }
  return config;
}, error => { throw error; }, {synchronous:true,runWhen:config => config.sessionRevision !== undefined});

const removeMatching = (storage, test) => {
  try {
    for (const key of Object.keys(storage)) if (test(key)) storage.removeItem(key);
  } catch { /* Storage can be unavailable; nothing to clear then. */ }
};

// Forgets everything this browser kept for the signed-in user. The legacy
// token/user keys are removed too, so an upgrade leaves no bearer token behind.
export const clearSession = () => {
  setSessionUser(null);
  removeMatching(localStorage, (key) => key === 'token' || key === 'user' || key.startsWith('edufusion_chatbot_session'));
  removeMatching(sessionStorage, (key) => key.startsWith('edufusion-clock:'));
};

export const rememberReturnTo = (path) => {
  try { sessionStorage.setItem(RETURN_TO_KEY, path); } catch { /* Optional convenience. */ }
};

// Where to go after signing in. Only same-app paths are honoured, so a stored
// value can never send the visitor to another site.
export const peekReturnTo = () => {
  try {
    const path = sessionStorage.getItem(RETURN_TO_KEY);
    return path && path.startsWith('/') && !path.startsWith('//') ? path : null;
  } catch { return null; }
};

export const clearReturnTo = () => {
  try { sessionStorage.removeItem(RETURN_TO_KEY); } catch { /* Nothing stored. */ }
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    reportApiFailure(error);
    // `skipAuthRedirect` lets the caller (session bootstrap, the login form)
    // handle a 401 itself rather than triggering a full-page bounce.
    const staleIdentity = error.config?.sessionRevision !== undefined && !isSessionRevisionCurrent(error.config.sessionRevision);
    if (error.response?.status === 401 && !error.config?.skipAuthRedirect && !staleIdentity) {
      clearSession();
      if (!PUBLIC_PATHS.includes(window.location.pathname)) {
        rememberReturnTo(window.location.pathname + window.location.search);
        window.location.replace('/login?expired=1');
      }
    }
    return Promise.reject(error);
  }
);

export const authService = {
  me: () => api.get('/auth/me', { skipAuthRedirect: true, timeout: 10000 }),
  exchangeLegacy: (token) => api.post('/auth/legacy-session', { token }, { skipAuthRedirect: true, timeout: 10000 }),
  login: (username, password, remember) => api.post('/auth/login', { username, password, remember }, { skipAuthRedirect: true }),
  logout: () => api.post('/auth/logout', {}, { skipAuthRedirect: true, timeout: 10000 }),
  logoutAll: () => api.post('/auth/logout-all', {}, { skipAuthRedirect: true }),
  sessions: () => api.get('/auth/sessions'),
  revokeSession: (id) => api.delete(`/auth/sessions/${encodeURIComponent(id)}`),
  changeCredential: (current_secret, new_secret) => api.post('/auth/change-credential', { current_secret, new_secret }),
  registrationCourses: () => api.get('/auth/registration-courses'),
  providers: () => api.get('/auth/providers', { skipAuthRedirect: true, timeout: 15000 }),
  googlePending: () => api.get('/auth/google/pending', { skipAuthRedirect: true }),
  sendSignupCode: (email, lang) => api.post('/auth/signup/email', { email, lang }, { skipAuthRedirect: true }),
  verifySignupCode: (code) => api.post('/auth/signup/verify', { code }, { skipAuthRedirect: true }),
  signupPending: () => api.get('/auth/signup/pending', { skipAuthRedirect: true }),
  registerStudent: (profile) => api.post('/auth/register-student', profile, { skipAuthRedirect: true }),
  completeGoogleSignup: (profile) => api.post('/auth/google/complete-signup', profile, { skipAuthRedirect: true }),
  unlinkGoogle: () => api.delete('/auth/google/link'),
};

// Google sign-in: the API records the attempt (and sets its own httpOnly flow
// cookie), then the browser goes to Google and comes back through the API,
// which sets the session cookie before redirecting into the app.
export const startGoogleSignIn = async (intent, returnTo, token) => {
  const credential = !token ? {} : intent === 'early_access' ? { onboardingToken: token } : { betaToken: token };
  const { data } = await api.post('/auth/google/start', { intent, returnTo, ...credential }, { skipAuthRedirect: true });
  window.location.assign(data.url);
};

// Read-only monthly free-plan summary; a failure only hides the summary.
export const usageService = {
  free: () => api.get('/usage/free', { skipAuthRedirect: true, timeout: 15000 }),
};

export const dashboardService = {
  getStats: () => api.get('/dashboard/stats'),
  getStudentSummary: () => api.get('/dashboard/student-summary'),
  getRecentPredictions: (limit = 10) => api.get(`/dashboard/predictions/recent?limit=${limit}`),
  getRiskDistribution: () => api.get('/dashboard/risk-distribution'),
  getCourseStats: () => api.get('/dashboard/course-stats'),
};

// Chatbot identity is issued only by the same-origin EduFusion Backend.
const chatOptions = { baseURL: '/api' };
export const chatbotService = {
  health: ({ signal } = {}) => api.get('/chatbot/health', { ...chatOptions, timeout: 12000, signal }),
  sendMessage: (question, session_id, mode = 'general', document_ids = [], { signal } = {}) =>
    api.post('/chatbot/chat', { question, session_id, mode, document_ids }, { ...chatOptions, signal }),
  getHistory: (id) => api.get(`/chatbot/history/${encodeURIComponent(id)}`, chatOptions),
  clearHistory: (id) => api.delete(`/chatbot/history/${encodeURIComponent(id)}`, chatOptions),
  documents: () => api.get('/chatbot/documents', chatOptions),
  upload: (file) => api.post('/chatbot/documents', file, { ...chatOptions, params: { filename: file.name }, headers: { 'Content-Type': 'application/octet-stream' } }),
  deleteDocument: (id) => api.delete(`/chatbot/documents/${encodeURIComponent(id)}`, chatOptions),
  importLecture: (id) => api.post(`/chatbot/documents/from-lecture/${encodeURIComponent(id)}`, {}, chatOptions),
  sharedDocuments: () => api.get('/chatbot/shared/documents', chatOptions),
  sharedDocument: (id) => api.get(`/chatbot/shared/documents/${encodeURIComponent(id)}`, chatOptions),
  sharedOriginal: (id) => api.get(`/chatbot/shared/documents/${encodeURIComponent(id)}/content`, { ...chatOptions, responseType: 'blob' }),
  uploadShared: (file, id) => api[id ? 'put' : 'post'](`/chatbot/shared/documents${id ? `/${encodeURIComponent(id)}` : ''}`, file,
    { ...chatOptions, timeout: 90000, params: { filename: file.name }, headers: { 'Content-Type': 'application/octet-stream' } }),
  renameShared: (id, title) => api.patch(`/chatbot/shared/documents/${encodeURIComponent(id)}`, { title }, chatOptions),
  deleteShared: (id) => api.delete(`/chatbot/shared/documents/${encodeURIComponent(id)}`, chatOptions),
};

export const questionGeneratorService = {
  health: () => api.get('/question-generator/health', { timeout: 65000 }),
  generate: ({ file, num_mcq, num_tf, num_essay, difficulty, language }) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('num_mcq', String(num_mcq));
    formData.append('num_tf', String(num_tf));
    formData.append('num_essay', String(num_essay));
    if (difficulty) formData.append('difficulty', difficulty);
    if (language && language !== 'auto') formData.append('language', language);
    return api.post('/question-generator/generate', formData, { timeout: 180000 });
  },
};

// Visual study notes (LectureScribe): the slides the lecturer explained on, his explanation written out, and a PDF.
export const lectureVisualService = {
  status: (options = {}) => api.get('/lecture-scribe/visual/status', { timeout: 20000, ...options }),
  list: (options = {}) => api.get('/lecture-scribe/visual/requests', options),
  create: ({ youtube_url, language = 'auto' }) => api.post('/lecture-scribe/visual/requests', { youtube_url, language }),
  cancel: (id) => api.post(`/lecture-scribe/visual/requests/${encodeURIComponent(id)}/cancel`),
  retry: (id) => api.post(`/lecture-scribe/visual/requests/${encodeURIComponent(id)}/retry`),
  open: (videoId) => api.post('/lecture-scribe/visual/open', { video_id: videoId }),
  job: (jobId, options = {}) => api.get(`/lecture-scribe/visual/visual-notes/jobs/${encodeURIComponent(jobId)}`, options),
  // The reader runs on this origin (the session cookie signs its requests), in its own tab.
  readerUrl: (jobId) => `${api.defaults.baseURL}/lecture-scribe/visual/reader?job=${encodeURIComponent(jobId)}&embed=1`,
};

export const lectureScribeService = {
  // Bounded wait: the page retries on its own while a sleeping service wakes up.
  health: (options = {}) => api.get('/lecture-scribe/health', { timeout: 30000, ...options }),
  // `language` is always sent, including 'auto', so the server never guesses it.
  createJob: ({ youtube_url, clean, language = 'auto' }) =>
    api.post('/lecture-scribe/jobs', {
      youtube_url,
      clean,
      skip_audio_cache: false,
      use_cached_outputs: true,
      language: language || 'auto',
    }),
  listJobs: (options = {}) => api.get('/lecture-scribe/jobs', options),
  getJob: (jobId, options = {}) => api.get(`/lecture-scribe/jobs/${encodeURIComponent(jobId)}`, options),
  // Text on success; an error body is still JSON text, which the page parses for its message.
  getTranscript: (jobId, kind = 'cleaned', options = {}) =>
    api.get(`/lecture-scribe/jobs/${encodeURIComponent(jobId)}/transcript`, {
      ...options,
      params: { kind },
      responseType: 'text',
    }),
  // Admin only: every student save, newest first, with who saved it.
  adminSaves: ({ q = '', limit = 20, offset = 0 } = {}, options = {}) =>
    api.get('/lecture-scribe/admin/saves', { ...options, params: { ...(q ? { q } : {}), limit, offset } }),
};

// Keep the key after an uncertain result so a manual retry cannot tick twice.
const clockCommand = async (url, body) => {
  const key = `edufusion-clock:${getSessionUser()?.id}:${url}:${JSON.stringify(body)}`;
  const requestKey = sessionStorage.getItem(key) || crypto.randomUUID();
  sessionStorage.setItem(key, requestKey);
  try {
    const result = await api.post(url, body, { headers: { 'Idempotency-Key': requestKey } });
    sessionStorage.removeItem(key);
    return result;
  } catch (error) {
    if (error.response?.status >= 400 && error.response?.status < 500) sessionStorage.removeItem(key);
    throw error;
  }
};

export const adminService = {
  getAtRiskStudents: (params = {}) => api.get('/admin/students/at-risk', { params }),
  getStudentPrediction: (idStudent, params = {}) => api.get(`/admin/students/${idStudent}/prediction`, { params }),
  getRiskCounts: () => api.get('/admin/predictions/risk-counts'),
  runDemoPredictions: (limit = 150) => api.post(`/admin/predictions/run-demo?limit=${limit}`),
  getClocks: () => api.get('/admin/clock'),
  tickAllClocks: (days = 1) => clockCommand('/admin/clock/tick-all', { days }),
  resetAllClocks: (day = 60) => clockCommand('/admin/clock/reset-all', { day }),
  tickClock: ({ code_module, code_presentation, days = 1 }) =>
    clockCommand('/admin/clock/tick', { code_module, code_presentation, days }),
  resetClock: ({ code_module, code_presentation, day = 60 }) =>
    clockCommand('/admin/clock/reset', { code_module, code_presentation, day }),
};

export const studentService = {
  getPredictionData: (options = {}) => api.get('/student/prediction-data', options),
  saveScenario: (enrollmentId, data) => api.put(`/student/scenarios/${enrollmentId}`, data),
  getScenario: (enrollmentId, options = {}) => api.get(`/student/scenarios/${enrollmentId}`, options),
  getScenarioPrediction: (enrollmentId, options = {}) => api.get(`/student/scenarios/${enrollmentId}/prediction`, options),
  deleteScenario: (enrollmentId) => api.delete(`/student/scenarios/${enrollmentId}`),
  setScenarioPlan: (enrollmentId, adopted) => api.patch(`/student/scenarios/${enrollmentId}/plan`, { adopted }),
  getPrediction: (params = {}, options = {}) => ['1','true'].includes(String(params.force))
    ? api.post('/student/prediction', {}, { ...options, params })
    : api.get('/student/prediction', { ...options, params }),
};

export default api;
