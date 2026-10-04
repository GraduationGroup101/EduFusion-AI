const grounding=require('./grounding');
const {conceptKey}=require('./grading');

// Extract labels, never academic claims, from the same complete source units
// that become the private rubric. No model or semantic judge is needed here.
function sourceInitial(session,evidence,max){
  const options=[],seen=new Set();
  for(const criterion of grounding.catalog(evidence)){
    const words=criterion.criterion.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’_-]*/gu)||[];
    if(words.length<2)continue;
    const prefix=criterion.criterion.split(/[:：]|\s+(?:is|are|means|refers|does|هو|هي|يعني|تعني)\s+/iu)[0].trim();
    const name=(prefix.length<=100&&prefix!==criterion.criterion?prefix:words.slice(0,Math.min(4,Math.max(1,Math.floor(words.length/2)))).join(' ')).trim();
    const key=conceptKey(name);
    if(!key||seen.has(key))continue;
    const question=session.language==='ar'?'اشرح '+name+'.':'Explain '+name+'.';
    const next={question,concept:name,question_type:'initial',difficulty:'foundation',citations:criterion.citations,criterion_ids:[criterion.id],follow_up_reason:''};
    try{
      grounding.nextDecision.parse({next});
      // Strict lexical and exact criterion/citation validation, including v2.
      grounding.rubric(next,evidence);
      grounding.validatePlan([{name,citations:criterion.citations}],evidence,max);
    }catch{continue;}
    seen.add(key);options.push({name,citations:criterion.citations,next});
    if(options.length>=max)break;
  }
  if(!options.length)return null;
  const core_concepts=options.map(({name,citations})=>({name,citations}));
  grounding.validatePlan(core_concepts,evidence,max);
  return grounding.groundedDecision.parse({intent:'answer',reply:null,assessment:null,transition:null,core_concepts,next:options[0].next});
}
module.exports={sourceInitial};
