import * as THREE from 'three';

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export function createPlushBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    // Soft directional brushed plush micro-strands
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 3 + rand() * 8;
      const shade = Math.round(92 + rand() * 88);
      ctx.strokeStyle = `rgba(${shade}, ${shade}, ${shade}, 0.28)`;
      ctx.lineWidth = 0.8 + rand() * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 2.2, y + len);
      ctx.stroke();
    }
    // Subtle velvety stipple
    for (let i = 0; i < 2400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const shade = Math.round(70 + rand() * 130);
      ctx.fillStyle = `rgba(${shade},${shade},${shade},0.16)`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createCushionFabricTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#24302a';
    ctx.fillRect(0, 0, size, size);
    // Warm woven bouclé / linen crosshatch
    for (let y = 0; y < size; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(67,184,121,0.06)' : 'rgba(255,255,255,0.025)';
      ctx.fillRect(0, y, size, 2);
    }
    for (let x = 0; x < size; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.02)';
      ctx.fillRect(x, 0, 2, size);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

export function createEyeIrisTexture(irisHex: number, edgeHex: number, glowHex: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2;

    // Layer 1: Very narrow warm-white sclera rim so gaze has clear direction (never wide/staring)
    const scleraGrad = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r);
    scleraGrad.addColorStop(0.0, '#fbf8f4');
    scleraGrad.addColorStop(0.86, '#f2ebe3');
    scleraGrad.addColorStop(1.0, '#dfd4ca');
    ctx.fillStyle = scleraGrad;
    ctx.fillRect(0, 0, size, size);

    const irisR = r * 0.91;

    // Layer 2: Huge iris with deep shade at the top brightening smoothly into warm glow at the bottom
    const irisGrad = ctx.createLinearGradient(cx, cy - irisR, cx, cy + irisR);
    irisGrad.addColorStop(0.0, hexToCss(edgeHex));
    irisGrad.addColorStop(0.46, hexToCss(irisHex));
    irisGrad.addColorStop(0.86, hexToCss(glowHex));
    irisGrad.addColorStop(1.0, hexToCss(irisHex));
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Soft dark outer limbal ring to frame the iris cleanly against the narrow sclera rim
    ctx.strokeStyle = hexToCss(edgeHex);
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, irisR - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Silky fine radial iris shimmer fibers
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, irisR * 0.94, 0, Math.PI * 2);
    ctx.clip();
    let seed = (irisHex & 0xffff) || 42;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    ctx.translate(cx, cy);
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2 + (rand() - 0.5) * 0.035;
      ctx.strokeStyle = i % 2 === 0 ? `${hexToCss(glowHex)}3e` : 'rgba(10,6,10,0.22)';
      ctx.lineWidth = 2.4 + rand() * 2.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * irisR * 0.52, Math.sin(a) * irisR * 0.52);
      ctx.lineTo(Math.cos(a) * irisR * 0.94, Math.sin(a) * irisR * 0.94);
      ctx.stroke();
    }
    ctx.restore();

    // Layer 6: Faint crescent of reflected warm colour along the lower edge of the iris
    const lowerGlow = ctx.createRadialGradient(
      cx,
      cy + irisR * 0.64,
      irisR * 0.06,
      cx,
      cy + irisR * 0.48,
      irisR * 0.66
    );
    lowerGlow.addColorStop(0.0, `${hexToCss(glowHex)}ee`);
    lowerGlow.addColorStop(0.48, `${hexToCss(glowHex)}66`);
    lowerGlow.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = lowerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, irisR * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // Layer 3: Very large dark pupil with soft edges
    const pupilR = irisR * 0.67;
    const pupilGrad = ctx.createRadialGradient(cx, cy - irisR * 0.01, pupilR * 0.25, cx, cy, pupilR * 1.06);
    pupilGrad.addColorStop(0.0, '#0a0609');
    pupilGrad.addColorStop(0.8, '#120b10');
    pupilGrad.addColorStop(1.0, 'rgba(20,12,18,0)');
    ctx.fillStyle = pupilGrad;
    ctx.beginPath();
    ctx.arc(cx, cy - irisR * 0.01, pupilR * 1.06, 0, Math.PI * 2);
    ctx.fill();

    // Gentle velvet upper-lid occlusion shadow for spherical plush depth
    const lidShade = ctx.createLinearGradient(0, 0, 0, size * 0.46);
    lidShade.addColorStop(0.0, 'rgba(10,6,12,0.40)');
    lidShade.addColorStop(0.55, 'rgba(10,6,12,0.10)');
    lidShade.addColorStop(1.0, 'rgba(10,6,12,0)');
    ctx.fillStyle = lidShade;
    ctx.beginPath();
    ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Layer 4: One large round highlight in the upper part, toward the light source (matched in both eyes)
    ctx.fillStyle = '#fffefa';
    ctx.beginPath();
    ctx.ellipse(cx - irisR * 0.28, cy - irisR * 0.30, irisR * 0.27, irisR * 0.23, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Layer 5: Second, much smaller highlight diagonally opposite (matched in both eyes)
    ctx.fillStyle = 'rgba(255,252,246,0.92)';
    ctx.beginPath();
    ctx.arc(cx + irisR * 0.31, cy + irisR * 0.30, irisR * 0.105, 0, Math.PI * 2);
    ctx.fill();

    // Soft tiny companion pearl beside primary highlight
    ctx.fillStyle = 'rgba(255,253,248,0.82)';
    ctx.beginPath();
    ctx.arc(cx - irisR * 0.03, cy - irisR * 0.45, irisR * 0.068, 0, Math.PI * 2);
    ctx.fill();

    // Subtle glowing lower-lid moisture glint (hopeful pleading shimmer — zero tears)
    ctx.strokeStyle = 'rgba(255,253,248,0.52)';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, irisR * 0.78, Math.PI * 0.28, Math.PI * 0.72);
    ctx.stroke();

    // Layer 7 baked outer top thickness hint
    ctx.strokeStyle = 'rgba(26,16,18,0.72)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, irisR * 0.99, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
    grad.addColorStop(0, 'rgba(8, 12, 10, 0.52)');
    grad.addColorStop(0.42, 'rgba(8, 12, 10, 0.24)');
    grad.addColorStop(0.76, 'rgba(8, 12, 10, 0.06)');
    grad.addColorStop(1, 'rgba(8, 12, 10, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBlushTexture(colorHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const rgb = new THREE.Color(colorHex);
    const r = Math.round(rgb.r * 255);
    const g = Math.round(rgb.g * 255);
    const b = Math.round(rgb.b * 255);
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0, `rgba(${r},${g},${b},0.46)`);
    grad.addColorStop(0.55, `rgba(${r},${g},${b},0.18)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSparkleSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.translate(64, 64);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 56);
    grad.addColorStop(0, 'rgba(255,250,220,1)');
    grad.addColorStop(0.35, 'rgba(255,220,120,0.85)');
    grad.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();

    // Soft 4-point star glint
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = i % 2 === 0 ? 48 : 10;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
