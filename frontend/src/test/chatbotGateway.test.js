import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

const capture = async () => {
  const { default: api, chatbotService } = await import('../services/api');
  const seen = [];
  api.defaults.adapter = async (config) => { seen.push(config.baseURL); return { data: {}, status: 200, statusText: 'OK', headers: {}, config }; };
  await chatbotService.sendMessage('Am I at risk?', 'session-1');
  await chatbotService.getHistory('session-1');
  await chatbotService.health();
  await chatbotService.clearHistory('session-1');
  return seen;
};

it('keeps chatbot requests same-origin despite legacy Oral Exam overrides', async () => {
  vi.stubEnv('VITE_ORAL_EXAM_API_URL', 'https://edufusion-gateway.onrender.com/api');
  expect(await capture()).toEqual(Array(4).fill('/api'));
});

it('ignores legacy chatbot overrides and uses the authenticated same-origin Backend', async () => {
  vi.stubEnv('VITE_CHATBOT_API_URL', 'https://chat-gateway.example/api');
  vi.stubEnv('VITE_ORAL_EXAM_API_URL', 'https://edufusion-gateway.onrender.com/api');
  expect(new Set(await capture())).toEqual(new Set(['/api']));
  vi.unstubAllEnvs(); vi.resetModules();
  vi.stubEnv('VITE_CHATBOT_API_URL', '');
  vi.stubEnv('VITE_ORAL_EXAM_API_URL', '');
  expect(new Set(await capture())).toEqual(new Set(['/api']));
});

it('keeps health below browser timeout and carries cancellation without changing request bodies', async () => {
  const { default: api, chatbotService } = await import('../services/api');
  const seen=[]; const controller=new AbortController();
  api.defaults.adapter=async config=>{seen.push(config);return{data:{},status:200,statusText:'OK',headers:{},config};};
  await chatbotService.health({signal:controller.signal});
  await chatbotService.sendMessage('synthetic','session','general',[],{signal:controller.signal});
  expect(seen[0].timeout).toBe(12000); expect(seen[1].timeout).toBe(90000);
  expect(seen.every(config=>config.signal===controller.signal)).toBe(true);
  expect(JSON.parse(seen[1].data)).toEqual({question:'synthetic',session_id:'session',mode:'general',document_ids:[]});
});
