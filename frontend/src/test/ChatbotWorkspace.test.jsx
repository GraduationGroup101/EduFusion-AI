import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import ChatbotPage from '../pages/ChatbotPage';
const state = vi.hoisted(() => ({ user: { id: 1 }, api: { health: vi.fn(), getHistory: vi.fn(), documents: vi.fn(), sharedDocuments: vi.fn(), sendMessage: vi.fn(), clearHistory: vi.fn() } }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('../services/api', () => ({ chatbotService: state.api }));
beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear(); state.user = { id: 1 };
  state.api.health.mockResolvedValue({ data: {} });
  state.api.getHistory.mockResolvedValue({ data: { messages: [] } });
  state.api.documents.mockResolvedValue({ data: { documents: [{id:'doc-1',title:'Synthetic lesson'}] } });
  state.api.sharedDocuments.mockResolvedValue({ data: { documents: [] } });
  state.api.sendMessage.mockResolvedValue({ data: { answer: 'Synthetic answer', sources: ['doc-1'] } });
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
  expect(state.api.sendMessage.mock.calls[0].slice(2)).toEqual(['documents',['doc-1']]);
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
it('failed clear preserves the displayed saved conversation', async () => {
  state.api.getHistory.mockResolvedValue({ data: {messages:[{role:'assistant',content:'Saved synthetic answer'}]} });
  state.api.clearHistory.mockRejectedValue(new Error('offline'));
  render(<ChatbotPage />);
  await screen.findByText('Saved synthetic answer');
  fireEvent.click(screen.getByText('Clear'));
  await waitFor(() => expect(state.api.clearHistory).toHaveBeenCalledTimes(1));
  expect(screen.getByText('Saved synthetic answer')).toBeInTheDocument();
});
