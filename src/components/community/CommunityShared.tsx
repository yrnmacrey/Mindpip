import { useEffect, useRef, useState } from 'react';
import { Download, Flag, Maximize2, Mic, Paperclip, Square, Volume2, X } from 'lucide-react';
import { AVATAR_PRESETS, type CommunityMediaItem } from '../../types/community';
import { getSharedMediaUrl } from '../../lib/sharedMediaVault';
import { submitContentReport } from '../../lib/communityService';

export function TraderAvatar({
  displayName,
  avatarUrl,
  preset = 'emerald',
  size = 'md',
  ring = false,
}: {
  displayName: string;
  avatarUrl?: string;
  preset?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  ring?: boolean;
}) {
  const sizeClass =
    size === 'xs'
      ? 'w-6 h-6 text-[10px]'
      : size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
      ? 'w-12 h-12 text-base'
      : size === 'xl'
      ? 'w-16 h-16 text-xl'
      : size === '2xl'
      ? 'w-24 h-24 sm:w-28 sm:h-28 text-3xl'
      : 'w-9 h-9 text-sm';

  const bg = AVATAR_PRESETS.find((p) => p.id === preset)?.bg ?? 'bg-emerald-600';
  const initials = (displayName || 'T')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const inner = avatarUrl ? (
    <img
      src={avatarUrl}
      alt={displayName}
      referrerPolicy="no-referrer"
      className={`${sizeClass} rounded-full object-cover ${ring ? 'border-2 border-[color:var(--mp-bg)]' : 'border mp-border'} shrink-0`}
    />
  ) : (
    <div
      className={`${sizeClass} ${bg} text-white rounded-full font-semibold flex items-center justify-center shrink-0 select-none ${ring ? 'border-2 border-[color:var(--mp-bg)]' : ''}`}
    >
      {initials || 'T'}
    </div>
  );

  if (!ring) return inner;

  return (
    <div
      className="p-[3px] rounded-full shrink-0"
      style={{
        background: 'linear-gradient(135deg, #089981 0%, #10b981 45%, #34d399 100%)',
      }}
    >
      {inner}
    </div>
  );
}

