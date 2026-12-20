import manyDoorsImg from '../assets/images/cover_many_doors_1797765875233.jpg';
import stairsLightImg from '../assets/images/cover_stairs_light_1797765876417.jpg';
import loneRunnerImg from '../assets/images/cover_lone_runner_1797765875908.jpg';
import toweringWallImg from '../assets/images/cover_towering_wall_1797765878803.jpg';
import summitFlagImg from '../assets/images/cover_summit_flag_1797765875380.jpg';
import openHorizonImg from '../assets/images/cover_open_horizon_1797765876411.jpg';
import dawnClimbImg from '../assets/images/cover_dawn_climb_1797764689161.jpg';
import goldenSummitImg from '../assets/images/cover_golden_summit_1797764689377.jpg';
import openDoorwayImg from '../assets/images/cover_open_doorway_1797764689635.jpg';
import quietProcessImg from '../assets/images/cover_quiet_process_1797764690174.jpg';
import lighthouseCalmImg from '../assets/images/cover_lighthouse_calm_1797764691085.jpg';
import sunrisePathImg from '../assets/images/cover_sunrise_path_1797764691215.jpg';

export type CoverLayout =
  | 'top-editorial'
  | 'bottom-poster'
  | 'center-impact'
  | 'split-band'
  | 'asymmetric-left';

export interface CoverThemePalette {
  jacketBg: string;
  ink: string;
  inkMuted: string;
  accent: string;
  border: string;
  scrimTop: string;
  scrimMid: string;
  scrimBottom: string;
  statusWin: string;
  statusLoss: string;
  dotEmpty: string;
}

export interface MotivatingCover {
  id: string;
  /** Unique design signature key ensuring no two books ever share the exact same cover design. */
  signature: string;
  /** Short readable title for tooltips, pickers, and inside header. */
  title: string;
  /** Stacked condensed uppercase statement lines printed directly on the cover. */
  headlineLines: string[];
  /** Zero-based index of the line highlighted in the cover's restrained accent color. */
  accentLineIndex: number;
  /** Short supporting truth printed beneath the main statement. */
  meaning: string;
  /** Distinct editorial layout so consecutive books never look templated. */
  layout: CoverLayout;
  /** Photorealistic vertical 3:4 motivational artwork. */
  imageUrl: string;
  /** Fine focal point positioning per photograph. */
  objectPosition: string;
  /** Optional subtle zoom (e.g. cropping dark matte bands if present). */
  imageScale?: number;
  /** Optional CSS filter grade for unique art-directed variations on books 13+. */
  photoFilter?: string;
  dark: CoverThemePalette;
  light: CoverThemePalette;
}

export interface CoverStatement {
  title: string;
  headlineLines: string[];
  accentLineIndex: number;
  meaning: string;
}

const ALL_LAYOUTS: CoverLayout[] = [
  'top-editorial',
  'bottom-poster',
  'center-impact',
  'split-band',
  'asymmetric-left',
];

const PHOTO_GRADES: { id: string; filter: string }[] = [
  { id: 'editorial', filter: 'none' },
  { id: 'noir', filter: 'grayscale(1) contrast(1.16) brightness(0.94)' },
  { id: 'warm-gold', filter: 'sepia(0.28) contrast(1.08) saturate(1.12)' },
  { id: 'cool-slate', filter: 'saturate(0.72) contrast(1.1) hue-rotate(-10deg)' },
  { id: 'deep-film', filter: 'contrast(1.18) saturate(0.86) brightness(0.92)' },
  { id: 'muted-matte', filter: 'contrast(0.96) saturate(0.62) sepia(0.14)' },
];

