import type { NavSection } from '../../types/mindpip';
import type { PetMood } from '../streakPet';
import type { ActingAction } from './animationEngine';
import { DEFAULT_BEHAVIOUR_WEIGHTS } from './accessibilitySettings';

export type PetBehaviourState =
  | 'IDLE'
  | 'LOOKING_AROUND'
  | 'BLINKING'
  | 'STRETCHING'
  | 'WALKING'
  | 'HOPPING'
  | 'RUNNING'
  | 'PLAYING'
  | 'EXPLORING'
  | 'PERCHING'
  | 'SITTING'
  | 'SLEEPING'
  | 'WAKING_UP'
  | 'INTERACTING'
  | 'GREETING'
  | 'CELEBRATING'
  | 'RETURNING_HOME'
  | 'TELEPORTING'
  | 'RESTING';

export interface BehaviourDecision {
  state: PetBehaviourState;
  mood: PetMood;
  action: ActingAction;
  durationMs: number;
  shouldRelocate?: boolean;
  travelMode?: 'walk' | 'skip' | 'hop' | 'run' | 'march' | 'creep' | 'shuffle' | 'toddle' | 'teleport';
  /** Optional subtle personality whisper */
  bubble?: string;
}

export interface BehaviourContext {
  page: NavSection;
  stage?: number;
  isFocusWriting: boolean;
  isTabHidden: boolean;
  hasOpenModal: boolean;
  isDragging: boolean;
  isMoving: boolean;
  timeSinceLastMoveMs: number;
  minIdleBeforeMoveMs: number;
  weights?: typeof DEFAULT_BEHAVIOUR_WEIGHTS;
  reducedMotion: boolean;
}

const MAX_HISTORY = 5;

