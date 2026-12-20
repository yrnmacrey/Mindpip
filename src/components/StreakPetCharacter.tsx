import { useId } from 'react';
import type { PetMood } from '../lib/streakPet';

interface StreakPetCharacterProps {
  stage: number;
  mood?: PetMood;
  size?: number;
  pose?: 'idle' | 'walk' | 'wave' | 'peek' | 'nap' | 'bounce' | 'celebrate';
  lookX?: number; // -1 to 1 cursor gaze offset
  lookY?: number; // -1 to 1 cursor gaze offset
  showCushion?: boolean;
  reduceMotion?: boolean;
  className?: string;
}

/**
 * Original TradeMind plush companion character.
 * Soft mochi-like silhouette, oversized glossy expressive eyes with cursor gaze,
 * delicate botanical leaf-ears, rosy cheeks, tiny paws, and cohesive evolutions
 * across all 5 growth stages.
 */
export function StreakPetCharacter({
  stage,
  mood = 'happy',
  size = 92,
  pose = 'idle',
  lookX = 0,
  lookY = 0,
  showCushion = false,
  reduceMotion = false,
  className = '',
}: StreakPetCharacterProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const clampedX = Math.max(-1, Math.min(1, lookX)) * 2.4;
  const clampedY = Math.max(-1, Math.min(1, lookY)) * 1.9;

  // Plush fur radial palette gently deepens & glows as the companion grows
  const bodyColors =
    stage === 1
      ? { hi: '#f2fcf8', mid: '#c6eedf', lo: '#74cba9', stroke: '#0c6b58', ear: '#5ac89e', belly: '#fbfffd' }
      : stage === 2
        ? { hi: '#eefcf6', mid: '#b2e8d4', lo: '#5ec19c', stroke: '#0c6b58', ear: '#42b88d', belly: '#f9fffc' }
        : stage === 3
          ? { hi: '#eafbf5', mid: '#9ee2ca', lo: '#48b38c', stroke: '#095c4b', ear: '#2ea87e', belly: '#f6fefb' }
          : stage === 4
            ? { hi: '#e8faf4', mid: '#8fdcc2', lo: '#2ea581', stroke: '#084e40', ear: '#089981', belly: '#f5fefa' }
            : { hi: '#fff9ea', mid: '#98e2ca', lo: '#2fa682', stroke: '#084e40', ear: '#2bb591', belly: '#fffdf7' };

  const motionClass = reduceMotion
    ? ''
    : pose === 'walk'
      ? 'mp-pet-waddle'
      : pose === 'nap'
        ? 'mp-pet-sleep'
        : pose === 'bounce'
          ? 'mp-pet-bounce'
          : pose === 'celebrate'
            ? 'mp-pet-celebrate'
            : 'mp-pet-breathe';

  const isSleepy = mood === 'sleepy' || pose === 'nap';
  const isWaving = pose === 'wave' || mood === 'encouraging';
  const isCelebrating = mood === 'celebrating' || pose === 'celebrate';
  const isExcited = mood === 'excited' || isCelebrating;
  const isCurious = mood === 'curious';

  return (
    <svg
      width={size}
      height={showCushion ? Math.round(size * 1.06) : size}
      viewBox={showCushion ? '0 0 120 126' : '0 0 120 112'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`body_${uid}`} cx="38%" cy="30%" r="72%">
          <stop offset="0%" stopColor={bodyColors.hi} />
          <stop offset="56%" stopColor={bodyColors.mid} />
          <stop offset="100%" stopColor={bodyColors.lo} />
        </radialGradient>
        <radialGradient id={`ear_${uid}`} cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#a7f3d0" />
          <stop offset="100%" stopColor={bodyColors.ear} />
        </radialGradient>
        <radialGradient id={`eye_${uid}`} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#263142" />
          <stop offset="68%" stopColor="#121821" />
          <stop offset="100%" stopColor="#090c12" />
        </radialGradient>
        <radialGradient id={`cheek_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fb929e" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#fb929e" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`cushion_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--mp-pet-cushion)" />
          <stop offset="100%" stopColor="var(--mp-pet-cushion-rim)" />
        </linearGradient>
      </defs>

      {/* Cozy Woven Resting Cushion */}
      {showCushion && (
        <g>
          <ellipse cx="60" cy="112" rx="49" ry="11" fill="#000" fillOpacity="0.16" />
          <ellipse
            cx="60"
            cy="104"
            rx="46"
            ry="15"
            fill={`url(#cushion_${uid})`}
            stroke="var(--mp-pet-cushion-rim)"
            strokeWidth="2"
          />
          <ellipse
            cx="60"
            cy="101"
            rx="38"
            ry="9.5"
            fill="none"
            stroke="#d4a76a"
            strokeOpacity="0.38"
            strokeWidth="1.2"
            strokeDasharray="3 4"
          />
          {/* Tiny gold tassel corners */}
          <circle cx="15" cy="105" r="3" fill="#d4a76a" fillOpacity="0.65" />
          <circle cx="105" cy="105" r="3" fill="#d4a76a" fillOpacity="0.65" />
        </g>
      )}

      {/* Animated Character Body Group */}
      <g className={motionClass}>
        {/* Ground contact shadow when no cushion */}
        {!showCushion && (
          <ellipse cx="60" cy="101" rx={stage >= 3 ? 28 : 22} ry="5.5" fill="#089981" fillOpacity="0.16" />
        )}

        {/* Stage 5 gentle golden halo */}
        {stage >= 5 && (
          <ellipse
            cx="60"
            cy="15"
            rx="20"
            ry="4.5"
            stroke="#fbbf24"
            strokeWidth="2.4"
            strokeOpacity="0.88"
          />
        )}

        {/* Stage 5 soft leaf wings */}
        {stage >= 5 && (
          <>
            <path
              d="M27 62C9 53 7 35 21 31C30 37 32 49 29 62Z"
              fill="#a7f3d0"
              fillOpacity="0.72"
              stroke={bodyColors.stroke}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M93 62C111 53 113 35 99 31C90 37 88 49 91 62Z"
              fill="#a7f3d0"
              fillOpacity="0.72"
              stroke={bodyColors.stroke}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* Cute tail peeking out right side */}
        <path
          d="M84 79C99 78 106 64 98 55C92 61 88 70 81 74Z"
          fill={`url(#ear_${uid})`}
          stroke={bodyColors.stroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Plush Leaf-Ears (evolve in prominence by stage) */}
        <g transform={isCurious && !reduceMotion ? 'rotate(-4 60 60)' : undefined}>
          {stage >= 2 && (
            <>
              <path
                d={
                  stage >= 3
                    ? 'M37 42C24 27 25 12 38 15C44 21 45 32 44 39Z'
                    : 'M42 40C35 29 36 20 44 22C47 26 48 33 47 38Z'
                }
                fill={`url(#ear_${uid})`}
                stroke={bodyColors.stroke}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d={
                  stage >= 3
                    ? 'M83 42C96 27 95 12 82 15C76 21 75 32 76 39Z'
                    : 'M78 40C85 29 84 20 76 22C73 26 72 33 73 38Z'
                }
                fill={`url(#ear_${uid})`}
                stroke={bodyColors.stroke}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              {stage >= 3 && (
                <>
                  <path d="M38 37C31 28 32 20 38 20C41 25 42 31 41 36Z" fill="#ffd9df" fillOpacity="0.62" />
                  <path d="M82 37C89 28 88 20 82 20C79 25 78 31 79 36Z" fill="#ffd9df" fillOpacity="0.62" />
                </>
              )}
            </>
          )}

          {/* Top sprout crown */}
          <path d="M60 32V21" stroke={bodyColors.stroke} strokeWidth="2.6" strokeLinecap="round" />
          <path
            d="M60 24C51 16 45 22 51 28C55 29 58 27 60 24Z"
            fill={stage >= 5 ? '#fcd34d' : '#34d399'}
            stroke={bodyColors.stroke}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M60 24C69 16 75 22 69 28C65 29 62 27 60 24Z"
            fill={stage >= 5 ? '#fde68a' : '#6ee7b7'}
            stroke={bodyColors.stroke}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* Main Plush Rounded Mochi Silhouette */}
          <path
            d="M60 29C81 29 93 43 93 64C93 84 80 94 60 94C40 94 27 84 27 64C27 43 39 29 60 29Z"
            fill={`url(#body_${uid})`}
            stroke={bodyColors.stroke}
            strokeWidth="2.4"
          />

          {/* Subtle plush forehead highlight */}
          <ellipse cx="47" cy="40" rx="11" ry="5" fill="#ffffff" fillOpacity="0.34" transform="rotate(-14 47 40)" />

          {/* Soft Cream Belly Patch */}
          <ellipse cx="60" cy="76" rx="20" ry="13.5" fill={bodyColors.belly} fillOpacity="0.88" />

          {/* Stage 4–5 Cozy Knitted Emerald Scarf */}
          {stage >= 4 && (
            <g>
              <path
                d="M32 75C46 82 74 82 88 75"
                stroke="#0f766e"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d="M36 76C48 81 72 81 84 76"
                stroke="#2dd4bf"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeDasharray="3 4"
                strokeLinecap="round"
              />
              <path
                d="M72 78L76 92L67 89L65 78Z"
                fill="#0f766e"
                stroke="#064e3b"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </g>
          )}

          {/* Soft Rosy Cheeks */}
          <circle cx="38" cy="67" r="7.5" fill={`url(#cheek_${uid})`} />
          <circle cx="82" cy="67" r="7.5" fill={`url(#cheek_${uid})`} />

          {/* OVERSIZED EXPRESSIVE EYES */}
          {isSleepy ? (
            <g>
              <path d="M40 58C44 62.5 51 62.5 54 58" stroke={bodyColors.stroke} strokeWidth="2.8" strokeLinecap="round" />
              <path d="M66 58C69 62.5 76 62.5 80 58" stroke={bodyColors.stroke} strokeWidth="2.8" strokeLinecap="round" />
            </g>
          ) : isCelebrating ? (
            <g>
              {/* Joyful gleaming happy arcs */}
              <path d="M39 59C43 52 51 52 55 59" stroke="#111827" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M65 59C69 52 77 52 81 59" stroke="#111827" strokeWidth="3.2" strokeLinecap="round" />
              <circle cx="47" cy="49" r="2.2" fill="#fbbf24" />
              <circle cx="73" cy="49" r="2.2" fill="#fbbf24" />
            </g>
          ) : (
            <g className={reduceMotion ? '' : 'mp-pet-blink'}>
              {/* Left Eye */}
              <ellipse cx="46.5" cy="57.5" rx={isExcited ? 8.6 : 8} ry={isExcited ? 9.6 : 9} fill={`url(#eye_${uid})`} />
              {/* Left Pupil Gaze Catchlights */}
              <g transform={`translate(${clampedX.toFixed(2)} ${clampedY.toFixed(2)})`}>
                <circle cx="44" cy="54" r="2.9" fill="#ffffff" />
                <circle cx="49.2" cy="60.4" r="1.45" fill="#ffffff" fillOpacity="0.9" />
                {isExcited && <circle cx="46.5" cy="62.2" r="0.9" fill="#fde68a" />}
              </g>
              {/* Right Eye */}
              <ellipse cx="73.5" cy="57.5" rx={isExcited ? 8.6 : 8} ry={isExcited ? 9.6 : 9} fill={`url(#eye_${uid})`} />
              {/* Right Pupil Gaze Catchlights */}
              <g transform={`translate(${clampedX.toFixed(2)} ${clampedY.toFixed(2)})`}>
                <circle cx="71" cy="54" r="2.9" fill="#ffffff" />
                <circle cx="76.2" cy="60.4" r="1.45" fill="#ffffff" fillOpacity="0.9" />
                {isExcited && <circle cx="73.5" cy="62.2" r="0.9" fill="#fde68a" />}
              </g>
              {/* Curious raised brow */}
              {isCurious && (
                <path d="M68 45.5C71 43.2 76 43.2 79 45" stroke={bodyColors.stroke} strokeWidth="2" strokeLinecap="round" />
              )}
            </g>
          )}

          {/* Tiny endearing nose & smile */}
          <ellipse cx="60" cy="64" rx="2.1" ry="1.35" fill={bodyColors.stroke} fillOpacity="0.7" />
          {isSleepy ? (
            <circle cx="60" cy="69.5" r="2.1" fill={bodyColors.stroke} fillOpacity="0.55" />
          ) : isExcited ? (
            <path
              d="M54 67.5C56 73 64 73 66 67.5Z"
              fill="#e11d48"
              fillOpacity="0.65"
              stroke={bodyColors.stroke}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          ) : (
            <path
              d="M53.5 68C56.2 71.2 58.6 70.4 60 68.5C61.4 70.4 63.8 71.2 66.5 68"
              stroke={bodyColors.stroke}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Small Plush Paws */}
          {/* Left paw — waves cheerfully when waving/encouraging */}
          <g className={isWaving && !reduceMotion ? 'mp-pet-wave-paw' : ''}>
            {isWaving ? (
              <ellipse
                cx="26"
                cy="68"
                rx="6.5"
                ry="8.5"
                transform="rotate(-24 26 68)"
                fill={`url(#body_${uid})`}
                stroke={bodyColors.stroke}
                strokeWidth="2"
              />
            ) : (
              <ellipse
                cx="46"
                cy="91.5"
                rx="7.5"
                ry="4.8"
                fill={`url(#ear_${uid})`}
                stroke={bodyColors.stroke}
                strokeWidth="1.9"
              />
            )}
          </g>
          {/* Right paw */}
          <ellipse
            cx={isWaving ? '74' : '74'}
            cy="91.5"
            rx="7.5"
            ry="4.8"
            fill={`url(#ear_${uid})`}
            stroke={bodyColors.stroke}
            strokeWidth="1.9"
          />
          {isWaving && (
            <ellipse
              cx="46"
              cy="91.5"
              rx="7.5"
              ry="4.8"
              fill={`url(#ear_${uid})`}
              stroke={bodyColors.stroke}
              strokeWidth="1.9"
            />
          )}
        </g>

        {/* Sleepy Floating Zzz */}
        {isSleepy && !reduceMotion && (
          <g className="mp-pet-zzz" fill="var(--mp-text-muted)" fontFamily="var(--font-hand)" fontWeight="700">
            <text x="88" y="34" fontSize="14">z</text>
            <text x="97" y="24" fontSize="11">z</text>
          </g>
        )}

        {/* Celebration Floating Sparkles */}
        {isCelebrating && !reduceMotion && (
          <g>
            <circle cx="24" cy="30" r="3.2" fill="#fbbf24" className="mp-confetti-float" />
            <circle cx="96" cy="28" r="2.8" fill="#34d399" className="mp-confetti-float" style={{ animationDelay: '0.4s' }} />
            <rect x="44" y="10" width="5" height="5" rx="1" fill="#fb7185" className="mp-confetti-float" style={{ animationDelay: '0.8s' }} />
            <rect x="78" y="12" width="4.5" height="4.5" rx="1" fill="#60a5fa" className="mp-confetti-float" style={{ animationDelay: '1.1s' }} />
          </g>
        )}
      </g>
    </svg>
  );
}
