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

export type CreatureClass = 'furry' | 'feathered' | 'scaly';

export interface PetSpeciesInfo {
  id: PetSpecies;
  label: string;
  defaultName: string;
  vibe: string;
  accent: string;
  greeting: string;
  creatureClass: CreatureClass;
  signatureFeature: string;
  signatureHabit: string;
  favouriteItem: string;
  sillyFear: string;
  stage3Accessory: string;
  legendaryElement: string;
  /** Blend of mischievous helper vs. sunny innocent energy (sums to 100) */
  energyMix: { helper: number; innocent: number };
}

export const PET_SPECIES: PetSpeciesInfo[] = [
  { id: 'fox', label: 'Red Fox', defaultName: 'Ember', vibe: 'Clever & observant', accent: '#e0642d', greeting: 'You came back! Let’s write!', creatureClass: 'furry', signatureFeature: 'Fluffy ember tail', signatureHabit: 'Hugs its own tail when shy', favouriteItem: 'Amber acorn', sillyFear: 'Fluttering butterflies', stage3Accessory: 'Sage woven scarf', legendaryElement: 'Ribbon-of-sky glowing tail', energyMix: { helper: 55, innocent: 45 } },
  { id: 'redpanda', label: 'Red Panda', defaultName: 'Mochi', vibe: 'Warm & balanced', accent: '#d96b38', greeting: 'One calm page together.', creatureClass: 'furry', signatureFeature: 'Ringed cinnamon tail', signatureHabit: 'Balances a leaf on its nose', favouriteItem: 'Sweet bamboo leaf', sillyFear: 'Tiny surprise sneezes', stage3Accessory: 'Sage woven scarf', legendaryElement: 'Starry ringed halo tail', energyMix: { helper: 45, innocent: 55 } },
  { id: 'owl', label: 'Snowy Owl', defaultName: 'Orla', vibe: 'Calm & wise', accent: '#4f7ea8', greeting: 'Ready for a calm note?', creatureClass: 'feathered', signatureFeature: 'Downy ear tufts & wings', signatureHabit: 'Puffs up twice its size', favouriteItem: 'Brass feather charm', sillyFear: 'Tickly dust motes', stage3Accessory: 'Tiny field satchel', legendaryElement: 'Wide luminous snow wings', energyMix: { helper: 30, innocent: 70 } },
  { id: 'otter', label: 'River Otter', defaultName: 'Pebble', vibe: 'Playful & steady', accent: '#8c5e3c', greeting: 'Missed you! Let’s float!', creatureClass: 'furry', signatureFeature: 'Sleek rudder tail', signatureHabit: 'Collects shiny river pebbles', favouriteItem: 'Polished blue pebble', sillyFear: 'Floating soap bubbles', stage3Accessory: 'Emerald river bandana', legendaryElement: 'Shimmering wave-ribbon tail', energyMix: { helper: 60, innocent: 40 } },
  { id: 'axolotl', label: 'Axolotl', defaultName: 'Bubbles', vibe: 'Gentle & resilient', accent: '#e87ca8', greeting: 'Tiny steps, big warmth!', creatureClass: 'scaly', signatureFeature: 'Feathery pink gill fronds', signatureHabit: 'Hiccups tiny pearly bubbles', favouriteItem: 'Smooth pink shell', sillyFear: 'Loud water splashes', stage3Accessory: 'Pearl dewdrop collar', legendaryElement: 'Iridescent crystal gill crown', energyMix: { helper: 35, innocent: 65 } },
  { id: 'penguin', label: 'Penguin', defaultName: 'Waddle', vibe: 'Loyal & disciplined', accent: '#334e68', greeting: 'Waddle in, friend!', creatureClass: 'feathered', signatureFeature: 'Flipper wings & crest', signatureHabit: 'Marches proudly after wins', favouriteItem: 'Smooth glacier pebble', sillyFear: 'Slippery ice cubes', stage3Accessory: 'Cozy knit scarf', legendaryElement: 'Frost-light aurora wings', energyMix: { helper: 50, innocent: 50 } },
  { id: 'wolf', label: 'Timber Wolf', defaultName: 'Koda', vibe: 'Focused & patient', accent: '#5f7386', greeting: 'Good to see you!', creatureClass: 'furry', signatureFeature: 'Plush silver mane & tail', signatureHabit: 'Sits upright guarding notes', favouriteItem: 'Pinecone keepsake', sillyFear: 'Squeaky door hinges', stage3Accessory: 'Slate compass badge', legendaryElement: 'Moonlit starry mane', energyMix: { helper: 35, innocent: 65 } },
  { id: 'lion', label: 'Lion Cub', defaultName: 'Sol', vibe: 'Brave & composed', accent: '#d9932e', greeting: 'We did it together!', creatureClass: 'furry', signatureFeature: 'Fluffy golden mane', signatureHabit: 'Sneezes when acting brave', favouriteItem: 'Warm sunlit pebble', sillyFear: 'Shadow puppets', stage3Accessory: 'Golden crest medallion', legendaryElement: 'Radiant sunbeam mane', energyMix: { helper: 50, innocent: 50 } },
  { id: 'dragon', label: 'Pocket Dragon', defaultName: 'Cinder', vibe: 'Bold & curious', accent: '#0f9473', greeting: 'Little spark, big heart!', creatureClass: 'scaly', signatureFeature: 'Bud horns & mini wings', signatureHabit: 'Hiccups harmless golden sparks', favouriteItem: 'Warm jade pebble', sillyFear: 'Tiny rain droplets', stage3Accessory: 'Amber keeper satchel', legendaryElement: 'Stained-glass light wings', energyMix: { helper: 65, innocent: 35 } },
  { id: 'capybara', label: 'Capybara', defaultName: 'Yuzu', vibe: 'Unbothered & zen', accent: '#b88450', greeting: 'Breathe in. Welcome back!', creatureClass: 'furry', signatureFeature: 'Balanced head yuzu', signatureHabit: 'Falls asleep sitting upright', favouriteItem: 'Fresh yuzu orange', sillyFear: 'Falling leaves on nose', stage3Accessory: 'Tiny sprout ribbon', legendaryElement: 'Golden citrus halo', energyMix: { helper: 20, innocent: 80 } },
  { id: 'bunny', label: 'Lop Bunny', defaultName: 'Clover', vibe: 'Kind & attentive', accent: '#c9888c', greeting: 'Hop on in, friend!', creatureClass: 'furry', signatureFeature: 'Long velvety lop ears', signatureHabit: 'Trips over long ears', favouriteItem: 'Four-leaf clover', sillyFear: 'Popping toast', stage3Accessory: 'Ribbon ear bow', legendaryElement: 'Floating petal-ear glow', energyMix: { helper: 40, innocent: 60 } },
  { id: 'koala', label: 'Koala', defaultName: 'Breeze', vibe: 'Restful & patient', accent: '#6b7e8a', greeting: 'So glad you’re here.', creatureClass: 'furry', signatureFeature: 'Cloud-soft round ears', signatureHabit: 'Hugs a soft cushion tight', favouriteItem: 'Sweet eucalyptus leaf', sillyFear: 'Gentle wind gusts', stage3Accessory: 'Leaf cloak clasp', legendaryElement: 'Soft twilight ear aura', energyMix: { helper: 25, innocent: 75 } },
  { id: 'frog', label: 'Tree Frog', defaultName: 'Sprout', vibe: 'Grounded & bright', accent: '#3ea357', greeting: 'Ribbit! You made it!', creatureClass: 'scaly', signatureFeature: 'Bright golden eyes & pouch', signatureHabit: 'Pokes floating raindrops', favouriteItem: 'Dewdrop lily leaf', sillyFear: 'Wiggling grass blades', stage3Accessory: 'Leaf capelet badge', legendaryElement: 'Glowing lotus crown', energyMix: { helper: 55, innocent: 45 } },
  { id: 'raccoon', label: 'Raccoon', defaultName: 'Ziggy', vibe: 'Resourceful & witty', accent: '#5e626b', greeting: 'Ooh, shiny new page!', creatureClass: 'furry', signatureFeature: 'Bandit mask & ringed tail', signatureHabit: 'Juggles shiny tiny buttons', favouriteItem: 'Shiny brass button', sillyFear: 'Empty snack jars', stage3Accessory: 'Mini scout satchel', legendaryElement: 'Starlit ringed blanket tail', energyMix: { helper: 75, innocent: 25 } },
  { id: 'shiba', label: 'Shiba Pup', defaultName: 'Pip', vibe: 'Bright & faithful', accent: '#d99145', greeting: 'Tail wagging for you!', creatureClass: 'furry', signatureFeature: 'Curled cinnamon tail', signatureHabit: 'Chases its own curly tail', favouriteItem: 'Crunchy honey biscuit', sillyFear: 'Silly nose echoes', stage3Accessory: 'Sage explorer bandana', legendaryElement: 'Golden curled comet tail', energyMix: { helper: 60, innocent: 40 } },
  { id: 'cat', label: 'Calico Cat', defaultName: 'Nutmeg', vibe: 'Selective & calm', accent: '#d97c3e', greeting: 'Purr! Right on time.', creatureClass: 'furry', signatureFeature: 'Graceful curled tail', signatureHabit: 'Kneads its soft cushion', favouriteItem: 'Warm yarn ball', sillyFear: 'Surprise cucumbers', stage3Accessory: 'Golden bell collar', legendaryElement: 'Soft lantern-glow tail', energyMix: { helper: 50, innocent: 50 } },
  { id: 'bear', label: 'Honey Bear', defaultName: 'Maple', vibe: 'Strong & warm', accent: '#996033', greeting: 'Warm hug for you!', creatureClass: 'furry', signatureFeature: 'Plush chest & ears', signatureHabit: 'Shares imaginary snacks', favouriteItem: 'Tiny honey pot', sillyFear: 'Buzzing bumblebees', stage3Accessory: 'Checkered neck scarf', legendaryElement: 'Amber star-warm aura', energyMix: { helper: 35, innocent: 65 } },
  { id: 'elephant', label: 'Baby Elephant', defaultName: 'Taro', vibe: 'Wise & mindful', accent: '#7b8aa0', greeting: 'I remembered you!', creatureClass: 'furry', signatureFeature: 'Expressive trunk & ears', signatureHabit: 'Waves its trunk hello', favouriteItem: 'Sweet blue berry', sillyFear: 'Sneaking paper planes', stage3Accessory: 'Woven ear tassel', legendaryElement: 'Mist-ribbon ear aura', energyMix: { helper: 35, innocent: 65 } },
  { id: 'toucan', label: 'Toucan', defaultName: 'Mango', vibe: 'Vibrant & alert', accent: '#eb8d1f', greeting: 'Hello, bright day!', creatureClass: 'feathered', signatureFeature: 'Bright sunlit beak', signatureHabit: 'Tucks face under a wing', favouriteItem: 'Ripe mango slice', sillyFear: 'Falling feather fluff', stage3Accessory: 'Tiny explorer badge', legendaryElement: 'Rainbow-tipped light wings', energyMix: { helper: 65, innocent: 35 } },
  { id: 'tiger', label: 'Snow Tiger', defaultName: 'Nimbus', vibe: 'Composed & poised', accent: '#54738f', greeting: 'Calm focus, big win!', creatureClass: 'furry', signatureFeature: 'Velvet frost stripes', signatureHabit: 'Balances upright on paws', favouriteItem: 'Cool frost pebble', sillyFear: 'Fluffy dandelion puffs', stage3Accessory: 'Midnight silk scarf', legendaryElement: 'Shimmering aurora stripes', energyMix: { helper: 40, innocent: 60 } },
  { id: 'duck', label: 'Duckling', defaultName: 'Puddle', vibe: 'Cheerful & light', accent: '#e3ae22', greeting: 'Quack! Glad you’re here!', creatureClass: 'feathered', signatureFeature: 'Fluffy crown tuft', signatureHabit: 'Wears a leaf as a hat', favouriteItem: 'Golden dandelion puff', sillyFear: 'Wobbly puddles', stage3Accessory: 'Mini daisy bow', legendaryElement: 'Sunlit golden wings', energyMix: { helper: 65, innocent: 35 } },
  { id: 'hedgehog', label: 'Hedgehog', defaultName: 'Thistle', vibe: 'Thoughtful & snug', accent: '#8f6544', greeting: 'Cozy note time?', creatureClass: 'furry', signatureFeature: 'Rounded soft quill hood', signatureHabit: 'Curls into a tiny ball', favouriteItem: 'Tiny red apple slice', sillyFear: 'Tickly falling petals', stage3Accessory: 'Moss button scarf', legendaryElement: 'Starry golden-tipped quills', energyMix: { helper: 30, innocent: 70 } },
  { id: 'llama', label: 'Cloud Llama', defaultName: 'Puff', vibe: 'Airy & upbeat', accent: '#9a7cb0', greeting: 'Chin up, friend!', creatureClass: 'furry', signatureFeature: 'Fluffy cloud crown', signatureHabit: 'Hums gently while thinking', favouriteItem: 'Lavender sugar tuft', sillyFear: 'Tiny wind chimes', stage3Accessory: 'Woven lavender scarf', legendaryElement: 'Cloud-ribbon glowing mane', energyMix: { helper: 45, innocent: 55 } },
  { id: 'dolphin', label: 'Dolphin', defaultName: 'Ripple', vibe: 'Fluid & smart', accent: '#2391a8', greeting: 'Splash! Happy to see you!', creatureClass: 'scaly', signatureFeature: 'Curved fin & tail fluke', signatureHabit: 'Bobs like a happy buoy', favouriteItem: 'Sea-glass star charm', sillyFear: 'Slow floating seaweed', stage3Accessory: 'Shell charm collar', legendaryElement: 'Luminous tide-ribbon fluke', energyMix: { helper: 55, innocent: 45 } },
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
  /** Reference relative height (1/4, 1/3, 1/2, 3/4, full) */
  heightRatio: number;
  /** Reference head-to-total-height ratio */
  headRatio: number;
  /** Short unlock note shown in companion growth chart */
  unlockNote: string;
}

