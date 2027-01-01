import { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Check, Edit3, X, Sparkles, Shuffle, Volume2, VolumeX } from 'lucide-react';
import {
  PET_SPECIES,
  PET_STAGES,
  computeStreakFromDates,
  getNextMilestone,
  getPetStageInfo,
  getSpeciesInfo,
  loadPetState,
  recordPetActivity,
  renamePet,
  rerollPetSpecies,
  setPetAutonomousEnabled,
  setPetHomeEnv,
  setPetMotionEnabled,
  setPetSpecies,
  setPetThreeDEnabled,
  todayLocalISO,
  triggerCompanionEvent,
  type CompanionContextEvent,
  type PetMood,
  type PetSpecies,
  type StreakPetState,
} from '../lib/streakPet';
import { StreakPetCharacter } from './StreakPetCharacter';
import { StreakPet3D, type CameraPreset, type Pet3DPose } from './StreakPet3D';
import { SPECIES_SPECS } from '../lib/pet3d/speciesCatalog';
import type { ActingAction } from '../lib/pet3d/animationEngine';
import { HOME_ENVIRONMENTS } from '../lib/pet3d/environmentBuilder';
import {
  loadPetSoundSettings,
  savePetSoundSettings,
  type PetSoundSettings,
} from '../lib/pet3d/petSound';
import {
  loadPetAccessibilityPrefs,
  savePetAccessibilityPrefs,
} from '../lib/pet3d/accessibilitySettings';

interface PetIllustrationProps {
  stage: number;
  species?: PetSpecies;
  size?: number;
  bouncing?: boolean;
}

export function PetIllustration({ stage, species, size = 76, bouncing = false }: PetIllustrationProps) {
  return (
    <StreakPetCharacter
      stage={stage}
      species={species}
      size={size}
      pose={bouncing ? 'bounce' : 'idle'}
      mood={bouncing ? 'excited' : 'happy'}
    />
  );
}

interface StreakPetWidgetProps {
  uid?: string | null;
  entryDates?: string[];
  variant?: 'card' | 'compact';
}

type HomeTab = 'act' | 'feel' | 'events' | 'customize';

