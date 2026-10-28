/** An HTTP service failure is distinct from a request that got no response. */
export const authErrorKey = (error) => {
  const code = error.response?.data?.code;
  if (['invalid_credentials', 'account_disabled', 'rate_limited'].includes(code)) return `auth.error.${code}`;
  if (!error.response) return 'auth.error.network';
  const status = error.response.status;
  if (status === 401) return 'auth.error.invalid_credentials';
  if (status === 429) return 'auth.error.rate_limited';
  if (status >= 500) return 'auth.error.unavailable';
  return 'auth.error.generic';
};
