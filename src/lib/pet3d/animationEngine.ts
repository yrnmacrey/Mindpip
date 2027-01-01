import * as THREE from 'three';
import type { PetMood } from '../streakPet';
import type { ArticulatedPetRig } from './characterRig';
import { playPetSound } from './petSound';

export type ActingAction =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'sit'
  | 'dance'
  | 'play'
  | 'wave'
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

  // Second-order damped springs for overlapping action & follow-through
  private earLSpring = createSpring(0);
  private earRSpring = createSpring(0);
  private earTipLSpring = createSpring(0);
  private earTipRSpring = createSpring(0);
  private scarfASpring = createSpring(0);
  private scarfBSpring = createSpring(0);
  private tailTipSpring = createSpring(0);
  private bodyTiltSpring = createSpring(0);
  private yuzuLeafSpring = createSpring(0);
  private prevBodyY = 0;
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
    const loopingStates: ActingAction[] = ['walk', 'run', 'sit', 'dance', 'play', 'sleep'];
    if (loopingStates.includes(action)) {
      this.actionDuration = 0;
    } else {
      this.actionDuration =
        action === 'celebrate'
          ? 2.4
          : action === 'wakeup'
            ? 1.8
            : action === 'spin' || action === 'dizzy'
              ? action === 'dizzy' ? 1.65 : 1.1
              : action === 'jump'
                ? 0.96
                : action === 'wave' || action === 'welcome_back'
                  ? 1.95
                  : action === 'boop' || action === 'giggle'
                    ? action === 'giggle' ? 1.25 : 0.78
                    : action === 'milestone'
                      ? 2.8
                      : action === 'surprised'
                        ? 1.25
                        : action === 'confused' || action === 'curious' || action === 'mischievous' || action === 'shy'
                          ? 2.2
                          : action === 'pleading' || action === 'proud' || action === 'concerned' || action === 'sad' || action === 'encouraging'
                            ? 2.8
                            : 1.4;
    }

    // Gentle opt-in procedural sound cues
    if (action === 'celebrate' || action === 'dance' || action === 'milestone') playPetSound('celebrate');
    else if (action === 'boop' || action === 'giggle') playPetSound('boop');
    else if (action === 'jump' || action === 'spin' || action === 'dizzy') playPetSound('jump');
    else if (action === 'wave' || action === 'encouraging' || action === 'welcome_back') playPetSound('wave');
    else if (action === 'play') playPetSound('play');
    else if (action === 'sleep' || action === 'wakeup') playPetSound('yawn');
    else if (action === 'concerned' || action === 'sad' || action === 'pleading') playPetSound('gentle');

    if (action === 'celebrate' || action === 'boop' || action === 'giggle' || action === 'jump' || action === 'proud' || action === 'shy' || action === 'welcome_back' || action === 'milestone') {
      this.blushBoost = 1.0;
    }
    if (action === 'celebrate' || action === 'proud' || action === 'milestone') {
      this.spawnSparkles(action === 'milestone' ? 10 : action === 'celebrate' ? 10 : 6, 0xffdf7e);
    } else if (action === 'boop' || action === 'giggle') {
      this.spawnSparkles(5, 0x7ff0b5);
    } else if (action === 'surprised') {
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

    const loopingActive = ['walk', 'run', 'sit', 'dance', 'play', 'sleep'].includes(this.activeAction);
    const effectiveAction: ActingAction =
      this.actionDuration > 0 || loopingActive ? this.activeAction : pose === 'idle' ? 'idle' : pose;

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

    // Blinking rhythm (supports slow sleepy blink & rapid startled blink)
    let blinkAmt = 0;
    if (!reduceMotion && effectiveAction !== 'sleep') {
      this.blinkTimer -= safeDt;
      if (this.blinkTimer <= 0 && this.blinkPhase === 0) {
        this.blinkPhase = 0.001;
        this.blinkSpeed = mood === 'sleepy' ? 2.6 : 6.4;
        this.doubleBlinkQueued = Math.random() < 0.22;
      }
      if (this.blinkPhase > 0) {
        this.blinkPhase += safeDt * this.blinkSpeed;
        if (this.blinkPhase >= 1) {
          this.blinkPhase = 0;
          if (this.doubleBlinkQueued) {
            this.doubleBlinkQueued = false;
            this.blinkTimer = 0.13;
          } else {
            this.blinkTimer =
              m.blinkIntervalMin + Math.random() * (m.blinkIntervalMax - m.blinkIntervalMin);
          }
        } else {
          blinkAmt =
            this.blinkPhase < 0.34
              ? this.blinkPhase / 0.34
              : Math.pow(1 - (this.blinkPhase - 0.34) / 0.66, 1.35);
        }
      }
    }

    // === Full-Body & Facial Acting Targets ===
    let targetBodyY = baseGroundY;
    let targetBodyX = 0;
    let targetBodyZ = 0;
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
      switch (effectiveAction) {
        case 'walk': {
          const w = this.time * 6.2;
          targetBodyRotZ = Math.sin(w) * 0.09; // charming plush waddle
          targetBodyY = baseGroundY + Math.abs(Math.sin(w)) * 0.065;
          targetBodyRotX = 0.06;
          targetArmLX = Math.sin(w) * 0.55;
          targetArmRX = -Math.sin(w) * 0.55;
          targetFootLX = -Math.sin(w) * 0.45;
          targetFootRX = Math.sin(w) * 0.45;
          targetFootLY = 0.12 + Math.max(0, Math.sin(w)) * 0.08;
          targetFootRY = 0.12 + Math.max(0, -Math.sin(w)) * 0.08;
          targetHeadRotZ = -Math.sin(w) * 0.06;
          tailSpeed = m.tailFreq * 1.9;
          break;
        }
        case 'run': {
          const r = this.time * 12.2;
          targetBodyRotX = 0.24; // eager forward lean!
          targetBodyRotZ = Math.sin(r) * 0.11;
          targetBodyY = baseGroundY + Math.abs(Math.sin(r)) * 0.14;
          targetScaleY = 1 + Math.sin(r * 2) * 0.065;
          targetArmLX = Math.sin(r) * 0.95;
          targetArmRX = -Math.sin(r) * 0.95;
          targetFootLX = -Math.sin(r) * 0.72;
          targetFootRX = Math.sin(r) * 0.72;
          targetFootLY = 0.12 + Math.max(0, Math.sin(r)) * 0.12;
          targetFootRY = 0.12 + Math.max(0, -Math.sin(r)) * 0.12;
          targetHeadRotX = -0.18;
          browLY = 0.024;
          browRY = 0.024;
          tailSpeed = m.tailFreq * 3.2;
          tailAmp = m.tailAmp * 1.5;
          break;
        }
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
          targetArmRZ = -1.55 + Math.sin(this.time * 11.5) * 0.42;
          targetArmRX = -0.35;
          targetHeadRotZ = -0.14 + Math.sin(this.time * 3.8) * 0.05;
          targetBodyRotZ = 0.06;
          browLY = 0.02;
          browRY = 0.02;
          lowerLidL = Math.PI * 0.36;
          lowerLidR = Math.PI * 0.36;
          mouthScaleX = 1.14;
          tailSpeed = m.tailFreq * 2.4;
          tailAmp = m.tailAmp * 1.4;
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

    // Apply primary body, head & limb transforms smoothly (preserving permanent stageScale!)
    const sBase = rig.stageScale || 1.0;
    const prevSquashY = Math.max(0.65, rig.bodyGroup.scale.y / Math.max(0.01, sBase));
    const nextSquashY = THREE.MathUtils.damp(prevSquashY, targetScaleY, 16, safeDt);
    const invRoot = 1 / Math.sqrt(Math.max(0.65, nextSquashY));
    rig.bodyGroup.position.x = THREE.MathUtils.damp(rig.bodyGroup.position.x, targetBodyX, 10, safeDt);
    rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, targetBodyY, 14, safeDt);
    rig.bodyGroup.position.z = THREE.MathUtils.damp(rig.bodyGroup.position.z, targetBodyZ, 10, safeDt);
    rig.bodyGroup.scale.set(sBase * invRoot, sBase * nextSquashY, sBase * invRoot);

    rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetBodyRotY, 8, safeDt);
    rig.chestGroup.rotation.x = THREE.MathUtils.damp(rig.chestGroup.rotation.x, targetBodyRotX, 11, safeDt);
    rig.chestGroup.rotation.z = THREE.MathUtils.damp(rig.chestGroup.rotation.z, targetBodyRotZ, 11, safeDt);

    rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targetHeadRotX, 9, safeDt);
    rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targetHeadRotY, 8, safeDt);
    rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, targetHeadRotZ, 8, safeDt);

    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, targetArmLZ, 12, safeDt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetArmRZ, 12, safeDt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, targetArmLX, 12, safeDt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targetArmRX, 12, safeDt);

    rig.leftFoot.rotation.x = THREE.MathUtils.damp(rig.leftFoot.rotation.x, targetFootLX, 12, safeDt);
    rig.rightFoot.rotation.x = THREE.MathUtils.damp(rig.rightFoot.rotation.x, targetFootRX, 12, safeDt);
    rig.leftFoot.position.y = THREE.MathUtils.damp(rig.leftFoot.position.y, targetFootLY, 14, safeDt);
    rig.rightFoot.position.y = THREE.MathUtils.damp(rig.rightFoot.position.y, targetFootRY, 14, safeDt);

    // === Facial Acting: Asymmetric Eyelids + Eye Tracking + Asymmetric Brows + Morphing Mouth ===
    const blinkLidAngle = 0.045;
    const eyeMoveX = THREE.MathUtils.clamp((lookX * 0.3 + this.saccadeX) * 0.042 + eyeExtraX, -0.052, 0.052);
    const eyeMoveY = THREE.MathUtils.clamp((-lookY * 0.25 + this.saccadeY) * 0.036 + eyeExtraY, -0.042, 0.042);

    rig.eyeLeft.upperLid.rotation.x = THREE.MathUtils.damp(
      rig.eyeLeft.upperLid.rotation.x,
      THREE.MathUtils.lerp(upperLidL, blinkLidAngle, blinkAmt),
      26,
      safeDt
    );
    rig.eyeRight.upperLid.rotation.x = THREE.MathUtils.damp(
      rig.eyeRight.upperLid.rotation.x,
      THREE.MathUtils.lerp(upperLidR, blinkLidAngle, blinkAmt),
      26,
      safeDt
    );
    rig.eyeLeft.lowerLid.rotation.x = THREE.MathUtils.damp(
      rig.eyeLeft.lowerLid.rotation.x,
      THREE.MathUtils.lerp(lowerLidL, Math.PI * 0.48, blinkAmt * 0.35),
      20,
      safeDt
    );
    rig.eyeRight.lowerLid.rotation.x = THREE.MathUtils.damp(
      rig.eyeRight.lowerLid.rotation.x,
      THREE.MathUtils.lerp(lowerLidR, Math.PI * 0.48, blinkAmt * 0.35),
      20,
      safeDt
    );

    // Smooth natural eyeball socket rotation (zero sliding flat sticker, zero cross-eyes!)
    const gazeYaw = THREE.MathUtils.clamp((lookX * 0.28 + this.saccadeX * 0.55) * 0.32 + eyeExtraX * 2.5, -0.16, 0.16);
    const gazePitch = THREE.MathUtils.clamp((lookY * 0.24 - this.saccadeY * 0.45) * 0.26 - eyeExtraY * 2.2, -0.13, 0.13);

    rig.eyeLeft.pupilGroup.rotation.y = THREE.MathUtils.damp(rig.eyeLeft.pupilGroup.rotation.y, gazeYaw, m.saccadeSpeed, safeDt);
    rig.eyeRight.pupilGroup.rotation.y = THREE.MathUtils.damp(rig.eyeRight.pupilGroup.rotation.y, gazeYaw, m.saccadeSpeed, safeDt);
    rig.eyeLeft.pupilGroup.rotation.x = THREE.MathUtils.damp(rig.eyeLeft.pupilGroup.rotation.x, gazePitch, m.saccadeSpeed, safeDt);
    rig.eyeRight.pupilGroup.rotation.x = THREE.MathUtils.damp(rig.eyeRight.pupilGroup.rotation.x, gazePitch, m.saccadeSpeed, safeDt);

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

    const targetBlush = Math.min(0.76, 0.44 + this.blushBoost * 0.24 + (effectiveAction === 'celebrate' ? 0.16 : 0));
    rig.cheekLeftMat.opacity = THREE.MathUtils.damp(rig.cheekLeftMat.opacity, targetBlush, 8, safeDt);
    rig.cheekRightMat.opacity = rig.cheekLeftMat.opacity;

    // === Secondary Overlapping Physics (Ears, Scarf, Tail, Trunk, Wings, Yuzu Leaf) ===
    const earFlickL = this.beatType === 'earFlickL' ? Math.sin(this.beatElapsed * 16) * 0.28 : 0;
    const earFlickR = this.beatType === 'earFlickR' ? Math.sin(this.beatElapsed * 16) * 0.28 : 0;
    const earLagTarget = reduceMotion ? 0 : clampedVy * -0.14 + smoothedDragTilt * 0.45 + earDroop;
    const earLVal = this.earLSpring.update(earLagTarget + earFlickL, m.earStiffness, m.earDamping, safeDt);
    const earRVal = this.earRSpring.update(earLagTarget + earFlickR, m.earStiffness, m.earDamping, safeDt);

    if (rig.leftEar) {
      rig.leftEar.rotation.x = earLVal * 0.75 + (reduceMotion ? 0 : Math.sin(this.time * 1.9) * 0.035);
      if (rig.spec.earStyle === 'elephant') {
        rig.leftEar.rotation.y = Math.sin(this.time * 1.7) * 0.14 + earLVal * 0.35;
      }
    }
    if (rig.rightEar) {
      rig.rightEar.rotation.x = earRVal * 0.75 - (reduceMotion ? 0 : Math.sin(this.time * 1.9 + 0.6) * 0.035);
      if (rig.spec.earStyle === 'elephant') {
        rig.rightEar.rotation.y = -Math.sin(this.time * 1.7) * 0.14 - earRVal * 0.35;
      }
    }
    if (rig.leftEarTip) {
      const tipL = this.earTipLSpring.update(earLVal * 1.45, m.earStiffness * 0.6, m.earDamping * 0.75, safeDt);
      rig.leftEarTip.rotation.x = tipL;
      rig.leftEarTip.rotation.z = rig.spec.earStyle === 'floppy' ? 0.35 + tipL * 0.35 : 0;
    }
    if (rig.rightEarTip) {
      const tipR = this.earTipRSpring.update(earRVal * 1.45, m.earStiffness * 0.6, m.earDamping * 0.75, safeDt);
      rig.rightEarTip.rotation.x = tipR;
      rig.rightEarTip.rotation.z = rig.spec.earStyle === 'floppy' ? -0.35 - tipR * 0.35 : 0;
    }

    if (rig.tailBase && !reduceMotion) {
      const baseWag = Math.sin(this.time * tailSpeed) * tailAmp;
      rig.tailBase.rotation.y = THREE.MathUtils.damp(rig.tailBase.rotation.y, baseWag, 14, safeDt);
      rig.tailBase.rotation.x = THREE.MathUtils.damp(rig.tailBase.rotation.x, -clampedVy * 0.09, 10, safeDt);
      if (rig.tailTip) {
        const delayedTarget = Math.sin(this.time * tailSpeed - 0.85) * tailAmp * 1.25;
        rig.tailTip.rotation.y = this.tailTipSpring.update(delayedTarget, 120, 8.5, safeDt) * 0.65;
      }
    }

    if (rig.scarfTailA) {
      const sA = this.scarfASpring.update(
        smoothedDragTilt * 1.15 - clampedVy * 0.14 + Math.sin(this.time * 2.1) * 0.06,
        95,
        7.5,
        safeDt
      );
      rig.scarfTailA.rotation.z = sA;
      rig.scarfTailA.rotation.x = Math.abs(clampedVy) * 0.12 + 0.06;
      if (rig.scarfTailB) {
        rig.scarfTailB.rotation.z = this.scarfBSpring.update(sA * 1.35 + Math.sin(this.time * 2.1 - 0.7) * 0.08, 70, 6.2, safeDt);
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
