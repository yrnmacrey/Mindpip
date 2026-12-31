import { useMemo, useState } from 'react';
import { MessageSquare, Trash2, CheckCircle2, AlertTriangle, RefreshCw, ShieldCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { AccountFilter } from '../types/mindpip';
import { formatShortDate } from '../lib/format';

export function AiCoachView() {
  const { entries, checkIns, weeklyPlans, aiReviews, preferences, saveAiReview, deleteAiReview } = useApp();
  const [scope, setScope] = useState<AccountFilter>('Live');
  const [consentGranted, setConsentGranted] = useState<boolean>(Boolean(preferences?.aiReviewConsentDefault));
  const [includeTranscripts, setIncludeTranscripts] = useState<boolean>(Boolean(preferences?.aiAudioConsentDefault));
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scopedEntries = useMemo(() => {
    return entries.filter((e) => (scope === 'Combined' ? e.accountType !== 'Backtest' : e.accountType === scope));
  }, [entries, scope]);

  const patternAudits = useMemo(
    () => aiReviews.filter((r) => r.scope === 'pattern_audit' || r.scope === 'multi_entry'),
    [aiReviews]
  );

  const handleRunAudit = async () => {
    setError(null);
    if (!consentGranted) {
      setError('Please check the consent box before sending your journal records to the AI Coach.');
      return;
    }
    if (scopedEntries.length === 0 && checkIns.length === 0) {
      setError(`Log at least one ${scope === 'Combined' ? '' : `${scope} `}journal entry or psychology check-in first.`);
      return;
    }

    setRunning(true);
    try {
      const compactEntries = scopedEntries.slice(0, 40).map((e) => ({
        date: e.date,
        title: e.title,
        entryType: e.entryType,
        accountType: e.accountType,
        instrument: e.instrument,
        direction: e.direction,
        outcome: e.outcome,
        realisedPnL: e.realisedPnL,
        riskPercent: e.riskPercent,
        achievedR: e.achievedR,
        executionQuality: e.executionQuality,
        ruleAdherence: e.ruleAdherence,
        confidence: e.confidence,
        beforeTrade: e.beforeTrade,
        duringTrade: e.duringTrade,
        afterTrade: e.afterTrade,
        reflection: e.reflection?.slice(0, 1200),
        transcripts: includeTranscripts
          ? (e.voiceNotesMeta || []).map((v) => v.transcript).filter(Boolean).slice(0, 3)
          : [],
      }));

      const compactCheckIns = checkIns.slice(0, 40).map((c) => ({
        date: c.date,
        phase: c.phase,
        emotionLabel: c.emotionLabel,
        emotionIntensity: c.emotionIntensity,
        stress: c.stress,
        readiness: c.readiness,
        lossAcceptance: c.lossAcceptance,
        trigger: c.trigger,
        urge: c.urge,
        reflection: c.reflection?.slice(0, 500),
      }));

      const compactPlans = weeklyPlans.slice(0, 8).map((p) => ({
        weekLabel: p.weekLabel,
        originalSundayPlan: p.originalSundayPlan,
        saturdayEvaluation: p.saturdayEvaluation,
      }));

      const res = await fetch('/api/ai/audit-patterns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consentGranted: true,
          accountScope: scope,
          entries: compactEntries,
          checkIns: compactCheckIns,
          weeklyPlans: compactPlans,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI Coach pattern audit failed.');
      }

      await saveAiReview({
        scope: 'pattern_audit',
        consentGranted: true,
        includeTranscript: includeTranscripts,
        processVerdict: data.processVerdict,
        summary: data.summary,
        strengths: data.strengths || [],
        challenges: data.challenges || [],
        patternsDetected: data.patternsDetected || [],
        correctiveExercises: data.correctiveExercises || [],
        evidenceRefs: data.evidenceRefs || [],
        model: data.model || 'gemini-helium',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete AI pattern audit.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto mp-chart-bg px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b mp-border-subtle">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">AI Coach</h1>
            <p className="text-sm mp-muted">
              Consent-gated behavioral audits grounded strictly in your logged trades, emotions, and rules.
            </p>
          </div>
          <div className="inline-flex items-center p-1 rounded-full mp-surface-2 text-xs">
            {(['Live', 'Demo', 'Combined'] as AccountFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setScope(f)}
                className={`px-3 py-1 rounded-full font-medium cursor-pointer whitespace-nowrap transition-all ${
                  scope === f ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Audit Runner */}
        <section className="mp-surface border mp-border rounded-2xl p-6 md:p-7 mp-shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium mp-green">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Pattern Audit · {scope}</span>
              </div>
              <h2 className="text-base font-semibold">Run a multi-entry discipline &amp; psychology audit</h2>
              <p className="text-xs mp-muted leading-relaxed">
                Separates financial outcome from execution quality, highlights profitable rule-breaks vs. disciplined losses, and proposes actionable drills for your next session.
              </p>
            </div>
            <div className="text-right text-xs mp-faint tabular-nums">
              <p>{scopedEntries.length} {scope === 'Combined' ? '' : `${scope} `}books</p>
              <p>{checkIns.length} check-ins</p>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t mp-border-subtle text-xs">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => setConsentGranted(e.target.checked)}
                className="mt-0.5 accent-emerald-600"
              />
              <span className="mp-text leading-relaxed">
                I explicitly consent to sending my selected journal notes, execution metrics, and psychology check-ins for a private process review. Your original journal remains untouched.
              </span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeTranscripts}
                onChange={(e) => setIncludeTranscripts(e.target.checked)}
                className="mt-0.5 accent-emerald-600"
              />
              <span className="mp-muted">Include saved voice note transcripts when available.</span>
            </label>
          </div>

          {error && <div className="p-3.5 text-xs rounded-xl mp-red-bg">{error}</div>}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="inline-flex items-center gap-1.5 text-[11px] mp-faint">
              <ShieldCheck className="w-3.5 h-3.5 mp-green" />
              <span>Stateless analysis — never trains external models or alters your journal entries.</span>
            </p>
            <button
              type="button"
              disabled={running || !consentGranted}
              onClick={handleRunAudit}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full mp-shadow-sm cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
              <span>{running ? 'Auditing records…' : `Run ${scope} pattern audit`}</span>
            </button>
          </div>
        </section>

        {/* Saved Audits */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Saved pattern audits ({patternAudits.length})</h2>
          </div>

          {patternAudits.length === 0 ? (
            <div className="mp-surface border mp-border rounded-2xl p-9 text-center space-y-2 mp-shadow-sm">
              <p className="text-sm mp-muted">No pattern audits saved yet.</p>
              <p className="text-xs mp-faint">Grant consent above and run your first audit to surface repeating habits.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {patternAudits.map((rev) => (
                <article key={rev.id} className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b mp-border-subtle">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-sm font-semibold mp-green">{rev.processVerdict || 'Pattern Audit'}</span>
                        <span className="text-[11px] mp-faint">{rev.model}</span>
                      </div>
                      <p className="text-[11px] mp-faint">
                        {typeof rev.createdAt === 'string' ? formatShortDate(rev.createdAt.slice(0, 10)) : 'Saved review'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAiReview(rev.id)}
                      className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-surface-2 cursor-pointer"
                      aria-label="Delete audit"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-sm leading-relaxed mp-text">{rev.summary}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {rev.strengths && rev.strengths.length > 0 && (
                      <div className="p-4 rounded-xl mp-surface-2 space-y-2">
                        <p className="inline-flex items-center gap-1.5 font-semibold mp-green">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Strengths observed</span>
                        </p>
                        <ul className="space-y-1.5 list-disc pl-4 mp-text leading-relaxed">
                          {rev.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {rev.challenges && rev.challenges.length > 0 && (
                      <div className="p-4 rounded-xl mp-surface-2 space-y-2">
                        <p className="inline-flex items-center gap-1.5 font-semibold mp-red">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Process leaks &amp; challenges</span>
                        </p>
                        <ul className="space-y-1.5 list-disc pl-4 mp-text leading-relaxed">
                          {rev.challenges.map((c, i) => (
                            <li key={i}>{c}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {rev.patternsDetected && rev.patternsDetected.length > 0 && (
                    <div className="space-y-1.5 text-xs">
                      <p className="font-semibold mp-muted">Patterns detected</p>
                      <ul className="space-y-1 list-disc pl-4 mp-text leading-relaxed">
                        {rev.patternsDetected.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {rev.correctiveExercises && rev.correctiveExercises.length > 0 && (
                    <div className="space-y-1.5 text-xs">
                      <p className="font-semibold mp-muted">Next-session drills</p>
                      <ul className="space-y-1 list-disc pl-4 mp-text leading-relaxed">
                        {rev.correctiveExercises.map((ex, i) => (
                          <li key={i}>{ex}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {rev.evidenceRefs && rev.evidenceRefs.length > 0 && (
                    <div className="pt-3 border-t mp-border-subtle text-[11px] mp-faint">
                      <span className="font-semibold">Evidence referenced: </span>
                      <span>{rev.evidenceRefs.join(' · ')}</span>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
