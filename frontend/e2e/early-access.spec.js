import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { betaAr, betaEn } from '../src/i18n/beta.js';
import { translate } from '../src/i18n/resources.js';

const campaign = {
  id: '11111111-1111-4111-8111-111111111111', name: 'Staging Early Access', capacity: 5,
  applications_open: true, approvals_open: true, activation_open: false, invite_required: true,
};
const applicant = {
  name: 'Maya Hassan', email: 'maya@example.test', education_level: 'university',
  intended_use: 'I want to turn my lecture notes into practice questions and study with my classmates.',
};
const screenshotDir = '../output/playwright/early-access';

async function setup(context, { lang = 'en', open = true, role = null, accountOnboarding = false } = {}) {
  await context.addInitScript(language => localStorage.setItem('edufusion:lang', language), lang);
  const requests = [];
  const user = currentRole => ({ id: 7, role: currentRole, username: 'synthetic-user', display_name: 'Sam Reviewer' });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4177') return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    requests.push(request);
    let status = 200;
    let json = {};
    switch (url.pathname) {
      case '/api/auth/me':
        if (role) json = { user: user(role) };
        else status = 401;
        break;
      case '/api/auth/providers':
        json = { google: true, google_signup: false, pin_signup: false };
        break;
      case '/api/auth/login':
        json = { user: user('learner') };
        break;
      case '/api/beta/campaign':
        json = { enabled: open, campaigns: open ? [campaign] : [] };
        break;
      case '/api/beta/applications':
        status = 202;
        json = { accepted: true };
        break;
      case '/api/admin/beta/campaigns':
        json = { campaigns: [campaign], activation_configured: false, mail_enabled: false,
          account_onboarding_configured: accountOnboarding };
        break;
      case '/api/admin/beta/applications':
        json = { applications: [
          { ...applicant, id: 'pending-fixture', status: 'pending' },
          { ...applicant, name: 'Lina Saleh', email: 'lina@example.test', id: 'approved-fixture',
            status: 'approved', invitation_id: 'fixture-invitation', delivery_status: 'pending',
            expires_at: new Date(Date.now() + 48 * 3600000).toISOString() },
        ] };
        if (accountOnboarding) json.applications.push({ ...applicant, id: 'onboarding-fixture',
          name: 'Account Only Learner', status: 'approved', account_status: 'none', can_authorize_account: true });
        break;
      case '/api/admin/beta/applications/onboarding-fixture/authorize-account':
        status = 201;
        json = { token: 's'.repeat(43), expires_at: '2026-12-31T00:00:00Z' };
        break;
      case '/api/auth/google/start':
        json = { url: '/beta/account' };
        break;
      case '/api/beta/onboarding/account':
        json = { account: { display_name: 'Account Only Learner', access: 'account_only' } };
        break;
      case '/api/beta/onboarding/logout':
        return route.fulfill({ status: 204 });
    }
    return route.fulfill({ status, json });
  });
  return requests;
}

