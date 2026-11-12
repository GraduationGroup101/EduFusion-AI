import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n';
import DashboardLayout from '../components/layout/DashboardLayout';
import Sidebar from '../components/layout/Sidebar';
import LearnerHome from '../pages/LearnerHome';
import ChatbotPage from '../pages/ChatbotPage';
import { tourKey } from '../components/onboarding/LearnerTour';

const state = vi.hoisted(() => ({
  user: null,
  api: { health: vi.fn(), getHistory: vi.fn(), documents: vi.fn(), sharedDocuments: vi.fn(), sendMessage: vi.fn(),
    clearHistory: vi.fn(), upload: vi.fn(), deleteDocument: vi.fn(), importLecture: vi.fn() },
}));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: state.user, logout: vi.fn() }) }));
vi.mock('../services/api', () => ({ chatbotService: state.api }));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

const learner = { id: 9, role: 'learner', username: 'learner-9', display_name: 'Lina' };
const otherLearner = { id: 10, role: 'learner', username: 'learner-10', display_name: 'Omar' };
const student = { id: 700, id_student: 700, role: 'student', username: '700', student_name: 'Sara' };
const admin = { id: 1, role: 'admin', username: 'admin' };

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  state.user = learner;
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() })));
  state.api.health.mockResolvedValue({ data: {} });
  state.api.getHistory.mockResolvedValue({ data: { messages: [] } });
  state.api.documents.mockResolvedValue({ data: { documents: [{ id: 'doc-1', title: 'Synthetic lesson' }, { id: 'doc-2', title: 'درس الاشتقاق' }] } });
  state.api.sharedDocuments.mockResolvedValue({ data: { documents: [] } });
  state.api.sendMessage.mockResolvedValue({ data: { answer: 'Synthetic answer' } });
  state.api.upload.mockResolvedValue({ data: {} });
  state.api.deleteDocument.mockResolvedValue({ data: {} });
  state.api.importLecture.mockResolvedValue({ data: {} });
});
afterEach(() => { vi.useRealTimers(); });

const navLinks = () => within(screen.getByRole('navigation', { name: 'Main navigation' })).getAllByRole('link')
  .map((link) => [link.textContent.replace(/\s+/g, ' ').trim(), link.getAttribute('href')]);
const sidebar = () => render(<LanguageProvider><MemoryRouter><Sidebar onMobileClose={() => {}} /></MemoryRouter></LanguageProvider>);
const workspace = (path = '/dashboard') => render(
  <LanguageProvider>
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<LearnerHome />} />
          <Route path="chatbot" element={<p>Chat page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>
  </LanguageProvider>,
);
const tourDialog = () => screen.findByRole('dialog', {}, { timeout: 2000 });

// ---- Navigation order ----

it('orders a learner\'s tools as a learning path and sets EduPredict apart for institutions', () => {
  sidebar();
  expect(navLinks()).toEqual([
    ['Dashboard', '/dashboard'],
    ['1Step 1: LectureScribe', '/dashboard/lecturescribe'],
    ['2Step 2: Academic Chatbot', '/dashboard/chatbot'],
    ['3Step 3: Quiz Generator', '/dashboard/question-gen'],
    ['4Step 4: Oral Exam', '/dashboard/oral-exam'],
    ['EduPredictInfo, information for institutions', '/dashboard/edupredict'],
  ]);
  const institutions = screen.getByRole('group', { name: 'For institutions' });
  expect(within(institutions).getByRole('link', { name: /EduPredict/ })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Your learning path' })).toBeInTheDocument();
});

it('keeps the student navigation exactly as before, with no tour entry', () => {
  state.user = student;
  sidebar();
  expect(navLinks()).toEqual([
    ['Dashboard', '/dashboard'],
    ['EduPredict', '/dashboard/my-prediction'],
    ['Oral Exam', '/dashboard/oral-exam'],
    ['Academic Chatbot', '/dashboard/chatbot'],
    ['Quiz Generator', '/dashboard/question-gen'],
    ['LectureScribe', '/dashboard/lecturescribe'],
  ]);
  expect(screen.queryByRole('button', { name: 'Replay tour' })).not.toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'For institutions' })).not.toBeInTheDocument();
});

