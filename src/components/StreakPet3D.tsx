import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PetMood, PetSpecies } from '../lib/streakPet';
import { StreakPetCharacter } from './StreakPetCharacter';

export type Pet3DPose = 'idle' | 'bounce' | 'celebrate' | 'wave' | 'sleep' | 'peek';

interface StreakPet3DProps {
  species?: PetSpecies;
  stage?: number;
  size?: number;
  mood?: PetMood;
  pose?: Pet3DPose;
  lookX?: number;
  lookY?: number;
  showCushion?: boolean;
  reduceMotion?: boolean;
  use3D?: boolean;
  className?: string;
}

interface SpeciesPalette {
  body: number;
  belly: number;
  accent: number;
  innerEar: number;
  iris: number;
  nose: number;
  cheek: number;
  tailTip?: number;
}

const PALETTES: Record<PetSpecies, SpeciesPalette> = {
  fox: { body: 0xde662b, belly: 0xfff5e6, accent: 0x3b261b, innerEar: 0xffe4d0, iris: 0x3a6b35, nose: 0x221b18, cheek: 0xf49d88, tailTip: 0xfff6ea },
  redpanda: { body: 0xce5d2c, belly: 0x3a261f, accent: 0xfff3e3, innerEar: 0xffebe0, iris: 0x5c3a21, nose: 0x1e1816, cheek: 0xf09d8d, tailTip: 0x3b241b },
  owl: { body: 0xf2f4f7, belly: 0xffffff, accent: 0x6e859c, innerEar: 0xd8e3ec, iris: 0xf0a82e, nose: 0xdc9328, cheek: 0xf4b6bd },
  otter: { body: 0x8b5d3c, belly: 0xeed9be, accent: 0x5e3b24, innerEar: 0xd9b394, iris: 0x3b2a20, nose: 0x281c16, cheek: 0xe9a398 },
  axolotl: { body: 0xf8c3d4, belly: 0xfff0f5, accent: 0xe55d8d, innerEar: 0xf17ca5, iris: 0x2b1d2e, nose: 0xe57ea3, cheek: 0xff94b4 },
  penguin: { body: 0x273c4f, belly: 0xfafcff, accent: 0xf39c2b, innerEar: 0x3a546b, iris: 0x22303c, nose: 0xf39c2b, cheek: 0xf6a9b1 },
  wolf: { body: 0x718191, belly: 0xe7edf2, accent: 0x424e5b, innerEar: 0xc2ccd6, iris: 0xe6a832, nose: 0x1f252b, cheek: 0xe5a4a4, tailTip: 0x424e5b },
  lion: { body: 0xe6ab4a, belly: 0xfff3d6, accent: 0x9e5e22, innerEar: 0xf4cfa0, iris: 0x8b5018, nose: 0x52311b, cheek: 0xf29f85, tailTip: 0x8c511d },
  dragon: { body: 0x2d9f7e, belly: 0xdff5e6, accent: 0xf0b849, innerEar: 0xf3cb72, iris: 0xf5b82e, nose: 0x1a5e4a, cheek: 0xf29a9a, tailTip: 0xf0b849 },
  capybara: { body: 0xaa7c52, belly: 0xd8b998, accent: 0x6f4a2e, innerEar: 0x8c603e, iris: 0x2c2017, nose: 0x3d281b, cheek: 0xee9c8f },
  bunny: { body: 0xf3ece4, belly: 0xffffff, accent: 0xd9c6b4, innerEar: 0xf3b8c0, iris: 0x6d5044, nose: 0xe88d9c, cheek: 0xf7b0ba, tailTip: 0xffffff },
  koala: { body: 0x8c9aa4, belly: 0xedf1f4, accent: 0x57636c, innerEar: 0xf4f6f8, iris: 0x2d3236, nose: 0x2e353b, cheek: 0xefaeb4 },
  frog: { body: 0x54b560, belly: 0xe3f7d8, accent: 0x358240, innerEar: 0x76cc80, iris: 0xf0a629, nose: 0x2d7337, cheek: 0xf39ca8 },
  raccoon: { body: 0x7d8289, belly: 0xdfe3e8, accent: 0x2e3238, innerEar: 0xc2c6cc, iris: 0x3b2c20, nose: 0x1f2226, cheek: 0xe8a0a0, tailTip: 0x2e3238 },
  shiba: { body: 0xe09545, belly: 0xfff4e0, accent: 0xb26c26, innerEar: 0xf9dfc0, iris: 0x4b2f1b, nose: 0x201915, cheek: 0xf49d8d, tailTip: 0xfff4e0 },
  cat: { body: 0xf5ebe0, belly: 0xffffff, accent: 0xdc7a3d, innerEar: 0xf7b6bd, iris: 0x3ca374, nose: 0xe88b98, cheek: 0xf5a9b1, tailTip: 0x3f332c },
  bear: { body: 0x9b643b, belly: 0xe8c9a4, accent: 0x6e4323, innerEar: 0xd8a882, iris: 0x312014, nose: 0x2b1d14, cheek: 0xea988b },
  elephant: { body: 0x8ea0b5, belly: 0xdbe5ee, accent: 0x63758c, innerEar: 0xf2bec4, iris: 0x2a3441, nose: 0x75889e, cheek: 0xf0aeb6 },
  toucan: { body: 0x22272e, belly: 0xf8c83c, accent: 0xf08522, innerEar: 0x3d434d, iris: 0x2f88c2, nose: 0xf28d26, cheek: 0xf6a58e },
  tiger: { body: 0xe6eaf0, belly: 0xffffff, accent: 0x3c4b5c, innerEar: 0xf2c8cf, iris: 0x3b86b8, nose: 0xd8838e, cheek: 0xf2b0b8, tailTip: 0x3c4b5c },
  duck: { body: 0xf8d44f, belly: 0xfff4bd, accent: 0xf09226, innerEar: 0xfbe178, iris: 0x2d241b, nose: 0xf08c22, cheek: 0xf5a096 },
  hedgehog: { body: 0xf0dfc8, belly: 0xfff5e8, accent: 0x7d573a, innerEar: 0xf5bcc0, iris: 0x2d1f15, nose: 0x2e2119, cheek: 0xf2a5a0 },
  llama: { body: 0xf5f1fa, belly: 0xffffff, accent: 0xb196ca, innerEar: 0xf2c2d0, iris: 0x4b3b5c, nose: 0xd992a4, cheek: 0xf6b5c6 },
  dolphin: { body: 0x5ea8c4, belly: 0xedf7fb, accent: 0x337694, innerEar: 0x9bd0e3, iris: 0x1e3848, nose: 0x438ca8, cheek: 0xf2b2ba },
};

function isSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(10, 14, 12, 0.42)');
    grad.addColorStop(0.5, 'rgba(10, 14, 12, 0.16)');
    grad.addColorStop(1, 'rgba(10, 14, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface PetRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group | null;
  leftEar: THREE.Object3D | null;
  rightEar: THREE.Object3D | null;
  rightArm: THREE.Object3D;
  leftArm: THREE.Object3D;
  eyeLeft: THREE.Group;
  eyeRight: THREE.Group;
  halo: THREE.Object3D | null;
  trunk: THREE.Object3D | null;
}

function makeFurMat(color: number, roughness = 0.88): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.0 });
}

function makeGlossMat(color: number, roughness = 0.12): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04 });
}

function makeGoldMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0xe6b446, roughness: 0.22, metalness: 0.9 });
}

function addSphere(
  parent: THREE.Object3D,
  radius: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 18), mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildPetRig(species: PetSpecies, stage: number, showCushion: boolean): PetRig {
  const p = PALETTES[species] || PALETTES.fox;
  const fur = makeFurMat(p.body, 0.88);
  const bellyMat = makeFurMat(p.belly, 0.92);
  const accentMat = makeFurMat(p.accent, 0.85);
  const innerEarMat = makeFurMat(p.innerEar, 0.9);
  const cheekMat = makeFurMat(p.cheek, 0.82);
  const noseMat = makeGlossMat(p.nose, 0.16);
  const goldMat = makeGoldMat();

  const root = new THREE.Group();

  // Optional cozy circular resting cushion
  if (showCushion) {
    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.04, 0.18, 32),
      new THREE.MeshStandardMaterial({ color: 0x26312b, roughness: 0.94, metalness: 0 })
    );
    cushion.position.set(0, -0.09, 0);
    cushion.receiveShadow = true;
    root.add(cushion);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.09, 14, 36),
      new THREE.MeshStandardMaterial({ color: 0x35483d, roughness: 0.88, metalness: 0 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.01;
    rim.receiveShadow = true;
    root.add(rim);
  }

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = showCushion ? 0.02 : 0;
  root.add(bodyGroup);

  // Chubby rounded torso
  addSphere(bodyGroup, 0.56, fur, 0, 0.52, 0, 1.02, 1.0, 0.96);
  // Soft contrasting tummy patch
  addSphere(bodyGroup, 0.39, bellyMat, 0, 0.45, 0.30, 0.95, 0.96, 0.62, false);

  // Cute sitting feet
  addSphere(bodyGroup, 0.19, fur, -0.27, 0.14, 0.32, 0.95, 0.68, 1.25);
  addSphere(bodyGroup, 0.19, fur, 0.27, 0.14, 0.32, 0.95, 0.68, 1.25);
  addSphere(bodyGroup, 0.10, innerEarMat, -0.27, 0.13, 0.51, 0.9, 0.65, 0.38, false);
  addSphere(bodyGroup, 0.10, innerEarMat, 0.27, 0.13, 0.51, 0.9, 0.65, 0.38, false);

  // Arms / flippers / wings
  const isBird = species === 'owl' || species === 'penguin' || species === 'toucan' || species === 'duck';
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.50, 0.62, 0.08);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.50, 0.62, 0.08);
  if (isBird) {
    addSphere(leftArm, 0.22, species === 'penguin' ? fur : accentMat, -0.06, -0.08, 0.04, 0.52, 1.38, 0.92);
    addSphere(rightArm, 0.22, species === 'penguin' ? fur : accentMat, 0.06, -0.08, 0.04, 0.52, 1.38, 0.92);
  } else {
    addSphere(leftArm, 0.17, fur, -0.05, -0.1, 0.14, 0.85, 1.18, 0.9);
    addSphere(rightArm, 0.17, fur, 0.05, -0.1, 0.14, 0.85, 1.18, 0.9);
  }
  bodyGroup.add(leftArm, rightArm);

  // Tail
  let tailGroup: THREE.Group | null = new THREE.Group();
  tailGroup.position.set(0, 0.34, -0.46);
  const tailTipMat = makeFurMat(p.tailTip ?? p.belly, 0.9);
  if (species === 'bunny') {
    addSphere(tailGroup, 0.19, bellyMat, 0, 0.05, -0.06, 1, 1, 1);
  } else if (species === 'fox' || species === 'redpanda' || species === 'wolf' || species === 'raccoon') {
    const tailMesh = addSphere(tailGroup, 0.24, fur, 0.08, 0.18, -0.22, 0.82, 1.48, 0.85);
    tailMesh.rotation.set(-0.65, 0, -0.25);
    addSphere(tailGroup, 0.15, tailTipMat, 0.16, 0.40, -0.42, 0.82, 0.95, 0.82);
  } else if (species === 'dolphin') {
    const fluke = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.24), fur);
    fluke.position.set(0, 0.02, -0.24);
    tailGroup.add(fluke);
  } else if (species === 'dragon') {
    const t1 = addSphere(tailGroup, 0.14, fur, 0, 0.06, -0.22, 0.9, 0.9, 1.8);
    t1.rotation.x = 0.2;
    addSphere(tailGroup, 0.10, accentMat, 0, 0.16, -0.46, 1.1, 1.1, 1.1);
  } else if (species === 'capybara' || species === 'koala' || species === 'owl' || species === 'penguin' || species === 'frog' || species === 'hedgehog') {
    tailGroup = null;
  } else {
    const smallTail = addSphere(tailGroup, 0.14, fur, 0, 0.12, -0.18, 0.8, 1.25, 0.8);
    smallTail.rotation.x = -0.5;
    if (species === 'shiba' || species === 'lion' || species === 'cat' || species === 'tiger') {
      addSphere(tailGroup, 0.10, tailTipMat, 0, 0.28, -0.28, 0.95, 0.95, 0.95);
    }
  }
  if (tailGroup) bodyGroup.add(tailGroup);

  // Cute dragon mini wings
  if (species === 'dragon') {
    const wingGeo = new THREE.ConeGeometry(0.24, 0.42, 5);
    const wl = new THREE.Mesh(wingGeo, accentMat);
    wl.position.set(-0.42, 0.86, -0.34);
    wl.rotation.set(-0.5, 0.3, 0.85);
    const wr = new THREE.Mesh(wingGeo, accentMat);
    wr.position.set(0.42, 0.86, -0.34);
    wr.rotation.set(-0.5, -0.3, -0.85);
    bodyGroup.add(wl, wr);
  }

  // Head group (pivots cleanly at neck)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.20, 0.04);
  bodyGroup.add(headGroup);

  // Big Disney-plush head
  const headScaleX = species === 'capybara' ? 1.12 : 1.08;
  const headScaleY = species === 'frog' ? 0.86 : 0.96;
  addSphere(headGroup, 0.56, fur, 0, 0.05, 0, headScaleX, headScaleY, 1.0);

  // Soft snout/muzzle or facial mask
  if (species === 'owl') {
    addSphere(headGroup, 0.31, bellyMat, -0.17, 0.04, 0.40, 0.92, 0.88, 0.45, false);
    addSphere(headGroup, 0.31, bellyMat, 0.17, 0.04, 0.40, 0.92, 0.88, 0.45, false);
  } else if (species === 'raccoon') {
    addSphere(headGroup, 0.25, accentMat, -0.22, 0.10, 0.42, 1.1, 0.72, 0.46, false);
    addSphere(headGroup, 0.25, accentMat, 0.22, 0.10, 0.42, 1.1, 0.72, 0.46, false);
  } else if (species === 'fox' || species === 'redpanda' || species === 'shiba' || species === 'wolf' || species === 'penguin' || species === 'lion' || species === 'bear' || species === 'cat' || species === 'otter' || species === 'tiger' || species === 'llama' || species === 'hedgehog') {
    addSphere(headGroup, 0.27, bellyMat, 0, -0.10, 0.42, 1.18, 0.82, 0.76, false);
  } else if (species === 'capybara') {
    addSphere(headGroup, 0.29, accentMat, 0, -0.06, 0.45, 1.02, 0.82, 0.86, false);
    // Signature zen yuzu orange sitting right on top of Capybara's head!
    const yuzu = addSphere(headGroup, 0.15, new THREE.MeshStandardMaterial({ color: 0xf59f29, roughness: 0.48 }), 0, 0.64, 0.02, 1.06, 0.94, 1.06);
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b9d50, roughness: 0.6 })
    );
    leaf.scale.set(1.3, 0.3, 0.6);
    leaf.position.set(0.06, 0.78, 0.02);
    leaf.rotation.z = 0.45;
    yuzu.parent?.add(leaf);
  } else if (species === 'dolphin') {
    addSphere(headGroup, 0.18, fur, 0, -0.10, 0.56, 0.85, 0.65, 1.4, false);
    // Dorsal fin
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 8), accentMat);
    fin.position.set(0, 0.78, -0.52);
    fin.rotation.x = -0.45;
    bodyGroup.add(fin);
  }

  // Lion mane fluff ring
  if (species === 'lion') {
    const maneMat = accentMat;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      addSphere(headGroup, 0.22, maneMat, Math.cos(a) * 0.48, Math.sin(a) * 0.46 + 0.02, -0.10, 0.9, 0.9, 0.8);
    }
  }

  // Hedgehog cozy quill hood
  if (species === 'hedgehog') {
    for (let i = -2; i <= 2; i++) {
      const q = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 8), accentMat);
      q.position.set(i * 0.20, 0.46 - Math.abs(i) * 0.06, -0.26);
      q.rotation.set(-0.9, 0, -i * 0.22);
      headGroup.add(q);
    }
  }

  // Ears / Horns / Axolotl feathery gills / Llama tuft
  let leftEar: THREE.Object3D | null = null;
  let rightEar: THREE.Object3D | null = null;
  if (species === 'bunny') {
    leftEar = new THREE.Group();
    leftEar.position.set(-0.28, 0.46, 0.02);
    addSphere(leftEar, 0.14, fur, -0.05, 0.34, 0, 0.88, 2.55, 0.52);
    addSphere(leftEar, 0.09, innerEarMat, -0.05, 0.34, 0.06, 0.78, 2.0, 0.28, false);
    leftEar.rotation.z = 0.24;

    rightEar = new THREE.Group();
    rightEar.position.set(0.28, 0.46, 0.02);
    addSphere(rightEar, 0.14, fur, 0.05, 0.34, 0, 0.88, 2.55, 0.52);
    addSphere(rightEar, 0.09, innerEarMat, 0.05, 0.34, 0.06, 0.78, 2.0, 0.28, false);
    rightEar.rotation.z = -0.24;
    headGroup.add(leftEar, rightEar);
  } else if (species === 'fox' || species === 'redpanda' || species === 'cat' || species === 'wolf' || species === 'shiba' || species === 'raccoon' || species === 'tiger') {
    const earGeo = new THREE.ConeGeometry(0.21, 0.44, 16);
    const inGeo = new THREE.ConeGeometry(0.12, 0.28, 12);
    leftEar = new THREE.Group();
    leftEar.position.set(-0.34, 0.44, 0.04);
    const lm = new THREE.Mesh(earGeo, fur);
    lm.position.y = 0.16;
    lm.castShadow = true;
    const li = new THREE.Mesh(inGeo, innerEarMat);
    li.position.set(0, 0.14, 0.09);
    leftEar.add(lm, li);
    leftEar.rotation.z = 0.36;

    rightEar = new THREE.Group();
    rightEar.position.set(0.34, 0.44, 0.04);
    const rm = new THREE.Mesh(earGeo, fur);
    rm.position.y = 0.16;
    rm.castShadow = true;
    const ri = new THREE.Mesh(inGeo, innerEarMat);
    ri.position.set(0, 0.14, 0.09);
    rightEar.add(rm, ri);
    rightEar.rotation.z = -0.36;
    headGroup.add(leftEar, rightEar);
  } else if (species === 'bear' || species === 'koala' || species === 'otter' || species === 'capybara' || species === 'lion' || species === 'hedgehog') {
    const er = species === 'koala' ? 0.25 : 0.18;
    leftEar = new THREE.Group();
    leftEar.position.set(-0.42, 0.38, 0.0);
    addSphere(leftEar, er, fur, 0, 0, 0, 1, 1, 0.56);
    addSphere(leftEar, er * 0.62, innerEarMat, 0, 0, 0.06, 1, 1, 0.38, false);
    rightEar = new THREE.Group();
    rightEar.position.set(0.42, 0.38, 0.0);
    addSphere(rightEar, er, fur, 0, 0, 0, 1, 1, 0.56);
    addSphere(rightEar, er * 0.62, innerEarMat, 0, 0, 0.06, 1, 1, 0.38, false);
    headGroup.add(leftEar, rightEar);
  } else if (species === 'elephant') {
    leftEar = new THREE.Group();
    leftEar.position.set(-0.48, 0.08, -0.05);
    addSphere(leftEar, 0.40, fur, -0.18, 0, 0, 0.96, 1.05, 0.28);
    addSphere(leftEar, 0.28, innerEarMat, -0.16, 0, 0.07, 0.88, 0.95, 0.18, false);
    rightEar = new THREE.Group();
    rightEar.position.set(0.48, 0.08, -0.05);
    addSphere(rightEar, 0.40, fur, 0.18, 0, 0, 0.96, 1.05, 0.28);
    addSphere(rightEar, 0.28, innerEarMat, 0.16, 0, 0.07, 0.88, 0.95, 0.18, false);
    headGroup.add(leftEar, rightEar);
  } else if (species === 'axolotl') {
    leftEar = new THREE.Group();
    rightEar = new THREE.Group();
    for (let i = -1; i <= 1; i++) {
      const gillL = addSphere(leftEar, 0.07, accentMat, -0.58 - (i === 0 ? 0.06 : 0), i * 0.16 + 0.05, -0.05, 2.2, 0.65, 0.65);
      gillL.rotation.z = -i * 0.32;
      const gillR = addSphere(rightEar, 0.07, accentMat, 0.58 + (i === 0 ? 0.06 : 0), i * 0.16 + 0.05, -0.05, 2.2, 0.65, 0.65);
      gillR.rotation.z = i * 0.32;
    }
    headGroup.add(leftEar, rightEar);
  } else if (species === 'dragon') {
    leftEar = new THREE.Group();
    const hl = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 12), accentMat);
    hl.position.set(-0.26, 0.54, -0.05);
    hl.rotation.z = 0.28;
    leftEar.add(hl);
    rightEar = new THREE.Group();
    const hr = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 12), accentMat);
    hr.position.set(0.26, 0.54, -0.05);
    hr.rotation.z = -0.28;
    rightEar.add(hr);
    headGroup.add(leftEar, rightEar);
  } else if (species === 'llama') {
    leftEar = new THREE.Group();
    addSphere(leftEar, 0.09, fur, -0.28, 0.58, 0.0, 0.8, 2.2, 0.6);
    rightEar = new THREE.Group();
    addSphere(rightEar, 0.09, fur, 0.28, 0.58, 0.0, 0.8, 2.2, 0.6);
    addSphere(headGroup, 0.18, bellyMat, 0, 0.56, 0.06, 1.35, 0.72, 0.9);
    headGroup.add(leftEar, rightEar);
  } else if (species === 'duck') {
    addSphere(headGroup, 0.12, fur, -0.04, 0.58, 0.0, 0.8, 1.3, 0.8);
    addSphere(headGroup, 0.09, fur, 0.07, 0.54, 0.0, 0.8, 1.0, 0.8);
  } else if (species === 'owl') {
    const tl = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 10), accentMat);
    tl.position.set(-0.34, 0.45, 0.08);
    tl.rotation.z = 0.52;
    const tr = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 10), accentMat);
    tr.position.set(0.34, 0.45, 0.08);
    tr.rotation.z = -0.52;
    headGroup.add(tl, tr);
  }

  // Elephant cute curved trunk
  let trunk: THREE.Object3D | null = null;
  if (species === 'elephant') {
    trunk = new THREE.Group();
    trunk.position.set(0, -0.06, 0.50);
    const t1 = addSphere(trunk, 0.13, fur, 0, -0.06, 0.08, 0.95, 1.1, 1.2);
    const t2 = addSphere(trunk, 0.11, fur, 0, -0.22, 0.20, 0.9, 1.15, 1.05);
    const t3 = addSphere(trunk, 0.09, innerEarMat, 0, -0.24, 0.30, 0.85, 0.85, 0.85);
    t1.rotation.x = 0.2;
    t2.rotation.x = 0.5;
    t3.rotation.x = 0.8;
    headGroup.add(trunk);
  }

  // Expressive glossy Disney-style eyes (sclera, colored iris, dark pupil, twin catchlights)
  const makeEye = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    const eyeY = species === 'frog' ? 0.34 : 0.09;
    const eyeZ = species === 'frog' ? 0.36 : 0.45;
    if (species === 'frog') {
      addSphere(headGroup, 0.18, fur, side * 0.28, 0.34, 0.22, 1, 1, 1);
    }
    g.position.set(side * 0.22, eyeY, eyeZ);

    const sclera = addSphere(g, 0.135, makeGlossMat(0xffffff, 0.08), 0, 0, 0, 0.95, 1.12, 0.55, false);
    sclera.renderOrder = 1;
    addSphere(g, 0.105, makeGlossMat(p.iris, 0.1), 0, -0.01, 0.048, 0.95, 1.1, 0.42, false);
    addSphere(g, 0.068, makeGlossMat(0x11151a, 0.06), 0, -0.01, 0.072, 0.92, 1.05, 0.34, false);
    // Catchlight sparkles
    addSphere(g, 0.032, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.035, 0.045, 0.096, 1, 1, 0.5, false);
    addSphere(g, 0.015, new THREE.MeshBasicMaterial({ color: 0xffffff }), -0.025, -0.038, 0.096, 1, 1, 0.5, false);
    headGroup.add(g);
    return g;
  };
  const eyeLeft = makeEye(-1);
  const eyeRight = makeEye(1);

  // Rosy blush cheeks
  addSphere(headGroup, 0.085, cheekMat, -0.35, -0.08, 0.40, 1.2, 0.65, 0.35, false);
  addSphere(headGroup, 0.085, cheekMat, 0.35, -0.08, 0.40, 1.2, 0.65, 0.35, false);

  // Nose or Beak
  if (species === 'toucan') {
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.48, 16),
      makeGlossMat(0xf28b22, 0.25)
    );
    beak.position.set(0, -0.05, 0.66);
    beak.rotation.x = Math.PI / 2 + 0.12;
    headGroup.add(beak);
    const tip = addSphere(headGroup, 0.08, makeGlossMat(0x22262b, 0.25), 0, -0.08, 0.87, 0.9, 0.9, 1.0, false);
    tip.castShadow = false;
  } else if (species === 'owl' || species === 'penguin' || species === 'duck') {
    const beakScale = species === 'duck' ? [1.7, 0.52, 1.4] : [0.95, 0.85, 1.15];
    const beak = addSphere(headGroup, 0.095, noseMat, 0, -0.07, 0.53, beakScale[0], beakScale[1], beakScale[2], false);
    beak.castShadow = false;
  } else if (species !== 'elephant') {
    const nose = addSphere(headGroup, 0.068, noseMat, 0, -0.05, species === 'capybara' ? 0.68 : species === 'dolphin' ? 0.78 : 0.58, 1.28, 0.85, 0.82, false);
    nose.castShadow = false;
  }

  // Stage 2+: sleek leather collar + gleaming metallic gold charm
  if (stage >= 2) {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.41, 0.052, 12, 32),
      new THREE.MeshStandardMaterial({ color: 0x1f6f48, roughness: 0.48, metalness: 0.1 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.84, 0.02);
    bodyGroup.add(collar);

    const charm = addSphere(bodyGroup, 0.085, goldMat, 0, 0.74, 0.43, 1, 1, 0.6);
    charm.castShadow = false;
  }

  // Stage 3+: satin emerald bandana scarf knot
  if (stage >= 3) {
    const scarf = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.30, 12),
      new THREE.MeshStandardMaterial({ color: 0x43b879, roughness: 0.52, metalness: 0.05 })
    );
    scarf.position.set(0, 0.65, 0.40);
    scarf.rotation.set(Math.PI + 0.32, 0, 0);
    bodyGroup.add(scarf);
  }

  // Stage 4+: tiny gleaming gold crown crest
  if (stage >= 4) {
    const crown = new THREE.Group();
    crown.position.set(0, 0.58, 0.05);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.09, 16), goldMat);
    crown.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), goldMat);
      spike.position.set(Math.cos(a) * 0.16, 0.09, Math.sin(a) * 0.16);
      crown.add(spike);
    }
    headGroup.add(crown);
  }

  // Stage 5: floating luminous golden halo
  let halo: THREE.Object3D | null = null;
  if (stage >= 5) {
    halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.032, 12, 32),
      new THREE.MeshStandardMaterial({
        color: 0xf7d06b,
        emissive: 0xdca128,
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.9,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.86, 0);
    headGroup.add(halo);
  }

  return {
    root,
    bodyGroup,
    headGroup,
    tailGroup,
    leftEar,
    rightEar,
    rightArm,
    leftArm,
    eyeLeft,
    eyeRight,
    halo,
    trunk,
  };
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

