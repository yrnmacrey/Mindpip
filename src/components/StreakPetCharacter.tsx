import { useId } from 'react';
import type { PetMood, PetSpecies } from '../lib/streakPet';

interface StreakPetCharacterProps {
  stage: number;
  species?: PetSpecies;
  mood?: PetMood;
  size?: number;
  pose?: 'idle' | 'walk' | 'wave' | 'peek' | 'nap' | 'bounce' | 'celebrate';
  lookX?: number; // -1 to 1 cursor gaze offset
  lookY?: number; // -1 to 1 cursor gaze offset
  showCushion?: boolean;
  /** @deprecated kept for backwards compatibility; hovering wings removed for grounded appearance */
  hovering?: boolean;
  reduceMotion?: boolean;
  className?: string;
}

interface Palette {
  hi: string;
  mid: string;
  lo: string;
  belly: string;
  earInner: string;
  accent: string;
  stroke: string;
  irisHi: string;
  irisLo: string;
  nose: string;
  cheek: string;
  collar: string;
  tailTip?: string;
  muzzle?: string;
}

const PALETTES: Record<PetSpecies, Palette> = {
  fox: {
    hi: '#ff9d5c', mid: '#e86f2c', lo: '#b84214', belly: '#fff6e8', muzzle: '#fff9f0',
    earInner: '#3b241d', accent: '#3d241c', stroke: '#462213', irisHi: '#f5b041', irisLo: '#8c4b0c',
    nose: '#2a1814', cheek: '#ff8a8a', collar: '#089981', tailTip: '#fff8ec',
  },
  redpanda: {
    hi: '#f28b52', mid: '#cc582a', lo: '#8c3315', belly: '#4d3026', muzzle: '#fff5e9',
    earInner: '#fff7ee', accent: '#4a281d', stroke: '#3c1e14', irisHi: '#b57b47', irisLo: '#573316',
    nose: '#241410', cheek: '#ff9494', collar: '#089981', tailTip: '#4d2b1f',
  },
  owl: {
    hi: '#ffffff', mid: '#e6edf4', lo: '#b8c8d8', belly: '#f9fbfd', muzzle: '#f5f8fc',
    earInner: '#cbd8e6', accent: '#627d98', stroke: '#2c3d4f', irisHi: '#fbd34d', irisLo: '#b4690e',
    nose: '#f59e0b', cheek: '#f7a6b2', collar: '#089981',
  },
  otter: {
    hi: '#c4966e', mid: '#91623f', lo: '#5e3b22', belly: '#f2dec4', muzzle: '#f7e8d4',
    earInner: '#d9a48a', accent: '#4d311c', stroke: '#331f10', irisHi: '#8d5b3e', irisLo: '#3d2213',
    nose: '#2b1810', cheek: '#f59393', collar: '#089981',
  },
  axolotl: {
    hi: '#ffe3ee', mid: '#f9b8d1', lo: '#e483aa', belly: '#fff2f7', muzzle: '#ffeef5',
    earInner: '#ec4899', accent: '#e14c8c', stroke: '#6b2747', irisHi: '#4f86c6', irisLo: '#1e3a6e',
    nose: '#c44d80', cheek: '#ff70a6', collar: '#089981', tailTip: '#f472b6',
  },
  penguin: {
    hi: '#4a607a', mid: '#26384d', lo: '#162230', belly: '#ffffff', muzzle: '#ffffff',
    earInner: '#fbbf24', accent: '#1d2d40', stroke: '#111a26', irisHi: '#60a5fa', irisLo: '#1e3a8a',
    nose: '#f59e0b', cheek: '#ff96a8', collar: '#089981',
  },
  wolf: {
    hi: '#d7e0e9', mid: '#96a6b8', lo: '#5e7085', belly: '#f3f6fa', muzzle: '#f7f9fc',
    earInner: '#c7b8c0', accent: '#4a5a6c', stroke: '#222e3d', irisHi: '#93c5fd', irisLo: '#1e5078',
    nose: '#1e242b', cheek: '#f09ca8', collar: '#089981', tailTip: '#f3f6fa',
  },
  lion: {
    hi: '#ffdf8a', mid: '#eca943', lo: '#b8721c', belly: '#fff4d4', muzzle: '#fff7e0',
    earInner: '#e08e68', accent: '#b85c1e', stroke: '#4d2b0d', irisHi: '#f5b041', irisLo: '#7e4808',
    nose: '#4a2618', cheek: '#ff9a8a', collar: '#089981', tailTip: '#a34d18',
  },
  dragon: {
    hi: '#5eead4', mid: '#14a68d', lo: '#0b6e5d', belly: '#fef3c7', muzzle: '#86efdf',
    earInner: '#f59e0b', accent: '#f59e0b', stroke: '#0b3d36', irisHi: '#fde047', irisLo: '#b45309',
    nose: '#0d4f44', cheek: '#fb8a9e', collar: '#d97706', tailTip: '#fbbf24',
  },
  capybara: {
    hi: '#d9ae80', mid: '#b07d4f', lo: '#7d522c', belly: '#ebd3b5', muzzle: '#8f6039',
    earInner: '#6b4223', accent: '#f97316', stroke: '#3d2410', irisHi: '#94623c', irisLo: '#3e2310',
    nose: '#2f1a0d', cheek: '#f2958c', collar: '#089981',
  },
  bunny: {
    hi: '#ffffff', mid: '#f3e9df', lo: '#d7c3b2', belly: '#fffaf6', muzzle: '#fffdfb',
    earInner: '#f7b2c0', accent: '#e7cbd0', stroke: '#523e36', irisHi: '#60a5fa', irisLo: '#2b5485',
    nose: '#f0869d', cheek: '#ffa1b6', collar: '#089981', tailTip: '#ffffff',
  },
  koala: {
    hi: '#d4dce3', mid: '#98a7b3', lo: '#687987', belly: '#f0f4f7', muzzle: '#e9eff4',
    earInner: '#ffffff', accent: '#485966', stroke: '#29353f', irisHi: '#9c7150', irisLo: '#4a311f',
    nose: '#2c3238', cheek: '#f09ba9', collar: '#089981',
  },
  frog: {
    hi: '#9ce67b', mid: '#4eb857', lo: '#298237', belly: '#e8fad2', muzzle: '#c8f29e',
    earInner: '#71d164', accent: '#1d5e27', stroke: '#16451e', irisHi: '#fde047', irisLo: '#7c5308',
    nose: '#1e5c29', cheek: '#ff8ea2', collar: '#089981',
  },
  raccoon: {
    hi: '#cfd5dc', mid: '#8e96a1', lo: '#575e68', belly: '#ebeff2', muzzle: '#f7f9fa',
    earInner: '#f2f4f7', accent: '#2f353d', stroke: '#1f2329', irisHi: '#d49a5a', irisLo: '#573616',
    nose: '#1d2024', cheek: '#ef9ca8', collar: '#089981', tailTip: '#2f353d',
  },
  shiba: {
    hi: '#ffdfb0', mid: '#ebb064', lo: '#bc7b32', belly: '#fff8ec', muzzle: '#fffaf2',
    earInner: '#d89b72', accent: '#fff7e8', stroke: '#4d2e14', irisHi: '#a66a38', irisLo: '#472810',
    nose: '#26160e', cheek: '#ff96a3', collar: '#089981', tailTip: '#fff8ec',
  },
  cat: {
    hi: '#ffdfc0', mid: '#f29f58', lo: '#c46b28', belly: '#fffaf3', muzzle: '#fffcf7',
    earInner: '#f9a8b8', accent: '#4f3a30', stroke: '#472b1b', irisHi: '#34d399', irisLo: '#047857',
    nose: '#f08297', cheek: '#ff9ab0', collar: '#089981', tailTip: '#fffaf3',
  },
  bear: {
    hi: '#cf9863', mid: '#9e6537', lo: '#693d1d', belly: '#edd3b0', muzzle: '#f5dfc1',
    earInner: '#e0a97e', accent: '#543016', stroke: '#361d0b', irisHi: '#a87042', irisLo: '#4d2e14',
    nose: '#26150a', cheek: '#f2918f', collar: '#089981',
  },
  elephant: {
    hi: '#c6d1de', mid: '#91a0b5', lo: '#617085', belly: '#dce4ed', muzzle: '#abb8c9',
    earInner: '#f2b6c2', accent: '#fff8eb', stroke: '#2c394a', irisHi: '#8ba4cc', irisLo: '#2f4566',
    nose: '#77889e', cheek: '#ff9eb2', collar: '#089981',
  },
  toucan: {
    hi: '#455161', mid: '#232b36', lo: '#11161d', belly: '#ffe45e', muzzle: '#ffbe3d',
    earInner: '#ff6f3c', accent: '#2dd4bf', stroke: '#0f141a', irisHi: '#38bdf8', irisLo: '#0369a1',
    nose: '#ff7d26', cheek: '#ff9a8a', collar: '#089981',
  },
  tiger: {
    hi: '#ffffff', mid: '#e8eef5', lo: '#bac7d6', belly: '#ffffff', muzzle: '#ffffff',
    earInner: '#f5bcc8', accent: '#334155', stroke: '#24303f', irisHi: '#7dd3fc', irisLo: '#0284c7',
    nose: '#f0879e', cheek: '#ffa3b6', collar: '#089981', tailTip: '#334155',
  },
  duck: {
    hi: '#fff176', mid: '#fbd034', lo: '#d99a0f', belly: '#fff9c4', muzzle: '#ff8a1f',
    earInner: '#ffe66d', accent: '#f59e0b', stroke: '#5c3c05', irisHi: '#60a5fa', irisLo: '#1d4ed8',
    nose: '#f97316', cheek: '#ff909f', collar: '#089981',
  },
  hedgehog: {
    hi: '#f7e6ce', mid: '#e0c097', lo: '#ba9266', belly: '#fdf4e7', muzzle: '#fff8ef',
    earInner: '#f2b1b9', accent: '#6b4528', stroke: '#3d2411', irisHi: '#9b6b42', irisLo: '#4a2e16',
    nose: '#2a1810', cheek: '#f799a6', collar: '#089981',
  },
  llama: {
    hi: '#ffffff', mid: '#f4eee6', lo: '#d6c8b6', belly: '#fffdf9', muzzle: '#fffaf3',
    earInner: '#f2c1c7', accent: '#9b6cc2', stroke: '#4b3b30', irisHi: '#b07b55', irisLo: '#4e2f19',
    nose: '#4a332a', cheek: '#ffa2b4', collar: '#089981',
  },
  dolphin: {
    hi: '#8ce3f2', mid: '#31a8c4', lo: '#14728c', belly: '#e8fbff', muzzle: '#d9f8ff',
    earInner: '#56c2d6', accent: '#0e5266', stroke: '#0c3e4f', irisHi: '#60a5fa', irisLo: '#1e3a8a',
    nose: '#176c82', cheek: '#ff9eb5', collar: '#f59e0b',
  },
};

