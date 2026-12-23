/**
 * Pure, dependency-free typo-tolerant search utility (Damerau-Levenshtein + normalized similarity).
 * Automatically detects spelling mistakes, transposed letters, spacing differences, and extra punctuation.
 */

export type FuzzyMatchKind = 'exact' | 'prefix' | 'substring' | 'typo' | 'none';

export interface FuzzyMatchResult {
  score: number; // 0..1 (higher = closer)
  kind: FuzzyMatchKind;
  distance: number;
  matchedField: string;
}

/** Normalizes text for forgiving comparison (removes @, spaces, dashes, underscores, dots). */
export function normalizeForSearch(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[\s._\-/]+/g, '');
}

/**
 * Optimal string alignment (Damerau-Levenshtein) distance.
 * Treats substitutions, insertions, deletions, and adjacent character swaps as cost 1.
 */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, dp[i - 2][j - 2] + 1); // adjacent transposition
      }
      dp[i][j] = best;
    }
  }
  return dp[m][n];
}

/** Maximum edit distance allowed for a given query length to count as a useful typo correction. */
function maxAllowedDistance(len: number): number {
  if (len <= 2) return 0;
  if (len <= 4) return 1;
  if (len <= 7) return 2;
  return Math.min(4, Math.floor(len * 0.38));
}

/** Scores a single query against a single candidate field. */
export function scoreField(rawQuery: string, rawCandidate: string): FuzzyMatchResult {
  const qNorm = normalizeForSearch(rawQuery);
  const cNorm = normalizeForSearch(rawCandidate);
  const qPlain = rawQuery.trim().toLowerCase().replace(/^@+/, '');
  const cPlain = rawCandidate.trim().toLowerCase().replace(/^@+/, '');

  if (!qNorm || !cNorm) {
    return { score: 0, kind: 'none', distance: 99, matchedField: rawCandidate };
  }

  if (qPlain === cPlain || qNorm === cNorm) {
    return { score: 1, kind: 'exact', distance: 0, matchedField: rawCandidate };
  }

  if (cPlain.startsWith(qPlain) || cNorm.startsWith(qNorm)) {
    const ratio = qNorm.length / Math.max(cNorm.length, 1);
    return { score: 0.88 + ratio * 0.1, kind: 'prefix', distance: 0, matchedField: rawCandidate };
  }

  if (cPlain.includes(qPlain) || cNorm.includes(qNorm)) {
    const ratio = qNorm.length / Math.max(cNorm.length, 1);
    return { score: 0.72 + ratio * 0.14, kind: 'substring', distance: 0, matchedField: rawCandidate };
  }

  // Word-level prefix / typo match (great for display names like "Alex Morgan")
  const tokens = rawCandidate
    .toLowerCase()
    .split(/[\s._\-/]+/)
    .filter(Boolean);

  let bestDist = damerauLevenshtein(qNorm, cNorm);
  let bestTargetLen = Math.max(qNorm.length, cNorm.length);

  for (const tok of tokens) {
    const tNorm = normalizeForSearch(tok);
    if (!tNorm) continue;
    if (tNorm.startsWith(qNorm)) {
      return { score: 0.82, kind: 'prefix', distance: 0, matchedField: rawCandidate };
    }
    const d = damerauLevenshtein(qNorm, tNorm);
    if (d < bestDist) {
      bestDist = d;
      bestTargetLen = Math.max(qNorm.length, tNorm.length);
    }
  }

  // Also check sliding window prefix of candidate when user typed a slightly misspelled prefix
  if (qNorm.length >= 3 && cNorm.length > qNorm.length) {
    const prefixSlice = cNorm.slice(0, qNorm.length);
    const pDist = damerauLevenshtein(qNorm, prefixSlice);
    if (pDist < bestDist) {
      bestDist = pDist;
      bestTargetLen = qNorm.length;
    }
  }

  const maxDist = maxAllowedDistance(qNorm.length);
  const similarity = 1 - bestDist / Math.max(bestTargetLen, 1);

  if (bestDist <= maxDist && similarity >= 0.45) {
    return {
      score: Math.min(0.7, 0.4 + similarity * 0.3),
      kind: 'typo',
      distance: bestDist,
      matchedField: rawCandidate,
    };
  }

  // Loose subsequence / fallback suggestion score when nothing strictly matched
  if (qNorm.length >= 3 && similarity >= 0.35) {
    return {
      score: similarity * 0.38,
      kind: 'typo',
      distance: bestDist,
      matchedField: rawCandidate,
    };
  }

  return { score: 0, kind: 'none', distance: bestDist, matchedField: rawCandidate };
}

export interface RankedFuzzyItem<T> {
  item: T;
  result: FuzzyMatchResult;
}

export interface SmartSearchOutcome<T> {
  /** Exact, prefix, and substring hits */
  directMatches: RankedFuzzyItem<T>[];
  /** Typo-corrected / closest suggestions when query has errors or near misses */
  suggestions: RankedFuzzyItem<T>[];
  /** Combined ordered list (direct first, then close typo matches) */
  all: RankedFuzzyItem<T>[];
  /** True when zero direct matches were found but close typo suggestions exist */
  didAutoCorrect: boolean;
  /** Best single typo suggestion label (e.g. "traderalex") if applicable */
  bestSuggestionLabel: string | null;
}

/**
 * Ranks items against a user query, separating direct matches from auto-detected typo suggestions.
 */
export function smartFuzzySearch<T>(
  rawQuery: string,
  items: T[],
  getFields: (item: T) => string[],
  suggestionLimit = 5
): SmartSearchOutcome<T> {
  const qNorm = normalizeForSearch(rawQuery);
  if (!qNorm) {
    return {
      directMatches: [],
      suggestions: [],
      all: [],
      didAutoCorrect: false,
      bestSuggestionLabel: null,
    };
  }

  const directMatches: RankedFuzzyItem<T>[] = [];
  const suggestions: RankedFuzzyItem<T>[] = [];

  for (const item of items) {
    const fields = getFields(item).filter(Boolean);
    let best: FuzzyMatchResult = { score: 0, kind: 'none', distance: 99, matchedField: '' };
    for (const f of fields) {
      const r = scoreField(rawQuery, f);
      if (r.score > best.score) best = r;
    }
    if (best.kind === 'exact' || best.kind === 'prefix' || best.kind === 'substring') {
      directMatches.push({ item, result: best });
    } else if (best.kind === 'typo' && best.score > 0) {
      suggestions.push({ item, result: best });
    }
  }

  directMatches.sort((a, b) => b.result.score - a.result.score || a.result.distance - b.result.distance);
  suggestions.sort((a, b) => b.result.score - a.result.score || a.result.distance - b.result.distance);

  const trimmedSuggestions = suggestions.slice(0, suggestionLimit);
  const didAutoCorrect = directMatches.length === 0 && trimmedSuggestions.length > 0;
  const bestSuggestionLabel = trimmedSuggestions[0]?.result.matchedField || null;

  return {
    directMatches,
    suggestions: trimmedSuggestions,
    all: [...directMatches, ...trimmedSuggestions],
    didAutoCorrect,
    bestSuggestionLabel,
  };
}
