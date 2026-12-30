import type { CalendarDay, JournalEntry } from '../types/mindpip';

export type PetSpecies =
  | 'fox'
  | 'redpanda'
  | 'owl'
  | 'otter'
  | 'axolotl'
  | 'penguin'
  | 'wolf'
  | 'lion'
  | 'dragon'
  | 'capybara'
  | 'bunny'
  | 'koala'
  | 'frog'
  | 'raccoon'
  | 'shiba'
  | 'cat'
  | 'bear'
  | 'elephant'
  | 'toucan'
  | 'tiger'
  | 'duck'
  | 'hedgehog'
  | 'llama'
  | 'dolphin';

export interface PetSpeciesInfo {
  id: PetSpecies;
  label: string;
  defaultName: string;
  vibe: string;
  accent: string;
  greeting: string;
}

export const PET_SPECIES: PetSpeciesInfo[] = [
  { id: 'fox', label: 'Red Fox', defaultName: 'Ember', vibe: 'Clever & observant', accent: '#e0642d', greeting: 'Eyes sharp, patience steady. Let’s journal!' },
  { id: 'redpanda', label: 'Red Panda', defaultName: 'Mochi', vibe: 'Warm & balanced', accent: '#d96b38', greeting: 'Deep breath — one thoughtful page today.' },
  { id: 'owl', label: 'Snowy Owl', defaultName: 'Orla', vibe: 'Calm & wise', accent: '#4f7ea8', greeting: 'Hoo saw that clean setup? Write it down!' },
  { id: 'otter', label: 'River Otter', defaultName: 'Pebble', vibe: 'Playful & steady', accent: '#8c5e3c', greeting: 'Float past the noise and keep your rhythm.' },
  { id: 'axolotl', label: 'Axolotl', defaultName: 'Bubbles', vibe: 'Gentle & resilient', accent: '#e87ca8', greeting: 'Tiny steps bloom into big consistency!' },
  { id: 'penguin', label: 'Penguin', defaultName: 'Waddle', vibe: 'Loyal & disciplined', accent: '#334e68', greeting: 'Steady flippers, calm plan, zero rush.' },
  { id: 'wolf', label: 'Timber Wolf', defaultName: 'Koda', vibe: 'Focused & patient', accent: '#5f7386', greeting: 'Wait for your moment. Never chase.' },
  { id: 'lion', label: 'Lion Cub', defaultName: 'Sol', vibe: 'Brave & composed', accent: '#d9932e', greeting: 'Protect your peace like a king protects his den.' },
  { id: 'dragon', label: 'Pocket Dragon', defaultName: 'Cinder', vibe: 'Bold & curious', accent: '#0f9473', greeting: 'Small spark today, strong flame tomorrow.' },
  { id: 'capybara', label: 'Capybara', defaultName: 'Yuzu', vibe: 'Unbothered & zen', accent: '#b88450', greeting: 'Zero panic. Just breathe and observe.' },
  { id: 'bunny', label: 'Lop Bunny', defaultName: 'Clover', vibe: 'Kind & attentive', accent: '#c9888c', greeting: 'Hop in softly — honesty beats perfection.' },
  { id: 'koala', label: 'Koala', defaultName: 'Breeze', vibe: 'Restful & patient', accent: '#6b7e8a', greeting: 'Rest is a position too. Good to see you!' },
  { id: 'frog', label: 'Tree Frog', defaultName: 'Sprout', vibe: 'Grounded & bright', accent: '#3ea357', greeting: 'Ribbit! Ready to capture today’s lesson?' },
  { id: 'raccoon', label: 'Raccoon', defaultName: 'Ziggy', vibe: 'Resourceful & witty', accent: '#5e626b', greeting: 'Sneaking a quick reflection beats guesswork!' },
  { id: 'shiba', label: 'Shiba Pup', defaultName: 'Pip', vibe: 'Bright & faithful', accent: '#d99145', greeting: 'Tail wagging — let’s write down today’s lesson!' },
  { id: 'cat', label: 'Calico Cat', defaultName: 'Nutmeg', vibe: 'Selective & calm', accent: '#d97c3e', greeting: 'Purr-fect patience wins every single week.' },
  { id: 'bear', label: 'Honey Bear', defaultName: 'Maple', vibe: 'Strong & warm', accent: '#996033', greeting: 'Strong habits feel cozy once you build them.' },
  { id: 'elephant', label: 'Baby Elephant', defaultName: 'Taro', vibe: 'Wise & mindful', accent: '#7b8aa0', greeting: 'Never forget your process over the outcome.' },
  { id: 'toucan', label: 'Toucan', defaultName: 'Mango', vibe: 'Vibrant & alert', accent: '#eb8d1f', greeting: 'Bright eyes on the chart, calm heart inside.' },
  { id: 'tiger', label: 'Snow Tiger', defaultName: 'Nimbus', vibe: 'Composed & poised', accent: '#54738f', greeting: 'Quiet focus beats loud hype every time.' },
  { id: 'duck', label: 'Duckling', defaultName: 'Puddle', vibe: 'Cheerful & light', accent: '#e3ae22', greeting: 'Quack! Let’s keep today light and honest.' },
  { id: 'hedgehog', label: 'Hedgehog', defaultName: 'Thistle', vibe: 'Thoughtful & snug', accent: '#8f6544', greeting: 'Small careful notes build real confidence.' },
  { id: 'llama', label: 'Cloud Llama', defaultName: 'Puff', vibe: 'Airy & upbeat', accent: '#9a7cb0', greeting: 'Chin up — one clean page at a time!' },
  { id: 'dolphin', label: 'Dolphin', defaultName: 'Ripple', vibe: 'Fluid & smart', accent: '#2391a8', greeting: 'Flow with the market, never fight the tide.' },
];