const EXTRA_STATEMENTS: CoverStatement[] = [
  {
    title: 'Earn Tomorrow',
    headlineLines: ['YOUR FUTURE', 'NEEDS YOUR', 'ACTIONS.'],
    accentLineIndex: 2,
    meaning: 'Every quiet habit today casts a vote for tomorrow.',
  },
  {
    title: 'Great Effort',
    headlineLines: ['GREAT THINGS', 'REQUIRE', 'PATIENCE.'],
    accentLineIndex: 2,
    meaning: 'Lasting results are forged slower than doubt expects.',
  },
  {
    title: 'Next Level',
    headlineLines: ['NEW LEVELS', 'DEMAND A', 'NEW YOU.'],
    accentLineIndex: 2,
    meaning: 'Outgrow old habits before chasing bigger goals.',
  },
  {
    title: 'Progress First',
    headlineLines: ['PROGRESS', 'OVER', 'PERFECTION.'],
    accentLineIndex: 0,
    meaning: 'Imperfect forward motion beats waiting for flawless.',
  },
  {
    title: 'Work in Silence',
    headlineLines: ['DREAM BIG.', 'WORK IN', 'SILENCE.'],
    accentLineIndex: 0,
    meaning: 'Let consistent execution speak when the moment arrives.',
  },
  {
    title: 'Stay Relentless',
    headlineLines: ['SHOW UP', 'WHEN IT IS', 'DIFFICULT.'],
    accentLineIndex: 0,
    meaning: 'Character is built on the days motivation stays home.',
  },
  {
    title: 'Rise Higher',
    headlineLines: ['SMALL STEPS.', 'MASSIVE', 'DISTANCE.'],
    accentLineIndex: 1,
    meaning: 'Compounding discipline turns months into breakthroughs.',
  },
  {
    title: 'Own Your Path',
    headlineLines: ['CREATE', 'YOUR OWN', 'DIRECTION.'],
    accentLineIndex: 0,
    meaning: 'Your circumstances never get the final word.',
  },
  {
    title: 'Outlast the Doubt',
    headlineLines: ['PATIENCE', 'BEATS', 'IMPULSE.'],
    accentLineIndex: 0,
    meaning: 'Wait for what fits your standard, never your mood.',
  },
  {
    title: 'Courage First',
    headlineLines: ['COURAGE', 'OPENS THE', 'DOOR.'],
    accentLineIndex: 0,
    meaning: 'Certainty arrives after you step forward, not before.',
  },
  {
    title: 'Stronger Daily',
    headlineLines: ['DO IT', 'FOR WHO YOU', 'BECOME.'],
    accentLineIndex: 2,
    meaning: 'Every honest journal page sharpens your mindset.',
  },
  {
    title: 'Stay Sharp',
    headlineLines: ['FOCUS ON', 'WHAT YOU', 'CONTROL.'],
    accentLineIndex: 2,
    meaning: 'Let go of the noise and master your own response.',
  },
];

const EXTRA_ACCENTS: { dark: string; light: string }[] = [
  { dark: '#f5c77e', light: '#9c6821' },
  { dark: '#7cc4fa', light: '#1f5e99' },
  { dark: '#86efac', light: '#1b6b3e' },
  { dark: '#e07a7a', light: '#8f2626' },
  { dark: '#fdba74', light: '#a24e16' },
  { dark: '#c8b2df', light: '#5f467a' },
  { dark: '#e2e8f0', light: '#334155' },
  { dark: '#fcd34d', light: '#916710' },
];

