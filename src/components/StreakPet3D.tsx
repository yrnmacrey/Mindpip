import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PetHomeEnv, PetMood, PetSpecies } from '../lib/streakPet';
import { StreakPetCharacter } from './StreakPetCharacter';
import { buildArticulatedPetRig, disposeArticulatedRig } from '../lib/pet3d/characterRig';
import { PetAnimationEngine, type ActingAction } from '../lib/pet3d/animationEngine';
import { createContactShadowTexture } from '../lib/pet3d/proceduralTextures';
import {
  buildCompanionEnvironment,
  disposeCompanionEnvironment,
  type CompanionEnvironment,
} from '../lib/pet3d/environmentBuilder';

export type Pet3DPose =
  | 'idle'
  | 'bounce'
  | 'celebrate'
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
  | 'sleep'
  | 'peek'
  | 'curious'
  | 'spin'
  | 'boop'
  | 'jump'
  | 'walk'
  | 'skip'
  | 'run'
  | 'march'
  | 'creep'
  | 'shuffle'
  | 'at_risk'
  | 'toddle'
  | 'carry'
  | 'sit'
  | 'dance'
  | 'play'
  | 'wakeup'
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

export type CameraPreset = 'threeQuarter' | 'front' | 'side' | 'back';

export interface StreakPet3DProps {
  species?: PetSpecies;
  stage?: number;
  size?: number;
  mood?: PetMood;
  pose?: Pet3DPose;
  lookX?: number;
  lookY?: number;
  orbitYaw?: number;
  cameraPreset?: CameraPreset;
  dragVelocityX?: number;
  actionSeq?: number;
  actionName?: ActingAction;
  walkCyclePhase?: number;
  showCushion?: boolean;
  showEnvironment?: boolean;
  homeEnv?: PetHomeEnv;
  autonomousEnabled?: boolean;
  reduceMotion?: boolean;
  use3D?: boolean;
  className?: string;
}

const CAMERA_PRESET_YAW: Record<CameraPreset, number> = {
  front: 0,
  threeQuarter: 0.48,
  side: Math.PI / 2,
  back: Math.PI,
};

function isSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function mapPoseToAction(pose: Pet3DPose): ActingAction {
  if (pose === 'bounce') return 'jump';
  return pose;
}

function mapPoseTo2D(pose: Pet3DPose): 'idle' | 'walk' | 'bounce' | 'celebrate' | 'wave' | 'nap' | 'peek' {
  if (pose === 'sleep' || pose === 'shuffle') return 'nap';
  if (pose === 'milestone' || pose === 'milestone_dance' || pose === 'parcel' || pose === 'juggle' || pose === 'clap') return 'celebrate';
  if (pose === 'welcome_back' || pose === 'goodbye' || pose === 'point') return 'wave';
  if (pose === 'walk' || pose === 'skip' || pose === 'run' || pose === 'march' || pose === 'creep' || pose === 'at_risk' || pose === 'toddle' || pose === 'carry') return 'walk';
  if (pose === 'jump' || pose === 'spin' || pose === 'boop' || pose === 'giggle' || pose === 'dizzy' || pose === 'dance' || pose === 'play' || pose === 'wakeup' || pose === 'surprised' || pose === 'trip' || pose === 'scarf_tie' || pose === 'peek_entrance') return 'bounce';
  if (pose === 'curious' || pose === 'confused' || pose === 'mischievous' || pose === 'pleading' || pose === 'shy' || pose === 'discovery' || pose === 'petal' || pose === 'paint' || pose === 'balance' || pose === 'grab' || pose === 'push' || pose === 'pretend_cross') return 'peek';
  if (pose === 'sit' || pose === 'concerned' || pose === 'sad' || pose === 'encouraging' || pose === 'proud') return 'idle';
  return pose;
}

function mapMoodTo2D(mood: PetMood): PetMood {
  return mood;
}

