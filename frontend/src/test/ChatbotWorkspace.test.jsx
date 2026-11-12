import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ChatbotPage from '../pages/ChatbotPage';
import { LanguageProvider, LanguageToggle } from '../i18n';
import { translate } from '../i18n/resources';
const state = vi.hoisted(() => ({ user: { id: 1 }, api: { health: vi.fn(), getHistory: vi.fn(), documents: vi.fn(), sharedDocuments: vi.fn(), sendMessage: vi.fn(), clearHistory: vi.fn() } }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('../services/api', () => ({ chatbotService: state.api }));
beforeEach(() => {
  vi.resetAllMocks(); localStorage.clear(); state.user = { id: 1 };
  state.api.health.mockResolvedValue({ data: {} });
  state.api.getHistory.mockResolvedValue({ data: { messages: [] } });
  state.api.documents.mockResolvedValue({ data: { documents: [{id:'doc-1',title:'Synthetic lesson'}] } });
  state.api.sharedDocuments.mockResolvedValue({ data: { documents: [] } });
  state.api.sendMessage.mockResolvedValue({ data: { answer: 'Synthetic answer', sources: ['doc-1'] } });
});
afterEach(() => { vi.useRealTimers(); });

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes,no) => { resolve=yes; reject=no; });
  return { promise, resolve, reject };
};
const errorFor = (code, status = 502, extra = {}) => ({ response: { status,
  data: { code, error: 'PRIVATE PROVIDER DETAILS', ...extra } } });
const send = question => {
  fireEvent.change(screen.getByLabelText('Your question'), { target: { value: question } });
  fireEvent.click(screen.getByLabelText('Send question'));
};
const flush = () => act(async () => {});

it('starts online after readiness and passes an abort signal to health', async () => {
  render(<ChatbotPage />);
  expect(await screen.findByText('Online')).toBeInTheDocument();
  expect(state.api.health.mock.calls[0][0].signal).toBeInstanceOf(AbortSignal);
});

it('does not classify denied health access as an outage or repeatedly retry it', async () => {
  vi.useFakeTimers(); state.api.health.mockRejectedValue(errorFor('permission_denied',403));
  const view=render(<ChatbotPage />); await flush();
  expect(screen.getByText('Access unavailable')).toBeInTheDocument();
  expect(screen.queryByText('Offline')).toBeNull();
  await act(async()=>{vi.advanceTimersByTime(60000);});
  expect(state.api.health).toHaveBeenCalledTimes(1); view.unmount();
});

it('recovers an unavailable account check without claiming that the chatbot is offline', async () => {
  vi.useFakeTimers(); state.api.health.mockRejectedValueOnce(errorFor('account_service_unavailable',503));
  const view=render(<ChatbotPage />); await flush();
  expect(screen.getByText('Access unavailable')).toBeInTheDocument();
  expect(screen.queryByText('Offline')).toBeNull();
  await act(async()=>{vi.advanceTimersByTime(5000);});
  expect(screen.getByText('Online')).toBeInTheDocument(); view.unmount();
});

it('automatically recovers connectivity with bounded health checks and never resubmits a message', async () => {
  vi.useFakeTimers();
  state.api.health.mockRejectedValueOnce(new Error('network')).mockResolvedValue({data:{status:'online'}});
  const view=render(<ChatbotPage />); await flush();
  expect(screen.getByText('Offline')).toBeInTheDocument();
  await act(async()=>{vi.advanceTimersByTime(4999);});
  expect(state.api.health).toHaveBeenCalledTimes(1);
  await act(async()=>{vi.advanceTimersByTime(1);});
  expect(screen.getByText('Online')).toBeInTheDocument();
  expect(state.api.health).toHaveBeenCalledTimes(2);
  expect(state.api.sendMessage).not.toHaveBeenCalled();
  view.unmount();
});

