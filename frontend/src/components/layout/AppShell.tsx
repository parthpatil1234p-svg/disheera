import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Briefcase,
  Building2,
  Compass,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Phone,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import ModalSheet from '@/components/ui/ModalSheet';
import GlassDock, { type DockItem } from '@/components/ui/GlassDock';
import { ROLE_NOTICE_KEY } from '@/components/RoleGuard';
import { useAuth } from '@/context/AuthContext';
import { useDisheera } from '@/state/DisheeraStore';
import { api } from '@/services/api';

interface AppShellProps {
  onOpenSearch: () => void;
  children: React.ReactNode;
}

export function AppShell({ onOpenSearch, children }: AppShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { state, computed } = useDisheera();
  const [roleNotice, setRoleNotice] = useState<string | null>(null);

  const isTester = Boolean(user?.email && user.email.toLowerCase() === 'tester@disheera.site');
  const activeRole = String(user?.role || '').toLowerCase();

  useEffect(() => {
    try {
      const msg = sessionStorage.getItem(ROLE_NOTICE_KEY);
      if (msg) {
        setRoleNotice(msg);
        sessionStorage.removeItem(ROLE_NOTICE_KEY);
      }
    } catch {
      // ignore session storage errors
    }
  }, [location.pathname]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'assistant' | 'user'; text: string }>>([
    {
      role: 'assistant',
      text: 'Welcome to Disheera AI Mentor. Ask about your Readiness score, pending skills, Week sprints, or ATS match.',
    },
  ]);

  const basePath = location.pathname;

  const primaryLinks = [
    { label: 'Career Tracks', route: '/recommendations' },
    { label: 'Weekly Sprints', route: '/roadmap' },
    { label: 'Career Passport', route: '/passport' },
    { label: 'Market Radar', route: '/jobs' },
    { label: 'Resume Studio', route: '/resume-builder' },
  ];

  const portalSwitchers = [
    { label: 'Student', route: '/dashboard', activeRoutes: ['/dashboard', '/assessment', '/quiz', '/resume-builder'] },
    { label: 'Recruiter', route: '/recruiter-dashboard', activeRoutes: ['/recruiter-dashboard'] },
    { label: 'Campus TPO', route: '/tpo-dashboard', activeRoutes: ['/tpo-dashboard', '/tpo-login'] },
  ];

  // Strict portal isolation: Admin Console runs separately at :5501 / admin.disheera.site
  const dockItems: DockItem[] = [
    { title: 'Overview', icon: Compass, active: basePath === '/', onClick: () => navigate('/') },
    { title: 'Student Cockpit', icon: UserCheck, active: basePath === '/dashboard', onClick: () => navigate('/dashboard') },
    { title: 'Recruiter Radar', icon: Briefcase, active: basePath === '/recruiter-dashboard', onClick: () => navigate('/recruiter-dashboard') },
    { title: 'TPO Cockpit', icon: Building2, active: basePath === '/tpo-dashboard', onClick: () => navigate('/tpo-dashboard') },
  ];

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setChatInput('');

    let reply = '';
    if (isAuthenticated) {
      try {
        const res = await api.post('/chat/message', { message: trimmed });
        reply = res?.data?.reply || res?.reply || res?.message || '';
      } catch {
        // Fallback smoothly to local telemetry reply
      }
    }

    if (!reply) {
      const q = trimmed.toLowerCase();
      const lockedSkills = state.skills.filter((s) => s.status === 'Locked').map((s) => s.name);
      if (q.includes('ats') || q.includes('resume')) {
        reply = `Your synced ATS Resume score is ${computed.atsScore}% across ${computed.verifiedSkillCount} verified skills. Open Resume Studio to tailor to a target JD.`;
      } else if (q.includes('week') || q.includes('sprint') || q.includes('roadmap')) {
        reply = `Active track "${state.activeTrackKey}": ${computed.completedWeeksCount}/${computed.totalWeeksCount} weeks cleared. Pass a weekly quiz >=70% to unlock the next sprint.`;
      } else if (lockedSkills.length > 0) {
        reply = `Readiness Index is ${computed.readinessScore}% (CMS ${computed.cmsScore}/1000). Next step: verify ${lockedSkills.join(', ')} in the 90s Quiz.`;
      } else {
        reply = `All ${computed.verifiedSkillCount} tracked skills are verified (CMS ${computed.cmsScore}/1000)! Keep applying via Market Radar.`;
      }
    }

    setChatMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#334155]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[1200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#2563EB] focus:text-white focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Stitch Notch Floating Navbar with Real Disheera Logo */}
      <header className="sticky top-0 z-50 px-3 sm:px-6 pt-3">
        <div className="max-w-[1400px] mx-auto rounded-full bg-white/95 backdrop-blur-md border border-[#E2E8F0] shadow-[0_8px_20px_rgba(15,23,42,0.06)] px-4 sm:px-6 h-16 sm:h-[68px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 text-left cursor-pointer min-h-[44px]"
            >
              <img
                src="/assets/logo.svg"
                alt="Disheera logo"
                className="w-9 h-9 rounded-xl object-contain shrink-0 border border-[#E2E8F0] bg-white p-0.5"
              />
              <span className="min-w-0">
                <span className="block font-heading text-base font-extrabold text-[#0F172A] leading-tight">
                  Disheera
                </span>
                <span className="hidden xl:block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                  Career Portal
                </span>
              </span>
            </button>
          </div>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
            {primaryLinks.map((link) => {
              const active = basePath === link.route;
              return (
                <button
                  key={link.route}
                  type="button"
                  onClick={() => navigate(link.route)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold border border-[#DBEAFE]'
                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Open global page and popup finder"
              className="min-h-[40px] px-3 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#475569] inline-flex items-center gap-2 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#2563EB]" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden md:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0]">
                Ctrl+K
              </kbd>
            </button>

            <div className="hidden xl:flex items-center rounded-full bg-[#F1F5F9] border border-[#E2E8F0] p-1 gap-0.5">
              {portalSwitchers.map((p) => {
                const isActive = p.activeRoutes.includes(basePath);
                const isRestrictedForRole =
                  Boolean(isAuthenticated && !isTester) &&
                  ((activeRole === 'student' && p.route !== '/dashboard') ||
                    (activeRole === 'recruiter' && p.route === '/tpo-dashboard'));
                return (
                  <button
                    key={p.route}
                    type="button"
                    onClick={() => navigate(p.route)}
                    title={isRestrictedForRole ? 'Restricted for your active account role' : `Switch to ${p.label}`}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                      isActive ? 'bg-[#2563EB] text-white' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {isRestrictedForRole && <Lock className="w-3 h-3 opacity-60" />}
                    {p.label}
                  </button>
                );
              })}
            </div>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                aria-label="Sign out"
                className="hidden sm:inline-flex min-h-[40px] px-3.5 rounded-full border border-[#E2E8F0] bg-white text-[#334155] text-xs font-semibold hover:bg-[#F8FAFC] items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="hidden sm:inline-flex min-h-[40px] px-4 rounded-full bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] items-center cursor-pointer whitespace-nowrap"
              >
                Get Started Free
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="lg:hidden w-11 h-11 rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden mt-2 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_12px_24px_rgba(15,23,42,0.08)] p-3 space-y-2">
            <div className="grid grid-cols-1 gap-1">
              {primaryLinks.map((link) => (
                <button
                  key={link.route}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate(link.route);
                  }}
                  className={`min-h-[44px] px-3 rounded-lg text-left text-sm font-semibold cursor-pointer ${
                    basePath === link.route
                      ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {link.label}
                </button>
              ))}
            </div>
            <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap gap-1.5">
              {portalSwitchers.map((p) => (
                <button
                  key={p.route}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate(p.route);
                  }}
                  className="min-h-[44px] px-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/login');
                }}
                className="min-h-[44px] px-4 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {roleNotice && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs sm:text-sm font-semibold text-[#92400E] flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
              <span>{roleNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setRoleNotice(null)}
              aria-label="Dismiss role alert"
              className="p-1 rounded-lg hover:bg-[#FEF3C7] text-[#92400E] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {children}
      </main>

      {/* VengeanceUI GlassDock Role Switcher Strip */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pb-4 flex flex-col items-center gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#475569]">
          Quick Role Dock · Student / Recruiter / Campus TPO
        </span>
        <GlassDock items={dockItems} />
      </div>

      <footer className="bg-white border-t border-[#E2E8F0] mt-6">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-8 pb-20 md:pb-10 md:pr-64 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div>
            <div className="font-heading font-bold text-[#0F172A] flex items-center gap-2.5 mb-2">
              <img
                src="/assets/logo.svg"
                alt="Disheera logo"
                className="w-7 h-7 rounded-lg object-contain border border-[#E2E8F0] bg-white p-0.5"
              />
              Disheera
            </div>
            <p className="text-xs text-[#475569] m-0 max-w-sm leading-relaxed">
              Verified skill roadmaps, real-time Market Radar, and cryptographic Career Passports for learners, TPOs, and employers.
            </p>
          </div>
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569] mb-2">
              Portals &amp; Subpages
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-[#334155]">
              {[
                ['Dashboard', '/dashboard'],
                ['Assessment', '/assessment'],
                ['Resume Studio', '/resume-builder'],
                ['Verify ID', '/verify'],
                ['Checkout', '/razorpay-checkout'],
                ['TPO Login', '/tpo-login'],
              ].map(([label, r]) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => navigate(r)}
                  className="hover:text-[#2563EB] cursor-pointer min-h-[32px]"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569] mb-2">
              Governance &amp; Trust
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-[#334155]">
              {[
                ['Privacy Policy', '/privacy'],
                ['Terms of Service', '/terms'],
                ['Security', '/security'],
                ['WhatsApp Support', '/support'],
              ].map(([label, r]) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => navigate(r)}
                  className={`cursor-pointer min-h-[32px] ${
                    label === 'WhatsApp Support' ? 'text-[#047857] font-semibold hover:underline' : 'hover:text-[#2563EB]'
                  }`}
                >
                  {label}
                </button>
              ))}
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#475569]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" /> DPDP 2023 Compliant
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Global Floating Voice Support Agent & AI Career Mentor Widgets */}
      <div className="fixed bottom-4 right-4 z-[900] flex flex-col items-end gap-2.5">
        {chatOpen && (
          <div
            role="dialog"
            aria-label="AI Career Mentor Chat"
            className="w-[min(340px,calc(100vw-2rem))] rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_20px_45px_-12px_rgba(15,23,42,0.14)] overflow-hidden"
          >
            <div className="px-4 py-3 bg-[#FFFFFF] border-b border-[#E2E8F0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#2563EB]" />
                <span className="font-heading text-sm font-bold text-[#0F172A]">
                  Disheera AI Mentor
                </span>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                aria-label="Close AI mentor chat"
                className="w-9 h-9 rounded-lg border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 space-y-2 max-h-56 overflow-y-auto bg-[#F8FAFC]">
              {chatMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-xl text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#2563EB] text-white ml-6'
                      : 'bg-white border border-[#E2E8F0] text-[#334155] mr-6'
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>
            <form onSubmit={handleSendChat} className="p-2.5 bg-white border-t border-[#E2E8F0] flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask about roadmaps..."
                aria-label="Ask AI mentor"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
              <button
                type="submit"
                aria-label="Send chat message"
                className="w-10 h-10 rounded-lg bg-[#2563EB] text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceModalOpen(true)}
            aria-label="Open Voice Support Agent"
            className="min-h-[44px] px-4 rounded-full bg-[#2563EB] text-white text-xs font-semibold shadow-[0_4px_12px_rgba(37,99,235,0.22)] hover:bg-[#1D4ED8] inline-flex items-center gap-2 cursor-pointer"
          >
            <Phone className="w-4 h-4" />
            <span className="hidden sm:inline">Voice Guide</span>
          </button>
          <button
            type="button"
            onClick={() => setChatOpen((v) => !v)}
            aria-label="Toggle AI Mentor Chat"
            className="min-h-[44px] px-4 rounded-full bg-[#4338CA] text-white text-xs font-semibold shadow-[0_4px_12px_rgba(67,56,202,0.22)] hover:bg-[#3730A3] inline-flex items-center gap-2 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span>AI Mentor</span>
          </button>
        </div>
      </div>

      {/* Light-Theme Voice Support Agent Modal */}
      <ModalSheet
        open={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        kicker="VOICE SUPPORT AGENT · LIVE ASSISTANCE"
        title="Disheera Live Voice Guide"
        size="md"
        footer={
          <button
            type="button"
            onClick={() => setVoiceModalOpen(false)}
            className="min-h-[44px] px-4 rounded-lg bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
          >
            End Session
          </button>
        }
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center gap-3">
            <span className="w-11 h-11 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </span>
            <div>
              <div className="font-heading font-bold text-[#0F172A]">Hindi / English Voice Guidance</div>
              <div className="text-xs text-[#475569]">
                Readiness {computed.readinessScore}% · Direct WhatsApp helpline +91 74990 85045.
              </div>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-mono text-[#334155]">
            Transcript: &ldquo;Your {state.activeTrackKey} sprint has {computed.completedWeeksCount}/{computed.totalWeeksCount} weeks complete. Complete Concept Check to unlock next week.&rdquo;
          </div>
        </div>
      </ModalSheet>
    </div>
  );
}

export default AppShell;
