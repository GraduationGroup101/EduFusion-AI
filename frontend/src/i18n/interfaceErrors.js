const accessErrors = new Set(['beta_budget_exhausted', 'beta_financially_blocked']);

/** Convert a request failure into a catalog key without rendering server diagnostic text. */
export function interfaceErrorKey(error, fallback) {
  const { code } = error?.response?.data ?? {};
  if (accessErrors.has(code)) return 'errors.budget';
  if (code === 'free_feature_unavailable') return 'freeTier.featureUnavailable';
  const status = error?.response?.status;
  if (status === 401) return 'errors.session';
  if (status === 403) return 'errors.forbidden';
  if (status === 413) return 'errors.tooLarge';
  if (status === 429 || code === 'rate_limited') return 'errors.rate';
  if (status === 503 || code === 'unavailable') return 'errors.unavailable';
  if (!error?.response && error?.code === 'ERR_NETWORK') return 'errors.network';
  return fallback;
}
