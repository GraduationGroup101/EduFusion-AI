// Never log request bodies, credentials, tokens or PostgreSQL row/detail data.
const logAccountError = (stage, error, requestId) => {
  const schemaError = ['42703', '42P01', 'MIGRATIONS_PENDING'].includes(error.code);
  console.error('Account service failure:', {
    stage,
    ...(requestId ? { requestId } : {}),
    code: error.code || error.name,
    ...(schemaError ? {
      message: error.message,
      action: 'Review the migration plan and schema evidence; use the explicit approved migrator command before serving traffic.',
    } : {}),
    stack: error.stack?.split('\n').filter((line) => /^\s+at /.test(line)).join('\n'),
  });
};

module.exports = { logAccountError };
