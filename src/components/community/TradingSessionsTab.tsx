import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookPlus,
  CheckCircle2,
  Circle,
  Image as ImageIcon,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Plus,
  Send,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  communityMediaToAttachmentMeta,
  type CommunityMediaItem,
  type CommunityProfile,
  type Friendship,
  type SessionChecklistAck,
  type SessionChecklistItem,
  type SessionMessage,
  type SessionMsgKind,
  type TradingSessionRoom,
} from '../../types/community';
import {
  acceptSessionInvite,
  addSessionChecklistItem,
  createTradingSession,
  declineSessionInvite,
  formatRelativeTime,
  sendSessionMessage,
  sendVoiceSignal,
  subscribeSessionChecklist,
  subscribeSessionMessages,
  subscribeVoiceSignals,
  toggleChecklistAck,
  updateSessionBoard,
} from '../../lib/communityService';
import { uploadSharedMedia } from '../../lib/sharedMediaVault';
import { ScreenshotLightbox, type LightboxItem } from '../ScreenshotLightbox';
import {
  SharedMediaAudio,
  SharedMediaImage,
  SimpleVoiceRecorderButton,
} from './CommunityShared';

const MSG_KINDS: Array<{ id: SessionMsgKind; label: string }> = [
  { id: 'chat', label: 'Discussion' },
  { id: 'bias', label: 'Market Bias' },
  { id: 'aoi', label: 'Area of Interest' },
  { id: 'entry', label: 'Entry Idea' },
  { id: 'invalidation', label: 'Invalidation' },
  { id: 'observation', label: 'Observation' },
];

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

