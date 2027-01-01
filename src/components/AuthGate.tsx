import { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Check,
  Copy,
  Eye,
  EyeOff,
  LineChart,
  Lock,
  Mail,
  MessageCircle,
  Mic,
  Phone,
  ShieldCheck,
  Sun,
  Moon,
  Users,
} from 'lucide-react';
import type { ThemeMode } from '../types/mindpip';
import { MindpipWordmark } from './MindpipWordmark';
import { LandingInteractiveShowcase } from './LandingInteractiveShowcase';
import heroDeskImg from '../assets/images/hero_trader_desk_1797684315249.jpg';
import journalBooksImg from '../assets/images/journal_books_editorial_1797684314949.jpg';
import coverDawnClimb from '../assets/images/cover_dawn_climb_1797764689161.jpg';
import coverLighthouse from '../assets/images/cover_lighthouse_calm_1797764691085.jpg';
import coverGoldenSummit from '../assets/images/cover_golden_summit_1797764689377.jpg';
import coverQuietProcess from '../assets/images/cover_quiet_process_1797764690174.jpg';

interface AuthGateProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSignInGoogle: () => void;
  onSignInEmail: (email: string, password: string) => Promise<void>;
  onSignUpEmail: (email: string, password: string, displayName: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<boolean>;
  onClearError: () => void;
  loading: boolean;
  error?: string | null;
  signupsDisabled?: boolean;
}

type AuthMode = 'signin' | 'signup' | 'reset';

const DEVELOPER_NAME = 'MacRey';
const DEVELOPER_PHONE = '0741377662';
const DEVELOPER_EMAIL = 'macreygichiri08@gmail.com';

const BOOK_CHAPTERS = [
  {
    num: '01.',
    title: 'Before Entry — Area of Interest',
    desc: 'Write down why price matters at this exact level and attach your pre-trade chart before risking a single cent.',
  },
  {
    num: '02.',
    title: 'The Entry & Confirmations',
    desc: 'Tick your rule-based confirmations one by one. Hesitation and FOMO disappear when every entry earns its checkmarks.',
  },
  {
    num: '03.',
    title: 'Close & Final Screenshot',
    desc: 'Capture the close screenshot, record why you exited, and note the lesson while it is still fresh.',
  },
  {
    num: '04.',
    title: 'Emotional Stats & Voice Notes',
    desc: 'Log confidence, urges, triggers, and raw voice reflections directly inside the trade book so patterns cannot hide.',
  },
];

const TRANSFORMATION_SHIFTS = [
  {
    num: '01.',
    before: 'Revenge trading after a loss with no record of what triggered it',
    after: 'Linked emotional check-ins surface your urges before they drain your account',
  },
  {
    num: '02.',
    before: 'Mixing Demo experiments and Live trades inside one messy spreadsheet',
    after: 'Dedicated Live and Demo hardcover books with strict, reason-logged separation',
  },
  {
    num: '03.',
    before: 'Judging yourself only on whether a trade closed green or red',
    after: 'A process-vs-outcome matrix that flags lucky rule-breaks and honors disciplined losses',
  },
  {
    num: '04.',
    before: 'Forgetting your reasoning two days after the candle closed',
    after: 'Before/after screenshots, checklists, and recorded voice notes saved permanently by date',
  },
];

const COVER_GALLERY = [
  { id: 'c1', img: coverDawnClimb, label: 'Forest Cloth', motto: 'Patience compounds' },
  { id: 'c2', img: coverLighthouse, label: 'Midnight Navy', motto: 'Calm in volatility' },
  { id: 'c3', img: coverGoldenSummit, label: 'Warm Amber', motto: 'One trade at a time' },
  { id: 'c4', img: coverQuietProcess, label: 'Obsidian Slate', motto: 'Process over noise' },
];

const PRIVATE_GUARANTEES = [
  'Dollar P&L, equity curves, and account balances',
  'All private journal books and daily reflections',
  'Before/after screenshots stored in your journal',
  'Personal voice recordings and transcripts',
  'Your email address and personal settings',
];

