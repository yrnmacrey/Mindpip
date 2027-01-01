import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Edit3,
  Check,
  X,
  Search,
  Award,
  Flame,
  BookOpen,
  Sparkles,
  Pause,
  Play,
  ArrowRight,
  CheckSquare,
  Brain,
  Sun,
  Snowflake,
  Leaf,
  Flower2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { AccountFilter, CalendarDayStatus, JournalEntry } from '../types/mindpip';
import { formatMoney, netRealised, todayISO, formatShortDate } from '../lib/format';
import {
  PET_CHEERS,
  PET_RETURN_CHEERS,
  STREAK_MILESTONES,
  computeJournalingDates,
  computeLongestStreak,
  computeMilestoneDates,
  computeStreakFromDates,
  getNextMilestone,
  getPetStageInfo,
  isReturningAfterGap,
  loadPetState,
  recordPetActivity,
  renamePet,
  setPetMotionEnabled,
  syncAchievedMilestones,
  type PetMood,
  type StreakMilestone,
  type StreakPetState,
} from '../lib/streakPet';
import { StreakPetCharacter } from './StreakPetCharacter';
import { StreakPet3D } from './StreakPet3D';

interface CalendarViewProps {
  onOpenEntry: (id: string) => void;
}

type ActivityViewMode = 'all' | 'trades' | 'journal';
type StagePose = 'wave' | 'idle' | 'walk' | 'peek' | 'nap' | 'bounce' | 'celebrate';

const DAY_STATUS_LABELS: Record<CalendarDayStatus, string> = {
  traded: 'Traded',
  deliberate_no_trade: 'Deliberate no-trade',
  no_valid_setup: 'No valid setup',
  did_not_trade: 'Did not trade',
};

function getSeasonAccent(month: number): { label: string; Icon: typeof Sun } {
  if (month >= 2 && month <= 4) return { label: 'Spring', Icon: Flower2 };
  if (month >= 5 && month <= 7) return { label: 'Summer', Icon: Sun };
  if (month >= 8 && month <= 10) return { label: 'Autumn', Icon: Leaf };
  return { label: 'Winter', Icon: Snowflake };
}

function getChecklistPercent(entry: JournalEntry): number | null {
  const items = entry.checklistSnapshot?.items;
  if (!items || items.length === 0) return null;
  const done = items.filter((i) => i.checked).length;
  return Math.round((done / items.length) * 100);
}

