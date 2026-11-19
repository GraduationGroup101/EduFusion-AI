const nodemailer = require('nodemailer');

// Any SMTP provider works (Gmail with an app password, Brevo, Resend, ...).
const mailConfig = (env = process.env) => {
  const host = String(env.SMTP_HOST || '').trim();
  const from = String(env.MAIL_FROM || '').trim();
  return {
    configured: Boolean(host && from),
    host,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === 'true',
    user: String(env.SMTP_USER || '').trim(),
    pass: String(env.SMTP_PASS || ''),
    from,
  };
};

let transport = null;
const defaultSend = async (message) => {
  const config = mailConfig();
  transport ??= nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    ...(config.user ? { auth: { user: config.user, pass: config.pass } } : {}),
    // Mail is plain text we compose; never let message fields reach files or URLs.
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  await transport.sendMail({ from: config.from, ...message });
};

let sender = defaultSend;
/** Tests replace the transport; production sends through SMTP. */
const setMailSender = (fn) => { sender = fn || defaultSend; transport = null; };

// Outside production, without SMTP, codes are printed so local sign-up works.
const developmentFallback = (env = process.env) => !mailConfig(env).configured && env.NODE_ENV === 'development';
const mailAvailable = (env = process.env) => mailConfig(env).configured || developmentFallback(env) || sender !== defaultSend;

const CODE_COPY = {
  en: {
    subject: (code) => `${code} is your EduFusion verification code`,
    text: (code) => `Your EduFusion verification code is ${code}.\n\nIt expires in 10 minutes. If you did not try to create an EduFusion account, ignore this email.`,
  },
  ar: {
    subject: (code) => `${code} رمز التحقق الخاص بك في EduFusion`,
    text: (code) => `رمز التحقق الخاص بك في EduFusion هو ${code}.\n\nينتهي خلال 10 دقائق. إذا لم تحاول إنشاء حساب في EduFusion فتجاهل هذه الرسالة.`,
  },
};
const EXISTING_COPY = {
  en: {
    subject: 'Your EduFusion account',
    text: 'Someone tried to create an EduFusion account with this email address, but it already belongs to an account. Sign in with your student ID and PIN, or reset your PIN from the account page.\n\nIf this was not you, ignore this email.',
  },
  ar: {
    subject: 'حسابك في EduFusion',
    text: 'حاول أحدهم إنشاء حساب في EduFusion بهذا البريد، لكنه مرتبط بحساب موجود. سجّل الدخول برقمك الجامعي ورمزك السري.\n\nإذا لم تكن أنت، فتجاهل هذه الرسالة.',
  },
};

const sendVerificationCode = async (to, code, lang = 'en') => {
  const copy = CODE_COPY[lang] || CODE_COPY.en;
  if (developmentFallback() && sender === defaultSend) {
    console.log(`[dev mail] verification code for ${to}: ${code}`);
    return;
  }
  await sender({ to, subject: copy.subject(code), text: copy.text(code) });
};

const sendAlreadyRegistered = async (to, lang = 'en') => {
  const copy = EXISTING_COPY[lang] || EXISTING_COPY.en;
  if (developmentFallback() && sender === defaultSend) {
    console.log(`[dev mail] ${to} already has an account`);
    return;
  }
  await sender({ to, subject: copy.subject, text: copy.text });
};

const sendBetaInvitation = async (to, link, lang = 'en', expiresAt) => {
  if (process.env.PRIVATE_BETA_MAIL_ENABLED !== 'true') throw new Error('Beta mail is disabled');
  const arabic = lang === 'ar';
  const expiry = new Date(expiresAt).toISOString();
  await sender({
    to,
    subject: arabic ? 'دعوة تجربة EduFusion' : 'Your EduFusion beta invitation',
    text: arabic
      ? `الدعوة صالحة لمدة 72 ساعة من إصدارها وتنتهي في ${expiry}. فعّلها بحساب Google المعتمد. تبدأ التجربة لمدة سبعة أيام عند التفعيل. أدوات الذكاء الاصطناعي تنتظر الإطلاق.\n\n${link}`
      : `Invitations are valid for 72 hours from issue. This invitation expires at ${expiry}. Activate using your approved Google account. Your seven-day trial starts on activation. AI tools are awaiting launch.\n\n${link}`,
  });
};

const accountSetupMailAvailable = () => mailConfig().configured || sender !== defaultSend;
const sendAccountSetup = (to, link, lang, expiresAt) => {
  const expires = new Date(expiresAt).toISOString();
  return sender({ to,
    subject: lang === 'ar' ? 'إعداد حساب EduFusion' : 'Set up your EduFusion account',
    text: lang === 'ar'
      ? `تم قبول طلبك للوصول المبكر. استخدم حساب Google المطابق لبريدك لإعداد حسابك. ينتهي الرابط في ${expires}.\n\n${link}`
      : `Your Early Access application was approved. Use the Google account matching this email to set up your account. This link expires at ${expires}.\n\n${link}`,
  });
};

module.exports = { mailConfig, mailAvailable, setMailSender, sendVerificationCode, sendAlreadyRegistered, sendBetaInvitation, accountSetupMailAvailable, sendAccountSetup };
