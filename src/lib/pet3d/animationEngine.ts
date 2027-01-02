import * as THREE from 'three';
import type { PetMood } from '../streakPet';
import type { ArticulatedPetRig } from './characterRig';
import { playPetSound } from './petSound';
import { getWalkCycleDurationSec, sampleWalkCycle, type WalkMoodStyle } from './walkKinematics';

export type ActingAction =
  | 'idle'
  | 'walk'
  | 'skip'
  | 'run'
  | 'march'
  | 'creep'
  | 'shuffle'
  | 'at_risk'
  | 'toddle'
  | 'carry'
  | 'jump'
  | 'sit'
  | 'dance'
  | 'play'
  | 'wave'
  | 'point'
  | 'grab'
  | 'clap'
  | 'push'
  | 'trip'
  | 'juggle'
  | 'scarf_tie'
  | 'parcel'
  | 'balance'
  | 'paint'
  | 'petal'
  | 'milestone_dance'
  | 'peek_entrance'
  | 'discovery'
  | 'goodbye'
  | 'pretend_cross'
  | 'spin'
  | 'boop'
  | 'celebrate'
  | 'sleep'
  | 'wakeup'
  | 'peek'
  | 'curious'
  | 'confused'
  | 'surprised'
  | 'proud'
  | 'mischievous'
  | 'concerned'
  | 'sad'
  | 'encouraging'
  | 'pleading'
  | 'shy'
  | 'giggle'
  | 'dizzy'
  | 'welcome_back'
  | 'milestone';

interface Spring1D {
  val: number;
  vel: number;
  update(target: number, stiffness: number, damping: number, dt: number): number;
}

function createSpring(initial = 0): Spring1D {
  return {
    val: initial,
    vel: 0,
    update(target: number, stiffness: number, damping: number, dt: number) {
      const clampedDt = Math.min(dt, 0.04);
      const accel = (target - this.val) * stiffness - this.vel * damping;
      this.vel += accel * clampedDt;
      this.val += this.vel * clampedDt;
      return this.val;
    },
  };
}

export class PetAnimationEngine {
  private rig: ArticulatedPetRig;
  private time = Math.random() * 20;
  private activeAction: ActingAction = 'idle';
  private actionTimer = 0;
  private actionDuration = 0;

  // Eye life: Pixar saccade + blinking (normal, slow sleepy, rapid startled)
  private blinkTimer = 1.6 + Math.random() * 2.5;
  private blinkPhase = 0;
  private blinkSpeed = 6.4;
  private doubleBlinkQueued = false;
  private saccadeTimer = 1.8 + Math.random() * 2.4;
  private saccadeX = 0;
  private saccadeY = 0;

  // Living idle acting director (5 varied subtle resting beats)
  private beatTimer = 3.0 + Math.random() * 3.5;
  private beatType: 'none' | 'tilt' | 'earFlickL' | 'earFlickR' | 'sniff' | 'happyBounce' | 'lookAround' = 'none';
  private beatElapsed = 0;

  // Second-order damped springs for overlapping action & 2-5 frame follow-through
  private earLSpring = createSpring(0);
  private earRSpring = createSpring(0);
  private earTipLSpring = createSpring(0);
  private earTipRSpring = createSpring(0);
  private scarfASpring = createSpring(0);
  private scarfBSpring = createSpring(0);
  private tailTipSpring = createSpring(0);
  private bodyTiltSpring = createSpring(0);
  private yuzuLeafSpring = createSpring(0);
  private headLagYSpring = createSpring(0);
  private headLagZSpring = createSpring(0);
  private headOvershootX = createSpring(0);
  private cheekBounceSpring = createSpring(0);
  private handLSpring = createSpring(0);
  private handRSpring = createSpring(0);
  private prevBodyY = 0;
  private prevArmLX = 0;
  private prevArmRX = 0;
  private wasWalking = false;
  private walkClockSec = 0;
  private userGlanceTimer = 2.8 + Math.random() * 2.5;
  private userGlanceRemaining = 0;
  private blushBoost = 0;
  private zzzTimer = 0;
  private lastActionSeq = -1;

  constructor(rig: ArticulatedPetRig) {
    this.rig = rig;
    this.prevBodyY = rig.bodyGroup.position.y;
  }

  public isPlayActive(): boolean {
    return this.activeAction === 'play';
  }

  public triggerAction(action: ActingAction) {
    if (action === 'idle') {
      this.activeAction = 'idle';
      this.actionTimer = 0;
      this.actionDuration = 0;
      return;
    }
    this.activeAction = action;
    this.actionTimer = 0;

    // Looping states have duration 0 (hold until user changes state); expressive beats play once & settle smoothly
    const loopingStates: ActingAction[] = [
      'walk', 'skip', 'run', 'march', 'creep', 'shuffle', 'at_risk', 'toddle', 'carry',
      'sit', 'dance', 'play', 'sleep',
    ];
    if (loopingStates.includes(action)) {
      this.actionDuration = 0;
    } else {
      const durations: Partial<Record<ActingAction, number>> = {
        wave: 1.25, // 30f @ 24fps (4f prep + 20f rocks + 6f settle)
        point: 1.85,
        grab: 2.1,
        clap: 1.8,
        push: 2.2,
        trip: 2.6, // 36f core tumble + gentle recovery & giggle
        juggle: 4.4,
        scarf_tie: 3.8,
        parcel: 5.2,
        balance: 4.2,
        paint: 3.6,
        petal: 4.0,
        milestone_dance: 4.6,
        peek_entrance: 3.2,
        discovery: 3.4,
        goodbye: 3.0,
        pretend_cross: 1.8,
        celebrate: 2.4,
        wakeup: 1.8,
        dizzy: 1.65,
        spin: 1.1,
        jump: 1.5, // 36f @ 24fps
        welcome_back: 1.95,
        giggle: 1.125, // 27f @ 24fps
        boop: 0.78,
        milestone: 2.8,
        surprised: 0.67, // 16f @ 24fps
        confused: 2.2,
        curious: 2.2,
        mischievous: 2.2,
        shy: 2.2,
        pleading: 2.8,
        proud: 2.8,
        concerned: 2.8,
        sad: 2.8,
        encouraging: 2.8,
      };
      this.actionDuration = durations[action] ?? 1.4;
    }

    // Gentle opt-in procedural sound cues
    if (action === 'celebrate' || action === 'dance' || action === 'milestone' || action === 'milestone_dance') playPetSound('celebrate');
    else if (action === 'boop' || action === 'giggle' || action === 'clap') playPetSound('boop');
    else if (action === 'jump' || action === 'spin' || action === 'dizzy' || action === 'skip' || action === 'trip') playPetSound('jump');
    else if (action === 'wave' || action === 'encouraging' || action === 'welcome_back' || action === 'goodbye' || action === 'point') playPetSound('wave');
    else if (action === 'play' || action === 'juggle' || action === 'petal' || action === 'parcel' || action === 'paint' || action === 'balance') playPetSound('play');
    else if (action === 'sleep' || action === 'wakeup' || action === 'shuffle') playPetSound('yawn');
    else if (action === 'concerned' || action === 'sad' || action === 'pleading' || action === 'at_risk') playPetSound('gentle');

    if (
      action === 'celebrate' || action === 'boop' || action === 'giggle' || action === 'jump' ||
      action === 'proud' || action === 'shy' || action === 'welcome_back' || action === 'milestone' ||
      action === 'milestone_dance' || action === 'clap'
    ) {
      this.blushBoost = 1.0;
    }
    if (action === 'celebrate' || action === 'proud' || action === 'milestone' || action === 'milestone_dance') {
      this.spawnSparkles(10, 0xffdf7e);
    } else if (action === 'boop' || action === 'giggle' || action === 'parcel' || action === 'juggle') {
      this.spawnSparkles(6, 0x7ff0b5);
    } else if (action === 'surprised' || action === 'discovery') {
      this.blinkPhase = 0.001;
      this.blinkSpeed = 12;
      this.doubleBlinkQueued = true;
    }
  }

