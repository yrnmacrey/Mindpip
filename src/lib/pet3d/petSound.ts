// Original procedural Web Audio API sound synthesizer — zero external files, opt-in & gentle!

export interface PetSoundSettings {
  enabled: boolean;
  celebrationEnabled: boolean;
  ambientEnabled: boolean;
  volume: number; // 0..1
}

const SOUND_KEY = 'trademind_pet_sound_v1';

export function loadPetSoundSettings(): PetSoundSettings {
  const fallback: PetSoundSettings = {
    enabled: false, // quiet by default so users are never surprised in a trading session
    celebrationEnabled: true,
    ambientEnabled: true,
    volume: 0.25,
  };
  try {
    const raw = localStorage.getItem(SOUND_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<PetSoundSettings>;
    return {
      enabled: Boolean(p.enabled),
      celebrationEnabled: typeof p.celebrationEnabled === 'boolean' ? p.celebrationEnabled : true,
      ambientEnabled: typeof p.ambientEnabled === 'boolean' ? p.ambientEnabled : true,
      volume: typeof p.volume === 'number' ? Math.max(0, Math.min(1, p.volume)) : 0.25,
    };
  } catch {
    return fallback;
  }
}

export function savePetSoundSettings(next: PetSoundSettings): void {
  try {
    localStorage.setItem(SOUND_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

let audioCtx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type PetSoundCue = 'chirp' | 'boop' | 'jump' | 'hop' | 'teleport' | 'celebrate' | 'gentle' | 'yawn' | 'wave' | 'play';

export function playPetSound(cue: PetSoundCue): void {
  const settings = loadPetSoundSettings();
  if (!settings.enabled || settings.volume <= 0.01) return;
  if ((cue === 'celebrate') && !settings.celebrationEnabled) return;
  if ((cue === 'yawn' || cue === 'play' || cue === 'jump' || cue === 'hop' || cue === 'teleport') && !settings.ambientEnabled) return;

  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const vol = settings.volume * 0.16; // soft & gentle ceiling

  const tone = (
    type: OscillatorType,
    f0: number,
    f1: number,
    startOffset: number,
    dur: number,
    gainScale = 1
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now + startOffset);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + startOffset + dur);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(vol * gainScale, now + startOffset + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + dur + 0.02);
  };

  if (cue === 'boop') {
    tone('sine', 420, 680, 0, 0.11, 0.9);
  } else if (cue === 'chirp' || cue === 'wave') {
    tone('sine', 520, 740, 0, 0.09, 0.75);
    tone('sine', 660, 880, 0.09, 0.11, 0.65);
  } else if (cue === 'jump' || cue === 'hop') {
    tone('triangle', 230, 520, 0, 0.13, 0.65);
  } else if (cue === 'teleport') {
    tone('sine', 392, 784, 0, 0.12, 0.55);
    tone('triangle', 587, 1046, 0.11, 0.16, 0.45);
  } else if (cue === 'play') {
    tone('sine', 380, 560, 0, 0.08, 0.7);
    tone('sine', 510, 320, 0.1, 0.1, 0.55);
  } else if (cue === 'yawn') {
    tone('sine', 340, 190, 0, 0.38, 0.55);
  } else if (cue === 'gentle') {
    tone('sine', 392, 440, 0, 0.18, 0.5);
    tone('sine', 440, 523, 0.16, 0.22, 0.45);
  } else if (cue === 'celebrate') {
    // Warm pentatonic sparkle arpeggio
    tone('triangle', 523.25, 523.25, 0, 0.14, 0.75);
    tone('triangle', 659.25, 659.25, 0.09, 0.14, 0.75);
    tone('triangle', 783.99, 783.99, 0.18, 0.18, 0.75);
    tone('sine', 1046.5, 1046.5, 0.27, 0.34, 0.8);
  }
}
