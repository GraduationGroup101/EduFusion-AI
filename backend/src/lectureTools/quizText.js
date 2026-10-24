const invalid = () => { throw Object.assign(new Error('Question Generator returned an invalid question set'), { statusCode: 502 }); };

// Parse the existing Question Generator's documented text contract. Do not
// guess an answer or silently turn a partial provider response into success.
const parseQuizText = (text, wanted) => {
  if (typeof text !== 'string' || text.length > 100000) invalid();
  const questions = [];
  const sections = text.split(/\[\s*(Multiple Choice Questions|True\s*\/\s*False Questions|Essay Questions)\s*\]/i);
  for (let i = 1; i < sections.length; i += 2) {
    const type = /multiple/i.test(sections[i]) ? 'mcq' : /essay/i.test(sections[i]) ? 'essay' : 'tf';
    const blocks = sections[i + 1].split(/^\s*Q\d+\s*:\s*/m).slice(1);
    for (const block of blocks) {
      const match = block.replace(/^[─\s]+|[─\s]+$/g, '').match(/^([\s\S]+?)^\s*(?:Model\s+)?Answer\s*:\s*([\s\S]+)$/mi);
      if (!match) invalid();
      const body = match[1].trim(), answer = match[2].trim();
      let prompt = body, choices = [], answer_index = null;
      if (type === 'mcq') {
        const options = [...body.matchAll(/^\s*([A-D])\)\s*(.+)$/gm)];
        if (options.length !== 4 || options.map(o => o[1]).join('') !== 'ABCD') invalid();
        prompt = body.slice(0, options[0].index).trim(); choices = options.map(o => o[2].trim());
        const correct = answer.match(/^\*{0,2}\s*\(?([A-D])\)?(?:[\s.\-:]|$)/i);
        if (!correct) invalid();
        answer_index = correct[1].toUpperCase().charCodeAt(0) - 65;
      } else if (type === 'tf') {
        choices = ['True', 'False'];
        if (/^\*{0,2}\s*(true|صحيح|صح)(?:\W|$)/i.test(answer)) answer_index = 0;
        else if (/^\*{0,2}\s*(false|خطأ|خاطئ)(?:\W|$)/i.test(answer)) answer_index = 1;
        else invalid();
      }
      if (prompt.length < 5 || prompt.length > 3000 || !answer || answer.length > 4000) invalid();
      questions.push({ id: `q${String(questions.length + 1).padStart(3, '0')}`, type, prompt, choices,
        answer_index, answer: type === 'essay' ? answer : '', explanation: '' });
    }
  }
  if (['mcq', 'tf', 'essay'].some(t => questions.filter(q => q.type === t).length !== wanted[t])) invalid();
  return questions;
};
module.exports = { parseQuizText };