export function StreakPet3D({
  species = 'fox',
  stage = 1,
  size = 112,
  mood = 'happy',
  pose = 'idle',
  lookX = 0,
  lookY = 0,
  orbitYaw = 0,
  cameraPreset = 'front',
  dragVelocityX = 0,
  actionSeq,
  actionName,
  walkCyclePhase,
  showCushion = false,
  showEnvironment = false,
  homeEnv = 'studio',
  autonomousEnabled = true,
  reduceMotion = false,
  use3D = true,
  className = '',
}: StreakPet3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const propsRef = useRef({
    mood,
    pose,
    lookX,
    lookY,
    orbitYaw,
    cameraPreset,
    dragVelocityX,
    actionSeq,
    actionName,
    walkCyclePhase,
    autonomousEnabled,
    reduceMotion,
  });
  propsRef.current = {
    mood,
    pose,
    lookX,
    lookY,
    orbitYaw,
    cameraPreset,
    dragVelocityX,
    actionSeq,
    actionName,
    walkCyclePhase,
    autonomousEnabled,
    reduceMotion,
  };

  // Keep WebGL context count healthy: tiny thumbnails (<52px) or disabled/failed gracefully render crisp 2D
  const shouldUse3D = use3D && size >= 52 && !webglFailed;

  useEffect(() => {
    if (!shouldUse3D) return;
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gl = renderer.getContext() as WebGL2RenderingContext | WebGLRenderingContext | null;
    if (!gl) {
      renderer.dispose();
      setWebglFailed(true);
      return;
    }

    const softGl = isSoftwareWebGL(gl);
    renderer.setPixelRatio(softGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.shadowMap.enabled = !softGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = `${size}px`;
    renderer.domElement.style.height = `${size}px`;
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const scene = new THREE.Scene();

    // Procedural studio environment map (PMREM RoomEnvironment — softened so plush stays matte and cozy)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.48;

    const camera = new THREE.PerspectiveCamera(showEnvironment ? 36 : 34, 1, 0.1, 30);
    const camDist = showEnvironment ? 5.15 : showCushion ? 4.55 : 4.25;
    const camY = showEnvironment ? 1.85 : 1.46;
    const lookTargetY = showEnvironment ? 0.88 : showCushion ? 0.94 : 0.98;
    camera.position.set(0, camY, camDist);
    camera.lookAt(0, lookTargetY, 0);

    // Clean, cozy, glare-free storybook studio lighting
    const hemi = new THREE.HemisphereLight(0xf3f6fc, 0x4b4036, 0.72);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1dd, 1.26);
    key.position.set(2.5, 4.2, 3.5);
    if (!softGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 11;
      key.shadow.camera.left = -2.2;
      key.shadow.camera.right = 2.2;
      key.shadow.camera.top = 2.8;
      key.shadow.camera.bottom = -0.8;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    scene.add(key);

    // Gentle cool rim light separates dark species cleanly against dark backgrounds
    const rim = new THREE.DirectionalLight(0xd8ebff, 0.62);
    rim.position.set(-2.6, 2.5, -2.5);
    scene.add(rim);

    const fill = new THREE.DirectionalLight(0xeef3fa, 0.34);
    fill.position.set(-2.2, 0.9, 2.4);
    scene.add(fill);

    const maxAniso = softGl ? 1 : renderer.capabilities.getMaxAnisotropy();

    // Optional full cozy companion home diorama
    let env: CompanionEnvironment | null = null;
    if (showEnvironment) {
      env = buildCompanionEnvironment(homeEnv, maxAniso);
      scene.add(env.group);
    }

    // Grounded soft radial contact shadow plane
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(showEnvironment ? 1.8 : 2.3, showEnvironment ? 1.8 : 2.3),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.52 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = showEnvironment ? 0.025 : showCushion ? -0.18 : 0.005;
    scene.add(shadowPlane);

    // Avoid double cushion when full home environment is active
    const rig = buildArticulatedPetRig(species, stage, showCushion && !showEnvironment, maxAniso);
    scene.add(rig.root);
    const engine = new PetAnimationEngine(rig);

    if (!softGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let timeoutId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let currentCamYaw = CAMERA_PRESET_YAW[propsRef.current.cameraPreset] || 0;

    const afterDraw = (cb: () => void) => {
      const ctx = renderer.getContext() as WebGL2RenderingContext;
      if (typeof ctx.fenceSync !== 'function') {
        timeoutId = window.setTimeout(cb, 85);
        return;
      }
      const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      ctx.flush();
      const poll = () => {
        if (disposed) {
          if (sync) ctx.deleteSync(sync);
          return;
        }
        const state = sync && ctx.getSyncParameter(sync, ctx.SYNC_STATUS);
        if (state === ctx.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 6);
        } else {
          if (sync) ctx.deleteSync(sync);
          timeoutId = window.setTimeout(cb, 80);
        }
      };
      timeoutId = window.setTimeout(poll, 6);
    };

    const tick = (now: number) => {
      if (disposed) return;

      // Auto-pause animation compute while browser tab is hidden
      if (document.hidden) {
        timeoutId = window.setTimeout(() => {
          if (!disposed) {
            lastTime = performance.now();
            frameId = window.requestAnimationFrame(tick);
          }
        }, 300);
        return;
      }

      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;
      elapsed += dt;

      const cur = propsRef.current;

      // Smooth damped camera preset orbit (front / 3/4 / side / back)
      const targetCamYaw = CAMERA_PRESET_YAW[cur.cameraPreset] ?? 0;
      currentCamYaw = THREE.MathUtils.damp(currentCamYaw, targetCamYaw, 6.5, dt);
      camera.position.set(
        Math.sin(currentCamYaw) * camDist,
        camY,
        Math.cos(currentCamYaw) * camDist
      );
      camera.lookAt(0, lookTargetY, 0);

      engine.update(dt, {
        mood: cur.mood,
        pose: mapPoseToAction(cur.pose),
        lookX: cur.lookX,
        lookY: cur.lookY,
        orbitYaw: cur.orbitYaw,
        dragVelocityX: cur.dragVelocityX,
        baseGroundY: showEnvironment ? 0.02 : showCushion ? 0.03 : 0.0,
        reduceMotion: cur.reduceMotion,
        autonomousEnabled: cur.autonomousEnabled,
        actionSeq: cur.actionSeq,
        actionName: cur.actionName,
        walkCyclePhase: cur.walkCyclePhase,
      });

      if (env && !cur.reduceMotion) {
        env.update(elapsed, dt, engine.isPlayActive());
      }

      const baseY = showEnvironment ? 0.02 : showCushion ? 0.03 : 0.0;
      const lift = Math.max(0, rig.bodyGroup.position.y - baseY);
      const shadowScale = Math.max(0.58, 1 - lift * 0.45);
      shadowPlane.scale.set(shadowScale, shadowScale, 1);
      (shadowPlane.material as THREE.MeshBasicMaterial).opacity = Math.max(0.24, 0.65 - lift * 0.55);

      renderer.render(scene, camera);

      if (softGl) {
        afterDraw(() => {
          if (!disposed) tick(performance.now());
        });
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposeArticulatedRig(rig);
      if (env) disposeCompanionEnvironment(env);
      shadowPlane.geometry.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      shadowTex.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [shouldUse3D, species, stage, size, showCushion, showEnvironment, homeEnv]);

  if (!shouldUse3D) {
    return (
      <StreakPetCharacter
        species={species}
        stage={stage}
        size={size}
        mood={mapMoodTo2D(mood)}
        pose={mapPoseTo2D(pose)}
        lookX={lookX}
        lookY={lookY}
        showCushion={showCushion || showEnvironment}
        reduceMotion={reduceMotion}
        className={className}
      />
    );
  }

  return (
    <div
      ref={hostRef}
      style={{ width: size, height: size }}
      className={`relative inline-block select-none pointer-events-none ${className}`}
      aria-hidden="true"
    />
  );
}
