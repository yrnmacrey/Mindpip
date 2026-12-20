import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, Search, Star, Clock, X } from 'lucide-react';

export interface InstrumentOption {
  symbol: string;
  name: string;
  group: 'Major pairs' | 'Popular crosses' | 'Other instruments' | 'Custom';
  keywords?: string;
}

const PREDEFINED_INSTRUMENTS: InstrumentOption[] = [
  // Major pairs
  { symbol: 'EUR/USD', name: 'Euro / US Dollar', group: 'Major pairs', keywords: 'fiber eurusd' },
  { symbol: 'GBP/USD', name: 'British Pound / US Dollar', group: 'Major pairs', keywords: 'cable gbpusd' },
  { symbol: 'USD/JPY', name: 'US Dollar / Japanese Yen', group: 'Major pairs', keywords: 'gopher usdjpy yen' },
  { symbol: 'USD/CHF', name: 'US Dollar / Swiss Franc', group: 'Major pairs', keywords: 'swissy usdchf' },
  { symbol: 'AUD/USD', name: 'Australian Dollar / US Dollar', group: 'Major pairs', keywords: 'aussie audusd' },
  { symbol: 'USD/CAD', name: 'US Dollar / Canadian Dollar', group: 'Major pairs', keywords: 'loonie usdcad' },
  { symbol: 'NZD/USD', name: 'New Zealand Dollar / US Dollar', group: 'Major pairs', keywords: 'kiwi nzdusd' },
  // Popular crosses
  { symbol: 'EUR/GBP', name: 'Euro / British Pound', group: 'Popular crosses', keywords: 'eurgbp' },
  { symbol: 'EUR/JPY', name: 'Euro / Japanese Yen', group: 'Popular crosses', keywords: 'eurjpy' },
  { symbol: 'EUR/CHF', name: 'Euro / Swiss Franc', group: 'Popular crosses', keywords: 'eurchf' },
  { symbol: 'EUR/AUD', name: 'Euro / Australian Dollar', group: 'Popular crosses', keywords: 'euraud' },
  { symbol: 'GBP/JPY', name: 'British Pound / Japanese Yen', group: 'Popular crosses', keywords: 'beast dragon gbpjpy' },
  { symbol: 'GBP/CHF', name: 'British Pound / Swiss Franc', group: 'Popular crosses', keywords: 'gbpchf' },
  { symbol: 'GBP/AUD', name: 'British Pound / Australian Dollar', group: 'Popular crosses', keywords: 'gbpaud' },
  { symbol: 'GBP/CAD', name: 'British Pound / Canadian Dollar', group: 'Popular crosses', keywords: 'gbpcad' },
  { symbol: 'GBP/NZD', name: 'British Pound / New Zealand Dollar', group: 'Popular crosses', keywords: 'gbpnzd' },
  { symbol: 'AUD/JPY', name: 'Australian Dollar / Japanese Yen', group: 'Popular crosses', keywords: 'audjpy' },
  { symbol: 'AUD/NZD', name: 'Australian Dollar / New Zealand Dollar', group: 'Popular crosses', keywords: 'audnzd' },
  { symbol: 'AUD/CAD', name: 'Australian Dollar / Canadian Dollar', group: 'Popular crosses', keywords: 'audcad' },
  { symbol: 'AUD/CHF', name: 'Australian Dollar / Swiss Franc', group: 'Popular crosses', keywords: 'audchf' },
  { symbol: 'NZD/JPY', name: 'New Zealand Dollar / Japanese Yen', group: 'Popular crosses', keywords: 'nzdjpy' },
  { symbol: 'NZD/CAD', name: 'New Zealand Dollar / Canadian Dollar', group: 'Popular crosses', keywords: 'nzdcad' },
  { symbol: 'NZD/CHF', name: 'New Zealand Dollar / Swiss Franc', group: 'Popular crosses', keywords: 'nzdchf' },
  { symbol: 'CAD/JPY', name: 'Canadian Dollar / Japanese Yen', group: 'Popular crosses', keywords: 'cadjpy' },
  { symbol: 'CHF/JPY', name: 'Swiss Franc / Japanese Yen', group: 'Popular crosses', keywords: 'chfjpy' },
  // Other instruments
  { symbol: 'XAU/USD', name: 'Gold', group: 'Other instruments', keywords: 'gold metal xauusd' },
  { symbol: 'XAG/USD', name: 'Silver', group: 'Other instruments', keywords: 'silver metal xagusd' },
];

