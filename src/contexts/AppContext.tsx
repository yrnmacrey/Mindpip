import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut as firebaseSignOut,
  type ActionCodeSettings,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  limit,
  serverTimestamp,
  orderBy,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  makeId,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { clampStr, todayISO } from '../lib/format';
import {
  applyPendingJournalOps,
  clampUtf8,
  dequeuePendingJournalOp,
  loadPendingJournalOps,
  markPendingJournalOpFailure,
  sanitizeMetaArray,
  upsertPendingJournalOp,
  type PendingJournalOp,
} from '../lib/journalSyncQueue';
import {
  DEVELOPER_EMAIL,
  type AccountFilter,
  type AiReview,
  type AuditLog,
  type CalendarDay,
  type ChangelogItem,
  type ChecklistTemplate,
  type GrowthSnapshot,
  type JournalEntry,
  type Notebook,
  type PageTemplate,
  type PsychCheckIn,
  type Section,
  type StrategyDoc,
  type SystemLog,
  type SystemStatus,
  type ThemeMode,
  type TradeSession,
  type UserPreferences,
  type WeeklyPlan,
} from '../types/mindpip';

const DEFAULT_SYSTEM_STATUS: SystemStatus = {
  mode: 'live',
  maintenanceTitle: 'TradeMind is temporarily offline for updates',
  maintenanceMessage:
    'We are performing scheduled updates and integrity checks. All journal entries, checklists, and psychology records remain safely stored.',
  estimatedReturn: '',
  announcement: '',
  announcementActive: false,
  currentVersion: '1.0.0',
  allowNewSignups: true,
};

const DEFAULT_PREFS: Omit<UserPreferences, 'ownerId'> = {
  theme: 'dark',
  defaultAccountType: 'Demo',
  timezone: 'Africa/Nairobi',
  currency: 'USD',
  aiReviewConsentDefault: false,
  aiAudioConsentDefault: false,
  sundayPrepTime: '09:00',
  saturdayEvalTime: '03:00',
  maxRiskPerTradePct: 1,
  maxDailyLossPct: 2,
  maxConsecutiveLosses: 2,
  maxTradesPerDay: 3,
  starterSeeded: false,
};

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  isDeveloper: boolean;
  dbConnected: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (t: ThemeMode) => void;
  systemStatus: SystemStatus;
  changelog: ChangelogItem[];
  systemLogs: SystemLog[];
  dataLoading: boolean;
  syncState: 'idle' | 'saving' | 'saved' | 'pending' | 'error';
  pendingSyncCount: number;
  pendingSyncIds: string[];
  isOnline: boolean;
  lastError: string | null;
  clearLastError: () => void;
  flushPendingSync: () => Promise<number>;
  runCloudSyncDiagnostic: () => Promise<{ ok: boolean; summary: string; details: string[] }>;
  accountFilter: AccountFilter;
  setAccountFilter: (f: AccountFilter) => void;
  preferences: UserPreferences | null;
  notebooks: Notebook[];
  sections: Section[];
  entries: JournalEntry[];
  checklists: ChecklistTemplate[];
  pageTemplates: PageTemplate[];
  checkIns: PsychCheckIn[];
  aiReviews: AiReview[];
  growthSnapshots: GrowthSnapshot[];
  sessions: TradeSession[];
  weeklyPlans: WeeklyPlan[];
  strategies: StrategyDoc[];
  calendarDays: CalendarDay[];
  auditLogs: AuditLog[];
  signIn: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  resetPassword: (email: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  refreshAuthUser: () => Promise<boolean>;
  clearAuthError: () => void;
  signOut: () => Promise<void>;
  refreshData: () => Promise<void>;
  savePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  createNotebook: (data: Omit<Notebook, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateNotebook: (id: string, patch: Partial<Notebook>) => Promise<void>;
  deleteNotebook: (id: string) => Promise<void>;
  createSection: (data: Omit<Section, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateSection: (id: string, patch: Partial<Section>) => Promise<void>;
  deleteSection: (id: string) => Promise<void>;
  createEntry: (data: Partial<JournalEntry> & Pick<JournalEntry, 'notebookId' | 'sectionId' | 'entryType' | 'title' | 'date' | 'accountType'>) => Promise<string>;
  updateEntry: (id: string, patch: Partial<JournalEntry>, audit?: { fieldChanged: string; previousValue: string; newValue: string; reason: string }) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  saveChecklist: (item: Partial<ChecklistTemplate> & { name: string; items: ChecklistTemplate['items'] }) => Promise<string>;
  deleteChecklist: (id: string) => Promise<void>;
  savePageTemplate: (tpl: Partial<PageTemplate> & { name: string; entryType: PageTemplate['entryType'] }) => Promise<string>;
  deletePageTemplate: (id: string) => Promise<void>;
  saveCheckIn: (c: Partial<PsychCheckIn> & { phase: PsychCheckIn['phase']; date: string; emotionIntensity: number }) => Promise<string>;
  deleteCheckIn: (id: string) => Promise<void>;
  saveAiReview: (r: Omit<AiReview, 'id' | 'ownerId' | 'createdAt'>) => Promise<string>;
  deleteAiReview: (id: string) => Promise<void>;
  saveGrowthSnapshot: (s: Omit<GrowthSnapshot, 'id' | 'ownerId' | 'createdAt'>) => Promise<string>;
  saveSession: (s: Partial<TradeSession> & { name: string; marketSession: TradeSession['marketSession']; date: string; accountType: TradeSession['accountType']; status: TradeSession['status'] }) => Promise<string>;
  deleteSession: (id: string) => Promise<void>;
  saveWeeklyPlan: (w: Partial<WeeklyPlan> & { weekStart: string; weekLabel: string; originalSundayPlan: WeeklyPlan['originalSundayPlan'] }) => Promise<string>;
  deleteWeeklyPlan: (id: string) => Promise<void>;
  saveStrategy: (s: Partial<StrategyDoc> & { name: string; summary: string }) => Promise<string>;
  deleteStrategy: (id: string) => Promise<void>;
  saveCalendarDay: (d: { date: string; status: CalendarDay['status']; note?: string }) => Promise<void>;
  loadStarterWorkspace: () => Promise<void>;
  updateSystemStatus: (patch: Partial<SystemStatus>, logDetail: string) => Promise<void>;
  addChangelogItem: (item: Omit<ChangelogItem, 'id' | 'createdBy' | 'createdAt'>) => Promise<void>;
  updateChangelogItem: (id: string, patch: Pick<ChangelogItem, 'version' | 'title' | 'notes' | 'releaseType'>) => Promise<void>;
  deleteChangelogItem: (id: string) => Promise<void>;
  addSystemLog: (action: string, detail: string) => Promise<void>;
  updateSystemLog: (id: string, patch: { action: string; detail: string }) => Promise<void>;
  deleteSystemLog: (id: string) => Promise<void>;
  devCreateRecord: (collectionName: string, docId: string | undefined, data: Record<string, unknown>) => Promise<string>;
  devUpdateRecord: (collectionName: string, docId: string, data: Record<string, unknown>) => Promise<void>;
  devDeleteRecord: (collectionName: string, docId: string) => Promise<void>;
  exportFullBackup: () => Record<string, unknown>;
  importFullBackup: (payload: Record<string, unknown>) => Promise<number>;
}

const AppContext = createContext<AppContextValue | null>(null);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Recursively removes `undefined` keys, converts Date to ISO, drops FieldValue sentinels, and converts NaN/Infinity to null. */
function sanitizeForFirestore<T>(value: T): T {
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : null) as unknown as T;
  }
  if (value instanceof Date) {
    return value.toISOString() as unknown as T;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      if (typeof v === 'object' && v !== null && '_methodName' in v) continue;
      out[k] = sanitizeForFirestore(v);
    }
    return out as T;
  }
  return value;
}

function sanitizeNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : null;
}

function sanitizeMap(val: unknown, maxKeys: number): Record<string, unknown> {
  if (!isPlainObject(val)) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val).slice(0, maxKeys)) {
    if (v === undefined) continue;
    out[k] = sanitizeForFirestore(v);
  }
  return out;
}

function isValidFirestoreId(val: unknown): val is string {
  return typeof val === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(val);
}

function isPermissionDeniedError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code).toLowerCase()
      : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
  return (
    code === 'permission-denied' ||
    msg.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('permission') ||
    msg.includes('insufficient')
  );
}

async function retryOnPermissionDenied<T>(op: () => Promise<T>): Promise<T> {
  try {
    return await op();
  } catch (firstErr) {
    if (auth.currentUser && isPermissionDeniedError(firstErr)) {
      await auth.currentUser.reload().catch(() => {});
      await auth.currentUser.getIdToken(true);
      return await op();
    }
    throw firstErr;
  }
}

const ENTRY_ALLOWED_KEYS = [
  'ownerId', 'notebookId', 'sectionId', 'parentPageId', 'entryType',
  'title', 'date', 'time', 'instrument', 'direction', 'accountType',
  'backtestFromDate', 'backtestToDate', 'backtestTimeframe',
  'strategyName', 'sessionId', 'tags', 'outcome', 'realisedPnL',
  'feesSwaps', 'unrealisedPnL', 'riskPercent', 'plannedRR', 'achievedR',
  'executionQuality', 'ruleAdherence', 'confidence',
  'beforeTrade', 'duringTrade', 'afterTrade', 'reflection',
  'checklistSnapshot', 'voiceNotesMeta', 'attachmentsMeta',
  'coverColor', 'isFavorite', 'isArchived', 'createdAt', 'updatedAt',
] as const;

const ENTRY_REQUIRED_KEYS = [
  'ownerId', 'notebookId', 'sectionId', 'entryType', 'title', 'date', 'accountType', 'createdAt', 'updatedAt',
] as const;

function isTimestampLike(val: unknown): boolean {
  if (!val || typeof val !== 'object') return false;
  return (
    ('toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') ||
    ('_methodName' in val && String((val as { _methodName: unknown })._methodName) === 'serverTimestamp')
  );
}

