import type { PetSpecies } from '../streakPet';

export type TailStyle =
  | 'bushy'
  | 'ringed'
  | 'puff'
  | 'pointed'
  | 'tuft'
  | 'dragon'
  | 'fluke'
  | 'curly'
  | 'otter'
  | 'bird'
  | 'none';

export type EarStyle =
  | 'pointed'
  | 'floppy'
  | 'round'
  | 'wide_round'
  | 'elephant'
  | 'axolotl'
  | 'horns'
  | 'llama'
  | 'owl_tuft'
  | 'duck_tuft'
  | 'none';

export type SnoutStyle =
  | 'muzzle'
  | 'cat'
  | 'owl_disc'
  | 'mask'
  | 'capybara'
  | 'dolphin'
  | 'beak_short'
  | 'beak_duck'
  | 'beak_toucan'
  | 'elephant_trunk'
  | 'frog'
  | 'none';

export type PersonalityArchetype =
  | 'sprightly'
  | 'zen'
  | 'wise'
  | 'playful'
  | 'proud'
  | 'shy'
  | 'bouncy'
  | 'sleek';

export interface SpeciesPalette {
  body: number;
  bodySecondary?: number;
  belly: number;
  accent: number;
  innerEar: number;
  iris: number;
  irisEdge: number;
  irisGlow: number;
  nose: number;
  cheek: number;
  tailTip?: number;
  brow?: number;
  eyelid?: number;
  sheen: number;
  bodyRoughness: number;
}

export interface SpeciesDesignSpec {
  palette: SpeciesPalette;
  archetype: PersonalityArchetype;
  traitLabel: string;
  bodyShape: {
    width: number;
    height: number;
    depth: number;
    bellyScale: number;
  };
  headShape: {
    width: number;
    height: number;
    depth: number;
    yOffset: number;
  };
  eyeStyle: {
    spacing: number;
    radius: number;
    yOffset: number;
    zOffset: number;
    tiltZ: number;
  };
  earStyle: EarStyle;
  snoutStyle: SnoutStyle;
  tailStyle: TailStyle;
  isBird?: boolean;
  hasWings?: 'bird' | 'dragon' | 'none';
  hasMane?: boolean;
  hasQuills?: boolean;
  hasYuzu?: boolean;
  hasDorsalFin?: boolean;
  hasStripes?: boolean;
  hasChestTuft?: boolean;
  hasFrogTurrets?: boolean;
  // Disney 12-principles personality timing tuning
  motion: {
    breathRate: number;
    breathAmp: number;
    earStiffness: number;
    earDamping: number;
    tailFreq: number;
    tailAmp: number;
    idleTiltAmp: number;
    blinkIntervalMin: number;
    blinkIntervalMax: number;
    jumpHeight: number;
    squishAmount: number;
    saccadeSpeed: number;
  };
}