it('stops background recovery after three retries and cleans timers on unmount', async () => {
  vi.useFakeTimers(); state.api.health.mockRejectedValue(new Error('offline'));
  const view=render(<ChatbotPage />); await flush();
  for(const delay of [5000,15000,30000]) await act(async()=>{vi.advanceTimersByTime(delay);});
  expect(state.api.health).toHaveBeenCalledTimes(4);
  await act(async()=>{vi.advanceTimersByTime(3600000);});
  expect(state.api.health).toHaveBeenCalledTimes(4);
  fireEvent.click(screen.getByText('Check connection')); await flush();
  expect(state.api.health).toHaveBeenCalledTimes(5);
  view.unmount();
  await act(async()=>{vi.advanceTimersByTime(3600000);});
  expect(state.api.health).toHaveBeenCalledTimes(5);
});

it.each([
  ['Explain recursion', 'The answer could not be completed. Retry or ask a more focused question.'],
  ['اشرح لي مفهوم الاشتقاق', 'لم تكتمل الإجابة. أعد المحاولة أو اطرح سؤالًا أكثر تحديدًا.'],
])('shows a persistent localized generation error while keeping service online: %s', async (question, text) => {
  state.api.sendMessage.mockRejectedValue(errorFor('generation_truncated'));
  render(<ChatbotPage />); await screen.findByText('Online'); await waitFor(()=>expect(screen.queryByText('Loading your conversation…')).toBeNull());
  send(question);
  expect(await screen.findByRole('alert')).toHaveTextContent(text);
  expect(screen.getByText(question)).toBeInTheDocument();
  expect(screen.getByText('Online')).toBeInTheDocument();
  expect(screen.queryByText('PRIVATE PROVIDER DETAILS')).toBeNull();
  expect(state.api.sendMessage).toHaveBeenCalledTimes(1);
});

it('late failed health cannot override a more recent successful chat', async () => {
  const health=deferred(); state.api.health.mockReturnValue(health.promise);
  render(<ChatbotPage />); await waitFor(()=>expect(screen.queryByText('Loading your conversation…')).toBeNull());
  send('Explain recursion'); await screen.findByText('Synthetic answer');
  expect(state.api.health.mock.calls[0][0].signal.aborted).toBe(true);
  await act(async()=>{health.reject(new Error('late health failure'));});
  expect(screen.getByText('Online')).toBeInTheDocument();
});

it('a delayed chat success cannot override a newer denied health check', async () => {
  const chat=deferred();
  state.api.health.mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(errorFor('permission_denied',403));
  state.api.sendMessage.mockReturnValue(chat.promise);
  const view=render(<ChatbotPage />);
  await screen.findByText('Offline');
  await waitFor(()=>expect(screen.queryByText('Loading your conversation…')).toBeNull());
  send('Question authorized before access was denied');
  fireEvent.click(screen.getByText('Check connection'));
  await screen.findByText('Access unavailable');
  await act(async()=>{chat.resolve({data:{answer:'An older authorized answer'}});});
  expect(screen.getByText('An older authorized answer')).toBeInTheDocument();
  expect(screen.getByText('Access unavailable')).toBeInTheDocument();
  expect(screen.queryByText('Online')).toBeNull();
  view.unmount();
});

