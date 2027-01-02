export type MovementFrequency = 'calm' | 'normal' | 'lively';
export type AnimationIntensity = 'subtle' | 'normal' | 'expressive';

export interface PetAccessibilityPrefs {
  autonomousEnabled: boolean;
  movementFrequency: MovementFrequency;
  animationIntensity: AnimationIntensity;
  reducedMotionOverride: boolean | null; // null = follow OS prefers-reduced-motion
  hidden: boolean;
  showSafeZones: boolean;
  savedZoneByPage: Record<string, string>; // zone IDs only — never raw pixel coordinates
  customWeights: {
    idle: number;
    express: number;
    move: number;
    play: number;
    special: number;
  };
}

const PREFS_PREFIX = 'trademind_pet_motion_prefs_v2_';

export const DEFAULT_BEHAVIOUR_WEIGHTS = {
  idle: 55,
  express: 0,
  move: 30,
  play: 12,
  special: 3,
};

export function getFrequencyIntervalMs(freq: MovementFrequency): { minIdleMs: number; tickMs: number } {
  if (freq === 'calm') return { minIdleMs: 26000, tickMs: 9500 };
  if (freq === 'lively') return { minIdleMs: 10000, tickMs: 5200 };
  return { minIdleMs: 16500, tickMs: 7000 };
}

export function prefersSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function loadPetAccessibilityPrefs(uid?: string | null): PetAccessibilityPrefs {
  const fallback: PetAccessibilityPrefs = {
    autonomousEnabled: true,
    movementFrequency: 'normal',
    animationIntensity: 'normal',
    reducedMotionOverride: null,
    hidden: false,
    showSafeZones: false,
    savedZoneByPage: {},
    customWeights: { ...DEFAULT_BEHAVIOUR_WEIGHTS },
  };
  try {
    const raw = localStorage.getItem(`${PREFS_PREFIX}${uid || 'anon'}`);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<PetAccessibilityPrefs>;
    return {
      autonomousEnabled: typeof p.autonomousEnabled === 'boolean' ? p.autonomousEnabled : true,
      movementFrequency:
        p.movementFrequency === 'calm' || p.movementFrequency === 'normal' || p.movementFrequency === 'lively'
          ? p.movementFrequency
          : 'normal',
      animationIntensity:
        p.animationIntensity === 'subtle' || p.animationIntensity === 'normal' || p.animationIntensity === 'expressive'
          ? p.animationIntensity
          : 'normal',
      reducedMotionOverride:
        typeof p.reducedMotionOverride === 'boolean' ? p.reducedMotionOverride : null,
      hidden: Boolean(p.hidden),
      showSafeZones: Boolean(p.showSafeZones),
      savedZoneByPage: p.savedZoneByPage && typeof p.savedZoneByPage === 'object' ? p.savedZoneByPage : {},
      customWeights: p.customWeights
        ? {
            idle: typeof p.customWeights.idle === 'number' ? p.customWeights.idle : 65,
            express: typeof p.customWeights.express === 'number' ? p.customWeights.express : 15,
            move: typeof p.customWeights.move === 'number' ? p.customWeights.move : 10,
            play: typeof p.customWeights.play === 'number' ? p.customWeights.play : 7,
            special: typeof p.customWeights.special === 'number' ? p.customWeights.special : 3,
          }
        : { ...DEFAULT_BEHAVIOUR_WEIGHTS },
    };
  } catch {
    return fallback;
  }
}

export function savePetAccessibilityPrefs(uid: string | null | undefined, prefs: PetAccessibilityPrefs): void {
  try {
    localStorage.setItem(`${PREFS_PREFIX}${uid || 'anon'}`, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('trademind-pet-prefs-updated', { detail: prefs }));
  }
}

export type PetRemoteCommand =
  | 'walk'
  | 'skip'
  | 'hop'
  | 'run'
  | 'march'
  | 'creep'
  | 'shuffle'
  | 'at_risk'
  | 'toddle'
  | 'teleport'
  | 'home'
  | 'crossing'
  | 'juggle'
  | 'parcel'
  | 'petal'
  | 'balance'
  | 'paint'
  | 'scarf_tie'
  | 'milestone_dance'
  | 'trip'
  | 'clap'
  | 'wave';

export function dispatchPetCommand(command: PetRemoteCommand): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('trademind-pet-command', { detail: command }));
  }
}

export function resolveEffectiveReducedMotion(prefs: PetAccessibilityPrefs, petMotionEnabled: boolean): boolean {
  if (!petMotionEnabled) return true;
  if (prefs.reducedMotionOverride !== null) return prefs.reducedMotionOverride;
  return prefersSystemReducedMotion();
}
