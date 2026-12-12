import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider, useLanguage, useT } from './i18n';
import ProtectedRoute from './components/auth/ProtectedRoute';
import BrandedLoader from './components/ui/BrandedLoader';
import Landing from './pages/Landing';
import { lazy, Suspense } from 'react';
const Auth = lazy(() => import('./pages/Auth'));
const DashboardLayout = lazy(() => import('./components/layout/DashboardLayout'));
const DashboardHome = lazy(() => import('./pages/DashboardHome'));
const ChatbotPage = lazy(() => import('./pages/ChatbotPage'));
const StudentPredictionPage = lazy(() => import('./pages/StudentPredictionPage'));
const LectureScribePage = lazy(() => import('./pages/LectureScribePage'));
const OralExamPage = lazy(() => import('./pages/OralExamPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const GoogleComplete = lazy(() => import('./pages/GoogleComplete'));
const LearnerSignup = lazy(() => import('./pages/LearnerSignup'));
const EduPredictInstitutions = lazy(() => import('./pages/EduPredictInstitutions'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const namedPage = (loader, name) => lazy(() => loader().then((module) => ({ default: module[name] })));
const BetaToolRoute = namedPage(() => import('./components/beta/BetaRoutes'), 'BetaToolRoute');
const AcademicClockPage = namedPage(() => import('./pages/AdminPages'), 'AcademicClockPage');
const AtRiskStudentsPage = namedPage(() => import('./pages/AdminPages'), 'AtRiskStudentsPage');
const ChatbotFilesPage = namedPage(() => import('./pages/AdminPages'), 'ChatbotFilesPage');
const AIToolPage = namedPage(() => import('./pages/Placeholders'), 'AIToolPage');
const QuestionGeneratorPage = namedPage(() => import('./pages/Placeholders'), 'QuestionGeneratorPage');
const BetaActivate = namedPage(() => import('./pages/BetaPages'), 'BetaActivate');
const EarlyAccessOnboard = namedPage(() => import('./pages/BetaPages'), 'EarlyAccessOnboard');
const EarlyAccessAccount = namedPage(() => import('./pages/BetaPages'), 'EarlyAccessAccount');
const BetaAccount = namedPage(() => import('./pages/BetaPages'), 'BetaAccount');
const AdminBeta = namedPage(() => import('./pages/BetaPages'), 'AdminBeta');
const BetaAdminReports = lazy(()=>import('./pages/BetaAdminReports'));
const BetaFeedbackAdmin = lazy(()=>import('./pages/BetaFeedbackAdmin'));
const BetaFeedback = lazy(()=>import('./components/beta/BetaFeedback'));
const adminPage = (page) => <ProtectedRoute allowedRoles={['admin']}>{page}</ProtectedRoute>;

// LectureScribe used to live at /dashboard/youtube. Old bookmarks and Oral Exam
// deep links (?job=&tool=) keep their query and hash on the way to the new path.
export function LegacyLectureScribeRedirect() {
  const { search, hash } = useLocation();
  return <Navigate replace to={{ pathname: '/dashboard/lecturescribe', search, hash }} />;
}

function AppContent() {
  const { dir } = useLanguage();
  const t = useT();
  return (
    <AuthProvider>
      <BrowserRouter>
        {/* Public and shell chunks: a full-screen branded loader. Pages inside the
            workspace have their own Suspense in DashboardLayout so the shell stays. */}
        <Suspense fallback={<BrandedLoader variant="screen" label={t('shell.loading')} />}>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/beta/request" element={<Auth mode="early-access" />} />
          <Route path="/beta/activate" element={<BetaActivate />} />
          <Route path="/beta/onboard" element={<EarlyAccessOnboard />} />
          <Route path="/beta/account" element={<EarlyAccessAccount />} />
          <Route path="/auth/google/complete" element={<LearnerSignup />} />
          <Route path="/register/student" element={<GoogleComplete />} />
          <Route path="/privacy" element={<LegalPage kind="privacy" />} />
          <Route path="/terms" element={<LegalPage kind="terms" />} />

          {/* Protected */}
          <Route path="/dashboard" element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }>
            <Route index element={<BetaToolRoute tool="account"><DashboardHome /></BetaToolRoute>} />
            <Route path="chatbot" element={<BetaToolRoute tool="chat"><ChatbotPage /></BetaToolRoute>} />
            <Route path="my-prediction" element={<ProtectedRoute allowedRoles={['student']}><StudentPredictionPage /></ProtectedRoute>} />
            {/* Public learners see what EduPredict offers institutions; the API refuses them predictions. */}
            <Route path="edupredict" element={<ProtectedRoute allowedRoles={['learner']}><EduPredictInstitutions /></ProtectedRoute>} />
            <Route path="admin/at-risk" element={adminPage(<AtRiskStudentsPage />)} />
            <Route path="admin/beta" element={adminPage(<AdminBeta />)} />
            <Route path="admin/beta-feedback" element={adminPage(<BetaFeedbackAdmin />)} />
            <Route path="admin/beta-reports" element={adminPage(<BetaAdminReports />)} />
            <Route path="beta" element={<BetaAccount />} />
            <Route path="beta/feedback" element={<BetaFeedback />} />
            <Route path="admin/clock" element={adminPage(<AcademicClockPage />)} />
            <Route path="admin/chatbot-files" element={adminPage(<ChatbotFilesPage />)} />
            <Route path="ai-tool" element={adminPage(<AIToolPage />)} />
            <Route path="question-gen" element={<BetaToolRoute tool="question"><QuestionGeneratorPage /></BetaToolRoute>} />
            <Route path="lecturescribe" element={<BetaToolRoute tool="lecture"><LectureScribePage /></BetaToolRoute>} />
            <Route path="youtube/*" element={<LegacyLectureScribeRedirect />} />
            <Route path="oral-exam" element={<BetaToolRoute tool="oral"><OralExamPage /></BetaToolRoute>} />
            <Route path="account" element={<AccountPage />} />
            {/* A mistyped workspace link lands on the dashboard, not the public homepage. */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>

          {/* Unknown paths land on the public home rather than a hard 404 */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster
        position={dir === 'rtl' ? 'top-left' : 'top-right'}
        toastOptions={{
          style: {
            background: '#FFFFFF',
            color: '#193C37',
            border: '1px solid rgba(8,127,117,0.35)',
            fontFamily: 'DM Sans, IBM Plex Sans Arabic, sans-serif',
            fontSize: '14px',
            direction: dir,
          },
          success: { iconTheme: { primary: '#087F75', secondary: '#FFFFFF' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#FFFFFF' } },
        }}
      />
    </AuthProvider>
  );
}

export default function App() {
  return <LanguageProvider><AppContent /></LanguageProvider>;
}
