import { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Check, Edit3, X, Sparkles, Shuffle, ChevronDown, ChevronUp } from 'lucide-react';
import {
  PET_SPECIES,
  PET_STAGES,
  computeStreakFromDates,
  getPetStageInfo,
  getSpeciesInfo,
  loadPetState,
  recordPetActivity,
  renamePet,
  rerollPetSpecies,
  setPetMotionEnabled,
  setPetSpecies,
  setPetThreeDEnabled,
  todayLocalISO,
  type PetSpecies,
  type StreakPetState,
} from '../lib/streakPet';
import { StreakPetCharacter } from './StreakPetCharacter';
import { StreakPet3D } from './StreakPet3D';
import { SPECIES_SPECS } from '../lib/pet3d/speciesCatalog';
import type { ActingAction } from '../lib/pet3d/animationEngine';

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

export function StreakPetWidget({ uid, entryDates = [], variant = 'card' }: StreakPetWidgetProps) {
  const [pet, setPet] = useState<StreakPetState>(() => loadPetState(uid));
  const [modalOpen, setModalOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [bouncing, setBouncing] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [orbitYaw, setOrbitYaw] = useState(0);
  const [stageAction, setStageAction] = useState<ActingAction>('idle');
  const [actionSeq, setActionSeq] = useState(0);
  const orbitDragRef = useRef<{ px: number; startYaw: number; moved: boolean } | null>(null);

  useEffect(() => {
    const next = loadPetState(uid);
    setPet(next);
  }, [uid, entryDates.length]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<StreakPetState>).detail;
      if (detail) setPet(detail);
    };
    window.addEventListener('trademind-pet-updated', handler);
    return () => window.removeEventListener('trademind-pet-updated', handler);
  }, []);

  const speciesInfo = useMemo(() => getSpeciesInfo(pet.species), [pet.species]);
  const streak = useMemo(() => computeStreakFromDates(entryDates), [entryDates]);
  const { current, next, progressPct } = useMemo(
    () => getPetStageInfo(streak, pet.totalXp),
    [streak, pet.totalXp]
  );
  const todayTasks = pet.dailyTasks[todayLocalISO()] || {};

  const handleCheerPet = () => {
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 580);
    setPet(recordPetActivity(uid, 'pet', entryDates));
  };

  const triggerStageAction = (act: ActingAction) => {
    if (act === 'sleep') {
      const nextAct: ActingAction = stageAction === 'sleep' ? 'idle' : 'sleep';
      setStageAction(nextAct);
      setActionSeq((s) => s + 1);
      return;
    }
    setStageAction(act);
    setActionSeq((s) => s + 1);
    if (act === 'celebrate') {
      setBouncing(true);
      window.setTimeout(() => setBouncing(false), 1800);
    }
  };

  const handleSaveName = () => {
    const updated = renamePet(uid, nameInput);
    setPet(updated);
    setEditingName(false);
  };

  const handlePickSpecies = (species: PetSpecies) => {
    const updated = setPetSpecies(uid, species);
    setPet(updated);
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 580);
  };

  const handleSurpriseSpecies = () => {
    const updated = rerollPetSpecies(uid);
    setPet(updated);
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 580);
  };

  const quests = [
    { key: 'entry', label: 'Write a journal page', xp: 25, done: Boolean(todayTasks.entry) },
    { key: 'checklist', label: 'Tick a checklist item', xp: 10, done: Boolean(todayTasks.checklist) },
    { key: 'sticky', label: 'Stick a thought note', xp: 10, done: Boolean(todayTasks.sticky) },
    { key: 'voice', label: 'Record a voice note', xp: 15, done: Boolean(todayTasks.voice) },
  ];

  const modal = modalOpen && (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="mp-backdrop-enter absolute inset-0 bg-black/55" onClick={() => setModalOpen(false)} />
      <div className="mp-panel-enter relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl mp-surface border mp-border p-6 space-y-5 mp-shadow">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono mp-green">{speciesInfo.label} · {speciesInfo.vibe}</p>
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
                  className="px-2.5 py-1 text-sm rounded-lg border mp-border mp-surface-2 mp-text w-40"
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
                title="Name your streak companion"
              >
                <span>{pet.petName}</span>
                <Edit3 className="w-3.5 h-3.5 mp-faint group-hover:mp-green" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
            aria-label="Close pet panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive 3D Companion Showcase Stage (drag horizontally to turn, tap to boop) */}
        <div className="relative rounded-2xl mp-surface-2 px-4 pt-4 pb-5 flex flex-col items-center text-center gap-2.5 overflow-hidden">
          <div aria-hidden="true" className="mp-pet-ambient pointer-events-none absolute inset-0 opacity-75" />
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
              if (d.moved) {
                setOrbitYaw(d.startYaw + dx * 0.014);
              }
            }}
            onPointerUp={() => {
              const d = orbitDragRef.current;
              orbitDragRef.current = null;
              if (d && !d.moved) {
                triggerStageAction('boop');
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
              size={200}
              pose={stageAction === 'sleep' ? 'sleep' : bouncing ? 'celebrate' : 'idle'}
              mood={stageAction === 'sleep' ? 'sleepy' : stageAction === 'curious' ? 'curious' : bouncing ? 'excited' : 'happy'}
              orbitYaw={orbitYaw}
              actionSeq={actionSeq}
              actionName={stageAction}
              showCushion
              reduceMotion={!pet.motionEnabled}
              use3D={pet.threeDEnabled}
            />
          </div>

          {/* Unified minimal action strip right below character */}
          <div className="relative flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
            {([
              { id: 'wave', label: 'Wave' },
              { id: 'jump', label: 'Jump' },
              { id: 'spin', label: 'Spin' },
              { id: 'celebrate', label: 'Cheer' },
              { id: 'curious', label: 'Curious' },
              { id: 'sleep', label: 'Nap' },
            ] as const).map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => triggerStageAction(act.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                  stageAction === act.id && act.id === 'sleep'
                    ? 'mp-green-border mp-green-bg'
                    : 'mp-border-subtle mp-surface hover:mp-green'
                }`}
              >
                {act.label}
              </button>
            ))}
          </div>

          <p className="relative text-[10px] font-mono mp-faint">
            Drag to turn · Tap to boop · {SPECIES_SPECS[pet.species]?.traitLabel || speciesInfo.vibe}
          </p>
          <p className="relative font-hand text-xl mp-green leading-tight">&ldquo;{pet.lastCheer}&rdquo;</p>
          <p className="relative text-xs mp-muted">
            Stage {current.stage}: <span className="font-medium mp-text">{current.name}</span> · {current.tagline}
          </p>
          <div className="relative flex items-center gap-4 text-xs font-mono pt-0.5 tabular-nums">
            <span className="inline-flex items-center gap-1 mp-green font-semibold">
              <Flame className="w-3.5 h-3.5" />
              {streak}d streak
            </span>
            <span className="mp-muted">Best {Math.max(pet.longestStreak, streak)}d</span>
            <span className="mp-muted">{pet.totalXp} XP</span>
          </div>
        </div>

        {/* Switch Animal Controls (24 wild species!) */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="flex-1 flex items-center justify-between px-3 py-2 rounded-xl mp-surface-2 text-xs font-medium mp-text hover:opacity-90 cursor-pointer"
            >
              <span>Switch animal ({PET_SPECIES.length} species)</span>
              {pickerOpen ? <ChevronUp className="w-3.5 h-3.5 mp-muted" /> : <ChevronDown className="w-3.5 h-3.5 mp-muted" />}
            </button>
            <button
              type="button"
              onClick={handleSurpriseSpecies}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border mp-border mp-surface text-xs font-medium mp-text hover:mp-green cursor-pointer whitespace-nowrap"
              title="Pick a random animal companion"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Surprise</span>
            </button>
          </div>

          {pickerOpen && (
            <div className="grid grid-cols-4 gap-2 pt-1 max-h-60 overflow-y-auto pr-1">
              {PET_SPECIES.map((sp) => {
                const selected = sp.id === pet.species;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => handlePickSpecies(sp.id)}
                    className={`rounded-xl p-1.5 flex flex-col items-center gap-0.5 text-center border cursor-pointer transition-colors ${
                      selected
                        ? 'mp-green-border mp-green-bg'
                        : 'mp-border-subtle mp-surface-2/60 hover:mp-surface-2'
                    }`}
                    title={`${sp.label} — ${sp.vibe}`}
                  >
                    <StreakPetCharacter stage={current.stage} species={sp.id} size={42} reduceMotion />
                    <span className="text-[10px] font-medium mp-text truncate w-full">{sp.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Progress to Next Stage */}
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="mp-muted font-medium">
              {next ? `Growing toward ${next.name}` : 'Highest stage reached'}
            </span>
            <span className="font-mono mp-green tabular-nums">{progressPct}%</span>
          </div>
          <div className="h-2 rounded-full mp-surface-2 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%`, backgroundColor: 'var(--mp-green)' }}
            />
          </div>
          {next && (
            <p className="text-[11px] mp-faint">
              Reach a {next.minStreak}-day journaling streak or {next.minXp} XP to evolve.
            </p>
          )}
        </div>

        {/* Appearance & 3D Mode Toggles */}
        <div className="space-y-2">
          <label className="flex items-center justify-between px-3 py-2.5 rounded-xl mp-surface-2 text-xs cursor-pointer">
            <span className="mp-text font-medium">3D animated companion mode</span>
            <input
              type="checkbox"
              checked={pet.threeDEnabled}
              onChange={(e) => setPet(setPetThreeDEnabled(uid, e.target.checked))}
              className="accent-emerald-600 w-4 h-4 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between px-3 py-2.5 rounded-xl mp-surface-2 text-xs cursor-pointer">
            <span className="mp-text font-medium">Let {pet.petName} appear in different spots</span>
            <input
              type="checkbox"
              checked={pet.motionEnabled}
              onChange={(e) => setPet(setPetMotionEnabled(uid, e.target.checked))}
              className="accent-emerald-600 w-4 h-4 cursor-pointer"
            />
          </label>
        </div>

        {/* Daily Care Habits */}
        <div className="space-y-2">
          <p className="text-xs font-semibold mp-text">Today&apos;s journaling habits</p>
          <div className="space-y-1.5">
            {quests.map((q) => (
              <div
                key={q.key}
                className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs ${
                  q.done ? 'mp-green-bg' : 'mp-surface-2 mp-muted'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {q.done ? <Check className="w-3.5 h-3.5 shrink-0" /> : <span className="w-3.5 h-3.5 rounded-full border mp-border" />}
                  <span className={q.done ? 'font-medium' : ''}>{q.label}</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums">+{q.xp} XP</span>
              </div>
            ))}
          </div>
        </div>

        {/* Evolution Lineup */}
        <div className="pt-2 border-t mp-border-subtle">
          <p className="text-[11px] mp-faint mb-2">Growth stages</p>
          <div className="grid grid-cols-5 gap-1.5 text-center">
            {PET_STAGES.map((st) => {
              const unlocked = current.stage >= st.stage;
              return (
                <div
                  key={st.stage}
                  className={`rounded-xl p-1.5 ${unlocked ? 'mp-surface-2' : 'opacity-35 grayscale'}`}
                  title={`${st.name} (Day ${st.minStreak} or ${st.minXp} XP)`}
                >
                  <div className="flex justify-center">
                    <StreakPetCharacter stage={st.stage} species={pet.species} size={36} reduceMotion />
                  </div>
                  <p className="text-[9px] font-mono mp-muted mt-0.5 truncate">{st.minStreak}d</p>
                </div>
              );
            })}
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
          title={`View or switch ${pet.petName} the ${speciesInfo.label} — ${streak}-day streak`}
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
              title="Open companion card, rename, or switch animal"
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
