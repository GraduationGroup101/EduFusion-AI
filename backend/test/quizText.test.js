const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseQuizText } = require('../src/lectureTools/quizText');
const text = `[ Multiple Choice Questions ]\nQ1: What selects the network path?\nA) Router\nB) Cable\nC) Monitor\nD) Mouse\nAnswer: A\n\n[ True / False Questions ]\nQ1: Routers forward packets.\nAnswer: True\n\n[ Essay Questions ]\nQ1: Explain a router's job.\nModel Answer: A router selects a path and forwards packets.`;
test('existing Quiz text contract preserves types and answers', () => {
  const qs = parseQuizText(text, { mcq: 1, tf: 1, essay: 1 });
  assert.equal(qs.length, 3); assert.equal(qs[0].answer_index, 0); assert.equal(qs[1].answer_index, 0);
  assert.equal(qs[2].answer_index, null); assert.match(qs[2].answer, /forwards packets/);
});
test('truncated, malformed and wrong-count Quiz output fails without guessing', () => {
  for (const value of ['', text.replace('Answer: A', 'Answer: unknown'), text.replace('C) Monitor\n', '')])
    assert.throws(() => parseQuizText(value, { mcq: 1, tf: 1, essay: 1 }), { statusCode: 502 });
  assert.throws(() => parseQuizText(text, { mcq: 2, tf: 1, essay: 1 }), { statusCode: 502 });
});
