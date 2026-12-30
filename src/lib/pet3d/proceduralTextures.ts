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
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2;

    // Base rich gradient from dark outer limbal ring to luminous lower bounce arc
    const bg = ctx.createRadialGradient(cx, cy * 0.92, r * 0.15, cx, cy, r);
    bg.addColorStop(0.0, hexToCss(irisHex));
    bg.addColorStop(0.62, hexToCss(irisHex));
    bg.addColorStop(0.84, hexToCss(edgeHex));
    bg.addColorStop(1.0, '#0c0d10');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle radial fibrous iris striations (gives Pixar glass-eye depth)
    let seed = irisHex & 0xffff;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2 + (rand() - 0.5) * 0.04;
      const len0 = r * (0.28 + rand() * 0.1);
      const len1 = r * (0.76 + rand() * 0.12);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1.4 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * len0, Math.sin(a) * len0);
      ctx.lineTo(Math.cos(a) * len1, Math.sin(a) * len1);
      ctx.stroke();
    }
    ctx.restore();

    // Luminous crescent bounce glow at the lower rim (signature animated feature look)
    const lowerGlow = ctx.createRadialGradient(cx, cy + r * 0.36, r * 0.05, cx, cy + r * 0.25, r * 0.55);
    lowerGlow.addColorStop(0, `${hexToCss(glowHex)}cc`);
    lowerGlow.addColorStop(0.55, `${hexToCss(glowHex)}44`);
    lowerGlow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lowerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
    ctx.fill();

    // Crisp upper lid cast shadow tint for grounding
    const lidShade = ctx.createLinearGradient(0, 0, 0, size * 0.55);
    lidShade.addColorStop(0, 'rgba(8,10,14,0.46)');
    lidShade.addColorStop(0.6, 'rgba(8,10,14,0.08)');
    lidShade.addColorStop(1, 'rgba(8,10,14,0)');
    ctx.fillStyle = lidShade;
    ctx.fillRect(0, 0, size, size * 0.55);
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
    grad.addColorStop(0, `rgba(${r},${g},${b},0.68)`);
    grad.addColorStop(0.55, `rgba(${r},${g},${b},0.30)`);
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
