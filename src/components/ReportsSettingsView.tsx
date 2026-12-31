import { useRef, useState } from 'react';
import { Download, Upload, Sun, Moon } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { AccountType } from '../types/mindpip';
import { downloadTextFile, entriesToCsv, formatMoney, netRealised, todayISO } from '../lib/format';

export function ReportsView() {
  const { entries, checkIns, exportFullBackup, importFullBackup, preferences } = useApp();
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const currency = preferences?.currency || 'USD';

  const handleExportMarkdown = () => {
    const liveTrades = entries.filter((e) => e.entryType === 'trade' && e.accountType === 'Live');
    const demoTrades = entries.filter((e) => e.entryType === 'trade' && e.accountType === 'Demo');
    const backtestTrades = entries.filter((e) => e.entryType === 'trade' && e.accountType === 'Backtest');
    const liveNet = liveTrades.filter((t) => !['Open', 'No Trade', 'N/A'].includes(t.outcome || '')).reduce((s, t) => s + netRealised(t), 0);
    const demoNet = demoTrades.filter((t) => !['Open', 'No Trade', 'N/A'].includes(t.outcome || '')).reduce((s, t) => s + netRealised(t), 0);
    const backtestNet = backtestTrades.filter((t) => !['Open', 'No Trade', 'N/A'].includes(t.outcome || '')).reduce((s, t) => s + netRealised(t), 0);
    const md = [
      `# TradeMind Report — ${todayISO()}`,
      `> The trader is the edge.`,
      ``,
      `## Account Separation Summary`,
      `- Live trades: ${liveTrades.length} | Realised net: ${formatMoney(liveNet, currency)}`,
      `- Demo trades: ${demoTrades.length} | Realised net: ${formatMoney(demoNet, currency)}`,
      `- Backtest trades: ${backtestTrades.length} | Simulated net: ${formatMoney(backtestNet, currency)}`,
      `- Psychology check-ins logged: ${checkIns.length}`,
      ``,
      `## Journal Entries (${entries.length})`,
      ...entries.slice(0, 50).map(
        (e) =>
          `### ${e.date} — ${e.title} [${e.accountType}]\n- Type: ${e.entryType} | Instrument: ${e.instrument || '—'} | Outcome: ${e.outcome || '—'} | Rule adherence: ${e.ruleAdherence || 'Unrated'}\n${e.reflection ? `\n${e.reflection}\n` : ''}`
      ),
    ].join('\n');
    downloadTextFile(`trademind-report-${todayISO()}.md`, md, 'text/markdown;charset=utf-8');
  };

  const handleExportJson = () => {
    const backup = exportFullBackup();
    downloadTextFile(`trademind-backup-${todayISO()}.json`, JSON.stringify(backup, null, 2), 'application/json');
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    setRestoreMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const count = await importFullBackup(parsed);
      setRestoreMsg(`Restored ${count} record(s) into your workspace safely.`);
    } catch (err) {
      setRestoreMsg(err instanceof Error ? err.message : 'Restore failed.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="pb-5 border-b mp-border-subtle space-y-1">
          <h1 className="text-2xl font-semibold">My Reports &amp; Backups</h1>
          <p className="text-xs mp-muted">Export your journal records, CSV trade logs, or a complete JSON backup so your data is never lost.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => downloadTextFile(`trademind-trades-${todayISO()}.csv`, entriesToCsv(entries), 'text/csv;charset=utf-8')}
            className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm text-left space-y-2 hover:mp-surface-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 mp-muted" />
            <p className="text-sm font-semibold">Export CSV</p>
            <p className="text-xs mp-faint">Spreadsheet-ready trade and process metrics.</p>
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm text-left space-y-2 hover:mp-surface-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 mp-muted" />
            <p className="text-sm font-semibold">Export Markdown summary</p>
            <p className="text-xs mp-faint">Separated Live/Demo totals and journal reflections.</p>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm text-left space-y-2 hover:mp-surface-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 mp-green" />
            <p className="text-sm font-semibold">Full JSON backup</p>
            <p className="text-xs mp-faint">Every notebook, entry, checklist, check-in, and plan.</p>
          </button>
        </div>

        <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-3">
          <h2 className="text-sm font-semibold">Restore from backup</h2>
          <p className="text-xs mp-muted">Import a previously exported TradeMind JSON backup to merge records safely back into your account.</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-xl mp-surface-2 hover:opacity-85 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Choose backup JSON</span>
            </button>
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => handleImport(e.target.files?.[0])} />
          </div>
          {restoreMsg && <p className="text-xs mp-green">{restoreMsg}</p>}
        </div>
      </div>
    </div>
  );
}

