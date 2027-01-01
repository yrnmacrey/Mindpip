import type { JournalEntry } from '../types/mindpip';

const STORAGE_PREFIX = 'trademind_journal_sync_v1:';
const MAX_PENDING_OPS = 250;

export interface PendingAuditItem {
  fieldChanged: string;
  previousValue: string;
  newValue: string;
  reason: string;
}

export interface PendingJournalOp {
  id: string;
  kind: 'create' | 'update';
  /** Plain JSON snapshot of the full entry (ISO timestamps, no FieldValues) */
  snapshot: Partial<JournalEntry>;
  /** Latest coalesced plain JSON patch to send on updateDoc */
  patch: Record<string, unknown>;
  /** Pending audit log entries to write once cloud sync succeeds */
  audits: PendingAuditItem[];
  /** Monotonic revision so older in-flight writes never clear newer edits */
  rev: number;
  queuedAt: string;
  updatedAt: string;
  attempts: number;
  lastError?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Converts data to safe plain JSON (drops undefined, non-finite numbers, and Firestore FieldValues). */
export function toPlainJson<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : null) as unknown as T;
  }
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => toPlainJson(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    // Convert Firestore Timestamp-like objects to ISO strings so localStorage preserves dates cleanly
    if ('toDate' in value && typeof (value as { toDate?: unknown }).toDate === 'function') {
      try {
        return (value as { toDate: () => Date }).toDate().toISOString() as unknown as T;
      } catch {
        return new Date().toISOString() as unknown as T;
      }
    }
    // Strip Firestore FieldValue sentinels (e.g. serverTimestamp())
    if ('_methodName' in value) {
      return undefined as unknown as T;
    }
    if (!isPlainObject(value)) return value;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      const converted = toPlainJson(v);
      if (converted !== undefined) {
        out[k] = converted;
      }
    }
    return out as T;
  }
  return value;
}

function storageKey(uid: string): string {
  return `${STORAGE_PREFIX}${uid}`;
}

export function loadPendingJournalOps(uid: string): PendingJournalOp[] {
  if (!uid) return [];
  try {
    const raw = localStorage.getItem(storageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is PendingJournalOp =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          (item.kind === 'create' || item.kind === 'update') &&
          isPlainObject(item.patch)
      )
      .map((item) => {
        if (
          typeof item.lastError === 'string' &&
          (item.lastError.includes('get-ok-but-update-denied') ||
            item.lastError.includes('keys=') ||
            item.lastError.includes('permission denied on entries/'))
        ) {
          return { ...item, lastError: 'Saved on this device — waiting to sync to the cloud.' };
        }
        return item;
      });
  } catch {
    return [];
  }
}

export function savePendingJournalOps(uid: string, ops: PendingJournalOp[]): boolean {
  if (!uid) return false;
  try {
    if (ops.length === 0) {
      localStorage.removeItem(storageKey(uid));
    } else {
      localStorage.setItem(storageKey(uid), JSON.stringify(ops.slice(-MAX_PENDING_OPS)));
    }
    return true;
  } catch {
    return false;
  }
}

export function upsertPendingJournalOp(
  uid: string,
  params: {
    id: string;
    kind: 'create' | 'update';
    snapshot: Partial<JournalEntry>;
    patch: Record<string, unknown>;
    audit?: PendingAuditItem;
  }
): { ops: PendingJournalOp[]; op: PendingJournalOp } {
  const current = loadPendingJournalOps(uid);
  const now = new Date().toISOString();
  const idx = current.findIndex((item) => item.id === params.id);
  const cleanPatch = toPlainJson(params.patch) || {};
  const cleanSnapshot = toPlainJson(params.snapshot) || {};

  let nextOp: PendingJournalOp;
  let nextOps: PendingJournalOp[];

  if (idx >= 0) {
    const existing = current[idx];
    const nextKind: 'create' | 'update' =
      existing.kind === 'create' || params.kind === 'create' ? 'create' : 'update';
    nextOp = {
      ...existing,
      kind: nextKind,
      snapshot: { ...existing.snapshot, ...cleanSnapshot, id: params.id, updatedAt: now },
      patch: { ...existing.patch, ...cleanPatch },
      audits: params.audit
        ? [...(existing.audits || []).slice(-19), params.audit]
        : existing.audits || [],
      rev: (existing.rev || 0) + 1,
      updatedAt: now,
    };
    nextOps = current.slice();
    nextOps[idx] = nextOp;
  } else {
    nextOp = {
      id: params.id,
      kind: params.kind,
      snapshot: { ...cleanSnapshot, id: params.id, updatedAt: now },
      patch: cleanPatch,
      audits: params.audit ? [params.audit] : [],
      rev: 1,
      queuedAt: now,
      updatedAt: now,
      attempts: 0,
    };
    nextOps = [...current, nextOp];
  }

  savePendingJournalOps(uid, nextOps);
  return { ops: nextOps, op: nextOp };
}

export function markPendingJournalOpFailure(
  uid: string,
  id: string,
  rev: number,
  errorMessage: string
): PendingJournalOp[] {
  const current = loadPendingJournalOps(uid);
  const next = current.map((item) => {
    if (item.id !== id) return item;
    // Keep newer edits' lastError clean only if rev matches; still bump attempts safely
    return {
      ...item,
      attempts: (item.attempts || 0) + 1,
      lastError: item.rev === rev ? errorMessage : item.lastError,
    };
  });
  savePendingJournalOps(uid, next);
  return next;
}

export function dequeuePendingJournalOp(
  uid: string,
  id: string,
  expectedRev?: number
): PendingJournalOp[] {
  const current = loadPendingJournalOps(uid);
  const next = current.filter((item) => {
    if (item.id !== id) return true;
    if (expectedRev !== undefined && item.rev !== expectedRev) return true;
    return false;
  });
  savePendingJournalOps(uid, next);
  return next;
}

/** Merges locally queued creates/updates over cloud entries so unsynced edits survive refreshes. */
export function applyPendingJournalOps(
  cloudEntries: JournalEntry[],
  ops: PendingJournalOp[]
): JournalEntry[] {
  if (ops.length === 0) return cloudEntries;
  const map = new Map<string, JournalEntry>();
  for (const e of cloudEntries) {
    map.set(e.id, e);
  }
  for (const op of ops) {
    const existing = map.get(op.id);
    if (existing) {
      map.set(op.id, {
        ...existing,
        ...(op.patch as Partial<JournalEntry>),
        id: op.id,
        updatedAt: op.updatedAt,
      });
    } else if (op.snapshot && op.snapshot.title) {
      map.set(op.id, {
        ...(op.snapshot as JournalEntry),
        id: op.id,
        createdAt: op.snapshot.createdAt || op.queuedAt,
        updatedAt: op.updatedAt,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
