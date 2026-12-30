import * as THREE from 'three';
import type { PetMood } from '../streakPet';
import type { ArticulatedPetRig } from './characterRig';

export type ActingAction = 'idle' | 'jump' | 'celebrate' | 'wave' | 'spin' | 'boop' | 'sleep' | 'peek' | 'curious';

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

// Reusable scratch state — zero heap allocations inside frame tick
export class PetAnimationEngine {
  private rig: ArticulatedPetRig;
  private time = Math.random() * 20;
  private activeAction: ActingAction = 'idle';
  private actionTimer = 0;
  private actionDuration = 0;

  // Natural eye life (Pixar saccade + blink rhythm)
  private blinkTimer = 1.6 + Math.random() * 2.5;
  private blinkPhase = 0;
  private doubleBlinkQueued = false;
  private saccadeTimer = 1.8 + Math.random() * 2.4;
  private saccadeX = 0;
  private saccadeY = 0;

  // Living idle acting beat director (curious tilts, ear flicks, look-arounds)
  private beatTimer = 3.2 + Math.random() * 3.5;
  private beatType: 'none' | 'tilt' | 'earFlickL' | 'earFlickR' | 'sniff' | 'happyBounce' = 'none';
  private beatElapsed = 0;

  // Second-order damped springs for overlapping action & follow-through!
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
  private lastActionSeq = -1;

  constructor(rig: ArticulatedPetRig) {
    this.rig = rig;
    this.prevBodyY = rig.bodyGroup.position.y;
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
    this.actionDuration =
      action === 'celebrate'
        ? 2.2
        : action === 'spin'
          ? 1.05
          : action === 'jump'
            ? 0.92
            : action === 'wave'
              ? 1.7
              : action === 'boop'
                ? 0.72
                : action === 'curious'
                  ? 1.6
                  : action === 'peek'
                    ? 1.2
                    : 0; // sleep holds until changed

    if (action === 'celebrate' || action === 'boop' || action === 'jump') {
      this.blushBoost = 1.0;
      if (action === 'celebrate' || action === 'boop') {
        this.spawnSparkles(action === 'celebrate' ? 10 : 5);
      }
    }
  }

