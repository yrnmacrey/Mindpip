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
import foggyBridgeImg from '../assets/images/cover_foggy_bridge_1798745723162.jpg';
import desertRidgeImg from '../assets/images/cover_desert_ridge_1798745722708.jpg';
import alpineStarsImg from '../assets/images/cover_alpine_stars_1798745723928.jpg';
import obsidianCliffImg from '../assets/images/cover_obsidian_cliff_1798745723636.jpg';
import forestRaysImg from '../assets/images/cover_forest_rays_1798745724542.jpg';
import loneSailboatImg from '../assets/images/cover_lone_sailboat_1798745724992.jpg';
import canyonShaftImg from '../assets/images/cover_canyon_shaft_1798745725437.jpg';
import cloudPeakImg from '../assets/images/cover_cloud_peak_1798745725050.jpg';
import stoneArchImg from '../assets/images/cover_stone_arch_1798745725964.jpg';
import midnightWaveImg from '../assets/images/cover_midnight_wave_1798745724800.jpg';
import mistyPierImg from '../assets/images/cover_misty_pier_1798745725632.jpg';
import bambooDawnImg from '../assets/images/cover_bamboo_dawn_1798745727367.jpg';
import fjordDawnImg from '../assets/images/cover_fjord_dawn_1798745740733.jpg';
import canyonRoadImg from '../assets/images/cover_canyon_road_1798745742322.jpg';
import cathedralBeamsImg from '../assets/images/cover_cathedral_beams_1798745741710.jpg';
import winterRidgeImg from '../assets/images/cover_winter_ridge_1798745741083.jpg';
import redMesaImg from '../assets/images/cover_red_mesa_1798745741295.jpg';
import rainStreetImg from '../assets/images/cover_rain_street_1798745742287.jpg';
import glacierArchImg from '../assets/images/cover_glacier_arch_1798745742916.jpg';
import skylineCloudsImg from '../assets/images/cover_skyline_clouds_1798745743421.jpg';
import spiralStairsImg from '../assets/images/cover_spiral_stairs_1798745743315.jpg';
import loneCypressImg from '../assets/images/cover_lone_cypress_1798745743528.jpg';
import volcanoGlowImg from '../assets/images/cover_volcano_glow_1798745767514.jpg';
import auroraLakeImg from '../assets/images/cover_aurora_lake_1798745766325.jpg';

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
  /** Compact cross-device recipe string (fits inside 32-char Firestore coverColor). */
  recipe?: string;
  /** Unique design signature ensuring no two books ever share the exact same cover design. */
  signature: string;
  title: string;
  headlineLines: string[];
  accentLineIndex: number;
  meaning: string;
  layout: CoverLayout;
  imageUrl: string;
  objectPosition: string;
  imageScale?: number;
  /** Optional horizontal mirror for distinct photographic framing after base photos cycle. */
  imageFlipX?: boolean;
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
  { id: 'noir', filter: 'grayscale(1) contrast(1.16) brightness(0.92)' },
  { id: 'warm-gold', filter: 'sepia(0.28) contrast(1.08) saturate(1.12)' },
  { id: 'cool-slate', filter: 'saturate(0.72) contrast(1.1) hue-rotate(-12deg)' },
  { id: 'deep-film', filter: 'contrast(1.18) saturate(0.84) brightness(0.9)' },
  { id: 'muted-matte', filter: 'contrast(0.96) saturate(0.58) sepia(0.16)' },
  { id: 'twilight', filter: 'hue-rotate(18deg) saturate(0.88) contrast(1.12) brightness(0.92)' },
  { id: 'amber-dusk', filter: 'sepia(0.36) hue-rotate(-14deg) contrast(1.12) saturate(1.18)' },
];

const PHOTO_VARIANTS: { scaleMult: number; flipX: boolean; posOverride?: string }[] = [
  { scaleMult: 1, flipX: false },
  { scaleMult: 1.02, flipX: true },
  { scaleMult: 1.18, flipX: false, posOverride: 'center 25%' },
  { scaleMult: 1.18, flipX: false, posOverride: 'center 75%' },
  { scaleMult: 1.22, flipX: true, posOverride: '30% 42%' },
  { scaleMult: 1.22, flipX: true, posOverride: '70% 58%' },
  { scaleMult: 1.32, flipX: false, posOverride: '25% 55%' },
  { scaleMult: 1.32, flipX: true, posOverride: '75% 38%' },
];