const FAQ_ITEMS = [
  {
    q: 'Is my journal data or P&L visible to other traders?',
    a: 'No. Your personal journal, balances, dollar P&L, screenshots, voice notes, and email address are strictly private. Community profiles only show your chosen @username, bio, trading style, focus pairs, and posts you deliberately publish.',
  },
  {
    q: 'How is TradeMind different from a spreadsheet?',
    a: 'Spreadsheets only track numbers after the damage is done. TradeMind captures your thinking before entry, enforces checklists, separates Live from Demo by default, links your emotional state to outcomes, and stores voice reflections right inside each dated trade book.',
  },
  {
    q: 'Do I have to connect my broker account?',
    a: 'Never. You stay completely in control of your records with zero broker API keys or third-party credentials required. Log trades manually in seconds, attach chart screenshots, and export or back up your workspace anytime.',
  },
  {
    q: 'What is included in TradeMind Community?',
    a: 'Private 1-on-1 chats, group chats (up to 50 traders) with polls, files, message editing, starring, forwarding, disappearing timers, side-by-side tab sharing for discussing setups together, topic rooms, live collaborative sessions, and Instagram-style trader profiles. Zero distracting video calls.',
  },
  {
    q: 'Is TradeMind free to start?',
    a: 'Yes. Create an account in seconds using Google or email, verify your address, and start logging Live and Demo trade books immediately on both desktop and mobile.',
  },
  {
    q: 'Can I reach out if I get stuck or want a feature?',
    a: 'Yes — TradeMind is built directly by MacRey. Call, message on WhatsApp, or email anytime using the contact details at the bottom of this page.',
  },
];

