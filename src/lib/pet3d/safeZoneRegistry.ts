import type { NavSection } from '../../types/mindpip';

export type ViewportTier = 'desktop' | 'tablet' | 'mobile';

export type SafeZoneCategory =
  | 'home'
  | 'corner'
  | 'perch'
  | 'sidebar'
  | 'edge'
  | 'quiet';

export interface SafeZoneDef {
  id: string;
  label: string;
  page: NavSection | 'global';
  category: SafeZoneCategory;
  /** Normalized position [0..1] inside the content area (right of sidebar, below header) */
  nx: number;
  ny: number;
  /** Offset in pixels to nudge cleanly into gutters/corners */
  ox?: number;
  oy?: number;
  facing: 'left' | 'right' | 'center';
  /** Permitted viewport sizes */
  tiers: ViewportTier[];
  /** Whether the pet prefers this spot during focused typing/reading */
  focusSafe?: boolean;
  /** Whether this is the designated home resting dock on that page */
  isHome?: boolean;
  /** Priority weight when selecting a destination */
  priority: number;
}

export interface ScreenLayoutContext {
  page: NavSection;
  viewportW: number;
  viewportH: number;
  sidebarCollapsed: boolean;
  scrollY: number;
  isFocusWriting: boolean;
  hasOpenModal: boolean;
  hasOpenDropdown: boolean;
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ResolvedZone {
  zone: SafeZoneDef;
  x: number;
  y: number;
  yaw: number;
  obstructed: boolean;
}

export const PET_RENDER_SIZE = {
  desktop: 90,
  tablet: 78,
  mobile: 66,
} as const;

export function getViewportTier(vw: number): ViewportTier {
  if (vw >= 1080) return 'desktop';
  if (vw >= 768) return 'tablet';
  return 'mobile';
}

export function getPetSizeForViewport(vw: number): number {
  return PET_RENDER_SIZE[getViewportTier(vw)];
}

export function getSidebarWidth(vw: number, collapsed: boolean): number {
  if (vw < 768) return 0;
  return collapsed ? 68 : 228;
}

const TOP_SAFE_PX = 66;
const EDGE_MARGIN_PX = 18;

/**
 * Semantic, responsive safe-zone catalog for every TradeMind screen.
 * No raw pixel coordinates are ever persisted — only zone IDs.
 */
export const SAFE_ZONES: SafeZoneDef[] = [
  // Global universal safe perches (fallback + cross-page continuity)
  {
    id: 'global_bottom_right',
    label: 'Bottom Right Dock',
    page: 'global',
    category: 'home',
    nx: 1,
    ny: 1,
    ox: -18,
    oy: -18,
    facing: 'left',
    tiers: ['desktop', 'tablet', 'mobile'],
    isHome: true,
    focusSafe: true,
    priority: 10,
  },
  {
    id: 'global_sidebar_foot',
    label: 'Sidebar Foot Perch',
    page: 'global',
    category: 'sidebar',
    nx: 0,
    ny: 1,
    ox: 14,
    oy: -18,
    facing: 'right',
    tiers: ['desktop', 'tablet'],
    focusSafe: true,
    priority: 7,
  },
  {
    id: 'global_quiet_rail',
    label: 'Right Quiet Edge',
    page: 'global',
    category: 'quiet',
    nx: 1,
    ny: 0.72,
    ox: -16,
    oy: 0,
    facing: 'left',
    tiers: ['desktop'],
    focusSafe: true,
    priority: 6,
  },

  // Dashboard / Overview
  {
    id: 'overview_home_br',
    label: 'Dashboard Corner',
    page: 'overview',
    category: 'home',
    nx: 1,
    ny: 1,
    ox: -20,
    oy: -18,
    facing: 'left',
    tiers: ['desktop', 'tablet', 'mobile'],
    isHome: true,
    priority: 10,
  },
  {
    id: 'overview_sidebar_base',
    label: 'Desk Left Perch',
    page: 'overview',
    category: 'sidebar',
    nx: 0,
    ny: 1,
    ox: 16,
    oy: -18,
    facing: 'right',
    tiers: ['desktop', 'tablet'],
    priority: 8,
  },
  {
    id: 'overview_mid_right',
    label: 'Margin Lookout',
    page: 'overview',
    category: 'edge',
    nx: 1,
    ny: 0.44,
    ox: -14,
    oy: 0,
    facing: 'left',
    tiers: ['desktop'],
    priority: 5,
  },
  {
    id: 'overview_top_right',
    label: 'Header Ridge',
    page: 'overview',
    category: 'perch',
    nx: 1,
    ny: 0.08,
    ox: -16,
    oy: 10,
    facing: 'left',
    tiers: ['desktop'],
    priority: 4,
  },
  {
    id: 'overview_bottom_center_right',
    label: 'Floor Spot',
    page: 'overview',
    category: 'corner',
    nx: 0.76,
    ny: 1,
    ox: 0,
    oy: -18,
    facing: 'left',
    tiers: ['desktop'],
    priority: 6,
  },

  // Calendar
  {
    id: 'calendar_home_br',
    label: 'Calendar Corner',
    page: 'calendar',
    category: 'home',
    nx: 1,
    ny: 1,
    ox: -20,
    oy: -18,
    facing: 'left',
    tiers: ['desktop', 'tablet', 'mobile'],
    isHome: true,
    priority: 10,
  },
  {
    id: 'calendar_month_perch',
    label: 'Month Edge Perch',
    page: 'calendar',
    category: 'perch',
    nx: 1,
    ny: 0.14,
    ox: -18,
    oy: 0,
    facing: 'left',
    tiers: ['desktop'],
    priority: 7,
  },
  {
    id: 'calendar_sidebar_base',
    label: 'Calendar Left Rest',
    page: 'calendar',
    category: 'sidebar',
    nx: 0,
    ny: 1,
    ox: 16,
    oy: -18,
    facing: 'right',
    tiers: ['desktop', 'tablet'],
    priority: 8,
  },
  {
    id: 'calendar_mid_right',
    label: 'Quiet Margin',
    page: 'calendar',
    category: 'edge',
    nx: 1,
    ny: 0.54,
    ox: -16,
    oy: 0,
    facing: 'left',
    tiers: ['desktop'],
    priority: 6,
  },

  // Journal — writing-first, restrained safe spots only!
  {
    id: 'journal_home_br',
    label: 'Journal Quiet Dock',
    page: 'journal',
    category: 'home',
    nx: 1,
    ny: 1,
    ox: -16,
    oy: -16,
    facing: 'left',
    tiers: ['desktop', 'tablet', 'mobile'],
    isHome: true,
    focusSafe: true,
    priority: 10,
  },
  {
    id: 'journal_sidebar_low',
    label: 'Shelf Corner',
    page: 'journal',
    category: 'sidebar',
    nx: 0,
    ny: 1,
    ox: 14,
    oy: -16,
    facing: 'right',
    tiers: ['desktop', 'tablet'],
    focusSafe: true,
    priority: 8,
  },
  {
    id: 'journal_upper_right',
    label: 'Window Ledge',
    page: 'journal',
    category: 'quiet',
    nx: 1,
    ny: 0.24,
    ox: -14,
    oy: 0,
    facing: 'left',
    tiers: ['desktop'],
    priority: 4,
  },

  // Backtest
  {
    id: 'backtest_home_br',
    label: 'Lab Bench',
    page: 'backtest',
    category: 'home',
    nx: 1,
    ny: 1,
    ox: -18,
    oy: -18,
    facing: 'left',
    tiers: ['desktop', 'tablet', 'mobile'],
    isHome: true,
    priority: 10,
  },
  {
    id: 'backtest_sidebar_base',
    label: 'Replay Corner',
    page: 'backtest',
    category: 'sidebar',
    nx: 0,
    ny: 1,
    ox: 16,
    oy: -18,
    facing: 'right',
    tiers: ['desktop', 'tablet'],
    priority: 7,
  },
  {
    id: 'backtest_edge_right',
    label: 'Replay Lookout',
    page: 'backtest',
    category: 'edge',
    nx: 1,
    ny: 0.48,
    ox: -14,
    oy: 0,
    facing: 'left',
    tiers: ['desktop'],
    priority: 6,
  },

  // Checklist / Rules
  {
    id: 'checklist_home_br',
    label: 'Checklist Watch',
    page: 'checklists',
    category: 'home',
    nx: 1,
    ny: 1,
    ox: -20,
    oy: -18,
    facing: 'left',
    tiers: ['desktop', 'tablet', 'mobile'],
    isHome: true,
    priority: 10,
  },
  {
    id: 'checklist_sidebar_base',
    label: 'Desk Left',
    page: 'checklists',
    category: 'sidebar',
    nx: 0,
    ny: 1,
    ox: 16,
    oy: -18,
    facing: 'right',
    tiers: ['desktop', 'tablet'],
    priority: 7,
  },
  {
    id: 'checklist_mid_right',
    label: 'Progress Edge',
    page: 'checklists',
    category: 'perch',
    nx: 1,
    ny: 0.36,
    ox: -16,
    oy: 0,
    facing: 'left',
    tiers: ['desktop'],
    priority: 8,
  },

  // Analytics & Trades — unobtrusive edges
  {
    id: 'analytics_home_br',
    label: 'Analytics Corner',
    page: 'analytics',
    category: 'home',
    nx: 1,
    ny: 1,
    ox: -16,
    oy: -16,
    facing: 'left',
    tiers: ['desktop', 'tablet', 'mobile'],
    isHome: true,
    focusSafe: true,
    priority: 10,
  },
  {
    id: 'analytics_sidebar_low',
    label: 'Left Margin',
    page: 'analytics',
    category: 'sidebar',
    nx: 0,
    ny: 1,
    ox: 14,
    oy: -16,
    facing: 'right',
    tiers: ['desktop', 'tablet'],
    priority: 6,
  },
  {
    id: 'trades_home_br',
    label: 'Ledger Corner',
    page: 'trades',
    category: 'home',
    nx: 1,
    ny: 1,
    ox: -16,
    oy: -16,
    facing: 'left',
    tiers: ['desktop', 'tablet', 'mobile'],
    isHome: true,
    priority: 10,
  },
  {
    id: 'trades_sidebar_low',
    label: 'Table Edge',
    page: 'trades',
    category: 'sidebar',
    nx: 0,
    ny: 1,
    ox: 14,
    oy: -16,
    facing: 'right',
    tiers: ['desktop', 'tablet'],
    priority: 6,
  },
];

function rectsOverlap(a: Rect, b: Rect, pad = 6): boolean {
  return !(
    a.right + pad < b.left ||
    a.left - pad > b.right ||
    a.bottom + pad < b.top ||
    a.top - pad > b.bottom
  );
}

/**
 * Measures real visible obstructing UI elements (modals, dialogs, dropdown menus,
 * focused text editors) so the pet proactively yields space and never covers controls.
 */
export function detectProtectedObstacles(): {
  obstacles: Rect[];
  hasOpenModal: boolean;
  hasOpenDropdown: boolean;
  isFocusWriting: boolean;
} {
  if (typeof document === 'undefined') {
    return { obstacles: [], hasOpenModal: false, hasOpenDropdown: false, isFocusWriting: false };
  }

  const obstacles: Rect[] = [];
  let hasOpenModal = false;
  let hasOpenDropdown = false;

  const modalNodes = document.querySelectorAll(
    '[role="dialog"], [aria-modal="true"], .mp-modal'
  );
  modalNodes.forEach((node) => {
    const el = node as HTMLElement;
    const r = el.getBoundingClientRect();
    if (r.width > 120 && r.height > 80) {
      hasOpenModal = true;
      obstacles.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    }
  });

  const menuNodes = document.querySelectorAll('[role="menu"], [role="listbox"]');
  menuNodes.forEach((node) => {
    const el = node as HTMLElement;
    const r = el.getBoundingClientRect();
    if (r.width > 60 && r.height > 40) {
      hasOpenDropdown = true;
      obstacles.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    }
  });

  const active = document.activeElement as HTMLElement | null;
  const isFocusWriting = Boolean(
    active &&
      (active.tagName === 'TEXTAREA' ||
        active.isContentEditable ||
        (active.tagName === 'INPUT' &&
          !['checkbox', 'radio', 'button', 'range', 'color', 'submit'].includes(
            (active as HTMLInputElement).type || ''
          )))
  );

  if (isFocusWriting && active) {
    const r = active.getBoundingClientRect();
    if (r.width > 40 && r.height > 20) {
      obstacles.push({ left: r.left - 18, top: r.top - 18, right: r.right + 18, bottom: r.bottom + 18 });
    }
  }

  return { obstacles, hasOpenModal, hasOpenDropdown, isFocusWriting };
}

export function resolveZonePosition(
  zone: SafeZoneDef,
  ctx: ScreenLayoutContext,
  obstacles: Rect[] = []
): ResolvedZone {
  const size = getPetSizeForViewport(ctx.viewportW);
  const sideW = getSidebarWidth(ctx.viewportW, ctx.sidebarCollapsed);
  const availW = Math.max(size, ctx.viewportW - sideW - size);
  const availH = Math.max(size, ctx.viewportH - TOP_SAFE_PX - size);

  const rawX = sideW + zone.nx * availW + (zone.ox || 0);
  const rawY = TOP_SAFE_PX + zone.ny * availH + (zone.oy || 0);

  const x = Math.round(
    Math.min(Math.max(sideW + EDGE_MARGIN_PX, rawX), Math.max(sideW + EDGE_MARGIN_PX, ctx.viewportW - size - EDGE_MARGIN_PX))
  );
  const y = Math.round(
    Math.min(Math.max(TOP_SAFE_PX, rawY), Math.max(TOP_SAFE_PX, ctx.viewportH - size - EDGE_MARGIN_PX))
  );

  const petRect: Rect = { left: x, top: y, right: x + size, bottom: y + size };
  const obstructed = obstacles.some((o) => rectsOverlap(petRect, o, 4));
  const yaw = zone.facing === 'left' ? -0.34 : zone.facing === 'right' ? 0.34 : 0;

  return { zone, x, y, yaw, obstructed };
}

/**
 * Returns all permitted safe zones for the current page and viewport tier.
 */
export function getZonesForContext(
  ctx: ScreenLayoutContext,
  obstacles: Rect[] = []
): ResolvedZone[] {
  const tier = getViewportTier(ctx.viewportW);
  const pageSpecific = SAFE_ZONES.filter((z) => z.page === ctx.page && z.tiers.includes(tier));
  const pool =
    pageSpecific.length > 0
      ? pageSpecific
      : SAFE_ZONES.filter((z) => z.page === 'global' && z.tiers.includes(tier));

  const resolved = pool.map((z) => resolveZonePosition(z, ctx, obstacles));

  // If user is actively typing in focused writing mode, keep only focus-safe quiet zones
  if (ctx.isFocusWriting) {
    const quiet = resolved.filter((r) => r.zone.focusSafe && !r.obstructed);
    if (quiet.length > 0) return quiet;
  }

  return resolved;
}

export function getHomeZone(
  ctx: ScreenLayoutContext,
  obstacles: Rect[] = []
): ResolvedZone {
  const zones = getZonesForContext(ctx, obstacles);
  const clearHome = zones.find((z) => z.zone.isHome && !z.obstructed);
  if (clearHome) return clearHome;
  const anyClear = zones.find((z) => !z.obstructed);
  if (anyClear) return anyClear;
  return resolveZonePosition(SAFE_ZONES[0], ctx, obstacles);
}

export function getZoneById(
  id: string | null | undefined,
  ctx: ScreenLayoutContext,
  obstacles: Rect[] = []
): ResolvedZone | null {
  if (!id) return null;
  const tier = getViewportTier(ctx.viewportW);
  const found = SAFE_ZONES.find((z) => z.id === id && z.tiers.includes(tier));
  if (!found) return null;
  if (found.page !== 'global' && found.page !== ctx.page) return null;
  return resolveZonePosition(found, ctx, obstacles);
}

export function findNearestSafeZone(
  px: number,
  py: number,
  ctx: ScreenLayoutContext,
  obstacles: Rect[] = []
): ResolvedZone {
  const zones = getZonesForContext(ctx, obstacles);
  const candidates = zones.filter((z) => !z.obstructed);
  const pool = candidates.length > 0 ? candidates : zones;

  let best = pool[0] || resolveZonePosition(SAFE_ZONES[0], ctx, obstacles);
  let bestDist = Infinity;

  for (const r of pool) {
    const d = Math.hypot(r.x - px, r.y - py);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

/**
 * Checks if a straight movement segment between two points clips any protected obstacle.
 * If obstructed, the movement controller prefers a hop arc or playful teleport transition.
 */
export function isPathObstructed(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  size: number,
  obstacles: Rect[]
): boolean {
  if (obstacles.length === 0) return false;
  const samples = 6;
  for (let i = 1; i < samples; i++) {
    const t = i / samples;
    const x = fromX + (toX - fromX) * t;
    const y = fromY + (toY - fromY) * t;
    const box: Rect = { left: x, top: y, right: x + size, bottom: y + size };
    if (obstacles.some((o) => rectsOverlap(box, o, 2))) {
      return true;
    }
  }
  return false;
}