const RAW_SPECIES_SPECS: Record<PetSpecies, SpeciesDesignSpec> = {
  fox: {
    palette: {
      body: 0xdf6a2e,
      bodySecondary: 0xc24f1d,
      belly: 0xfff5e6,
      accent: 0x3b261c,
      innerEar: 0xffe2ce,
      iris: 0x3f8f4f,
      irisEdge: 0x194726,
      irisGlow: 0xa2e585,
      nose: 0x1f1916,
      cheek: 0xf49880,
      tailTip: 0xfff8ef,
      brow: 0x5c2f18,
      eyelid: 0xc95a22,
      sheen: 0.72,
      bodyRoughness: 0.86,
    },
    archetype: 'sprightly',
    traitLabel: 'Alert & quick-eared',
    bodyShape: { width: 0.98, height: 1.0, depth: 0.94, bellyScale: 0.94 },
    headShape: { width: 1.12, height: 0.94, depth: 1.02, yOffset: 1.16 },
    eyeStyle: { spacing: 0.225, radius: 0.132, yOffset: 0.08, zOffset: 0.455, tiltZ: -0.04 },
    earStyle: 'pointed',
    snoutStyle: 'muzzle',
    tailStyle: 'bushy',
    hasChestTuft: true,
    motion: { breathRate: 2.35, breathAmp: 0.028, earStiffness: 190, earDamping: 11, tailFreq: 3.1, tailAmp: 0.30, idleTiltAmp: 0.12, blinkIntervalMin: 2.2, blinkIntervalMax: 4.5, jumpHeight: 0.44, squishAmount: 0.18, saccadeSpeed: 12 },
  },
  redpanda: {
    palette: {
      body: 0xc95c2a,
      bodySecondary: 0x8f3a1a,
      belly: 0x38241d,
      accent: 0xfff3e4,
      innerEar: 0xffeae0,
      iris: 0x7a4822,
      irisEdge: 0x331d0c,
      irisGlow: 0xe3a86b,
      nose: 0x1b1513,
      cheek: 0xf4a08e,
      tailTip: 0x3a241b,
      brow: 0xfff4e6,
      eyelid: 0xae4820,
      sheen: 0.8,
      bodyRoughness: 0.9,
    },
    archetype: 'playful',
    traitLabel: 'Cozy & expressive',
    bodyShape: { width: 1.06, height: 0.98, depth: 1.0, bellyScale: 0.92 },
    headShape: { width: 1.15, height: 0.95, depth: 1.0, yOffset: 1.15 },
    eyeStyle: { spacing: 0.23, radius: 0.13, yOffset: 0.08, zOffset: 0.46, tiltZ: 0 },
    earStyle: 'round',
    snoutStyle: 'muzzle',
    tailStyle: 'ringed',
    hasChestTuft: true,
    motion: { breathRate: 2.1, breathAmp: 0.028, earStiffness: 150, earDamping: 10, tailFreq: 2.4, tailAmp: 0.32, idleTiltAmp: 0.14, blinkIntervalMin: 2.5, blinkIntervalMax: 5.0, jumpHeight: 0.40, squishAmount: 0.20, saccadeSpeed: 10 },
  },
  owl: {
    palette: {
      body: 0xedf1f5,
      bodySecondary: 0xc5d2de,
      belly: 0xffffff,
      accent: 0x627c96,
      innerEar: 0xd8e2ec,
      iris: 0xf0a629,
      irisEdge: 0x8f4e0a,
      irisGlow: 0xffe48f,
      nose: 0xd48d28,
      cheek: 0xf5b8c0,
      brow: 0x526980,
      eyelid: 0xd8dfe6,
      sheen: 0.55,
      bodyRoughness: 0.78,
    },
    archetype: 'wise',
    traitLabel: 'Composed & observant',
    bodyShape: { width: 1.08, height: 1.04, depth: 1.0, bellyScale: 0.96 },
    headShape: { width: 1.16, height: 0.96, depth: 0.98, yOffset: 1.16 },
    eyeStyle: { spacing: 0.215, radius: 0.148, yOffset: 0.08, zOffset: 0.445, tiltZ: 0 },
    earStyle: 'owl_tuft',
    snoutStyle: 'owl_disc',
    tailStyle: 'bird',
    isBird: true,
    hasWings: 'bird',
    motion: { breathRate: 1.85, breathAmp: 0.022, earStiffness: 220, earDamping: 14, tailFreq: 1.6, tailAmp: 0.14, idleTiltAmp: 0.24, blinkIntervalMin: 3.0, blinkIntervalMax: 5.8, jumpHeight: 0.36, squishAmount: 0.14, saccadeSpeed: 15 },
  },
  otter: {
    palette: {
      body: 0x8d5e3c,
      bodySecondary: 0x633d24,
      belly: 0xf2dfc6,
      accent: 0x573720,
      innerEar: 0xdfb99a,
      iris: 0x523724,
      irisEdge: 0x24160e,
      irisGlow: 0xd9a87e,
      nose: 0x231712,
      cheek: 0xeda69a,
      tailTip: 0x633d24,
      brow: 0x4f321e,
      eyelid: 0x774d30,
      sheen: 0.62,
      bodyRoughness: 0.72,
    },
    archetype: 'playful',
    traitLabel: 'Bouncy & affectionate',
    bodyShape: { width: 0.98, height: 1.05, depth: 0.95, bellyScale: 0.94 },
    headShape: { width: 1.1, height: 0.94, depth: 1.0, yOffset: 1.18 },
    eyeStyle: { spacing: 0.22, radius: 0.125, yOffset: 0.1, zOffset: 0.455, tiltZ: 0 },
    earStyle: 'round',
    snoutStyle: 'muzzle',
    tailStyle: 'otter',
    motion: { breathRate: 2.5, breathAmp: 0.03, earStiffness: 170, earDamping: 12, tailFreq: 3.4, tailAmp: 0.34, idleTiltAmp: 0.15, blinkIntervalMin: 2.2, blinkIntervalMax: 4.4, jumpHeight: 0.46, squishAmount: 0.22, saccadeSpeed: 11 },
  },
  axolotl: {
    palette: {
      body: 0xf7c2d3,
      bodySecondary: 0xe89eb8,
      belly: 0xfff2f6,
      accent: 0xe2568a,
      innerEar: 0xf27fa8,
      iris: 0x3b2442,
      irisEdge: 0x170c1c,
      irisGlow: 0xd98cc9,
      nose: 0xde6f99,
      cheek: 0xff8fae,
      brow: 0xcf5984,
      eyelid: 0xefa5be,
      sheen: 0.32,
      bodyRoughness: 0.42,
    },
    archetype: 'bouncy',
    traitLabel: 'Gentle & glowing',
    bodyShape: { width: 1.02, height: 0.98, depth: 0.96, bellyScale: 0.92 },
    headShape: { width: 1.16, height: 0.92, depth: 0.98, yOffset: 1.14 },
    eyeStyle: { spacing: 0.255, radius: 0.128, yOffset: 0.06, zOffset: 0.455, tiltZ: 0 },
    earStyle: 'axolotl',
    snoutStyle: 'none',
    tailStyle: 'otter',
    motion: { breathRate: 1.9, breathAmp: 0.032, earStiffness: 85, earDamping: 6.5, tailFreq: 2.4, tailAmp: 0.32, idleTiltAmp: 0.16, blinkIntervalMin: 2.8, blinkIntervalMax: 5.5, jumpHeight: 0.38, squishAmount: 0.24, saccadeSpeed: 9 },
  },
  penguin: {
    palette: {
      body: 0x263d52,
      bodySecondary: 0x1a2b3b,
      belly: 0xfafcff,
      accent: 0xf59d2a,
      innerEar: 0x3b5770,
      iris: 0x264b6e,
      irisEdge: 0x112233,
      irisGlow: 0x7cb9e8,
      nose: 0xf59d2a,
      cheek: 0xf6a9b2,
      brow: 0x1c2c3c,
      eyelid: 0x1e3245,
      sheen: 0.42,
      bodyRoughness: 0.56,
    },
    archetype: 'sprightly',
    traitLabel: 'Loyal waddle rhythm',
    bodyShape: { width: 1.04, height: 1.08, depth: 0.98, bellyScale: 1.0 },
    headShape: { width: 1.02, height: 0.96, depth: 0.98, yOffset: 1.18 },
    eyeStyle: { spacing: 0.21, radius: 0.125, yOffset: 0.10, zOffset: 0.45, tiltZ: 0 },
    earStyle: 'none',
    snoutStyle: 'beak_short',
    tailStyle: 'bird',
    isBird: true,
    hasWings: 'bird',
    motion: { breathRate: 2.25, breathAmp: 0.025, earStiffness: 180, earDamping: 12, tailFreq: 3.6, tailAmp: 0.24, idleTiltAmp: 0.12, blinkIntervalMin: 2.4, blinkIntervalMax: 4.8, jumpHeight: 0.35, squishAmount: 0.20, saccadeSpeed: 12 },
  },
  wolf: {
    palette: {
      body: 0x6f8091,
      bodySecondary: 0x4c5a69,
      belly: 0xe8eff5,
      accent: 0x384452,
      innerEar: 0xc2ccd6,
      iris: 0xeaa92f,
      irisEdge: 0x6b4509,
      irisGlow: 0xffe48c,
      nose: 0x1c2228,
      cheek: 0xdca0a4,
      tailTip: 0x384452,
      brow: 0x3c4856,
      eyelid: 0x5c6d7d,
      sheen: 0.65,
      bodyRoughness: 0.85,
    },
    archetype: 'proud',
    traitLabel: 'Focused & steady',
    bodyShape: { width: 0.98, height: 1.02, depth: 0.96, bellyScale: 0.92 },
    headShape: { width: 1.1, height: 0.96, depth: 1.04, yOffset: 1.18 },
    eyeStyle: { spacing: 0.22, radius: 0.128, yOffset: 0.08, zOffset: 0.458, tiltZ: -0.05 },
    earStyle: 'pointed',
    snoutStyle: 'muzzle',
    tailStyle: 'bushy',
    hasChestTuft: true,
    motion: { breathRate: 1.85, breathAmp: 0.024, earStiffness: 210, earDamping: 13, tailFreq: 2.0, tailAmp: 0.24, idleTiltAmp: 0.09, blinkIntervalMin: 2.8, blinkIntervalMax: 5.5, jumpHeight: 0.44, squishAmount: 0.15, saccadeSpeed: 13 },
  },
  lion: {
    palette: {
      body: 0xe6aa47,
      bodySecondary: 0xc48628,
      belly: 0xfff3d8,
      accent: 0x99581d,
      innerEar: 0xf4cfa0,
      iris: 0x9c5a18,
      irisEdge: 0x452205,
      irisGlow: 0xffc766,
      nose: 0x4c2b17,
      cheek: 0xf29f85,
      tailTip: 0x804614,
      brow: 0x7a4313,
      eyelid: 0xcd9132,
      sheen: 0.72,
      bodyRoughness: 0.86,
    },
    archetype: 'proud',
    traitLabel: 'Warm-hearted leader',
    bodyShape: { width: 1.02, height: 1.0, depth: 0.98, bellyScale: 0.94 },
    headShape: { width: 1.08, height: 0.98, depth: 0.98, yOffset: 1.18 },
    eyeStyle: { spacing: 0.22, radius: 0.128, yOffset: 0.08, zOffset: 0.452, tiltZ: -0.02 },
    earStyle: 'round',
    snoutStyle: 'cat',
    tailStyle: 'tuft',
    hasMane: true,
    motion: { breathRate: 1.9, breathAmp: 0.028, earStiffness: 185, earDamping: 13, tailFreq: 2.1, tailAmp: 0.28, idleTiltAmp: 0.10, blinkIntervalMin: 2.6, blinkIntervalMax: 5.4, jumpHeight: 0.42, squishAmount: 0.17, saccadeSpeed: 11 },
  },
  dragon: {
    palette: {
      body: 0x2ba07e,
      bodySecondary: 0x1a755b,
      belly: 0xdcf5e5,
      accent: 0xf0b849,
      innerEar: 0xf5cd75,
      iris: 0xf5b427,
      irisEdge: 0x7a4604,
      irisGlow: 0xffe885,
      nose: 0x155744,
      cheek: 0xf29a9a,
      tailTip: 0xf0b849,
      brow: 0x1c6952,
      eyelid: 0x218769,
      sheen: 0.36,
      bodyRoughness: 0.46,
    },
    archetype: 'bouncy',
    traitLabel: 'Bold spark & curiosity',
    bodyShape: { width: 1.0, height: 1.02, depth: 0.98, bellyScale: 0.92 },
    headShape: { width: 1.1, height: 0.96, depth: 1.02, yOffset: 1.18 },
    eyeStyle: { spacing: 0.225, radius: 0.132, yOffset: 0.08, zOffset: 0.455, tiltZ: -0.05 },
    earStyle: 'horns',
    snoutStyle: 'muzzle',
    tailStyle: 'dragon',
    hasWings: 'dragon',
    motion: { breathRate: 2.25, breathAmp: 0.032, earStiffness: 240, earDamping: 15, tailFreq: 2.9, tailAmp: 0.35, idleTiltAmp: 0.14, blinkIntervalMin: 2.5, blinkIntervalMax: 5.0, jumpHeight: 0.50, squishAmount: 0.18, saccadeSpeed: 13 },
  },
  capybara: {
    palette: {
      body: 0xaa7c52,
      bodySecondary: 0x805734,
      belly: 0xdab897,
      accent: 0x6a462a,
      innerEar: 0x8e623f,
      iris: 0x3b2718,
      irisEdge: 0x1a1109,
      irisGlow: 0xb88c65,
      nose: 0x3a2518,
      cheek: 0xee9c8f,
      brow: 0x6d4a2e,
      eyelid: 0x946842,
      sheen: 0.65,
      bodyRoughness: 0.9,
    },
    archetype: 'zen',
    traitLabel: 'Unbothered & calm',
    bodyShape: { width: 1.12, height: 1.0, depth: 1.04, bellyScale: 0.94 },
    headShape: { width: 1.16, height: 0.96, depth: 1.06, yOffset: 1.15 },
    eyeStyle: { spacing: 0.24, radius: 0.118, yOffset: 0.12, zOffset: 0.47, tiltZ: 0.03 },
    earStyle: 'round',
    snoutStyle: 'capybara',
    tailStyle: 'none',
    hasYuzu: true,
    motion: { breathRate: 1.45, breathAmp: 0.025, earStiffness: 120, earDamping: 14, tailFreq: 0.8, tailAmp: 0.05, idleTiltAmp: 0.06, blinkIntervalMin: 3.4, blinkIntervalMax: 6.5, jumpHeight: 0.26, squishAmount: 0.22, saccadeSpeed: 6 },
  },
  bunny: {
    palette: {
      body: 0xf4ede5,
      bodySecondary: 0xdcd0c3,
      belly: 0xffffff,
      accent: 0xd9c6b4,
      innerEar: 0xf5b8c2,
      iris: 0x7c5346,
      irisEdge: 0x38201a,
      irisGlow: 0xe3aba0,
      nose: 0xe88b9b,
      cheek: 0xf8b0bc,
      tailTip: 0xffffff,
      brow: 0xb89f8f,
      eyelid: 0xe5d8ca,
      sheen: 0.88,
      bodyRoughness: 0.94,
    },
    archetype: 'shy',
    traitLabel: 'Springy ears & kind',
    bodyShape: { width: 1.0, height: 1.02, depth: 0.96, bellyScale: 0.95 },
    headShape: { width: 1.08, height: 0.98, depth: 0.98, yOffset: 1.16 },
    eyeStyle: { spacing: 0.22, radius: 0.136, yOffset: 0.08, zOffset: 0.452, tiltZ: 0.03 },
    earStyle: 'floppy',
    snoutStyle: 'cat',
    tailStyle: 'puff',
    motion: { breathRate: 2.6, breathAmp: 0.03, earStiffness: 65, earDamping: 5.2, tailFreq: 3.5, tailAmp: 0.18, idleTiltAmp: 0.15, blinkIntervalMin: 2.0, blinkIntervalMax: 4.2, jumpHeight: 0.52, squishAmount: 0.24, saccadeSpeed: 12 },
  },
  koala: {
    palette: {
      body: 0x8c9aa5,
      bodySecondary: 0x677580,
      belly: 0xf0f3f6,
      accent: 0x525e68,
      innerEar: 0xf6f8fa,
      iris: 0x38424a,
      irisEdge: 0x161b1f,
      irisGlow: 0x99aebf,
      nose: 0x2b3137,
      cheek: 0xf0aeb6,
      brow: 0x5b6772,
      eyelid: 0x778591,
      sheen: 0.84,
      bodyRoughness: 0.93,
    },
    archetype: 'zen',
    traitLabel: 'Soft & restful',
    bodyShape: { width: 1.06, height: 1.0, depth: 1.0, bellyScale: 0.94 },
    headShape: { width: 1.14, height: 0.96, depth: 1.0, yOffset: 1.15 },
    eyeStyle: { spacing: 0.23, radius: 0.126, yOffset: 0.09, zOffset: 0.455, tiltZ: 0.02 },
    earStyle: 'wide_round',
    snoutStyle: 'muzzle',
    tailStyle: 'none',
    motion: { breathRate: 1.55, breathAmp: 0.026, earStiffness: 110, earDamping: 9, tailFreq: 0.9, tailAmp: 0.04, idleTiltAmp: 0.09, blinkIntervalMin: 3.2, blinkIntervalMax: 6.2, jumpHeight: 0.28, squishAmount: 0.20, saccadeSpeed: 7 },
  },
  frog: {
    palette: {
      body: 0x52b860,
      bodySecondary: 0x328a3f,
      belly: 0xe6f8dc,
      accent: 0x2e7a3a,
      innerEar: 0x74cf80,
      iris: 0xf0a629,
      irisEdge: 0x7a4806,
      irisGlow: 0xffe478,
      nose: 0x286b32,
      cheek: 0xf59ca8,
      brow: 0x2c7838,
      eyelid: 0x419e4e,
      sheen: 0.25,
      bodyRoughness: 0.34,
    },
    archetype: 'bouncy',
    traitLabel: 'Sprightly & bright',
    bodyShape: { width: 1.06, height: 0.96, depth: 1.0, bellyScale: 0.96 },
    headShape: { width: 1.18, height: 0.84, depth: 0.98, yOffset: 1.12 },
    eyeStyle: { spacing: 0.27, radius: 0.132, yOffset: 0.30, zOffset: 0.365, tiltZ: 0 },
    earStyle: 'none',
    snoutStyle: 'frog',
    tailStyle: 'none',
    hasFrogTurrets: true,
    motion: { breathRate: 2.35, breathAmp: 0.042, earStiffness: 150, earDamping: 10, tailFreq: 1.0, tailAmp: 0.05, idleTiltAmp: 0.12, blinkIntervalMin: 2.8, blinkIntervalMax: 5.8, jumpHeight: 0.56, squishAmount: 0.26, saccadeSpeed: 14 },
  },
  raccoon: {
    palette: {
      body: 0x7e838a,
      bodySecondary: 0x565b61,
      belly: 0xe2e6eb,
      accent: 0x2c3036,
      innerEar: 0xc5c9d0,
      iris: 0x4f3a28,
      irisEdge: 0x1c130b,
      irisGlow: 0xc79c73,
      nose: 0x1b1e22,
      cheek: 0xe8a0a0,
      tailTip: 0x2b2f35,
      brow: 0x2e3238,
      eyelid: 0x3b4047,
      sheen: 0.72,
      bodyRoughness: 0.88,
    },
    archetype: 'playful',
    traitLabel: 'Clever & mischievous',
    bodyShape: { width: 1.04, height: 0.98, depth: 1.0, bellyScale: 0.92 },
    headShape: { width: 1.15, height: 0.94, depth: 1.0, yOffset: 1.15 },
    eyeStyle: { spacing: 0.225, radius: 0.128, yOffset: 0.09, zOffset: 0.46, tiltZ: -0.02 },
    earStyle: 'pointed',
    snoutStyle: 'mask',
    tailStyle: 'ringed',
    motion: { breathRate: 2.3, breathAmp: 0.028, earStiffness: 185, earDamping: 11, tailFreq: 2.9, tailAmp: 0.34, idleTiltAmp: 0.16, blinkIntervalMin: 2.2, blinkIntervalMax: 4.5, jumpHeight: 0.42, squishAmount: 0.20, saccadeSpeed: 13 },
  },
  shiba: {
    palette: {
      body: 0xe39644,
      bodySecondary: 0xbd7328,
      belly: 0xfff5e2,
      accent: 0xb26c26,
      innerEar: 0xfae1c2,
      iris: 0x5c3920,
      irisEdge: 0x24140a,
      irisGlow: 0xdca06b,
      nose: 0x1e1714,
      cheek: 0xf49d8d,
      tailTip: 0xfff6e6,
      brow: 0xfff3dc,
      eyelid: 0xc98034,
      sheen: 0.74,
      bodyRoughness: 0.88,
    },
    archetype: 'sprightly',
    traitLabel: 'Loyal & bright-eyed',
    bodyShape: { width: 1.02, height: 1.0, depth: 0.98, bellyScale: 0.94 },
    headShape: { width: 1.14, height: 0.96, depth: 1.0, yOffset: 1.16 },
    eyeStyle: { spacing: 0.225, radius: 0.132, yOffset: 0.08, zOffset: 0.455, tiltZ: 0 },
    earStyle: 'pointed',
    snoutStyle: 'muzzle',
    tailStyle: 'curly',
    hasChestTuft: true,
    motion: { breathRate: 2.45, breathAmp: 0.03, earStiffness: 190, earDamping: 12, tailFreq: 3.8, tailAmp: 0.36, idleTiltAmp: 0.15, blinkIntervalMin: 2.2, blinkIntervalMax: 4.4, jumpHeight: 0.44, squishAmount: 0.20, saccadeSpeed: 12 },
  },
  cat: {
    palette: {
      body: 0xf5ece2,
      bodySecondary: 0xdf8b52,
      belly: 0xffffff,
      accent: 0xde7a3a,
      innerEar: 0xf8b6be,
      iris: 0x3ea878,
      irisEdge: 0x144530,
      irisGlow: 0x9cf0c5,
      nose: 0xe88b98,
      cheek: 0xf6a9b2,
      tailTip: 0x45352c,
      brow: 0xc96e34,
      eyelid: 0xe8ddd0,
      sheen: 0.76,
      bodyRoughness: 0.86,
    },
    archetype: 'sleek',
    traitLabel: 'Selective & graceful',
    bodyShape: { width: 0.96, height: 1.02, depth: 0.92, bellyScale: 0.92 },
    headShape: { width: 1.12, height: 0.95, depth: 0.96, yOffset: 1.16 },
    eyeStyle: { spacing: 0.225, radius: 0.138, yOffset: 0.08, zOffset: 0.45, tiltZ: -0.04 },
    earStyle: 'pointed',
    snoutStyle: 'cat',
    tailStyle: 'curly',
    motion: { breathRate: 1.95, breathAmp: 0.025, earStiffness: 205, earDamping: 12, tailFreq: 1.9, tailAmp: 0.36, idleTiltAmp: 0.13, blinkIntervalMin: 2.6, blinkIntervalMax: 5.5, jumpHeight: 0.48, squishAmount: 0.18, saccadeSpeed: 12 },
  },
  bear: {
    palette: {
      body: 0x9c643b,
      bodySecondary: 0x734625,
      belly: 0xeccca7,
      accent: 0x6b4122,
      innerEar: 0xdba982,
      iris: 0x422a18,
      irisEdge: 0x1c1008,
      irisGlow: 0xc79263,
      nose: 0x2a1c13,
      cheek: 0xea988b,
      brow: 0x5c361b,
      eyelid: 0x85532f,
      sheen: 0.82,
      bodyRoughness: 0.92,
    },
    archetype: 'zen',
    traitLabel: 'Warm & reassuring',
    bodyShape: { width: 1.1, height: 1.02, depth: 1.04, bellyScale: 0.94 },
    headShape: { width: 1.12, height: 0.98, depth: 1.0, yOffset: 1.17 },
    eyeStyle: { spacing: 0.225, radius: 0.124, yOffset: 0.09, zOffset: 0.455, tiltZ: 0 },
    earStyle: 'round',
    snoutStyle: 'muzzle',
    tailStyle: 'puff',
    motion: { breathRate: 1.7, breathAmp: 0.03, earStiffness: 155, earDamping: 12, tailFreq: 1.6, tailAmp: 0.12, idleTiltAmp: 0.1, blinkIntervalMin: 2.8, blinkIntervalMax: 5.5, jumpHeight: 0.34, squishAmount: 0.22, saccadeSpeed: 9 },
  },
  elephant: {
    palette: {
      body: 0x8fa1b6,
      bodySecondary: 0x697b91,
      belly: 0xdde7f0,
      accent: 0x5f7187,
      innerEar: 0xf4c0c7,
      iris: 0x3b536e,
      irisEdge: 0x16212e,
      irisGlow: 0xa2c5e6,
      nose: 0x7689a0,
      cheek: 0xf2aeb8,
      brow: 0x5a6b80,
      eyelid: 0x7b8ea3,
      sheen: 0.36,
      bodyRoughness: 0.68,
    },
    archetype: 'zen',
    traitLabel: 'Thoughtful & mindful',
    bodyShape: { width: 1.1, height: 1.02, depth: 1.04, bellyScale: 0.92 },
    headShape: { width: 1.08, height: 0.98, depth: 1.0, yOffset: 1.18 },
    eyeStyle: { spacing: 0.23, radius: 0.128, yOffset: 0.12, zOffset: 0.45, tiltZ: 0.02 },
    earStyle: 'elephant',
    snoutStyle: 'elephant_trunk',
    tailStyle: 'tuft',
    motion: { breathRate: 1.65, breathAmp: 0.028, earStiffness: 75, earDamping: 6.8, tailFreq: 1.8, tailAmp: 0.24, idleTiltAmp: 0.1, blinkIntervalMin: 2.6, blinkIntervalMax: 5.2, jumpHeight: 0.30, squishAmount: 0.20, saccadeSpeed: 8 },
  },
  toucan: {
    palette: {
      body: 0x222830,
      bodySecondary: 0x14181e,
      belly: 0xf9cc3d,
      accent: 0xf28722,
      innerEar: 0x3e4652,
      iris: 0x2d8bc7,
      irisEdge: 0x103c59,
      irisGlow: 0x8be0ff,
      nose: 0xf28b22,
      cheek: 0xf6a58e,
      brow: 0x343c47,
      eyelid: 0x2b333d,
      sheen: 0.48,
      bodyRoughness: 0.54,
    },
    archetype: 'sprightly',
    traitLabel: 'Vibrant & observant',
    bodyShape: { width: 0.98, height: 1.04, depth: 0.96, bellyScale: 0.98 },
    headShape: { width: 1.0, height: 0.96, depth: 0.98, yOffset: 1.18 },
    eyeStyle: { spacing: 0.21, radius: 0.132, yOffset: 0.10, zOffset: 0.445, tiltZ: 0 },
    earStyle: 'none',
    snoutStyle: 'beak_toucan',
    tailStyle: 'bird',
    isBird: true,
    hasWings: 'bird',
    motion: { breathRate: 2.3, breathAmp: 0.024, earStiffness: 180, earDamping: 12, tailFreq: 2.8, tailAmp: 0.28, idleTiltAmp: 0.2, blinkIntervalMin: 2.4, blinkIntervalMax: 4.8, jumpHeight: 0.44, squishAmount: 0.16, saccadeSpeed: 14 },
  },
  tiger: {
    palette: {
      body: 0xe9edf2,
      bodySecondary: 0xc9d2dc,
      belly: 0xffffff,
      accent: 0x3a4a5c,
      innerEar: 0xf3c8d0,
      iris: 0x3a8ec4,
      irisEdge: 0x123e5c,
      irisGlow: 0x9ce2ff,
      nose: 0xd9828d,
      cheek: 0xf2b0b8,
      tailTip: 0x364454,
      brow: 0x3b4a5c,
      eyelid: 0xd6dde5,
      sheen: 0.72,
      bodyRoughness: 0.86,
    },
    archetype: 'proud',
    traitLabel: 'Poised & disciplined',
    bodyShape: { width: 1.02, height: 1.0, depth: 0.96, bellyScale: 0.94 },
    headShape: { width: 1.12, height: 0.96, depth: 0.98, yOffset: 1.17 },
    eyeStyle: { spacing: 0.225, radius: 0.132, yOffset: 0.08, zOffset: 0.452, tiltZ: -0.05 },
    earStyle: 'round',
    snoutStyle: 'cat',
    tailStyle: 'ringed',
    hasStripes: true,
    motion: { breathRate: 1.85, breathAmp: 0.026, earStiffness: 195, earDamping: 12, tailFreq: 2.0, tailAmp: 0.34, idleTiltAmp: 0.11, blinkIntervalMin: 2.7, blinkIntervalMax: 5.4, jumpHeight: 0.46, squishAmount: 0.17, saccadeSpeed: 13 },
  },
  duck: {
    palette: {
      body: 0xf9d64e,
      bodySecondary: 0xe3b82b,
      belly: 0xfff5c2,
      accent: 0xf09226,
      innerEar: 0xfbe27a,
      iris: 0x3f2e1f,
      irisEdge: 0x1a120b,
      irisGlow: 0xc99c6d,
      nose: 0xf08c22,
      cheek: 0xf7a096,
      brow: 0xd6a622,
      eyelid: 0xebca40,
      sheen: 0.85,
      bodyRoughness: 0.9,
    },
    archetype: 'bouncy',
    traitLabel: 'Cheerful & sunlit',
    bodyShape: { width: 1.04, height: 0.98, depth: 1.0, bellyScale: 0.95 },
    headShape: { width: 1.04, height: 0.98, depth: 0.98, yOffset: 1.15 },
    eyeStyle: { spacing: 0.22, radius: 0.128, yOffset: 0.09, zOffset: 0.448, tiltZ: 0 },
    earStyle: 'duck_tuft',
    snoutStyle: 'beak_duck',
    tailStyle: 'bird',
    isBird: true,
    hasWings: 'bird',
    motion: { breathRate: 2.55, breathAmp: 0.032, earStiffness: 140, earDamping: 9, tailFreq: 3.9, tailAmp: 0.34, idleTiltAmp: 0.16, blinkIntervalMin: 2.1, blinkIntervalMax: 4.3, jumpHeight: 0.44, squishAmount: 0.24, saccadeSpeed: 12 },
  },
  hedgehog: {
    palette: {
      body: 0xf0dfc8,
      bodySecondary: 0xd8c1a3,
      belly: 0xfff6ea,
      accent: 0x7b5436,
      innerEar: 0xf5bcc2,
      iris: 0x3b2618,
      irisEdge: 0x170e08,
      irisGlow: 0xc9966d,
      nose: 0x2a1d15,
      cheek: 0xf3a4a0,
      brow: 0x6e4a2f,
      eyelid: 0xe3cfB5,
      sheen: 0.72,
      bodyRoughness: 0.88,
    },
    archetype: 'shy',
    traitLabel: 'Snug & thoughtful',
    bodyShape: { width: 1.08, height: 0.96, depth: 1.04, bellyScale: 0.92 },
    headShape: { width: 1.1, height: 0.94, depth: 1.0, yOffset: 1.14 },
    eyeStyle: { spacing: 0.215, radius: 0.126, yOffset: 0.08, zOffset: 0.458, tiltZ: 0.02 },
    earStyle: 'round',
    snoutStyle: 'muzzle',
    tailStyle: 'none',
    hasQuills: true,
    motion: { breathRate: 2.4, breathAmp: 0.028, earStiffness: 170, earDamping: 12, tailFreq: 1.2, tailAmp: 0.08, idleTiltAmp: 0.13, blinkIntervalMin: 2.2, blinkIntervalMax: 4.5, jumpHeight: 0.36, squishAmount: 0.22, saccadeSpeed: 11 },
  },
  llama: {
    palette: {
      body: 0xf5f0fa,
      bodySecondary: 0xdccfed,
      belly: 0xffffff,
      accent: 0xae90c9,
      innerEar: 0xf3c2d2,
      iris: 0x5c4478,
      irisEdge: 0x231733,
      irisGlow: 0xd0aef5,
      nose: 0xd992a4,
      cheek: 0xf7b5c8,
      brow: 0x9c82b5,
      eyelid: 0xe6dff0,
      sheen: 0.9,
      bodyRoughness: 0.95,
    },
    archetype: 'playful',
    traitLabel: 'Airy & upbeat',
    bodyShape: { width: 1.02, height: 1.06, depth: 0.98, bellyScale: 0.92 },
    headShape: { width: 1.06, height: 1.0, depth: 0.98, yOffset: 1.20 },
    eyeStyle: { spacing: 0.215, radius: 0.13, yOffset: 0.09, zOffset: 0.45, tiltZ: 0 },
    earStyle: 'llama',
    snoutStyle: 'muzzle',
    tailStyle: 'puff',
    motion: { breathRate: 2.0, breathAmp: 0.028, earStiffness: 125, earDamping: 8.5, tailFreq: 2.6, tailAmp: 0.26, idleTiltAmp: 0.14, blinkIntervalMin: 2.5, blinkIntervalMax: 5.0, jumpHeight: 0.42, squishAmount: 0.19, saccadeSpeed: 10 },
  },
  dolphin: {
    palette: {
      body: 0x5aa6c4,
      bodySecondary: 0x3b809e,
      belly: 0xeef8fc,
      accent: 0x2f6f8c,
      innerEar: 0x9dd1e5,
      iris: 0x1e4c66,
      irisEdge: 0x0b1f2b,
      irisGlow: 0x8be2ff,
      nose: 0x428aa6,
      cheek: 0xf3b2bc,
      brow: 0x2c6a87,
      eyelid: 0x4b93b0,
      sheen: 0.22,
      bodyRoughness: 0.26,
    },
    archetype: 'sleek',
    traitLabel: 'Fluid & bright',
    bodyShape: { width: 0.98, height: 1.02, depth: 1.0, bellyScale: 0.94 },
    headShape: { width: 1.02, height: 0.96, depth: 1.02, yOffset: 1.15 },
    eyeStyle: { spacing: 0.235, radius: 0.125, yOffset: 0.09, zOffset: 0.452, tiltZ: 0 },
    earStyle: 'none',
    snoutStyle: 'dolphin',
    tailStyle: 'fluke',
    hasDorsalFin: true,
    motion: { breathRate: 2.05, breathAmp: 0.028, earStiffness: 160, earDamping: 12, tailFreq: 2.8, tailAmp: 0.34, idleTiltAmp: 0.14, blinkIntervalMin: 2.6, blinkIntervalMax: 5.2, jumpHeight: 0.50, squishAmount: 0.22, saccadeSpeed: 12 },
  },
};

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function rgbToHex(r: number, g: number, b: number): number {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (clamp(r) << 16) | (clamp(g) << 8) | clamp(b);
}

