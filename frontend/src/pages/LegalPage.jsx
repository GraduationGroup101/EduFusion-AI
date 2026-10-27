import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Brand from '../components/Brand';
import { LanguageToggle, useLanguage } from '../i18n';

const CONTACT = 'basemdaqarem1@gmail.com';
const UPDATED = { en: 'Last updated: 27 October 2026', ar: 'آخر تحديث: 27 أكتوبر 2026' };

// Plain statements of what EduFusion actually does with data. Keep them in
// step with the code: sessions, Google sign-in, chat expiry and AI providers.
const CONTENT = {
  privacy: {
    en: {
      title: 'Privacy Policy',
      intro: 'EduFusion is a graduation project of the Computer Engineering Department at the Islamic University of Gaza. This policy explains what we collect when you use it and why.',
      sections: [
        ['What we collect', [
          'Account details: your student ID or username, your name, and optionally an email address. PINs and passwords are stored only as salted hashes, never in readable form.',
          'Google sign-in, only if you choose it: your Google account identifier, name and verified email address. We do not receive your Google password or access other Google data.',
          'Academic records needed for predictions: course enrolment, assessment results and learning-activity counts.',
          'What you submit to the tools: questions to the chatbot, files and lecture links, practice answers, and Oral Exam answers and their transcripts.',
          'Session data: a random sign-in token in an httpOnly cookie, the browser name, and sign-in and last-activity times.',
        ]],
        ['How we use it', [
          'To sign you in, keep your account secure and show you your own data.',
          'To provide the learning tools you use: risk estimates, chatbot answers, transcripts, practice questions and oral exam feedback.',
          'We do not sell personal data and do not use it for advertising.',
        ]],
        ['Who processes it', [
          'Some tools send the content you submit to AI services that answer on our behalf (language, speech and transcription models). They receive only what is needed for that request.',
          'Access inside EduFusion follows your role: students see only their own records; administrators manage academic data for the project.',
        ]],
        ['How long we keep it', [
          'General chatbot conversations become unavailable 24 hours after their last message; each new message restarts that period. Expired records are deleted during periodic cleanup.',
          'Conversations, questions and notes saved with a lecture are kept until you clear them or remove the lecture from your library.',
          'Sign-in sessions end after inactivity and at most 30 days after sign-in; records of ended sessions are deleted during periodic cleanup, about a week after they end.',
          'Account and academic data are kept for the duration of the project unless you ask us to delete them.',
        ]],
        ['Your choices', [
          'You can sign out of any device and unlink Google from Account & security.',
          `To see, correct or delete your data, contact ${CONTACT}.`,
        ]],
      ],
    },
    ar: {
      title: 'سياسة الخصوصية',
      intro: 'EduFusion مشروع تخرّج من قسم هندسة الحاسوب في الجامعة الإسلامية بغزة. توضّح هذه السياسة ما نجمعه عند استخدامك له ولماذا.',
      sections: [
        ['ما الذي نجمعه', [
          'بيانات الحساب: رقمك الجامعي أو اسم المستخدم، واسمك، وبريد إلكتروني اختياري. الرموز السرية وكلمات المرور تُخزَّن مشفّرة بشكل لا يمكن قراءته.',
          'تسجيل الدخول بـ Google، فقط إذا اخترته: معرّف حسابك في Google واسمك وبريدك الموثّق. لا نستلم كلمة مرور Google ولا نصل إلى بياناتك الأخرى فيها.',
          'السجلات الأكاديمية اللازمة للتوقعات: التسجيل في المساقات ونتائج التقييمات وعدد الأنشطة التعليمية.',
          'ما ترسله إلى الأدوات: أسئلتك للمساعد، والملفات وروابط المحاضرات، وإجابات التدريب، وإجابات الامتحان الشفوي ونصوصها.',
          'بيانات الجلسة: رمز دخول عشوائي داخل ملف تعريف ارتباط محمي (httpOnly)، واسم المتصفح، ووقت الدخول وآخر نشاط.',
        ]],
        ['كيف نستخدمها', [
          'لتسجيل دخولك وحماية حسابك وعرض بياناتك أنت فقط.',
          'لتقديم أدوات التعلّم التي تستخدمها: تقدير المخاطر، وإجابات المساعد، والنصوص، وأسئلة التدريب، وتقييم الامتحان الشفوي.',
          'لا نبيع البيانات الشخصية ولا نستخدمها للإعلانات.',
        ]],
        ['من يعالجها', [
          'بعض الأدوات ترسل ما تكتبه إلى خدمات ذكاء اصطناعي تجيب نيابةً عنّا (نماذج اللغة والصوت والتفريغ النصي)، وتستلم فقط ما يلزم لذلك الطلب.',
          'الوصول داخل EduFusion حسب دورك: الطالب يرى سجلاته فقط، والمسؤولون يديرون البيانات الأكاديمية للمشروع.',
        ]],
        ['مدة الاحتفاظ', [
          'محادثات المساعد العامة تصبح غير متاحة بعد 24 ساعة من آخر رسالة فيها، وكل رسالة جديدة تبدأ هذه المدة من جديد. وتُحذف السجلات المنتهية أثناء التنظيف الدوري.',
          'المحادثات والأسئلة والملاحظات المحفوظة مع محاضرة تبقى حتى تمسحها أو تحذف المحاضرة من مكتبتك.',
          'جلسات الدخول تنتهي بعد عدم النشاط، وبحد أقصى 30 يوماً من الدخول، وتُحذف سجلات الجلسات المنتهية أثناء التنظيف الدوري بعد نحو أسبوع من انتهائها.',
          'بيانات الحساب والبيانات الأكاديمية تُحفظ طوال مدة المشروع ما لم تطلب حذفها.',
        ]],
        ['خياراتك', [
          'يمكنك الخروج من أي جهاز وإلغاء ربط Google من صفحة الحساب والأمان.',
          `للاطلاع على بياناتك أو تصحيحها أو حذفها تواصل معنا على ${CONTACT}.`,
        ]],
      ],
    },
  },
  terms: {
    en: {
      title: 'Terms of Service',
      intro: 'By using EduFusion you agree to these terms. EduFusion is an academic graduation project, provided to support learning.',
      sections: [
        ['Your account', [
          'Keep your PIN or password private and sign out on shared devices. You are responsible for activity on your account.',
          'Use only your own account and your own academic identity.',
        ]],
        ['Acceptable use', [
          'Do not try to access other people’s data, disrupt the service, or upload content you have no right to share.',
          'Do not use the tools to cheat in graded assessments or to break your university’s rules.',
        ]],
        ['AI results', [
          'Risk estimates, chatbot answers, transcripts, practice questions and exam feedback are generated automatically and can be wrong. They are not official grades or university decisions.',
          'Check important information with your instructors or the university.',
        ]],
        ['Availability', [
          'The service is provided as is, as part of a student project, without guarantees of availability. Features may change or be removed.',
          'We may suspend accounts that misuse the service.',
        ]],
        ['Contact', [
          `Questions about these terms: ${CONTACT}.`,
        ]],
      ],
    },
    ar: {
      title: 'شروط الاستخدام',
      intro: 'باستخدامك EduFusion فأنت توافق على هذه الشروط. EduFusion مشروع تخرّج أكاديمي هدفه دعم التعلّم.',
      sections: [
        ['حسابك', [
          'حافظ على سرية رمزك أو كلمة مرورك، وسجّل الخروج على الأجهزة المشتركة. أنت مسؤول عن النشاط الذي يتم من حسابك.',
          'استخدم حسابك وهويتك الأكاديمية أنت فقط.',
        ]],
        ['الاستخدام المقبول', [
          'لا تحاول الوصول إلى بيانات غيرك أو تعطيل الخدمة أو رفع محتوى لا يحق لك مشاركته.',
          'لا تستخدم الأدوات للغش في التقييمات المحتسبة أو لمخالفة أنظمة جامعتك.',
        ]],
        ['نتائج الذكاء الاصطناعي', [
          'تقديرات المخاطر وإجابات المساعد والنصوص وأسئلة التدريب وتقييم الامتحان تُنتج آلياً وقد تكون خاطئة، وليست علامات رسمية أو قرارات جامعية.',
          'تحقّق من المعلومات المهمة مع مدرّسيك أو الجامعة.',
        ]],
        ['توفّر الخدمة', [
          'تُقدَّم الخدمة كما هي ضمن مشروع طلابي، بدون ضمان لتوفّرها الدائم، وقد تتغير الميزات أو تُزال.',
          'قد نوقف الحسابات التي تسيء استخدام الخدمة.',
        ]],
        ['التواصل', [
          `للأسئلة حول هذه الشروط: ${CONTACT}.`,
        ]],
      ],
    },
  },
};

