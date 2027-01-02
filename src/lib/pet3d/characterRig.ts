import * as THREE from 'three';
import type { PetSpecies } from '../streakPet';
import { SPECIES_SPECS, type SpeciesDesignSpec } from './speciesCatalog';
import {
  createBlushTexture,
  createCushionFabricTexture,
  createEyeIrisTexture,
  createPlushBumpTexture,
  createSparkleSpriteTexture,
} from './proceduralTextures';

export interface EyeRig {
  group: THREE.Group;
  pupilGroup: THREE.Group;
  pupilMesh: THREE.Mesh;
  irisMesh: THREE.Mesh;
  upperLid: THREE.Group;
  lowerLid: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
}

export interface SparkleParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
}

export interface ArticulatedPetRig {
  species: PetSpecies;
  spec: SpeciesDesignSpec;
  stage: number;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  chestGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
  baseFootLX: number;
  baseFootRX: number;
  baseFootZ: number;
  baseHeadY: number;
  leftEar: THREE.Group | null;
  leftEarTip: THREE.Group | null;
  rightEar: THREE.Group | null;
  rightEarTip: THREE.Group | null;
  tailBase: THREE.Group | null;
  tailTip: THREE.Group | null;
  leftBrow: THREE.Group;
  rightBrow: THREE.Group;
  eyeLeft: EyeRig;
  eyeRight: EyeRig;
  mouthGroup: THREE.Group;
  mouthArc: THREE.Mesh | null;
  noseGroup: THREE.Group | null;
  cheekLeftMesh: THREE.Mesh;
  cheekRightMesh: THREE.Mesh;
  cheekLeftMat: THREE.MeshBasicMaterial;
  cheekRightMat: THREE.MeshBasicMaterial;
  scarfTailA: THREE.Group | null;
  scarfTailB: THREE.Group | null;
  trunkA: THREE.Group | null;
  trunkB: THREE.Group | null;
  trunkC: THREE.Group | null;
  leftWing: THREE.Group | null;
  rightWing: THREE.Group | null;
  halo: THREE.Group | null;
  yuzuLeaf: THREE.Object3D | null;
  cushionGroup: THREE.Group | null;
  auraRing: THREE.Group | null;
  stageScale: number;
  progressTokens: THREE.Group[];
  floatingPetal: THREE.Mesh;
  parcelGroup: THREE.Group;
  parcelLid: THREE.Group;
  parcelGlow: THREE.Mesh;
  paintMark: THREE.Mesh;
  sparkles: SparkleParticle[];
  textures: THREE.Texture[];
}

function makePearBodyGeometry(): THREE.LatheGeometry {
  // Hand-sculpted appealing pear silhouette: wider plush lower belly, gentle waist tuck, soft neck seat
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.02),
    new THREE.Vector2(0.46, 0.14),
    new THREE.Vector2(0.55, 0.34),
    new THREE.Vector2(0.54, 0.54),
    new THREE.Vector2(0.46, 0.72),
    new THREE.Vector2(0.36, 0.86),
    new THREE.Vector2(0.24, 0.94),
    new THREE.Vector2(0.0, 0.96),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

function makeSculptedHeadGeometry(): THREE.LatheGeometry {
  // Soft cheek-fullness silhouette: fuller lower cheeks, gentle tapered crown
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.44),
    new THREE.Vector2(0.28, -0.40),
    new THREE.Vector2(0.49, -0.24),
    new THREE.Vector2(0.57, -0.05),
    new THREE.Vector2(0.55, 0.16),
    new THREE.Vector2(0.47, 0.34),
    new THREE.Vector2(0.32, 0.47),
    new THREE.Vector2(0.14, 0.53),
    new THREE.Vector2(0.0, 0.54),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

function makePlushEarGeometry(height = 0.46, baseWidth = 0.19): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(baseWidth * 0.95, 0.04),
    new THREE.Vector2(baseWidth, height * 0.24),
    new THREE.Vector2(baseWidth * 0.78, height * 0.58),
    new THREE.Vector2(baseWidth * 0.40, height * 0.84),
    new THREE.Vector2(0.025, height * 0.98),
    new THREE.Vector2(0.0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.0, 1.0, 0.52);
  geo.computeVertexNormals();
  return geo;
}

function makeCurvedTailTube(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusMid: number,
  radiusEnd: number,
  tubularSegments = 22
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1, 14, false);
  const pos = geo.attributes.position;
  const ringVerts = 15;
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const r =
      t < 0.5
        ? THREE.MathUtils.lerp(radiusStart, radiusMid, t * 2)
        : THREE.MathUtils.lerp(radiusMid, radiusEnd, (t - 0.5) * 2);
    for (let j = 0; j < ringVerts; j++) {
      const idx = i * ringVerts + j;
      const vx = pos.getX(idx) - center.x;
      const vy = pos.getY(idx) - center.y;
      const vz = pos.getZ(idx) - center.z;
      pos.setXYZ(idx, center.x + vx * r, center.y + vy * r, center.z + vz * r);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeCurvedEyeCap(radius: number, thetaMax = 1.05, segments = 28): THREE.BufferGeometry {
  // Spherical front dome cap with distortion-free planar radial UVs pointing along +Z
  const geo = new THREE.SphereGeometry(radius, segments, 18, 0, Math.PI * 2, 0, thetaMax);
  geo.rotateX(Math.PI / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const maxR = Math.max(0.0001, radius * Math.sin(thetaMax));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, x / maxR * 0.5 + 0.5, y / maxR * 0.5 + 0.5);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makePlushMaterial(
  color: number,
  roughness: number,
  sheen: number,
  bumpMap: THREE.Texture,
  bumpScale = 0.0085
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: Math.max(0.8, roughness),
    metalness: 0.0,
    sheen: Math.min(0.36, sheen * 0.48),
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xf7efe4), 0.18),
    bumpMap,
    bumpScale,
  });
}

function makeSmoothSkinMaterial(color: number, roughness = 0.58): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: Math.max(0.56, roughness),
    metalness: 0.0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.55,
  });
}

function makeGlossNoseMaterial(color: number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.24,
    metalness: 0.02,
    clearcoat: 0.6,
    clearcoatRoughness: 0.18,
  });
}

function makeGoldMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xd4a948,
    roughness: 0.28,
    metalness: 0.86,
    clearcoat: 0.22,
    clearcoatRoughness: 0.24,
  });
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildArticulatedPetRig(
  species: PetSpecies,
  stage: number,
  showCushion: boolean,
  maxAnisotropy = 4
): ArticulatedPetRig {
  const spec = SPECIES_SPECS[species] || SPECIES_SPECS.fox;
  const p = spec.palette;

  const plushBump = createPlushBumpTexture();
  plushBump.anisotropy = maxAnisotropy;
  const irisTex = createEyeIrisTexture(p.iris, p.irisEdge, p.irisGlow);
  irisTex.anisotropy = maxAnisotropy;
  const blushTex = createBlushTexture(p.cheek);
  const sparkleTex = createSparkleSpriteTexture();
  const textures: THREE.Texture[] = [plushBump, irisTex, blushTex, sparkleTex];

  const isSleek = p.sheen < 0.35;
  const furMat = isSleek
    ? makeSmoothSkinMaterial(p.body, p.bodyRoughness)
    : makePlushMaterial(p.body, p.bodyRoughness, p.sheen, plushBump, 0.009);
  const secondaryMat = isSleek
    ? makeSmoothSkinMaterial(p.bodySecondary ?? p.body, Math.min(0.95, p.bodyRoughness + 0.06))
    : makePlushMaterial(p.bodySecondary ?? p.body, Math.min(0.95, p.bodyRoughness + 0.04), p.sheen * 0.85, plushBump, 0.0085);
  const bellyMat = isSleek
    ? makeSmoothSkinMaterial(p.belly, Math.min(0.96, p.bodyRoughness + 0.14))
    : makePlushMaterial(p.belly, 0.95, Math.max(0.28, p.sheen * 0.75), plushBump, 0.0075);
  const accentMat = makePlushMaterial(p.accent, Math.max(0.76, p.bodyRoughness - 0.02), p.sheen * 0.65, plushBump, 0.008);
  const innerEarMat = makePlushMaterial(p.innerEar, 0.92, 0.4, plushBump, 0.006);
  const eyelidMat = isSleek
    ? makeSmoothSkinMaterial(p.eyelid ?? p.body, p.bodyRoughness + 0.05)
    : makePlushMaterial(p.eyelid ?? p.body, p.bodyRoughness, p.sheen * 0.72, plushBump, 0.006);
  const browMat = makePlushMaterial(p.brow ?? p.accent, 0.88, 0.4, plushBump, 0.006);
  const noseMat = makeGlossNoseMaterial(p.nose);
  const goldMat = makeGoldMaterial();

  const root = new THREE.Group();

  // Optional woven bouclé studio resting cushion with stitched trim
  let cushionGroup: THREE.Group | null = null;
  if (showCushion) {
    cushionGroup = new THREE.Group();
    const cushionTex = createCushionFabricTexture();
    cushionTex.anisotropy = maxAnisotropy;
    textures.push(cushionTex);
    const baseMat = new THREE.MeshPhysicalMaterial({
      map: cushionTex,
      roughness: 0.94,
      metalness: 0,
      sheen: 0.5,
      sheenColor: new THREE.Color(0x63a682),
    });
    const cushion = addMesh(cushionGroup, new THREE.CylinderGeometry(0.96, 1.08, 0.2, 40), baseMat, 0, -0.1, 0, false);
    cushion.receiveShadow = true;
    const topPuff = addMesh(cushionGroup, new THREE.SphereGeometry(0.96, 36, 18), baseMat, 0, -0.05, 0, false);
    topPuff.scale.set(1, 0.14, 1);
    const piping = addMesh(
      cushionGroup,
      new THREE.TorusGeometry(0.96, 0.055, 14, 48),
      new THREE.MeshPhysicalMaterial({ color: 0x3b634d, roughness: 0.82, sheen: 0.45 }),
      0,
      0.0,
      0,
      false
    );
    piping.rotation.x = Math.PI / 2;
    root.add(cushionGroup);
  }

  // Growth stage proportions (grounded at y=0 across all 5 permanent stages!)
  const clampedStage = Math.max(1, Math.min(5, Math.round(stage)));
  const stageScale =
    clampedStage === 1 ? 0.66 : clampedStage === 2 ? 0.76 : clampedStage === 3 ? 0.85 : clampedStage === 4 ? 0.94 : 1.0;
  const headScaleFactor =
    clampedStage === 1 ? 1.18 : clampedStage === 2 ? 1.10 : clampedStage === 3 ? 1.03 : clampedStage === 4 ? 0.98 : 0.95;
  const limbScaleFactor =
    clampedStage === 1 ? 0.74 : clampedStage === 2 ? 0.86 : clampedStage === 3 ? 0.95 : clampedStage === 4 ? 1.0 : 1.05;
  const featureGrowth =
    clampedStage === 1 ? 0.68 : clampedStage === 2 ? 0.82 : clampedStage === 3 ? 0.98 : clampedStage === 4 ? 1.12 : 1.24;

  // Body hierarchy pivoted cleanly at ground contact so squash-stretch & growth ALWAYS hug the ground!
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = showCushion ? 0.03 : 0.0;
  bodyGroup.scale.setScalar(stageScale);
  root.add(bodyGroup);

  // Stage 1 (Newborn): tiny cozy nest eggshell & leaf bud resting beside its feet
  if (clampedStage === 1) {
    const nestProp = new THREE.Group();
    nestProp.position.set(0.76, 0.04, 0.14);
    const eggMat = new THREE.MeshPhysicalMaterial({ color: 0xf7efe4, roughness: 0.78, sheen: 0.2 });
    const egg = addMesh(nestProp, new THREE.SphereGeometry(0.18, 18, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), eggMat, 0, 0.14, 0);
    egg.rotation.z = -0.25;
    const leafMat = new THREE.MeshPhysicalMaterial({ color: 0x4ea86d, roughness: 0.62, sheen: 0.28 });
    const leaf = addMesh(nestProp, new THREE.SphereGeometry(0.12, 12, 10), leafMat, -0.18, 0.06, -0.06, false);
    leaf.scale.set(1.4, 0.28, 0.72);
    leaf.rotation.z = 0.35;
    bodyGroup.add(nestProp);
  }

  const chestGroup = new THREE.Group();
  bodyGroup.add(chestGroup);

  // Sculpted pear torso
  const torso = addMesh(chestGroup, makePearBodyGeometry(), furMat, 0, 0.0, 0);
  torso.scale.set(spec.bodyShape.width, spec.bodyShape.height, spec.bodyShape.depth);

  // Soft plush tummy patch hugging torso curve
  const tummy = addMesh(
    chestGroup,
    new THREE.SphereGeometry(0.39, 28, 22),
    bellyMat,
    0,
    0.42 * spec.bodyShape.height,
    0.27 * spec.bodyShape.depth,
    false
  );
  tummy.scale.set(0.94 * spec.bodyShape.bellyScale, 1.02 * spec.bodyShape.height, 0.62);

  // Optional chest fluff tuft (fox / wolf / shiba / redpanda)
  if (spec.hasChestTuft) {
    const tuftL = addMesh(chestGroup, new THREE.SphereGeometry(0.14, 16, 12), bellyMat, -0.1, 0.72, 0.34, false);
    tuftL.scale.set(0.95, 1.25, 0.65);
    const tuftR = addMesh(chestGroup, new THREE.SphereGeometry(0.14, 16, 12), bellyMat, 0.1, 0.72, 0.34, false);
    tuftR.scale.set(0.95, 1.25, 0.65);
    const tuftC = addMesh(chestGroup, new THREE.SphereGeometry(0.15, 16, 12), bellyMat, 0, 0.69, 0.37, false);
    tuftC.scale.set(1.0, 1.32, 0.68);
  }

  // Sitting feet with soft paw pads & toe beans
  const makeFoot = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.27 * spec.bodyShape.width, 0.12, 0.26 * spec.bodyShape.depth);
    const footColor = species === 'duck' || species === 'penguin' ? noseMat : furMat;
    const foot = addMesh(g, new THREE.SphereGeometry(0.185, 22, 16), footColor, 0, 0, 0.08);
    foot.scale.set(spec.isBird ? 1.15 : 0.96, spec.isBird ? 0.45 : 0.68, spec.isBird ? 1.45 : 1.32);

    if (!spec.isBird && species !== 'dolphin') {
      // Main paw pad + 3 tiny toe beans
      const padMat = innerEarMat;
      const pad = addMesh(g, new THREE.SphereGeometry(0.085, 12, 10), padMat, 0, -0.015, 0.27, false);
      pad.scale.set(1.05, 0.75, 0.35);
      for (let t = -1; t <= 1; t++) {
        const toe = addMesh(g, new THREE.SphereGeometry(0.036, 10, 8), padMat, t * 0.068, 0.055, 0.28, false);
        toe.scale.set(0.9, 1.0, 0.45);
      }
    }
    return g;
  };
  const leftFoot = makeFoot(-1);
  const rightFoot = makeFoot(1);
  // Baby stage stands slightly wider for adorable balance; newborn limbs are nubby
  const footSpread = clampedStage === 2 ? 1.14 : clampedStage === 1 ? 0.94 : 1.0;
  leftFoot.position.x *= footSpread;
  rightFoot.position.x *= footSpread;
  leftFoot.scale.setScalar(limbScaleFactor);
  rightFoot.scale.setScalar(limbScaleFactor);
  const baseFootLX = leftFoot.position.x;
  const baseFootRX = rightFoot.position.x;
  const baseFootZ = leftFoot.position.z;
  bodyGroup.add(leftFoot, rightFoot);

  // Articulated arms / flippers / wings with distal hand/paw pivots (for 2-frame drag flick & dexterity!)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.48 * spec.bodyShape.width, 0.62 * spec.bodyShape.height, 0.08);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.48 * spec.bodyShape.width, 0.62 * spec.bodyShape.height, 0.08);
  leftArm.scale.setScalar(limbScaleFactor);
  rightArm.scale.setScalar(limbScaleFactor);

  const leftHand = new THREE.Group();
  leftHand.position.set(-0.07, -0.24, 0.22);
  const rightHand = new THREE.Group();
  rightHand.position.set(0.07, -0.24, 0.22);

  if (spec.isBird) {
    const wingCurveL = makeCurvedTailTube(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.14, -0.14, 0.02), new THREE.Vector3(-0.08, -0.34, 0.05)],
      0.16,
      0.18,
      0.08,
      14
    );
    const wingMat = species === 'penguin' || species === 'toucan' ? furMat : accentMat;
    const wl = addMesh(leftArm, wingCurveL, wingMat, 0, 0, 0);
    wl.scale.set(0.65, 1, 1.15);
    const wr = addMesh(rightArm, wingCurveL.clone(), wingMat, 0, 0, 0);
    wr.scale.set(-0.65, 1, 1.15);
    leftHand.position.set(-0.08, -0.32, 0.05);
    rightHand.position.set(0.08, -0.32, 0.05);
  } else {
    const armCurve = new THREE.CapsuleGeometry(0.115, 0.22, 10, 16);
    const la = addMesh(leftArm, armCurve, furMat, -0.04, -0.14, 0.12);
    la.rotation.set(-0.48, 0, 0.28);
    const ra = addMesh(rightArm, armCurve.clone(), furMat, 0.04, -0.14, 0.12);
    ra.rotation.set(-0.48, 0, -0.28);
    // Tiny paw pads nested inside distal hand pivots for gentle wrist flick
    addMesh(leftHand, new THREE.SphereGeometry(0.068, 12, 10), innerEarMat, 0, 0, 0, false).scale.set(1, 0.9, 0.5);
    addMesh(rightHand, new THREE.SphereGeometry(0.068, 12, 10), innerEarMat, 0, 0, 0, false).scale.set(1, 0.9, 0.5);
  }
  leftArm.add(leftHand);
  rightArm.add(rightHand);
  chestGroup.add(leftArm, rightArm);

  // Dragon articulated mini wings
  let leftWing: THREE.Group | null = null;
  let rightWing: THREE.Group | null = null;
  if (spec.hasWings === 'dragon') {
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.28, 0.28, 0.52, 0.22);
    wingShape.quadraticCurveTo(0.38, 0.06, 0.44, -0.06);
    wingShape.quadraticCurveTo(0.28, -0.02, 0.24, -0.14);
    wingShape.quadraticCurveTo(0.12, -0.04, 0, -0.06);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    const membraneMat = new THREE.MeshPhysicalMaterial({
      color: p.accent,
      roughness: 0.62,
      sheen: 0.2,
      emissive: new THREE.Color(p.accent),
      emissiveIntensity: 0.02,
    });
    leftWing = new THREE.Group();
    leftWing.position.set(-0.26, 0.72, -0.34);
    leftWing.rotation.set(0.15, 0.42, 0.18);
    const lwm = addMesh(leftWing, wingGeo, membraneMat);
    lwm.scale.x = -1;

    rightWing = new THREE.Group();
    rightWing.position.set(0.26, 0.72, -0.34);
    rightWing.rotation.set(0.15, -0.42, -0.18);
    addMesh(rightWing, wingGeo.clone(), membraneMat);
    leftWing.scale.setScalar(featureGrowth);
    rightWing.scale.setScalar(featureGrowth);
    chestGroup.add(leftWing, rightWing);
  }

  // Dolphin dorsal fin
  if (spec.hasDorsalFin) {
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.quadraticCurveTo(0.06, 0.26, -0.14, 0.32);
    finShape.quadraticCurveTo(-0.08, 0.12, -0.22, 0);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    const fin = addMesh(chestGroup, finGeo, accentMat, -0.02, 0.62, -0.34);
    fin.rotation.y = Math.PI / 2;
  }

  // Articulated 2-joint tails via CatmullRom TubeGeometry
  let tailBase: THREE.Group | null = null;
  let tailTip: THREE.Group | null = null;
  const tailTipMat = makePlushMaterial(p.tailTip ?? p.belly, 0.9, Math.max(0.55, p.sheen), plushBump, 0.012);

  if (spec.tailStyle !== 'none') {
    tailBase = new THREE.Group();
    tailBase.position.set(0, 0.26, -0.40 * spec.bodyShape.depth);
    tailTip = new THREE.Group();

    if (spec.tailStyle === 'bushy') {
      const baseGeo = makeCurvedTailTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.04, 0.12, -0.24), new THREE.Vector3(0.08, 0.30, -0.38)],
        0.10,
        0.22,
        0.16,
        20
      );
      addMesh(tailBase, baseGeo, furMat);
      tailTip.position.set(0.08, 0.30, -0.38);
      const tipGeo = makeCurvedTailTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.04, 0.16, -0.08), new THREE.Vector3(0.06, 0.28, -0.02)],
        0.16,
        0.13,
        0.04,
        14
      );
      addMesh(tailTip, tipGeo, tailTipMat);
      tailBase.add(tailTip);
    } else if (spec.tailStyle === 'ringed') {
      const baseGeo = makeCurvedTailTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.1, -0.22), new THREE.Vector3(0, 0.28, -0.36)],
        0.12,
        0.16,
        0.15,
        20
      );
      addMesh(tailBase, baseGeo, furMat);
      // Signature dark stripes
      for (const frac of [0.35, 0.72]) {
        const ring = addMesh(tailBase, new THREE.TorusGeometry(0.145, 0.036, 10, 20), accentMat, 0, frac * 0.32, -frac * 0.42);
        ring.rotation.x = 0.8;
      }
      tailTip.position.set(0, 0.28, -0.36);
      const tip = addMesh(tailTip, new THREE.SphereGeometry(0.14, 16, 12), tailTipMat, 0, 0.08, -0.04);
      tip.scale.set(0.95, 1.35, 0.95);
      tailBase.add(tailTip);
    } else if (spec.tailStyle === 'curly') {
      const baseGeo = makeCurvedTailTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.14, -0.22), new THREE.Vector3(0.04, 0.36, -0.24)],
        0.09,
        0.12,
        0.11,
        18
      );
      addMesh(tailBase, baseGeo, furMat);
      tailTip.position.set(0.04, 0.36, -0.24);
      const tipGeo = makeCurvedTailTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.02, 0.16, 0.04), new THREE.Vector3(0.0, 0.20, 0.18)],
        0.11,
        0.095,
        0.05,
        14
      );
      addMesh(tailTip, tipGeo, species === 'cat' ? tailTipMat : bellyMat);
      tailBase.add(tailTip);
    } else if (spec.tailStyle === 'dragon') {
      const baseGeo = makeCurvedTailTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.05, -0.24), new THREE.Vector3(0, 0.14, -0.44)],
        0.14,
        0.11,
        0.075,
        18
      );
      addMesh(tailBase, baseGeo, furMat);
      tailTip.position.set(0, 0.14, -0.44);
      const spade = new THREE.Shape();
      spade.moveTo(0, 0);
      spade.quadraticCurveTo(0.14, 0.06, 0, 0.24);
      spade.quadraticCurveTo(-0.14, 0.06, 0, 0);
      const spadeGeo = new THREE.ExtrudeGeometry(spade, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 });
      const sm = addMesh(tailTip, spadeGeo, accentMat, 0, 0, -0.02);
      sm.rotation.x = -Math.PI / 2 + 0.45;
      tailBase.add(tailTip);
    } else if (spec.tailStyle === 'fluke') {
      const baseGeo = makeCurvedTailTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.06, -0.24), new THREE.Vector3(0, 0.16, -0.42)],
        0.14,
        0.09,
        0.06,
        16
      );
      addMesh(tailBase, baseGeo, furMat);
      tailTip.position.set(0, 0.16, -0.42);
      const flukeShape = new THREE.Shape();
      flukeShape.moveTo(0, 0);
      flukeShape.quadraticCurveTo(0.24, 0.04, 0.30, -0.14);
      flukeShape.quadraticCurveTo(0.12, -0.08, 0, -0.02);
      flukeShape.quadraticCurveTo(-0.12, -0.08, -0.30, -0.14);
      flukeShape.quadraticCurveTo(-0.24, 0.04, 0, 0);
      const flukeGeo = new THREE.ExtrudeGeometry(flukeShape, { depth: 0.036, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 });
      const fm = addMesh(tailTip, flukeGeo, accentMat, 0, 0, -0.018);
      fm.rotation.x = Math.PI / 2 - 0.15;
      tailBase.add(tailTip);
    } else if (spec.tailStyle === 'puff') {
      addMesh(tailBase, new THREE.SphereGeometry(0.19, 20, 16), bellyMat, 0, 0.04, -0.05);
      tailTip = null;
    } else if (spec.tailStyle === 'tuft') {
      const baseGeo = makeCurvedTailTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.10, -0.22), new THREE.Vector3(0, 0.24, -0.30)],
        0.06,
        0.05,
        0.045,
        14
      );
      addMesh(tailBase, baseGeo, furMat);
      tailTip.position.set(0, 0.24, -0.30);
      addMesh(tailTip, new THREE.SphereGeometry(0.11, 14, 12), accentMat, 0, 0.05, -0.02).scale.set(0.85, 1.35, 0.85);
      tailBase.add(tailTip);
    } else if (spec.tailStyle === 'otter') {
      const baseGeo = makeCurvedTailTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.04, -0.28), new THREE.Vector3(0, 0.08, -0.52)],
        0.18,
        0.14,
        0.05,
        18
      );
      addMesh(tailBase, baseGeo, furMat);
      tailTip = null;
    } else if (spec.tailStyle === 'bird') {
      const tailGeo = new THREE.SphereGeometry(0.14, 14, 12);
      const t = addMesh(tailBase, tailGeo, accentMat, 0, 0.06, -0.08);
      t.scale.set(1.25, 0.45, 1.35);
      t.rotation.x = 0.25;
      tailTip = null;
    }
    tailBase.scale.setScalar(featureGrowth);
    bodyGroup.add(tailBase);
  }

  // Head group pivoted naturally at top of torso/neck — baby proportions scale head up on younger stages
  const baseHeadY = spec.headShape.yOffset * spec.bodyShape.height;
  const headGroup = new THREE.Group();
  headGroup.position.set(0, baseHeadY, 0.04);
  headGroup.scale.setScalar(headScaleFactor);
  chestGroup.add(headGroup);

  const cranium = addMesh(headGroup, makeSculptedHeadGeometry(), furMat, 0, 0.02, 0);
  cranium.scale.set(spec.headShape.width, spec.headShape.height, spec.headShape.depth);

  // Soft cheek fur tufts for feline/canine silhouettes
  if (spec.earStyle === 'pointed' && species !== 'raccoon') {
    const cheekL = addMesh(headGroup, new THREE.SphereGeometry(0.18, 16, 12), bellyMat, -0.44, -0.14, 0.20, false);
    cheekL.scale.set(1.15, 0.65, 0.68);
    const cheekR = addMesh(headGroup, new THREE.SphereGeometry(0.18, 16, 12), bellyMat, 0.44, -0.14, 0.20, false);
    cheekR.scale.set(1.15, 0.65, 0.68);
  }

  // Lion lush multi-layered mane
  if (spec.hasMane) {
    const maneMat = accentMat;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 === 0 ? 0.52 : 0.48;
      const m = addMesh(
        headGroup,
        new THREE.SphereGeometry(0.22 + (i % 2 === 0 ? 0.03 : 0), 16, 14),
        maneMat,
        Math.cos(a) * r,
        Math.sin(a) * r + 0.02,
        -0.12 - (i % 2) * 0.04
      );
      m.scale.set(0.95, 0.95, 0.78);
    }
  }

  // Hedgehog soft quill hood
  if (spec.hasQuills) {
    for (let row = 0; row < 2; row++) {
      for (let i = -3; i <= 3; i++) {
        const q = addMesh(
          headGroup,
          new THREE.ConeGeometry(0.14, 0.34, 10),
          row === 0 ? accentMat : secondaryMat,
          i * 0.17,
          0.38 - Math.abs(i) * 0.06 - row * 0.14,
          -0.28 - row * 0.12
        );
        q.rotation.set(-0.95 - row * 0.2, 0, -i * 0.22);
      }
    }
  }

  // Snow tiger soft forehead & cheek stripes
  if (spec.hasStripes) {
    for (let i = -1; i <= 1; i++) {
      const st = addMesh(headGroup, new THREE.SphereGeometry(0.08, 10, 8), accentMat, i * 0.12, 0.36 - Math.abs(i) * 0.03, 0.39, false);
      st.scale.set(0.32, 1.35, 0.25);
    }
    for (const s of [-1, 1]) {
      const cs = addMesh(headGroup, new THREE.SphereGeometry(0.09, 10, 8), accentMat, s * 0.45, -0.02, 0.33, false);
      cs.scale.set(1.2, 0.32, 0.35);
      cs.rotation.z = s * -0.18;
    }
  }

  // Capybara iconic zen yuzu orange + bent stem + leaf
  let yuzuLeaf: THREE.Object3D | null = null;
  if (spec.hasYuzu) {
    const yuzuMat = new THREE.MeshPhysicalMaterial({ color: 0xf6a128, roughness: 0.44, clearcoat: 0.25 });
    const yuzu = addMesh(headGroup, new THREE.SphereGeometry(0.155, 20, 16), yuzuMat, 0, 0.62, 0.02);
    yuzu.scale.set(1.08, 0.92, 1.08);
    const stem = addMesh(headGroup, new THREE.CylinderGeometry(0.015, 0.02, 0.08, 8), accentMat, 0, 0.77, 0.02, false);
    stem.rotation.z = -0.18;
    yuzuLeaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 10),
      new THREE.MeshPhysicalMaterial({ color: 0x3ea454, roughness: 0.56, sheen: 0.3 })
    );
    yuzuLeaf.scale.set(1.35, 0.24, 0.65);
    yuzuLeaf.position.set(0.075, 0.78, 0.03);
    yuzuLeaf.rotation.z = 0.42;
    headGroup.add(yuzuLeaf);
  }

  // Facial discs / masks / snouts
  let noseGroup: THREE.Group | null = new THREE.Group();
  let trunkA: THREE.Group | null = null;
  let trunkB: THREE.Group | null = null;
  let trunkC: THREE.Group | null = null;
  const mouthGroup = new THREE.Group();
  let mouthArc: THREE.Mesh | null = null;

  if (spec.snoutStyle === 'owl_disc') {
    for (const s of [-1, 1]) {
      const d = addMesh(headGroup, new THREE.SphereGeometry(0.28, 22, 18), bellyMat, s * 0.17, 0.06, 0.38, false);
      d.scale.set(0.96, 0.92, 0.42);
    }
    const beak = addMesh(noseGroup, new THREE.ConeGeometry(0.078, 0.16, 12), noseMat, 0, -0.05, 0.52, false);
    beak.rotation.x = Math.PI / 2 + 0.32;
    headGroup.add(noseGroup);
  } else if (spec.snoutStyle === 'mask') {
    for (const s of [-1, 1]) {
      const m = addMesh(headGroup, new THREE.SphereGeometry(0.24, 18, 14), accentMat, s * 0.22, 0.09, 0.39, false);
      m.scale.set(1.14, 0.74, 0.44);
    }
    const muz = addMesh(headGroup, new THREE.SphereGeometry(0.24, 22, 18), bellyMat, 0, -0.12, 0.43, false);
    muz.scale.set(1.18, 0.76, 0.74);
    addMesh(noseGroup, new THREE.SphereGeometry(0.068, 16, 12), noseMat, 0, -0.06, 0.60, false).scale.set(1.28, 0.85, 0.8);
    headGroup.add(noseGroup);
  } else if (spec.snoutStyle === 'beak_toucan') {
    const beakGeo = makeCurvedTailTube(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.02, 0.22), new THREE.Vector3(0, -0.09, 0.44)],
      0.145,
      0.12,
      0.04,
      18
    );
    addMesh(noseGroup, beakGeo, makeGlossNoseMaterial(0xf28b22), 0, -0.03, 0.42, false);
    addMesh(noseGroup, new THREE.SphereGeometry(0.055, 14, 10), makeGlossNoseMaterial(0x1f2429), 0, -0.11, 0.85, false);
    headGroup.add(noseGroup);
  } else if (spec.snoutStyle === 'beak_duck') {
    const bill = addMesh(noseGroup, new THREE.SphereGeometry(0.115, 18, 14), noseMat, 0, -0.09, 0.50, false);
    bill.scale.set(1.65, 0.46, 1.35);
    const lowerBill = addMesh(noseGroup, new THREE.SphereGeometry(0.09, 14, 10), new THREE.MeshPhysicalMaterial({ color: 0xd97316, roughness: 0.25 }), 0, -0.13, 0.48, false);
    lowerBill.scale.set(1.38, 0.34, 1.15);
    headGroup.add(noseGroup);
  } else if (spec.snoutStyle === 'beak_short') {
    const beak = addMesh(noseGroup, new THREE.ConeGeometry(0.095, 0.22, 16), noseMat, 0, -0.08, 0.52, false);
    beak.rotation.x = Math.PI / 2 + 0.14;
    headGroup.add(noseGroup);
  } else if (spec.snoutStyle === 'elephant_trunk') {
    trunkA = new THREE.Group();
    trunkA.position.set(0, -0.06, 0.46);
    addMesh(trunkA, new THREE.CapsuleGeometry(0.105, 0.14, 8, 14), furMat, 0, -0.06, 0.08).rotation.x = 0.55;
    trunkB = new THREE.Group();
    trunkB.position.set(0, -0.14, 0.17);
    addMesh(trunkB, new THREE.CapsuleGeometry(0.088, 0.14, 8, 14), furMat, 0, -0.06, 0.07).rotation.x = 0.85;
    trunkC = new THREE.Group();
    trunkC.position.set(0, -0.12, 0.14);
    addMesh(trunkC, new THREE.SphereGeometry(0.088, 14, 12), innerEarMat, 0, 0.02, 0.04, false).scale.set(0.95, 0.85, 0.82);
    trunkB.add(trunkC);
    trunkA.add(trunkB);
    headGroup.add(trunkA);
    noseGroup = null;
  } else if (spec.snoutStyle === 'capybara') {
    const muz = addMesh(headGroup, new THREE.SphereGeometry(0.28, 22, 18), accentMat, 0, -0.08, 0.44, false);
    muz.scale.set(1.06, 0.82, 0.92);
    addMesh(noseGroup, new THREE.SphereGeometry(0.062, 14, 12), noseMat, 0, -0.02, 0.68, false).scale.set(1.4, 0.82, 0.72);
    headGroup.add(noseGroup);
  } else if (spec.snoutStyle === 'dolphin') {
    const ros = addMesh(headGroup, new THREE.CapsuleGeometry(0.11, 0.24, 10, 16), furMat, 0, -0.10, 0.52, false);
    ros.rotation.x = Math.PI / 2;
    ros.scale.set(1.0, 1.0, 0.72);
    noseGroup = null;
  } else if (spec.snoutStyle === 'frog') {
    // Soft inflated vocal pouch highlight
    const pouch = addMesh(headGroup, new THREE.SphereGeometry(0.32, 20, 16), bellyMat, 0, -0.22, 0.28, false);
    pouch.scale.set(1.25, 0.68, 0.75);
    // Tiny nostrils
    addMesh(noseGroup, new THREE.SphereGeometry(0.026, 10, 8), noseMat, -0.07, -0.01, 0.52, false);
    addMesh(noseGroup, new THREE.SphereGeometry(0.026, 10, 8), noseMat, 0.07, -0.01, 0.52, false);
    headGroup.add(noseGroup);
  } else if (spec.snoutStyle !== 'none') {
    const muz = addMesh(headGroup, new THREE.SphereGeometry(0.195, 24, 18), bellyMat, 0, -0.185, 0.42, false);
    muz.scale.set(spec.snoutStyle === 'cat' ? 1.04 : 1.08, spec.snoutStyle === 'cat' ? 0.58 : 0.64, 0.68);
    addMesh(noseGroup, new THREE.SphereGeometry(0.048, 16, 12), noseMat, 0, -0.132, 0.566, false).scale.set(
      spec.snoutStyle === 'cat' ? 1.15 : 1.18,
      0.78,
      0.76
    );
    headGroup.add(noseGroup);
  } else {
    noseGroup = null;
  }

  // Sweet, tiny shy mouth seated flush below the delicate button nose
  if (!spec.isBird && spec.snoutStyle !== 'elephant_trunk' && spec.snoutStyle !== 'dolphin') {
    const isSoftSmile = spec.snoutStyle === 'capybara' || spec.snoutStyle === 'frog' || spec.snoutStyle === 'none';
    const mouthZ =
      spec.snoutStyle === 'capybara'
        ? 0.675
        : spec.snoutStyle === 'frog'
          ? 0.465
          : spec.snoutStyle === 'none'
            ? 0.445
            : 0.535;
    const mouthY =
      spec.snoutStyle === 'capybara' ? -0.175 : spec.snoutStyle === 'frog' ? -0.135 : spec.snoutStyle === 'none' ? -0.18 : -0.192;
    mouthGroup.position.set(0, mouthY, mouthZ);
    const curve = isSoftSmile
      ? new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.062, 0.012, -0.014),
          new THREE.Vector3(0, -0.016, 0.008),
          new THREE.Vector3(0.062, 0.012, -0.014),
        ])
      : new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.056, 0.004, -0.014),
          new THREE.Vector3(-0.03, -0.015, 0.004),
          new THREE.Vector3(0, 0.007, 0.012),
          new THREE.Vector3(0.03, -0.015, 0.004),
          new THREE.Vector3(0.056, 0.004, -0.014),
        ]);
    mouthArc = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 20, 0.011, 8, false),
      new THREE.MeshBasicMaterial({ color: 0x3b2620 })
    );
    mouthGroup.add(mouthArc);
    headGroup.add(mouthGroup);
  }

  // Sculpted Ears / Horns / Axolotl feathery gills
  let leftEar: THREE.Group | null = null;
  let leftEarTip: THREE.Group | null = null;
  let rightEar: THREE.Group | null = null;
  let rightEarTip: THREE.Group | null = null;

  if (spec.earStyle === 'pointed') {
    const earGeo = makePlushEarGeometry(0.46, 0.19);
    const inGeo = makePlushEarGeometry(0.32, 0.11);
    leftEar = new THREE.Group();
    leftEar.position.set(-0.34, 0.38, 0.02);
    leftEar.rotation.z = 0.34;
    addMesh(leftEar, earGeo, furMat);
    addMesh(leftEar, inGeo, innerEarMat, 0, 0.05, 0.055, false);
    leftEarTip = new THREE.Group();
    leftEarTip.position.set(0, 0.28, 0);
    leftEar.add(leftEarTip);

    rightEar = new THREE.Group();
    rightEar.position.set(0.34, 0.38, 0.02);
    rightEar.rotation.z = -0.34;
    addMesh(rightEar, earGeo.clone(), furMat);
    addMesh(rightEar, inGeo.clone(), innerEarMat, 0, 0.05, 0.055, false);
    rightEarTip = new THREE.Group();
    rightEarTip.position.set(0, 0.28, 0);
    rightEar.add(rightEarTip);
    headGroup.add(leftEar, rightEar);
  } else if (spec.earStyle === 'floppy') {
    // Two-joint springy bunny lop ears!
    const segGeo = new THREE.CapsuleGeometry(0.11, 0.26, 10, 16);
    const buildFlop = (side: -1 | 1) => {
      const base = new THREE.Group();
      base.position.set(side * 0.27, 0.44, 0.0);
      base.rotation.z = -side * 0.22;
      const bMesh = addMesh(base, segGeo.clone(), furMat, side * 0.04, 0.19, 0);
      bMesh.scale.set(0.92, 1, 0.56);
      const tip = new THREE.Group();
      tip.position.set(side * 0.08, 0.36, 0);
      const tMesh = addMesh(tip, segGeo.clone(), furMat, side * 0.02, 0.18, 0);
      tMesh.scale.set(0.84, 0.96, 0.5);
      const pad = addMesh(tip, new THREE.CapsuleGeometry(0.068, 0.22, 8, 12), innerEarMat, side * 0.02, 0.16, 0.04, false);
      pad.scale.set(0.88, 0.96, 0.35);
      base.add(tip);
      return { base, tip };
    };
    const l = buildFlop(-1);
    const r = buildFlop(1);
    leftEar = l.base;
    leftEarTip = l.tip;
    rightEar = r.base;
    rightEarTip = r.tip;
    headGroup.add(leftEar, rightEar);
  } else if (spec.earStyle === 'round' || spec.earStyle === 'wide_round') {
    const er = spec.earStyle === 'wide_round' ? 0.26 : 0.185;
    for (const side of [-1, 1] as const) {
      const eg = new THREE.Group();
      eg.position.set(side * (spec.earStyle === 'wide_round' ? 0.46 : 0.40), 0.34, 0.0);
      const out = addMesh(eg, new THREE.SphereGeometry(er, 20, 16), furMat);
      out.scale.set(1.0, 1.0, 0.52);
      const inn = addMesh(eg, new THREE.SphereGeometry(er * 0.62, 16, 12), innerEarMat, 0, 0, 0.055, false);
      inn.scale.set(1.0, 1.0, 0.36);
      if (side === -1) leftEar = eg;
      else rightEar = eg;
      headGroup.add(eg);
    }
  } else if (spec.earStyle === 'elephant') {
    for (const side of [-1, 1] as const) {
      const eg = new THREE.Group();
      eg.position.set(side * 0.44, 0.08, -0.04);
      const out = addMesh(eg, new THREE.SphereGeometry(0.42, 24, 18), furMat, side * 0.18, 0, 0);
      out.scale.set(0.95, 1.08, 0.26);
      const inn = addMesh(eg, new THREE.SphereGeometry(0.30, 20, 16), innerEarMat, side * 0.16, -0.01, 0.06, false);
      inn.scale.set(0.88, 0.96, 0.18);
      if (side === -1) leftEar = eg;
      else rightEar = eg;
      headGroup.add(eg);
    }
  } else if (spec.earStyle === 'axolotl') {
    leftEar = new THREE.Group();
    rightEar = new THREE.Group();
    const gillMat = new THREE.MeshPhysicalMaterial({
      color: p.accent,
      roughness: 0.64,
      sheen: 0.3,
      emissive: new THREE.Color(p.accent),
      emissiveIntensity: 0.03,
    });
    for (let i = -1; i <= 1; i++) {
      for (const side of [-1, 1] as const) {
        const frond = makeCurvedTailTube(
          [
            new THREE.Vector3(side * 0.46, i * 0.14 + 0.04, -0.02),
            new THREE.Vector3(side * (0.68 + (i === 0 ? 0.06 : 0)), i * 0.18 + 0.06, -0.06),
            new THREE.Vector3(side * (0.80 + (i === 0 ? 0.08 : 0)), i * 0.24 + 0.08, -0.10),
          ],
          0.058,
          0.045,
          0.02,
          12
        );
        addMesh(side === -1 ? leftEar : rightEar, frond, gillMat);
      }
    }
    headGroup.add(leftEar, rightEar);
  } else if (spec.earStyle === 'horns') {
    for (const side of [-1, 1] as const) {
      const hg = new THREE.Group();
      hg.position.set(side * 0.26, 0.42, -0.04);
      const hornGeo = makeCurvedTailTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 0.08, 0.16, -0.04), new THREE.Vector3(side * 0.12, 0.32, -0.10)],
        0.09,
        0.065,
        0.022,
        14
      );
      addMesh(hg, hornGeo, goldMat);
      if (side === -1) leftEar = hg;
      else rightEar = hg;
      headGroup.add(hg);
    }
  } else if (spec.earStyle === 'llama') {
    for (const side of [-1, 1] as const) {
      const lg = new THREE.Group();
      lg.position.set(side * 0.26, 0.44, 0.0);
      addMesh(lg, makePlushEarGeometry(0.42, 0.11), furMat);
      if (side === -1) leftEar = lg;
      else rightEar = lg;
      headGroup.add(lg);
    }
    // Cloud puff tuft on crown
    for (const [ox, oy, oz, rr] of [
      [0, 0.56, 0.05, 0.16],
      [-0.12, 0.52, 0.06, 0.12],
      [0.12, 0.52, 0.06, 0.12],
    ]) {
      addMesh(headGroup, new THREE.SphereGeometry(rr, 14, 12), bellyMat, ox, oy, oz, false);
    }
  } else if (spec.earStyle === 'owl_tuft') {
    for (const side of [-1, 1] as const) {
      const og = new THREE.Group();
      og.position.set(side * 0.34, 0.40, 0.06);
      og.rotation.z = -side * 0.5;
      addMesh(og, makePlushEarGeometry(0.28, 0.11), accentMat);
      if (side === -1) leftEar = og;
      else rightEar = og;
      headGroup.add(og);
    }
  } else if (spec.earStyle === 'duck_tuft') {
    leftEar = new THREE.Group();
    leftEar.position.set(0, 0.52, 0.02);
    addMesh(leftEar, makePlushEarGeometry(0.22, 0.085), furMat, -0.04, 0, 0).rotation.z = 0.24;
    addMesh(leftEar, makePlushEarGeometry(0.16, 0.07), furMat, 0.05, -0.02, 0).rotation.z = -0.35;
    headGroup.add(leftEar);
  }

  // Smooth curved oversized Puss-in-Boots eyeball rig (radial-UV full-iris dome — ZERO floating flat discs or white ring!)
  const makeEye = (side: -1 | 1): EyeRig => {
    const r = spec.eyeStyle.radius;
    if (spec.hasFrogTurrets) {
      addMesh(headGroup, new THREE.SphereGeometry(r * 1.24, 22, 16), furMat, side * spec.eyeStyle.spacing, spec.eyeStyle.yOffset, spec.eyeStyle.zOffset - 0.11);
    }

    const g = new THREE.Group();
    const bx = side * spec.eyeStyle.spacing;
    const by = spec.eyeStyle.yOffset;
    const bz = spec.eyeStyle.zOffset;
    g.position.set(bx, by, bz);
    g.rotation.z = -side * spec.eyeStyle.tiltZ;

    // Iconic oversized round pleading kitten eye orbs
    const eyeScaleX = 1.07;
    const eyeScaleY = 1.11;
    const eyeScaleZ = 0.58;

    // Deep velvety obsidian backing sphere (guarantees ZERO creepy white ring from any angle!)
    const scleraMat = new THREE.MeshStandardMaterial({
      color: 0x150e11,
      roughness: 0.2,
      metalness: 0,
    });
    const sclera = addMesh(g, new THREE.SphereGeometry(r, 28, 22), scleraMat, 0, 0, 0, false);
    sclera.scale.set(eyeScaleX, eyeScaleY, eyeScaleZ);

    // Rotational eye pivot centered at (0, 0, 0) so the giant liquid orb rolls smoothly inside its socket!
    const pupilGroup = new THREE.Group();
    const eyeDomeGeo = makeCurvedEyeCap(r * 1.012, 1.24, 34);
    const irisMat = new THREE.MeshBasicMaterial({
      map: irisTex,
    });
    const irisMesh = new THREE.Mesh(eyeDomeGeo, irisMat);
    irisMesh.scale.set(eyeScaleX, eyeScaleY, eyeScaleZ);
    pupilGroup.add(irisMesh);

    // Invisible anchor kept for EyeRig compatibility
    const pupilMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.001, 0.001, 0.001),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    pupilGroup.add(pupilMesh);
    g.add(pupilGroup);

    // Glossy watery glass cornea dome for authentic wet puppy/kitten-eye shimmer
    const cornea = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.024, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.48),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.14,
        roughness: 0.03,
        metalness: 0,
        clearcoat: 0.92,
        clearcoatRoughness: 0.04,
        depthWrite: false,
      })
    );
    cornea.rotation.x = Math.PI / 2;
    cornea.scale.set(eyeScaleX, eyeScaleZ, eyeScaleY);
    g.add(cornea);

    // Rotating upper eyelid dome shell (wide-open pleading lash frame!)
    const upperLid = new THREE.Group();
    const uShell = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.06, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      eyelidMat
    );
    uShell.scale.set(eyeScaleX * 1.03, eyeScaleY * 1.03, eyeScaleZ * 1.08);
    upperLid.add(uShell);
    // Soft plush cocoa upper lash arc
    const lashRim = new THREE.Mesh(
      new THREE.TorusGeometry(r * 1.045, r * 0.036, 8, 24, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x241715 })
    );
    lashRim.rotation.x = Math.PI / 2;
    lashRim.scale.set(eyeScaleX * 1.01, eyeScaleZ * 1.07, 1.0);
    upperLid.add(lashRim);
    upperLid.rotation.x = -Math.PI * 0.44;
    g.add(upperLid);

    // Rotating lower eyelid shell (cozy smiling squints)
    const lowerLid = new THREE.Group();
    const lShell = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.055, 22, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      eyelidMat
    );
    lShell.scale.set(eyeScaleX * 1.03, eyeScaleY * 1.03, eyeScaleZ * 1.07);
    lowerLid.add(lShell);
    lowerLid.rotation.x = Math.PI * 0.52;
    g.add(lowerLid);

    headGroup.add(g);
    return { group: g, pupilGroup, pupilMesh, irisMesh, upperLid, lowerLid, baseX: bx, baseY: by, baseZ: bz };
  };
  const eyeLeft = makeEye(-1);
  const eyeRight = makeEye(1);

  // Soft tiny pleading forehead eyebrows gently tilted up at the center (Puss-in-Boots arch!)
  const showVisibleBrows = !spec.isBird && !spec.hasFrogTurrets && species !== 'axolotl' && species !== 'capybara' && species !== 'dolphin';
  const makeBrow = (side: -1 | 1): THREE.Group => {
    const bg = new THREE.Group();
    bg.position.set(
      side * spec.eyeStyle.spacing * 0.96,
      spec.eyeStyle.yOffset + spec.eyeStyle.radius * 1.11 + 0.042,
      Math.min(0.415, spec.eyeStyle.zOffset - 0.02)
    );
    bg.visible = showVisibleBrows;
    const brow = addMesh(bg, new THREE.CapsuleGeometry(0.015, 0.052, 6, 10), browMat, 0, 0, 0, false);
    brow.rotation.z = Math.PI / 2 + side * -0.16;
    brow.scale.set(1, 1, 0.45);
    headGroup.add(bg);
    return bg;
  };
  const leftBrow = makeBrow(-1);
  const rightBrow = makeBrow(1);

  // Soft rosy cheek blushes glowing sweetly below the giant orbs
  const blushGeo = new THREE.PlaneGeometry(0.21, 0.13);
  const cheekLeftMat = new THREE.MeshBasicMaterial({ map: blushTex, transparent: true, depthWrite: false, opacity: 0.5 });
  const cheekRightMat = new THREE.MeshBasicMaterial({ map: blushTex, transparent: true, depthWrite: false, opacity: 0.5 });
  const cl = new THREE.Mesh(blushGeo, cheekLeftMat);
  cl.position.set(-0.39, -0.135, 0.42);
  cl.rotation.y = -0.52;
  const cr = new THREE.Mesh(blushGeo, cheekRightMat);
  cr.position.set(0.39, -0.135, 0.42);
  cr.rotation.y = 0.52;
  headGroup.add(cl, cr);

  // Stage 2+: handcrafted stitched sage-emerald leather collar & warm gold TradeMind medallion
  if (stage >= 2) {
    const collarMat = new THREE.MeshPhysicalMaterial({ color: 0x266348, roughness: 0.58, metalness: 0.04, sheen: 0.22 });
    const collar = addMesh(chestGroup, new THREE.TorusGeometry(0.38, 0.048, 14, 36), collarMat, 0, 0.84 * spec.bodyShape.height, 0.02);
    collar.rotation.x = Math.PI / 2;

    const charm = addMesh(chestGroup, new THREE.CylinderGeometry(0.085, 0.085, 0.032, 24), goldMat, 0, 0.74 * spec.bodyShape.height, 0.41);
    charm.rotation.x = Math.PI / 2;
    const gem = addMesh(
      chestGroup,
      new THREE.OctahedronGeometry(0.042, 0),
      new THREE.MeshPhysicalMaterial({ color: 0x3f966a, roughness: 0.18, metalness: 0.1, clearcoat: 0.55 }),
      0,
      0.74 * spec.bodyShape.height,
      0.435,
      false
    );
    gem.scale.set(0.85, 1.05, 0.55);
  }

  // Stage 3+: soft sage-emerald woven bandana scarf with 2-joint physics-swaying fabric tail!
  let scarfTailA: THREE.Group | null = null;
  let scarfTailB: THREE.Group | null = null;
  if (stage >= 3) {
    const scarfMat = new THREE.MeshPhysicalMaterial({ color: 0x3a8f64, roughness: 0.82, sheen: 0.35, sheenColor: new THREE.Color(0x88bfa2) });
    const wrap = addMesh(chestGroup, new THREE.TorusGeometry(0.40, 0.056, 12, 32), scarfMat, 0, 0.81 * spec.bodyShape.height, 0.0);
    wrap.rotation.x = Math.PI / 2 + 0.08;

    scarfTailA = new THREE.Group();
    scarfTailA.position.set(0.24, 0.78 * spec.bodyShape.height, 0.30);
    const segA = addMesh(scarfTailA, new THREE.BoxGeometry(0.14, 0.24, 0.036), scarfMat, 0.02, -0.11, 0.02);
    segA.rotation.z = 0.24;

    scarfTailB = new THREE.Group();
    scarfTailB.position.set(0.04, -0.22, 0.02);
    const segB = addMesh(scarfTailB, new THREE.BoxGeometry(0.12, 0.20, 0.03), scarfMat, 0.02, -0.09, 0.0);
    segB.rotation.z = 0.18;
    scarfTailA.add(scarfTailB);
    chestGroup.add(scarfTailA);
  }

  // Stage 4+: beveled royal mini gold crown with tiny emerald cabochon
  if (stage >= 4) {
    const crown = new THREE.Group();
    crown.position.set(0, 0.56, 0.04);
    crown.rotation.z = -0.06;
    addMesh(crown, new THREE.CylinderGeometry(0.19, 0.215, 0.095, 20), goldMat);
    const gemMat = new THREE.MeshPhysicalMaterial({ color: 0x3f966a, roughness: 0.16, metalness: 0.08, clearcoat: 0.6 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = addMesh(crown, new THREE.ConeGeometry(0.056, 0.15, 8), goldMat, Math.cos(a) * 0.165, 0.09, Math.sin(a) * 0.165);
      spike.rotation.y = -a;
      addMesh(crown, new THREE.SphereGeometry(0.024, 10, 8), goldMat, Math.cos(a) * 0.165, 0.17, Math.sin(a) * 0.165, false);
    }
    addMesh(crown, new THREE.SphereGeometry(0.034, 12, 10), gemMat, 0, 0.0, 0.21, false);
    headGroup.add(crown);
  }

  // Stage 4+ soft companion glow aura ring at ground/feet; Stage 5 adds luminous filament halo + shimmer orbs
  let auraRing: THREE.Group | null = null;
  if (clampedStage >= 4) {
    auraRing = new THREE.Group();
    auraRing.position.set(0, 0.04, 0);
    const auraColor = clampedStage >= 5 ? p.accent : 0x3f966a;
    const auraMesh = new THREE.Mesh(
      new THREE.TorusGeometry(clampedStage >= 5 ? 0.78 : 0.62, clampedStage >= 5 ? 0.032 : 0.018, 12, 48),
      new THREE.MeshBasicMaterial({
        color: auraColor,
        transparent: true,
        opacity: clampedStage >= 5 ? 0.55 : 0.28,
        depthWrite: false,
      })
    );
    auraMesh.rotation.x = Math.PI / 2;
    auraRing.add(auraMesh);
    const moteCount = clampedStage >= 5 ? 5 : 3;
    for (let i = 0; i < moteCount; i++) {
      const a = (i / moteCount) * Math.PI * 2;
      const orb = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sparkleTex,
          color: i % 2 === 0 ? 0xffdf7e : auraColor,
          transparent: true,
          opacity: clampedStage >= 5 ? 0.85 : 0.55,
          depthWrite: false,
        })
      );
      orb.position.set(Math.cos(a) * (clampedStage >= 5 ? 0.8 : 0.62), 0.16 + (i % 2) * 0.2, Math.sin(a) * (clampedStage >= 5 ? 0.8 : 0.62));
      const s = clampedStage >= 5 ? 0.15 : 0.11;
      orb.scale.set(s, s, 1);
      auraRing.add(orb);
    }
    bodyGroup.add(auraRing);
  }

  // Stage 5: softly levitating warm gold filament halo + subtle glint orbs
  let halo: THREE.Group | null = null;
  if (clampedStage >= 5) {
    halo = new THREE.Group();
    halo.position.set(0, 0.88, 0);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.028, 14, 42),
      new THREE.MeshPhysicalMaterial({
        color: 0xe6c87a,
        emissive: 0xc2932e,
        emissiveIntensity: 0.26,
        roughness: 0.24,
        metalness: 0.86,
      })
    );
    ring.rotation.x = Math.PI / 2;
    halo.add(ring);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const orb = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: sparkleTex, transparent: true, opacity: 0.85, depthWrite: false })
      );
      orb.position.set(Math.cos(a) * 0.42, 0.04, Math.sin(a) * 0.42);
      orb.scale.set(0.16, 0.16, 1);
      halo.add(orb);
    }
    headGroup.add(halo);
  }

  // Reusable 3D celebration / boop sparkle burst pool (zero allocations during play!)
  const sparkles: SparkleParticle[] = [];
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sparkleTex,
        color: i % 2 === 0 ? 0xffdf7e : 0x7ff0b5,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    sp.visible = false;
    root.add(sp);
    sparkles.push({
      sprite: sp,
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 1,
      baseScale: 0.2 + (i % 3) * 0.06,
    });
  }

  // Hidden-by-default dexterity & story props (progress tokens, floating petal, milestone parcel, paint mark)
  const progressTokens: THREE.Group[] = [];
  const tokenGemMat = new THREE.MeshPhysicalMaterial({ color: 0x10b981, roughness: 0.2, metalness: 0.1, clearcoat: 0.65 });
  for (let i = 0; i < 3; i++) {
    const tk = new THREE.Group();
    const coin = addMesh(tk, new THREE.CylinderGeometry(0.115, 0.115, 0.036, 20), goldMat, 0, 0, 0);
    coin.rotation.x = Math.PI / 2;
    const gem = addMesh(tk, new THREE.OctahedronGeometry(0.056, 0), tokenGemMat, 0, 0, 0.022, false);
    gem.scale.set(0.85, 1.0, 0.5);
    tk.visible = false;
    root.add(tk);
    progressTokens.push(tk);
  }

  const floatingPetal = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 12, 10),
    new THREE.MeshPhysicalMaterial({ color: 0xf9a8d4, roughness: 0.55, sheen: 0.35 })
  );
  floatingPetal.scale.set(1.3, 0.28, 0.8);
  floatingPetal.visible = false;
  root.add(floatingPetal);

  const parcelGroup = new THREE.Group();
  const parcelMat = new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.64, sheen: 0.22 });
  const ribbonMat = new THREE.MeshPhysicalMaterial({ color: 0x10b981, roughness: 0.42, metalness: 0.08 });
  addMesh(parcelGroup, new THREE.BoxGeometry(0.58, 0.46, 0.48), parcelMat, 0, 0.23, 0);
  addMesh(parcelGroup, new THREE.BoxGeometry(0.60, 0.47, 0.09), ribbonMat, 0, 0.23, 0, false);
  addMesh(parcelGroup, new THREE.BoxGeometry(0.09, 0.47, 0.50), ribbonMat, 0, 0.23, 0, false);
  const parcelLid = new THREE.Group();
  parcelLid.position.set(0, 0.46, -0.24);
  addMesh(parcelLid, new THREE.BoxGeometry(0.62, 0.09, 0.52), parcelMat, 0, 0.04, 0.24);
  addMesh(parcelLid, new THREE.BoxGeometry(0.11, 0.11, 0.54), ribbonMat, 0, 0.045, 0.24, false);
  addMesh(parcelLid, new THREE.BoxGeometry(0.64, 0.11, 0.11), ribbonMat, 0, 0.045, 0.24, false);
  parcelGroup.add(parcelLid);
  const parcelGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe88a, transparent: true, opacity: 0.0, depthWrite: false })
  );
  parcelGlow.position.set(0, 0.52, 0);
  parcelGroup.add(parcelGlow);
  parcelGroup.visible = false;
  root.add(parcelGroup);

  const paintMark = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.032, 10, 24, Math.PI * 1.45),
    new THREE.MeshBasicMaterial({ color: p.accent, transparent: true, opacity: 0.0, depthWrite: false })
  );
  paintMark.position.set(0.68, 0.72, 0.36);
  paintMark.rotation.z = -0.35;
  paintMark.visible = false;
  root.add(paintMark);

  return {
    species,
    spec,
    stage: clampedStage,
    root,
    bodyGroup,
    chestGroup,
    headGroup,
    leftArm,
    rightArm,
    leftHand,
    rightHand,
    leftFoot,
    rightFoot,
    baseFootLX,
    baseFootRX,
    baseFootZ,
    baseHeadY,
    leftEar,
    leftEarTip,
    rightEar,
    rightEarTip,
    tailBase,
    tailTip,
    leftBrow,
    rightBrow,
    eyeLeft,
    eyeRight,
    mouthGroup,
    mouthArc,
    noseGroup,
    cheekLeftMesh: cl,
    cheekRightMesh: cr,
    cheekLeftMat,
    cheekRightMat,
    scarfTailA,
    scarfTailB,
    trunkA,
    trunkB,
    trunkC,
    leftWing,
    rightWing,
    halo,
    yuzuLeaf,
    cushionGroup,
    auraRing,
    stageScale,
    progressTokens,
    floatingPetal,
    parcelGroup,
    parcelLid,
    parcelGlow,
    paintMark,
    sparkles,
    textures,
  };
}

export function disposeArticulatedRig(rig: ArticulatedPetRig) {
  rig.root.traverse((obj) => {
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
  for (const t of rig.textures) {
    t.dispose();
  }
}