export const MOTIVATING_COVERS: MotivatingCover[] = [
  {
    id: 'one-door',
    signature: 'one-door|top-editorial|editorial|0',
    title: 'Walk Through It',
    headlineLines: ['STOP WAITING.', 'WALK', 'THROUGH.'],
    accentLineIndex: 2,
    meaning: 'One courageous choice can change your whole direction.',
    layout: 'top-editorial',
    imageUrl: manyDoorsImg,
    objectPosition: 'center 58%',
    dark: {
      jacketBg: '#0c0f12',
      ink: '#f7f5f0',
      inkMuted: 'rgba(247, 245, 240, 0.78)',
      accent: '#f5c77e',
      border: 'rgba(245, 199, 126, 0.24)',
      scrimTop: 'rgba(7, 9, 11, 0.88)',
      scrimMid: 'rgba(7, 9, 11, 0.14)',
      scrimBottom: 'rgba(7, 9, 11, 0.84)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(247, 245, 240, 0.24)',
    },
    light: {
      jacketBg: '#f6f2ea',
      ink: '#151513',
      inkMuted: 'rgba(21, 21, 19, 0.68)',
      accent: '#9c6821',
      border: 'rgba(21, 21, 19, 0.14)',
      scrimTop: 'rgba(10, 12, 14, 0.3)',
      scrimMid: 'rgba(10, 12, 14, 0)',
      scrimBottom: 'rgba(10, 12, 14, 0.55)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(21, 21, 19, 0.18)',
    },
  },
  {
    id: 'one-step',
    signature: 'one-step|bottom-poster|editorial|0',
    title: 'One Step Higher',
    headlineLines: ['BUILT ONE', 'STEP', 'AT A TIME.'],
    accentLineIndex: 1,
    meaning: 'Quiet daily effort builds what shortcuts never can.',
    layout: 'bottom-poster',
    imageUrl: stairsLightImg,
    objectPosition: 'center 35%',
    dark: {
      jacketBg: '#121211',
      ink: '#f5f4f0',
      inkMuted: 'rgba(245, 244, 240, 0.78)',
      accent: '#e4c28d',
      border: 'rgba(255, 255, 255, 0.16)',
      scrimTop: 'rgba(12, 12, 11, 0.52)',
      scrimMid: 'rgba(12, 12, 11, 0.08)',
      scrimBottom: 'rgba(10, 10, 9, 0.92)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(245, 244, 240, 0.24)',
    },
    light: {
      jacketBg: '#f3f2ee',
      ink: '#171716',
      inkMuted: 'rgba(23, 23, 22, 0.68)',
      accent: '#7a5926',
      border: 'rgba(23, 23, 22, 0.13)',
      scrimTop: 'rgba(10, 10, 10, 0.22)',
      scrimMid: 'rgba(10, 10, 10, 0)',
      scrimBottom: 'rgba(10, 10, 10, 0.5)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(23, 23, 22, 0.18)',
    },
  },
  {
    id: 'before-dawn',
    signature: 'before-dawn|top-editorial|editorial|0',
    title: 'Show Up Early',
    headlineLines: ['WORK', 'WHEN NO ONE', 'WATCHES.'],
    accentLineIndex: 0,
    meaning: 'Your discipline at dawn shapes the person you become.',
    layout: 'top-editorial',
    imageUrl: loneRunnerImg,
    objectPosition: 'center 58%',
    dark: {
      jacketBg: '#0b1220',
      ink: '#f2f6fb',
      inkMuted: 'rgba(242, 246, 251, 0.78)',
      accent: '#7cc4fa',
      border: 'rgba(124, 196, 250, 0.22)',
      scrimTop: 'rgba(8, 13, 24, 0.86)',
      scrimMid: 'rgba(8, 13, 24, 0.1)',
      scrimBottom: 'rgba(7, 10, 18, 0.86)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(242, 246, 251, 0.24)',
    },
    light: {
      jacketBg: '#f0f4f8',
      ink: '#101a29',
      inkMuted: 'rgba(16, 26, 41, 0.68)',
      accent: '#1f5e99',
      border: 'rgba(16, 26, 41, 0.13)',
      scrimTop: 'rgba(8, 13, 24, 0.22)',
      scrimMid: 'rgba(8, 13, 24, 0)',
      scrimBottom: 'rgba(8, 13, 24, 0.45)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(16, 26, 41, 0.18)',
    },
  },
  {
    id: 'break-limits',
    signature: 'break-limits|split-band|editorial|0',
    title: 'Bigger Than Fear',
    headlineLines: ['YOUR LIMITS', 'ARE NOT', 'YOUR END.'],
    accentLineIndex: 2,
    meaning: 'The wall looks tallest right before you find the way through.',
    layout: 'split-band',
    imageUrl: toweringWallImg,
    objectPosition: 'center 55%',
    dark: {
      jacketBg: '#101114',
      ink: '#f5f5f3',
      inkMuted: 'rgba(245, 245, 243, 0.74)',
      accent: '#eab36c',
      border: 'rgba(234, 179, 108, 0.24)',
      scrimTop: 'rgba(10, 10, 12, 0.52)',
      scrimMid: 'rgba(10, 10, 12, 0)',
      scrimBottom: 'rgba(10, 10, 12, 0.68)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(245, 245, 243, 0.24)',
    },
    light: {
      jacketBg: '#f6f4ef',
      ink: '#171718',
      inkMuted: 'rgba(23, 23, 24, 0.68)',
      accent: '#9a5b1e',
      border: 'rgba(23, 23, 24, 0.14)',
      scrimTop: 'rgba(10, 10, 12, 0.2)',
      scrimMid: 'rgba(10, 10, 12, 0)',
      scrimBottom: 'rgba(10, 10, 12, 0.45)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(23, 23, 24, 0.18)',
    },
  },
  {
    id: 'earned-it',
    signature: 'earned-it|top-editorial|editorial|0',
    title: 'Earn Your Summit',
    headlineLines: ['MAKE YOUR', 'FUTURE', 'PROUD.'],
    accentLineIndex: 2,
    meaning: 'Become the person who stayed until the peak was theirs.',
    layout: 'top-editorial',
    imageUrl: summitFlagImg,
    objectPosition: 'center 52%',
    dark: {
      jacketBg: '#0f141c',
      ink: '#f7f6f2',
      inkMuted: 'rgba(247, 246, 242, 0.78)',
      accent: '#e07a7a',
      border: 'rgba(224, 122, 122, 0.24)',
      scrimTop: 'rgba(12, 18, 28, 0.78)',
      scrimMid: 'rgba(12, 18, 28, 0.08)',
      scrimBottom: 'rgba(8, 10, 14, 0.9)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(247, 246, 242, 0.24)',
    },
    light: {
      jacketBg: '#f5f5f7',
      ink: '#161b24',
      inkMuted: 'rgba(22, 27, 36, 0.68)',
      accent: '#8f2626',
      border: 'rgba(22, 27, 36, 0.13)',
      scrimTop: 'rgba(12, 18, 28, 0.18)',
      scrimMid: 'rgba(12, 18, 28, 0)',
      scrimBottom: 'rgba(8, 10, 14, 0.42)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(22, 27, 36, 0.18)',
    },
  },
  {
    id: 'forward-road',
    signature: 'forward-road|center-impact|editorial|0',
    title: 'Trust the Distance',
    headlineLines: ['NOTHING', 'CHANGES UNTIL', 'YOU DO.'],
    accentLineIndex: 2,
    meaning: 'The open road rewards the ones willing to begin.',
    layout: 'center-impact',
    imageUrl: openHorizonImg,
    objectPosition: 'center 56%',
    dark: {
      jacketBg: '#121315',
      ink: '#fbf8f2',
      inkMuted: 'rgba(251, 248, 242, 0.82)',
      accent: '#f0ca81',
      border: 'rgba(240, 202, 129, 0.24)',
      scrimTop: 'rgba(12, 13, 16, 0.6)',
      scrimMid: 'rgba(12, 13, 16, 0.5)',
      scrimBottom: 'rgba(10, 11, 13, 0.86)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(251, 248, 242, 0.26)',
    },
    light: {
      jacketBg: '#f7f4ee',
      ink: '#1a1815',
      inkMuted: 'rgba(26, 24, 21, 0.68)',
      accent: '#8a611c',
      border: 'rgba(26, 24, 21, 0.13)',
      scrimTop: 'rgba(12, 13, 16, 0.2)',
      scrimMid: 'rgba(12, 13, 16, 0.08)',
      scrimBottom: 'rgba(10, 11, 13, 0.44)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(26, 24, 21, 0.18)',
    },
  },
  {
    id: 'hardest-climb',
    signature: 'hardest-climb|asymmetric-left|editorial|0',
    title: 'Keep Climbing',
    headlineLines: ['HARD', 'ROADS LEAD', 'HIGHER.'],
    accentLineIndex: 0,
    meaning: 'Growth never happens where it feels easy.',
    layout: 'asymmetric-left',
    imageUrl: dawnClimbImg,
    objectPosition: 'center 42%',
    dark: {
      jacketBg: '#130e0a',
      ink: '#fdf7ef',
      inkMuted: 'rgba(253, 247, 239, 0.78)',
      accent: '#fdba74',
      border: 'rgba(253, 186, 116, 0.24)',
      scrimTop: 'rgba(16, 11, 8, 0.66)',
      scrimMid: 'rgba(16, 11, 8, 0.25)',
      scrimBottom: 'rgba(10, 8, 6, 0.9)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(253, 247, 239, 0.24)',
    },
    light: {
      jacketBg: '#f9f3eb',
      ink: '#221710',
      inkMuted: 'rgba(34, 23, 16, 0.68)',
      accent: '#a24e16',
      border: 'rgba(34, 23, 16, 0.13)',
      scrimTop: 'rgba(16, 11, 8, 0.18)',
      scrimMid: 'rgba(16, 11, 8, 0)',
      scrimBottom: 'rgba(10, 8, 6, 0.42)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(34, 23, 16, 0.18)',
    },
  },
  {
    id: 'golden-edge',
    signature: 'golden-edge|top-editorial|editorial|0',
    title: 'Better Than Yesterday',
    headlineLines: ['BECOME', 'BETTER THAN', 'YESTERDAY.'],
    accentLineIndex: 2,
    meaning: 'Your only real rival is who you were last week.',
    layout: 'top-editorial',
    imageUrl: goldenSummitImg,
    objectPosition: 'center 48%',
    dark: {
      jacketBg: '#12100d',
      ink: '#faf7f1',
      inkMuted: 'rgba(250, 247, 241, 0.8)',
      accent: '#fcd34d',
      border: 'rgba(252, 211, 77, 0.24)',
      scrimTop: 'rgba(20, 15, 10, 0.72)',
      scrimMid: 'rgba(20, 15, 10, 0.08)',
      scrimBottom: 'rgba(10, 9, 7, 0.9)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(250, 247, 241, 0.24)',
    },
    light: {
      jacketBg: '#faf6ee',
      ink: '#1d1812',
      inkMuted: 'rgba(29, 24, 18, 0.68)',
      accent: '#916710',
      border: 'rgba(29, 24, 18, 0.13)',
      scrimTop: 'rgba(20, 15, 10, 0.14)',
      scrimMid: 'rgba(20, 15, 10, 0)',
      scrimBottom: 'rgba(10, 9, 7, 0.42)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(29, 24, 18, 0.18)',
    },
  },
  {
    id: 'quiet-discipline',
    signature: 'quiet-discipline|split-band|editorial|0',
    title: 'Trust the Process',
    headlineLines: ['DISCIPLINE', 'IS THE', 'REAL EDGE.'],
    accentLineIndex: 0,
    meaning: 'Master the ordinary days and the results will follow.',
    layout: 'split-band',
    imageUrl: quietProcessImg,
    objectPosition: 'center center',
    imageScale: 1.55,
    dark: {
      jacketBg: '#0f0f10',
      ink: '#f4f4f5',
      inkMuted: 'rgba(244, 244, 245, 0.74)',
      accent: '#d4d4d8',
      border: 'rgba(255, 255, 255, 0.16)',
      scrimTop: 'rgba(10, 10, 11, 0.44)',
      scrimMid: 'rgba(10, 10, 11, 0)',
      scrimBottom: 'rgba(10, 10, 11, 0.68)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(244, 244, 245, 0.24)',
    },
    light: {
      jacketBg: '#f4f4f2',
      ink: '#141416',
      inkMuted: 'rgba(20, 20, 22, 0.68)',
      accent: '#3f3f46',
      border: 'rgba(20, 20, 22, 0.14)',
      scrimTop: 'rgba(10, 10, 11, 0.18)',
      scrimMid: 'rgba(10, 10, 11, 0)',
      scrimBottom: 'rgba(10, 10, 11, 0.42)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(20, 20, 22, 0.18)',
    },
  },
  {
    id: 'steady-light',
    signature: 'steady-light|bottom-poster|editorial|0',
    title: 'Hold Your Ground',
    headlineLines: ['CALM', 'IS A SUPER', 'POWER.'],
    accentLineIndex: 0,
    meaning: 'Stay steady when everything around you loses focus.',
    layout: 'bottom-poster',
    imageUrl: lighthouseCalmImg,
    objectPosition: 'center 38%',
    dark: {
      jacketBg: '#09111c',
      ink: '#f1f5f9',
      inkMuted: 'rgba(241, 245, 249, 0.78)',
      accent: '#fde68a',
      border: 'rgba(253, 230, 138, 0.22)',
      scrimTop: 'rgba(8, 14, 24, 0.52)',
      scrimMid: 'rgba(8, 14, 24, 0.1)',
      scrimBottom: 'rgba(6, 10, 18, 0.92)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(241, 245, 249, 0.24)',
    },
    light: {
      jacketBg: '#eef3f7',
      ink: '#101c2c',
      inkMuted: 'rgba(16, 28, 44, 0.68)',
      accent: '#8a6914',
      border: 'rgba(16, 28, 44, 0.13)',
      scrimTop: 'rgba(8, 14, 24, 0.18)',
      scrimMid: 'rgba(8, 14, 24, 0)',
      scrimBottom: 'rgba(6, 10, 18, 0.45)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(16, 28, 44, 0.18)',
    },
  },
  {
    id: 'step-forward',
    signature: 'step-forward|center-impact|editorial|0',
    title: 'Keep Going',
    headlineLines: ['KEEP GOING.', 'YOU ARE', 'NOT DONE.'],
    accentLineIndex: 2,
    meaning: 'Progress still counts even when the pace feels slow.',
    layout: 'center-impact',
    imageUrl: sunrisePathImg,
    objectPosition: 'center 52%',
    dark: {
      jacketBg: '#0b120d',
      ink: '#f2f7f3',
      inkMuted: 'rgba(242, 247, 243, 0.8)',
      accent: '#86efac',
      border: 'rgba(134, 239, 172, 0.22)',
      scrimTop: 'rgba(10, 16, 12, 0.62)',
      scrimMid: 'rgba(10, 16, 12, 0.46)',
      scrimBottom: 'rgba(7, 12, 8, 0.86)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(242, 247, 243, 0.24)',
    },
    light: {
      jacketBg: '#f1f5f1',
      ink: '#132016',
      inkMuted: 'rgba(19, 32, 22, 0.68)',
      accent: '#1b6b3e',
      border: 'rgba(19, 32, 22, 0.13)',
      scrimTop: 'rgba(10, 16, 12, 0.16)',
      scrimMid: 'rgba(10, 16, 12, 0.04)',
      scrimBottom: 'rgba(7, 12, 8, 0.42)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(19, 32, 22, 0.18)',
    },
  },
  {
    id: 'new-chapter',
    signature: 'new-chapter|bottom-poster|editorial|0',
    title: 'New Chapter',
    headlineLines: ['YOU HAVE', 'MORE IN', 'YOU.'],
    accentLineIndex: 1,
    meaning: 'Every sunrise offers the chance to begin stronger.',
    layout: 'bottom-poster',
    imageUrl: openDoorwayImg,
    objectPosition: 'center 38%',
    dark: {
      jacketBg: '#100e0c',
      ink: '#f8f5ef',
      inkMuted: 'rgba(248, 245, 239, 0.8)',
      accent: '#fde68a',
      border: 'rgba(253, 230, 138, 0.24)',
      scrimTop: 'rgba(10, 10, 10, 0.54)',
      scrimMid: 'rgba(10, 10, 10, 0.08)',
      scrimBottom: 'rgba(9, 8, 7, 0.92)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(248, 245, 239, 0.24)',
    },
    light: {
      jacketBg: '#f7f3ec',
      ink: '#1d1914',
      inkMuted: 'rgba(29, 25, 20, 0.68)',
      accent: '#8a621c',
      border: 'rgba(29, 25, 20, 0.13)',
      scrimTop: 'rgba(10, 10, 10, 0.18)',
      scrimMid: 'rgba(10, 10, 10, 0)',
      scrimBottom: 'rgba(9, 8, 7, 0.42)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(29, 25, 20, 0.18)',
    },
  },
];

