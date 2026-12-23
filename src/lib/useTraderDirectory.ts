import { useEffect, useMemo, useState } from 'react';
import type { CommunityProfile } from '../types/community';
import {
  subscribeAllUsernamesForAdmin,
  subscribeSearchableTraders,
  subscribeUserDirectoryForAdmin,
  type UserDirectoryEntry,
  type UsernameReservation,
} from './communityService';

export interface TraderDirectoryState {
  traders: CommunityProfile[];
  /** Populated ONLY for the verified owner account so developer search also matches by email. */
  emailByUid: Record<string, string>;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

/**
 * Live, loop-free searchable trader directory hook.
 * - Regular users: all public communityProfiles (real-time).
 * - Verified developer (isAdmin=true): ALL communityProfiles (public + private) merged with
 *   reserved /usernames and signed-in /userDirectory accounts so nobody is ever missed.
 */
export function useTraderDirectory(isAdmin: boolean): TraderDirectoryState {
  const [profiles, setProfiles] = useState<CommunityProfile[]>([]);
  const [reservations, setReservations] = useState<UsernameReservation[]>([]);
  const [dirEntries, setDirEntries] = useState<UserDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    let settled = false;

    const unsubProfiles = subscribeSearchableTraders(
      { isAdmin, maxCount: 250 },
      (list) => {
        settled = true;
        setProfiles(list);
        setError(null);
        setLoading(false);
      },
      (err) => {
        settled = true;
        setError(err.message);
        setLoading(false);
      }
    );

    let unsubHandles: (() => void) | null = null;
    let unsubDir: (() => void) | null = null;

    if (isAdmin) {
      unsubHandles = subscribeAllUsernamesForAdmin(
        (list) => setReservations(list),
        (err) => {
          if (!settled) setError(err.message);
        },
        250
      );
      unsubDir = subscribeUserDirectoryForAdmin(
        (list) => setDirEntries(list),
        (err) => {
          if (!settled) setError(err.message);
        },
        250
      );
    } else {
      setReservations([]);
      setDirEntries([]);
    }

    return () => {
      unsubProfiles();
      unsubHandles?.();
      unsubDir?.();
    };
  }, [isAdmin, retryKey]);

  const { traders, emailByUid } = useMemo(() => {
    const map = new Map<string, CommunityProfile>();
    const emails: Record<string, string> = {};

    for (const p of profiles) {
      map.set(p.ownerId, p);
    }

    if (isAdmin) {
      for (const r of reservations) {
        if (!map.has(r.ownerId)) {
          map.set(r.ownerId, {
            ownerId: r.ownerId,
            username: r.username,
            usernameLower: r.usernameLower,
            displayName: r.username,
            bio: 'Reserved handle — profile pending or private.',
            favoriteInstruments: [],
            tradingInterests: [],
            tradingStyle: 'Trader',
            visibility: 'private',
            followersCount: 0,
            followingCount: 0,
            friendsCount: 0,
            postsCount: 0,
          });
        }
      }

      for (const d of dirEntries) {
        if (d.email) emails[d.uid] = d.email;
        const existing = map.get(d.uid);
        if (existing) {
          if (!existing.avatarUrl && d.photoURL) {
            map.set(d.uid, { ...existing, avatarUrl: d.photoURL });
          }
        } else if (d.username) {
          map.set(d.uid, {
            ownerId: d.uid,
            username: d.username,
            usernameLower: d.username.toLowerCase(),
            displayName: d.displayName || d.username,
            bio: 'Signed-in member.',
            avatarUrl: d.photoURL,
            favoriteInstruments: [],
            tradingInterests: [],
            tradingStyle: 'Trader',
            visibility: d.communityVisibility || 'private',
            followersCount: 0,
            followingCount: 0,
            friendsCount: 0,
            postsCount: 0,
            lastActiveAt: d.lastSeenAt,
          });
        }
      }
    }

    return {
      traders: Array.from(map.values()),
      emailByUid: emails,
    };
  }, [profiles, reservations, dirEntries, isAdmin]);

  return {
    traders,
    emailByUid,
    loading,
    error,
    retry: () => setRetryKey((k) => k + 1),
  };
}