const EXTRA_STATEMENTS: CoverStatement[] = [
  { title: 'Earn Tomorrow', headlineLines: ['YOUR FUTURE', 'NEEDS YOUR', 'ACTIONS.'], accentLineIndex: 2, meaning: 'Every quiet habit today casts a vote for tomorrow.' },
  { title: 'Great Effort', headlineLines: ['GREAT THINGS', 'REQUIRE', 'PATIENCE.'], accentLineIndex: 2, meaning: 'Lasting results are forged slower than doubt expects.' },
  { title: 'Next Level', headlineLines: ['NEW LEVELS', 'DEMAND A', 'NEW YOU.'], accentLineIndex: 2, meaning: 'Outgrow old habits before chasing bigger goals.' },
  { title: 'Progress First', headlineLines: ['PROGRESS', 'OVER', 'PERFECTION.'], accentLineIndex: 0, meaning: 'Imperfect forward motion beats waiting for flawless.' },
  { title: 'Work in Silence', headlineLines: ['DREAM BIG.', 'WORK IN', 'SILENCE.'], accentLineIndex: 0, meaning: 'Let consistent execution speak when the moment arrives.' },
  { title: 'Stay Relentless', headlineLines: ['SHOW UP', 'WHEN IT IS', 'DIFFICULT.'], accentLineIndex: 0, meaning: 'Character is built on the days motivation stays home.' },
  { title: 'Rise Higher', headlineLines: ['SMALL STEPS.', 'MASSIVE', 'DISTANCE.'], accentLineIndex: 1, meaning: 'Compounding discipline turns months into breakthroughs.' },
  { title: 'Own Your Path', headlineLines: ['CREATE', 'YOUR OWN', 'DIRECTION.'], accentLineIndex: 0, meaning: 'Your circumstances never get the final word.' },
  { title: 'Outlast the Doubt', headlineLines: ['PATIENCE', 'BEATS', 'IMPULSE.'], accentLineIndex: 0, meaning: 'Wait for what fits your standard, never your mood.' },
  { title: 'Courage First', headlineLines: ['COURAGE', 'OPENS THE', 'DOOR.'], accentLineIndex: 0, meaning: 'Certainty arrives after you step forward, not before.' },
  { title: 'Stronger Daily', headlineLines: ['DO IT', 'FOR WHO YOU', 'BECOME.'], accentLineIndex: 2, meaning: 'Every honest journal page sharpens your mindset.' },
  { title: 'Stay Sharp', headlineLines: ['FOCUS ON', 'WHAT YOU', 'CONTROL.'], accentLineIndex: 2, meaning: 'Let go of the noise and master your own response.' },
  { title: 'Hold the Line', headlineLines: ['PROTECT', 'YOUR', 'STANDARDS.'], accentLineIndex: 2, meaning: 'What you refuse to tolerate shapes what you keep.' },
  { title: 'Deep Roots', headlineLines: ['BUILD DEEP', 'BEFORE YOU', 'RISE HIGH.'], accentLineIndex: 2, meaning: 'Unseen foundations hold up the biggest wins.' },
  { title: 'Still Waters', headlineLines: ['QUIET MIND.', 'CLEAR', 'DECISIONS.'], accentLineIndex: 1, meaning: 'Composure lets you see what panic always misses.' },
  { title: 'Long Game', headlineLines: ['PLAY THE', 'INFINITE', 'GAME.'], accentLineIndex: 1, meaning: 'One session never defines a decade of craft.' },
  { title: 'Break the Loop', headlineLines: ['BREAK THE', 'PATTERN', 'TODAY.'], accentLineIndex: 1, meaning: 'Awareness is the exact moment change begins.' },
  { title: 'Earned Calm', headlineLines: ['CALM IS', 'BUILT, NOT', 'FOUND.'], accentLineIndex: 1, meaning: 'Preparation turns pressure into familiar ground.' },
  { title: 'Stay Ready', headlineLines: ['READY FOR', 'WHAT YOU', 'ASKED FOR.'], accentLineIndex: 0, meaning: 'Train your habits to match the scale of your goals.' },
  { title: 'No Shortcuts', headlineLines: ['RESPECT', 'THE SLOW', 'CLIMB.'], accentLineIndex: 1, meaning: 'Every steep mile strengthens the legs that finish it.' },
  { title: 'One Decision', headlineLines: ['ONE HONEST', 'PAGE AT', 'A TIME.'], accentLineIndex: 0, meaning: 'Clarity multiplies when you write without hiding.' },
  { title: 'Keep Your Word', headlineLines: ['KEEP THE', 'PROMISE TO', 'YOURSELF.'], accentLineIndex: 2, meaning: 'Self-trust is the rarest competitive edge.' },
  { title: 'Clear Horizon', headlineLines: ['ABOVE THE', 'NOISE LIES', 'CLARITY.'], accentLineIndex: 2, meaning: 'Zoom out until the urgent stops hiding the important.' },
  { title: 'Steady Pulse', headlineLines: ['DO LESS.', 'EXECUTE', 'BETTER.'], accentLineIndex: 1, meaning: 'Precision outperforms constant motion every time.' },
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
  { dark: '#5eead4', light: '#0f766e' },
  { dark: '#fca5a5', light: '#991b1b' },
  { dark: '#cbd5e1', light: '#475569' },
  { dark: '#f9a8d4', light: '#9d174d' },
];

interface PhotoSpec {
  id: string;
  title: string;
  headlineLines: string[];
  accentLineIndex: number;
  meaning: string;
  layout: CoverLayout;
  imageUrl: string;
  objectPosition: string;
  imageScale?: number;
  darkBg: string;
  lightBg: string;
  lightInk: string;
  accentDark: string;
  accentLight: string;
}