export function AuthGate({
  theme,
  onToggleTheme,
  onSignInGoogle,
  onSignInEmail,
  onSignUpEmail,
  onResetPassword,
  onClearError,
  loading,
  error,
  signupsDisabled,
}: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>('signup');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [booksImgFailed, setBooksImgFailed] = useState(false);
  const [coverErrors, setCoverErrors] = useState<Record<string, boolean>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const authPanelRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setNotice(null);
    onClearError();
  };

  const jumpToAuth = (targetMode: AuthMode) => {
    switchMode(targetMode);
    authPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      if (targetMode === 'signup' && nameInputRef.current) {
        nameInputRef.current.focus();
      } else if (emailInputRef.current) {
        emailInputRef.current.focus();
      }
    }, 320);
  };

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(DEVELOPER_PHONE);
      setCopiedPhone(true);
      window.setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      // Clipboard API unavailable; phone link stays clickable
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (mode === 'signin') {
      await onSignInEmail(email, password);
    } else if (mode === 'signup') {
      await onSignUpEmail(email, password, displayName);
    } else {
      const ok = await onResetPassword(email);
      if (ok) {
        setNotice('Password reset link sent. Check your inbox (and spam folder).');
      }
    }
  };

  return (
    <div className="min-h-screen mp-doodle-bg mp-text flex flex-col">
      {/* ── Top Bar Contract (3 zones, gap-8, single-line controls) ── */}
      <header className="sticky top-0 z-30 mp-surface/95 backdrop-blur-sm border-b mp-border-subtle">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8 px-6 md:px-10 h-16">
          <a href="#top" aria-label="TradeMind Home" className="whitespace-nowrap shrink-0">
            <MindpipWordmark size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium mp-muted">
            <a href="#preview" className="hover:mp-text transition-colors whitespace-nowrap shrink-0">
              Preview
            </a>
            <a href="#method" className="hover:mp-text transition-colors whitespace-nowrap shrink-0">
              Method
            </a>
            <a href="#community" className="hover:mp-text transition-colors whitespace-nowrap shrink-0">
              Community
            </a>
            <a href="#faq" className="hover:mp-text transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
            <a href="#contact" className="hover:mp-text transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <button
            type="button"
            onClick={() => jumpToAuth('signup')}
            className="px-4 py-2 text-xs font-semibold rounded-lg mp-shadow-sm transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--mp-green)', color: '#ffffff' }}
          >
            Start free
          </button>
        </div>
      </header>

      <main id="top" className="flex-1 mp-chart-bg">
        {/* ── Section 1: Commanding Hero + Above-the-Fold Account Access ── */}
        <section className="max-w-6xl mx-auto px-6 md:px-10 pt-10 pb-12 md:pt-16 md:pb-16">
          <div className="mp-view-enter grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="space-y-4">
                <p className="font-hand text-xl md:text-2xl mp-green">
                  Psychology-first trading journal &amp; private trader community
                </p>
                <h1
                  className="font-semibold tracking-tight leading-[1.06] mp-text max-w-2xl"
                  style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.75rem)' }}
                >
                  Stop repeating the same mistake. Build a trading mind you trust.
                </h1>
                <p className="text-[15.5px] md:text-[17px] mp-muted max-w-xl leading-relaxed">
                  Most traders switch strategies when the real leak is emotion, hesitation, and zero honest review. TradeMind pairs dated hardcover trade books with strict Live &amp; Demo separation and a calm trader community — zero noise, zero P&amp;L flexing.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <button
                  type="button"
                  onClick={() => jumpToAuth('signup')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl mp-shadow-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: 'var(--mp-green)', color: '#ffffff' }}
                >
                  <span>Create your free account</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#preview"
                  className="text-sm font-medium mp-muted hover:mp-text underline underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Try the live preview
                </a>
              </div>

              <div className="pt-6 border-t mp-border-subtle flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs mp-faint">
                <span>No broker credentials required</span>
                <span aria-hidden="true">·</span>
                <span>Strict Live &amp; Demo separation</span>
                <span aria-hidden="true">·</span>
                <span>Desktop &amp; mobile ready</span>
                <span aria-hidden="true">·</span>
                <span>Built by {DEVELOPER_NAME}</span>
              </div>
            </div>

            {/* Instant Auth Card */}
            <div ref={authPanelRef} id="auth-panel" className="lg:col-span-5 flex items-center">
              <div className="w-full mp-surface border mp-border rounded-2xl p-7 md:p-8 space-y-5 mp-shadow">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold leading-tight">
                      {mode === 'signin'
                        ? 'Welcome back'
                        : mode === 'signup'
                          ? 'Open your free desk'
                          : 'Reset password'}
                    </h2>
                    {mode === 'signup' && (
                      <p className="text-[11.5px] mp-faint mt-0.5">
                        Ready in under a minute with email or Google
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {mode !== 'reset' && (
                      <div className="inline-flex items-center p-1 rounded-lg mp-surface-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => switchMode('signup')}
                          className={`px-2.5 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                            mode === 'signup' ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                          }`}
                        >
                          Sign up
                        </button>
                        <button
                          type="button"
                          onClick={() => switchMode('signin')}
                          className={`px-2.5 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                            mode === 'signin' ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                          }`}
                        >
                          Sign in
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={onToggleTheme}
                      className="p-2 rounded-lg mp-surface-2 mp-muted hover:mp-text cursor-pointer shrink-0"
                      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                      title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                    >
                      {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {signupsDisabled && (
                  <div className="p-3.5 text-xs rounded-xl mp-surface-2 mp-muted leading-relaxed">
                    New account registrations are temporarily paused by the administrator.
                  </div>
                )}

                {error && (
                  <div className="p-3.5 text-xs rounded-xl mp-red-bg leading-relaxed">
                    {error}
                  </div>
                )}

                {notice && (
                  <div className="p-3.5 text-xs rounded-xl mp-green-bg leading-relaxed">
                    {notice}
                  </div>
                )}

                {mode !== 'reset' && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={onSignInGoogle}
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold border mp-border mp-surface-2 hover:opacity-90 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2.5 transition-opacity mp-shadow-sm"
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
                      <span>{loading ? 'Opening Google…' : 'Continue with Google'}</span>
                    </button>
                    <p className="text-[11px] mp-faint text-center">
                      Instant access — no verification email wait
                    </p>
                    <div className="flex items-center gap-3 text-[11px] mp-faint pt-0.5">
                      <span className="flex-1 h-px" style={{ backgroundColor: 'var(--mp-border-subtle)' }} />
                      <span>or use email</span>
                      <span className="flex-1 h-px" style={{ backgroundColor: 'var(--mp-border-subtle)' }} />
                    </div>
                  </div>
                )}

                <form key={mode} onSubmit={handleSubmit} className="mp-panel-enter space-y-3.5 text-xs">
                  {mode === 'signup' && (
                    <label className="block space-y-1.5">
                      <span className="mp-muted font-medium">Trader name</span>
                      <input
                        ref={nameInputRef}
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Printed on your journal covers"
                        autoComplete="name"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text text-sm"
                      />
                    </label>
                  )}

                  <label className="block space-y-1.5">
                    <span className="mp-muted font-medium">Email</span>
                    <input
                      ref={emailInputRef}
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text text-sm"
                    />
                  </label>

                  {mode !== 'reset' && (
                    <label className="block space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="mp-muted font-medium">Password</span>
                        {mode === 'signin' && (
                          <button
                            type="button"
                            onClick={() => switchMode('reset')}
                            className="text-[11px] mp-faint hover:mp-text underline cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                          className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-transparent mp-surface-2 mp-text text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 mp-faint hover:mp-text cursor-pointer"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={loading || (mode === 'signup' && signupsDisabled)}
                    className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold mp-shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    style={{ backgroundColor: 'var(--mp-green)', color: '#ffffff' }}
                  >
                    {loading
                      ? 'Please wait…'
                      : mode === 'signin'
                        ? 'Sign in with email'
                        : mode === 'signup'
                          ? 'Create free account'
                          : 'Send reset link'}
                  </button>
                </form>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="w-full text-center text-xs mp-muted hover:mp-text underline cursor-pointer"
                  >
                    Back to sign in
                  </button>
                )}

                <div className="pt-3.5 border-t mp-border-subtle space-y-2.5">
                  <blockquote className="space-y-1">
                    <p className="font-book italic text-[13px] mp-text leading-relaxed">
                      &ldquo;Break the pattern today or the loop will repeat itself tomorrow.&rdquo;
                    </p>
                    <footer className="text-[11px] font-medium mp-green">&mdash; {DEVELOPER_NAME}</footer>
                  </blockquote>
                  <p className="text-[11px] mp-faint leading-relaxed">
                    A profitable rule-breaking trade is not a good trade. A disciplined loss still proves your edge.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Grounded Pillar Strip */}
          <div className="mt-12 md:mt-14 grid grid-cols-2 lg:grid-cols-4 gap-6 border-t mp-border-subtle pt-8">
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold mp-text tabular-nums">4</p>
              <p className="text-xs font-medium mp-text">Chapters per trade book</p>
              <p className="text-[11.5px] mp-muted">From pre-trade level to voice reflection</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold mp-text tabular-nums">2</p>
              <p className="text-xs font-medium mp-text">Strictly isolated books</p>
              <p className="text-[11.5px] mp-muted">Live and Demo never contaminate stats</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold mp-text tabular-nums">50</p>
              <p className="text-xs font-medium mp-text">Traders per group chat</p>
              <p className="text-[11.5px] mp-muted">Polls, files, and side-by-side tab sharing</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-2xl font-semibold mp-green tabular-nums">0</p>
              <p className="text-xs font-medium mp-text">Broker keys required</p>
              <p className="text-[11.5px] mp-muted">Your account data stays strictly private</p>
            </div>
          </div>
        </section>

        {/* ── Section 2: Interactive Live Product Preview (#preview) ── */}
        <section id="preview" className="border-t mp-border-subtle mp-surface/40">
          <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 md:py-20">
            <LandingInteractiveShowcase onStartFree={() => jumpToAuth('signup')} />
          </div>
        </section>

        {/* ── Section 3: Wide Editorial Frame + Before vs. Inside Shift (#method) ── */}
        <section id="method" className="border-t mp-border-subtle">
          <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 md:py-20 space-y-14">
            <div className="rounded-2xl overflow-hidden border mp-border mp-surface mp-shadow relative">
              <div className="aspect-[16/9] max-h-[460px] w-full relative overflow-hidden">
                {heroImgFailed ? (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center p-8 text-center"
                    style={{
                      background:
                        'radial-gradient(ellipse 70% 60% at 50% 45%, var(--mp-green-soft) 0%, var(--mp-surface) 75%)',
                    }}
                  >
                    <LineChart className="w-10 h-10 mp-green mb-3" />
                    <p className="text-lg font-semibold mp-text">The desk for disciplined traders</p>
                  </div>
                ) : (
                  <img
                    src={heroDeskImg}
                    alt="A focused trader seated at a minimalist dark desk before market open with a chart monitor and green hardcover journal"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(14,17,24,0.88) 0%, rgba(14,17,24,0.34) 48%, rgba(14,17,24,0.08) 100%)',
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 p-6 md:p-10 flex flex-wrap items-end justify-between gap-4">
                  <div className="max-w-xl space-y-1.5">
                    <p className="font-hand text-xl text-emerald-400">
                      Process first · Outcome second
                    </p>
                    <p className="font-book text-xl md:text-2xl font-medium text-white leading-snug">
                      One serious season of honest journaling changes a trader faster than ten new indicators.
                    </p>
                  </div>
                  <p className="text-xs text-slate-300 whitespace-nowrap">
                    Live · Demo · Private Library
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-8">
              <div className="max-w-2xl space-y-3">
                <p className="font-hand text-xl mp-green">Why traders stay here</p>
                <h2 className="text-2xl md:text-4xl font-semibold tracking-tight leading-tight">
                  Break the cycle that keeps blowing accounts.
                </h2>
                <p className="text-sm md:text-[15px] mp-muted leading-relaxed">
                  You do not need more chart noise. You need an honest mirror showing what you did before, during, and after every position.
                </p>
              </div>

              <div className="divide-y mp-border-subtle border-y mp-border-subtle">
                {TRANSFORMATION_SHIFTS.map((item) => (
                  <div
                    key={item.num}
                    className="py-6 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-baseline"
                  >
                    <span className="md:col-span-1 font-book italic text-sm mp-green tabular-nums">
                      {item.num}
                    </span>
                    <div className="md:col-span-5 space-y-1">
                      <p className="text-xs font-medium mp-red">Without a journal</p>
                      <p className="text-sm mp-muted leading-relaxed">{item.before}</p>
                    </div>
                    <div className="md:col-span-6 space-y-1">
                      <p className="text-xs font-medium mp-green">Inside TradeMind</p>
                      <p className="text-sm md:text-[15px] font-medium mp-text leading-relaxed">
                        {item.after}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── Section 4: The 4-Chapter Book & Cover Craft + Asymmetric Platform Grid ── */}
        <section id="inside" className="border-t mp-border-subtle mp-surface/40">
          <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 md:py-20 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-5 flex flex-col">
                <div className="flex-1 rounded-2xl overflow-hidden border mp-border mp-surface mp-shadow relative min-h-[300px]">
                  {booksImgFailed ? (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center p-8 text-center"
                      style={{
                        background:
                          'radial-gradient(ellipse 70% 60% at 50% 45%, var(--mp-green-soft) 0%, var(--mp-surface) 75%)',
                      }}
                    >
                      <BookOpen className="w-10 h-10 mp-green mb-3" />
                      <p className="text-base font-semibold mp-text">Hardcover trade books</p>
                    </div>
                  ) : (
                    <img
                      src={journalBooksImg}
                      alt="Three linen-cloth hardcover journals in forest green, midnight navy, and burgundy resting on dark slate"
                      referrerPolicy="no-referrer"
                      onError={() => setBooksImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col justify-center space-y-7">
                <div className="space-y-3">
                  <p className="font-hand text-xl mp-green">The 4-chapter trade book</p>
                  <h2 className="text-2xl md:text-4xl font-semibold tracking-tight leading-tight">
                    Every session becomes a hardcover book you actually want to open.
                  </h2>
                  <p className="text-sm mp-muted leading-relaxed">
                    Choose custom cloth covers with symbolic artwork, stamp your trader name on the front, and open each book smoothly into four clear chapters.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6 pt-1">
                  {BOOK_CHAPTERS.map((ch) => (
                    <div key={ch.num} className="space-y-1.5">
                      <p className="text-xs font-book italic mp-green tabular-nums">{ch.num}</p>
                      <h3 className="text-sm font-semibold mp-text">{ch.title}</h3>
                      <p className="text-xs mp-muted leading-relaxed">{ch.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Real Cover Artwork Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {COVER_GALLERY.map((cover) => (
                <div key={cover.id} className="space-y-2">
                  <div className="aspect-[4/3] rounded-xl overflow-hidden border mp-border-subtle mp-surface">
                    {coverErrors[cover.id] ? (
                      <div className="w-full h-full mp-surface-2 flex items-center justify-center">
                        <BookOpen className="w-6 h-6 mp-green" />
                      </div>
                    ) : (
                      <img
                        src={cover.img}
                        alt={`${cover.label} hardcover journal artwork`}
                        referrerPolicy="no-referrer"
                        onError={() => setCoverErrors((p) => ({ ...p, [cover.id]: true }))}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium mp-text truncate">{cover.label}</span>
                    <span className="mp-faint text-[11px] truncate">{cover.motto}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Asymmetric Platform Bento Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2 mp-surface border mp-border rounded-2xl p-7 space-y-3">
                <ShieldCheck className="w-5 h-5 mp-green" />
                <h3 className="text-base font-semibold mp-text">
                  Strict Live &amp; Demo separation with audit trails
                </h3>
                <p className="text-sm mp-muted leading-relaxed max-w-2xl">
                  Never fool yourself with demo profits mixed into real-money stats. Every journal book, calendar total, equity curve, and process matrix separates Live from Demo by default — and logs a reason whenever a book classification changes.
                </p>
              </div>

              <div className="mp-surface border mp-border rounded-2xl p-7 space-y-3">
                <CalendarDays className="w-5 h-5 mp-green" />
                <h3 className="text-base font-semibold mp-text">
                  Trading Calendar &amp; streaks
                </h3>
                <p className="text-sm mp-muted leading-relaxed">
                  Track daily net P&amp;L, honor deliberate no-trade days, and stay consistent with gentle journaling streak tracking.
                </p>
              </div>

              <div className="mp-surface border mp-border rounded-2xl p-7 space-y-3">
                <Mic className="w-5 h-5 mp-green" />
                <h3 className="text-base font-semibold mp-text">
                  Voice notes &amp; transcription
                </h3>
                <p className="text-sm mp-muted leading-relaxed">
                  Talk through your setup right after close with pause, resume, playback, downloads, and opt-in transcription.
                </p>
              </div>

              <div className="md:col-span-2 mp-surface border mp-border rounded-2xl p-7 space-y-3">
                <LineChart className="w-5 h-5 mp-green" />
                <h3 className="text-base font-semibold mp-text">
                  Weekly Prep books, Checklists &amp; Risk Guardrails
                </h3>
                <p className="text-sm mp-muted leading-relaxed max-w-2xl">
                  Prepare every Sunday with structured Weekly Prep books, lock in daily max-loss and trade-count limits, and watch your Growth Index evolve alongside your closed-trade equity curve.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Section 5: Community + Privacy Guarantee (#community) ── */}
        <section id="community" className="border-t mp-border-subtle">
          <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 md:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <div className="lg:col-span-7 space-y-6">
                <div className="space-y-3">
                  <p className="font-hand text-xl mp-green">Grow alongside disciplined peers</p>
                  <h2 className="text-2xl md:text-4xl font-semibold tracking-tight leading-tight">
                    A focused trader community built for substance, not noise.
                  </h2>
                  <p className="text-sm md:text-[15px] mp-muted leading-relaxed max-w-xl">
                    Trading alone gets heavy fast. TradeMind Community keeps your accountability circle right next to your desk — with zero signal spam and zero distracting video calls.
                  </p>
                </div>

                <div className="divide-y mp-border-subtle border-y mp-border-subtle text-sm">
                  <div className="py-4 flex items-start gap-3">
                    <MessageCircle className="w-4 h-4 mp-green shrink-0 mt-1" />
                    <div>
                      <p className="font-semibold mp-text">Seamless 1-on-1 &amp; group chats</p>
                      <p className="text-xs mp-muted mt-0.5 leading-relaxed">
                        Polls, document sharing, message editing, delete for everyone, starring, forwarding, disappearing timers, read receipts, mute/pin/archive, and typing indicators.
                      </p>
                    </div>
                  </div>
                  <div className="py-4 flex items-start gap-3">
                    <Users className="w-4 h-4 mp-green shrink-0 mt-1" />
                    <div>
                      <p className="font-semibold mp-text">Side-by-side tab sharing</p>
                      <p className="text-xs mp-muted mt-0.5 leading-relaxed">
                        Dock Feed, Groups, Sessions, or Discover right beside your chat so members review the same view together — without turning your screen into a video call.
                      </p>
                    </div>
                  </div>
                  <div className="py-4 flex items-start gap-3">
                    <BookOpen className="w-4 h-4 mp-green shrink-0 mt-1" />
                    <div>
                      <p className="font-semibold mp-text">Instagram-style trader profiles</p>
                      <p className="text-xs mp-muted mt-0.5 leading-relaxed">
                        Build a clean profile grid of setups, chart reflections, and lessons filtered by your favorite instruments — never profit screenshots.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 mp-surface border mp-border rounded-2xl p-7 md:p-8 space-y-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl mp-green-bg flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4 mp-green" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold mp-text">Privacy by default</h3>
                    <p className="text-xs mp-faint">What never leaves your private desk</p>
                  </div>
                </div>

                <ul className="space-y-3 text-sm mp-text">
                  {PRIVATE_GUARANTEES.map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 mp-green shrink-0 mt-0.5" />
                      <span className="leading-snug">{line}</span>
                    </li>
                  ))}
                </ul>

                <p className="pt-4 border-t mp-border-subtle text-xs mp-muted leading-relaxed">
                  You decide what to publish to the Feed or send in chat. Nothing inside your personal Journal is ever indexed, scored publicly, or visible to other members.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Section 6: Objection-Handling FAQ Accordion (#faq) ── */}
        <section id="faq" className="border-t mp-border-subtle mp-surface/40">
          <div className="max-w-3xl mx-auto px-6 md:px-10 py-16 md:py-20 space-y-8">
            <div className="text-center space-y-2.5">
              <p className="font-hand text-xl mp-green">Honest answers</p>
              <h2 className="text-2xl md:text-4xl font-semibold tracking-tight leading-tight">
                Questions before you open your book
              </h2>
            </div>

            <div className="divide-y mp-border-subtle border-y mp-border-subtle">
              {FAQ_ITEMS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      aria-expanded={open}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                    >
                      <span className="text-sm md:text-[15px] font-semibold mp-text group-hover:mp-green transition-colors">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 mp-muted shrink-0 transition-transform duration-200 ${
                          open ? 'rotate-180 mp-green' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <p className="pb-5 text-sm mp-muted leading-relaxed mp-panel-enter">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── Section 7: Meet the Developer (#contact) ── */}
        <section id="contact" className="border-t mp-border-subtle">
          <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 md:py-20">
            <div className="mp-surface border mp-border rounded-2xl p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-3">
                <p className="font-hand text-xl mp-green">Built by a person you can reach</p>
                <h2 className="text-2xl md:text-3xl font-semibold tracking-tight mp-text">
                  Crafted directly by {DEVELOPER_NAME}
                </h2>
                <p className="text-sm mp-muted leading-relaxed max-w-xl">
                  TradeMind is built for traders who are tired of winging it and ready to treat every session like a real business. Questions, setup help, or feedback? Reach out directly.
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl mp-surface-2">
                  <a
                    href={`tel:${DEVELOPER_PHONE}`}
                    className="flex items-center gap-3 min-w-0 hover:opacity-85 transition-opacity"
                  >
                    <Phone className="w-4 h-4 mp-green shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] mp-faint">Phone / WhatsApp</p>
                      <p className="text-sm font-mono font-medium mp-text tabular-nums truncate">
                        {DEVELOPER_PHONE}
                      </p>
                    </div>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyPhone()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg mp-surface text-[11px] font-medium mp-muted hover:mp-text cursor-pointer shrink-0 whitespace-nowrap"
                    aria-label="Copy phone number"
                  >
                    {copiedPhone ? (
                      <>
                        <Check className="w-3.5 h-3.5 mp-green" />
                        <span className="mp-green">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <a
                  href={`mailto:${DEVELOPER_EMAIL}`}
                  className="flex items-center gap-3 px-4 py-3.5 rounded-xl mp-surface-2 hover:opacity-90 transition-opacity"
                >
                  <Mail className="w-4 h-4 mp-green shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] mp-faint">Email</p>
                    <p className="text-sm font-mono font-medium mp-text truncate">
                      {DEVELOPER_EMAIL}
                    </p>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ── Section 8: Final Conversion CTA ── */}
        <section className="border-t mp-border-subtle mp-surface/45">
          <div className="max-w-4xl mx-auto px-6 md:px-10 py-16 md:py-20 text-center space-y-5">
            <p className="font-hand text-2xl mp-green">Take a seat, open your book.</p>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight leading-tight max-w-2xl mx-auto">
              Your next chapter starts with one honest journal entry.
            </h2>
            <p className="text-sm md:text-[15px] mp-muted max-w-xl mx-auto leading-relaxed">
              Create your private TradeMind account in seconds, log your first trade book by date, and build consistency you can actually see.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => jumpToAuth('signup')}
                className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold rounded-xl mp-shadow-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'var(--mp-green)', color: '#ffffff' }}
              >
                <span>Open your first journal book</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* ── Quiet Footer ── */}
      <footer className="border-t mp-border-subtle mp-surface">
        <div className="max-w-6xl mx-auto px-6 md:px-10 py-8 flex flex-wrap items-center justify-between gap-6 text-xs mp-faint">
          <div className="flex flex-wrap items-center gap-4">
            <MindpipWordmark size="sm" />
            <span aria-hidden="true">·</span>
            <span>Built by {DEVELOPER_NAME}</span>
            <span aria-hidden="true">·</span>
            <a href={`tel:${DEVELOPER_PHONE}`} className="font-mono hover:mp-text tabular-nums">
              {DEVELOPER_PHONE}
            </a>
            <span aria-hidden="true">·</span>
            <a href={`mailto:${DEVELOPER_EMAIL}`} className="font-mono hover:mp-text">
              {DEVELOPER_EMAIL}
            </a>
          </div>

          <div className="flex items-center gap-5">
            <a href="#preview" className="hover:mp-text transition-colors whitespace-nowrap">
              Preview
            </a>
            <a href="#method" className="hover:mp-text transition-colors whitespace-nowrap">
              Method
            </a>
            <a href="#community" className="hover:mp-text transition-colors whitespace-nowrap">
              Community
            </a>
            <a href="#faq" className="hover:mp-text transition-colors whitespace-nowrap">
              FAQ
            </a>
            <button
              type="button"
              onClick={onToggleTheme}
              className="hover:mp-text transition-colors cursor-pointer whitespace-nowrap"
            >
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
