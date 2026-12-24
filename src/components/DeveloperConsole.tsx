import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Shield,
  Power,
  Download,
  Upload,
  Trash2,
  Pencil,
  Check,
  X,
  Plus,
  Database,
  Search,
  RefreshCw,
  FileJson,
  Lock,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { DEVELOPER_EMAIL, type ChangelogItem, type SystemMode } from '../types/mindpip';
import { downloadTextFile, todayISO } from '../lib/format';
import { AdminActiveUsersPanel } from './community/AdminActiveUsersPanel';

type DevTab = 'site' | 'users' | 'crud' | 'changelog' | 'logs' | 'backup';

type CollectionKey =
  | 'entries'
  | 'notebooks'
  | 'sections'
  | 'weeklyPlans'
  | 'checklists'
  | 'strategies'
  | 'sessions'
  | 'calendarDays'
  | 'checkIns'
  | 'aiReviews'
  | 'growthSnapshots'
  | 'auditLogs';

const COLLECTION_OPTIONS: { key: CollectionKey; label: string; sample: Record<string, unknown> }[] = [
  {
    key: 'entries',
    label: 'Journal Entries',
    sample: {
      notebookId: 'nb_trading_journal',
      sectionId: 'sec_dec_2026',
      entryType: 'note',
      title: 'Developer note',
      date: todayISO(),
      accountType: 'Demo',
      reflection: '',
    },
  },
  {
    key: 'notebooks',
    label: 'Notebooks',
    sample: {
      title: 'New Notebook',
      description: '',
      category: 'general',
      defaultAccountType: 'Demo',
      sortOrder: 0,
    },
  },
  {
    key: 'sections',
    label: 'Sections',
    sample: {
      notebookId: 'nb_trading_journal',
      title: 'New Section',
      groupBy: 'custom',
      sortOrder: 0,
    },
  },
  {
    key: 'weeklyPlans',
    label: 'Sunday Books',
    sample: {
      weekStart: todayISO(),
      weekLabel: `Week of ${todayISO()}`,
      originalSundayPlan: { sundayDate: todayISO(), pairPlans: [], instruments: '' },
      midWeekUpdates: [],
      saturdayEvaluation: {},
      isSundayLocked: false,
    },
  },
  {
    key: 'checklists',
    label: 'Checklists',
    sample: {
      name: 'New Checklist',
      description: '',
      items: [{ id: 'c1', label: 'Rule confirmed', mandatory: true, order: 0 }],
    },
  },
  {
    key: 'strategies',
    label: 'Strategies',
    sample: {
      name: 'New Strategy',
      summary: 'Short playbook summary.',
      entryCriteria: '',
      invalidationRules: '',
      riskRules: '',
    },
  },
  {
    key: 'sessions',
    label: 'Sessions',
    sample: {
      name: 'London Session',
      marketSession: 'London',
      date: todayISO(),
      accountType: 'Demo',
      status: 'Planned',
      prepNotes: '',
    },
  },
  {
    key: 'calendarDays',
    label: 'Calendar Days',
    sample: {
      date: todayISO(),
      status: 'deliberate_no_trade',
      note: '',
    },
  },
  {
    key: 'checkIns',
    label: 'Psych Check-ins',
    sample: {
      phase: 'before_trading',
      date: todayISO(),
      emotionIntensity: 5,
      mood: 'Calm',
      reflection: '',
    },
  },
  {
    key: 'aiReviews',
    label: 'AI Reviews',
    sample: {
      scope: 'entry',
      consentGranted: true,
      summary: 'Manual review record',
      model: 'manual',
    },
  },
  {
    key: 'growthSnapshots',
    label: 'Growth Snapshots',
    sample: {
      date: todayISO(),
      methodologyVersion: '1.0',
      dimensions: {},
      evidenceCount: 0,
    },
  },
  {
    key: 'auditLogs',
    label: 'Audit Logs',
    sample: {
      entityType: 'manual',
      entityId: 'owner_note',
      action: 'owner_entry',
      reason: 'Created via Developer Console',
    },
  },
];

function stripTimestampsForEdit(rec: Record<string, unknown>): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  Object.entries(rec).forEach(([k, v]) => {
    if (['id', 'ownerId', 'createdBy', 'actorUid', 'createdAt', 'updatedAt'].includes(k)) return;
    copy[k] = v;
  });
  return copy;
}