async function diagnoseEntryUpdateFailure(
  uid: string,
  entryId: string,
  updatePayload: Record<string, unknown>
): Promise<{ missing: boolean; existing?: Record<string, unknown>; reasons: string[] }> {
  const reasons: string[] = [];
  let missing = false;
  let existingData: Record<string, unknown> | undefined;
  try {
    const tokenRes = await auth.currentUser?.getIdTokenResult();
    if (tokenRes && tokenRes.claims?.email_verified !== true) {
      reasons.push(`token.email_verified=${String(tokenRes.claims?.email_verified)}`);
    }
    const snap = await getDoc(doc(db, 'users', uid, 'entries', entryId));
    if (!snap.exists()) {
      return { missing: true, reasons: ['document-missing-in-cloud'] };
    }
    const existing = snap.data() as Record<string, unknown>;
    existingData = existing;
    const merged: Record<string, unknown> = { ...existing, ...updatePayload };
    if (existing.ownerId !== uid) reasons.push(`ownerId=${String(existing.ownerId)}`);
    if (!isTimestampLike(existing.createdAt)) reasons.push(`createdAt=${typeof existing.createdAt}`);
    for (const k of ENTRY_REQUIRED_KEYS) {
      if (!(k in merged) || merged[k] === undefined || merged[k] === null) reasons.push(`missing:${k}`);
    }
    const extra = Object.keys(merged).filter((k) => !(ENTRY_ALLOWED_KEYS as readonly string[]).includes(k));
    if (extra.length > 0) reasons.push(`extra:${extra.join(',')}`);
    if (!isValidFirestoreId(merged.notebookId)) reasons.push(`notebookId=${String(merged.notebookId)}`);
    if (!isValidFirestoreId(merged.sectionId)) reasons.push(`sectionId=${String(merged.sectionId)}`);
    if (typeof merged.title !== 'string' || merged.title.length < 1 || merged.title.length > 300) {
      reasons.push(`title.len=${typeof merged.title === 'string' ? merged.title.length : typeof merged.title}`);
    }
    if (typeof merged.date !== 'string' || merged.date.length > 24) reasons.push(`date=${String(merged.date)}`);
    if (!['trade', 'reflection', 'voice', 'note'].includes(String(merged.entryType))) reasons.push(`entryType=${String(merged.entryType)}`);
    if (!['Live', 'Demo', 'Backtest'].includes(String(merged.accountType))) reasons.push(`accountType=${String(merged.accountType)}`);
    if ('direction' in merged && merged.direction != null && !['Long', 'Short', 'N/A'].includes(String(merged.direction))) reasons.push(`direction=${String(merged.direction)}`);
    if ('outcome' in merged && merged.outcome != null && !['Win', 'Loss', 'Breakeven', 'Open', 'No Trade', 'N/A'].includes(String(merged.outcome))) reasons.push(`outcome=${String(merged.outcome)}`);
    if ('executionQuality' in merged && merged.executionQuality != null && !['A', 'B', 'C', 'D', 'Unrated'].includes(String(merged.executionQuality))) reasons.push(`executionQuality=${String(merged.executionQuality)}`);
    if ('ruleAdherence' in merged && merged.ruleAdherence != null && !['Followed', 'Minor Deviation', 'Rule Break', 'Unrated'].includes(String(merged.ruleAdherence))) reasons.push(`ruleAdherence=${String(merged.ruleAdherence)}`);
    const optStrChecks: Array<[string, number]> = [
      ['parentPageId', 128], ['time', 20], ['instrument', 60],
      ['backtestFromDate', 60], ['backtestToDate', 60], ['backtestTimeframe', 60],
      ['strategyName', 160], ['sessionId', 128], ['coverColor', 128], ['reflection', 100000],
    ];
    for (const [k, maxLen] of optStrChecks) {
      if (k in merged && merged[k] != null && (typeof merged[k] !== 'string' || (merged[k] as string).length > maxLen)) {
        reasons.push(`${k}-invalid(${typeof merged[k]}:${typeof merged[k] === 'string' ? (merged[k] as string).length : ''})`);
      }
    }
    const optNumChecks = ['realisedPnL', 'feesSwaps', 'unrealisedPnL', 'riskPercent', 'plannedRR', 'achievedR', 'confidence'] as const;
    for (const k of optNumChecks) {
      if (k in merged && merged[k] != null && (typeof merged[k] !== 'number' || !Number.isFinite(merged[k]))) {
        reasons.push(`${k}-invalid(${typeof merged[k]})`);
      }
    }
    for (const k of ['isFavorite', 'isArchived'] as const) {
      if (k in merged && merged[k] != null && typeof merged[k] !== 'boolean') {
        reasons.push(`${k}-invalid(${typeof merged[k]})`);
      }
    }
    for (const mk of ['beforeTrade', 'duringTrade', 'afterTrade'] as const) {
      if (mk in merged && merged[mk] != null && (!isPlainObject(merged[mk]) || Object.keys(merged[mk] as object).length > 30)) {
        reasons.push(`${mk}-invalid`);
      }
    }
    if ('checklistSnapshot' in merged && merged.checklistSnapshot != null && (!isPlainObject(merged.checklistSnapshot) || Object.keys(merged.checklistSnapshot as object).length > 20)) {
      reasons.push('checklistSnapshot-invalid');
    }
    if ('tags' in merged && merged.tags != null) {
      if (!Array.isArray(merged.tags) || merged.tags.length > 30) reasons.push('tags-size');
      else if (merged.tags.length > 0 && typeof merged.tags[0] !== 'string') reasons.push('tags[0]-type');
    }
    if ('voiceNotesMeta' in merged && merged.voiceNotesMeta != null && (!Array.isArray(merged.voiceNotesMeta) || merged.voiceNotesMeta.length > 30)) {
      reasons.push('voiceNotesMeta-invalid');
    }
    if ('attachmentsMeta' in merged && merged.attachmentsMeta != null && (!Array.isArray(merged.attachmentsMeta) || merged.attachmentsMeta.length > 30)) {
      reasons.push('attachmentsMeta-invalid');
    }
    if (reasons.length === 0) {
      reasons.push(`get-ok-but-update-denied(keys=${Object.keys(updatePayload).join(',')})`);
    }
  } catch (diagErr) {
    reasons.push(`diag-err=${diagErr instanceof Error ? diagErr.message.slice(0, 80) : 'unknown'}`);
  }
  return { missing, existing: existingData, reasons };
}