it('manual retry uses the original question and document selection without duplicating its bubble', async () => {
  state.api.sendMessage.mockRejectedValueOnce(errorFor('generation_empty')).mockResolvedValue({data:{answer:'Retried answer'}});
  render(<ChatbotPage />); await screen.findByText('Online'); await waitFor(()=>expect(screen.queryByText('Loading your conversation…')).toBeNull());
  fireEvent.change(screen.getByLabelText('Conversation mode'),{target:{value:'documents'}});
  fireEvent.click(screen.getByLabelText('Synthetic lesson'));
  send('Explain my lesson'); await screen.findByRole('alert');
  fireEvent.change(screen.getByLabelText('Conversation mode'),{target:{value:'general'}});
  const retry = screen.getByText('Retry question');
  fireEvent.click(retry);
  fireEvent.click(retry);
  await screen.findByText('Retried answer');
  expect(state.api.sendMessage).toHaveBeenCalledTimes(2);
  expect(state.api.sendMessage.mock.calls[1].slice(0,4)).toEqual(['Explain my lesson',expect.any(String),'documents',['doc-1']]);
  expect(screen.getAllByText('Explain my lesson')).toHaveLength(1);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('places an older failed question at the end when its manual retry is submitted', async () => {
  state.api.sendMessage.mockRejectedValueOnce(errorFor('generation_empty'))
    .mockResolvedValueOnce({data:{answer:'Answer to the newer question'}})
    .mockResolvedValueOnce({data:{answer:'Answer to the retried question'}});
  const view = render(<ChatbotPage />);
  await screen.findByText('Online');
  await waitFor(()=>expect(screen.queryByText('Loading your conversation…')).toBeNull());
  send('Older failed question'); await screen.findByRole('alert');
  send('Newer successful question'); await screen.findByText('Answer to the newer question');
  fireEvent.click(screen.getByText('Retry question'));
  await screen.findByText('Answer to the retried question');
  const conversation = [...view.container.querySelectorAll('.chat-bubble-user, .chat-bubble-bot')]
    .map(bubble => bubble.textContent);
  expect(conversation).toEqual(['Newer successful question','Answer to the newer question',
    'Older failed question','Answer to the retried question']);
  expect(screen.getAllByText('Older failed question')).toHaveLength(1);
  expect(state.api.sendMessage.mock.calls.map(call=>call[0])).toEqual([
    'Older failed question','Newer successful question','Older failed question']);
});

it('keeps busy and rate-limit failures online and honors the retry wait without automatic submission', async () => {
  vi.useFakeTimers();
  state.api.sendMessage.mockRejectedValue(errorFor('chatbot_busy',429,{retry_after_seconds:5}));
  const view=render(<ChatbotPage />); await flush();
  send('Explain recursion'); await flush();
  expect(screen.getByText('Online')).toBeInTheDocument();
  expect(screen.getByText('Please wait before retrying')).toBeDisabled();
  await act(async()=>{vi.advanceTimersByTime(5000);});
  expect(screen.getByText('Retry question')).toBeEnabled();
  expect(state.api.sendMessage).toHaveBeenCalledTimes(1);
  view.unmount();
});

it('updates waiting and retry labels with the interface language while preserving mixed-language messages', async () => {
  vi.useFakeTimers();
  const question = '\u0627\u0634\u0631\u062d \u062f\u0648\u0631\u0629 \u0627\u0644\u0645\u0627\u0621';
  const previousAnswer = 'A previous answer in English.';
  state.api.getHistory.mockResolvedValue({data:{messages:[{role:'assistant',content:previousAnswer}]}});
  state.api.sendMessage.mockRejectedValueOnce(errorFor('chatbot_busy',429,{retry_after_seconds:5}));
  localStorage.setItem('edufusion:lang','en');
  render(<LanguageProvider><LanguageToggle/><ChatbotPage/></LanguageProvider>);
  await flush();
  send(question);
  await flush();

  expect(screen.getByRole('button',{name:'Please wait before retrying'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:/Switch to Arabic/}));
  const waiting = screen.getByRole('button',{name:translate('ar','chatbot.please_wait_before_retrying')});
  expect(waiting).toBeDisabled();
  expect(waiting).toHaveAttribute('dir','rtl');
  await act(async()=>{vi.advanceTimersByTime(5000);});
  expect(screen.getByRole('button',{name:translate('ar','chatbot.retry_question')})).toBeEnabled();

  fireEvent.click(screen.getByRole('button',{name:new RegExp(translate('ar','lang.switchLabel'))}));
  const retry = screen.getByRole('button',{name:'Retry question'});
  expect(retry).toBeEnabled();
  expect(retry).toHaveAttribute('dir','ltr');
  expect(screen.getByText(question)).toBeInTheDocument();
  expect(screen.getByText(previousAnswer)).toBeInTheDocument();
  expect(state.api.sendMessage).toHaveBeenCalledTimes(1);

  fireEvent.click(retry);
  await flush();
  expect(state.api.sendMessage.mock.calls.map(([text])=>text)).toEqual([question,question]);
});

it('a genuine lost connection recovers health while retaining the failed question', async () => {
  vi.useFakeTimers(); state.api.sendMessage.mockRejectedValue(new Error('network'));
  const view=render(<ChatbotPage />); await flush();
  send('Explain recursion'); await flush();
  expect(screen.getByText('Offline')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('connection was interrupted');
  await act(async()=>{vi.advanceTimersByTime(5000);});
  expect(screen.getByText('Online')).toBeInTheDocument();
  expect(screen.getByText('Explain recursion')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(state.api.sendMessage).toHaveBeenCalledTimes(1);
  view.unmount();
});

it('request timeout preserves online state and does not create a fake answer', async () => {
  state.api.sendMessage.mockRejectedValue(errorFor('request_timeout',504));
  render(<ChatbotPage />); await screen.findByText('Online'); await waitFor(()=>expect(screen.queryByText('Loading your conversation…')).toBeNull());
  send('Explain recursion'); await screen.findByRole('alert');
  expect(screen.getByText('Online')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('An answer may have completed');
  expect(screen.queryByText('Synthetic answer')).toBeNull();
});

it('missing answer in HTTP 200 is displayed as an error rather than a fake success', async () => {
  state.api.sendMessage.mockResolvedValue({data:{answer:''}});
  render(<ChatbotPage />); await screen.findByText('Online'); await waitFor(()=>expect(screen.queryByText('Loading your conversation…')).toBeNull());
  send('Explain recursion'); await screen.findByRole('alert');
  expect(screen.queryByText('No answer was returned.')).toBeNull();
});

it('unmount aborts health and chat requests and ignores their late results', async () => {
  const health=deferred(), chat=deferred();
  state.api.health.mockReturnValue(health.promise); state.api.sendMessage.mockReturnValue(chat.promise);
  const view=render(<ChatbotPage />); await waitFor(()=>expect(screen.queryByText('Loading your conversation…')).toBeNull());
  send('Explain recursion');
  const healthSignal=state.api.health.mock.calls[0][0].signal;
  const chatSignal=state.api.sendMessage.mock.calls[0][4].signal;
  view.unmount();
  expect(healthSignal.aborted).toBe(true); expect(chatSignal.aborted).toBe(true);
  await act(async()=>{health.reject(new Error('late'));chat.resolve({data:{answer:'Late answer'}});});
  expect(screen.queryByText('Late answer')).toBeNull();
});

it('a local academic-record answer does not falsely certify chatbot availability', async () => {
  state.api.health.mockRejectedValue(new Error('offline'));
  state.api.sendMessage.mockResolvedValue({data:{answer:'Your saved academic standing',source:'edufusion_records'}});
  const view=render(<ChatbotPage />); await screen.findByText('Offline'); await waitFor(()=>expect(screen.queryByText('Loading your conversation…')).toBeNull());
  send('Am I at risk?'); await screen.findByText('Your saved academic standing');
  expect(screen.getByText('Offline')).toBeInTheDocument(); view.unmount();
});
it('sends selected document mode once and renders its source title', async () => {
  render(<ChatbotPage />);
  await waitFor(() => expect(screen.queryByText('Loading your conversation…')).toBeNull());
  fireEvent.change(screen.getByLabelText('Conversation mode'), {target:{value:'documents'}});
  fireEvent.click(await screen.findByLabelText('Synthetic lesson'));
  fireEvent.change(screen.getByLabelText('Your question'), {target:{value:'Explain this'}});
  fireEvent.click(screen.getByLabelText('Send question'));
  fireEvent.click(screen.getByLabelText('Send question'));
  await screen.findByText('Synthetic answer');
  expect(state.api.sendMessage).toHaveBeenCalledTimes(1);
  expect(state.api.sendMessage.mock.calls[0].slice(2, 4)).toEqual(['documents',['doc-1']]);
  expect(screen.getByText('Sources referenced')).toBeInTheDocument();
});
it('a late history response cannot cross an account switch', async () => {
  let release;
  state.api.getHistory.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const view = render(<ChatbotPage />);
  state.user = { id_student: 1 };
  view.rerender(<ChatbotPage />);
  await waitFor(() => expect(state.api.getHistory).toHaveBeenCalledTimes(2));
  release({ data: { messages: [{role:'assistant',content:'Previous account private history'}] } });
  await waitFor(() => expect(screen.queryByText('Loading your conversation…')).toBeNull());
  expect(screen.queryByText('Previous account private history')).toBeNull();
  expect(state.api.getHistory.mock.calls[0][0]).not.toEqual(state.api.getHistory.mock.calls[1][0]);
});

it('blocks sends and clears until initial history has loaded so history cannot overwrite a turn', async () => {
  const history=deferred(); state.api.getHistory.mockReturnValue(history.promise);
  render(<ChatbotPage />); await screen.findByText('Online');
  fireEvent.change(screen.getByLabelText('Your question'),{target:{value:'Question after history'}});
  fireEvent.keyDown(screen.getByLabelText('Your question'),{key:'Enter'});
  fireEvent.click(screen.getByText('Clear'));
  expect(state.api.sendMessage).not.toHaveBeenCalled();
  expect(state.api.clearHistory).not.toHaveBeenCalled();
  await act(async()=>{history.resolve({data:{messages:[{role:'assistant',content:'Previously saved answer'}]}});});
  fireEvent.click(screen.getByLabelText('Send question'));
  await screen.findByText('Synthetic answer');
  expect(screen.getByText('Previously saved answer')).toBeInTheDocument();
  expect(screen.getByText('Question after history')).toBeInTheDocument();
  expect(state.api.sendMessage).toHaveBeenCalledTimes(1);
});

it('blocks clear and an older retry while a newer generation is pending', async () => {
  const chat=deferred();
  state.api.sendMessage.mockRejectedValueOnce(errorFor('generation_empty')).mockReturnValueOnce(chat.promise);
  render(<ChatbotPage />); await screen.findByText('Online');
  await waitFor(()=>expect(screen.queryByText('Loading your conversation…')).toBeNull());
  send('Earlier failed question'); await screen.findByRole('alert');
  send('Pending newer question');
  fireEvent.click(screen.getByText('Retry question'));
  fireEvent.click(screen.getByText('Clear'));
  fireEvent.change(screen.getByLabelText('Your question'),{target:{value:'Unsubmitted draft'}});
  fireEvent.keyDown(screen.getByLabelText('Your question'),{key:'Enter'});
  expect(state.api.sendMessage).toHaveBeenCalledTimes(2);
  expect(state.api.clearHistory).not.toHaveBeenCalled();
  await act(async()=>{chat.resolve({data:{answer:'Completed newer answer'}});});
  expect(screen.getByText('Earlier failed question')).toBeInTheDocument();
  expect(screen.getByText('Completed newer answer')).toBeInTheDocument();
  expect(screen.getByLabelText('Your question')).toHaveValue('Unsubmitted draft');
  expect(screen.getByText('Retry question')).toBeEnabled();
});

it('blocks a generation while clear is pending and retains the unsubmitted draft', async () => {
  const cleared=deferred(); state.api.clearHistory.mockReturnValue(cleared.promise);
  state.api.getHistory.mockResolvedValue({data:{messages:[{role:'assistant',content:'Answer to clear'}]}});
  render(<ChatbotPage />); await screen.findByText('Answer to clear');
  fireEvent.click(screen.getByText('Clear'));
  fireEvent.change(screen.getByLabelText('Your question'),{target:{value:'Question after clear'}});
  fireEvent.keyDown(screen.getByLabelText('Your question'),{key:'Enter'});
  expect(state.api.sendMessage).not.toHaveBeenCalled();
  await act(async()=>{cleared.resolve({data:{ok:true}});});
  expect(screen.queryByText('Answer to clear')).toBeNull();
  expect(screen.getByLabelText('Your question')).toHaveValue('Question after clear');
  fireEvent.click(screen.getByLabelText('Send question'));
  await screen.findByText('Synthetic answer');
  expect(state.api.sendMessage).toHaveBeenCalledTimes(1);
});

it('failed clear preserves the displayed saved conversation', async () => {
  state.api.getHistory.mockResolvedValue({ data: {messages:[{role:'assistant',content:'Saved synthetic answer'}]} });
  state.api.clearHistory.mockRejectedValue(new Error('offline'));
  render(<ChatbotPage />);
  await screen.findByText('Saved synthetic answer');
  fireEvent.click(screen.getByText('Clear'));
  await waitFor(() => expect(state.api.clearHistory).toHaveBeenCalledTimes(1));
  expect(screen.getByText('Saved synthetic answer')).toBeInTheDocument();
});
