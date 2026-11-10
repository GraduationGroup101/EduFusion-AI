// Proposed envelope from OpenRouter's Groq endpoint read-back, 2026-11-10.
// USD/token: prompt .00000015, completion .00000060. Never an activation approval.
const rates={input:{maximum_units:131072,rate_micro_usd:15,per_units:100},
  output:{maximum_units:2400,rate_micro_usd:60,per_units:100}};
const components=Object.entries(rates).map(([kind,c])=>({unit:kind==='input'?'input_token':'output_token',...c}));
const amount=components.reduce((n,c)=>n+Math.ceil(c.maximum_units*c.rate_micro_usd/c.per_units),0);
// Round each 15-message envelope up to a cent, then allow exactly five envelopes.
const participantCeiling=Math.ceil(amount*15/10000)*10000;
const transport={model:'openai/gpt-oss-120b',provider:'groq',input_tokens:131072,
  question_bytes:4000,context_bytes:8192,output_tokens:2400,
  prompt_usd_per_million:'0.15',completion_usd_per_million:'0.60',maximum_micro_usd:amount,
  embeddings:false,byok:false};
module.exports={components,amount,participantCeiling,campaignCeiling:participantCeiling*5,transport};
