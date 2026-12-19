import { useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { ChecklistItemDef, ChecklistTemplate } from '../types/mindpip';
import { makeId } from '../lib/firebase';

export function ChecklistsView() {
  const { checklists, saveChecklist, deleteChecklist, strategies } = useApp();
  const [editing, setEditing] = useState<ChecklistTemplate | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [strategyName, setStrategyName] = useState('');
  const [instrument, setInstrument] = useState('');
  const [items, setItems] = useState<ChecklistItemDef[]>([]);
  const [newItemLabel, setNewItemLabel] = useState('');
  const [newItemMandatory, setNewItemMandatory] = useState(true);

  const startNew = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setStrategyName('');
    setInstrument('');
    setItems([]);
  };

  const loadTemplate = (tpl: ChecklistTemplate) => {
    setEditing(tpl);
    setName(tpl.name);
    setDescription(tpl.description || '');
    setStrategyName(tpl.strategyName || '');
    setInstrument(tpl.instrument || '');
    setItems([...tpl.items].sort((a, b) => a.order - b.order));
  };

  const addItem = () => {
    if (!newItemLabel.trim()) return;
    setItems((prev) => [
      ...prev,
      { id: makeId('ci'), label: newItemLabel.trim(), mandatory: newItemMandatory, order: prev.length },
    ]);
    setNewItemLabel('');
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await saveChecklist({
      id: editing?.id,
      name: name.trim(),
      description,
      strategyName,
      instrument: instrument.toUpperCase(),
      items: items.map((x, i) => ({ ...x, order: i })),
    });
    startNew();
  };

  return (
    <div className="h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b mp-border-subtle">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">My Checklists</h1>
            <p className="text-xs mp-muted">
              Build reusable confirmation templates. Updating a template never rewrites historical trade checklist snapshots.
            </p>
          </div>
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full border mp-border mp-surface mp-shadow-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New template</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider mp-muted">Saved templates ({checklists.length})</h2>
            {checklists.length === 0 ? (
              <p className="text-xs mp-faint">No checklist templates yet.</p>
            ) : (
              <div className="mp-surface border mp-border rounded-2xl overflow-hidden mp-shadow-sm divide-y mp-border-subtle">
                {checklists.map((c) => (
                  <div key={c.id} className="p-4 flex items-start justify-between gap-3 hover:mp-surface-2/40 transition-colors">
                    <button
                      type="button"
                      onClick={() => loadTemplate(c)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="text-sm font-medium truncate">{c.name}</p>
                      <p className="text-[11px] font-mono mp-faint mt-0.5">
                        {c.items.length} items · {c.items.filter((i) => i.mandatory).length} mandatory
                        {c.instrument ? ` · ${c.instrument}` : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteChecklist(c.id)}
                      className="p-1 mp-faint hover:mp-red cursor-pointer"
                      aria-label="Delete template"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSave} className="lg:col-span-7 mp-surface border mp-border rounded-2xl p-6 mp-shadow-sm space-y-4">
            <h2 className="text-sm font-semibold">{editing ? `Edit: ${editing.name}` : 'Create checklist template'}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1.5">
                <span className="mp-muted">Template name</span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. XAUUSD London Breakout"
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                />
              </label>
              <label className="space-y-1.5">
                <span className="mp-muted">Instrument (optional)</span>
                <input
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value)}
                  placeholder="XAUUSD"
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 font-mono mp-text uppercase"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1.5">
                <span className="mp-muted">Strategy link (optional)</span>
                <input
                  list="chk-strats"
                  value={strategyName}
                  onChange={(e) => setStrategyName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                />
                <datalist id="chk-strats">
                  {strategies.map((s) => <option key={s.id} value={s.name} />)}
                </datalist>
              </label>
              <label className="space-y-1.5">
                <span className="mp-muted">Description</span>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-transparent mp-surface-2 mp-text"
                />
              </label>
            </div>

            <div className="pt-3 border-t mp-border-subtle space-y-3">
              <p className="text-xs font-semibold">Checklist items</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={newItemLabel}
                  onChange={(e) => setNewItemLabel(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addItem())}
                  placeholder="Add confirmation or risk check…"
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-xl border border-transparent mp-surface-2 mp-text"
                />
                <label className="inline-flex items-center gap-1.5 text-xs mp-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newItemMandatory}
                    onChange={(e) => setNewItemMandatory(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  <span>Mandatory</span>
                </label>
                <button
                  type="button"
                  onClick={addItem}
                  className="px-3.5 py-2 text-xs font-medium rounded-full mp-surface-2 hover:opacity-85 cursor-pointer"
                >
                  Add
                </button>
              </div>

              <div className="divide-y mp-border-subtle border-t border-b mp-border-subtle">
                {items.length === 0 ? (
                  <p className="py-4 text-xs mp-faint">Add items above to build this template.</p>
                ) : (
                  items.map((item, idx) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <span>{item.label}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, mandatory: !x.mandatory } : x)))
                          }
                          className={`ml-2 text-[10px] font-mono underline cursor-pointer ${
                            item.mandatory ? 'mp-green' : 'mp-faint'
                          }`}
                        >
                          {item.mandatory ? 'Mandatory' : 'Optional'}
                        </button>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" onClick={() => moveItem(idx, -1)} className="p-1 mp-faint hover:mp-text cursor-pointer" aria-label="Move up">
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button type="button" onClick={() => moveItem(idx, 1)} className="p-1 mp-faint hover:mp-text cursor-pointer" aria-label="Move down">
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 mp-faint hover:mp-red cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              type="submit"
              className="px-4 py-2.5 text-xs font-semibold rounded-xl mp-shadow-sm cursor-pointer"
              style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
            >
              {editing ? 'Update template' : 'Save template'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
