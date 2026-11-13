import api from './api';

export const betaService = {
  campaign: () => api.get('/beta/campaign', { skipAuthRedirect: true }),
  apply: (body) => api.post('/beta/applications', body, { skipAuthRedirect: true }),
  me: () => api.get('/beta/me'),
  campaigns: () => api.get('/admin/beta/campaigns'),
  configure: (id, body) => id ? api.patch('/admin/beta/campaigns/' + id, body) : api.post('/admin/beta/campaigns', body),
  applications: (campaignId, offset = 0) => api.get('/admin/beta/applications', { params: { campaign_id: campaignId, offset } }),
  review: (id, action, reason) => api.post('/admin/beta/applications/' + id + '/' + action, { reason }),
  authorizeAccount: (id, reason, previousExpiry) => api.post('/admin/beta/applications/' + id + '/authorize-account',
    { reason, previous_expiry: previousExpiry }),
  enrollAccountTrial: (id, reason) => api.post('/admin/beta/applications/' + id + '/enroll-account-trial', { reason }),
  earlyAccessAccount: () => api.get('/beta/onboarding/account', { skipAuthRedirect: true }),
  earlyAccessLogout: () => api.post('/beta/onboarding/logout', {}, { skipAuthRedirect: true }),
  send: (id) => api.post('/admin/beta/invitations/' + id + '/send'),
};