export function StreakPetWidget({ uid, entryDates = [], variant = 'card' }: StreakPetWidgetProps) {
  const [pet, setPet] = useState<StreakPetState>(() => loadPetState(uid));
  const [petVisibleOnScreen, setPetVisibleOnScreen] = useState<boolean>(
    () => !loadPetAccessibilityPrefs(uid).hidden
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [homeTab, setHomeTab] = useState<HomeTab>('act');
  const [bouncing, setBouncing] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [orbitYaw, setOrbitYaw] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('threeQuarter');
  const [stageAction, setStageAction] = useState<ActingAction>('idle');
  const [stageMood, setStageMood] = useState<PetMood>('happy');
  const [stageLine, setStageLine] = useState<string | null>(null);
  const [actionSeq, setActionSeq] = useState(0);
  const [sound, setSound] = useState<PetSoundSettings>(() => loadPetSoundSettings());
  const orbitDragRef = useRef<{ px: number; startYaw: number; moved: boolean } | null>(null);

  useEffect(() => {
    setPet(loadPetState(uid));
  }, [uid, entryDates.length]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<StreakPetState>).detail;
      if (detail) setPet(detail);
    };
    const onPrefs = () => setPetVisibleOnScreen(!loadPetAccessibilityPrefs(uid).hidden);
    window.addEventListener('trademind-pet-updated', handler);
    window.addEventListener('trademind-pet-prefs-updated', onPrefs);
    return () => {
      window.removeEventListener('trademind-pet-updated', handler);
      window.removeEventListener('trademind-pet-prefs-updated', onPrefs);
    };
  }, []);

  const speciesInfo = useMemo(() => getSpeciesInfo(pet.species), [pet.species]);
  const spec = SPECIES_SPECS[pet.species] || SPECIES_SPECS.fox;
  const streak = useMemo(() => computeStreakFromDates(entryDates), [entryDates]);
  const { current, next, progressPct } = useMemo(
    () => getPetStageInfo(streak, pet.totalXp, pet.longestStreak, pet.highestStage),
    [streak, pet.totalXp, pet.longestStreak, pet.highestStage]
  );
  const nextMilestone = useMemo(() => getNextMilestone(streak), [streak]);
  const todayTasks = pet.dailyTasks[todayLocalISO()] || {};

  const handleCheerPet = () => {
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 620);
    setPet(recordPetActivity(uid, 'pet', entryDates));
  };

  const triggerStageAction = (act: ActingAction, customMood?: PetMood, line?: string) => {
    if (act === 'sleep') {
      const nextAct: ActingAction = stageAction === 'sleep' ? 'wakeup' : 'sleep';
      setStageAction(nextAct);
      setStageMood(nextAct === 'sleep' ? 'sleepy' : 'happy');
      setStageLine(nextAct === 'sleep' ? `${pet.petName} is curling up for a quiet rest.` : `${pet.petName} wakes up refreshed!`);
      setActionSeq((s) => s + 1);
      return;
    }
    setStageAction(act);
    setStageMood(customMood || 'happy');
    setStageLine(line || null);
    setActionSeq((s) => s + 1);
    if (act === 'celebrate' || act === 'dance') {
      setBouncing(true);
      window.setTimeout(() => setBouncing(false), 1800);
    }
  };

  const triggerDemoEvent = (ev: CompanionContextEvent) => {
    const payload = triggerCompanionEvent(ev);
    setStageAction(payload.action);
    setStageMood(payload.mood);
    setStageLine(payload.message);
    setActionSeq((s) => s + 1);
  };

  const updateSound = (patch: Partial<PetSoundSettings>) => {
    const next = { ...sound, ...patch };
    setSound(next);
    savePetSoundSettings(next);
  };

  const handleSaveName = () => {
    const updated = renamePet(uid, nameInput);
    setPet(updated);
    setEditingName(false);
  };

  const handlePickSpecies = (species: PetSpecies) => {
    const updated = setPetSpecies(uid, species);
    setPet(updated);
    triggerStageAction('wave', 'excited', getSpeciesInfo(species).greeting);
  };

  const handleSurpriseSpecies = () => {
    const updated = rerollPetSpecies(uid);
    setPet(updated);
    triggerStageAction('spin', 'excited', getSpeciesInfo(updated.species).greeting);
  };

  const quests = [
    { key: 'entry', label: 'Write a journal page', xp: 25, done: Boolean(todayTasks.entry) },
    { key: 'checklist', label: 'Tick a checklist item', xp: 10, done: Boolean(todayTasks.checklist) },
    { key: 'sticky', label: 'Stick a thought note', xp: 10, done: Boolean(todayTasks.sticky) },
    { key: 'voice', label: 'Record a voice note', xp: 15, done: Boolean(todayTasks.voice) },
  ];

  const activePose: Pet3DPose =
    stageAction === 'sleep' ||
    stageAction === 'walk' ||
    stageAction === 'run' ||
    stageAction === 'sit' ||
    stageAction === 'dance' ||
    stageAction === 'play'
      ? stageAction
      : bouncing
        ? 'celebrate'
        : 'idle';

  const modal = modalOpen && (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-5">
      <div className="mp-backdrop-enter absolute inset-0 bg-black/60" onClick={() => setModalOpen(false)} />
      <div className="mp-panel-enter relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl mp-surface border mp-border p-5 sm:p-6 space-y-4 mp-shadow">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono mp-green">
              {speciesInfo.label} · {spec.traitLabel}
            </p>
            {editingName ? (
              <div className="flex items-center gap-2 mt-1">
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveName();
                    if (e.key === 'Escape') setEditingName(false);
                  }}
                  autoFocus
                  maxLength={20}
                  placeholder="Enter a name…"
                  className="px-2.5 py-1 text-sm rounded-lg border mp-border mp-surface-2 mp-text w-44"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--mp-green)' }}
                >
                  Save
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNameInput(pet.petName);
                  setEditingName(true);
                }}
                className="group inline-flex items-center gap-1.5 text-xl font-semibold mp-text cursor-pointer"
                title="Rename your companion"
              >
                <span>{pet.petName}</span>
                <Edit3 className="w-3.5 h-3.5 mp-faint group-hover:mp-green" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => updateSound({ enabled: !sound.enabled })}
              className="p-1.5 rounded-lg mp-surface-2 mp-muted hover:mp-green cursor-pointer"
              title={sound.enabled ? 'Mute companion sounds' : 'Enable gentle companion sounds'}
              aria-label={sound.enabled ? 'Mute companion sounds' : 'Enable companion sounds'}
            >
              {sound.enabled ? <Volume2 className="w-4 h-4 mp-green" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
              aria-label="Close companion home"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Full Cozy 3D Companion Home Diorama Stage */}
        <div className="relative rounded-2xl mp-surface-2 px-4 pt-4 pb-3.5 flex flex-col items-center text-center gap-2 overflow-hidden">
          <div aria-hidden="true" className="mp-pet-ambient pointer-events-none absolute inset-0 opacity-75" />

          {/* Camera angle quick selector — clean top-right corner */}
          <div className="relative w-full flex items-center justify-between text-[10px] font-mono mp-faint">
            <span>{HOME_ENVIRONMENTS.find((e) => e.id === pet.homeEnv)?.label || 'Emerald Nook'}</span>
            <div className="inline-flex items-center gap-1">
              {([
                { id: 'threeQuarter', label: '3/4' },
                { id: 'front', label: 'Front' },
                { id: 'side', label: 'Side' },
                { id: 'back', label: 'Back' },
              ] as const).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => {
                    setCameraPreset(cam.id);
                    setOrbitYaw(0);
                  }}
                  className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                    cameraPreset === cam.id ? 'mp-green-border mp-green-bg font-semibold' : 'mp-border-subtle mp-surface hover:mp-text'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          </div>

          <div
            onPointerDown={(e) => {
              orbitDragRef.current = { px: e.clientX, startYaw: orbitYaw, moved: false };
              (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const d = orbitDragRef.current;
              if (!d) return;
              const dx = e.clientX - d.px;
              if (!d.moved && Math.abs(dx) > 4) d.moved = true;
              if (d.moved) setOrbitYaw(d.startYaw + dx * 0.014);
            }}
            onPointerUp={() => {
              const d = orbitDragRef.current;
              orbitDragRef.current = null;
              if (d && !d.moved) {
                triggerStageAction('boop', 'excited');
                setPet(recordPetActivity(uid, 'pet', entryDates));
              }
            }}
            onPointerCancel={() => {
              orbitDragRef.current = null;
            }}
            className="relative cursor-grab active:cursor-grabbing touch-none select-none focus:outline-none"
            title="Drag horizontally to spin · Tap to boop"
          >
            <StreakPet3D
              stage={current.stage}
              species={pet.species}
              size={240}
              pose={activePose}
              mood={stageMood}
              orbitYaw={orbitYaw}
              cameraPreset={cameraPreset}
              actionSeq={actionSeq}
              actionName={stageAction}
              showEnvironment
              homeEnv={pet.homeEnv}
              autonomousEnabled={pet.autonomousEnabled}
              reduceMotion={!pet.motionEnabled}
              use3D={pet.threeDEnabled}
            />
          </div>

          <p className="relative font-hand text-xl mp-green leading-tight">
            &ldquo;{stageLine || pet.lastCheer}&rdquo;
          </p>
          <div className="relative flex flex-wrap items-center justify-center gap-4 text-[11px] font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 mp-green font-semibold">
              <Flame className="w-3.5 h-3.5" />
              {streak}d streak
            </span>
            <span className="mp-muted">Best {Math.max(pet.longestStreak, streak)}d</span>
            <span className="mp-muted">{pet.totalXp} XP</span>
            <span className="mp-faint">Stage {current.stage}: {current.name}</span>
          </div>
        </div>

        {/* Clean Tabbed Showcase & Customization Dock */}
        <div className="space-y-3">
          <div className="flex items-center gap-1 p-1 rounded-xl mp-surface-2">
            {([
              { id: 'act', label: 'Actions' },
              { id: 'feel', label: 'Expressions' },
              { id: 'events', label: 'TradeMind Reactions' },
              { id: 'customize', label: 'Home & Species' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setHomeTab(t.id)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  homeTab === t.id ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {homeTab === 'act' && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {([
                { id: 'idle', label: 'Idle', mood: 'happy' },
                { id: 'wave', label: 'Wave', mood: 'happy' },
                { id: 'walk', label: 'Walk', mood: 'happy' },
                { id: 'run', label: 'Run', mood: 'excited' },
                { id: 'jump', label: 'Jump', mood: 'excited' },
                { id: 'sit', label: 'Sit', mood: 'happy' },
                { id: 'dance', label: 'Dance', mood: 'celebrating' },
                { id: 'play', label: 'Play Ball', mood: 'excited' },
                { id: 'spin', label: 'Spin', mood: 'excited' },
                { id: 'celebrate', label: 'Celebrate', mood: 'celebrating' },
                { id: 'sleep', label: stageAction === 'sleep' ? 'Wake Up' : 'Sleep', mood: 'sleepy' },
                { id: 'boop', label: 'Boop', mood: 'excited' },
              ] as const).map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => triggerStageAction(act.id, act.mood)}
                  className={`px-2 py-2 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer ${
                    stageAction === act.id
                      ? 'mp-green-border mp-green-bg font-semibold'
                      : 'mp-border-subtle mp-surface-2/60 hover:mp-surface-2 mp-text'
                  }`}
                >
                  {act.label}
                </button>
              ))}
            </div>
          )}

          {homeTab === 'feel' && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {([
                { id: 'happy', mood: 'happy', label: 'Happy', note: 'Warm arched smile' },
                { id: 'curious', mood: 'curious', label: 'Curious', note: 'Head tilt & focus' },
                { id: 'pleading', mood: 'pleading', label: 'Pleading', note: '15° tilt, big pupils' },
                { id: 'shy', mood: 'shy', label: 'Shy', note: 'Soft blush & side gaze' },
                { id: 'confused', mood: 'confused', label: 'Confused', note: 'One brow raised' },
                { id: 'surprised', mood: 'surprised', label: 'Surprised', note: 'Startled pop & blink' },
                { id: 'proud', mood: 'proud', label: 'Proud', note: 'Chest up, soft sparkle' },
                { id: 'mischievous', mood: 'mischievous', label: 'Mischievous', note: 'Side-eye & smirk' },
                { id: 'concerned', mood: 'concerned', label: 'Concerned', note: 'Gentle & supportive' },
                { id: 'encouraging', mood: 'encouraging', label: 'Encouraging', note: 'Warm reassuring nod' },
              ] as const).map((expr) => (
                <button
                  key={expr.id}
                  type="button"
                  onClick={() => triggerStageAction(expr.id as ActingAction, expr.mood, `${pet.petName} feels ${expr.label.toLowerCase()}.`)}
                  className={`px-2.5 py-2 rounded-xl text-left border transition-colors cursor-pointer ${
                    stageAction === expr.id ? 'mp-green-border mp-green-bg' : 'mp-border-subtle mp-surface-2/60 hover:mp-surface-2'
                  }`}
                >
                  <p className="text-xs font-semibold mp-text">{expr.label}</p>
                  <p className="text-[10px] mp-faint truncate">{expr.note}</p>
                </button>
              ))}
            </div>
          )}

          {homeTab === 'events' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {([
                { id: 'journal_complete', label: 'Journal Saved', sub: 'Celebrates honesty' },
                { id: 'checklist_complete', label: 'Checklist Done', sub: 'Proud nod' },
                { id: 'weekly_review', label: 'Weekly Review', sub: 'Victory dance' },
                { id: 'no_trade_day', label: 'No-Trade Day', sub: 'Rewards patience' },
                { id: 'losing_day', label: 'Losing Day', sub: 'Calm & supportive' },
                { id: 'rule_break', label: 'Rule Break', sub: 'Gentle, zero shame' },
                { id: 'streak_at_risk', label: 'Streak at Risk', sub: 'Hopeful pleading' },
                { id: 'streak_lost', label: 'Rest & Dream', sub: 'Never shrinks!' },
              ] as const).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => triggerDemoEvent(ev.id)}
                  className="px-3 py-2 rounded-xl text-left border mp-border-subtle mp-surface-2/60 hover:mp-green-border hover:mp-surface-2 cursor-pointer transition-colors"
                >
                  <p className="text-xs font-semibold mp-text">{ev.label}</p>
                  <p className="text-[10px] mp-faint">{ev.sub}</p>
                </button>
              ))}
            </div>
          )}

          {homeTab === 'customize' && (
            <div className="space-y-3">
              {/* Home Environment Picker */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold mp-text">Resting home</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {HOME_ENVIRONMENTS.map((env) => {
                    const selected = pet.homeEnv === env.id;
                    return (
                      <button
                        key={env.id}
                        type="button"
                        onClick={() => setPet(setPetHomeEnv(uid, env.id))}
                        className={`px-2.5 py-2 rounded-xl text-left border cursor-pointer transition-colors ${
                          selected ? 'mp-green-border mp-green-bg' : 'mp-border-subtle mp-surface-2/60 hover:mp-surface-2'
                        }`}
                        title={env.desc}
                      >
                        <p className="text-xs font-semibold mp-text truncate">{env.label}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 24 Species Picker */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold mp-text">Choose companion ({PET_SPECIES.length} species)</p>
                  <button
                    type="button"
                    onClick={handleSurpriseSpecies}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border mp-border mp-surface text-[11px] font-medium mp-text hover:mp-green cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" />
                    <span>Surprise</span>
                  </button>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-44 overflow-y-auto pr-1">
                  {PET_SPECIES.map((sp) => {
                    const selected = sp.id === pet.species;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => handlePickSpecies(sp.id)}
                        className={`rounded-xl p-1 flex flex-col items-center gap-0.5 text-center border cursor-pointer transition-colors ${
                          selected ? 'mp-green-border mp-green-bg' : 'mp-border-subtle mp-surface-2/60 hover:mp-surface-2'
                        }`}
                        title={`${sp.label} — ${sp.vibe}`}
                      >
                        <StreakPetCharacter stage={current.stage} species={sp.id} size={36} reduceMotion />
                        <span className="text-[9.5px] font-medium mp-text truncate w-full">{sp.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Settings & Sound Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <label className="flex items-center justify-between px-3 py-2 rounded-xl mp-surface-2 text-xs cursor-pointer">
                  <span className="mp-text font-medium">3D animated mode</span>
                  <input
                    type="checkbox"
                    checked={pet.threeDEnabled}
                    onChange={(e) => setPet(setPetThreeDEnabled(uid, e.target.checked))}
                    className="accent-emerald-600 w-4 h-4 cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-3 py-2 rounded-xl mp-surface-2 text-xs cursor-pointer">
                  <span className="mp-text font-medium">Autonomous idle life</span>
                  <input
                    type="checkbox"
                    checked={pet.autonomousEnabled}
                    onChange={(e) => setPet(setPetAutonomousEnabled(uid, e.target.checked))}
                    className="accent-emerald-600 w-4 h-4 cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-3 py-2 rounded-xl mp-surface-2 text-xs cursor-pointer">
                  <span className="mp-text font-medium">Change corner perches</span>
                  <input
                    type="checkbox"
                    checked={pet.motionEnabled}
                    onChange={(e) => setPet(setPetMotionEnabled(uid, e.target.checked))}
                    className="accent-emerald-600 w-4 h-4 cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-3 py-2 rounded-xl mp-surface-2 text-xs cursor-pointer">
                  <span className="mp-text font-medium">Gentle sounds</span>
                  <input
                    type="checkbox"
                    checked={sound.enabled}
                    onChange={(e) => updateSound({ enabled: e.target.checked })}
                    className="accent-emerald-600 w-4 h-4 cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-3 py-2 rounded-xl mp-surface-2 text-xs cursor-pointer sm:col-span-2">
                  <span className="mp-text font-medium">Show companion on screen</span>
                  <input
                    type="checkbox"
                    checked={petVisibleOnScreen}
                    onChange={(e) => {
                      const cur = loadPetAccessibilityPrefs(uid);
                      savePetAccessibilityPrefs(uid, { ...cur, hidden: !e.target.checked });
                      setPetVisibleOnScreen(e.target.checked);
                    }}
                    className="accent-emerald-600 w-4 h-4 cursor-pointer"
                  />
                </label>
              </div>
              {sound.enabled && (
                <div className="flex flex-wrap items-center gap-4 px-3 py-2 rounded-xl mp-surface-2 text-xs">
                  <label className="flex items-center gap-2 flex-1 min-w-[140px]">
                    <span className="mp-muted">Volume</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(sound.volume * 100)}
                      onChange={(e) => updateSound({ volume: Number(e.target.value) / 100 })}
                      className="flex-1 accent-emerald-600 cursor-pointer"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer mp-muted">
                    <input
                      type="checkbox"
                      checked={sound.celebrationEnabled}
                      onChange={(e) => updateSound({ celebrationEnabled: e.target.checked })}
                      className="accent-emerald-600 cursor-pointer"
                    />
                    <span>Celebrations</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer mp-muted">
                    <input
                      type="checkbox"
                      checked={sound.ambientEnabled}
                      onChange={(e) => updateSound({ ambientEnabled: e.target.checked })}
                      className="accent-emerald-600 cursor-pointer"
                    />
                    <span>Play &amp; hops</span>
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Companion Personality Traits */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] pt-2 border-t mp-border-subtle">
          <div className="rounded-xl mp-surface-2/70 px-3 py-2">
            <p className="mp-faint text-[10px]">Habit</p>
            <p className="mp-text font-medium leading-snug mt-0.5">{speciesInfo.signatureHabit}</p>
          </div>
          <div className="rounded-xl mp-surface-2/70 px-3 py-2">
            <p className="mp-faint text-[10px]">Favourite item</p>
            <p className="mp-text font-medium leading-snug mt-0.5">{speciesInfo.favouriteItem}</p>
          </div>
          <div className="rounded-xl mp-surface-2/70 px-3 py-2">
            <p className="mp-faint text-[10px]">Silly fear</p>
            <p className="mp-text font-medium leading-snug mt-0.5">{speciesInfo.sillyFear}</p>
          </div>
        </div>

        {/* Healthy Journaling Progress & Permanent Growth Stages */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t mp-border-subtle">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="mp-muted font-medium">
                {next ? `Growing toward ${next.name}` : 'Highest stage reached'}
              </span>
              <span className="font-mono mp-green tabular-nums">{progressPct}%</span>
            </div>
            <div className="h-1.5 rounded-full mp-surface-2 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%`, backgroundColor: 'var(--mp-green)' }}
              />
            </div>
            {nextMilestone && (
              <p className="text-[10px] mp-faint">
                Next gift ({nextMilestone.days}d): <span className="mp-muted">{nextMilestone.rewardLabel}</span>
              </p>
            )}
            <div className="grid grid-cols-2 gap-1 pt-0.5">
              {quests.map((q) => (
                <div
                  key={q.key}
                  className={`flex items-center justify-between px-2 py-1 rounded-lg text-[10.5px] ${
                    q.done ? 'mp-green-bg' : 'mp-surface-2 mp-muted'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 truncate">
                    {q.done ? <Check className="w-3 h-3 shrink-0" /> : <span className="w-2.5 h-2.5 rounded-full border mp-border shrink-0" />}
                    <span className="truncate">{q.label}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] mp-faint">Growth is permanent — missed days only rest your pet</p>
            <div className="grid grid-cols-5 gap-1 text-center">
              {PET_STAGES.map((st) => {
                const unlocked = current.stage >= st.stage;
                return (
                  <div
                    key={st.stage}
                    className={`rounded-lg p-1 ${unlocked ? 'mp-surface-2' : 'opacity-35 grayscale'}`}
                    title={`${st.name} (Day ${st.minStreak || 1} · ${st.unlockNote})`}
                  >
                    <div className="flex justify-center">
                      <StreakPetCharacter stage={st.stage} species={pet.species} size={32} reduceMotion />
                    </div>
                    <p className="text-[9px] font-mono mp-muted mt-0.5">{st.minStreak || 1}d</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (variant === 'compact') {
    return (
      <>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl mp-surface-2/80 hover:mp-surface-2 transition-all cursor-pointer text-left"
          title={`Open ${pet.petName}'s Companion Home — ${streak}-day streak`}
        >
          <div className="shrink-0">
            <StreakPetCharacter
              stage={current.stage}
              species={pet.species}
              size={38}
              pose={bouncing ? 'bounce' : 'idle'}
              reduceMotion={!pet.motionEnabled}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold mp-text truncate">{pet.petName}</span>
              <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-semibold mp-green tabular-nums shrink-0">
                <Flame className="w-3 h-3" />
                {streak}d
              </span>
            </div>
            <div className="h-1 rounded-full bg-black/10 dark:bg-white/10 mt-1 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%`, backgroundColor: 'var(--mp-green)' }}
              />
            </div>
          </div>
        </button>
        {modal}
      </>
    );
  }

  return (
    <>
      <div className="mp-surface border mp-border rounded-2xl px-4 py-3.5 mp-shadow-sm flex items-center gap-3.5 max-w-sm w-full">
        <button
          type="button"
          onClick={handleCheerPet}
          className="shrink-0 cursor-pointer hover:scale-105 transition-transform"
          title={`Tap to cheer ${pet.petName}`}
        >
          <StreakPet3D
            stage={current.stage}
            species={pet.species}
            size={72}
            pose={bouncing ? 'bounce' : 'idle'}
            mood={bouncing ? 'excited' : 'happy'}
            autonomousEnabled={pet.autonomousEnabled}
            reduceMotion={!pet.motionEnabled}
            use3D={pet.threeDEnabled}
          />
        </button>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="text-sm font-semibold mp-text hover:mp-green transition-colors truncate cursor-pointer inline-flex items-center gap-1"
              title="Open Companion Home"
            >
              <span>{pet.petName}</span>
              <span className="text-xs font-normal mp-muted">· {speciesInfo.label}</span>
            </button>
            <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold mp-green tabular-nums shrink-0">
              <Flame className="w-3.5 h-3.5" />
              {streak}d
            </span>
          </div>
          <p className="text-[11px] mp-muted line-clamp-1">{pet.lastCheer}</p>
          <div className="flex items-center gap-2 pt-0.5">
            <div className="flex-1 h-1.5 rounded-full mp-surface-2 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%`, backgroundColor: 'var(--mp-green)' }}
              />
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1 text-[10px] font-mono mp-green hover:underline cursor-pointer shrink-0"
            >
              <Sparkles className="w-3 h-3" />
              <span>{pet.totalXp} XP</span>
            </button>
          </div>
        </div>
      </div>
      {modal}
    </>
  );
}