export function SharedMediaImage({
  item,
  onOpenLightbox,
  compact = false,
}: {
  item: CommunityMediaItem;
  onOpenLightbox?: (url: string, item: CommunityMediaItem) => void;
  compact?: boolean;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getSharedMediaUrl(item.mediaKey).then((resolved) => {
      if (!active) return;
      if (resolved) setUrl(resolved);
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [item.mediaKey]);

  if (failed) {
    return (
      <div className="rounded-xl border mp-border mp-surface-2 px-3 py-4 text-xs mp-muted text-center">
        Attachment unavailable ({item.name})
      </div>
    );
  }

  if (!url) {
    return (
      <div
        className={`rounded-xl border mp-border mp-surface-2 animate-pulse ${
          compact ? 'h-32' : 'h-60'
        }`}
      />
    );
  }

  return (
    <div className="relative group rounded-xl overflow-hidden border mp-border bg-black/20">
      <img
        src={url}
        alt={item.caption || item.name}
        onClick={() => onOpenLightbox?.(url, item)}
        className={`w-full block object-contain cursor-zoom-in ${
          compact ? 'max-h-56' : 'max-h-[540px]'
        }`}
      />
      {onOpenLightbox && (
        <button
          type="button"
          onClick={() => onOpenLightbox(url, item)}
          className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/65 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          aria-label="Open full-width view"
          title="Expand screenshot"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      )}
      {item.caption && (
        <div className="px-3 py-1.5 text-[11px] mp-muted mp-surface-2 border-t mp-border-subtle">
          {item.caption}
        </div>
      )}
    </div>
  );
}

export function SharedMediaAudio({ item }: { item: CommunityMediaItem }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getSharedMediaUrl(item.mediaKey).then((resolved) => {
      if (!active) return;
      if (resolved) setUrl(resolved);
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [item.mediaKey]);

  if (failed) {
    return (
      <div className="rounded-xl border mp-border mp-surface-2 px-3 py-2 text-xs mp-muted">
        Voice note unavailable
      </div>
    );
  }

  return (
    <div className="rounded-xl border mp-border mp-surface-2 px-3 py-2 flex items-center gap-2.5">
      <Volume2 className="w-4 h-4 mp-green shrink-0" />
      {url ? (
        <audio controls src={url} className="w-full h-8" preload="metadata" />
      ) : (
        <span className="text-xs mp-muted">Loading voice note…</span>
      )}
      {item.durationSec ? (
        <span className="text-[11px] mp-faint tabular-nums shrink-0">{item.durationSec}s</span>
      ) : null}
    </div>
  );
}

export function SharedMediaFile({ item }: { item: CommunityMediaItem }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    if (url) {
      const a = document.createElement('a');
      a.href = url;
      a.download = item.name || 'attachment';
      a.click();
      return;
    }
    setLoading(true);
    try {
      const resolved = await getSharedMediaUrl(item.mediaKey);
      if (resolved) {
        setUrl(resolved);
        const a = document.createElement('a');
        a.href = resolved;
        a.download = item.name || 'attachment';
        a.click();
      }
    } finally {
      setLoading(false);
    }
  };

  const sizeKb = Math.max(1, Math.round((item.sizeBytes || 0) / 1024));
  const sizeLabel = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;

  return (
    <button
      type="button"
      onClick={() => void handleDownload()}
      className="w-full min-w-[200px] max-w-[300px] rounded-xl border mp-border bg-black/5 dark:bg-black/25 px-3 py-2.5 flex items-center gap-2.5 text-left hover:opacity-90 cursor-pointer transition-opacity"
    >
      <div className="w-8 h-8 rounded-lg mp-green-bg flex items-center justify-center shrink-0">
        <Paperclip className="w-4 h-4 mp-green" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium truncate">{item.name}</div>
        <div className="text-[10.5px] mp-faint tabular-nums">
          {loading ? 'Preparing…' : `${sizeLabel} · Document`}
        </div>
      </div>
      <Download className="w-4 h-4 mp-muted shrink-0" />
    </button>
  );
}

export function SimpleVoiceRecorderButton({
  onRecorded,
  disabled,
  label = 'Voice',
}: {
  onRecorded: (blob: Blob, durationSec: number) => void;
  disabled?: boolean;
  label?: string;
}) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recRef.current && recRef.current.state !== 'inactive') {
        recRef.current.stop();
      }
    };
  }, []);

  const start = async () => {
    setErr(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErr('Microphone recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const duration = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        if (blob.size > 0) onRecorded(blob, duration);
      };
      rec.start();
      recRef.current = rec;
      startedAtRef.current = Date.now();
      setElapsed(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setElapsed(Math.round((Date.now() - startedAtRef.current) / 1000));
      }, 500);
    } catch {
      setErr('Microphone permission denied.');
    }
  };

  const stop = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recRef.current && recRef.current.state !== 'inactive') {
      recRef.current.stop();
    }
    setRecording(false);
  };

  const iconOnly = !label && !recording;

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={recording ? stop : start}
        aria-label={recording ? `Stop recording (${elapsed}s)` : label || 'Record voice note'}
        title={recording ? `Stop (${elapsed}s)` : label || 'Record voice note'}
        className={
          iconOnly
            ? 'w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-50'
            : `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                recording
                  ? 'mp-red-bg border-[color:var(--mp-red)] font-semibold'
                  : 'mp-border mp-surface-2 mp-muted hover:mp-text'
              }`
        }
        style={iconOnly ? { backgroundColor: 'var(--mp-green)', color: '#fff' } : undefined}
      >
        {recording ? (
          <Square className="w-3 h-3" />
        ) : (
          <Mic className={iconOnly ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        )}
        {!iconOnly && <span>{recording ? `Stop (${elapsed}s)` : label}</span>}
      </button>
      {err && <span className="text-[11px] mp-red">{err}</span>}
    </div>
  );
}

const REPORT_REASONS = [
  'Spam or self-promotion',
  'Signal selling / financial scam',
  'Harassment or disrespect',
  'Misleading or fake trade claim',
  'Inappropriate content',
  'Privacy violation',
];

export function ReportModal({
  reporterId,
  reporterUsername,
  targetType,
  targetId,
  targetLabel,
  onClose,
}: {
  reporterId: string;
  reporterUsername: string;
  targetType: 'post' | 'comment' | 'user' | 'message' | 'community' | 'session';
  targetId: string;
  targetLabel: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      await submitContentReport({
        reporterId,
        reporterUsername,
        targetType,
        targetId,
        reason,
        details,
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit report.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 mp-backdrop-enter" onClick={onClose} />
      <div className="relative w-full max-w-md mp-surface border mp-border rounded-2xl p-5 mp-shadow mp-panel-enter space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 mp-red" />
            <h3 className="text-sm font-semibold">Report {targetLabel}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg mp-muted hover:mp-surface-2 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {done ? (
          <div className="space-y-3 py-2">
            <p className="text-xs mp-muted leading-relaxed">
              Thank you. Your report has been logged securely for review. Your private journal and account details were not shared.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <label className="block text-[11px] font-medium mp-muted">Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium mp-muted">Additional context (optional)</label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share any detail that helps moderate this fairly…"
                className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text resize-none focus:outline-none"
              />
            </div>
            {error && <p className="text-xs mp-red">{error}</p>}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-xl border mp-border text-xs mp-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={submit}
                className="px-3.5 py-1.5 rounded-xl mp-red-bg border border-[color:var(--mp-red)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Sending…' : 'Submit report'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
