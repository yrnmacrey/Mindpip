import { useRef, useState } from 'react';
import {
  Sun,
  Moon,
  Eye,
  EyeOff,
  ArrowRight,
  Phone,
  Mail,
  Copy,
  Check,
  ShieldCheck,
  Mic,
  LineChart,
  CalendarDays,
  BookOpen,
} from 'lucide-react';
import type { ThemeMode } from '../types/mindpip';
import { MindpipWordmark } from './MindpipWordmark';
import heroDeskImg from '../assets/images/hero_trader_desk_1797684315249.jpg';
import journalBooksImg from '../assets/images/journal_books_editorial_1797684314949.jpg';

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
    desc: 'Tick your rule-based confirmations one by one. Hesitation and FOMO disappear when every entry must earn its checkmarks.',
  },
  {
    num: '03.',
    title: 'Close & Final Screenshot',
    desc: 'Capture the close screenshot, record exactly why you exited, and note what the chart taught you while it is still fresh.',
  },
  {
    num: '04.',
    title: 'Emotional Stats, Journal & Voice Notes',
    desc: 'Log confidence, urges, triggers, and raw voice reflections directly inside the trade book so patterns cannot hide.',
  },
];

const TRANSFORMATION_SHIFTS = [
  {
    num: '01.',
    before: 'Revenge trading after a loss with no record of what triggered it',
    after: 'Linked emotional check-ins expose your exact urges before they drain your account',
  },
  {
    num: '02.',
    before: 'Mixing Demo experiments and Live trades inside one messy spreadsheet',
    after: 'Dedicated Live and Demo hardcover books with strict, auditable separation',
  },
  {
    num: '03.',
    before: 'Judging yourself only on whether a trade closed green or red',
    after: 'A process-vs-outcome matrix that calls out lucky rule-breaks and honors disciplined losses',
  },
  {
    num: '04.',
    before: 'Forgetting your reasoning two days after the candle closed',
    after: 'Before/after chart screenshots, checklists, and recorded voice notes saved permanently by date',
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
  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [booksImgFailed, setBooksImgFailed] = useState(false);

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
      // Clipboard API unavailable; phone remains directly clickable via tel:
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
    <div className="min-h-screen mp-bg mp-text flex flex-col">
      {/* Clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 mp-surface/95 backdrop-blur-sm border-b mp-border-subtle">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8 px-6 md:px-10 h-16">
          <a href="#top" aria-label="TradeMind Home" className="whitespace-nowrap shrink-0">
            <MindpipWordmark size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium mp-muted">
            <a href="#why" className="hover:mp-text transition-colors whitespace-nowrap shrink-0">
              Why TradeMind
            </a>
            <a href="#method" className="hover:mp-text transition-colors whitespace-nowrap shrink-0">
              The Method
            </a>
            <a href="#features" className="hover:mp-text transition-colors whitespace-nowrap shrink-0">
              Platform
            </a>
            <a href="#developer" className="hover:mp-text transition-colors whitespace-nowrap shrink-0">
              Developer
            </a>
          </nav>

          <button
            type="button"
            onClick={() => jumpToAuth('signup')}
            className="px-4 py-2 text-xs font-semibold rounded-lg mp-shadow-sm transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--mp-green)', color: '#ffffff' }}
          >
            Start Journal
          </button>
        </div>
      </header>

      <main id="top" className="flex-1 mp-chart-bg">
        {/* ── Section 1: Hero + Instant Sign-In / Sign-Up ── */}
        <section className="max-w-6xl mx-auto px-6 md:px-10 pt-10 pb-12 md:pt-14 md:pb-16">
          <div className="mp-view-enter grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="space-y-4">
                <p className="font-hand text-xl md:text-2xl mp-green">
                  A quiet home for honest trading reflection
                </p>
                <h1
                  className="font-semibold tracking-tight leading-[1.07] mp-text"
                  style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.65rem)' }}
                >
                  Change how you trade by changing how you remember every trade.
                </h1>
                <p className="text-[15px] md:text-base mp-muted max-w-xl leading-relaxed">
                  Most traders spend years switching strategies when the real leak is discipline, emotion, and zero honest review. TradeMind gives you one private trading desk to document setups before entry, audit every decision after close, and build consistency that actually compounds.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <button
                  type="button"
                  onClick={() => jumpToAuth('signup')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg mp-shadow-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: 'var(--mp-green)', color: '#ffffff' }}
                >
                  <span>Create your account</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#method"
                  className="text-sm font-medium mp-muted hover:mp-text underline underline-offset-4 transition-colors whitespace-nowrap"
                >
                  See the 4-chapter book
                </a>
              </div>

              <div className="pt-5 border-t mp-border-subtle flex flex-wrap items-center gap-x-3 gap-y-1 text-xs mp-faint">
                <span>Private &amp; encrypted</span>
                <span aria-hidden="true">·</span>
                <span>Strict Live &amp; Demo separation</span>
                <span aria-hidden="true">·</span>
                <span>Built by {DEVELOPER_NAME}</span>
              </div>
            </div>

            {/* Auth Card — immediately usable above the fold */}
            <div ref={authPanelRef} id="auth-panel" className="lg:col-span-5 flex items-center">
              <div className="w-full mp-surface border mp-border rounded-2xl p-7 md:p-8 space-y-5 mp-shadow">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">
                    {mode === 'signin'
                      ? 'Welcome back'
                      : mode === 'signup'
                        ? 'Start your journal'
                        : 'Reset password'}
                  </h2>
                  <div className="flex items-center gap-2">
                    {mode !== 'reset' && (
                      <div className="inline-flex items-center p-1 rounded-lg mp-surface-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => switchMode('signin')}
                          className={`px-2.5 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                            mode === 'signin' ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                          }`}
                        >
                          Sign in
                        </button>
                        <button
                          type="button"
                          onClick={() => switchMode('signup')}
                          className={`px-2.5 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                            mode === 'signup' ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                          }`}
                        >
                          Sign up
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

                {mode === 'reset' ? (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="w-full text-center text-xs mp-muted hover:mp-text underline cursor-pointer"
                  >
                    Back to sign in
                  </button>
                ) : (
                  <>
                    <div className="flex items-center gap-3 text-[11px] mp-faint">
                      <span className="flex-1 h-px" style={{ backgroundColor: 'var(--mp-border-subtle)' }} />
                      <span>or</span>
                      <span className="flex-1 h-px" style={{ backgroundColor: 'var(--mp-border-subtle)' }} />
                    </div>

                    <button
                      type="button"
                      onClick={onSignInGoogle}
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-xl text-sm font-medium border mp-border mp-surface-2 hover:opacity-85 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2.5 transition-opacity"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="currentColor"
                          d="M21.35 11.1H12v2.9h5.35c-.23 1.5-1.74 4.4-5.35 4.4-3.22 0-5.85-2.66-5.85-5.95s2.63-5.95 5.85-5.95c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.69 3.97 14.55 3 12 3 7.03 3 3 7.03 3 12s4.03 9 9 9c5.2 0 8.65-3.65 8.65-8.8 0-.59-.06-1.04-.15-1.1z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </button>
                  </>
                )}

                <p className="pt-3 border-t mp-border-subtle text-[11px] mp-faint leading-relaxed">
                  A profitable rule-breaking trade is not a good trade. A disciplined loss still proves your edge.
                </p>
              </div>
            </div>
          </div>

          {/* Wide 16:9 Editorial Trading Desk Frame */}
          <div className="mt-12 md:mt-16 rounded-2xl overflow-hidden border mp-border mp-surface mp-shadow relative">
            <div className="aspect-[16/9] max-h-[500px] w-full relative overflow-hidden">
              {heroImgFailed ? (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-8 text-center"
                  style={{
                    background:
                      'radial-gradient(ellipse 70% 60% at 50% 45%, var(--mp-green-soft) 0%, var(--mp-surface) 75%)',
                  }}
                >
                  <LineChart className="w-10 h-10 mp-green mb-3" />
                  <p className="text-lg font-semibold mp-text">The desk for locked-in traders</p>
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
                    Saved gently across sessions · Process first, outcome second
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
        </section>

        {/* ── Section 2: Before vs After Shift (#why) ── */}
        <section id="why" className="border-t mp-border-subtle mp-surface/50">
          <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 md:py-20 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="font-hand text-xl mp-green">Why traders feel at home here</p>
              <h2 className="text-2xl md:text-4xl font-semibold tracking-tight leading-tight">
                Break the cycle that keeps blowing accounts.
              </h2>
              <p className="text-sm md:text-[15px] mp-muted leading-relaxed">
                You do not need more chart noise. You need a mirror that shows exactly what you did before, during, and after every position.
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
        </section>

        {/* ── Section 3: The 4-Chapter Journal Book Method (#method) ── */}
        <section id="method" className="border-t mp-border-subtle">
          <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 md:py-20">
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
                    Every session becomes a dated hardcover book you actually want to open.
                  </h2>
                  <p className="text-sm mp-muted leading-relaxed">
                    Choose custom cloth cover colors, tag each book Live or Demo with your name embossed on the front, and open it with a smooth spread into four clear chapters.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6 pt-2">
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
          </div>
        </section>

        {/* ── Section 4: Asymmetric Platform Bento Grid (#features) ── */}
        <section id="features" className="border-t mp-border-subtle mp-surface/40">
          <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 md:py-20 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl space-y-2.5">
                <p className="font-hand text-xl mp-green">Crafted like a quiet study desk</p>
                <h2 className="text-2xl md:text-4xl font-semibold tracking-tight leading-tight">
                  Everything a mindful trader needs, nothing that distracts.
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2 mp-surface border mp-border rounded-2xl p-7 space-y-3">
                <ShieldCheck className="w-5 h-5 mp-green" />
                <h3 className="text-base font-semibold mp-text">
                  Strict Live &amp; Demo separation with audit trails
                </h3>
                <p className="text-sm mp-muted leading-relaxed max-w-2xl">
                  Never fool yourself with demo profits mixed into real-money stats. Every journal book, calendar total, P&amp;L curve, and process matrix separates Live from Demo by default — and asks for a logged reason if you ever switch a book&apos;s classification.
                </p>
              </div>

              <div className="mp-surface border mp-border rounded-2xl p-7 space-y-3">
                <CalendarDays className="w-5 h-5 mp-green" />
                <h3 className="text-base font-semibold mp-text">
                  Trading Calendar &amp; cloud backup
                </h3>
                <p className="text-sm mp-muted leading-relaxed">
                  Track daily net P&amp;L, log deliberate no-trade days, and keep every journal book, screenshot, and voice note synced safely in the cloud.
                </p>
              </div>

              <div className="mp-surface border mp-border rounded-2xl p-7 space-y-3">
                <Mic className="w-5 h-5 mp-green" />
                <h3 className="text-base font-semibold mp-text">
                  Voice notes &amp; transcription
                </h3>
                <p className="text-sm mp-muted leading-relaxed">
                  Talk through a setup immediately after close with pause, resume, playback, downloads, and opt-in AI transcription synced safely to your cloud account.
                </p>
              </div>

              <div className="md:col-span-2 mp-surface border mp-border rounded-2xl p-7 space-y-3">
                <LineChart className="w-5 h-5 mp-green" />
                <h3 className="text-base font-semibold mp-text">
                  Cumulative P&amp;L curve, Growth Index &amp; AI Coach
                </h3>
                <p className="text-sm mp-muted leading-relaxed max-w-2xl">
                  Watch your real closed-trade equity curve evolve alongside a separate psychology Growth Index, process-vs-outcome matrix, and consent-gated AI Coach that audits your discipline without overwriting your voice.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Section 5: Meet the Developer (#developer) ── */}
        <section id="developer" className="border-t mp-border-subtle">
          <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 md:py-20">
            <div className="mp-surface border mp-border rounded-2xl p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-3">
                <p className="font-hand text-xl mp-green">Made with care</p>
                <h2 className="text-2xl md:text-3xl font-semibold tracking-tight mp-text">
                  Built directly by {DEVELOPER_NAME}
                </h2>
                <p className="text-sm mp-muted leading-relaxed max-w-xl">
                  TradeMind is designed for traders who are tired of winging it and ready to treat every session like a business. If you have questions, need help getting set up, or want to share feedback to make your workspace even sharper, reach out directly.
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
                    onClick={handleCopyPhone}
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

        {/* ── Section 6: Final CTA ── */}
        <section className="border-t mp-border-subtle mp-surface/50">
          <div className="max-w-4xl mx-auto px-6 md:px-10 py-16 md:py-20 text-center space-y-5">
            <p className="font-hand text-2xl mp-green">Take a seat, open your book.</p>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight leading-tight">
              Your next chapter starts with one honest journal entry.
            </h2>
            <p className="text-sm md:text-[15px] mp-muted max-w-xl mx-auto leading-relaxed">
              Create your private TradeMind account in seconds, log your first trade book by date, and see your own edge clearly.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => jumpToAuth('signup')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl mp-shadow-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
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
            <a href="#why" className="hover:mp-text transition-colors whitespace-nowrap">
              Why
            </a>
            <a href="#method" className="hover:mp-text transition-colors whitespace-nowrap">
              Method
            </a>
            <a href="#features" className="hover:mp-text transition-colors whitespace-nowrap">
              Platform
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