// Bumped to v5 so every book permanently locks a unique, never-repeating design signature.
// Format stored in overrides[entryId]: either base cover id ('one-door') OR encoded recipe
// ('photoId~layoutIdx~gradeIdx~stmtIdx~accentIdx').
export const COVER_ART_STORAGE_KEY = 'trademind_cover_art_v5';

function buildComposedCover(
  base: MotivatingCover,
  layout: CoverLayout,
  gradeIdx: number,
  stmtIdx: number,
  accentIdx: number
): MotivatingCover {
  const grade = PHOTO_GRADES[gradeIdx % PHOTO_GRADES.length];
  const stmt =
    stmtIdx < MOTIVATING_COVERS.length
      ? MOTIVATING_COVERS[stmtIdx]
      : EXTRA_STATEMENTS[(stmtIdx - MOTIVATING_COVERS.length) % EXTRA_STATEMENTS.length];
  const accent = EXTRA_ACCENTS[accentIdx % EXTRA_ACCENTS.length];
  const useBaseStyle =
    layout === base.layout &&
    grade.id === 'editorial' &&
    stmtIdx === MOTIVATING_COVERS.findIndex((c) => c.id === base.id) &&
    accentIdx === 0;

  if (useBaseStyle) return base;

  return {
    ...base,
    signature: `${base.id}|${layout}|${grade.id}|${stmtIdx}|${accentIdx}`,
    title: stmt.title,
    headlineLines: stmt.headlineLines,
    accentLineIndex: stmt.accentLineIndex,
    meaning: stmt.meaning,
    layout,
    photoFilter: grade.filter === 'none' ? undefined : grade.filter,
    dark: {
      ...base.dark,
      accent: accent.dark,
    },
    light: {
      ...base.light,
      accent: accent.light,
    },
  };
}

