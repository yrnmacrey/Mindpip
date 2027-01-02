import type {
  ChecklistCategory,
  ChecklistItemDef,
  ChecklistSnapshot,
  ChecklistTemplate,
} from '../types/mindpip';

export const CHECKLIST_CATEGORIES: ChecklistCategory[] = [
  'Market Context',
  'Setup & Trigger',
  'Risk & Size',
  'Mindset',
];

export const CORE_PRE_ENTRY_ITEMS: Array<{
  label: string;
  mandatory: boolean;
  category: ChecklistCategory;
  detail: string;
}> = [
  {
    label: 'Higher-timeframe bias & key levels marked',
    mandatory: true,
    category: 'Market Context',
    detail: 'Confirm H4/H1 trend, liquidity pools, and no conflicting major news.',
  },
  {
    label: 'Entry trigger formed cleanly inside plan',
    mandatory: true,
    category: 'Setup & Trigger',
    detail: 'Wait for candle close / structure break before clicking enter.',
  },
  {
    label: 'Stop-loss, target & position size calculated',
    mandatory: true,
    category: 'Risk & Size',
    detail: 'Hard stop-loss placed at invalidation and risk capped inside daily limit.',
  },
  {
    label: 'Calm, focused & accepting the defined loss',
    mandatory: true,
    category: 'Mindset',
    detail: 'No revenge trading, FOMO, or hesitation about the stop-loss.',
  },
];

function norm(v?: string): string {
  return (v || '').trim().toLowerCase();
}

export type ChecklistMatchReason = 'pair_strategy' | 'strategy' | 'instrument' | 'default' | 'first';

export interface ResolvedChecklist {
  template: ChecklistTemplate;
  reason: ChecklistMatchReason;
}

/**
 * Selects the best pre-entry checklist template for a journal entry.
 * Priority:
 * 1. Exact strategy + instrument match
 * 2. Exact strategy match (no instrument restriction)
 * 3. Exact instrument match (no strategy restriction)
 * 4. User's explicit default checklist (from preferences.defaultChecklistId)
 * 5. First saved template
 */
export function resolvePreEntryChecklist(
  templates: ChecklistTemplate[],
  opts: {
    defaultChecklistId?: string;
    strategyName?: string;
    instrument?: string;
  }
): ResolvedChecklist | null {
  if (!templates || templates.length === 0) return null;
  const strat = norm(opts.strategyName);
  const inst = norm(opts.instrument);

  if (strat && inst) {
    const exact = templates.find((t) => norm(t.strategyName) === strat && norm(t.instrument) === inst);
    if (exact) return { template: exact, reason: 'pair_strategy' };
  }
  if (strat) {
    const byStrat = templates.find((t) => norm(t.strategyName) === strat && !norm(t.instrument));
    if (byStrat) return { template: byStrat, reason: 'strategy' };
  }
  if (inst) {
    const byInst = templates.find((t) => norm(t.instrument) === inst && !norm(t.strategyName));
    if (byInst) return { template: byInst, reason: 'instrument' };
  }
  if (opts.defaultChecklistId) {
    const def = templates.find((t) => t.id === opts.defaultChecklistId);
    if (def) return { template: def, reason: 'default' };
  }
  return { template: templates[0], reason: 'first' };
}

export function sortTemplateItems(items: ChecklistItemDef[]): ChecklistItemDef[] {
  return items.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function buildSnapshotFromTemplate(template: ChecklistTemplate): ChecklistSnapshot {
  return {
    templateId: template.id,
    templateName: template.name,
    capturedAt: new Date().toISOString(),
    items: sortTemplateItems(template.items).map((i) => ({
      id: i.id,
      label: i.label,
      mandatory: i.mandatory,
      checked: false,
      ...(i.category ? { category: i.category } : {}),
      ...(i.detail ? { detail: i.detail } : {}),
    })),
  };
}

/**
 * Merges updated template definitions into an existing journal snapshot while
 * preserving checked states and skip notes for items that match by id or label.
 */
export function syncSnapshotWithTemplate(
  snapshot: ChecklistSnapshot | undefined,
  template: ChecklistTemplate
): ChecklistSnapshot {
  const prevItems = snapshot?.items || [];
  const byId = new Map(prevItems.map((i) => [i.id, i]));
  const byLabel = new Map(prevItems.map((i) => [norm(i.label), i]));

  return {
    templateId: template.id,
    templateName: template.name,
    capturedAt: new Date().toISOString(),
    items: sortTemplateItems(template.items).map((tItem) => {
      const prev = byId.get(tItem.id) || byLabel.get(norm(tItem.label));
      return {
        id: tItem.id,
        label: tItem.label,
        mandatory: tItem.mandatory,
        checked: prev ? prev.checked : false,
        ...(prev?.note ? { note: prev.note } : {}),
        ...(tItem.category ? { category: tItem.category } : {}),
        ...(tItem.detail ? { detail: tItem.detail } : {}),
      };
    }),
  };
}

/**
 * Returns true when a journal entry's snapshot differs from its source template
 * in name, item count, order, label, mandatory flag, category, or criteria detail.
 */
export function hasTemplateDiverged(
  snapshot: ChecklistSnapshot | undefined,
  template: ChecklistTemplate | undefined
): boolean {
  if (!snapshot || !template) return false;
  if (snapshot.templateName !== template.name) return true;
  const sorted = sortTemplateItems(template.items);
  if (snapshot.items.length !== sorted.length) return true;
  for (let i = 0; i < sorted.length; i++) {
    const s = snapshot.items[i];
    const t = sorted[i];
    if (
      s.id !== t.id ||
      s.label !== t.label ||
      s.mandatory !== t.mandatory ||
      (s.category || '') !== (t.category || '') ||
      (s.detail || '') !== (t.detail || '')
    ) {
      return true;
    }
  }
  return false;
}

export function matchReasonLabel(reason: ChecklistMatchReason | null): string | null {
  switch (reason) {
    case 'pair_strategy':
      return 'Matched to pair & strategy';
    case 'strategy':
      return 'Matched to strategy';
    case 'instrument':
      return 'Matched to instrument';
    case 'default':
      return 'Default pre-entry checklist';
    default:
      return null;
  }
}