it('adds Early Access Applications to the existing Admin navigation', () => {
  state.user = admin;
  sidebar();
  expect(navLinks()).toEqual([
    ['Early Access Applications', '/dashboard/admin/beta'],
    ['Dashboard', '/dashboard'],
    ['At-Risk Students', '/dashboard/admin/at-risk'],
    ['Academic Clock', '/dashboard/admin/clock'],
    ['Academic Chatbot', '/dashboard/admin/chatbot-files'],
    ['EduPredict', '/dashboard/ai-tool'],
    ['Oral Exam', '/dashboard/oral-exam'],
    ['Quiz Generator', '/dashboard/question-gen'],
    ['LectureScribe', '/dashboard/lecturescribe'],
  ]);
});

it('shows the same learning order on the learner dashboard', () => {
  render(<LanguageProvider><MemoryRouter><LearnerHome /></MemoryRouter></LanguageProvider>);
  const steps = within(screen.getByRole('list')).getAllByRole('link').map((link) => link.getAttribute('href'));
  expect(steps).toEqual(['/dashboard/lecturescribe', '/dashboard/chatbot', '/dashboard/question-gen', '/dashboard/oral-exam']);
  expect(screen.getByRole('link', { name: /Step 1:\s*LectureScribe/ })).toBeInTheDocument();
});

// ---- Chatbot documents ----

const chat = async () => {
  render(<ChatbotPage />);
  await waitFor(() => expect(screen.queryByText('Loading your conversation…')).toBeNull());
};
const openDocuments = async () => {
  fireEvent.change(screen.getByLabelText('Conversation mode'), { target: { value: 'documents' } });
  return screen.findByRole('dialog', { name: 'Your documents' });
};

it('keeps document controls in a compact panel and selected documents as removable chips', async () => {
  await chat();
  expect(screen.queryByLabelText('Upload document')).toBeNull();
  const panel = await openDocuments();
  // Choosing the mode leaves focus on the mode select.
  expect(panel).not.toHaveFocus();
  fireEvent.click(within(panel).getByLabelText('Synthetic lesson'));
  fireEvent.click(within(panel).getByLabelText('درس الاشتقاق'));
  const toggle = screen.getByRole('button', { name: /Documents/ });
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(toggle).toHaveTextContent('2');
  // The composer stays usable while the panel is open.
  expect(screen.getByLabelText('Your question')).toBeEnabled();
  fireEvent.keyDown(panel, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: 'Your documents' })).toBeNull();
  expect(toggle).toHaveFocus();
  const chips = screen.getByRole('list', { name: 'Selected documents' });
  expect(within(chips).getAllByRole('listitem')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Remove درس الاشتقاق' }));
  expect(within(chips).getAllByRole('listitem')).toHaveLength(1);
  fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'Explain this' } });
  fireEvent.click(screen.getByLabelText('Send question'));
  await screen.findByText('Synthetic answer');
  expect(state.api.sendMessage.mock.calls[0].slice(2, 4)).toEqual(['documents', ['doc-1']]);
});

it('uploads, validates size, deletes and imports from the panel with the same API calls', async () => {
  await chat();
  const panel = await openDocuments();
  const upload = within(panel).getByLabelText('Upload document');
  const big = new File(['x'], 'big.pdf', { type: 'application/pdf' });
  Object.defineProperty(big, 'size', { value: 3 * 1024 * 1024 });
  fireEvent.change(upload, { target: { files: [big] } });
  expect(state.api.upload).not.toHaveBeenCalled();
  const file = new File(['notes'], 'notes.txt', { type: 'text/plain' });
  fireEvent.change(upload, { target: { files: [file] } });
  await waitFor(() => expect(state.api.upload).toHaveBeenCalledWith(file));
  await waitFor(() => expect(within(panel).getByLabelText('Delete Synthetic lesson')).toBeEnabled());
  fireEvent.click(within(panel).getByLabelText('Delete Synthetic lesson'));
  await waitFor(() => expect(state.api.deleteDocument).toHaveBeenCalledWith('doc-1'));
  await waitFor(() => expect(within(panel).getByLabelText('Saved lecture job ID')).toBeEnabled());
  fireEvent.change(within(panel).getByLabelText('Saved lecture job ID'), { target: { value: ' job-7 ' } });
  fireEvent.click(within(panel).getByRole('button', { name: 'Import my saved transcript' }));
  await waitFor(() => expect(state.api.importLecture).toHaveBeenCalledWith('job-7'));
});

