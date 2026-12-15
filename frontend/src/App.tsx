import React, { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { DisheeraProvider } from '@/state/DisheeraStore';
import AppShell from '@/components/layout/AppShell';
import MaintenanceGuard from '@/components/MaintenanceGuard';
import RoleGuard from '@/components/RoleGuard';
import SearchModal from '@/components/ui/SearchModal';
import { ALL_ROUTES } from '@/data/siteCatalog';

import { LandingPage } from '@/pages/LandingPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { AssessmentPage } from '@/pages/AssessmentPage';
import { QuizPage } from '@/pages/QuizPage';
import { RoadmapPage } from '@/pages/RoadmapPage';
import { PassportPage } from '@/pages/PassportPage';
import { ResumeStudioPage } from '@/pages/ResumeStudioPage';
import { RecommendationsPage } from '@/pages/RecommendationsPage';
import { RecruiterCockpitPage } from '@/pages/RecruiterCockpitPage';
import { TpoDashboardPage } from '@/pages/TpoDashboardPage';
import { TpoLoginPage } from '@/pages/TpoLoginPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { JobsPage } from '@/pages/JobsPage';
import { VerifyPage } from '@/pages/VerifyPage';
import { AuthPage } from '@/pages/AuthPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { TermsPage } from '@/pages/TermsPage';
import { PrivacyPage } from '@/pages/PrivacyPage';
import { SecurityPage } from '@/pages/SecurityPage';
import { SupportPage } from '@/pages/SupportPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const RouterWorkspace: React.FC = () => {
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);

  const quickPopups = [
    { id: 'qp-skills', label: 'Manage Skills Modal (Dashboard)', group: 'Student', onTrigger: () => navigate('/dashboard') },
    { id: 'qp-video', label: 'Focus Video Chamber (Roadmap)', group: 'Student', onTrigger: () => navigate('/roadmap') },
    { id: 'qp-wa', label: 'WhatsApp Study Notes Dispatch (Roadmap)', group: 'Student', onTrigger: () => navigate('/roadmap') },
    { id: 'qp-whatif', label: 'What-If Simulator (Recommendations)', group: 'Student', onTrigger: () => navigate('/recommendations') },
    { id: 'qp-qr', label: 'Passport QR ShareSheet', group: 'Passport', onTrigger: () => navigate('/passport') },
    { id: 'qp-tpo', label: 'GHRCEM Student Dossier & NAAC Export', group: 'TPO', onTrigger: () => navigate('/tpo-dashboard') },
  ];

  return (
    <AppShell onOpenSearch={() => setSearchOpen(true)}>
      <MaintenanceGuard />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/index.html" element={<LandingPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/dashboard.html" element={<DashboardPage />} />
        <Route path="/assessment" element={<AssessmentPage />} />
        <Route path="/assessment.html" element={<AssessmentPage />} />
        <Route path="/quiz" element={<QuizPage />} />
        <Route path="/quiz.html" element={<QuizPage />} />
        <Route path="/roadmap" element={<RoadmapPage />} />
        <Route path="/roadmap.html" element={<RoadmapPage />} />
        <Route path="/passport" element={<PassportPage />} />
        <Route path="/passport.html" element={<PassportPage />} />
        <Route path="/resume-builder" element={<ResumeStudioPage />} />
        <Route path="/resume-builder.html" element={<ResumeStudioPage />} />
        <Route path="/recommendations" element={<RecommendationsPage />} />
        <Route path="/recommendations.html" element={<RecommendationsPage />} />
        <Route path="/recruiter-dashboard" element={<RoleGuard allowedRoles={['recruiter']}><RecruiterCockpitPage /></RoleGuard>} />
        <Route path="/recruiter-dashboard.html" element={<RoleGuard allowedRoles={['recruiter']}><RecruiterCockpitPage /></RoleGuard>} />
        <Route path="/tpo-dashboard" element={<RoleGuard allowedRoles={['tpo']}><TpoDashboardPage /></RoleGuard>} />
        <Route path="/tpo-dashboard.html" element={<RoleGuard allowedRoles={['tpo']}><TpoDashboardPage /></RoleGuard>} />
        <Route path="/tpo-login" element={<TpoLoginPage />} />
        <Route path="/tpo-login.html" element={<TpoLoginPage />} />
        <Route path="/razorpay-checkout" element={<CheckoutPage />} />
        <Route path="/razorpay-checkout.html" element={<CheckoutPage />} />
        <Route path="/jobs" element={<JobsPage />} />
        <Route path="/jobs.html" element={<JobsPage />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/verify.html" element={<VerifyPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/login.html" element={<AuthPage />} />
        <Route path="/register" element={<AuthPage />} />
        <Route path="/register.html" element={<AuthPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/reset-password.html" element={<ResetPasswordPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/terms.html" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/privacy.html" element={<PrivacyPage />} />
        <Route path="/security" element={<SecurityPage />} />
        <Route path="/security.html" element={<SecurityPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/support.html" element={<SupportPage />} />
        <Route path="/404" element={<NotFoundPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <SearchModal
        open={searchOpen}
        onOpenChange={setSearchOpen}
        routes={ALL_ROUTES}
        quickPopups={quickPopups}
        onNavigate={(r) => navigate(r)}
      />
    </AppShell>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <DisheeraProvider>
        <BrowserRouter>
          <ScrollToTop />
          <RouterWorkspace />
        </BrowserRouter>
      </DisheeraProvider>
    </AuthProvider>
  );
};

export default App;
