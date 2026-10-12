const integer = (env, name, fallback, min, max) => {
  const value = env[name];
  if (value === undefined || value === '') return fallback;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < min || Number(value) > max) throw new Error('Invalid ' + name);
  return Number(value);
};
const databaseConfig = (env = process.env) => ({
  max: integer(env, 'DB_POOL_MAX', 10, 1, 50),
  connectionTimeoutMillis: integer(env, 'DB_CONNECT_TIMEOUT_MS', 30000, 100, 120000),
  idleTimeoutMillis: integer(env, 'DB_IDLE_TIMEOUT_MS', 30000, 100, 120000),
  queryRetries: integer(env, 'DB_QUERY_RETRIES', 2, 0, 5),
});
module.exports = { integer, databaseConfig };
