import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export function AiCoachView() {
  const { entries, checkIns, aiReviews, saveAiReview, deleteAiReview, preferences } = useApp();
  const [question, setQuestion] = useState('');
  const [consent, setConsent] = useState(Boolean(preferences?.aiReviewConsentDefault));
  const [includeTranscript, setIncludeTranscript] = useState(Boolean(preferences?.aiAudioConsentDefault));
  const [accountScope, setAccountScope] = useState<'All' | 'Live' | 'Demo'>('All');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAudit = async () => {
    if (!consent) {
      setError('Confirm explicit consent before submitting journal records for AI review.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const scopedEntries = entries
        .filter((e) => (accountScope === 'All' ? true : e.accountType === accountScope))
        .slice(0, 15);
      const res = await fetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consentGranted: true,
          scope: 'pattern_audit',
          includeTranscript,
          promptQuestion: question.trim() || undefined,
          entries: scopedEntries,
          checkIns: checkIns.slice(0, 20),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'AI Coach request failed.');
        return;
      }
      await saveAiReview({
        scope: 'pattern_audit',
        consentGranted: true,
        includeTranscript,
        processVerdict: data.processVerdict,
        summary: data.summary,
        strengths: data.strengths || [],
        challenges: data.challenges || [],
        patternsDetected: data.patternsDetected || [],
        correctiveExercises: data.correctiveExercises || [],
        evidenceRefs: data.evidenceRefs || [],
        model: data.model || 'gemini-helium',
      });
      setQuestion('');
    } catch {
      setError('Network error while contacting the AI Coach.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="pb-5 border-b mp-border-subtle space-y-1">
          <h1 className="text-2xl font-semibold">AI Coach</h1>
          <p className="text-sm mp-muted">
            Evidence-led accountability grounded strictly in your recorded entries. Original journal text and audio remain separate and untouched.
          </p>
        </div>

        <div className="mp-surface border mp-border rounded-2xl p-6 md:p-7 mp-shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Run multi-entry pattern audit</h2>
            <select
              value={accountScope}
              onChange={(e) => setAccountScope(e.target.value as 'All' | 'Live' | 'Demo')}
              className="text-xs px-3 py-1.5 rounded-xl border border-transparent mp-surface-2 mp-text"
            >
              <option value="All">Live &amp; Demo records</option>
              <option value="Live">Live only</option>
              <option value="Demo">Demo only</option>
            </select>
          </div>

          <textarea
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Optional focus question (e.g. Where am I skipping mandatory confirmations? Am I exiting winners early after a loss?)"
            className="w-full px-4 py-3 text-sm rounded-2xl border border-transparent mp-surface-2 mp-text"
          />

          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="accent-emerald-600" />
              <span>I consent to sending my recent journal records and check-ins to the AI Coach.</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none mp-muted">
              <input type="checkbox" checked={includeTranscript} onChange={(e) => setIncludeTranscript(e.target.checked)} className="accent-emerald-600" />
              <span>Include voice-note transcripts</span>
            </label>
          </div>

          {error && <div className="p-3.5 rounded-xl mp-red-bg text-xs">{error}</div>}

          <button
            type="button"
            disabled={busy}
            onClick={handleAudit}
            className="px-4 py-2.5 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
          >
            {busy ? 'Auditing recorded evidence…' : 'Generate coaching audit'}
          </button>
        </div>

        <div className="space-y-4">
          <h2 className="text-sm font-semibold">Saved coaching records ({aiReviews.length})</h2>
          {aiReviews.length === 0 ? (
            <p className="text-xs mp-faint">
              No coaching reviews yet. Log a few trades or check-ins, then run an audit above.
            </p>
          ) : (
            aiReviews.map((rev) => (
              <article key={rev.id} className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-3 border-b mp-border-subtle pb-3">
                  <div>
                    <p className="text-base font-semibold">{rev.processVerdict || 'Coaching Review'}</p>
                    <p className="text-[11px] font-mono mp-faint">
                      {rev.scope === 'pattern_audit' ? 'Multi-entry audit' : 'Single entry'} · {rev.model}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteAiReview(rev.id)}
                    className="p-1 mp-faint hover:mp-red cursor-pointer"
                    aria-label="Delete coaching record"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-sm leading-relaxed">{rev.summary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  {(rev.strengths || []).length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold mp-green">Process strengths</p>
                      <ul className="list-disc pl-5 space-y-1 text-xs mp-muted">
                        {rev.strengths!.map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  )}
                  {(rev.challenges || []).length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold mp-red">Accountability challenges</p>
                      <ul className="list-disc pl-5 space-y-1 text-xs mp-muted">
                        {rev.challenges!.map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  )}
                </div>

                {(rev.patternsDetected || []).length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold">Evidenced patterns</p>
                    <p className="text-xs mp-muted">{rev.patternsDetected!.join(' · ')}</p>
                  </div>
                )}

                {(rev.correctiveExercises || []).length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t mp-border-subtle">
                    <p className="text-xs font-semibold">Corrective exercises</p>
                    <ul className="list-disc pl-5 space-y-1 text-xs mp-muted">
                      {rev.correctiveExercises!.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                )}

                {(rev.evidenceRefs || []).length > 0 && (
                  <p className="text-[11px] font-mono mp-faint">
                    Cited: {rev.evidenceRefs!.join(' · ')}
                  </p>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
