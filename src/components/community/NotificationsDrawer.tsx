import { useEffect, useState } from 'react';
import { Bell, CheckCheck, SlidersHorizontal, X } from 'lucide-react';
import type {
  CommunityNotification,
  CommunityTab,
  NotificationPrefs,
} from '../../types/community';
import {
  formatRelativeTime,
  getNotificationPrefs,
  markAllNotificationsRead,
  markNotificationRead,
  saveNotificationPrefs,
} from '../../lib/communityService';

export function NotificationsDrawer({
  uid,
  notifications,
  onNavigateTab,
  onClose,
}: {
  uid: string;
  notifications: CommunityNotification[];
  onNavigateTab: (tab: CommunityTab, targetId?: string) => void;
  onClose: () => void;
}) {
  const [showPrefs, setShowPrefs] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPrefs>({
    ownerId: uid,
    friendRequests: true,
    followers: true,
    likesAndComments: true,
    messages: true,
    sessions: true,
    communities: true,
  });

  useEffect(() => {
    getNotificationPrefs(uid).then(setPrefs);
  }, [uid]);

  const togglePref = async (key: keyof Omit<NotificationPrefs, 'ownerId' | 'updatedAt'>) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    await saveNotificationPrefs(uid, next);
  };

  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      <div className="absolute inset-0 bg-black/50 mp-backdrop-enter" onClick={onClose} />
      <div className="relative w-full max-w-sm h-full mp-surface border-l mp-border mp-shadow flex flex-col mp-drawer-enter">
        <div className="px-4 py-3 border-b mp-border-subtle flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 mp-green" />
            <h3 className="text-sm font-semibold">Notifications</h3>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowPrefs((v) => !v)}
              className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
              title="Notification preferences"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => markAllNotificationsRead(uid, notifications)}
              className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
              title="Mark all as read"
            >
              <CheckCheck className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {showPrefs ? (
          <div className="p-4 space-y-3 text-xs">
            <p className="mp-muted">Choose which Community alerts appear in your bell feed:</p>
            {(
              [
                ['friendRequests', 'Friend requests & acceptances'],
                ['followers', 'New followers'],
                ['likesAndComments', 'Likes, comments & replies'],
                ['messages', 'Private messages'],
                ['sessions', 'Trading Session invites & updates'],
                ['communities', 'Community activity'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between py-1.5 cursor-pointer">
                <span className="mp-text">{label}</span>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={() => togglePref(key)}
                  className="accent-emerald-600 cursor-pointer"
                />
              </label>
            ))}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs mp-muted">All caught up! No notifications yet.</div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={async () => {
                    if (!n.read) await markNotificationRead(uid, n.id);
                    onNavigateTab(n.targetTab, n.targetId);
                    onClose();
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-0.5 ${
                    n.read ? 'mp-border mp-surface' : 'mp-green-bg mp-green-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold mp-text truncate">{n.title}</span>
                    <span className="text-[10px] mp-faint shrink-0">{formatRelativeTime(n.createdAt)}</span>
                  </div>
                  <p className="text-[11px] mp-muted line-clamp-2">{n.body}</p>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