/**
 * Rich classic 2D Disney-inspired animated companion supporting 24 distinct wild animals.
 * Layered cel-shaded fur/feathers/scales, expressive colored irises with twin catchlights,
 * mood-reactive eyebrows, species-accurate ears/horns/gills/beaks/trunks/tails,
 * rosy cheeks, resting cushion, and 5 evolution stages.
 */
export function StreakPetCharacter({
  stage,
  species = 'fox',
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
  const p = PALETTES[species] || PALETTES.fox;
  const clampedX = Math.max(-1, Math.min(1, lookX)) * 2.1;
  const clampedY = Math.max(-1, Math.min(1, lookY)) * 1.5;

  const isSleepy = mood === 'sleepy' || pose === 'nap';
  const isWaving = pose === 'wave' || mood === 'encouraging';
  const isCelebrating = mood === 'celebrating' || pose === 'celebrate';
  const isExcited = mood === 'excited' || isCelebrating;
  const isCurious = mood === 'curious' || mood === 'confused';
  const isPleading = mood === 'pleading';
  const isShy = mood === 'shy';
  const isProud = mood === 'proud';
  const isSurprised = mood === 'surprised';
  const clampedStage = Math.max(1, Math.min(5, Math.round(stage || 1)));
  const svgStageScale =
    clampedStage === 1 ? 0.68 : clampedStage === 2 ? 0.78 : clampedStage === 3 ? 0.86 : clampedStage === 4 ? 0.94 : 1.0;
  const svgHeadScale =
    clampedStage === 1 ? 1.14 : clampedStage === 2 ? 1.08 : clampedStage === 3 ? 1.03 : clampedStage === 4 ? 0.99 : 0.96;

  const isBird = species === 'owl' || species === 'penguin' || species === 'toucan' || species === 'duck';
  const isLongTail =
    species === 'fox' ||
    species === 'redpanda' ||
    species === 'otter' ||
    species === 'axolotl' ||
    species === 'wolf' ||
    species === 'lion' ||
    species === 'dragon' ||
    species === 'raccoon' ||
    species === 'shiba' ||
    species === 'cat' ||
    species === 'tiger' ||
    species === 'dolphin';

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

  const tailClass = reduceMotion || isSleepy ? '' : isExcited ? 'mp-dog-wag-fast' : 'mp-dog-wag';
  const earLClass = reduceMotion || isSleepy ? '' : 'mp-dog-ear-l';
  const earRClass = reduceMotion || isSleepy ? '' : 'mp-dog-ear-r';

  const eyeY = species === 'frog' ? 43.5 : species === 'capybara' ? 51.5 : 52.5;
  const eyeXLeft = species === 'owl' ? 49 : species === 'frog' ? 46 : 49.5;
  const eyeXRight = species === 'owl' ? 83 : species === 'frog' ? 86 : 82.5;
  const eyeR = species === 'owl' ? 13 : species === 'capybara' ? 10.8 : species === 'frog' ? 11.8 : 12.6;

  // Tail geometry per species group
  const renderTail = () => {
    if (species === 'dolphin') {
      return (
        <g className={tailClass}>
          <path d="M88 86C106 86 116 74 114 64C108 66 104 71 101 75C105 64 102 58 96 57C98 66 95 75 84 80Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.1" strokeLinejoin="round" />
        </g>
      );
    }
    if (species === 'axolotl') {
      return (
        <g className={tailClass}>
          <path d="M86 88C105 89 116 77 114 65C110 61 101 66 97 73C92 78 86 80 82 81Z" fill={p.tailTip || p.mid} fillOpacity="0.88" stroke={p.stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M88 84C100 84 108 77 109 68" stroke="#fff" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    }
    if (species === 'dragon') {
      return (
        <g className={tailClass}>
          <path d="M85 88C102 90 112 79 110 68C106 66 102 74 96 78C92 80 86 80 83 80Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M110 68L117 59L112 70L117 75Z" fill={p.tailTip} stroke={p.stroke} strokeWidth="1.6" strokeLinejoin="round" />
        </g>
      );
    }
    if (species === 'redpanda' || species === 'raccoon' || species === 'tiger') {
      return (
        <g className={tailClass}>
          <path d="M86 89C106 90 118 76 112 60C108 53 98 56 97 65C96 72 91 77 83 79Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M98 76L107 79M101 68L113 70M100 60L111 61" stroke={p.accent} strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />
          <path d="M107 56C110 56 112 58 112 61L103 60Z" fill={p.tailTip || p.accent} />
        </g>
      );
    }
    if (species === 'fox' || species === 'wolf' || species === 'shiba') {
      return (
        <g className={tailClass}>
          <path d="M86 88C108 88 119 72 110 56C106 50 97 56 97 66C97 73 91 78 83 80Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M110 56C104 52 98 57 98 64C102 63 107 64 111 61C112 59 111 57 110 56Z" fill={p.tailTip || '#fff'} />
        </g>
      );
    }
    if (species === 'cat' || species === 'lion') {
      return (
        <g className={tailClass}>
          <path d="M87 88C102 88 111 76 108 62C107 57 103 56 102 60C103 70 97 80 85 82Z" fill={species === 'lion' ? p.mid : `url(#body_${uid})`} stroke={p.stroke} strokeWidth="2" strokeLinejoin="round" />
          {species === 'lion' && <ellipse cx="105" cy="59" rx="5.5" ry="6.5" fill={p.tailTip} stroke={p.stroke} strokeWidth="1.8" />}
        </g>
      );
    }
    if (species === 'otter') {
      return (
        <g className={tailClass}>
          <path d="M84 91C104 95 117 89 116 80C115 74 104 79 94 82C89 83 85 84 82 84Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.1" strokeLinejoin="round" />
        </g>
      );
    }
    if (species === 'bunny') {
      return <circle cx="94" cy="91" r="8.5" fill="#ffffff" stroke={p.stroke} strokeWidth="1.9" />;
    }
    if (species === 'bear' || species === 'llama' || species === 'hedgehog' || species === 'koala') {
      return <circle cx="93" cy="92" r="5.5" fill={p.hi} stroke={p.stroke} strokeWidth="1.8" />;
    }
    if (!isLongTail && species === 'duck') {
      return (
        <g className={tailClass}>
          <path d="M89 87C97 85 103 79 101 73C96 76 91 79 86 80Z" fill={p.mid} stroke={p.stroke} strokeWidth="1.9" strokeLinejoin="round" />
        </g>
      );
    }
    return null;
  };

  // Ears, horns, gills, tufts, spines behind head
  const renderBackHeadFeatures = () => {
    if (species === 'hedgehog') {
      return (
        <path
          d="M27 64C23 48 31 32 45 25C49 20 56 17 62 21C67 16 74 17 77 21C84 18 91 22 93 27C104 34 109 49 105 64C98 58 34 58 27 64Z"
          fill={p.accent}
          stroke={p.stroke}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      );
    }
    if (species === 'axolotl') {
      return (
        <g>
          {/* Left 3 feathery gills */}
          <g className={earLClass}>
            <path d="M36 44C23 39 14 34 11 27C17 28 24 32 33 38" fill={p.earInner} stroke={p.stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M34 53C20 51 11 49 7 44C14 43 23 45 33 48" fill={p.earInner} stroke={p.stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M35 62C22 64 13 66 10 62C17 59 25 58 34 58" fill={p.earInner} stroke={p.stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          {/* Right 3 feathery gills */}
          <g className={earRClass}>
            <path d="M96 44C109 39 118 34 121 27C115 28 108 32 99 38" fill={p.earInner} stroke={p.stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M98 53C112 51 121 49 125 44C118 43 109 45 99 48" fill={p.earInner} stroke={p.stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M97 62C110 64 119 66 122 62C115 59 107 58 98 58" fill={p.earInner} stroke={p.stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      );
    }
    if (species === 'lion') {
      return (
        <path
          d="M66 16C74 16 79 20 84 19C91 21 95 27 99 31C105 37 104 44 107 50C107 58 102 64 99 70C95 76 87 80 78 82C72 84 60 84 54 82C45 80 37 76 33 70C30 64 25 58 25 50C28 44 27 37 33 31C37 27 41 21 48 19C53 20 58 16 66 16Z"
          fill={p.accent}
          stroke={p.stroke}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      );
    }
    if (species === 'bunny') {
      return (
        <g>
          <g className={earLClass}>
            <path d="M40 31C23 30 14 51 19 72C22 81 31 82 35 72C39 60 39 45 43 34Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M36 42C28 46 24 60 26 70" stroke={p.earInner} strokeWidth="5.5" strokeLinecap="round" opacity="0.82" />
          </g>
          <g className={earRClass}>
            <path d="M92 31C109 30 118 51 113 72C110 81 101 82 97 72C93 60 93 45 89 34Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M96 42C104 46 108 60 106 70" stroke={p.earInner} strokeWidth="5.5" strokeLinecap="round" opacity="0.82" />
          </g>
        </g>
      );
    }
    if (species === 'elephant') {
      return (
        <g>
          <g className={earLClass}>
            <path d="M38 35C18 28 7 44 12 64C16 79 31 80 39 69Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M34 42C21 38 15 49 18 62C21 71 30 71 35 64Z" fill={p.earInner} fillOpacity="0.82" />
          </g>
          <g className={earRClass}>
            <path d="M94 35C114 28 125 44 120 64C116 79 101 80 93 69Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M98 42C111 38 117 49 114 62C111 71 102 71 97 64Z" fill={p.earInner} fillOpacity="0.82" />
          </g>
        </g>
      );
    }
    if (species === 'koala') {
      return (
        <g>
          <g className={earLClass}>
            <circle cx="31" cy="39" r="17" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" />
            <circle cx="32" cy="40" r="10.5" fill={p.earInner} />
          </g>
          <g className={earRClass}>
            <circle cx="101" cy="39" r="17" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" />
            <circle cx="100" cy="40" r="10.5" fill={p.earInner} />
          </g>
        </g>
      );
    }
    if (species === 'dragon') {
      return (
        <g>
          {/* Cute scalloped mini wings */}
          <g className={reduceMotion ? '' : 'mp-dog-wing-l'}>
            <path d="M40 73C19 67 13 50 26 42C30 48 35 53 40 57C37 62 39 67 40 73Z" fill={p.accent} fillOpacity="0.86" stroke={p.stroke} strokeWidth="2" strokeLinejoin="round" />
          </g>
          <g className={reduceMotion ? '' : 'mp-dog-wing-r'}>
            <path d="M92 73C113 67 119 50 106 42C102 48 97 53 92 57C95 62 93 67 92 73Z" fill={p.accent} fillOpacity="0.86" stroke={p.stroke} strokeWidth="2" strokeLinejoin="round" />
          </g>
          {/* Pearly curved horns */}
          <path d="M47 29C42 18 39 14 34 15C38 22 40 28 42 33Z" fill="#fde68a" stroke={p.stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M85 29C90 18 93 14 98 15C94 22 92 28 90 33Z" fill="#fde68a" stroke={p.stroke} strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
    }
    if (species === 'llama') {
      return (
        <g>
          <g className={earLClass}>
            <path d="M45 31C39 16 40 8 46 8C51 9 54 19 53 31Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.1" strokeLinejoin="round" />
            <path d="M46 15C45 20 46 25 48 28" stroke={p.earInner} strokeWidth="4" strokeLinecap="round" />
          </g>
          <g className={earRClass}>
            <path d="M87 31C93 16 92 8 86 8C81 9 78 19 79 31Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.1" strokeLinejoin="round" />
            <path d="M86 15C87 20 86 25 84 28" stroke={p.earInner} strokeWidth="4" strokeLinecap="round" />
          </g>
        </g>
      );
    }
    if (species === 'fox' || species === 'wolf' || species === 'cat' || species === 'raccoon' || species === 'shiba') {
      return (
        <g>
          <g className={earLClass}>
            <path d="M36 42L29 14C29 10 34 9 37 12L54 28Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M38 34L34 19L46 29Z" fill={p.earInner} />
            {(species === 'fox' || species === 'raccoon') && (
              <path d="M29 14C29 10 34 9 37 12L40 16L31 20Z" fill={p.accent} />
            )}
          </g>
          <g className={earRClass}>
            <path d="M96 42L103 14C103 10 98 9 95 12L78 28Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M94 34L98 19L86 29Z" fill={p.earInner} />
            {(species === 'fox' || species === 'raccoon') && (
              <path d="M103 14C103 10 98 9 95 12L92 16L101 20Z" fill={p.accent} />
            )}
          </g>
        </g>
      );
    }
    if (species === 'owl') {
      return (
        <g>
          <path d="M40 31L33 17C38 18 44 21 50 26Z" fill={p.lo} stroke={p.stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M92 31L99 17C94 18 88 21 82 26Z" fill={p.lo} stroke={p.stroke} strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
    }
    if (species === 'frog') {
      return (
        <g>
          <circle cx="46" cy="40" r="13.5" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" />
          <circle cx="86" cy="40" r="13.5" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" />
        </g>
      );
    }
    if (species === 'dolphin') {
      return (
        <path d="M58 26C60 11 72 9 76 14C73 19 73 24 75 29Z" fill={p.mid} stroke={p.stroke} strokeWidth="2.1" strokeLinejoin="round" />
      );
    }
    if (species === 'bear' || species === 'redpanda' || species === 'otter' || species === 'tiger' || species === 'capybara') {
      const r = species === 'capybara' ? 8.5 : 12.5;
      const cy = species === 'capybara' ? 31 : 30;
      const dx = species === 'capybara' ? 28 : 29;
      return (
        <g>
          <g className={earLClass}>
            <circle cx={66 - dx} cy={cy} r={r} fill={species === 'redpanda' ? p.hi : `url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" />
            <circle cx={66 - dx + 1} cy={cy + 1} r={r * 0.56} fill={p.earInner} />
          </g>
          <g className={earRClass}>
            <circle cx={66 + dx} cy={cy} r={r} fill={species === 'redpanda' ? p.hi : `url(#body_${uid})`} stroke={p.stroke} strokeWidth="2.2" />
            <circle cx={66 + dx - 1} cy={cy + 1} r={r * 0.56} fill={p.earInner} />
          </g>
        </g>
      );
    }
    return null;
  };

  // Markings & distinctive head details
  const renderHeadMarkings = () => {
    if (species === 'capybara') {
      // Iconic zen yuzu orange resting happily on capybara's head!
      return (
        <g>
          <circle cx="66" cy="21" r="8.2" fill="#f97316" stroke="#7c2d12" strokeWidth="1.7" />
          <ellipse cx="63.5" cy="18.2" rx="2.5" ry="1.4" fill="#fed7aa" fillOpacity="0.8" transform="rotate(-20 63.5 18.2)" />
          <path d="M66 13C69 8 74 9 74 12C71 14 68 14 66 13Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" strokeLinejoin="round" />
        </g>
      );
    }
    if (species === 'fox') {
      return (
        <path
          d="M34 54C42 52 49 58 66 58C83 58 90 52 98 54C98 69 86 79 66 79C46 79 34 69 34 54Z"
          fill={p.muzzle}
          fillOpacity="0.98"
        />
      );
    }
    if (species === 'redpanda') {
      return (
        <g>
          <path d="M35 55C40 49 48 53 53 60C48 67 42 70 36 66Z" fill={p.accent} fillOpacity="0.88" />
          <path d="M97 55C92 49 84 53 79 60C84 67 90 70 96 66Z" fill={p.accent} fillOpacity="0.88" />
          <ellipse cx="48" cy="40" rx="4.5" ry="2.8" fill="#fff7ee" transform="rotate(-14 48 40)" />
          <ellipse cx="84" cy="40" rx="4.5" ry="2.8" fill="#fff7ee" transform="rotate(14 84 40)" />
        </g>
      );
    }
    if (species === 'raccoon') {
      return (
        <g>
          <path d="M36 52C38 43 52 42 62 49C64 51 64 56 59 59C48 62 38 60 36 52Z" fill={p.accent} />
          <path d="M96 52C94 43 80 42 70 49C68 51 68 56 73 59C84 62 94 60 96 52Z" fill={p.accent} />
        </g>
      );
    }
    if (species === 'tiger') {
      return (
        <g stroke={p.accent} strokeWidth="2.8" strokeLinecap="round" opacity="0.82">
          <path d="M66 28V36" />
          <path d="M58 29L60 36" />
          <path d="M74 29L72 36" />
          <path d="M35 50L41 51M36 58L42 57" />
          <path d="M97 50L91 51M96 58L90 57" />
        </g>
      );
    }
    if (species === 'owl') {
      return (
        <g>
          <circle cx="50" cy="52" r="15" fill="#ffffff" stroke={p.lo} strokeWidth="1.5" />
          <circle cx="82" cy="52" r="15" fill="#ffffff" stroke={p.lo} strokeWidth="1.5" />
        </g>
      );
    }
    if (species === 'penguin') {
      return (
        <path
          d="M39 54C39 40 50 38 66 47C82 38 93 40 93 54C93 70 81 79 66 79C51 79 39 70 39 54Z"
          fill="#ffffff"
        />
      );
    }
    if (species === 'cat') {
      return (
        <g stroke={p.accent} strokeWidth="2.1" strokeLinecap="round" opacity="0.7">
          <path d="M66 27V33" />
          <path d="M60 28L62 33" />
          <path d="M72 28L70 33" />
        </g>
      );
    }
    if (species === 'shiba') {
      return (
        <g>
          <ellipse cx="52" cy="40" rx="4.6" ry="2.8" fill={p.muzzle} transform="rotate(-14 52 40)" />
          <ellipse cx="80" cy="40" rx="4.6" ry="2.8" fill={p.muzzle} transform="rotate(14 80 40)" />
        </g>
      );
    }
    if (species === 'llama') {
      return (
        <path d="M51 28C51 20 58 16 63 22C66 15 74 17 75 23C80 19 84 24 81 30Z" fill="#ffffff" stroke={p.stroke} strokeWidth="1.9" strokeLinejoin="round" />
      );
    }
    if (species === 'duck') {
      return (
        <path d="M60 25C62 17 66 17 68 23C71 19 75 21 73 27" fill={p.hi} stroke={p.stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      );
    }
    if (species === 'wolf') {
      return (
        <path d="M66 39C72 39 80 44 88 53C92 60 88 76 66 79C44 76 40 60 44 53C52 44 60 39 66 39Z" fill={p.muzzle} fillOpacity="0.92" />
      );
    }
    return null;
  };

  // Disney-style muzzle, nose, beak, bill, or elephant trunk
  const renderSnoutAndMouth = () => {
    if (species === 'toucan') {
      return (
        <g>
          <path
            d="M62 56C78 51 98 55 104 64C98 69 78 72 62 67Z"
            fill={`url(#beak_${uid})`}
            stroke={p.stroke}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M96 58C101 60 104 62 104 64C101 66 96 67 93 66Z" fill="#1e293b" />
          <path d="M64 62.5C76 63.5 90 63.5 99 63" stroke={p.stroke} strokeWidth="1.5" strokeLinecap="round" />
          <ellipse cx="78" cy="57.5" rx="8" ry="1.8" fill="#ffffff" fillOpacity="0.4" transform="rotate(-4 78 57.5)" />
        </g>
      );
    }
    if (species === 'duck' || species === 'penguin' || species === 'owl') {
      const w = species === 'duck' ? 11.5 : species === 'penguin' ? 8.5 : 6;
      const h = species === 'duck' ? 6.2 : 6.8;
      return (
        <g>
          <path
            d={`M${66 - w} 60.5Q66 ${55.5} ${66 + w} 60.5Q66 ${60.5 + h * 1.45} ${66 - w} 60.5Z`}
            fill="#f59e0b"
            stroke={p.stroke}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d={`M${66 - w + 2.5} 61.5Q66 64 ${66 + w - 2.5} 61.5`} stroke="#b45309" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );
    }
    if (species === 'elephant') {
      return (
        <g className={reduceMotion ? '' : 'mp-pet-trunk'}>
          <path
            d="M59 58C59 73 61 81 71 80C78 79 79 73 76 70C73 68 70 72 68 72C66 72 66 67 66 58"
            fill={`url(#body_${uid})`}
            stroke={p.stroke}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M61 65H66M61.5 70H66.5" stroke={p.stroke} strokeWidth="1.2" strokeLinecap="round" opacity="0.45" />
        </g>
      );
    }
    if (species === 'frog') {
      return (
        <g>
          <ellipse cx="66" cy="64" rx="18" ry="8" fill={p.belly} fillOpacity="0.55" />
          <path d={isSleepy ? 'M54 63Q66 67 78 63' : isExcited ? 'M49 60Q66 75 83 60' : 'M50 61Q66 71 82 61'} stroke={p.stroke} strokeWidth="2.3" strokeLinecap="round" fill={isExcited && !isSleepy ? '#fb7185' : 'none'} />
          <circle cx="62" cy="57" r="1.4" fill={p.nose} opacity="0.7" />
          <circle cx="70" cy="57" r="1.4" fill={p.nose} opacity="0.7" />
        </g>
      );
    }
    if (species === 'capybara') {
      return (
        <g>
          <rect x="52" y="55" width="28" height="19" rx="9" fill={p.muzzle} stroke={p.stroke} strokeWidth="1.8" />
          <ellipse cx="60" cy="60.5" rx="2.1" ry="1.4" fill={p.nose} />
          <ellipse cx="72" cy="60.5" rx="2.1" ry="1.4" fill={p.nose} />
          <path d="M66 61.5V66M60 67.5Q66 70 72 67.5" stroke={p.stroke} strokeWidth="1.9" strokeLinecap="round" />
        </g>
      );
    }
    if (species === 'dolphin') {
      return (
        <g>
          <ellipse cx="66" cy="63" rx="17" ry="10" fill={p.muzzle} />
          <path d={isSleepy ? 'M57 65Q66 68 75 65' : 'M54 64Q66 72 78 64'} stroke={p.stroke} strokeWidth="2.1" strokeLinecap="round" />
        </g>
      );
    }

    // Classic plush mammal muzzle (fox, redpanda, otter, wolf, lion, dragon, bunny, koala, raccoon, shiba, cat, bear, tiger, hedgehog, llama, axolotl)
    const isKoala = species === 'koala';
    return (
      <g>
        {species !== 'axolotl' && (
          <ellipse cx="66" cy="67" rx="13.5" ry="9" fill={p.muzzle || p.belly} fillOpacity="0.96" />
        )}

        {/* Nose */}
        {species !== 'axolotl' && (
          isKoala ? (
            <g>
              <ellipse cx="66" cy="62" rx="6" ry="7.4" fill={p.nose} />
              <ellipse cx="64.2" cy="58.6" rx="1.8" ry="2.2" fill="#ffffff" fillOpacity="0.42" />
            </g>
          ) : (
            <g>
              <ellipse cx="66" cy="63" rx={species === 'bear' || species === 'lion' || species === 'tiger' ? 4.8 : 3.9} ry={species === 'bear' ? 3.2 : 2.7} fill={p.nose} />
              <ellipse cx="64.7" cy="62" rx="1.4" ry="0.8" fill="#ffffff" fillOpacity="0.62" />
            </g>
          )
        )}

        {/* Sweet shy smile + optional excited pink tongue */}
        {isSleepy ? (
          <path d="M62 69Q66 71 70 69" stroke={p.stroke} strokeWidth="1.9" strokeLinecap="round" />
        ) : species === 'axolotl' ? (
          <path d={isExcited ? 'M57 65Q66 73 75 65' : 'M58.5 65.5Q66 71 73.5 65.5'} stroke={p.stroke} strokeWidth="2" strokeLinecap="round" />
        ) : (
          <g>
            {(isExcited || isCelebrating) && (
              <path
                d="M63 69C63 74 69 74 69 69Z"
                fill="#fb7185"
                stroke={p.stroke}
                strokeWidth="1.3"
                strokeLinejoin="round"
                className={reduceMotion ? '' : 'mp-dog-tongue'}
              />
            )}
            <path
              d="M59.5 68C61.8 70.6 64.5 69.8 66 67.2C67.5 69.8 70.2 70.6 72.5 68"
              stroke={p.stroke}
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* Delicate cartoon whiskers for fox, cat, otter, raccoon, bunny, tiger */}
        {(species === 'cat' || species === 'otter' || species === 'bunny' || species === 'tiger') && (
          <g stroke={p.stroke} strokeOpacity="0.48" strokeWidth="1.3" strokeLinecap="round">
            <path d="M44 61L32 58M44 65L33 67" />
            <path d="M88 61L100 58M88 65L99 67" />
          </g>
        )}
      </g>
    );
  };

  // Layered companion eyes: narrow white sclera rim, vertical-gradient iris, large soft pupil, matching dual highlights, lower crescent & pleading shimmer
  const renderEyes = () => {
    if (isSleepy) {
      return (
        <g>
          <path d={`M${eyeXLeft - 7} ${eyeY + 2}Q${eyeXLeft} ${eyeY + 7.5} ${eyeXLeft + 7} ${eyeY + 2}`} stroke={p.stroke} strokeWidth="2.6" strokeLinecap="round" />
          <path d={`M${eyeXRight - 7} ${eyeY + 2}Q${eyeXRight} ${eyeY + 7.5} ${eyeXRight + 7} ${eyeY + 2}`} stroke={p.stroke} strokeWidth="2.6" strokeLinecap="round" />
        </g>
      );
    }
    if (isCelebrating) {
      return (
        <g>
          <path d={`M${eyeXLeft - 7.5} ${eyeY + 2.5}Q${eyeXLeft} ${eyeY - 6} ${eyeXLeft + 7.5} ${eyeY + 2.5}`} stroke={p.stroke} strokeWidth="3" strokeLinecap="round" />
          <path d={`M${eyeXRight - 7.5} ${eyeY + 2.5}Q${eyeXRight} ${eyeY - 6} ${eyeXRight + 7.5} ${eyeY + 2.5}`} stroke={p.stroke} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    }

    const browLift = isExcited ? -2.2 : isPleading ? -2.4 : isSurprised ? -2.8 : isCurious ? -1.1 : 0;
    const hideBrow = isBird || species === 'frog' || species === 'axolotl' || species === 'capybara' || species === 'dolphin';
    const isCozyDarkEye = species === 'frog' || species === 'axolotl' || species === 'capybara';
    const gazeShiftX = isShy ? 2.4 : clampedX * 0.45;
    const gazeShiftY = isPleading ? -1.6 : isShy ? 1.8 : clampedY * 0.45;
    const pupilRx = isPleading ? eyeR * 0.72 : isSurprised ? eyeR * 0.46 : eyeR * 0.62;
    const pupilRy = isPleading ? eyeR * 0.76 : isSurprised ? eyeR * 0.49 : eyeR * 0.66;

    const renderSingleEye = (cx: number, isLeft: boolean) => (
      <g>
        {!hideBrow && (
          <path
            d={
              isPleading
                ? isLeft
                  ? `M${cx - 4.8} ${eyeY - eyeR - 0.8}Q${cx} ${eyeY - eyeR - 4.2} ${cx + 4.8} ${eyeY - eyeR - 5.8}`
                  : `M${cx - 4.8} ${eyeY - eyeR - 5.8}Q${cx} ${eyeY - eyeR - 4.2} ${cx + 4.8} ${eyeY - eyeR - 0.8}`
                : isLeft
                  ? `M${cx - 4.6} ${eyeY - eyeR - 1.8 + browLift}Q${cx} ${eyeY - eyeR - 4.8 + browLift + (isCurious ? -1.0 : 0)} ${cx + 4.4} ${eyeY - eyeR - 3.6 + browLift}`
                  : `M${cx - 4.4} ${eyeY - eyeR - 3.6 + browLift}Q${cx} ${eyeY - eyeR - 4.8 + browLift + (isCurious ? 1.0 : 0)} ${cx + 4.6} ${eyeY - eyeR - 1.8 + browLift}`
            }
            stroke={p.stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.65"
          />
        )}
        {/* Layer 1: Narrow warm-white sclera rim so gaze has clear direction */}
        <ellipse
          cx={cx}
          cy={eyeY}
          rx={eyeR * 1.03}
          ry={eyeR * 1.09}
          fill="#fbf8f4"
          stroke={p.stroke}
          strokeWidth="1.3"
        />
        {/* Layer 2: Huge vertical-gradient iris (deep top -> warm glowing bottom) */}
        <ellipse
          cx={cx}
          cy={eyeY}
          rx={eyeR * 0.92}
          ry={eyeR * 0.98}
          fill={isCozyDarkEye ? `url(#iris_${uid})` : `url(#iris_${uid})`}
          stroke={p.irisLo}
          strokeWidth="0.9"
        />
        <g transform={`translate(${gazeShiftX.toFixed(2)} ${gazeShiftY.toFixed(2)})`}>
          {/* Layer 3: Large dark soft-edged pupil (swells on pleading, shrinks on surprised) */}
          <ellipse cx={cx} cy={eyeY - eyeR * 0.02} rx={pupilRx} ry={pupilRy} fill="#120b10" />
          {/* Layer 6: Faint reflected warm colour crescent along lower iris edge */}
          <path
            d={`M${cx - eyeR * 0.56} ${eyeY + eyeR * 0.48}Q${cx} ${eyeY + eyeR * 0.90} ${cx + eyeR * 0.56} ${eyeY + eyeR * 0.48}`}
            stroke={isCozyDarkEye ? '#e3c099' : p.irisHi}
            strokeWidth={eyeR * 0.16}
            strokeLinecap="round"
            opacity="0.72"
          />
          {/* Subtle pleading moisture sheen along lower lid (zero tears) */}
          {isPleading && (
            <path
              d={`M${cx - eyeR * 0.52} ${eyeY + eyeR * 0.60}Q${cx} ${eyeY + eyeR * 0.92} ${cx + eyeR * 0.52} ${eyeY + eyeR * 0.60}`}
              stroke="#fffefa"
              strokeWidth={Math.max(1.2, eyeR * 0.11)}
              strokeLinecap="round"
              opacity="0.78"
            />
          )}
          {/* Layer 4: Primary large upper-left highlight (matched in both eyes) */}
          <ellipse
            cx={cx - eyeR * 0.27}
            cy={eyeY - eyeR * 0.30}
            rx={isPleading ? eyeR * 0.31 : eyeR * 0.26}
            ry={isPleading ? eyeR * 0.26 : eyeR * 0.22}
            fill="#fffefa"
            transform={`rotate(-18 ${cx - eyeR * 0.27} ${eyeY - eyeR * 0.30})`}
          />
          {/* Layer 5: Smaller diagonally opposite highlight (matched in both eyes) */}
          <circle cx={cx + eyeR * 0.30} cy={eyeY + eyeR * 0.29} r={isPleading ? eyeR * 0.125 : eyeR * 0.10} fill="#fffefa" fillOpacity="0.92" />
          {/* Extra tiny sparkle on excited */}
          {isExcited && (
            <circle cx={cx + eyeR * 0.04} cy={eyeY - eyeR * 0.44} r={eyeR * 0.09} fill="#fffdf8" />
          )}
        </g>
        {/* Proud serene half-closed upper lid */}
        {isProud && (
          <path
            d={`M${cx - eyeR * 0.92} ${eyeY + eyeR * 0.05}Q${cx} ${eyeY - eyeR * 0.55} ${cx + eyeR * 0.92} ${eyeY + eyeR * 0.05}`}
            fill="none"
            stroke={p.stroke}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        )}
        {/* Layer 7: Soft dark upper lid line slightly thicker at outer corner */}
        <path
          d={`M${cx - eyeR * 0.96} ${eyeY - eyeR * 0.30}Q${cx} ${eyeY - eyeR * 1.24} ${cx + eyeR * 0.96} ${eyeY - eyeR * 0.30}`}
          stroke={p.stroke}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </g>
    );

    return (
      <g className={reduceMotion ? '' : 'mp-pet-blink'}>
        {renderSingleEye(eyeXLeft, true)}
        {renderSingleEye(eyeXRight, false)}
      </g>
    );
  };

  // Wings for bird species (owl, penguin, toucan, duck)
  const renderBirdWings = () => {
    if (!isBird) return null;
    const wingColor = species === 'duck' ? p.hi : p.mid;
    return (
      <g>
        <path
          d={isWaving ? 'M43 76C26 67 22 50 32 48C38 56 42 66 44 74Z' : 'M43 75C30 80 31 94 44 96C46 89 45 81 43 75Z'}
          fill={wingColor}
          stroke={p.stroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M89 75C102 80 101 94 88 96C86 89 87 81 89 75Z"
          fill={wingColor}
          stroke={p.stroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
    );
  };

  // Paws / webbed feet / hooves
  const renderFeet = () => {
    if (isBird) {
      return (
        <g>
          <ellipse cx="54" cy="99" rx="8.5" ry="4.5" fill={species === 'owl' ? '#f59e0b' : '#f97316'} stroke={p.stroke} strokeWidth="1.9" />
          <ellipse cx="78" cy="99" rx="8.5" ry="4.5" fill={species === 'owl' ? '#f59e0b' : '#f97316'} stroke={p.stroke} strokeWidth="1.9" />
        </g>
      );
    }
    if (species === 'dolphin') {
      return (
        <g>
          <path d="M44 85C33 88 28 96 36 99C41 96 45 92 47 88Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M88 85C99 88 104 96 96 99C91 96 87 92 85 88Z" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
    }
    return (
      <g>
        {/* Back hind paws */}
        <ellipse cx="47" cy="98" rx="7.2" ry="4.8" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2" />
        <ellipse cx="85" cy="98" rx="7.2" ry="4.8" fill={`url(#body_${uid})`} stroke={p.stroke} strokeWidth="2" />
        {/* Front paw (left waves happily!) */}
        <g className={isWaving && !reduceMotion ? 'mp-pet-wave-paw' : ''}>
          {isWaving ? (
            <g>
              <ellipse cx="36" cy="75" rx="6.2" ry="8.4" transform="rotate(-26 36 75)" fill={p.belly} stroke={p.stroke} strokeWidth="2" />
              <circle cx="34.8" cy="72" r="1.6" fill="#fca5a5" fillOpacity="0.72" />
            </g>
          ) : (
            <ellipse cx="55.5" cy="96.5" rx="6.8" ry="4.9" fill={species === 'elephant' ? p.mid : p.belly} stroke={p.stroke} strokeWidth="1.9" />
          )}
        </g>
        <ellipse cx="76.5" cy="96.5" rx="6.8" ry="4.9" fill={species === 'elephant' ? p.mid : p.belly} stroke={p.stroke} strokeWidth="1.9" />
        {isWaving && (
          <ellipse cx="55.5" cy="96.5" rx="6.8" ry="4.9" fill={species === 'elephant' ? p.mid : p.belly} stroke={p.stroke} strokeWidth="1.9" />
        )}
      </g>
    );
  };

  return (
    <svg
      width={size}
      height={showCushion ? Math.round(size * 1.08) : size}
      viewBox={showCushion ? '0 0 132 132' : '0 0 132 118'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ filter: 'saturate(0.9) brightness(0.97)' }}
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`body_${uid}`} cx="36%" cy="26%" r="76%">
          <stop offset="0%" stopColor={p.hi} />
          <stop offset="56%" stopColor={p.mid} />
          <stop offset="100%" stopColor={p.lo} />
        </radialGradient>
        <linearGradient id={`iris_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.irisLo} />
          <stop offset="52%" stopColor={p.irisHi} />
          <stop offset="100%" stopColor={p.irisHi} />
        </linearGradient>
        <linearGradient id={`beak_${uid}`} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor="#facc15" />
          <stop offset="48%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
        <radialGradient id={`cheek_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={p.cheek} stopOpacity={isShy ? '0.68' : '0.45'} />
          <stop offset="100%" stopColor={p.cheek} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`cushion_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--mp-pet-cushion)" />
          <stop offset="100%" stopColor="var(--mp-pet-cushion-rim)" />
        </linearGradient>
      </defs>

      {/* Cozy Woven Resting Cushion */}
      {showCushion && (
        <g>
          <ellipse cx="66" cy="117" rx="51" ry="11" fill="#000" fillOpacity="0.16" />
          <ellipse cx="66" cy="108" rx="47" ry="15" fill={`url(#cushion_${uid})`} stroke="var(--mp-pet-cushion-rim)" strokeWidth="2" />
          <ellipse cx="66" cy="105" rx="39" ry="9.5" fill="none" stroke="#d4a76a" strokeOpacity="0.4" strokeWidth="1.2" strokeDasharray="3 4" />
          <circle cx="20" cy="109" r="3" fill="#d4a76a" fillOpacity="0.7" />
          <circle cx="112" cy="109" r="3" fill="#d4a76a" fillOpacity="0.7" />
        </g>
      )}

      {/* Grounded Contact Shadow scaled by permanent growth stage */}
      {!showCushion && (
        <ellipse cx="66" cy="105" rx={Math.round(30 * svgStageScale)} ry="5" fill="#1e1b18" fillOpacity="0.18" />
      )}

      {/* Stage 4+ Soft Companion Aura Ground Glow */}
      {clampedStage >= 4 && (
        <ellipse
          cx="66"
          cy="102"
          rx={clampedStage >= 5 ? 36 : 29}
          ry={clampedStage >= 5 ? 8.5 : 6.2}
          fill={clampedStage >= 5 ? p.hi : p.collar}
          fillOpacity={clampedStage >= 5 ? 0.28 : 0.16}
        />
      )}

      {/* Shared ground-line growth transform: Newborn -> Baby -> Kid -> Grown -> Legendary */}
      <g
        className={motionClass}
        transform={`translate(66 102) scale(${svgStageScale}) translate(-66 -102)`}
      >
        {/* Stage 1 Newborn eggshell & leaf keepsake resting beside it */}
        {clampedStage === 1 && (
          <g>
            <path d="M95 100C95 92 103 88 109 94C112 97 110 102 102 102Z" fill="#f7efe4" stroke={p.stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M96 95L101 92L104 96L108 93" stroke={p.stroke} strokeWidth="1.2" strokeLinecap="round" fill="none" />
            <ellipse cx="26" cy="99" rx="7" ry="3.2" fill="#4ea86d" stroke={p.stroke} strokeWidth="1.2" transform="rotate(-14 26 99)" />
          </g>
        )}

        {/* Stage 5 Spirit Halo */}
        {clampedStage >= 5 && (
          <ellipse cx="66" cy="12" rx="20" ry="4.4" stroke="#fbbf24" strokeWidth="2.5" strokeOpacity="0.95" />
        )}

        {/* Tail */}
        {renderTail()}

        {/* Plump Expressive Cartoon Body */}
        <path
          d="M42 72C37 86 42 101 66 101C90 101 95 86 90 72Z"
          fill={`url(#body_${uid})`}
          stroke={p.stroke}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <ellipse cx="66" cy="87" rx="16.5" ry="11.8" fill={p.belly} fillOpacity="0.95" />

        {/* Subtle owl chest feather scallops */}
        {species === 'owl' && (
          <g stroke={p.lo} strokeWidth="1.4" strokeLinecap="round" fill="none">
            <path d="M56 84Q60 88 64 84M68 84Q72 88 76 84" />
            <path d="M60 91Q66 95 72 91" />
          </g>
        )}

        {/* Bird wings */}
        {renderBirdWings()}

        {/* Evolution Accessories (Stage 2+ Collar, Stage 3+ Emerald Scarf, Stage 4+ Gold Star Crest) */}
        {stage >= 2 && (
          <g>
            <path
              d="M44 74.5C56 80.5 76 80.5 88 74.5"
              stroke={species === 'llama' ? p.accent : p.collar}
              strokeWidth={stage >= 3 ? '6.5' : '4.8'}
              strokeLinecap="round"
            />
            {stage >= 3 && (
              <path
                d="M55 78L66 93L77 78Z"
                fill={species === 'llama' ? p.accent : p.collar}
                stroke={p.stroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            )}
            <circle cx="66" cy="80.5" r={stage >= 4 ? '4.8' : '4'} fill="#fbbf24" stroke="#92400e" strokeWidth="1.3" />
            <circle cx="64.8" cy="79.2" r="1.1" fill="#fef3c7" />
          </g>
        )}

        {/* Head Assembly (baby-scaled on younger stages + expressive tilt on curious/pleading/shy) */}
        <g
          transform={`${
            isPleading
              ? 'rotate(12 66 64) '
              : isShy
                ? 'rotate(-6 66 64) '
                : isCurious && !reduceMotion
                  ? 'rotate(-5 66 55) '
                  : ''
          }translate(66 74) scale(${svgHeadScale}) translate(-66 -74)`}
        >
          {renderBackHeadFeatures()}

          {/* Rounded Plush Head */}
          <path
            d={
              species === 'capybara'
                ? 'M66 28C86 28 96 39 96 56C96 71 85 79 66 79C47 79 36 71 36 56C36 39 46 28 66 28Z'
                : 'M66 24C86 24 98 37 98 54C98 70 86 79 66 79C46 79 34 70 34 54C34 37 46 24 66 24Z'
            }
            fill={`url(#body_${uid})`}
            stroke={p.stroke}
            strokeWidth="2.3"
          />

          {/* Species Markings */}
          {renderHeadMarkings()}

          {/* Soft Painted Forehead Rim Light */}
          <ellipse cx="54" cy="33" rx="8.5" ry="3.5" fill="#fffaf2" fillOpacity="0.18" transform="rotate(-14 54 33)" />

          {/* Cheek Fluffy Blushes */}
          <circle cx="40.5" cy="61.5" r="7.2" fill={`url(#cheek_${uid})`} />
          <circle cx="91.5" cy="61.5" r="7.2" fill={`url(#cheek_${uid})`} />

          {/* Signature Disney Glossy Eyes */}
          {renderEyes()}

          {/* Species Snout / Beak / Trunk / Smile */}
          {renderSnoutAndMouth()}
        </g>

        {/* Feet & Waving / Pleading Paws */}
        {isPleading ? (
          <g>
            <ellipse cx="59" cy="84" rx="5.5" ry="4.6" fill={p.belly} stroke={p.stroke} strokeWidth="1.8" />
            <ellipse cx="73" cy="84" rx="5.5" ry="4.6" fill={p.belly} stroke={p.stroke} strokeWidth="1.8" />
            <circle cx="66" cy="81" r="4.2" fill="#fbbf24" stroke="#92400e" strokeWidth="1.3" />
          </g>
        ) : (
          renderFeet()
        )}

        {/* Sleepy Floating Zzz */}
        {isSleepy && !reduceMotion && (
          <g className="mp-pet-zzz" fill="var(--mp-text-muted)" fontFamily="var(--font-hand)" fontWeight="700">
            <text x="96" y="34" fontSize="14">z</text>
            <text x="106" y="24" fontSize="11">z</text>
          </g>
        )}

        {/* Celebration Confetti */}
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