function softenColor(
  hex: number,
  satScale: number,
  satCap: number,
  maxLight: number,
  warmMix = 0
): number {
  const [r0, g0, b0] = hexToRgb(hex);
  const r = r0 / 255;
  const g = g0 / 255;
  const b = b0 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  let l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  s = Math.min(satCap, s * satScale);
  if (l > maxLight) {
    l = maxLight + (l - maxLight) * 0.25;
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  let outR: number;
  let outG: number;
  let outB: number;
  if (s === 0) {
    outR = outG = outB = l * 255;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    outR = hue2rgb(p, q, h + 1 / 3) * 255;
    outG = hue2rgb(p, q, h) * 255;
    outB = hue2rgb(p, q, h - 1 / 3) * 255;
  }

  if (warmMix > 0) {
    // Gently pull bright whites toward soft storybook oat-cream (#efe7dc)
    outR = outR + (239 - outR) * warmMix;
    outG = outG + (231 - outG) * warmMix;
    outB = outB + (220 - outB) * warmMix;
  }

  return rgbToHex(outR, outG, outB);
}

function polishSpeciesSpec(species: PetSpecies, spec: SpeciesDesignSpec): SpeciesDesignSpec {
  const p = spec.palette;
  const isFrog = species === 'frog';
  const isCapybara = species === 'capybara';
  const radius = isFrog
    ? 0.162
    : isCapybara
      ? 0.168
      : Math.min(0.202, spec.eyeStyle.radius * 1.5);
  const minSafeSpacing = radius * 1.07 + 0.032;
  const targetSpacing = isFrog ? spec.eyeStyle.spacing * 1.0 : spec.eyeStyle.spacing * 0.99;
  const spacing = Math.max(targetSpacing, minSafeSpacing);

  // Give frog, axolotl & capybara rich cute jewel-halo kitten eyes
  const customIris =
    species === 'frog'
      ? { iris: 0x73562e, edge: 0x291c0c, glow: 0xdfb873 }
      : species === 'axolotl'
        ? { iris: 0x6b3552, edge: 0x1f0d17, glow: 0xed9ec4 }
        : species === 'capybara'
          ? { iris: 0x5c3820, edge: 0x1f1209, glow: 0xd19f71 }
          : null;

  return {
    ...spec,
    palette: {
      ...p,
      body: softenColor(p.body, 0.86, 0.62, 0.84, p.body > 0xeae6df ? 0.14 : 0.02),
      bodySecondary:
        p.bodySecondary !== undefined
          ? softenColor(p.bodySecondary, 0.84, 0.58, 0.8, 0.03)
          : undefined,
      belly: softenColor(p.belly, 0.8, 0.5, 0.88, 0.18),
      accent: softenColor(p.accent, 0.84, 0.58, 0.8, 0.03),
      innerEar: softenColor(p.innerEar, 0.78, 0.48, 0.84, 0.14),
      iris: customIris ? customIris.iris : softenColor(p.iris, 0.96, 0.72, 0.6, 0),
      irisEdge: customIris ? customIris.edge : softenColor(p.irisEdge, 0.92, 0.62, 0.34, 0),
      irisGlow: customIris ? customIris.glow : softenColor(p.irisGlow, 0.9, 0.68, 0.82, 0.04),
      nose: softenColor(p.nose, 0.82, 0.52, 0.66, 0),
      cheek: softenColor(p.cheek, 0.72, 0.48, 0.78, 0.08),
      tailTip:
        p.tailTip !== undefined
          ? softenColor(p.tailTip, 0.8, 0.5, 0.88, 0.16)
          : undefined,
      brow:
        p.brow !== undefined
          ? softenColor(p.brow, 0.82, 0.52, 0.8, 0.04)
          : undefined,
      eyelid:
        p.eyelid !== undefined
          ? softenColor(p.eyelid, 0.84, 0.56, 0.8, 0.04)
          : undefined,
      sheen: Math.min(0.45, p.sheen * 0.68),
      bodyRoughness: Math.max(p.sheen < 0.35 ? 0.56 : 0.78, p.bodyRoughness),
    },
    eyeStyle: {
      spacing,
      radius,
      yOffset: isFrog ? spec.eyeStyle.yOffset : spec.eyeStyle.yOffset - 0.022,
      zOffset: spec.eyeStyle.zOffset - 0.012,
      tiltZ: spec.eyeStyle.tiltZ * 0.25,
    },
  };
}

export const SPECIES_SPECS = Object.fromEntries(
  (Object.entries(RAW_SPECIES_SPECS) as [PetSpecies, SpeciesDesignSpec][]).map(([key, spec]) => [
    key,
    polishSpeciesSpec(key, spec),
  ])
) as Record<PetSpecies, SpeciesDesignSpec>;
