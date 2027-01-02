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
  kind: 'create' | 'update' | 'delete';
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

function stableEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) return a === b;
  if (typeof a !== typeof b) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!stableEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a).filter((k) => a[k] !== undefined);
    const keysB = Object.keys(b).filter((k) => b[k] !== undefined);
    if (keysA.length !== keysB.length) return false;
    for (const k of keysA) {
      if (!stableEqual(a[k], b[k])) return false;
    }
    return true;
  }
  return false;
}

/**
 * Computes only the mutable fields that actually changed between two journal entry snapshots.
 * Prevents blasting all 33 fields on every autosave debounce and avoids overwriting sibling edits.
 */
export function diffJournalEntries(
  prev: Partial<JournalEntry> | null | undefined,
  next: Partial<JournalEntry>
): Partial<JournalEntry> {
  const diff: Record<string, unknown> = {};
  const skip = new Set(['id', 'ownerId', 'createdAt', 'updatedAt']);
  const nextPlain = toPlainJson(next) as Record<string, unknown>;
  const prevPlain = (prev ? toPlainJson(prev) : {}) as Record<string, unknown>;

  for (const [k, val] of Object.entries(nextPlain)) {
    if (skip.has(k) || val === undefined) continue;
    if (!prev || !stableEqual(prevPlain[k], val)) {
      diff[k] = val;
    }
  }
  return diff as Partial<JournalEntry>;
}

/** Clamps a string so its UTF-8 byte length never exceeds maxBytes (prevents Firestore Rules string.size() rejections). */
export function clampUtf8(val: string | undefined | null, maxBytes: number): string {
  if (!val) return '';
  const s = String(val);
  if (s.length * 3 <= maxBytes) return s;
  try {
    const encoder = new TextEncoder();
    if (encoder.encode(s).length <= maxBytes) return s;
    let out = '';
    let bytes = 0;
    for (const ch of s) {
      const chBytes = encoder.encode(ch).length;
      if (bytes + chBytes > maxBytes) break;
      out += ch;
      bytes += chBytes;
    }
    return out;
  } catch {
    return s.slice(0, maxBytes);
  }
}

/** Strips any unexpected oversized strings (e.g. accidental data URLs) from attachment/voice metadata lists. */
export function sanitizeMetaArray(val: unknown, maxItems = 30): Record<string, unknown>[] {
  if (!Array.isArray(val)) return [];
  return val
    .slice(0, maxItems)
    .filter((item): item is Record<string, unknown> => isPlainObject(item))
    .map((item) => {
      const clean: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(item)) {
        if (v === undefined) continue;
        // Never allow inline base64/data URLs inside Firestore journal metadata docs
        if (typeof v === 'string' && v.startsWith('data:') && v.length > 500) continue;
        if (typeof v === 'string') {
          clean[k] = k === 'transcript' ? clampUtf8(v, 8000) : clampUtf8(v, 500);
        } else if (typeof v === 'number') {
          clean[k] = Number.isFinite(v) ? v : null;
        } else if (typeof v === 'boolean' || v === null) {
          clean[k] = v;
        }
      }
      return clean;
    });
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
          item.id.length > 0 &&
          (item.kind === 'create' || item.kind === 'update' || item.kind === 'delete') &&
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
    kind: 'create' | 'update' | 'delete';
    snapshot: Partial<JournalEntry>;
    patch: Record<string, unknown>;
    audit?: PendingAuditItem;
  }
): { ops: PendingJournalOp[]; op: PendingJournalOp | null } {
  const current = loadPendingJournalOps(uid);
  const now = new Date().toISOString();
  const idx = current.findIndex((item) => item.id === params.id);
  const cleanPatch = toPlainJson(params.patch) || {};
  const cleanSnapshot = toPlainJson(params.snapshot) || {};

  // Deleting a local-only entry that was never created in the cloud cancels the op cleanly
  if (params.kind === 'delete') {
    if (idx >= 0 && current[idx].kind === 'create') {
      const nextOps = current.filter((item) => item.id !== params.id);
      savePendingJournalOps(uid, nextOps);
      return { ops: nextOps, op: null };
    }
    const delOp: PendingJournalOp = {
      id: params.id,
      kind: 'delete',
      snapshot: { id: params.id },
      patch: {},
      audits: [],
      rev: idx >= 0 ? (current[idx].rev || 0) + 1 : 1,
      queuedAt: idx >= 0 ? current[idx].queuedAt : now,
      updatedAt: now,
      attempts: 0,
    };
    const nextOps = idx >= 0 ? current.map((o, i) => (i === idx ? delOp : o)) : [...current, delOp];
    savePendingJournalOps(uid, nextOps);
    return { ops: nextOps, op: delOp };
  }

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

/** Merges locally queued creates/updates/deletes over cloud entries so unsynced edits survive refreshes. */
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
    if (op.kind === 'delete') {
      map.delete(op.id);
      continue;
    }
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
