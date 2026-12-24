import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  Compass,
  Hash,
  Lock,
  MessageCircle,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { CommunityTab } from '../../types/community';
import { MindpipWordmark } from '../MindpipWordmark';

const SETUP_STORAGE_PREFIX = 'tm_comm_setup_tut_v1_';
const TOUR_STORAGE_PREFIX = 'tm_comm_tour_v1_';

export function hasSeenSetupTutorial(uid: string): boolean {
  try {
    return window.localStorage.getItem(`${SETUP_STORAGE_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function markSetupTutorialSeen(uid: string): void {
  try {
    window.localStorage.setItem(`${SETUP_STORAGE_PREFIX}${uid}`, '1');
  } catch {
    // ignore storage errors
  }
}

export function hasSeenCommunityTour(uid: string): boolean {
  try {
    return window.localStorage.getItem(`${TOUR_STORAGE_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function markCommunityTourSeen(uid: string): void {
  try {
    window.localStorage.setItem(`${TOUR_STORAGE_PREFIX}${uid}`, '1');
  } catch {
    // ignore storage errors
  }
}

interface SetupStep {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  icon: typeof MessageCircle;
  points: string[];
  example?: { label: string; value: string; hint: string };
}

const SETUP_STEPS: SetupStep[] = [
  {
    id: 'welcome',
    eyebrow: 'Step 1 of 4',
    title: 'Welcome to TradeMind Community',
    description:
      'Connect with fellow traders without changing how your personal journal works. Share ideas, chart markups, and prep together in calm private rooms.',
    icon: Users,
    points: [
      'Private friend-to-friend chats, chart screenshots, and voice notes.',
      'Public learning feed focused on analysis, discipline, and reviews.',
      'Your personal journal entries, P&L, and email always stay private.',
    ],
  },
  {
    id: 'username',
    eyebrow: 'Step 2 of 4',
    title: 'Choose your unique @username',
    description:
      'Every trader gets one unique handle so friends can find you accurately—no guessing between duplicate display names.',
    icon: AtSign,
    points: [
      'Use 3–30 characters: letters, numbers, and underscores only.',
      'Handles are case-insensitive (@TraderAlex equals @traderalex).',
      'Only your handle and display name are required to get started.',
    ],
    example: {
      label: 'Good examples',
      value: '@alex_fx  ·  @MayaSwings  ·  @gold_desk01',
      hint: 'Avoid spaces, dots, or special symbols in your handle.',
    },
  },
  {
    id: 'find',
    eyebrow: 'Step 3 of 4',
    title: 'Find traders & add friends',
    description:
      'Use the search bar in Chats or Discover to look up anyone by @username or name—typos are automatically spotted with closest suggestions.',
    icon: Search,
    points: [
      'Follow lets you see a trader’s public lessons and market notes.',
      'Friend unlocks private chats, chart sharing, and Trading Sessions.',
      'Browse the People in Community list right inside Chats to connect fast.',
    ],
  },
  {
    id: 'privacy',
    eyebrow: 'Step 4 of 4',
    title: 'Collaborate safely, stay in control',
    description:
      'Keep your profile Public so traders can discover you, or switch to Private anytime in your profile settings.',
    icon: Lock,
    points: [
      'Create shared Trading Sessions with individual prep checklists.',
      'Import session notes or checklists into your own Journal selectively.',
      'Block, report, or switch your profile visibility whenever you like.',
    ],
  },
];

const TOUR_ITEMS: Array<{
  tab: CommunityTab;
  label: string;
  desc: string;
  icon: typeof MessageCircle;
}> = [
  {
    tab: 'messages',
    label: 'Chats',
    desc: 'Private WhatsApp-style chats, voice notes, chart setups, and instant @username search.',
    icon: MessageCircle,
  },
  {
    tab: 'feed',
    label: 'Feed',
    desc: 'Market analysis, trading psychology reflections, educational posts, and saved collections.',
    icon: Compass,
  },
  {
    tab: 'communities',
    label: 'Groups',
    desc: 'Join topic rooms like Gold Traders, Price Action, Psychology, and Risk Management in one tap.',
    icon: Hash,
  },
  {
    tab: 'sessions',
    label: 'Sessions',
    desc: 'Private prep rooms with friends and shared checklists where everyone confirms their own items.',
    icon: Users,
  },
  {
    tab: 'friends',
    label: 'Friends',
    desc: 'Accept or cancel friend requests, manage your circle, and control blocked accounts.',
    icon: UserCheck,
  },
  {
    tab: 'explore',
    label: 'Discover',
    desc: 'Browse public traders and search by @username, name, trading style, or favourite pair.',
    icon: Search,
  },
];

/**
 * Full-page welcoming walkthrough shown to first-time users who do not yet have a @username.
 */
export function CommunitySetupTutorial({
  onFinish,
  onSkip,
}: {
  onFinish: () => void;
  onSkip: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const step = SETUP_STEPS[stepIdx];
  const Icon = step.icon;
  const isLast = stepIdx === SETUP_STEPS.length - 1;

  return (
    <div className="min-h-full flex flex-col items-center justify-center p-4 sm:p-8 mp-doodle-bg">
      <div className="w-full max-w-xl mp-surface border mp-border rounded-2xl mp-shadow overflow-hidden">
        {/* Progress bar */}
        <div className="h-1 w-full mp-surface-2">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${((stepIdx + 1) / SETUP_STEPS.length) * 100}%`,
              backgroundColor: 'var(--mp-green)',
            }}
          />
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Header row */}
          <div className="flex items-center justify-between gap-3">
            <MindpipWordmark size="sm" />
            <button
              type="button"
              onClick={onSkip}
              className="text-xs mp-muted hover:mp-text cursor-pointer transition-colors"
            >
              Skip to setup
            </button>
          </div>

          {/* Active step */}
          <div key={step.id} className="space-y-4 mp-view-enter">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl mp-green-bg mp-green-border border flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5 mp-green" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] mp-green">
                  {step.eyebrow}
                </div>
                <h2 className="text-lg sm:text-xl font-semibold tracking-tight mp-text">
                  {step.title}
                </h2>
              </div>
            </div>

            <p className="text-[13px] mp-muted leading-relaxed">{step.description}</p>

            <ul className="space-y-2.5 pt-1">
              {step.points.map((pt) => (
                <li key={pt} className="flex items-start gap-2.5 text-[13px] mp-text leading-snug">
                  <Check className="w-4 h-4 mp-green shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            {step.example && (
              <div className="rounded-xl mp-surface-2 border mp-border-subtle px-4 py-3 space-y-1">
                <div className="text-[10.5px] uppercase tracking-wider font-medium mp-faint">
                  {step.example.label}
                </div>
                <div className="text-xs font-mono font-medium mp-text">{step.example.value}</div>
                <div className="text-[11px] mp-muted">{step.example.hint}</div>
              </div>
            )}
          </div>

          {/* Step dots + actions */}
          <div className="pt-2 border-t mp-border-subtle flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Tutorial steps">
              {SETUP_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === stepIdx}
                  aria-label={`Step ${idx + 1}: ${s.title}`}
                  onClick={() => setStepIdx(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === stepIdx ? 'w-6' : 'w-1.5 opacity-35 hover:opacity-70'
                  }`}
                  style={{
                    backgroundColor: idx === stepIdx ? 'var(--mp-green)' : 'var(--mp-muted)',
                  }}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {stepIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl mp-surface-2 text-xs font-medium mp-muted hover:mp-text cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
              )}

              {isLast ? (
                <button
                  type="button"
                  onClick={onFinish}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95"
                  style={{ backgroundColor: 'var(--mp-green)' }}
                >
                  <span>Pick my @username</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.min(SETUP_STEPS.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95"
                  style={{ backgroundColor: 'var(--mp-green)' }}
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact interactive quick-guide modal shown right after setting up a username
 * (and replayable anytime via the Guide button on the Community rail).
 */
export function CommunityQuickTourModal({
  username,
  onClose,
  onOpenTab,
}: {
  username: string;
  onClose: () => void;
  onOpenTab: (tab: CommunityTab) => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="comm-tour-title"
    >
      <div className="w-full max-w-2xl mp-surface border mp-border rounded-2xl mp-shadow overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b mp-border-subtle flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] mp-green">
              Quick Community Guide
            </div>
            <h3 id="comm-tour-title" className="text-base font-semibold mp-text">
              You&apos;re ready, <span className="font-mono mp-green">@{username}</span>
            </h3>
            <p className="text-xs mp-muted">
              Click any section below to jump straight in, or reopen this guide anytime from the rail.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
            aria-label="Close guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {TOUR_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => {
                  onOpenTab(item.tab);
                  onClose();
                }}
                className="text-left p-3.5 rounded-xl mp-surface-2/60 hover:mp-surface-2 border mp-border-subtle hover:mp-green-border transition-colors cursor-pointer flex items-start gap-3"
              >
                <div className="w-8 h-8 rounded-lg mp-green-bg mp-green-border border flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 mp-green" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[13px] font-semibold mp-text">{item.label}</div>
                  <p className="text-[11.5px] mp-muted leading-snug">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-t mp-border-subtle flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] mp-faint inline-flex items-center gap-1.5">
            <Lock className="w-3 h-3 shrink-0" />
            <span>Your personal journal stays private unless you choose to share.</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95"
            style={{ backgroundColor: 'var(--mp-green)' }}
          >
            Got it, let&apos;s start
          </button>
        </div>
      </div>
    </div>
  );
}
