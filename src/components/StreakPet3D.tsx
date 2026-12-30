import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PetMood, PetSpecies } from '../lib/streakPet';
import { StreakPetCharacter } from './StreakPetCharacter';
import { buildArticulatedPetRig, disposeArticulatedRig } from '../lib/pet3d/characterRig';
import { PetAnimationEngine, type ActingAction } from '../lib/pet3d/animationEngine';
import { createContactShadowTexture } from '../lib/pet3d/proceduralTextures';

export type Pet3DPose = 'idle' | 'bounce' | 'celebrate' | 'wave' | 'sleep' | 'peek' | 'curious' | 'spin' | 'boop' | 'jump';

export interface StreakPet3DProps {
  species?: PetSpecies;
  stage?: number;
  size?: number;
  mood?: PetMood;
  pose?: Pet3DPose;
  lookX?: number;
  lookY?: number;
  orbitYaw?: number;
  dragVelocityX?: number;
  actionSeq?: number;
  actionName?: ActingAction;
  showCushion?: boolean;
  reduceMotion?: boolean;
  use3D?: boolean;
  className?: string;
}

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

function mapPoseTo2D(pose: Pet3DPose): 'idle' | 'bounce' | 'celebrate' | 'wave' | 'nap' | 'peek' {
  if (pose === 'sleep') return 'nap';
  if (pose === 'jump' || pose === 'spin' || pose === 'boop') return 'bounce';
  if (pose === 'curious') return 'peek';
  return pose;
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
  dragVelocityX = 0,
  actionSeq,
  actionName,
  showCushion = false,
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
    dragVelocityX,
    actionSeq,
    actionName,
    reduceMotion,
  });
  propsRef.current = {
    mood,
    pose,
    lookX,
    lookY,
    orbitYaw,
    dragVelocityX,
    actionSeq,
    actionName,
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
    renderer.toneMappingExposure = 1.1;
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

    // Procedural studio environment map (PMREM RoomEnvironment — zero external assets)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // Portrait framing tailored so tall bunny ears, dragon horns, crown, halo & cushion stay fully inside frame
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 1.46, showCushion ? 4.55 : 4.25);
    camera.lookAt(0, showCushion ? 0.94 : 0.98, 0);

    // Feature-animation 3-point warm/cool studio lighting + gentle eye-catch fill
    const hemi = new THREE.HemisphereLight(0xf1f7ff, 0x453b31, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1db, 1.95);
    key.position.set(2.5, 4.0, 3.4);
    if (!softGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 10;
      key.shadow.camera.left = -1.7;
      key.shadow.camera.right = 1.7;
      key.shadow.camera.top = 2.6;
      key.shadow.camera.bottom = -0.6;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    scene.add(key);

    // Cool emerald-tinted back rim light separates fur silhouettes cleanly in dark AND light mode
    const rim = new THREE.DirectionalLight(0x88e6bd, 0.95);
    rim.position.set(-2.6, 2.3, -2.5);
    scene.add(rim);

    // Subtle soft warm bounce fill from opposite front-low angle so chin & tummy stay plush, never muddy
    const fill = new THREE.DirectionalLight(0xffe7cf, 0.42);
    fill.position.set(-2.2, 0.8, 2.4);
    scene.add(fill);

    // Grounded soft radial contact shadow plane
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.3),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = showCushion ? -0.18 : 0.005;
    scene.add(shadowPlane);

    // Build sculpted articulated character rig + Disney 12-principles animation engine
    const maxAniso = softGl ? 1 : renderer.capabilities.getMaxAnisotropy();
    const rig = buildArticulatedPetRig(species, stage, showCushion, maxAniso);
    scene.add(rig.root);
    const engine = new PetAnimationEngine(rig);

    if (!softGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let timeoutId = 0;
    let disposed = false;
    let lastTime = performance.now();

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
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;

      const cur = propsRef.current;
      engine.update(dt, {
        mood: cur.mood,
        pose: mapPoseToAction(cur.pose),
        lookX: cur.lookX,
        lookY: cur.lookY,
        orbitYaw: cur.orbitYaw,
        dragVelocityX: cur.dragVelocityX,
        baseGroundY: showCushion ? 0.03 : 0.0,
        reduceMotion: cur.reduceMotion,
        actionSeq: cur.actionSeq,
        actionName: cur.actionName,
      });

      // Contact shadow breathes naturally with jump height!
      const lift = Math.max(0, rig.bodyGroup.position.y - (showCushion ? 0.03 : 0.0));
      const shadowScale = Math.max(0.58, 1 - lift * 0.45);
      shadowPlane.scale.set(shadowScale, shadowScale, 1);
      (shadowPlane.material as THREE.MeshBasicMaterial).opacity = Math.max(0.24, 0.72 - lift * 0.55);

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
      shadowPlane.geometry.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      shadowTex.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [shouldUse3D, species, stage, size, showCushion]);

  if (!shouldUse3D) {
    return (
      <StreakPetCharacter
        species={species}
        stage={stage}
        size={size}
        mood={mood}
        pose={mapPoseTo2D(pose)}
        lookX={lookX}
        lookY={lookY}
        showCushion={showCushion}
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
