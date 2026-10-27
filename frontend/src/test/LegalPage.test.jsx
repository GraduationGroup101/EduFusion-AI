import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { LanguageProvider } from '../i18n';
import LegalPage from '../pages/LegalPage';

const page = (kind) => render(
  <LanguageProvider><MemoryRouter><LegalPage kind={kind} /></MemoryRouter></LanguageProvider>,
);

it('publishes a privacy policy that names the data kept, its retention and a contact', () => {
  page('privacy');
  expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument();
  expect(screen.getByText(/Google account identifier, name and verified email/)).toBeInTheDocument();
  expect(screen.getByText(/expire after 24 hours/)).toBeInTheDocument();
  expect(screen.getAllByText(/basemdaqarem1@gmail.com/).length).toBeGreaterThan(0);
});

it('shows the terms in Arabic, right to left', () => {
  const { container } = page('terms');
  fireEvent.click(screen.getByRole('button', { name: 'Switch to Arabic' }));
  expect(screen.getByRole('heading', { level: 1, name: 'شروط الاستخدام' })).toBeInTheDocument();
  expect(container.firstChild).toHaveAttribute('dir', 'rtl');
  expect(screen.getByRole('link', { name: 'سياسة الخصوصية' })).toHaveAttribute('href', '/privacy');
});
