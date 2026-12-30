import * as THREE from 'three';
import { createCushionFabricTexture } from './proceduralTextures';

export type HomeEnvironmentId = 'studio' | 'zen' | 'meadow';

export interface HomeEnvironmentMeta {
  id: HomeEnvironmentId;
  label: string;
  desc: string;
}

export const HOME_ENVIRONMENTS: HomeEnvironmentMeta[] = [
  { id: 'studio', label: 'Emerald Nook', desc: 'Walnut desk base, woven cushion, succulent & emerald toy ball' },
  { id: 'zen', label: 'Zen Tea Mat', desc: 'Woven tatami mat, mossy stone, warm glowing lantern & river pebble' },
  { id: 'meadow', label: 'Sunlit Meadow', desc: 'Soft moss hill, tiny daisies, cozy acorn & warm floating motes' },
];

export interface CompanionEnvironment {
  group: THREE.Group;
  toyBall: THREE.Mesh | null;
  toyHomePos: THREE.Vector3;
  plantPivot: THREE.Group | null;
  lanternMat: THREE.MeshPhysicalMaterial | null;
  textures: THREE.Texture[];
  update(t: number, dt: number, playActive: boolean): void;
}

function makeWoodPlinthTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#47362b';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      const shade = 52 + Math.round(Math.sin(y * 0.14) * 14 + (Math.random() - 0.5) * 8);
      ctx.fillStyle = `rgb(${shade + 18}, ${shade + 2}, ${shade - 12})`;
      ctx.fillRect(0, y, 256, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeTatamiTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c5ba92';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(95,86,52,0.18)' : 'rgba(255,248,220,0.18)';
      ctx.fillRect(0, y, 256, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export function buildCompanionEnvironment(
  envId: HomeEnvironmentId,
  maxAnisotropy = 4
): CompanionEnvironment {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  let toyBall: THREE.Mesh | null = null;
  const toyHomePos = new THREE.Vector3(0.76, 0.08, 0.42);
  let plantPivot: THREE.Group | null = null;
  let lanternMat: THREE.MeshPhysicalMaterial | null = null;

  if (envId === 'zen') {
    const tatami = makeTatamiTexture();
    tatami.anisotropy = maxAnisotropy;
    textures.push(tatami);

    // Low circular cedar frame
    const frameMat = new THREE.MeshPhysicalMaterial({ color: 0x5c4332, roughness: 0.72, metalness: 0.02 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.50, 0.12, 48), frameMat);
    base.position.y = -0.09;
    base.receiveShadow = true;
    group.add(base);

    // Woven tatami surface
    const matDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.30, 1.32, 0.04, 48),
      new THREE.MeshPhysicalMaterial({ map: tatami, roughness: 0.92, sheen: 0.4, sheenColor: new THREE.Color(0xebe3c2) })
    );
    matDisc.position.y = -0.02;
    matDisc.receiveShadow = true;
    group.add(matDisc);

    // Dark green woven rim trim
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(1.30, 0.036, 10, 48),
      new THREE.MeshPhysicalMaterial({ color: 0x264738, roughness: 0.85, sheen: 0.3 })
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.0;
    group.add(trim);

    // Warm paper lantern orb on left back perch
    const lanternBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.17, 0.08, 20),
      new THREE.MeshPhysicalMaterial({ color: 0x3b2c22, roughness: 0.7 })
    );
    lanternBase.position.set(-0.92, 0.04, -0.52);
    group.add(lanternBase);

    lanternMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff3d4,
      emissive: new THREE.Color(0xf7be63),
      emissiveIntensity: 0.65,
      roughness: 0.62,
      sheen: 0.4,
    });
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), lanternMat);
    lantern.scale.set(1.0, 1.18, 1.0);
    lantern.position.set(-0.92, 0.28, -0.52);
    group.add(lantern);

    // Tiny bonsai sprout on right back
    plantPivot = new THREE.Group();
    plantPivot.position.set(0.92, 0.0, -0.56);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.11, 0.18, 18),
      new THREE.MeshPhysicalMaterial({ color: 0x7c8c84, roughness: 0.52 })
    );
    pot.position.y = 0.09;
    pot.castShadow = true;
    plantPivot.add(pot);
    const leafMat = new THREE.MeshPhysicalMaterial({ color: 0x4ca36b, roughness: 0.56, sheen: 0.35 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.3;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), leafMat);
      leaf.scale.set(1.3, 0.42, 0.78);
      leaf.position.set(Math.cos(a) * 0.08, 0.24 + (i % 2) * 0.06, Math.sin(a) * 0.08);
      leaf.rotation.set(0.3, -a, 0.35);
      plantPivot.add(leaf);
    }
    group.add(plantPivot);

    // Smooth interactive jade river pebble toy
    toyBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 22, 16),
      new THREE.MeshPhysicalMaterial({ color: 0x45b384, roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.12 })
    );
    toyBall.scale.set(1.06, 0.86, 1.0);
    toyBall.position.copy(toyHomePos);
    toyBall.castShadow = true;
    group.add(toyBall);
  } else if (envId === 'meadow') {
    // Soft mossy hill mound
    const hillMat = new THREE.MeshPhysicalMaterial({
      color: 0x4e8554,
      roughness: 0.92,
      sheen: 0.65,
      sheenColor: new THREE.Color(0xa6db91),
    });
    const soilMat = new THREE.MeshPhysicalMaterial({ color: 0x6b4e38, roughness: 0.94 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.44, 1.36, 0.18, 48), soilMat);
    base.position.y = -0.14;
    base.receiveShadow = true;
    group.add(base);

    const grassTop = new THREE.Mesh(new THREE.SphereGeometry(1.44, 42, 18), hillMat);
    grassTop.scale.set(1, 0.11, 1);
    grassTop.position.y = -0.11;
    grassTop.receiveShadow = true;
    group.add(grassTop);

    // Small blooming daisy cluster
    plantPivot = new THREE.Group();
    plantPivot.position.set(-0.92, 0.02, -0.44);
    const stemMat = new THREE.MeshPhysicalMaterial({ color: 0x3f7d47, roughness: 0.7 });
    const petalMat = new THREE.MeshPhysicalMaterial({ color: 0xfefcf5, roughness: 0.6, sheen: 0.3 });
    const centerMat = new THREE.MeshPhysicalMaterial({ color: 0xf4b938, roughness: 0.55 });
    for (const [fx, fz, h] of [
      [0, 0, 0.28],
      [0.18, 0.12, 0.21],
    ]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, h, 8), stemMat);
      stem.position.set(fx, h / 2, fz);
      plantPivot.add(stem);
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), centerMat);
      center.position.set(fx, h, fz);
      plantPivot.add(center);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), petalMat);
        p.scale.set(1.3, 0.35, 0.68);
        p.position.set(fx + Math.cos(a) * 0.06, h, fz + Math.sin(a) * 0.06);
        p.rotation.y = -a;
        plantPivot.add(p);
      }
    }
    group.add(plantPivot);

    // Tiny wooden stepping log accent
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.15, 0.22, 18),
      new THREE.MeshPhysicalMaterial({ color: 0x73523a, roughness: 0.86 })
    );
    log.position.set(0.95, 0.09, -0.46);
    log.castShadow = true;
    group.add(log);

    // Playful golden acorn toy ball
    toyBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 20, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xf2b544, roughness: 0.28, clearcoat: 0.6 })
    );
    toyBall.position.copy(toyHomePos);
    toyBall.castShadow = true;
    group.add(toyBall);
  } else {
    // Default 'studio': Emerald Desk Nook — warm walnut plinth, woven cushion, succulent & emerald toy ball
    const woodTex = makeWoodPlinthTexture();
    woodTex.anisotropy = maxAnisotropy;
    const cushionTex = createCushionFabricTexture();
    cushionTex.anisotropy = maxAnisotropy;
    textures.push(woodTex, cushionTex);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.50, 0.14, 48),
      new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.56, clearcoat: 0.18, clearcoatRoughness: 0.38 })
    );
    plinth.position.y = -0.14;
    plinth.receiveShadow = true;
    group.add(plinth);

    const brassRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.018, 10, 56),
      new THREE.MeshPhysicalMaterial({ color: 0xd9b154, roughness: 0.26, metalness: 0.88 })
    );
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = -0.07;
    group.add(brassRing);

    const cushionMat = new THREE.MeshPhysicalMaterial({
      map: cushionTex,
      roughness: 0.92,
      metalness: 0,
      sheen: 0.58,
      sheenColor: new THREE.Color(0x63b588),
    });
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.02, 0.12, 40), cushionMat);
    cushion.position.y = -0.04;
    cushion.receiveShadow = true;
    group.add(cushion);

    const piping = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.042, 12, 48),
      new THREE.MeshPhysicalMaterial({ color: 0x3b6e52, roughness: 0.82, sheen: 0.45 })
    );
    piping.rotation.x = Math.PI / 2;
    piping.position.y = 0.01;
    group.add(piping);

    // Minimal matte ceramic succulent planter
    plantPivot = new THREE.Group();
    plantPivot.position.set(-0.96, -0.07, -0.52);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.12, 0.22, 20),
      new THREE.MeshPhysicalMaterial({ color: 0xebe6de, roughness: 0.58 })
    );
    pot.position.y = 0.11;
    pot.castShadow = true;
    plantPivot.add(pot);
    const succMat = new THREE.MeshPhysicalMaterial({ color: 0x4ca674, roughness: 0.48, sheen: 0.35 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), succMat);
      blade.scale.set(0.68, 1.45, 0.42);
      blade.position.set(Math.cos(a) * 0.065, 0.25, Math.sin(a) * 0.065);
      blade.rotation.set(Math.sin(a) * 0.55, -a, -Math.cos(a) * 0.55);
      plantPivot.add(blade);
    }
    group.add(plantPivot);

    // Interactive glossy emerald marble toy ball
    toyBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 24, 18),
      new THREE.MeshPhysicalMaterial({
        color: 0x43b879,
        roughness: 0.14,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );
    toyBall.position.copy(toyHomePos);
    toyBall.castShadow = true;
    group.add(toyBall);
  }

  return {
    group,
    toyBall,
    toyHomePos,
    plantPivot,
    lanternMat,
    textures,
    update(t: number, dt: number, playActive: boolean) {
      if (plantPivot) {
        plantPivot.rotation.z = Math.sin(t * 1.15) * 0.025;
      }
      if (lanternMat) {
        lanternMat.emissiveIntensity = 0.58 + Math.sin(t * 1.6) * 0.12;
      }
      if (toyBall) {
        if (playActive) {
          // Bounces & orbits playfully near companion paws!
          const angle = t * 3.1;
          const tx = Math.cos(angle) * 0.72;
          const tz = 0.45 + Math.sin(angle * 2) * 0.18;
          const ty = 0.08 + Math.abs(Math.sin(t * 6.2)) * 0.22;
          toyBall.position.x = THREE.MathUtils.damp(toyBall.position.x, tx, 8, dt);
          toyBall.position.y = THREE.MathUtils.damp(toyBall.position.y, ty, 12, dt);
          toyBall.position.z = THREE.MathUtils.damp(toyBall.position.z, tz, 8, dt);
          toyBall.rotation.z -= dt * 4.5;
        } else {
          toyBall.position.x = THREE.MathUtils.damp(toyBall.position.x, toyHomePos.x, 4, dt);
          toyBall.position.y = THREE.MathUtils.damp(toyBall.position.y, toyHomePos.y, 6, dt);
          toyBall.position.z = THREE.MathUtils.damp(toyBall.position.z, toyHomePos.z, 4, dt);
        }
      }
    },
  };
}

export function disposeCompanionEnvironment(env: CompanionEnvironment) {
  env.group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
      else mesh.material.dispose();
    }
  });
  for (const t of env.textures) t.dispose();
}
