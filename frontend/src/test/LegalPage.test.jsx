import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n';
import LegalPage from '../pages/LegalPage';

const page = (kind) => render(
  <LanguageProvider><MemoryRouter><LegalPage kind={kind} /></MemoryRouter></LanguageProvider>,
);

it('publishes a privacy policy that names the data kept, its retention and a contact', () => {
  page('privacy');
  expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument();
  expect(screen.getByText(/Google account identifier, name and verified email/)).toBeInTheDocument();
  expect(screen.getByText(/become unavailable 24 hours after their last message.*deleted during periodic cleanup/)).toBeInTheDocument();
  expect(screen.getByText(/kept until you clear them or remove the lecture/)).toBeInTheDocument();
  expect(screen.getAllByText(/basemdaqarem1@gmail.com/).length).toBeGreaterThan(0);
});

it('shows the terms in Arabic, right to left', () => {
  const { container } = page('terms');
  fireEvent.click(screen.getByRole('button', { name: 'العربية · Switch to Arabic' }));
  expect(screen.getByRole('heading', { level: 1, name: 'شروط الاستخدام' })).toBeInTheDocument();
  expect(container.firstChild).toHaveAttribute('dir', 'rtl');
  expect(screen.getByRole('link', { name: 'سياسة الخصوصية' })).toHaveAttribute('href', '/privacy');
});

it('opens each policy at the top, including when switching between them', () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  try {
    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={['/privacy']}>
          <Routes>
            <Route path="/privacy" element={<LegalPage kind="privacy" />} />
            <Route path="/terms" element={<LegalPage kind="terms" />} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>,
    );
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    scrollTo.mockClear();
    fireEvent.click(screen.getByRole('link', { name: 'Terms of Service' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeInTheDocument();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  } finally {
    scrollTo.mockRestore();
  }
});
