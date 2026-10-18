const { query } = require('../db');

// express-rate-limit store backed by PostgreSQL, so every backend instance
// shares the same counters. Each limiter needs its own prefix.
class PostgresRateLimitStore {
  constructor(prefix) {
    this.prefix = `${prefix}:`;
    this.localKeys = false;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  async get(key) {
    const result = await query('SELECT hits, reset_at FROM auth_rate_limits WHERE key = $1 AND reset_at > NOW()', [this.prefix + key]);
    const row = result.rows[0];
    return row ? { totalHits: row.hits, resetTime: new Date(row.reset_at) } : undefined;
  }

  async increment(key) {
    const result = await query(
      `INSERT INTO auth_rate_limits (key, hits, reset_at) VALUES ($1, 1, NOW() + ($2 * INTERVAL '1 millisecond'))
       ON CONFLICT (key) DO UPDATE SET
         hits = CASE WHEN auth_rate_limits.reset_at <= NOW() THEN 1 ELSE auth_rate_limits.hits + 1 END,
         reset_at = CASE WHEN auth_rate_limits.reset_at <= NOW() THEN EXCLUDED.reset_at ELSE auth_rate_limits.reset_at END
       RETURNING hits, reset_at`,
      [this.prefix + key, this.windowMs]
    );
    return { totalHits: result.rows[0].hits, resetTime: new Date(result.rows[0].reset_at) };
  }

  async decrement(key) {
    await query('UPDATE auth_rate_limits SET hits = GREATEST(hits - 1, 0) WHERE key = $1', [this.prefix + key]);
  }

  async resetKey(key) {
    await query('DELETE FROM auth_rate_limits WHERE key = $1', [this.prefix + key]);
  }
}

module.exports = { PostgresRateLimitStore };
