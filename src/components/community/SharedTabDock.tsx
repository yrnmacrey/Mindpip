import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Compass,
  Hash,
  LayoutDashboard,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  MonitorOff,
  Search,
  Share2,
  ShieldAlert,
  Library,
  CalendarClock,
  Brain,
  Users,
  X,
} from 'lucide-react';
import type {
  BlockEdge,
  CommunityGroup,
  CommunityPost,
  CommunityProfile,
  FollowEdge,
  FriendRequest,
  Friendship,
  SavedPostItem,
  ShareableAppTabId,
  TabShareMeta,
  TradingSessionRoom,
} from '../../types/community';
import { JournalWorkspace } from '../JournalWorkspace';
import { OverviewView } from '../OverviewView';
import { CalendarView } from '../CalendarView';
import { PsychologyView } from '../PsychologyView';
import { AnalyticsView } from '../AnalyticsView';
import { ChecklistsView } from '../ChecklistsView';
import { WeeklyPrepView } from '../WeeklyPrepView';
import { GuardrailsView, StrategiesView } from '../PlanningView';
import { HomeFeedTab } from './HomeFeedTab';
import { CommunitiesTab } from './CommunitiesTab';
import { ExploreTradersTab } from './ExploreAndFriendsTab';
import { TradingSessionsTab } from './TradingSessionsTab';

export interface ShareableTabOption {
  id: ShareableAppTabId;
  label: string;
  scope: 'community' | 'workspace';
  icon: typeof Compass;
  description: string;
}

export const SHAREABLE_TAB_OPTIONS: ShareableTabOption[] = [
  // Shared / Community tabs (can be synced to chat so everyone opens the same view side-by-side)
  { id: 'feed', label: 'Feed', scope: 'community', icon: Compass, description: 'Browse & discuss posts together' },
  { id: 'communities', label: 'Groups', scope: 'community', icon: Hash, description: 'Topic rooms & discussions' },
  { id: 'sessions', label: 'Sessions', scope: 'community', icon: Users, description: 'Live collaborative checklist' },
  { id: 'explore', label: 'Discover', scope: 'community', icon: Search, description: 'Find traders to invite' },
  // Personal workspace tabs (docked privately beside chat — never leaked to others)
  { id: 'journal', label: 'Journal', scope: 'workspace', icon: BookOpen, description: 'Private — visible only to you' },
  { id: 'overview', label: 'Overview', scope: 'workspace', icon: LayoutDashboard, description: 'Private — visible only to you' },
  { id: 'calendar', label: 'Calendar', scope: 'workspace', icon: CalendarDays, description: 'Private — visible only to you' },
  { id: 'psychology', label: 'Psychology', scope: 'workspace', icon: Brain, description: 'Private — visible only to you' },
  { id: 'analytics', label: 'Analytics', scope: 'workspace', icon: BarChart3, description: 'Private — visible only to you' },
  { id: 'checklists', label: 'Checklists', scope: 'workspace', icon: CheckSquare, description: 'Private — visible only to you' },
  { id: 'weekly', label: 'Weekly Prep', scope: 'workspace', icon: CalendarClock, description: 'Private — visible only to you' },
  { id: 'guardrails', label: 'Guardrails', scope: 'workspace', icon: ShieldAlert, description: 'Private — visible only to you' },
  { id: 'strategies', label: 'Strategies', scope: 'workspace', icon: Library, description: 'Private — visible only to you' },
];

