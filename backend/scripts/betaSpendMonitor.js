require('dotenv').config();
const database = require('../src/beta/operator/database');
async function main() {
  if (process.env.PRIVATE_BETA_SPEND_MONITOR_ENABLED !== 'true') return { enabled:false };
  await database.monitorAuthority();
  const result = (await database.query('monitor','SELECT beta_spend_monitor() AS data')).rows[0].data;
  console.log(JSON.stringify({event:'beta_spend_monitor',...result})); return result;
}
if(require.main===module) main().catch(()=>{console.error(JSON.stringify({event:'beta_spend_monitor_failed'}));process.exitCode=1;})
  .finally(async()=>{await database.close();await require('../src/db').pool.end();});
module.exports = { main };
