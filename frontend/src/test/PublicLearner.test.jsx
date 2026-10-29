import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n';
import Sidebar from '../components/layout/Sidebar';
import DashboardHome from '../pages/DashboardHome';
import EduPredictInstitutions from '../pages/EduPredictInstitutions';
import AccountPage from '../pages/AccountPage';
import { authService, dashboardService } from '../services/api';

const auth = vi.hoisted(() => ({ user: null }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: auth.user, logout: vi.fn() }) }));
vi.mock('../services/api', () => ({
  dashboardService: { getStudentSummary: vi.fn(), getStats: vi.fn(), getRecentPredictions: vi.fn(), getRiskDistribution: vi.fn(), getCourseStats: vi.fn() },
  authService: { me: vi.fn(), providers: vi.fn(), sessions: vi.fn(), unlinkGoogle: vi.fn(), changeCredential: vi.fn() },
}));

const learner = { id: 9, role: 'learner', username: 'learner-9', display_name: 'Lina Learner' };
const view = (element) => render(<LanguageProvider><MemoryRouter>{element}</MemoryRouter></LanguageProvider>);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  auth.user = learner;
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() })));
  authService.me.mockResolvedValue({ data: { user: learner, session: { recently_verified: false }, linked_providers: [{ provider: 'google', email: 'lina@example.com' }] } });
  authService.providers.mockResolvedValue({ data: { google: true } });
  authService.sessions.mockResolvedValue({ data: { sessions: [] } });
});

it('shows a learner the four tools and EduPredict, which leads to the institutions page', () => {
  view(<Sidebar onMobileClose={() => {}} />);
  const nav = screen.getByRole('navigation', { name: 'Main navigation' });
  for (const name of [/Step 4:\s*Oral Exam/, /Step 2:\s*Academic Chatbot/, /Step 3:\s*Quiz Generator/, /Step 1:\s*LectureScribe/]) {
    expect(within(nav).getByRole('link', { name })).toBeInTheDocument();
  }
  expect(within(nav).getByRole('link', { name: /^EduPredict/ })).toHaveAttribute('href', '/dashboard/edupredict');
  expect(within(nav).queryByRole('link', { name: 'At-Risk Students' })).not.toBeInTheDocument();
  expect(screen.getByText('Lina Learner')).toBeInTheDocument();
});

it('keeps the student EduPredict link unchanged', () => {
  auth.user = { id: 700, id_student: 700, role: 'student', username: '700', student_name: 'Sara' };
  view(<Sidebar onMobileClose={() => {}} />);
  expect(screen.getByRole('link', { name: 'EduPredict' })).toHaveAttribute('href', '/dashboard/my-prediction');
  expect(screen.getByRole('link', { name: 'Academic Chatbot' })).toBeInTheDocument();
});

it('gives a learner their own dashboard without requesting any academic data', async () => {
  view(<DashboardHome />);
  expect(await screen.findByRole('heading', { name: 'Welcome, Lina Learner' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /EduPredict/ })).toHaveAttribute('href', '/dashboard/edupredict');
  for (const call of Object.values(dashboardService)) expect(call).not.toHaveBeenCalled();
});

it('explains EduPredict is for educational institutions, in both languages', () => {
  const { unmount } = view(<EduPredictInstitutions />);
  expect(screen.getAllByText('For Educational Institutions').length).toBeGreaterThan(0);
  expect(screen.getByText(/Public learner accounts cannot run predictions/)).toBeInTheDocument();
  unmount();
  localStorage.setItem('edufusion:lang', 'ar');
  view(<EduPredictInstitutions />);
  expect(screen.getAllByText('للمؤسسات التعليمية').length).toBeGreaterThan(0);
});

it('offers a learner no password form and no way to unlink Google', async () => {
  view(<AccountPage />);
  expect(await screen.findByText('This account signs in with Google, so Google stays linked.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /unlink/i })).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/new password/i)).not.toBeInTheDocument();
  expect(screen.getByText('lina@example.com')).toBeInTheDocument();
});
