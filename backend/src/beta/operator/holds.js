const db=require('../../db');
async function assertUnheld(participantId,client){
  if(client)await client.query('SELECT 1 FROM beta_participants WHERE id=$1 FOR UPDATE',[participantId]);
  const result=await (client?client.query.bind(client):db.readQuery)("SELECT 1 FROM beta_operator_cases WHERE participant_id=$1 AND state<>'resolved' LIMIT 1",[participantId]);
  if(result.rowCount)throw Object.assign(new Error('beta_operator_held'),{code:'beta_operator_held'});
}
async function incident(kind,id,code){
  try{await db.query('INSERT INTO beta_operator_incidents(target_kind,target_id,code) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[kind,id,code]);}
  catch{/* An incident write cannot turn an outage into paid recovery or break an archive read. */}
}
module.exports={assertUnheld,incident};
