import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Compass,
  Hash,
  MessageCircle,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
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
} from '../../lib/communityService';
import { ProfileEditorPanel } from './ProfilePanel';
import { HomeFeedTab } from './HomeFeedTab';
import { ExploreTradersTab, FriendsTab, PublicProfileModal } from './ExploreAndFriendsTab';
import { MessagesTab } from './MessagesTab';
import { TradingSessionsTab } from './TradingSessionsTab';
import { CommunitiesTab } from './CommunitiesTab';
import { NotificationsDrawer } from './NotificationsDrawer';
import { TraderAvatar } from './CommunityShared';

const RAIL_ITEMS: Array<{ id: CommunityTab; label: string; icon: typeof MessageCircle }> = [
  { id: 'messages', label: 'Chats', icon: MessageCircle },
  { id: 'feed', label: 'Feed', icon: Compass },
  { id: 'communities', label: 'Groups', icon: Hash },
  { id: 'sessions', label: 'Sessions', icon: Users },
  { id: 'friends', label: 'Friends', icon: UserCheck },
  { id: 'explore', label: 'Search', icon: Search },
];

export function CommunityView() {
  const { user } = useApp();
  const uid = user?.uid || '';

  const [profile, setProfile] = useState<CommunityProfile | null | undefined>(undefined);
  // Default directly to WhatsApp-style Chats view with live @username search
  const [activeTab, setActiveTab] = useState<CommunityTab>('messages');
  const [showNotifs, setShowNotifs] = useState(false);
  const [viewedTrader, setViewedTrader] = useState<CommunityProfile | null>(null);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [inviteSessionFriendUid, setInviteSessionFriendUid] = useState<string | null>(null);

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

  useEffect(() => {
    if (!uid) return;
    const unsubs = [
      subscribeMyProfile(uid, setProfile),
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
  }, [uid]);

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
      <div className="h-full flex items-center justify-center p-6 text-sm font-book italic mp-muted">
        Opening TradeMind Community…
      </div>
    );
  }

  if (profile === null) {
    return (
      <div className="h-full overflow-y-auto mp-bg">
        <ProfileEditorPanel
          uid={uid}
          initialDisplayName={user?.displayName || ''}
          existingProfile={null}
          onboarding
          onSaved={(saved) => setProfile(saved)}
        />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col md:flex-row min-h-0 mp-bg overflow-hidden">
      {/* ─── WhatsApp-style slim icon rail (Desktop left / Mobile top) ─── */}
      <aside className="md:w-[60px] mp-wa-header border-b md:border-b-0 md:border-r mp-border-subtle flex md:flex-col items-center justify-between px-2 py-1.5 md:py-3 shrink-0">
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
                className={`relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                  active
                    ? 'mp-green-bg mp-green'
                    : 'mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <Icon className="w-5 h-5" />
                {badge > 0 && (
                  <span
                    className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center tabular-nums"
                    style={{ backgroundColor: 'var(--mp-green)' }}
                  >
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex md:flex-col items-center gap-1.5 shrink-0 pl-1 md:pl-0">
          <button
            type="button"
            onClick={() => setShowNotifs(true)}
            className="relative w-10 h-10 rounded-full flex items-center justify-center mp-muted hover:mp-text hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            aria-label="Notifications"
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadNotifCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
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
      <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
        {activeTab === 'messages' && (
          <MessagesTab
            myProfile={profile}
            conversations={conversations}
            friendships={friendships}
            incomingReqs={incomingReqs}
            outgoingReqs={outgoingReqs}
            following={following}
            blocked={blocked}
            activeConvId={activeConvId}
            onSelectConv={setActiveConvId}
            onInviteToSession={(friendUid) => {
              setInviteSessionFriendUid(friendUid);
              setActiveTab('sessions');
            }}
            onViewProfile={setViewedTrader}
            onOpenUpdates={() => setActiveTab('feed')}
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
            <ProfileEditorPanel
              uid={uid}
              initialDisplayName={user?.displayName || ''}
              existingProfile={profile}
              onSaved={(saved) => {
                setProfile(saved);
                setActiveTab('messages');
              }}
              onCancel={() => setActiveTab('messages')}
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
          onClose={() => setViewedTrader(null)}
          onMessage={handleStartMessage}
        />
      )}
    </div>
  );
}
