import { Fragment, useMemo, useState } from 'react';
import {
  Archive,
  Bell,
  BellOff,
  Check,
  Clock,
  Crown,
  Edit3,
  Forward,
  LogOut,
  Pin,
  Plus,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AVATAR_PRESETS,
  type CommunityMediaItem,
  type CommunityProfile,
  type Conversation,
  type DirectMessage,
  type DisappearingTimer,
  type Friendship,
} from '../../types/community';
import {
  addGroupMembers,
  blockUser,
  formatRelativeTime,
  removeGroupMember,
  setConversationDisappearingTimer,
  toggleConversationFlag,
  toggleGroupAdmin,
  updateGroupConversationInfo,
} from '../../lib/communityService';
import { makeId } from '../../lib/firebase';
import { ReportModal, SharedMediaAudio, SharedMediaFile, SharedMediaImage, TraderAvatar } from './CommunityShared';

/** Safe, pure-React WhatsApp text formatter: *bold*, _italic_, ~strike~, `code`, and links. */
export function MessageTextFormatted({ text }: { text: string }) {
  const rendered = useMemo(() => {
    const parts: React.ReactNode[] = [];
    const regex = /(https?:\/\/[^\s]+|\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|`[^`\n]+`)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let key = 0;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(<Fragment key={key++}>{text.slice(lastIndex, match.index)}</Fragment>);
      }
      const token = match[0];
      if (token.startsWith('http://') || token.startsWith('https://')) {
        parts.push(
          <a
            key={key++}
            href={token}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-emerald-500/60 hover:opacity-80 break-all"
          >
            {token}
          </a>
        );
      } else if (token.startsWith('*') && token.endsWith('*')) {
        parts.push(<strong key={key++}>{token.slice(1, -1)}</strong>);
      } else if (token.startsWith('_') && token.endsWith('_')) {
        parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
      } else if (token.startsWith('~') && token.endsWith('~')) {
        parts.push(<del key={key++} className="opacity-80">{token.slice(1, -1)}</del>);
      } else if (token.startsWith('`') && token.endsWith('`')) {
        parts.push(
          <code key={key++} className="px-1 py-0.5 rounded bg-black/10 dark:bg-white/10 font-mono text-[12px]">
            {token.slice(1, -1)}
          </code>
        );
      } else {
        parts.push(<Fragment key={key++}>{token}</Fragment>);
      }
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < text.length) {
      parts.push(<Fragment key={key++}>{text.slice(lastIndex)}</Fragment>);
    }
    return parts;
  }, [text]);

  return <>{rendered}</>;
}

export function CreateGroupModal({
  myProfile,
  friendships,
  directoryTraders,
  onCreated,
  onClose,
}: {
  myProfile: CommunityProfile;
  friendships: Friendship[];
  directoryTraders: CommunityProfile[];
  onCreated: (params: {
    name: string;
    description: string;
    avatarPreset: string;
    members: Array<{ uid: string; username: string; displayName: string }>;
  }) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatarPreset, setAvatarPreset] = useState('emerald');
  const [memberQuery, setMemberQuery] = useState('');
  const [selected, setSelected] = useState<Map<string, { uid: string; username: string; displayName: string }>>(
    () => new Map()
  );
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const candidates = useMemo(() => {
    const map = new Map<string, { uid: string; username: string; displayName: string; isFriend: boolean; avatarUrl?: string; preset?: string }>();
    for (const f of friendships) {
      const peerUid = f.memberIds.find((id) => id !== myProfile.ownerId);
      if (!peerUid) continue;
      map.set(peerUid, {
        uid: peerUid,
        username: f.memberUsernames[peerUid] || 'trader',
        displayName: f.memberDisplayNames[peerUid] || f.memberUsernames[peerUid] || 'Trader',
        isFriend: true,
      });
    }
    for (const t of directoryTraders) {
      if (t.ownerId === myProfile.ownerId) continue;
      const existing = map.get(t.ownerId);
      map.set(t.ownerId, {
        uid: t.ownerId,
        username: t.username,
        displayName: t.displayName,
        isFriend: Boolean(existing?.isFriend),
        avatarUrl: t.avatarUrl,
        preset: t.avatarPreset,
      });
    }
    const q = memberQuery.trim().replace(/^@/, '').toLowerCase();
    return Array.from(map.values())
      .filter((c) => !q || c.username.toLowerCase().includes(q) || c.displayName.toLowerCase().includes(q))
      .sort((a, b) => Number(b.isFriend) - Number(a.isFriend) || a.displayName.localeCompare(b.displayName));
  }, [friendships, directoryTraders, myProfile.ownerId, memberQuery]);

  const toggleMember = (c: { uid: string; username: string; displayName: string }) => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(c.uid)) next.delete(c.uid);
      else if (next.size < 49) next.set(c.uid, c);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setErr('Please enter a group name (at least 2 characters).');
      return;
    }
    setErr(null);
    setCreating(true);
    try {
      await onCreated({
        name: name.trim(),
        description: description.trim(),
        avatarPreset,
        members: Array.from(selected.values()),
      });
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not create group chat.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[88vh] mp-surface border mp-border rounded-2xl mp-shadow flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b mp-border-subtle flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full mp-green-bg flex items-center justify-center">
              <Users className="w-4 h-4 mp-green" />
            </div>
            <div>
              <h2 className="text-sm font-semibold mp-text">New group chat</h2>
              <p className="text-[11px] mp-muted">Up to 50 traders · instant sync</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {err && <div className="px-3 py-2 rounded-xl mp-red-bg border mp-red-border text-xs">{err}</div>}

          <div className="flex items-center gap-3.5">
            <TraderAvatar displayName={name || 'G'} preset={avatarPreset} size="lg" />
            <div className="flex-1 space-y-2">
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Group name (e.g. NY Open Squad)"
                className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
              />
              <div className="flex items-center gap-1.5">
                {AVATAR_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAvatarPreset(p.id)}
                    className={`w-5 h-5 rounded-full ${p.bg} cursor-pointer transition-transform ${
                      avatarPreset === p.id ? 'ring-2 ring-offset-2 ring-emerald-500 scale-110' : 'opacity-70'
                    }`}
                    aria-label={p.label}
                  />
                ))}
              </div>
            </div>
          </div>

          <input
            type="text"
            maxLength={400}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description or group rules"
            className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium mp-text">Add participants ({selected.size})</span>
              {selected.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelected(new Map())}
                  className="text-[11px] mp-muted hover:mp-text cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {selected.size > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {Array.from(selected.values()).map((m) => (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => toggleMember(m)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full mp-green-bg mp-green-border border text-[11px] font-medium cursor-pointer"
                  >
                    <span>@{m.username}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 mp-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="Search friends or @usernames…"
                className="w-full pl-8 pr-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
              />
            </div>

            <div className="max-h-48 overflow-y-auto divide-y mp-border-subtle border mp-border rounded-xl">
              {candidates.length === 0 ? (
                <div className="p-4 text-center text-xs mp-muted">
                  No traders found. You can still create the group and add members later.
                </div>
              ) : (
                candidates.map((c) => {
                  const checked = selected.has(c.uid);
                  return (
                    <button
                      key={c.uid}
                      type="button"
                      onClick={() => toggleMember(c)}
                      className={`w-full px-3 py-2 flex items-center gap-2.5 text-left cursor-pointer transition-colors ${
                        checked ? 'mp-green-bg' : 'hover:mp-surface-2'
                      }`}
                    >
                      <TraderAvatar displayName={c.displayName} avatarUrl={c.avatarUrl} preset={c.preset} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium mp-text truncate">{c.displayName}</div>
                        <div className="text-[11px] mp-muted truncate">
                          @{c.username}{c.isFriend ? ' · Friend' : ''}
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                          checked ? 'border-transparent text-white' : 'mp-border'
                        }`}
                        style={checked ? { backgroundColor: 'var(--mp-green)' } : undefined}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t mp-border-subtle flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl mp-surface-2 text-xs font-medium mp-muted hover:mp-text cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={creating || name.trim().length < 2}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--mp-green)' }}
          >
            {creating ? 'Creating…' : 'Create group'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function CreatePollModal({
  onSubmit,
  onClose,
}: {
  onSubmit: (poll: { question: string; options: Array<{ id: string; text: string; votes: string[] }>; multiSelect: boolean }) => Promise<void>;
  onClose: () => void;
}) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['Bullish', 'Bearish', 'Wait for confirmation']);
  const [multiSelect, setMultiSelect] = useState(false);
  const [sending, setSending] = useState(false);

  const validOptions = options.map((o) => o.trim()).filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || validOptions.length < 2) return;
    setSending(true);
    try {
      await onSubmit({
        question: question.trim().slice(0, 200),
        options: validOptions.slice(0, 8).map((text) => ({ id: makeId('opt'), text: text.slice(0, 100), votes: [] })),
        multiSelect,
      });
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md mp-surface border mp-border rounded-2xl mp-shadow p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold mp-text">Create poll</h2>
          <button type="button" onClick={onClose} className="p-1 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium mp-text">Question</label>
          <input
            type="text"
            required
            maxLength={200}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="What's your bias on XAU/USD for NY open?"
            className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium mp-text">Options</label>
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={100}
                value={opt}
                onChange={(e) => setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                placeholder={`Option ${idx + 1}`}
                className="flex-1 px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1.5 mp-muted hover:mp-red cursor-pointer"
                  aria-label="Remove option"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
          {options.length < 8 && (
            <button
              type="button"
              onClick={() => setOptions((prev) => [...prev, ''])}
              className="inline-flex items-center gap-1 text-xs mp-green font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add option
            </button>
          )}
        </div>

        <label className="flex items-center gap-2 text-xs mp-muted cursor-pointer">
          <input
            type="checkbox"
            checked={multiSelect}
            onChange={(e) => setMultiSelect(e.target.checked)}
            className="accent-emerald-600"
          />
          <span>Allow multiple answers</span>
        </label>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl mp-surface-2 text-xs mp-muted cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={sending || !question.trim() || validOptions.length < 2}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--mp-green)' }}
          >
            {sending ? 'Sending…' : 'Send poll'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ForwardMessageModal({
  conversations,
  myUid,
  onForward,
  onClose,
}: {
  conversations: Conversation[];
  myUid: string;
  onForward: (conv: Conversation) => Promise<void>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations.filter((c) => {
      const label =
        c.kind === 'group'
          ? c.groupName || 'Group chat'
          : c.participantDisplayNames[c.participantIds.find((id) => id !== myUid) || ''] || '';
      return !q || label.toLowerCase().includes(q);
    });
  }, [conversations, myUid, query]);

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm mp-surface border mp-border rounded-2xl mp-shadow overflow-hidden flex flex-col max-h-[75vh]"
      >
        <div className="px-4 py-3 border-b mp-border-subtle flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold mp-text">
            <Forward className="w-4 h-4 mp-green" /> Forward to…
          </div>
          <button type="button" onClick={onClose} className="p-1 mp-muted hover:mp-surface-2 rounded-lg cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-3 border-b mp-border-subtle">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chat or group…"
            className="w-full px-3 py-2 rounded-xl mp-surface-2 text-xs mp-text focus:outline-none"
          />
        </div>
        <div className="flex-1 overflow-y-auto divide-y mp-border-subtle">
          {filtered.map((c) => {
            const isGroup = c.kind === 'group';
            const peerUid = c.participantIds.find((id) => id !== myUid) || '';
            const label = isGroup
              ? c.groupName || 'Group chat'
              : c.participantDisplayNames[peerUid] || c.participantUsernames[peerUid] || 'Friend';
            return (
              <button
                key={c.id}
                type="button"
                disabled={busyId !== null}
                onClick={async () => {
                  setBusyId(c.id);
                  try {
                    await onForward(c);
                    onClose();
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="w-full px-4 py-2.5 flex items-center gap-3 hover:mp-surface-2 text-left cursor-pointer disabled:opacity-50"
              >
                <TraderAvatar
                  displayName={label}
                  preset={isGroup ? c.groupAvatarPreset : 'emerald'}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold mp-text truncate">{label}</div>
                  <div className="text-[11px] mp-muted truncate">
                    {isGroup ? `${c.participantIds.length} members` : `@${c.participantUsernames[peerUid] || ''}`}
                  </div>
                </div>
                <span className="text-[11px] mp-green font-semibold shrink-0">
                  {busyId === c.id ? 'Sending…' : 'Send'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ChatInfoDrawer({
  conv,
  myProfile,
  messages,
  directoryTraders,
  friendships,
  onClose,
  onJumpToMessage,
  onLeftGroup,
  onViewProfile,
  onOpenLightbox,
}: {
  conv: Conversation;
  myProfile: CommunityProfile;
  messages: DirectMessage[];
  directoryTraders: CommunityProfile[];
  friendships: Friendship[];
  onClose: () => void;
  onJumpToMessage: (msgId: string) => void;
  onLeftGroup: () => void;
  onViewProfile?: (trader: CommunityProfile) => void;
  onOpenLightbox: (url: string, item: CommunityMediaItem) => void;
}) {
  const isGroup = conv.kind === 'group';
  const myUid = myProfile.ownerId;
  const isGroupAdmin = isGroup && (conv.adminIds || []).includes(myUid);
  const peerUid = conv.participantIds.find((id) => id !== myUid) || '';
  const displayName = isGroup
    ? conv.groupName || 'Group chat'
    : conv.participantDisplayNames[peerUid] || conv.participantUsernames[peerUid] || 'Friend';

  const [drawerTab, setDrawerTab] = useState<'info' | 'media' | 'starred'>('info');
  const [editingInfo, setEditingInfo] = useState(false);
  const [editName, setEditName] = useState(conv.groupName || '');
  const [editDesc, setEditDesc] = useState(conv.groupDescription || '');
  const [showAddMember, setShowAddMember] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [busy, setBusy] = useState(false);

  const isMuted = Boolean(conv.mutedBy?.[myUid]);
  const isPinned = Boolean(conv.pinnedBy?.[myUid]);
  const isArchived = Boolean(conv.archivedBy?.[myUid]);
  const disappearing: DisappearingTimer = conv.disappearingTimer || 'off';

  const mediaMessages = useMemo(
    () => messages.filter((m) => !m.deleted && m.media && m.media.length > 0),
    [messages]
  );
  const starredMessages = useMemo(
    () => messages.filter((m) => !m.deleted && m.starredBy?.[myUid]),
    [messages, myUid]
  );

  const addableCandidates = useMemo(() => {
    const existing = new Set(conv.participantIds);
    const map = new Map<string, { uid: string; username: string; displayName: string }>();
    for (const f of friendships) {
      const uid = f.memberIds.find((id) => id !== myUid);
      if (uid && !existing.has(uid)) {
        map.set(uid, {
          uid,
          username: f.memberUsernames[uid] || 'trader',
          displayName: f.memberDisplayNames[uid] || 'Trader',
        });
      }
    }
    for (const t of directoryTraders) {
      if (!existing.has(t.ownerId)) {
        map.set(t.ownerId, { uid: t.ownerId, username: t.username, displayName: t.displayName });
      }
    }
    return Array.from(map.values());
  }, [conv.participantIds, friendships, directoryTraders, myUid]);

  const handleSaveGroupInfo = async () => {
    if (!editName.trim()) return;
    setBusy(true);
    try {
      await updateGroupConversationInfo(conv.id, {
        groupName: editName.trim(),
        groupDescription: editDesc.trim(),
      });
      setEditingInfo(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="w-full sm:w-[320px] lg:w-[340px] h-full border-l mp-border-subtle mp-surface flex flex-col shrink-0 min-h-0">
      <div className="h-14 px-4 border-b mp-border-subtle flex items-center justify-between gap-2 shrink-0">
        <span className="text-sm font-semibold mp-text">{isGroup ? 'Group info' : 'Chat info'}</span>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg mp-muted hover:mp-text hover:mp-surface-2 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="px-3 py-2 border-b mp-border-subtle flex items-center gap-1 shrink-0">
        {(
          [
            ['info', isGroup ? 'Members' : 'Details'],
            ['media', `Media (${mediaMessages.length})`],
            ['starred', `Starred (${starredMessages.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setDrawerTab(id)}
            className={`flex-1 py-1.5 rounded-lg text-[11.5px] cursor-pointer tabular-nums ${
              drawerTab === id ? 'mp-green-bg mp-green font-semibold' : 'mp-muted hover:mp-text'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {drawerTab === 'info' && (
          <>
            <div className="flex flex-col items-center text-center gap-2.5 pb-2 border-b mp-border-subtle">
              <TraderAvatar
                displayName={displayName}
                preset={isGroup ? conv.groupAvatarPreset : 'emerald'}
                size="xl"
                ring={isGroup}
              />
              {editingInfo && isGroup ? (
                <div className="w-full space-y-2 text-left">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg mp-surface-2 border mp-border text-xs mp-text focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="Group description…"
                    className="w-full px-3 py-1.5 rounded-lg mp-surface-2 border mp-border text-xs mp-text resize-none focus:outline-none"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingInfo(false)}
                      className="px-2.5 py-1 rounded-lg mp-surface-2 text-[11px] mp-muted cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveGroupInfo()}
                      className="px-3 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--mp-green)' }}
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-base font-semibold mp-text">{displayName}</h3>
                    {isGroupAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditName(conv.groupName || '');
                          setEditDesc(conv.groupDescription || '');
                          setEditingInfo(true);
                        }}
                        className="p-1 mp-muted hover:mp-green cursor-pointer"
                        title="Edit group info"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs mp-muted">
                    {isGroup
                      ? `Group · ${conv.participantIds.length} member${conv.participantIds.length === 1 ? '' : 's'}`
                      : `@${conv.participantUsernames[peerUid] || ''}`}
                  </p>
                  {isGroup && conv.groupDescription && (
                    <p className="text-xs mp-muted leading-relaxed">{conv.groupDescription}</p>
                  )}
                </>
              )}
            </div>

            {/* Quick chat actions (WhatsApp style) */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void toggleConversationFlag(conv.id, myUid, 'mutedBy', !isMuted)}
                className={`py-2.5 rounded-xl border mp-border-subtle flex flex-col items-center gap-1 text-[11px] cursor-pointer ${
                  isMuted ? 'mp-green-bg mp-green' : 'mp-surface-2 mp-muted hover:mp-text'
                }`}
              >
                {isMuted ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                <span>{isMuted ? 'Muted' : 'Mute'}</span>
              </button>
              <button
                type="button"
                onClick={() => void toggleConversationFlag(conv.id, myUid, 'pinnedBy', !isPinned)}
                className={`py-2.5 rounded-xl border mp-border-subtle flex flex-col items-center gap-1 text-[11px] cursor-pointer ${
                  isPinned ? 'mp-green-bg mp-green' : 'mp-surface-2 mp-muted hover:mp-text'
                }`}
              >
                <Pin className="w-4 h-4" />
                <span>{isPinned ? 'Pinned' : 'Pin'}</span>
              </button>
              <button
                type="button"
                onClick={() => void toggleConversationFlag(conv.id, myUid, 'archivedBy', !isArchived)}
                className={`py-2.5 rounded-xl border mp-border-subtle flex flex-col items-center gap-1 text-[11px] cursor-pointer ${
                  isArchived ? 'mp-green-bg mp-green' : 'mp-surface-2 mp-muted hover:mp-text'
                }`}
              >
                <Archive className="w-4 h-4" />
                <span>{isArchived ? 'Archived' : 'Archive'}</span>
              </button>
            </div>

            {/* Disappearing messages timer */}
            <div className="p-3 rounded-xl mp-surface-2 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium mp-text">
                <Clock className="w-3.5 h-3.5 mp-green" />
                <span>Disappearing messages</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    ['off', 'Off'],
                    ['24h', '24h'],
                    ['7d', '7d'],
                    ['90d', '90d'],
                  ] as Array<[DisappearingTimer, string]>
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => void setConversationDisappearingTimer(conv.id, val)}
                    className={`py-1 rounded-lg text-[11px] cursor-pointer ${
                      disappearing === val ? 'mp-surface mp-green font-semibold mp-shadow-sm' : 'mp-muted hover:mp-text'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Group members list */}
            {isGroup ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold mp-text">
                    {conv.participantIds.length} member{conv.participantIds.length === 1 ? '' : 's'}
                  </span>
                  {isGroupAdmin && (
                    <button
                      type="button"
                      onClick={() => setShowAddMember((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] mp-green font-semibold cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Add
                    </button>
                  )}
                </div>

                {showAddMember && isGroupAdmin && (
                  <div className="p-2 rounded-xl border mp-border mp-surface-2 max-h-40 overflow-y-auto space-y-1">
                    {addableCandidates.length === 0 ? (
                      <p className="text-[11px] mp-muted p-1">All loaded contacts are already in this group.</p>
                    ) : (
                      addableCandidates.map((c) => (
                        <button
                          key={c.uid}
                          type="button"
                          onClick={async () => {
                            await addGroupMembers(conv, [c]);
                          }}
                          className="w-full px-2 py-1.5 rounded-lg hover:mp-surface flex items-center justify-between text-xs cursor-pointer"
                        >
                          <span className="truncate mp-text">
                            {c.displayName} <span className="mp-muted font-mono">@{c.username}</span>
                          </span>
                          <Plus className="w-3.5 h-3.5 mp-green shrink-0" />
                        </button>
                      ))
                    )}
                  </div>
                )}

                <div className="divide-y mp-border-subtle border mp-border rounded-xl">
                  {conv.participantIds.map((uid) => {
                    const isMemberAdmin = (conv.adminIds || []).includes(uid);
                    const memberName = conv.participantDisplayNames[uid] || conv.participantUsernames[uid] || 'Trader';
                    const memberHandle = conv.participantUsernames[uid] || '';
                    const foundProfile = directoryTraders.find((t) => t.ownerId === uid);
                    return (
                      <div key={uid} className="px-3 py-2 flex items-center gap-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() => foundProfile && onViewProfile?.(foundProfile)}
                          className="shrink-0 cursor-pointer"
                        >
                          <TraderAvatar displayName={memberName} avatarUrl={foundProfile?.avatarUrl} preset={foundProfile?.avatarPreset} size="sm" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="font-medium mp-text truncate flex items-center gap-1">
                            <span>{uid === myUid ? 'You' : memberName}</span>
                            {isMemberAdmin && <Crown className="w-3 h-3 text-amber-500 shrink-0" />}
                          </div>
                          <div className="text-[11px] mp-muted truncate font-mono">@{memberHandle}</div>
                        </div>
                        {isGroupAdmin && uid !== myUid && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void toggleGroupAdmin(conv, uid, !isMemberAdmin)}
                              className="p-1 mp-muted hover:text-amber-500 cursor-pointer"
                              title={isMemberAdmin ? 'Dismiss admin' : 'Make admin'}
                            >
                              <Crown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void removeGroupMember(conv, uid)}
                              className="p-1 mp-muted hover:mp-red cursor-pointer"
                              title="Remove member"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await removeGroupMember(conv, myUid);
                    onLeftGroup();
                  }}
                  className="w-full py-2.5 rounded-xl border mp-red-border mp-red-bg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> Leave group
                </button>
              </div>
            ) : (
              <div className="space-y-2 pt-1">
                {onViewProfile && directoryTraders.find((t) => t.ownerId === peerUid) && (
                  <button
                    type="button"
                    onClick={() => {
                      const p = directoryTraders.find((t) => t.ownerId === peerUid);
                      if (p) onViewProfile(p);
                    }}
                    className="w-full py-2.5 rounded-xl mp-surface-2 border mp-border-subtle text-xs font-semibold mp-text cursor-pointer"
                  >
                    View full profile
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowReport(true)}
                  className="w-full py-2 rounded-xl border mp-border text-xs mp-muted hover:mp-red inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> Report trader
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await blockUser(myUid, peerUid, conv.participantUsernames[peerUid] || '');
                    onLeftGroup();
                  }}
                  className="w-full py-2 rounded-xl border mp-red-border mp-red-bg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Block trader
                </button>
              </div>
            )}
          </>
        )}

        {drawerTab === 'media' && (
          <div className="space-y-3">
            {mediaMessages.length === 0 ? (
              <p className="text-xs mp-muted text-center py-8">No photos, voice notes, or files shared yet.</p>
            ) : (
              mediaMessages.flatMap((m) =>
                (m.media || []).map((item) => (
                  <div key={`${m.id}_${item.id}`} className="space-y-1">
                    {item.kind === 'image' ? (
                      <SharedMediaImage
                        item={item}
                        compact
                        onOpenLightbox={(url) => onOpenLightbox(url, item)}
                      />
                    ) : item.kind === 'audio' ? (
                      <SharedMediaAudio item={item} />
                    ) : (
                      <SharedMediaFile item={item} />
                    )}
                    <div className="text-[10.5px] mp-faint px-1">
                      @{m.senderUsername} · {formatRelativeTime(m.createdAt)}
                    </div>
                  </div>
                ))
              )
            )}
          </div>
        )}

        {drawerTab === 'starred' && (
          <div className="space-y-2.5">
            {starredMessages.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Star className="w-7 h-7 mp-faint mx-auto" />
                <p className="text-xs mp-muted">
                  Hover any message and tap the star icon to save important levels and notes here.
                </p>
              </div>
            ) : (
              starredMessages.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onJumpToMessage(m.id)}
                  className="w-full text-left p-3 rounded-xl mp-surface-2 hover:mp-green-bg transition-colors space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px] mp-faint">
                    <span className="font-semibold mp-green">@{m.senderUsername}</span>
                    <span>{formatRelativeTime(m.createdAt)}</span>
                  </div>
                  <p className="text-xs mp-text line-clamp-3">{m.text || m.poll?.question || 'Attachment'}</p>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {showReport && (
        <ReportModal
          reporterId={myUid}
          reporterUsername={myProfile.username}
          targetType={isGroup ? 'community' : 'user'}
          targetId={isGroup ? conv.id : peerUid}
          targetLabel={displayName}
          onClose={() => setShowReport(false)}
        />
      )}
    </aside>
  );
}
