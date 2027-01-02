export type ThemeMode = 'dark' | 'light';
export type AccountType = 'Live' | 'Demo';
export type EntryAccountType = 'Live' | 'Demo' | 'Backtest';
export type AccountFilter = 'Live' | 'Demo' | 'Combined';
export type EntryType = 'trade' | 'reflection' | 'voice' | 'note';
export type TradeDirection = 'Long' | 'Short' | 'N/A';
export type TradeOutcome = 'Win' | 'Loss' | 'Breakeven' | 'Open' | 'No Trade' | 'N/A';
export type ExecutionQuality = 'A' | 'B' | 'C' | 'D' | 'Unrated';
export type RuleAdherence = 'Followed' | 'Minor Deviation' | 'Rule Break' | 'Unrated';
export type NotebookCategory = 'trading' | 'psychology' | 'strategies' | 'learning' | 'general';
export type SystemMode = 'live' | 'maintenance' | 'readonly';
export type CheckInPhase = 'before_trading' | 'before_entry' | 'during_trade' | 'after_trade';
export type RecordingMoment = 'Before Trading' | 'During Trade' | 'After Trading';
export type CalendarDayStatus = 'traded' | 'deliberate_no_trade' | 'no_valid_setup' | 'did_not_trade';

export type DisplayFormat = 'currency' | 'percent' | 'r' | 'pips' | 'privacy';

export type NavSection =
  | 'overview'
  | 'trades'
  | 'journal'
  | 'backtest'
  | 'calendar'
  | 'psychology'
  | 'analytics'
  | 'coach'
  | 'checklists'
  | 'sessions'
  | 'weekly'
  | 'guardrails'
  | 'strategies'
  | 'reports'
  | 'settings'
  | 'community'
  | 'developer';

export interface SystemStatus {
  mode: SystemMode;
  maintenanceTitle: string;
  maintenanceMessage: string;
  estimatedReturn?: string;
  announcement?: string;
  announcementActive?: boolean;
  currentVersion: string;
  allowNewSignups: boolean;
  updatedByEmail?: string;
  updatedAt?: unknown;
}

export interface ChangelogItem {
  id: string;
  version: string;
  title: string;
  notes: string;
  releaseType: 'feature' | 'fix' | 'maintenance' | 'security';
  createdBy: string;
  createdAt?: unknown;
}

export interface SystemLog {
  id: string;
  action: string;
  detail: string;
  actorUid: string;
  actorEmail: string;
  createdAt?: unknown;
}

export interface UserPreferences {
  ownerId: string;
  theme: ThemeMode;
  defaultAccountType: AccountType;
  timezone: string;
  currency?: string;
  aiReviewConsentDefault?: boolean;
  aiAudioConsentDefault?: boolean;
  sundayPrepTime?: string;
  saturdayEvalTime?: string;
  maxRiskPerTradePct?: number;
  maxDailyLossPct?: number;
  maxConsecutiveLosses?: number;
  maxTradesPerDay?: number;
  defaultChecklistId?: string;
  starterSeeded?: boolean;
  updatedAt?: unknown;
}

