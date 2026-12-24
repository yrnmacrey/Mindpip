import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, makeId } from './firebase';
import { smartFuzzySearch, type SmartSearchOutcome } from './fuzzySearch';
import {
  DEFAULT_COMMUNITIES_CATALOG,
  DEFAULT_SESSION_CHECKLIST,
  type BlockEdge,
  type CommunityGroup,
  type CommunityGroupMessage,
  type CommunityMediaItem,
  type CommunityMember,
  type CommunityNotification,
  type CommunityPost,
  type CommunityProfile,
  type CommunityTab,
  type Conversation,
  type DirectMessage,
  type DisappearingTimer,
  type FollowEdge,
  type FriendRequest,
  type Friendship,
  type NotificationKind,
  type NotificationPrefs,
  type PinnedResource,
  type PollData,
  type PostCategory,
  type PostChartMeta,
  type PostComment,
  type PostVisibility,
  type ProfileVisibility,
  type SavedPostItem,
  type SessionChecklistAck,
  type SessionChecklistItem,
  type SessionMessage,
  type SessionMsgKind,
  type TabShareMeta,
  type TradingSessionRoom,
  type VoiceSignalDoc,
} from '../types/community';

/** Recursively removes undefined values so Firestore writes never reject. */
function clean<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.filter((v) => v !== undefined).map((v) => clean(v)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (v !== undefined) out[k] = clean(v);
      }
      return out as T;
    }
  }
  return value;
}

export function getFriendPairId(a: string, b: string): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

export function getConversationId(a: string, b: string): string {
  return `dm_${getFriendPairId(a, b)}`;
}

export function validateUsernameFormat(raw: string): string | null {
  const trimmed = raw.trim().replace(/^@/, '');
  if (trimmed.length < 3) return 'Username must be at least 3 characters.';
  if (trimmed.length > 30) return 'Username must be 30 characters or fewer.';
  if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) return 'Use only letters, numbers, and underscores.';
  return null;
}

// ─── Notifications ──────────────────────────────────────────────────────────
export async function pushNotification(params: {
  toUid: string;
  fromUid: string;
  fromUsername: string;
  kind: NotificationKind;
  title: string;
  body: string;
  targetTab: CommunityTab;
  targetId?: string;
}): Promise<void> {
  if (!params.toUid || params.toUid === params.fromUid) return;
  try {
    const notifId = makeId('ntf');
    await setDoc(
      doc(db, 'users', params.toUid, 'communityNotifications', notifId),
      clean({
        toUid: params.toUid,
        fromUid: params.fromUid,
        fromUsername: params.fromUsername.slice(0, 40),
        kind: params.kind,
        title: params.title.slice(0, 140),
        body: params.body.slice(0, 400),
        targetTab: params.targetTab,
        targetId: params.targetId,
        read: false,
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    console.warn('Notification send skipped:', err);
  }
}

export function subscribeNotifications(
  uid: string,
  cb: (items: CommunityNotification[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'communityNotifications'),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ ...(d.data() as CommunityNotification), id: d.id })));
    },
    (err) => console.warn('Notifications listener error:', err)
  );
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'communityNotifications', notifId), { read: true });
}

export async function markAllNotificationsRead(uid: string, items: CommunityNotification[]): Promise<void> {
  const unread = items.filter((n) => !n.read).slice(0, 40);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  unread.forEach((n) => {
    batch.update(doc(db, 'users', uid, 'communityNotifications', n.id), { read: true });
  });
  await batch.commit();
}

export async function getNotificationPrefs(uid: string): Promise<NotificationPrefs> {
  const defaults: NotificationPrefs = {
    ownerId: uid,
    friendRequests: true,
    followers: true,
    likesAndComments: true,
    messages: true,
    sessions: true,
    communities: true,
  };
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'communityPrefs', 'notifications'));
    if (!snap.exists()) return defaults;
    return { ...defaults, ...(snap.data() as Partial<NotificationPrefs>) };
  } catch {
    return defaults;
  }
}

export async function saveNotificationPrefs(uid: string, prefs: NotificationPrefs): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'communityPrefs', 'notifications'), {
    ownerId: uid,
    friendRequests: Boolean(prefs.friendRequests),
    followers: Boolean(prefs.followers),
    likesAndComments: Boolean(prefs.likesAndComments),
    messages: Boolean(prefs.messages),
    sessions: Boolean(prefs.sessions),
    communities: Boolean(prefs.communities),
    updatedAt: serverTimestamp(),
  });
}

// ─── Profiles & Atomic Unique Usernames ─────────────────────────────────────
export async function checkUsernameAvailable(rawUsername: string, myUid: string): Promise<boolean> {
  const cleanName = rawUsername.trim().replace(/^@/, '');
  if (validateUsernameFormat(cleanName)) return false;
  const lower = cleanName.toLowerCase();
  const snap = await getDoc(doc(db, 'usernames', lower));
  if (!snap.exists()) return true;
  return snap.data().ownerId === myUid;
}