  public spawnSparkles(count = 8, tint = 0xffdf7e) {
    let spawned = 0;
    for (const sp of this.rig.sparkles) {
      if (spawned >= count) break;
      const angle = (spawned / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const speed = 1.05 + Math.random() * 0.9;
      sp.sprite.position.set(
        (Math.random() - 0.5) * 0.32,
        1.18 + (Math.random() - 0.5) * 0.25,
        0.35
      );
      sp.vel.set(Math.cos(angle) * speed, 1.3 + Math.random() * 0.8, (Math.random() - 0.3) * 0.65);
      sp.maxLife = 0.65 + Math.random() * 0.42;
      sp.life = sp.maxLife;
      sp.sprite.visible = true;
      const mat = sp.sprite.material as THREE.SpriteMaterial;
      mat.color.setHex(spawned % 2 === 0 ? tint : 0x7ff0b5);
      mat.opacity = 1;
      spawned++;
    }
  }

  private spawnSleepMote() {
    for (const sp of this.rig.sparkles) {
      if (sp.life <= 0) {
        sp.sprite.position.set(0.28 + Math.random() * 0.14, 1.48, 0.2);
        sp.vel.set(0.18 + Math.random() * 0.08, 0.52, 0.0);
        sp.maxLife = 1.45;
        sp.life = 1.45;
        sp.sprite.visible = true;
        const mat = sp.sprite.material as THREE.SpriteMaterial;
        mat.color.setHex(0xb8dcff);
        mat.opacity = 0.85;
        break;
      }
    }
  }

  public update(
    dt: number,
    opts: {
      mood: PetMood;
      pose: ActingAction;
      lookX: number;
      lookY: number;
      orbitYaw: number;
      dragVelocityX: number;
      baseGroundY: number;
      reduceMotion: boolean;
      autonomousEnabled?: boolean;
      actionSeq?: number;
      actionName?: ActingAction;
      /** Optional normalized walk cycle phase [0, 1) synchronized to screen distance to prevent foot sliding */
      walkCyclePhase?: number;
    }
  ) {
    const {
      mood,
      pose,
      lookX,
      lookY,
      orbitYaw,
      dragVelocityX,
      baseGroundY,
      reduceMotion,
      autonomousEnabled = true,
      actionSeq,
      actionName,
      walkCyclePhase,
    } = opts;

    const rig = this.rig;
    const m = rig.spec.motion;
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;

    if (typeof actionSeq === 'number' && actionSeq !== this.lastActionSeq && actionName) {
      this.lastActionSeq = actionSeq;
      this.triggerAction(actionName);
    }

    // One-shot acting beat auto-completes smoothly back into passive pose
    if (this.actionDuration > 0) {
      this.actionTimer += safeDt;
      if (this.actionTimer >= this.actionDuration) {
        this.actionDuration = 0;
        this.actionTimer = 0;
        this.activeAction = 'idle';
      }
    }

    const loopingActive = [
      'walk', 'skip', 'run', 'march', 'creep', 'shuffle', 'at_risk', 'toddle', 'carry',
      'sit', 'dance', 'play', 'sleep',
    ].includes(this.activeAction);
    const effectiveAction: ActingAction =
      this.actionDuration > 0 || loopingActive ? this.activeAction : pose === 'idle' ? 'idle' : pose;

    // Reset all storytelling props hidden by default (specific actions opt them in each frame)
    for (const tk of rig.progressTokens) tk.visible = false;
    rig.floatingPetal.visible = false;
    rig.parcelGroup.visible = false;
    rig.paintMark.visible = false;

    this.blushBoost = Math.max(0, this.blushBoost - safeDt * 0.65);

    // Living idle acting beats director (disabled if user turned off autonomous life or is in reduced motion)
    if (!reduceMotion && autonomousEnabled && effectiveAction === 'idle' && mood !== 'sleepy') {
      this.beatTimer -= safeDt;
      if (this.beatTimer <= 0 && this.beatType === 'none') {
        const roll = Math.random();
        this.beatType =
          roll < 0.25
            ? 'tilt'
            : roll < 0.43
              ? 'lookAround'
              : roll < 0.6
                ? 'earFlickL'
                : roll < 0.76
                  ? 'earFlickR'
                  : roll < 0.88
                    ? 'sniff'
                    : 'happyBounce';
        this.beatElapsed = 0;
        this.beatTimer = 3.2 + Math.random() * 4.4;
      }
      if (this.beatType !== 'none') {
        this.beatElapsed += safeDt;
        if (this.beatElapsed > 1.55) {
          this.beatType = 'none';
        }
      }
    } else {
      this.beatType = 'none';
    }

    // Smooth Pixar eye saccades (eyes lead head!)
    if (!reduceMotion) {
      this.saccadeTimer -= safeDt;
      if (this.saccadeTimer <= 0) {
        this.saccadeX = (Math.random() - 0.5) * 0.36;
        this.saccadeY = (Math.random() - 0.5) * 0.24;
        this.saccadeTimer = 1.8 + Math.random() * 2.8;
      }
    } else {
      this.saccadeX = 0;
      this.saccadeY = 0;
    }

    // Blinking rhythm: every 2..5 seconds, ~4 frames (0.17s) duration
    let blinkAmt = 0;
    if (!reduceMotion && effectiveAction !== 'sleep') {
      this.blinkTimer -= safeDt;
      if (this.blinkTimer <= 0 && this.blinkPhase === 0) {
        this.blinkPhase = 0.001;
        this.blinkSpeed = mood === 'sleepy' || effectiveAction === 'shuffle' ? 3.2 : 5.9; // ~4f @ 24fps
        this.doubleBlinkQueued = Math.random() < 0.2;
      }
      if (this.blinkPhase > 0) {
        this.blinkPhase += safeDt * this.blinkSpeed;
        if (this.blinkPhase >= 1) {
          this.blinkPhase = 0;
          if (this.doubleBlinkQueued) {
            this.doubleBlinkQueued = false;
            this.blinkTimer = 0.13;
          } else {
            this.blinkTimer = 2.0 + Math.random() * 3.0;
          }
        } else {
          blinkAmt =
            this.blinkPhase < 0.45
              ? this.blinkPhase / 0.45
              : Math.pow(1 - (this.blinkPhase - 0.45) / 0.55, 1.25);
        }
      }
    }

    // === Full-Body & Facial Acting Targets ===
    let targetBodyY = baseGroundY;
    let targetBodyX = 0;
    let targetBodyZ = 0;
    let targetScaleX = 1.0;
    let targetScaleY = 1.0;
    let targetBodyRotY = orbitYaw;
    let targetBodyRotX = 0;
    let targetBodyRotZ = 0;
    let targetHeadRotX = -lookY * 0.2;
    let targetHeadRotY = THREE.MathUtils.clamp(lookX * 0.42, -0.52, 0.52);
    let targetHeadRotZ = 0;
    let targetArmLZ = 0;
    let targetArmRZ = 0;
    let targetArmLX = 0;
    let targetArmRX = 0;
    let targetFootLX = 0;
    let targetFootRX = 0;
    let targetFootLY = 0.12;
    let targetFootRY = 0.12;
    let targetFootLZ = rig.baseFootZ;
    let targetFootRZ = rig.baseFootZ;
    let targetFootLXPos = rig.baseFootLX;
    let targetFootRXPos = rig.baseFootRX;
    let targetFootLScale: [number, number, number] = [1, 1, 1];
    let targetFootRScale: [number, number, number] = [1, 1, 1];
    let customTailOverride = false;
    let tailTargetYaw = 0;
    let tailTargetPitch = 0;
    let eyeCross = 0;
    let isWalkingFrame = false;
    let activeWalkStyle: WalkMoodStyle | null = null;
    let walkingHum = 0;
    let walkLeanStream = 0;

    // Eye & gentle brow + mouth rig controls (wide-open pleading kitten lid!)
    let upperLidL = -Math.PI * 0.44;
    let upperLidR = -Math.PI * 0.44;
    let lowerLidL = Math.PI * 0.52;
    let lowerLidR = Math.PI * 0.52;
    let browLY = 0;
    let browRY = 0;
    let browLZ = 0;
    let browRZ = 0;
    let eyeExtraX = 0;
    let eyeExtraY = 0;
    let mouthScaleX = 1.0;
    let mouthScaleY = 1.0;
    let mouthRotZ = 0;
    let tailSpeed = m.tailFreq;
    let tailAmp = m.tailAmp;
    let earDroop = 0;

    // Gentle organic idle breathing
    const breathPhase = Math.sin(this.time * m.breathRate);
    if (!reduceMotion) {
      targetScaleY += breathPhase * m.breathAmp;
      targetBodyY += Math.max(0, breathPhase) * 0.008;
      targetHeadRotZ += Math.sin(this.time * 0.85) * m.idleTiltAmp * 0.45;
      targetArmLZ += Math.sin(this.time * m.breathRate - 0.6) * 0.04;
      targetArmRZ -= Math.sin(this.time * m.breathRate - 0.6) * 0.04;
    }

    // Baseline mood layer (supports all TradeMind emotional states gently — never creepy or cross-eyed!)
    if (mood === 'curious') {
      targetHeadRotZ -= 0.14;
      browLY = 0.022;
      browRY = 0.01;
      browLZ = 0.12;
      browRZ = -0.04;
      upperLidL = -Math.PI * 0.44;
      upperLidR = -Math.PI * 0.44;
    } else if (mood === 'excited' || mood === 'celebrating') {
      browLY = 0.026;
      browRY = 0.026;
      lowerLidL = Math.PI * 0.34;
      lowerLidR = Math.PI * 0.34;
      mouthScaleX = 1.18;
      mouthScaleY = 1.22;
      tailSpeed *= 2.8;
      tailAmp *= 1.65;
    } else if (mood === 'confused') {
      targetHeadRotZ = 0.22;
      browLY = 0.03;
      browRY = -0.012;
      browLZ = 0.14;
      browRZ = 0.08;
      mouthScaleX = 0.8;
      mouthScaleY = 0.72;
      mouthRotZ = 0.1;
    } else if (mood === 'surprised') {
      browLY = 0.038;
      browRY = 0.038;
      upperLidL = -Math.PI * 0.48;
      upperLidR = -Math.PI * 0.48;
      mouthScaleX = 0.74;
      mouthScaleY = 1.38;
    } else if (mood === 'proud') {
      targetHeadRotX = -0.12;
      browLY = 0.018;
      browRY = 0.018;
      lowerLidL = Math.PI * 0.36;
      lowerLidR = Math.PI * 0.36;
      mouthScaleX = 1.14;
    } else if (mood === 'mischievous') {
      targetHeadRotZ = -0.12;
      targetHeadRotX = 0.1;
      browLY = 0.024;
      browRY = -0.012;
      browLZ = -0.09;
      browRZ = 0.14;
      upperLidL = -Math.PI * 0.32;
      upperLidR = -Math.PI * 0.32;
      eyeExtraX = 0.018;
      mouthRotZ = -0.14;
      mouthScaleX = 1.12;
    } else if (mood === 'concerned' || mood === 'sad') {
      // Gentle, empathetic & supportive — NEVER shaming or harsh!
      browLY = 0.012;
      browRY = 0.012;
      browLZ = -0.16;
      browRZ = 0.16;
      upperLidL = -Math.PI * 0.3;
      upperLidR = -Math.PI * 0.3;
      mouthScaleX = 0.85;
      mouthScaleY = -0.22;
      earDroop = 0.2;
      tailAmp *= 0.35;
      targetHeadRotX += 0.1;
    } else if (mood === 'encouraging') {
      targetHeadRotZ += 0.08;
      browLY = 0.018;
      browRY = 0.018;
      mouthScaleX = 1.14;
      lowerLidL = Math.PI * 0.38;
      lowerLidR = Math.PI * 0.38;
    } else if (mood === 'pleading') {
      // Hopeful pleading pose: 15° head tilt, chin down, eyes looking up, tucked paws
      targetHeadRotZ = 0.26;
      targetHeadRotX = 0.16;
      browLY = 0.028;
      browRY = 0.028;
      browLZ = -0.24;
      browRZ = 0.24;
      upperLidL = -Math.PI * 0.48;
      upperLidR = -Math.PI * 0.48;
      eyeExtraY = 0.024;
      targetArmLX = -0.58;
      targetArmRX = -0.58;
      targetArmLZ = -0.45;
      targetArmRZ = 0.45;
      targetScaleY = 0.94;
      mouthScaleX = 0.78;
      mouthScaleY = 0.62 + Math.sin(this.time * 22) * 0.05;
      earDroop = 0.34;
      tailAmp *= 0.28;
    } else if (mood === 'shy') {
      targetHeadRotZ = -0.14;
      targetHeadRotX = 0.14;
      eyeExtraX = -0.026;
      eyeExtraY = -0.02;
      browLY = 0.014;
      browRY = 0.014;
      browLZ = -0.12;
      browRZ = 0.12;
      targetScaleY = 0.95;
      earDroop = 0.16;
      mouthScaleX = 0.86;
      this.blushBoost = Math.max(this.blushBoost, 0.72);
    } else if (mood === 'sleepy') {
      upperLidL = -Math.PI * 0.08;
      upperLidR = -Math.PI * 0.08;
      lowerLidL = Math.PI * 0.42;
      lowerLidR = Math.PI * 0.42;
      browLY = -0.022;
      browRY = -0.022;
      targetHeadRotX += 0.22;
      tailAmp *= 0.2;
    }

    // Idle micro-acting beats
    if (this.beatType === 'tilt') {
      const k = Math.sin((this.beatElapsed / 1.55) * Math.PI);
      targetHeadRotZ += 0.22 * k;
      browLY += 0.022 * k;
    } else if (this.beatType === 'lookAround') {
      const k = Math.sin((this.beatElapsed / 1.55) * Math.PI * 2);
      targetHeadRotY += 0.28 * k;
      eyeExtraX += 0.026 * k;
    } else if (this.beatType === 'sniff' && rig.noseGroup) {
      rig.noseGroup.position.y = Math.sin(this.beatElapsed * 20) * 0.014;
    } else if (this.beatType === 'happyBounce') {
      const b = Math.sin((this.beatElapsed / 1.55) * Math.PI);
      targetBodyY += b * 0.06;
      targetScaleY += b * 0.04;
      lowerLidL -= b * 0.08;
      lowerLidR -= b * 0.08;
    } else if (rig.noseGroup) {
      rig.noseGroup.position.y = THREE.MathUtils.damp(rig.noseGroup.position.y, 0, 12, safeDt);
    }

    // === Full Animation Library Choreography ===
    if (!reduceMotion) {
      // Exact 24fps walk modes (zero-slide foot contact, soft-dough squash/stretch, figure-8 tail, bird bob, growth traits!)
      const isWalkAction =
        effectiveAction === 'walk' ||
        effectiveAction === 'skip' ||
        effectiveAction === 'run' ||
        effectiveAction === 'march' ||
        effectiveAction === 'creep' ||
        effectiveAction === 'shuffle' ||
        effectiveAction === 'at_risk' ||
        effectiveAction === 'toddle' ||
        effectiveAction === 'carry';

      if (isWalkAction) {
        isWalkingFrame = true;
        // Growth stage influence on Everyday stroll: Stage 1 toddles softly, Stage 2 widens stance
        const resolvedStyle: WalkMoodStyle =
          effectiveAction === 'walk' && rig.stage === 1
            ? 'toddle'
            : (effectiveAction as WalkMoodStyle);
        activeWalkStyle = resolvedStyle;

        const cycleDur = getWalkCycleDurationSec(resolvedStyle);
        this.walkClockSec += safeDt;
        const phase =
          typeof walkCyclePhase === 'number'
            ? ((walkCyclePhase % 1) + 1) % 1
            : (this.walkClockSec / cycleDur) % 1;

        const isHopper = rig.species === 'frog' || rig.species === 'axolotl' || rig.species === 'dolphin';
        const isQuadrupedLike = !rig.spec.isBird && !isHopper;
        const ws = sampleWalkCycle(phase, resolvedStyle, { isQuadrupedLike, isHopper });

        // Growth quirks: Stage 2 baby widens stance slightly; Stage 5 adds nostalgic baby wobble occasionally
        const babyWobble = rig.stage === 2 ? 1.16 : rig.stage === 5 && Math.sin(this.time * 0.45) > 0.82 ? 1.14 : 1.0;
        targetBodyY = baseGroundY + ws.bodyY;
        targetScaleX = ws.scaleX;
        targetScaleY = ws.scaleY;
        targetBodyRotZ = ws.leanZ * babyWobble;
        targetBodyRotX = ws.leanX;
        walkLeanStream = resolvedStyle === 'run' ? 0.55 : resolvedStyle === 'skip' ? 0.35 : 0.16;

        // Feet: exact grounded travel + contact flatten/widen + swing toe-down -> toe-up!
        targetFootLXPos = rig.baseFootLX * (resolvedStyle === 'toddle' ? 1.16 : 1.0);
        targetFootRXPos = rig.baseFootRX * (resolvedStyle === 'toddle' ? 1.16 : 1.0);
        targetFootLZ = rig.baseFootZ + ws.leftFoot.zOffset;
        targetFootRZ = rig.baseFootZ + ws.rightFoot.zOffset;
        targetFootLY = 0.12 + ws.leftFoot.liftY;
        targetFootRY = 0.12 + ws.rightFoot.liftY;
        targetFootLX = ws.leftFoot.pitchX;
        targetFootRX = ws.rightFoot.pitchX;
        targetFootLScale = [ws.leftFoot.scaleX, ws.leftFoot.scaleY, ws.leftFoot.scaleZ];
        targetFootRScale = [ws.rightFoot.scaleX, ws.rightFoot.scaleY, ws.rightFoot.scaleZ];

        // Arms swing opposite legs (skip flies up, toddle balances out, at_risk/carry hold items!)
        targetArmLX = ws.armLX;
        targetArmRX = ws.armRX;
        targetArmLZ = ws.armLZ + (rig.stage === 2 && resolvedStyle === 'walk' ? 0.34 : 0);
        targetArmRZ = ws.armRZ - (rig.stage === 2 && resolvedStyle === 'walk' ? 0.34 : 0);

        // Lazy figure-of-eight tail
        customTailOverride = true;
        tailTargetYaw = ws.tailYaw;
        tailTargetPitch = ws.tailPitch;
        tailSpeed = m.tailFreq * (resolvedStyle === 'run' ? 3.0 : resolvedStyle === 'skip' ? 2.4 : 1.8);
        tailAmp = m.tailAmp * (resolvedStyle === 'creep' ? 0.35 : resolvedStyle === 'shuffle' ? 0.28 : 1.25);

        // Eyes glance at user occasionally and smile while walking!
        this.userGlanceTimer -= safeDt;
        if (this.userGlanceTimer <= 0) {
          this.userGlanceRemaining = 0.9;
          this.userGlanceTimer = 3.6 + Math.random() * 2.8;
        }
        if (this.userGlanceRemaining > 0) {
          this.userGlanceRemaining -= safeDt;
          targetHeadRotY = THREE.MathUtils.lerp(targetHeadRotY, 0, 0.75);
          lowerLidL = Math.PI * 0.34;
          lowerLidR = Math.PI * 0.34;
        }

        // Mouth hums softly on every second step
        walkingHum = ws.humPulse;
        if (walkingHum > 0.1) {
          mouthScaleX = 1.0 + walkingHum * 0.08;
          mouthScaleY = 1.0 + walkingHum * 0.18;
        }

        // Bird head bob: holds still briefly then snaps forward to catch up!
        if (rig.spec.isBird) {
          const stepU = (phase * 2) % 1;
          const bob = stepU < 0.55 ? -0.1 * (stepU / 0.55) : 0.1 * ((stepU - 0.55) / 0.45);
          targetHeadRotX += bob;
        }

        // Specific mood walk posture & prop acting
        if (resolvedStyle === 'skip') {
          lowerLidL = Math.PI * 0.26;
          lowerLidR = Math.PI * 0.26;
          browLY = 0.028;
          browRY = 0.028;
          mouthScaleX = 1.22;
          mouthScaleY = 1.18;
          earDroop = -0.16;
        } else if (resolvedStyle === 'run') {
          targetHeadRotX = -0.2;
          browLY = 0.026;
          browRY = 0.026;
          mouthScaleX = 1.2;
          mouthScaleY = 1.38;
        } else if (resolvedStyle === 'march') {
          targetHeadRotX = -0.16; // chin high!
          browLY = 0.022;
          browRY = 0.022;
          lowerLidL = Math.PI * 0.34;
          lowerLidR = Math.PI * 0.34;
        } else if (resolvedStyle === 'creep') {
          targetBodyY -= 0.04;
          browLY = 0.024;
          browRY = 0.024;
          upperLidL = -Math.PI * 0.48;
          upperLidR = -Math.PI * 0.48;
          mouthScaleX = 0.78;
        } else if (resolvedStyle === 'shuffle') {
          upperLidL = -Math.PI * 0.1;
          upperLidR = -Math.PI * 0.1;
          earDroop = 0.3;
          // Head nods and catches itself
          const nod = Math.sin(this.time * 1.6);
          targetHeadRotX += nod > 0.7 ? (nod - 0.7) * 0.85 : 0.14;
        } else if (resolvedStyle === 'at_risk') {
          // Hopeful, clutching progress token to chest & nudging toward user — never collapses or sobs!
          targetHeadRotZ = 0.22;
          targetHeadRotX = 0.12;
          browLY = 0.026;
          browRY = 0.026;
          browLZ = -0.22;
          browRZ = 0.22;
          upperLidL = -Math.PI * 0.48;
          upperLidR = -Math.PI * 0.48;
          eyeExtraY = 0.024;
          targetArmLX = -0.58;
          targetArmRX = -0.58;
          targetArmLZ = -0.35;
          targetArmRZ = 0.35;
          const tk = rig.progressTokens[0];
          tk.visible = true;
          tk.position.set(0, 0.52 + ws.bodyY * 0.5, 0.48);
          tk.rotation.set(0, Math.sin(this.time * 2.2) * 0.2, 0);
        } else if (resolvedStyle === 'carry') {
          targetArmLX = -0.78;
          targetArmRX = -0.78;
          targetArmLZ = -0.18;
          targetArmRZ = 0.18;
          targetHeadRotZ = Math.sin(this.time * 2.2) * 0.16; // peeking around parcel!
          rig.parcelGroup.visible = true;
          rig.parcelGroup.position.set(0, 0.34 + ws.bodyY * 0.7, 0.48);
          rig.parcelLid.rotation.x = 0;
          (rig.parcelGlow.material as THREE.MeshBasicMaterial).opacity = 0;
        }
      }

      switch (effectiveAction) {
        case 'walk':
        case 'skip':
        case 'run':
        case 'march':
        case 'creep':
        case 'shuffle':
        case 'at_risk':
        case 'toddle':
        case 'carry':
          break;
        case 'jump': {
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : (this.time * 1.1) % 1;
          if (u < 0.2) {
            const k = Math.sin((u / 0.2) * (Math.PI / 2));
            targetScaleY = 1 - m.squishAmount * k;
            targetBodyRotX = -0.14 * k;
            targetHeadRotX += 0.14 * k;
            targetArmLZ = 0.3 * k;
            targetArmRZ = -0.3 * k;
          } else if (u < 0.72) {
            const arcT = (u - 0.2) / 0.52;
            const arc = Math.sin(arcT * Math.PI);
            targetBodyY = baseGroundY + arc * m.jumpHeight;
            const stretch = Math.abs(Math.cos(arcT * Math.PI));
            targetScaleY = 1 + 0.16 * stretch;
            targetBodyRotX = THREE.MathUtils.lerp(0.16, -0.12, arcT);
            targetArmLZ = 0.98 * arc;
            targetArmRZ = -0.98 * arc;
            targetFootLX = 0.38 * arc;
            targetFootRX = 0.38 * arc;
            browLY = 0.03 * arc;
            browRY = 0.03 * arc;
            mouthScaleX = 1.18;
          } else {
            const lT = (u - 0.72) / 0.28;
            const sq = Math.sin(lT * Math.PI) * (1 - lT * 0.4);
            targetScaleY = 1 - m.squishAmount * 1.1 * sq + Math.sin(lT * Math.PI * 2) * 0.04;
            lowerLidL = Math.PI * 0.32;
            lowerLidR = Math.PI * 0.32;
            mouthScaleX = 1.16;
          }
          break;
        }
        case 'sit': {
          targetBodyY = baseGroundY - 0.055;
          targetScaleY = 0.90 + breathPhase * 0.02;
          targetArmLZ = -0.22;
          targetArmRZ = 0.22;
          targetArmLX = 0.32;
          targetArmRX = 0.32;
          targetFootLX = -0.18;
          targetFootRX = -0.18;
          lowerLidL = Math.PI * 0.40;
          lowerLidR = Math.PI * 0.40;
          tailAmp = m.tailAmp * 0.6;
          break;
        }
        case 'dance': {
          const d = this.time * 7.6;
          targetBodyX = Math.sin(d * 0.5) * 0.14;
          targetBodyRotZ = Math.sin(d * 0.5) * 0.16;
          targetBodyRotY = orbitYaw + Math.sin(d * 0.5) * 0.34;
          targetBodyY = baseGroundY + Math.abs(Math.sin(d)) * 0.12;
          targetScaleY = 1 + Math.sin(d * 2) * 0.06;
          targetArmLZ = 1.2 + Math.sin(d) * 0.6;
          targetArmRZ = -1.2 + Math.sin(d) * 0.6;
          targetHeadRotZ = -Math.sin(d * 0.5) * 0.18;
          lowerLidL = Math.PI * 0.28;
          lowerLidR = Math.PI * 0.28;
          mouthScaleX = 1.2;
          mouthScaleY = 1.18;
          tailSpeed = m.tailFreq * 3.8;
          tailAmp = m.tailAmp * 1.7;
          break;
        }
        case 'play': {
          // Tracks & bats excitedly at the rolling toy ball!
          const p = this.time * 3.1;
          const ballX = Math.cos(p) * 0.72;
          targetHeadRotY = THREE.MathUtils.clamp(ballX * 0.65, -0.55, 0.55);
          targetHeadRotX = 0.26;
          eyeExtraX = ballX * 0.03;
          eyeExtraY = -0.015;
          targetBodyY = baseGroundY + Math.abs(Math.sin(this.time * 6.4)) * 0.09;
          targetArmRX = -0.65 + Math.sin(this.time * 8.5) * 0.45;
          targetArmLX = -0.45 - Math.sin(this.time * 8.5) * 0.35;
          browLY = 0.025;
          browRY = 0.025;
          tailSpeed = m.tailFreq * 3.6;
          tailAmp = m.tailAmp * 1.65;
          break;
        }
        case 'celebrate': {
          const hopPhase = this.time * 9.2;
          const hop = Math.abs(Math.sin(hopPhase));
          targetBodyY = baseGroundY + hop * (m.jumpHeight * 0.74);
          targetScaleY = 1 + Math.sin(hopPhase * 2 - 0.5) * 0.085;
          targetBodyRotY = orbitYaw + Math.sin(this.time * 5.2) * 0.36;
          targetArmLZ = 1.38 + Math.sin(this.time * 15) * 0.34;
          targetArmRZ = -1.38 - Math.sin(this.time * 15) * 0.34;
          targetHeadRotZ = Math.sin(this.time * 6.5) * 0.14;
          lowerLidL = Math.PI * 0.26;
          lowerLidR = Math.PI * 0.26;
          browLY = 0.03;
          browRY = 0.03;
          mouthScaleX = 1.24;
          mouthScaleY = 1.28;
          tailSpeed = m.tailFreq * 4.5;
          tailAmp = m.tailAmp * 1.9;
          break;
        }
        case 'wave': {
          // Exact 30f timing: 4f prep -> 20f two rocks -> 6f settle
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0.5;
          const raise = u < 0.13 ? u / 0.13 : u > 0.8 ? (1 - u) / 0.2 : 1;
          const rock = u >= 0.13 && u <= 0.8 ? Math.sin(((u - 0.13) / 0.67) * Math.PI * 4) : 0;
          targetArmRZ = (-1.55 + rock * 0.42) * raise;
          targetArmRX = -0.35 * raise;
          targetBodyRotZ = 0.06 * raise;
          targetHeadRotZ = (-0.14 + rock * 0.05) * raise;
          browLY = 0.02 * raise;
          browRY = 0.02 * raise;
          lowerLidL = Math.PI * (0.52 - 0.16 * raise);
          lowerLidR = Math.PI * (0.52 - 0.16 * raise);
          mouthScaleX = 1.14;
          tailSpeed = m.tailFreq * 2.4;
          tailAmp = m.tailAmp * 1.4;
          break;
        }
        case 'point': {
          // Lean, extend arm, then eyes check the user saw!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0.5;
          const ext = u < 0.2 ? u / 0.2 : u > 0.82 ? (1 - u) / 0.18 : 1;
          targetBodyRotZ = 0.1 * ext;
          targetArmRZ = -1.35 * ext;
          targetArmRX = -0.55 * ext;
          targetHeadRotY = u < 0.52 ? 0.34 * ext : -0.1 * ext;
          eyeExtraX = u < 0.52 ? 0.03 * ext : 0;
          browLY = 0.024 * ext;
          browRY = 0.01 * ext;
          break;
        }
        case 'grab': {
          // Reach, miss slightly, reach again, close both paws around token!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0.5;
          const tk = rig.progressTokens[0];
          tk.visible = true;
          if (u < 0.32) {
            const p = u / 0.32;
            targetArmLX = -0.9 * p;
            targetArmRX = -0.4 * p;
            targetBodyRotX = 0.14 * p;
            tk.position.set(0.38, 0.55, 0.62);
          } else if (u < 0.55) {
            const p = (u - 0.32) / 0.23;
            targetArmLX = -0.35;
            targetArmRX = -0.95;
            targetHeadRotX = 0.16;
            tk.position.set(0.28 * (1 - p), 0.55 + Math.sin(p * Math.PI) * 0.06, 0.56);
          } else {
            const p = Math.min(1, (u - 0.55) / 0.25);
            targetArmLX = -0.68;
            targetArmRX = -0.68;
            targetArmLZ = -0.32 * p;
            targetArmRZ = 0.32 * p;
            tk.position.set(0, 0.56, 0.48);
            lowerLidL = Math.PI * 0.34;
            lowerLidR = Math.PI * 0.34;
            mouthScaleX = 1.18;
          }
          break;
        }
        case 'clap': {
          // Paws meet with squash, bounce apart, meet faster each time!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          const freq = 10 + u * 18;
          const clap = Math.sin(u * freq);
          const together = clap > 0.35 ? (clap - 0.35) / 0.65 : 0;
          targetArmLX = -0.78;
          targetArmRX = -0.78;
          targetArmLZ = together * -0.58 + (1 - together) * 0.28;
          targetArmRZ = together * 0.58 - (1 - together) * 0.28;
          targetScaleY = 1 - together * 0.055;
          targetScaleX = 1 + together * 0.04;
          lowerLidL = Math.PI * 0.28;
          lowerLidR = Math.PI * 0.28;
          mouthScaleX = 1.22;
          break;
        }
        case 'push': {
          // Brace both paws, slide feet back with effort, then succeed!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          if (u < 0.72) {
            const tremble = Math.sin(this.time * 28) * 0.025;
            targetBodyRotX = 0.28 + tremble;
            targetBodyY = baseGroundY - 0.03;
            targetArmLX = -1.15;
            targetArmRX = -1.15;
            const slide = Math.sin(u * Math.PI * 4) * 0.12;
            targetFootLZ = rig.baseFootZ - 0.14 + slide;
            targetFootRZ = rig.baseFootZ - 0.14 - slide;
            browLZ = -0.14;
            browRZ = 0.14;
            mouthScaleX = 0.85;
          } else {
            const p = (u - 0.72) / 0.28;
            targetBodyRotX = -0.08 * Math.sin(p * Math.PI);
            targetArmLZ = 0.9 * Math.sin(p * Math.PI);
            targetArmRZ = -0.9 * Math.sin(p * Math.PI);
            lowerLidL = Math.PI * 0.3;
            lowerLidR = Math.PI * 0.3;
            mouthScaleX = 1.2;
          }
          break;
        }
        case 'trip': {
          // Rare comic mishap: windmill arms -> gentle belly bounce -> check if anyone saw -> giggle -> shake off!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          if (u < 0.22) {
            const p = u / 0.22;
            targetArmLZ = Math.sin(p * Math.PI * 5) * 1.4;
            targetArmRZ = -Math.sin(p * Math.PI * 5) * 1.4;
            targetBodyRotX = 0.38 * p;
            targetBodyY = baseGroundY + Math.sin(p * Math.PI) * 0.1;
            browLY = 0.032;
            browRY = 0.032;
          } else if (u < 0.45) {
            const p = (u - 0.22) / 0.23;
            const bounce = Math.abs(Math.sin(p * Math.PI * 1.5)) * (1 - p) * 0.07;
            targetBodyRotX = 0.62;
            targetBodyY = baseGroundY - 0.05 + bounce;
            targetScaleX = 1.07;
            targetScaleY = 0.9;
            blinkAmt = 0.9;
          } else if (u < 0.65) {
            // Looks left/right to check if anyone saw!
            const p = (u - 0.45) / 0.2;
            targetBodyRotX = 0.42;
            targetBodyY = baseGroundY - 0.04;
            targetHeadRotY = Math.sin(p * Math.PI * 2) * 0.42;
            eyeExtraX = Math.sin(p * Math.PI * 2) * 0.03;
          } else if (u < 0.85) {
            // Pushes up & giggles!
            const p = (u - 0.65) / 0.2;
            targetBodyRotX = 0.42 * (1 - p);
            targetScaleY = 0.95 + Math.sin(p * Math.PI * 6) * 0.05;
            lowerLidL = Math.PI * 0.26;
            lowerLidR = Math.PI * 0.26;
            mouthScaleX = 1.2;
            this.blushBoost = Math.max(this.blushBoost, 0.8);
          } else {
            // Happy shake-off!
            const p = (u - 0.85) / 0.15;
            const shake = Math.sin(p * Math.PI * 6) * (1 - p);
            targetHeadRotY = shake * 0.34;
            targetBodyRotZ = shake * 0.12;
          }
          break;
        }
        case 'juggle': {
          // Toss 1 -> 2 -> 3 progress tokens; 3rd lands on head -> freeze -> proud strike!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          const t0 = rig.progressTokens[0];
          const t1 = rig.progressTokens[1];
          const t2 = rig.progressTokens[2];
          t0.visible = true;
          t1.visible = u > 0.24;
          t2.visible = u > 0.5;
          if (u < 0.72) {
            const p = this.time * 4.8;
            const a0 = Math.abs(Math.sin(p));
            const a1 = Math.abs(Math.sin(p + 1.05));
            const a2 = Math.abs(Math.sin(p + 2.1));
            t0.position.set(Math.cos(p) * 0.42, 0.58 + a0 * 0.82, 0.34);
            t1.position.set(Math.cos(p + 1.05) * 0.42, 0.58 + a1 * 0.88, 0.34);
            t2.position.set(Math.cos(p + 2.1) * 0.42, 0.58 + a2 * 0.92, 0.34);
            t0.rotation.z = p * 1.4;
            t1.rotation.z = -p * 1.3;
            t2.rotation.z = p * 1.6;
            targetArmLX = -0.65 - Math.sin(p) * 0.32;
            targetArmRX = -0.65 + Math.sin(p) * 0.32;
            targetHeadRotX = -0.18;
            eyeExtraY = 0.025;
            eyeExtraX = Math.cos(p) * 0.028;
          } else {
            // 3rd token lands on head -> freeze, look up, then proud pose!
            t0.position.set(-0.36, 0.54, 0.44);
            t1.position.set(0.36, 0.54, 0.44);
            t2.position.set(0, 1.54, 0.14);
            targetHeadRotX = u < 0.84 ? -0.12 : 0;
            eyeExtraY = u < 0.84 ? 0.04 : 0;
            targetArmLZ = u >= 0.84 ? 0.9 : 0.1;
            targetArmRZ = u >= 0.84 ? -0.9 : -0.1;
            lowerLidL = Math.PI * 0.3;
            lowerLidR = Math.PI * 0.3;
            mouthScaleX = 1.24;
          }
          break;
        }
        case 'scarf_tie': {
          // Chases scarf tail in a circle, wraps 3x, blinks, tugs down and beams!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          if (u < 0.62) {
            const p = u / 0.62;
            targetBodyRotY = orbitYaw + p * Math.PI * 6;
            targetBodyY = baseGroundY + Math.abs(Math.sin(p * Math.PI * 6)) * 0.05;
            targetArmLX = -0.5;
            targetArmRX = -0.5;
            targetHeadRotY = 0.25;
          } else if (u < 0.8) {
            blinkAmt = 0.9;
            targetScaleY = 0.94;
          } else {
            const p = (u - 0.8) / 0.2;
            targetArmLX = -0.6 * (1 - p);
            targetArmRX = -0.6 * (1 - p);
            lowerLidL = Math.PI * 0.28;
            lowerLidR = Math.PI * 0.28;
            mouthScaleX = 1.24;
            this.blushBoost = Math.max(this.blushBoost, 0.85);
          }
          break;
        }
        case 'parcel': {
          // Circle parcel -> fail lift -> heave overhead -> tremble -> set down -> pat twice -> open with warm glow!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          rig.parcelGroup.visible = true;
          const glowMat = rig.parcelGlow.material as THREE.MeshBasicMaterial;
          if (u < 0.25) {
            const p = u / 0.25;
            rig.parcelGroup.position.set(0, 0, 0.64);
            rig.parcelLid.rotation.x = 0;
            glowMat.opacity = 0;
            targetBodyRotY = orbitYaw + Math.sin(p * Math.PI * 2) * 0.4;
            targetHeadRotX = 0.22;
          } else if (u < 0.55) {
            // Heave overhead with trembling knees!
            const p = (u - 0.25) / 0.3;
            const tremble = Math.sin(this.time * 32) * 0.025;
            rig.parcelGroup.position.set(0, 0.2 + p * 1.15, 0.18 + (1 - p) * 0.38);
            targetArmLZ = 1.45;
            targetArmRZ = -1.45;
            targetBodyRotZ = tremble;
            targetScaleY = 0.95;
            targetHeadRotX = -0.1;
          } else if (u < 0.72) {
            // Set down & pat twice!
            const p = (u - 0.55) / 0.17;
            rig.parcelGroup.position.set(0, Math.max(0, 1.35 * (1 - Math.min(1, p * 2))), 0.58);
            const pat = Math.abs(Math.sin(p * Math.PI * 4)) * 0.35;
            targetArmLX = -0.6 - pat;
            targetArmRX = -0.6 - pat;
          } else {
            // Open with golden glow spilling onto the face!
            const p = (u - 0.72) / 0.28;
            rig.parcelGroup.position.set(0, 0, 0.58);
            rig.parcelLid.rotation.x = -1.5 * Math.min(1, p * 1.5);
            glowMat.opacity = Math.sin(p * Math.PI) * 0.85;
            targetArmLZ = 1.15 * Math.sin(p * Math.PI);
            targetArmRZ = -1.15 * Math.sin(p * Math.PI);
            lowerLidL = Math.PI * 0.26;
            lowerLidR = Math.PI * 0.26;
            mouthScaleX = 1.28;
            this.blushBoost = Math.max(this.blushBoost, 0.95);
          }
          break;
        }
        case 'balance': {
          // Arms out, tips left/right with counter-balancing tail & ears, 6f hold on danger pose, bow!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          if (u < 0.72) {
            const p = u / 0.72;
            const tip = p > 0.42 && p < 0.54 ? 0.34 : Math.sin(p * Math.PI * 3) * 0.26;
            targetBodyRotZ = tip;
            targetHeadRotZ = -tip * 0.6;
            targetArmLZ = 1.12;
            targetArmRZ = -1.12;
            customTailOverride = true;
            tailTargetYaw = -tip * 2.1;
            tailTargetPitch = 0.2;
          } else {
            const p = (u - 0.72) / 0.28;
            targetBodyRotX = Math.sin(p * Math.PI) * 0.32;
            targetArmLZ = 0.3;
            targetArmRZ = -0.3;
            lowerLidL = Math.PI * 0.3;
            lowerLidR = Math.PI * 0.3;
          }
          break;
        }
        case 'paint': {
          // Dip paw, paint arc mark beside body, step back, squint, dot, nod!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          rig.paintMark.visible = u > 0.22;
          const pmMat = rig.paintMark.material as THREE.MeshBasicMaterial;
          pmMat.opacity = u > 0.22 ? Math.min(0.95, (u - 0.22) * 2.5) * (u > 0.88 ? (1 - u) / 0.12 : 1) : 0;
          if (u < 0.25) {
            targetArmRX = -0.7;
            targetHeadRotX = 0.2;
          } else if (u < 0.62) {
            const p = (u - 0.25) / 0.37;
            targetArmRZ = -1.1 + Math.sin(p * Math.PI * 2) * 0.42;
            targetArmRX = -0.75;
            targetHeadRotY = 0.28;
          } else {
            targetBodyX = -0.14;
            targetHeadRotY = 0.2;
            targetHeadRotX = Math.sin((u - 0.62) * Math.PI * 6) * 0.1;
            upperLidL = -Math.PI * 0.24; // thoughtful squint!
            mouthScaleX = 1.16;
          }
          break;
        }
        case 'petal': {
          // Stalk drifting petal -> wiggle -> pounce miss -> sit sigh -> lands on nose -> cross eyes & smile!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          rig.floatingPetal.visible = true;
          if (u < 0.35) {
            const p = u / 0.35;
            rig.floatingPetal.position.set(0.32 + Math.sin(p * Math.PI * 3) * 0.22, 1.35 - p * 0.35, 0.52);
            targetBodyY = baseGroundY - 0.04;
            targetBodyRotZ = Math.sin(this.time * 22) * 0.08; // wiggle bottom!
            targetHeadRotX = -0.18;
          } else if (u < 0.58) {
            const p = (u - 0.35) / 0.23;
            targetBodyY = baseGroundY + Math.sin(p * Math.PI) * 0.22;
            targetArmLX = -0.9;
            targetArmRX = -0.9;
            rig.floatingPetal.position.set(-0.22, 1.25 - p * 0.2, 0.58);
          } else {
            // Sits down, petal lands gently right on nose!
            const p = (u - 0.58) / 0.42;
            targetBodyY = baseGroundY - 0.05;
            rig.floatingPetal.position.set(0, 1.02 + Math.max(0, (1 - p * 2.2) * 0.42), 0.58);
            rig.floatingPetal.rotation.set(0.2, Math.sin(p * 4) * 0.2, 0.15);
            if (p > 0.42) {
              eyeCross = 0.26;
              lowerLidL = Math.PI * 0.3;
              lowerLidR = Math.PI * 0.3;
              mouthScaleX = 1.2;
            }
          }
          break;
        }
        case 'milestone_dance': {
          // 1. Two bounces -> 2. Step L/R -> 3. Arms up spin (growth-aware!) -> 4. Three stamps -> 5. Big leap + 4f freeze -> 6. Final pose!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          if (u < 0.18) {
            const b = Math.abs(Math.sin((u / 0.18) * Math.PI * 2));
            targetBodyY = baseGroundY + b * 0.08;
            targetScaleY = 1 + (b > 0.4 ? 0.05 : -0.05);
          } else if (u < 0.36) {
            const s = Math.sin(((u - 0.18) / 0.18) * Math.PI * 2);
            targetBodyX = s * 0.18;
            targetBodyRotZ = s * 0.15;
          } else if (u < 0.58) {
            const p = (u - 0.36) / 0.22;
            targetArmLZ = 1.45;
            targetArmRZ = -1.45;
            targetBodyRotY = orbitYaw + p * Math.PI * 2;
            // Stage 2 falls adorably; Stage 3 wobbles; Stage 4/5 clean!
            if (rig.stage <= 2) {
              targetBodyRotX = Math.sin(p * Math.PI) * 0.5;
              targetBodyY = baseGroundY - 0.04;
            } else if (rig.stage === 3) {
              targetBodyRotZ = Math.sin(p * Math.PI * 5) * 0.18;
            }
          } else if (u < 0.72) {
            const st = Math.abs(Math.sin(((u - 0.58) / 0.14) * Math.PI * 3));
            targetBodyY = baseGroundY + st * 0.06;
            targetFootLY = 0.12 + st * 0.08;
            targetFootRY = 0.12 + (1 - st) * 0.08;
            lowerLidL = Math.PI * 0.24;
            lowerLidR = Math.PI * 0.24;
          } else if (u < 0.9) {
            const p = (u - 0.72) / 0.18;
            const arc = p > 0.42 && p < 0.58 ? 1.0 : Math.sin(p * Math.PI); // 4-frame peak freeze!
            targetBodyY = baseGroundY + arc * 0.36;
            targetArmLZ = 1.38 * arc;
            targetArmRZ = -1.38 * arc;
          } else {
            const p = (u - 0.9) / 0.1;
            targetScaleY = 1 - Math.sin(p * Math.PI) * 0.08;
            targetArmLZ = 1.15;
            targetArmRZ = -1.15;
            mouthScaleX = 1.28;
            mouthScaleY = 1.24;
          }
          break;
        }
        case 'peek_entrance': {
          // Ear twitch -> duck -> tilted smile -> 6f crouch -> hop -> deep squash & 2 wobbles!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          if (u < 0.38) {
            targetHeadRotZ = -0.22;
            targetHeadRotY = Math.sin(u * 18) * 0.24;
            targetScaleY = 0.94;
          } else if (u < 0.52) {
            // 6f crouch anticipation
            const p = (u - 0.38) / 0.14;
            targetScaleY = 1 - 0.12 * p;
            targetScaleX = 1 + 0.08 * p;
            targetBodyY = baseGroundY - 0.04 * p;
          } else if (u < 0.78) {
            const p = (u - 0.52) / 0.26;
            const arc = Math.sin(p * Math.PI);
            targetBodyY = baseGroundY + arc * 0.28;
            targetScaleY = 1 + arc * 0.08;
            targetArmLZ = 0.9 * arc;
            targetArmRZ = -0.9 * arc;
          } else {
            const p = (u - 0.78) / 0.22;
            targetScaleY = 1 - Math.sin(p * Math.PI) * 0.09 * (1 - p);
            targetBodyRotZ = Math.sin(p * Math.PI * 3) * 0.09 * (1 - p);
            lowerLidL = Math.PI * 0.32;
            lowerLidR = Math.PI * 0.32;
            mouthScaleX = 1.2;
          }
          break;
        }
        case 'discovery': {
          // Eyes snap -> head turns -> funny skid -> lean in -> poke -> jump back -> brave poke!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          if (u < 0.25) {
            eyeExtraX = 0.04;
            targetHeadRotY = u > 0.1 ? 0.34 : 0;
          } else if (u < 0.45) {
            targetBodyRotZ = -0.14; // funny skid lean!
            targetBodyRotX = 0.14;
            browLY = 0.032;
            browRY = 0.032;
          } else if (u < 0.65) {
            targetArmRX = -0.95;
            targetBodyRotX = 0.2;
          } else if (u < 0.8) {
            const p = (u - 0.65) / 0.15;
            targetBodyY = baseGroundY + Math.sin(p * Math.PI) * 0.14;
            targetArmLZ = 0.7;
            targetArmRZ = -0.7;
          } else {
            targetArmRX = -0.9;
            targetBodyRotX = 0.14;
            lowerLidL = Math.PI * 0.32;
            lowerLidR = Math.PI * 0.32;
          }
          break;
        }
        case 'goodbye': {
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          targetArmRZ = -1.55 + Math.sin(this.time * 12) * 0.42;
          targetHeadRotY = u > 0.5 ? -0.35 : 0;
          targetHeadRotZ = -0.1;
          lowerLidL = Math.PI * 0.34;
          lowerLidR = Math.PI * 0.34;
          mouthScaleX = 1.15;
          break;
        }
        case 'pretend_cross': {
          // Cute pretend cross look that melts into a warm smile!
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          if (u < 0.55) {
            targetScaleY = 0.94 + Math.sin(u * Math.PI * 6) * 0.03;
            browLZ = -0.2;
            browRZ = 0.2;
            targetArmLZ = -0.32;
            targetArmRZ = 0.32;
            mouthScaleX = 0.82;
            mouthScaleY = 0.8;
          } else {
            const p = (u - 0.55) / 0.45;
            browLZ = -0.2 * (1 - p);
            browRZ = 0.2 * (1 - p);
            lowerLidL = Math.PI * (0.52 - 0.2 * p);
            lowerLidR = Math.PI * (0.52 - 0.2 * p);
            mouthScaleX = 1 + 0.2 * p;
            this.blushBoost = Math.max(this.blushBoost, p * 0.7);
          }
          break;
        }
        case 'spin': {
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
          targetBodyRotY = orbitYaw + eased * Math.PI * 2;
          const hop = Math.sin(u * Math.PI);
          targetBodyY = baseGroundY + hop * 0.3;
          targetScaleY = 1 + (hop > 0.2 ? 0.08 * hop : -0.09);
          targetArmLZ = 1.05 * hop;
          targetArmRZ = -1.05 * hop;
          lowerLidL = Math.PI * 0.3;
          lowerLidR = Math.PI * 0.3;
          tailSpeed *= 3.5;
          break;
        }
        case 'boop': {
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          const recoil = Math.sin(u * Math.PI);
          targetScaleY = 1 - 0.14 * recoil;
          targetHeadRotX = -0.22 * recoil;
          targetHeadRotZ = 0.12 * recoil;
          blinkAmt = Math.max(blinkAmt, recoil > 0.12 && recoil < 0.72 ? 0.92 : 0);
          lowerLidL = Math.PI * 0.26;
          lowerLidR = Math.PI * 0.26;
          browLY = 0.032 * recoil;
          browRY = 0.032 * recoil;
          mouthScaleX = 1.2;
          this.blushBoost = Math.max(this.blushBoost, recoil);
          break;
        }
        case 'peek':
          targetHeadRotZ = -0.22;
          targetHeadRotY = lookX * 0.25 + 0.18;
          targetBodyRotZ = -0.09;
          browLY = 0.024;
          browRY = 0.024;
          break;
        case 'curious':
          targetHeadRotZ = 0.22;
          targetHeadRotY = 0.2 + lookX * 0.2;
          browLY = 0.025;
          browRY = 0.01;
          browLZ = 0.12;
          break;
        case 'confused':
          targetHeadRotZ = -0.24;
          targetHeadRotY = Math.sin(this.time * 2.2) * 0.15;
          browLY = 0.03;
          browRY = -0.012;
          browLZ = 0.14;
          browRZ = 0.08;
          mouthScaleX = 0.8;
          mouthScaleY = 0.72;
          mouthRotZ = 0.1;
          break;
        case 'surprised': {
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          const pop = Math.sin(Math.min(1, u * 2.2) * Math.PI);
          targetBodyY = baseGroundY + pop * 0.16;
          targetScaleY = 1 + pop * 0.12;
          targetArmLZ = 0.9 * pop;
          targetArmRZ = -0.9 * pop;
          browLY = 0.038;
          browRY = 0.038;
          upperLidL = -Math.PI * 0.48;
          upperLidR = -Math.PI * 0.48;
          mouthScaleX = 0.74;
          mouthScaleY = 1.4;
          break;
        }
        case 'proud':
          targetBodyRotX = -0.08;
          targetScaleY = 1.04 + breathPhase * 0.015;
          targetHeadRotX = -0.14;
          targetArmLZ = -0.12;
          targetArmRZ = 0.12;
          browLY = 0.02;
          browRY = 0.02;
          lowerLidL = Math.PI * 0.34;
          lowerLidR = Math.PI * 0.34;
          mouthScaleX = 1.16;
          break;
        case 'mischievous':
          targetHeadRotZ = -0.14;
          targetHeadRotX = 0.1;
          targetBodyRotX = 0.08;
          browLY = 0.026;
          browRY = -0.014;
          browLZ = -0.1;
          browRZ = 0.14;
          upperLidL = -Math.PI * 0.3;
          upperLidR = -Math.PI * 0.3;
          eyeExtraX = 0.02 * Math.sin(this.time * 1.4);
          mouthRotZ = -0.14;
          mouthScaleX = 1.12;
          break;
        case 'concerned':
        case 'sad':
          targetHeadRotX = 0.12;
          targetHeadRotZ = Math.sin(this.time * 1.4) * 0.06;
          browLY = 0.012;
          browRY = 0.012;
          browLZ = -0.16;
          browRZ = 0.16;
          upperLidL = -Math.PI * 0.28;
          upperLidR = -Math.PI * 0.28;
          mouthScaleX = 0.84;
          mouthScaleY = -0.22;
          earDroop = 0.24;
          tailAmp = m.tailAmp * 0.25;
          break;
        case 'encouraging':
          targetHeadRotX = Math.sin(this.time * 5.2) * 0.12; // warm reassuring nod!
          targetArmRZ = -0.95 + Math.sin(this.time * 4.5) * 0.15;
          browLY = 0.022;
          browRY = 0.022;
          lowerLidL = Math.PI * 0.34;
          lowerLidR = Math.PI * 0.34;
          mouthScaleX = 1.22;
          break;
        case 'sleep': {
          upperLidL = 0.05;
          upperLidR = 0.05;
          lowerLidL = Math.PI * 0.44;
          lowerLidR = Math.PI * 0.44;
          browLY = -0.028;
          browRY = -0.028;
          targetBodyY = baseGroundY - 0.05;
          targetHeadRotX = 0.28 + Math.sin(this.time * 1.1) * 0.04;
          targetScaleY = 0.92 + Math.sin(this.time * 1.25) * 0.03;
          targetArmLZ = -0.22;
          targetArmRZ = 0.22;
          earDroop = 0.24;
          tailAmp = 0.04;
          this.zzzTimer -= safeDt;
          if (this.zzzTimer <= 0) {
            this.spawnSleepMote();
            this.zzzTimer = 1.35;
          }
          break;
        }
        case 'wakeup': {
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          if (u < 0.55) {
            // Big morning stretch + yawn!
            const k = Math.sin((u / 0.55) * Math.PI);
            targetScaleY = 1 + k * 0.14;
            targetArmLZ = 1.45 * k;
            targetArmRZ = -1.45 * k;
            targetHeadRotX = -0.2 * k;
            mouthScaleX = 0.65;
            mouthScaleY = 1.9 * k;
            upperLidL = -Math.PI * 0.18;
            upperLidR = -Math.PI * 0.18;
          } else {
            // Energetic wake-up shake-off!
            const k = (u - 0.55) / 0.45;
            const shake = Math.sin(k * Math.PI * 6) * (1 - k);
            targetHeadRotY = shake * 0.35;
            targetBodyRotZ = shake * 0.08;
            browLY = 0.035;
            browRY = 0.035;
          }
          break;
        }
        case 'pleading': {
          // Dedicated section 4.4 pleading pose: hopeful, never suffering
          targetHeadRotZ = 0.26 + Math.sin(this.time * 1.9) * 0.02;
          targetHeadRotX = 0.16;
          browLY = 0.028;
          browRY = 0.028;
          browLZ = -0.24;
          browRZ = 0.24;
          upperLidL = -Math.PI * 0.48;
          upperLidR = -Math.PI * 0.48;
          eyeExtraY = 0.026;
          targetArmLX = -0.58;
          targetArmRX = -0.58;
          targetArmLZ = -0.45;
          targetArmRZ = 0.45;
          targetScaleY = 0.94 + Math.sin(this.time * 2.0) * 0.015;
          mouthScaleX = 0.76;
          mouthScaleY = 0.6 + Math.sin(this.time * 24) * 0.05;
          earDroop = 0.34;
          tailAmp = m.tailAmp * 0.25;
          break;
        }
        case 'shy': {
          targetHeadRotZ = -0.16;
          targetHeadRotX = 0.15;
          eyeExtraX = -0.028;
          eyeExtraY = -0.022;
          browLY = 0.016;
          browRY = 0.016;
          browLZ = -0.12;
          browRZ = 0.12;
          targetArmLX = -0.35;
          targetArmRX = -0.35;
          targetScaleY = 0.95;
          earDroop = 0.18;
          mouthScaleX = 0.84;
          this.blushBoost = Math.max(this.blushBoost, 0.85);
          break;
        }
        case 'giggle': {
          // Belly tap reaction: happy little kick & giggle!
          const g = this.time * 18;
          targetBodyY = baseGroundY + Math.abs(Math.sin(g * 0.5)) * 0.09;
          targetScaleY = 0.94 + Math.sin(g) * 0.08;
          targetBodyRotZ = Math.sin(g * 0.6) * 0.1;
          targetFootLX = Math.sin(g) * 0.65;
          targetFootRX = -Math.sin(g) * 0.65;
          targetFootLY = 0.16 + Math.max(0, Math.sin(g)) * 0.08;
          targetFootRY = 0.16 + Math.max(0, -Math.sin(g)) * 0.08;
          targetArmLZ = 0.72 + Math.sin(g) * 0.2;
          targetArmRZ = -0.72 - Math.sin(g) * 0.2;
          lowerLidL = Math.PI * 0.22;
          lowerLidR = Math.PI * 0.22;
          mouthScaleX = 1.24;
          mouthScaleY = 1.2;
          this.blushBoost = Math.max(this.blushBoost, 0.9);
          break;
        }
        case 'dizzy': {
          // Rapid multi-tap comic dizzy spin & wobble
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          if (u < 0.55) {
            const p = u / 0.55;
            targetBodyRotY = orbitYaw + p * Math.PI * 4;
            targetBodyY = baseGroundY + Math.sin(p * Math.PI) * 0.18;
          } else {
            const w = (u - 0.55) / 0.45;
            targetHeadRotZ = Math.sin(w * Math.PI * 5) * 0.28 * (1 - w);
            targetBodyRotZ = Math.sin(w * Math.PI * 4) * 0.14 * (1 - w);
            eyeExtraX = Math.sin(w * Math.PI * 6) * 0.024 * (1 - w);
          }
          browLY = 0.03;
          browRY = -0.01;
          mouthScaleX = 0.78;
          mouthScaleY = 1.2;
          break;
        }
        case 'welcome_back': {
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          const hop = Math.abs(Math.sin(Math.min(1, u * 1.4) * Math.PI * 2));
          targetBodyY = baseGroundY + hop * 0.16;
          targetArmLZ = 1.3 + Math.sin(this.time * 12) * 0.25;
          targetArmRZ = -1.3 - Math.sin(this.time * 12) * 0.25;
          lowerLidL = Math.PI * 0.28;
          lowerLidR = Math.PI * 0.28;
          mouthScaleX = 1.25;
          mouthScaleY = 1.2;
          tailSpeed *= 3.4;
          tailAmp *= 1.8;
          this.blushBoost = Math.max(this.blushBoost, 0.9);
          break;
        }
        case 'milestone': {
          const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
          const lift = Math.sin(Math.min(1, u) * Math.PI);
          targetBodyY = baseGroundY + lift * 0.34;
          targetBodyRotY = orbitYaw + Math.sin(u * Math.PI * 2) * Math.PI * (u < 0.72 ? 1 : 0.08);
          targetArmLZ = 1.25 * lift;
          targetArmRZ = -1.25 * lift;
          blinkAmt = u < 0.55 ? 0.9 : 0;
          lowerLidL = Math.PI * 0.26;
          lowerLidR = Math.PI * 0.26;
          mouthScaleX = 1.28;
          mouthScaleY = 1.25;
          this.blushBoost = Math.max(this.blushBoost, 0.95);
          break;
        }
      }
    }

    // Physical drag-inertia sway
    const dragTilt = THREE.MathUtils.clamp(-dragVelocityX * 0.022, -0.38, 0.38);
    const smoothedDragTilt = this.bodyTiltSpring.update(dragTilt, 110, 10, safeDt);
    targetBodyRotZ += smoothedDragTilt;

    // Vertical velocity feed-forward for secondary spring lag
    const vy = (rig.bodyGroup.position.y - this.prevBodyY) / Math.max(0.001, safeDt);
    this.prevBodyY = rig.bodyGroup.position.y;
    const clampedVy = THREE.MathUtils.clamp(vy, -3.5, 3.5);

    // Subtle float for Legendary Stage 5 pets so they shimmer lightly above ground
    if (rig.halo && !reduceMotion && effectiveAction !== 'sleep') {
      targetBodyY += 0.045 + Math.sin(this.time * 1.9) * 0.022;
    }

    // Detect walk-to-stop transition for charming head overshoot & 2-wobble settle!
    if (this.wasWalking && !isWalkingFrame) {
      this.headOvershootX.vel += 2.6;
      if (rig.scarfTailA) this.scarfASpring.vel += 4.2; // scarf springs forward on stop!
    }
    this.wasWalking = isWalkingFrame;

    // Apply primary body, head & limb transforms smoothly (preserving permanent stageScale!)
    const sBase = rig.stageScale || 1.0;
    const prevSquashY = Math.max(0.65, rig.bodyGroup.scale.y / Math.max(0.01, sBase));
    const nextSquashY = THREE.MathUtils.damp(prevSquashY, targetScaleY, 16, safeDt);
    const derivedWidth = targetScaleX !== 1.0 ? targetScaleX : 1 / Math.sqrt(Math.max(0.65, nextSquashY));
    const prevSquashX = Math.max(0.65, rig.bodyGroup.scale.x / Math.max(0.01, sBase));
    const nextSquashX = THREE.MathUtils.damp(prevSquashX, derivedWidth, 16, safeDt);
    rig.bodyGroup.position.x = THREE.MathUtils.damp(rig.bodyGroup.position.x, targetBodyX, 12, safeDt);
    rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, targetBodyY, 16, safeDt);
    rig.bodyGroup.position.z = THREE.MathUtils.damp(rig.bodyGroup.position.z, targetBodyZ, 12, safeDt);
    rig.bodyGroup.scale.set(sBase * nextSquashX, sBase * nextSquashY, sBase * nextSquashX);

    rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetBodyRotY, 8.5, safeDt);
    rig.chestGroup.rotation.x = THREE.MathUtils.damp(rig.chestGroup.rotation.x, targetBodyRotX, 12, safeDt);
    rig.chestGroup.rotation.z = THREE.MathUtils.damp(rig.chestGroup.rotation.z, targetBodyRotZ, 12, safeDt);

    // 2-frame delayed head follow-through (arrives after body, up to 6° side tilt lag, overshoots on stop!)
    const headLagY = this.headLagYSpring.update(-clampedVy * 0.036, 130, 12, safeDt);
    const headLagZ = this.headLagZSpring.update(THREE.MathUtils.clamp(-targetBodyRotZ * 0.85, -0.105, 0.105), 115, 10, safeDt);
    const headStopOvershoot = this.headOvershootX.update(0, 140, 8.5, safeDt);
    rig.headGroup.position.y = rig.baseHeadY + headLagY;
    rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targetHeadRotX + headStopOvershoot, 9, safeDt);
    rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targetHeadRotY, 8.5, safeDt);
    rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, targetHeadRotZ + headLagZ, 9, safeDt);

    // Cheeks bounce 1 frame after the head!
    const cheekBounceY = this.cheekBounceSpring.update(headLagY * 0.85, 220, 16, safeDt);
    rig.cheekLeftMesh.position.y = -0.135 + cheekBounceY;
    rig.cheekRightMesh.position.y = -0.135 + cheekBounceY;

    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, targetArmLZ, 12, safeDt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetArmRZ, 12, safeDt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, targetArmLX, 12, safeDt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targetArmRX, 12, safeDt);

    // Hands drag 2 frames behind elbows for that soft wrist flick!
    const armVelL = (rig.leftArm.rotation.x - this.prevArmLX) / Math.max(0.004, safeDt);
    const armVelR = (rig.rightArm.rotation.x - this.prevArmRX) / Math.max(0.004, safeDt);
    this.prevArmLX = rig.leftArm.rotation.x;
    this.prevArmRX = rig.rightArm.rotation.x;
    rig.leftHand.rotation.x = this.handLSpring.update(THREE.MathUtils.clamp(-armVelL * 0.08, -0.45, 0.45), 140, 12, safeDt);
    rig.rightHand.rotation.x = this.handRSpring.update(THREE.MathUtils.clamp(-armVelR * 0.08, -0.45, 0.45), 140, 12, safeDt);

    // Grounded zero-slide feet with contact flatten/widen & toe pitch
    rig.leftFoot.rotation.x = THREE.MathUtils.damp(rig.leftFoot.rotation.x, targetFootLX, 16, safeDt);
    rig.rightFoot.rotation.x = THREE.MathUtils.damp(rig.rightFoot.rotation.x, targetFootRX, 16, safeDt);
    rig.leftFoot.position.x = THREE.MathUtils.damp(rig.leftFoot.position.x, targetFootLXPos, 14, safeDt);
    rig.rightFoot.position.x = THREE.MathUtils.damp(rig.rightFoot.position.x, targetFootRXPos, 14, safeDt);
    rig.leftFoot.position.y = THREE.MathUtils.damp(rig.leftFoot.position.y, targetFootLY, 18, safeDt);
    rig.rightFoot.position.y = THREE.MathUtils.damp(rig.rightFoot.position.y, targetFootRY, 18, safeDt);
    rig.leftFoot.position.z = THREE.MathUtils.damp(rig.leftFoot.position.z, targetFootLZ, 20, safeDt);
    rig.rightFoot.position.z = THREE.MathUtils.damp(rig.rightFoot.position.z, targetFootRZ, 20, safeDt);
    const fBaseL = rig.stage === 1 ? 0.74 : rig.stage === 2 ? 0.86 : rig.stage === 3 ? 0.95 : rig.stage === 4 ? 1.0 : 1.05;
    rig.leftFoot.scale.set(
      THREE.MathUtils.damp(rig.leftFoot.scale.x, fBaseL * targetFootLScale[0], 20, safeDt),
      THREE.MathUtils.damp(rig.leftFoot.scale.y, fBaseL * targetFootLScale[1], 20, safeDt),
      THREE.MathUtils.damp(rig.leftFoot.scale.z, fBaseL * targetFootLScale[2], 20, safeDt)
    );
    rig.rightFoot.scale.set(
      THREE.MathUtils.damp(rig.rightFoot.scale.x, fBaseL * targetFootRScale[0], 20, safeDt),
      THREE.MathUtils.damp(rig.rightFoot.scale.y, fBaseL * targetFootRScale[1], 20, safeDt),
      THREE.MathUtils.damp(rig.rightFoot.scale.z, fBaseL * targetFootRScale[2], 20, safeDt)
    );

    // === Facial Acting: Eyes lead every decision! + Highlights jiggle on landing ===
    const blinkLidAngle = 0.045;
    const eyeMoveX = THREE.MathUtils.clamp((lookX * 0.3 + this.saccadeX) * 0.042 + eyeExtraX, -0.052, 0.052);
    const eyeMoveY = THREE.MathUtils.clamp((-lookY * 0.25 + this.saccadeY) * 0.036 + eyeExtraY, -0.042, 0.042);

    rig.eyeLeft.upperLid.rotation.x = THREE.MathUtils.damp(
      rig.eyeLeft.upperLid.rotation.x,
      THREE.MathUtils.lerp(upperLidL, blinkLidAngle, blinkAmt),
      28,
      safeDt
    );
    rig.eyeRight.upperLid.rotation.x = THREE.MathUtils.damp(
      rig.eyeRight.upperLid.rotation.x,
      THREE.MathUtils.lerp(upperLidR, blinkLidAngle, blinkAmt),
      28,
      safeDt
    );
    rig.eyeLeft.lowerLid.rotation.x = THREE.MathUtils.damp(
      rig.eyeLeft.lowerLid.rotation.x,
      THREE.MathUtils.lerp(lowerLidL, Math.PI * 0.48, blinkAmt * 0.35),
      22,
      safeDt
    );
    rig.eyeRight.lowerLid.rotation.x = THREE.MathUtils.damp(
      rig.eyeRight.lowerLid.rotation.x,
      THREE.MathUtils.lerp(lowerLidR, Math.PI * 0.48, blinkAmt * 0.35),
      22,
      safeDt
    );

    const gazeYaw = THREE.MathUtils.clamp((lookX * 0.28 + this.saccadeX * 0.55) * 0.32 + eyeExtraX * 2.5, -0.16, 0.16);
    const gazePitch = THREE.MathUtils.clamp((lookY * 0.24 - this.saccadeY * 0.45) * 0.26 - eyeExtraY * 2.2, -0.13, 0.13);

    rig.eyeLeft.pupilGroup.rotation.y = THREE.MathUtils.damp(rig.eyeLeft.pupilGroup.rotation.y, gazeYaw + eyeCross, m.saccadeSpeed * 1.15, safeDt);
    rig.eyeRight.pupilGroup.rotation.y = THREE.MathUtils.damp(rig.eyeRight.pupilGroup.rotation.y, gazeYaw - eyeCross, m.saccadeSpeed * 1.15, safeDt);
    rig.eyeLeft.pupilGroup.rotation.x = THREE.MathUtils.damp(rig.eyeLeft.pupilGroup.rotation.x, gazePitch, m.saccadeSpeed * 1.15, safeDt);
    rig.eyeRight.pupilGroup.rotation.x = THREE.MathUtils.damp(rig.eyeRight.pupilGroup.rotation.x, gazePitch, m.saccadeSpeed * 1.15, safeDt);

    // Subtle iris/catchlight jiggle on landing & wide pupils for curious creep / discovery
    const landingJiggle = 1 + Math.min(0.08, Math.abs(clampedVy) * 0.025);
    const pupilGrow = activeWalkStyle === 'creep' || effectiveAction === 'discovery' || effectiveAction === 'at_risk' ? 1.1 : 1.0;
    const pScale = landingJiggle * pupilGrow;
    rig.eyeLeft.pupilMesh.scale.setScalar(THREE.MathUtils.damp(rig.eyeLeft.pupilMesh.scale.x, pScale, 14, safeDt));
    rig.eyeRight.pupilMesh.scale.setScalar(THREE.MathUtils.damp(rig.eyeRight.pupilMesh.scale.x, pScale, 14, safeDt));

    const browBaseY = rig.spec.eyeStyle.yOffset + rig.spec.eyeStyle.radius * 1.11 + 0.042;
    rig.leftBrow.position.y = THREE.MathUtils.damp(rig.leftBrow.position.y, browBaseY + browLY, 12, safeDt);
    rig.rightBrow.position.y = THREE.MathUtils.damp(rig.rightBrow.position.y, browBaseY + browRY, 12, safeDt);
    rig.leftBrow.rotation.z = THREE.MathUtils.damp(rig.leftBrow.rotation.z, browLZ, 10, safeDt);
    rig.rightBrow.rotation.z = THREE.MathUtils.damp(rig.rightBrow.rotation.z, browRZ, 10, safeDt);

    if (rig.mouthArc) {
      rig.mouthArc.scale.x = THREE.MathUtils.damp(rig.mouthArc.scale.x, mouthScaleX, 12, safeDt);
      rig.mouthArc.scale.y = THREE.MathUtils.damp(rig.mouthArc.scale.y, mouthScaleY, 12, safeDt);
      rig.mouthArc.rotation.z = THREE.MathUtils.damp(rig.mouthArc.rotation.z, mouthRotZ, 12, safeDt);
    }

    const targetBlush = Math.min(0.76, 0.44 + this.blushBoost * 0.24 + (effectiveAction === 'celebrate' ? 0.16 : 0) + walkingHum * 0.05);
    rig.cheekLeftMat.opacity = THREE.MathUtils.damp(rig.cheekLeftMat.opacity, targetBlush, 8, safeDt);
    rig.cheekRightMat.opacity = rig.cheekLeftMat.opacity;

    // === Secondary Overlapping Physics (Ears flop down on rise / lift on drop, figure-8 tail, scarf drag) ===
    const earFlickL = this.beatType === 'earFlickL' ? Math.sin(this.beatElapsed * 16) * 0.28 : 0;
    const earFlickR = this.beatType === 'earFlickR' ? Math.sin(this.beatElapsed * 16) * 0.28 : 0;
    const earLagTarget = reduceMotion ? 0 : clampedVy * -0.18 + smoothedDragTilt * 0.45 + earDroop + walkLeanStream * 0.42;
    const earLVal = this.earLSpring.update(earLagTarget + earFlickL, m.earStiffness, m.earDamping, safeDt);
    const earRVal = this.earRSpring.update(earLagTarget + earFlickR, m.earStiffness, m.earDamping, safeDt);

    if (rig.leftEar) {
      rig.leftEar.rotation.x = earLVal * 0.78 + (reduceMotion ? 0 : Math.sin(this.time * 1.9) * 0.035);
      if (rig.spec.earStyle === 'elephant') {
        rig.leftEar.rotation.y = Math.sin(this.time * 1.7) * 0.14 + earLVal * 0.35;
      }
    }
    if (rig.rightEar) {
      rig.rightEar.rotation.x = earRVal * 0.78 - (reduceMotion ? 0 : Math.sin(this.time * 1.9 + 0.6) * 0.035);
      if (rig.spec.earStyle === 'elephant') {
        rig.rightEar.rotation.y = -Math.sin(this.time * 1.7) * 0.14 - earRVal * 0.35;
      }
    }
    if (rig.leftEarTip) {
      const tipL = this.earTipLSpring.update(earLVal * 1.55, m.earStiffness * 0.55, m.earDamping * 0.72, safeDt);
      rig.leftEarTip.rotation.x = tipL;
      rig.leftEarTip.rotation.z = rig.spec.earStyle === 'floppy' ? 0.35 + tipL * 0.38 : 0;
    }
    if (rig.rightEarTip) {
      const tipR = this.earTipRSpring.update(earRVal * 1.55, m.earStiffness * 0.55, m.earDamping * 0.72, safeDt);
      rig.rightEarTip.rotation.x = tipR;
      rig.rightEarTip.rotation.z = rig.spec.earStyle === 'floppy' ? -0.35 - tipR * 0.38 : 0;
    }

    if (rig.tailBase && !reduceMotion) {
      const baseWag = customTailOverride ? tailTargetYaw : Math.sin(this.time * tailSpeed) * tailAmp;
      const basePitch = customTailOverride ? tailTargetPitch : Math.sin(this.time * tailSpeed * 2) * tailAmp * 0.32 - clampedVy * 0.09 + walkLeanStream * 0.3;
      rig.tailBase.rotation.y = THREE.MathUtils.damp(rig.tailBase.rotation.y, baseWag, 14, safeDt);
      rig.tailBase.rotation.x = THREE.MathUtils.damp(rig.tailBase.rotation.x, basePitch, 10, safeDt);
      if (rig.tailTip) {
        const delayedTarget = customTailOverride
          ? tailTargetYaw * 1.35
          : Math.sin(this.time * tailSpeed - 0.85) * tailAmp * 1.25;
        rig.tailTip.rotation.y = this.tailTipSpring.update(delayedTarget, 110, 8.0, safeDt) * 0.68;
      }
    }

    if (rig.scarfTailA) {
      const sA = this.scarfASpring.update(
        smoothedDragTilt * 1.15 - clampedVy * 0.14 - walkLeanStream * 0.75 + Math.sin(this.time * 2.1) * 0.06,
        90,
        7.0,
        safeDt
      );
      rig.scarfTailA.rotation.z = sA;
      rig.scarfTailA.rotation.x = Math.abs(clampedVy) * 0.12 + 0.06 + walkLeanStream * 0.4;
      if (rig.scarfTailB) {
        rig.scarfTailB.rotation.z = this.scarfBSpring.update(sA * 1.35 + Math.sin(this.time * 2.1 - 0.7) * 0.08, 66, 5.8, safeDt);
      }
    }

    if (rig.trunkA && rig.trunkB && rig.trunkC && !reduceMotion) {
      const swing = Math.sin(this.time * 1.65) * 0.14 + (effectiveAction === 'celebrate' ? -0.45 : 0);
      rig.trunkA.rotation.x = THREE.MathUtils.damp(rig.trunkA.rotation.x, swing, 8, safeDt);
      rig.trunkB.rotation.x = THREE.MathUtils.damp(rig.trunkB.rotation.x, swing * 1.25, 7, safeDt);
      rig.trunkC.rotation.x = Math.sin(this.time * 2.4) * 0.18;
    }

    if (rig.leftWing && rig.rightWing && !reduceMotion) {
      const flapSpeed = effectiveAction === 'celebrate' || effectiveAction === 'jump' || effectiveAction === 'run' ? 14 : 2.3;
      const flapAmp = effectiveAction === 'celebrate' || effectiveAction === 'jump' || effectiveAction === 'run' ? 0.36 : 0.09;
      const flap = Math.sin(this.time * flapSpeed) * flapAmp;
      rig.leftWing.rotation.y = 0.42 + flap;
      rig.rightWing.rotation.y = -0.42 - flap;
    }

    if (rig.yuzuLeaf && !reduceMotion) {
      const leaf = this.yuzuLeafSpring.update(clampedVy * -0.15 + Math.sin(this.time * 1.6) * 0.08, 85, 6.0, safeDt);
      rig.yuzuLeaf.rotation.z = 0.42 + leaf;
    }

    if (rig.halo && !reduceMotion) {
      rig.halo.position.y = 0.88 + Math.sin(this.time * 2.5) * 0.045;
      rig.halo.rotation.y = this.time * 0.55;
    }

    if (rig.auraRing && !reduceMotion) {
      rig.auraRing.rotation.y = this.time * 0.42;
      const pulse = 1 + Math.sin(this.time * 1.8) * 0.04;
      rig.auraRing.scale.set(pulse, 1, pulse);
    }

    // Update 3D sparkle burst & gentle floating sleep motes
    for (const sp of rig.sparkles) {
      if (sp.life <= 0) continue;
      sp.life -= safeDt;
      if (sp.life <= 0) {
        sp.sprite.visible = false;
        continue;
      }
      const isSleepMote = effectiveAction === 'sleep';
      if (!isSleepMote) sp.vel.y -= 2.6 * safeDt;
      sp.sprite.position.addScaledVector(sp.vel, safeDt);
      const t = sp.life / sp.maxLife;
      const s = (isSleepMote ? 0.14 : sp.baseScale) * Math.sin(t * Math.PI);
      sp.sprite.scale.set(s, s, 1);
      (sp.sprite.material as THREE.SpriteMaterial).opacity = t;
    }
  }
}
