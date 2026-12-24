import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Compass,
  Hash,
  HelpCircle,
  MessageCircle,
  RefreshCw,
  Search,
  Shield,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { DEVELOPER_EMAIL } from '../../types/mindpip';
import type {
  BlockEdge,
  CommunityGroup,
  CommunityNotification,
  CommunityPost,
  CommunityProfile,
  CommunityTab,
  Conversation,
  FollowEdge,
  FriendRequest,
  Friendship,
  SavedPostItem,
  TradingSessionRoom,
} from '../../types/community';
import {
  getCommunityProfile,
  openOrCreateConversation,
  sendFriendRequest,
  subscribeBlockedUsers,
  subscribeCommunities,
  subscribeConversations,
  subscribeFollowing,
  subscribeFriendRequests,
  subscribeFriendships,
  subscribeMyProfile,
  subscribeNotifications,
  subscribePublicPosts,
  subscribeSavedPosts,
  subscribeTradingSessions,
  touchCommunityActivity,
} from '../../lib/communityService';
import { ProfileEditorPanel } from './ProfilePanel';
import { InstagramProfileView } from './InstagramProfileView';
import { HomeFeedTab } from './HomeFeedTab';
import { ExploreTradersTab, FriendsTab, PublicProfileModal } from './ExploreAndFriendsTab';
import { MessagesTab } from './MessagesTab';
import { TradingSessionsTab } from './TradingSessionsTab';
import { CommunitiesTab } from './CommunitiesTab';
import { NotificationsDrawer } from './NotificationsDrawer';
import { AdminActiveUsersPanel } from './AdminActiveUsersPanel';
import {
  CommunityQuickTourModal,
  CommunitySetupTutorial,
  hasSeenCommunityTour,
  hasSeenSetupTutorial,
  markCommunityTourSeen,
  markSetupTutorialSeen,
} from './CommunityTutorial';
import { TraderAvatar } from './CommunityShared';

const RAIL_ITEMS: Array<{ id: CommunityTab; label: string; icon: typeof MessageCircle }> = [
  { id: 'messages', label: 'Chats', icon: MessageCircle },
  { id: 'feed', label: 'Feed', icon: Compass },
  { id: 'communities', label: 'Groups', icon: Hash },
  { id: 'sessions', label: 'Sessions', icon: Users },
  { id: 'friends', label: 'Friends', icon: UserCheck },
  { id: 'explore', label: 'Discover', icon: Search },
];