export interface StreakMilestone {
  days: number;
  title: string;
  message: string;
  badgeLabel: string;
  rewardLabel: string;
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
  | 'sad'
  | 'pleading'
  | 'shy';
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
  | 'break_reminder'
  | 'streak_at_risk'
  | 'streak_lost';

export const PET_STAGES: PetStage[] = [
  { stage: 1, name: 'Newborn', minStreak: 0, minXp: 0, tagline: 'Tiny bud, huge curious eyes.', accent: '#f5d0a9', heightRatio: 0.25, headRatio: 0.66, unlockNote: 'Sits snug beside its nest egg & leaf' },
  { stage: 2, name: 'Baby', minStreak: 7, minXp: 60, tagline: 'Standing steady with its first keepsake.', accent: '#f0b878', heightRatio: 0.36, headRatio: 0.60, unlockNote: 'First keepsake charm & wider stance' },
  { stage: 3, name: 'Kid', minStreak: 30, minXp: 200, tagline: 'Confident jumps and first signature scarf.', accent: '#e09a52', heightRatio: 0.54, headRatio: 0.54, unlockNote: 'Longer ears & tail, scarf & twirl trick' },
  { stage: 4, name: 'Grown', minStreak: 100, minXp: 550, tagline: 'Full signature feature with a warm glow.', accent: '#089981', heightRatio: 0.76, headRatio: 0.50, unlockNote: 'Soft glow, companion sparkles & crest' },
  { stage: 5, name: 'Legendary', minStreak: 365, minXp: 1200, tagline: 'Full luminous aura — still delightfully silly.', accent: '#fbbf24', heightRatio: 1.0, headRatio: 0.46, unlockNote: 'Floating shimmer aura & legendary form' },
];

export const STREAK_MILESTONES: StreakMilestone[] = [
  { days: 3, title: 'First Wiggle', badgeLabel: '3-day streak', rewardLabel: 'New blink & happy wiggle', message: 'Three honest days! A happy wiggle unlocked.' },
  { days: 7, title: 'First Week', badgeLabel: '7-day streak', rewardLabel: 'First keepsake & hop', message: 'A whole week together! First keepsake unlocked.' },
  { days: 14, title: 'Cozy Nest', badgeLabel: '14-day streak', rewardLabel: 'Soft cushion nest upgrade', message: 'Two gentle weeks. Your nest got softer!' },
  { days: 30, title: 'Kid Stage', badgeLabel: '30-day streak', rewardLabel: 'Signature scarf & twirl trick', message: 'Thirty days! Look how tall we grew.' },
  { days: 50, title: 'Snack Friend', badgeLabel: '50-day streak', rewardLabel: 'Favourite celebration snack', message: 'Fifty days! Bringing our favourite snack!' },
  { days: 75, title: 'Brighter Coat', badgeLabel: '75-day streak', rewardLabel: 'Richer markings & 2nd trick', message: 'Seventy-five days! Colours shining brighter.' },
  { days: 100, title: 'Grown Stage', badgeLabel: '100-day streak', rewardLabel: 'Soft glow & companion motes', message: 'One hundred days! Something truly special.' },
  { days: 180, title: 'Decorated Home', badgeLabel: '180-day streak', rewardLabel: 'Decorated home scene', message: 'Half a year! We decorated our nook.' },
  { days: 270, title: 'Hint of Legend', badgeLabel: '270-day streak', rewardLabel: 'Faint shimmer of legend', message: 'Nine months! Feel that gentle glow?' },
  { days: 365, title: 'Legendary Year', badgeLabel: '365-day streak', rewardLabel: 'Legendary aura & scrapbook', message: 'A whole year together! Look at us.' },
];

export interface StreakPetState {
  species: PetSpecies;
  petName: string;
  activeDays: string[];
  totalXp: number;
  longestStreak: number;
  /** Permanent growth floor — a lost streak never reverses a stage */
  highestStage: number;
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
  'We did it together!',
  'So glad you came.',
  'Tiny steps still count!',
  'Right here beside you.',
  'Calm heart, steady page.',
  'No-trade days count too!',
  'You’re doing just great.',
];

export const PET_RETURN_CHEERS: string[] = [
  'You came back! Yay!',
  'Missed you! Fresh page?',
  'Zero rush, always welcome.',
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
    highestStage: 1,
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
    const parsedLongest = typeof parsed.longestStreak === 'number' ? parsed.longestStreak : 0;
    const parsedXp = typeof parsed.totalXp === 'number' ? parsed.totalXp : 0;
    const parsedHighest =
      typeof parsed.highestStage === 'number' && parsed.highestStage >= 1 && parsed.highestStage <= 5
        ? Math.round(parsed.highestStage)
        : 1;
    // Preserve previous progress permanently so existing users never regress
    const legacyFloor =
      parsedLongest >= 30 || parsedXp >= 500
        ? 5
        : parsedLongest >= 14 || parsedXp >= 240
          ? 4
          : parsedLongest >= 7 || parsedXp >= 110
            ? 3
            : parsedLongest >= 3 || parsedXp >= 40
              ? 2
              : 1;

    return {
      species: validSpecies,
      petName: resolvedName,
      activeDays: Array.isArray(parsed.activeDays) ? parsed.activeDays.filter(Boolean) : [],
      totalXp: parsedXp,
      longestStreak: parsedLongest,
      highestStage: Math.max(parsedHighest, legacyFloor),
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
  const longestMerged = Math.max(current.longestStreak, longestReal);
  const earnedStage = PET_STAGES.reduce(
    (acc, s) => (longestMerged >= s.minStreak || current.totalXp >= s.minXp ? s.stage : acc),
    current.highestStage || 1
  );
  const changed =
    mergedMilestones.length !== current.achievedMilestones.length ||
    longestReal > current.longestStreak ||
    earnedStage > (current.highestStage || 1);

  if (!changed) return current;

  const next: StreakPetState = {
    ...current,
    longestStreak: longestMerged,
    highestStage: Math.max(current.highestStage || 1, earnedStage),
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

  const nextXp = current.totalXp + gainedXp;
  const nextHighestStage = PET_STAGES.reduce(
    (acc, s) => (longest >= s.minStreak || nextXp >= s.minXp ? s.stage : acc),
    current.highestStage || 1
  );
  const next: StreakPetState = {
    ...current,
    activeDays: mergedDays.slice(-365),
    totalXp: nextXp,
    longestStreak: longest,
    highestStage: Math.max(current.highestStage || 1, nextHighestStage),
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
  action: 'celebrate' | 'proud' | 'dance' | 'concerned' | 'encouraging' | 'wakeup' | 'wave' | 'pleading' | 'sleep';
}

const CONTEXT_EVENT_RESPONSES: Record<CompanionContextEvent, Omit<CompanionEventPayload, 'event'>> = {
  journal_complete: {
    message: 'We did it together!',
    mood: 'celebrating',
    action: 'celebrate',
  },
  checklist_complete: {
    message: 'All checked! So proud!',
    mood: 'proud',
    action: 'proud',
  },
  weekly_review: {
    message: 'Big win! Happy dance!',
    mood: 'celebrating',
    action: 'dance',
  },
  no_trade_day: {
    message: 'Calm patience wins today.',
    mood: 'proud',
    action: 'proud',
  },
  losing_day: {
    message: 'Still proud of you.',
    mood: 'concerned',
    action: 'concerned',
  },
  rule_break: {
    message: 'Zero shame. Fresh start!',
    mood: 'encouraging',
    action: 'encouraging',
  },
  milestone: {
    message: 'Look how we grew!',
    mood: 'celebrating',
    action: 'celebrate',
  },
  break_reminder: {
    message: 'Quick stretch with me?',
    mood: 'encouraging',
    action: 'wakeup',
  },
  streak_at_risk: {
    message: 'Save a spot for us?',
    mood: 'pleading',
    action: 'pleading',
  },
  streak_lost: {
    message: 'Dreaming of you returning.',
    mood: 'sleepy',
    action: 'sleep',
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

export function getPetStageInfo(
  streak: number,
  totalXp: number,
  longestStreak = 0,
  highestStage = 1
): {
  current: PetStage;
  next: PetStage | null;
  progressPct: number;
} {
  // Growth is permanent: never shrinks or drops below longestStreak / highestStage
  const effectiveStreak = Math.max(streak, longestStreak);
  let current = PET_STAGES[0];
  for (const s of PET_STAGES) {
    if (effectiveStreak >= s.minStreak || totalXp >= s.minXp || highestStage >= s.stage) {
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