export async function saveCommunityProfileAtomic(params: {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
  avatarPreset?: string;
  favoriteInstruments: string[];
  tradingInterests: string[];
  tradingStyle: string;
  visibility: ProfileVisibility;
}): Promise<CommunityProfile> {
  const trimmedUsername = params.username.trim().replace(/^@/, '');
  const formatErr = validateUsernameFormat(trimmedUsername);
  if (formatErr) throw new Error(formatErr);
  const newLower = trimmedUsername.toLowerCase();

  const profileRef = doc(db, 'communityProfiles', params.uid);
  const newUsernameRef = doc(db, 'usernames', newLower);

  await runTransaction(db, async (tx) => {
    const existingProfileSnap = await tx.get(profileRef);
    const newReservationSnap = await tx.get(newUsernameRef);

    const oldLower = existingProfileSnap.exists()
      ? String(existingProfileSnap.data().usernameLower || '')
      : '';

    if (newReservationSnap.exists() && newReservationSnap.data().ownerId !== params.uid) {
      throw new Error(`@${trimmedUsername} is already taken. Please pick another username.`);
    }

    if (!newReservationSnap.exists()) {
      tx.set(newUsernameRef, {
        ownerId: params.uid,
        username: trimmedUsername,
        usernameLower: newLower,
        createdAt: serverTimestamp(),
      });
    }

    if (oldLower && oldLower !== newLower) {
      tx.delete(doc(db, 'usernames', oldLower));
    }

    const baseData = existingProfileSnap.exists()
      ? (existingProfileSnap.data() as CommunityProfile)
      : null;

    const payload = clean({
      ownerId: params.uid,
      username: trimmedUsername,
      usernameLower: newLower,
      displayName: (params.displayName.trim() || trimmedUsername).slice(0, 80),
      bio: params.bio.trim().slice(0, 500),
      avatarUrl: params.avatarUrl || undefined,
      avatarPreset: params.avatarPreset || 'emerald',
      favoriteInstruments: params.favoriteInstruments.slice(0, 20),
      tradingInterests: params.tradingInterests.slice(0, 20),
      tradingStyle: params.tradingStyle.slice(0, 60),
      visibility: params.visibility,
      followersCount: baseData?.followersCount ?? 0,
      followingCount: baseData?.followingCount ?? 0,
      friendsCount: baseData?.friendsCount ?? 0,
      postsCount: baseData?.postsCount ?? 0,
      lastActiveAt: serverTimestamp(),
      createdAt: baseData?.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.set(profileRef, payload);
  });

  const saved = await getDoc(profileRef);
  const savedProfile = saved.data() as CommunityProfile;

  // Keep owner-only live directory synced immediately so new/updated accounts appear right away
  try {
    const known = userDirectoryProfileCache.get(params.uid);
    userDirectoryProfileCache.set(params.uid, {
      hasCommunityProfile: true,
      username: savedProfile.username,
      communityVisibility: savedProfile.visibility,
      email: known?.email,
      displayName: savedProfile.displayName,
      photoURL: known?.photoURL,
    });
    if (known?.email !== undefined) {
      await setDoc(
        doc(db, 'userDirectory', params.uid),
        clean({
          uid: params.uid,
          displayName: (savedProfile.displayName || 'Trader').slice(0, 120),
          email: (known.email || '').slice(0, 200),
          photoURL: known.photoURL ? known.photoURL.slice(0, 500) : undefined,
          username: savedProfile.username.slice(0, 40),
          hasCommunityProfile: true,
          communityVisibility: savedProfile.visibility,
          lastView: 'community',
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      );
    }
  } catch {
    // Non-fatal if offline or missing email in cache
  }

  return savedProfile;
}

export interface UserDirectoryEntry {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  username?: string;
  hasCommunityProfile: boolean;
  communityVisibility?: ProfileVisibility;
  lastView?: string;
  lastSeenAt?: unknown;
  updatedAt?: unknown;
}

export interface UsernameReservation {
  ownerId: string;
  username: string;
  usernameLower: string;
  createdAt?: unknown;
}

const lastActivityTouchMs = new Map<string, number>();
const lastDirectoryBeatMs = new Map<string, number>();
const userDirectoryProfileCache = new Map<
  string,
  {
    hasCommunityProfile: boolean;
    username?: string;
    communityVisibility?: ProfileVisibility;
    email?: string;
    displayName?: string;
    photoURL?: string;
  }
>();

/**
 * Quietly updates owner-only live presence record in /userDirectory/{uid}.
 * Readable ONLY by the user themselves and verified macreygichiri08@gmail.com.
 */
export async function upsertUserDirectoryHeartbeat(params: {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string | null;
  lastView?: string;
  force?: boolean;
}): Promise<void> {
  if (!params.uid || !params.email) return;
  const now = Date.now();
  const prev = lastDirectoryBeatMs.get(params.uid) || 0;
  if (!params.force && now - prev < 2 * 60 * 1000) return;
  lastDirectoryBeatMs.set(params.uid, now);

  try {
    let cached = userDirectoryProfileCache.get(params.uid);
    if (!cached) {
      const profSnap = await getDoc(doc(db, 'communityProfiles', params.uid)).catch(() => null);
      if (profSnap?.exists()) {
        const pd = profSnap.data() as CommunityProfile;
        cached = {
          hasCommunityProfile: true,
          username: pd.username,
          communityVisibility: pd.visibility,
        };
      } else {
        cached = { hasCommunityProfile: false };
      }
    }
    cached = {
      ...cached,
      email: params.email,
      displayName: params.displayName || cached.displayName || 'Trader',
      photoURL: params.photoURL || cached.photoURL,
    };
    userDirectoryProfileCache.set(params.uid, cached);

    await setDoc(
      doc(db, 'userDirectory', params.uid),
      clean({
        uid: params.uid,
        displayName: (params.displayName || 'Trader').slice(0, 120),
        email: params.email.slice(0, 200),
        photoURL: params.photoURL ? params.photoURL.slice(0, 500) : undefined,
        username: cached.username ? cached.username.slice(0, 40) : undefined,
        hasCommunityProfile: cached.hasCommunityProfile,
        communityVisibility: cached.communityVisibility,
        lastView: params.lastView ? params.lastView.slice(0, 40) : undefined,
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
  } catch {
    // Non-fatal if offline or rules not yet active
  }
}

/** Quietly records Community activity at most once every 3 minutes per browser session. */
export async function touchCommunityActivity(uid: string): Promise<void> {
  if (!uid) return;
  const now = Date.now();
  const prev = lastActivityTouchMs.get(uid) || 0;
  if (now - prev < 3 * 60 * 1000) return;
  lastActivityTouchMs.set(uid, now);
  try {
    await updateDoc(doc(db, 'communityProfiles', uid), {
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if offline or profile not yet created
  }
}

export async function getCommunityProfile(uid: string): Promise<CommunityProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'communityProfiles', uid));
    return snap.exists() ? (snap.data() as CommunityProfile) : null;
  } catch {
    return null;
  }
}

export function subscribeMyProfile(
  uid: string,
  cb: (p: CommunityProfile | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'communityProfiles', uid),
    (snap) => cb(snap.exists() ? (snap.data() as CommunityProfile) : null),
    (err) => {
      console.warn('Profile listener error:', err);
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

/** Builds normalized handle variants so spaces, dots, dashes, and underscores all resolve. */
function buildUsernameCandidates(raw: string): string[] {
  const base = raw.trim().replace(/^@+/, '').toLowerCase();
  if (!base) return [];
  const underscored = base.replace(/[\s.\-]+/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
  const compact = base.replace(/[\s._\-]+/g, '');
  const unique = new Set<string>();
  for (const c of [base, underscored, compact]) {
    if (/^[a-z0-9_]{3,30}$/.test(c)) unique.add(c);
  }
  return Array.from(unique);
}

/** Exact case-insensitive (plus punctuation-normalized) username lookup via /usernames/{lower}. */
export async function findTraderByExactUsername(raw: string): Promise<CommunityProfile | null> {
  const candidates = buildUsernameCandidates(raw);
  if (candidates.length === 0) return null;

  for (const lower of candidates) {
    let resSnap;
    try {
      resSnap = await getDoc(doc(db, 'usernames', lower));
    } catch {
      continue;
    }
    if (!resSnap.exists()) continue;
    const resData = resSnap.data() as { ownerId?: string; username?: string };
    const ownerId = String(resData.ownerId || '');
    if (!ownerId) continue;
    const profile = await getCommunityProfile(ownerId);
    if (profile) return profile;
    // Account exists with a private profile — return minimal non-PII shell so user can send a friend request
    const displayHandle = String(resData.username || lower);
    return {
      ownerId,
      username: displayHandle,
      usernameLower: lower,
      displayName: displayHandle,
      bio: 'Private profile — send a friend request to connect.',
      favoriteInstruments: [],
      tradingInterests: [],
      tradingStyle: 'Private Trader',
      visibility: 'private',
      followersCount: 0,
      followingCount: 0,
      friendsCount: 0,
      postsCount: 0,
    };
  }
  return null;
}

export async function listPublicTraders(maxCount = 200): Promise<CommunityProfile[]> {
  const q = query(
    collection(db, 'communityProfiles'),
    where('visibility', '==', 'public'),
    limit(maxCount)
  );
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => d.data() as CommunityProfile);
  list.sort((a, b) => {
    const aMs = toMs(a.lastActiveAt || a.updatedAt || a.createdAt);
    const bMs = toMs(b.lastActiveAt || b.updatedAt || b.createdAt);
    return bMs - aMs;
  });
  return list;
}

/**
 * Loads the searchable trader pool:
 * - Developer (isAdmin=true): ALL community profiles (public + private)
 * - Regular users: ALL public community profiles
 */
export async function listSearchableTraders(options?: {
  isAdmin?: boolean;
  maxCount?: number;
}): Promise<CommunityProfile[]> {
  const maxCount = options?.maxCount ?? 250;
  if (options?.isAdmin) {
    return listAllCommunityProfilesForAdmin(maxCount);
  }
  return listPublicTraders(maxCount);
}

/**
 * Real-time subscription to searchable traders:
 * - Developer (isAdmin=true): ALL community profiles (public + private)
 * - Regular users: ALL public community profiles
 */
export function subscribeSearchableTraders(
  options: { isAdmin?: boolean; maxCount?: number },
  cb: (profiles: CommunityProfile[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const maxCount = options.maxCount ?? 250;
  const q = options.isAdmin
    ? query(collection(db, 'communityProfiles'), limit(maxCount))
    : query(
        collection(db, 'communityProfiles'),
        where('visibility', '==', 'public'),
        limit(maxCount)
      );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CommunityProfile);
      list.sort((a, b) => {
        const aMs = toMs(a.lastActiveAt || a.updatedAt || a.createdAt);
        const bMs = toMs(b.lastActiveAt || b.updatedAt || b.createdAt);
        return bMs - aMs;
      });
      cb(list);
    },
    (err) => {
      console.warn('Searchable traders listener error:', err);
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

/**
 * Developer/owner-only query returning ALL community profiles (both public and private).
 * Firestore security rules enforce isAdmin() strictly for verified macreygichiri08@gmail.com.
 */
export async function listAllCommunityProfilesForAdmin(maxCount = 250): Promise<CommunityProfile[]> {
  const q = query(collection(db, 'communityProfiles'), limit(maxCount));
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => d.data() as CommunityProfile);
  list.sort((a, b) => {
    const aMs = toMs(a.lastActiveAt || a.updatedAt || a.createdAt);
    const bMs = toMs(b.lastActiveAt || b.updatedAt || b.createdAt);
    return bMs - aMs;
  });
  return list;
}

/** Real-time developer-only listener for ALL community profiles (public + private). */
export function subscribeAllCommunityProfilesForAdmin(
  cb: (profiles: CommunityProfile[]) => void,
  onError?: (err: Error) => void,
  maxCount = 250
): Unsubscribe {
  const q = query(collection(db, 'communityProfiles'), limit(maxCount));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CommunityProfile);
      list.sort((a, b) => {
        const aMs = toMs(a.lastActiveAt || a.updatedAt || a.createdAt);
        const bMs = toMs(b.lastActiveAt || b.updatedAt || b.createdAt);
        return bMs - aMs;
      });
      cb(list);
    },
    (err) => {
      console.warn('Admin communityProfiles listener error:', err);
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

/** Real-time developer-only listener for ALL signed-in TradeMind accounts in /userDirectory. */
export function subscribeUserDirectoryForAdmin(
  cb: (entries: UserDirectoryEntry[]) => void,
  onError?: (err: Error) => void,
  maxCount = 250
): Unsubscribe {
  const q = query(collection(db, 'userDirectory'), limit(maxCount));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as UserDirectoryEntry);
      list.sort((a, b) => toMs(b.lastSeenAt || b.updatedAt) - toMs(a.lastSeenAt || a.updatedAt));
      cb(list);
    },
    (err) => {
      console.warn('Admin userDirectory listener error:', err);
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

/** Real-time developer-only listener for ALL reserved @usernames (catches orphaned/private handles). */
export function subscribeAllUsernamesForAdmin(
  cb: (entries: UsernameReservation[]) => void,
  onError?: (err: Error) => void,
  maxCount = 250
): Unsubscribe {
  const q = query(collection(db, 'usernames'), limit(maxCount));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as UsernameReservation)),
    (err) => {
      console.warn('Admin usernames listener error:', err);
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

/** Developer/owner-only helper to remove a community profile and release its @username reservation. */
export async function deleteCommunityProfileForAdmin(
  uid: string,
  usernameLower?: string
): Promise<void> {
  await deleteDoc(doc(db, 'communityProfiles', uid));
  if (usernameLower) {
    try {
      await deleteDoc(doc(db, 'usernames', usernameLower.toLowerCase()));
    } catch {
      // ignore if reservation already absent
    }
  }
}

/**
 * Typo-tolerant smart search across searchable traders plus normalized Firestore /usernames lookup.
 * - Automatically detects spelling errors and returns closest suggestions ("Did you mean @...?").
 * - Refreshes from Firestore if the cached pool is empty so new accounts show up reliably.
 * - When called by the developer (isAdmin=true), searches BOTH public and private profiles.
 */
export async function smartSearchTraders(
  rawQuery: string,
  publicPool: CommunityProfile[],
  myUid: string,
  options?: { isAdmin?: boolean; includeSelf?: boolean }
): Promise<SmartSearchOutcome<CommunityProfile>> {
  const qClean = rawQuery.trim().replace(/^@+/, '');
  const qLower = qClean.toLowerCase();
  if (!qLower) {
    return {
      directMatches: [],
      suggestions: [],
      all: [],
      didAutoCorrect: false,
      bestSuggestionLabel: null,
    };
  }

  let pool = publicPool;
  if (pool.length === 0) {
    pool = await listSearchableTraders({ isAdmin: options?.isAdmin, maxCount: 250 });
  }

  const candidateMap = new Map<string, CommunityProfile>();
  for (const t of pool) {
    if (!options?.includeSelf && t.ownerId === myUid) continue;
    candidateMap.set(t.ownerId, t);
  }

  // Exact + punctuation-normalized lookup hits /usernames/{lower} so private/unlisted accounts are found
  if (buildUsernameCandidates(qClean).length > 0) {
    const exact = await findTraderByExactUsername(qClean);
    if (exact && (options?.includeSelf || exact.ownerId !== myUid)) {
      candidateMap.set(exact.ownerId, exact);
    }
  }

  return smartFuzzySearch(
    qClean,
    Array.from(candidateMap.values()),
    (t) => [
      t.username,
      t.usernameLower,
      t.displayName,
      t.tradingStyle,
      ...(t.favoriteInstruments || []),
    ],
    8
  );
}

/** Searches cached traders with normalized Firestore lookup and typo-tolerant fallback. */
export async function searchTradersByUsername(
  rawQuery: string,
  publicPool: CommunityProfile[],
  myUid: string,
  options?: { isAdmin?: boolean; includeSelf?: boolean }
): Promise<CommunityProfile[]> {
  const res = await smartSearchTraders(rawQuery, publicPool, myUid, options);
  return res.all.map((entry) => entry.item);
}

// ─── Follows, Friend Requests, Friendships, Blocks & Reports ────────────────
export function subscribeFollowing(uid: string, cb: (edges: FollowEdge[]) => void): Unsubscribe {
  const q = query(collection(db, 'follows'), where('followerId', '==', uid), limit(200));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as FollowEdge), id: d.id }))),
    (err) => console.warn('Following listener error:', err)
  );
}

export async function followTrader(myProfile: CommunityProfile, target: CommunityProfile): Promise<void> {
  const edgeId = `${myProfile.ownerId}_${target.ownerId}`;
  const batch = writeBatch(db);
  batch.set(doc(db, 'follows', edgeId), {
    followerId: myProfile.ownerId,
    followeeId: target.ownerId,
    followerUsername: myProfile.username,
    followeeUsername: target.username,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'communityProfiles', myProfile.ownerId), {
    followingCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'communityProfiles', target.ownerId), {
    followersCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  await pushNotification({
    toUid: target.ownerId,
    fromUid: myProfile.ownerId,
    fromUsername: myProfile.username,
    kind: 'new_follower',
    title: `@${myProfile.username} followed you`,
    body: `${myProfile.displayName} is now following your public posts.`,
    targetTab: 'explore',
    targetId: myProfile.ownerId,
  });
}

export async function unfollowTrader(myUid: string, targetUid: string): Promise<void> {
  const edgeId = `${myUid}_${targetUid}`;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'follows', edgeId));
  batch.update(doc(db, 'communityProfiles', myUid), {
    followingCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'communityProfiles', targetUid), {
    followersCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export function subscribeFriendRequests(
  uid: string,
  cb: (incoming: FriendRequest[], outgoing: FriendRequest[]) => void
): Unsubscribe {
  let incoming: FriendRequest[] = [];
  let outgoing: FriendRequest[] = [];

  const qIn = query(
    collection(db, 'friendRequests'),
    where('toUid', '==', uid),
    where('status', '==', 'pending'),
    limit(50)
  );
  const qOut = query(
    collection(db, 'friendRequests'),
    where('fromUid', '==', uid),
    where('status', '==', 'pending'),
    limit(50)
  );

  const unsub1 = onSnapshot(
    qIn,
    (snap) => {
      incoming = snap.docs.map((d) => ({ ...(d.data() as FriendRequest), id: d.id }));
      cb(incoming, outgoing);
    },
    (err) => console.warn('Incoming requests error:', err)
  );
  const unsub2 = onSnapshot(
    qOut,
    (snap) => {
      outgoing = snap.docs.map((d) => ({ ...(d.data() as FriendRequest), id: d.id }));
      cb(incoming, outgoing);
    },
    (err) => console.warn('Outgoing requests error:', err)
  );

  return () => {
    unsub1();
    unsub2();
  };
}

export async function sendFriendRequest(
  myProfile: CommunityProfile,
  target: CommunityProfile,
  note?: string
): Promise<void> {
  const reqId = `fr_${myProfile.ownerId}_${target.ownerId}`;
  await setDoc(
    doc(db, 'friendRequests', reqId),
    clean({
      fromUid: myProfile.ownerId,
      fromUsername: myProfile.username,
      fromDisplayName: myProfile.displayName,
      toUid: target.ownerId,
      toUsername: target.username,
      toDisplayName: target.displayName,
      status: 'pending',
      note: note?.trim().slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  await pushNotification({
    toUid: target.ownerId,
    fromUid: myProfile.ownerId,
    fromUsername: myProfile.username,
    kind: 'friend_request',
    title: `Friend request from @${myProfile.username}`,
    body: note?.trim() || `${myProfile.displayName} wants to connect as friends.`,
    targetTab: 'friends',
    targetId: reqId,
  });
}

export async function acceptFriendRequest(req: FriendRequest, myProfile: CommunityProfile): Promise<void> {
  const [a, b] = [req.fromUid, req.toUid].sort();
  const pairId = `${a}_${b}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'friendRequests', req.id), {
    status: 'accepted',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'friendships', pairId), {
    memberIds: [a, b],
    memberUsernames: {
      [req.fromUid]: req.fromUsername,
      [req.toUid]: req.toUsername,
    },
    memberDisplayNames: {
      [req.fromUid]: req.fromDisplayName,
      [req.toUid]: req.toDisplayName,
    },
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'communityProfiles', req.fromUid), {
    friendsCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'communityProfiles', req.toUid), {
    friendsCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  await pushNotification({
    toUid: req.fromUid,
    fromUid: myProfile.ownerId,
    fromUsername: myProfile.username,
    kind: 'friend_accepted',
    title: `@${myProfile.username} accepted your friend request`,
    body: 'You can now message privately and collaborate in Trading Sessions.',
    targetTab: 'friends',
    targetId: pairId,
  });
}

export async function declineFriendRequest(reqId: string): Promise<void> {
  await updateDoc(doc(db, 'friendRequests', reqId), {
    status: 'declined',
    updatedAt: serverTimestamp(),
  });
}

export async function cancelFriendRequest(reqId: string): Promise<void> {
  await deleteDoc(doc(db, 'friendRequests', reqId));
}

export function subscribeFriendships(uid: string, cb: (friends: Friendship[]) => void): Unsubscribe {
  const q = query(collection(db, 'friendships'), where('memberIds', 'array-contains', uid), limit(150));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as Friendship), id: d.id }))),
    (err) => console.warn('Friendships listener error:', err)
  );
}

export async function removeFriend(pairId: string, myUid: string, friendUid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'friendships', pairId));
  batch.update(doc(db, 'communityProfiles', myUid), {
    friendsCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'communityProfiles', friendUid), {
    friendsCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export function subscribeBlockedUsers(uid: string, cb: (blocked: BlockEdge[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'users', uid, 'blocked'),
    (snap) => cb(snap.docs.map((d) => d.data() as BlockEdge)),
    (err) => console.warn('Blocked list error:', err)
  );
}

export async function blockUser(myUid: string, targetUid: string, targetUsername: string): Promise<void> {
  await setDoc(doc(db, 'users', myUid, 'blocked', targetUid), {
    blockedUid: targetUid,
    blockedUsername: targetUsername.slice(0, 40),
    createdAt: serverTimestamp(),
  });
  // Clean up friendship if present
  try {
    const pairId = getFriendPairId(myUid, targetUid);
    const snap = await getDoc(doc(db, 'friendships', pairId));
    if (snap.exists()) {
      await removeFriend(pairId, myUid, targetUid);
    }
  } catch {
    // ignore cleanup issues
  }
}

export async function unblockUser(myUid: string, targetUid: string): Promise<void> {
  await deleteDoc(doc(db, 'users', myUid, 'blocked', targetUid));
}

export async function submitContentReport(params: {
  reporterId: string;
  reporterUsername: string;
  targetType: 'post' | 'comment' | 'user' | 'message' | 'community' | 'session';
  targetId: string;
  reason: string;
  details?: string;
}): Promise<void> {
  const id = makeId('rpt');
  await setDoc(
    doc(db, 'contentReports', id),
    clean({
      reporterId: params.reporterId,
      reporterUsername: params.reporterUsername.slice(0, 40),
      targetType: params.targetType,
      targetId: params.targetId.slice(0, 128),
      reason: params.reason.slice(0, 160),
      details: params.details?.trim().slice(0, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
    })
  );
}

// ─── Posts, Comments, Likes & Saved Collections ─────────────────────────────
export function subscribePublicPosts(cb: (posts: CommunityPost[]) => void): Unsubscribe {
  // Single equality query avoids composite-index delays and listener leaks; sort bounded batch client-side.
  const q = query(
    collection(db, 'communityPosts'),
    where('visibility', '==', 'public'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as CommunityPost), id: d.id }));
      list.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
      cb(list);
    },
    (err) => console.warn('Public posts listener error:', err)
  );
}

export function subscribeCommunityPosts(
  communityId: string,
  cb: (posts: CommunityPost[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'communityPosts'),
    where('communityId', '==', communityId),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as CommunityPost), id: d.id }));
      list.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || toMs(b.createdAt) - toMs(a.createdAt));
      cb(list);
    },
    (err) => {
      console.warn('Community posts error:', err);
      onError?.(err);
    }
  );
}

export async function listPostsByAuthor(authorId: string): Promise<CommunityPost[]> {
  const q = query(collection(db, 'communityPosts'), where('authorId', '==', authorId), limit(40));
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => ({ ...(d.data() as CommunityPost), id: d.id }));
  list.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
  return list;
}

export async function createCommunityPost(params: {
  author: CommunityProfile;
  category: PostCategory;
  visibility: PostVisibility;
  title?: string;
  body: string;
  tags: string[];
  media: CommunityMediaItem[];
  videoUrl?: string;
  chartMeta?: PostChartMeta;
  communityId?: string;
  communityName?: string;
  sourceJournalTitle?: string;
  repostOf?: { id: string; authorUsername: string; snippet: string };
}): Promise<string> {
  const postId = makeId('post');
  const payload = clean({
    authorId: params.author.ownerId,
    authorUsername: params.author.username,
    authorDisplayName: params.author.displayName,
    authorAvatar: params.author.avatarUrl || undefined,
    authorAvatarPreset: params.author.avatarPreset || 'emerald',
    category: params.category,
    visibility: params.visibility,
    communityId: params.communityId,
    communityName: params.communityName,
    title: params.title?.trim().slice(0, 160) || undefined,
    body: params.body.trim().slice(0, 5000),
    tags: params.tags.map((t) => t.trim().replace(/^#/, '').slice(0, 32)).filter(Boolean).slice(0, 15),
    media: params.media.slice(0, 8),
    videoUrl: params.videoUrl?.trim().slice(0, 500) || undefined,
    chartMeta: params.chartMeta,
    repostOfId: params.repostOf?.id,
    repostOfAuthorUsername: params.repostOf?.authorUsername,
    repostOfSnippet: params.repostOf?.snippet.slice(0, 300),
    sourceJournalTitle: params.sourceJournalTitle?.slice(0, 160),
    likesCount: 0,
    commentsCount: 0,
    repostsCount: 0,
    pinned: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'communityPosts', postId), payload);
  await updateDoc(doc(db, 'communityProfiles', params.author.ownerId), {
    postsCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  return postId;
}

export async function deleteCommunityPost(postId: string, authorId: string): Promise<void> {
  await deleteDoc(doc(db, 'communityPosts', postId));
  try {
    await updateDoc(doc(db, 'communityProfiles', authorId), {
      postsCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore counter drift if moderator deletes someone else's post
  }
}

export async function togglePostPin(postId: string, pinned: boolean): Promise<void> {
  await updateDoc(doc(db, 'communityPosts', postId), {
    pinned,
    updatedAt: serverTimestamp(),
  });
}

export async function hasUserLikedPost(postId: string, uid: string): Promise<boolean> {
  const snap = await getDoc(doc(db, 'communityPosts', postId, 'likes', uid));
  return snap.exists();
}

export async function togglePostLike(
  post: CommunityPost,
  myProfile: CommunityProfile,
  currentlyLiked: boolean
): Promise<boolean> {
  const likeRef = doc(db, 'communityPosts', post.id, 'likes', myProfile.ownerId);
  const postRef = doc(db, 'communityPosts', post.id);
  const batch = writeBatch(db);
  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(postRef, {
      likesCount: Math.max(0, (post.likesCount || 0) - 1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return false;
  } else {
    batch.set(likeRef, { uid: myProfile.ownerId, createdAt: serverTimestamp() });
    batch.update(postRef, {
      likesCount: (post.likesCount || 0) + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await pushNotification({
      toUid: post.authorId,
      fromUid: myProfile.ownerId,
      fromUsername: myProfile.username,
      kind: 'post_like',
      title: `@${myProfile.username} liked your post`,
      body: (post.title || post.body).slice(0, 120),
      targetTab: 'feed',
      targetId: post.id,
    });
    return true;
  }
}

export async function repostCommunityPost(post: CommunityPost, myProfile: CommunityProfile, note?: string): Promise<void> {
  await createCommunityPost({
    author: myProfile,
    category: post.category,
    visibility: 'public',
    body: note?.trim() || `Sharing this thoughtful note from @${post.authorUsername}`,
    tags: post.tags.slice(0, 8),
    media: [],
    repostOf: {
      id: post.id,
      authorUsername: post.authorUsername,
      snippet: (post.title ? `${post.title}: ` : '') + post.body.slice(0, 220),
    },
  });
  await updateDoc(doc(db, 'communityPosts', post.id), {
    repostsCount: (post.repostsCount || 0) + 1,
    updatedAt: serverTimestamp(),
  });
  await pushNotification({
    toUid: post.authorId,
    fromUid: myProfile.ownerId,
    fromUsername: myProfile.username,
    kind: 'repost',
    title: `@${myProfile.username} reposted your note`,
    body: (post.title || post.body).slice(0, 120),
    targetTab: 'feed',
    targetId: post.id,
  });
}

export function subscribePostComments(
  postId: string,
  cb: (comments: PostComment[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'communityPosts', postId, 'comments'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as PostComment), id: d.id }))),
    (err) => console.warn('Comments listener error:', err)
  );
}

export async function addPostComment(
  post: CommunityPost,
  myProfile: CommunityProfile,
  body: string,
  replyTo?: { parentCommentId: string; username: string }
): Promise<void> {
  const commentId = makeId('cmt');
  await setDoc(
    doc(db, 'communityPosts', post.id, 'comments', commentId),
    clean({
      postId: post.id,
      authorId: myProfile.ownerId,
      authorUsername: myProfile.username,
      authorDisplayName: myProfile.displayName,
      authorAvatarPreset: myProfile.avatarPreset || 'emerald',
      body: body.trim().slice(0, 1500),
      parentCommentId: replyTo?.parentCommentId,
      replyToUsername: replyTo?.username,
      createdAt: serverTimestamp(),
    })
  );
  await updateDoc(doc(db, 'communityPosts', post.id), {
    commentsCount: (post.commentsCount || 0) + 1,
    updatedAt: serverTimestamp(),
  });
  await pushNotification({
    toUid: post.authorId,
    fromUid: myProfile.ownerId,
    fromUsername: myProfile.username,
    kind: replyTo ? 'comment_reply' : 'post_comment',
    title: `@${myProfile.username} commented on your post`,
    body: body.trim().slice(0, 160),
    targetTab: 'feed',
    targetId: post.id,
  });
}

export function subscribeSavedPosts(uid: string, cb: (saved: SavedPostItem[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'users', uid, 'savedPosts'),
    (snap) => cb(snap.docs.map((d) => d.data() as SavedPostItem)),
    (err) => console.warn('Saved posts error:', err)
  );
}

export async function savePostToCollection(
  uid: string,
  postId: string,
  collectionName = 'Bookmarks'
): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'savedPosts', postId), {
    postId,
    collectionName: collectionName.trim().slice(0, 60) || 'Bookmarks',
    savedAt: serverTimestamp(),
  });
}

export async function unsavePost(uid: string, postId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'savedPosts', postId));
}

// ─── Direct & Group Messaging (WhatsApp-grade) ──────────────────────────────
export function subscribeConversations(uid: string, cb: (items: Conversation[]) => void): Unsubscribe {
  const q = query(collection(db, 'conversations'), where('participantIds', 'array-contains', uid), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as Conversation), id: d.id }));
      list.sort((a, b) => {
        const aPin = Boolean(a.pinnedBy?.[uid]);
        const bPin = Boolean(b.pinnedBy?.[uid]);
        if (aPin !== bPin) return aPin ? -1 : 1;
        return toMs(b.lastMessageAt || b.updatedAt) - toMs(a.lastMessageAt || a.updatedAt);
      });
      cb(list);
    },
    (err) => console.warn('Conversations error:', err)
  );
}

export async function openOrCreateConversation(
  myProfile: CommunityProfile,
  friendUid: string,
  friendUsername: string,
  friendDisplayName: string
): Promise<string> {
  const convId = getConversationId(myProfile.ownerId, friendUid);
  const convRef = doc(db, 'conversations', convId);
  const snap = await getDoc(convRef);
  if (!snap.exists()) {
    const [a, b] = [myProfile.ownerId, friendUid].sort();
    await setDoc(convRef, {
      kind: 'dm',
      participantIds: [a, b],
      participantUsernames: {
        [myProfile.ownerId]: myProfile.username,
        [friendUid]: friendUsername,
      },
      participantDisplayNames: {
        [myProfile.ownerId]: myProfile.displayName,
        [friendUid]: friendDisplayName,
      },
      lastMessageText: '',
      lastMessageSenderId: myProfile.ownerId,
      readBy: { [myProfile.ownerId]: new Date().toISOString() },
      disappearingTimer: 'off',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  return convId;
}

export async function createGroupConversation(params: {
  creator: CommunityProfile;
  name: string;
  description?: string;
  avatarPreset?: string;
  members: Array<{ uid: string; username: string; displayName: string }>;
}): Promise<string> {
  const cleanName = params.name.trim().slice(0, 80);
  if (cleanName.length < 2) throw new Error('Group name must be at least 2 characters.');

  const convId = makeId('grp');
  const participantUsernames: Record<string, string> = {
    [params.creator.ownerId]: params.creator.username,
  };
  const participantDisplayNames: Record<string, string> = {
    [params.creator.ownerId]: params.creator.displayName,
  };
  const ids = new Set<string>([params.creator.ownerId]);
  for (const m of params.members) {
    if (!m.uid || ids.size >= 50) continue;
    ids.add(m.uid);
    participantUsernames[m.uid] = m.username.slice(0, 40);
    participantDisplayNames[m.uid] = (m.displayName || m.username).slice(0, 80);
  }
  const participantIds = Array.from(ids);

  await setDoc(
    doc(db, 'conversations', convId),
    clean({
      kind: 'group',
      groupName: cleanName,
      groupDescription: (params.description || '').trim().slice(0, 400),
      groupAvatarPreset: params.avatarPreset || 'emerald',
      adminIds: [params.creator.ownerId],
      createdBy: params.creator.ownerId,
      participantIds,
      participantUsernames,
      participantDisplayNames,
      lastMessageText: `${params.creator.displayName} created the group`,
      lastMessageSenderId: params.creator.ownerId,
      lastMessageAt: serverTimestamp(),
      readBy: { [params.creator.ownerId]: new Date().toISOString() },
      disappearingTimer: 'off',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // Welcome message in stream
  await setDoc(doc(db, 'conversations', convId, 'messages', makeId('msg')), {
    conversationId: convId,
    senderId: params.creator.ownerId,
    senderUsername: params.creator.username,
    text: `Welcome to ${cleanName}! Share charts, setups, polls, or dock a tab side-by-side.`,
    reactions: {},
    pinned: false,
    createdAt: serverTimestamp(),
  });

  // Notify added members
  await Promise.all(
    participantIds
      .filter((id) => id !== params.creator.ownerId)
      .slice(0, 20)
      .map((toUid) =>
        pushNotification({
          toUid,
          fromUid: params.creator.ownerId,
          fromUsername: params.creator.username,
          kind: 'new_message',
          title: `Added to group "${cleanName}"`,
          body: `@${params.creator.username} added you to a group chat.`,
          targetTab: 'messages',
          targetId: convId,
        })
      )
  );

  return convId;
}

export async function updateGroupConversationInfo(
  convId: string,
  patch: { groupName?: string; groupDescription?: string; groupAvatarPreset?: string; disappearingTimer?: DisappearingTimer }
): Promise<void> {
  await updateDoc(
    doc(db, 'conversations', convId),
    clean({
      groupName: patch.groupName !== undefined ? patch.groupName.trim().slice(0, 80) : undefined,
      groupDescription: patch.groupDescription !== undefined ? patch.groupDescription.trim().slice(0, 400) : undefined,
      groupAvatarPreset: patch.groupAvatarPreset,
      disappearingTimer: patch.disappearingTimer,
      updatedAt: serverTimestamp(),
    })
  );
}

export async function addGroupMembers(
  conv: Conversation,
  newMembers: Array<{ uid: string; username: string; displayName: string }>
): Promise<void> {
  const nextIds = [...conv.participantIds];
  const nextUsernames = { ...conv.participantUsernames };
  const nextDisplayNames = { ...conv.participantDisplayNames };
  for (const m of newMembers) {
    if (!m.uid || nextIds.includes(m.uid) || nextIds.length >= 50) continue;
    nextIds.push(m.uid);
    nextUsernames[m.uid] = m.username.slice(0, 40);
    nextDisplayNames[m.uid] = (m.displayName || m.username).slice(0, 80);
  }
  await updateDoc(doc(db, 'conversations', conv.id), {
    participantIds: nextIds,
    participantUsernames: nextUsernames,
    participantDisplayNames: nextDisplayNames,
    updatedAt: serverTimestamp(),
  });
}

export async function removeGroupMember(conv: Conversation, targetUid: string): Promise<void> {
  const nextIds = conv.participantIds.filter((id) => id !== targetUid);
  const nextAdmins = (conv.adminIds || []).filter((id) => id !== targetUid);
  const nextUsernames = { ...conv.participantUsernames };
  const nextDisplayNames = { ...conv.participantDisplayNames };
  delete nextUsernames[targetUid];
  delete nextDisplayNames[targetUid];
  await updateDoc(doc(db, 'conversations', conv.id), {
    participantIds: nextIds,
    adminIds: nextAdmins,
    participantUsernames: nextUsernames,
    participantDisplayNames: nextDisplayNames,
    updatedAt: serverTimestamp(),
  });
}

export async function toggleGroupAdmin(
  conv: Conversation,
  targetUid: string,
  makeAdmin: boolean
): Promise<void> {
  const current = new Set(conv.adminIds || []);
  if (makeAdmin) current.add(targetUid);
  else current.delete(targetUid);
  await updateDoc(doc(db, 'conversations', conv.id), {
    adminIds: Array.from(current),
    updatedAt: serverTimestamp(),
  });
}

export async function toggleConversationFlag(
  convId: string,
  uid: string,
  field: 'mutedBy' | 'archivedBy' | 'pinnedBy',
  value: boolean
): Promise<void> {
  await updateDoc(doc(db, 'conversations', convId), {
    [`${field}.${uid}`]: value,
    updatedAt: serverTimestamp(),
  });
}

export async function setTypingStatus(convId: string, uid: string, isTyping: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', convId), {
      [`typingBy.${uid}`]: isTyping ? Date.now() : 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function setConversationDisappearingTimer(
  convId: string,
  timer: DisappearingTimer
): Promise<void> {
  await updateDoc(doc(db, 'conversations', convId), {
    disappearingTimer: timer,
    updatedAt: serverTimestamp(),
  });
}

export async function setConversationSharedTab(
  convId: string,
  tab: TabShareMeta | null
): Promise<void> {
  await updateDoc(doc(db, 'conversations', convId), {
    activeSharedTab: tab
      ? clean({
          tabId: tab.tabId,
          label: tab.label.slice(0, 60),
          scope: tab.scope,
          note: tab.note?.slice(0, 140),
          sharedByUid: tab.sharedByUid,
          sharedByUsername: tab.sharedByUsername?.slice(0, 40),
          updatedAt: new Date().toISOString(),
        })
      : {},
    updatedAt: serverTimestamp(),
  });
}

export function subscribeDirectMessages(
  convId: string,
  cb: (msgs: DirectMessage[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations', convId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as DirectMessage), id: d.id }))),
    (err) => console.warn('Messages listener error:', err)
  );
}

function computeExpiresAt(timer?: DisappearingTimer): string | undefined {
  if (!timer || timer === 'off') return undefined;
  const ms =
    timer === '24h'
      ? 24 * 3600 * 1000
      : timer === '7d'
      ? 7 * 24 * 3600 * 1000
      : 90 * 24 * 3600 * 1000;
  return new Date(Date.now() + ms).toISOString();
}

export async function sendDirectMessage(params: {
  convId: string;
  sender: CommunityProfile;
  recipientUid?: string;
  recipientUids?: string[];
  text: string;
  media?: CommunityMediaItem[];
  chartShare?: PostChartMeta;
  poll?: PollData;
  tabShare?: TabShareMeta;
  replyTo?: { id: string; text: string; sender: string };
  forwarded?: boolean;
  forwardedFrom?: string;
  disappearingTimer?: DisappearingTimer;
}): Promise<void> {
  const msgId = makeId('msg');
  const trimmed = params.text.trim().slice(0, 3000);
  const firstMedia = params.media?.[0];
  const preview =
    trimmed ||
    (params.poll ? `Poll: ${params.poll.question}` : '') ||
    (params.tabShare ? `Shared tab: ${params.tabShare.label}` : '') ||
    (firstMedia
      ? firstMedia.kind === 'audio'
        ? 'Voice note'
        : firstMedia.kind === 'file'
        ? `File: ${firstMedia.name}`
        : 'Photo'
      : '') ||
    (params.chartShare?.instrument ? `Chart: ${params.chartShare.instrument}` : 'Message');

  await setDoc(
    doc(db, 'conversations', params.convId, 'messages', msgId),
    clean({
      conversationId: params.convId,
      senderId: params.sender.ownerId,
      senderUsername: params.sender.username,
      text: trimmed,
      media: params.media?.length ? params.media : undefined,
      chartShare: params.chartShare,
      poll: params.poll,
      tabShare: params.tabShare,
      replyToId: params.replyTo?.id,
      replyToText: params.replyTo?.text.slice(0, 300),
      replyToSender: params.replyTo?.sender.slice(0, 40),
      reactions: {},
      pinned: false,
      forwarded: params.forwarded || undefined,
      forwardedFrom: params.forwardedFrom?.slice(0, 60) || undefined,
      expiresAt: computeExpiresAt(params.disappearingTimer),
      createdAt: serverTimestamp(),
    })
  );

  await updateDoc(doc(db, 'conversations', params.convId), {
    lastMessageText: preview.slice(0, 400),
    lastMessageSenderId: params.sender.ownerId,
    lastMessageAt: serverTimestamp(),
    [`readBy.${params.sender.ownerId}`]: new Date().toISOString(),
    [`typingBy.${params.sender.ownerId}`]: 0,
    updatedAt: serverTimestamp(),
  });

  const targets =
    params.recipientUids && params.recipientUids.length > 0
      ? params.recipientUids.filter((id) => id && id !== params.sender.ownerId).slice(0, 15)
      : params.recipientUid && params.recipientUid !== params.sender.ownerId
      ? [params.recipientUid]
      : [];

  await Promise.all(
    targets.map((toUid) =>
      pushNotification({
        toUid,
        fromUid: params.sender.ownerId,
        fromUsername: params.sender.username,
        kind: 'new_message',
        title: `Message from @${params.sender.username}`,
        body: preview.slice(0, 140),
        targetTab: 'messages',
        targetId: params.convId,
      })
    )
  );
}

export async function markConversationRead(convId: string, uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', convId), {
      [`readBy.${uid}`]: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function toggleMessageReaction(
  convId: string,
  msg: DirectMessage,
  uid: string,
  emoji: string
): Promise<void> {
  const next = { ...(msg.reactions || {}) };
  if (next[uid] === emoji) {
    delete next[uid];
  } else {
    next[uid] = emoji;
  }
  await updateDoc(doc(db, 'conversations', convId, 'messages', msg.id), { reactions: next });
}

export async function toggleStarDirectMessage(
  convId: string,
  msg: DirectMessage,
  uid: string
): Promise<void> {
  const next = { ...(msg.starredBy || {}) };
  if (next[uid]) delete next[uid];
  else next[uid] = true;
  await updateDoc(doc(db, 'conversations', convId, 'messages', msg.id), { starredBy: next });
}

export async function editDirectMessage(
  convId: string,
  msgId: string,
  newText: string
): Promise<void> {
  await updateDoc(doc(db, 'conversations', convId, 'messages', msgId), {
    text: newText.trim().slice(0, 3000),
    editedAt: new Date().toISOString(),
  });
}

export async function softDeleteDirectMessage(convId: string, msgId: string): Promise<void> {
  await updateDoc(doc(db, 'conversations', convId, 'messages', msgId), {
    text: '',
    deleted: true,
    editedAt: new Date().toISOString(),
  });
}

export async function voteOnPoll(
  convId: string,
  msg: DirectMessage,
  uid: string,
  optionId: string
): Promise<void> {
  if (!msg.poll || msg.poll.closed) return;
  const nextOptions = msg.poll.options.map((opt) => {
    const has = opt.votes.includes(uid);
    if (msg.poll?.multiSelect) {
      if (opt.id !== optionId) return opt;
      return { ...opt, votes: has ? opt.votes.filter((v) => v !== uid) : [...opt.votes, uid] };
    }
    if (opt.id === optionId) {
      return { ...opt, votes: has ? opt.votes.filter((v) => v !== uid) : [...opt.votes, uid] };
    }
    return { ...opt, votes: opt.votes.filter((v) => v !== uid) };
  });
  await updateDoc(doc(db, 'conversations', convId, 'messages', msg.id), {
    poll: { ...msg.poll, options: nextOptions },
  });
}

export async function forwardDirectMessage(
  targetConv: Conversation,
  sender: CommunityProfile,
  original: DirectMessage
): Promise<void> {
  await sendDirectMessage({
    convId: targetConv.id,
    sender,
    recipientUids: targetConv.participantIds,
    text: original.text,
    media: original.media,
    chartShare: original.chartShare,
    tabShare: original.tabShare,
    forwarded: true,
    forwardedFrom: original.senderUsername,
    disappearingTimer: targetConv.disappearingTimer,
  });
}

export async function togglePinDirectMessage(convId: string, msg: DirectMessage): Promise<void> {
  const nextPin = !msg.pinned;
  await updateDoc(doc(db, 'conversations', convId, 'messages', msg.id), { pinned: nextPin });
  await updateDoc(doc(db, 'conversations', convId), {
    pinnedMessageId: nextPin ? msg.id : '',
    pinnedMessageText: nextPin
      ? (msg.text || (msg.poll ? `Poll: ${msg.poll.question}` : 'Attachment')).slice(0, 400)
      : '',
    updatedAt: serverTimestamp(),
  });
}

export async function deleteDirectMessage(convId: string, msgId: string): Promise<void> {
  await deleteDoc(doc(db, 'conversations', convId, 'messages', msgId));
}

// ─── Collaborative Trading Sessions ─────────────────────────────────────────
export function subscribeTradingSessions(
  uid: string,
  cb: (rooms: TradingSessionRoom[]) => void
): Unsubscribe {
  let joined: TradingSessionRoom[] = [];
  let invited: TradingSessionRoom[] = [];

  const merge = () => {
    const map = new Map<string, TradingSessionRoom>();
    [...joined, ...invited].forEach((r) => map.set(r.id, r));
    const list = Array.from(map.values());
    list.sort((a, b) => toMs(b.updatedAt) - toMs(a.updatedAt));
    cb(list);
  };

  const q1 = query(
    collection(db, 'tradingSessions'),
    where('participantIds', 'array-contains', uid),
    limit(40)
  );
  const q2 = query(
    collection(db, 'tradingSessions'),
    where('invitedIds', 'array-contains', uid),
    limit(30)
  );

  const u1 = onSnapshot(
    q1,
    (snap) => {
      joined = snap.docs.map((d) => ({ ...(d.data() as TradingSessionRoom), id: d.id }));
      merge();
    },
    (err) => console.warn('Sessions joined error:', err)
  );
  const u2 = onSnapshot(
    q2,
    (snap) => {
      invited = snap.docs.map((d) => ({ ...(d.data() as TradingSessionRoom), id: d.id }));
      merge();
    },
    (err) => console.warn('Sessions invited error:', err)
  );

  return () => {
    u1();
    u2();
  };
}

export async function createTradingSession(params: {
  host: CommunityProfile;
  title: string;
  description: string;
  instrument: string;
  marketSession: TradingSessionRoom['marketSession'];
  inviteFriendIds: string[];
}): Promise<string> {
  const sessionId = makeId('tsess');
  await setDoc(doc(db, 'tradingSessions', sessionId), {
    title: params.title.trim().slice(0, 120),
    description: params.description.trim().slice(0, 800),
    instrument: params.instrument.trim().slice(0, 40) || 'Multi-pair',
    marketSession: params.marketSession,
    hostId: params.host.ownerId,
    hostUsername: params.host.username,
    participantIds: [params.host.ownerId],
    invitedIds: Array.from(new Set(params.inviteFriendIds)).slice(0, 25),
    roles: { [params.host.ownerId]: 'host' },
    participantNames: { [params.host.ownerId]: params.host.displayName },
    participantUsernames: { [params.host.ownerId]: params.host.username },
    status: 'active',
    marketBias: '',
    areasOfInterest: '',
    entryConditions: '',
    invalidationConditions: '',
    observations: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Seed default shared trading checklist items
  const batch = writeBatch(db);
  DEFAULT_SESSION_CHECKLIST.forEach((item, idx) => {
    const itemId = makeId('chk');
    batch.set(doc(db, 'tradingSessions', sessionId, 'checklist', itemId), {
      sessionId,
      label: item.label,
      category: item.category,
      createdBy: params.host.ownerId,
      createdByUsername: params.host.username,
      order: idx,
      createdAt: serverTimestamp(),
    });
  });
  await batch.commit();

  // Notify invited friends
  await Promise.all(
    params.inviteFriendIds.map(async (toUid) => {
      await setDoc(doc(db, 'tradingSessions', sessionId, 'invites', toUid), {
        sessionId,
        sessionTitle: params.title.trim().slice(0, 120),
        fromUid: params.host.ownerId,
        fromUsername: params.host.username,
        toUid,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await pushNotification({
        toUid,
        fromUid: params.host.ownerId,
        fromUsername: params.host.username,
        kind: 'session_invite',
        title: `Session invite from @${params.host.username}`,
        body: `Join "${params.title.trim()}" (${params.instrument || params.marketSession}).`,
        targetTab: 'sessions',
        targetId: sessionId,
      });
    })
  );

  return sessionId;
}

export async function acceptSessionInvite(room: TradingSessionRoom, myProfile: CommunityProfile): Promise<void> {
  const nextParticipants = Array.from(new Set([...room.participantIds, myProfile.ownerId]));
  const nextInvited = room.invitedIds.filter((id) => id !== myProfile.ownerId);
  await updateDoc(doc(db, 'tradingSessions', room.id), {
    participantIds: nextParticipants,
    invitedIds: nextInvited,
    [`roles.${myProfile.ownerId}`]: 'participant',
    [`participantNames.${myProfile.ownerId}`]: myProfile.displayName,
    [`participantUsernames.${myProfile.ownerId}`]: myProfile.username,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'tradingSessions', room.id, 'invites', myProfile.ownerId), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore if invite doc absent
  }
}

export async function declineSessionInvite(room: TradingSessionRoom, myUid: string): Promise<void> {
  await updateDoc(doc(db, 'tradingSessions', room.id), {
    invitedIds: room.invitedIds.filter((id) => id !== myUid),
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'tradingSessions', room.id, 'invites', myUid), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore
  }
}

export async function updateSessionBoard(
  sessionId: string,
  patch: Partial<Pick<TradingSessionRoom, 'marketBias' | 'areasOfInterest' | 'entryConditions' | 'invalidationConditions' | 'observations' | 'status'>>
): Promise<void> {
  await updateDoc(
    doc(db, 'tradingSessions', sessionId),
    clean({
      ...patch,
      updatedAt: serverTimestamp(),
    })
  );
}

export function subscribeSessionMessages(
  sessionId: string,
  cb: (msgs: SessionMessage[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'tradingSessions', sessionId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as SessionMessage), id: d.id }))),
    (err) => console.warn('Session messages error:', err)
  );
}

export async function sendSessionMessage(params: {
  sessionId: string;
  author: CommunityProfile;
  kind: SessionMsgKind;
  text: string;
  media?: CommunityMediaItem[];
}): Promise<void> {
  const msgId = makeId('smsg');
  await setDoc(
    doc(db, 'tradingSessions', params.sessionId, 'messages', msgId),
    clean({
      sessionId: params.sessionId,
      authorId: params.author.ownerId,
      authorUsername: params.author.username,
      authorDisplayName: params.author.displayName,
      kind: params.kind,
      text: params.text.trim().slice(0, 3000),
      media: params.media?.length ? params.media : undefined,
      createdAt: serverTimestamp(),
    })
  );
}

export function subscribeSessionChecklist(
  sessionId: string,
  cb: (items: SessionChecklistItem[], acks: SessionChecklistAck[]) => void
): Unsubscribe {
  let items: SessionChecklistItem[] = [];
  let acks: SessionChecklistAck[] = [];

  const u1 = onSnapshot(
    query(collection(db, 'tradingSessions', sessionId, 'checklist'), orderBy('order', 'asc'), limit(60)),
    (snap) => {
      items = snap.docs.map((d) => ({ ...(d.data() as SessionChecklistItem), id: d.id }));
      cb(items, acks);
    }
  );
  const u2 = onSnapshot(collection(db, 'tradingSessions', sessionId, 'acks'), (snap) => {
    acks = snap.docs.map((d) => d.data() as SessionChecklistAck);
    cb(items, acks);
  });

  return () => {
    u1();
    u2();
  };
}

export async function addSessionChecklistItem(
  sessionId: string,
  author: CommunityProfile,
  label: string,
  category: SessionChecklistItem['category'],
  order: number
): Promise<void> {
  const itemId = makeId('chk');
  await setDoc(doc(db, 'tradingSessions', sessionId, 'checklist', itemId), {
    sessionId,
    label: label.trim().slice(0, 240),
    category,
    createdBy: author.ownerId,
    createdByUsername: author.username,
    order,
    createdAt: serverTimestamp(),
  });
}

export async function toggleChecklistAck(
  sessionId: string,
  profile: CommunityProfile,
  currentAck: SessionChecklistAck | undefined,
  itemId: string
): Promise<void> {
  const nextStates = { ...(currentAck?.itemStates || {}) };
  nextStates[itemId] = !nextStates[itemId];
  await setDoc(doc(db, 'tradingSessions', sessionId, 'acks', profile.ownerId), {
    uid: profile.ownerId,
    username: profile.username,
    displayName: profile.displayName,
    itemStates: nextStates,
    updatedAt: serverTimestamp(),
  });
}

export async function sendVoiceSignal(
  sessionId: string,
  from: CommunityProfile,
  toUid: string,
  kind: VoiceSignalDoc['kind'],
  payload: unknown
): Promise<void> {
  const id = makeId('sig');
  await setDoc(doc(db, 'tradingSessions', sessionId, 'signals', id), {
    fromUid: from.ownerId,
    fromUsername: from.username,
    toUid,
    kind,
    payload: JSON.stringify(payload ?? {}).slice(0, 19000),
    createdAt: serverTimestamp(),
  });
}

export function subscribeVoiceSignals(
  sessionId: string,
  cb: (signals: VoiceSignalDoc[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'tradingSessions', sessionId, 'signals'),
    orderBy('createdAt', 'asc'),
    limit(120)
  );
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ ...(d.data() as VoiceSignalDoc), id: d.id })));
  });
}

// ─── Communities (Interest Groups) ──────────────────────────────────────────
export function subscribeCommunities(uid: string, cb: (groups: CommunityGroup[]) => void): Unsubscribe {
  const q = query(collection(db, 'communities'), where('visibility', '==', 'public'), limit(60));
  const qPriv = query(collection(db, 'communities'), where('memberIds', 'array-contains', uid), limit(30));

  let pub: CommunityGroup[] = [];
  let priv: CommunityGroup[] = [];
  const merge = () => {
    const map = new Map<string, CommunityGroup>();
    [...pub, ...priv].forEach((g) => map.set(g.id, g));
    const list = Array.from(map.values());
    list.sort((a, b) => (b.memberCount || 0) - (a.memberCount || 0));
    cb(list);
  };

  const u1 = onSnapshot(
    q,
    (snap) => {
      pub = snap.docs.map((d) => ({ ...(d.data() as CommunityGroup), id: d.id }));
      merge();
    },
    (err) => console.warn('Public communities listener error:', err)
  );
  const u2 = onSnapshot(
    qPriv,
    (snap) => {
      priv = snap.docs.map((d) => ({ ...(d.data() as CommunityGroup), id: d.id }));
      merge();
    },
    (err) => console.warn('Private communities listener error:', err)
  );

  return () => {
    u1();
    u2();
  };
}

export async function createCommunityGroup(params: {
  owner: CommunityProfile;
  name: string;
  description: string;
  topic: string;
  visibility: 'public' | 'private';
  accentColor: string;
  slug?: string;
}): Promise<string> {
  const trimmedName = params.name.trim().slice(0, 80);
  if (trimmedName.length < 2) {
    throw new Error('Community name must be at least 2 characters.');
  }
  const slug = (params.slug || trimmedName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || makeId('grp');
  const communityId = params.slug ? `comm_${slug.replace(/-/g, '_')}` : makeId('comm');

  await setDoc(doc(db, 'communities', communityId), {
    name: trimmedName,
    slug: slug.length >= 2 ? slug : `grp-${slug}`,
    description: params.description.trim().slice(0, 600),
    topic: params.topic.trim().slice(0, 60) || 'Trading',
    visibility: params.visibility,
    ownerId: params.owner.ownerId,
    ownerUsername: params.owner.username,
    memberCount: 1,
    memberIds: [params.owner.ownerId],
    pinnedResources: [],
    rulesText: 'Focus on disciplined process, respectful feedback, and educational insight. No spam or signal selling.',
    accentColor: params.accentColor || '#089981',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const memberRef = doc(db, 'communities', communityId, 'members', params.owner.ownerId);
  try {
    await setDoc(memberRef, {
      uid: params.owner.ownerId,
      username: params.owner.username,
      displayName: params.owner.displayName,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
  } catch (err) {
    const existingMember = await getDoc(memberRef).catch(() => null);
    if (!existingMember?.exists()) throw err;
  }
  return communityId;
}

export async function ensureTopicCommunity(
  owner: CommunityProfile,
  slug: string
): Promise<string | null> {
  const def = DEFAULT_COMMUNITIES_CATALOG.find((c) => c.slug === slug);
  if (!def) return null;
  const communityId = `comm_${slug.replace(/-/g, '_')}`;
  const commRef = doc(db, 'communities', communityId);

  let snap = null;
  try {
    snap = await getDoc(commRef);
  } catch {
    snap = null;
  }

  if (snap?.exists()) {
    const data = snap.data() as CommunityGroup;
    if (data.visibility === 'public' && !(data.memberIds || []).includes(owner.ownerId)) {
      await joinCommunity({ ...data, id: communityId }, owner);
    }
    return communityId;
  }

  try {
    return await createCommunityGroup({
      owner,
      name: def.name,
      description: def.description,
      topic: def.topic,
      visibility: 'public',
      accentColor: def.accentColor,
      slug: def.slug,
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'permission-denied' || code === 'already-exists') {
      const retrySnap = await getDoc(commRef).catch(() => null);
      if (retrySnap?.exists()) {
        const data = retrySnap.data() as CommunityGroup;
        if (data.visibility === 'public' && !(data.memberIds || []).includes(owner.ownerId)) {
          await joinCommunity({ ...data, id: communityId }, owner);
        }
        return communityId;
      }
    }
    throw err;
  }
}

export async function joinCommunity(group: CommunityGroup, profile: CommunityProfile): Promise<void> {
  const commRef = doc(db, 'communities', group.id);
  const commSnap = await getDoc(commRef);
  if (!commSnap.exists()) {
    throw new Error('This community no longer exists.');
  }
  const commData = commSnap.data() as CommunityGroup;
  if (commData.visibility === 'private' && commData.ownerId !== profile.ownerId) {
    throw new Error('This is a private community. Only the host can add members.');
  }

  const memberRef = doc(db, 'communities', group.id, 'members', profile.ownerId);
  let memberExists = false;
  try {
    const memberSnap = await getDoc(memberRef);
    memberExists = memberSnap.exists();
  } catch {
    memberExists = false;
  }

  if (!memberExists) {
    try {
      await setDoc(memberRef, {
        uid: profile.ownerId,
        username: profile.username,
        displayName: profile.displayName,
        role: commData.ownerId === profile.ownerId ? 'owner' : 'member',
        joinedAt: serverTimestamp(),
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'permission-denied' || code === 'already-exists') {
        const checkSnap = await getDoc(memberRef).catch(() => null);
        if (!checkSnap?.exists()) throw err;
      } else {
        throw err;
      }
    }
  }

  const currentIds: string[] = Array.isArray(commData.memberIds) ? commData.memberIds : [];
  const currentCount = typeof commData.memberCount === 'number' ? commData.memberCount : currentIds.length;
  const alreadyIn = currentIds.includes(profile.ownerId);
  if (alreadyIn && currentCount >= currentIds.length) {
    return;
  }
  if (!alreadyIn && currentIds.length >= 200) {
    throw new Error('This community has reached its current member limit (200).');
  }

  await updateDoc(commRef, {
    ...(alreadyIn ? {} : { memberIds: arrayUnion(profile.ownerId) }),
    memberCount: alreadyIn
      ? Math.max(currentIds.length, currentCount)
      : Math.max(currentIds.length + 1, currentCount + 1),
    updatedAt: serverTimestamp(),
  });
}

export async function leaveCommunity(group: CommunityGroup, uid: string): Promise<void> {
  const memberRef = doc(db, 'communities', group.id, 'members', uid);
  const memberSnap = await getDoc(memberRef);
  if (memberSnap.exists()) {
    await deleteDoc(memberRef);
  }
  const commRef = doc(db, 'communities', group.id);
  const commSnap = await getDoc(commRef);
  if (!commSnap.exists()) return;
  const commData = commSnap.data() as CommunityGroup;
  const currentIds: string[] = Array.isArray(commData.memberIds) ? commData.memberIds : [];
  const wasIn = currentIds.includes(uid);
  const currentCount = typeof commData.memberCount === 'number' ? commData.memberCount : currentIds.length;
  await updateDoc(commRef, {
    ...(wasIn ? { memberIds: arrayRemove(uid) } : {}),
    memberCount: Math.max(0, currentCount - (wasIn ? 1 : 0)),
    updatedAt: serverTimestamp(),
  });
}

export function subscribeCommunityMessages(
  communityId: string,
  cb: (msgs: CommunityGroupMessage[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'communities', communityId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(120)
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ ...(d.data() as CommunityGroupMessage), id: d.id })));
    },
    (err) => {
      console.warn('Community messages error:', err);
      onError?.(err);
    }
  );
}

export async function sendCommunityMessage(
  communityId: string,
  author: CommunityProfile,
  text: string
): Promise<void> {
  const msgId = makeId('gmsg');
  await setDoc(doc(db, 'communities', communityId, 'messages', msgId), {
    communityId,
    authorId: author.ownerId,
    authorUsername: author.username,
    authorDisplayName: author.displayName,
    text: text.trim().slice(0, 2500),
    pinned: false,
    createdAt: serverTimestamp(),
  });
}

export async function addPinnedCommunityResource(
  group: CommunityGroup,
  resource: PinnedResource
): Promise<void> {
  const next = [resource, ...(group.pinnedResources || [])].slice(0, 20);
  await updateDoc(doc(db, 'communities', group.id), {
    pinnedResources: next,
    updatedAt: serverTimestamp(),
  });
}

export function subscribeCommunityMembers(
  communityId: string,
  cb: (members: CommunityMember[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'communities', communityId, 'members'), limit(100)),
    (snap) => cb(snap.docs.map((d) => d.data() as CommunityMember)),
    (err) => {
      console.warn('Community members error:', err);
      onError?.(err);
    }
  );
}

// ─── Utilities ──────────────────────────────────────────────────────────────
export function toMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  if (typeof ts === 'object' && 'toMillis' in (ts as Record<string, unknown>)) {
    return ((ts as { toMillis: () => number }).toMillis)();
  }
  return 0;
}

export function formatRelativeTime(ts: unknown): string {
  const ms = toMs(ts);
  if (!ms) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d`;
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
