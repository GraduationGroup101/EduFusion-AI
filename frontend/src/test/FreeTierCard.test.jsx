import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n';
import FreeTierCard from '../components/FreeTierCard';
import { interfaceErrorKey } from '../i18n/interfaceErrors';
import { chatbotFailure } from '../services/chatbotErrors';

// Every response below is a SYNTHETIC fixture; nothing leaves the test.
const state = vi.hoisted(() => ({ user: null, free: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('../services/api', () => ({ usageService: { free: state.free } }));

const KEYS = ['file_quiz', 'transcript', 'lecture_chat', 'lecture_quiz', 'general_chat', 'document_ingest', 'document_chat',
  'study_preparation', 'study_chat', 'study_quiz', 'visual_notes', 'oral_session', 'paid_fallback'];
const period = { period_start: '2026-12-01T00:00:00.000Z', renews_at: '2027-01-01T00:00:00.000Z' };
const assigned = (overrides = {}) => ({ status: 'assigned', available: false, ...period,
  features: KEYS.map((feature) => ({ feature, limit: 0, used: 0, pending: 0, available: false, ...overrides[feature] })) });
const learner = { id: 41, role: 'learner', display_name: 'Synthetic learner' };

const show = (lang = 'en') => {
  localStorage.setItem('edufusion:lang', lang);
  return render(<LanguageProvider><FreeTierCard /></LanguageProvider>);
};
const ui = (lang, date) => new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(date));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  state.user = learner;
});

describe('FreeTierCard', () => {
  it('explains that nothing is open yet, without amounts, raw keys or money, in English', async () => {
    state.free.mockResolvedValue({ data: assigned() });
    const { container } = show('en');
    expect(await screen.findByRole('heading', { name: 'Your free plan this month' })).toBeInTheDocument();
    expect(state.free).toHaveBeenCalledTimes(1);
    expect(screen.getByText("The free plan's AI features are not open yet.")).toBeInTheDocument();
    expect(screen.getByText(/grade saved quizzes/)).toBeInTheDocument();
    expect(screen.getByText('Not available yet')).toBeInTheDocument();
    expect(screen.getByText(`Your monthly allowance renews on ${ui('en', period.renews_at)}.`)).toBeInTheDocument();
    expect(ui('en', period.renews_at)).toBe('January 1, 2027');
    const text = container.textContent;
    expect(text).toContain('Oral Exam sessions');
    expect(text).not.toMatch(/0 of 0|paid|fallback|file_quiz|oral_session|\$|USD/i);
  });

  it('shows the same state and a localized renewal date in Arabic', async () => {
    state.free.mockResolvedValue({ data: assigned() });
    const { container } = show('ar');
    expect(await screen.findByRole('heading', { name: 'خطتك المجانية لهذا الشهر' })).toBeInTheDocument();
    expect(screen.getByText('ميزات الذكاء الاصطناعي في الخطة المجانية غير متاحة بعد.')).toBeInTheDocument();
    expect(screen.getByText('غير متاح بعد')).toBeInTheDocument();
    expect(screen.getByText(`يتجدد رصيدك الشهري في ${ui('ar', period.renews_at)}.`)).toBeInTheDocument();
    expect(container.textContent).toContain('جلسات Oral Exam');
    expect(container.textContent).not.toMatch(/paid|fallback|_/i);
  });

  it('shows limit, used and pending for a feature with a positive limit', async () => {
    state.free.mockResolvedValue({ data: { ...assigned({ general_chat: { limit: 20, used: 3, pending: 1, available: true },
      oral_session: { limit: 2, used: 2, pending: 0, available: false } }), available: true } });
    show('en');
    expect(await screen.findByText('3 of 20 used')).toBeInTheDocument();
    expect(screen.getByText('1 in progress')).toBeInTheDocument();
    expect(screen.getByText('Academic Chatbot questions')).toBeInTheDocument();
    expect(screen.getByText('2 of 2 used')).toBeInTheDocument();
    expect(screen.getByText('Not available right now')).toBeInTheDocument();
    expect(screen.queryByText("The free plan's AI features are not open yet.")).not.toBeInTheDocument();
    expect(screen.getByText('Not available yet')).toBeInTheDocument();
  });

  it('shows only a verification line while the account is pending', async () => {
    state.free.mockResolvedValue({ data: { status: 'pending', available: false, ...period, features: [] } });
    const { container } = show('en');
    expect(await screen.findByText(/Your account is being verified for the free plan/)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\d/);
  });

  it.each([
    ['not_applicable', () => state.free.mockResolvedValue({ data: { status: 'not_applicable' } })],
    ['a failed request', () => state.free.mockRejectedValue({ response: { status: 503, data: { code: 'free_tier_unavailable' } } })],
  ])('renders nothing for %s', async (_name, arrange) => {
    arrange();
    const { container } = show('en');
    await waitFor(() => expect(state.free).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ['admin', { id: 1, role: 'admin' }],
    ['institutional student', { id: 700, id_student: 700, role: 'student' }],
    ['signed-out visitor', null],
  ])('makes no request and renders nothing for a %s', async (_name, user) => {
    state.user = user;
    state.free.mockResolvedValue({ data: assigned() });
    const { container } = show('en');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(state.free).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
  });
});

describe('free-plan refusals on existing pages', () => {
  const refusal = { response: { status: 403, data: { code: 'free_feature_unavailable' } } };
  it('maps the shared error helper to a translated free-plan message instead of a permission error', () => {
    expect(interfaceErrorKey(refusal, 'fallback')).toBe('freeTier.featureUnavailable');
    expect(interfaceErrorKey({ response: { status: 403 } }, 'fallback')).toBe('errors.forbidden');
  });
  it('gives the chatbot a non-retryable free-plan message in the question language', () => {
    const english = chatbotFailure(refusal, 'Explain routing');
    expect(english.text).toMatch(/not available on the free plan yet/);
    expect(english.retryable).toBe(false);
    expect(chatbotFailure(refusal, 'اشرح التوجيه').text).toMatch(/الخطة المجانية/);
  });
});
