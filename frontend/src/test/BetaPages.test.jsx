import { StrictMode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n';
import { betaService } from '../services/beta';
import { startGoogleSignIn } from '../services/api';
import { BetaAccount, BetaActivate, BetaRequest, AdminBeta } from '../pages/BetaPages';
import BetaEntry from '../components/beta/BetaEntry';

vi.mock('../services/beta', () => ({ betaService: {
  campaign: vi.fn(), apply: vi.fn(), me: vi.fn(), campaigns: vi.fn(), configure: vi.fn(),
  applications: vi.fn(), review: vi.fn(), send: vi.fn(),
} }));
vi.mock('../services/api', () => ({ startGoogleSignIn: vi.fn() }));

const campaign = { id: 'fixture-campaign', name: 'Private Beta', capacity: 5,
  applications_open: false, approvals_open: false, activation_open: false, invite_required: false };
const page = element => render(<StrictMode><LanguageProvider><MemoryRouter>{element}</MemoryRouter></LanguageProvider></StrictMode>);
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.setItem('edufusion:lang', 'en');
  window.history.replaceState(null, '', '/');
  betaService.campaign.mockResolvedValue({ data: { enabled: true, campaigns: [campaign] } });
  betaService.apply.mockResolvedValue({ data: { accepted: true } });
  betaService.campaigns.mockResolvedValue({ data: { campaigns: [campaign] } });
  betaService.applications.mockResolvedValue({ data: { applications: [] } });
  betaService.configure.mockResolvedValue({ data: { id: campaign.id } });
  betaService.review.mockResolvedValue({ data: { invitation_id: 'fixture-invitation' } });
  betaService.send.mockResolvedValue({ data: { sent: true } });
});

it('offers explicit Google activation only when the server opens admission, with no automatic request',async()=>{
  window.history.replaceState(null,'','/beta/activate#token='+'a'.repeat(43));
  betaService.campaign.mockResolvedValue({data:{enabled:true,campaigns:[],activation_available:true}});
  startGoogleSignIn.mockRejectedValue({response:{data:{code:'beta_spend_external_guarantee_unverified'}}});
  page(<BetaActivate/>);
  const button=await screen.findByRole('button',{name:'Activate with Google'});
  expect(startGoogleSignIn).not.toHaveBeenCalled();
  expect(window.location.hash).toBe('');
  fireEvent.click(button);
  await waitFor(()=>expect(startGoogleSignIn).toHaveBeenCalledWith('signup','/dashboard/beta','a'.repeat(43)));
  expect(await screen.findByRole('alert')).toBeVisible();
});

it('hides the beta entry by default and offers a native entry when enabled', async () => {
  betaService.campaign.mockResolvedValue({ data: { enabled: false, campaigns: [] } });
  const view = page(<BetaEntry />);
  await waitFor(() => expect(betaService.campaign).toHaveBeenCalled());
  expect(screen.queryByRole('link', { name: 'Request Free Beta Access' })).toBeNull();
  view.unmount();
  betaService.campaign.mockResolvedValue({ data: { enabled: true, campaigns: [campaign] } });
  page(<BetaEntry />);
  expect(await screen.findByRole('link', { name: 'Request Free Beta Access' })).toHaveAttribute('href', '/beta/request');
});

it('submits the bilingual application without requesting roles or credentials', async () => {
  page(<BetaRequest />);
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Learner' } });
  fireEvent.change(screen.getByLabelText('Google account email'), { target: { value: 'learner@example.test' } });
  fireEvent.change(screen.getByLabelText('How do you intend to use EduFusion?'), { target: { value: 'Study my lectures and notes.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
  await waitFor(() => expect(betaService.apply).toHaveBeenCalledWith({
    name: 'Learner', email: 'learner@example.test', education_level: 'university',
    intended_use: 'Study my lectures and notes.', campaign_id: campaign.id, lang: 'en',
  }));
  expect(await screen.findByRole('status')).toHaveTextContent('Your request has been received');
  expect(screen.queryByRole('button', { name: 'Submit application' })).toBeNull();
});

it('hides the public request link with no accepting campaigns while keeping Admin access', async () => {
  betaService.campaign.mockResolvedValue({ data: { enabled: true, campaigns: [] } });
  const view = page(<BetaEntry />);
  await waitFor(() => expect(betaService.campaign).toHaveBeenCalled());
  expect(screen.queryByRole('link', { name: 'Request Free Beta Access' })).toBeNull();
  view.unmount();
  page(<BetaEntry admin />);
  expect(await screen.findByRole('link', { name: 'Beta applications' })).toHaveAttribute('href', '/dashboard/admin/beta');
});

it('uses Arabic labels, direction and language on the native application', async () => {
  localStorage.setItem('edufusion:lang', 'ar');
  page(<BetaRequest />);
  expect(await screen.findByLabelText('الاسم')).toBeRequired();
  expect(screen.getByRole('main')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByRole('main')).toHaveAttribute('lang', 'ar');
  expect(screen.getByRole('button', { name: 'إرسال الطلب' })).toBeEnabled();
});

it('keeps invitation visits inert and displays the unconditional financial activation hold', async () => {
  const token = 'a'.repeat(43);
  window.history.replaceState(null, '', '/beta/activate#token=' + token);
  page(<BetaActivate />);
  expect(window.location.hash).toBe('');
  expect(startGoogleSignIn).not.toHaveBeenCalled();
  expect(localStorage.getItem('betaToken')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Activate with Google' })).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent(/activation/i);
  expect(startGoogleSignIn).not.toHaveBeenCalled();
});

it('shows the pre-launch status after activation', async () => {
  betaService.me.mockResolvedValue({ data: { participant: { id: 'trial' }, ai_access: 'awaiting_launch' } });
  page(<BetaAccount />);
  expect(await screen.findByText('Your beta account is activated. AI tools are awaiting launch.')).toBeVisible();
});

it('admin review requires a reason and supports approval and explicit delivery', async () => {
  betaService.applications.mockResolvedValue({ data: { applications: [{
    id: 'application', name: 'Learner', email: 'learner@example.test', education_level: 'university',
    intended_use: 'Study notes', status: 'approved', invitation_id: 'invitation',
    delivery_status: 'pending', expires_at: '2026-11-10T10:00:00Z',
  }] } });
  page(<AdminBeta />);
  const approve = await screen.findByRole('button', { name: 'Approve' });
  expect(approve).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Review reason'), { target: { value: 'Approved for cohort one' } });
  fireEvent.click(approve);
  await waitFor(() => expect(betaService.review).toHaveBeenCalledWith('application', 'approve', 'Approved for cohort one'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Send invitation email' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Send invitation email' }));
  await waitFor(() => expect(betaService.send).toHaveBeenCalledWith('invitation'));
  expect(screen.getByText('AI tools remain blocked for activated beta participants until quota enforcement is released.')).toBeVisible();
});
