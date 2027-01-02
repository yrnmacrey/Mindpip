import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  LayoutDashboard,
  CalendarDays,
  Brain,
  BarChart3,
  MessageSquare,
  CheckSquare,
  Clock,
  CalendarClock,
  ShieldAlert,
  Library,
  FileDown,
  Settings,
  Terminal,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Users,
  HelpCircle,
  ArrowLeftRight,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Plus,
  Mic,
  FileText,
  Sparkles,
  FlaskConical,
} from 'lucide-react';
import { AppProvider, useApp } from './contexts/AppContext';
import type { NavSection } from './types/mindpip';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MindpipWordmark } from './components/MindpipWordmark';
import { SplashIntro } from './components/SplashIntro';
import { MaintenanceScreen } from './components/MaintenanceScreen';
import { AuthGate } from './components/AuthGate';
import { DeskStatusBar } from './components/DeskStatusBar';
import { StreakPetWidget } from './components/StreakPetWidget';
import { FloatingStreakDog } from './components/FloatingStreakDog';
import { computeJournalingDates } from './lib/streakPet';
import { isCoverRecipe, pickNextUnusedCoverRecipe } from './lib/covers';
import { JournalWorkspace } from './components/JournalWorkspace';
import { BacktestView } from './components/BacktestView';
import { OverviewView } from './components/OverviewView';
import { TradesView, type TradesInitialFilter } from './components/TradesView';
import { CalendarView } from './components/CalendarView';
import { PsychologyView } from './components/PsychologyView';
import { AnalyticsView } from './components/AnalyticsView';
import { AiCoachView } from './components/AiCoachView';
import { ChecklistsView } from './components/ChecklistsView';
import { GuardrailsView, SessionsView, StrategiesView } from './components/PlanningView';
import { WeeklyPrepView } from './components/WeeklyPrepView';
import { ReportsView, SettingsView } from './components/ReportsSettingsView';
import { DeveloperConsole } from './components/DeveloperConsole';
import { CommunityView } from './components/community/CommunityView';
import {
  WebsiteTour,
  hasSeenWebsiteTour,
  markWebsiteTourSeen,
} from './components/WebsiteTour';
import { upsertUserDirectoryHeartbeat } from './lib/communityService';

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof BookOpen;
  group: 'core' | 'tools' | 'system';
  devOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'core' },
  { id: 'trades', label: 'Trades', icon: ArrowLeftRight, group: 'core' },
  { id: 'journal', label: 'Journal', icon: BookOpen, group: 'core' },
  { id: 'backtest', label: 'Backtest', icon: FlaskConical, group: 'core' },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays, group: 'core' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'core' },
  { id: 'psychology', label: 'Psychology', icon: Brain, group: 'core' },
  { id: 'coach', label: 'AI Coach', icon: MessageSquare, group: 'core' },
  { id: 'community', label: 'Community', icon: Users, group: 'core' },
  { id: 'checklists', label: 'Checklists', icon: CheckSquare, group: 'tools' },
  { id: 'sessions', label: 'Sessions', icon: Clock, group: 'tools' },
  { id: 'weekly', label: 'Weekly Prep', icon: CalendarClock, group: 'tools' },
  { id: 'guardrails', label: 'Guardrails', icon: ShieldAlert, group: 'tools' },
  { id: 'strategies', label: 'Strategies', icon: Library, group: 'tools' },
  { id: 'reports', label: 'Reports', icon: FileDown, group: 'system' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'system' },
  { id: 'developer', label: 'Developer', icon: Terminal, group: 'system', devOnly: true },
];

