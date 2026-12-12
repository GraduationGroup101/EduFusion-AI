import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ api: {} }));
vi.mock('../services/api', () => ({ lectureVisualService: state.api }));

import VisualNotesSection from '../components/lectures/VisualNotesSection';

const request = (over = {}) => ({ id: 'a'.repeat(32), url: 'https://www.youtube.com/watch?v=ocqoZyY12GM', video_id: 'ocqoZyY12GM',
  title: 'Skull Bones', status: 'done', stage: '', error: null, ...over });

beforeEach(() => {
  Object.assign(state.api, {
    status: vi.fn().mockResolvedValue({ data: { enabled: true, worker_online: true, pdf: true } }),
    list: vi.fn().mockResolvedValue({ data: { requests: [] } }),
    create: vi.fn().mockResolvedValue({ data: request({ status: 'queued' }) }),
    cancel: vi.fn().mockResolvedValue({ data: {} }),
    retry: vi.fn().mockResolvedValue({ data: {} }),
    open: vi.fn().mockResolvedValue({ data: { id: 'b'.repeat(32), status: 'completed' } }),
    job: vi.fn(),
    readerUrl: (id) => `/api/lecture-scribe/visual/reader?job=${id}&embed=1`,
  });
});

describe('VisualNotesSection', () => {
  it('stays hidden where the server has visual notes switched off', async () => {
    state.api.status.mockResolvedValue({ data: { enabled: false } });
    const { container } = render(<VisualNotesSection />);
    await waitFor(() => expect(state.api.status).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
    expect(state.api.list).not.toHaveBeenCalled();
  });

  it('sends a lecture with its language and lists it', async () => {
    render(<VisualNotesSection />);
    const input = await screen.findByLabelText(/YouTube lecture URL/);
    fireEvent.change(input, { target: { value: 'https://youtu.be/ocqoZyY12GM' } });
    fireEvent.change(screen.getByLabelText(/Lecture language/), { target: { value: 'en' } });
    state.api.list.mockResolvedValue({ data: { requests: [request({ status: 'processing', stage: 'slides' })] } });
    fireEvent.click(screen.getByRole('button', { name: /Make visual notes/ }));
    await waitFor(() => expect(state.api.create).toHaveBeenCalledWith({ youtube_url: 'https://youtu.be/ocqoZyY12GM', language: 'en' }));
    expect(await screen.findByText('Finding the slides')).toBeInTheDocument();
  });

  it('shows the server\'s refusal', async () => {
    state.api.create.mockRejectedValue({ response: { data: { error: 'You have 2 lectures in progress; wait for one to finish.' } } });
    render(<VisualNotesSection />);
    fireEvent.change(await screen.findByLabelText(/YouTube lecture URL/), { target: { value: 'https://youtu.be/ocqoZyY12GM' } });
    fireEvent.click(screen.getByRole('button', { name: /Make visual notes/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('in progress');
  });

  it('opens a finished lecture\'s notes in a tab on this site', async () => {
    const tab = { location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(tab);
    state.api.list.mockResolvedValue({ data: { requests: [request()] } });
    render(<VisualNotesSection />);
    fireEvent.click(await screen.findByRole('button', { name: /Open notes/ }));
    await waitFor(() => expect(tab.location.href).toBe(`/api/lecture-scribe/visual/reader?job=${'b'.repeat(32)}&embed=1`));
    expect(state.api.open).toHaveBeenCalledWith('ocqoZyY12GM');
  });

  it('offers to try a stopped lecture again, and says why it stopped', async () => {
    state.api.list.mockResolvedValue({ data: { requests: [request({ status: 'failed', error: 'This lecture is too long.' })] } });
    render(<VisualNotesSection />);
    expect(await screen.findByText('This lecture is too long.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }));
    await waitFor(() => expect(state.api.retry).toHaveBeenCalledWith('a'.repeat(32)));
  });
});

it('prevents repeated retry submissions while the first is unresolved', async () => {
  const pending = Promise.withResolvers();
  state.api.retry.mockReturnValueOnce(pending.promise);
  state.api.list.mockResolvedValue({ data: { requests: [request({ status: 'failed' })] } });
  render(<VisualNotesSection />);
  const retry = await screen.findByRole('button', { name: /try again/i });
  fireEvent.click(retry);
  fireEvent.click(retry);
  expect(state.api.retry).toHaveBeenCalledTimes(1);
  expect(retry).toBeDisabled();
  pending.resolve({});
  await waitFor(() => expect(retry).toBeEnabled());
});
