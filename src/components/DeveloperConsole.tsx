import { useEffect, useRef, useState } from 'react';
import { Shield, Power, Download, Upload, Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { ChangelogItem, SystemMode } from '../types/mindpip';
import { downloadTextFile, todayISO } from '../lib/format';

export function DeveloperConsole() {
  const {
    isDeveloper,
    user,
    systemStatus,
    changelog,
    systemLogs,
    notebooks,
    sections,
    entries,
    checklists,
    checkIns,
    aiReviews,
    weeklyPlans,
    sessions,
    strategies,
    auditLogs,
    updateSystemStatus,
    addChangelogItem,
    deleteChangelogItem,
    exportFullBackup,
    importFullBackup,
    dbConnected,
  } = useApp();

  const [mode, setMode] = useState<SystemMode>(systemStatus.mode);
  const [maintTitle, setMaintTitle] = useState(systemStatus.maintenanceTitle);
  const [maintMsg, setMaintMsg] = useState(systemStatus.maintenanceMessage);
  const [estReturn, setEstReturn] = useState(systemStatus.estimatedReturn || '');
  const [announcement, setAnnouncement] = useState(systemStatus.announcement || '');
  const [announcementActive, setAnnouncementActive] = useState(Boolean(systemStatus.announcementActive));
  const [currentVersion, setCurrentVersion] = useState(systemStatus.currentVersion);
  const [allowNewSignups, setAllowNewSignups] = useState(systemStatus.allowNewSignups);
  const [savingStatus, setSavingStatus] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [relVersion, setRelVersion] = useState('');
  const [relTitle, setRelTitle] = useState('');
  const [relType, setRelType] = useState<ChangelogItem['releaseType']>('feature');
  const [relNotes, setRelNotes] = useState('');

  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMode(systemStatus.mode);
    setMaintTitle(systemStatus.maintenanceTitle);
    setMaintMsg(systemStatus.maintenanceMessage);
    setEstReturn(systemStatus.estimatedReturn || '');
    setAnnouncement(systemStatus.announcement || '');
    setAnnouncementActive(Boolean(systemStatus.announcementActive));
    setCurrentVersion(systemStatus.currentVersion);
    setAllowNewSignups(systemStatus.allowNewSignups);
  }, [systemStatus]);

  if (!isDeveloper) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="max-w-md w-full mp-surface border mp-border rounded-2xl p-9 mp-shadow text-center space-y-2">
          <Shield className="w-6 h-6 mp-red mx-auto" />
          <h1 className="text-base font-semibold">Developer access restricted</h1>
          <p className="text-xs mp-muted">Only verified administrators can access maintenance controls and system logs.</p>
        </div>
      </div>
    );
  }

  const handleApplyStatus = async (overrideMode?: SystemMode) => {
    const nextMode = overrideMode || mode;
    setSavingStatus(true);
    setFeedback(null);
    try {
      await updateSystemStatus(
        {
          mode: nextMode,
          maintenanceTitle: maintTitle.trim() || 'TradeMind is temporarily offline for updates',
          maintenanceMessage: maintMsg.trim(),
          estimatedReturn: estReturn.trim(),
          announcement: announcement.trim(),
          announcementActive,
          currentVersion: currentVersion.trim() || '1.0.0',
          allowNewSignups,
        },
        `Set platform mode to "${nextMode}" (version ${currentVersion}). Announcement active: ${announcementActive}.`
      );
      setMode(nextMode);
      setFeedback(`Platform status updated to ${nextMode.toUpperCase()}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleAddRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!relVersion.trim() || !relTitle.trim()) return;
    await addChangelogItem({
      version: relVersion.trim(),
      title: relTitle.trim(),
      notes: relNotes.trim(),
      releaseType: relType,
    });
    setRelVersion('');
    setRelTitle('');
    setRelNotes('');
  };

  const handleRestore = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const count = await importFullBackup(parsed);
      setFeedback(`Restored ${count} record(s) from backup successfully.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Restore failed.');
    }
    if (restoreInputRef.current) restoreInputRef.current.value = '';
  };

  return (
    <div className="h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b mp-border-subtle">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">Developer Console</h1>
            <p className="text-xs mp-muted">
              Verified owner: <span className="font-mono mp-text">{user?.email}</span> · Database:{' '}
              <span className={dbConnected ? 'mp-green font-mono' : 'mp-red font-mono'}>
                {dbConnected ? 'Connected' : 'Offline'}
              </span>
            </p>
          </div>
          <span
            className={`text-xs font-mono font-semibold px-3.5 py-1.5 rounded-full ${
              systemStatus.mode === 'live'
                ? 'mp-green-bg'
                : systemStatus.mode === 'maintenance'
                  ? 'mp-red-bg'
                  : 'mp-surface-2'
            }`}
          >
            Platform mode: {systemStatus.mode.toUpperCase()}
          </span>
        </div>

        {feedback && (
          <div className="px-4 py-3 rounded-xl mp-surface-2 text-xs font-mono">{feedback}</div>
        )}

        {/* Instant Site Control: Live / Maintenance (take down) / Read-Only */}
        <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold">Site availability &amp; maintenance mode</h2>
              <p className="text-xs mp-muted max-w-xl leading-relaxed">
                Switch to <strong>Maintenance</strong> to immediately take the website offline for updates. Regular visitors see the maintenance notice below while you retain full developer access.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingStatus}
                onClick={() => handleApplyStatus('live')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full mp-surface-2 cursor-pointer transition-opacity hover:opacity-85"
                style={systemStatus.mode === 'live' ? { backgroundColor: 'var(--mp-green)', color: '#fff' } : undefined}
              >
                <Power className="w-3.5 h-3.5" />
                <span>Go Live</span>
              </button>
              <button
                type="button"
                disabled={savingStatus}
                onClick={() => handleApplyStatus('readonly')}
                className="px-3.5 py-2 text-xs font-semibold rounded-full mp-surface-2 cursor-pointer hover:opacity-85"
              >
                Read-Only Updates
              </button>
              <button
                type="button"
                disabled={savingStatus}
                onClick={() => handleApplyStatus('maintenance')}
                className="px-3.5 py-2 text-xs font-semibold rounded-full mp-surface-2 cursor-pointer hover:opacity-85"
                style={systemStatus.mode === 'maintenance' ? { backgroundColor: 'var(--mp-red)', color: '#fff' } : { color: 'var(--mp-red)' }}
              >
                Take Down (Maintenance)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-3 border-t mp-border-subtle">
            <label className="space-y-1.5">
              <span className="mp-muted">Maintenance headline</span>
              <input value={maintTitle} onChange={(e) => setMaintTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">Estimated return time</span>
              <input value={estReturn} onChange={(e) => setEstReturn(e.target.value)} placeholder="e.g. Today 18:00 EAT" className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text" />
            </label>
          </div>
          <label className="block space-y-1.5 text-xs">
            <span className="mp-muted">Maintenance message shown to users</span>
            <textarea rows={2} value={maintMsg} onChange={(e) => setMaintMsg(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text" />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-3 border-t mp-border-subtle">
            <label className="space-y-1.5 sm:col-span-2">
              <span className="mp-muted">Global announcement banner</span>
              <input value={announcement} onChange={(e) => setAnnouncement(e.target.value)} placeholder="e.g. Scheduled update window Saturday 03:00 EAT" className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
            </label>
            <label className="space-y-1.5">
              <span className="mp-muted">App version</span>
              <input value={currentVersion} onChange={(e) => setCurrentVersion(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text" />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={announcementActive} onChange={(e) => setAnnouncementActive(e.target.checked)} className="accent-emerald-600" />
              <span>Display global announcement banner</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={allowNewSignups} onChange={(e) => setAllowNewSignups(e.target.checked)} className="accent-emerald-600" />
              <span>Allow new account sign-ups</span>
            </label>
          </div>

          <button
            type="button"
            disabled={savingStatus}
            onClick={() => handleApplyStatus()}
            className="px-4 py-2.5 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
          >
            {savingStatus ? 'Publishing…' : 'Save & publish settings'}
          </button>
        </section>

        {/* Data Safety & Snapshot Inspector */}
        <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Data safety &amp; full backup vault</h2>
              <p className="text-xs mp-muted">Always export a snapshot before major schema updates.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadTextFile(`trademind-admin-backup-${todayISO()}.json`, JSON.stringify(exportFullBackup(), null, 2), 'application/json')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full mp-surface-2 hover:opacity-85 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export snapshot</span>
              </button>
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full mp-surface-2 hover:opacity-85 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Restore JSON</span>
              </button>
              <input ref={restoreInputRef} type="file" accept="application/json" className="hidden" onChange={(e) => handleRestore(e.target.files?.[0])} />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs font-mono pt-2 border-t mp-border-subtle">
            <div><span className="mp-faint block">Notebooks</span><strong>{notebooks.length}</strong></div>
            <div><span className="mp-faint block">Sections</span><strong>{sections.length}</strong></div>
            <div><span className="mp-faint block">Entries</span><strong>{entries.length}</strong></div>
            <div><span className="mp-faint block">Checklists</span><strong>{checklists.length}</strong></div>
            <div><span className="mp-faint block">Check-ins</span><strong>{checkIns.length}</strong></div>
            <div><span className="mp-faint block">AI Reviews</span><strong>{aiReviews.length}</strong></div>
            <div><span className="mp-faint block">Weekly Plans</span><strong>{weeklyPlans.length}</strong></div>
            <div><span className="mp-faint block">Sessions</span><strong>{sessions.length}</strong></div>
            <div><span className="mp-faint block">Strategies</span><strong>{strategies.length}</strong></div>
            <div><span className="mp-faint block">Audit Logs</span><strong>{auditLogs.length}</strong></div>
          </div>
        </section>

        {/* Release Notes & Changelog Manager */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAddRelease} className="lg:col-span-5 mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-3 text-xs">
            <h2 className="text-sm font-semibold">Publish release note</h2>
            <div className="grid grid-cols-2 gap-2">
              <input required value={relVersion} onChange={(e) => setRelVersion(e.target.value)} placeholder="1.1.0" className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text" />
              <select value={relType} onChange={(e) => setRelType(e.target.value as ChangelogItem['releaseType'])} className="px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text">
                <option value="feature">Feature</option>
                <option value="fix">Fix</option>
                <option value="maintenance">Maintenance</option>
                <option value="security">Security</option>
              </select>
            </div>
            <input required value={relTitle} onChange={(e) => setRelTitle(e.target.value)} placeholder="Short release title" className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text" />
            <textarea rows={3} value={relNotes} onChange={(e) => setRelNotes(e.target.value)} placeholder="Summary of updates…" className="w-full px-3.5 py-2.5 rounded-xl border border-transparent mp-surface-2 mp-text" />
            <button type="submit" className="px-4 py-2 font-semibold rounded-xl mp-shadow-sm cursor-pointer" style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}>
              Publish note
            </button>
          </form>

          <div className="lg:col-span-7 mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-3">
            <h2 className="text-sm font-semibold">Changelog ({changelog.length})</h2>
            <div className="divide-y mp-border-subtle max-h-64 overflow-y-auto">
              {changelog.length === 0 ? (
                <p className="text-xs mp-faint py-2">No release notes published yet.</p>
              ) : (
                changelog.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                    <div>
                      <p className="font-medium">
                        <span className="font-mono mp-green mr-1.5">v{c.version}</span>
                        {c.title} <span className="mp-faint font-mono">· {c.releaseType}</span>
                      </p>
                      {c.notes && <p className="mp-muted mt-0.5">{c.notes}</p>}
                    </div>
                    <button type="button" onClick={() => deleteChangelogItem(c.id)} className="p-1.5 rounded-lg hover:mp-surface-2 mp-faint hover:mp-red cursor-pointer" aria-label="Delete release note">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* System Logs */}
        <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-3">
          <h2 className="text-sm font-semibold">Immutable system audit log ({systemLogs.length})</h2>
          <div className="divide-y mp-border-subtle max-h-64 overflow-y-auto text-xs">
            {systemLogs.length === 0 ? (
              <p className="mp-faint py-2">No system status changes logged yet.</p>
            ) : (
              systemLogs.map((l) => (
                <div key={l.id} className="py-2 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold mr-2">{l.action}</span>
                    <span className="mp-muted">{l.detail}</span>
                  </div>
                  <span className="font-mono mp-faint text-[11px]">{l.actorEmail}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
