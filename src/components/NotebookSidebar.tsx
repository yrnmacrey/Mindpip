import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  BookOpen,
  Star,
  Clock,
  FolderPlus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Check,
  X,
  PanelLeftClose,
  Search,
  Brain,
  Library,
  Compass,
  FileText,
} from 'lucide-react';
import type { JournalEntry, Notebook, NotebookCategory, Section } from '../types/mindpip';

export type ShelfScope =
  | { kind: 'all' }
  | { kind: 'favorites' }
  | { kind: 'recent' }
  | { kind: 'notebook'; id: string }
  | { kind: 'section'; notebookId: string; id: string };

interface NotebookSidebarProps {
  notebooks: Notebook[];
  sections: Section[];
  entries: JournalEntry[];
  recentIds: string[];
  selectedEntryId: string | null;
  scope: ShelfScope;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectScope: (scope: ShelfScope) => void;
  onOpenPage: (entry: JournalEntry) => void;
  onCreateNotebook: (title: string, category: NotebookCategory) => Promise<void>;
  onUpdateNotebook: (id: string, patch: Partial<Notebook>) => Promise<void>;
  onDeleteNotebook: (id: string) => Promise<void>;
  onCreateSection: (notebookId: string, title: string) => Promise<void>;
  onUpdateSection: (id: string, patch: Partial<Section>) => Promise<void>;
  onDeleteSection: (id: string) => Promise<void>;
  onCreatePageInSection: (notebookId: string, sectionId: string) => Promise<void>;
  onCollapse: () => void;
}

const CATEGORY_ICON: Record<NotebookCategory, typeof BookOpen> = {
  trading: BookOpen,
  psychology: Brain,
  strategies: Compass,
  learning: Library,
  general: FileText,
};

