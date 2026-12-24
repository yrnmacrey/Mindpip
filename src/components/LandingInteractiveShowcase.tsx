import { useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCheck,
  Columns2,
  Grid3X3,
  Heart,
  LineChart,
  Lock,
  MessageCircle,
  Mic,
  TrendingUp,
  Users,
} from 'lucide-react';
import coverDawnClimb from '../assets/images/cover_dawn_climb_1797764689161.jpg';
import coverLighthouse from '../assets/images/cover_lighthouse_calm_1797764691085.jpg';
import coverQuietProcess from '../assets/images/cover_quiet_process_1797764690174.jpg';

type PreviewTab = 'book' | 'process' | 'chat' | 'profile';

const PREVIEW_TABS: Array<{ id: PreviewTab; label: string; icon: typeof BookOpen }> = [
  { id: 'book', label: 'Trade Book', icon: BookOpen },
  { id: 'process', label: 'Process Matrix', icon: LineChart },
  { id: 'chat', label: 'Group Chat', icon: MessageCircle },
  { id: 'profile', label: 'Trader Profile', icon: Grid3X3 },
];

const INITIAL_CONFIRMATIONS = [
  { id: 'htf', label: 'Higher-timeframe bias aligned (H4 bullish structure)', checked: true },
  { id: 'aoi', label: 'Price tapped planned demand area — no chasing', checked: true },
  { id: 'risk', label: 'Position sized within 1.0% max risk guardrail', checked: true },
  { id: 'calm', label: 'Pre-trade emotion check completed (calm, unhurried)', checked: false },
];

const POLL_OPTIONS = [
  { id: 'wait', label: 'Wait for NY open sweep', baseVotes: 5 },
  { id: 'long', label: 'H1 pullback continuation', baseVotes: 3 },
  { id: 'flat', label: 'Stand aside today', baseVotes: 2 },
];