export function StreakPet3D({
  species = 'fox',
  stage = 1,
  size = 112,
  mood = 'happy',
  pose = 'idle',
  lookX = 0,
  lookY = 0,
  showCushion = false,
  reduceMotion = false,
  use3D = true,
  className = '',
}: StreakPet3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const propsRef = useRef({ mood, pose, lookX, lookY, reduceMotion });
  propsRef.current = { mood, pose, lookX, lookY, reduceMotion };

  // Keep WebGL context count healthy: small thumbnails (<52px) or disabled/failed gracefully render crisp 2D
  const shouldUse3D = use3D && size >= 52 && !webglFailed;

  useEffect(() => {
    if (!shouldUse3D) return;
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'default' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gl = renderer.getContext();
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
    renderer.toneMappingExposure = 1.08;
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

    // Soft PBR studio environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // Frame portrait cleanly so ears, halo & cushion always stay inside viewport
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 1.48, showCushion ? 4.35 : 4.05);
    camera.lookAt(0, showCushion ? 0.92 : 0.96, 0);

    // 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0xf3f7ff, 0x3b352d, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e3, 1.75);
    key.position.set(2.4, 3.8, 3.2);
    if (!softGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(512, 512);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 10;
      key.shadow.camera.left = -1.6;
      key.shadow.camera.right = 1.6;
      key.shadow.camera.top = 2.4;
      key.shadow.camera.bottom = -0.6;
      key.shadow.bias = -0.0005;
    }
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x9be2c0, 0.72);
    rim.position.set(-2.5, 2.2, -2.4);
    scene.add(rim);

    // Soft grounded radial contact shadow
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 2.15),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.7 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = showCushion ? -0.17 : 0.01;
    scene.add(shadowPlane);

    // Build species mesh
    const rig = buildPetRig(species, stage, showCushion);
    scene.add(rig.root);

    let raf = 0;
    let disposed = false;
    let t = Math.random() * 10;
    let blinkTimer = 2.2 + Math.random() * 2.5;
    let blinkVal = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      t += dt;

      const { mood: m, pose: po, lookX: lx, lookY: ly, reduceMotion: rm } = propsRef.current;

      // Blinking rhythm
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkVal = 1;
        blinkTimer = 2.6 + Math.random() * 3.0;
      } else {
        blinkVal = Math.max(0, blinkVal - dt * 8.5);
      }
      const eyeScaleY = rm ? 1 : m === 'sleepy' || po === 'sleep' ? 0.14 : Math.max(0.08, 1 - Math.sin(blinkVal * Math.PI) * 0.92);
      rig.eyeLeft.scale.y = THREE.MathUtils.damp(rig.eyeLeft.scale.y, eyeScaleY, 20, dt);
      rig.eyeRight.scale.y = THREE.MathUtils.damp(rig.eyeRight.scale.y, eyeScaleY, 20, dt);

      // Pose targets
      let targetY = showCushion ? 0.02 : 0;
      let targetScaleY = 1;
      let targetRotY = lx * 0.36;
      let targetHeadRotX = -ly * 0.18;
      let targetHeadRotZ = m === 'curious' || po === 'peek' ? -0.18 : 0;
      let targetRightArmZ = 0;
      let targetLeftArmZ = 0;
      let tailSpeed = 2.2;
      let tailAmp = 0.22;

      if (!rm) {
        // Gentle idle breath
        targetScaleY += Math.sin(t * 2.3) * 0.024;
        targetY += Math.sin(t * 2.3) * 0.018;
        targetHeadRotZ += Math.sin(t * 1.1) * 0.035;

        if (po === 'bounce') {
          targetY += Math.abs(Math.sin(t * 10.5)) * 0.26;
          targetScaleY = 1 + Math.sin(t * 10.5) * 0.06;
          tailSpeed = 12;
          tailAmp = 0.48;
        } else if (po === 'celebrate') {
          targetY += Math.abs(Math.sin(t * 9.5)) * 0.32;
          targetRotY = Math.sin(t * 6.5) * 0.48;
          targetRightArmZ = -1.15 + Math.sin(t * 14) * 0.35;
          targetLeftArmZ = 1.15 - Math.sin(t * 14) * 0.35;
          tailSpeed = 16;
          tailAmp = 0.56;
        } else if (po === 'wave') {
          targetRightArmZ = -1.25 + Math.sin(t * 11) * 0.38;
          targetHeadRotZ = -0.10;
          tailSpeed = 6.5;
          tailAmp = 0.35;
        } else if (po === 'sleep' || m === 'sleepy') {
          targetHeadRotX = 0.24;
          targetScaleY = 0.94 + Math.sin(t * 1.4) * 0.022;
          tailAmp = 0.05;
        }
      }

      rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, targetY, 10, dt);
      rig.bodyGroup.scale.y = THREE.MathUtils.damp(rig.bodyGroup.scale.y, targetScaleY, 12, dt);
      rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetRotY, 6, dt);
      rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targetHeadRotX, 8, dt);
      rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, targetHeadRotZ, 7, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetRightArmZ, 10, dt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, targetLeftArmZ, 10, dt);

      if (rig.tailGroup && !rm) {
        rig.tailGroup.rotation.y = Math.sin(t * tailSpeed) * tailAmp;
      }
      if (rig.leftEar && rig.rightEar && !rm) {
        const earTwitch = Math.sin(t * 1.8) * 0.05;
        rig.leftEar.rotation.x = earTwitch;
        rig.rightEar.rotation.x = -earTwitch * 0.6;
      }
      if (rig.trunk && !rm) {
        rig.trunk.rotation.x = Math.sin(t * 1.9) * 0.12;
      }
      if (rig.halo && !rm) {
        rig.halo.position.y = 0.86 + Math.sin(t * 2.8) * 0.04;
      }

      renderer.render(scene, camera);

      if (!softGl && !rm) {
        raf = window.requestAnimationFrame(animate);
      } else if (softGl && !rm) {
        // Gentle paced updates on software GL so browser stays snappy
        raf = window.requestAnimationFrame(() => {
          if (!disposed) {
            window.setTimeout(() => {
              if (!disposed) raf = window.requestAnimationFrame(animate);
            }, 90);
          }
        });
      }
    };

    raf = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposeGroup(rig.root);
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
        pose={pose === 'sleep' ? 'nap' : pose}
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
