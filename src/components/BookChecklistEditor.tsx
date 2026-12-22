import { useState } from 'react';
import { CheckSquare, Square, Trash2, ArrowUp, ArrowDown, Pencil, Check, BookmarkPlus } from 'lucide-react';
import type { ChecklistSnapshot, ChecklistTemplate } from '../types/mindpip';
import { makeId } from '../lib/firebase';

interface BookChecklistEditorProps {
  snapshot: ChecklistSnapshot | undefined;
  templates: ChecklistTemplate[];
  strategyName?: string;
  instrument?: string;
  onChange: (next: ChecklistSnapshot, immediate?: boolean) => void;
  onSaveAsTemplate: (name: string, items: ChecklistSnapshot['items']) => Promise<void>;
}

export function BookChecklistEditor({
  snapshot,
  templates,
  strategyName,
  instrument,
  onChange,
  onSaveAsTemplate,
}: BookChecklistEditorProps) {
  const [newText, setNewText] = useState('');
  const [newMandatory, setNewMandatory] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplNotice, setTplNotice] = useState<string | null>(null);

  const items = snapshot?.items || [];
  const checked = items.filter((i) => i.checked).length;
  const mand = items.filter((i) => i.mandatory);
  const mandChecked = mand.filter((i) => i.checked).length;
  const pct = items.length > 0 ? Math.round((checked / items.length) * 100) : 0;

  const ensureSnapshot = (nextItems: ChecklistSnapshot['items']): ChecklistSnapshot => ({
    ...(snapshot?.templateId ? { templateId: snapshot.templateId } : {}),
    templateName: snapshot?.templateName || 'Entry Confirmations',
    capturedAt: snapshot?.capturedAt || new Date().toISOString(),
    items: nextItems,
  });

  const applyTemplate = (templateId: string) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    onChange(
      {
        templateId: tpl.id,
        templateName: tpl.name,
        capturedAt: new Date().toISOString(),
        items: tpl.items
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((i) => ({ id: i.id, label: i.label, mandatory: i.mandatory, checked: false })),
      },
      true
    );
  };

  const handleAdd = () => {
    const label = newText.trim().slice(0, 180);
    if (!label) return;
    onChange(
      ensureSnapshot([
        ...items,
        { id: makeId('cfm'), label, mandatory: newMandatory, checked: false },
      ]),
      true
    );
    setNewText('');
  };

  const handleToggle = (idx: number) => {
    onChange(
      ensureSnapshot(items.map((x, i) => (i === idx ? { ...x, checked: !x.checked } : x))),
      true
    );
  };

  const handleSaveEdit = (id: string) => {
    const trimmed = editLabel.trim().slice(0, 180);
    if (trimmed) {
      onChange(
        ensureSnapshot(items.map((x) => (x.id === id ? { ...x, label: trimmed } : x))),
        true
      );
    }
    setEditingId(null);
  };

  const handleToggleMandatory = (id: string) => {
    onChange(
      ensureSnapshot(items.map((x) => (x.id === id ? { ...x, mandatory: !x.mandatory } : x))),
      true
    );
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onChange(ensureSnapshot(copy), true);
  };

  const handleDelete = (id: string) => {
    onChange(ensureSnapshot(items.filter((x) => x.id !== id)), true);
  };

  const handleSaveTemplate = async () => {
    const name = tplName.trim() || `${strategyName || instrument || 'Custom'} Checklist`;
    if (items.length === 0) return;
    setSavingTpl(true);
    try {
      await onSaveAsTemplate(name, items);
      setTplName('');
      setSavingTpl(false);
      setTplNotice(`Saved template "${name}"`);
      window.setTimeout(() => setTplNotice(null), 2600);
    } catch {
      setSavingTpl(false);
    }
  };

  return (
    <div className="mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow-sm">
      {/* Header + Progress Bar */}
      <div className="px-5 py-4 border-b mp-border-subtle space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold mp-text">
              {snapshot?.templateName || 'Trading Checklist'}
            </p>
            <p className="text-[11px] font-mono tabular-nums mp-faint">
              {checked}/{items.length} completed
              {mand.length > 0 ? ` · ${mandChecked}/${mand.length} mandatory` : ''}
              {items.length > 0 ? ` · ${pct}%` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {templates.length > 0 && (
              <select
                onChange={(e) => {
                  if (e.target.value) applyTemplate(e.target.value);
                  e.target.value = '';
                }}
                defaultValue=""
                aria-label="Load checklist template"
                className="text-xs px-3 py-1.5 rounded-lg border border-transparent mp-surface-2 mp-text"
              >
                <option value="">Load template…</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Satisfying thin progress bar */}
        <div className="h-1.5 w-full rounded-full mp-surface-2 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              backgroundColor: 'var(--mp-green)',
            }}
          />
        </div>
        {items.length > 0 && checked === items.length && (
          <p className="text-xs mp-green font-medium">
            All checklist confirmations complete — disciplined preparation locked in.
          </p>
        )}
      </div>

      {/* Checklist Rows */}
      {items.length === 0 ? (
        <div className="p-6 text-xs mp-faint">
          No checklist items yet. Add your confirmations below or load a saved template.
        </div>
      ) : (
        <div className="divide-y mp-border-subtle">
          {items.map((item, idx) => (
            <div key={item.id} className="group px-5 py-3.5 space-y-2 hover:mp-surface-2/30 transition-colors">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => handleToggle(idx)}
                  className="mt-0.5 shrink-0 cursor-pointer"
                  aria-label={item.checked ? 'Uncheck item' : 'Check item'}
                >
                  {item.checked ? (
                    <CheckSquare className="w-5 h-5 mp-green mp-check-pop" />
                  ) : (
                    <Square className="w-5 h-5 mp-faint hover:mp-text" />
                  )}
                </button>

                {editingId === item.id ? (
                  <div className="flex-1 flex items-center gap-1.5">
                    <input
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveEdit(item.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      className="flex-1 px-2.5 py-1 text-xs rounded-lg border mp-border mp-surface mp-text"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(item.id)}
                      className="p-1 mp-green cursor-pointer"
                      aria-label="Save confirmation label"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleToggle(idx)}
                    className={`flex-1 text-left text-sm leading-snug cursor-pointer ${
                      item.checked ? 'mp-text font-medium line-through decoration-[var(--mp-green)]/40' : 'mp-muted'
                    }`}
                  >
                    <span>{item.label}</span>
                  </button>
                )}

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleMandatory(item.id)}
                    className={`px-2 py-0.5 text-[10px] font-mono rounded-md cursor-pointer transition-colors ${
                      item.mandatory ? 'mp-green-bg' : 'mp-faint hover:mp-surface-2'
                    }`}
                    title="Toggle mandatory or optional"
                  >
                    {item.mandatory ? 'Required' : 'Optional'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id);
                      setEditLabel(item.label);
                    }}
                    className="p-1 rounded-md mp-faint hover:mp-text hover:mp-surface-2 opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer transition-opacity"
                    aria-label="Edit item"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleMove(idx, -1)}
                      className="p-1 rounded-md mp-faint hover:mp-text hover:mp-surface-2 opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer transition-opacity"
                      aria-label="Move item up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                  )}
                  {idx < items.length - 1 && (
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 1)}
                      className="p-1 rounded-md mp-faint hover:mp-text hover:mp-surface-2 opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer transition-opacity"
                      aria-label="Move item down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="p-1 rounded-md mp-faint hover:mp-red hover:mp-surface-2 cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {!item.checked && item.mandatory && (
                <input
                  value={item.note || ''}
                  onChange={(e) => {
                    onChange(
                      ensureSnapshot(items.map((x, i) => (i === idx ? { ...x, note: e.target.value } : x)))
                    );
                  }}
                  placeholder="Optional note if skipped…"
                  className="ml-8 w-[calc(100%-2rem)] px-3 py-1.5 text-xs rounded-lg border border-transparent mp-surface-2 mp-text"
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add item + Save as Template */}
      <div className="p-4 border-t mp-border-subtle mp-surface-2/40 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="Add checklist item (e.g. Structure break on M15)…"
            className="flex-1 min-w-[200px] px-3.5 py-2 text-xs rounded-xl border border-transparent mp-surface mp-text"
          />
          <label className="inline-flex items-center gap-1.5 text-xs mp-muted cursor-pointer select-none px-1">
            <input
              type="checkbox"
              checked={newMandatory}
              onChange={(e) => setNewMandatory(e.target.checked)}
              className="accent-emerald-600"
            />
            <span>Required</span>
          </label>
          <button
            type="button"
            onClick={handleAdd}
            className="px-3.5 py-2 text-xs font-medium rounded-xl mp-surface border mp-border hover:opacity-85 cursor-pointer"
          >
            Add item
          </button>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t mp-border-subtle text-xs">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
              <BookmarkPlus className="w-3.5 h-3.5 mp-faint shrink-0" />
              <input
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder={`Save as template (e.g. ${strategyName || 'Breakout Setup'})`}
                className="flex-1 min-w-[160px] max-w-xs px-2.5 py-1 text-[11px] rounded-lg border border-transparent mp-surface mp-text"
              />
              <button
                type="button"
                disabled={savingTpl}
                onClick={() => void handleSaveTemplate()}
                className="px-3 py-1 text-[11px] font-medium rounded-lg mp-surface border mp-border hover:mp-green-border cursor-pointer disabled:opacity-50"
              >
                {savingTpl ? 'Saving…' : 'Save template'}
              </button>
            </div>
            {tplNotice && <span className="text-[11px] mp-green">{tplNotice}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