export default function LegalPage({ kind }) {
  const { lang, dir } = useLanguage();
  const page = CONTENT[kind][lang];
  // Opening a policy from a link lower on another page, or switching between
  // the two policies, must start at the heading, not at the old scroll position.
  useEffect(() => { window.scrollTo(0, 0); }, [kind]);
  return (
    <div dir={dir} lang={lang} className="min-h-screen bg-primary px-5 py-8 sm:px-8">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
        <Link to="/" aria-label="EduFusion home"><Brand /></Link>
        <LanguageToggle />
      </div>
      <main className="mx-auto max-w-3xl py-10" aria-labelledby="legal-heading">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-light-accent/55 hover:text-light-accent">
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />{lang === 'ar' ? 'العودة للرئيسية' : 'Back to home'}
        </Link>
        <h1 id="legal-heading" className="mt-6 font-display text-3xl font-bold text-light-accent">{page.title}</h1>
        <p className="mt-2 text-xs text-light-accent/50">{UPDATED[lang]}</p>
        <p className="mt-6 leading-relaxed text-light-accent/75">{page.intro}</p>
        {page.sections.map(([heading, items]) => (
          <section key={heading} className="mt-8">
            <h2 className="text-lg font-semibold text-light-accent">{heading}</h2>
            <ul className="mt-3 list-disc space-y-2 ps-5 leading-relaxed text-light-accent/75">
              {items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </section>
        ))}
        <nav className="mt-12 flex gap-4 border-t border-border pt-6 text-sm" aria-label={lang === 'ar' ? 'روابط قانونية' : 'Legal'}>
          <Link to="/privacy" className="text-secondary hover:underline">{CONTENT.privacy[lang].title}</Link>
          <Link to="/terms" className="text-secondary hover:underline">{CONTENT.terms[lang].title}</Link>
        </nav>
      </main>
    </div>
  );
}