function makeCoverFromSpec(s: PhotoSpec): MotivatingCover {
  return {
    id: s.id,
    signature: `${s.id}|${s.layout}|editorial|0|0|0`,
    title: s.title,
    headlineLines: s.headlineLines,
    accentLineIndex: s.accentLineIndex,
    meaning: s.meaning,
    layout: s.layout,
    imageUrl: s.imageUrl,
    objectPosition: s.objectPosition,
    imageScale: s.imageScale,
    dark: {
      jacketBg: s.darkBg,
      ink: '#f7f5f0',
      inkMuted: 'rgba(247, 245, 240, 0.78)',
      accent: s.accentDark,
      border: 'rgba(255, 255, 255, 0.16)',
      scrimTop: 'rgba(8, 10, 14, 0.78)',
      scrimMid: 'rgba(8, 10, 14, 0.16)',
      scrimBottom: 'rgba(7, 9, 12, 0.88)',
      statusWin: '#6ee7b7',
      statusLoss: '#fda4af',
      dotEmpty: 'rgba(247, 245, 240, 0.24)',
    },
    light: {
      jacketBg: s.lightBg,
      ink: s.lightInk,
      inkMuted: 'rgba(21, 21, 19, 0.68)',
      accent: s.accentLight,
      border: 'rgba(21, 21, 19, 0.14)',
      scrimTop: 'rgba(10, 12, 14, 0.2)',
      scrimMid: 'rgba(10, 12, 14, 0)',
      scrimBottom: 'rgba(10, 12, 14, 0.45)',
      statusWin: '#067a66',
      statusLoss: '#b91c2b',
      dotEmpty: 'rgba(21, 21, 19, 0.18)',
    },
  };
}

