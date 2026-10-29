const { pool, query } = require('../src/db');
const cleanup = async () => {
  const history = await query('DELETE FROM edufusion_chat_history WHERE expires_at<=NOW()');
  const commands = await query("DELETE FROM edufusion_clock_commands WHERE created_at<NOW()-INTERVAL '30 days'");
  // Ended sessions are kept for a week so recent sign-outs stay explainable.
  const sessions = await query("DELETE FROM auth_sessions WHERE LEAST(idle_expires_at, absolute_expires_at, COALESCE(revoked_at, 'infinity')) < NOW() - INTERVAL '7 days'");
  const limits = await query('DELETE FROM auth_rate_limits WHERE reset_at <= NOW()');
  await query("DELETE FROM oauth_flows WHERE expires_at < NOW() - INTERVAL '1 day'");
  await query("DELETE FROM email_verifications WHERE expires_at < NOW() - INTERVAL '1 day'");
  console.log(`Removed ${history.rowCount} expired conversations, ${commands.rowCount} expired commands, ${sessions.rowCount} ended sessions and ${limits.rowCount} expired rate-limit counters`);
};
if (require.main === module) cleanup().catch((error) => { console.error(error.message); process.exitCode=1; }).finally(() => pool.end());
module.exports = { cleanup };
