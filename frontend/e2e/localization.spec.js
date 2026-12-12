import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { translate } from '../src/i18n/resources.js';

const screenshots = '../output/playwright/localization';
const user = (role) => ({ id: 7, role, username: 'test-user', display_name: 'Maya Hassan', student_name: 'Maya Hassan' });

async function fixture(context, lang, role) {
  await context.addInitScript(language => {
    if (!localStorage.getItem('edufusion:lang')) localStorage.setItem('edufusion:lang', language);
    localStorage.setItem('edufusion:learner-tour:v1:7', JSON.stringify({ outcome: 'dismissed' }));
  }, lang);
  const apiCalls = [];
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4177') return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    apiCalls.push({ path: url.pathname, method: request.method() });
    const rows = {
      '/api/auth/providers': { google: true, google_signup: false, pin_signup: false },
      '/api/auth/me': { user: user(role) },
      '/api/beta/campaign': { enabled: false, campaigns: [] },
      '/api/dashboard/student-summary': { courses: [], recent_predictions: [] },
      '/api/dashboard/stats': {},
      '/api/dashboard/predictions/recent': [],
      '/api/dashboard/risk-distribution': [],
      '/api/dashboard/course-stats': [],
      '/api/student/prediction-data': { enrollments: [] },
      '/api/chatbot/health': { status: 'ok' },
      '/api/chatbot/documents': { documents: [] },
      '/api/lecture-scribe/health': { status: 'ok' },
      '/api/lecture-scribe/jobs': { jobs: [] },
      '/api/lecture-scribe/visual/status': { enabled: false },
      '/api/lecture-study/status': { enabled: false },
      '/api/oral-exam/status': { enabled: true },
      '/api/oral-exam/materials': { materials: [] },
      '/api/oral-exam/sessions': { sessions: [] },
      '/api/admin/beta/campaigns': { campaigns: [], activation_configured: false, mail_enabled: false },
      '/api/admin/beta/applications': { applications: [] },
    };
    const unauthorized = (url.pathname === '/api/auth/me' && !role) || (url.pathname.startsWith('/api/admin/') && role !== 'admin');
    return route.fulfill({ status: unauthorized ? 401 : 200, json: unauthorized ? {} : rows[url.pathname] ?? {} });
  });
  return apiCalls;
}

const t = (lang, key) => translate(lang, key);
const direction = (lang) => lang === 'ar' ? 'rtl' : 'ltr';
const switcher = (page, lang) => page.getByRole('button', { name: t(lang, 'lang.switchLabel') });
const root = (page) => page.locator('html');
const opposite = (lang) => lang === 'ar' ? 'en' : 'ar';

async function expectLayout(page, lang) {
  await expect(root(page)).toHaveAttribute('lang', lang);
  await expect(root(page)).toHaveAttribute('dir', direction(lang));
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

async function audit(page, region) {
  const { violations } = await new AxeBuilder({ page }).include(region).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(({ id, nodes }) => ({ id, nodes: nodes.map(n => n.target) }))).toEqual([]);
}