it('closes the panel on an outside click and when switching back to general tutoring', async () => {
  await chat();
  await openDocuments();
  fireEvent.mouseDown(screen.getByLabelText('Your question'));
  expect(screen.queryByRole('dialog', { name: 'Your documents' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Documents/ }));
  // Opening from the button moves focus into the panel.
  expect(await screen.findByRole('dialog', { name: 'Your documents' })).toHaveFocus();
  fireEvent.change(screen.getByLabelText('Conversation mode'), { target: { value: 'general' } });
  expect(screen.queryByRole('dialog', { name: 'Your documents' })).toBeNull();
  expect(screen.queryByRole('button', { name: /Documents/ })).toBeNull();
});

it('suggests learning questions to learners and keeps the record question for students', async () => {
  await chat();
  expect(screen.queryByRole('button', { name: 'Am I at risk in any of my courses?' })).toBeNull();
  expect(screen.getByText(/attach your notes and saved lectures/)).toBeInTheDocument();
  state.user = student;
  await chat();
  expect(screen.getByRole('button', { name: 'Am I at risk in any of my courses?' })).toBeInTheDocument();
});

// ---- First-time tour ----

it('opens once for a new learner, walks Next and Back, and records completion for that learner', async () => {
  workspace();
  const dialog = await tourDialog();
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(within(dialog).getByText('Step 1 of 6')).toBeInTheDocument();
  expect(within(dialog).getByRole('heading', { name: 'Welcome to EduFusion' })).toHaveFocus();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
  expect(await screen.findByRole('heading', { name: 'Start with a lecture' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByRole('heading', { name: 'Welcome to EduFusion' })).toBeInTheDocument();
  for (let i = 0; i < 5; i += 1) fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByRole('heading', { name: 'EduPredict is for institutions' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(JSON.parse(localStorage.getItem(tourKey(9))).outcome).toBe('completed');
  expect(localStorage.getItem(tourKey(10))).toBeNull();
});

it('skips with Escape or Skip, does not reopen, and can be replayed from the sidebar and the dashboard', async () => {
  const first = workspace();
  fireEvent.keyDown(await tourDialog(), { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(JSON.parse(localStorage.getItem(tourKey(9))).outcome).toBe('dismissed');
  first.unmount();
  workspace();
  await act(() => new Promise((resolve) => { setTimeout(resolve, 700); }));
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Replay tour' }));
  fireEvent.click(within(await tourDialog()).getByRole('button', { name: 'Skip tour' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Take the tour' }));
  expect(await tourDialog()).toBeInTheDocument();
});

it('keeps each learner\'s tour state separate', async () => {
  localStorage.setItem(tourKey(9), JSON.stringify({ outcome: 'completed' }));
  const view = workspace();
  await act(() => new Promise((resolve) => { setTimeout(resolve, 700); }));
  expect(screen.queryByRole('dialog')).toBeNull();
  view.unmount();
  state.user = otherLearner;
  workspace();
  expect(await tourDialog()).toBeInTheDocument();
});

it('never shows the tour to students or admins, even after a learner used this browser', async () => {
  for (const user of [student, admin]) {
    state.user = user;
    const view = workspace();
    await act(() => new Promise((resolve) => { setTimeout(resolve, 700); }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Replay tour' })).toBeNull();
    view.unmount();
  }
});

it('closes an open tour when the account changes to a student', async () => {
  const view = workspace();
  await tourDialog();
  state.user = student;
  view.rerender(
    <LanguageProvider>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes><Route path="/dashboard" element={<DashboardLayout />}><Route index element={<p>Student home</p>} /></Route></Routes>
      </MemoryRouter>
    </LanguageProvider>,
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('keeps focus inside the tour and does not auto-open away from the dashboard', async () => {
  const view = workspace('/dashboard/chatbot');
  await act(() => new Promise((resolve) => { setTimeout(resolve, 700); }));
  expect(screen.queryByRole('dialog')).toBeNull();
  view.unmount();
  workspace();
  const dialog = await tourDialog();
  const buttons = within(dialog).getAllByRole('button');
  buttons.at(-1).focus();
  fireEvent.keyDown(dialog, { key: 'Tab' });
  expect(buttons[0]).toHaveFocus();
  fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
  expect(buttons.at(-1)).toHaveFocus();
});

it('speaks Arabic right-to-left when the interface is Arabic', async () => {
  localStorage.setItem('edufusion:lang', 'ar');
  workspace();
  const dialog = await tourDialog();
  expect(dialog).toHaveAttribute('dir', 'rtl');
  expect(within(dialog).getByRole('heading', { name: 'أهلاً بك في EduFusion' })).toBeInTheDocument();
  expect(within(dialog).getByText('الخطوة 1 من 6')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'التالي' }));
  expect(await screen.findByRole('heading', { name: 'ابدأ بمحاضرة' })).toBeInTheDocument();
});

// ---- Review regressions ----

it('imports with Enter in the lecture field without sending the drafted question', async () => {
  await chat();
  fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'A drafted question' } });
  const panel = await openDocuments();
  const field = within(panel).getByLabelText('Saved lecture job ID');
  fireEvent.change(field, { target: { value: 'job-9' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  await waitFor(() => expect(state.api.importLecture).toHaveBeenCalledWith('job-9'));
  expect(state.api.sendMessage).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Your question')).toHaveValue('A drafted question');
});

it('keeps the panel open while chips in the toolbar are removed', async () => {
  await chat();
  const panel = await openDocuments();
  fireEvent.click(within(panel).getByLabelText('Synthetic lesson'));
  fireEvent.click(within(panel).getByLabelText('درس الاشتقاق'));
  const remove = screen.getByRole('button', { name: 'Remove Synthetic lesson' });
  fireEvent.mouseDown(remove);
  fireEvent.click(remove);
  expect(screen.getByRole('dialog', { name: 'Your documents' })).toBeInTheDocument();
  expect(within(panel).getByLabelText('Synthetic lesson')).not.toBeChecked();
});

it('still closes the tour with Escape after focus left the card', async () => {
  workspace();
  await tourDialog();
  document.body.focus();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('spotlights each laid-out target while the page behind the tour is inert', async () => {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
  const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function box() {
    return this.dataset?.tour || this.classList?.contains('tour-card')
      ? { x: 20, y: 120, top: 120, left: 20, right: 240, bottom: 162, width: 220, height: 42 }
      : { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
  });
  try {
    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes><Route path="/dashboard" element={<DashboardLayout />}><Route index element={<LearnerHome />} /></Route></Routes>
        </MemoryRouter>
      </LanguageProvider>,
      { container: root },
    );
    const dialog = await tourDialog();
    expect(root).toHaveAttribute('inert');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    await screen.findByRole('heading', { name: 'Start with a lecture' });
    await waitFor(() => expect(document.querySelector('.tour-spotlight')).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(document.querySelector('.tour-spotlight')).not.toBeNull());
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(root).not.toHaveAttribute('inert');
  } finally {
    rect.mockRestore();
    root.remove();
  }
});
vi.mock('../services/beta', () => ({ betaService: { campaign: vi.fn(async () => ({ data: { enabled: false, campaigns: [] } })) } }));