function formatSaveError(err: unknown, fallback: string, target?: string): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  if (lower.includes('quota exceeded') || lower.includes('resource-exhausted')) {
    return 'Daily cloud write quota reached. Quotas reset at midnight Pacific time.';
  }
  if (lower.includes('client is offline') || lower.includes('network') || lower.includes('unavailable')) {
    return 'You appear to be offline. Reconnect to the internet and retry saving.';
  }
  if (isPermissionDeniedError(err)) {
    console.warn('Cloud permission denied:', target || 'unknown', err);
    return 'Could not sync to the cloud right now. Please try refreshing or signing in again.';
  }
  if (lower.includes('unsupported field value') || lower.includes('invalid data')) {
    return `${fallback} (Invalid field data was blocked before saving.)`;
  }
  if (lower.includes('exceeds the maximum') || lower.includes('too large')) {
    return 'This entry is too large to save to the cloud. Try removing extra attachments.';
  }
  return fallback;
}

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem('mindpip_theme');
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authRevision, setAuthRevision] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isDeveloper, setIsDeveloper] = useState(false);
  const [dbConnected, setDbConnected] = useState(true);
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);
  const [systemStatus, setSystemStatus] = useState<SystemStatus>(DEFAULT_SYSTEM_STATUS);
  const [changelog, setChangelog] = useState<ChangelogItem[]>([]);
  const [systemLogs, setSystemLogs] = useState<SystemLog[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'saving' | 'saved' | 'pending' | 'error'>('idle');
  const [pendingOps, setPendingOps] = useState<PendingJournalOp[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [lastError, setLastError] = useState<string | null>(null);
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('Live');

  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [checklists, setChecklists] = useState<ChecklistTemplate[]>([]);
  const [pageTemplates, setPageTemplates] = useState<PageTemplate[]>([]);
  const [checkIns, setCheckIns] = useState<PsychCheckIn[]>([]);
  const [aiReviews, setAiReviews] = useState<AiReview[]>([]);
  const [growthSnapshots, setGrowthSnapshots] = useState<GrowthSnapshot[]>([]);
  const [sessions, setSessions] = useState<TradeSession[]>([]);
  const [weeklyPlans, setWeeklyPlans] = useState<WeeklyPlan[]>([]);
  const [strategies, setStrategies] = useState<StrategyDoc[]>([]);
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const entriesRef = useRef<JournalEntry[]>([]);
  const notebooksRef = useRef<Notebook[]>([]);
  const sectionsRef = useRef<Section[]>([]);
  const pendingOpsRef = useRef<PendingJournalOp[]>([]);
  const flushingQueueRef = useRef(false);
  const quotaPausedRef = useRef(false);
  const backoffAttemptRef = useRef(0);
  const signingInRef = useRef(false);
  const loadedForUidRef = useRef<string | null>(null);
  const inFlightDocsRef = useRef<Set<string>>(new Set());
  const flushPendingSyncRef = useRef<() => Promise<number>>(async () => 0);

  useEffect(() => { entriesRef.current = entries; }, [entries]);
  useEffect(() => { notebooksRef.current = notebooks; }, [notebooks]);
  useEffect(() => { sectionsRef.current = sections; }, [sections]);
  useEffect(() => { pendingOpsRef.current = pendingOps; }, [pendingOps]);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('mindpip_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Startup connection check
  useEffect(() => {
    testConnection().then(setDbConnected);
  }, []);

  // Listen to non-PII global systemConfig/status in real time so maintenance mode engages immediately
  useEffect(() => {
    const statusRef = doc(db, 'systemConfig', 'status');
    const unsub = onSnapshot(
      statusRef,
      (snap) => {
        if (snap.exists()) {
          setSystemStatus({ ...DEFAULT_SYSTEM_STATUS, ...(snap.data() as SystemStatus) });
        } else {
          setSystemStatus(DEFAULT_SYSTEM_STATUS);
        }
      },
      (err) => {
        console.warn('systemConfig/status listener:', err.message);
      }
    );
    return unsub;
  }, []);

  // Auth listener — Developer access strictly locked to verified macreygichiri08@gmail.com ONLY
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      const strictOwner = Boolean(
        u &&
        u.emailVerified &&
        (u.email || '').trim().toLowerCase() === DEVELOPER_EMAIL.toLowerCase()
      );
      setIsDeveloper(strictOwner);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const markSaving = () => {
    setSyncState('saving');
    setLastError(null);
  };
  const markSaved = () => {
    if (pendingOpsRef.current.length > 0) {
      setSyncState('pending');
      return;
    }
    setSyncState('saved');
    setLastError(null);
    window.setTimeout(() => {
      setSyncState((prev) => (prev === 'saved' ? (pendingOpsRef.current.length > 0 ? 'pending' : 'idle') : prev));
    }, 1800);
  };
  const markPending = (msg?: string) => {
    setSyncState('pending');
    if (msg !== undefined) setLastError(msg);
  };
  const markError = (msg: string) => {
    setSyncState('error');
    setLastError(msg);
  };
  const clearLastError = useCallback(() => {
    setLastError(null);
    setSyncState((prev) => {
      if (pendingOpsRef.current.length > 0) return 'pending';
      return prev === 'error' ? 'idle' : prev;
    });
  }, []);

  const ensureUserProfile = useCallback(async (u: User) => {
    const profilePath = `users/${u.uid}/private/profile`;
    const ref = doc(db, 'users', u.uid, 'private', 'profile');
    try {
      await retryOnPermissionDenied(async () => {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            uid: u.uid,
            email: clampStr(u.email || '', 200),
            displayName: clampStr(u.displayName || 'Trader', 120),
            photoURL: clampStr(u.photoURL || '', 500),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, profilePath);
    }

    const prefPath = `users/${u.uid}/settings/preferences`;
    const prefRef = doc(db, 'users', u.uid, 'settings', 'preferences');
    try {
      await retryOnPermissionDenied(async () => {
        const prefSnap = await getDoc(prefRef);
        if (prefSnap.exists()) {
          const data = prefSnap.data() as UserPreferences;
          setPreferences(data);
          if (data.theme === 'dark' || data.theme === 'light') {
            setThemeState(data.theme);
          }
        } else {
          const initial: UserPreferences = {
            ...DEFAULT_PREFS,
            ownerId: u.uid,
            theme: readInitialTheme(),
          };
          await setDoc(prefRef, { ...initial, updatedAt: serverTimestamp() });
          setPreferences(initial);
        }
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, prefPath);
    }
  }, []);

  const refreshData = useCallback(async () => {
    const u = auth.currentUser;
    if (!u) return;
    setDataLoading(true);
    try {
      const uid = u.uid;
      const loadCol = async <T extends { id: string }>(name: string, maxDocs = 200): Promise<T[]> => {
        const path = `users/${uid}/${name}`;
        try {
          const snap = await getDocs(query(collection(db, 'users', uid, name), limit(maxDocs)));
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, path);
        }
      };

      const [
        nb, sec, ent, chk, pt, ci, air, gs, ses, wp, strat, cal, al, clSnap,
      ] = await Promise.all([
        loadCol<Notebook>('notebooks', 100),
        loadCol<Section>('sections', 200),
        loadCol<JournalEntry>('entries', 300),
        loadCol<ChecklistTemplate>('checklists', 100),
        loadCol<PageTemplate>('pageTemplates', 100),
        loadCol<PsychCheckIn>('checkIns', 250),
        loadCol<AiReview>('aiReviews', 120),
        loadCol<GrowthSnapshot>('growthSnapshots', 100),
        loadCol<TradeSession>('sessions', 120),
        loadCol<WeeklyPlan>('weeklyPlans', 100),
        loadCol<StrategyDoc>('strategies', 100),
        loadCol<CalendarDay>('calendarDays', 366),
        loadCol<AuditLog>('auditLogs', 200),
        getDocs(query(collection(db, 'changelog'), orderBy('createdAt', 'desc'), limit(50))).catch(() => null),
      ]);

      const queuedOps = loadPendingJournalOps(uid);
      pendingOpsRef.current = queuedOps;
      setPendingOps(queuedOps);
      const mergedEntries = applyPendingJournalOps(ent, queuedOps);
      setNotebooks(nb.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)));
      setSections(sec.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)));
      setEntries(mergedEntries);
      if (queuedOps.length > 0) {
        setSyncState('pending');
        window.setTimeout(() => {
          void flushPendingSyncRef.current();
        }, 300);
      }
      setChecklists(chk);
      setPageTemplates(pt);
      setCheckIns(ci.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
      setAiReviews(air);
      setGrowthSnapshots(gs.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
      setSessions(ses.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
      setWeeklyPlans(wp.sort((a, b) => (b.weekStart || '').localeCompare(a.weekStart || '')));
      setStrategies(strat);
      setCalendarDays(cal);
      setAuditLogs(al);

      if (clSnap) {
        setChangelog(clSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChangelogItem, 'id'>) })));
      }

      if (isDeveloper) {
        try {
          const slSnap = await getDocs(query(collection(db, 'systemLogs'), orderBy('createdAt', 'desc'), limit(80)));
          setSystemLogs(slSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SystemLog, 'id'>) })));
        } catch {
          // ignore if rules deny
        }
      }
    } catch (e) {
      markError(e instanceof Error ? e.message : 'Could not load journal data.');
    } finally {
      setDataLoading(false);
    }
  }, [isDeveloper]);

  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.emailVerified) {
      loadedForUidRef.current = null;
      setNotebooks([]);
      setSections([]);
      setEntries([]);
      setChecklists([]);
      setPageTemplates([]);
      setCheckIns([]);
      setAiReviews([]);
      setGrowthSnapshots([]);
      setSessions([]);
      setWeeklyPlans([]);
      setStrategies([]);
      setCalendarDays([]);
      setAuditLogs([]);
      setPreferences(null);
      pendingOpsRef.current = [];
      setPendingOps([]);
      return;
    }
    if (loadedForUidRef.current === user.uid) return;
    loadedForUidRef.current = user.uid;
    const existingOps = loadPendingJournalOps(user.uid);
    pendingOpsRef.current = existingOps;
    setPendingOps(existingOps);
    if (existingOps.length > 0) setSyncState('pending');
    ensureUserProfile(user)
      .then(() => refreshData())
      .catch((err) => {
        loadedForUidRef.current = null;
        markError(err instanceof Error ? err.message : String(err));
      });
  }, [authReady, user, authRevision, ensureUserProfile, refreshData]);

  const mapAuthError = (err: unknown, provider: 'google' | 'email' = 'email'): string => {
    const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
    switch (code) {
      case 'auth/operation-not-allowed':
        return provider === 'google'
          ? 'Google sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Google).'
          : 'Email/password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password).';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Incorrect email or password. Please check your details and try again.';
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Try signing in instead.';
      case 'auth/weak-password':
        return 'Password is too weak. Please use at least 6 characters.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a moment and try again.';
      case 'auth/cancelled-popup-request':
        return '';
      case 'auth/popup-closed-by-user':
        return 'Google sign-in window was closed before finishing. Click Continue with Google to try again.';
      case 'auth/popup-blocked':
        return 'Browser blocked the Google sign-in popup. Allow popups for this site and try again.';
      case 'auth/unauthorized-domain': {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        return `Domain "${host}" is not authorized for Google sign-in yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.`;
      }
      case 'auth/account-exists-with-different-credential':
        return 'This email is already registered with a password. Sign in with email/password, or check your inbox for the verification email.';
      case 'auth/user-disabled':
        return 'This account has been disabled. Please contact the administrator.';
      case 'auth/web-storage-unsupported':
        return 'Browser storage or third-party cookies are blocked, which prevents Google sign-in. Allow cookies for this site or try another browser.';
      case 'auth/internal-error':
        return 'Google sign-in hit a temporary browser error. Make sure popups and cookies are allowed, then try again.';
      case 'auth/network-request-failed':
        return 'Network error while reaching the sign-in service. Check your connection and try again.';
      default:
        return err instanceof Error ? err.message : 'Sign-in failed. Please try again.';
    }
  };

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signIn = useCallback(async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      // Force-refresh ID token so Firestore rules immediately see email_verified: true
      // even when linking/upgrading an existing unverified email/password uid.
      await cred.user.getIdToken(true).catch(() => {});
      const strictOwner = Boolean(
        cred.user.emailVerified &&
        (cred.user.email || '').trim().toLowerCase() === DEVELOPER_EMAIL.toLowerCase()
      );
      setUser(cred.user);
      setIsDeveloper(strictOwner);
      setAuthRevision((r) => r + 1);
    } catch (err) {
      const msg = mapAuthError(err, 'google');
      if (msg) setAuthError(msg);
    } finally {
      signingInRef.current = false;
      setAuthLoading(false);
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const getAuthActionSettings = (): ActionCodeSettings | undefined => {
    if (typeof window === 'undefined' || !window.location.origin) return undefined;
    return {
      url: `${window.location.origin}/?verified=1`,
      handleCodeInApp: false,
    };
  };

  const sendVerificationWithFallback = async (target: User) => {
    const settings = getAuthActionSettings();
    try {
      await sendEmailVerification(target, settings);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (
        settings &&
        (code === 'auth/unauthorized-continue-uri' ||
          code === 'auth/invalid-continue-uri' ||
          code === 'auth/missing-continue-uri')
      ) {
        await sendEmailVerification(target);
        return;
      }
      throw err;
    }
  };

  const sendResetWithFallback = async (email: string) => {
    const settings = getAuthActionSettings();
    try {
      await sendPasswordResetEmail(auth, email, settings);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (
        settings &&
        (code === 'auth/unauthorized-continue-uri' ||
          code === 'auth/invalid-continue-uri' ||
          code === 'auth/missing-continue-uri')
      ) {
        await sendPasswordResetEmail(auth, email);
        return;
      }
      throw err;
    }
  };

  const signUpWithEmail = useCallback(async (email: string, password: string, displayName: string) => {
    if (!systemStatus.allowNewSignups) {
      setAuthError('New account sign-ups are temporarily paused by the administrator.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (displayName.trim()) {
        await updateProfile(cred.user, { displayName: clampStr(displayName.trim(), 120) }).catch(() => {});
      }
      try {
        await sendVerificationWithFallback(cred.user);
      } catch (verifyErr) {
        setAuthError(
          `Your account was created, but the verification email could not be sent: ${mapAuthError(verifyErr)} You can resend it below or continue instantly with Google.`
        );
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  }, [systemStatus.allowNewSignups]);

  const resetPassword = useCallback(async (email: string): Promise<boolean> => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await sendResetWithFallback(email.trim());
      return true;
    } catch (err) {
      setAuthError(mapAuthError(err));
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<boolean> => {
    const u = auth.currentUser;
    if (!u) return false;
    setAuthError(null);
    try {
      await sendVerificationWithFallback(u);
      return true;
    } catch (err) {
      setAuthError(mapAuthError(err));
      return false;
    }
  }, []);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    const u = auth.currentUser;
    if (!u) return false;
    try {
      await u.reload();
      const refreshed = auth.currentUser;
      if (refreshed && refreshed.emailVerified) {
        // Force fresh ID token so Firestore rules immediately see email_verified: true
        await refreshed.getIdToken(true);
        const emailMatch = (refreshed.email || '').trim().toLowerCase() === DEVELOPER_EMAIL.toLowerCase();
        setIsDeveloper(emailMatch);
        setUser(refreshed);
        setAuthRevision((r) => r + 1);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
  }, []);

  const writeBlockedByReadOnly = useCallback((): boolean => {
    if (systemStatus.mode === 'readonly' && !isDeveloper) {
      markError('The platform is temporarily in read-only update mode. Changes are paused.');
      return true;
    }
    return false;
  }, [systemStatus.mode, isDeveloper]);

  const savePreferences = useCallback(async (patch: Partial<UserPreferences>) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    markSaving();
    const path = `users/${uid}/settings/preferences`;
    const rawMerged = {
      ...DEFAULT_PREFS,
      ...(preferences || {}),
      ...patch,
      ownerId: uid,
    };
    const merged: UserPreferences = {
      ownerId: uid,
      theme: rawMerged.theme === 'light' ? 'light' : 'dark',
      defaultAccountType: rawMerged.defaultAccountType === 'Live' ? 'Live' : 'Demo',
      timezone: clampStr(rawMerged.timezone || DEFAULT_PREFS.timezone, 80) || 'Africa/Nairobi',
      currency: clampStr(rawMerged.currency || 'USD', 10) || 'USD',
      aiReviewConsentDefault: Boolean(rawMerged.aiReviewConsentDefault),
      aiAudioConsentDefault: Boolean(rawMerged.aiAudioConsentDefault),
      sundayPrepTime: clampStr(rawMerged.sundayPrepTime || '09:00', 10),
      saturdayEvalTime: clampStr(rawMerged.saturdayEvalTime || '03:00', 10),
      maxRiskPerTradePct: sanitizeNum(rawMerged.maxRiskPerTradePct) ?? DEFAULT_PREFS.maxRiskPerTradePct,
      maxDailyLossPct: sanitizeNum(rawMerged.maxDailyLossPct) ?? DEFAULT_PREFS.maxDailyLossPct,
      maxConsecutiveLosses: sanitizeNum(rawMerged.maxConsecutiveLosses) ?? DEFAULT_PREFS.maxConsecutiveLosses,
      maxTradesPerDay: sanitizeNum(rawMerged.maxTradesPerDay) ?? DEFAULT_PREFS.maxTradesPerDay,
      defaultChecklistId: clampStr(rawMerged.defaultChecklistId || '', 128),
      starterSeeded: Boolean(rawMerged.starterSeeded),
    };
    try {
      await retryOnPermissionDenied(() =>
        setDoc(
          doc(db, 'users', uid, 'settings', 'preferences'),
          sanitizeForFirestore({
            ...merged,
            updatedAt: serverTimestamp(),
          })
        )
      );
      setPreferences(merged);
      markSaved();
    } catch (err) {
      markError(formatSaveError(err, 'Failed to save preferences.', 'settings/preferences'));
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }, [preferences, writeBlockedByReadOnly]);

  const setTheme = useCallback((t: ThemeMode) => {
    setThemeState(t);
    if (auth.currentUser) {
      savePreferences({ theme: t }).catch(() => {});
    }
  }, [savePreferences]);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const logAudit = useCallback(async (
    entityType: string,
    entityId: string,
    action: string,
    fieldChanged?: string,
    previousValue?: string,
    newValue?: string,
    reason?: string
  ) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const id = makeId('aud');
    const path = `users/${uid}/auditLogs/${id}`;
    const payload = {
      ownerId: uid,
      entityType: clampStr(entityType, 60),
      entityId: clampStr(entityId, 128),
      action: clampStr(action, 80),
      fieldChanged: clampStr(fieldChanged, 80),
      previousValue: clampStr(previousValue, 400),
      newValue: clampStr(newValue, 400),
      reason: clampStr(reason, 600),
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', uid, 'auditLogs', id), payload);
      setAuditLogs((prev) => [{ id, ...payload, createdAt: new Date().toISOString() }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }, []);

  // ─── Notebooks ────────────────────────────────────────────────────────────
  const createNotebook = useCallback(async (data: Omit<Notebook, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    markSaving();
    const id = makeId('nb');
    const path = `users/${uid}/notebooks/${id}`;
    const payload = {
      ownerId: uid,
      title: clampStr(data.title.trim() || 'Untitled Notebook', 120),
      description: clampStr(data.description || '', 400),
      category: data.category,
      defaultAccountType: data.defaultAccountType,
      sortOrder: data.sortOrder ?? notebooks.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await retryOnPermissionDenied(() => setDoc(doc(db, 'users', uid, 'notebooks', id), payload));
      setNotebooks((prev) => [...prev, { id, ...payload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }]);
      markSaved();
      return id;
    } catch (err) {
      markError('Could not create notebook.');
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }, [notebooks.length, writeBlockedByReadOnly]);

  const updateNotebook = useCallback(async (id: string, patch: Partial<Notebook>) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    markSaving();
    const path = `users/${uid}/notebooks/${id}`;
    const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.title !== undefined) update.title = clampStr(patch.title, 120);
    if (patch.description !== undefined) update.description = clampStr(patch.description, 400);
    if (patch.category !== undefined) update.category = patch.category;
    if (patch.defaultAccountType !== undefined) update.defaultAccountType = patch.defaultAccountType;
    if (patch.sortOrder !== undefined) update.sortOrder = patch.sortOrder;
    try {
      await retryOnPermissionDenied(() => updateDoc(doc(db, 'users', uid, 'notebooks', id), update));
      setNotebooks((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)));
      markSaved();
    } catch (err) {
      markError('Could not update notebook.');
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }, [writeBlockedByReadOnly]);

  const deleteNotebook = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    markSaving();
    try {
      await retryOnPermissionDenied(() => deleteDoc(doc(db, 'users', uid, 'notebooks', id)));
      setNotebooks((prev) => prev.filter((n) => n.id !== id));
      markSaved();
    } catch (err) {
      markError('Could not delete notebook.');
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/notebooks/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  // ─── Sections ─────────────────────────────────────────────────────────────
  const createSection = useCallback(async (data: Omit<Section, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    markSaving();
    const id = makeId('sec');
    const payload = {
      ownerId: uid,
      notebookId: data.notebookId,
      title: clampStr(data.title.trim() || 'New Section', 120),
      groupBy: clampStr(data.groupBy || 'month', 40),
      sortOrder: data.sortOrder ?? sections.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await retryOnPermissionDenied(() => setDoc(doc(db, 'users', uid, 'sections', id), payload));
      setSections((prev) => [...prev, { id, ...payload }]);
      markSaved();
      return id;
    } catch (err) {
      markError('Could not create section.');
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}/sections/${id}`);
    }
  }, [sections.length, writeBlockedByReadOnly]);

  const updateSection = useCallback(async (id: string, patch: Partial<Section>) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    markSaving();
    const path = `users/${uid}/sections/${id}`;
    const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.notebookId !== undefined) update.notebookId = patch.notebookId;
    if (patch.title !== undefined) update.title = clampStr(patch.title.trim() || 'Untitled Section', 120);
    if (patch.groupBy !== undefined) update.groupBy = clampStr(patch.groupBy, 40);
    if (patch.sortOrder !== undefined) update.sortOrder = patch.sortOrder;
    try {
      await retryOnPermissionDenied(() => updateDoc(doc(db, 'users', uid, 'sections', id), update));
      setSections((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
      markSaved();
    } catch (err) {
      markError('Could not update section.');
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }, [writeBlockedByReadOnly]);

  const deleteSection = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    markSaving();
    try {
      await retryOnPermissionDenied(() => deleteDoc(doc(db, 'users', uid, 'sections', id)));
      setSections((prev) => prev.filter((s) => s.id !== id));
      markSaved();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/sections/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  // ─── Journal Entries (Rebuilt local-first engine with auto self-healing cloud sync) ─
  const buildEntryCreatePayload = useCallback((
    uid: string,
    data: Partial<JournalEntry>
  ): Record<string, unknown> => {
    const cleanData: Record<string, unknown> = {
      ownerId: uid,
      notebookId: isValidFirestoreId(data.notebookId)
        ? data.notebookId
        : notebooksRef.current[0]?.id || 'nb_default',
      sectionId: isValidFirestoreId(data.sectionId)
        ? data.sectionId
        : sectionsRef.current[0]?.id || 'sec_default',
      entryType: ['trade', 'reflection', 'voice', 'note'].includes(String(data.entryType || ''))
        ? data.entryType
        : 'trade',
      title: clampUtf8((data.title || '').trim() || 'Untitled Entry', 300),
      date: clampUtf8(data.date || todayISO(), 24),
      time: clampUtf8(data.time || '', 20),
      instrument: clampUtf8(data.instrument || '', 60),
      direction: ['Long', 'Short', 'N/A'].includes(String(data.direction || '')) ? data.direction : 'N/A',
      accountType: ['Live', 'Demo', 'Backtest'].includes(String(data.accountType || ''))
        ? data.accountType
        : 'Demo',
      strategyName: clampUtf8(data.strategyName || '', 160),
      sessionId: isValidFirestoreId(data.sessionId) ? data.sessionId : '',
      tags: Array.isArray(data.tags) ? data.tags.slice(0, 30).map((t) => clampUtf8(String(t ?? ''), 60)) : [],
      outcome: ['Win', 'Loss', 'Breakeven', 'Open', 'No Trade', 'N/A'].includes(String(data.outcome || ''))
        ? data.outcome
        : data.entryType === 'trade'
          ? 'Open'
          : 'N/A',
      realisedPnL: sanitizeNum(data.realisedPnL),
      feesSwaps: sanitizeNum(data.feesSwaps),
      unrealisedPnL: sanitizeNum(data.unrealisedPnL),
      riskPercent: sanitizeNum(data.riskPercent),
      plannedRR: sanitizeNum(data.plannedRR),
      achievedR: sanitizeNum(data.achievedR),
      executionQuality: ['A', 'B', 'C', 'D', 'Unrated'].includes(String(data.executionQuality || ''))
        ? data.executionQuality
        : 'Unrated',
      ruleAdherence: ['Followed', 'Minor Deviation', 'Rule Break', 'Unrated'].includes(String(data.ruleAdherence || ''))
        ? data.ruleAdherence
        : 'Unrated',
      confidence: sanitizeNum(data.confidence),
      beforeTrade: sanitizeMap(data.beforeTrade, 30),
      duringTrade: sanitizeMap(data.duringTrade, 30),
      afterTrade: sanitizeMap(data.afterTrade, 30),
      reflection: clampUtf8(data.reflection || '', 100000),
      voiceNotesMeta: sanitizeMetaArray(data.voiceNotesMeta, 30),
      attachmentsMeta: sanitizeMetaArray(data.attachmentsMeta, 30),
      isFavorite: Boolean(data.isFavorite),
      isArchived: Boolean(data.isArchived),
    };
    if (data.coverColor) cleanData.coverColor = clampUtf8(data.coverColor, 128);
    if (data.parentPageId && isValidFirestoreId(data.parentPageId)) cleanData.parentPageId = data.parentPageId;
    if (isPlainObject(data.checklistSnapshot)) cleanData.checklistSnapshot = sanitizeMap(data.checklistSnapshot, 20);
    if (data.backtestFromDate) cleanData.backtestFromDate = clampUtf8(data.backtestFromDate, 60);
    if (data.backtestToDate) cleanData.backtestToDate = clampUtf8(data.backtestToDate, 60);
    if (data.backtestTimeframe) cleanData.backtestTimeframe = clampUtf8(data.backtestTimeframe, 60);
    return sanitizeForFirestore(cleanData);
  }, []);

  const buildEntryUpdatePayload = useCallback((patch: Partial<JournalEntry>): Record<string, unknown> => {
    const update: Record<string, unknown> = {};
    const allowedKeys: (keyof JournalEntry)[] = [
      'notebookId', 'sectionId', 'parentPageId', 'entryType',
      'title', 'date', 'time', 'instrument', 'direction', 'accountType',
      'backtestFromDate', 'backtestToDate', 'backtestTimeframe',
      'strategyName', 'sessionId', 'tags', 'outcome', 'realisedPnL',
      'feesSwaps', 'unrealisedPnL', 'riskPercent', 'plannedRR', 'achievedR',
      'executionQuality', 'ruleAdherence', 'confidence',
      'beforeTrade', 'duringTrade', 'afterTrade', 'reflection',
      'checklistSnapshot', 'voiceNotesMeta', 'attachmentsMeta', 'coverColor', 'isFavorite', 'isArchived',
    ];
    for (const k of allowedKeys) {
      if (k in patch && patch[k] !== undefined) {
        if (k === 'title') update[k] = clampUtf8(String(patch[k]).trim() || 'Untitled Entry', 300);
        else if (k === 'date') update[k] = clampUtf8(String(patch[k] || todayISO()), 24);
        else if (k === 'time') update[k] = clampUtf8(String(patch[k] || ''), 20);
        else if (k === 'backtestFromDate') update[k] = clampUtf8(String(patch[k] || ''), 60);
        else if (k === 'backtestToDate') update[k] = clampUtf8(String(patch[k] || ''), 60);
        else if (k === 'backtestTimeframe') update[k] = clampUtf8(String(patch[k] || ''), 60);
        else if (k === 'reflection') update[k] = clampUtf8(String(patch[k] || ''), 100000);
        else if (k === 'instrument') update[k] = clampUtf8(String(patch[k] || ''), 60);
        else if (k === 'strategyName') update[k] = clampUtf8(String(patch[k] || ''), 160);
        else if (k === 'sessionId') update[k] = clampUtf8(String(patch[k] || ''), 128);
        else if (k === 'parentPageId') update[k] = clampUtf8(String(patch[k] || ''), 128);
        else if (k === 'coverColor') update[k] = clampUtf8(String(patch[k] || ''), 128);
        else if (k === 'notebookId' || k === 'sectionId') {
          const val = String(patch[k] || '').trim();
          if (isValidFirestoreId(val)) update[k] = val;
        } else if (k === 'entryType') {
          const et = String(patch[k]);
          if (['trade', 'reflection', 'voice', 'note'].includes(et)) update[k] = et;
        } else if (k === 'accountType') {
          const at = String(patch[k]);
          if (['Live', 'Demo', 'Backtest'].includes(at)) update[k] = at;
        } else if (k === 'direction') {
          const d = String(patch[k]);
          update[k] = ['Long', 'Short', 'N/A'].includes(d) ? d : 'N/A';
        } else if (k === 'outcome') {
          const o = String(patch[k]);
          update[k] = ['Win', 'Loss', 'Breakeven', 'Open', 'No Trade', 'N/A'].includes(o) ? o : 'Open';
        } else if (k === 'executionQuality') {
          const q = String(patch[k]);
          update[k] = ['A', 'B', 'C', 'D', 'Unrated'].includes(q) ? q : 'Unrated';
        } else if (k === 'ruleAdherence') {
          const r = String(patch[k]);
          update[k] = ['Followed', 'Minor Deviation', 'Rule Break', 'Unrated'].includes(r) ? r : 'Unrated';
        } else if (
          k === 'realisedPnL' ||
          k === 'feesSwaps' ||
          k === 'unrealisedPnL' ||
          k === 'riskPercent' ||
          k === 'plannedRR' ||
          k === 'achievedR' ||
          k === 'confidence'
        ) {
          update[k] = sanitizeNum(patch[k]);
        } else if (k === 'beforeTrade' || k === 'duringTrade' || k === 'afterTrade') {
          update[k] = sanitizeMap(patch[k], 30);
        } else if (k === 'checklistSnapshot') {
          if (isPlainObject(patch[k])) {
            update[k] = sanitizeMap(patch[k], 20);
          }
        } else if (k === 'isFavorite' || k === 'isArchived') {
          update[k] = Boolean(patch[k]);
        } else if (k === 'tags') {
          update[k] = Array.isArray(patch[k])
            ? (patch[k] as unknown[]).slice(0, 30).map((t) => clampUtf8(String(t ?? ''), 60))
            : [];
        } else if (k === 'voiceNotesMeta') {
          update[k] = sanitizeMetaArray(patch[k], 30);
        } else if (k === 'attachmentsMeta') {
          update[k] = sanitizeMetaArray(patch[k], 30);
        } else {
          update[k] = patch[k];
        }
      }
    }
    return sanitizeForFirestore(update);
  }, []);

  const syncJournalOpToCloud = useCallback(async (uid: string, op: PendingJournalOp): Promise<{ ok: boolean; errorMsg?: string; quotaHit?: boolean }> => {
    const entryRef = doc(db, 'users', uid, 'entries', op.id);

    const flushAudits = async () => {
      if (Array.isArray(op.audits) && op.audits.length > 0) {
        for (const audit of op.audits) {
          try {
            await logAudit('entry', op.id, 'field_update', audit.fieldChanged, audit.previousValue, audit.newValue, audit.reason);
          } catch (auditErr) {
            console.warn('Audit log write skipped:', auditErr);
          }
        }
      }
    };

    const ensureFreshVerifiedToken = async () => {
      const current = auth.currentUser;
      if (!current) return false;
      try {
        const res = await current.getIdTokenResult();
        if (res.claims?.email_verified !== true) {
          await current.reload().catch(() => {});
          const refreshed = await current.getIdTokenResult(true);
          return refreshed.claims?.email_verified === true;
        }
        return true;
      } catch {
        return false;
      }
    };

    const buildMergedCanonical = (existing?: Record<string, unknown>, cleanPatch?: Record<string, unknown>) => {
      const fallbackLocal = entriesRef.current.find((e) => e.id === op.id);
      return buildEntryCreatePayload(uid, {
        ...(existing || {}),
        ...(fallbackLocal || {}),
        ...(op.snapshot || {}),
        ...((cleanPatch || {}) as Partial<JournalEntry>),
      });
    };

    const healOrRecreate = async (cleanPatch: Record<string, unknown>): Promise<boolean> => {
      const diag = await diagnoseEntryUpdateFailure(uid, op.id, { ...cleanPatch, updatedAt: serverTimestamp() });
      if (diag.missing) {
        const createBase = buildMergedCanonical(undefined, cleanPatch);
        await retryOnPermissionDenied(() =>
          setDoc(entryRef, {
            ...createBase,
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        await flushAudits();
        return true;
      }

      if (diag.existing) {
        const canonical = buildMergedCanonical(diag.existing, cleanPatch);
        const ownerMatches = diag.existing.ownerId === uid;
        const hasValidCreatedAt = isTimestampLike(diag.existing.createdAt);
        const hasLegacyExtraKeys = Object.keys(diag.existing).some(
          (k) => !(ENTRY_ALLOWED_KEYS as readonly string[]).includes(k)
        );

        // Path 1: Safe non-destructive canonical full replace preserving immutable ownerId & createdAt
        if (ownerMatches && hasValidCreatedAt) {
          try {
            await retryOnPermissionDenied(() =>
              setDoc(entryRef, {
                ...canonical,
                ownerId: uid,
                createdAt: diag.existing!.createdAt,
                updatedAt: serverTimestamp(),
              })
            );
            await flushAudits();
            return true;
          } catch (replaceErr) {
            console.warn('Entry in-place repair denied:', op.id, diag.reasons.join('; '), replaceErr);
          }
        }

        // Path 2: ONLY delete+recreate when doc actually has unpatchable legacy schema defects
        // (extra unknown keys, missing/wrong ownerId under current user path, or non-Timestamp createdAt).
        // Never delete a healthy cloud doc when a write fails for a different reason.
        if (!ownerMatches || !hasValidCreatedAt || hasLegacyExtraKeys) {
          await retryOnPermissionDenied(() => deleteDoc(entryRef));
          await retryOnPermissionDenied(() =>
            setDoc(entryRef, {
              ...canonical,
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          await flushAudits();
          return true;
        }
      }

      console.warn('Journal cloud sync deferred:', op.id, diag.reasons.join('; '));
      return false;
    };

    try {
      const tokenVerified = await ensureFreshVerifiedToken();
      if (!tokenVerified) {
        return {
          ok: false,
          errorMsg: 'Saved on this device — please verify your email or sign in again to sync.',
        };
      }

      if (op.kind === 'delete') {
        try {
          await retryOnPermissionDenied(() => deleteDoc(entryRef));
        } catch (delErr) {
          const msg = (delErr instanceof Error ? delErr.message : String(delErr ?? '')).toLowerCase();
          if (!msg.includes('not-found') && !msg.includes('no document')) throw delErr;
        }
        return { ok: true };
      }

      const cleanPatch = buildEntryUpdatePayload(op.patch as Partial<JournalEntry>);

      if (op.kind === 'create') {
        const createBase = buildMergedCanonical(undefined, cleanPatch);
        try {
          await retryOnPermissionDenied(() =>
            setDoc(entryRef, {
              ...createBase,
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          await flushAudits();
          return { ok: true };
        } catch (createErr) {
          if (isPermissionDeniedError(createErr)) {
            const healed = await healOrRecreate(cleanPatch);
            if (healed) return { ok: true };
          }
          throw createErr;
        }
      }

      // op.kind === 'update'
      try {
        await retryOnPermissionDenied(() =>
          updateDoc(entryRef, {
            ...cleanPatch,
            updatedAt: serverTimestamp(),
          })
        );
        await flushAudits();
        return { ok: true };
      } catch (updErr) {
        const lower = (updErr instanceof Error ? updErr.message : String(updErr ?? '')).toLowerCase();
        const code =
          typeof updErr === 'object' && updErr !== null && 'code' in updErr
            ? String((updErr as { code?: unknown }).code).toLowerCase()
            : '';
        if (
          isPermissionDeniedError(updErr) ||
          code === 'not-found' ||
          code === 'invalid-argument' ||
          code === 'failed-precondition' ||
          lower.includes('not-found') ||
          lower.includes('no document to update')
        ) {
          const healed = await healOrRecreate(cleanPatch);
          if (healed) return { ok: true };
        }
        throw updErr;
      }
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code).toLowerCase()
          : '';
      const rawMsg = err instanceof Error ? err.message : String(err ?? '');
      const lower = rawMsg.toLowerCase();
      console.error('Journal cloud sync error:', {
        id: op.id,
        kind: op.kind,
        code: code || 'unknown',
        message: rawMsg,
        patchKeys: Object.keys(op.patch || {}),
      });
      const quotaHit = code === 'resource-exhausted' || lower.includes('quota exceeded') || lower.includes('resource-exhausted');
      if (quotaHit) {
        quotaPausedRef.current = true;
        return {
          ok: false,
          quotaHit: true,
          errorMsg: 'Saved on this device — daily cloud limit reached. Will sync tomorrow.',
        };
      }
      if (code === 'unauthenticated' || lower.includes('unauthenticated')) {
        return {
          ok: false,
          errorMsg: 'Saved on this device — your session expired. Please sign in again to sync.',
        };
      }
      if (code === 'unavailable' || lower.includes('client is offline') || lower.includes('network')) {
        return {
          ok: false,
          errorMsg: 'Saved on this device — offline. Will sync automatically when back online.',
        };
      }
      if (lower.includes('exceeds the maximum') || lower.includes('too large')) {
        return {
          ok: false,
          errorMsg: 'Saved on this device — this entry is too large for the cloud.',
        };
      }
      return {
        ok: false,
        errorMsg: 'Saved on this device — waiting to sync to the cloud.',
      };
    }
  }, [buildEntryCreatePayload, buildEntryUpdatePayload, logAudit]);

  const flushDocNow = useCallback(async (uid: string, id: string): Promise<{ ok: boolean; errorMsg?: string; quotaHit?: boolean }> => {
    if (inFlightDocsRef.current.has(id)) {
      return { ok: true };
    }
    const op = loadPendingJournalOps(uid).find((item) => item.id === id);
    if (!op) return { ok: true };

    inFlightDocsRef.current.add(id);
    try {
      const res = await syncJournalOpToCloud(uid, op);
      if (res.ok) {
        const remaining = dequeuePendingJournalOp(uid, op.id, op.rev);
        pendingOpsRef.current = remaining;
        setPendingOps(remaining);
        // If a newer edit landed while this write was in flight, immediately flush it next
        const newer = remaining.find((item) => item.id === op.id && item.rev !== op.rev);
        if (newer) {
          window.setTimeout(() => {
            void flushPendingSyncRef.current();
          }, 80);
        }
        return { ok: true };
      }
      const updated = markPendingJournalOpFailure(uid, op.id, op.rev, res.errorMsg || 'Sync pending');
      pendingOpsRef.current = updated;
      setPendingOps(updated);
      return res;
    } finally {
      inFlightDocsRef.current.delete(id);
    }
  }, [syncJournalOpToCloud]);

  const flushPendingSync = useCallback(async (): Promise<number> => {
    const u = auth.currentUser;
    if (!u || !u.emailVerified) return 0;
    if (systemStatus.mode === 'readonly' && !isDeveloper) return 0;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      if (pendingOpsRef.current.length > 0) {
        markPending('Saved on this device — will sync when back online.');
      }
      return 0;
    }
    if (flushingQueueRef.current) return 0;

    const uid = u.uid;
    const ops = loadPendingJournalOps(uid);
    if (ops.length === 0) {
      pendingOpsRef.current = [];
      setPendingOps([]);
      return 0;
    }

    flushingQueueRef.current = true;
    quotaPausedRef.current = false;
    setSyncState('saving');
    let syncedCount = 0;
    let firstError: string | undefined;

    try {
      for (const op of ops) {
        if (inFlightDocsRef.current.has(op.id)) continue;
        const res = await flushDocNow(uid, op.id);
        if (res.ok) {
          syncedCount += 1;
        } else {
          if (!firstError) firstError = res.errorMsg;
          if (res.quotaHit) break;
        }
      }

      if (pendingOpsRef.current.length === 0) {
        backoffAttemptRef.current = 0;
        setLastError(null);
        markSaved();
      } else {
        backoffAttemptRef.current += 1;
        markPending(firstError || 'Saved on this device — waiting to sync to the cloud.');
      }
    } finally {
      flushingQueueRef.current = false;
    }
    return syncedCount;
  }, [flushDocNow, isDeveloper, systemStatus.mode]);

  useEffect(() => {
    flushPendingSyncRef.current = flushPendingSync;
  }, [flushPendingSync]);

  const runCloudSyncDiagnostic = useCallback(async (): Promise<{ ok: boolean; summary: string; details: string[] }> => {
    const details: string[] = [];
    const u = auth.currentUser;
    if (!u) {
      return { ok: false, summary: 'Not signed in.', details: ['Please sign in first to test cloud sync.'] };
    }
    try {
      await u.reload().catch(() => {});
      const tokenRes = await u.getIdTokenResult(true);
      const verified = tokenRes.claims?.email_verified === true;
      details.push(`Account verified: ${verified ? 'Yes' : 'No'} (${u.email || u.uid})`);
      if (!verified) {
        return { ok: false, summary: 'Your email verification is not active in your sign-in token.', details };
      }

      const probeRef = doc(db, 'users', u.uid, 'entries', 'ent_sync_probe_0001');
      const probeBase = buildEntryCreatePayload(u.uid, {
        notebookId: notebooksRef.current[0]?.id || 'nb_default',
        sectionId: sectionsRef.current[0]?.id || 'sec_default',
        entryType: 'note',
        title: 'Sync check',
        date: todayISO(),
        accountType: 'Demo',
      });

      await setDoc(probeRef, {
        ...probeBase,
        ownerId: u.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      details.push('Create test: OK');

      const snap = await getDoc(probeRef);
      details.push(`Read test: ${snap.exists() ? 'OK' : 'Missing'}`);

      await updateDoc(probeRef, {
        title: 'Sync check updated',
        updatedAt: serverTimestamp(),
      });
      details.push('Update test: OK');

      await deleteDoc(probeRef);
      details.push('Cleanup test: OK');

      const queued = loadPendingJournalOps(u.uid);
      if (queued.length > 0) {
        details.push(`Pending items waiting: ${queued.length}`);
        for (const q of queued.slice(0, 5)) {
          const d = await diagnoseEntryUpdateFailure(u.uid, q.id, { ...buildEntryUpdatePayload(q.patch as Partial<JournalEntry>), updatedAt: serverTimestamp() });
          details.push(`Item ${q.id} (${q.kind}): ${d.reasons.join('; ')}`);
        }
        const synced = await flushPendingSync();
        details.push(`Synced now: ${synced}`);
      } else {
        details.push('Pending items waiting: 0');
      }

      const remaining = loadPendingJournalOps(u.uid).length;
      return {
        ok: remaining === 0,
        summary: remaining === 0 ? 'Cloud sync is working properly.' : `Cloud connection works, but ${remaining} item(s) still need attention.`,
        details,
      };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : 'error';
      const msg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
      details.push(`Failed step error (${code}): ${msg}`);
      return { ok: false, summary: `Cloud sync test failed (${code}).`, details };
    }
  }, [buildEntryCreatePayload, buildEntryUpdatePayload, flushPendingSync]);

  // Automatic reconnect / focus / exponential backoff sync loop (zero traffic when queue is empty)
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      quotaPausedRef.current = false;
      backoffAttemptRef.current = 0;
      if (pendingOpsRef.current.length > 0) {
        void flushPendingSyncRef.current();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      if (pendingOpsRef.current.length > 0) {
        markPending('Saved on this device — offline. Will sync automatically when back online.');
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false && pendingOpsRef.current.length > 0) {
        void flushPendingSyncRef.current();
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (pendingOps.length === 0 || !isOnline || quotaPausedRef.current) return;
    if (systemStatus.mode === 'readonly' && !isDeveloper) return;
    const delays = [5000, 15000, 30000, 60000, 180000];
    const delay = delays[Math.min(backoffAttemptRef.current, delays.length - 1)];
    const timer = window.setTimeout(() => {
      void flushPendingSyncRef.current();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [pendingOps, isOnline, systemStatus.mode, isDeveloper]);

  const createEntry = useCallback(async (
    data: Partial<JournalEntry> & Pick<JournalEntry, 'notebookId' | 'sectionId' | 'entryType' | 'title' | 'date' | 'accountType'>
  ) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    const id = makeId('ent');
    const nowIso = new Date().toISOString();
    const cleanCreate = buildEntryCreatePayload(uid, data);
    const localEntry: JournalEntry = {
      id,
      ...(cleanCreate as unknown as Omit<JournalEntry, 'id'>),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // 1. Save locally FIRST so the new entry is safe even if the cloud fails
    const { ops } = upsertPendingJournalOp(uid, {
      id,
      kind: 'create',
      snapshot: localEntry,
      patch: cleanCreate,
    });
    pendingOpsRef.current = ops;
    setPendingOps(ops);
    setEntries((prev) => [localEntry, ...prev.filter((e) => e.id !== id)]);

    // 2. Immediately attempt cloud sync if online
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      markPending('Saved on this device — offline. Will sync automatically when back online.');
      return id;
    }

    markSaving();
    const res = await flushDocNow(uid, id);
    if (res.ok && pendingOpsRef.current.length === 0) {
      backoffAttemptRef.current = 0;
      markSaved();
    } else if (!res.ok) {
      markPending(res.errorMsg || 'Saved on this device — waiting to sync to the cloud.');
    }
    return id;
  }, [buildEntryCreatePayload, flushDocNow, writeBlockedByReadOnly]);

  const updateEntry = useCallback(async (
    id: string,
    patch: Partial<JournalEntry>,
    audit?: { fieldChanged: string; previousValue: string; newValue: string; reason: string }
  ) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    const nowIso = new Date().toISOString();
    const cleanPatch = buildEntryUpdatePayload(patch);
    if (Object.keys(cleanPatch).length === 0 && !audit) return;

    const existingLocal = entriesRef.current.find((e) => e.id === id);
    const mergedLocal: JournalEntry = {
      ...(existingLocal || ({
        id,
        ownerId: uid,
        title: 'Untitled Entry',
        date: todayISO(),
        accountType: 'Demo',
        entryType: 'trade',
        notebookId: notebooksRef.current[0]?.id || 'nb_default',
        sectionId: sectionsRef.current[0]?.id || 'sec_default',
      } as JournalEntry)),
      ...(cleanPatch as Partial<JournalEntry>),
      id,
      updatedAt: nowIso,
    };

    // 1. Save locally FIRST so edits are never lost when cloud sync fails
    const { ops } = upsertPendingJournalOp(uid, {
      id,
      kind: 'update',
      snapshot: mergedLocal,
      patch: cleanPatch,
      audit,
    });
    pendingOpsRef.current = ops;
    setPendingOps(ops);
    setEntries((prev) => {
      const exists = prev.some((e) => e.id === id);
      if (exists) {
        return prev.map((e) => (e.id === id ? { ...e, ...(cleanPatch as Partial<JournalEntry>), updatedAt: nowIso } : e));
      }
      return [mergedLocal, ...prev];
    });

    // 2. Immediately attempt cloud sync if online
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      markPending('Saved on this device — offline. Will sync automatically when back online.');
      return;
    }

    markSaving();
    const res = await flushDocNow(uid, id);
    if (res.ok && pendingOpsRef.current.length === 0) {
      backoffAttemptRef.current = 0;
      markSaved();
    } else if (!res.ok) {
      markPending(res.errorMsg || 'Saved on this device — waiting to sync to the cloud.');
    }
  }, [buildEntryUpdatePayload, flushDocNow, writeBlockedByReadOnly]);

  const deleteEntry = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;

    // 1. Remove locally and queue delete op (or cancel pending create)
    const { ops, op } = upsertPendingJournalOp(uid, {
      id,
      kind: 'delete',
      snapshot: { id },
      patch: {},
    });
    pendingOpsRef.current = ops;
    setPendingOps(ops);
    setEntries((prev) => prev.filter((e) => e.id !== id));

    if (!op) {
      markSaved();
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      markPending('Saved on this device — offline. Will sync automatically when back online.');
      return;
    }

    markSaving();
    const res = await flushDocNow(uid, id);
    if (res.ok) {
      void logAudit('entry', id, 'delete', undefined, undefined, undefined, 'Deleted by user').catch(() => {});
      if (pendingOpsRef.current.length === 0) markSaved();
    } else {
      markPending(res.errorMsg || 'Saved on this device — waiting to sync to the cloud.');
    }
  }, [flushDocNow, writeBlockedByReadOnly, logAudit]);

  // ─── Checklists ───────────────────────────────────────────────────────────
  const saveChecklist = useCallback(async (item: Partial<ChecklistTemplate> & { name: string; items: ChecklistTemplate['items'] }) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    markSaving();
    const isUpdate = Boolean(item.id);
    const id = item.id || makeId('chk');
    const path = `users/${uid}/checklists/${id}`;
    const validCategories = new Set(['Market Context', 'Setup & Trigger', 'Risk & Size', 'Mindset']);
    const cleanItems = item.items.slice(0, 50).map((ci, idx) => {
      const cleaned: ChecklistTemplate['items'][number] = {
        id: clampStr(ci.id || makeId('ci'), 80),
        label: clampStr(ci.label || '', 180),
        mandatory: Boolean(ci.mandatory),
        order: typeof ci.order === 'number' && Number.isFinite(ci.order) ? ci.order : idx,
      };
      if (ci.category && validCategories.has(ci.category)) cleaned.category = ci.category;
      const det = clampStr(ci.detail || '', 240);
      if (det) cleaned.detail = det;
      return cleaned;
    }).filter((ci) => ci.label.length > 0);
    try {
      if (isUpdate) {
        const upd = {
          name: clampStr(item.name, 120),
          description: clampStr(item.description || '', 400),
          strategyName: clampStr(item.strategyName || '', 100),
          instrument: clampStr(item.instrument || '', 32),
          items: cleanItems,
          updatedAt: serverTimestamp(),
        };
        await updateDoc(doc(db, 'users', uid, 'checklists', id), upd);
        setChecklists((prev) => prev.map((c) => (c.id === id ? { ...c, ...upd, id } : c)));
      } else {
        const payload = {
          ownerId: uid,
          name: clampStr(item.name, 120),
          description: clampStr(item.description || '', 400),
          strategyName: clampStr(item.strategyName || '', 100),
          instrument: clampStr(item.instrument || '', 32),
          items: cleanItems,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'users', uid, 'checklists', id), payload);
        setChecklists((prev) => [...prev, { id, ...payload }]);
      }
      markSaved();
      return id;
    } catch (err) {
      markError('Could not save checklist.');
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  }, [writeBlockedByReadOnly]);

  const deleteChecklist = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    markSaving();
    try {
      await deleteDoc(doc(db, 'users', uid, 'checklists', id));
      setChecklists((prev) => prev.filter((c) => c.id !== id));
      if (preferences?.defaultChecklistId === id) {
        await savePreferences({ defaultChecklistId: '' });
      }
      markSaved();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/checklists/${id}`);
    }
  }, [preferences?.defaultChecklistId, savePreferences, writeBlockedByReadOnly]);

  // ─── Page Templates ───────────────────────────────────────────────────────
  const savePageTemplate = useCallback(async (tpl: Partial<PageTemplate> & { name: string; entryType: PageTemplate['entryType'] }) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    markSaving();
    const isUpdate = Boolean(tpl.id);
    const id = tpl.id || makeId('pt');
    const fields = {
      name: clampStr(tpl.name, 120),
      entryType: tpl.entryType,
      strategyName: clampStr(tpl.strategyName || '', 100),
      defaultBias: clampStr(tpl.defaultBias || '', 300),
      defaultRationale: clampStr(tpl.defaultRationale || '', 2000),
      defaultReflectionPrompt: clampStr(tpl.defaultReflectionPrompt || '', 1000),
    };
    try {
      if (isUpdate) {
        await updateDoc(doc(db, 'users', uid, 'pageTemplates', id), { ...fields, updatedAt: serverTimestamp() });
        setPageTemplates((prev) => prev.map((p) => (p.id === id ? { ...p, ...fields } : p)));
      } else {
        await setDoc(doc(db, 'users', uid, 'pageTemplates', id), {
          ownerId: uid,
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setPageTemplates((prev) => [...prev, { id, ownerId: uid, ...fields }]);
      }
      markSaved();
      return id;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `users/${uid}/pageTemplates/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  const deletePageTemplate = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    try {
      await deleteDoc(doc(db, 'users', uid, 'pageTemplates', id));
      setPageTemplates((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/pageTemplates/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  // ─── Psychology Check-ins ─────────────────────────────────────────────────
  const saveCheckIn = useCallback(async (c: Partial<PsychCheckIn> & { phase: PsychCheckIn['phase']; date: string; emotionIntensity: number }) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    markSaving();
    const isUpdate = Boolean(c.id);
    const id = c.id || makeId('ci');
    const fields = {
      phase: c.phase,
      date: clampStr(c.date, 20),
      time: clampStr(c.time || '', 16),
      entryId: clampStr(c.entryId || '', 128),
      mood: clampStr(c.mood || '', 60),
      stress: c.stress ?? null,
      sleepHours: c.sleepHours ?? null,
      confidence: c.confidence ?? null,
      readiness: c.readiness ?? null,
      lossAcceptance: c.lossAcceptance ?? null,
      emotionLabel: clampStr(c.emotionLabel || '', 60),
      emotionIntensity: Math.max(1, Math.min(10, Number(c.emotionIntensity) || 5)),
      trigger: clampStr(c.trigger || '', 400),
      urge: clampStr(c.urge || '', 400),
      actionTaken: clampStr(c.actionTaken || '', 600),
      reflection: clampStr(c.reflection || '', 2000),
    };
    try {
      if (isUpdate) {
        await updateDoc(doc(db, 'users', uid, 'checkIns', id), { ...fields, updatedAt: serverTimestamp() });
        setCheckIns((prev) => prev.map((x) => (x.id === id ? { ...x, ...fields } : x)));
      } else {
        await setDoc(doc(db, 'users', uid, 'checkIns', id), {
          ownerId: uid,
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setCheckIns((prev) => [{ id, ownerId: uid, ...fields }, ...prev]);
      }
      markSaved();
      return id;
    } catch (err) {
      markError('Could not save check-in.');
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `users/${uid}/checkIns/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  const deleteCheckIn = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    try {
      await deleteDoc(doc(db, 'users', uid, 'checkIns', id));
      setCheckIns((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/checkIns/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  // ─── AI Reviews (immutable separate record) ───────────────────────────────
  const saveAiReview = useCallback(async (r: Omit<AiReview, 'id' | 'ownerId' | 'createdAt'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    markSaving();
    const id = makeId('air');
    const payload = {
      ownerId: uid,
      entryId: clampStr(r.entryId || '', 128),
      scope: r.scope,
      consentGranted: true,
      includeTranscript: Boolean(r.includeTranscript),
      processVerdict: clampStr(r.processVerdict || '', 100),
      summary: clampStr(r.summary, 4000),
      strengths: (r.strengths || []).slice(0, 20),
      challenges: (r.challenges || []).slice(0, 20),
      patternsDetected: (r.patternsDetected || []).slice(0, 20),
      correctiveExercises: (r.correctiveExercises || []).slice(0, 20),
      evidenceRefs: (r.evidenceRefs || []).slice(0, 30),
      model: clampStr(r.model, 64),
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', uid, 'aiReviews', id), payload);
      setAiReviews((prev) => [{ id, ...payload, createdAt: new Date().toISOString() }, ...prev]);
      markSaved();
      return id;
    } catch (err) {
      markError('Could not save AI Coach review.');
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}/aiReviews/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  const deleteAiReview = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    try {
      await deleteDoc(doc(db, 'users', uid, 'aiReviews', id));
      setAiReviews((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/aiReviews/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  // ─── Growth Snapshots ─────────────────────────────────────────────────────
  const saveGrowthSnapshot = useCallback(async (s: Omit<GrowthSnapshot, 'id' | 'ownerId' | 'createdAt'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    markSaving();
    const id = makeId('gs');
    const payload = {
      ownerId: uid,
      date: clampStr(s.date, 20),
      methodologyVersion: clampStr(s.methodologyVersion, 20),
      compositeScore: s.compositeScore ?? null,
      dimensions: s.dimensions,
      evidenceCount: s.evidenceCount,
      confidenceLabel: clampStr(s.confidenceLabel || 'Unavailable', 40),
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', uid, 'growthSnapshots', id), payload);
      setGrowthSnapshots((prev) => [{ id, ...payload, createdAt: new Date().toISOString() }, ...prev]);
      markSaved();
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}/growthSnapshots/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  // ─── Sessions ─────────────────────────────────────────────────────────────
  const saveSession = useCallback(async (s: Partial<TradeSession> & { name: string; marketSession: TradeSession['marketSession']; date: string; accountType: TradeSession['accountType']; status: TradeSession['status'] }) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    markSaving();
    const isUpdate = Boolean(s.id);
    const id = s.id || makeId('ses');
    const fields = {
      name: clampStr(s.name, 120),
      marketSession: s.marketSession,
      date: clampStr(s.date, 20),
      accountType: s.accountType,
      prepNotes: clampStr(s.prepNotes || '', 3000),
      reviewNotes: clampStr(s.reviewNotes || '', 3000),
      status: s.status,
    };
    try {
      if (isUpdate) {
        await updateDoc(doc(db, 'users', uid, 'sessions', id), { ...fields, updatedAt: serverTimestamp() });
        setSessions((prev) => prev.map((x) => (x.id === id ? { ...x, ...fields } : x)));
      } else {
        await setDoc(doc(db, 'users', uid, 'sessions', id), {
          ownerId: uid,
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSessions((prev) => [{ id, ownerId: uid, ...fields }, ...prev]);
      }
      markSaved();
      return id;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `users/${uid}/sessions/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  const deleteSession = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    try {
      await deleteDoc(doc(db, 'users', uid, 'sessions', id));
      setSessions((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/sessions/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  // ─── Weekly Plans ─────────────────────────────────────────────────────────
  const saveWeeklyPlan = useCallback(async (w: Partial<WeeklyPlan> & { weekStart: string; weekLabel: string; originalSundayPlan: WeeklyPlan['originalSundayPlan'] }) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    markSaving();
    const isUpdate = Boolean(w.id);
    const id = w.id || makeId('wp');
    const optionalExtras: Record<string, unknown> = {};
    if (w.coverColor !== undefined && w.coverColor !== null) optionalExtras.coverColor = clampStr(w.coverColor, 80);
    if (w.isFavorite !== undefined) optionalExtras.isFavorite = Boolean(w.isFavorite);
    if (isPlainObject(w.checklistSnapshot)) optionalExtras.checklistSnapshot = sanitizeMap(w.checklistSnapshot, 10);
    if (Array.isArray(w.voiceNotesMeta)) optionalExtras.voiceNotesMeta = w.voiceNotesMeta.slice(0, 20);
    if (Array.isArray(w.attachmentsMeta)) optionalExtras.attachmentsMeta = w.attachmentsMeta.slice(0, 30);

    try {
      if (isUpdate) {
        const upd = sanitizeForFirestore({
          weekLabel: clampStr(w.weekLabel, 80),
          originalSundayPlan: sanitizeMap(w.originalSundayPlan, 20),
          midWeekUpdates: Array.isArray(w.midWeekUpdates) ? w.midWeekUpdates.slice(0, 40) : [],
          saturdayEvaluation: sanitizeMap(w.saturdayEvaluation, 20),
          isSundayLocked: Boolean(w.isSundayLocked),
          ...optionalExtras,
          updatedAt: serverTimestamp(),
        });
        await retryOnPermissionDenied(() =>
          updateDoc(doc(db, 'users', uid, 'weeklyPlans', id), upd)
        );
        setWeeklyPlans((prev) => prev.map((x) => (x.id === id ? { ...x, ...upd } : x)));
      } else {
        const payload = sanitizeForFirestore({
          ownerId: uid,
          weekStart: clampStr(w.weekStart, 20),
          weekLabel: clampStr(w.weekLabel, 80),
          originalSundayPlan: sanitizeMap(w.originalSundayPlan, 20),
          midWeekUpdates: Array.isArray(w.midWeekUpdates) ? w.midWeekUpdates.slice(0, 40) : [],
          saturdayEvaluation: sanitizeMap(w.saturdayEvaluation, 20),
          isSundayLocked: Boolean(w.isSundayLocked),
          ...optionalExtras,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await retryOnPermissionDenied(() =>
          setDoc(doc(db, 'users', uid, 'weeklyPlans', id), payload)
        );
        setWeeklyPlans((prev) => [{ id, ...payload }, ...prev]);
      }
      markSaved();
      return id;
    } catch (err) {
      markError(formatSaveError(err, 'Could not save weekly plan.', `${isUpdate ? 'update' : 'create'} weeklyPlans/${id}`));
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `users/${uid}/weeklyPlans/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  const deleteWeeklyPlan = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    try {
      await deleteDoc(doc(db, 'users', uid, 'weeklyPlans', id));
      setWeeklyPlans((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/weeklyPlans/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  // ─── Strategies ───────────────────────────────────────────────────────────
  const saveStrategy = useCallback(async (s: Partial<StrategyDoc> & { name: string; summary: string }) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return '';
    markSaving();
    const isUpdate = Boolean(s.id);
    const id = s.id || makeId('str');
    const fields = {
      name: clampStr(s.name, 120),
      summary: clampStr(s.summary, 600),
      entryCriteria: clampStr(s.entryCriteria || '', 4000),
      invalidationRules: clampStr(s.invalidationRules || '', 2000),
      riskRules: clampStr(s.riskRules || '', 2000),
      preferredSessions: clampStr(s.preferredSessions || '', 200),
      preferredInstruments: clampStr(s.preferredInstruments || '', 200),
    };
    try {
      if (isUpdate) {
        await updateDoc(doc(db, 'users', uid, 'strategies', id), { ...fields, updatedAt: serverTimestamp() });
        setStrategies((prev) => prev.map((x) => (x.id === id ? { ...x, ...fields } : x)));
      } else {
        await setDoc(doc(db, 'users', uid, 'strategies', id), {
          ownerId: uid,
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setStrategies((prev) => [...prev, { id, ownerId: uid, ...fields }]);
      }
      markSaved();
      return id;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `users/${uid}/strategies/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  const deleteStrategy = useCallback(async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    try {
      await deleteDoc(doc(db, 'users', uid, 'strategies', id));
      setStrategies((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/strategies/${id}`);
    }
  }, [writeBlockedByReadOnly]);

  // ─── Calendar Days ────────────────────────────────────────────────────────
  const saveCalendarDay = useCallback(async (d: { date: string; status: CalendarDay['status']; note?: string }) => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    markSaving();
    const id = `day_${d.date.replace(/[^0-9]/g, '')}`;
    const existing = calendarDays.find((c) => c.id === id || c.date === d.date);
    try {
      if (existing) {
        await updateDoc(doc(db, 'users', uid, 'calendarDays', existing.id), {
          date: d.date,
          status: d.status,
          note: clampStr(d.note || '', 1500),
          updatedAt: serverTimestamp(),
        });
        setCalendarDays((prev) => prev.map((x) => (x.id === existing.id ? { ...x, ...d } : x)));
      } else {
        await setDoc(doc(db, 'users', uid, 'calendarDays', id), {
          ownerId: uid,
          date: d.date,
          status: d.status,
          note: clampStr(d.note || '', 1500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setCalendarDays((prev) => [...prev, { id, ownerId: uid, date: d.date, status: d.status, note: d.note }]);
      }
      markSaved();
    } catch (err) {
      handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, `users/${uid}/calendarDays/${id}`);
    }
  }, [calendarDays, writeBlockedByReadOnly]);

  // ─── Explicit one-click Starter Workspace (<= 10 docs) ────────────────────
  const loadStarterWorkspace = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return;
    markSaving();
    const batch = writeBatch(db);
    const nbTrade = 'nb_trading_journal';
    const nbPsych = 'nb_psychology';
    const nbStrat = 'nb_strategies';
    const secMonth = 'sec_dec_2026';
    const secWeekly = 'sec_weekly_refl';
    const chkId = 'chk_london_core';
    const strId = 'str_breakout';
    const entId1 = 'ent_starter_1';
    const today = todayISO();
    const monthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    batch.set(doc(db, 'users', uid, 'notebooks', nbTrade), {
      ownerId: uid, title: 'Trading Journal', description: 'Primary record for Live and Demo executions.',
      category: 'trading', defaultAccountType: 'Demo', sortOrder: 0, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'notebooks', nbPsych), {
      ownerId: uid, title: 'Psychology', description: 'Weekly reflections, triggers, and mindset audits.',
      category: 'psychology', defaultAccountType: 'Demo', sortOrder: 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'notebooks', nbStrat), {
      ownerId: uid, title: 'Strategies & Learning', description: 'Playbook rules, case studies, and reference notes.',
      category: 'strategies', defaultAccountType: 'Demo', sortOrder: 2, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'sections', secMonth), {
      ownerId: uid, notebookId: nbTrade, title: monthLabel, groupBy: 'month', sortOrder: 0, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'sections', secWeekly), {
      ownerId: uid, notebookId: nbPsych, title: 'Weekly Reflections', groupBy: 'custom', sortOrder: 0, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'checklists', chkId), {
      ownerId: uid, name: 'Core Execution Checklist', description: 'Pre-entry confirmation and risk guardrails.',
      strategyName: 'Structure Breakout', instrument: 'XAUUSD',
      items: [
        { id: 'c1', label: 'Higher-timeframe bias aligned with setup direction', mandatory: true, order: 0 },
        { id: 'c2', label: 'Clear invalidation level and stop-loss defined before entry', mandatory: true, order: 1 },
        { id: 'c3', label: 'Risk per trade within guardrail limit', mandatory: true, order: 2 },
        { id: 'c4', label: 'No revenge trading or chasing after a recent loss', mandatory: true, order: 3 },
        { id: 'c5', label: 'Session news calendar checked', mandatory: false, order: 4 },
      ],
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'strategies', strId), {
      ownerId: uid, name: 'Structure Breakout', summary: 'Wait for HTF range break, retest, and rejection close inside active session.',
      entryCriteria: '1. Identify clean London or NY liquidity range.\n2. Wait for decisive break and close.\n3. Enter on pullback confirmation with invalidation beyond pivot.',
      invalidationRules: 'Close back inside prior range structure.',
      riskRules: 'Max 1% risk per trade; never widen stop-loss.',
      preferredSessions: 'London, New York', preferredInstruments: 'XAUUSD, EURUSD, GBPUSD',
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'entries', entId1), {
      ownerId: uid, notebookId: nbTrade, sectionId: secMonth, entryType: 'trade',
      title: 'Welcome Page — How to use TradeMind', date: today, time: '09:00',
      instrument: 'XAUUSD', direction: 'Long', accountType: 'Demo', strategyName: 'Structure Breakout',
      tags: ['starter', 'guide'], outcome: 'No Trade', realisedPnL: 0,
      riskPercent: 0, executionQuality: 'Unrated', ruleAdherence: 'Unrated', confidence: 7,
      beforeTrade: {
        marketBias: 'Replace this starter note with your real market analysis and invalidation before taking any trade.',
        setupRationale: 'Checklists, voice notes, screenshots, and AI reviews all live inside this single connected record.',
      },
      duringTrade: {}, afterTrade: {},
      reflection: 'Core principle: measure the quality of your decisions and behaviour separately from the financial outcome.',
      checklistSnapshot: {
        templateId: chkId, templateName: 'Core Execution Checklist', capturedAt: new Date().toISOString(),
        items: [
          { id: 'c1', label: 'Higher-timeframe bias aligned with setup direction', mandatory: true, checked: false },
          { id: 'c2', label: 'Clear invalidation level and stop-loss defined before entry', mandatory: true, checked: false },
          { id: 'c3', label: 'Risk per trade within guardrail limit', mandatory: true, checked: false },
          { id: 'c4', label: 'No revenge trading or chasing after a recent loss', mandatory: true, checked: false },
        ],
      },
      voiceNotesMeta: [], attachmentsMeta: [], isArchived: false,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'settings', 'preferences'), {
      ...DEFAULT_PREFS, ...(preferences || {}), ownerId: uid, starterSeeded: true, updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      await refreshData();
      markSaved();
    } catch (err) {
      markError('Could not load starter workspace.');
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/batch_seed`);
    }
  }, [preferences, refreshData, writeBlockedByReadOnly]);

  // ─── Developer / Admin Controls ───────────────────────────────────────────
  const updateSystemStatus = useCallback(async (patch: Partial<SystemStatus>, logDetail: string) => {
    const u = auth.currentUser;
    if (!u || !isDeveloper) return;
    markSaving();
    const merged: SystemStatus = {
      ...systemStatus,
      ...patch,
      updatedByEmail: clampStr(u.email || '', 200),
    };
    try {
      await setDoc(doc(db, 'systemConfig', 'status'), {
        ...merged,
        updatedAt: serverTimestamp(),
      });
      const logId = makeId('slog');
      await setDoc(doc(db, 'systemLogs', logId), {
        action: `system_mode:${merged.mode}`,
        detail: clampStr(logDetail, 1000),
        actorUid: u.uid,
        actorEmail: clampStr(u.email || '', 200),
        createdAt: serverTimestamp(),
      });
      setSystemLogs((prev) => [
        { id: logId, action: `system_mode:${merged.mode}`, detail: logDetail, actorUid: u.uid, actorEmail: u.email || '', createdAt: new Date().toISOString() },
        ...prev,
      ]);
      markSaved();
    } catch (err) {
      markError('Could not update system status.');
      handleFirestoreError(err, OperationType.WRITE, 'systemConfig/status');
    }
  }, [isDeveloper, systemStatus]);

  const addChangelogItem = useCallback(async (item: Omit<ChangelogItem, 'id' | 'createdBy' | 'createdAt'>) => {
    const u = auth.currentUser;
    if (!u || !isDeveloper) return;
    markSaving();
    const id = makeId('chg');
    const payload = {
      version: clampStr(item.version, 40),
      title: clampStr(item.title, 160),
      notes: clampStr(item.notes, 3000),
      releaseType: item.releaseType,
      createdBy: u.uid,
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'changelog', id), payload);
      setChangelog((prev) => [{ id, ...payload, createdAt: new Date().toISOString() }, ...prev]);
      markSaved();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `changelog/${id}`);
    }
  }, [isDeveloper]);

  const assertStrictDeveloper = useCallback(() => {
    const u = auth.currentUser;
    if (!u || !u.emailVerified || (u.email || '').trim().toLowerCase() !== DEVELOPER_EMAIL.toLowerCase()) {
      throw new Error('Developer access is restricted strictly to the owner account.');
    }
    return u;
  }, []);

  const updateChangelogItem = useCallback(async (id: string, patch: Pick<ChangelogItem, 'version' | 'title' | 'notes' | 'releaseType'>) => {
    assertStrictDeveloper();
    markSaving();
    const clean = {
      version: clampStr(patch.version, 40),
      title: clampStr(patch.title, 160),
      notes: clampStr(patch.notes, 3000),
      releaseType: patch.releaseType,
    };
    try {
      await updateDoc(doc(db, 'changelog', id), clean);
      setChangelog((prev) => prev.map((c) => (c.id === id ? { ...c, ...clean } : c)));
      markSaved();
    } catch (err) {
      markError('Could not update release note.');
      handleFirestoreError(err, OperationType.UPDATE, `changelog/${id}`);
    }
  }, [assertStrictDeveloper]);

  const deleteChangelogItem = useCallback(async (id: string) => {
    assertStrictDeveloper();
    try {
      await deleteDoc(doc(db, 'changelog', id));
      setChangelog((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `changelog/${id}`);
    }
  }, [assertStrictDeveloper]);

  const addSystemLog = useCallback(async (action: string, detail: string) => {
    const u = assertStrictDeveloper();
    markSaving();
    const id = makeId('slog');
    const payload = {
      action: clampStr(action.trim() || 'manual_note', 120),
      detail: clampStr(detail.trim(), 1000),
      actorUid: u.uid,
      actorEmail: clampStr(u.email || '', 200),
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'systemLogs', id), payload);
      setSystemLogs((prev) => [{ id, ...payload, createdAt: new Date().toISOString() }, ...prev]);
      markSaved();
    } catch (err) {
      markError('Could not create system log.');
      handleFirestoreError(err, OperationType.CREATE, `systemLogs/${id}`);
    }
  }, [assertStrictDeveloper]);

  const updateSystemLog = useCallback(async (id: string, patch: { action: string; detail: string }) => {
    const u = assertStrictDeveloper();
    markSaving();
    const clean = {
      action: clampStr(patch.action.trim(), 120),
      detail: clampStr(patch.detail.trim(), 1000),
      actorEmail: clampStr(u.email || '', 200),
    };
    try {
      await updateDoc(doc(db, 'systemLogs', id), clean);
      setSystemLogs((prev) => prev.map((l) => (l.id === id ? { ...l, ...clean } : l)));
      markSaved();
    } catch (err) {
      markError('Could not update system log.');
      handleFirestoreError(err, OperationType.UPDATE, `systemLogs/${id}`);
    }
  }, [assertStrictDeveloper]);

  const deleteSystemLog = useCallback(async (id: string) => {
    assertStrictDeveloper();
    try {
      await deleteDoc(doc(db, 'systemLogs', id));
      setSystemLogs((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `systemLogs/${id}`);
    }
  }, [assertStrictDeveloper]);

  // Full Owner CRUD across any workspace collection (strictly locked to macreygichiri08@gmail.com)
  const devCreateRecord = useCallback(async (collectionName: string, docId: string | undefined, data: Record<string, unknown>) => {
    const u = assertStrictDeveloper();
    markSaving();
    const cleanId = (docId?.trim() || makeId('dev')).replace(/[^a-zA-Z0-9_-]/g, '_');
    const isGlobal = collectionName === 'changelog' || collectionName === 'systemLogs';
    const path = isGlobal ? `${collectionName}/${cleanId}` : `users/${u.uid}/${collectionName}/${cleanId}`;
    const payload: Record<string, unknown> = { ...data };
    delete payload.id;
    if (isGlobal) {
      if (collectionName === 'changelog') payload.createdBy = u.uid;
      if (collectionName === 'systemLogs') {
        payload.actorUid = u.uid;
        payload.actorEmail = clampStr(u.email || '', 200);
      }
      payload.createdAt = serverTimestamp();
    } else {
      payload.ownerId = u.uid;
      payload.createdAt = serverTimestamp();
      if (!['aiReviews', 'growthSnapshots', 'auditLogs'].includes(collectionName)) {
        payload.updatedAt = serverTimestamp();
      }
    }
    try {
      await setDoc(doc(db, path), payload);
      await refreshData();
      markSaved();
      return cleanId;
    } catch (err) {
      markError('Could not create record.');
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }, [assertStrictDeveloper, refreshData]);

  const devUpdateRecord = useCallback(async (collectionName: string, docId: string, data: Record<string, unknown>) => {
    const u = assertStrictDeveloper();
    markSaving();
    const isGlobal = collectionName === 'changelog' || collectionName === 'systemLogs';
    const path = isGlobal ? `${collectionName}/${docId}` : `users/${u.uid}/${collectionName}/${docId}`;
    const payload: Record<string, unknown> = { ...data };
    delete payload.id;
    delete payload.createdAt;
    delete payload.ownerId;
    delete payload.createdBy;
    delete payload.actorUid;
    if (!isGlobal && !['aiReviews', 'growthSnapshots', 'auditLogs'].includes(collectionName)) {
      payload.updatedAt = serverTimestamp();
    }
    try {
      await updateDoc(doc(db, path), payload);
      await refreshData();
      markSaved();
    } catch (err) {
      markError('Could not update record.');
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }, [assertStrictDeveloper, refreshData]);

  const devDeleteRecord = useCallback(async (collectionName: string, docId: string) => {
    const u = assertStrictDeveloper();
    markSaving();
    const isGlobal = collectionName === 'changelog' || collectionName === 'systemLogs';
    const path = isGlobal ? `${collectionName}/${docId}` : `users/${u.uid}/${collectionName}/${docId}`;
    try {
      await deleteDoc(doc(db, path));
      await refreshData();
      markSaved();
    } catch (err) {
      markError('Could not delete record.');
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, [assertStrictDeveloper, refreshData]);

  // ─── Full JSON Vault Export & Restore (Data Safety Guarantee) ────────────
  const exportFullBackup = useCallback(() => ({
    format: 'trademind-backup-v1',
    exportedAt: new Date().toISOString(),
    version: systemStatus.currentVersion,
    preferences,
    notebooks,
    sections,
    entries,
    checklists,
    pageTemplates,
    checkIns,
    aiReviews,
    growthSnapshots,
    sessions,
    weeklyPlans,
    strategies,
    calendarDays,
    auditLogs,
  }), [
    systemStatus.currentVersion, preferences, notebooks, sections, entries, checklists,
    pageTemplates, checkIns, aiReviews, growthSnapshots, sessions, weeklyPlans,
    strategies, calendarDays, auditLogs,
  ]);

  const importFullBackup = useCallback(async (payload: Record<string, unknown>): Promise<number> => {
    const uid = auth.currentUser?.uid;
    if (!uid || writeBlockedByReadOnly()) return 0;
    if (payload.format !== 'trademind-backup-v1' && payload.format !== 'mindpip-backup-v1') {
      throw new Error('Invalid backup format. Expected a TradeMind JSON backup file.');
    }
    markSaving();
    const restoreList = async (colName: string, arr: unknown) => {
      if (!Array.isArray(arr)) return 0;
      let count = 0;
      for (const raw of arr.slice(0, 150)) {
        if (!raw || typeof raw !== 'object') continue;
        const item = raw as Record<string, unknown>;
        const id = typeof item.id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(item.id)
          ? item.id
          : makeId(colName.slice(0, 3));
        const { id: _ignored, ...rest } = item;
        void _ignored;
        const clean: Record<string, unknown> = { ...rest, ownerId: uid };
        if (colName !== 'auditLogs' && colName !== 'aiReviews' && colName !== 'growthSnapshots') {
          clean.updatedAt = serverTimestamp();
        }
        clean.createdAt = serverTimestamp();
        await setDoc(doc(db, 'users', uid, colName, id), clean);
        count++;
      }
      return count;
    };

    try {
      let total = 0;
      total += await restoreList('notebooks', payload.notebooks);
      total += await restoreList('sections', payload.sections);
      total += await restoreList('checklists', payload.checklists);
      total += await restoreList('strategies', payload.strategies);
      total += await restoreList('entries', payload.entries);
      total += await restoreList('checkIns', payload.checkIns);
      total += await restoreList('sessions', payload.sessions);
      total += await restoreList('weeklyPlans', payload.weeklyPlans);
      total += await restoreList('calendarDays', payload.calendarDays);
      await refreshData();
      markSaved();
      return total;
    } catch (err) {
      markError('Backup restore encountered an error.');
      throw err;
    }
  }, [refreshData, writeBlockedByReadOnly]);

  const pendingSyncIds = useMemo(() => pendingOps.map((op) => op.id), [pendingOps]);
  const pendingSyncCount = pendingOps.length;

  const value = useMemo<AppContextValue>(() => ({
    user, authReady, authLoading, authError, isDeveloper, dbConnected,
    theme, toggleTheme, setTheme,
    systemStatus, changelog, systemLogs, dataLoading, syncState,
    pendingSyncCount, pendingSyncIds, isOnline,
    lastError, clearLastError, flushPendingSync, runCloudSyncDiagnostic,
    accountFilter, setAccountFilter,
    preferences, notebooks, sections, entries, checklists, pageTemplates,
    checkIns, aiReviews, growthSnapshots, sessions, weeklyPlans, strategies,
    calendarDays, auditLogs,
    signIn, signInWithEmail, signUpWithEmail, resetPassword, resendVerificationEmail, refreshAuthUser, clearAuthError, signOut, refreshData, savePreferences,
    createNotebook, updateNotebook, deleteNotebook,
    createSection, updateSection, deleteSection,
    createEntry, updateEntry, deleteEntry,
    saveChecklist, deleteChecklist,
    savePageTemplate, deletePageTemplate,
    saveCheckIn, deleteCheckIn,
    saveAiReview, deleteAiReview,
    saveGrowthSnapshot,
    saveSession, deleteSession,
    saveWeeklyPlan, deleteWeeklyPlan,
    saveStrategy, deleteStrategy,
    saveCalendarDay,
    loadStarterWorkspace,
    updateSystemStatus,
    addChangelogItem, updateChangelogItem, deleteChangelogItem,
    addSystemLog, updateSystemLog, deleteSystemLog,
    devCreateRecord, devUpdateRecord, devDeleteRecord,
    exportFullBackup, importFullBackup,
  }), [
    user, authRevision, authReady, authLoading, authError, isDeveloper, dbConnected,
    theme, toggleTheme, setTheme,
    systemStatus, changelog, systemLogs, dataLoading, syncState,
    pendingSyncCount, pendingSyncIds, isOnline,
    lastError, clearLastError, flushPendingSync, runCloudSyncDiagnostic,
    accountFilter, preferences, notebooks, sections, entries, checklists,
    pageTemplates, checkIns, aiReviews, growthSnapshots, sessions, weeklyPlans,
    strategies, calendarDays, auditLogs,
    signIn, signInWithEmail, signUpWithEmail, resetPassword, resendVerificationEmail, refreshAuthUser, clearAuthError, signOut, refreshData, savePreferences,
    createNotebook, updateNotebook, deleteNotebook,
    createSection, updateSection, deleteSection,
    createEntry, updateEntry, deleteEntry,
    saveChecklist, deleteChecklist,
    savePageTemplate, deletePageTemplate,
    saveCheckIn, deleteCheckIn,
    saveAiReview, deleteAiReview,
    saveGrowthSnapshot,
    saveSession, deleteSession,
    saveWeeklyPlan, deleteWeeklyPlan,
    saveStrategy, deleteStrategy,
    saveCalendarDay,
    loadStarterWorkspace,
    updateSystemStatus,
    addChangelogItem, updateChangelogItem, deleteChangelogItem,
    addSystemLog, updateSystemLog, deleteSystemLog,
    devCreateRecord, devUpdateRecord, devDeleteRecord,
    exportFullBackup, importFullBackup,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
