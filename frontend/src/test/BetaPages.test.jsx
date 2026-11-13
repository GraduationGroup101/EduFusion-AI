import { StrictMode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n';
import { translate } from '../i18n/resources';
import { betaService } from '../services/beta';
import { startGoogleSignIn } from '../services/api';
import { BetaAccount, BetaActivate, AdminBeta, EarlyAccessOnboard, EarlyAccessAccount } from '../pages/BetaPages';
import EarlyAccessForm from '../components/beta/EarlyAccessForm';

vi.mock('../services/beta', () => ({ betaService: {
  campaign: vi.fn(), apply: vi.fn(), me: vi.fn(), campaigns: vi.fn(), configure: vi.fn(),
  applications: vi.fn(), review: vi.fn(), send: vi.fn(),
  authorizeAccount: vi.fn(), earlyAccessAccount: vi.fn(), earlyAccessLogout: vi.fn(),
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

it('shows a closed state without a submission form when no campaign is accepting', async () => {
  betaService.campaign.mockResolvedValue({ data: { enabled: true, campaigns: [] } });
  page(<EarlyAccessForm />);
  expect(await screen.findByText('Early access applications are currently closed.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Request Early Access' })).toBeNull();
  expect(betaService.apply).not.toHaveBeenCalled();
});

it('distinguishes a discovery error from closed intake and retries', async () => {
  betaService.campaign.mockRejectedValue(new Error('offline'));
  page(<EarlyAccessForm />);
  expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t check whether applications are open.');
  expect(screen.queryByText('Early access applications are currently closed.')).toBeNull();
  betaService.campaign.mockResolvedValue({ data: { enabled: true, campaigns: [campaign] } });
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByLabelText('Full name')).toBeRequired();
});

it('submits the bilingual application without requesting roles or credentials', async () => {
  page(<EarlyAccessForm />);
  fireEvent.change(await screen.findByLabelText('Full name'), { target: { value: 'Learner' } });
  fireEvent.change(screen.getByLabelText('Google account email'), { target: { value: 'learner@example.test' } });
  fireEvent.change(screen.getByLabelText('Why do you want to join EduFusion?'), { target: { value: 'Study my lectures and notes.' } });
  fireEvent.change(screen.getByLabelText('Education level'), { target: { value: 'university' } });
  fireEvent.click(screen.getByRole('button', { name: 'Request Early Access' }));
  await waitFor(() => expect(betaService.apply).toHaveBeenCalledWith({
    name: 'Learner', email: 'learner@example.test', education_level: 'university',
    intended_use: 'Study my lectures and notes.', campaign_id: campaign.id, lang: 'en',
  }));
  expect(await screen.findByRole('status')).toHaveTextContent('Your application has been received');
  expect(screen.queryByRole('button', { name: 'Request Early Access' })).toBeNull();
});

it('keeps other campaigns available if the selected campaign closes during submission', async () => {
  const secondCampaign = { ...campaign, id: 'next-campaign', name: 'Next campaign' };
  betaService.campaign.mockResolvedValue({ data: { enabled: true, campaigns: [campaign, secondCampaign] } });
  betaService.apply.mockRejectedValueOnce({ response: { status: 403, data: { code: 'beta_applications_closed' } } });
  page(<EarlyAccessForm />);
  fireEvent.change(await screen.findByLabelText('Full name'), { target: { value: 'Learner' } });
  fireEvent.change(screen.getByLabelText('Google account email'), { target: { value: 'learner@example.test' } });
  fireEvent.change(screen.getByLabelText('Education level'), { target: { value: 'university' } });
  fireEvent.change(screen.getByLabelText('Why do you want to join EduFusion?'), { target: { value: 'Study my lecture notes.' } });
  const submit = screen.getByRole('button', { name: 'Request Early Access' });
  fireEvent.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent('That campaign has closed.');
  expect(screen.getByLabelText('Full name')).toHaveValue('Learner');
  fireEvent.click(submit);
  expect(await screen.findByRole('status')).toHaveTextContent('Your application has been received');
  expect(betaService.apply).toHaveBeenLastCalledWith(expect.objectContaining({ campaign_id: secondCampaign.id }));
});

it('uses Arabic labels, direction and language on the native application', async () => {
  localStorage.setItem('edufusion:lang', 'ar');
  page(<EarlyAccessForm />);
  expect(await screen.findByLabelText('الاسم الكامل')).toBeRequired();
  expect(screen.getByRole('button', { name: 'اطلب الوصول المبكر' })).toBeEnabled();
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

it('records approval before a separate paid invitation issue and delivery', async () => {
  betaService.campaigns.mockResolvedValue({ data: {
    campaigns: [{ ...campaign, approvals_open: true, activation_open: true, invite_required: true }],
    activation_configured: true, mail_enabled: true,
  } });
  let application = {
    id: 'application', name: 'Learner', email: 'learner@example.test', education_level: 'university',
    intended_use: 'Study notes', status: 'pending',
  };
  betaService.applications.mockImplementation(async () => ({ data: { applications: [application] } }));
  betaService.review.mockImplementation(async (_id, action) => {
    application = action === 'approve' ? { ...application, status: 'approved' } :
      { ...application, invitation_id: 'invitation', delivery_status: 'pending', expires_at: new Date(Date.now() + 86400000).toISOString() };
  });
  page(<AdminBeta />);
  const approve = await screen.findByRole('button', { name: 'Approve' });
  expect(approve).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Review reason'), { target: { value: 'Approved for cohort one' } });
  fireEvent.click(approve);
  await waitFor(() => expect(betaService.review).toHaveBeenCalledWith('application', 'approve', 'Approved for cohort one'));
  const issue = await screen.findByRole('button', { name: 'Issue paid Beta invitation' });
  expect(screen.queryByRole('button', { name: 'Send invitation email' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Review reason'), { target: { value: 'Separate paid invitation approval' } });
  fireEvent.click(issue);
  await waitFor(() => expect(betaService.review).toHaveBeenCalledWith('application', 'resend', 'Separate paid invitation approval'));
  const send = await screen.findByRole('button', { name: 'Send invitation email' });
  expect(send).toBeEnabled();
  fireEvent.click(send);
  await waitFor(() => expect(betaService.send).toHaveBeenCalledWith('invitation'));
});

it.each(['en', 'ar'])('authorizes account-only onboarding independently of paid launch in %s', async (lang) => {
  localStorage.setItem('edufusion:lang', lang);
  betaService.campaigns.mockResolvedValue({ data: { campaigns: [{ ...campaign, approvals_open: true }],
    account_onboarding_configured: true, activation_configured: false, mail_enabled: false } });
  betaService.applications.mockResolvedValue({ data: { applications: [{
    id: 'application', name: 'Learner', email: 'learner@example.test', education_level: 'university',
    intended_use: 'Study notes', status: 'approved', account_status: 'none', can_authorize_account: true,
  }] } });
  betaService.authorizeAccount.mockResolvedValue({ data: { token: 'a'.repeat(43), expires_at: '2026-12-31T00:00:00Z' } });
  page(<AdminBeta />);
  const t = key => translate(lang, key);
  const issue = await screen.findByRole('button', { name: t('ea.authorize') });
  expect(issue).toBeDisabled();
  fireEvent.change(screen.getByLabelText(t('beta.reason')), { target: { value: 'Approved account-only setup' } });
  fireEvent.click(issue);
  const link = await screen.findByLabelText(t('ea.link'));
  expect(link).toHaveValue(window.location.origin + '/beta/onboard#token=' + 'a'.repeat(43));
  expect(link).toHaveAttribute('dir', 'ltr');
  expect(link.closest('section[dir]')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  expect(betaService.authorizeAccount).toHaveBeenCalledWith('application', 'Approved account-only setup', undefined);
  expect(betaService.send).not.toHaveBeenCalled();
  expect(betaService.review).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: t('ea.closeLink') }));
  expect(screen.queryByLabelText(t('ea.link'))).toBeNull();
});

it('strips the setup fragment and starts the account-only Google flow after a click', async () => {
  const token = 's'.repeat(43);
  window.history.replaceState(null, '', '/beta/onboard#token=' + token);
  page(<EarlyAccessOnboard />);
  expect(window.location.hash).toBe('');
  expect(startGoogleSignIn).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Set up with Google' }));
  await waitFor(() => expect(startGoogleSignIn).toHaveBeenCalledWith('early_access', undefined, token));
});

it('shows only account status and scoped sign-out for a newly activated account', async () => {
  betaService.earlyAccessAccount.mockResolvedValue({ data: { account: { display_name: 'Scoped Learner', access: 'account_only' } } });
  betaService.earlyAccessLogout.mockResolvedValue({});
  page(<EarlyAccessAccount />);
  expect(await screen.findByRole('heading', { name: 'Scoped Learner' })).toBeVisible();
  expect(screen.getByText(translate('en', 'ea.accountOnly'))).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Academic Chatbot' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Sign out of Early Access' }));
  expect(await screen.findByRole('status')).toHaveTextContent(translate('en', 'ea.signedOut'));
  expect(betaService.earlyAccessLogout).toHaveBeenCalledOnce();
});

it('lets an Admin reject a request while activation and delivery are held', async () => {
  betaService.applications.mockResolvedValue({ data: { applications: [{
    id: 'application', name: 'Learner', email: 'learner@example.test', education_level: 'university',
    intended_use: 'Study notes', status: 'approved', invitation_id: 'invitation',
    delivery_status: 'pending', expires_at: new Date(Date.now() + 86400000).toISOString(),
  }] } });
  page(<AdminBeta />);
  expect(await screen.findByRole('button', { name: 'Send invitation email' })).toBeDisabled();
  expect(screen.getByText(/Invitation delivery is on hold/)).toBeVisible();
  const reject = screen.getByRole('button', { name: 'Reject' });
  expect(reject).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Review reason'), { target: { value: 'Outside this campaign scope' } });
  fireEvent.click(reject);
  await waitFor(() => expect(betaService.review).toHaveBeenCalledWith('application', 'reject', 'Outside this campaign scope'));
  expect(betaService.send).not.toHaveBeenCalled();
});