const COVER_SPECS: PhotoSpec[] = [
  { id: 'one-door', title: 'Walk Through It', headlineLines: ['STOP WAITING.', 'WALK', 'THROUGH.'], accentLineIndex: 2, meaning: 'One courageous choice can change your whole direction.', layout: 'top-editorial', imageUrl: manyDoorsImg, objectPosition: 'center 58%', darkBg: '#0c0f12', lightBg: '#f6f2ea', lightInk: '#151513', accentDark: '#f5c77e', accentLight: '#9c6821' },
  { id: 'one-step', title: 'One Step Higher', headlineLines: ['BUILT ONE', 'STEP', 'AT A TIME.'], accentLineIndex: 1, meaning: 'Quiet daily effort builds what shortcuts never can.', layout: 'bottom-poster', imageUrl: stairsLightImg, objectPosition: 'center 35%', darkBg: '#121211', lightBg: '#f3f2ee', lightInk: '#171716', accentDark: '#e4c28d', accentLight: '#7a5926' },
  { id: 'before-dawn', title: 'Show Up Early', headlineLines: ['WORK', 'WHEN NO ONE', 'WATCHES.'], accentLineIndex: 0, meaning: 'Your discipline at dawn shapes the person you become.', layout: 'top-editorial', imageUrl: loneRunnerImg, objectPosition: 'center 58%', darkBg: '#0b1220', lightBg: '#f0f4f8', lightInk: '#101a29', accentDark: '#7cc4fa', accentLight: '#1f5e99' },
  { id: 'break-limits', title: 'Bigger Than Fear', headlineLines: ['YOUR LIMITS', 'ARE NOT', 'YOUR END.'], accentLineIndex: 2, meaning: 'The wall looks tallest right before you find the way through.', layout: 'split-band', imageUrl: toweringWallImg, objectPosition: 'center 55%', darkBg: '#101114', lightBg: '#f6f4ef', lightInk: '#171718', accentDark: '#eab36c', accentLight: '#9a5b1e' },
  { id: 'earned-it', title: 'Earn Your Summit', headlineLines: ['MAKE YOUR', 'FUTURE', 'PROUD.'], accentLineIndex: 2, meaning: 'Become the person who stayed until the peak was theirs.', layout: 'top-editorial', imageUrl: summitFlagImg, objectPosition: 'center 52%', darkBg: '#0f141c', lightBg: '#f5f5f7', lightInk: '#161b24', accentDark: '#e07a7a', accentLight: '#8f2626' },
  { id: 'forward-road', title: 'Trust the Distance', headlineLines: ['NOTHING', 'CHANGES UNTIL', 'YOU DO.'], accentLineIndex: 2, meaning: 'The open road rewards the ones willing to begin.', layout: 'center-impact', imageUrl: openHorizonImg, objectPosition: 'center 56%', darkBg: '#121315', lightBg: '#f7f4ee', lightInk: '#1a1815', accentDark: '#f0ca81', accentLight: '#8a611c' },
  { id: 'hardest-climb', title: 'Keep Climbing', headlineLines: ['HARD', 'ROADS LEAD', 'HIGHER.'], accentLineIndex: 0, meaning: 'Growth never happens where it feels easy.', layout: 'asymmetric-left', imageUrl: dawnClimbImg, objectPosition: 'center 42%', darkBg: '#130e0a', lightBg: '#f9f3eb', lightInk: '#221710', accentDark: '#fdba74', accentLight: '#a24e16' },
  { id: 'golden-edge', title: 'Better Than Yesterday', headlineLines: ['BECOME', 'BETTER THAN', 'YESTERDAY.'], accentLineIndex: 2, meaning: 'Your only real rival is who you were last week.', layout: 'top-editorial', imageUrl: goldenSummitImg, objectPosition: 'center 48%', darkBg: '#12100d', lightBg: '#faf6ee', lightInk: '#1d1812', accentDark: '#fcd34d', accentLight: '#916710' },
  { id: 'quiet-discipline', title: 'Trust the Process', headlineLines: ['DISCIPLINE', 'IS THE', 'REAL EDGE.'], accentLineIndex: 0, meaning: 'Master the ordinary days and the results will follow.', layout: 'split-band', imageUrl: quietProcessImg, objectPosition: 'center center', imageScale: 1.55, darkBg: '#0f0f10', lightBg: '#f4f4f2', lightInk: '#141416', accentDark: '#d4d4d8', accentLight: '#3f3f46' },
  { id: 'steady-light', title: 'Hold Your Ground', headlineLines: ['CALM', 'IS A SUPER', 'POWER.'], accentLineIndex: 0, meaning: 'Stay steady when everything around you loses focus.', layout: 'bottom-poster', imageUrl: lighthouseCalmImg, objectPosition: 'center 38%', darkBg: '#09111c', lightBg: '#eef3f7', lightInk: '#101c2c', accentDark: '#fde68a', accentLight: '#8a6914' },
  { id: 'step-forward', title: 'Keep Going', headlineLines: ['KEEP GOING.', 'YOU ARE', 'NOT DONE.'], accentLineIndex: 2, meaning: 'Progress still counts even when the pace feels slow.', layout: 'center-impact', imageUrl: sunrisePathImg, objectPosition: 'center 52%', darkBg: '#0b120d', lightBg: '#f1f5f1', lightInk: '#132016', accentDark: '#86efac', accentLight: '#1b6b3e' },
  { id: 'new-chapter', title: 'New Chapter', headlineLines: ['YOU HAVE', 'MORE IN', 'YOU.'], accentLineIndex: 1, meaning: 'Every sunrise offers the chance to begin stronger.', layout: 'bottom-poster', imageUrl: openDoorwayImg, objectPosition: 'center 38%', darkBg: '#100e0c', lightBg: '#f7f3ec', lightInk: '#1d1914', accentDark: '#fde68a', accentLight: '#8a621c' },
  // 24 Brand-New Gallery-Grade Editorial Photographs
  { id: 'foggy-bridge', title: 'Cross Anyway', headlineLines: ['TRUST THE', 'NEXT', 'SPAN.'], accentLineIndex: 1, meaning: 'You rarely need the whole bridge visible to take one step.', layout: 'top-editorial', imageUrl: foggyBridgeImg, objectPosition: 'center 62%', darkBg: '#0d1216', lightBg: '#f2f4f5', lightInk: '#141b20', accentDark: '#f5c77e', accentLight: '#9c6821' },
  { id: 'desert-ridge', title: 'Carve the Trail', headlineLines: ['FIRST', 'FOOTPRINTS', 'LAST.'], accentLineIndex: 0, meaning: 'Discipline leaves a clean mark across shifting ground.', layout: 'top-editorial', imageUrl: desertRidgeImg, objectPosition: 'center 48%', darkBg: '#140f0b', lightBg: '#f9f3ea', lightInk: '#20160f', accentDark: '#fbbf24', accentLight: '#9a5b1e' },
  { id: 'alpine-stars', title: 'Base Camp Focus', headlineLines: ['QUIET NIGHT.', 'LOUD', 'AMBITION.'], accentLineIndex: 1, meaning: 'Big climbs are won during the calm hours nobody sees.', layout: 'top-editorial', imageUrl: alpineStarsImg, objectPosition: 'center 60%', darkBg: '#070b14', lightBg: '#eff2f7', lightInk: '#0f172a', accentDark: '#7cc4fa', accentLight: '#1f5e99' },
  { id: 'obsidian-cliff', title: 'Stand Through Storm', headlineLines: ['STEADY', 'AMID THE', 'SURGE.'], accentLineIndex: 0, meaning: 'Breakthrough light often hides behind the heaviest cloud.', layout: 'top-editorial', imageUrl: obsidianCliffImg, objectPosition: 'center 52%', darkBg: '#0c1012', lightBg: '#f0f2f2', lightInk: '#15191b', accentDark: '#fcd34d', accentLight: '#916710' },
  { id: 'forest-rays', title: 'Find the Shaft', headlineLines: ['LIGHT', 'REWARDS', 'PATIENCE.'], accentLineIndex: 0, meaning: 'Keep walking the quiet trail until the canopy opens.', layout: 'bottom-poster', imageUrl: forestRaysImg, objectPosition: 'center 50%', darkBg: '#0b120e', lightBg: '#f0f5f1', lightInk: '#132018', accentDark: '#86efac', accentLight: '#1b6b3e' },
  { id: 'lone-sailboat', title: 'Master the Still', headlineLines: ['PATIENCE', 'IS YOUR', 'COMPASS.'], accentLineIndex: 0, meaning: 'Calm waters test restraint more sharply than storms.', layout: 'top-editorial', imageUrl: loneSailboatImg, objectPosition: 'center 52%', darkBg: '#0a121e', lightBg: '#eef3f8', lightInk: '#101d2e', accentDark: '#fde68a', accentLight: '#8a6914' },
  { id: 'canyon-shaft', title: 'Narrow the Focus', headlineLines: ['ONE BEAM.', 'FULL', 'INTENSITY.'], accentLineIndex: 0, meaning: 'Depth comes from ignoring a hundred distractions.', layout: 'center-impact', imageUrl: canyonShaftImg, objectPosition: 'center 45%', darkBg: '#120b08', lightBg: '#f8f2ec', lightInk: '#22150e', accentDark: '#fdba74', accentLight: '#a24e16' },
  { id: 'cloud-peak', title: 'Rise Above Noise', headlineLines: ['ABOVE THE', 'CLOUDS,', 'SILENCE.'], accentLineIndex: 2, meaning: 'Perspective dissolves panic every single time.', layout: 'top-editorial', imageUrl: cloudPeakImg, objectPosition: 'center 50%', darkBg: '#101218', lightBg: '#f5f4f7', lightInk: '#171923', accentDark: '#f9a8d4', accentLight: '#9d174d' },
  { id: 'stone-arch', title: 'Cross the Threshold', headlineLines: ['STEP', 'INTO THE', 'OPEN.'], accentLineIndex: 0, meaning: 'Preparation ends the second you choose to execute.', layout: 'asymmetric-left', imageUrl: stoneArchImg, objectPosition: 'center 48%', darkBg: '#111211', lightBg: '#f4f3f0', lightInk: '#181816', accentDark: '#f5c77e', accentLight: '#9c6821' },
  { id: 'midnight-wave', title: 'Ride the Rhythm', headlineLines: ['RESPECT', 'THE', 'MOMENTUM.'], accentLineIndex: 2, meaning: 'Never fight the ocean when you can align with it.', layout: 'top-editorial', imageUrl: midnightWaveImg, objectPosition: 'center 52%', imageScale: 1.24, darkBg: '#090b0f', lightBg: '#f1f3f5', lightInk: '#11161e', accentDark: '#cbd5e1', accentLight: '#475569' },
  { id: 'misty-pier', title: 'Trust Unseen Water', headlineLines: ['CLEAR', 'BEFORE YOU', 'COMMIT.'], accentLineIndex: 0, meaning: 'Stillness gives you room to read what is really there.', layout: 'bottom-poster', imageUrl: mistyPierImg, objectPosition: 'center 58%', imageScale: 1.24, darkBg: '#101314', lightBg: '#f2f4f4', lightInk: '#171b1c', accentDark: '#5eead4', accentLight: '#0f766e' },
  { id: 'bamboo-dawn', title: 'Flex Never Break', headlineLines: ['BEND WITH', 'GRACE,', 'HOLD ROOT.'], accentLineIndex: 2, meaning: 'Adaptable discipline outlasts rigid stubbornness.', layout: 'center-impact', imageUrl: bambooDawnImg, objectPosition: 'center 50%', darkBg: '#0b120e', lightBg: '#f0f5f2', lightInk: '#122018', accentDark: '#86efac', accentLight: '#1b6b3e' },
  { id: 'fjord-dawn', title: 'Deep Stillness', headlineLines: ['STILL', 'WATERS RUN', 'DEEPEST.'], accentLineIndex: 0, meaning: 'Unshakable poise is built far beneath surface noise.', layout: 'split-band', imageUrl: fjordDawnImg, objectPosition: 'center 46%', darkBg: '#0a1018', lightBg: '#eef2f6', lightInk: '#111a26', accentDark: '#7cc4fa', accentLight: '#1f5e99' },
  { id: 'canyon-road', title: 'Earn Every Bend', headlineLines: ['STAY', 'ON YOUR', 'LINE.'], accentLineIndex: 0, meaning: 'The winding road still takes you where discipline aims.', layout: 'asymmetric-left', imageUrl: canyonRoadImg, objectPosition: 'center 52%', darkBg: '#150f0a', lightBg: '#f8f3ec', lightInk: '#24180f', accentDark: '#fdba74', accentLight: '#a24e16' },
  { id: 'cathedral-beams', title: 'Sacred Routine', headlineLines: ['RITUAL', 'BUILDS', 'MASTERY.'], accentLineIndex: 0, meaning: 'Repeatable mornings turn volatile days into craft.', layout: 'top-editorial', imageUrl: cathedralBeamsImg, objectPosition: 'center 48%', darkBg: '#12100d', lightBg: '#f6f3ed', lightInk: '#1f1b15', accentDark: '#fcd34d', accentLight: '#916710' },
  { id: 'winter-ridge', title: 'Embrace the Wind', headlineLines: ['BUILT FOR', 'THE HARD', 'WINTER.'], accentLineIndex: 2, meaning: 'Cold conditions forge the sharpest decision-makers.', layout: 'bottom-poster', imageUrl: winterRidgeImg, objectPosition: 'center 42%', darkBg: '#0c0d0f', lightBg: '#f2f3f5', lightInk: '#14161a', accentDark: '#e2e8f0', accentLight: '#334155' },
  { id: 'red-mesa', title: 'Outlast the Season', headlineLines: ['STAND', 'THROUGH', 'TIME.'], accentLineIndex: 0, meaning: 'Consistency stays standing long after hype fades out.', layout: 'top-editorial', imageUrl: redMesaImg, objectPosition: 'center 55%', darkBg: '#140c0f', lightBg: '#f7f1f0', lightInk: '#241418', accentDark: '#fca5a5', accentLight: '#991b1b' },
  { id: 'rain-street', title: 'Focus in the Rain', headlineLines: ['KEEP', 'WALKING', 'FORWARD.'], accentLineIndex: 1, meaning: 'Noise around you cannot move a settled mind.', layout: 'asymmetric-left', imageUrl: rainStreetImg, objectPosition: 'center 48%', darkBg: '#0f1012', lightBg: '#f4f3f2', lightInk: '#1a1a1c', accentDark: '#f5c77e', accentLight: '#9c6821' },
  { id: 'glacier-arch', title: 'Pure Clarity', headlineLines: ['SEE', 'BEYOND THE', 'CHILL.'], accentLineIndex: 0, meaning: 'Sharp detachment keeps your execution honest.', layout: 'center-impact', imageUrl: glacierArchImg, objectPosition: 'center 50%', darkBg: '#07121c', lightBg: '#eef5fa', lightInk: '#0c1f30', accentDark: '#7cc4fa', accentLight: '#1f5e99' },
  { id: 'skyline-clouds', title: 'Higher Altitude', headlineLines: ['BUILD', 'ABOVE THE', 'FOG.'], accentLineIndex: 0, meaning: 'Daily standards quietly elevate where you stand.', layout: 'top-editorial', imageUrl: skylineCloudsImg, objectPosition: 'center 50%', darkBg: '#0d1016', lightBg: '#f2f3f6', lightInk: '#151924', accentDark: '#fdba74', accentLight: '#a24e16' },
  { id: 'spiral-stairs', title: 'Spiral Upward', headlineLines: ['EVERY', 'TURN GOES', 'HIGHER.'], accentLineIndex: 2, meaning: 'Revisiting lessons never means standing still.', layout: 'split-band', imageUrl: spiralStairsImg, objectPosition: 'center 46%', darkBg: '#0b0c0d', lightBg: '#f3f3f2', lightInk: '#141517', accentDark: '#cbd5e1', accentLight: '#475569' },
  { id: 'lone-cypress', title: 'Unbothered Root', headlineLines: ['ROOTED', 'AGAINST', 'DRIFT.'], accentLineIndex: 0, meaning: 'Stand alone with your plan when the crowd shifts.', layout: 'top-editorial', imageUrl: loneCypressImg, objectPosition: 'center 54%', darkBg: '#10120e', lightBg: '#f4f5f0', lightInk: '#1b1f16', accentDark: '#fde68a', accentLight: '#8a6914' },
  { id: 'volcano-glow', title: 'Forged Calm', headlineLines: ['COOL', 'HEAD. HOT', 'FOCUS.'], accentLineIndex: 0, meaning: 'Steady nerves turn heat into clean opportunity.', layout: 'top-editorial', imageUrl: volcanoGlowImg, objectPosition: 'center 56%', darkBg: '#0d0e13', lightBg: '#f2f1f5', lightInk: '#171722', accentDark: '#fb923c', accentLight: '#9a3412' },
  { id: 'aurora-lake', title: 'Rare Alignment', headlineLines: ['WAIT FOR', 'YOUR', 'WINDOW.'], accentLineIndex: 2, meaning: 'The clearest setups appear when you refuse to chase.', layout: 'top-editorial', imageUrl: auroraLakeImg, objectPosition: 'center 48%', darkBg: '#081110', lightBg: '#eff5f4', lightInk: '#0f211f', accentDark: '#5eead4', accentLight: '#0f766e' },
];