const FAV_KEY = 'mindpip_fav_instruments';
const RECENT_KEY = 'mindpip_recent_instruments';
const CUSTOM_KEY = 'mindpip_custom_instruments';

function readStringArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writeStringArray(key: string, values: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(values.slice(0, 30)));
  } catch {
    // ignore storage errors
  }
}

export function normalizeSymbol(raw: string): string {
  const s = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!s) return '';
  // Match compact legacy forms like EURUSD / XAUUSD to EUR/USD / XAU/USD
  if (!s.includes('/') && /^[A-Z]{6}$/.test(s)) {
    return `${s.slice(0, 3)}/${s.slice(3)}`;
  }
  return s;
}

interface InstrumentSelectorProps {
  value: string;
  onChange: (symbol: string) => void;
  compact?: boolean;
}

export function InstrumentSelector({ value, onChange, compact = false }: InstrumentSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<string[]>(() => readStringArray(FAV_KEY));
  const [recent, setRecent] = useState<string[]>(() => readStringArray(RECENT_KEY));
  const [customs, setCustoms] = useState<string[]>(() => readStringArray(CUSTOM_KEY));
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const allOptions = useMemo<InstrumentOption[]>(() => {
    const customOptions: InstrumentOption[] = customs
      .filter((sym) => !PREDEFINED_INSTRUMENTS.some((p) => p.symbol === sym))
      .map((symbol) => ({ symbol, name: 'Custom instrument', group: 'Custom' }));
    return [...PREDEFINED_INSTRUMENTS, ...customOptions];
  }, [customs]);

  const normalizedVal = normalizeSymbol(value);
  const selectedOption = allOptions.find((o) => o.symbol === normalizedVal);

  const toggleFavorite = (e: React.MouseEvent, symbol: string) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = prev.includes(symbol) ? prev.filter((x) => x !== symbol) : [symbol, ...prev];
      writeStringArray(FAV_KEY, next);
      return next;
    });
  };

  const selectSymbol = (rawSymbol: string, addAsCustom = false) => {
    const sym = normalizeSymbol(rawSymbol);
    if (!sym) return;
    if (addAsCustom && !allOptions.some((o) => o.symbol === sym)) {
      setCustoms((prev) => {
        const next = [sym, ...prev.filter((x) => x !== sym)];
        writeStringArray(CUSTOM_KEY, next);
        return next;
      });
    }
    setRecent((prev) => {
      const next = [sym, ...prev.filter((x) => x !== sym)].slice(0, 6);
      writeStringArray(RECENT_KEY, next);
      return next;
    });
    onChange(sym);
    setQuery('');
    setOpen(false);
  };

  const q = query.trim().toLowerCase();
  const qCompact = q.replace(/\//g, '');
  const filtered = useMemo(() => {
    if (!q) return allOptions;
    return allOptions.filter((o) => {
      const hay = `${o.symbol} ${o.symbol.replace('/', '')} ${o.name} ${o.keywords || ''}`.toLowerCase();
      return hay.includes(q) || hay.includes(qCompact);
    });
  }, [allOptions, q, qCompact]);

  const favOptions = useMemo(
    () => favorites.map((sym) => allOptions.find((o) => o.symbol === sym)).filter(Boolean) as InstrumentOption[],
    [favorites, allOptions]
  );

  const recentOptions = useMemo(
    () => recent.map((sym) => allOptions.find((o) => o.symbol === sym)).filter(Boolean) as InstrumentOption[],
    [recent, allOptions]
  );

  const exactMatchExists = useMemo(() => {
    const norm = normalizeSymbol(query);
    return !norm || allOptions.some((o) => o.symbol === norm);
  }, [query, allOptions]);

  const renderRow = (opt: InstrumentOption) => {
    const isFav = favorites.includes(opt.symbol);
    const isSelected = normalizedVal === opt.symbol;
    return (
      <div
        key={`${opt.group}-${opt.symbol}`}
        role="option"
        aria-selected={isSelected}
        tabIndex={0}
        onClick={() => selectSymbol(opt.symbol)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectSymbol(opt.symbol);
          }
        }}
        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
          isSelected ? 'mp-green-bg font-medium' : 'hover:mp-surface-2 mp-text'
        }`}
      >
        <div className="min-w-0 flex items-baseline gap-2">
          <span className="font-mono font-semibold shrink-0">{opt.symbol}</span>
          <span className="text-[11px] mp-faint truncate">{opt.name}</span>
        </div>
        <button
          type="button"
          onClick={(e) => toggleFavorite(e, opt.symbol)}
          aria-label={isFav ? `Remove ${opt.symbol} from favourites` : `Add ${opt.symbol} to favourites`}
          className={`p-1 rounded-md shrink-0 cursor-pointer transition-colors ${
            isFav ? 'text-amber-400' : 'mp-faint hover:mp-text'
          }`}
        >
          <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
        </button>
      </div>
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border border-transparent mp-surface-2 hover:border-[var(--mp-green-border)] transition-colors cursor-pointer text-left ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-3 py-2 text-xs'
        }`}
      >
        <span className="min-w-0 truncate flex items-baseline gap-1.5">
          {normalizedVal ? (
            <>
              <span className="font-mono font-semibold mp-text">{normalizedVal}</span>
              {selectedOption && (selectedOption.symbol === 'XAU/USD' || selectedOption.symbol === 'XAG/USD') && (
                <span className="text-[11px] mp-faint truncate">{selectedOption.name}</span>
              )}
            </>
          ) : (
            <span className="mp-faint">Select pair…</span>
          )}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 mp-faint shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="mp-panel-enter absolute left-0 top-full mt-1.5 z-50 w-72 max-w-[85vw] mp-surface border mp-border rounded-2xl mp-shadow overflow-hidden">
          <div className="p-2.5 border-b mp-border-subtle">
            <div className="relative">
              <Search className="w-3.5 h-3.5 mp-faint absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && query.trim()) {
                    e.preventDefault();
                    if (filtered.length > 0 && exactMatchExists) selectSymbol(filtered[0].symbol);
                    else selectSymbol(query, true);
                  }
                }}
                placeholder="Search EUR/USD, Gold, Cable…"
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-transparent mp-surface-2 mp-text"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 mp-faint hover:mp-text cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5 space-y-2">
            {!q && favOptions.length > 0 && (
              <div className="space-y-0.5">
                <p className="px-3 pt-1 pb-0.5 text-[11px] font-medium mp-faint flex items-center gap-1">
                  <Star className="w-3 h-3 text-amber-400" />
                  <span>Favourites</span>
                </p>
                {favOptions.map(renderRow)}
              </div>
            )}

            {!q && recentOptions.length > 0 && (
              <div className="space-y-0.5">
                <p className="px-3 pt-1 pb-0.5 text-[11px] font-medium mp-faint flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>Recently used</span>
                </p>
                {recentOptions.map(renderRow)}
              </div>
            )}

            {(['Major pairs', 'Popular crosses', 'Other instruments', 'Custom'] as const).map((group) => {
              const items = filtered.filter((o) => o.group === group);
              if (items.length === 0) return null;
              return (
                <div key={group} className="space-y-0.5">
                  <p className="px-3 pt-1 pb-0.5 text-[11px] font-medium mp-faint">{group}</p>
                  {items.map(renderRow)}
                </div>
              );
            })}

            {query.trim() && !exactMatchExists && (
              <button
                type="button"
                onClick={() => selectSymbol(query, true)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium mp-green hover:mp-green-bg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Use custom instrument &ldquo;{normalizeSymbol(query)}&rdquo;</span>
              </button>
            )}

            {filtered.length === 0 && exactMatchExists && (
              <p className="px-3 py-4 text-xs mp-faint text-center">No matching instruments.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