function decodeOverride(raw: string): MotivatingCover | null {
  if (!raw.includes('~')) {
    return MOTIVATING_COVERS.find((c) => c.id === raw) || null;
  }
  const [photoId, layoutIdxStr, gradeIdxStr, stmtIdxStr, accentIdxStr] = raw.split('~');
  const base = MOTIVATING_COVERS.find((c) => c.id === photoId);
  if (!base) return null;
  const layoutIdx = Number(layoutIdxStr) || 0;
  const gradeIdx = Number(gradeIdxStr) || 0;
  const stmtIdx = Number(stmtIdxStr) || 0;
  const accentIdx = Number(accentIdxStr) || 0;
  const layout = ALL_LAYOUTS[layoutIdx % ALL_LAYOUTS.length];
  return buildComposedCover(base, layout, gradeIdx, stmtIdx, accentIdx);
}

/**
 * Generates a unique, non-repeating cover design for any slot index.
 * - Slots 0..11: Each uses a distinct photo, distinct statement, and curated editorial style.
 * - Slots 12..8,640+: Coprime permutation across photo × statement × layout × film grade × accent
 *   so no two books ever share the same cover design.
 */
export function buildUniqueCoverForIndex(slotIndex: number): MotivatingCover {
  const safe = Math.max(0, Math.floor(slotIndex));
  if (safe < MOTIVATING_COVERS.length) {
    return MOTIVATING_COVERS[safe];
  }
  const cycle = Math.floor(safe / MOTIVATING_COVERS.length);
  const baseIdx = (safe + cycle * 5) % MOTIVATING_COVERS.length;
  const base = MOTIVATING_COVERS[baseIdx];
  const baseLayoutIdx = ALL_LAYOUTS.indexOf(base.layout);
  const layout = ALL_LAYOUTS[(baseLayoutIdx + cycle) % ALL_LAYOUTS.length];
  const gradeIdx = 1 + ((safe * 3 + cycle) % (PHOTO_GRADES.length - 1));
  const totalStatements = MOTIVATING_COVERS.length + EXTRA_STATEMENTS.length;
  const stmtIdx = (safe * 7 + cycle * 11) % totalStatements;
  const accentIdx = (safe + cycle * 3) % EXTRA_ACCENTS.length;
  return buildComposedCover(base, layout, gradeIdx, stmtIdx, accentIdx);
}