function getRecordTitle(rec: Record<string, unknown>): string {
  for (const field of ['title', 'name', 'weekLabel', 'summary', 'date', 'action', 'mood', 'status']) {
    const val = rec[field];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return String(rec.id || 'Untitled record');
}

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
    growthSnapshots,
    weeklyPlans,
    sessions,
    strategies,
    calendarDays,
    auditLogs,
    updateSystemStatus,
    addChangelogItem,
    updateChangelogItem,
    deleteChangelogItem,
    addSystemLog,
    updateSystemLog,
    deleteSystemLog,
    devCreateRecord,
    devUpdateRecord,
    devDeleteRecord,
    refreshData,
    exportFullBackup,
    importFullBackup,
    dbConnected,
  } = useApp();

  const strictOwnerVerified = Boolean(
    isDeveloper &&
      user &&
      user.emailVerified &&
      (user.email || '').trim().toLowerCase() === DEVELOPER_EMAIL.toLowerCase()
  );

  const [tab, setTab] = useState<DevTab>('site');
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  // Site availability state
  const [mode, setMode] = useState<SystemMode>(systemStatus.mode);
  const [maintTitle, setMaintTitle] = useState(systemStatus.maintenanceTitle);
  const [maintMsg, setMaintMsg] = useState(systemStatus.maintenanceMessage);
  const [estReturn, setEstReturn] = useState(systemStatus.estimatedReturn || '');
  const [announcement, setAnnouncement] = useState(systemStatus.announcement || '');
  const [announcementActive, setAnnouncementActive] = useState(Boolean(systemStatus.announcementActive));
  const [currentVersion, setCurrentVersion] = useState(systemStatus.currentVersion);
  const [allowNewSignups, setAllowNewSignups] = useState(systemStatus.allowNewSignups);
  const [savingStatus, setSavingStatus] = useState(false);

  // Changelog CRUD state
  const [relVersion, setRelVersion] = useState('');
  const [relTitle, setRelTitle] = useState('');
  const [relType, setRelType] = useState<ChangelogItem['releaseType']>('feature');
  const [relNotes, setRelNotes] = useState('');
  const [editRelId, setEditRelId] = useState<string | null>(null);
  const [editRelDraft, setEditRelDraft] = useState<{ version: string; title: string; releaseType: ChangelogItem['releaseType']; notes: string } | null>(null);
  const [confirmDelRelId, setConfirmDelRelId] = useState<string | null>(null);

  // System logs CRUD state
  const [newLogAction, setNewLogAction] = useState('');
  const [newLogDetail, setNewLogDetail] = useState('');
  const [editLogId, setEditLogId] = useState<string | null>(null);
  const [editLogDraft, setEditLogDraft] = useState<{ action: string; detail: string } | null>(null);
  const [confirmDelLogId, setConfirmDelLogId] = useState<string | null>(null);

  // Full Database CRUD Explorer state
  const [selectedCol, setSelectedCol] = useState<CollectionKey>('entries');
  const [crudSearch, setCrudSearch] = useState('');
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [creatingRecord, setCreatingRecord] = useState(false);
  const [newDocId, setNewDocId] = useState('');
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonSaving, setJsonSaving] = useState(false);
  const [confirmDelRecId, setConfirmDelRecId] = useState<string | null>(null);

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

  const collectionsMap: Record<CollectionKey, Record<string, unknown>[]> = useMemo(
    () => ({
      entries: entries as unknown as Record<string, unknown>[],
      notebooks: notebooks as unknown as Record<string, unknown>[],
      sections: sections as unknown as Record<string, unknown>[],
      weeklyPlans: weeklyPlans as unknown as Record<string, unknown>[],
      checklists: checklists as unknown as Record<string, unknown>[],
      strategies: strategies as unknown as Record<string, unknown>[],
      sessions: sessions as unknown as Record<string, unknown>[],
      calendarDays: calendarDays as unknown as Record<string, unknown>[],
      checkIns: checkIns as unknown as Record<string, unknown>[],
      aiReviews: aiReviews as unknown as Record<string, unknown>[],
      growthSnapshots: growthSnapshots as unknown as Record<string, unknown>[],
      auditLogs: auditLogs as unknown as Record<string, unknown>[],
    }),
    [entries, notebooks, sections, weeklyPlans, checklists, strategies, sessions, calendarDays, checkIns, aiReviews, growthSnapshots, auditLogs]
  );

  const filteredRecords = useMemo(() => {
    const q = crudSearch.trim().toLowerCase();
    const list = collectionsMap[selectedCol] || [];
    if (!q) return list;
    return list.filter((rec) => JSON.stringify(rec).toLowerCase().includes(q));
  }, [collectionsMap, selectedCol, crudSearch]);

  const notify = (tone: 'ok' | 'err', text: string) => {
    setFeedback({ tone, text });
    window.setTimeout(() => setFeedback((prev) => (prev?.text === text ? null : prev)), 4000);
  };

  if (!strictOwnerVerified) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="max-w-md w-full mp-surface border mp-border rounded-2xl p-9 mp-shadow text-center space-y-2">
          <Shield className="w-7 h-7 mp-red mx-auto" />
          <h1 className="text-base font-semibold">Developer access restricted</h1>
          <p className="text-xs mp-muted leading-relaxed">
            This console is locked exclusively to the verified owner account. No other email can view or modify developer controls.
          </p>
        </div>
      </div>
    );
  }

  const handleApplyStatus = async (overrideMode?: SystemMode) => {
    const nextMode = overrideMode || mode;
    setSavingStatus(true);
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
      notify('ok', `Platform status updated to ${nextMode.toUpperCase()}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setSavingStatus(false);
    }
  };

  // Changelog CRUD handlers
  const handleAddRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!relVersion.trim() || !relTitle.trim()) return;
    try {
      await addChangelogItem({
        version: relVersion.trim(),
        title: relTitle.trim(),
        notes: relNotes.trim(),
        releaseType: relType,
      });
      setRelVersion('');
      setRelTitle('');
      setRelNotes('');
      notify('ok', 'Release note created.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to create release note.');
    }
  };

  const handleSaveReleaseEdit = async () => {
    if (!editRelId || !editRelDraft || !editRelDraft.version.trim() || !editRelDraft.title.trim()) return;
    try {
      await updateChangelogItem(editRelId, {
        version: editRelDraft.version.trim(),
        title: editRelDraft.title.trim(),
        releaseType: editRelDraft.releaseType,
        notes: editRelDraft.notes.trim(),
      });
      setEditRelId(null);
      setEditRelDraft(null);
      notify('ok', 'Release note updated.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update release note.');
    }
  };

  // System logs CRUD handlers
  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLogAction.trim() || !newLogDetail.trim()) return;
    try {
      await addSystemLog(newLogAction, newLogDetail);
      setNewLogAction('');
      setNewLogDetail('');
      notify('ok', 'System log entry created.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to add log entry.');
    }
  };

  const handleSaveLogEdit = async () => {
    if (!editLogId || !editLogDraft || !editLogDraft.action.trim()) return;
    try {
      await updateSystemLog(editLogId, editLogDraft);
      setEditLogId(null);
      setEditLogDraft(null);
      notify('ok', 'System log updated.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update log.');
    }
  };

  // Database Explorer CRUD handlers
  const openCreateRecord = () => {
    const meta = COLLECTION_OPTIONS.find((c) => c.key === selectedCol);
    setEditingRecordId(null);
    setCreatingRecord(true);
    setNewDocId('');
    setJsonDraft(JSON.stringify(meta?.sample || {}, null, 2));
  };

  const openEditRecord = (rec: Record<string, unknown>) => {
    setCreatingRecord(false);
    setEditingRecordId(String(rec.id || ''));
    setJsonDraft(JSON.stringify(stripTimestampsForEdit(rec), null, 2));
  };

  const handleSaveJsonRecord = async () => {
    let parsed: Record<string, unknown>;
    try {
      const val = JSON.parse(jsonDraft);
      if (!val || typeof val !== 'object' || Array.isArray(val)) {
        notify('err', 'JSON payload must be an object { ... }.');
        return;
      }
      parsed = val as Record<string, unknown>;
    } catch {
      notify('err', 'Invalid JSON syntax. Please check commas and quotes.');
      return;
    }

    setJsonSaving(true);
    try {
      if (creatingRecord) {
        const id = await devCreateRecord(selectedCol, newDocId || undefined, parsed);
        setCreatingRecord(false);
        setJsonDraft('');
        notify('ok', `Created ${selectedCol}/${id}.`);
      } else if (editingRecordId) {
        await devUpdateRecord(selectedCol, editingRecordId, parsed);
        setEditingRecordId(null);
        setJsonDraft('');
        notify('ok', `Updated ${selectedCol}/${editingRecordId}.`);
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setJsonSaving(false);
    }
  };

  const handleDeleteRecord = async (docId: string) => {
    try {
      await devDeleteRecord(selectedCol, docId);
      setConfirmDelRecId(null);
      if (editingRecordId === docId) {
        setEditingRecordId(null);
        setJsonDraft('');
      }
      notify('ok', `Deleted ${selectedCol}/${docId}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleRestore = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const count = await importFullBackup(parsed);
      notify('ok', `Restored ${count} record(s) from backup successfully.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Restore failed.');
    }
    if (restoreInputRef.current) restoreInputRef.current.value = '';
  };

  const TABS: { id: DevTab; label: string }[] = [
    { id: 'site', label: 'Site Controls' },
    { id: 'users', label: 'Active Users' },
    { id: 'crud', label: 'Database CRUD' },
    { id: 'changelog', label: `Changelog (${changelog.length})` },
    { id: 'logs', label: `System Logs (${systemLogs.length})` },
    { id: 'backup', label: 'Backup Vault' },
  ];

  return (
    <div className="h-full overflow-y-auto px-5 md:px-10 py-8 mp-doodle-bg mp-text mp-view-enter">
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        {/* Owner Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b mp-border-subtle">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] mp-green">
              <Lock className="w-3 h-3" /> Owner-only verified session · Full CRUD enabled
            </p>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Developer Console</h1>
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
        </header>

        {/* Tabs */}
        <nav className="flex flex-wrap items-center gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs border transition-all cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'mp-green-bg mp-green-border font-semibold mp-shadow-sm'
                  : 'border-transparent mp-surface-2/70 mp-muted hover:mp-text'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl text-xs font-mono mp-panel-enter ${
              feedback.tone === 'ok' ? 'mp-green-bg border mp-green-border' : 'mp-red-bg'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* ── TAB 1: SITE CONTROLS ── */}
        {tab === 'site' && (
          <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-5 mp-panel-enter">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold">Site availability &amp; maintenance mode</h2>
                <p className="text-xs mp-muted max-w-xl leading-relaxed">
                  Switch to <strong>Maintenance</strong> to immediately take the website offline for updates. Regular visitors see the maintenance notice while your verified owner account retains full CRUD access.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={savingStatus}
                  onClick={() => void handleApplyStatus('live')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full mp-surface-2 cursor-pointer transition-opacity hover:opacity-85"
                  style={systemStatus.mode === 'live' ? { backgroundColor: 'var(--mp-green)', color: '#fff' } : undefined}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Go Live</span>
                </button>
                <button
                  type="button"
                  disabled={savingStatus}
                  onClick={() => void handleApplyStatus('readonly')}
                  className="px-3.5 py-2 text-xs font-semibold rounded-full mp-surface-2 cursor-pointer hover:opacity-85"
                >
                  Read-Only Updates
                </button>
                <button
                  type="button"
                  disabled={savingStatus}
                  onClick={() => void handleApplyStatus('maintenance')}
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
              onClick={() => void handleApplyStatus()}
              className="px-4 py-2.5 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
            >
              {savingStatus ? 'Publishing…' : 'Save & publish settings'}
            </button>
          </section>
        )}

        {/* ── TAB 2: FULL DATABASE CRUD EXPLORER ── */}
        {tab === 'crud' && (
          <section className="space-y-4 mp-panel-enter">
            <div className="mp-surface border mp-border rounded-2xl p-5 mp-shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 mp-green" />
                  <div>
                    <h2 className="text-sm font-semibold">Full Database CRUD Explorer</h2>
                    <p className="text-[11px] mp-faint">Create, read, edit, and delete records across every collection.</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void refreshData()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl mp-surface-2 mp-muted hover:mp-text cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={openCreateRecord}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl cursor-pointer"
                    style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create record</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  value={selectedCol}
                  onChange={(e) => {
                    setSelectedCol(e.target.value as CollectionKey);
                    setEditingRecordId(null);
                    setCreatingRecord(false);
                    setConfirmDelRecId(null);
                  }}
                  className="px-3 py-2 text-xs rounded-xl border mp-border mp-surface-2 mp-text font-medium sm:w-56"
                >
                  {COLLECTION_OPTIONS.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label} ({collectionsMap[c.key].length})
                    </option>
                  ))}
                </select>
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 mp-faint absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={crudSearch}
                    onChange={(e) => setCrudSearch(e.target.value)}
                    placeholder={`Filter ${selectedCol} by ID, text, date, or field…`}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border mp-border mp-surface-2 mp-text"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Records List */}
              <div className="lg:col-span-6 mp-surface border mp-border rounded-2xl p-4 mp-shadow-sm space-y-2 max-h-[540px] overflow-y-auto">
                {filteredRecords.length === 0 ? (
                  <p className="text-xs mp-faint py-6 text-center">No records found in {selectedCol}.</p>
                ) : (
                  filteredRecords.map((rec) => {
                    const id = String(rec.id || '');
                    const isEditing = editingRecordId === id;
                    return (
                      <div
                        key={id}
                        className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                          isEditing ? 'mp-green-border mp-green-bg' : 'mp-border-subtle mp-bg/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => openEditRecord(rec)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p className="text-xs font-semibold truncate mp-text">{getRecordTitle(rec)}</p>
                          <p className="text-[10.5px] font-mono mp-faint truncate">{id}</p>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditRecord(rec)}
                            title="Inspect / Edit JSON"
                            className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {confirmDelRecId === id ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg mp-red-bg text-[10.5px]">
                              <button type="button" onClick={() => void handleDeleteRecord(id)} className="font-semibold hover:underline cursor-pointer">
                                Delete
                              </button>
                              <button type="button" onClick={() => setConfirmDelRecId(null)} className="opacity-75 hover:underline cursor-pointer">
                                No
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDelRecId(id)}
                              title="Delete record"
                              className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-red-bg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* JSON Editor Panel */}
              <div className="lg:col-span-6 mp-surface border mp-border rounded-2xl p-5 mp-shadow-sm space-y-3 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <FileJson className="w-4 h-4 mp-green" />
                    {creatingRecord
                      ? `New ${selectedCol} document`
                      : editingRecordId
                        ? `Editing: ${editingRecordId}`
                        : 'Select a record or create new'}
                  </span>
                  {(creatingRecord || editingRecordId) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingRecord(false);
                        setEditingRecordId(null);
                        setJsonDraft('');
                      }}
                      className="p-1 rounded-lg mp-faint hover:mp-text cursor-pointer"
                      aria-label="Close editor"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {creatingRecord || editingRecordId ? (
                  <>
                    {creatingRecord && (
                      <input
                        value={newDocId}
                        onChange={(e) => setNewDocId(e.target.value)}
                        placeholder="Optional custom document ID (leave blank for auto-ID)"
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border mp-border mp-surface-2 mp-text"
                      />
                    )}
                    <textarea
                      rows={16}
                      value={jsonDraft}
                      onChange={(e) => setJsonDraft(e.target.value)}
                      spellCheck={false}
                      className="w-full flex-1 px-3.5 py-3 text-xs font-mono leading-relaxed rounded-xl border mp-border mp-bg mp-text"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCreatingRecord(false);
                          setEditingRecordId(null);
                          setJsonDraft('');
                        }}
                        className="px-3.5 py-2 text-xs rounded-xl mp-surface-2 mp-muted hover:mp-text cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={jsonSaving}
                        onClick={() => void handleSaveJsonRecord()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                        style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{jsonSaving ? 'Saving…' : creatingRecord ? 'Create in Firestore' : 'Save changes'}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center py-12 text-center gap-2 text-xs mp-faint">
                    <Database className="w-7 h-7 opacity-40" />
                    <p>Click any record on the left to inspect or edit its live fields, or press <strong>Create record</strong> to insert a new document.</p>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ── TAB 3: CHANGELOG (FULL CRUD) ── */}
        {tab === 'changelog' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 mp-panel-enter">
            <form onSubmit={(e) => void handleAddRelease(e)} className="lg:col-span-5 mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-3 text-xs h-fit">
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
              <div className="divide-y mp-border-subtle max-h-[460px] overflow-y-auto">
                {changelog.length === 0 ? (
                  <p className="text-xs mp-faint py-4">No release notes published yet.</p>
                ) : (
                  changelog.map((c) => (
                    <div key={c.id} className="py-3 text-xs space-y-2">
                      {editRelId === c.id && editRelDraft ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={editRelDraft.version}
                              onChange={(e) => setEditRelDraft({ ...editRelDraft, version: e.target.value })}
                              className="px-2.5 py-1.5 rounded-lg mp-surface-2 font-mono mp-text"
                            />
                            <select
                              value={editRelDraft.releaseType}
                              onChange={(e) => setEditRelDraft({ ...editRelDraft, releaseType: e.target.value as ChangelogItem['releaseType'] })}
                              className="px-2.5 py-1.5 rounded-lg mp-surface-2 mp-text"
                            >
                              <option value="feature">Feature</option>
                              <option value="fix">Fix</option>
                              <option value="maintenance">Maintenance</option>
                              <option value="security">Security</option>
                            </select>
                          </div>
                          <input
                            value={editRelDraft.title}
                            onChange={(e) => setEditRelDraft({ ...editRelDraft, title: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg mp-surface-2 mp-text"
                          />
                          <textarea
                            rows={2}
                            value={editRelDraft.notes}
                            onChange={(e) => setEditRelDraft({ ...editRelDraft, notes: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg mp-surface-2 mp-text"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button type="button" onClick={() => { setEditRelId(null); setEditRelDraft(null); }} className="px-2.5 py-1 rounded-lg mp-surface-2 mp-muted cursor-pointer">
                              Cancel
                            </button>
                            <button type="button" onClick={() => void handleSaveReleaseEdit()} className="px-3 py-1 rounded-lg font-semibold cursor-pointer" style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}>
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium">
                              <span className="font-mono mp-green mr-1.5">v{c.version}</span>
                              {c.title} <span className="mp-faint font-mono">· {c.releaseType}</span>
                            </p>
                            {c.notes && <p className="mp-muted mt-0.5 leading-relaxed">{c.notes}</p>}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditRelId(c.id);
                                setEditRelDraft({ version: c.version, title: c.title, releaseType: c.releaseType, notes: c.notes });
                              }}
                              className="p-1.5 rounded-lg hover:mp-surface-2 mp-faint hover:mp-text cursor-pointer"
                              aria-label="Edit release note"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDelRelId === c.id ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg mp-red-bg text-[10.5px]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    void deleteChangelogItem(c.id);
                                    setConfirmDelRelId(null);
                                    notify('ok', 'Release note deleted.');
                                  }}
                                  className="font-semibold hover:underline cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button type="button" onClick={() => setConfirmDelRelId(null)} className="opacity-75 cursor-pointer">
                                  No
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDelRelId(c.id)}
                                className="p-1.5 rounded-lg hover:mp-surface-2 mp-faint hover:mp-red cursor-pointer"
                                aria-label="Delete release note"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* ── TAB 4: SYSTEM LOGS (FULL CRUD) ── */}
        {tab === 'logs' && (
          <section className="space-y-5 mp-panel-enter">
            <form onSubmit={(e) => void handleAddLog(e)} className="mp-surface border mp-border rounded-2xl p-5 mp-shadow-sm space-y-3 text-xs">
              <h2 className="text-sm font-semibold">Create system log entry</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input required value={newLogAction} onChange={(e) => setNewLogAction(e.target.value)} placeholder="Action (e.g. manual_audit)" className="px-3 py-2 rounded-xl mp-surface-2 font-mono mp-text" />
                <input required value={newLogDetail} onChange={(e) => setNewLogDetail(e.target.value)} placeholder="Log details…" className="px-3 py-2 rounded-xl mp-surface-2 mp-text sm:col-span-2" />
              </div>
              <button type="submit" className="px-4 py-2 font-semibold rounded-xl cursor-pointer" style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}>
                Add log entry
              </button>
            </form>

            <div className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-3">
              <h2 className="text-sm font-semibold">System audit logs ({systemLogs.length})</h2>
              <div className="divide-y mp-border-subtle max-h-[420px] overflow-y-auto text-xs">
                {systemLogs.length === 0 ? (
                  <p className="mp-faint py-3">No system logs recorded yet.</p>
                ) : (
                  systemLogs.map((l) => (
                    <div key={l.id} className="py-2.5 space-y-2">
                      {editLogId === l.id && editLogDraft ? (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input value={editLogDraft.action} onChange={(e) => setEditLogDraft({ ...editLogDraft, action: e.target.value })} className="px-2.5 py-1.5 rounded-lg mp-surface-2 font-mono mp-text sm:w-48" />
                          <input value={editLogDraft.detail} onChange={(e) => setEditLogDraft({ ...editLogDraft, detail: e.target.value })} className="flex-1 px-2.5 py-1.5 rounded-lg mp-surface-2 mp-text" />
                          <button type="button" onClick={() => void handleSaveLogEdit()} className="px-3 py-1.5 rounded-lg font-semibold cursor-pointer" style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}>
                            Save
                          </button>
                          <button type="button" onClick={() => { setEditLogId(null); setEditLogDraft(null); }} className="px-2.5 py-1.5 rounded-lg mp-surface-2 mp-muted cursor-pointer">
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <span className="font-mono font-semibold mr-2">{l.action}</span>
                            <span className="mp-muted">{l.detail}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono mp-faint text-[11px] mr-1">{l.actorEmail}</span>
                            <button
                              type="button"
                              onClick={() => { setEditLogId(l.id); setEditLogDraft({ action: l.action, detail: l.detail }); }}
                              className="p-1.5 rounded-lg mp-faint hover:mp-text hover:mp-surface-2 cursor-pointer"
                              aria-label="Edit log"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDelLogId === l.id ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg mp-red-bg text-[10.5px]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    void deleteSystemLog(l.id);
                                    setConfirmDelLogId(null);
                                    notify('ok', 'System log deleted.');
                                  }}
                                  className="font-semibold hover:underline cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button type="button" onClick={() => setConfirmDelLogId(null)} className="opacity-75 cursor-pointer">
                                  No
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDelLogId(l.id)}
                                className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-red-bg cursor-pointer"
                                aria-label="Delete log"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* ── TAB 5: BACKUP VAULT ── */}
        {tab === 'backup' && (
          <section className="mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-5 mp-panel-enter">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">Data safety &amp; full backup vault</h2>
                <p className="text-xs mp-muted">Always export a snapshot before bulk updates or deletions.</p>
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
                <input ref={restoreInputRef} type="file" accept="application/json" className="hidden" onChange={(e) => void handleRestore(e.target.files?.[0])} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs font-mono pt-3 border-t mp-border-subtle">
              <div><span className="mp-faint block">Notebooks</span><strong>{notebooks.length}</strong></div>
              <div><span className="mp-faint block">Sections</span><strong>{sections.length}</strong></div>
              <div><span className="mp-faint block">Entries</span><strong>{entries.length}</strong></div>
              <div><span className="mp-faint block">Weekly Books</span><strong>{weeklyPlans.length}</strong></div>
              <div><span className="mp-faint block">Checklists</span><strong>{checklists.length}</strong></div>
              <div><span className="mp-faint block">Strategies</span><strong>{strategies.length}</strong></div>
              <div><span className="mp-faint block">Sessions</span><strong>{sessions.length}</strong></div>
              <div><span className="mp-faint block">Calendar Days</span><strong>{calendarDays.length}</strong></div>
              <div><span className="mp-faint block">Check-ins</span><strong>{checkIns.length}</strong></div>
              <div><span className="mp-faint block">AI Reviews</span><strong>{aiReviews.length}</strong></div>
              <div><span className="mp-faint block">Growth</span><strong>{growthSnapshots.length}</strong></div>
              <div><span className="mp-faint block">Audit Logs</span><strong>{auditLogs.length}</strong></div>
            </div>
          </section>
        )}

        {/* ── TAB: ACTIVE COMMUNITY USERS (OWNER ONLY) ── */}
        {tab === 'users' && (
          <section className="mp-panel-enter">
            <AdminActiveUsersPanel />
          </section>
        )}
      </div>
    </div>
  );
}