for (const lang of ['en', 'ar']) {
  for (const width of [360, 1280]) {
    test('public landing and language persistence ' + lang + ' ' + width, async ({ context, page }) => {
      await fixture(context, lang);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      for (const name of ['EduPredict', 'LectureScribe', 'Academic Chatbot', 'Quiz Generator', 'Oral Exam']) {
        await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible();
      }
      await expect(page.locator('.team-panel')).toHaveCount(0);
      await expect(page.getByText(/THE PEOPLE BEHIND EDUFUSION/i)).toHaveCount(0);
      await expect(page.locator('#about h2')).toBeVisible();
      await expectLayout(page, lang);
      const brand = await page.locator('.landing-nav .brand').boundingBox();
      const button = await switcher(page, lang).boundingBox();
      expect(direction(lang) === 'rtl' ? button.x + button.width <= brand.x : brand.x + brand.width <= button.x).toBe(true);
      await page.screenshot({ path: screenshots + '/landing-' + lang + '-' + width + '.png', animations: 'disabled' });
      await audit(page, 'header');
      await switcher(page, lang).click();
      await expectLayout(page, opposite(lang));
      await page.goto('/login');
      await expect(switcher(page, opposite(lang))).toBeVisible();
      await page.reload();
      await expectLayout(page, opposite(lang));
    });

    test('student, tools and unsent work ' + lang + ' ' + width, async ({ context, page }) => {
      const calls = await fixture(context, lang, 'student');
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/dashboard');
      await expect(page.getByRole('heading', { name: t(lang, 'dashboardHome.my_academic_status') })).toBeVisible();
      await expectLayout(page, lang);
      await page.screenshot({ path: screenshots + '/student-' + lang + '-' + width + '.png', animations: 'disabled' });
      await audit(page, '#workspace-content');
      for (const [url, title] of [['my-prediction', 'EduPredict'], ['question-gen', t(lang, 'quiz.title')], ['lecturescribe', 'LectureScribe'], ['oral-exam', t(lang, 'oralExam.oral_exam')]]) {
        await page.goto('/dashboard/' + url);
        await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
        await expectLayout(page, lang);
      }
      const examLanguage = page.getByLabel(t(lang, 'oralExam.exam_language'));
      await expect(examLanguage).toHaveValue(lang);
      await examLanguage.selectOption(opposite(lang));
      await switcher(page, lang).click();
      await switcher(page, opposite(lang)).click();
      await expect(examLanguage).toHaveValue(opposite(lang));
      await page.goto('/dashboard/chatbot');
      const draft = 'HTTP 200 / شبكة تجريبية';
      await page.getByRole('textbox', { name: t(lang, 'chatbot.your_question') }).fill(draft);
      await page.screenshot({ path: screenshots + '/chatbot-' + lang + '-' + width + '.png', animations: 'disabled' });
      await switcher(page, lang).click();
      await expectLayout(page, opposite(lang));
      await expect(page.getByRole('textbox', { name: t(opposite(lang), 'chatbot.your_question') })).toHaveValue(draft);
      await expect(page).toHaveURL(/\/dashboard\/chatbot$/);
      expect(calls.filter(call => call.method === 'POST')).toEqual([]);
    });

    for (const role of ['learner', 'admin']) {
      test(role + ' workspace ' + lang + ' ' + width, async ({ context, page }) => {
        const calls = await fixture(context, lang, role);
        await page.setViewportSize({ width, height: 900 });
        await page.goto(role === 'admin' ? '/dashboard/admin/beta' : '/dashboard');
        const title = role === 'admin' ? t(lang, 'beta.admin') : translate(lang, 'learner.home.title', { name: 'Maya Hassan' });
        await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
        await expectLayout(page, lang);
        await page.screenshot({ path: screenshots + '/' + role + '-' + lang + '-' + width + '.png', animations: 'disabled' });
        await audit(page, 'header.workspace-header');
        if (role === 'learner') {
          await page.goto('/dashboard/admin/beta');
          await expect(page).toHaveURL(/\/dashboard$/);
          expect(calls.filter(call => call.path.startsWith('/api/admin/'))).toEqual([]);
        }
      });
    }
  }
}

test('public entry and a signed-out deep link defer the protected workspace', async ({ context, page }) => {
  await fixture(context, 'en');
  const scripts = [];
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(new URL(request.url()).pathname);
  });
  const requested = name => scripts.some(path =>
    path.endsWith('/' + name + '.jsx') || path.includes('/' + name + '-'));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(requested('Auth')).toBe(false);
  await page.goto('/dashboard/chatbot');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('form').first()).toBeVisible();
  expect(requested('Auth')).toBe(true);
  for (const name of ['DashboardLayout', 'BetaRoutes', 'ChatbotPage']) {
    expect(requested(name)).toBe(false);
  }
});
