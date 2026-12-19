import { useState } from 'react';
import { Trash2, Lock } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { AccountType, TradeSession, WeeklyPlan } from '../types/mindpip';
import { getWeekStartMonday, todayISO, formatShortDate } from '../lib/format';
import { makeId } from '../lib/firebase';

export function SessionsView() {
  const { sessions, entries, saveSession, deleteSession, preferences } = useApp();
  const [name, setName] = useState('');
  const [marketSession, setMarketSession] = useState<TradeSession['marketSession']>('London');
  const [date, setDate] = useState(todayISO());
  const [accountType, setAccountType] = useState<AccountType>(preferences?.defaultAccountType || 'Demo');
  const [prepNotes, setPrepNotes] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await saveSession({
      name: name.trim(),
      marketSession,
      date,
      accountType,
      prepNotes,
      status: 'Planned',
    });
    setName('');
    setPrepNotes('');
  };

  return (
    <div className="h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="pb-5 border-b mp-border-subtle space-y-1">
          <h1 className="text-2xl font-semibold">Trade Sessions</h1>
          <p className="text-xs mp-muted">Group preparation notes, linked trades, and post-session reviews.</p>
        </div>

        <form onSubmit={handleAdd} className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Session label (e.g. London Open)" className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text sm:col-span-2" />
            <select value={marketSession} onChange={(e) => setMarketSession(e.target.value as TradeSession['marketSession'])} className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text">
              <option value="Asian">Asian</option>
              <option value="London">London</option>
              <option value="London-NY Overlap">London-NY Overlap</option>
              <option value="New York">New York</option>
              <option value="Custom">Custom</option>
            </select>
            <select value={accountType} onChange={(e) => setAccountType(e.target.value as AccountType)} className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text">
              <option value="Live">Live</option>
              <option value="Demo">Demo</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text" />
            <input value={prepNotes} onChange={(e) => setPrepNotes(e.target.value)} placeholder="Preparation notes / focus…" className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text sm:col-span-2" />
            <button type="submit" className="px-3.5 py-2 rounded-xl font-semibold mp-shadow-sm cursor-pointer" style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}>
              Create session
            </button>
          </div>
        </form>

        <div className="space-y-3">
          {sessions.length === 0 ? (
            <p className="text-xs mp-faint">No trading sessions created yet.</p>
          ) : (
            sessions.map((s) => {
              const linked = entries.filter((e) => e.sessionId === s.id);
              return (
                <div key={s.id} className="mp-surface border mp-border rounded-2xl p-5 mp-shadow-sm space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{s.name}</p>
                      <p className="text-[11px] font-mono mp-faint">
                        {formatShortDate(s.date)} · {s.marketSession} · {s.accountType.toUpperCase()} · {linked.length} linked trade(s)
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={s.status}
                        onChange={(e) => saveSession({ ...s, status: e.target.value as TradeSession['status'] })}
                        className="text-xs px-2.5 py-1.5 rounded-xl border border-transparent mp-surface-2 mp-text"
                      >
                        <option value="Planned">Planned</option>
                        <option value="Active">Active</option>
                        <option value="Closed">Closed</option>
                      </select>
                      <button type="button" onClick={() => deleteSession(s.id)} className="p-1 mp-faint hover:mp-red cursor-pointer" aria-label="Delete session">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {s.prepNotes && <p className="text-xs mp-muted leading-relaxed">{s.prepNotes}</p>}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function WeeklyPrepView() {
  const { weeklyPlans, saveWeeklyPlan } = useApp();
  const weekStart = getWeekStartMonday();
  const currentPlan = weeklyPlans.find((w) => w.weekStart === weekStart) ?? null;

  const [instruments, setInstruments] = useState(currentPlan?.originalSundayPlan.instruments || '');
  const [reasons, setReasons] = useState(currentPlan?.originalSundayPlan.reasons || '');
  const [bias, setBias] = useState(currentPlan?.originalSundayPlan.bias || '');
  const [aoi, setAoi] = useState(currentPlan?.originalSundayPlan.areasOfInterest || '');
  const [confirmation, setConfirmation] = useState(currentPlan?.originalSundayPlan.awaitedConfirmation || '');
  const [invalidation, setInvalidation] = useState(currentPlan?.originalSundayPlan.invalidation || '');
  const [confidence, setConfidence] = useState(currentPlan?.originalSundayPlan.confidence || 7);

  const [midNote, setMidNote] = useState('');
  const [satBehaviour, setSatBehaviour] = useState(currentPlan?.saturdayEvaluation?.actualBehaviour || '');
  const [satReasoning, setSatReasoning] = useState(currentPlan?.saturdayEvaluation?.reasoningQuality || '');
  const [satFocus, setSatFocus] = useState(currentPlan?.saturdayEvaluation?.nextWeekFocus || '');

  const saveSunday = async (lock: boolean) => {
    const plan: WeeklyPlan['originalSundayPlan'] = currentPlan?.isSundayLocked
      ? currentPlan.originalSundayPlan
      : {
          instruments,
          reasons,
          bias,
          areasOfInterest: aoi,
          awaitedConfirmation: confirmation,
          invalidation,
          confidence,
          savedAt: new Date().toISOString(),
        };
    await saveWeeklyPlan({
      id: currentPlan?.id,
      weekStart,
      weekLabel: `Week of ${formatShortDate(weekStart)}`,
      originalSundayPlan: plan,
      midWeekUpdates: currentPlan?.midWeekUpdates || [],
      saturdayEvaluation: currentPlan?.saturdayEvaluation || {},
      isSundayLocked: currentPlan?.isSundayLocked || lock,
    });
  };

  const addMidWeek = async () => {
    if (!currentPlan || !midNote.trim()) return;
    await saveWeeklyPlan({
      ...currentPlan,
      midWeekUpdates: [
        ...(currentPlan.midWeekUpdates || []),
        { id: makeId('mw'), timestamp: new Date().toISOString(), note: midNote.trim() },
      ],
    });
    setMidNote('');
  };

  const saveSaturday = async () => {
    if (!currentPlan) return;
    await saveWeeklyPlan({
      ...currentPlan,
      saturdayEvaluation: {
        actualBehaviour: satBehaviour,
        reasoningQuality: satReasoning,
        nextWeekFocus: satFocus,
        evaluatedAt: new Date().toISOString(),
      },
    });
  };

  const locked = Boolean(currentPlan?.isSundayLocked);

  return (
    <div className="h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="pb-5 border-b mp-border-subtle space-y-1">
          <h1 className="text-2xl font-semibold">Weekly Preparation &amp; Review</h1>
          <p className="text-xs mp-muted">
            Routine cadence (Africa/Nairobi, EAT UTC+3): Sunday prep at 09:00 · Saturday evaluation at 03:00. Automated email delivery requires an external mailer service; plans persist permanently here.
          </p>
        </div>

        <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Sunday preparation — Week of {formatShortDate(weekStart)}</h2>
              <p className="text-[11px] mp-faint">Once locked, the original Sunday analysis cannot be overwritten.</p>
            </div>
            {locked && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono mp-green">
                <Lock className="w-3 h-3" /> Original locked
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1.5">
              <span className="mp-muted">Planned instruments</span>
              <input disabled={locked} value={locked ? currentPlan?.originalSundayPlan.instruments || '' : instruments} onChange={(e) => setInstruments(e.target.value)} placeholder="XAUUSD, EURUSD" className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text disabled:opacity-70" />
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">Directional bias</span>
              <input disabled={locked} value={locked ? currentPlan?.originalSundayPlan.bias || '' : bias} onChange={(e) => setBias(e.target.value)} placeholder="Bullish above weekly pivot" className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text disabled:opacity-70" />
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">Areas of interest</span>
              <input disabled={locked} value={locked ? currentPlan?.originalSundayPlan.areasOfInterest || '' : aoi} onChange={(e) => setAoi(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text disabled:opacity-70" />
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">Confidence (1–10)</span>
              <input disabled={locked} type="number" min={1} max={10} value={locked ? currentPlan?.originalSundayPlan.confidence || 7 : confidence} onChange={(e) => setConfidence(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text disabled:opacity-70" />
            </label>
          </div>

          <label className="block space-y-1.5 text-xs">
            <span className="mp-muted">Why these pairs &amp; narrative</span>
            <textarea disabled={locked} rows={2} value={locked ? currentPlan?.originalSundayPlan.reasons || '' : reasons} onChange={(e) => setReasons(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text disabled:opacity-70" />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1.5">
              <span className="mp-muted">Awaited confirmation</span>
              <input disabled={locked} value={locked ? currentPlan?.originalSundayPlan.awaitedConfirmation || '' : confirmation} onChange={(e) => setConfirmation(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text disabled:opacity-70" />
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">Invalidation condition</span>
              <input disabled={locked} value={locked ? currentPlan?.originalSundayPlan.invalidation || '' : invalidation} onChange={(e) => setInvalidation(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text disabled:opacity-70" />
            </label>
          </div>

          {!locked && (
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => saveSunday(false)} className="px-4 py-2 text-xs font-medium rounded-xl mp-surface-2 hover:opacity-85 cursor-pointer">
                Save draft
              </button>
              <button type="button" onClick={() => saveSunday(true)} className="px-4 py-2 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer" style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}>
                Lock Sunday snapshot
              </button>
            </div>
          )}
        </section>

        {currentPlan && (
          <>
            <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
              <h2 className="text-sm font-semibold">Mid-week updates (appended without overwriting Sunday)</h2>
              <div className="flex gap-2">
                <input value={midNote} onChange={(e) => setMidNote(e.target.value)} placeholder="Add market shift or updated thesis…" className="flex-1 px-3 py-2 text-xs rounded-xl border border-transparent mp-surface-2 mp-text" />
                <button type="button" onClick={addMidWeek} className="px-4 py-2 text-xs font-medium rounded-full mp-surface-2 hover:opacity-85 cursor-pointer">
                  Append
                </button>
              </div>
              <div className="space-y-2">
                {(currentPlan.midWeekUpdates || []).map((u) => (
                  <div key={u.id} className="text-xs py-2 border-t mp-border-subtle">
                    <span className="font-mono mp-faint mr-2">{new Date(u.timestamp).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                    <span>{u.note}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
              <h2 className="text-sm font-semibold">Saturday evaluation (compare expected vs actual reasoning quality)</h2>
              <label className="block space-y-1.5 text-xs">
                <span className="mp-muted">Actual market behaviour vs Sunday plan</span>
                <textarea rows={2} value={satBehaviour} onChange={(e) => setSatBehaviour(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text" />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="mp-muted">Quality of reasoning (separate from directional accuracy)</span>
                <textarea rows={2} value={satReasoning} onChange={(e) => setSatReasoning(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text" />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="mp-muted">Single focus for next week</span>
                <input value={satFocus} onChange={(e) => setSatFocus(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
              </label>
              <button type="button" onClick={saveSaturday} className="px-4 py-2 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer" style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}>
                Save Saturday evaluation
              </button>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export function GuardrailsView() {
  const { preferences, savePreferences, entries } = useApp();
  const [maxRisk, setMaxRisk] = useState(preferences?.maxRiskPerTradePct ?? 1);
  const [maxDailyLoss, setMaxDailyLoss] = useState(preferences?.maxDailyLossPct ?? 2);
  const [maxConsecLoss, setMaxConsecLoss] = useState(preferences?.maxConsecutiveLosses ?? 2);
  const [maxTradesDay, setMaxTradesDay] = useState(preferences?.maxTradesPerDay ?? 3);

  const today = todayISO();
  const todayTrades = entries.filter((e) => e.entryType === 'trade' && e.date === today);
  const overRiskTrades = entries.filter(
    (e) => e.entryType === 'trade' && typeof e.riskPercent === 'number' && e.riskPercent > maxRisk
  );

  return (
    <div className="h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="pb-5 border-b mp-border-subtle space-y-1">
          <h1 className="text-2xl font-semibold">Risk Guardrails</h1>
          <p className="text-xs mp-muted">Configurable risk boundaries checked against your logged entries.</p>
        </div>

        <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1.5">
              <span className="mp-muted">Max risk per trade (%)</span>
              <input type="number" step="0.1" value={maxRisk} onChange={(e) => setMaxRisk(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text" />
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">Max daily loss (%)</span>
              <input type="number" step="0.5" value={maxDailyLoss} onChange={(e) => setMaxDailyLoss(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text" />
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">Max consecutive losses</span>
              <input type="number" value={maxConsecLoss} onChange={(e) => setMaxConsecLoss(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text" />
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">Max trades per day</span>
              <input type="number" value={maxTradesDay} onChange={(e) => setMaxTradesDay(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text" />
            </label>
          </div>
          <button
            type="button"
            onClick={() =>
              savePreferences({
                maxRiskPerTradePct: maxRisk,
                maxDailyLossPct: maxDailyLoss,
                maxConsecutiveLosses: maxConsecLoss,
                maxTradesPerDay: maxTradesDay,
              })
            }
            className="px-4 py-2 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer"
            style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
          >
            Save guardrails
          </button>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold">Guardrail check</h2>
          <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-2 text-xs">
            <p>
              Trades logged today: <strong className="font-mono">{todayTrades.length} / {maxTradesDay}</strong>{' '}
              {todayTrades.length > maxTradesDay && <span className="mp-red">(Limit exceeded)</span>}
            </p>
            <p>
              Historical trades exceeding {maxRisk}% risk:{' '}
              <strong className={`font-mono ${overRiskTrades.length > 0 ? 'mp-red' : 'mp-green'}`}>
                {overRiskTrades.length}
              </strong>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StrategiesView() {
  const { strategies, entries, saveStrategy, deleteStrategy } = useApp();
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [entryCriteria, setEntryCriteria] = useState('');
  const [invalidationRules, setInvalidationRules] = useState('');
  const [riskRules, setRiskRules] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !summary.trim()) return;
    await saveStrategy({ name: name.trim(), summary: summary.trim(), entryCriteria, invalidationRules, riskRules });
    setName('');
    setSummary('');
    setEntryCriteria('');
    setInvalidationRules('');
    setRiskRules('');
  };

  return (
    <div className="h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="pb-5 border-b mp-border-subtle space-y-1">
          <h1 className="text-2xl font-semibold">My Strategies &amp; Knowledge Library</h1>
          <p className="text-xs mp-muted">Document your playbook rules, invalidations, and linked trade history.</p>
        </div>

        <form onSubmit={handleSave} className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-3 text-xs">
          <h2 className="text-sm font-semibold">Add strategy playbook</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Strategy name" className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
            <input required value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="One-line edge summary" className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
          </div>
          <textarea rows={2} value={entryCriteria} onChange={(e) => setEntryCriteria(e.target.value)} placeholder="Entry criteria & confirmations" className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input value={invalidationRules} onChange={(e) => setInvalidationRules(e.target.value)} placeholder="Invalidation rules" className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
            <input value={riskRules} onChange={(e) => setRiskRules(e.target.value)} placeholder="Risk rules" className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
          </div>
          <button type="submit" className="px-4 py-2 font-semibold rounded-xl mp-shadow-sm cursor-pointer" style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}>
            Save strategy
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {strategies.map((s) => {
            const count = entries.filter((e) => e.strategyName === s.name).length;
            return (
              <div key={s.id} className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">{s.name}</h3>
                    <p className="text-[11px] font-mono mp-faint">{count} linked entry(s)</p>
                  </div>
                  <button type="button" onClick={() => deleteStrategy(s.id)} className="p-1.5 rounded-lg hover:mp-surface-2 mp-faint hover:mp-red cursor-pointer" aria-label="Delete strategy">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs mp-muted leading-relaxed">{s.summary}</p>
                {s.entryCriteria && <p className="text-xs mp-text whitespace-pre-wrap pt-2 border-t mp-border-subtle">{s.entryCriteria}</p>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