export function SharedTabDock({
  activeTabId,
  mode,
  myProfile,
  posts = [],
  following = [],
  friendships = [],
  incomingReqs = [],
  outgoingReqs = [],
  blocked = [],
  savedPosts = [],
  communities = [],
  sessions = [],
  isAdmin = false,
  expanded,
  onSelectTab,
  onShareToChat,
  onToggleExpand,
  onSwapSide,
  onClose,
  onSelectAuthor,
  onStartMessage,
  onViewProfile,
}: {
  activeTabId: ShareableAppTabId | 'browser';
  mode: 'app' | 'browser';
  myProfile: CommunityProfile;
  posts?: CommunityPost[];
  following?: FollowEdge[];
  friendships?: Friendship[];
  incomingReqs?: FriendRequest[];
  outgoingReqs?: FriendRequest[];
  blocked?: BlockEdge[];
  savedPosts?: SavedPostItem[];
  communities?: CommunityGroup[];
  sessions?: TradingSessionRoom[];
  isAdmin?: boolean;
  expanded: boolean;
  onSelectTab: (id: ShareableAppTabId) => void;
  onShareToChat: (meta: TabShareMeta) => void;
  onToggleExpand: () => void;
  onSwapSide: () => void;
  onClose: () => void;
  onSelectAuthor?: (uid: string) => void;
  onStartMessage?: (uid: string, username: string, displayName: string) => void;
  onViewProfile?: (trader: CommunityProfile) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [browserStream, setBrowserStream] = useState<MediaStream | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const tabMeta =
    SHAREABLE_TAB_OPTIONS.find((t) => t.id === activeTabId) || SHAREABLE_TAB_OPTIONS[0];
  const blockedIds = new Set(blocked.map((b) => b.blockedUid));

  useEffect(() => {
    if (videoRef.current && browserStream) {
      videoRef.current.srcObject = browserStream;
    }
    return () => {
      // cleanup handled explicitly below on mode switch/unmount
    };
  }, [browserStream]);

  useEffect(() => {
    return () => {
      if (browserStream) {
        browserStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [browserStream]);

  const stopBrowserPreview = () => {
    if (browserStream) {
      browserStream.getTracks().forEach((t) => t.stop());
      setBrowserStream(null);
    }
  };

  const startBrowserPreview = async () => {
    setCaptureError(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setCaptureError('Browser tab preview is not supported in this browser. Dock any TradeMind tab above instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'browser' } as MediaTrackConstraints,
        audio: false,
      });
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setBrowserStream(null);
      });
      setBrowserStream(stream);
    } catch {
      setCaptureError(
        'Tab preview was cancelled or blocked by this frame. You can still dock and share any TradeMind app tab side-by-side.'
      );
    }
  };

  const renderDockedTab = () => {
    if (mode === 'browser' || browserStream) {
      return (
        <div className="h-full flex flex-col items-center justify-center p-4 bg-black/90 text-white gap-3">
          {browserStream ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full max-h-full object-contain rounded-xl border border-white/10"
              />
              <button
                type="button"
                onClick={stopBrowserPreview}
                className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <MonitorOff className="w-3.5 h-3.5" /> Stop tab preview
              </button>
            </>
          ) : (
            <div className="max-w-sm text-center space-y-3">
              <Monitor className="w-10 h-10 text-emerald-400 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold">Preview a browser tab beside chat</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Keep a live TradingView or chart browser tab right next to your conversation. This preview stays local on your screen (no video call).
                </p>
              </div>
              {captureError && (
                <p className="text-[11px] text-amber-300 leading-relaxed">{captureError}</p>
              )}
              <button
                type="button"
                onClick={() => void startBrowserPreview()}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--mp-green)' }}
              >
                Pick browser tab
              </button>
            </div>
          )}
        </div>
      );
    }

    switch (activeTabId) {
      case 'feed':
        return (
          <div className="h-full overflow-y-auto">
            <HomeFeedTab
              profile={myProfile}
              posts={posts}
              following={following}
              friendships={friendships}
              savedPosts={savedPosts}
              blockedIds={blockedIds}
              onSelectAuthor={(uid) => onSelectAuthor?.(uid)}
            />
          </div>
        );
      case 'communities':
        return (
          <CommunitiesTab
            profile={myProfile}
            communities={communities}
            savedPosts={savedPosts}
            onSelectAuthor={(uid) => onSelectAuthor?.(uid)}
          />
        );
      case 'explore':
        return (
          <div className="h-full overflow-y-auto">
            <ExploreTradersTab
              myProfile={myProfile}
              following={following}
              friendships={friendships}
              incomingReqs={incomingReqs}
              outgoingReqs={outgoingReqs}
              blocked={blocked}
              onStartMessage={(u, h, n) => onStartMessage?.(u, h, n)}
              onViewProfile={(t) => onViewProfile?.(t)}
              isAdmin={isAdmin}
            />
          </div>
        );
      case 'sessions':
        return (
          <TradingSessionsTab
            profile={myProfile}
            sessions={sessions}
            friendships={friendships}
            preselectFriendUid={null}
            onClearPreselect={() => {}}
          />
        );
      case 'journal':
        return <JournalWorkspace />;
      case 'overview':
        return (
          <div className="h-full overflow-y-auto">
            <OverviewView onNavigate={() => {}} onOpenEntry={() => {}} />
          </div>
        );
      case 'calendar':
        return (
          <div className="h-full overflow-y-auto">
            <CalendarView onOpenEntry={() => {}} />
          </div>
        );
      case 'psychology':
        return (
          <div className="h-full overflow-y-auto">
            <PsychologyView />
          </div>
        );
      case 'analytics':
        return (
          <div className="h-full overflow-y-auto">
            <AnalyticsView />
          </div>
        );
      case 'checklists':
        return (
          <div className="h-full overflow-y-auto">
            <ChecklistsView />
          </div>
        );
      case 'weekly':
        return (
          <div className="h-full overflow-y-auto">
            <WeeklyPrepView />
          </div>
        );
      case 'guardrails':
        return (
          <div className="h-full overflow-y-auto">
            <GuardrailsView />
          </div>
        );
      case 'strategies':
        return (
          <div className="h-full overflow-y-auto">
            <StrategiesView />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div
      className={`h-full flex flex-col min-w-0 min-h-0 mp-doodle-bg border-l mp-border-subtle ${
        expanded ? 'flex-[1.6]' : 'flex-1'
      }`}
    >
      {/* Clean Shared Tab Header */}
      <div className="h-14 px-3 mp-wa-header border-b mp-border-subtle flex items-center justify-between gap-2 shrink-0">
        <div className="relative flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg mp-surface border mp-border-subtle text-xs font-semibold mp-text hover:mp-green-border cursor-pointer whitespace-nowrap"
          >
            {mode === 'browser' ? (
              <Monitor className="w-3.5 h-3.5 mp-green" />
            ) : (
              <tabMeta.icon className="w-3.5 h-3.5 mp-green" />
            )}
            <span>{mode === 'browser' ? 'Browser tab' : tabMeta.label}</span>
          </button>

          {mode !== 'browser' && tabMeta.scope === 'workspace' && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[10.5px] mp-faint truncate">
              <Lock className="w-3 h-3 shrink-0" />
              <span>Private to you</span>
            </span>
          )}

          {pickerOpen && (
            <div className="absolute top-10 left-0 z-30 w-64 mp-surface border mp-border rounded-xl mp-shadow p-1.5 max-h-[65vh] overflow-y-auto space-y-1">
              <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider mp-faint">
                Shareable community tabs
              </p>
              {SHAREABLE_TAB_OPTIONS.filter((t) => t.scope === 'community').map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    stopBrowserPreview();
                    onSelectTab(opt.id);
                    setPickerOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-left text-xs cursor-pointer ${
                    activeTabId === opt.id && mode === 'app'
                      ? 'mp-green-bg mp-green font-semibold'
                      : 'mp-text hover:mp-surface-2'
                  }`}
                >
                  <opt.icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{opt.label}</span>
                </button>
              ))}

              <p className="px-2 pt-2 text-[10px] font-semibold uppercase tracking-wider mp-faint">
                Private workspace beside chat
              </p>
              {SHAREABLE_TAB_OPTIONS.filter((t) => t.scope === 'workspace').map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    stopBrowserPreview();
                    onSelectTab(opt.id);
                    setPickerOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-left text-xs cursor-pointer ${
                    activeTabId === opt.id && mode === 'app'
                      ? 'mp-green-bg mp-green font-semibold'
                      : 'mp-text hover:mp-surface-2'
                  }`}
                >
                  <opt.icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate flex-1">{opt.label}</span>
                  <Lock className="w-3 h-3 mp-faint shrink-0" />
                </button>
              ))}

              <div className="border-t mp-border-subtle pt-1 mt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPickerOpen(false);
                    void startBrowserPreview();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-left text-xs mp-green font-medium hover:mp-surface-2 cursor-pointer"
                >
                  <Monitor className="w-3.5 h-3.5 shrink-0" />
                  <span>Preview browser tab (local)</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {mode !== 'browser' && tabMeta.scope === 'community' && (
            <button
              type="button"
              onClick={() =>
                onShareToChat({
                  tabId: tabMeta.id,
                  label: tabMeta.label,
                  scope: tabMeta.scope,
                  sharedByUid: myProfile.ownerId,
                  sharedByUsername: myProfile.username,
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap hover:opacity-95"
              style={{ backgroundColor: 'var(--mp-green)' }}
              title="Send this tab card to chat so members can open it alongside"
            >
              <Share2 className="w-3 h-3" />
              <span className="hidden sm:inline">Share to chat</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSwapSide}
            className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer hidden lg:inline-flex"
            title="Swap sides"
            aria-label="Swap chat and tab sides"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer hidden lg:inline-flex"
            title={expanded ? 'Balance split' : 'Expand tab'}
            aria-label={expanded ? 'Balance split' : 'Expand tab'}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              stopBrowserPreview();
              onClose();
            }}
            className="p-1.5 rounded-lg mp-muted hover:mp-red hover:mp-surface-2 cursor-pointer"
            title="Close side-by-side tab"
            aria-label="Close side-by-side tab"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Docked Content */}
      <div className="flex-1 min-w-0 min-h-0 overflow-hidden">{renderDockedTab()}</div>
    </div>
  );
}
