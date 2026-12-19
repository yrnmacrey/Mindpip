import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { CheckInPhase } from '../types/mindpip';
import { calculateGrowthIndex } from '../lib/growthIndex';
import { nowTimeHM, todayISO, formatShortDate } from '../lib/format';

const PHASE_LABELS: Record<CheckInPhase, string> = {
  before_trading: 'Before trading',
  before_entry: 'Before entry',
  during_trade: 'During trade',
  after_trade: 'After trade',
};

export function PsychologyView() {
  const { entries, checkIns, growthSnapshots, saveCheckIn, deleteCheckIn, saveGrowthSnapshot } = useApp();

  const [phase, setPhase] = useState<CheckInPhase>('before_trading');
  const [date, setDate] = useState(todayISO());
  const [mood, setMood] = useState('');
  const [emotionLabel, setEmotionLabel] = useState('');
  const [emotionIntensity, setEmotionIntensity] = useState(5);
  const [stress, setStress] = useState(4);
  const [sleepHours, setSleepHours] = useState(7);
  const [confidence, setConfidence] = useState(6);
  const [readiness, setReadiness] = useState(7);
  const [lossAcceptance, setLossAcceptance] = useState(7);
  const [trigger, setTrigger] = useState('');
  const [urge, setUrge] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [reflection, setReflection] = useState('');
  const [saving, setSaving] = useState(false);

  const baselineScore = useMemo(() => {
    const sorted = [...growthSnapshots].sort((a, b) => a.date.localeCompare(b.date));
    return sorted[0]?.compositeScore ?? null;
  }, [growthSnapshots]);

  const growth = useMemo(
    () => calculateGrowthIndex(entries, checkIns, baselineScore),
    [entries, checkIns, baselineScore]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveCheckIn({
        phase,
        date,
        time: nowTimeHM(),
        mood,
        emotionLabel,
        emotionIntensity,
        stress,
        sleepHours,
        confidence,
        readiness,
        lossAcceptance,
        trigger,
        urge,
        actionTaken,
        reflection,
      });
      setMood('');
      setEmotionLabel('');
      setTrigger('');
      setUrge('');
      setActionTaken('');
      setReflection('');
    } finally {
      setSaving(false);
    }
  };

  const handleSnapshot = async () => {
    const dims: Record<string, (typeof growth.dimensions)[number]> = {};
    growth.dimensions.forEach((d) => {
      dims[d.key] = d;
    });
    await saveGrowthSnapshot({
      date: todayISO(),
      methodologyVersion: growth.methodologyVersion,
      compositeScore: growth.compositeScore,
      dimensions: dims,
      evidenceCount: growth.evidenceCount,
      confidenceLabel: growth.confidenceLabel,
    });
  };

  return (
    <div className="h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-10">
        <div className="pb-5 border-b mp-border-subtle space-y-1">
          <h1 className="text-2xl font-semibold">My Psychology &amp; Growth Index</h1>
          <p className="text-sm mp-muted">
            Track emotional readiness, triggers, urges, and execution behaviour independently of P&amp;L.
          </p>
        </div>

        {/* Growth Index Card */}
        <section className="mp-surface border mp-border rounded-2xl p-6 md:p-7 mp-shadow-sm space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b mp-border-subtle pb-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold">Growth Index ({growth.methodologyVersion})</h2>
              <p className="text-xs mp-muted font-mono">
                Formula: 0.20A + 0.25R + 0.25D + 0.15P + 0.15L · Separate from P&amp;L
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-3xl font-mono font-semibold tabular-nums">
                  {growth.compositeScore !== null ? growth.compositeScore : 'Unavailable'}
                </p>
                <p className="text-[11px] mp-faint font-mono">
                  {growth.compositeScore !== null
                    ? `${growth.confidenceLabel} confidence${growth.baselineDelta !== null ? ` · ${growth.baselineDelta >= 0 ? '+' : ''}${growth.baselineDelta} vs baseline` : ''}`
                    : 'Insufficient evidence'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSnapshot}
                className="px-3.5 py-2 text-xs font-medium rounded-full mp-surface-2 hover:opacity-85 cursor-pointer whitespace-nowrap"
              >
                Save snapshot
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {growth.dimensions.map((d) => (
              <div key={d.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-medium">
                    {d.label} <span className="font-mono mp-faint">({Math.round(d.weight * 100)}%)</span>
                  </span>
                  <span className="font-mono tabular-nums">
                    {d.available && d.score !== null ? `${d.score}/100` : 'Unavailable'}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full mp-surface-2 overflow-hidden">
                  {d.available && d.score !== null && (
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${d.score}%`, backgroundColor: 'var(--mp-green)' }}
                    />
                  )}
                </div>
                <p className="text-[11px] mp-faint">{d.note}</p>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t mp-border-subtle flex flex-wrap items-center justify-between gap-2 text-[11px] mp-faint">
            <span>Consistency: {growth.consistencyLabel}</span>
            <span>Evidence records: {growth.evidenceCount} · Volume alone never inflates scores</span>
          </div>
        </section>

        {/* Check-in form + Recent log */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleSubmit} className="lg:col-span-7 mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
            <h2 className="text-sm font-semibold">Log psychology check-in</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1.5">
                <span className="mp-muted">Phase</span>
                <select
                  value={phase}
                  onChange={(e) => setPhase(e.target.value as CheckInPhase)}
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                >
                  {(Object.keys(PHASE_LABELS) as CheckInPhase[]).map((p) => (
                    <option key={p} value={p}>{PHASE_LABELS[p]}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="mp-muted">Date</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1.5">
                <span className="mp-muted">Primary emotion</span>
                <input
                  value={emotionLabel}
                  onChange={(e) => setEmotionLabel(e.target.value)}
                  placeholder="Calm, anxious, eager, frustrated…"
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                />
              </label>
              <label className="space-y-1.5">
                <span className="mp-muted">Mood summary</span>
                <input
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  placeholder="Focused / distracted / fatigued"
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs pt-1">
              <label className="space-y-1">
                <span className="mp-muted">Intensity ({emotionIntensity}/10)</span>
                <input type="range" min={1} max={10} value={emotionIntensity} onChange={(e) => setEmotionIntensity(Number(e.target.value))} className="w-full accent-emerald-600" />
              </label>
              <label className="space-y-1">
                <span className="mp-muted">Stress ({stress}/10)</span>
                <input type="range" min={1} max={10} value={stress} onChange={(e) => setStress(Number(e.target.value))} className="w-full accent-emerald-600" />
              </label>
              <label className="space-y-1">
                <span className="mp-muted">Confidence ({confidence}/10)</span>
                <input type="range" min={1} max={10} value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} className="w-full accent-emerald-600" />
              </label>
              <label className="space-y-1">
                <span className="mp-muted">Readiness ({readiness}/10)</span>
                <input type="range" min={1} max={10} value={readiness} onChange={(e) => setReadiness(Number(e.target.value))} className="w-full accent-emerald-600" />
              </label>
              <label className="space-y-1">
                <span className="mp-muted">Accept loss ({lossAcceptance}/10)</span>
                <input type="range" min={1} max={10} value={lossAcceptance} onChange={(e) => setLossAcceptance(Number(e.target.value))} className="w-full accent-emerald-600" />
              </label>
              <label className="space-y-1.5">
                <span className="mp-muted">Sleep (hrs)</span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={16}
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-xl border border-transparent mp-surface-2 font-mono mp-text"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1.5">
                <span className="mp-muted">Trigger</span>
                <input
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  placeholder="Missed breakout, prior stop-out…"
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                />
              </label>
              <label className="space-y-1.5">
                <span className="mp-muted">Urge</span>
                <input
                  value={urge}
                  onChange={(e) => setUrge(e.target.value)}
                  placeholder="Chase price, double lot size…"
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs">
              <span className="mp-muted">Action taken</span>
              <input
                value={actionTaken}
                onChange={(e) => setActionTaken(e.target.value)}
                placeholder="Paused 10 mins, skipped trade, followed checklist…"
                className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="mp-muted">Reflection</span>
              <textarea
                rows={3}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text"
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2.5 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
            >
              {saving ? 'Saving…' : 'Save check-in'}
            </button>
          </form>

          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-sm font-semibold">Recent check-ins ({checkIns.length})</h2>
            {checkIns.length === 0 ? (
              <div className="mp-surface border mp-border rounded-2xl p-6 text-xs mp-faint mp-shadow-sm">
                No psychology check-ins recorded yet. Log at least two check-ins to unlock Awareness and Regulation scores in your Growth Index.
              </div>
            ) : (
              <div className="mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow-sm divide-y mp-border-subtle max-h-[560px] overflow-y-auto">
                {checkIns.map((c) => (
                  <div key={c.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">
                        {PHASE_LABELS[c.phase]} · {c.emotionLabel || c.mood || 'Check-in'}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteCheckIn(c.id)}
                        className="mp-faint hover:mp-red cursor-pointer"
                        aria-label="Delete check-in"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] font-mono mp-faint">
                      {formatShortDate(c.date)} · Intensity {c.emotionIntensity}/10
                      {typeof c.lossAcceptance === 'number' ? ` · Loss accept ${c.lossAcceptance}/10` : ''}
                    </p>
                    {c.trigger && <p className="text-xs mp-muted">Trigger: {c.trigger}</p>}
                    {c.actionTaken && <p className="text-xs mp-text">Action: {c.actionTaken}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
