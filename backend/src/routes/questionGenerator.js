const express = require('express');
const { authenticate } = require('../middleware/auth');
const { aiLimiter, learnerBudget } = require('../middleware/limits');
const { integer, badRequest } = require('../lib/validation');
const { readMultipart } = require('../lib/multipart');
const { requestUpstream, readJson, upstreamStatus, sendError } = require('../lib/upstream');
const {providerHeaders}=require('../lib/providerAuth');
const { parseQuizText } = require('../lectureTools/quizText');
const betaGenerator = require('../beta/questionGenerator');
const freeTier = require('../freeTier');
const router = express.Router();
const BASE=(process.env.QUESTION_GENERATOR_API_URL || 'https://edufusion-quiz-generator.onrender.com').replace(/\/+$/,'');
const MAX_UPLOAD_BYTES=4*1024*1024;
const OPTIONS={difficulty:['easy','medium','hard'],language:['auto','ar','en']};
router.use(authenticate);
router.get('/health',async(req,res)=>{
  // Free tier: the quiz service is not contacted (or woken) for the cohort.
  if (freeTier.closed(req)) return freeTier.deny(res);
  try { const response=await requestUpstream(req,`${BASE}/health`,{},{timeoutMs:60000});res.status(upstreamStatus(response.status)).json(await readJson(response)); }
  catch(error) { sendError(res,error); }
});
const readForm=async(req)=>{
  const form=await readMultipart(req,{maxBytes:MAX_UPLOAD_BYTES+64*1024,fields:['file','num_mcq','num_tf','num_essay',...Object.keys(OPTIONS)],tooLarge:'Upload exceeds 4 MB'});
  const file=form.get('file');
  if(file && typeof file!=='string' && file.size>MAX_UPLOAD_BYTES) throw Object.assign(new Error('Upload exceeds 4 MB'),{statusCode:413});
  if(!file || typeof file==='string' || !file.size || !/\.(pdf|docx|txt|pptx)$/i.test(file.name)) throw badRequest('Choose a nonempty PDF, DOCX, TXT or PPTX file');
  const result=new FormData();result.append('file',file,file.name);
  let count=0;
  for(const key of ['num_mcq','num_tf','num_essay']){const amount=integer(form.get(key),key,0,10);count+=amount;result.append(key,String(amount));}
  if(!count) throw badRequest('Choose at least one question');
  // Optional: omitted keeps the provider's default.
  for(const [key,allowed] of Object.entries(OPTIONS)){
    const value=form.get(key);
    if(value===null) continue;
    if(!allowed.includes(value)) throw badRequest(`${key} must be one of: ${allowed.join(', ')}`);
    result.append(key,value);
  }
  return result;
};
// Structured questions for the interactive view. The text stays the source of
// truth: when it does not match the documented format, the page shows it as text.
const practiceQuiz=(text,body)=>{
  const wanted={mcq:Number(body.get('num_mcq')),tf:Number(body.get('num_tf')),essay:Number(body.get('num_essay'))};
  try { return {questions:parseQuizText(text,wanted)}; }
  catch { return null; }
};
router.post('/generate',aiLimiter,learnerBudget('upload'),async(req,res)=>{
  try {
    const body=await readForm(req);
    const headers = providerHeaders('quiz',req.user);
    const runProvider = async permit => {
      // A beta dispatch continues to a durable result even if the browser leaves.
      const producer = require('../beta/spend/producer');
      const response = await requestUpstream(req.betaParticipant ? null : req, BASE + (permit ? producer.quizPath : '/generate'),
        { method: 'POST', body, headers: permit ? { ...headers, ...producer.header(permit) } : headers,
          ...(permit ? { redirect:'error' } : {}) }, { timeoutMs: 170000, retries: 0,
          ...(req.betaParticipant ? { maxBytes: 256 * 1024 } : {}) });
      const data = await readJson(response);
      if (response.ok && data?.success === true) data.quiz = practiceQuiz(data.questions,body);
      if (req.betaParticipant) {
        if (!response.ok || data?.success !== true || !data.quiz?.questions?.length) throw new Error('Invalid beta generation result');
        return { status: response.status, body: { success: true, questions: data.questions,
          filename: body.get('file').name, quiz: data.quiz, message: 'Questions generated successfully.' } };
      }
      return { status: upstreamStatus(response.status), body: data };
    };
    const result = req.betaParticipant ? await betaGenerator.generate(req, body, runProvider) : await runProvider();
    res.status(result.status).json(result.body);
  } catch(error) {
    if (req.betaParticipant && error.code?.startsWith('beta_')) return betaGenerator.sendError(res,error);
    sendError(res,error,error.statusCode===413?'Upload exceeds 4 MB':'Question generation is temporarily unavailable');
  }
});
module.exports=router;
module.exports.readForm=readForm;