for (const lang of ['en', 'ar']) {
  test('account-only setup is distinct from paid delivery at 360px in ' + lang, async ({ context, page }) => {
    const requests = await setup(context, { lang, role: 'admin', accountOnboarding: true });
    const t = key => translate(lang, key);
    await page.setViewportSize({ width: 360, height: 850 });
    await page.goto('/dashboard/admin/beta');
    const row = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Account Only Learner' }) });
    await row.getByLabel(t('beta.reason')).fill('Authorized account-only test');
    await row.getByRole('button', { name: t('ea.authorize') }).click();
    const link = await page.getByLabel(t('ea.link')).inputValue();
    expect(link).toMatch(/\/beta\/onboard#token=s{43}$/);
    expect(requests.filter(request => request.method() === 'POST').map(request => new URL(request.url()).pathname))
      .toEqual(['/api/admin/beta/applications/onboarding-fixture/authorize-account']);

    await page.goto(link);
    await expect(page.getByRole('heading', { name: t('ea.onboard') })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    expect(new URL(page.url()).hash).toBe('');
    expect(requests.some(request => new URL(request.url()).pathname === '/api/auth/google/start')).toBe(false);
    await page.getByRole('button', { name: t('ea.continueGoogle') }).click();
    await expect(page.getByText(t('ea.accountOnly'))).toBeVisible();
    const start = requests.find(request => new URL(request.url()).pathname === '/api/auth/google/start');
    expect(start.postDataJSON()).toEqual({ intent: 'early_access', onboardingToken: 's'.repeat(43) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await page.getByRole('button', { name: t('ea.signOut') }).click();
    await expect(page.getByRole('status')).toHaveText(t('ea.signedOut'));
  });
}

test('keyboard switches the auth tabs and the real form submits to application intake', async ({ context, page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const requests = await setup(context);
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  await expect(page.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms');
  await page.screenshot({ path: screenshotDir + '/sign-in.png', animations: 'disabled' });
  const login = page.getByRole('tab', { name: 'Sign in' });
  await login.focus();
  await login.press('ArrowRight');
  const earlyAccess = page.getByRole('tab', { name: betaEn['beta.request'] });
  await expect(page).toHaveURL(/\/beta\/request$/);
  await expect(earlyAccess).toBeFocused();
  await expect(earlyAccess).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: betaEn['beta.request'] })).toBeVisible();
  await expect(page.getByLabel(betaEn['beta.name'])).toBeVisible();
  await page.screenshot({ path: screenshotDir + '/early-access.png', animations: 'disabled' });

  const submit = page.getByRole('button', { name: betaEn['beta.submit'] });
  await submit.click();
  await expect(page.getByLabel(betaEn['beta.name'])).toBeFocused();
  await page.getByLabel(betaEn['beta.name']).fill(applicant.name);
  await page.getByLabel(betaEn['beta.email']).fill(applicant.email);
  await page.getByLabel(betaEn['beta.education']).selectOption(applicant.education_level);
  await page.getByLabel(betaEn['beta.intended']).fill(applicant.intended_use);
  await submit.click();
  const status = page.getByRole('status').filter({ hasText: betaEn['beta.sent'] });
  await expect(status).toBeFocused();
  await expect(status).toContainText(betaEn['beta.invitationTiming']);
  await expect(submit).toHaveCount(0);
  const posts = requests.filter(request => request.method() === 'POST');
  expect(posts.map(request => new URL(request.url()).pathname)).toEqual(['/api/beta/applications']);
  expect(posts[0].postDataJSON()).toEqual({ ...applicant, campaign_id: campaign.id, lang: 'en' });
  expect(posts[0].headers()['x-requested-with']).toBe('XMLHttpRequest');
  await page.screenshot({ path: screenshotDir + '/application-received.png', animations: 'disabled' });
  await page.goBack();
  await expect(login).toHaveAttribute('aria-selected', 'true');
});

test('existing login works from the closed campaign view', async ({ context, page }) => {
  const requests = await setup(context, { open: false });
  await page.goto('/beta/request');
  await expect(page.getByRole('status').filter({ hasText: betaEn['beta.closed'] })).toBeVisible();
  await expect(page.getByRole('button', { name: betaEn['beta.submit'] })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Sign in' }).click();
  await page.getByLabel('Student ID or username').fill('synthetic-user');
  await page.getByLabel('PIN or password').fill('fixture-pin');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const login = requests.find(request => new URL(request.url()).pathname === '/api/auth/login');
  expect(login.postDataJSON()).toEqual({ username: 'synthetic-user', password: 'fixture-pin', remember: false });
});

for (const [lang, dictionary, dir] of [['en', betaEn, 'ltr'], ['ar', betaAr, 'rtl']]) {
  test(`Early Access is usable on mobile in ${lang} with reduced motion`, async ({ context, page }) => {
    await setup(context, { lang });
    await page.setViewportSize({ width: 360, height: 780 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/beta/request');
    const panel = page.getByRole('tabpanel', { name: dictionary['beta.request'] });
    await expect(panel.getByLabel(dictionary['beta.name'])).toBeVisible();
    await expect(page.locator('.auth-page')).toHaveAttribute('dir', dir);
    await expect(page.locator('.auth-page')).toHaveAttribute('lang', lang);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    const results = await new AxeBuilder({ page }).include('[role="tablist"]').include('#auth-panel')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  });
}

test('Admin finds the review queue and sees delivery held', async ({ context, page }) => {
  await setup(context, { role: 'admin' });
  await page.setViewportSize({ width: 1440, height: 1450 });
  await page.goto('/dashboard');
  await page.getByRole('link', { name: betaEn['beta.admin'] }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/beta$/);
  await expect(page.getByRole('heading', { name: betaEn['beta.admin'] })).toBeVisible();
  const pending = page.getByRole('article').filter({ hasText: applicant.name });
  await expect(pending.getByText(betaEn['beta.pendingStatus'], { exact: true })).toBeVisible();
  const approve = pending.getByRole('button', { name: betaEn['beta.approve'] });
  await expect(approve).toBeDisabled();
  await pending.getByLabel(betaEn['beta.reason']).fill('Relevant learning use and within cohort scope');
  await expect(approve).toBeEnabled();
  await expect(page.getByRole('button', { name: betaEn['beta.send'] })).toBeDisabled();
  await expect(page.getByText(betaEn['beta.deliveryHeld'])).toBeVisible();
  await page.screenshot({ path: screenshotDir + '/admin-review.png', animations: 'disabled' });
});

test('a learner cannot see Admin navigation or load the review data', async ({ context, page }) => {
  const requests = await setup(context, { role: 'learner' });
  await page.goto('/dashboard/admin/beta');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('link', { name: betaEn['beta.admin'] })).toHaveCount(0);
  expect(requests.some(request => new URL(request.url()).pathname.startsWith('/api/admin/beta/'))).toBe(false);
});

test('Admin can review the queue in Arabic on mobile', async ({ context, page }) => {
  await setup(context, { role: 'admin', lang: 'ar' });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/dashboard/admin/beta');
  const heading = page.getByRole('heading', { name: betaAr['beta.admin'] });
  await expect(heading).toBeVisible();
  await expect(page.locator('#workspace-content > section')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#workspace-content > section')).toHaveAttribute('lang', 'ar');
  await expect(page.getByLabel(betaAr['beta.reason']).first()).toBeVisible();
  expect(await page.locator('#workspace-content').evaluate(el => el.scrollWidth)).toBe(360);
});
