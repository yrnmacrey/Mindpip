import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Compass,
  MessageSquare,
  Users,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/mindpip';

const WEBSITE_TOUR_STORAGE_PREFIX = 'tm_website_tour_v1_';

export function hasSeenWebsiteTour(uid: string): boolean {
  try {
    return window.localStorage.getItem(`${WEBSITE_TOUR_STORAGE_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function markWebsiteTourSeen(uid: string): void {
  try {
    window.localStorage.setItem(`${WEBSITE_TOUR_STORAGE_PREFIX}${uid}`, '1');
  } catch {
    // ignore storage errors
  }
}

interface TourStep {
  id: string;
  selector?: string;
  title: string;
  description: string;
  tip: string;
  icon: typeof BookOpen;
  navigateTo?: NavSection;
  ctaLabel?: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to TradeMind',
    description:
      'Everything around this guide is blurred so we can walk you through where each tool lives in less than a minute.',
    tip: 'You can replay this guide anytime by clicking Guide at the bottom of the menu.',
    icon: Compass,
  },
  {
    id: 'journal',
    selector: '[data-tour="nav-journal"]',
    title: 'Your private Trading Journal',
    description:
      'Write down every setup, chart screenshot, emotion, and post-trade lesson here. Your journal stays completely private to your account.',
    tip: 'Start by logging one trade or market note to keep your streak alive.',
    icon: BookOpen,
    navigateTo: 'journal',
  },
  {
    id: 'overview',
    selector: '[data-tour="nav-overview"]',
    title: 'Overview & Calendar',
    description:
      'See a calm snapshot of your trading habits and jump back to any trading day on your calendar.',
    tip: 'Consistency matters more than perfection.',
    icon: CalendarDays,
    navigateTo: 'overview',
  },
  {
    id: 'psychology',
    selector: '[data-tour="nav-analytics"]',
    title: 'Psychology & Analytics',
    description:
      'Spot emotional patterns, track rule discipline, and see which setups truly produce your best execution.',
    tip: 'Check this after a winning or losing streak to stay grounded.',
    icon: BarChart3,
    navigateTo: 'psychology',
  },
  {
    id: 'coach',
    selector: '[data-tour="nav-coach"]',
    title: 'AI Coach',
    description:
      'Talk through a trade, ask for a calm review, or prepare your mindset before the market opens.',
    tip: 'Works best right after you add a journal entry.',
    icon: MessageSquare,
    navigateTo: 'coach',
  },
  {
    id: 'community',
    selector: '[data-tour="nav-community"]',
    title: 'TradeMind Community',
    description:
      'Chat privately with traders, search by @username, share charts, and join topic groups in one tap.',
    tip: 'Your personal journal and email are never shared publicly.',
    icon: Users,
    navigateTo: 'community',
    ctaLabel: 'Open Community',
  },
  {
    id: 'planning',
    selector: '[data-tour="nav-planning"]',
    title: 'Planning & daily discipline',
    description:
      'Use Checklists, Sessions, Weekly Prep, Guardrails, and Strategies before you place a trade.',
    tip: "You're all set — press Finish to start exploring.",
    icon: CheckSquare,
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;
const CARD_WIDTH = 340;
const VIEWPORT_MARGIN = 16;

export function WebsiteTour({
  onClose,
  onNavigate,
}: {
  onClose: () => void;
  onNavigate: (nav: NavSection) => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  const step = TOUR_STEPS[stepIdx];
  const Icon = step.icon;
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  const measureTarget = useCallback(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    setViewport({ w, h });

    if (!step.selector || w < 768) {
      setTargetRect(null);
      return;
    }

    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setTargetRect(null);
      return;
    }

    setTargetRect({
      top: Math.max(0, r.top - PAD),
      left: Math.max(0, r.left - PAD),
      width: Math.min(w, r.width + PAD * 2),
      height: Math.min(h, r.height + PAD * 2),
    });
  }, [step.selector]);

  useLayoutEffect(() => {
    measureTarget();
    const raf = window.requestAnimationFrame(measureTarget);
    return () => window.cancelAnimationFrame(raf);
  }, [measureTarget]);

  useEffect(() => {
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [measureTarget]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (isLast) onClose();
        else setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFirst, isLast, onClose]);

  // Position tooltip card cleanly next to the spotlight cutout, clamped within viewport
  const getCardStyle = (): React.CSSProperties => {
    if (!targetRect) {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: `min(${CARD_WIDTH + 60}px, calc(100vw - 32px))`,
      };
    }

    const cardW = Math.min(CARD_WIDTH, viewport.w - VIEWPORT_MARGIN * 2);
    const spaceRight = viewport.w - (targetRect.left + targetRect.width);
    const estimatedCardH = 268;

    if (spaceRight >= cardW + 24) {
      const top = Math.min(
        Math.max(VIEWPORT_MARGIN, targetRect.top - 8),
        viewport.h - estimatedCardH - VIEWPORT_MARGIN
      );
      return {
        top,
        left: targetRect.left + targetRect.width + 18,
        width: cardW,
      };
    }

    return {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: cardW,
    };
  };

  const backdropStyle: React.CSSProperties = {
    backgroundColor: 'rgba(10, 14, 22, 0.56)',
    backdropFilter: 'blur(6px)',
    WebkitBackdropFilter: 'blur(6px)',
  };

  return (
    <div
      className="fixed inset-0 z-[70]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="website-tour-title"
    >
      {/* Selective blurred backdrop: leaves the highlighted control razor-sharp */}
      {targetRect ? (
        <>
          {/* Top panel */}
          <div
            className="fixed left-0 right-0 top-0 transition-all duration-200"
            style={{ ...backdropStyle, height: targetRect.top }}
            onClick={onClose}
          />
          {/* Bottom panel */}
          <div
            className="fixed left-0 right-0 bottom-0 transition-all duration-200"
            style={{ ...backdropStyle, top: targetRect.top + targetRect.height }}
            onClick={onClose}
          />
          {/* Left panel */}
          <div
            className="fixed left-0 transition-all duration-200"
            style={{
              ...backdropStyle,
              top: targetRect.top,
              height: targetRect.height,
              width: targetRect.left,
            }}
            onClick={onClose}
          />
          {/* Right panel */}
          <div
            className="fixed right-0 transition-all duration-200"
            style={{
              ...backdropStyle,
              top: targetRect.top,
              height: targetRect.height,
              left: targetRect.left + targetRect.width,
            }}
            onClick={onClose}
          />

          {/* Sharp emerald highlight ring framing the focused area */}
          <div
            aria-hidden="true"
            className="fixed pointer-events-none rounded-xl transition-all duration-200"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
              boxShadow: '0 0 0 2px var(--mp-green), 0 0 0 6px rgba(8, 153, 129, 0.22)',
            }}
          />
        </>
      ) : (
        <div className="fixed inset-0" style={backdropStyle} onClick={onClose} />
      )}

      {/* Floating Guide Card */}
      <div
        className="fixed z-10 mp-surface border mp-border rounded-2xl mp-shadow p-5 sm:p-6 space-y-4 mp-panel-enter"
        style={getCardStyle()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl mp-green-bg mp-green-border border flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4 mp-green" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono tabular-nums mp-green">
                Step {stepIdx + 1} of {TOUR_STEPS.length}
              </div>
              <h2 id="website-tour-title" className="text-base font-semibold mp-text leading-snug">
                {step.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer shrink-0"
            aria-label="Close guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[13.5px] mp-text leading-relaxed opacity-90">{step.description}</p>
        <p className="text-xs mp-muted leading-relaxed">{step.tip}</p>

        {step.navigateTo && step.ctaLabel && (
          <button
            type="button"
            onClick={() => {
              onNavigate(step.navigateTo!);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold mp-green hover:underline cursor-pointer"
          >
            <span>{step.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Progress dots & navigation controls */}
        <div className="pt-3 border-t mp-border-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Guide steps">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === stepIdx}
                aria-label={`Step ${idx + 1}: ${s.title}`}
                onClick={() => setStepIdx(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === stepIdx ? 'w-5' : 'w-1.5 opacity-35 hover:opacity-70'
                }`}
                style={{
                  backgroundColor: idx === stepIdx ? 'var(--mp-green)' : 'var(--mp-muted)',
                }}
              />
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isFirst ? (
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg text-xs font-medium mp-muted hover:mp-text cursor-pointer"
              >
                Skip
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg mp-surface-2 text-xs font-medium mp-muted hover:mp-text cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) onClose();
                else setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
              }}
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-95"
              style={{ backgroundColor: 'var(--mp-green)' }}
            >
              <span>{isLast ? 'Finish' : isFirst ? 'Start tour' : 'Next'}</span>
              {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
