import { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Lock,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AVATAR_PRESETS,
  SUGGESTED_INSTRUMENTS,
  TRADING_STYLES,
  type CommunityProfile,
  type ProfileVisibility,
} from '../../types/community';
import {
  checkUsernameAvailable,
  saveCommunityProfileAtomic,
  validateUsernameFormat,
} from '../../lib/communityService';
import { avatarFileToDataUrl } from '../../lib/sharedMediaVault';
import { TraderAvatar } from './CommunityShared';

export function ProfileEditorPanel({
  uid,
  initialDisplayName,
  existingProfile,
  onSaved,
  onCancel,
  onboarding = false,
}: {
  uid: string;
  initialDisplayName: string;
  existingProfile: CommunityProfile | null;
  onSaved: (profile: CommunityProfile) => void;
  onCancel?: () => void;
  onboarding?: boolean;
}) {
  const [username, setUsername] = useState(existingProfile?.username || '');
  const [displayName, setDisplayName] = useState(existingProfile?.displayName || initialDisplayName || '');
  const [bio, setBio] = useState(existingProfile?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(existingProfile?.avatarUrl);
  const [avatarPreset, setAvatarPreset] = useState(existingProfile?.avatarPreset || 'emerald');
  const [tradingStyle, setTradingStyle] = useState(existingProfile?.tradingStyle || TRADING_STYLES[0]);
  const [visibility, setVisibility] = useState<ProfileVisibility>(existingProfile?.visibility || 'public');
  const [instruments, setInstruments] = useState<string[]>(existingProfile?.favoriteInstruments || ['XAU/USD', 'EUR/USD']);
  const [customInstrument, setCustomInstrument] = useState('');
  const [interestsRaw, setInterestsRaw] = useState((existingProfile?.tradingInterests || ['Price Action', 'Psychology']).join(', '));

  const [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<'idle' | 'ok' | 'taken' | 'invalid'>('idle');
  const [availabilityMsg, setAvailabilityMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(!onboarding);

  useEffect(() => {
    const cleaned = username.trim().replace(/^@/, '');
    if (!cleaned) {
      setAvailability('idle');
      setAvailabilityMsg('');
      return;
    }
    const fmt = validateUsernameFormat(cleaned);
    if (fmt) {
      setAvailability('invalid');
      setAvailabilityMsg(fmt);
      return;
    }
    if (existingProfile && cleaned.toLowerCase() === existingProfile.usernameLower) {
      setAvailability('ok');
      setAvailabilityMsg('Your current username');
      return;
    }
    let active = true;
    const t = window.setTimeout(async () => {
      setChecking(true);
      try {
        const free = await checkUsernameAvailable(cleaned, uid);
        if (!active) return;
        setAvailability(free ? 'ok' : 'taken');
        setAvailabilityMsg(free ? `@${cleaned} is available` : `@${cleaned} is already taken`);
      } catch {
        if (!active) return;
        setAvailability('idle');
        setAvailabilityMsg('');
      } finally {
        if (active) setChecking(false);
      }
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [username, uid, existingProfile]);

  const toggleInstrument = (pair: string) => {
    setInstruments((prev) =>
      prev.includes(pair) ? prev.filter((p) => p !== pair) : [...prev, pair].slice(0, 20)
    );
  };

  const addCustomInstrument = () => {
    const val = customInstrument.trim().toUpperCase();
    if (!val) return;
    if (!instruments.includes(val)) setInstruments((prev) => [...prev, val].slice(0, 20));
    setCustomInstrument('');
  };

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await avatarFileToDataUrl(file);
      setAvatarUrl(dataUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = username.trim().replace(/^@/, '');
    const fmt = validateUsernameFormat(cleaned);
    if (fmt) {
      setError(fmt);
      return;
    }
    if (availability === 'taken') {
      setError('Please choose an available username.');
      return;
    }
    setSaving(true);
    try {
      const interests = interestsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);

      const saved = await saveCommunityProfileAtomic({
        uid,
        username: cleaned,
        displayName: displayName.trim() || cleaned,
        bio,
        avatarUrl,
        avatarPreset,
        favoriteInstruments: instruments,
        tradingInterests: interests,
        tradingStyle,
        visibility,
      });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your community profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-6 p-4 md:p-6">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight">
          {onboarding ? 'Set up your handle' : 'Edit community profile'}
        </h2>
        <p className="text-xs mp-muted leading-relaxed">
          {onboarding
            ? 'Pick a unique @username to start chatting. Everything else is optional and can be added later.'
            : 'Your private journal, psychology notes, account details, and email are never shared publicly.'}
        </p>
      </div>

      {/* Identity (Primary fast-start fields) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium mp-text">
            Unique username <span className="mp-faint font-normal">(case-insensitive)</span>
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs mp-muted">@</span>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/^@/, ''))}
              placeholder="TraderAlex"
              className="w-full pl-7 pr-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
            />
          </div>
          <div className="text-[11px] min-h-[16px]">
            {checking ? (
              <span className="mp-muted">Checking availability…</span>
            ) : availability === 'ok' ? (
              <span className="mp-green inline-flex items-center gap-1">
                <Check className="w-3 h-3" /> {availabilityMsg}
              </span>
            ) : availability === 'taken' || availability === 'invalid' ? (
              <span className="mp-red">{availabilityMsg}</span>
            ) : (
              <span className="mp-faint">Letters, numbers, underscores (3–30 chars)</span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium mp-text">Display name</label>
          <input
            type="text"
            required
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Alex Morgan"
            className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
          />
          <p className="text-[11px] mp-faint">Shown alongside your exact @username.</p>
        </div>
      </div>

      {/* Optional profile details toggle during onboarding */}
      {onboarding && (
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium mp-muted hover:mp-text cursor-pointer"
        >
          {showMore ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{showMore ? 'Hide optional details' : 'Customize photo, bio & trading style (optional)'}</span>
        </button>
      )}

      {showMore && (
        <div className="space-y-5">
          {/* Avatar row */}
          <div className="mp-surface border mp-border rounded-2xl p-4 flex flex-wrap items-center gap-4">
            <TraderAvatar
              displayName={displayName || username || 'Trader'}
              avatarUrl={avatarUrl}
              preset={avatarPreset}
              size="xl"
            />
            <div className="space-y-2 flex-1 min-w-[200px]">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs font-medium cursor-pointer hover:mp-text mp-muted">
                  <Camera className="w-3.5 h-3.5" />
                  <span>Upload photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(undefined)}
                    className="px-2.5 py-1.5 rounded-xl border mp-border text-xs mp-muted hover:mp-text cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] mp-faint mr-1">Color badge:</span>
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

          {/* Bio */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium mp-text">Short bio</label>
            <textarea
              rows={3}
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="What markets do you focus on, and what trading principles guide your process?"
              className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text resize-none focus:outline-none"
            />
          </div>

          {/* Style & Privacy */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium mp-text">Trading style</label>
              <select
                value={tradingStyle}
                onChange={(e) => setTradingStyle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
              >
                {TRADING_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium mp-text">Profile visibility</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVisibility('public')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs cursor-pointer ${
                visibility === 'public'
                  ? 'mp-green-bg mp-green-border font-semibold'
                  : 'mp-border mp-surface-2 mp-muted'
              }`}
            >
              <Globe className="w-3.5 h-3.5" /> Public
            </button>
            <button
              type="button"
              onClick={() => setVisibility('private')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs cursor-pointer ${
                visibility === 'private'
                  ? 'mp-green-bg mp-green-border font-semibold'
                  : 'mp-border mp-surface-2 mp-muted'
              }`}
            >
              <Lock className="w-3.5 h-3.5" /> Private
            </button>
          </div>
        </div>
      </div>

      {/* Instruments */}
      <div className="space-y-2">
        <label className="block text-xs font-medium mp-text">Favourite instruments</label>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_INSTRUMENTS.map((pair) => {
            const active = instruments.includes(pair);
            return (
              <button
                key={pair}
                type="button"
                onClick={() => toggleInstrument(pair)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                  active
                    ? 'mp-green-bg mp-green-border font-semibold'
                    : 'mp-border mp-surface-2 mp-muted hover:mp-text'
                }`}
              >
                {pair}
              </button>
            );
          })}
          {instruments
            .filter((p) => !(SUGGESTED_INSTRUMENTS as readonly string[]).includes(p))
            .map((pair) => (
              <button
                key={pair}
                type="button"
                onClick={() => toggleInstrument(pair)}
                className="px-2.5 py-1 rounded-lg border mp-green-bg mp-green-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {pair} <X className="w-3 h-3" />
              </button>
            ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={customInstrument}
            onChange={(e) => setCustomInstrument(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomInstrument();
              }
            }}
            placeholder="Add another instrument (e.g. GER40)"
            className="flex-1 px-3 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
          />
          <button
            type="button"
            onClick={addCustomInstrument}
            className="px-3 py-1.5 rounded-xl border mp-border mp-surface-2 text-xs mp-muted hover:mp-text cursor-pointer"
          >
            Add
          </button>
        </div>
      </div>

      {/* Interests */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium mp-text">Trading interests (comma-separated)</label>
        <input
          type="text"
          value={interestsRaw}
          onChange={(e) => setInterestsRaw(e.target.value)}
          placeholder="Market structure, Psychology, Risk management"
          className="w-full px-3 py-2 rounded-xl border mp-border mp-surface-2 text-xs mp-text focus:outline-none"
        />
      </div>
        </div>
      )}

      <div className="rounded-xl border mp-border mp-surface-2 px-3 py-2.5 flex items-start gap-2.5 text-[11px] mp-muted">
        <ShieldCheck className="w-4 h-4 mp-green shrink-0 mt-0.5" />
        <span>
          Privacy guarantee: Public profiles never show P&amp;L leaderboards, account balances, private journal pages, or email addresses.
        </span>
      </div>

      {error && <p className="text-xs mp-red">{error}</p>}

      <div className="flex items-center justify-end gap-2 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border mp-border text-xs mp-muted cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={saving || checking || availability === 'taken' || availability === 'invalid'}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl mp-green-bg mp-green-border border text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving…' : onboarding ? 'Join Community' : 'Save profile'}</span>
        </button>
      </div>
    </form>
  );
}