function weightedPick<T>(items: { value: T; weight: number }[]): T {
  const total = items.reduce((s, i) => s + Math.max(0, i.weight), 0);
  if (total <= 0) return items[0].value;
  let r = Math.random() * total;
  for (const item of items) {
    r -= Math.max(0, item.weight);
    if (r <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

/**
 * Context-aware autonomous behaviour state machine with anti-repetition memory,
 * page personality weights, and calm-first trading-focus restraint.
 */
export class PetBehaviourMachine {
  private currentState: PetBehaviourState = 'GREETING';
  private history: PetBehaviourState[] = [];
  private stateEnteredAt = Date.now();
  private specialCooldownUntil = 0;

  public getState(): PetBehaviourState {
    return this.currentState;
  }

  public setState(next: PetBehaviourState): void {
    this.currentState = next;
    this.stateEnteredAt = Date.now();
    this.history.push(next);
    if (this.history.length > MAX_HISTORY) {
      this.history.shift();
    }
    if (next === 'PLAYING' || next === 'RUNNING' || next === 'TELEPORTING' || next === 'CELEBRATING') {
      this.specialCooldownUntil = Date.now() + 28000;
    }
  }

  public getStateAgeMs(): number {
    return Date.now() - this.stateEnteredAt;
  }

  private historyPenalty(state: PetBehaviourState): number {
    const count = this.history.filter((s) => s === state).length;
    if (count === 0) return 1;
    if (count === 1) return 0.35;
    return 0.12;
  }

  /**
   * Decides the next autonomous behaviour while respecting focus mode,
   * page context, anti-repetition history, and distraction cooldowns.
   */
  public pickNext(ctx: BehaviourContext): BehaviourDecision | null {
    if (ctx.isTabHidden || ctx.isDragging || ctx.isMoving || ctx.hasOpenModal) {
      return null;
    }

    // Writing-first restraint: stay calm & quiet while the user types
    if (ctx.isFocusWriting) {
      const calm = this.currentState === 'SLEEPING' ? 'RESTING' : 'SITTING';
      this.setState(calm);
      return {
        state: calm,
        mood: calm === 'RESTING' ? 'sleepy' : 'happy',
        action: calm === 'RESTING' ? 'sleep' : 'sit',
        durationMs: 9000,
      };
    }

    const base = ctx.weights || DEFAULT_BEHAVIOUR_WEIGHTS;
    const canRelocate =
      !ctx.reducedMotion && ctx.timeSinceLastMoveMs >= ctx.minIdleBeforeMoveMs;
    const onSpecialCooldown = Date.now() < this.specialCooldownUntil;

    // Page-aware restraint: Journal/Analytics stay calmer; Dashboard/Calendar allow gentle life
    const pageMoveScale =
      ctx.page === 'journal'
        ? 0.25
        : ctx.page === 'analytics' || ctx.page === 'trades'
          ? 0.45
          : ctx.page === 'calendar' || ctx.page === 'checklists'
            ? 0.9
            : 1.0;

    const bucket = weightedPick<'idle' | 'express' | 'move' | 'play' | 'special'>([
      { value: 'idle', weight: base.idle * (ctx.page === 'journal' ? 1.35 : 1) },
      { value: 'express', weight: base.express },
      { value: 'move', weight: canRelocate ? base.move * pageMoveScale : 0 },
      { value: 'play', weight: ctx.reducedMotion ? 0 : base.play * pageMoveScale },
      {
        value: 'special',
        weight: ctx.reducedMotion || onSpecialCooldown ? 0 : base.special * pageMoveScale,
      },
    ]);

    if (bucket === 'idle') {
      const choice = weightedPick<PetBehaviourState>([
        { value: 'IDLE', weight: 40 * this.historyPenalty('IDLE') },
        { value: 'SITTING', weight: 30 * this.historyPenalty('SITTING') },
        { value: 'RESTING', weight: 18 * this.historyPenalty('RESTING') },
        { value: 'SLEEPING', weight: (ctx.page === 'journal' ? 20 : 10) * this.historyPenalty('SLEEPING') },
      ]);
      this.setState(choice);
      if (choice === 'SLEEPING') {
        return { state: choice, mood: 'sleepy', action: 'sleep', durationMs: 11000 };
      }
      if (choice === 'SITTING') {
        return { state: choice, mood: 'happy', action: 'sit', durationMs: 8500 };
      }
      if (choice === 'RESTING') {
        return { state: choice, mood: 'happy', action: 'sit', durationMs: 7500 };
      }
      return { state: 'IDLE', mood: 'happy', action: 'idle', durationMs: 6500 };
    }

    if (bucket === 'express') {
      const choice = weightedPick<PetBehaviourState>([
        { value: 'LOOKING_AROUND', weight: 35 * this.historyPenalty('LOOKING_AROUND') },
        { value: 'BLINKING', weight: 25 * this.historyPenalty('BLINKING') },
        { value: 'STRETCHING', weight: 20 * this.historyPenalty('STRETCHING') },
        { value: 'PERCHING', weight: 20 * this.historyPenalty('PERCHING') },
      ]);
      this.setState(choice);
      if (choice === 'LOOKING_AROUND') {
        return { state: choice, mood: 'curious', action: 'curious', durationMs: 2800 };
      }
      if (choice === 'STRETCHING') {
        return { state: choice, mood: 'encouraging', action: 'wakeup', durationMs: 2200 };
      }
      if (choice === 'PERCHING') {
        return { state: choice, mood: 'proud', action: 'proud', durationMs: 2600 };
      }
      return { state: 'BLINKING', mood: 'happy', action: 'peek', durationMs: 1600 };
    }

    if (bucket === 'move') {
      const stage = ctx.stage || 1;
      const travel = weightedPick<'walk' | 'skip' | 'hop' | 'run' | 'march' | 'creep' | 'shuffle' | 'toddle' | 'teleport'>([
        { value: stage === 1 ? 'toddle' : 'walk', weight: 40 },
        { value: 'skip', weight: stage >= 3 ? 16 : 6 },
        { value: 'march', weight: stage >= 2 ? 10 : 4 },
        { value: 'creep', weight: 8 },
        { value: 'shuffle', weight: ctx.page === 'journal' ? 12 : 5 },
        { value: 'hop', weight: 14 },
        { value: 'teleport', weight: 6 },
        { value: 'run', weight: onSpecialCooldown ? 0 : 8 },
      ]);
      const state: PetBehaviourState =
        travel === 'hop'
          ? 'HOPPING'
          : travel === 'run'
            ? 'RUNNING'
            : travel === 'teleport'
              ? 'TELEPORTING'
              : 'WALKING';
      this.setState(state);
      return {
        state,
        mood:
          travel === 'run' || travel === 'skip'
            ? 'excited'
            : travel === 'march'
              ? 'proud'
              : travel === 'shuffle'
                ? 'sleepy'
                : travel === 'teleport'
                  ? 'mischievous'
                  : 'curious',
        action:
          travel === 'hop'
            ? 'jump'
            : travel === 'teleport'
              ? 'spin'
              : travel,
        durationMs: travel === 'run' ? 1400 : travel === 'hop' ? 1100 : travel === 'teleport' ? 1200 : 2800,
        shouldRelocate: true,
        travelMode: travel,
      };
    }

    if (bucket === 'play') {
      const stage = ctx.stage || 1;
      const routines: { value: ActingAction; weight: number; mood: PetMood; ms: number }[] = [
        { value: 'juggle', weight: stage >= 2 ? 18 : 8, mood: 'excited', ms: 4400 },
        { value: 'petal', weight: 18, mood: 'curious', ms: 4000 },
        { value: 'balance', weight: stage >= 2 ? 14 : 6, mood: 'proud', ms: 4200 },
        { value: 'paint', weight: 12, mood: 'curious', ms: 3600 },
        { value: 'clap', weight: 12, mood: 'happy', ms: 1800 },
        { value: 'wave', weight: 12, mood: 'happy', ms: 1400 },
        { value: 'point', weight: 10, mood: 'curious', ms: 1850 },
        { value: 'grab', weight: 10, mood: 'curious', ms: 2100 },
        { value: 'play', weight: 12, mood: 'excited', ms: 3200 },
        ...(stage >= 3 ? [{ value: 'scarf_tie' as ActingAction, weight: 14, mood: 'happy' as PetMood, ms: 3800 }] : []),
      ];
      const pick = weightedPick(routines.map((r) => ({ value: r, weight: r.weight })));
      this.setState('PLAYING');
      return {
        state: 'PLAYING',
        mood: pick.mood,
        action: pick.value,
        durationMs: pick.ms,
      };
    }

    // Rare delightful mishap or special milestone moment (3% — never repeated twice in a row!)
    const specialChoices: { value: ActingAction; weight: number; mood: PetMood; state: PetBehaviourState; ms: number }[] = [
      { value: 'trip', weight: 40, mood: 'surprised', state: 'INTERACTING', ms: 2600 },
      { value: 'discovery', weight: 30, mood: 'curious', state: 'EXPLORING', ms: 3400 },
      { value: 'mischievous', weight: 30, mood: 'mischievous', state: 'INTERACTING', ms: 2400 },
    ];
    const pickedSpecial = weightedPick(specialChoices.map((s) => ({ value: s, weight: s.weight })));
    this.setState(pickedSpecial.state);
    return {
      state: pickedSpecial.state,
      mood: pickedSpecial.mood,
      action: pickedSpecial.value,
      durationMs: pickedSpecial.ms,
    };
  }
}