export interface Notebook {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  category: NotebookCategory;
  defaultAccountType: AccountType;
  sortOrder?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Section {
  id: string;
  ownerId: string;
  notebookId: string;
  title: string;
  groupBy?: string;
  sortOrder?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ChecklistCategory = 'Market Context' | 'Setup & Trigger' | 'Risk & Size' | 'Mindset';

export interface ChecklistItemDef {
  id: string;
  label: string;
  mandatory: boolean;
  order: number;
  category?: ChecklistCategory;
  detail?: string;
}

export interface ChecklistTemplate {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  strategyName?: string;
  instrument?: string;
  items: ChecklistItemDef[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChecklistSnapshotItem {
  id: string;
  label: string;
  mandatory: boolean;
  checked: boolean;
  note?: string;
  category?: ChecklistCategory;
  detail?: string;
}

export interface ChecklistSnapshot {
  templateId?: string;
  templateName: string;
  capturedAt: string;
  items: ChecklistSnapshotItem[];
}

export interface VoiceNoteMeta {
  id: string;
  label: string;
  moment: RecordingMoment;
  durationSec: number;
  mimeType: string;
  sizeBytes: number;
  recordedAt: string;
  transcript?: string;
  transcriptModel?: string;
  consentForAi?: boolean;
  vaultKey: string;
}

export interface AttachmentMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  addedAt: string;
  caption?: string;
  vaultKey: string;
}

export interface BeforeTradeNotes {
  marketBias?: string;
  tradingSetup?: string;
  setupRationale?: string;
  analysis?: string;
  emotionalState?: string;
  intendedEntry?: string;
  invalidation?: string;
  stopLoss?: string;
  takeProfit?: string;
  positionSize?: string;
  riskPlan?: string;
}

export interface DuringTradeNotes {
  decisions?: string;
  emotionalChanges?: string;
  adjustments?: string;
  urges?: string;
  actionReasons?: string;
}

export interface AfterTradeNotes {
  closeReason?: string;
  planFollowed?: 'Yes' | 'Partially' | 'No' | '';
  emotionalResponse?: string;
  wentWell?: string;
  wentWrong?: string;
  lessons?: string;
  nextAction?: string;
}

export interface JournalEntry {
  id: string;
  ownerId: string;
  notebookId: string;
  sectionId: string;
  parentPageId?: string;
  entryType: EntryType;
  title: string;
  date: string;
  time?: string;
  instrument?: string;
  direction?: TradeDirection;
  accountType: EntryAccountType;
  backtestFromDate?: string;
  backtestToDate?: string;
  backtestTimeframe?: string;
  strategyName?: string;
  sessionId?: string;
  tags?: string[];
  outcome?: TradeOutcome;
  realisedPnL?: number | null;
  feesSwaps?: number | null;
  unrealisedPnL?: number | null;
  riskPercent?: number | null;
  plannedRR?: number | null;
  achievedR?: number | null;
  executionQuality?: ExecutionQuality;
  ruleAdherence?: RuleAdherence;
  confidence?: number | null;
  beforeTrade?: BeforeTradeNotes;
  duringTrade?: DuringTradeNotes;
  afterTrade?: AfterTradeNotes;
  reflection?: string;
  checklistSnapshot?: ChecklistSnapshot;
  voiceNotesMeta?: VoiceNoteMeta[];
  attachmentsMeta?: AttachmentMeta[];
  coverColor?: string;
  isFavorite?: boolean;
  isArchived?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PageTemplate {
  id: string;
  ownerId: string;
  name: string;
  entryType: EntryType;
  strategyName?: string;
  defaultBias?: string;
  defaultRationale?: string;
  defaultReflectionPrompt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PsychCheckIn {
  id: string;
  ownerId: string;
  phase: CheckInPhase;
  date: string;
  time?: string;
  entryId?: string;
  mood?: string;
  stress?: number | null;
  sleepHours?: number | null;
  confidence?: number | null;
  readiness?: number | null;
  lossAcceptance?: number | null;
  emotionLabel?: string;
  emotionIntensity: number;
  trigger?: string;
  urge?: string;
  actionTaken?: string;
  reflection?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiReview {
  id: string;
  ownerId: string;
  entryId?: string;
  scope: 'entry' | 'multi_entry' | 'pattern_audit';
  consentGranted: boolean;
  includeTranscript?: boolean;
  processVerdict?: string;
  summary: string;
  strengths?: string[];
  challenges?: string[];
  patternsDetected?: string[];
  correctiveExercises?: string[];
  evidenceRefs?: string[];
  model: string;
  createdAt?: unknown;
}

export interface GrowthDimensionScore {
  key: 'awareness' | 'regulation' | 'discipline' | 'patience' | 'reflection';
  label: string;
  weight: number;
  score: number | null;
  evidenceCount: number;
  available: boolean;
  note: string;
}

export interface GrowthSnapshot {
  id: string;
  ownerId: string;
  date: string;
  methodologyVersion: string;
  compositeScore?: number | null;
  dimensions: Record<string, GrowthDimensionScore>;
  evidenceCount: number;
  confidenceLabel?: string;
  createdAt?: unknown;
}

export interface TradeSession {
  id: string;
  ownerId: string;
  name: string;
  marketSession: 'Asian' | 'London' | 'New York' | 'London-NY Overlap' | 'Custom';
  date: string;
  accountType: AccountType;
  prepNotes?: string;
  reviewNotes?: string;
  status: 'Planned' | 'Active' | 'Closed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WeeklyPairBias = 'Bullish' | 'Bearish' | 'Range / Neutral' | 'Waiting' | '';

export interface WeeklyPairPlan {
  id: string;
  instrument: string;
  bias: WeeklyPairBias;
  confidence: number;
  areasOfInterest: string;
  reasons: string;
  awaitedConfirmation: string;
  invalidation: string;
  attachmentsMeta?: AttachmentMeta[];
  createdAt?: string;
}

export interface MidWeekUpdate {
  id: string;
  timestamp: string;
  note: string;
  pairTag?: string;
  attachmentsMeta?: AttachmentMeta[];
}

export interface WeeklyPlan {
  id: string;
  ownerId: string;
  weekStart: string;
  weekLabel: string;
  originalSundayPlan: {
    sundayDate?: string;
    instruments?: string;
    reasons?: string;
    bias?: string;
    areasOfInterest?: string;
    awaitedConfirmation?: string;
    invalidation?: string;
    confidence?: number;
    generalNotes?: string;
    pairPlans?: WeeklyPairPlan[];
    attachmentsMeta?: AttachmentMeta[];
    savedAt?: string;
  };
  midWeekUpdates?: MidWeekUpdate[];
  saturdayEvaluation?: {
    actualBehaviour?: string;
    reasoningQuality?: string;
    adherenceNotes?: string;
    psychPatterns?: string;
    nextWeekFocus?: string;
    attachmentsMeta?: AttachmentMeta[];
    evaluatedAt?: string;
  };
  isSundayLocked?: boolean;
  coverColor?: string;
  isFavorite?: boolean;
  checklistSnapshot?: ChecklistSnapshot;
  voiceNotesMeta?: VoiceNoteMeta[];
  attachmentsMeta?: AttachmentMeta[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StrategyDoc {
  id: string;
  ownerId: string;
  name: string;
  summary: string;
  entryCriteria?: string;
  invalidationRules?: string;
  riskRules?: string;
  preferredSessions?: string;
  preferredInstruments?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CalendarDay {
  id: string;
  ownerId: string;
  date: string;
  status: CalendarDayStatus;
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  ownerId: string;
  entityType: string;
  entityId: string;
  action: string;
  fieldChanged?: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
  createdAt?: unknown;
}

export const DEVELOPER_EMAIL = 'macreygichiri08@gmail.com';
