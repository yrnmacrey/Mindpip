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
  hovering?: boolean;
  reduceMotion?: boolean;
  className?: string;
}

/**
 * Original TradeMind animated plush puppy companion.
 * Fluffy cream-to-golden coat that evolves across 5 stages, floppy animated ears,
 * continuously wagging tail, oversized glossy cursor-tracking eyes, sweet button nose,
 * rosy cheeks, TradeMind emerald collar/bandana, tiny paws, and optional hovering cloud glow.
 */
export function StreakPetCharacter({
  stage,
  mood = 'happy',
  size = 92,
  pose = 'idle',
  lookX = 0,
  lookY = 0,
  showCushion = false,
  hovering = false,
  reduceMotion = false,
  className = '',
}: StreakPetCharacterProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const clampedX = Math.max(-1, Math.min(1, lookX)) * 2.5;
  const clampedY = Math.max(-1, Math.min(1, lookY)) * 1.9;

  // Plush puppy fur palette evolves gently warmer & richer with consistency
  const fur =
    stage === 1
      ? {
          hi: '#fffaf2',
          mid: '#f4e3c8',
          lo: '#dfc097',
          earHi: '#eccfa8',
          earLo: '#b98350',
          stroke: '#5b3c25',
          muzzle: '#fffdf9',
          collar: '#089981',
        }
      : stage === 2
        ? {
            hi: '#fff8ec',
            mid: '#f2d9b2',
            lo: '#d8ad78',
            earHi: '#e4be8b',
            earLo: '#ad7240',
            stroke: '#54351f',
            muzzle: '#fffcf6',
            collar: '#089981',
          }
        : stage === 3
          ? {
              hi: '#fff4df',
              mid: '#efc892',
              lo: '#ce9557',
              earHi: '#d9a466',
              earLo: '#9b6030',
              stroke: '#4c2f1a',
              muzzle: '#fffaf0',
              collar: '#0f766e',
            }
          : stage === 4
            ? {
                hi: '#fff2d2',
                mid: '#f0be75',
                lo: '#ca863d',
                earHi: '#d49449',
                earLo: '#8c5122',
                stroke: '#462915',
                muzzle: '#fff9eb',
                collar: '#065f46',
              }
            : {
                hi: '#fffcf2',
                mid: '#f8dca3',
                lo: '#d9a452',
                earHi: '#eed090',
                earLo: '#b97c31',
                stroke: '#4a2e16',
                muzzle: '#ffffff',
                collar: '#089981',
              };

  const isSleepy = mood === 'sleepy' || pose === 'nap';
  const isWaving = pose === 'wave' || mood === 'encouraging';
  const isCelebrating = mood === 'celebrating' || pose === 'celebrate';
  const isExcited = mood === 'excited' || isCelebrating;
  const isCurious = mood === 'curious';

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
            : hovering
              ? 'mp-dog-hover'
              : 'mp-pet-breathe';

  const tailClass = reduceMotion
    ? ''
    : isExcited || isWaving || hovering
      ? 'mp-dog-wag-fast'
      : isSleepy
        ? ''
        : 'mp-dog-wag';

  const earLeftClass = reduceMotion || isSleepy ? '' : 'mp-dog-ear-l';
  const earRightClass = reduceMotion || isSleepy ? '' : 'mp-dog-ear-r';

  return (
    <svg
      width={size}
      height={showCushion ? Math.round(size * 1.08) : hovering ? Math.round(size * 1.06) : size}
      viewBox={showCushion ? '0 0 132 132' : hovering ? '0 0 132 128' : '0 0 132 118'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`fur_${uid}`} cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor={fur.hi} />
          <stop offset="56%" stopColor={fur.mid} />
          <stop offset="100%" stopColor={fur.lo} />
        </radialGradient>
        <radialGradient id={`ear_${uid}`} cx="36%" cy="22%" r="76%">
          <stop offset="0%" stopColor={fur.earHi} />
          <stop offset="100%" stopColor={fur.earLo} />
        </radialGradient>
        <radialGradient id={`eye_${uid}`} cx="40%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#3c281e" />
          <stop offset="55%" stopColor="#1b120d" />
          <stop offset="100%" stopColor="#090604" />
        </radialGradient>
        <radialGradient id={`cheek_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fb8fa0" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#fb8fa0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`cushion_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--mp-pet-cushion)" />
          <stop offset="100%" stopColor="var(--mp-pet-cushion-rim)" />
        </linearGradient>
      </defs>

      {/* Cozy Woven Resting Cushion (Calendar & Modal) */}
      {showCushion && (
        <g>
          <ellipse cx="66" cy="117" rx="51" ry="11" fill="#000" fillOpacity="0.16" />
          <ellipse
            cx="66"
            cy="108"
            rx="47"
            ry="15"
            fill={`url(#cushion_${uid})`}
            stroke="var(--mp-pet-cushion-rim)"
            strokeWidth="2"
          />
          <ellipse
            cx="66"
            cy="105"
            rx="39"
            ry="9.5"
            fill="none"
            stroke="#d4a76a"
            strokeOpacity="0.4"
            strokeWidth="1.2"
            strokeDasharray="3 4"
          />
          <circle cx="20" cy="109" r="3" fill="#d4a76a" fillOpacity="0.7" />
          <circle cx="112" cy="109" r="3" fill="#d4a76a" fillOpacity="0.7" />
        </g>
      )}

      {/* Hovering float shadow */}
      {hovering && !showCushion && (
        <ellipse
          cx="66"
          cy="118"
          rx="27"
          ry="5.5"
          fill="#000000"
          fillOpacity="0.22"
          className={reduceMotion ? '' : 'mp-dog-shadow'}
        />
      )}

      {/* Ground contact shadow when seated */}
      {!showCushion && !hovering && (
        <ellipse cx="66" cy="106" rx={stage >= 3 ? 30 : 25} ry="5.5" fill="#5b3c25" fillOpacity="0.14" />
      )}

      {/* Animated Puppy Body Group */}
      <g className={motionClass}>
        {/* Stage 5 golden halo */}
        {stage >= 5 && (
          <ellipse
            cx="66"
            cy="14"
            rx="21"
            ry="4.5"
            stroke="#fbbf24"
            strokeWidth="2.4"
            strokeOpacity="0.92"
          />
        )}

        {/* Tiny fluffy hovering wings (always gentle on hovering mode or stage 5!) */}
        {(stage >= 5 || hovering) && (
          <g opacity={stage >= 5 ? 0.95 : 0.88}>
            <g className={reduceMotion ? '' : 'mp-dog-wing-l'}>
              <path
                d="M34 69C16 62 12 45 25 40C33 45 36 56 35 69Z"
                fill={stage >= 5 ? '#fef3c7' : '#ffffff'}
                fillOpacity="0.9"
                stroke={fur.stroke}
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </g>
            <g className={reduceMotion ? '' : 'mp-dog-wing-r'}>
              <path
                d="M98 69C116 62 120 45 107 40C99 45 96 56 97 69Z"
                fill={stage >= 5 ? '#fef3c7' : '#ffffff'}
                fillOpacity="0.9"
                stroke={fur.stroke}
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </g>
          </g>
        )}

        {/* Fluffy Wagging Curly Puppy Tail */}
        <g className={tailClass}>
          <path
            d="M89 86C106 84 114 68 106 58C101 53 95 57 96 63C97 68 92 75 84 79Z"
            fill={`url(#fur_${uid})`}
            stroke={fur.stroke}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M104 60C106 63 105 68 101 72"
            stroke="#fffdf8"
            strokeOpacity="0.7"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>

        {/* Plump Cozy Puppy Torso */}
        <path
          d="M42 74C38 86 42 100 66 100C90 100 94 86 90 74Z"
          fill={`url(#fur_${uid})`}
          stroke={fur.stroke}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Fluffy cream chest & belly */}
        <ellipse cx="66" cy="87" rx="16.5" ry="11.5" fill={fur.muzzle} fillOpacity="0.92" />

        {/* Collar & Gold Tag (from stage 2+; bandana scarf from stage 4+) */}
        {stage >= 2 && (
          <g>
            <path
              d="M44 74.5C56 80 76 80 88 74.5"
              stroke={fur.collar}
              strokeWidth={stage >= 4 ? '6.5' : '5'}
              strokeLinecap="round"
            />
            {stage >= 4 && (
              <path
                d="M55 78L66 93L77 78Z"
                fill={fur.collar}
                stroke={fur.stroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            )}
            <circle cx="66" cy="80.5" r="4.1" fill="#fbbf24" stroke="#92400e" strokeWidth="1.3" />
            <circle cx="64.8" cy="79.2" r="1.1" fill="#fef3c7" />
          </g>
        )}

        {/* Cute Back Hind Paws */}
        <ellipse cx="47" cy="97.5" rx="7.5" ry="4.8" fill={`url(#fur_${uid})`} stroke={fur.stroke} strokeWidth="2" />
        <ellipse cx="85" cy="97.5" rx="7.5" ry="4.8" fill={`url(#fur_${uid})`} stroke={fur.stroke} strokeWidth="2" />

        {/* Head Group (tilts curiously when hovering or curious!) */}
        <g transform={isCurious && !reduceMotion ? 'rotate(-5 66 55)' : undefined}>
          {/* Left Floppy Plush Ear */}
          <g className={earLeftClass}>
            <path
              d="M38 35C22 33 14 48 19 64C22 72 32 71 35 61C38 51 39 43 41 38Z"
              fill={`url(#ear_${uid})`}
              stroke={fur.stroke}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M33 44C26 46 23 55 25 62"
              stroke="#ffd7c2"
              strokeOpacity="0.45"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>

          {/* Right Floppy Plush Ear */}
          <g className={earRightClass}>
            <path
              d="M94 35C110 33 118 48 113 64C110 72 100 71 97 61C94 51 93 43 91 38Z"
              fill={`url(#ear_${uid})`}
              stroke={fur.stroke}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M99 44C106 46 109 55 107 62"
              stroke="#ffd7c2"
              strokeOpacity="0.45"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>

          {/* Rounded Plush Puppy Head */}
          <path
            d="M66 24C86 24 98 37 98 54C98 70 86 79 66 79C46 79 34 70 34 54C34 37 46 24 66 24Z"
            fill={`url(#fur_${uid})`}
            stroke={fur.stroke}
            strokeWidth="2.3"
          />

          {/* Adorable tiny head fluff tuft */}
          <path
            d="M59 25C62 19 66 19 68 24C71 19 75 21 73 26"
            fill={fur.hi}
            stroke={fur.stroke}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Sweet Shiba-style soft cream eyebrow spots */}
          <ellipse cx="52" cy="40.5" rx="4.2" ry="2.6" fill={fur.muzzle} fillOpacity="0.88" transform="rotate(-12 52 40.5)" />
          <ellipse cx="80" cy="40.5" rx="4.2" ry="2.6" fill={fur.muzzle} fillOpacity="0.88" transform="rotate(12 80 40.5)" />

          {/* Forehead shine */}
          <ellipse cx="54" cy="33" rx="9" ry="4" fill="#ffffff" fillOpacity="0.34" transform="rotate(-14 54 33)" />

          {/* Fluffy Cream Muzzle / Snout */}
          <ellipse cx="66" cy="63.5" rx="16.5" ry="12" fill={fur.muzzle} fillOpacity="0.96" />

          {/* Soft Rosy Cheeks */}
          <circle cx="43" cy="60.5" r="7.5" fill={`url(#cheek_${uid})`} />
          <circle cx="89" cy="60.5" r="7.5" fill={`url(#cheek_${uid})`} />

          {/* OVERSIZED EXPRESSIVE PUPPY EYES */}
          {isSleepy ? (
            <g>
              <path d="M45 53C49 57.5 55.5 57.5 58.5 53" stroke={fur.stroke} strokeWidth="2.7" strokeLinecap="round" />
              <path d="M73.5 53C76.5 57.5 83 57.5 87 53" stroke={fur.stroke} strokeWidth="2.7" strokeLinecap="round" />
            </g>
          ) : isCelebrating ? (
            <g>
              <path d="M44 54C48 47 56 47 59.5 54" stroke={fur.stroke} strokeWidth="3" strokeLinecap="round" />
              <path d="M72.5 54C76 47 84 47 88 54" stroke={fur.stroke} strokeWidth="3" strokeLinecap="round" />
              <circle cx="52" cy="44" r="2.1" fill="#fbbf24" />
              <circle cx="80" cy="44" r="2.1" fill="#fbbf24" />
            </g>
          ) : (
            <g className={reduceMotion ? '' : 'mp-pet-blink'}>
              {/* Left Eye */}
              <ellipse cx="52" cy="52" rx={isExcited ? 8.3 : 7.8} ry={isExcited ? 9.3 : 8.7} fill={`url(#eye_${uid})`} />
              <g transform={`translate(${clampedX.toFixed(2)} ${clampedY.toFixed(2)})`}>
                <circle cx="49.5" cy="48.5" r="2.8" fill="#ffffff" />
                <circle cx="54.6" cy="54.8" r="1.4" fill="#ffffff" fillOpacity="0.92" />
                {isExcited && <circle cx="51.8" cy="56.7" r="0.9" fill="#fde68a" />}
              </g>
              {/* Right Eye */}
              <ellipse cx="80" cy="52" rx={isExcited ? 8.3 : 7.8} ry={isExcited ? 9.3 : 8.7} fill={`url(#eye_${uid})`} />
              <g transform={`translate(${clampedX.toFixed(2)} ${clampedY.toFixed(2)})`}>
                <circle cx="77.5" cy="48.5" r="2.8" fill="#ffffff" />
                <circle cx="82.6" cy="54.8" r="1.4" fill="#ffffff" fillOpacity="0.92" />
                {isExcited && <circle cx="79.8" cy="56.7" r="0.9" fill="#fde68a" />}
              </g>
            </g>
          )}

          {/* Glossy Rounded Button Puppy Nose */}
          <ellipse cx="66" cy="59.5" rx="4.6" ry="3.3" fill="#2c1910" />
          <ellipse cx="64.5" cy="58.4" rx="1.6" ry="0.95" fill="#ffffff" fillOpacity="0.55" />

          {/* Puppy Smile & Cute Pink Panting Tongue */}
          {isSleepy ? (
            <path d="M62 66.5C64.5 68 67.5 68 70 66.5" stroke={fur.stroke} strokeWidth="2" strokeLinecap="round" />
          ) : (
            <g>
              {(isExcited || isCelebrating || hovering) && (
                <path
                  d="M62.5 66.2C62.5 72.8 69.5 72.8 69.5 66.2Z"
                  fill="#fb7185"
                  stroke={fur.stroke}
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                  className={reduceMotion ? '' : 'mp-dog-tongue'}
                />
              )}
              <path
                d="M58.2 65.2C60.8 68.4 64.2 67.4 66 64.2C67.8 67.4 71.2 68.4 73.8 65.2"
                stroke={fur.stroke}
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )}
        </g>

        {/* Cute Front Puppy Paws */}
        <g className={isWaving && !reduceMotion ? 'mp-pet-wave-paw' : ''}>
          {isWaving ? (
            <g>
              <ellipse
                cx="37"
                cy="74"
                rx="6.2"
                ry="8.2"
                transform="rotate(-28 37 74)"
                fill={fur.muzzle}
                stroke={fur.stroke}
                strokeWidth="2"
              />
              <circle cx="35.5" cy="70.8" r="1.4" fill="#fca5a5" fillOpacity="0.7" />
            </g>
          ) : (
            <g>
              <ellipse cx="55.5" cy="96" rx="6.8" ry="5" fill={fur.muzzle} stroke={fur.stroke} strokeWidth="1.9" />
              <line x1="53.5" y1="95.5" x2="53.5" y2="99" stroke={fur.stroke} strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
              <line x1="57.5" y1="95.5" x2="57.5" y2="99" stroke={fur.stroke} strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
            </g>
          )}
        </g>
        <g>
          <ellipse cx="76.5" cy="96" rx="6.8" ry="5" fill={fur.muzzle} stroke={fur.stroke} strokeWidth="1.9" />
          <line x1="74.5" y1="95.5" x2="74.5" y2="99" stroke={fur.stroke} strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
          <line x1="78.5" y1="95.5" x2="78.5" y2="99" stroke={fur.stroke} strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
        </g>
        {isWaving && (
          <ellipse cx="55.5" cy="96" rx="6.8" ry="5" fill={fur.muzzle} stroke={fur.stroke} strokeWidth="1.9" />
        )}

        {/* Sleepy Floating Zzz */}
        {isSleepy && !reduceMotion && (
          <g className="mp-pet-zzz" fill="var(--mp-text-muted)" fontFamily="var(--font-hand)" fontWeight="700">
            <text x="96" y="34" fontSize="14">z</text>
            <text x="106" y="24" fontSize="11">z</text>
          </g>
        )}

        {/* Celebration Floating Sparkles */}
        {isCelebrating && !reduceMotion && (
          <g>
            <circle cx="24" cy="26" r="3.2" fill="#fbbf24" className="mp-confetti-float" />
            <circle cx="106" cy="26" r="2.8" fill="#34d399" className="mp-confetti-float" style={{ animationDelay: '0.4s' }} />
            <rect x="46" y="8" width="5" height="5" rx="1" fill="#fb7185" className="mp-confetti-float" style={{ animationDelay: '0.8s' }} />
            <rect x="82" y="10" width="4.5" height="4.5" rx="1" fill="#60a5fa" className="mp-confetti-float" style={{ animationDelay: '1.1s' }} />
          </g>
        )}
      </g>
    </svg>
  );
}