export function CommunityView() {
  const { user, isDeveloper } = useApp();
  const uid = user?.uid || '';
  const strictOwnerVerified = Boolean(
    isDeveloper &&
      user &&
      user.emailVerified &&
      (user.email || '').trim().toLowerCase() === DEVELOPER_EMAIL.toLowerCase()
  );

  const [profile, setProfile] = useState<CommunityProfile | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  // Default directly to simple WhatsApp-style Chats view with smart @username search
  const [activeTab, setActiveTab] = useState<CommunityTab>('messages');
  const [showNotifs, setShowNotifs] = useState(false);
  const [viewedTrader, setViewedTrader] = useState<CommunityProfile | null>(null);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [inviteSessionFriendUid, setInviteSessionFriendUid] = useState<string | null>(null);
  const [showSetupTutorial, setShowSetupTutorial] = useState(false);
  const [showQuickTour, setShowQuickTour] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [following, setFollowing] = useState<FollowEdge[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [incomingReqs, setIncomingReqs] = useState<FriendRequest[]>([]);
  const [outgoingReqs, setOutgoingReqs] = useState<FriendRequest[]>([]);
  const [blocked, setBlocked] = useState<BlockEdge[]>([]);
  const [savedPosts, setSavedPosts] = useState<SavedPostItem[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [sessions, setSessions] = useState<TradingSessionRoom[]>([]);
  const [communities, setCommunities] = useState<CommunityGroup[]>([]);
  const [notifications, setNotifications] = useState<CommunityNotification[]>([]);

  // Step 1: Load ONLY the user's profile first so Community opens fast and never hangs silently.
  useEffect(() => {
    if (!uid) return;
    let active = true;
    setLoadError(null);
    setProfile(undefined);

    const timeoutId = window.setTimeout(() => {
      if (active) {
        setLoadError('Connection is taking longer than expected. Please check your network and retry.');
      }
    }, 6500);

    // Fast one-shot read to avoid waiting on initial listener handshake
    getCommunityProfile(uid)
      .then((found) => {
        if (!active) return;
        window.clearTimeout(timeoutId);
        setProfile(found);
      })
      .catch(() => {
        // Let onSnapshot error handler decide final error if needed
      });

    const unsubProfile = subscribeMyProfile(
      uid,
      (p) => {
        if (!active) return;
        window.clearTimeout(timeoutId);
        setLoadError(null);
        setProfile(p);
      },
      (err) => {
        if (!active) return;
        window.clearTimeout(timeoutId);
        setLoadError(
          err.message.toLowerCase().includes('permission')
            ? 'Please verify your email address and sign in again to open Community.'
            : 'Could not connect to TradeMind Community right now.'
        );
      }
    );

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      unsubProfile();
    };
  }, [uid, retryKey]);

  const hasProfile = Boolean(profile?.ownerId);

  // Automatically open first-time setup walkthrough when user has no @username yet
  useEffect(() => {
    if (!uid || profile !== null) return;
    setShowSetupTutorial(!hasSeenSetupTutorial(uid));
  }, [uid, profile]);

  // Show the quick section guide once automatically for first-time Community members
  useEffect(() => {
    if (!uid || !hasProfile) return;
    if (!hasSeenCommunityTour(uid)) {
      setShowQuickTour(true);
    }
  }, [uid, hasProfile]);

  // Step 2: Only attach live social listeners AFTER the user has a profile (dramatically faster startup).
  useEffect(() => {
    if (!uid || !hasProfile) return;
    void touchCommunityActivity(uid);
    const unsubs = [
      subscribePublicPosts(setPosts),
      subscribeFollowing(uid, setFollowing),
      subscribeFriendships(uid, setFriendships),
      subscribeFriendRequests(uid, (inc, out) => {
        setIncomingReqs(inc);
        setOutgoingReqs(out);
      }),
      subscribeBlockedUsers(uid, setBlocked),
      subscribeSavedPosts(uid, setSavedPosts),
      subscribeConversations(uid, setConversations),
      subscribeTradingSessions(uid, setSessions),
      subscribeCommunities(uid, setCommunities),
      subscribeNotifications(uid, setNotifications),
    ];
    return () => unsubs.forEach((u) => u());
  }, [uid, hasProfile]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const pendingSessionInvites = useMemo(
    () => sessions.filter((s) => !s.participantIds.includes(uid)).length,
    [sessions, uid]
  );
  const blockedIds = useMemo(() => new Set(blocked.map((b) => b.blockedUid)), [blocked]);
  const followingSet = useMemo(() => new Set(following.map((f) => f.followeeId)), [following]);
  const friendSet = useMemo(() => {
    const s = new Set<string>();
    friendships.forEach((f) => f.memberIds.forEach((id) => id !== uid && s.add(id)));
    return s;
  }, [friendships, uid]);
  const outReqSet = useMemo(() => new Set(outgoingReqs.map((r) => r.toUid)), [outgoingReqs]);

  const handleSelectAuthor = async (authorUid: string) => {
    const p = await getCommunityProfile(authorUid);
    if (p) setViewedTrader(p);
  };

  const handleStartMessage = async (
    peerUid: string,
    peerUsername: string,
    peerDisplayName: string
  ) => {
    if (!profile) return;
    const cid = await openOrCreateConversation(profile, peerUid, peerUsername, peerDisplayName);
    setActiveConvId(cid);
    setActiveTab('messages');
  };

  if (!uid) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-sm mp-muted">
        Please sign in to access TradeMind Community.
      </div>
    );
  }

  if (profile === undefined) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-3 mp-doodle-bg">
        {loadError ? (
          <>
            <p className="text-sm font-medium mp-text max-w-sm">{loadError}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRetryKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoadError(null);
                  setProfile(null);
                }}
                className="px-4 py-2 rounded-full mp-surface border mp-border text-xs mp-muted hover:mp-text cursor-pointer"
              >
                Set up handle
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="w-6 h-6 rounded-full border-2 border-emerald-500/30 border-t-emerald-500 animate-spin" />
            <p className="text-xs mp-muted">Loading Community…</p>
          </div>
        )}
      </div>
    );
  }

  if (profile === null) {
    if (showSetupTutorial) {
      return (
        <div className="h-full overflow-y-auto mp-doodle-bg">
          <CommunitySetupTutorial
            onFinish={() => {
              markSetupTutorialSeen(uid);
              setShowSetupTutorial(false);
            }}
            onSkip={() => {
              markSetupTutorialSeen(uid);
              setShowSetupTutorial(false);
            }}
          />
        </div>
      );
    }
    return (
      <div className="h-full overflow-y-auto mp-doodle-bg">
        <div className="max-w-2xl mx-auto px-4 md:px-6 pt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setShowSetupTutorial(true)}
            className="inline-flex items-center gap-1.5 text-xs mp-muted hover:mp-green cursor-pointer transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>How Community &amp; @usernames work</span>
          </button>
        </div>
        <ProfileEditorPanel
          uid={uid}
          initialDisplayName={user?.displayName || ''}
          existingProfile={null}
          onboarding
          onSaved={(saved) => {
            markSetupTutorialSeen(uid);
            setProfile(saved);
            setShowQuickTour(true);
          }}
        />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col md:flex-row min-h-0 mp-doodle-bg overflow-hidden">
      {/* ─── Clean labeled navigation rail (Desktop left / Mobile top) ─── */}
      <aside className="md:w-[70px] mp-wa-header border-b md:border-b-0 md:border-r mp-border-subtle flex md:flex-col items-center justify-between px-1.5 py-1.5 md:py-2.5 shrink-0 z-20">
        <nav className="flex md:flex-col items-center gap-1 overflow-x-auto md:overflow-visible">
          {RAIL_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const badge =
              item.id === 'friends' && incomingReqs.length > 0
                ? incomingReqs.length
                : item.id === 'sessions' && pendingSessionInvites > 0
                ? pendingSessionInvites
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                aria-label={item.label}
                className={`relative px-2 py-1.5 md:w-[56px] rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors shrink-0 ${
                  active
                    ? 'mp-green-bg mp-green'
                    : 'mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="text-[9.5px] font-medium leading-none whitespace-nowrap">
                  {item.label}
                </span>
                {badge > 0 && (
                  <span
                    className="absolute top-0.5 right-1 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-mono font-bold text-white flex items-center justify-center tabular-nums"
                    style={{ backgroundColor: 'var(--mp-green)' }}
                  >
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </button>
            );
          })}

          {strictOwnerVerified && (
            <button
              type="button"
              onClick={() => setActiveTab('admin_users')}
              title="Active Users (Owner only)"
              aria-label="Active Users"
              className={`relative px-2 py-1.5 md:w-[56px] rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors shrink-0 ${
                activeTab === 'admin_users'
                  ? 'mp-green-bg mp-green'
                  : 'mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <Shield className="w-[18px] h-[18px]" />
              <span className="text-[9.5px] font-medium leading-none whitespace-nowrap">
                Users
              </span>
            </button>
          )}
        </nav>

        <div className="flex md:flex-col items-center gap-1.5 shrink-0 pl-1 md:pl-0 md:pt-2 md:border-t mp-border-subtle">
          <button
            type="button"
            onClick={() => setShowQuickTour(true)}
            className="w-9 h-9 rounded-xl flex items-center justify-center mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-colors"
            aria-label="Community guide"
            title="Community guide"
          >
            <HelpCircle className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setShowNotifs(true)}
            className="relative w-9 h-9 rounded-xl flex items-center justify-center mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-colors"
            aria-label="Notifications"
            title="Notifications"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadNotifCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono font-bold flex items-center justify-center tabular-nums">
                {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            title={`@${profile.username}`}
            aria-label="Your profile"
            className={`p-0.5 rounded-full cursor-pointer transition-all ${
              activeTab === 'profile' ? 'ring-2 ring-emerald-500' : 'hover:opacity-90'
            }`}
          >
            <TraderAvatar
              displayName={profile.displayName}
              avatarUrl={profile.avatarUrl}
              preset={profile.avatarPreset}
              size="sm"
            />
          </button>
        </div>
      </aside>

      {/* ─── Main Community Workspace ─── */}
      <div key={activeTab} className="flex-1 min-w-0 min-h-0 overflow-hidden mp-view-enter">
        {activeTab === 'messages' && (
          <MessagesTab
            myProfile={profile}
            conversations={conversations}
            friendships={friendships}
            incomingReqs={incomingReqs}
            outgoingReqs={outgoingReqs}
            following={following}
            blocked={blocked}
            posts={posts}
            savedPosts={savedPosts}
            communities={communities}
            sessions={sessions}
            activeConvId={activeConvId}
            onSelectConv={setActiveConvId}
            onInviteToSession={(friendUid) => {
              setInviteSessionFriendUid(friendUid);
              setActiveTab('sessions');
            }}
            onViewProfile={setViewedTrader}
            onSelectAuthor={handleSelectAuthor}
            onOpenUpdates={() => setActiveTab('feed')}
            onOpenSessions={() => setActiveTab('sessions')}
            isAdmin={strictOwnerVerified}
          />
        )}

        {activeTab === 'feed' && (
          <div className="h-full overflow-y-auto">
            <HomeFeedTab
              profile={profile}
              posts={posts}
              following={following}
              friendships={friendships}
              savedPosts={savedPosts}
              blockedIds={blockedIds}
              onSelectAuthor={handleSelectAuthor}
            />
          </div>
        )}

        {activeTab === 'explore' && (
          <div className="h-full overflow-y-auto">
            <ExploreTradersTab
              myProfile={profile}
              following={following}
              friendships={friendships}
              incomingReqs={incomingReqs}
              outgoingReqs={outgoingReqs}
              blocked={blocked}
              onStartMessage={handleStartMessage}
              onViewProfile={setViewedTrader}
              isAdmin={strictOwnerVerified}
            />
          </div>
        )}

        {activeTab === 'friends' && (
          <div className="h-full overflow-y-auto">
            <FriendsTab
              myProfile={profile}
              friendships={friendships}
              incomingReqs={incomingReqs}
              outgoingReqs={outgoingReqs}
              blocked={blocked}
              onStartMessage={handleStartMessage}
              onInviteToSession={(friendUid) => {
                setInviteSessionFriendUid(friendUid);
                setActiveTab('sessions');
              }}
            />
          </div>
        )}

        {activeTab === 'sessions' && (
          <TradingSessionsTab
            profile={profile}
            sessions={sessions}
            friendships={friendships}
            preselectFriendUid={inviteSessionFriendUid}
            onClearPreselect={() => setInviteSessionFriendUid(null)}
          />
        )}

        {activeTab === 'communities' && (
          <CommunitiesTab
            profile={profile}
            communities={communities}
            savedPosts={savedPosts}
            onSelectAuthor={handleSelectAuthor}
          />
        )}

        {activeTab === 'profile' && (
          <div className="h-full overflow-y-auto">
            {editingProfile ? (
              <ProfileEditorPanel
                uid={uid}
                initialDisplayName={user?.displayName || ''}
                existingProfile={profile}
                onSaved={(saved) => {
                  setProfile(saved);
                  setEditingProfile(false);
                }}
                onCancel={() => setEditingProfile(false)}
              />
            ) : (
              <InstagramProfileView
                trader={profile}
                myProfile={profile}
                isSelf
                savedPosts={savedPosts}
                allPublicPosts={posts}
                onEditProfile={() => setEditingProfile(true)}
                onCreatePost={() => setActiveTab('feed')}
              />
            )}
          </div>
        )}

        {activeTab === 'admin_users' && strictOwnerVerified && (
          <div className="h-full overflow-y-auto">
            <AdminActiveUsersPanel
              compact
              onSelectTrader={(trader) => setViewedTrader(trader)}
            />
          </div>
        )}
      </div>

      {showNotifs && (
        <NotificationsDrawer
          uid={uid}
          notifications={notifications}
          onNavigateTab={(tab, targetId) => {
            setActiveTab(tab);
            if (tab === 'messages' && targetId) setActiveConvId(targetId);
          }}
          onClose={() => setShowNotifs(false)}
        />
      )}

      {viewedTrader && (
        <PublicProfileModal
          trader={viewedTrader}
          myProfile={profile}
          isFollowing={followingSet.has(viewedTrader.ownerId)}
          isFriend={friendSet.has(viewedTrader.ownerId)}
          hasOutgoingReq={outReqSet.has(viewedTrader.ownerId)}
          savedPosts={savedPosts}
          allPublicPosts={posts}
          onClose={() => setViewedTrader(null)}
          onMessage={handleStartMessage}
          onAddFriend={async (target) => {
            await sendFriendRequest(profile, target);
          }}
        />
      )}

      {showQuickTour && (
        <CommunityQuickTourModal
          username={profile.username}
          onClose={() => {
            markCommunityTourSeen(uid);
            setShowQuickTour(false);
          }}
          onOpenTab={(tab) => {
            markCommunityTourSeen(uid);
            setActiveTab(tab);
            setShowQuickTour(false);
          }}
        />
      )}
    </div>
  );
}
