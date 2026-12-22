import type { CalendarDay, JournalEntry } from '../types/mindpip';

export interface PetStage {
  stage: number;
  name: string;
  minStreak: number;
  minXp: number;
  tagline: string;
  accent: string;
}

export interface StreakMilestone {
  days: number;
  title: string;
  message: string;
  badgeLabel: string;
}

export type PetMood = 'happy' | 'excited' | 'curious' | 'sleepy' | 'encouraging' | 'celebrating';
export type PetActionType = 'login' | 'entry' | 'checklist' | 'sticky' | 'voice' | 'pet';

export const PET_STAGES: PetStage[] = [
  { stage: 1, name: 'Sleepy Pup', minStreak: 0, minXp: 0, tagline: 'Tiny paws ready to learn your rhythm.', accent: '#f5d0a9' },
  { stage: 2, name: 'Curious Pup', minStreak: 3, minXp: 40, tagline: 'Tail wagging — habit is taking shape.', accent: '#f0b878' },
  { stage: 3, name: 'Loyal Buddy', minStreak: 7, minXp: 110, tagline: 'Right beside you on every journal page.', accent: '#e09a52' },
  { stage: 4, name: 'Golden Guardian', minStreak: 14, minXp: 240, tagline: 'Steady, calm, and always cheering you on.', accent: '#089981' },
  { stage: 5, name: 'Cloud Spirit', minStreak: 30, minXp: 500, tagline: 'Consistency mastered — floating proud.', accent: '#fbbf24' },
];

export const STREAK_MILESTONES: StreakMilestone[] = [
  {
    days: 3,
    title: 'First Spark',
    badgeLabel: '3-day streak',
    message: 'Three honest days in a row. You just planted a real habit!',
  },
  {
    days: 7,
    title: 'Full Week Rhythm',
    badgeLabel: '7-day streak',
    message: 'One whole week of showing up with intention. That takes heart.',
  },
  {
    days: 14,
    title: 'Steady Hands',
    badgeLabel: '14-day streak',
    message: 'Two weeks of calm journaling. Your process is speaking louder than outcomes.',
  },
  {
    days: 30,
    title: 'Monthly Ritual',
    badgeLabel: '30-day streak',
    message: 'Thirty days of honest reflection. You are becoming the trader you promised to be.',
  },
  {
    days: 60,
    title: 'Unshakeable Practice',
    badgeLabel: '60-day streak',
    message: 'Sixty days of showing up. Consistency is now part of who you are.',
  },
];

export interface StreakPetState {
  petName: string;
  activeDays: string[]; // Legacy/XP check-in dates (ISO YYYY-MM-DD)
  totalXp: number;
  longestStreak: number;
  dailyTasks: Record<string, Partial<Record<PetActionType, boolean>>>;
  lastCheer: string;
  motionEnabled: boolean;
  achievedMilestones: number[];
  updatedAt: string;
}

const PET_KEY_PREFIX = 'trademind_streak_pet_v1_';

const ACTION_XP: Record<PetActionType, number> = {
  login: 5,
  entry: 25,
  checklist: 10,
  sticky: 10,
  voice: 15,
  pet: 2,
};

export const PET_CHEERS: string[] = [
  'Another day of showing up. Well done!',
  'Your consistency is growing.',
  "Don't forget to capture what you learned today.",
  "One trade doesn't define your journey.",
  'Slow, calm, and steady — we grow together.',
  'Deliberate no-trade days count too.',
  'Protect your peace and your process.',
];

export const PET_RETURN_CHEERS: string[] = [
  "Welcome back! Let's pick up where you left off.",
  'So glad to see you again. One fresh page is plenty.',
  'No rush, no guilt — showing up today matters most.',
];

export function todayLocalISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function isMeaningfulJournalEntry(entry: JournalEntry): boolean {
  if (!entry.date) return false;
  if (entry.entryType === 'trade' || entry.entryType === 'reflection' || entry.entryType === 'voice') {
    return true;
  }
  const hasText = Boolean(
    entry.reflection?.trim() ||
      entry.beforeTrade?.analysis?.trim() ||
      entry.afterTrade?.lessons?.trim() ||
      entry.afterTrade?.wentWell?.trim() ||
      entry.afterTrade?.wentWrong?.trim() ||
      (entry.title && entry.title.trim().length > 0)
  );
  return hasText;
}

/**
 * Computes true journaling consistency dates from real saved data.
 * Never counts empty logins; deliberate no-trade / no-valid-setup days count
 * when explicitly documented by the user.
 */