function WorkspaceShell({ splashDone }: { splashDone: boolean }) {
  const {
    user,
    entries,
    calendarDays,
    notebooks,
    sections,
    strategies,
    preferences,
    accountFilter,
    setAccountFilter,
    createEntry,
    authReady,
    authLoading,
    authError,
    isDeveloper,
    theme,
    toggleTheme,
    systemStatus,
    dataLoading,
    lastError,
    clearLastError,
    pendingSyncCount,
    flushPendingSync,
    refreshData,
    signIn,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    resendVerificationEmail,
    refreshAuthUser,
    clearAuthError,
    signOut,
  } = useApp();

  const entryDates = computeJournalingDates(entries, calendarDays);

  // Journal is the flagship default destination
  const [activeNav, setActiveNav] = useState<NavSection>('journal');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tm_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [deepLinkEntryId, setDeepLinkEntryId] = useState<string | null>(null);
  const [tradesInitialFilter, setTradesInitialFilter] = useState<TradesInitialFilter | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [checkingVerify, setCheckingVerify] = useState(false);
  const [showWebsiteTour, setShowWebsiteTour] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const lastVerifyCheckRef = useRef(0);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tm_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setCreateMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const requestSignOut = () => {
    setMobileMenuOpen(false);
    setConfirmSignOutOpen(true);
  };

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      setConfirmSignOutOpen(false);
    }
  };

  useEffect(() => {
    if (!confirmSignOutOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !signingOut) {
        setConfirmSignOutOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmSignOutOpen, signingOut]);

  const signOutModal = confirmSignOutOpen && (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signout-dialog-title"
    >
      <div
        className="mp-backdrop-enter absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={() => {
          if (!signingOut) setConfirmSignOutOpen(false);
        }}
      />
      <div className="mp-panel-enter relative w-full max-w-sm rounded-2xl mp-surface border mp-border p-6 space-y-4 mp-shadow">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="signout-dialog-title" className="text-lg font-semibold tracking-tight mp-text">
              Sign out of TradeMind?
            </h2>
            <p className="text-xs mp-muted leading-relaxed">
              {user?.email ? (
                <>
                  You&apos;re signed in as <span className="font-mono mp-text break-all">{user.email}</span>. Your saved journal entries stay safely in your account.
                </>
              ) : (
                'Your saved journal entries stay safely in your account. You can sign back in anytime.'
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={signingOut}
            onClick={() => setConfirmSignOutOpen(false)}
            className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer disabled:opacity-50"
            aria-label="Close confirmation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={signingOut}
            onClick={() => setConfirmSignOutOpen(false)}
            className="px-4 py-2 text-xs font-medium rounded-xl mp-surface-2 mp-text hover:opacity-85 cursor-pointer disabled:opacity-55 whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleConfirmSignOut()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl text-white cursor-pointer hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
            style={{ backgroundColor: 'var(--mp-red)' }}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  // Cooldown timer for verification resend (prevents rapid resends triggering spam filters)
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  // Automatically check verification when returning to this tab (?verified=1), focusing, or every 6s while waiting
  // (catches verification completed on a phone or separate window without manual button clicks).
  useEffect(() => {
    if (!authReady || !user || user.emailVerified) return;
    let cancelled = false;
    const runCheck = async (force = false) => {
      if (cancelled) return;
      if (!force && document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (!force && now - lastVerifyCheckRef.current < 4000) return;
      lastVerifyCheckRef.current = now;
      const ok = await refreshAuthUser();
      if (!cancelled && ok) {
        setVerifyMessage('Verified! Opening your workspace…');
      }
    };
    if (typeof window !== 'undefined' && window.location.search.includes('verified=1')) {
      void runCheck(true);
      const url = new URL(window.location.href);
      url.searchParams.delete('verified');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
    const onCheck = () => void runCheck(false);
    const interval = window.setInterval(() => void runCheck(false), 6000);
    window.addEventListener('focus', onCheck);
    document.addEventListener('visibilitychange', onCheck);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onCheck);
      document.removeEventListener('visibilitychange', onCheck);
    };
  }, [authReady, user, refreshAuthUser]);

  // Open the full-screen blurred spotlight guide once on a user's first verified login
  useEffect(() => {
    if (!authReady || !splashDone || !user || !user.emailVerified) return;
    if (systemStatus.mode === 'maintenance' && !isDeveloper) return;
    if (!hasSeenWebsiteTour(user.uid)) {
      const timer = window.setTimeout(() => setShowWebsiteTour(true), 220);
      return () => window.clearTimeout(timer);
    }
  }, [authReady, splashDone, user, systemStatus.mode, isDeveloper]);

  // Quietly publish signed-in presence to owner-only /userDirectory/{uid} across the whole app
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !user.email) return;
    const beat = (force = false) => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void upsertUserDirectoryHeartbeat({
        uid: user.uid,
        displayName: user.displayName || user.email?.split('@')[0] || 'Trader',
        email: user.email || '',
        photoURL: user.photoURL,
        lastView: activeNav,
        force,
      });
    };
    beat(false);
    const interval = window.setInterval(() => beat(false), 3 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') beat(false);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [authReady, user, activeNav]);

  if (!authReady) {
    return (
      <div className="min-h-screen mp-doodle-bg mp-text flex items-center justify-center">
        <div className="space-y-3 text-center">
          <MindpipWordmark size="md" />
          <p className="text-sm font-book italic mp-muted">Opening your journal desk…</p>
        </div>
      </div>
    );
  }

  // Real-time maintenance takedown gate — developer always retains full access
  if (systemStatus.mode === 'maintenance' && !isDeveloper) {
    return (
      <>
        <MaintenanceScreen
          status={systemStatus}
          theme={theme}
          onToggleTheme={toggleTheme}
          onAdminSignIn={signIn}
          isSignedIn={Boolean(user)}
          onSignOut={requestSignOut}
          userEmail={user?.email}
        />
        {signOutModal}
      </>
    );
  }

  if (!user) {
    return (
      <AuthGate
        theme={theme}
        onToggleTheme={toggleTheme}
        onSignInGoogle={signIn}
        onSignInEmail={signInWithEmail}
        onSignUpEmail={signUpWithEmail}
        onResetPassword={resetPassword}
        onClearError={clearAuthError}
        loading={authLoading}
        error={authError}
        signupsDisabled={!systemStatus.allowNewSignups}
      />
    );
  }

  // Require email verification before granting Firestore workspace access
  if (!user.emailVerified) {
    return (
      <div className="min-h-screen mp-doodle-bg mp-text flex flex-col">
        <header className="flex items-center justify-between px-6 py-4 border-b mp-border-subtle">
          <MindpipWordmark size="sm" />
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-full border mp-border mp-surface mp-shadow-sm cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full mp-surface border mp-border rounded-2xl p-8 sm:p-9 space-y-5 mp-shadow">
            <div className="space-y-2">
              <p className="font-hand text-xl mp-green">Almost inside</p>
              <h1 className="text-2xl font-semibold tracking-tight">Confirm your email to enter TradeMind</h1>
              <p className="text-sm mp-muted leading-relaxed">
                We sent a verification link to <span className="font-mono mp-text break-all">{user.email}</span>. Open the message and click the link to protect your journal, then come back here.
              </p>
            </div>

            <div className="rounded-xl mp-surface-2 border mp-border-subtle p-3.5 text-xs mp-muted leading-relaxed space-y-2">
              <p className="font-medium mp-text">Email taking too long?</p>
              <p>
                Check Updates, Promotions, or Spam for an email from <span className="font-mono text-[11px]">noreply@gen-lang-client-0241103980.firebaseapp.com</span>. Or skip the wait completely by continuing with Google below.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] mp-faint">Checking automatically every few seconds…</span>
                {/@(?:gmail|googlemail)\.com$/i.test(user.email || '') && (
                  <a
                    href="https://mail.google.com/mail/u/0/#search/in%3Aanywhere+(noreply+OR+TradeMind)"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-medium mp-green underline underline-offset-2 whitespace-nowrap"
                  >
                    Search Gmail (incl. Spam)
                  </a>
                )}
              </div>
            </div>

            {authError && <div className="p-3.5 text-xs rounded-xl mp-red-bg border mp-red-border">{authError}</div>}
            {verifyMessage && <div className="p-3.5 text-xs rounded-xl mp-green-bg border mp-green-border">{verifyMessage}</div>}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={authLoading}
                onClick={() => {
                  setVerifyMessage(null);
                  void signIn();
                }}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-xl border mp-border mp-surface-2 hover:opacity-90 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2.5 transition-opacity mp-shadow-sm"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span>{authLoading ? 'Opening Google…' : 'Continue with Google (instant)'}</span>
              </button>

              <div className="flex items-center gap-3 text-[11px] mp-faint py-0.5">
                <span className="flex-1 h-px" style={{ backgroundColor: 'var(--mp-border-subtle)' }} />
                <span>or verify your email</span>
                <span className="flex-1 h-px" style={{ backgroundColor: 'var(--mp-border-subtle)' }} />
              </div>

              <button
                type="button"
                disabled={checkingVerify}
                onClick={async () => {
                  setCheckingVerify(true);
                  try {
                    const ok = await refreshAuthUser();
                    setVerifyMessage(
                      ok
                        ? 'Verified! Opening your workspace…'
                        : 'Not verified yet. Please click the link in your email first, then tap this button again.'
                    );
                  } finally {
                    setCheckingVerify(false);
                  }
                }}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-xl mp-shadow-sm cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
              >
                {checkingVerify ? 'Checking status…' : "I've verified my email — continue"}
              </button>
              <button
                type="button"
                disabled={resendCooldown > 0}
                onClick={async () => {
                  const ok = await resendVerificationEmail();
                  if (ok) {
                    setResendCooldown(60);
                    setVerifyMessage('Fresh verification link sent. Please check your inbox and wait a minute before requesting another.');
                  }
                }}
                className="w-full py-2.5 px-4 text-xs font-medium rounded-xl mp-surface-2 hover:opacity-85 cursor-pointer disabled:opacity-55 tabular-nums"
              >
                {resendCooldown > 0 ? `Resend available in ${resendCooldown}s` : 'Resend verification email'}
              </button>
              <button
                type="button"
                onClick={requestSignOut}
                className="w-full py-1.5 text-xs mp-muted hover:mp-text underline cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </main>
        {signOutModal}
      </div>
    );
  }

  const openEntry = (id: string) => {
    setDeepLinkEntryId(id);
    setActiveNav('journal');
    setMobileMenuOpen(false);
  };

  const openTrades = (filter?: TradesInitialFilter) => {
    setTradesInitialFilter(filter || null);
    setActiveNav('trades');
    setMobileMenuOpen(false);
  };

  const navigate = (nav: NavSection) => {
    setActiveNav(nav);
    setMobileMenuOpen(false);
    setCreateMenuOpen(false);
  };

  const handleQuickCreate = async (kind: 'trade' | 'backtest' | 'reflection' | 'voice' | 'weekly' | 'strategy' | 'community') => {
    setCreateMenuOpen(false);
    if (kind === 'backtest') {
      navigate('backtest');
      return;
    }
    if (kind === 'weekly') {
      navigate('weekly');
      return;
    }
    if (kind === 'strategy') {
      navigate('strategies');
      return;
    }
    if (kind === 'community') {
      navigate('community');
      return;
    }
    const targetNb = notebooks[0];
    const targetSec = sections.find((s) => s.notebookId === targetNb?.id) || sections[0];
    if (!targetNb || !targetSec) {
      navigate('journal');
      return;
    }
    const today = new Date();
    const dateISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const timeStr = `${String(today.getHours()).padStart(2, '0')}:${String(today.getMinutes()).padStart(2, '0')}`;
    const defaultTitle =
      kind === 'trade'
        ? 'New trade log'
        : kind === 'voice'
          ? 'Voice reflection'
          : 'Daily reflection';
    const existingCoverOverrides: Record<string, string> = {};
    for (const e of entries) {
      if (isCoverRecipe(e.coverColor)) existingCoverOverrides[e.id] = e.coverColor!;
    }
    const freshCoverRecipe = pickNextUnusedCoverRecipe(
      entries.map((e) => e.id),
      existingCoverOverrides
    );

    const createdId = await createEntry({
      notebookId: targetNb.id,
      sectionId: targetSec.id,
      entryType: kind,
      title: defaultTitle,
      date: dateISO,
      time: timeStr,
      accountType: accountFilter === 'Combined' ? preferences?.defaultAccountType || 'Demo' : accountFilter,
      outcome: kind === 'trade' ? 'Open' : 'N/A',
      direction: kind === 'trade' ? 'Long' : 'N/A',
      coverColor: freshCoverRecipe,
    });
    openEntry(createdId);
  };

  const visibleNav = NAV_ITEMS.filter((item) => !item.devOnly || isDeveloper);
  const currentNavMeta = visibleNav.find((i) => i.id === activeNav) || visibleNav[0];
  const userInitials = (user?.displayName || user?.email || 'TM')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'TM';

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const matchedPages = visibleNav.filter((i) =>
    !normalizedSearch || i.label.toLowerCase().includes(normalizedSearch)
  );
  const matchedEntries = entries
    .filter((e) => {
      if (!normalizedSearch) return true;
      const hay = `${e.title} ${e.instrument || ''} ${e.strategyName || ''} ${e.date} ${(e.tags || []).join(' ')}`.toLowerCase();
      return hay.includes(normalizedSearch);
    })
    .slice(0, 8);
  const matchedStrategies = strategies
    .filter((s) => !normalizedSearch || s.name.toLowerCase().includes(normalizedSearch))
    .slice(0, 5);

  const renderNavGroup = (
    group: NavItem['group'],
    heading?: string,
    addTourAttrs = false,
    compact = false
  ) => (
    <div
      className="space-y-0.5"
      data-tour={addTourAttrs && group === 'tools' ? 'nav-planning' : undefined}
    >
      {heading && !compact && (
        <p className="px-3 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] mp-faint">
          {heading}
        </p>
      )}
      {heading && compact && <div className="my-2 mx-2 border-t mp-border-subtle" />}
      {visibleNav
        .filter((i) => i.group === group)
        .map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={compact ? item.label : undefined}
              data-tour={addTourAttrs ? `nav-${item.id}` : undefined}
              onClick={() => navigate(item.id)}
              className={`relative w-full flex items-center ${
                compact ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-3 py-2'
              } text-[12.5px] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'mp-green-bg mp-green font-semibold'
                  : 'mp-muted hover:mp-text hover:mp-surface-2/70'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full"
                  style={{ backgroundColor: 'var(--mp-green)' }}
                />
              )}
              <Icon className="w-4 h-4 shrink-0" />
              {!compact && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
    </div>
  );

  const renderContent = () => {
    switch (activeNav) {
      case 'journal':
        return (
          <JournalWorkspace
            initialEntryId={deepLinkEntryId}
            onEntryOpened={() => setDeepLinkEntryId(null)}
            onOpenChecklists={() => navigate('checklists')}
          />
        );
      case 'backtest':
        return <BacktestView onOpenEntry={openEntry} />;
      case 'overview':
        return (
          <OverviewView
            onNavigate={navigate}
            onOpenEntry={openEntry}
            onOpenTrades={openTrades}
          />
        );
      case 'trades':
        return (
          <TradesView
            initialFilter={tradesInitialFilter}
            onFilterConsumed={() => setTradesInitialFilter(null)}
            onOpenEntry={openEntry}
          />
        );
      case 'calendar':
        return <CalendarView onOpenEntry={openEntry} />;
      case 'psychology':
        return <PsychologyView />;
      case 'analytics':
        return <AnalyticsView onOpenTrades={openTrades} />;
      case 'coach':
        return <AiCoachView />;
      case 'checklists':
        return <ChecklistsView onOpenJournal={() => navigate('journal')} />;
      case 'sessions':
        return <SessionsView />;
      case 'weekly':
        return <WeeklyPrepView />;
      case 'guardrails':
        return <GuardrailsView />;
      case 'strategies':
        return <StrategiesView />;
      case 'reports':
        return <ReportsView />;
      case 'settings':
        return <SettingsView />;
      case 'community':
        return <CommunityView />;
      case 'developer':
        return isDeveloper ? <DeveloperConsole /> : <JournalWorkspace />;
      default:
        return <JournalWorkspace />;
    }
  };

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden mp-doodle-bg mp-text">
      {/* Compact Global Banners */}
      {systemStatus.mode === 'maintenance' && isDeveloper && (
        <div className="px-4 py-1.5 text-xs mp-red-bg border-b mp-border flex items-center justify-between gap-4 shrink-0">
          <span>Maintenance mode is active — only you can view the app right now.</span>
          <button type="button" onClick={() => navigate('developer')} className="underline cursor-pointer">
            Manage
          </button>
        </div>
      )}
      {systemStatus.mode === 'readonly' && (
        <div className="px-4 py-1.5 text-xs mp-surface-2 border-b mp-border mp-muted text-center shrink-0">
          Read-only mode is active. Reading works normally while new edits are paused.
        </div>
      )}
      {systemStatus.announcementActive && systemStatus.announcement && (
        <div className="px-4 py-1.5 text-xs mp-surface-2 border-b mp-border mp-text text-center shrink-0">
          {systemStatus.announcement}
        </div>
      )}
      {lastError && (
        <div
          className={`px-4 py-2 text-xs border-b mp-border flex items-center justify-center gap-3 shrink-0 ${
            pendingSyncCount > 0 ? 'bg-amber-500/10 text-amber-600 dark:text-amber-300' : 'mp-red-bg'
          }`}
        >
          <span className="truncate">{lastError}</span>
          <button
            type="button"
            onClick={() => void (pendingSyncCount > 0 ? flushPendingSync() : refreshData())}
            className="underline font-medium shrink-0 cursor-pointer hover:opacity-80"
          >
            {pendingSyncCount > 0 ? 'Sync now' : 'Retry sync'}
          </button>
          <button
            type="button"
            onClick={clearLastError}
            aria-label="Dismiss error"
            className="p-0.5 rounded hover:bg-black/10 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop collapsible left rail */}
        <aside
          className={`hidden md:flex ${
            sidebarCollapsed ? 'w-[68px]' : 'w-[228px]'
          } shrink-0 border-r mp-border mp-sidebar flex-col justify-between min-h-0 transition-[width] duration-200 ease-out`}
        >
          <div className="flex flex-col min-h-0">
            <div
              className={`h-14 border-b mp-border-subtle flex items-center ${
                sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
              }`}
            >
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => navigate('overview')}
                  className="cursor-pointer text-left truncate"
                  aria-label="TradeMind Home"
                >
                  <MindpipWordmark size="sm" />
                </button>
              )}
              <button
                type="button"
                onClick={toggleSidebar}
                className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer shrink-0"
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            </div>
            <nav className={`flex-1 overflow-y-auto py-3 space-y-1 ${sidebarCollapsed ? 'px-2' : 'px-3'}`}>
              {renderNavGroup('core', undefined, true, sidebarCollapsed)}
              {renderNavGroup('tools', 'Planning', true, sidebarCollapsed)}
              {renderNavGroup('system', 'Workspace', true, sidebarCollapsed)}
            </nav>
          </div>

          <div className={`border-t mp-border-subtle space-y-1 ${sidebarCollapsed ? 'p-2' : 'p-3'}`}>
            {!sidebarCollapsed && (
              <StreakPetWidget uid={user?.uid} entryDates={entryDates} variant="compact" />
            )}
            <button
              type="button"
              title="Site guide"
              onClick={() => setShowWebsiteTour(true)}
              className={`w-full flex items-center ${
                sidebarCollapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-3 py-1.5'
              } text-xs mp-muted hover:mp-text rounded-xl hover:mp-surface-2/60 cursor-pointer transition-colors`}
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              {!sidebarCollapsed && <span>Site guide</span>}
            </button>
            <button
              type="button"
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              onClick={toggleTheme}
              className={`w-full flex items-center ${
                sidebarCollapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-3 py-1.5'
              } text-xs mp-muted hover:mp-text rounded-xl hover:mp-surface-2/60 cursor-pointer transition-colors`}
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 shrink-0" /> : <Moon className="w-3.5 h-3.5 shrink-0" />}
              {!sidebarCollapsed && <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>}
            </button>
            <button
              type="button"
              title="Sign out"
              onClick={requestSignOut}
              className={`w-full flex items-center ${
                sidebarCollapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-3 py-1.5'
              } text-xs mp-muted hover:mp-text rounded-xl hover:mp-surface-2/60 cursor-pointer transition-colors`}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              {!sidebarCollapsed && <span>Sign out</span>}
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div className="mp-drawer-enter w-64 mp-sidebar border-r mp-border flex flex-col justify-between h-full mp-shadow">
              <div className="flex flex-col min-h-0">
                <div className="px-4 py-3.5 border-b mp-border-subtle flex items-center justify-between">
                  <MindpipWordmark size="sm" />
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-xl mp-muted hover:mp-surface-2 cursor-pointer"
                    aria-label="Close navigation"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
                  {renderNavGroup('core')}
                  {renderNavGroup('tools', 'Planning')}
                  {renderNavGroup('system', 'Workspace')}
                </nav>
              </div>
              <div className="p-3 border-t mp-border-subtle space-y-1.5">
                <StreakPetWidget uid={user?.uid} entryDates={entryDates} variant="compact" />
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowWebsiteTour(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs mp-muted rounded-xl hover:mp-surface-2/60 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Site guide</span>
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs mp-muted rounded-xl hover:mp-surface-2/60 cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
                </button>
                <button
                  type="button"
                  onClick={requestSignOut}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs mp-muted rounded-xl hover:mp-surface-2/60 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
            <div className="mp-backdrop-enter flex-1 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Content viewport */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Unified Desktop & Mobile Global Header Bar */}
          <header className="h-14 flex items-center justify-between gap-3 px-4 md:px-6 border-b mp-border mp-sidebar shrink-0 relative z-20">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
                aria-label="Open navigation"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="md:hidden">
                <MindpipWordmark size="sm" />
              </div>
              <div className="hidden md:flex items-center gap-2 text-xs min-w-0">
                <span className="mp-faint">TradeMind</span>
                <span className="mp-faint">/</span>
                <span className="font-semibold mp-text truncate">{currentNavMeta.label}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Global Search Trigger */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-flex items-center gap-2 h-8 px-2.5 md:px-3 rounded-lg border mp-border mp-input text-xs mp-muted hover:mp-text transition-colors cursor-pointer"
                title="Search entries, strategies, or pages (Ctrl+K)"
                aria-label="Global search"
              >
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">Search…</span>
                <kbd className="hidden lg:inline font-mono text-[10px] px-1.5 py-0.5 rounded mp-surface-2 mp-faint">
                  ⌘K
                </kbd>
              </button>

              {/* Global Account Scope Selector */}
              <div className="hidden sm:flex items-center rounded-lg border mp-border mp-input p-0.5">
                {(['Live', 'Demo', 'Combined'] as const).map((acct) => {
                  const active = accountFilter === acct;
                  return (
                    <button
                      key={acct}
                      type="button"
                      onClick={() => setAccountFilter(acct)}
                      className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        active ? 'mp-green-bg mp-green' : 'mp-muted hover:mp-text'
                      }`}
                    >
                      {acct}
                    </button>
                  );
                })}
              </div>

              {/* Quick Create Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCreateMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold mp-green-deep hover:opacity-90 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New</span>
                </button>
                {createMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setCreateMenuOpen(false)}
                    />
                    <div className="mp-panel-enter absolute right-0 top-10 z-40 w-52 rounded-xl border mp-border mp-surface mp-shadow p-1.5 space-y-0.5">
                      {[
                        { id: 'trade', label: 'Trade entry', icon: ArrowLeftRight },
                        { id: 'backtest', label: 'Backtest log', icon: FlaskConical },
                        { id: 'reflection', label: 'Daily reflection', icon: FileText },
                        { id: 'voice', label: 'Voice note', icon: Mic },
                        { id: 'weekly', label: 'Weekly prep', icon: CalendarClock },
                        { id: 'strategy', label: 'Strategy note', icon: Library },
                        { id: 'community', label: 'Community post', icon: Sparkles },
                      ].map((item) => {
                        const ItemIcon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => void handleQuickCreate(item.id as 'trade' | 'backtest' | 'reflection' | 'voice' | 'weekly' | 'strategy' | 'community')}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs mp-text hover:mp-surface-2 transition-colors cursor-pointer text-left"
                          >
                            <ItemIcon className="w-3.5 h-3.5 mp-green shrink-0" />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                className="p-1.5 rounded-lg border mp-border mp-input mp-muted hover:mp-text cursor-pointer"
                aria-label="Toggle theme"
                title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => navigate('settings')}
                className="hidden sm:flex items-center justify-center w-8 h-8 rounded-full border mp-border mp-surface-2 text-[11px] font-semibold mp-text hover:mp-green-border cursor-pointer"
                title={user?.email || 'Profile & settings'}
                aria-label="Profile and settings"
              >
                {userInitials}
              </button>
            </div>
          </header>

          <DeskStatusBar />

          <main className="flex-1 min-h-0 overflow-hidden mp-doodle-bg pb-14 md:pb-0">
            {dataLoading && activeNav === 'journal' ? (
              <div className="h-full flex items-center justify-center text-sm font-book italic mp-muted mp-panel-enter">
                Gathering your journal pages…
              </div>
            ) : (
              <div key={activeNav} className="h-full mp-view-enter">
                {renderContent()}
              </div>
            )}
          </main>

          {/* Compact Mobile Bottom Navigation */}
          <nav
            className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t mp-border mp-sidebar flex items-center justify-around px-1"
            aria-label="Mobile quick navigation"
          >
            {[
              { id: 'overview' as const, label: 'Overview', icon: LayoutDashboard },
              { id: 'trades' as const, label: 'Trades', icon: ArrowLeftRight },
              { id: 'journal' as const, label: 'Journal', icon: BookOpen },
              { id: 'calendar' as const, label: 'Calendar', icon: CalendarDays },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-[10px] cursor-pointer ${
                    active ? 'mp-green font-semibold' : 'mp-muted'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-[10px] mp-muted cursor-pointer"
            >
              <Menu className="w-4 h-4" />
              <span>More</span>
            </button>
          </nav>
        </div>
      </div>

      {/* Global Command Search Modal (Ctrl/Cmd+K) */}
      {searchOpen && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center pt-[10vh] px-4">
          <div
            className="mp-backdrop-enter absolute inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setSearchOpen(false)}
          />
          <div className="mp-panel-enter relative w-full max-w-lg rounded-2xl mp-surface border mp-border mp-shadow overflow-hidden">
            <div className="flex items-center gap-2.5 px-4 py-3 border-b mp-border-subtle">
              <Search className="w-4 h-4 mp-muted shrink-0" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                placeholder="Jump to a page, instrument, trade, or strategy…"
                className="flex-1 bg-transparent text-sm mp-text placeholder:mp-faint border-0 focus:ring-0 focus:shadow-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-[11px] font-mono px-1.5 py-0.5 rounded mp-surface-2 mp-muted cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-[58vh] overflow-y-auto p-2 space-y-3">
              {matchedPages.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] mp-faint">
                    Pages
                  </p>
                  <div className="space-y-0.5">
                    {matchedPages.slice(0, 6).map((p) => {
                      const PIcon = p.icon;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            navigate(p.id);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs mp-text hover:mp-surface-2 cursor-pointer text-left"
                        >
                          <PIcon className="w-3.5 h-3.5 mp-green shrink-0" />
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {matchedEntries.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] mp-faint">
                    Recent Journal & Trades
                  </p>
                  <div className="space-y-0.5">
                    {matchedEntries.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery('');
                          openEntry(e.id);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs mp-text hover:mp-surface-2 cursor-pointer text-left"
                      >
                        <span className="truncate">
                          {e.instrument ? `${e.instrument} · ` : ''}
                          {e.title || 'Untitled entry'}
                        </span>
                        <span className="font-mono text-[10px] mp-faint shrink-0">{e.date}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedStrategies.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] mp-faint">
                    Strategies
                  </p>
                  <div className="space-y-0.5">
                    {matchedStrategies.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery('');
                          openTrades({ tab: 'all', strategy: s.name });
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs mp-text hover:mp-surface-2 cursor-pointer text-left"
                      >
                        <span className="truncate">{s.name}</span>
                        <span className="text-[10px] mp-green shrink-0">View trades →</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedPages.length === 0 && matchedEntries.length === 0 && matchedStrategies.length === 0 && (
                <p className="py-6 text-center text-xs mp-faint">No matching records found.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <FloatingStreakDog
        uid={user?.uid}
        entryDates={entryDates}
        activeNav={activeNav}
        sidebarCollapsed={sidebarCollapsed}
      />
      {showWebsiteTour && (
        <WebsiteTour
          onClose={() => {
            if (user?.uid) markWebsiteTourSeen(user.uid);
            setShowWebsiteTour(false);
          }}
          onNavigate={navigate}
        />
      )}
      {signOutModal}
    </div>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashDone = useCallback(() => setShowSplash(false), []);

  return (
    <ErrorBoundary>
      <AppProvider>
        <WorkspaceShell splashDone={!showSplash} />
        {showSplash && <SplashIntro onDone={handleSplashDone} />}
      </AppProvider>
    </ErrorBoundary>
  );
}