export function SettingsView() {
  const { theme, setTheme, preferences, savePreferences, user } = useApp();
  const [defaultAcct, setDefaultAcct] = useState<AccountType>(preferences?.defaultAccountType || 'Demo');
  const [currency, setCurrency] = useState(preferences?.currency || 'USD');
  const [timezone, setTimezone] = useState(preferences?.timezone || 'Africa/Nairobi');
  const [aiConsent, setAiConsent] = useState(Boolean(preferences?.aiReviewConsentDefault));
  const [audioConsent, setAudioConsent] = useState(Boolean(preferences?.aiAudioConsentDefault));
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async () => {
    await savePreferences({
      defaultAccountType: defaultAcct,
      currency,
      timezone,
      aiReviewConsentDefault: aiConsent,
      aiAudioConsentDefault: audioConsent,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="pb-5 border-b mp-border-subtle space-y-1">
          <h1 className="text-2xl font-semibold">Settings</h1>
          <p className="text-xs mp-muted">Appearance, account classification defaults, and privacy controls.</p>
        </div>

        <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
          <h2 className="text-sm font-semibold">Theme</h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-xl border transition-all cursor-pointer ${
                theme === 'dark' ? 'border-[var(--mp-green)] mp-green-bg mp-shadow-sm' : 'border-transparent mp-surface-2 mp-muted'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark (charcoal)</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-xl border transition-all cursor-pointer ${
                theme === 'light' ? 'border-[var(--mp-green)] mp-green-bg mp-shadow-sm' : 'border-transparent mp-surface-2 mp-muted'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light (paper)</span>
            </button>
          </div>
        </section>

        <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4 text-xs">
          <h2 className="text-sm font-semibold">Workspace defaults</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1.5">
              <span className="mp-muted">Default account type</span>
              <select value={defaultAcct} onChange={(e) => setDefaultAcct(e.target.value as AccountType)} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text">
                <option value="Live">Live</option>
                <option value="Demo">Demo</option>
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">Display currency</span>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text">
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="KES">KES</option>
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">Timezone</span>
              <input value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text" />
            </label>
          </div>

          <div className="pt-3 border-t mp-border-subtle space-y-2.5">
            <p className="font-semibold mp-text">AI &amp; Privacy defaults</p>
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} className="mt-0.5 accent-emerald-600" />
              <span className="mp-muted">Pre-check consent for single-entry and multi-entry AI Coach reviews (you can still opt out per review).</span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input type="checkbox" checked={audioConsent} onChange={(e) => setAudioConsent(e.target.checked)} className="mt-0.5 accent-emerald-600" />
              <span className="mp-muted">Pre-check consent for AI voice note transcription and including transcripts in coach reviews.</span>
            </label>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button type="button" onClick={handleSave} className="px-4 py-2 font-semibold rounded-xl mp-shadow-sm cursor-pointer" style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}>
              Save settings
            </button>
            {savedNotice && <span className="mp-green">Saved</span>}
          </div>
        </section>

        <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-1.5 text-xs">
          <h2 className="text-sm font-semibold">Account</h2>
          <p className="mp-muted">Signed in as <span className="font-mono mp-text">{user?.email}</span></p>
          <p className="mp-faint">Weekly routine schedule: Sunday 09:00 EAT prep · Saturday 03:00 EAT evaluation.</p>
        </section>
      </div>
    </div>
  );
}
