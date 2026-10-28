import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import api from '../services/api';
import { AuthProvider } from '../context/AuthContext';
import { LanguageProvider } from '../i18n';
import Auth from '../pages/Auth';
import GoogleComplete from '../pages/GoogleComplete';
import ProtectedRoute from '../components/auth/ProtectedRoute';

let respond;
let calls;
beforeEach(() => {
  calls = [];
  respond = async () => ({});
  api.defaults.adapter = async (config) => {
    calls.push(config);
    const result = await respond(config);
    if (result?.status >= 400 || result?.network) {
      const error = new Error('Request failed');
      if (!result.network) error.response = { status: result.status, data: result.data, config };
      error.config = config;
      throw error;
    }
    return { data: result, status: 200, statusText: 'OK', headers: {}, config };
  };
});

const page = (path, element, extra = null) => render(
  <LanguageProvider>
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={path.split('?')[0]} element={element} />
          <Route path="/dashboard" element={<p>Dashboard home</p>} />
          <Route path="/dashboard/oral-exam" element={<p>Oral exam</p>} />
          <Route path="/register" element={<p>Register page</p>} />
          {extra}
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  </LanguageProvider>,
);

it('validates each field inline and focuses the first invalid one', async () => {
  respond = (config) => (config.url === '/auth/me' ? { status: 401 } : {});
  page('/login', <Auth mode="login" />);
  fireEvent.click(within(document.querySelector('form')).getByRole('button', { name: 'Sign in' }));
  const username = screen.getByLabelText('Student ID or username');
  expect(username).toHaveAttribute('aria-invalid', 'true');
  expect(username).toHaveFocus();
  expect(screen.getByText('Enter your student ID or username.')).toBeInTheDocument();
  fireEvent.change(username, { target: { value: '120210627' } });
  fireEvent.click(within(document.querySelector('form')).getByRole('button', { name: 'Sign in' }));
  expect(screen.getByLabelText('PIN or password')).toHaveFocus();
  expect(calls.some((config) => config.url === '/auth/login')).toBe(false);
});

it('signs in once with "remember me" and returns to the page that needed a session', async () => {
  sessionStorage.setItem('edufusion:returnTo', '/dashboard/oral-exam');
  respond = (config) => {
    if (config.url === '/auth/me') return { status: 401 };
    if (config.url === '/auth/login') return { user: { id: 7, id_student: 7, role: 'student', username: '7' } };
    return {};
  };
  page('/login', <Auth mode="login" />);
  fireEvent.change(screen.getByLabelText('Student ID or username'), { target: { value: '7' } });
  fireEvent.change(screen.getByLabelText('PIN or password'), { target: { value: 'secret-pin' } });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(within(document.querySelector('form')).getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText('Oral exam')).toBeInTheDocument();
  const loginCalls = calls.filter((config) => config.url === '/auth/login');
  expect(loginCalls).toHaveLength(1);
  expect(JSON.parse(loginCalls[0].data)).toEqual({ username: '7', password: 'secret-pin', remember: true });
  expect(localStorage.getItem('token')).toBeNull();
  expect(sessionStorage.getItem('edufusion:returnTo')).toBeNull();
});