function VoiceRoomPanel({
  session,
  profile,
}: {
  session: TradingSessionRoom;
  profile: CommunityProfile;
}) {
  const [inCall, setInCall] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectedPeers, setConnectedPeers] = useState<string[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const handledSignalsRef = useRef<Set<string>>(new Set());
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const cleanup = async (broadcastLeave = false) => {
    if (broadcastLeave) {
      try {
        await sendVoiceSignal(session.id, profile, 'all', 'leave', {});
      } catch {
        // ignore
      }
    }
    pcsRef.current.forEach((pc) => pc.close());
    pcsRef.current.clear();
    remoteAudiosRef.current.forEach((el) => {
      el.srcObject = null;
      el.remove();
    });
    remoteAudiosRef.current.clear();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setConnectedPeers([]);
    setInCall(false);
    setMuted(false);
  };

  useEffect(() => {
    return () => {
      cleanup(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id]);

  useEffect(() => {
    if (!inCall) return;

    const getOrCreatePeer = (peerUid: string, peerName: string) => {
      const existing = pcsRef.current.get(peerUid);
      if (existing) return existing;
      const pc = new RTCPeerConnection(ICE_CONFIG);
      streamRef.current?.getTracks().forEach((t) => pc.addTrack(t, streamRef.current!));
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendVoiceSignal(session.id, profile, peerUid, 'ice', e.candidate.toJSON()).catch(() => {});
        }
      };
      pc.ontrack = (e) => {
        const audio = document.createElement('audio');
        audio.autoplay = true;
        audio.srcObject = e.streams[0];
        document.body.appendChild(audio);
        remoteAudiosRef.current.set(peerUid, audio);
        setConnectedPeers((prev) => Array.from(new Set([...prev, peerName])));
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'closed' || pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          setConnectedPeers((prev) => prev.filter((p) => p !== peerName));
        }
      };
      pcsRef.current.set(peerUid, pc);
      return pc;
    };

    return subscribeVoiceSignals(session.id, async (signals) => {
      for (const sig of signals) {
        if (handledSignalsRef.current.has(sig.id)) continue;
        handledSignalsRef.current.add(sig.id);
        if (sig.fromUid === profile.ownerId) continue;
        if (sig.toUid !== 'all' && sig.toUid !== profile.ownerId) continue;

        try {
          const payload = JSON.parse(sig.payload || '{}');
          if (sig.kind === 'join') {
            const pc = getOrCreatePeer(sig.fromUid, sig.fromUsername);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            await sendVoiceSignal(session.id, profile, sig.fromUid, 'offer', offer);
          } else if (sig.kind === 'offer') {
            const pc = getOrCreatePeer(sig.fromUid, sig.fromUsername);
            await pc.setRemoteDescription(new RTCSessionDescription(payload));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await sendVoiceSignal(session.id, profile, sig.fromUid, 'answer', answer);
          } else if (sig.kind === 'answer') {
            const pc = pcsRef.current.get(sig.fromUid);
            if (pc && pc.signalingState !== 'stable') {
              await pc.setRemoteDescription(new RTCSessionDescription(payload));
            }
          } else if (sig.kind === 'ice') {
            const pc = pcsRef.current.get(sig.fromUid);
            if (pc && payload.candidate) {
              await pc.addIceCandidate(new RTCIceCandidate(payload));
            }
          } else if (sig.kind === 'leave') {
            pcsRef.current.get(sig.fromUid)?.close();
            pcsRef.current.delete(sig.fromUid);
            remoteAudiosRef.current.get(sig.fromUid)?.remove();
            remoteAudiosRef.current.delete(sig.fromUid);
            setConnectedPeers((prev) => prev.filter((p) => p !== sig.fromUsername));
          }
        } catch (err) {
          console.warn('Voice signal skipped:', err);
        }
      }
    });
  }, [inCall, session.id, profile]);

  const joinCall = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
      setError('Peer-to-peer voice calls are not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setInCall(true);
      await sendVoiceSignal(session.id, profile, 'all', 'join', {});
    } catch {
      setError('Microphone access was denied.');
    }
  };

  const toggleMute = () => {
    const next = !muted;
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
    setMuted(next);
  };

  return (
    <div className="rounded-xl border mp-border mp-surface-2 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium mp-text">
          <Phone className={`w-3.5 h-3.5 ${inCall ? 'mp-green' : 'mp-muted'}`} />
          <span>Voice Room {inCall ? '(Connected)' : '(Peer-to-peer audio)'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {inCall ? (
            <>
              <button
                type="button"
                onClick={toggleMute}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                  muted ? 'mp-red-bg border-[color:var(--mp-red)]' : 'mp-border mp-surface mp-text'
                }`}
              >
                {muted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                <span>{muted ? 'Unmute' : 'Mute'}</span>
              </button>
              <button
                type="button"
                onClick={() => cleanup(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg mp-red-bg border border-[color:var(--mp-red)] text-[11px] font-semibold cursor-pointer"
              >
                <PhoneOff className="w-3 h-3" /> Leave
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={joinCall}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg mp-green-bg mp-green-border border text-[11px] font-semibold cursor-pointer"
            >
              <Phone className="w-3 h-3" /> Join voice
            </button>
          )}
        </div>
      </div>
      {connectedPeers.length > 0 && (
        <div className="text-[11px] mp-green">Active peers: {connectedPeers.map((p) => `@${p}`).join(', ')}</div>
      )}
      {error && <div className="text-[11px] mp-red">{error}</div>}
      <p className="text-[10px] mp-faint leading-relaxed">
        Uses browser WebRTC audio signaled via Firestore (STUN only). Direct audio works on standard networks; strict corporate firewalls require a dedicated TURN relay server. You can always exchange voice notes reliably below.
      </p>
    </div>
  );
}

export function TradingSessionsTab({
  profile,
  sessions,
  friendships,
  preselectFriendUid,
  onClearPreselect,
}: {
  profile: CommunityProfile;
  sessions: TradingSessionRoom[];
  friendships: Friendship[];
  preselectFriendUid?: string | null;
  onClearPreselect?: () => void;
}) {
  const { notebooks, sections, createEntry } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(Boolean(preselectFriendUid));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instrument, setInstrument] = useState('XAU/USD');
  const [marketSession, setMarketSession] = useState<TradingSessionRoom['marketSession']>('London');
  const [inviteUids, setInviteUids] = useState<string[]>(preselectFriendUid ? [preselectFriendUid] : []);
  const [roomSubTab, setRoomSubTab] = useState<'discussion' | 'checklist' | 'board'>('discussion');

  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [msgKind, setMsgKind] = useState<SessionMsgKind>('chat');
  const [msgText, setMsgText] = useState('');
  const [checklist, setChecklist] = useState<SessionChecklistItem[]>([]);
  const [acks, setAcks] = useState<SessionChecklistAck[]>([]);
  const [newCheckLabel, setNewCheckLabel] = useState('');
  const [boardDraft, setBoardDraft] = useState({
    marketBias: '',
    areasOfInterest: '',
    entryConditions: '',
    invalidationConditions: '',
    observations: '',
  });
  const [lightbox, setLightbox] = useState<LightboxItem | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  useEffect(() => {
    if (preselectFriendUid) {
      setShowCreate(true);
      setInviteUids([preselectFriendUid]);
      onClearPreselect?.();
    }
  }, [preselectFriendUid, onClearPreselect]);

  const activeRoom = sessions.find((s) => s.id === selectedId) || null;
  const isParticipant = Boolean(activeRoom?.participantIds.includes(profile.ownerId));

  useEffect(() => {
    if (!activeRoom || !isParticipant) {
      setMessages([]);
      setChecklist([]);
      setAcks([]);
      return;
    }
    setBoardDraft({
      marketBias: activeRoom.marketBias || '',
      areasOfInterest: activeRoom.areasOfInterest || '',
      entryConditions: activeRoom.entryConditions || '',
      invalidationConditions: activeRoom.invalidationConditions || '',
      observations: activeRoom.observations || '',
    });
    const u1 = subscribeSessionMessages(activeRoom.id, setMessages);
    const u2 = subscribeSessionChecklist(activeRoom.id, (items, a) => {
      setChecklist(items);
      setAcks(a);
    });
    return () => {
      u1();
      u2();
    };
  }, [activeRoom?.id, isParticipant]);

  const myAck = acks.find((a) => a.uid === profile.ownerId);
  const unresolvedCount = useMemo(() => {
    if (!activeRoom) return 0;
    return checklist.filter((item) =>
      activeRoom.participantIds.some((uid) => {
        const a = acks.find((x) => x.uid === uid);
        return !a?.itemStates?.[item.id];
      })
    ).length;
  }, [checklist, acks, activeRoom]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const id = await createTradingSession({
      host: profile,
      title,
      description,
      instrument,
      marketSession,
      inviteFriendIds: inviteUids,
    });
    setTitle('');
    setDescription('');
    setInviteUids([]);
    setShowCreate(false);
    setSelectedId(id);
  };

  const handleSendRoomMsg = async (media?: CommunityMediaItem[]) => {
    if (!activeRoom || (!msgText.trim() && !media?.length)) return;
    await sendSessionMessage({
      sessionId: activeRoom.id,
      author: profile,
      kind: media?.length ? (media[0].kind === 'audio' ? 'voice' : 'chart') : msgKind,
      text: msgText || (media?.[0]?.kind === 'audio' ? 'Voice note' : 'Shared chart'),
      media,
    });
    setMsgText('');
  };

  const handleAttachChart = async (file: File | undefined) => {
    if (!file || !activeRoom) return;
    const item = await uploadSharedMedia(file, file.name, 'image', 'restricted', activeRoom.participantIds);
    await handleSendRoomMsg([item]);
  };

  const handleVoiceNote = async (blob: Blob, durationSec: number) => {
    if (!activeRoom) return;
    const item = await uploadSharedMedia(
      blob,
      `session_voice_${Date.now()}.webm`,
      'audio',
      'restricted',
      activeRoom.participantIds,
      { durationSec }
    );
    await handleSendRoomMsg([item]);
  };

  const handleImportToJournal = async (selected: { bias: boolean; aoi: boolean; obs: boolean; checklist: boolean }) => {
    if (!activeRoom) return;
    const nb = notebooks[0];
    const sec = sections.find((s) => s.notebookId === nb?.id) || sections[0];
    if (!nb || !sec) {
      setImportNotice('Create a notebook in Journal first.');
      return;
    }

    const lines: string[] = [`Imported from collaborative session: "${activeRoom.title}" (${activeRoom.marketSession})`];
    if (selected.obs && activeRoom.observations) lines.push(`\nObservations:\n${activeRoom.observations}`);
    if (selected.checklist && checklist.length > 0) {
      const myStates = myAck?.itemStates || {};
      lines.push(
        `\nMy checklist acknowledgements:\n` +
          checklist.map((c) => `- [${myStates[c.id] ? 'x' : ' '}] ${c.label}`).join('\n')
      );
    }

    await createEntry({
      notebookId: nb.id,
      sectionId: sec.id,
      entryType: 'note',
      title: `Session Notes: ${activeRoom.title}`,
      date: new Date().toISOString().slice(0, 10),
      instrument: activeRoom.instrument,
      accountType: nb.defaultAccountType || 'Demo',
      sessionId: activeRoom.id,
      tags: ['community-session', activeRoom.instrument.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()].filter(Boolean),
      beforeTrade: {
        marketBias: selected.bias ? activeRoom.marketBias || '' : '',
        setupRationale: selected.aoi ? activeRoom.areasOfInterest || '' : '',
        intendedEntry: selected.aoi ? activeRoom.entryConditions || '' : '',
        invalidation: selected.aoi ? activeRoom.invalidationConditions || '' : '',
      },
      reflection: lines.join('\n'),
    });
    setShowImport(false);
    setImportNotice('Saved as a new private page in your Journal (existing entries untouched).');
    window.setTimeout(() => setImportNotice(null), 3500);
  };

  return (
    <div className="h-full flex flex-col md:flex-row min-h-0">
      {/* Left list */}
      <aside
        className={`${
          activeRoom ? 'hidden md:flex' : 'flex'
        } md:w-76 border-r mp-border-subtle mp-surface flex-col shrink-0 min-h-0`}
      >
        <div className="p-3 border-b mp-border-subtle flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider mp-muted">Trading Sessions</h2>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg mp-green-bg mp-green-border border text-[11px] font-semibold cursor-pointer"
          >
            <Plus className="w-3 h-3" /> New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {sessions.length === 0 ? (
            <div className="p-4 text-center text-xs mp-muted space-y-1">
              <Users className="w-5 h-5 mp-faint mx-auto" />
              <p>No collaborative rooms yet.</p>
              <p className="text-[11px] mp-faint">Create a private session and invite friends to review setups together.</p>
            </div>
          ) : (
            sessions.map((room) => {
              const invitedOnly = !room.participantIds.includes(profile.ownerId);
              const active = room.id === selectedId;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setSelectedId(room.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                    active ? 'mp-green-bg mp-green-border' : 'mp-border mp-surface-2 hover:mp-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold mp-text truncate">{room.title}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-md border shrink-0 ${
                        invitedOnly
                          ? 'mp-green-bg mp-green-border'
                          : room.status === 'active'
                          ? 'mp-green border-transparent'
                          : 'mp-muted mp-border'
                      }`}
                    >
                      {invitedOnly ? 'Invited' : room.status}
                    </span>
                  </div>
                  <div className="text-[11px] mp-muted">
                    {room.instrument} · {room.marketSession}
                  </div>
                  <div className="text-[10px] mp-faint">
                    Host @{room.hostUsername} · {room.participantIds.length} member{room.participantIds.length === 1 ? '' : 's'}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {showCreate ? (
          <form onSubmit={handleCreateSession} className="max-w-xl mx-auto w-full p-4 md:p-6 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Start a private Trading Session</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1.5 mp-muted cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium mp-text">Session title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="London Open Gold Review"
                className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium mp-text">Primary instrument</label>
                <input
                  type="text"
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium mp-text">Market session</label>
                <select
                  value={marketSession}
                  onChange={(e) => setMarketSession(e.target.value as TradingSessionRoom['marketSession'])}
                  className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                >
                  <option value="Asian">Asian</option>
                  <option value="London">London</option>
                  <option value="New York">New York</option>
                  <option value="London-NY Overlap">London-NY Overlap</option>
                  <option value="Custom">Custom</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium mp-text">Focus / agenda</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Review HTF bias, areas of interest, and shared risk checklist…"
                className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text resize-none focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium mp-text">Invite accepted friends</label>
              {friendships.length === 0 ? (
                <p className="text-[11px] mp-faint">You can start solo now and invite friends once connected.</p>
              ) : (
                <div className="space-y-1.5">
                  {friendships.map((f) => {
                    const fuid = f.memberIds.find((id) => id !== profile.ownerId) || '';
                    const checked = inviteUids.includes(fuid);
                    return (
                      <label
                        key={f.id}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setInviteUids((prev) =>
                              prev.includes(fuid) ? prev.filter((id) => id !== fuid) : [...prev, fuid]
                            )
                          }
                          className="accent-emerald-600"
                        />
                        <span className="mp-text font-medium">{f.memberDisplayNames[fuid]}</span>
                        <span className="mp-muted">@{f.memberUsernames[fuid]}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
            >
              Create private room
            </button>
          </form>
        ) : !activeRoom ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2">
            <Users className="w-8 h-8 mp-faint" />
            <p className="text-sm font-medium mp-text">Collaborate in real time with trusted friends</p>
            <p className="text-xs mp-muted max-w-sm">
              Share charts, voice notes, market bias, and verify every trade together with a per-participant shared checklist.
            </p>
          </div>
        ) : !isParticipant ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold mp-text">{activeRoom.title}</h3>
              <p className="text-xs mp-muted">
                @{activeRoom.hostUsername} invited you to collaborate on {activeRoom.instrument} ({activeRoom.marketSession}).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => acceptSessionInvite(activeRoom, profile)}
                className="px-4 py-2 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
              >
                Accept &amp; Join
              </button>
              <button
                type="button"
                onClick={() => {
                  declineSessionInvite(activeRoom, profile.ownerId);
                  setSelectedId(null);
                }}
                className="px-4 py-2 rounded-xl border mp-border text-xs mp-muted cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Room header */}
            <div className="px-4 py-3 border-b mp-border-subtle mp-surface space-y-2.5 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="md:hidden px-2 py-1 rounded-lg border mp-border text-xs mp-muted cursor-pointer"
                  >
                    Back
                  </button>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold mp-text truncate">{activeRoom.title}</h3>
                    <div className="text-[11px] mp-muted">
                      {activeRoom.instrument} · {activeRoom.marketSession} ·{' '}
                      {activeRoom.participantIds
                        .map((uid) => `@${activeRoom.participantUsernames[uid] || 'trader'}`)
                        .join(', ')}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowImport(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border mp-border mp-surface-2 text-[11px] mp-text cursor-pointer"
                  >
                    <BookPlus className="w-3.5 h-3.5 mp-green" /> Import to Journal
                  </button>
                  {activeRoom.hostId === profile.ownerId && activeRoom.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => updateSessionBoard(activeRoom.id, { status: 'ended' })}
                      className="px-2.5 py-1.5 rounded-lg border mp-border text-[11px] mp-muted hover:mp-red cursor-pointer"
                    >
                      End session
                    </button>
                  )}
                </div>
              </div>

              {importNotice && (
                <div className="text-[11px] mp-green px-2.5 py-1 rounded-lg mp-green-bg border mp-green-border">
                  {importNotice}
                </div>
              )}

              <VoiceRoomPanel session={activeRoom} profile={profile} />

              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['discussion', 'Discussion'],
                    ['checklist', `Shared Checklist${unresolvedCount > 0 ? ` (${unresolvedCount} open)` : ''}`],
                    ['board', 'Analysis Board'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRoomSubTab(id)}
                    className={`px-3 py-1 rounded-lg border text-xs cursor-pointer ${
                      roomSubTab === id
                        ? 'mp-green-bg mp-green-border font-semibold'
                        : 'mp-border mp-surface-2 mp-muted'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {roomSubTab === 'discussion' && (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {messages.length === 0 ? (
                    <p className="text-xs mp-muted text-center py-8">
                      No messages yet. Post market bias, areas of interest, charts, or voice notes.
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div key={m.id} className="mp-surface border mp-border rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold mp-text">{m.authorDisplayName}</span>
                            <span className="mp-muted">@{m.authorUsername}</span>
                            <span className="px-1.5 py-0.5 rounded border mp-border mp-surface-2 mp-faint capitalize text-[10px]">
                              {m.kind}
                            </span>
                          </div>
                          <span className="mp-faint">{formatRelativeTime(m.createdAt)}</span>
                        </div>
                        <p className="text-xs mp-text whitespace-pre-wrap leading-relaxed">{m.text}</p>
                        {(m.media || []).map((item) =>
                          item.kind === 'image' ? (
                            <SharedMediaImage
                              key={item.id}
                              item={item}
                              compact
                              onOpenLightbox={(url, meta) =>
                                setLightbox({ url, meta: communityMediaToAttachmentMeta(meta), label: meta.name })
                              }
                            />
                          ) : (
                            <SharedMediaAudio key={item.id} item={item} />
                          )
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="p-3 border-t mp-border-subtle mp-surface space-y-2 shrink-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {MSG_KINDS.map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setMsgKind(k.id)}
                        className={`px-2 py-0.5 rounded-md border text-[10px] cursor-pointer ${
                          msgKind === k.id ? 'mp-green-bg mp-green-border font-semibold' : 'mp-border mp-surface-2 mp-muted'
                        }`}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="p-2 rounded-xl border mp-border mp-surface-2 mp-muted cursor-pointer" title="Attach chart">
                      <ImageIcon className="w-4 h-4" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleAttachChart(e.target.files?.[0])}
                      />
                    </label>
                    <SimpleVoiceRecorderButton onRecorded={handleVoiceNote} label="" />
                    <input
                      type="text"
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSendRoomMsg();
                        }
                      }}
                      placeholder={`Share ${msgKind} note…`}
                      className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendRoomMsg()}
                      className="px-3.5 py-2 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}

            {roomSubTab === 'checklist' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="rounded-xl border mp-border mp-surface-2 px-3 py-2 text-[11px] mp-muted flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 mp-green shrink-0 mt-0.5" />
                  <span>
                    Every participant acknowledges items individually. Checking an item never marks it complete for anyone else and never places a trade.
                  </span>
                </div>

                <div className="space-y-2">
                  {checklist.map((item) => {
                    const myChecked = Boolean(myAck?.itemStates?.[item.id]);
                    const confirmedBy = activeRoom.participantIds
                      .filter((uid) => acks.find((a) => a.uid === uid)?.itemStates?.[item.id])
                      .map((uid) => `@${activeRoom.participantUsernames[uid] || 'trader'}`);
                    const pendingBy = activeRoom.participantIds
                      .filter((uid) => !acks.find((a) => a.uid === uid)?.itemStates?.[item.id])
                      .map((uid) => `@${activeRoom.participantUsernames[uid] || 'trader'}`);

                    return (
                      <div key={item.id} className="mp-surface border mp-border rounded-xl p-3 space-y-1.5">
                        <button
                          type="button"
                          onClick={() => toggleChecklistAck(activeRoom.id, profile, myAck, item.id)}
                          className="w-full text-left flex items-start gap-2.5 cursor-pointer"
                        >
                          {myChecked ? (
                            <CheckCircle2 className="w-4 h-4 mp-green shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 mp-muted shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium mp-text">{item.label}</div>
                            <div className="text-[10px] mp-faint capitalize mt-0.5">{item.category}</div>
                          </div>
                        </button>
                        <div className="pl-6 flex flex-wrap gap-x-4 gap-y-1 text-[10px]">
                          {confirmedBy.length > 0 && (
                            <span className="mp-green">Checked: {confirmedBy.join(', ')}</span>
                          )}
                          {pendingBy.length > 0 && (
                            <span className="mp-muted">Pending: {pendingBy.join(', ')}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCheckLabel}
                    onChange={(e) => setNewCheckLabel(e.target.value)}
                    placeholder="Add shared checklist item…"
                    className="flex-1 px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newCheckLabel.trim()) return;
                      await addSessionChecklistItem(
                        activeRoom.id,
                        profile,
                        newCheckLabel,
                        'setup',
                        checklist.length
                      );
                      setNewCheckLabel('');
                    }}
                    className="px-3.5 py-2 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}

            {roomSubTab === 'board' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {(
                  [
                    ['marketBias', 'Shared Market Bias', 'HTF structure and directional lean…'],
                    ['areasOfInterest', 'Areas of Interest (AOI)', 'Key supply/demand zones, liquidity pools, or levels…'],
                    ['entryConditions', 'Entry Conditions', 'What confirmation must appear before anyone acts?'],
                    ['invalidationConditions', 'Invalidation Conditions', 'What clearly invalidates this idea?'],
                    ['observations', 'Session Observations & Review', 'Group notes, emotional pace, lessons learned…'],
                  ] as const
                ).map(([key, label, placeholder]) => (
                  <div key={key} className="space-y-1">
                    <label className="text-xs font-medium mp-text">{label}</label>
                    <textarea
                      rows={key === 'observations' ? 4 : 2}
                      value={boardDraft[key]}
                      onChange={(e) => setBoardDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                      placeholder={placeholder}
                      className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text resize-none focus:outline-none"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => updateSessionBoard(activeRoom.id, boardDraft)}
                  className="px-4 py-2 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
                >
                  Save shared board
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {showImport && activeRoom && (
        <ImportSessionModal
          room={activeRoom}
          onClose={() => setShowImport(false)}
          onImport={handleImportToJournal}
        />
      )}

      {lightbox && (
        <ScreenshotLightbox items={[lightbox]} initialIndex={0} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}

function ImportSessionModal({
  room,
  onClose,
  onImport,
}: {
  room: TradingSessionRoom;
  onClose: () => void;
  onImport: (sel: { bias: boolean; aoi: boolean; obs: boolean; checklist: boolean }) => void;
}) {
  const [bias, setBias] = useState(true);
  const [aoi, setAoi] = useState(true);
  const [obs, setObs] = useState(true);
  const [checklist, setChecklist] = useState(true);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 mp-backdrop-enter" onClick={onClose} />
      <div className="relative w-full max-w-md mp-surface border mp-border rounded-2xl p-5 mp-shadow mp-panel-enter space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Import session notes to private Journal</h3>
          <button type="button" onClick={onClose} className="p-1 mp-muted cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs mp-muted">
          Creates a new private note in your Journal referencing <strong>{room.title}</strong>. None of your existing journal entries will be overwritten.
        </p>
        <div className="space-y-2 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={bias} onChange={(e) => setBias(e.target.checked)} className="accent-emerald-600" />
            <span>Market bias</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={aoi} onChange={(e) => setAoi(e.target.checked)} className="accent-emerald-600" />
            <span>Areas of interest, entry &amp; invalidation</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={obs} onChange={(e) => setObs(e.target.checked)} className="accent-emerald-600" />
            <span>Session observations</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={checklist} onChange={(e) => setChecklist(e.target.checked)} className="accent-emerald-600" />
            <span>Your checklist acknowledgements</span>
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl border mp-border text-xs mp-muted cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onImport({ bias, aoi, obs, checklist })}
            className="px-4 py-1.5 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
          >
            Import as new page
          </button>
        </div>
      </div>
    </div>
  );
}