export function LandingInteractiveShowcase({ onStartFree }: { onStartFree: () => void }) {
  const [activeTab, setActiveTab] = useState<PreviewTab>('book');
  const [confirmations, setConfirmations] = useState(INITIAL_CONFIRMATIONS);
  const [pollVote, setPollVote] = useState<string>('wait');
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [highlightFilter, setHighlightFilter] = useState<string>('All');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const checkedCount = confirmations.filter((c) => c.checked).length;

  const toggleConfirmation = (id: string) => {
    setConfirmations((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  const totalPollVotes = POLL_OPTIONS.reduce(
    (sum, opt) => sum + opt.baseVotes + (pollVote === opt.id ? 1 : 0),
    0
  );

  const sampleGridTiles = [
    {
      id: 'g1',
      pair: 'XAU/USD',
      title: 'Clean NY demand retest',
      likes: 24,
      img: coverDawnClimb,
    },
    {
      id: 'g2',
      pair: 'EUR/USD',
      title: 'Patience paid — no FOMO',
      likes: 18,
      img: coverLighthouse,
    },
    {
      id: 'g3',
      pair: 'NAS100',
      title: 'Weekly review discipline note',
      likes: 31,
      img: coverQuietProcess,
    },
  ].filter((t) => highlightFilter === 'All' || t.pair === highlightFilter);

  return (
    <div className="space-y-6">
      {/* Header row + interactive segmented switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-xl space-y-2">
          <p className="font-hand text-xl mp-green">Try the workspace before you sign up</p>
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight leading-tight mp-text">
            One calm desk connecting your journal, psychology, and trusted trading circle.
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Interactive workspace preview"
          className="inline-flex items-center gap-1 p-1 rounded-xl mp-surface border mp-border overflow-x-auto max-w-full"
        >
          {PREVIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active ? 'mp-green-bg mp-green font-semibold' : 'mp-muted hover:mp-text'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Elevated Desk Preview Stage */}
      <div className="mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow">
        {/* Quiet chrome bar */}
        <div className="px-5 py-3 border-b mp-border-subtle flex items-center justify-between gap-4 mp-surface-2/60">
          <div className="flex items-center gap-2 text-xs mp-muted min-w-0">
            <span className="font-semibold mp-text whitespace-nowrap">
              {PREVIEW_TABS.find((t) => t.id === activeTab)?.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">Interactive sample preview — click any control below</span>
          </div>
          <button
            type="button"
            onClick={onStartFree}
            className="text-xs font-semibold mp-green hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open your own desk
          </button>
        </div>

        {/* Dynamic Interactive View Body */}
        <div key={activeTab} className="mp-panel-enter">
          {activeTab === 'book' && (
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left linen cover summary */}
              <div className="lg:col-span-4 p-7 sm:p-8 flex flex-col justify-between gap-6 border-b lg:border-b-0 lg:border-r mp-border-subtle bg-gradient-to-br from-[#10382e] via-[#0e2d25] to-[#0a1f1a] text-white mp-book-linen">
                <div className="space-y-2">
                  <p className="text-[11px] font-mono tracking-wider text-emerald-300">
                    LIVE BOOK · 04 CHAPTERS
                  </p>
                  <h3 className="font-book text-2xl font-medium leading-snug text-white">
                    London Session — XAU/USD
                  </h3>
                  <p className="text-xs text-emerald-100/80 leading-relaxed">
                    Tick confirmations on the right to see how every entry earns its place inside your book.
                  </p>
                </div>

                <div className="space-y-3 pt-4 border-t border-white/15">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-emerald-200/80">Readiness checklist</span>
                    <span className="font-mono text-base font-semibold text-white tabular-nums">
                      {checkedCount}/{confirmations.length}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-200"
                      style={{ width: `${(checkedCount / confirmations.length) * 100}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-emerald-100/75">
                    {checkedCount === confirmations.length
                      ? 'All confirmations ticked — disciplined entry approved.'
                      : 'Complete every check before clicking buy or sell.'}
                  </p>
                </div>
              </div>

              {/* Right ruled journal page */}
              <div className="lg:col-span-8 p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs mp-faint border-b mp-border-subtle pb-3">
                  <span className="font-book italic text-sm mp-text">
                    Chapter 02. Entry &amp; Confirmations
                  </span>
                  <span className="font-mono tabular-nums">Risk 1.0% · Planned R:R 1:2.8</span>
                </div>

                <div className="space-y-2.5">
                  {confirmations.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleConfirmation(item.id)}
                      className="w-full px-4 py-3 rounded-xl mp-surface-2/70 hover:mp-surface-2 flex items-center gap-3 text-left transition-colors cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                          item.checked ? 'border-transparent text-white' : 'mp-border mp-surface'
                        }`}
                        style={item.checked ? { backgroundColor: 'var(--mp-green)' } : undefined}
                      >
                        {item.checked && <Check className="w-3.5 h-3.5 mp-check-pop" />}
                      </span>
                      <span
                        className={`text-sm leading-snug ${
                          item.checked ? 'mp-text font-medium' : 'mp-muted'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t mp-border-subtle text-xs mp-muted">
                  <div className="inline-flex items-center gap-2">
                    <Mic className="w-3.5 h-3.5 mp-green shrink-0" />
                    <span>Voice reflection attached · 01:42 · Ready to transcribe</span>
                  </div>
                  <span className="font-hand text-base mp-green">
                    &ldquo;Wait for your level, never chase.&rdquo;
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'process' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-8 items-center">
              {/* Left: Process vs Outcome 2x2 Matrix */}
              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold mp-text">Process vs. Outcome Matrix</h3>
                  <span className="text-[11px] mp-faint">Illustrative sample</span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl p-4 mp-green-bg border mp-green-border space-y-1">
                    <p className="font-semibold mp-green">Disciplined Win</p>
                    <p className="font-mono text-2xl font-semibold mp-text tabular-nums">18</p>
                    <p className="text-[11.5px] mp-muted">Followed rules &amp; executed plan cleanly</p>
                  </div>
                  <div className="rounded-xl p-4 mp-surface-2 border mp-border-subtle space-y-1">
                    <p className="font-semibold mp-text">Disciplined Loss</p>
                    <p className="font-mono text-2xl font-semibold mp-text tabular-nums">9</p>
                    <p className="text-[11.5px] mp-muted">Still a good trade — risk stayed controlled</p>
                  </div>
                  <div className="rounded-xl p-4 mp-surface-2 border mp-border-subtle space-y-1">
                    <p className="font-semibold text-amber-600 dark:text-amber-400">Lucky Rule-Break</p>
                    <p className="font-mono text-2xl font-semibold mp-text tabular-nums">3</p>
                    <p className="text-[11.5px] mp-muted">Green P&amp;L that hides a dangerous habit</p>
                  </div>
                  <div className="rounded-xl p-4 mp-red-bg border border-rose-500/25 space-y-1">
                    <p className="font-semibold mp-red">Emotional Loss</p>
                    <p className="font-mono text-2xl font-semibold mp-text tabular-nums">2</p>
                    <p className="text-[11.5px] mp-muted">Triggered after fatigue or revenge urge</p>
                  </div>
                </div>
              </div>

              {/* Right: Clean SVG illustrative equity & discipline curve */}
              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold mp-text">Equity Curve + Discipline Trend</h3>
                  <span className="font-mono text-xs mp-green tabular-nums">+11.4R over 32 trades</span>
                </div>
                <div className="rounded-xl mp-surface-2/60 border mp-border-subtle p-4">
                  <svg viewBox="0 0 420 175" className="w-full h-auto" role="img" aria-label="Sample cumulative R-multiple curve">
                    <defs>
                      <linearGradient id="mpPreviewEq" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#089981" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#089981" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>
                    {[35, 75, 115, 155].map((y) => (
                      <line key={y} x1="0" y1={y} x2="420" y2={y} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="4 4" />
                    ))}
                    <path
                      d="M 8 142 L 42 134 L 78 140 L 116 118 L 154 126 L 194 96 L 232 104 L 274 74 L 312 80 L 352 46 L 412 24 L 412 165 L 8 165 Z"
                      fill="url(#mpPreviewEq)"
                    />
                    <path
                      d="M 8 142 L 42 134 L 78 140 L 116 118 L 154 126 L 194 96 L 232 104 L 274 74 L 312 80 L 352 46 L 412 24"
                      fill="none"
                      stroke="#089981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx="412" cy="24" r="4.5" fill="#089981" />
                    <text x="8" y="20" fill="currentColor" opacity="0.55" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                      LIVE BOOK · SAMPLE
                    </text>
                  </svg>
                </div>
                <p className="text-xs mp-muted leading-relaxed">
                  See exactly which sessions, pairs, and emotional states produce your cleanest execution — with Live and Demo separated by default.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'chat' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[340px]">
              {/* WhatsApp-style group chat stream */}
              <div className={`${dockOpen ? 'lg:col-span-7' : 'lg:col-span-12'} flex flex-col`}>
                <div className="px-4 py-3 mp-wa-header border-b mp-border-subtle flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full mp-green-bg flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4 mp-green" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold mp-text">NY Open Squad</p>
                      <p className="text-[11px] mp-muted">Group chat · 12 members · no video calls</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDockOpen((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                      dockOpen ? 'mp-green-bg mp-green' : 'mp-surface-2 mp-muted hover:mp-text'
                    }`}
                  >
                    <Columns2 className="w-3.5 h-3.5" />
                    <span>{dockOpen ? 'Hide tab' : 'Share tab'}</span>
                  </button>
                </div>

                <div className="flex-1 mp-wa-canvas p-4 sm:p-5 space-y-3">
                  <div className="max-w-[85%] mp-wa-bubble-in rounded-xl rounded-tl-none px-3.5 py-2 text-xs space-y-1">
                    <p className="font-semibold mp-green text-[11px]">@amara_fx</p>
                    <p className="leading-relaxed">
                      Sitting on hands until price sweeps the Asian high. Remember: <strong>one clean setup</strong> beats three rushed entries.
                    </p>
                  </div>

                  {/* Interactive poll inside preview */}
                  <div className="max-w-[88%] sm:max-w-[75%] mp-wa-bubble-in rounded-xl px-3.5 py-2.5 space-y-2 text-xs">
                    <p className="font-semibold">Quick check — XAU/USD plan for NY open?</p>
                    <div className="space-y-1.5">
                      {POLL_OPTIONS.map((opt) => {
                        const votes = opt.baseVotes + (pollVote === opt.id ? 1 : 0);
                        const pct = Math.round((votes / totalPollVotes) * 100);
                        const selected = pollVote === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPollVote(opt.id)}
                            className="w-full relative rounded-lg overflow-hidden bg-black/5 dark:bg-white/10 px-2.5 py-1.5 text-left cursor-pointer"
                          >
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-0 left-0 transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: selected
                                  ? 'rgba(8, 153, 129, 0.34)'
                                  : 'rgba(148, 163, 184, 0.2)',
                              }}
                            />
                            <div className="relative flex items-center justify-between gap-2 text-[11.5px]">
                              <span className="font-medium truncate">{opt.label}</span>
                              <span className="font-mono tabular-nums shrink-0">{pct}%</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <div className="max-w-[80%] mp-wa-bubble-out rounded-xl rounded-tr-none px-3.5 py-2 text-xs space-y-1">
                      <p className="leading-relaxed">
                        Aligned. Shared the Feed tab alongside chat so we can review levels together.
                      </p>
                      <div className="flex justify-end items-center gap-1 text-[10px] mp-wa-meta tabular-nums">
                        <span>08:42</span>
                        <CheckCheck className="w-3.5 h-3.5 mp-wa-read" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Docked Side-by-Side Tab Preview */}
              {dockOpen && (
                <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l mp-border-subtle mp-doodle-bg p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold mp-text inline-flex items-center gap-1.5">
                        <Columns2 className="w-3.5 h-3.5 mp-green" />
                        <span>Shared tab: Feed</span>
                      </span>
                      <span className="text-[11px] mp-faint">Side-by-side</span>
                    </div>

                    <div className="mp-surface border mp-border-subtle rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-[11px] mp-faint">
                        <span className="font-semibold mp-text">@david_m</span>
                        <span>XAU/USD · Neutral</span>
                      </div>
                      <p className="font-medium mp-text">Why I skipped the first breakout candle</p>
                      <p className="mp-muted leading-relaxed">
                        Volume stayed flat and my checklist was only 3/4 complete. Waiting protected my drawdown for the week.
                      </p>
                    </div>

                    <div className="mp-surface border mp-border-subtle rounded-xl p-3.5 flex items-center gap-2 text-xs mp-muted">
                      <Lock className="w-3.5 h-3.5 mp-green shrink-0" />
                      <span>Your personal Journal &amp; Analytics stay private if you dock them here.</span>
                    </div>
                  </div>

                  <p className="text-[11px] mp-faint">
                    Supports polls, file attachments, editing, starring, forwarding, disappearing timers, and group admin controls.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="p-6 sm:p-8 space-y-6 max-w-3xl mx-auto">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                <div
                  className="w-20 h-20 rounded-full p-[3px] shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #089981 0%, #34d399 55%, #0f766e 100%)',
                  }}
                >
                  <div className="w-full h-full rounded-full mp-surface flex items-center justify-center font-display text-2xl font-semibold mp-green border-2 border-[color:var(--mp-bg)]">
                    K
                  </div>
                </div>

                <div className="space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-lg font-medium mp-text">@kieran_trades</h3>
                    <span className="text-xs mp-muted">Price Action · Swing</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-5 text-xs tabular-nums">
                    <span><strong className="mp-text">28</strong> <span className="mp-muted">posts</span></span>
                    <span><strong className="mp-text">142</strong> <span className="mp-muted">followers</span></span>
                    <span><strong className="mp-text">64</strong> <span className="mp-muted">following</span></span>
                    <span><strong className="mp-text">19</strong> <span className="mp-muted">friends</span></span>
                  </div>
                  <p className="text-xs mp-muted max-w-md leading-relaxed">
                    Trading fewer sessions with tighter review. Sharing chart lessons and patience reminders — never P&amp;L flexing.
                  </p>
                </div>
              </div>

              {/* Focus highlights filter row */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {['All', 'XAU/USD', 'EUR/USD', 'NAS100'].map((inst) => (
                  <button
                    key={inst}
                    type="button"
                    onClick={() => setHighlightFilter(inst)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      highlightFilter === inst
                        ? 'mp-green-bg mp-green font-semibold'
                        : 'mp-surface-2 mp-muted hover:mp-text'
                    }`}
                  >
                    {inst}
                  </button>
                ))}
              </div>

              {/* 3-Column Instagram-style grid */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {sampleGridTiles.map((tile) => (
                  <div
                    key={tile.id}
                    className="relative aspect-square rounded-xl overflow-hidden border mp-border-subtle group"
                  >
                    {imgErrors[tile.id] ? (
                      <div className="w-full h-full mp-surface-2 flex items-center justify-center">
                        <TrendingUp className="w-6 h-6 mp-green" />
                      </div>
                    ) : (
                      <img
                        src={tile.img}
                        alt={tile.title}
                        referrerPolicy="no-referrer"
                        onError={() => setImgErrors((p) => ({ ...p, [tile.id]: true }))}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-2.5 sm:p-3 text-white"
                    >
                      <span className="text-[10px] font-mono text-emerald-300">{tile.pair}</span>
                      <span className="text-[11px] sm:text-xs font-medium leading-tight line-clamp-2">
                        {tile.title}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] text-white/80 mt-1 tabular-nums">
                        <Heart className="w-3 h-3 fill-white" />
                        {tile.likes}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-[11px] mp-faint text-center">
                Public profiles never reveal P&amp;L, account balances, private journal entries, or email addresses.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