  public spawnSparkles(count = 8) {
    let spawned = 0;
    for (const sp of this.rig.sparkles) {
      if (spawned >= count) break;
      const angle = (spawned / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const speed = 1.15 + Math.random() * 0.95;
      sp.sprite.position.set(
        (Math.random() - 0.5) * 0.35,
        1.15 + (Math.random() - 0.5) * 0.3,
        0.35
      );
      sp.vel.set(Math.cos(angle) * speed, 1.35 + Math.random() * 0.85, (Math.random() - 0.3) * 0.8);
      sp.maxLife = 0.65 + Math.random() * 0.42;
      sp.life = sp.maxLife;
      sp.sprite.visible = true;
      (sp.sprite.material as THREE.SpriteMaterial).opacity = 1;
      spawned++;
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

    // Determine effective acting state (triggered one-shot beats override passive pose until done)
    if (this.actionDuration > 0) {
      this.actionTimer += safeDt;
      if (this.actionTimer >= this.actionDuration) {
        this.actionDuration = 0;
        this.actionTimer = 0;
        this.activeAction = 'idle';
      }
    }
    const effectiveAction: ActingAction =
      this.actionDuration > 0 ? this.activeAction : pose === 'idle' ? 'idle' : pose;

    // Gentle decay of cheek blush burst
    this.blushBoost = Math.max(0, this.blushBoost - safeDt * 0.7);

    // Living idle acting beats (when resting)
    if (!reduceMotion && effectiveAction === 'idle' && mood !== 'sleepy') {
      this.beatTimer -= safeDt;
      if (this.beatTimer <= 0 && this.beatType === 'none') {
        const roll = Math.random();
        this.beatType =
          roll < 0.34
            ? 'tilt'
            : roll < 0.56
              ? 'earFlickL'
              : roll < 0.76
                ? 'earFlickR'
                : roll < 0.9
                  ? 'sniff'
                  : 'happyBounce';
        this.beatElapsed = 0;
        this.beatTimer = 3.5 + Math.random() * 4.5;
      }
      if (this.beatType !== 'none') {
        this.beatElapsed += safeDt;
        if (this.beatElapsed > 1.45) {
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
        this.saccadeX = (Math.random() - 0.5) * 0.35;
        this.saccadeY = (Math.random() - 0.5) * 0.22;
        this.saccadeTimer = 1.9 + Math.random() * 2.8;
      }
    } else {
      this.saccadeX = 0;
      this.saccadeY = 0;
    }

    // Blink rhythm (fast close, gentle open + occasional realistic double blink)
    let blinkAmt = 0;
    if (!reduceMotion) {
      this.blinkTimer -= safeDt;
      if (this.blinkTimer <= 0 && this.blinkPhase === 0) {
        this.blinkPhase = 0.001;
        this.doubleBlinkQueued = Math.random() < 0.22;
      }
      if (this.blinkPhase > 0) {
        this.blinkPhase += safeDt * 6.4;
        if (this.blinkPhase >= 1) {
          this.blinkPhase = 0;
          if (this.doubleBlinkQueued) {
            this.doubleBlinkQueued = false;
            this.blinkTimer = 0.14;
          } else {
            this.blinkTimer =
              m.blinkIntervalMin + Math.random() * (m.blinkIntervalMax - m.blinkIntervalMin);
          }
        } else {
          // Asymmetric ease: snaps shut quickly, eases open softly
          blinkAmt =
            this.blinkPhase < 0.36
              ? this.blinkPhase / 0.36
              : Math.pow(1 - (this.blinkPhase - 0.36) / 0.64, 1.35);
        }
      }
    }

    // Primary acting targets (Disney 12 Principles!)
    let targetBodyY = baseGroundY;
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
    let upperLidOpen = -Math.PI * 0.48; // wide warm resting eye
    let lowerLidLift = Math.PI * 0.52; // tucked below
    let browLiftY = 0;
    let browTiltZ = 0;
    let pupilScale = 1.0;
    let smileScaleX = 1.0;
    let smileScaleY = 1.0;
    let tailSpeed = m.tailFreq;
    let tailAmp = m.tailAmp;

    // Gentle organic idle breathing
    const breathPhase = Math.sin(this.time * m.breathRate);
    if (!reduceMotion) {
      targetScaleY += breathPhase * m.breathAmp;
      targetBodyY += Math.max(0, breathPhase) * 0.008;
      targetHeadRotZ += Math.sin(this.time * 0.85) * m.idleTiltAmp * 0.45;
      targetArmLZ += Math.sin(this.time * m.breathRate - 0.6) * 0.04;
      targetArmRZ -= Math.sin(this.time * m.breathRate - 0.6) * 0.04;
    }

    // Apply mood facial acting baseline
    if (mood === 'curious') {
      targetHeadRotZ -= 0.16;
      browLiftY = 0.025;
      browTiltZ = 0.14;
      pupilScale = 1.12;
      upperLidOpen = -Math.PI * 0.54;
    } else if (mood === 'excited' || mood === 'celebrating') {
      browLiftY = 0.032;
      pupilScale = 1.22;
      lowerLidLift = Math.PI * 0.34; // warm Duchenne happy squint!
      smileScaleX = 1.22;
      smileScaleY = 1.25;
      tailSpeed *= 2.8;
      tailAmp *= 1.65;
    } else if (mood === 'encouraging') {
      targetHeadRotZ += 0.08;
      browLiftY = 0.015;
      smileScaleX = 1.14;
    } else if (mood === 'sleepy') {
      upperLidOpen = -Math.PI * 0.06;
      lowerLidLift = Math.PI * 0.42;
      browLiftY = -0.022;
      targetHeadRotX += 0.24;
      tailAmp *= 0.2;
    }

    // Idle acting micro-beats
    if (this.beatType === 'tilt') {
      const k = Math.sin((this.beatElapsed / 1.45) * Math.PI);
      targetHeadRotZ += 0.22 * k;
      browLiftY += 0.02 * k;
    } else if (this.beatType === 'sniff' && rig.noseGroup) {
      const s = Math.sin(this.beatElapsed * 20) * 0.015;
      rig.noseGroup.position.y = s;
    } else if (this.beatType === 'happyBounce') {
      const b = Math.sin((this.beatElapsed / 1.45) * Math.PI);
      targetBodyY += b * 0.06;
      targetScaleY += b * 0.04;
      lowerLidLift -= b * 0.1;
    } else if (rig.noseGroup) {
      rig.noseGroup.position.y = THREE.MathUtils.damp(rig.noseGroup.position.y, 0, 12, safeDt);
    }

    // === Full Disney 12-Principles Action Choreography ===
    if (!reduceMotion) {
      if (effectiveAction === 'jump') {
        const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : (this.time * 1.1) % 1;
        if (u < 0.2) {
          // 1. ANTICIPATION: compress down, lean back slightly, focus forward
          const k = Math.sin((u / 0.2) * (Math.PI / 2));
          targetScaleY = 1 - m.squishAmount * k;
          targetBodyRotX = -0.14 * k;
          targetHeadRotX += 0.14 * k;
          targetArmLZ = 0.28 * k;
          targetArmRZ = -0.28 * k;
          browLiftY -= 0.01 * k;
        } else if (u < 0.72) {
          // 2. LAUNCH + ARC + STRETCH
          const arcT = (u - 0.2) / 0.52;
          const arc = Math.sin(arcT * Math.PI);
          targetBodyY = baseGroundY + arc * m.jumpHeight;
          const stretch = Math.abs(Math.cos(arcT * Math.PI));
          targetScaleY = 1 + 0.16 * stretch - 0.02 * arc;
          targetBodyRotX = THREE.MathUtils.lerp(0.16, -0.12, arcT);
          targetArmLZ = 0.95 * arc;
          targetArmRZ = -0.95 * arc;
          targetFootLX = 0.35 * arc;
          targetFootRX = 0.35 * arc;
          pupilScale = 1.2;
          browLiftY = 0.036 * arc;
          smileScaleX = 1.25;
          tailSpeed *= 3.0;
          tailAmp *= 1.5;
        } else {
          // 3. LANDING SQUASH & ELASTIC SETTLE
          const lT = (u - 0.72) / 0.28;
          const sq = Math.sin(lT * Math.PI) * (1 - lT * 0.4);
          targetScaleY = 1 - m.squishAmount * 1.1 * sq + Math.sin(lT * Math.PI * 2) * 0.04;
          targetBodyRotX = 0.08 * sq;
          lowerLidLift = Math.PI * 0.32;
          smileScaleX = 1.18;
        }
      } else if (effectiveAction === 'celebrate') {
        const hopPhase = this.time * 9.2;
        const hop = Math.abs(Math.sin(hopPhase));
        targetBodyY = baseGroundY + hop * (m.jumpHeight * 0.72);
        targetScaleY = 1 + Math.sin(hopPhase * 2 - 0.5) * 0.085;
        targetBodyRotY = orbitYaw + Math.sin(this.time * 5.2) * 0.36;
        targetArmLZ = 1.38 + Math.sin(this.time * 15) * 0.34;
        targetArmRZ = -1.38 - Math.sin(this.time * 15) * 0.34;
        targetHeadRotZ = Math.sin(this.time * 6.5) * 0.14;
        lowerLidLift = Math.PI * 0.28; // ecstatic happy squint!
        pupilScale = 1.28;
        browLiftY = 0.04;
        smileScaleX = 1.32;
        smileScaleY = 1.38;
        tailSpeed = m.tailFreq * 4.5;
        tailAmp = m.tailAmp * 1.9;
      } else if (effectiveAction === 'wave') {
        targetArmRZ = -1.55 + Math.sin(this.time * 11.5) * 0.42;
        targetArmRX = -0.35;
        targetHeadRotZ = -0.14 + Math.sin(this.time * 3.8) * 0.05;
        targetBodyRotZ = 0.06;
        browLiftY = 0.025;
        lowerLidLift = Math.PI * 0.36;
        smileScaleX = 1.16;
        tailSpeed = m.tailFreq * 2.4;
        tailAmp = m.tailAmp * 1.4;
      } else if (effectiveAction === 'spin') {
        const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
        // Smooth ease-in-out 360 pirouette with joyful anticipation hop!
        const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        targetBodyRotY = orbitYaw + eased * Math.PI * 2;
        const hop = Math.sin(u * Math.PI);
        targetBodyY = baseGroundY + hop * 0.3;
        targetScaleY = 1 + (hop > 0.2 ? 0.08 * hop : -0.09);
        targetArmLZ = 1.05 * hop;
        targetArmRZ = -1.05 * hop;
        lowerLidLift = Math.PI * 0.32;
        tailSpeed *= 3.5;
      } else if (effectiveAction === 'boop') {
        const u = this.actionDuration > 0 ? this.actionTimer / this.actionDuration : 0;
        const recoil = Math.sin(u * Math.PI);
        targetScaleY = 1 - 0.14 * recoil;
        targetHeadRotX = -0.22 * recoil;
        targetHeadRotZ = 0.12 * recoil;
        blinkAmt = Math.max(blinkAmt, recoil > 0.12 && recoil < 0.72 ? 0.92 : 0);
        lowerLidLift = Math.PI * 0.26;
        browLiftY = 0.045 * recoil;
        smileScaleX = 1.28;
        this.blushBoost = Math.max(this.blushBoost, recoil);
      } else if (effectiveAction === 'peek') {
        targetHeadRotZ = -0.28;
        targetHeadRotY = lookX * 0.25 + 0.18;
        targetBodyRotZ = -0.09;
        browLiftY = 0.032;
        pupilScale = 1.18;
      } else if (effectiveAction === 'curious') {
        targetHeadRotZ = 0.28;
        targetHeadRotY = 0.22 + lookX * 0.2;
        browLiftY = 0.028;
        browTiltZ = 0.18;
        pupilScale = 1.18;
      } else if (effectiveAction === 'sleep') {
        upperLidOpen = 0.02;
        lowerLidLift = Math.PI * 0.42;
        browLiftY = -0.03;
        targetHeadRotX = 0.26 + Math.sin(this.time * 1.15) * 0.04;
        targetScaleY = 0.94 + Math.sin(this.time * 1.25) * 0.026;
        targetArmLZ = -0.18;
        targetArmRZ = 0.18;
        tailAmp = 0.04;
      }
    }

    // Apply physical inertia tilt when user drags companion around the screen!
    const dragTilt = THREE.MathUtils.clamp(-dragVelocityX * 0.022, -0.38, 0.38);
    const smoothedDragTilt = this.bodyTiltSpring.update(dragTilt, 110, 10, safeDt);
    targetBodyRotZ += smoothedDragTilt;

    // Vertical velocity feed-forward for secondary physics (ears, scarf, gills, leaf lag behind!)
    const vy = (rig.bodyGroup.position.y - this.prevBodyY) / Math.max(0.001, safeDt);
    this.prevBodyY = rig.bodyGroup.position.y;
    const clampedVy = THREE.MathUtils.clamp(vy, -3.5, 3.5);

    // Apply primary body & head transforms with silky exponential damping
    rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, targetBodyY, 14, safeDt);
    rig.bodyGroup.scale.y = THREE.MathUtils.damp(rig.bodyGroup.scale.y, targetScaleY, 16, safeDt);
    // TRUE Disney volume-preserving squash & stretch!
    const invRoot = 1 / Math.sqrt(Math.max(0.65, rig.bodyGroup.scale.y));
    rig.bodyGroup.scale.x = invRoot;
    rig.bodyGroup.scale.z = invRoot;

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

    // === Real Facial Acting: Rotating Eyelids + Pupil Saccades + Reactive Brows + Smile ===
    const blinkLidAngle = 0.04;
    const upperTarget = THREE.MathUtils.lerp(upperLidOpen, blinkLidAngle, blinkAmt);
    const lowerTarget = THREE.MathUtils.lerp(lowerLidLift, Math.PI * 0.48, blinkAmt * 0.35);

    const eyeMoveX = THREE.MathUtils.clamp((lookX * 0.3 + this.saccadeX) * 0.042, -0.048, 0.048);
    const eyeMoveY = THREE.MathUtils.clamp((-lookY * 0.25 + this.saccadeY) * 0.036, -0.038, 0.038);

    for (const eye of [rig.eyeLeft, rig.eyeRight]) {
      eye.upperLid.rotation.x = THREE.MathUtils.damp(eye.upperLid.rotation.x, upperTarget, 26, safeDt);
      eye.lowerLid.rotation.x = THREE.MathUtils.damp(eye.lowerLid.rotation.x, lowerTarget, 20, safeDt);
      eye.pupilGroup.position.x = THREE.MathUtils.damp(eye.pupilGroup.position.x, eyeMoveX, m.saccadeSpeed, safeDt);
      eye.pupilGroup.position.y = THREE.MathUtils.damp(eye.pupilGroup.position.y, eyeMoveY, m.saccadeSpeed, safeDt);
      const ps = THREE.MathUtils.damp(eye.pupilMesh.scale.x, pupilScale, 12, safeDt);
      eye.pupilMesh.scale.set(ps * 0.96, ps * 1.06, 1);
    }

    const browBaseY = rig.spec.eyeStyle.yOffset + rig.spec.eyeStyle.radius + 0.075;
    rig.leftBrow.position.y = THREE.MathUtils.damp(rig.leftBrow.position.y, browBaseY + browLiftY, 12, safeDt);
    rig.rightBrow.position.y = THREE.MathUtils.damp(rig.rightBrow.position.y, browBaseY + browLiftY, 12, safeDt);
    rig.leftBrow.rotation.z = THREE.MathUtils.damp(rig.leftBrow.rotation.z, browTiltZ, 10, safeDt);
    rig.rightBrow.rotation.z = THREE.MathUtils.damp(rig.rightBrow.rotation.z, -browTiltZ, 10, safeDt);

    if (rig.mouthArc) {
      rig.mouthArc.scale.x = THREE.MathUtils.damp(rig.mouthArc.scale.x, smileScaleX, 12, safeDt);
      rig.mouthArc.scale.y = THREE.MathUtils.damp(rig.mouthArc.scale.y, smileScaleY, 12, safeDt);
    }

    const targetBlush = Math.min(1, 0.72 + this.blushBoost * 0.28 + (effectiveAction === 'celebrate' ? 0.22 : 0));
    rig.cheekLeftMat.opacity = THREE.MathUtils.damp(rig.cheekLeftMat.opacity, targetBlush, 8, safeDt);
    rig.cheekRightMat.opacity = rig.cheekLeftMat.opacity;

    // === Second-Order Spring Secondary Physics (Ears, Scarf, Tail Tip, Trunk, Wings, Yuzu Leaf) ===
    const earFlickL = this.beatType === 'earFlickL' ? Math.sin(this.beatElapsed * 16) * 0.28 : 0;
    const earFlickR = this.beatType === 'earFlickR' ? Math.sin(this.beatElapsed * 16) * 0.28 : 0;
    const earLagTarget = reduceMotion ? 0 : clampedVy * -0.14 + smoothedDragTilt * 0.45;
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

    // Two-joint waving tail chain (tip lags smoothly behind base!)
    if (rig.tailBase && !reduceMotion) {
      const baseWag = Math.sin(this.time * tailSpeed) * tailAmp;
      rig.tailBase.rotation.y = THREE.MathUtils.damp(rig.tailBase.rotation.y, baseWag, 14, safeDt);
      rig.tailBase.rotation.x = THREE.MathUtils.damp(rig.tailBase.rotation.x, -clampedVy * 0.09, 10, safeDt);
      if (rig.tailTip) {
        const delayedTarget = Math.sin(this.time * tailSpeed - 0.85) * tailAmp * 1.25;
        const tipVal = this.tailTipSpring.update(delayedTarget, 120, 8.5, safeDt);
        rig.tailTip.rotation.y = tipVal * 0.65;
      }
    }

    // Stage 3+ Scarf 2-joint flowing follow-through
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
        const sB = this.scarfBSpring.update(sA * 1.35 + Math.sin(this.time * 2.1 - 0.7) * 0.08, 70, 6.2, safeDt);
        rig.scarfTailB.rotation.z = sB;
      }
    }

    // Elephant 3-joint playful trunk wave
    if (rig.trunkA && rig.trunkB && rig.trunkC && !reduceMotion) {
      const swing = Math.sin(this.time * 1.65) * 0.14 + (effectiveAction === 'celebrate' ? -0.45 : 0);
      rig.trunkA.rotation.x = THREE.MathUtils.damp(rig.trunkA.rotation.x, swing, 8, safeDt);
      rig.trunkB.rotation.x = THREE.MathUtils.damp(rig.trunkB.rotation.x, swing * 1.25, 7, safeDt);
      rig.trunkC.rotation.x = Math.sin(this.time * 2.4) * 0.18;
    }

    // Dragon wing flutter
    if (rig.leftWing && rig.rightWing && !reduceMotion) {
      const flapSpeed = effectiveAction === 'celebrate' || effectiveAction === 'jump' ? 14 : 2.3;
      const flapAmp = effectiveAction === 'celebrate' || effectiveAction === 'jump' ? 0.36 : 0.09;
      const flap = Math.sin(this.time * flapSpeed) * flapAmp;
      rig.leftWing.rotation.y = 0.42 + flap;
      rig.rightWing.rotation.y = -0.42 - flap;
    }

    // Capybara yuzu leaf subtle bounce
    if (rig.yuzuLeaf && !reduceMotion) {
      const leaf = this.yuzuLeafSpring.update(clampedVy * -0.15 + Math.sin(this.time * 1.6) * 0.08, 85, 6.0, safeDt);
      rig.yuzuLeaf.rotation.z = 0.42 + leaf;
    }

    // Stage 5 floating golden halo + orbiting sparkle orbs
    if (rig.halo && !reduceMotion) {
      rig.halo.position.y = 0.88 + Math.sin(this.time * 2.5) * 0.045;
      rig.halo.rotation.y = this.time * 0.55;
    }

    // Update 3D sparkle burst particles
    for (const sp of rig.sparkles) {
      if (sp.life <= 0) continue;
      sp.life -= safeDt;
      if (sp.life <= 0) {
        sp.sprite.visible = false;
        continue;
      }
      sp.vel.y -= 2.6 * safeDt;
      sp.sprite.position.addScaledVector(sp.vel, safeDt);
      const t = sp.life / sp.maxLife;
      const s = sp.baseScale * Math.sin(t * Math.PI);
      sp.sprite.scale.set(s, s, 1);
      (sp.sprite.material as THREE.SpriteMaterial).opacity = t;
    }
  }
}
