import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Square, Trash2, Upload, Download, Edit3, Check, FileText } from 'lucide-react';
import type { RecordingMoment, VoiceNoteMeta } from '../types/mindpip';
import { blobToBase64, deleteMediaBlob, getMediaBlob, saveMediaBlob } from '../lib/mediaVault';
import { formatBytes, formatDuration } from '../lib/format';
import { makeId } from '../lib/firebase';

interface VoiceRecorderProps {
  entryId: string;
  voiceNotes: VoiceNoteMeta[];
  onChange: (next: VoiceNoteMeta[]) => void;
  defaultAiConsent?: boolean;
}

const MOMENTS: RecordingMoment[] = ['Before Trading', 'During Trade', 'After Trading'];

export function VoiceRecorder({ entryId, voiceNotes, onChange, defaultAiConsent = false }: VoiceRecorderProps) {
  const [moment, setMoment] = useState<RecordingMoment>('After Trading');
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [transcribingId, setTranscribingId] = useState<string | null>(null);
  const [consentMap, setConsentMap] = useState<Record<string, boolean>>({});
  const [waveLevels, setWaveLevels] = useState<number[]>(() => Array(28).fill(0.14));

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioUrlsRef = useRef<Record<string, string>>({});
  const elapsedRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const recStateRef = useRef<'idle' | 'recording' | 'paused'>('idle');

  useEffect(() => {
    recStateRef.current = recState;
  }, [recState]);

  const stopWaveform = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setWaveLevels(Array(28).fill(0.14));
  };

  const startWaveform = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (recStateRef.current === 'recording' && analyserRef.current) {
          analyserRef.current.getByteFrequencyData(data);
          const bars: number[] = [];
          for (let i = 0; i < 28; i++) {
            const idx = Math.floor((i / 28) * Math.min(data.length, 28));
            const norm = Math.max(0.12, Math.min(1, data[idx] / 210));
            bars.push(norm);
          }
          setWaveLevels(bars);
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // gracefully keep calm flat bars if AudioContext is unavailable
    }
  };

  // Load persisted audio blobs from IndexedDB / cloud vault for playback
  useEffect(() => {
    let active = true;
    (async () => {
      const next: Record<string, string> = {};
      for (const vn of voiceNotes) {
        if (audioUrlsRef.current[vn.id]) {
          next[vn.id] = audioUrlsRef.current[vn.id];
          continue;
        }
        try {
          const blob = await getMediaBlob(vn.vaultKey);
          if (blob && active) {
            next[vn.id] = URL.createObjectURL(blob);
          }
        } catch {
          // ignore vault read error
        }
      }
      if (active) {
        audioUrlsRef.current = { ...audioUrlsRef.current, ...next };
        setAudioUrls((prev) => ({ ...prev, ...next }));
      }
    })();
    return () => {
      active = false;
    };
  }, [voiceNotes]);

  // Cleanup recorder, waveform, and object URLs on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {});
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      Object.values(audioUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const stopTimer = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Microphone recording is not supported in this browser. You can upload an audio file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';
      const rec = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stopTimer();
        stopWaveform();
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const baseMime = mimeType.split(';')[0];
        const blob = new Blob(chunksRef.current, { type: baseMime });
        const id = makeId('vn');
        const vaultKey = `${entryId}_${id}`;
        try {
          await saveMediaBlob(vaultKey, blob);
          const url = URL.createObjectURL(blob);
          audioUrlsRef.current[id] = url;
          setAudioUrls((prev) => ({ ...prev, [id]: url }));
          const meta: VoiceNoteMeta = {
            id,
            label: `${moment} — ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
            moment,
            durationSec: Math.max(1, elapsedRef.current),
            mimeType: baseMime,
            sizeBytes: blob.size,
            recordedAt: new Date().toISOString(),
            vaultKey,
          };
          onChange([...voiceNotes, meta]);
        } catch {
          setError('Could not back up audio recording to the cloud.');
        }
        setRecState('idle');
        setElapsed(0);
        elapsedRef.current = 0;
      };
      recorderRef.current = rec;
      elapsedRef.current = 0;
      setElapsed(0);
      rec.start(250);
      setRecState('recording');
      recStateRef.current = 'recording';
      startWaveform(stream);
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
      }, 1000);
    } catch {
      setError('Microphone permission denied. Allow microphone access or upload an existing audio file.');
    }
  };

  const pauseRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') {
      rec.pause();
      stopTimer();
      setRecState('paused');
    }
  };

  const resumeRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'paused') {
      rec.resume();
      setRecState('recording');
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
      }, 1000);
    }
  };

  const stopRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  };

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('audio/')) {
      setError('Please select a valid audio file (MP3, WAV, M4A, WebM, OGG).');
      return;
    }
    const id = makeId('vn');
    const vaultKey = `${entryId}_${id}`;
    try {
      await saveMediaBlob(vaultKey, file);
      const url = URL.createObjectURL(file);
      audioUrlsRef.current[id] = url;
      setAudioUrls((prev) => ({ ...prev, [id]: url }));
      let durationSec = 0;
      try {
        const audio = document.createElement('audio');
        audio.src = url;
        await new Promise<void>((resolve) => {
          audio.onloadedmetadata = () => {
            if (Number.isFinite(audio.duration)) durationSec = Math.round(audio.duration);
            resolve();
          };
          audio.onerror = () => resolve();
          window.setTimeout(resolve, 1500);
        });
      } catch {
        // fallback 0
      }
      const meta: VoiceNoteMeta = {
        id,
        label: file.name.replace(/\.[^.]+$/, '').slice(0, 80) || `${moment} audio`,
        moment,
        durationSec,
        mimeType: file.type || 'audio/mpeg',
        sizeBytes: file.size,
        recordedAt: new Date().toISOString(),
        vaultKey,
      };
      onChange([...voiceNotes, meta]);
    } catch {
      setError('Could not store uploaded audio file.');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDelete = async (vn: VoiceNoteMeta) => {
    try {
      await deleteMediaBlob(vn.vaultKey);
    } catch {
      // ignore
    }
    if (audioUrlsRef.current[vn.id]) {
      URL.revokeObjectURL(audioUrlsRef.current[vn.id]);
      delete audioUrlsRef.current[vn.id];
    }
    onChange(voiceNotes.filter((x) => x.id !== vn.id));
  };

  const handleRenameSave = (id: string) => {
    const trimmed = editLabel.trim().slice(0, 100);
    if (trimmed) {
      onChange(voiceNotes.map((x) => (x.id === id ? { ...x, label: trimmed } : x)));
    }
    setEditingId(null);
  };

  const handleDownload = async (vn: VoiceNoteMeta) => {
    const blob = await getMediaBlob(vn.vaultKey);
    if (!blob) {
      setError('Audio binary could not be retrieved from the cloud right now.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const ext = vn.mimeType.includes('mp4') ? 'm4a' : vn.mimeType.includes('wav') ? 'wav' : vn.mimeType.includes('mpeg') ? 'mp3' : 'webm';
    a.download = `${vn.label.replace(/[^a-zA-Z0-9_-]/g, '_')}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleTranscribe = async (vn: VoiceNoteMeta) => {
    const allowed = consentMap[vn.id] ?? defaultAiConsent;
    if (!allowed) {
      setError('Check the consent box for this clip before running AI transcription.');
      return;
    }
    setError(null);
    setTranscribingId(vn.id);
    try {
      const blob = await getMediaBlob(vn.vaultKey);
      if (!blob) {
        throw new Error('Audio recording could not be retrieved from cloud storage.');
      }
      const audioBase64 = await blobToBase64(blob);
      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consentGranted: true,
          audioBase64,
          mimeType: vn.mimeType || blob.type || 'audio/webm',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Transcription failed.');
      }
      onChange(
        voiceNotes.map((item) =>
          item.id === vn.id
            ? {
                ...item,
                transcript: String(data.transcript || '').trim(),
                transcriptModel: data.model || 'gemini-3.5-transcribe',
                consentForAi: true,
              }
            : item
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not transcribe voice note.');
    } finally {
      setTranscribingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl mp-surface-2">
          {MOMENTS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMoment(m)}
              disabled={recState !== 'idle'}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                moment === m ? 'mp-surface mp-text mp-shadow-sm' : 'mp-muted hover:mp-text'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {recState === 'idle' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl mp-shadow-sm hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
              style={{ backgroundColor: 'var(--mp-green)', color: '#fff' }}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Record voice note</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl mp-surface-2 hover:opacity-85 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload audio</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files?.[0])}
            />
          </div>
        )}
      </div>

      {/* Live Waveform Recording Stage */}
      {recState !== 'idle' && (
        <div className="mp-panel-enter p-4 rounded-2xl mp-surface border mp-border flex flex-wrap items-center justify-between gap-4 mp-shadow-sm">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${recState === 'recording' ? 'animate-pulse' : 'opacity-50'}`}
              style={{ backgroundColor: 'var(--mp-red)' }}
            />
            <div className="shrink-0">
              <p className="text-xs font-mono font-semibold tabular-nums mp-text">
                {recState === 'paused' ? 'Paused' : 'Recording'} · {formatDuration(elapsed)}
              </p>
              <p className="text-[11px] mp-faint">{moment}</p>
            </div>
            <div className="flex items-center gap-[3px] h-9 flex-1 min-w-[100px] max-w-[260px]" aria-hidden="true">
              {waveLevels.map((lvl, idx) => (
                <span
                  key={idx}
                  className="flex-1 rounded-full transition-transform duration-75"
                  style={{
                    height: '100%',
                    transform: `scaleY(${recState === 'recording' ? lvl : 0.16})`,
                    backgroundColor: recState === 'recording' ? 'var(--mp-green)' : 'var(--mp-text-faint)',
                    opacity: recState === 'recording' ? 0.45 + lvl * 0.55 : 0.35,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {recState === 'recording' ? (
              <button
                type="button"
                onClick={pauseRecording}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg mp-surface-2 hover:opacity-85 cursor-pointer"
                aria-label="Pause recording"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={resumeRecording}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg mp-green-bg hover:opacity-85 cursor-pointer"
                aria-label="Resume recording"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume</span>
              </button>
            )}
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg mp-red-bg hover:opacity-85 cursor-pointer"
              aria-label="Stop and save recording"
            >
              <Square className="w-3 h-3" />
              <span>Stop &amp; save</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="px-3.5 py-2.5 text-xs rounded-xl mp-red-bg">
          {error}
        </div>
      )}

      {voiceNotes.length === 0 ? (
        <p className="text-xs mp-faint py-3 border-t mp-border-subtle">
          No voice notes attached yet. Record your preparation, mid-trade urges, or immediate post-trade reflection. Original audio stays untouched and syncs to your cloud account.
        </p>
      ) : (
        <div className="divide-y mp-border-subtle border-t mp-border-subtle">
          {voiceNotes.map((vn) => {
            const url = audioUrls[vn.id];
            return (
              <div key={vn.id} className="py-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {editingId === vn.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleRenameSave(vn.id)}
                          className="text-xs px-2.5 py-1 rounded-lg border border-transparent mp-surface-2 mp-text w-full max-w-xs"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSave(vn.id)}
                          className="p-1 mp-green cursor-pointer"
                          aria-label="Save name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium truncate">{vn.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(vn.id);
                            setEditLabel(vn.label);
                          }}
                          className="mp-faint hover:mp-text cursor-pointer"
                          aria-label="Rename voice note"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    <p className="text-[11px] mp-faint font-mono mt-0.5 tabular-nums">
                      {vn.moment} · {vn.durationSec > 0 ? formatDuration(vn.durationSec) : 'Audio'} · {formatBytes(vn.sizeBytes)} · {new Date(vn.recordedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDownload(vn)}
                      className="p-1.5 rounded-lg hover:mp-surface-2 mp-muted cursor-pointer"
                      aria-label="Download original audio"
                      title="Download original audio"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(vn)}
                      className="p-1.5 rounded-lg hover:mp-surface-2 mp-red cursor-pointer"
                      aria-label="Delete voice note"
                      title="Delete voice note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {url ? (
                  <audio controls src={url} className="w-full h-9 rounded-lg" preload="metadata" />
                ) : (
                  <p className="text-[11px] mp-faint italic">
                    Restoring audio from cloud backup…
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                  <label className="inline-flex items-center gap-1.5 mp-muted cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={consentMap[vn.id] ?? defaultAiConsent}
                      onChange={(e) => setConsentMap((prev) => ({ ...prev, [vn.id]: e.target.checked }))}
                      className="accent-emerald-600"
                    />
                    <span>Allow optional AI transcription</span>
                  </label>
                  <button
                    type="button"
                    disabled={transcribingId === vn.id || !(consentMap[vn.id] ?? defaultAiConsent)}
                    onClick={() => handleTranscribe(vn)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg mp-surface-2 hover:opacity-85 disabled:opacity-45 font-medium cursor-pointer"
                  >
                    <FileText className="w-3 h-3 mp-green" />
                    <span>{transcribingId === vn.id ? 'Transcribing…' : vn.transcript ? 'Re-transcribe' : 'Transcribe'}</span>
                  </button>
                </div>

                {vn.transcript && (
                  <div className="p-3.5 rounded-xl mp-surface-2 space-y-1">
                    <p className="text-[11px] font-mono mp-faint">
                      Transcript {vn.transcriptModel ? `· ${vn.transcriptModel}` : ''} (original audio preserved)
                    </p>
                    <p className="text-xs leading-relaxed mp-text whitespace-pre-wrap">{vn.transcript}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
