import type { JournalEntry } from '../types/mindpip';

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function nowTimeHM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function getEatNowLabel(): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date()) + ' EAT';
  } catch {
    return `${todayISO()} ${nowTimeHM()} EAT`;
  }
}

export function formatMoney(val: number | null | undefined, currency = 'USD'): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  const abs = Math.abs(val);
  try {
    const formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(abs);
    return `${sign}${formatted}`;
  } catch {
    return `${sign}$${abs.toFixed(2)}`;
  }
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortDate(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function getWeekStartMonday(dateStr = todayISO()): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const day = dt.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  dt.setDate(dt.getDate() + diff);
  return dt.toISOString().slice(0, 10);
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function entriesToCsv(entries: JournalEntry[]): string {
  const headers = [
    'Date',
    'Time',
    'Title',
    'Type',
    'Account',
    'Instrument',
    'Direction',
    'Strategy',
    'Outcome',
    'RealisedPnL',
    'UnrealisedPnL',
    'RiskPct',
    'PlannedRR',
    'AchievedR',
    'ExecutionQuality',
    'RuleAdherence',
    'Confidence',
    'Tags',
  ];
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const rows = entries.map((e) =>
    [
      e.date,
      e.time ?? '',
      e.title,
      e.entryType,
      e.accountType,
      e.instrument ?? '',
      e.direction ?? '',
      e.strategyName ?? '',
      e.outcome ?? '',
      e.realisedPnL ?? '',
      e.unrealisedPnL ?? '',
      e.riskPercent ?? '',
      e.plannedRR ?? '',
      e.achievedR ?? '',
      e.executionQuality ?? '',
      e.ruleAdherence ?? '',
      e.confidence ?? '',
      (e.tags ?? []).join('; '),
    ]
      .map(esc)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function clampStr(val: string | undefined | null, maxLen: number): string {
  if (!val) return '';
  return String(val).slice(0, maxLen);
}

export function netRealised(entry: JournalEntry): number {
  return typeof entry.realisedPnL === 'number' && Number.isFinite(entry.realisedPnL) ? entry.realisedPnL : 0;
}

export const formatCurrency = formatMoney;

export function getChecklistPercent(entry: JournalEntry): number | null {
  const items = entry.checklistSnapshot?.items;
  if (!items || items.length === 0) return null;
  const checked = items.filter((i) => i.checked).length;
  return Math.round((checked / items.length) * 100);
}

export function safeTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}