export function CalendarView({ onOpenEntry }: CalendarViewProps) {
  const {
    user,
    entries,
    calendarDays,
    checkIns,
    accountFilter,
    setAccountFilter,
    saveCalendarDay,
    preferences,
  } = useApp();
  const currency = preferences?.currency || 'USD';
  const today = todayISO();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [activityView, setActivityView] = useState<ActivityViewMode>('all');
  const [instrumentFilter, setInstrumentFilter] = useState('All');
  const [strategyFilter, setStrategyFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Day status form
  const [dayStatusInput, setDayStatusInput] = useState<CalendarDayStatus>('deliberate_no_trade');
  const [dayNoteInput, setDayNoteInput] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  // Streak Pet State
  const [pet, setPet] = useState<StreakPetState>(() => loadPetState(user?.uid));
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [speechBubble, setSpeechBubble] = useState<string | null>(null);
  const [pose, setPose] = useState<StagePose>('wave');
  const [mood, setMood] = useState<PetMood>('happy');
  const [walkSlot, setWalkSlot] = useState<number>(0); // 0 = cushion left, 1 = middle, 2 = right near streak
  const [look, setLook] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [celebratingMilestone, setCelebratingMilestone] = useState<StreakMilestone | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);

  // Real journaling consistency dates — never login-only, never profitability-based
  const journalingDates = useMemo(
    () => computeJournalingDates(entries, calendarDays),
    [entries, calendarDays]
  );
  const currentStreak = useMemo(() => computeStreakFromDates(journalingDates), [journalingDates]);
  const longestStreak = useMemo(
    () => Math.max(computeLongestStreak(journalingDates), pet.longestStreak),
    [journalingDates, pet.longestStreak]
  );
  const milestoneDates = useMemo(() => computeMilestoneDates(journalingDates), [journalingDates]);
  const nextMilestone = useMemo(() => getNextMilestone(currentStreak), [currentStreak]);
  const { current: currentStage } = useMemo(
    () => getPetStageInfo(currentStreak, pet.totalXp, pet.longestStreak, pet.highestStage),
    [currentStreak, pet.totalXp, pet.longestStreak, pet.highestStage]
  );
  const returningAfterGap = useMemo(() => isReturningAfterGap(journalingDates), [journalingDates]);

  const reduceMotion = prefersReduced || !pet.motionEnabled;

  // Detect OS reduced-motion preference
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setPrefersReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  // Listen for cross-component pet state updates (e.g. renaming in sidebar)
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<StreakPetState>).detail;
      if (detail) setPet(detail);
    };
    window.addEventListener('trademind-pet-updated', handler);
    return () => window.removeEventListener('trademind-pet-updated', handler);
  }, []);

  // Sync achieved milestones from real saved journal history
  useEffect(() => {
    const synced = syncAchievedMilestones(user?.uid, journalingDates);
    setPet(synced);
  }, [user?.uid, journalingDates]);

  const showBubble = (text: string, durationMs = 4600) => {
    setSpeechBubble(text);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => setSpeechBubble(null), durationMs);
  };

  // Gentle greeting wave on opening the calendar
  useEffect(() => {
    if (returningAfterGap) {
      setMood('encouraging');
      setPose('wave');
      showBubble(PET_RETURN_CHEERS[0], 5600);
    } else if (entries.length === 0) {
      setMood('curious');
      setPose('wave');
      showBubble("Whenever you're ready, log your first journal entry or no-trade note!", 5600);
    } else {
      setMood('happy');
      setPose('wave');
      showBubble(`Good to see you! ${currentStreak > 0 ? `${currentStreak}-day journaling rhythm going strong.` : 'Ready for today’s page?'}`, 4600);
    }
    const settleTimer = window.setTimeout(() => {
      setPose((prev) => (prev === 'wave' ? 'idle' : prev));
    }, 2800);
    return () => {
      window.clearTimeout(settleTimer);
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Occasional calm organic movement across the safe companion stage strip
  useEffect(() => {
    if (reduceMotion || celebratingMilestone || editingName) {
      if (!celebratingMilestone) setPose('idle');
      if (reduceMotion) setWalkSlot(0);
      return;
    }

    const cycleTimer = window.setInterval(() => {
      const roll = Math.random();
      if (roll < 0.3) {
        // Gentle stroll along the safe strip
        setPose('walk');
        setMood('happy');
        setWalkSlot((prev) => (prev === 0 ? 1 : prev === 1 ? 2 : 0));
        window.setTimeout(() => setPose('idle'), 1900);
      } else if (roll < 0.55) {
        // Curious peek & look around
        setPose('peek');
        setMood('curious');
        setLook({ x: Math.random() > 0.5 ? 0.8 : -0.8, y: -0.2 });
        window.setTimeout(() => {
          setMood('happy');
          setPose('idle');
        }, 2600);
      } else if (roll < 0.78 && entries.length === 0) {
        // Cozy nap on quiet empty days
        setWalkSlot(0);
        setPose('nap');
        setMood('sleepy');
        window.setTimeout(() => {
          setMood('happy');
          setPose('idle');
        }, 4200);
      } else {
        // Peaceful rest on the cushion
        setWalkSlot(0);
        setPose('idle');
        setMood(currentStreak >= 7 ? 'excited' : 'happy');
      }
    }, 9500);

    return () => window.clearInterval(cycleTimer);
  }, [reduceMotion, celebratingMilestone, editingName, entries.length, currentStreak]);

  // Sync day classification form whenever selected date or calendarDays updates
  const dayMetaByDate = useMemo(() => {
    const map: Record<string, (typeof calendarDays)[number]> = {};
    calendarDays.forEach((d) => {
      map[d.date] = d;
    });
    return map;
  }, [calendarDays]);

  useEffect(() => {
    const existing = dayMetaByDate[selectedDate];
    setDayStatusInput(existing?.status || 'deliberate_no_trade');
    setDayNoteInput(existing?.note || '');
    setSavedNotice(false);
  }, [selectedDate, dayMetaByDate]);

  // Track subtle cursor gaze inside the sanctuary stage
  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduceMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    setLook({ x: Math.max(-1, Math.min(1, nx)), y: Math.max(-1, Math.min(1, ny)) });
  };

  const handlePetClick = () => {
    const updated = recordPetActivity(user?.uid, 'pet', journalingDates);
    setPet(updated);
    setPose('bounce');
    setMood('excited');
    const pool = returningAfterGap ? [...PET_RETURN_CHEERS, ...PET_CHEERS] : PET_CHEERS;
    showBubble(pool[Math.floor(Math.random() * pool.length)], 4200);
    window.setTimeout(() => {
      setPose('idle');
      setMood('happy');
    }, 1050);
  };

  const handleSaveName = () => {
    const updated = renamePet(user?.uid, nameDraft);
    setPet(updated);
    setEditingName(false);
    setMood('excited');
    setPose('bounce');
    showBubble(`Hi, I'm ${updated.petName}! Let's build your streak together.`, 4400);
    window.setTimeout(() => {
      setPose('idle');
      setMood('happy');
    }, 900);
  };

  const handleToggleMotion = () => {
    const updated = setPetMotionEnabled(user?.uid, !pet.motionEnabled);
    setPet(updated);
    showBubble(updated.motionEnabled ? `${updated.petName} is back to wandering!` : 'Quiet mode on — I will sit still.', 3200);
  };

  const handleOpenMilestone = (ms: StreakMilestone) => {
    setCelebratingMilestone(ms);
    setMood('celebrating');
    setPose('celebrate');
  };

  const handleCloseMilestone = () => {
    setCelebratingMilestone(null);
    setMood('happy');
    setPose('idle');
  };

  // Instruments & strategies from real saved entries
  const instruments = useMemo(
    () => Array.from(new Set(entries.map((e) => e.instrument).filter(Boolean) as string[])).sort(),
    [entries]
  );
  const strategies = useMemo(
    () => Array.from(new Set(entries.map((e) => e.strategyName).filter(Boolean) as string[])).sort(),
    [entries]
  );

  // Filtered trades (strict account separation when Live/Demo selected)
  const q = searchQuery.trim().toLowerCase();
  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (e.accountType === 'Backtest') return false;
      if (accountFilter !== 'Combined' && e.accountType !== accountFilter) return false;
      if (instrumentFilter !== 'All' && e.instrument !== instrumentFilter) return false;
      if (strategyFilter !== 'All' && e.strategyName !== strategyFilter) return false;
      if (q) {
        const hay = `${e.title} ${e.instrument || ''} ${e.strategyName || ''} ${e.reflection || ''} ${e.afterTrade?.lessons || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, accountFilter, instrumentFilter, strategyFilter, q]);

  const tradesByDate = useMemo(() => {
    const map: Record<string, JournalEntry[]> = {};
    filteredEntries
      .filter((e) => e.entryType === 'trade')
      .forEach((t) => {
        map[t.date] = map[t.date] || [];
        map[t.date].push(t);
      });
    return map;
  }, [filteredEntries]);

  const journalNotesByDate = useMemo(() => {
    const map: Record<string, JournalEntry[]> = {};
    filteredEntries.forEach((e) => {
      map[e.date] = map[e.date] || [];
      map[e.date].push(e);
    });
    return map;
  }, [filteredEntries]);

  const milestoneByDate = useMemo(() => {
    const map: Record<string, StreakMilestone> = {};
    for (const ms of STREAK_MILESTONES) {
      const iso = milestoneDates[ms.days];
      if (iso) map[iso] = ms;
    }
    return map;
  }, [milestoneDates]);

  const journalingDateSet = useMemo(() => new Set(journalingDates), [journalingDates]);

  // Build calendar grid (Mon–Sun)
  const firstDayOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const cells: (string | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthStats = useMemo(() => {
    const monthTrades = filteredEntries.filter((e) => e.entryType === 'trade' && e.date.startsWith(monthPrefix));
    const closed = monthTrades.filter((t) => t.outcome && !['Open', 'No Trade', 'N/A'].includes(t.outcome));
    const open = monthTrades.filter((t) => t.outcome === 'Open');
    const tradingDays = new Set(monthTrades.map((t) => t.date)).size;
    const journalledThisMonth = journalingDates.filter((d) => d.startsWith(monthPrefix)).length;
    return {
      realised: closed.reduce((s, t) => s + netRealised(t), 0),
      unrealised: open.reduce((s, t) => s + (t.unrealisedPnL || 0), 0),
      closedCount: closed.length,
      openCount: open.length,
      tradingDays,
      journalledThisMonth,
    };
  }, [filteredEntries, monthPrefix, journalingDates]);

  const selectedDayTrades = tradesByDate[selectedDate] || [];
  const selectedDayEntries = entries.filter((e) => e.date === selectedDate);
  const selectedDayCheckIns = checkIns.filter((c) => c.date === selectedDate);
  const selectedDayMeta = dayMetaByDate[selectedDate];
  const selectedDayClosed = selectedDayTrades.filter(
    (t) => t.outcome && !['Open', 'No Trade', 'N/A'].includes(t.outcome)
  );
  const selectedDayRealised = selectedDayClosed.reduce((s, t) => s + netRealised(t), 0);
  const selectedDayInstruments = Array.from(
    new Set(selectedDayTrades.map((t) => t.instrument).filter(Boolean) as string[])
  );
  const selectedDayMilestone = milestoneByDate[selectedDate];

  const avgChecklist = useMemo(() => {
    const vals = selectedDayEntries.map(getChecklistPercent).filter((v): v is number => v !== null);
    if (vals.length === 0) return null;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }, [selectedDayEntries]);

  const handleSelectDate = (iso: string) => {
    setSelectedDate(iso);
    if (!reduceMotion && !celebratingMilestone) {
      setMood('curious');
      setPose('peek');
      window.setTimeout(() => {
        setMood('happy');
        setPose('idle');
      }, 950);
    }
  };

  const handleJumpToday = () => {
    const t = new Date();
    setYear(t.getFullYear());
    setMonth(t.getMonth());
    handleSelectDate(todayISO());
  };

  const handleSaveDayStatus = async () => {
    await saveCalendarDay({ date: selectedDate, status: dayStatusInput, note: dayNoteInput });
    setSavedNotice(true);
    if (dayStatusInput === 'deliberate_no_trade' || dayStatusInput === 'no_valid_setup') {
      setMood('excited');
      setPose('bounce');
      showBubble('Disciplined patience counts toward your streak. Well done!', 4200);
      window.setTimeout(() => {
        setPose('idle');
        setMood('happy');
      }, 1000);
    }
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  const monthLabel = firstDayOfMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const { label: seasonLabel, Icon: SeasonIcon } = getSeasonAccent(month);
  const progressToNext = nextMilestone
    ? Math.min(100, Math.round((currentStreak / nextMilestone.days) * 100))
    : 100;

  const walkOffsetPct = walkSlot === 0 ? '4%' : walkSlot === 1 ? '38%' : '68%';

  return (
    <div className="h-full overflow-y-auto mp-chart-bg px-4 sm:px-6 md:px-10 py-6 md:py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Page Header & Controls */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b mp-border-subtle">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">Trading Calendar</h1>
              <span className="inline-flex items-center gap-1 text-[11px] mp-faint">
                <SeasonIcon className="w-3.5 h-3.5" />
                {seasonLabel}
              </span>
            </div>
            <p className="text-xs mp-muted">
              Track your trading days alongside your journaling consistency. Realised P&amp;L is tallied strictly from closed trades.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-full mp-surface-2 text-xs">
              {(['Live', 'Demo', 'Combined'] as AccountFilter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setAccountFilter(f)}
                  className={`px-3 py-1 rounded-full font-medium cursor-pointer transition-all whitespace-nowrap ${
                    accountFilter === f ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleToggleMotion}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border mp-border mp-surface text-xs mp-muted hover:mp-text cursor-pointer transition-colors whitespace-nowrap"
              title={pet.motionEnabled ? 'Pause companion movement' : 'Resume companion movement'}
            >
              {pet.motionEnabled ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{pet.motionEnabled ? 'Calm mode' : 'Animate pet'}</span>
            </button>
          </div>
        </div>

        {/* ── Cozy Companion Stage & Journaling Streak Sanctuary ── */}
        <section
          ref={stageRef}
          onMouseMove={handleStageMouseMove}
          onMouseLeave={() => setLook({ x: 0, y: 0 })}
          className="mp-surface border mp-border rounded-2xl p-5 md:p-6 mp-shadow relative overflow-hidden"
        >
          {/* Soft warm ambient lamp spotlight around the companion corner */}
          <div
            aria-hidden="true"
            className="mp-pet-ambient pointer-events-none absolute -top-12 -left-10 w-[340px] h-[260px] rounded-full"
          />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left: Interactive Walking & Resting Zone (never blocks calendar dates) */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-3">
              {/* Name row with inline Rename */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {editingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveName();
                        if (e.key === 'Escape') setEditingName(false);
                      }}
                      autoFocus
                      maxLength={20}
                      placeholder="Name your pet…"
                      aria-label="Streak pet name"
                      className="px-2.5 py-1 text-xs rounded-lg border mp-border mp-surface-2 mp-text w-36"
                    />
                    <button
                      type="button"
                      onClick={handleSaveName}
                      className="p-1.5 rounded-lg text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--mp-green)' }}
                      aria-label="Save pet name"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingName(false)}
                      className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
                      aria-label="Cancel rename"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-semibold mp-text truncate">{pet.petName}</span>
                    <span className="text-[11px] mp-faint truncate">· {currentStage.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(pet.petName);
                        setEditingName(true);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-md mp-surface-2 mp-muted hover:mp-text cursor-pointer transition-colors whitespace-nowrap"
                      title="Name your streak pet"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Name</span>
                    </button>
                  </div>
                )}

                <span className="text-[11px] mp-faint whitespace-nowrap">Tap to say hi</span>
              </div>

              {/* Dedicated safe walking track with cozy resting cushion */}
              <div className="relative h-[132px] rounded-2xl border mp-border-subtle mp-bg/55 overflow-hidden">
                {/* Tiny decorative resting shelf floor line */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-4 bottom-3 h-px"
                  style={{ backgroundColor: 'var(--mp-border)' }}
                />

                {/* Cozy Speech Bubble */}
                {speechBubble && (
                  <div className="mp-panel-enter absolute top-2.5 left-3 right-3 z-10 pointer-events-none">
                    <div className="inline-block max-w-full rounded-xl mp-surface border mp-border px-3 py-1.5 text-xs mp-text mp-shadow-sm">
                      <span className="font-hand text-[15px] leading-snug">{speechBubble}</span>
                    </div>
                  </div>
                )}

                {/* Animated Big-Eyed Plush Pet (walks smoothly inside safe lane) */}
                <div
                  style={{
                    left: walkOffsetPct,
                    transition: reduceMotion ? 'none' : 'left 1800ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className="absolute bottom-1"
                >
                  <button
                    type="button"
                    onClick={handlePetClick}
                    onMouseEnter={() => {
                      if (!celebratingMilestone) setMood('curious');
                    }}
                    onMouseLeave={() => {
                      if (!celebratingMilestone) setMood('happy');
                    }}
                    className="cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mp-green)] rounded-full transition-transform hover:scale-105"
                    aria-label={`Interact with ${pet.petName}`}
                  >
                    <StreakPet3D
                      stage={currentStage.stage}
                      species={pet.species}
                      mood={mood}
                      pose={pose === 'nap' ? 'sleep' : pose === 'walk' ? 'idle' : pose}
                      size={108}
                      lookX={look.x}
                      lookY={look.y}
                      showCushion={walkSlot === 0}
                      reduceMotion={reduceMotion}
                      use3D={pet.threeDEnabled}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Beautiful Journaling Consistency & Milestone Track */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Flame className="w-5 h-5 mp-green" />
                    <span className="text-3xl font-semibold tabular-nums mp-text">{currentStreak}</span>
                    <span className="text-sm font-medium mp-muted">
                      {currentStreak === 1 ? 'day journaling streak' : 'day journaling streak'}
                    </span>
                  </div>
                  <p className="text-xs mp-faint">
                    Measures consistent journaling, not trading profit — deliberate no-trade days count too.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-5 text-xs tabular-nums">
                  <div>
                    <p className="mp-faint text-[11px]">Longest</p>
                    <p className="font-semibold mp-text text-sm">{longestStreak}d</p>
                  </div>
                  <div>
                    <p className="mp-faint text-[11px]">This month</p>
                    <p className="font-semibold mp-text text-sm">{monthStats.journalledThisMonth}d</p>
                  </div>
                  <div>
                    <p className="mp-faint text-[11px]">Total days</p>
                    <p className="font-semibold mp-text text-sm">{journalingDates.length}d</p>
                  </div>
                </div>
              </div>

              {/* Next Milestone Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="mp-muted font-medium">
                    {nextMilestone
                      ? `Next gift (${nextMilestone.days}d): ${nextMilestone.rewardLabel}`
                      : 'All streak milestones achieved!'}
                  </span>
                  <span className="font-mono mp-green tabular-nums">{progressToNext}%</span>
                </div>
                <div className="h-2.5 rounded-full mp-surface-2 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${progressToNext}%`, backgroundColor: 'var(--mp-green)' }}
                  />
                </div>
              </div>

              {/* Interactive Milestone Medallions (revisit unlocked celebrations anytime!) */}
              <div className="grid grid-cols-5 gap-2">
                {STREAK_MILESTONES.map((ms) => {
                  const unlocked =
                    pet.achievedMilestones.includes(ms.days) || longestStreak >= ms.days;
                  const hitDate = milestoneDates[ms.days];
                  return (
                    <button
                      key={ms.days}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => unlocked && handleOpenMilestone(ms)}
                      className={`rounded-xl px-2 py-2.5 text-center transition-all border ${
                        unlocked
                          ? 'mp-green-bg mp-green-border cursor-pointer hover:-translate-y-0.5 mp-shadow-sm'
                          : 'mp-surface-2 border-transparent opacity-55 cursor-default'
                      }`}
                      title={
                        unlocked
                          ? `Revisit ${ms.title} celebration${hitDate ? ` (${formatShortDate(hitDate)})` : ''}`
                          : `Reach a ${ms.days}-day journaling streak to unlock`
                      }
                    >
                      <div className="flex justify-center mb-1">
                        <Award className={`w-4 h-4 ${unlocked ? 'mp-green' : 'mp-faint'}`} />
                      </div>
                      <p className="text-xs font-mono font-semibold tabular-nums">{ms.days}d</p>
                      <p className="text-[10px] truncate mt-0.5 opacity-80">{ms.title}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Empty Onboarding Banner when brand new */}
        {entries.length === 0 && (
          <div className="mp-surface border mp-border rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <p className="text-sm font-semibold mp-text">Your calendar is a fresh canvas</p>
              <p className="text-xs mp-muted leading-relaxed">
                Start with one honest journal entry or mark today as a deliberate no-trade day below. {pet.petName} will keep track of your rhythm automatically.
              </p>
            </div>
            <span className="text-xs mp-green font-medium">
              Select any date to record a disciplined pass
            </span>
          </div>
        )}

        {/* Filter Toolbar + Month Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (month === 0) {
                  setMonth(11);
                  setYear((y) => y - 1);
                } else {
                  setMonth((m) => m - 1);
                }
              }}
              className="p-2 rounded-full border mp-border mp-surface mp-shadow-sm cursor-pointer hover:opacity-85"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base sm:text-lg font-semibold min-w-[155px] text-center">{monthLabel}</h2>
            <button
              type="button"
              onClick={() => {
                if (month === 11) {
                  setMonth(0);
                  setYear((y) => y + 1);
                } else {
                  setMonth((m) => m + 1);
                }
              }}
              className="p-2 rounded-full border mp-border mp-surface mp-shadow-sm cursor-pointer hover:opacity-85"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleJumpToday}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border mp-border mp-surface text-xs font-medium mp-text hover:mp-surface-2 cursor-pointer whitespace-nowrap"
            >
              <CalendarIcon className="w-3.5 h-3.5 mp-green" />
              <span>Today</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 mp-faint absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search month…"
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-transparent mp-surface-2 mp-text w-36 sm:w-44"
              />
            </div>

            <div className="inline-flex items-center p-0.5 rounded-xl mp-surface-2 text-[11px]">
              {([
                ['all', 'All'],
                ['trades', 'Trades'],
                ['journal', 'Journalled'],
              ] as [ActivityViewMode, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActivityView(id)}
                  className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer whitespace-nowrap transition-colors ${
                    activityView === id ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              value={instrumentFilter}
              onChange={(e) => setInstrumentFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl border border-transparent mp-surface-2 mp-text"
              aria-label="Filter by instrument"
            >
              <option value="All">All instruments</option>
              {instruments.map((i) => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>
            <select
              value={strategyFilter}
              onChange={(e) => setStrategyFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl border border-transparent mp-surface-2 mp-text"
              aria-label="Filter by strategy"
            >
              <option value="All">All strategies</option>
              {strategies.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Monthly Totals Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs px-1">
          <div className="flex flex-wrap items-center gap-5 font-mono tabular-nums">
            <span>
              <span className="mp-faint font-sans mr-1.5">Realised ({accountFilter})</span>
              <span
                className={
                  monthStats.realised > 0
                    ? 'mp-green font-semibold'
                    : monthStats.realised < 0
                      ? 'mp-red font-semibold'
                      : 'mp-text'
                }
              >
                {monthStats.closedCount > 0 ? formatMoney(monthStats.realised, currency) : '—'}
              </span>
            </span>
            <span>
              <span className="mp-faint font-sans mr-1.5">Open unrealised</span>
              <span className="mp-muted">
                {monthStats.openCount > 0 ? formatMoney(monthStats.unrealised, currency) : '—'}
              </span>
            </span>
            <span>
              <span className="mp-faint font-sans mr-1.5">Trading days</span>
              <span className="mp-text font-medium">{monthStats.tradingDays}</span>
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] mp-faint">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm mp-green-bg border mp-green-border" />
              Profit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm mp-red-bg" />
              Loss
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-3 h-3 mp-green" />
              Journalled
            </span>
          </div>
        </div>

        {/* Main Calendar + Daily Detail Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Monthly Grid */}
          <div className="lg:col-span-8">
            <div className="rounded-2xl overflow-hidden border mp-border mp-surface mp-shadow-sm">
              <div className="grid grid-cols-7 text-center text-[11px] font-medium mp-faint border-b mp-border-subtle mp-surface-2">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, idx) => (
                  <div key={d} className={`py-2.5 ${idx < 6 ? 'border-r mp-border-subtle' : ''}`}>
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {cells.map((iso, i) => {
                  const isLastCol = i % 7 === 6;
                  const isLastRow = i >= cells.length - 7;
                  const cellBorders = `${!isLastCol ? 'border-r' : ''} ${!isLastRow ? 'border-b' : ''} mp-border-subtle`;
                  if (!iso) {
                    return <div key={`empty_${i}`} className={`h-24 sm:h-28 ${cellBorders} mp-bg opacity-35`} />;
                  }

                  const dayNum = Number(iso.slice(8));
                  const trades = tradesByDate[iso] || [];
                  const dayEntries = journalNotesByDate[iso] || [];
                  const closed = trades.filter(
                    (t) => t.outcome && !['Open', 'No Trade', 'N/A'].includes(t.outcome)
                  );
                  const dayNet = closed.reduce((s, t) => s + netRealised(t), 0);
                  const meta = dayMetaByDate[iso];
                  const isJournalled = journalingDateSet.has(iso);
                  const milestone = milestoneByDate[iso];
                  const isSelected = iso === selectedDate;
                  const isToday = iso === today;

                  const showTrades = activityView !== 'journal';
                  const showJournal = activityView !== 'trades';

                  const toneClass =
                    showTrades && closed.length > 0
                      ? dayNet > 0
                        ? 'mp-green-bg'
                        : dayNet < 0
                          ? 'mp-red-bg'
                          : 'mp-surface'
                      : isJournalled && showJournal
                        ? 'mp-surface hover:mp-surface-2/60'
                        : 'mp-surface hover:mp-surface-2/40';

                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => handleSelectDate(iso)}
                      className={`mp-cal-cell-hover relative h-24 sm:h-28 p-2 sm:p-2.5 ${cellBorders} text-left flex flex-col justify-between cursor-pointer ${toneClass} ${
                        isSelected
                          ? 'ring-2 ring-inset ring-[var(--mp-green)] z-10'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span
                          className={`inline-flex items-center justify-center font-mono tabular-nums ${
                            isToday
                              ? 'w-5.5 h-5.5 rounded-full text-white font-semibold text-[10px]'
                              : 'font-medium'
                          }`}
                          style={isToday ? { backgroundColor: 'var(--mp-green)' } : undefined}
                        >
                          {dayNum}
                        </span>
                        <div className="flex items-center gap-1">
                          {milestone && (
                            <span title={`${milestone.days}-day milestone reached!`}>
                              <Sparkles className="w-3 h-3 text-amber-400" />
                            </span>
                          )}
                          {showJournal && isJournalled && closed.length === 0 && (
                            <BookOpen className="w-3 h-3 mp-green opacity-85" />
                          )}
                          {showTrades && trades.length > 0 && (
                            <span className="text-[10px] font-mono mp-faint tabular-nums">
                              {trades.length}t
                            </span>
                          )}
                        </div>
                      </div>

                      {showTrades && closed.length > 0 ? (
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-[11px] font-mono font-semibold truncate tabular-nums">
                            {formatMoney(dayNet, currency)}
                          </p>
                          <p className="text-[10px] opacity-80 truncate">
                            {dayNet > 0 ? 'Profit' : dayNet < 0 ? 'Loss' : 'Flat'}
                          </p>
                        </div>
                      ) : showJournal && meta && meta.status !== 'traded' ? (
                        <p className="text-[10px] mp-muted leading-tight line-clamp-2">
                          {DAY_STATUS_LABELS[meta.status]}
                        </p>
                      ) : showJournal && dayEntries.length > 0 ? (
                        <p className="text-[10px] mp-green leading-tight line-clamp-1 font-medium">
                          {dayEntries.length} note{dayEntries.length === 1 ? '' : 's'}
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Daily Detail Panel */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="mp-surface border mp-border rounded-2xl p-5 sm:p-6 mp-shadow space-y-4">
              {/* Date Heading & Summary */}
              <div className="space-y-1.5 border-b mp-border-subtle pb-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold">{formatShortDate(selectedDate)}</h3>
                    <p className="text-[11px] mp-faint mt-0.5">
                      {selectedDayTrades.length} trade{selectedDayTrades.length === 1 ? '' : 's'} ({accountFilter}) · {selectedDayEntries.length} journal page{selectedDayEntries.length === 1 ? '' : 's'}
                    </p>
                  </div>
                  {selectedDayClosed.length > 0 && (
                    <span
                      className={`text-sm font-mono font-semibold tabular-nums ${
                        selectedDayRealised > 0
                          ? 'mp-green'
                          : selectedDayRealised < 0
                            ? 'mp-red'
                            : 'mp-muted'
                      }`}
                    >
                      {formatMoney(selectedDayRealised, currency)}
                    </span>
                  )}
                </div>

                {selectedDayMilestone && (
                  <button
                    type="button"
                    onClick={() => handleOpenMilestone(selectedDayMilestone)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl mp-green-bg text-xs cursor-pointer hover:opacity-90"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>{selectedDayMilestone.title} ({selectedDayMilestone.days}d)</span>
                    </span>
                    <span className="text-[11px] underline">Celebrate</span>
                  </button>
                )}

                {/* Quick factual metadata row */}
                {(selectedDayInstruments.length > 0 || avgChecklist !== null) && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] mp-muted pt-1">
                    {selectedDayInstruments.length > 0 && (
                      <span className="font-mono">{selectedDayInstruments.join(' · ')}</span>
                    )}
                    {avgChecklist !== null && (
                      <span className="inline-flex items-center gap-1">
                        <CheckSquare className="w-3 h-3 mp-green" />
                        Checklist {avgChecklist}%
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Linked Trade Entries with Open Journal Entry */}
              {selectedDayTrades.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-[11px] font-medium mp-muted">Trades recorded</p>
                  {selectedDayTrades.map((t) => {
                    const chk = getChecklistPercent(t);
                    return (
                      <div key={t.id} className="p-3 rounded-xl mp-surface-2 space-y-2">
                        <div className="flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-medium truncate mp-text">{t.title}</p>
                            <p className="text-[10px] mp-faint mt-0.5">
                              {t.accountType} · {t.instrument || '—'} · {t.ruleAdherence || 'Unrated'}
                              {chk !== null ? ` · Checklist ${chk}%` : ''}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-mono font-semibold shrink-0 tabular-nums ${
                              t.outcome === 'Win'
                                ? 'mp-green'
                                : t.outcome === 'Loss'
                                  ? 'mp-red'
                                  : 'mp-muted'
                            }`}
                          >
                            {t.outcome === 'Open' ? 'Open' : formatMoney(netRealised(t), currency)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenEntry(t.id)}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-semibold rounded-lg mp-surface border mp-border mp-text hover:mp-green-border cursor-pointer transition-colors"
                        >
                          <span>Open Journal Entry</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs mp-faint leading-relaxed">
                  No trades logged on this date under <span className="mp-text font-medium">{accountFilter}</span>.
                </p>
              )}

              {/* Non-trade journal entries */}
              {selectedDayEntries.filter((e) => e.entryType !== 'trade').length > 0 && (
                <div className="pt-3 border-t mp-border-subtle space-y-2">
                  <p className="text-[11px] font-medium mp-muted">Journal reflections &amp; notes</p>
                  {selectedDayEntries
                    .filter((e) => e.entryType !== 'trade')
                    .map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => onOpenEntry(n.id)}
                        className="w-full p-2.5 rounded-xl mp-surface-2 flex items-center justify-between gap-2 text-left text-xs hover:opacity-90 cursor-pointer"
                      >
                        <span className="truncate font-medium mp-text">{n.title}</span>
                        <span className="inline-flex items-center gap-1 text-[10px] mp-green shrink-0">
                          Open <ArrowRight className="w-3 h-3" />
                        </span>
                      </button>
                    ))}
                </div>
              )}

              {/* Psychology Check-In Notes */}
              {selectedDayCheckIns.length > 0 && (
                <div className="pt-3 border-t mp-border-subtle space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-medium mp-muted">
                    <Brain className="w-3.5 h-3.5 mp-green" />
                    <span>Psychology notes ({selectedDayCheckIns.length})</span>
                  </p>
                  <div className="space-y-1.5">
                    {selectedDayCheckIns.slice(0, 3).map((ci) => (
                      <div key={ci.id} className="p-2.5 rounded-xl mp-surface-2 text-[11px] space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium mp-text">{ci.emotionLabel}</span>
                          <span className="font-mono mp-faint tabular-nums">Intensity {ci.emotionIntensity}/10</span>
                        </div>
                        {ci.trigger && <p className="mp-muted">Trigger: {ci.trigger}</p>}
                        {ci.reflection && <p className="mp-faint line-clamp-2">{ci.reflection}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Non-trade / Deliberate Pass Day Classification */}
              <div className="pt-3 border-t mp-border-subtle space-y-2.5">
                <label className="block space-y-1.5 text-xs">
                  <span className="mp-muted font-medium">Day classification</span>
                  <select
                    value={dayStatusInput}
                    onChange={(e) => setDayStatusInput(e.target.value as CalendarDayStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text text-xs"
                  >
                    <option value="deliberate_no_trade">Deliberate no-trade (counts toward streak)</option>
                    <option value="no_valid_setup">No valid setup (counts toward streak)</option>
                    <option value="did_not_trade">Did not trade (away / rest)</option>
                    <option value="traded">Traded</option>
                  </select>
                </label>
                <textarea
                  rows={2}
                  value={dayNoteInput}
                  onChange={(e) => setDayNoteInput(e.target.value)}
                  placeholder="Capture why you stayed patient or what you noticed today…"
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveDayStatus()}
                  className="w-full py-2 text-xs font-semibold rounded-xl cursor-pointer transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                >
                  {savedNotice ? 'Saved for this day!' : 'Save daily status'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Milestone Celebration Modal (always revisitable) */}
      {celebratingMilestone && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
          <div
            className="mp-backdrop-enter absolute inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={handleCloseMilestone}
          />
          <div className="mp-panel-enter relative w-full max-w-sm rounded-2xl mp-surface border mp-border p-7 text-center space-y-4 mp-shadow overflow-hidden">
            <div aria-hidden="true" className="mp-pet-ambient pointer-events-none absolute inset-0 opacity-75" />
            <div className="relative space-y-3">
              <div className="flex justify-center">
                <StreakPetCharacter
                  stage={currentStage.stage}
                  species={pet.species}
                  mood="celebrating"
                  pose="celebrate"
                  size={132}
                  showCushion
                  reduceMotion={reduceMotion}
                />
              </div>
              <p className="text-xs font-mono mp-green uppercase tracking-wider">
                {celebratingMilestone.days}-day milestone unlocked
              </p>
              <h3 className="text-2xl font-semibold mp-text">{celebratingMilestone.title}</h3>
              <p className="font-hand text-xl mp-green leading-snug">
                &ldquo;{celebratingMilestone.message}&rdquo;
              </p>
              {milestoneDates[celebratingMilestone.days] && (
                <p className="text-[11px] mp-faint">
                  Reached on {formatShortDate(milestoneDates[celebratingMilestone.days])}
                </p>
              )}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleCloseMilestone}
                  className="px-6 py-2.5 text-xs font-semibold rounded-xl text-white cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: 'var(--mp-green)' }}
                >
                  Keep going with {pet.petName}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
