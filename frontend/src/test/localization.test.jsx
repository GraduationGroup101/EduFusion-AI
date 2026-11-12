import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import { catalogs, translate } from '../i18n/resources';
import { interfaceErrorKey } from '../i18n/interfaceErrors';

const placeholders = (message) => [...new Set(message.match(/\{\w+\}/g) ?? [])].sort();
const auditedScreens = [
  'src/App.jsx',
  'src/components/Brand.jsx',
  'src/components/SharedKnowledge.jsx',
  'src/components/edupredict/ScenarioBuilder.jsx',
  'src/components/edupredict/ScenarioResults.jsx',
  'src/components/layout/DashboardLayout.jsx',
  'src/components/layout/Sidebar.jsx',
  'src/components/lectures/AdminLectureSaves.jsx',
  'src/components/lectures/AdminLectureViewer.jsx',
  'src/components/lectures/LectureLibrary.jsx',
  'src/components/lectures/LectureToolsPanel.jsx',
  'src/components/lectures/LectureWorkspace.jsx',
  'src/components/lectures/TranscriptView.jsx',
  'src/components/lectures/VisualNotesSection.jsx',
  'src/components/oralExam/ExamReport.jsx',
  'src/components/oralExam/MaterialUpload.jsx',
  'src/components/ui/BrandedLoader.jsx',
  'src/components/ui/ConfirmDialog.jsx',
  'src/components/ui/ErrorBoundary.jsx',
  'src/components/ui/StatusBadge.jsx',
  'src/i18n/index.jsx',
  'src/pages/AdminPages.jsx',
  'src/pages/Auth.jsx',
  'src/pages/ChatbotPage.jsx',
  'src/pages/DashboardHome.jsx',
  'src/pages/GoogleComplete.jsx',
  'src/pages/Landing.jsx',
  'src/pages/LectureScribePage.jsx',
  'src/pages/OralExamPage.jsx',
  'src/pages/Placeholders.jsx',
  'src/pages/StudentPredictionPage.jsx',
];

const untranslatedLiterals = new Set([
  'EduFusion', 'EduPredict', 'LectureScribe', 'العربية', 'https://www.youtube.com/watch?v=...',
]);

describe('translation catalogs', () => {
  it.each([
    ['EduPredict', ['nav.predict']],
    ['LectureScribe', ['nav.lecture', 'learner.tool.lecturescribe', 'learner.home.lecturescribe.title', 'bc.scribe', 'bf.feature.lecture_scribe']],
    ['Academic Chatbot', ['nav.chatbot', 'learner.tool.chatbot', 'learner.home.chatbot.title', 'chatbot.academic_chatbot', 'bf.feature.general_chat']],
    ['Quiz Generator', ['nav.quiz', 'learner.tool.quiz', 'learner.home.quiz.title', 'quiz.title', 'bc.feature.document_generation', 'bf.feature.question_generator']],
    ['Oral Exam', ['nav.oral', 'learner.tool.oral', 'learner.home.oral.title', 'oralExam.oral_exam', 'lectureScribe.oral_exam', 'bc.oral', 'bf.feature.oral_exam']],
  ])('keeps the product name %s in both locales', (name, keys) => {
    for (const lang of ['en', 'ar']) {
      for (const key of keys) expect(translate(lang, key), key).toBe(name);
    }
  });

  it('has matching keys, no duplicates and compatible interpolation', () => {
    const keys = (lang) => catalogs[lang].flatMap(Object.keys).sort();
    const en = keys('en');
    expect(new Set(en).size).toBe(en.length);
    expect(keys('ar')).toEqual(en);
    for (const key of en) {
      const english = translate('en', key);
      const arabic = translate('ar', key);
      expect(english.trim()).not.toBe('');
      expect(arabic.trim()).not.toBe('');
      expect(placeholders(arabic), key).toEqual(placeholders(english));
      for (const message of [english, arabic]) {
        expect(message.replace(/\{\w+\}/g, ''), key).not.toMatch(/[{}]/);
      }
    }
  });

  it('interpolates only supplied values and falls back safely', () => {
    expect(translate('ar', 'nav.step', { step: 2, label: 'EduPredict' })).toContain('EduPredict');
    expect(translate('unsupported', 'nav.chatbot')).toBe('Academic Chatbot');
    expect(translate('ar', 'unknown.key')).toBe('unknown.key');
    expect(translate('ar', 'constructor')).toBe('constructor');
  });

  it('uses safe presentation keys for known request failures', () => {
    expect(interfaceErrorKey({ response: { status: 403, data: { code: 'beta_budget_exhausted' } } }, 'fallback')).toBe('errors.budget');
    expect(interfaceErrorKey({ response: { status: 429 } }, 'fallback')).toBe('errors.rate');
    expect(interfaceErrorKey({ response: { status: 400, data: { error: 'provider diagnostic' } } }, 'fallback')).toBe('fallback');
  });

  it.each(auditedScreens)('keeps visible JSX copy in the catalogs for %s', (file) => {
    const source = readFileSync(resolve(file), 'utf8');
    const attributes = new Set(['alt', 'aria-label', 'title', 'placeholder', 'description']);
    const lint = new Linter().verify(source, {
      linterOptions: { reportUnusedDisableDirectives: 'off' },
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      plugins: { copy: { rules: { localized: { create(context) {
        const check = (node, value) => {
          if (/\p{L}/u.test(value) && !untranslatedLiterals.has(value.trim())) {
            context.report({ node, message: 'Move visible copy to the locale catalogs.' });
          }
        };
        return {
          JSXText: (node) => check(node, node.value),
          JSXAttribute: (node) => {
            if (attributes.has(node.name.name) && typeof node.value?.value === 'string') check(node.value, node.value.value);
          },
          CallExpression: (node) => {
            const key = node.arguments[0]?.value;
            if (['localize', 't'].includes(node.callee.name) && typeof key === 'string' && translate('en', key) === key) {
              context.report({ node, message: 'Unknown translation key ' + key });
            }
          },
        };
      } } } } },
      rules: { 'copy/localized': 'error' },
    });
    expect(lint).toEqual([]);
  });
});