it('explains disabled accounts, service outages and unreachable servers in the form', async () => {
  let mode = 'disabled';
  respond = (config) => {
    if (config.url === '/auth/me') return { status: 401 };
    if (config.url === '/auth/login') {
      if (mode === 'disabled') return { status: 403, data: { code: 'account_disabled' } };
      if (mode === 'unavailable') return { status: 503, data: { code: 'unavailable' } };
      return { network: true };
    }
    return {};
  };
  page('/login', <Auth mode="login" />);
  fireEvent.change(screen.getByLabelText('Student ID or username'), { target: { value: '7' } });
  fireEvent.change(screen.getByLabelText('PIN or password'), { target: { value: 'pin-1234' } });
  fireEvent.click(within(document.querySelector('form')).getByRole('button', { name: 'Sign in' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/disabled/);
  mode = 'unavailable';
  fireEvent.change(screen.getByLabelText('PIN or password'), { target: { value: 'pin-1234' } });
  fireEvent.click(within(document.querySelector('form')).getByRole('button', { name: 'Sign in' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/account service is temporarily unavailable/));
  mode = 'offline';
  fireEvent.change(screen.getByLabelText('PIN or password'), { target: { value: 'pin-1234' } });
  fireEvent.click(within(document.querySelector('form')).getByRole('button', { name: 'Sign in' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/could not reach EduFusion/);
});

it('switches the sign-in page to Arabic, right to left, and remembers the choice', async () => {
  respond = (config) => (config.url === '/auth/me' ? { status: 401 } : {});
  const { container } = page('/login', <Auth mode="login" />);
  fireEvent.click(screen.getByRole('button', { name: 'Switch to Arabic' }));
  expect(await screen.findByRole('heading', { name: 'أهلاً بعودتك' })).toBeInTheDocument();
  expect(container.querySelector('.auth-page')).toHaveAttribute('dir', 'rtl');
  expect(container.querySelector('.auth-page')).toHaveAttribute('lang', 'ar');
  expect(screen.getByRole('tab', { name: 'تسجيل الدخول' })).toHaveAttribute('aria-selected', 'true');
  expect(localStorage.getItem('edufusion:lang')).toBe('ar');
});

it('offers Google only when the server enables it, and shows Google errors handed back in the URL', async () => {
  respond = (config) => {
    if (config.url === '/auth/me') return { status: 401 };
    if (config.url === '/auth/providers') return { google: true, google_signup: false };
    return {};
  };
  page('/login?google_error=google_not_linked', <Auth mode="login" />);
  expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
  expect((await screen.findByRole('alert')).textContent).toMatch(/not linked to an EduFusion account/);
});

it('starts Google sign-in through the API, then navigates to Google', async () => {
  const assign = vi.fn();
  const original = window.location;
  Object.defineProperty(window, 'location', { configurable: true, value: { ...original, assign } });
  respond = (config) => {
    if (config.url === '/auth/me') return { status: 401 };
    if (config.url === '/auth/providers') return { google: true, google_signup: true };
    if (config.url === '/auth/google/start') return { url: 'https://accounts.google.com/o/oauth2/v2/auth?state=x' };
    return {};
  };
  try {
    page('/register', <Auth mode="register" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign up with Google' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?state=x'));
    const start = calls.find((config) => config.url === '/auth/google/start');
    expect(JSON.parse(start.data).intent).toBe('signup');
    expect(start.headers['X-Requested-With']).toBe('XMLHttpRequest');
  } finally {
    Object.defineProperty(window, 'location', { configurable: true, value: original });
  }
});

it('completes a Google sign-up in two validated steps', async () => {
  respond = (config) => {
    if (config.url === '/auth/me') return { status: 401 };
    if (config.url === '/auth/google/pending') return { email: 'new@example.edu', name: 'New Student' };
    if (config.url === '/auth/registration-courses') return { courses: [{ id: 1, code_module: 'DEMO', code_presentation: '2026J', current_day: 60 }] };
    if (config.url === '/auth/google/complete-signup') return { user: { id: 502, id_student: 502, role: 'student', username: '502' } };
    return {};
  };
  page('/auth/google/complete', <GoogleComplete />);
  expect(await screen.findByText(/new@example.edu/)).toBeInTheDocument();
  expect(screen.getByLabelText('Full name')).toHaveValue('New Student');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByLabelText('Student ID')).toHaveFocus();
  fireEvent.change(screen.getByLabelText('Student ID'), { target: { value: '502' } });
  fireEvent.change(screen.getByLabelText('PIN'), { target: { value: 'pin-123456' } });
  fireEvent.change(screen.getByLabelText('Confirm PIN'), { target: { value: 'pin-999999' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByText('The two entries do not match.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Confirm PIN'), { target: { value: 'pin-123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Create account' }));
  expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
  const body = JSON.parse(calls.find((config) => config.url === '/auth/google/complete-signup').data);
  expect(body).toMatchObject({ id_student: 502, course_presentation_id: 1, pin: 'pin-123456', student_name: 'New Student', studied_credits: 60 });
  expect(body).not.toHaveProperty('pin_confirm');
});

it.each([
  [{ status: 503, data: { code: 'unavailable' } }, /account service is temporarily unavailable/],
  [{ network: true }, /could not reach EduFusion/],
])('distinguishes Google signup service errors from transport failures and preserves a retry (%j)', async (failure, message) => {
  let available = false;
  respond = (config) => {
    if (config.url === '/auth/me') return { status: 401 };
    if (config.url === '/auth/google/pending') return { email: 'new@example.edu', name: 'New Student' };
    if (config.url === '/auth/registration-courses') return { courses: [{ id: 1, code_module: 'DEMO', code_presentation: '2026J', current_day: 60 }] };
    if (config.url === '/auth/google/complete-signup') return available
      ? { user: { id: 502, id_student: 502, role: 'student', username: '502' } } : failure;
    return {};
  };
  page('/auth/google/complete', <GoogleComplete />);
  await screen.findByText(/new@example.edu/);
  fireEvent.change(screen.getByLabelText('Student ID'), { target: { value: '502' } });
  fireEvent.change(screen.getByLabelText('PIN'), { target: { value: 'pin-123456' } });
  fireEvent.change(screen.getByLabelText('Confirm PIN'), { target: { value: 'pin-123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Create account' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(message);
  available = true;
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
  const attempts = calls.filter((config) => config.url === '/auth/google/complete-signup');
  expect(attempts).toHaveLength(2);
  expect(JSON.parse(attempts[1].data)).toEqual(JSON.parse(attempts[0].data));
});

it('offers a retry instead of a sign-in form when the session cannot be checked', async () => {
  let reachable = false;
  respond = (config) => (config.url === '/auth/me'
    ? (reachable ? { user: { id: 1, role: 'admin', username: 'admin' } } : { network: true })
    : {});
  page('/workspace', <ProtectedRoute><p>Workspace</p></ProtectedRoute>, <Route path="/login" element={<p>Login</p>} />);
  expect(await screen.findByText('We could not reach EduFusion')).toBeInTheDocument();
  reachable = true;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Workspace')).toBeInTheDocument();
});

it('exchanges a legacy session once and removes it only after the cookie is verified', async () => {
  localStorage.setItem('token', 'existing-legacy-session');
  localStorage.setItem('user', JSON.stringify({ id: 7 }));
  let exchanged = false;
  respond = (config) => {
    if (config.url === '/auth/me') return exchanged ? { user: { id: 7, role: 'student' } } : { status: 401 };
    if (config.url === '/auth/legacy-session') {
      expect(JSON.parse(config.data)).toEqual({ token: 'existing-legacy-session' });
      expect(config.headers['X-Requested-With']).toBe('XMLHttpRequest');
      expect(config.headers.Authorization).toBeUndefined();
      exchanged = true;
      return { exchanged: true };
    }
    return {};
  };
  page('/workspace', <ProtectedRoute><p>Restored workspace</p></ProtectedRoute>, <Route path="/login" element={<p>Login</p>} />);
  expect(await screen.findByText('Restored workspace')).toBeInTheDocument();
  expect(calls.filter((config) => config.url === '/auth/legacy-session')).toHaveLength(1);
  expect(localStorage.getItem('token')).toBeNull();
  expect(localStorage.getItem('user')).toBeNull();
});

it('preserves the old session through an exchange outage and retries it', async () => {
  localStorage.setItem('token', 'existing-legacy-session');
  let reachable = false;
  let exchanged = false;
  respond = (config) => {
    if (config.url === '/auth/me') return exchanged ? { user: { id: 7, role: 'student' } } : { status: 401 };
    if (config.url === '/auth/legacy-session') {
      if (!reachable) return { status: 503 };
      exchanged = true;
      return { exchanged: true };
    }
    return {};
  };
  page('/workspace', <ProtectedRoute><p>Restored workspace</p></ProtectedRoute>, <Route path="/login" element={<p>Login</p>} />);
  expect(await screen.findByText('We could not reach EduFusion')).toBeInTheDocument();
  expect(localStorage.getItem('token')).toBe('existing-legacy-session');
  reachable = true;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Restored workspace')).toBeInTheDocument();
  expect(localStorage.getItem('token')).toBeNull();
});

it('keeps a working cookie session when the browser also has a stale legacy token', async () => {
  localStorage.setItem('token', 'stale-session');
  respond = (config) => config.url === '/auth/me' ? { user: { id: 7, role: 'student' } } : {};
  page('/workspace', <ProtectedRoute><p>Existing cookie workspace</p></ProtectedRoute>, <Route path="/login" element={<p>Login</p>} />);
  expect(await screen.findByText('Existing cookie workspace')).toBeInTheDocument();
  expect(calls.filter((config) => config.url === '/auth/legacy-session')).toHaveLength(0);
  expect(localStorage.getItem('token')).toBeNull();
});

it('coalesces Strict Mode session restoration so a one-time exchange is not replayed', async () => {
  localStorage.setItem('token', 'existing-legacy-session');
  let exchanged = false;
  respond = (config) => {
    if (config.url === '/auth/me') return exchanged ? { user: { id: 7, role: 'student' } } : { status: 401 };
    if (config.url === '/auth/legacy-session') {
      if (exchanged) return { status: 401 };
      exchanged = true;
      return { exchanged: true };
    }
    return {};
  };
  render(<StrictMode><AuthProvider><MemoryRouter><ProtectedRoute><p>Restored once</p></ProtectedRoute></MemoryRouter></AuthProvider></StrictMode>);
  expect(await screen.findByText('Restored once')).toBeInTheDocument();
  expect(calls.filter((config) => config.url === '/auth/legacy-session')).toHaveLength(1);
});

it('creates a student-ID account only after the emailed code is confirmed', async () => {
  respond = (config) => {
    if (config.url === '/auth/me') return { status: 401 };
    if (config.url === '/auth/signup/pending') return { status: 404, data: { code: 'email_unverified' } };
    if (config.url === '/auth/signup/email') return { sent: true, email: 'pin@example.edu', resend_after_s: 60 };
    if (config.url === '/auth/signup/verify') {
      return JSON.parse(config.data).code === '123456'
        ? { verified: true, email: 'pin@example.edu' }
        : { status: 400, data: { code: 'wrong_code', attempts_left: 4 } };
    }
    if (config.url === '/auth/registration-courses') return { courses: [{ id: 1, code_module: 'DEMO', code_presentation: '2026J', current_day: 60 }] };
    if (config.url === '/auth/register-student') return { user: { id: 530, id_student: 530, role: 'student', username: '530' } };
    return {};
  };
  page('/register/student', <GoogleComplete mode="pin" />);
  expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
  expect(screen.queryByLabelText('Student ID')).toBeNull();
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'not-an-email' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
  expect(screen.getByRole('alert').textContent).toMatch(/valid email/);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'pin@example.edu' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
  expect(await screen.findByText(/We sent a 6-digit code to pin@example.edu/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Resend in \d+s/ })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '000000' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/4 attempts left/);
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  expect(await screen.findByText(/Email verified: pin@example.edu/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'PIN Student' } });
  fireEvent.change(screen.getByLabelText('Student ID'), { target: { value: '530' } });
  fireEvent.change(screen.getByLabelText('PIN'), { target: { value: 'pin-530530' } });
  fireEvent.change(screen.getByLabelText('Confirm PIN'), { target: { value: 'pin-530530' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Create account' }));
  expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
  const body = JSON.parse(calls.find((config) => config.url === '/auth/register-student').data);
  expect(body).toMatchObject({ id_student: 530, pin: 'pin-530530', student_name: 'PIN Student' });
  expect(body).not.toHaveProperty('email');
  expect(body).not.toHaveProperty('pin_confirm');
});

it('offers the student-ID sign-up on the register tab only when enabled', async () => {
  respond = (config) => {
    if (config.url === '/auth/me') return { status: 401 };
    if (config.url === '/auth/providers') return { google: false, google_signup: false, pin_signup: true };
    return {};
  };
  page('/register', <Auth mode="register" />);
  expect(await screen.findByRole('link', { name: 'Create an account with your student ID' })).toHaveAttribute('href', '/register/student');
  expect(screen.queryByRole('button', { name: 'Sign up with Google' })).toBeNull();
});