export function computeJournalingDates(
  entries: JournalEntry[],
  calendarDays: CalendarDay[] = []
): string[] {
  const set = new Set<string>();
  for (const e of entries) {
    if (isMeaningfulJournalEntry(e)) {
      set.add(e.date);
    }
  }
  for (const d of calendarDays) {
    if (!d.date) continue;
    if (d.status === 'deliberate_no_trade' || d.status === 'no_valid_setup' || Boolean(d.note?.trim())) {
      set.add(d.date);
    }
  }
  return Array.from(set).sort();
}

export function computeStreakFromDates(dates: string[]): number {
  const set = new Set(dates.filter(Boolean));
  if (set.size === 0) return 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  const toISO = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (!set.has(toISO(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (set.has(toISO(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function computeLongestStreak(dates: string[]): number {
  const unique = Array.from(new Set(dates.filter(Boolean))).sort();
  if (unique.length === 0) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    const prev = new Date(`${unique[i - 1]}T00:00:00`);
    const curr = new Date(`${unique[i]}T00:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) {
      run++;
      if (run > best) best = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }
  return best;
}

/**
 * Maps each milestone (3, 7, 14, 30, 60) to the real ISO date the user first reached it.
 */
export function computeMilestoneDates(dates: string[]): Record<number, string> {
  const unique = Array.from(new Set(dates.filter(Boolean))).sort();
  const map: Record<number, string> = {};
  if (unique.length === 0) return map;

  let run = 1;
  for (let i = 0; i < unique.length; i++) {
    if (i > 0) {
      const prev = new Date(`${unique[i - 1]}T00:00:00`);
      const curr = new Date(`${unique[i]}T00:00:00`);
      const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
      run = diffDays === 1 ? run + 1 : 1;
    }
    for (const ms of STREAK_MILESTONES) {
      if (run >= ms.days && !map[ms.days]) {
        map[ms.days] = unique[i];
      }
    }
  }
  return map;
}

export function isReturningAfterGap(dates: string[]): boolean {
  if (dates.length === 0) return false;
  const today = todayLocalISO();
  const sorted = Array.from(new Set(dates.filter(Boolean))).sort();
  const last = sorted[sorted.length - 1];
  if (last === today) return false;
  const dLast = new Date(`${last}T00:00:00`);
  const dToday = new Date(`${today}T00:00:00`);
  const gap = Math.round((dToday.getTime() - dLast.getTime()) / 86400000);
  return gap >= 2;
}

function getStorageKey(uid?: string | null): string {
  return `${PET_KEY_PREFIX}${uid || 'local'}`;
}

export function loadPetState(uid?: string | null): StreakPetState {
  const fallback: StreakPetState = {
    petName: 'Pip',
    activeDays: [],
    totalXp: 0,
    longestStreak: 0,
    dailyTasks: {},
    lastCheer: "Hi! I'm here to keep you company while you journal.",
    motionEnabled: true,
    achievedMilestones: [],
    updatedAt: new Date().toISOString(),
  };
  try {
    const raw = localStorage.getItem(getStorageKey(uid));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StreakPetState>;
    return {
      petName: typeof parsed.petName === 'string' && parsed.petName.trim() ? parsed.petName.trim().slice(0, 20) : 'Pip',
      activeDays: Array.isArray(parsed.activeDays) ? parsed.activeDays.filter(Boolean) : [],
      totalXp: typeof parsed.totalXp === 'number' ? parsed.totalXp : 0,
      longestStreak: typeof parsed.longestStreak === 'number' ? parsed.longestStreak : 0,
      dailyTasks: parsed.dailyTasks && typeof parsed.dailyTasks === 'object' ? parsed.dailyTasks : {},
      lastCheer: typeof parsed.lastCheer === 'string' ? parsed.lastCheer : fallback.lastCheer,
      motionEnabled: typeof parsed.motionEnabled === 'boolean' ? parsed.motionEnabled : true,
      achievedMilestones: Array.isArray(parsed.achievedMilestones)
        ? parsed.achievedMilestones.filter((n): n is number => typeof n === 'number')
        : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : fallback.updatedAt,
    };
  } catch {
    return fallback;
  }
}

export function savePetState(uid: string | null | undefined, state: StreakPetState): void {
  try {
    localStorage.setItem(getStorageKey(uid), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function syncAchievedMilestones(
  uid: string | null | undefined,
  journalingDates: string[]
): StreakPetState {
  const current = loadPetState(uid);
  const longestReal = computeLongestStreak(journalingDates);
  const earned = STREAK_MILESTONES.filter((m) => longestReal >= m.days).map((m) => m.days);
  const mergedMilestones = Array.from(new Set([...current.achievedMilestones, ...earned])).sort((a, b) => a - b);
  const changed =
    mergedMilestones.length !== current.achievedMilestones.length ||
    longestReal > current.longestStreak;

  if (!changed) return current;

  const next: StreakPetState = {
    ...current,
    longestStreak: Math.max(current.longestStreak, longestReal),
    achievedMilestones: mergedMilestones,
    updatedAt: new Date().toISOString(),
  };
  savePetState(uid, next);
  window.dispatchEvent(new CustomEvent('trademind-pet-updated', { detail: next }));
  return next;
}

export function recordPetActivity(
  uid: string | null | undefined,
  action: PetActionType,
  extraEntryDates: string[] = []
): StreakPetState {
  const current = loadPetState(uid);
  const today = todayLocalISO();
  const realDates = Array.from(new Set(extraEntryDates.filter(Boolean))).sort();
  const mergedDays =
    action === 'login' || action === 'pet'
      ? realDates
      : Array.from(new Set([...realDates, today])).sort();

  const todayTasks = { ...(current.dailyTasks[today] || {}) };
  let gainedXp = 0;

  if (action === 'pet') {
    gainedXp = ACTION_XP.pet;
  } else if (!todayTasks[action]) {
    todayTasks[action] = true;
    gainedXp = ACTION_XP[action];
  }

  const longest = Math.max(current.longestStreak, computeLongestStreak(mergedDays));
  const earned = STREAK_MILESTONES.filter((m) => longest >= m.days).map((m) => m.days);
  const mergedMilestones = Array.from(new Set([...current.achievedMilestones, ...earned])).sort((a, b) => a - b);

  const cheer =
    action === 'sticky'
      ? 'Nice sticky note — catching small thoughts builds clarity!'
      : action === 'entry'
        ? 'Another day of showing up. Well done!'
        : action === 'checklist'
          ? 'Checklist ticked! Consistency is growing.'
          : action === 'voice'
            ? 'Hearing your reflection helps keep things grounded.'
            : isReturningAfterGap(realDates) && action === 'login'
              ? PET_RETURN_CHEERS[Math.floor(Math.random() * PET_RETURN_CHEERS.length)]
              : PET_CHEERS[Math.floor(Math.random() * PET_CHEERS.length)];

  const next: StreakPetState = {
    ...current,
    activeDays: mergedDays.slice(-365),
    totalXp: current.totalXp + gainedXp,
    longestStreak: longest,
    dailyTasks: { ...current.dailyTasks, [today]: todayTasks },
    lastCheer: gainedXp > 0 || action === 'pet' ? cheer : current.lastCheer,
    achievedMilestones: mergedMilestones,
    updatedAt: new Date().toISOString(),
  };
  savePetState(uid, next);
  window.dispatchEvent(new CustomEvent('trademind-pet-updated', { detail: next }));
  return next;
}

export function renamePet(uid: string | null | undefined, name: string): StreakPetState {
  const current = loadPetState(uid);
  const clean = name.trim().slice(0, 20) || 'Pip';
  const next: StreakPetState = {
    ...current,
    petName: clean,
    lastCheer: `${clean} loves their new name!`,
    updatedAt: new Date().toISOString(),
  };
  savePetState(uid, next);
  window.dispatchEvent(new CustomEvent('trademind-pet-updated', { detail: next }));
  return next;
}

export function setPetMotionEnabled(uid: string | null | undefined, enabled: boolean): StreakPetState {
  const current = loadPetState(uid);
  const next: StreakPetState = {
    ...current,
    motionEnabled: enabled,
    updatedAt: new Date().toISOString(),
  };
  savePetState(uid, next);
  window.dispatchEvent(new CustomEvent('trademind-pet-updated', { detail: next }));
  return next;
}

export function getPetStageInfo(streak: number, totalXp: number): {
  current: PetStage;
  next: PetStage | null;
  progressPct: number;
} {
  let current = PET_STAGES[0];
  for (const s of PET_STAGES) {
    if (streak >= s.minStreak || totalXp >= s.minXp) {
      current = s;
    }
  }
  const idx = PET_STAGES.findIndex((s) => s.stage === current.stage);
  const next = idx < PET_STAGES.length - 1 ? PET_STAGES[idx + 1] : null;
  if (!next) {
    return { current, next: null, progressPct: 100 };
  }
  const xpSpan = Math.max(1, next.minXp - current.minXp);
  const xpPct = Math.min(100, Math.max(0, Math.round(((totalXp - current.minXp) / xpSpan) * 100)));
  const streakSpan = Math.max(1, next.minStreak - current.minStreak);
  const streakPct = Math.min(100, Math.max(0, Math.round(((streak - current.minStreak) / streakSpan) * 100)));
  return { current, next, progressPct: Math.max(xpPct, streakPct, 0) };
}

export function getNextMilestone(streak: number): StreakMilestone | null {
  return STREAK_MILESTONES.find((m) => m.days > streak) || null;
}
