const enabled=()=>process.env.PRIVATE_BETA_CHATBOT_PILOT_ONLY==='true';
function assertFeature(feature) {
  if(enabled() && feature!=='general_message')throw Object.assign(new Error('beta_launch_pending'),{code:'beta_launch_pending'});
}
module.exports={enabled,assertFeature};
