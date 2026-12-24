import { useCallback, useEffect, useState } from 'react';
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
import { JournalWorkspace } from './components/JournalWorkspace';
import { OverviewView } from './components/OverviewView';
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
  { id: 'journal', label: 'Journal', icon: BookOpen, group: 'core' },
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'core' },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays, group: 'core' },
  { id: 'psychology', label: 'Psychology', icon: Brain, group: 'core' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'core' },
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
  const [deepLinkEntryId, setDeepLinkEntryId] = useState<string | null>(null);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [checkingVerify, setCheckingVerify] = useState(false);
  const [showWebsiteTour, setShowWebsiteTour] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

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

  // Automatically check verification when the user clicks the email link and returns to this tab
  useEffect(() => {
    if (!authReady || !user || user.emailVerified) return;
    const check = () => {
      if (document.visibilityState === 'visible') {
        void refreshAuthUser();
      }
    };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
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

            <div className="rounded-xl mp-surface-2 border mp-border-subtle p-3.5 text-xs mp-muted leading-relaxed space-y-1">
              <p className="font-medium mp-text">Don&apos;t see it in your inbox?</p>
              <p>
                Check Updates, Promotions, or Spam for an email from <span className="font-medium mp-text">TradeMind</span> / <span className="font-mono text-[11px]">noreply</span>. If it landed in Spam, click <span className="font-medium mp-text">Report not spam</span> so future emails arrive straight in your inbox.
              </p>
            </div>

            {authError && <div className="p-3.5 text-xs rounded-xl mp-red-bg border mp-red-border">{authError}</div>}
            {verifyMessage && <div className="p-3.5 text-xs rounded-xl mp-green-bg border mp-green-border">{verifyMessage}</div>}
            <div className="space-y-2.5">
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

  const navigate = (nav: NavSection) => {
    setActiveNav(nav);
    setMobileMenuOpen(false);
  };

  const visibleNav = NAV_ITEMS.filter((item) => !item.devOnly || isDeveloper);

  const renderNavGroup = (group: NavItem['group'], heading?: string, addTourAttrs = false) => (
    <div
      className="space-y-0.5"
      data-tour={addTourAttrs && group === 'tools' ? 'nav-planning' : undefined}
    >
      {heading && (
        <p className="px-3 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] mp-faint">
          {heading}
        </p>
      )}
      {visibleNav
        .filter((i) => i.group === group)
        .map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-tour={addTourAttrs ? `nav-${item.id}` : undefined}
              onClick={() => navigate(item.id)}
              className={`relative w-full flex items-center gap-2.5 px-3 py-2 text-[12.5px] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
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
          />
        );
      case 'overview':
        return <OverviewView onNavigate={navigate} onOpenEntry={openEntry} />;
      case 'calendar':
        return <CalendarView onOpenEntry={openEntry} />;
      case 'psychology':
        return <PsychologyView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'coach':
        return <AiCoachView />;
      case 'checklists':
        return <ChecklistsView />;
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
        <div className="px-4 py-2 text-xs mp-red-bg border-b mp-border flex items-center justify-center gap-3 shrink-0">
          <span className="truncate">{lastError}</span>
          <button
            type="button"
            onClick={() => void refreshData()}
            className="underline font-medium shrink-0 cursor-pointer hover:opacity-80"
          >
            Retry sync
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
        {/* Desktop compact left rail */}
        <aside className="hidden md:flex w-52 shrink-0 border-r mp-border-subtle mp-surface flex-col justify-between min-h-0">
          <div className="flex flex-col min-h-0">
            <div className="px-4 py-4 border-b mp-border-subtle flex items-center">
              <button
                type="button"
                onClick={() => navigate('journal')}
                className="cursor-pointer text-left"
                aria-label="TradeMind Home"
              >
                <MindpipWordmark size="sm" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {renderNavGroup('core', undefined, true)}
              {renderNavGroup('tools', 'Planning', true)}
              {renderNavGroup('system', 'Workspace', true)}
            </nav>
          </div>

          <div className="p-3 border-t mp-border-subtle space-y-1.5">
            <StreakPetWidget uid={user?.uid} entryDates={entryDates} variant="compact" />
            <div className="px-3 pb-0.5">
              <p className="font-hand text-[15px] mp-muted truncate">
                You&apos;re one trade away.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowWebsiteTour(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs mp-muted hover:mp-text rounded-xl hover:mp-surface-2/60 cursor-pointer transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Site guide</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs mp-muted hover:mp-text rounded-xl hover:mp-surface-2/60 cursor-pointer transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
            </button>
            <button
              type="button"
              onClick={requestSignOut}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs mp-muted hover:mp-text rounded-xl hover:mp-surface-2/60 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div className="mp-drawer-enter w-64 mp-surface border-r mp-border-subtle flex flex-col justify-between h-full mp-shadow">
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
          {/* Mobile-only compact header */}
          <header className="md:hidden flex items-center justify-between px-4 py-2.5 border-b mp-border-subtle mp-surface shrink-0">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="p-1.5 rounded-xl mp-muted hover:mp-surface-2 cursor-pointer"
                aria-label="Open navigation"
              >
                <Menu className="w-4 h-4" />
              </button>
              <MindpipWordmark size="sm" />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowWebsiteTour(true)}
                className="p-2 rounded-full border mp-border mp-surface-2 mp-muted cursor-pointer"
                aria-label="Open site guide"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="p-2 rounded-full border mp-border mp-surface-2 mp-muted cursor-pointer"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
          </header>

          <DeskStatusBar />

          <main className="flex-1 min-h-0 overflow-hidden mp-doodle-bg">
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
        </div>
      </div>
      <FloatingStreakDog uid={user?.uid} entryDates={entryDates} />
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
