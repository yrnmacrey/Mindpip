import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckSquare,
  Copy,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Square,
  Star,
  Trash2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type {
  ChecklistCategory,
  ChecklistItemDef,
  ChecklistTemplate,
} from '../types/mindpip';
import { makeId } from '../lib/firebase';
import {
  CHECKLIST_CATEGORIES,
  CORE_PRE_ENTRY_ITEMS,
  buildSnapshotFromTemplate,
  hasTemplateDiverged,
  sortTemplateItems,
} from '../lib/checklistHelpers';

interface ChecklistsViewProps {
  onOpenJournal?: () => void;
}

export function ChecklistsView({ onOpenJournal }: ChecklistsViewProps) {
  const {
    checklists,
    entries,
    preferences,
    strategies,
    saveChecklist,
    deleteChecklist,
    savePreferences,
    updateEntry,
  } = useApp();

  const [editing, setEditing] = useState<ChecklistTemplate | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [strategyName, setStrategyName] = useState('');
  const [instrument, setInstrument] = useState('');
  const [makeDefault, setMakeDefault] = useState(false);
  const [items, setItems] = useState<ChecklistItemDef[]>([]);

  // New item composer
  const [newItemLabel, setNewItemLabel] = useState('');
  const [newItemDetail, setNewItemDetail] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<ChecklistCategory>('Setup & Trigger');
  const [newItemMandatory, setNewItemMandatory] = useState(true);

  // Inline item edit
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemLabel, setEditItemLabel] = useState('');
  const [editItemDetail, setEditItemDetail] = useState('');
  const [editItemCategory, setEditItemCategory] = useState<ChecklistCategory>('Setup & Trigger');

  // Preview mode & interactive test ticks
  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('edit');
  const [previewChecks, setPreviewChecks] = useState<Record<string, boolean>>({});

  // Status / feedback
  const [saving, setSaving] = useState(false);
  const [syncingEntries, setSyncingEntries] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const defaultChecklistId = preferences?.defaultChecklistId || '';
  const effectiveDefaultId = useMemo(() => {
    if (defaultChecklistId && checklists.some((c) => c.id === defaultChecklistId)) {
      return defaultChecklistId;
    }
    return checklists[0]?.id || '';
  }, [checklists, defaultChecklistId]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  // Auto-select the default checklist on initial load so the user immediately sees it
  useEffect(() => {
    if (!editing && !name && items.length === 0 && checklists.length > 0) {
      const target = checklists.find((c) => c.id === effectiveDefaultId) || checklists[0];
      if (target) {
        setEditing(target);
        setName(target.name);
        setDescription(target.description || '');
        setStrategyName(target.strategyName || '');
        setInstrument(target.instrument || '');
        setMakeDefault(target.id === effectiveDefaultId);
        setItems(sortTemplateItems(target.items));
      }
    }
    // Only auto-select when checklists first hydrate while form is untouched
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checklists.length, effectiveDefaultId]);

  const startNew = (prefillCore = false) => {
    setEditing(null);
    setEditingItemId(null);
    setEditorMode('edit');
    setPreviewChecks({});
    setName(prefillCore ? 'Core Pre-Entry Checklist' : '');
    setDescription(prefillCore ? 'What I need to see and verify before entering any trade.' : '');
    setStrategyName('');
    setInstrument('');
    setMakeDefault(checklists.length === 0);
    setItems(
      prefillCore
        ? CORE_PRE_ENTRY_ITEMS.map((ci, idx) => ({
            id: makeId('ci'),
            label: ci.label,
            detail: ci.detail,
            category: ci.category,
            mandatory: ci.mandatory,
            order: idx,
          }))
        : []
    );
  };

  const loadTemplate = (tpl: ChecklistTemplate) => {
    setEditing(tpl);
    setEditingItemId(null);
    setPreviewChecks({});
    setName(tpl.name);
    setDescription(tpl.description || '');
    setStrategyName(tpl.strategyName || '');
    setInstrument(tpl.instrument || '');
    setMakeDefault(tpl.id === effectiveDefaultId);
    setItems(sortTemplateItems(tpl.items));
  };

  const addItem = () => {
    const label = newItemLabel.trim().slice(0, 180);
    if (!label) return;
    const detail = newItemDetail.trim().slice(0, 240);
    setItems((prev) => [
      ...prev,
      {
        id: makeId('ci'),
        label,
        ...(detail ? { detail } : {}),
        category: newItemCategory,
        mandatory: newItemMandatory,
        order: prev.length,
      },
    ]);
    setNewItemLabel('');
    setNewItemDetail('');
  };

  const startEditItem = (item: ChecklistItemDef) => {
    setEditingItemId(item.id);
    setEditItemLabel(item.label);
    setEditItemDetail(item.detail || '');
    setEditItemCategory(item.category || 'Setup & Trigger');
  };

  const commitEditItem = (id: string) => {
    const label = editItemLabel.trim().slice(0, 180);
    if (!label) return;
    const detail = editItemDetail.trim().slice(0, 240);
    setItems((prev) =>
      prev.map((x) => {
        if (x.id !== id) return x;
        const next: ChecklistItemDef = {
          id: x.id,
          label,
          mandatory: x.mandatory,
          order: x.order,
          category: editItemCategory,
        };
        if (detail) next.detail = detail;
        return next;
      })
    );
    setEditingItemId(null);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    setItems(copy.map((x, i) => ({ ...x, order: i })));
  };

  const handleSetDefault = async (id: string) => {
    await savePreferences({ defaultChecklistId: id });
    if (editing?.id === id) setMakeDefault(true);
    else setMakeDefault(false);
    const tpl = checklists.find((c) => c.id === id);
    showNotice(`"${tpl?.name || 'Checklist'}" is now your default pre-entry checklist for new journal entries.`);
  };

  const handleDuplicate = async (tpl: ChecklistTemplate) => {
    const newId = await saveChecklist({
      name: `${tpl.name} (Copy)`.slice(0, 120),
      description: tpl.description || '',
      strategyName: tpl.strategyName || '',
      instrument: tpl.instrument || '',
      items: sortTemplateItems(tpl.items).map((item, idx) => ({
        ...item,
        id: makeId('ci'),
        order: idx,
      })),
    });
    if (newId) {
      showNotice(`Duplicated "${tpl.name}".`);
    }
  };

  const handleDelete = async (tpl: ChecklistTemplate) => {
    setDeletingId(null);
    await deleteChecklist(tpl.id);
    if (editing?.id === tpl.id) {
      setEditing(null);
      setName('');
      setDescription('');
      setStrategyName('');
      setInstrument('');
      setMakeDefault(false);
      setItems([]);
    }
    showNotice(`Deleted "${tpl.name}". Historical journal snapshots were kept untouched.`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const normalizedItems = items.map((x, i) => ({ ...x, order: i }));
      const savedId = await saveChecklist({
        id: editing?.id,
        name: name.trim(),
        description: description.trim(),
        strategyName: strategyName.trim(),
        instrument: instrument.trim().toUpperCase(),
        items: normalizedItems,
      });
      if (savedId) {
        if (makeDefault || checklists.length === 0) {
          await savePreferences({ defaultChecklistId: savedId });
        }
        setEditing({
          id: savedId,
          ownerId: editing?.ownerId || '',
          name: name.trim(),
          description: description.trim(),
          strategyName: strategyName.trim(),
          instrument: instrument.trim().toUpperCase(),
          items: normalizedItems,
        });
        showNotice(
          makeDefault || checklists.length === 0
            ? `Saved "${name.trim()}" — active as your default pre-entry checklist in Journal.`
            : `Saved "${name.trim()}".`
        );
      }
    } finally {
      setSaving(false);
    }
  };

  // Find open, UNSTARTED trade entries whose snapshot can safely be updated to match the active template
  const openUnstartedMatches = useMemo(() => {
    if (!editing) return [];
    const liveTpl = checklists.find((c) => c.id === editing.id) || editing;
    return entries.filter((entry) => {
      if (entry.entryType !== 'trade') return false;
      if (entry.outcome && entry.outcome !== 'Open') return false;
      const snap = entry.checklistSnapshot;
      const hasChecked = Boolean(snap?.items?.some((i) => i.checked));
      if (hasChecked) return false;
      const matchesTpl = snap?.templateId === liveTpl.id;
      const matchesDefault = !snap?.templateId && liveTpl.id === effectiveDefaultId;
      if (!matchesTpl && !matchesDefault) return false;
      return !snap || hasTemplateDiverged(snap, liveTpl);
    });
  }, [checklists, editing, effectiveDefaultId, entries]);

  const handleApplyToOpenEntries = async () => {
    if (!editing || openUnstartedMatches.length === 0) return;
    const liveTpl = checklists.find((c) => c.id === editing.id) || editing;
    setSyncingEntries(true);
    try {
      const snapTemplate = buildSnapshotFromTemplate(liveTpl);
      await Promise.all(
        openUnstartedMatches.map((entry) =>
          updateEntry(entry.id, { checklistSnapshot: { ...snapTemplate, capturedAt: new Date().toISOString() } })
        )
      );
      showNotice(
        `Updated ${openUnstartedMatches.length} open ${openUnstartedMatches.length === 1 ? 'entry' : 'entries'} with "${liveTpl.name}".`
      );
    } finally {
      setSyncingEntries(false);
    }
  };

  const previewCheckedCount = items.filter((i) => previewChecks[i.id]).length;
  const previewPct = items.length > 0 ? Math.round((previewCheckedCount / items.length) * 100) : 0;
  const mandatoryCount = items.filter((i) => i.mandatory).length;

  return (
    <div className="h-full overflow-y-auto px-5 md:px-10 py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b mp-border-subtle">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-2xl font-semibold mp-text">Pre-Entry Checklists</h1>
            <p className="text-xs mp-muted leading-relaxed">
              Set up what you need to see and verify before entering a trade. Your starred default checklist automatically
              loads inside every new journal entry, and strategy or pair-linked checklists match automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenJournal && (
              <button
                type="button"
                onClick={onOpenJournal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full border mp-border mp-surface hover:mp-surface-2 cursor-pointer transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5 mp-muted" />
                <span>Open Journal</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => startNew(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full border mp-border mp-surface mp-shadow-sm hover:opacity-90 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New checklist</span>
            </button>
          </div>
        </div>

        {/* Inline feedback notice */}
        {notice && (
          <div className="px-4 py-2.5 rounded-xl border mp-green-border mp-green-bg text-xs mp-green font-medium">
            {notice}
          </div>
        )}

        {/* First-time starter banner */}
        {checklists.length === 0 && items.length === 0 && (
          <div className="mp-surface border mp-border rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 mp-shadow-sm">
            <div className="space-y-1 max-w-xl">
              <h2 className="text-sm font-semibold mp-text">Set up your first pre-entry checklist</h2>
              <p className="text-xs mp-muted leading-relaxed">
                Start with a clean 4-step confirmation list covering market bias, setup trigger, risk sizing, and mindset —
                or build your own from scratch on the right.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startNew(true)}
              className="px-4 py-2 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer"
              style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
            >
              Load starter checklist
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left column — Saved checklists */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider mp-muted">
                Saved checklists ({checklists.length})
              </h2>
            </div>

            {checklists.length === 0 ? (
              <div className="mp-surface border mp-border rounded-2xl p-5 text-xs mp-faint">
                No saved checklists yet. Your created checklist will appear here and sync to the cloud.
              </div>
            ) : (
              <div className="mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow-sm divide-y mp-border-subtle">
                {checklists.map((c) => {
                  const isDefault = c.id === effectiveDefaultId;
                  const isSelected = editing?.id === c.id;
                  const reqCount = c.items.filter((i) => i.mandatory).length;
                  return (
                    <div
                      key={c.id}
                      className={`p-4 space-y-2.5 transition-colors ${
                        isSelected ? 'mp-surface-2/70' : 'hover:mp-surface-2/35'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => loadTemplate(c)}
                          className="text-left min-w-0 flex-1 cursor-pointer space-y-1"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isDefault && <Star className="w-3.5 h-3.5 mp-green fill-current shrink-0" />}
                            <p className="text-sm font-medium mp-text truncate">{c.name}</p>
                          </div>
                          <p className="text-[11px] font-mono tabular-nums mp-faint">
                            {c.items.length} checks · {reqCount} required
                          </p>
                          {(c.instrument || c.strategyName) && (
                            <p className="text-[11px] mp-muted truncate">
                              Auto-loads for{' '}
                              {[c.instrument, c.strategyName].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleSetDefault(c.id)}
                            className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                              isDefault ? 'mp-green' : 'mp-faint hover:mp-text hover:mp-surface-2'
                            }`}
                            title={isDefault ? 'Default for new journal entries' : 'Set as default for new journal entries'}
                            aria-label={isDefault ? 'Default checklist' : 'Set as default checklist'}
                          >
                            <Star className={`w-3.5 h-3.5 ${isDefault ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDuplicate(c)}
                            className="p-1.5 rounded-lg mp-faint hover:mp-text hover:mp-surface-2 cursor-pointer"
                            title="Duplicate checklist"
                            aria-label="Duplicate checklist"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingId(deletingId === c.id ? null : c.id)}
                            className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-surface-2 cursor-pointer"
                            title="Delete checklist"
                            aria-label="Delete checklist"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        {isDefault ? (
                          <span className="mp-green font-medium">Default for new journal entries</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleSetDefault(c.id)}
                            className="mp-faint hover:mp-green underline underline-offset-2 cursor-pointer"
                          >
                            Set as Journal default
                          </button>
                        )}
                      </div>

                      {deletingId === c.id && (
                        <div className="pt-2 border-t mp-border-subtle flex items-center justify-between gap-2 text-[11px]">
                          <span className="mp-muted">Delete? Past entries keep their snapshots.</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDeletingId(null)}
                              className="px-2 py-1 rounded-md mp-surface border mp-border mp-muted cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(c)}
                              className="px-2 py-1 rounded-md mp-surface border mp-border mp-red font-medium cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* How matching works — calm, scannable note */}
            <div className="px-4 py-3.5 rounded-2xl mp-surface-2/50 border mp-border-subtle space-y-1.5 text-[11px] mp-muted">
              <p className="font-semibold mp-text">How checklists reflect in your Journal</p>
              <p className="leading-relaxed">
                New trade entries automatically load the checklist matching their pair or strategy — otherwise your
                starred default. Completed past entries keep their exact snapshot so edits never rewrite history.
              </p>
            </div>
          </div>

          {/* Right column — Editor & Live Journal Preview */}
          <div className="lg:col-span-8 space-y-4">
            {/* Sync open unstarted entries prompt */}
            {editing && openUnstartedMatches.length > 0 && (
              <div className="mp-surface border mp-border rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 mp-shadow-sm">
                <div className="space-y-0.5 text-xs">
                  <p className="font-medium mp-text">
                    {openUnstartedMatches.length} open unstarted journal{' '}
                    {openUnstartedMatches.length === 1 ? 'entry doesn’t' : 'entries don’t'} match this checklist yet
                  </p>
                  <p className="text-[11px] mp-faint">
                    Applies only to open entries with zero boxes checked — finished trades stay untouched.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={syncingEntries}
                  onClick={() => void handleApplyToOpenEntries()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border mp-border mp-surface-2 hover:opacity-85 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingEntries ? 'animate-spin' : ''}`} />
                  <span>{syncingEntries ? 'Updating…' : 'Reflect in open entries'}</span>
                </button>
              </div>
            )}

            <form
              onSubmit={handleSave}
              className="mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow-sm"
            >
              {/* Form header with Edit / Journal Preview toggle */}
              <div className="px-6 py-4 border-b mp-border-subtle flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <h2 className="text-sm font-semibold mp-text truncate">
                    {editing ? `Editing: ${editing.name}` : 'Create pre-entry checklist'}
                  </h2>
                  <p className="text-[11px] font-mono tabular-nums mp-faint">
                    {items.length} items · {mandatoryCount} required
                    {makeDefault ? ' · Default for Journal' : ''}
                  </p>
                </div>

                <div className="inline-flex items-center p-0.5 rounded-xl mp-surface-2 border mp-border-subtle text-xs">
                  <button
                    type="button"
                    onClick={() => setEditorMode('edit')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                      editorMode === 'edit' ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                    }`}
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Setup</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                      editorMode === 'preview' ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>Journal preview</span>
                  </button>
                </div>
              </div>

              {editorMode === 'preview' ? (
                /* ── Live Journal Entry Preview ── */
                <div className="p-6 space-y-5">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider mp-faint">
                      How this appears before an entry in your Journal
                    </p>
                    <p className="text-xs mp-muted">
                      Test ticking items below — your preview ticks do not affect saved trades.
                    </p>
                  </div>

                  <div className="border mp-border rounded-2xl overflow-hidden mp-surface">
                    <div className="px-5 py-4 border-b mp-border-subtle space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold mp-text">{name.trim() || 'Pre-Entry Checklist'}</p>
                          <p className="text-[11px] font-mono tabular-nums mp-faint">
                            {previewCheckedCount}/{items.length} checked · {mandatoryCount} required · {previewPct}%
                          </p>
                        </div>
                        {(instrument || strategyName) && (
                          <span className="text-[11px] font-mono mp-muted">
                            {[instrument.toUpperCase(), strategyName].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                      <div className="h-1.5 w-full rounded-full mp-surface-2 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${previewPct}%`, backgroundColor: 'var(--mp-green)' }}
                        />
                      </div>
                    </div>

                    {items.length === 0 ? (
                      <div className="p-6 text-xs mp-faint">
                        Add checklist items in Setup to preview how they appear inside a trade entry.
                      </div>
                    ) : (
                      <div className="divide-y mp-border-subtle">
                        {items.map((item) => {
                          const checked = Boolean(previewChecks[item.id]);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                setPreviewChecks((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                              }
                              className="w-full px-5 py-3.5 flex items-start gap-3 text-left hover:mp-surface-2/30 cursor-pointer transition-colors"
                            >
                              {checked ? (
                                <CheckSquare className="w-5 h-5 mp-green shrink-0 mt-0.5" />
                              ) : (
                                <Square className="w-5 h-5 mp-faint shrink-0 mt-0.5" />
                              )}
                              <div className="flex-1 min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`text-sm leading-snug ${
                                      checked ? 'mp-text font-medium line-through decoration-[var(--mp-green)]/40' : 'mp-text'
                                    }`}
                                  >
                                    {item.label}
                                  </span>
                                  {item.category && (
                                    <span className="text-[10px] font-mono mp-faint">
                                      {item.category}
                                    </span>
                                  )}
                                </div>
                                {item.detail && (
                                  <p className="text-xs mp-muted leading-relaxed">{item.detail}</p>
                                )}
                              </div>
                              <span
                                className={`text-[10px] font-mono shrink-0 mt-1 ${
                                  item.mandatory ? 'mp-green' : 'mp-faint'
                                }`}
                              >
                                {item.mandatory ? 'Required' : 'Optional'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* ── Setup / Editor Mode ── */
                <div className="p-6 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                    <label className="space-y-1.5">
                      <span className="mp-muted font-medium">Checklist name</span>
                      <input
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Core Pre-Entry Checklist"
                        className="w-full px-3.5 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="mp-muted font-medium">Instrument match (optional)</span>
                      <input
                        value={instrument}
                        onChange={(e) => setInstrument(e.target.value)}
                        placeholder="e.g. XAUUSD"
                        className="w-full px-3.5 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text uppercase"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                    <label className="space-y-1.5">
                      <span className="mp-muted font-medium">Strategy match (optional)</span>
                      <input
                        list="chk-strats"
                        value={strategyName}
                        onChange={(e) => setStrategyName(e.target.value)}
                        placeholder="e.g. London Breakout"
                        className="w-full px-3.5 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                      />
                      <datalist id="chk-strats">
                        {strategies.map((s) => (
                          <option key={s.id} value={s.name} />
                        ))}
                      </datalist>
                    </label>
                    <label className="space-y-1.5">
                      <span className="mp-muted font-medium">Short description</span>
                      <input
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="When should you run this check?"
                        className="w-full px-3.5 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl mp-surface-2/60 border mp-border-subtle text-xs cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={makeDefault}
                      onChange={(e) => setMakeDefault(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    <span className="mp-text font-medium">
                      Use as my default pre-entry checklist for new journal entries
                    </span>
                  </label>

                  {/* Checklist Items Builder */}
                  <div className="pt-4 border-t mp-border-subtle space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold mp-text">What I need to see before an entry</p>
                        <p className="text-[11px] mp-faint">
                          Add clear checks, optional criteria notes, and order them top to bottom.
                        </p>
                      </div>
                    </div>

                    {/* Composer */}
                    <div className="p-3.5 rounded-xl mp-surface-2/60 border mp-border-subtle space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={newItemLabel}
                          onChange={(e) => setNewItemLabel(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addItem();
                            }
                          }}
                          placeholder="e.g. Liquidity sweep confirmed on M15…"
                          className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg border border-transparent mp-surface mp-text"
                        />
                        <select
                          value={newItemCategory}
                          onChange={(e) => setNewItemCategory(e.target.value as ChecklistCategory)}
                          aria-label="Checklist item category"
                          className="px-2.5 py-2 text-xs rounded-lg border border-transparent mp-surface mp-text"
                        >
                          {CHECKLIST_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={newItemDetail}
                          onChange={(e) => setNewItemDetail(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addItem();
                            }
                          }}
                          placeholder="Optional criteria note shown in your journal (e.g. Wait for body close above level)…"
                          className="flex-1 min-w-[200px] px-3 py-1.5 text-[11px] rounded-lg border border-transparent mp-surface mp-text"
                        />
                        <label className="inline-flex items-center gap-1.5 text-xs mp-muted cursor-pointer px-1 select-none">
                          <input
                            type="checkbox"
                            checked={newItemMandatory}
                            onChange={(e) => setNewItemMandatory(e.target.checked)}
                            className="accent-emerald-600"
                          />
                          <span>Required</span>
                        </label>
                        <button
                          type="button"
                          onClick={addItem}
                          className="px-3.5 py-1.5 text-xs font-medium rounded-lg mp-surface border mp-border hover:opacity-85 cursor-pointer"
                        >
                          Add check
                        </button>
                      </div>
                    </div>

                    {/* Items list */}
                    <div className="divide-y mp-border-subtle border-t border-b mp-border-subtle">
                      {items.length === 0 ? (
                        <p className="py-5 text-xs mp-faint">
                          No checks yet. Add what you must see before entering a trade above.
                        </p>
                      ) : (
                        items.map((item, idx) => (
                          <div key={item.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                            <span className="font-mono text-[11px] mp-faint w-5 pt-0.5 tabular-nums shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>

                            {editingItemId === item.id ? (
                              <div className="flex-1 space-y-2">
                                <div className="flex flex-wrap gap-2">
                                  <input
                                    value={editItemLabel}
                                    onChange={(e) => setEditItemLabel(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        commitEditItem(item.id);
                                      }
                                      if (e.key === 'Escape') setEditingItemId(null);
                                    }}
                                    autoFocus
                                    className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs rounded-lg border mp-border mp-surface mp-text"
                                  />
                                  <select
                                    value={editItemCategory}
                                    onChange={(e) => setEditItemCategory(e.target.value as ChecklistCategory)}
                                    className="px-2 py-1.5 text-xs rounded-lg border mp-border mp-surface mp-text"
                                  >
                                    {CHECKLIST_CATEGORIES.map((cat) => (
                                      <option key={cat} value={cat}>
                                        {cat}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="flex items-center gap-2">
                                  <input
                                    value={editItemDetail}
                                    onChange={(e) => setEditItemDetail(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        commitEditItem(item.id);
                                      }
                                      if (e.key === 'Escape') setEditingItemId(null);
                                    }}
                                    placeholder="Optional criteria note…"
                                    className="flex-1 px-2.5 py-1 text-[11px] rounded-lg border mp-border mp-surface mp-text"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => commitEditItem(item.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg mp-green-bg mp-green font-medium cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>Done</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="mp-text font-medium">{item.label}</span>
                                  {item.category && (
                                    <span className="text-[10px] font-mono mp-faint">{item.category}</span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setItems((prev) =>
                                        prev.map((x, i) => (i === idx ? { ...x, mandatory: !x.mandatory } : x))
                                      )
                                    }
                                    className={`text-[10px] font-mono underline underline-offset-2 cursor-pointer ${
                                      item.mandatory ? 'mp-green' : 'mp-faint'
                                    }`}
                                  >
                                    {item.mandatory ? 'Required' : 'Optional'}
                                  </button>
                                </div>
                                {item.detail && (
                                  <p className="text-[11px] mp-muted leading-relaxed">{item.detail}</p>
                                )}
                              </div>
                            )}

                            {editingItemId !== item.id && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => startEditItem(item)}
                                  className="p-1.5 rounded-lg mp-faint hover:mp-text hover:mp-surface-2 cursor-pointer"
                                  aria-label="Edit check"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveItem(idx, -1)}
                                  disabled={idx === 0}
                                  className="p-1.5 rounded-lg mp-faint hover:mp-text hover:mp-surface-2 disabled:opacity-30 cursor-pointer"
                                  aria-label="Move up"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveItem(idx, 1)}
                                  disabled={idx === items.length - 1}
                                  className="p-1.5 rounded-lg mp-faint hover:mp-text hover:mp-surface-2 disabled:opacity-30 cursor-pointer"
                                  aria-label="Move down"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                                  className="p-1.5 rounded-lg mp-faint hover:mp-red hover:mp-surface-2 cursor-pointer"
                                  aria-label="Remove check"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Footer Save Bar */}
              <div className="px-6 py-4 border-t mp-border-subtle mp-surface-2/35 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] mp-faint">
                  {editing
                    ? 'Saving updates this checklist template in the cloud.'
                    : 'Save to make this checklist available inside your Journal entries.'}
                </p>
                <div className="flex items-center gap-2">
                  {editorMode === 'edit' && items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEditorMode('preview')}
                      className="px-3.5 py-2 text-xs font-medium rounded-xl border mp-border mp-surface hover:mp-surface-2 cursor-pointer"
                    >
                      Preview in Journal
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer disabled:opacity-60"
                    style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
                  >
                    {saving ? 'Saving…' : editing ? 'Save changes' : 'Save checklist'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
