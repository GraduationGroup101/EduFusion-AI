require('dotenv').config();
const operator=require('../src/beta/operator/service');
async function main(){
  // A scheduler may run this bounded scan. It emits sanitized local JSON only:
  // no SMTP, webhook, provider lookup, inference or automatic resolution.
  const result=await operator.monitor();
  console.log(JSON.stringify({event:'beta_operator_monitor',...result}));
  return result;
}
if(require.main===module)main().catch(()=>{console.error(JSON.stringify({event:'beta_operator_monitor_failed'}));process.exitCode=1;})
  .finally(async()=>{await require('../src/beta/operator/database').close();await require('../src/db').pool.end();});
module.exports={main};