export const PET_SPECIES_MAP: Record<PetSpecies, PetSpeciesInfo> = PET_SPECIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PetSpecies, PetSpeciesInfo>
);

export function getSpeciesInfo(species?: PetSpecies | string | null): PetSpeciesInfo {
  if (species && species in PET_SPECIES_MAP) {
    return PET_SPECIES_MAP[species as PetSpecies];
  }
  return PET_SPECIES_MAP.fox;
}

const LOCAL_SEED_KEY = 'trademind_pet_local_seed_v1';

function getLocalSeed(): string {
  try {
    const existing = localStorage.getItem(LOCAL_SEED_KEY);
    if (existing) return existing;
    const created = `anon_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    localStorage.setItem(LOCAL_SEED_KEY, created);
    return created;
  } catch {
    return 'trademind_guest';
  }
}

function hashStringToIndex(str: string, mod: number): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % mod;
}

/**
 * Assigns each user a distinct cartoon animal species deterministically from their uid
 * (or a persisted random browser seed if signed out).
 */
export function getDefaultSpeciesForUser(uid?: string | null): PetSpecies {
  const key = uid && uid.trim() ? `tm_animal_${uid.trim()}` : getLocalSeed();
  return PET_SPECIES[hashStringToIndex(key, PET_SPECIES.length)].id;
}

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

export type PetMood =
  | 'happy'
  | 'excited'
  | 'curious'
  | 'sleepy'
  | 'encouraging'
  | 'celebrating'
  | 'confused'
  | 'surprised'
  | 'proud'
  | 'mischievous'
  | 'concerned'
  | 'sad';
export type PetActionType = 'login' | 'entry' | 'checklist' | 'sticky' | 'voice' | 'pet';
export type PetHomeEnv = 'studio' | 'zen' | 'meadow';
export type CompanionContextEvent =
  | 'journal_complete'
  | 'checklist_complete'
  | 'weekly_review'
  | 'no_trade_day'
  | 'losing_day'
  | 'rule_break'
  | 'milestone'
  | 'break_reminder';

export const PET_STAGES: PetStage[] = [
  { stage: 1, name: 'Little Buddy', minStreak: 0, minXp: 0, tagline: 'Ready to learn your journaling rhythm.', accent: '#f5d0a9' },
  { stage: 2, name: 'Curious Pal', minStreak: 3, minXp: 40, tagline: 'Habit taking shape — ears perked up.', accent: '#f0b878' },
  { stage: 3, name: 'Loyal Friend', minStreak: 7, minXp: 110, tagline: 'Beside you on every honest journal page.', accent: '#e09a52' },
  { stage: 4, name: 'Golden Guardian', minStreak: 14, minXp: 240, tagline: 'Steady, calm, and always cheering you on.', accent: '#089981' },
  { stage: 5, name: 'Legend Spirit', minStreak: 30, minXp: 500, tagline: 'Consistency mastered — shining proud.', accent: '#fbbf24' },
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
  species: PetSpecies;
  petName: string;
  activeDays: string[];
  totalXp: number;
  longestStreak: number;
  dailyTasks: Record<string, Partial<Record<PetActionType, boolean>>>;
  lastCheer: string;
  motionEnabled: boolean;
  threeDEnabled: boolean;
  autonomousEnabled: boolean;
  homeEnv: PetHomeEnv;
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
  const assignedSpecies = getDefaultSpeciesForUser(uid);
  const assignedInfo = getSpeciesInfo(assignedSpecies);
  const fallback: StreakPetState = {
    species: assignedSpecies,
    petName: assignedInfo.defaultName,
    activeDays: [],
    totalXp: 0,
    longestStreak: 0,
    dailyTasks: {},
    lastCheer: assignedInfo.greeting,
    motionEnabled: true,
    threeDEnabled: true,
    autonomousEnabled: true,
    homeEnv: 'studio',
    achievedMilestones: [],
    updatedAt: new Date().toISOString(),
  };
  try {
    const raw = localStorage.getItem(getStorageKey(uid));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StreakPetState>;
    const validSpecies =
      parsed.species && parsed.species in PET_SPECIES_MAP ? parsed.species : assignedSpecies;
    const speciesInfo = getSpeciesInfo(validSpecies);
    const hadOldDefaultName =
      !parsed.species &&
      typeof parsed.petName === 'string' &&
      parsed.petName.trim() === 'Pip' &&
      validSpecies !== 'shiba';
    const resolvedName = hadOldDefaultName
      ? speciesInfo.defaultName
      : typeof parsed.petName === 'string' && parsed.petName.trim()
        ? parsed.petName.trim().slice(0, 20)
        : speciesInfo.defaultName;

    return {
      species: validSpecies,
      petName: resolvedName,
      activeDays: Array.isArray(parsed.activeDays) ? parsed.activeDays.filter(Boolean) : [],
      totalXp: typeof parsed.totalXp === 'number' ? parsed.totalXp : 0,
      longestStreak: typeof parsed.longestStreak === 'number' ? parsed.longestStreak : 0,
      dailyTasks: parsed.dailyTasks && typeof parsed.dailyTasks === 'object' ? parsed.dailyTasks : {},
      lastCheer: typeof parsed.lastCheer === 'string' ? parsed.lastCheer : speciesInfo.greeting,
      motionEnabled: typeof parsed.motionEnabled === 'boolean' ? parsed.motionEnabled : true,
      threeDEnabled: typeof parsed.threeDEnabled === 'boolean' ? parsed.threeDEnabled : true,
      autonomousEnabled: typeof parsed.autonomousEnabled === 'boolean' ? parsed.autonomousEnabled : true,
      homeEnv:
        parsed.homeEnv === 'studio' || parsed.homeEnv === 'zen' || parsed.homeEnv === 'meadow'
          ? parsed.homeEnv
          : 'studio',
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

export function setPetSpecies(uid: string | null | undefined, species: PetSpecies): StreakPetState {
  const current = loadPetState(uid);
  const oldInfo = getSpeciesInfo(current.species);
  const nextInfo = getSpeciesInfo(species);
  // Keep user's custom name if they renamed their companion; otherwise switch to the new animal's name
  const keepCustomName =
    current.petName.trim().length > 0 && current.petName.trim() !== oldInfo.defaultName;
  const next: StreakPetState = {
    ...current,
    species,
    petName: keepCustomName ? current.petName : nextInfo.defaultName,
    lastCheer: nextInfo.greeting,
    updatedAt: new Date().toISOString(),
  };
  savePetState(uid, next);
  window.dispatchEvent(new CustomEvent('trademind-pet-updated', { detail: next }));
  return next;
}

export function rerollPetSpecies(uid: string | null | undefined): StreakPetState {
  const current = loadPetState(uid);
  const pool = PET_SPECIES.filter((s) => s.id !== current.species);
  const pick = pool[Math.floor(Math.random() * pool.length)] || PET_SPECIES[0];
  return setPetSpecies(uid, pick.id);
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

  const info = getSpeciesInfo(current.species);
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
              : action === 'pet' && Math.random() < 0.35
                ? info.greeting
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
  if (mergedMilestones.length > current.achievedMilestones.length) {
    triggerCompanionEvent('milestone');
  } else if (gainedXp > 0 && action === 'entry') {
    triggerCompanionEvent('journal_complete');
  } else if (gainedXp > 0 && action === 'checklist') {
    triggerCompanionEvent('checklist_complete');
  }
  return next;
}

export function renamePet(uid: string | null | undefined, name: string): StreakPetState {
  const current = loadPetState(uid);
  const fallbackName = getSpeciesInfo(current.species).defaultName;
  const clean = name.trim().slice(0, 20) || fallbackName;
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

export function setPetThreeDEnabled(uid: string | null | undefined, enabled: boolean): StreakPetState {
  const current = loadPetState(uid);
  const next: StreakPetState = {
    ...current,
    threeDEnabled: enabled,
    updatedAt: new Date().toISOString(),
  };
  savePetState(uid, next);
  window.dispatchEvent(new CustomEvent('trademind-pet-updated', { detail: next }));
  return next;
}

export function setPetAutonomousEnabled(uid: string | null | undefined, enabled: boolean): StreakPetState {
  const current = loadPetState(uid);
  const next: StreakPetState = {
    ...current,
    autonomousEnabled: enabled,
    updatedAt: new Date().toISOString(),
  };
  savePetState(uid, next);
  window.dispatchEvent(new CustomEvent('trademind-pet-updated', { detail: next }));
  return next;
}

export function setPetHomeEnv(uid: string | null | undefined, homeEnv: PetHomeEnv): StreakPetState {
  const current = loadPetState(uid);
  const next: StreakPetState = {
    ...current,
    homeEnv,
    updatedAt: new Date().toISOString(),
  };
  savePetState(uid, next);
  window.dispatchEvent(new CustomEvent('trademind-pet-updated', { detail: next }));
  return next;
}

export interface CompanionEventPayload {
  event: CompanionContextEvent;
  message: string;
  mood: PetMood;
  action: 'celebrate' | 'proud' | 'dance' | 'concerned' | 'encouraging' | 'wakeup' | 'wave';
}

const CONTEXT_EVENT_RESPONSES: Record<CompanionContextEvent, Omit<CompanionEventPayload, 'event'>> = {
  journal_complete: {
    message: 'Honest page saved! Your consistency is real.',
    mood: 'celebrating',
    action: 'celebrate',
  },
  checklist_complete: {
    message: 'Every box checked — crisp discipline.',
    mood: 'proud',
    action: 'proud',
  },
  weekly_review: {
    message: 'Weekly review complete! That is elite process.',
    mood: 'celebrating',
    action: 'dance',
  },
  no_trade_day: {
    message: 'Patience is a winning position too. Well held!',
    mood: 'proud',
    action: 'proud',
  },
  losing_day: {
    message: 'Tough session. Breathe — one trade never defines you.',
    mood: 'concerned',
    action: 'concerned',
  },
  rule_break: {
    message: 'No shame here. Let us write it down and learn gently.',
    mood: 'concerned',
    action: 'encouraging',
  },
  milestone: {
    message: 'Consistency milestone unlocked! So proud of you!',
    mood: 'celebrating',
    action: 'celebrate',
  },
  break_reminder: {
    message: 'Stretch break? Fresh eyes make calmer decisions.',
    mood: 'encouraging',
    action: 'wakeup',
  },
};

export function triggerCompanionEvent(event: CompanionContextEvent, customMessage?: string): CompanionEventPayload {
  const spec = CONTEXT_EVENT_RESPONSES[event];
  const payload: CompanionEventPayload = {
    event,
    message: customMessage || spec.message,
    mood: spec.mood,
    action: spec.action,
  };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('trademind-pet-event', { detail: payload }));
  }
  return payload;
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