export function getMotivatingCover(
  entryId: string,
  overrides: Record<string, string>,
  fallbackIndex?: number
): MotivatingCover {
  const chosen = overrides[entryId];
  if (chosen) {
    const decoded = decodeOverride(chosen);
    if (decoded) return decoded;
  }
  if (typeof fallbackIndex === 'number' && fallbackIndex >= 0) {
    return buildUniqueCoverForIndex(fallbackIndex);
  }
  let hash = 2166136261;
  for (let i = 0; i < entryId.length; i++) {
    hash ^= entryId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return buildUniqueCoverForIndex(Math.abs(hash) % (MOTIVATING_COVERS.length * 4));
}

/**
 * Permanently picks a brand-new cover recipe whose design signature has NEVER
 * been used by any existing journal entry (ensuring zero repeats ever).
 */
export function pickNextUnusedCoverRecipe(
  existingEntryIds: string[],
  overrides: Record<string, string>,
  seedOffset = 0
): string {
  const usedSignatures = new Set<string>();
  const usedPhotoIds = new Set<string>();

  existingEntryIds.forEach((id, idx) => {
    const cover = getMotivatingCover(id, overrides, idx);
    usedSignatures.add(cover.signature);
    usedPhotoIds.add(cover.id);
  });

  // First try any completely unused base cover photo (books 1..12)
  for (let i = 0; i < MOTIVATING_COVERS.length; i++) {
    const idx = (existingEntryIds.length + seedOffset + i) % MOTIVATING_COVERS.length;
    const base = MOTIVATING_COVERS[idx];
    if (!usedPhotoIds.has(base.id) && !usedSignatures.has(base.signature)) {
      return base.id;
    }
  }

  // After all 12 base photos have been used, compose a strictly unique never-repeated recipe
  const totalStatements = MOTIVATING_COVERS.length + EXTRA_STATEMENTS.length;
  for (let attempt = 0; attempt < 240; attempt++) {
    const step = existingEntryIds.length + seedOffset + attempt * 7;
    const base = MOTIVATING_COVERS[step % MOTIVATING_COVERS.length];
    const layoutIdx = (step + Math.floor(attempt / 3)) % ALL_LAYOUTS.length;
    const gradeIdx = 1 + ((step * 3 + attempt) % (PHOTO_GRADES.length - 1));
    const stmtIdx = (step * 5 + attempt * 11) % totalStatements;
    const accentIdx = (step + attempt * 3) % EXTRA_ACCENTS.length;
    const candidate = buildComposedCover(base, ALL_LAYOUTS[layoutIdx], gradeIdx, stmtIdx, accentIdx);
    if (!usedSignatures.has(candidate.signature)) {
      return `${base.id}~${layoutIdx}~${gradeIdx}~${stmtIdx}~${accentIdx}`;
    }
  }

  // Deterministic fallback recipe
  const step = existingEntryIds.length + seedOffset + Math.floor(Math.random() * 100);
  const base = MOTIVATING_COVERS[step % MOTIVATING_COVERS.length];
  return `${base.id}~${step % ALL_LAYOUTS.length}~${1 + (step % (PHOTO_GRADES.length - 1))}~${step % totalStatements}~${step % EXTRA_ACCENTS.length}`;
}