export function NotebookSidebar({
  notebooks,
  sections,
  entries,
  recentIds,
  selectedEntryId,
  scope,
  searchQuery,
  onSearchChange,
  onSelectScope,
  onOpenPage,
  onCreateNotebook,
  onUpdateNotebook,
  onDeleteNotebook,
  onCreateSection,
  onUpdateSection,
  onDeleteSection,
  onCreatePageInSection,
  onCollapse,
}: NotebookSidebarProps) {
  const sortedNotebooks = useMemo(
    () => [...notebooks].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [notebooks]
  );

  const [expandedNb, setExpandedNb] = useState<Record<string, boolean>>({});
  const [expandedSec, setExpandedSec] = useState<Record<string, boolean>>({});
  const [addingNb, setAddingNb] = useState(false);
  const [newNbTitle, setNewNbTitle] = useState('');
  const [newNbCat, setNewNbCat] = useState<NotebookCategory>('trading');
  const [addingSecFor, setAddingSecFor] = useState<string | null>(null);
  const [newSecTitle, setNewSecTitle] = useState('');
  const [editingNbId, setEditingNbId] = useState<string | null>(null);
  const [editNbTitle, setEditNbTitle] = useState('');
  const [editingSecId, setEditingSecId] = useState<string | null>(null);
  const [editSecTitle, setEditSecTitle] = useState('');

  const favoriteCount = useMemo(() => entries.filter((e) => e.isFavorite).length, [entries]);
  const recentEntries = useMemo(
    () => recentIds.map((id) => entries.find((e) => e.id === id)).filter(Boolean).slice(0, 6) as JournalEntry[],
    [recentIds, entries]
  );

  const isNbExpanded = (id: string) => expandedNb[id] ?? true;
  const isSecExpanded = (id: string) => expandedSec[id] ?? false;

  const handleAddNotebook = async () => {
    const title = newNbTitle.trim();
    if (!title) return;
    await onCreateNotebook(title, newNbCat);
    setNewNbTitle('');
    setAddingNb(false);
  };

  const handleAddSection = async (nbId: string) => {
    const title = newSecTitle.trim();
    if (!title) return;
    await onCreateSection(nbId, title);
    setNewSecTitle('');
    setAddingSecFor(null);
    setExpandedNb((prev) => ({ ...prev, [nbId]: true }));
  };

  const reorderNotebook = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= sortedNotebooks.length) return;
    const a = sortedNotebooks[idx];
    const b = sortedNotebooks[targetIdx];
    await Promise.all([
      onUpdateNotebook(a.id, { sortOrder: targetIdx }),
      onUpdateNotebook(b.id, { sortOrder: idx }),
    ]);
  };

  const reorderSection = async (nbSections: Section[], idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= nbSections.length) return;
    const a = nbSections[idx];
    const b = nbSections[targetIdx];
    await Promise.all([
      onUpdateSection(a.id, { sortOrder: targetIdx }),
      onUpdateSection(b.id, { sortOrder: idx }),
    ]);
  };

  const scopeActive = (kind: ShelfScope['kind'], id?: string) => {
    if (scope.kind !== kind) return false;
    if (kind === 'notebook') return (scope as { kind: 'notebook'; id: string }).id === id;
    if (kind === 'section') return (scope as { kind: 'section'; id: string }).id === id;
    return true;
  };

  return (
    <aside className="w-64 shrink-0 border-r mp-border-subtle mp-surface flex flex-col min-h-0 h-full select-none">
      {/* Sidebar Header */}
      <div className="px-3.5 py-3 border-b mp-border-subtle flex items-center justify-between gap-2">
        <span className="font-book text-sm font-semibold mp-text">Notebooks</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setAddingNb((v) => !v)}
            className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
            title="New notebook"
            aria-label="New notebook"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onCollapse}
            className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
            title="Collapse notebooks"
            aria-label="Collapse notebooks"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Search */}
      <div className="px-3 py-2.5 border-b mp-border-subtle">
        <div className="relative">
          <Search className="w-3.5 h-3.5 mp-faint absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search pages…"
            className="w-full pl-8 pr-6 py-1.5 text-xs rounded-lg border border-transparent mp-surface-2 mp-text"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 mp-faint hover:mp-text cursor-pointer"
              aria-label="Clear page search"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Tree */}
      <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
        {/* New Notebook Creator */}
        {addingNb && (
          <div className="mx-1 p-2.5 rounded-xl mp-surface-2 space-y-2">
            <input
              value={newNbTitle}
              onChange={(e) => setNewNbTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleAddNotebook();
                if (e.key === 'Escape') setAddingNb(false);
              }}
              placeholder="Notebook name…"
              autoFocus
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-transparent mp-surface mp-text"
            />
            <select
              value={newNbCat}
              onChange={(e) => setNewNbCat(e.target.value as NotebookCategory)}
              className="w-full px-2.5 py-1 text-xs rounded-lg border border-transparent mp-surface mp-text"
            >
              <option value="trading">Trading Journal</option>
              <option value="psychology">Psychology</option>
              <option value="strategies">Strategies</option>
              <option value="learning">Learning</option>
              <option value="general">General</option>
            </select>
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setAddingNb(false)}
                className="px-2 py-1 text-[11px] mp-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleAddNotebook()}
                className="px-2.5 py-1 text-[11px] font-semibold rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
              >
                Add
              </button>
            </div>
          </div>
        )}

        {/* Quick Views */}
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => onSelectScope({ kind: 'all' })}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs rounded-lg transition-colors cursor-pointer ${
              scopeActive('all') ? 'mp-green-bg font-medium' : 'mp-muted hover:mp-text hover:mp-surface-2/60'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>All books</span>
            </span>
            <span className="text-[11px] tabular-nums opacity-70">{entries.length}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectScope({ kind: 'favorites' })}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs rounded-lg transition-colors cursor-pointer ${
              scopeActive('favorites') ? 'mp-green-bg font-medium' : 'mp-muted hover:mp-text hover:mp-surface-2/60'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Star className="w-3.5 h-3.5 shrink-0" />
              <span>Favourites</span>
            </span>
            <span className="text-[11px] tabular-nums opacity-70">{favoriteCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectScope({ kind: 'recent' })}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs rounded-lg transition-colors cursor-pointer ${
              scopeActive('recent') ? 'mp-green-bg font-medium' : 'mp-muted hover:mp-text hover:mp-surface-2/60'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Recently opened</span>
            </span>
            <span className="text-[11px] tabular-nums opacity-70">{recentEntries.length}</span>
          </button>
        </div>

        {/* Notebooks Hierarchy */}
        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[11px] font-medium mp-faint">Your notebooks</p>

          {sortedNotebooks.length === 0 ? (
            <p className="px-2.5 py-2 text-[11px] mp-faint">
              Create your first notebook with the + button above.
            </p>
          ) : (
            sortedNotebooks.map((nb, nbIdx) => {
              const Icon = CATEGORY_ICON[nb.category] || BookOpen;
              const open = isNbExpanded(nb.id);
              const nbSections = sections
                .filter((s) => s.notebookId === nb.id)
                .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
              const nbEntryCount = entries.filter((e) => e.notebookId === nb.id).length;

              return (
                <div key={nb.id} className="space-y-0.5">
                  {/* Notebook Row */}
                  <div
                    className={`group flex items-center gap-1 px-1.5 py-1.5 rounded-lg text-xs transition-colors ${
                      scopeActive('notebook', nb.id) ? 'mp-green-bg font-semibold' : 'mp-text hover:mp-surface-2/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedNb((prev) => ({ ...prev, [nb.id]: !open }))}
                      className="p-0.5 mp-faint hover:mp-text cursor-pointer shrink-0"
                      aria-label={open ? 'Collapse notebook' : 'Expand notebook'}
                    >
                      {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    </button>

                    {editingNbId === nb.id ? (
                      <div className="flex items-center gap-1 flex-1 min-w-0">
                        <input
                          value={editNbTitle}
                          onChange={(e) => setEditNbTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && editNbTitle.trim()) {
                              void onUpdateNotebook(nb.id, { title: editNbTitle.trim() });
                              setEditingNbId(null);
                            }
                            if (e.key === 'Escape') setEditingNbId(null);
                          }}
                          autoFocus
                          className="w-full px-1.5 py-0.5 text-xs rounded mp-surface border mp-border mp-text"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (editNbTitle.trim()) void onUpdateNotebook(nb.id, { title: editNbTitle.trim() });
                            setEditingNbId(null);
                          }}
                          className="p-0.5 mp-green cursor-pointer"
                          aria-label="Save notebook name"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectScope({ kind: 'notebook', id: nb.id });
                            setExpandedNb((prev) => ({ ...prev, [nb.id]: true }));
                          }}
                          className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer"
                        >
                          <Icon className="w-3.5 h-3.5 mp-green shrink-0" />
                          <span className="truncate">{nb.title}</span>
                        </button>
                        <span className="text-[10px] mp-faint tabular-nums group-hover:hidden">
                          {nbEntryCount}
                        </span>
                        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setAddingSecFor(nb.id);
                              setNewSecTitle('');
                              setExpandedNb((prev) => ({ ...prev, [nb.id]: true }));
                            }}
                            title="Add section"
                            aria-label="Add section"
                            className="p-0.5 rounded mp-faint hover:mp-green cursor-pointer"
                          >
                            <FolderPlus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNbId(nb.id);
                              setEditNbTitle(nb.title);
                            }}
                            title="Rename notebook"
                            aria-label="Rename notebook"
                            className="p-0.5 rounded mp-faint hover:mp-text cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          {nbIdx > 0 && (
                            <button
                              type="button"
                              onClick={() => void reorderNotebook(nbIdx, -1)}
                              title="Move up"
                              aria-label="Move notebook up"
                              className="p-0.5 rounded mp-faint hover:mp-text cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                          )}
                          {nbIdx < sortedNotebooks.length - 1 && (
                            <button
                              type="button"
                              onClick={() => void reorderNotebook(nbIdx, 1)}
                              title="Move down"
                              aria-label="Move notebook down"
                              className="p-0.5 rounded mp-faint hover:mp-text cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          )}
                          {sortedNotebooks.length > 1 && nbEntryCount === 0 && (
                            <button
                              type="button"
                              onClick={() => void onDeleteNotebook(nb.id)}
                              title="Delete empty notebook"
                              aria-label="Delete notebook"
                              className="p-0.5 rounded mp-faint hover:mp-red cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Sections List */}
                  {open && (
                    <div className="pl-4 space-y-0.5">
                      {addingSecFor === nb.id && (
                        <div className="flex items-center gap-1 px-1 py-1">
                          <input
                            value={newSecTitle}
                            onChange={(e) => setNewSecTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleAddSection(nb.id);
                              if (e.key === 'Escape') setAddingSecFor(null);
                            }}
                            placeholder="Section name…"
                            autoFocus
                            className="w-full px-2 py-1 text-[11px] rounded-md border border-transparent mp-surface-2 mp-text"
                          />
                          <button
                            type="button"
                            onClick={() => void handleAddSection(nb.id)}
                            className="p-1 mp-green cursor-pointer"
                            aria-label="Save section"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingSecFor(null)}
                            className="p-1 mp-faint cursor-pointer"
                            aria-label="Cancel section"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                      {nbSections.map((sec, secIdx) => {
                        const secPages = entries
                          .filter((e) => e.sectionId === sec.id)
                          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
                        const secOpen = isSecExpanded(sec.id);

                        return (
                          <div key={sec.id} className="space-y-0.5">
                            <div
                              className={`group flex items-center gap-1 px-1.5 py-1 rounded-lg text-[12px] transition-colors ${
                                scopeActive('section', sec.id) ? 'mp-surface-2 font-medium mp-text' : 'mp-muted hover:mp-text hover:mp-surface-2/50'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setExpandedSec((prev) => ({ ...prev, [sec.id]: !secOpen }))}
                                className="p-0.5 mp-faint hover:mp-text cursor-pointer shrink-0"
                                aria-label={secOpen ? 'Collapse section' : 'Expand section'}
                              >
                                {secOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                              </button>

                              {editingSecId === sec.id ? (
                                <div className="flex items-center gap-1 flex-1 min-w-0">
                                  <input
                                    value={editSecTitle}
                                    onChange={(e) => setEditSecTitle(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' && editSecTitle.trim()) {
                                        void onUpdateSection(sec.id, { title: editSecTitle.trim() });
                                        setEditingSecId(null);
                                      }
                                      if (e.key === 'Escape') setEditingSecId(null);
                                    }}
                                    autoFocus
                                    className="w-full px-1.5 py-0.5 text-[11px] rounded mp-surface border mp-border mp-text"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (editSecTitle.trim()) void onUpdateSection(sec.id, { title: editSecTitle.trim() });
                                      setEditingSecId(null);
                                    }}
                                    className="p-0.5 mp-green cursor-pointer"
                                    aria-label="Save section name"
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSelectScope({ kind: 'section', notebookId: nb.id, id: sec.id });
                                      setExpandedSec((prev) => ({ ...prev, [sec.id]: true }));
                                    }}
                                    className="flex-1 min-w-0 text-left truncate cursor-pointer"
                                  >
                                    {sec.title}
                                  </button>
                                  <span className="text-[10px] mp-faint tabular-nums group-hover:hidden">
                                    {secPages.length}
                                  </span>
                                  <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => void onCreatePageInSection(nb.id, sec.id)}
                                      title="New page here"
                                      aria-label="New page in section"
                                      className="p-0.5 rounded mp-faint hover:mp-green cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingSecId(sec.id);
                                        setEditSecTitle(sec.title);
                                      }}
                                      title="Rename section"
                                      aria-label="Rename section"
                                      className="p-0.5 rounded mp-faint hover:mp-text cursor-pointer"
                                    >
                                      <Pencil className="w-2.5 h-2.5" />
                                    </button>
                                    {secIdx > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => void reorderSection(nbSections, secIdx, -1)}
                                        title="Move up"
                                        aria-label="Move section up"
                                        className="p-0.5 rounded mp-faint hover:mp-text cursor-pointer"
                                      >
                                        <ArrowUp className="w-2.5 h-2.5" />
                                      </button>
                                    )}
                                    {secIdx < nbSections.length - 1 && (
                                      <button
                                        type="button"
                                        onClick={() => void reorderSection(nbSections, secIdx, 1)}
                                        title="Move down"
                                        aria-label="Move section down"
                                        className="p-0.5 rounded mp-faint hover:mp-text cursor-pointer"
                                      >
                                        <ArrowDown className="w-2.5 h-2.5" />
                                      </button>
                                    )}
                                    {secPages.length === 0 && (
                                      <button
                                        type="button"
                                        onClick={() => void onDeleteSection(sec.id)}
                                        title="Delete empty section"
                                        aria-label="Delete section"
                                        className="p-0.5 rounded mp-faint hover:mp-red cursor-pointer"
                                      >
                                        <Trash2 className="w-2.5 h-2.5" />
                                      </button>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>

                            {secOpen && secPages.length > 0 && (
                              <div className="pl-4 space-y-0.5">
                                {secPages.map((pg) => (
                                  <button
                                    key={pg.id}
                                    type="button"
                                    onClick={() => onOpenPage(pg)}
                                    className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-md text-[11px] text-left transition-colors cursor-pointer ${
                                      selectedEntryId === pg.id ? 'mp-green-bg font-medium' : 'mp-faint hover:mp-text hover:mp-surface-2/40'
                                    }`}
                                  >
                                    <span className="truncate">{pg.title}</span>
                                    {pg.isFavorite && <Star className="w-2.5 h-2.5 text-amber-400 shrink-0" fill="currentColor" />}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Subtle footer tip */}
      <div className="px-3.5 py-2.5 border-t mp-border-subtle">
        <button
          type="button"
          onClick={() => setAddingNb(true)}
          className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium rounded-lg mp-surface-2 mp-muted hover:mp-text cursor-pointer transition-colors"
        >
          <Plus className="w-3 h-3" />
          <span>New notebook</span>
        </button>
      </div>
    </aside>
  );
}