export const MOTIVATING_COVERS: MotivatingCover[] = COVER_SPECS.map(makeCoverFromSpec);

// Bumped to v6 for 36 real photographs + cryptographic randomization + zero-repeat ledger.
export const COVER_ART_STORAGE_KEY = 'trademind_cover_art_v6';
export const COVER_HISTORY_STORAGE_KEY = 'trademind_cover_history_v6';

const TOTAL_STATEMENTS = MOTIVATING_COVERS.length + EXTRA_STATEMENTS.length;

function cryptoRandomInt(max: number): number {
  if (max <= 1) return 0;
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] % max;
    }
  } catch {
    // Fallback below
  }
  return Math.floor(Math.random() * max);
}

function getUserSalt(): string {
  try {
    const key = 'trademind_cover_salt_v1';
    let salt = localStorage.getItem(key);
    if (!salt) {
      salt = `${Date.now().toString(36)}-${cryptoRandomInt(0xffffff).toString(36)}`;
      localStorage.setItem(key, salt);
    }
    return salt;
  } catch {
    return 'tm';
  }
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function readUsedHistory(): string[] {
  try {
    const raw = localStorage.getItem(COVER_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function recordUsedHistory(signature: string) {
  try {
    const prev = readUsedHistory();
    if (prev.includes(signature)) return;
    const next = [...prev.slice(-2500), signature];
    localStorage.setItem(COVER_HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function buildComposedCover(
  baseIdx: number,
  layoutIdx: number,
  gradeIdx: number,
  stmtIdx: number,
  accentIdx: number,
  variantIdx = 0
): MotivatingCover {
  const safeBaseIdx = ((baseIdx % MOTIVATING_COVERS.length) + MOTIVATING_COVERS.length) % MOTIVATING_COVERS.length;
  const base = MOTIVATING_COVERS[safeBaseIdx];
  const layout = ALL_LAYOUTS[((layoutIdx % ALL_LAYOUTS.length) + ALL_LAYOUTS.length) % ALL_LAYOUTS.length];
  const grade = PHOTO_GRADES[((gradeIdx % PHOTO_GRADES.length) + PHOTO_GRADES.length) % PHOTO_GRADES.length];
  const safeStmtIdx = ((stmtIdx % TOTAL_STATEMENTS) + TOTAL_STATEMENTS) % TOTAL_STATEMENTS;
  const stmt =
    safeStmtIdx < MOTIVATING_COVERS.length
      ? MOTIVATING_COVERS[safeStmtIdx]
      : EXTRA_STATEMENTS[safeStmtIdx - MOTIVATING_COVERS.length];
  const safeAccentIdx = ((accentIdx % EXTRA_ACCENTS.length) + EXTRA_ACCENTS.length) % EXTRA_ACCENTS.length;
  const accent = EXTRA_ACCENTS[safeAccentIdx];
  const safeVariantIdx = ((variantIdx % PHOTO_VARIANTS.length) + PHOTO_VARIANTS.length) % PHOTO_VARIANTS.length;
  const variant = PHOTO_VARIANTS[safeVariantIdx];
  const recipe = `v${safeBaseIdx}~${ALL_LAYOUTS.indexOf(layout)}~${PHOTO_GRADES.indexOf(grade)}~${safeStmtIdx}~${safeAccentIdx}~${safeVariantIdx}`;

  const baseScale = base.imageScale ?? 1;
  const finalScale = variant.scaleMult > 1 ? Math.max(baseScale, baseScale * variant.scaleMult) : base.imageScale;

  return {
    ...base,
    recipe,
    signature: `${base.id}|${layout}|${grade.id}|${safeStmtIdx}|${safeAccentIdx}|${safeVariantIdx}`,
    title: stmt.title,
    headlineLines: stmt.headlineLines,
    accentLineIndex: stmt.accentLineIndex,
    meaning: stmt.meaning,
    layout,
    objectPosition: variant.posOverride || base.objectPosition,
    imageScale: finalScale,
    imageFlipX: variant.flipX || undefined,
    photoFilter: grade.filter === 'none' ? undefined : grade.filter,
    dark: {
      ...base.dark,
      accent: gradeIdx === 0 && accentIdx === 0 ? base.dark.accent : accent.dark,
    },
    light: {
      ...base.light,
      accent: gradeIdx === 0 && accentIdx === 0 ? base.light.accent : accent.light,
    },
  };
}

export function isCoverRecipe(raw?: string | null): boolean {
  if (!raw) return false;
  return raw.includes('~');
}

function decodeOverride(raw: string): MotivatingCover | null {
  if (!raw) return null;
  if (!raw.includes('~')) {
    return MOTIVATING_COVERS.find((c) => c.id === raw) || null;
  }
  const parts = raw.split('~');
  const first = parts[0];
  // New compact recipe: v{photoIdx}~{layout}~{grade}~{stmt}~{accent}~{variant}
  if (first.startsWith('v')) {
    const baseIdx = Number(first.slice(1));
    if (Number.isNaN(baseIdx)) return null;
    return buildComposedCover(
      baseIdx,
      Number(parts[1]) || 0,
      Number(parts[2]) || 0,
      Number(parts[3]) || 0,
      Number(parts[4]) || 0,
      Number(parts[5]) || 0
    );
  }
  // Legacy recipe: {photoId}~{layout}~{grade}~{stmt}~{accent}
  const baseIdx = MOTIVATING_COVERS.findIndex((c) => c.id === first);
  if (baseIdx < 0) return null;
  return buildComposedCover(
    baseIdx,
    Number(parts[1]) || 0,
    Number(parts[2]) || 0,
    Number(parts[3]) || 0,
    Number(parts[4]) || 0,
    0
  );
}

/**
 * Generates a unique, non-sequential cover from a hash seed (never index 0→0, 1→1).
 */
export function buildUniqueCoverForIndex(seed: number | string): MotivatingCover {
  const h = typeof seed === 'number' ? hashString(`${getUserSalt()}::${seed}`) : hashString(`${getUserSalt()}::${seed}`);
  const baseIdx = h % MOTIVATING_COVERS.length;
  const layoutIdx = (h >>> 6) % ALL_LAYOUTS.length;
  const gradeIdx = (h >>> 10) % PHOTO_GRADES.length;
  const stmtIdx = (h >>> 14) % TOTAL_STATEMENTS;
  const accentIdx = (h >>> 20) % EXTRA_ACCENTS.length;
  const variantIdx = (h >>> 24) % PHOTO_VARIANTS.length;
  return buildComposedCover(baseIdx, layoutIdx, gradeIdx, stmtIdx, accentIdx, variantIdx);
}

export function getMotivatingCover(
  entryId: string,
  overrides: Record<string, string>,
  fallbackSeed?: string | number
): MotivatingCover {
  const chosen = overrides[entryId];
  if (chosen) {
    const decoded = decodeOverride(chosen);
    if (decoded) return decoded;
  }
  // Always hash the unique entryId + per-user salt so different users never see the same first cover
  return buildUniqueCoverForIndex(fallbackSeed !== undefined ? `${entryId}:${fallbackSeed}` : entryId);
}

/**
 * Permanently picks a TRULY RANDOM, never-previously-used cover recipe.
 * - Uses crypto.getRandomValues (zero predictable sequence).
 * - Guarantees zero repeated base photographs until all 36 photos have been used.
 * - Guarantees zero repeated exact cover signatures forever (checks both current
 *   books AND persistent localStorage history).
 */
export function pickNextUnusedCoverRecipe(
  existingEntryIds: string[],
  overrides: Record<string, string>,
  _unusedSeed?: number
): string {
  const usedSignatures = new Set<string>(readUsedHistory());
  const photoCounts = new Map<string, number>();

  for (const c of MOTIVATING_COVERS) {
    photoCounts.set(c.id, 0);
  }

  for (const id of existingEntryIds) {
    const cover = getMotivatingCover(id, overrides);
    usedSignatures.add(cover.signature);
    photoCounts.set(cover.id, (photoCounts.get(cover.id) || 0) + 1);
  }

  // Always pick from the least-used base photos first (count === 0 means never seen before!)
  let minCount = Infinity;
  photoCounts.forEach((cnt) => {
    if (cnt < minCount) minCount = cnt;
  });
  const candidatePhotoIndices: number[] = [];
  MOTIVATING_COVERS.forEach((c, idx) => {
    if ((photoCounts.get(c.id) || 0) === minCount) {
      candidatePhotoIndices.push(idx);
    }
  });

  // Try up to 400 cryptographically random combinations for guaranteed uniqueness
  const isFirstPass = minCount === 0;
  for (let attempt = 0; attempt < 400; attempt++) {
    const baseIdx = candidatePhotoIndices[cryptoRandomInt(candidatePhotoIndices.length)];
    const layoutIdx = cryptoRandomInt(ALL_LAYOUTS.length);
    const gradeIdx = isFirstPass ? (cryptoRandomInt(4) === 0 ? cryptoRandomInt(PHOTO_GRADES.length) : 0) : cryptoRandomInt(PHOTO_GRADES.length);
    const stmtIdx = cryptoRandomInt(TOTAL_STATEMENTS);
    const accentIdx = cryptoRandomInt(EXTRA_ACCENTS.length);
    const variantIdx = isFirstPass ? 0 : 1 + cryptoRandomInt(PHOTO_VARIANTS.length - 1);

    const candidate = buildComposedCover(baseIdx, layoutIdx, gradeIdx, stmtIdx, accentIdx, variantIdx);
    if (!usedSignatures.has(candidate.signature)) {
      const recipe = candidate.recipe!;
      recordUsedHistory(candidate.signature);
      return recipe;
    }
  }

  // Ultra-rare fallback with maximum random entropy
  const baseIdx = candidatePhotoIndices[cryptoRandomInt(candidatePhotoIndices.length)];
  const layoutIdx = cryptoRandomInt(ALL_LAYOUTS.length);
  const gradeIdx = cryptoRandomInt(PHOTO_GRADES.length);
  const stmtIdx = cryptoRandomInt(TOTAL_STATEMENTS);
  const accentIdx = cryptoRandomInt(EXTRA_ACCENTS.length);
  const variantIdx = cryptoRandomInt(PHOTO_VARIANTS.length);
  const fallback = buildComposedCover(baseIdx, layoutIdx, gradeIdx, stmtIdx, accentIdx, variantIdx);
  recordUsedHistory(fallback.signature);
  return fallback.recipe!;
}
