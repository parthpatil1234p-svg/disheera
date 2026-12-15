import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export const ROLE_NOTICE_KEY = 'disheera_role_notice';

interface RoleGuardProps {
  allowedRoles: Array<'student' | 'recruiter' | 'tpo'>;
  children: React.ReactNode;
}

/**
 * Enforces authentic cross-portal role restrictions matching production rules:
 * - Authenticated non-tester students are blocked from /recruiter-dashboard & /tpo-dashboard and redirected cleanly.
 * - Authenticated non-tester recruiters are blocked from /tpo-dashboard.
 * - Authenticated non-tester TPOs are blocked from /recruiter-dashboard.
 * - Super-tester account (tester@disheera.site) retains full unlocked multi-portal inspection access.
 */
export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles, children }) => {
  const { user, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isTester = Boolean(user?.email && user.email.toLowerCase() === 'tester@disheera.site');
  const rawRole = String(user?.role || '').toLowerCase();
  const userRole: 'student' | 'recruiter' | 'tpo' =
    rawRole === 'recruiter' ? 'recruiter' : rawRole === 'tpo' || rawRole === 'admin' ? 'tpo' : 'student';

  const isBlocked = Boolean(!loading && isAuthenticated && user && !isTester && !allowedRoles.includes(userRole));

  useEffect(() => {
    if (!isBlocked) return;
    if (userRole === 'student') {
      const targetMsg =
        location.pathname.includes('tpo')
          ? '🎓 Student accounts cannot access the institutional TPO portal. You have been redirected to your Student Dashboard.'
          : '🎓 Student accounts cannot access the company recruiter portal. You have been redirected to your Student Dashboard.';
      sessionStorage.setItem(ROLE_NOTICE_KEY, targetMsg);
      navigate('/dashboard', { replace: true });
      return;
    }
    if (userRole === 'recruiter') {
      sessionStorage.setItem(
        ROLE_NOTICE_KEY,
        '🏢 Recruiter accounts cannot access institutional TPO settings. Redirected to your Recruiter Cockpit.',
      );
      navigate('/recruiter-dashboard', { replace: true });
      return;
    }
    sessionStorage.setItem(
      ROLE_NOTICE_KEY,
      '🏛️ Campus TPO accounts are scoped to institutional placement analytics.',
    );
    navigate('/tpo-dashboard', { replace: true });
  }, [isBlocked, userRole, location.pathname, navigate]);

  if (isBlocked) return null;
  return <>{children}</>;
};

export default RoleGuard;
