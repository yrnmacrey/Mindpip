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

    // Deep velvety obsidian outer rim fills the ENTIRE dome — zero white ring at any angle!
    ctx.fillStyle = '#120b0e';
    ctx.fillRect(0, 0, size, size);

    const irisR = r * 0.97;

    // Rich luminous jewel outer iris halo visible warmly around the giant dilated pupil
    const irisGrad = ctx.createRadialGradient(cx, cy + irisR * 0.14, irisR * 0.25, cx, cy, irisR);
    irisGrad.addColorStop(0.0, hexToCss(irisHex));
    irisGrad.addColorStop(0.68, hexToCss(irisHex));
    irisGrad.addColorStop(0.86, hexToCss(edgeHex));
    irisGrad.addColorStop(0.95, '#160e12');
    irisGrad.addColorStop(1.0, '#100a0d');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Silky fine radial iris shimmer fibers around the outer jewel ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, irisR * 0.95, 0, Math.PI * 2);
    ctx.clip();
    let seed = (irisHex & 0xffff) || 42;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    ctx.translate(cx, cy);
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2 + (rand() - 0.5) * 0.035;
      ctx.strokeStyle = i % 2 === 0 ? `${hexToCss(glowHex)}38` : 'rgba(10,6,10,0.28)';
      ctx.lineWidth = 2.6 + rand() * 3.0;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * irisR * 0.56, Math.sin(a) * irisR * 0.56);
      ctx.lineTo(Math.cos(a) * irisR * 0.94, Math.sin(a) * irisR * 0.94);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing lower jewel crescent (signature luminous bottom rim of pleading cat eyes!)
    const lowerGlow = ctx.createRadialGradient(
      cx,
      cy + irisR * 0.62,
      irisR * 0.05,
      cx,
      cy + irisR * 0.44,
      irisR * 0.66
    );
    lowerGlow.addColorStop(0.0, `${hexToCss(glowHex)}f0`);
    lowerGlow.addColorStop(0.45, `${hexToCss(glowHex)}7a`);
    lowerGlow.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = lowerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, irisR * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // Iconic ultra-dilated Puss-in-Boots velvety black kitten pupil (~78% of the giant eye!)
    const pupilR = irisR * 0.78;
    const pupilGrad = ctx.createRadialGradient(cx, cy - irisR * 0.02, pupilR * 0.12, cx, cy, pupilR);
    pupilGrad.addColorStop(0.0, '#090608');
    pupilGrad.addColorStop(0.84, '#0f0a0d');
    pupilGrad.addColorStop(1.0, 'rgba(20,12,16,0.92)');
    ctx.fillStyle = pupilGrad;
    ctx.beginPath();
    ctx.arc(cx, cy - irisR * 0.02, pupilR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle soft velvet shadow curving beneath the upper lid for spherical glass depth
    const lidShade = ctx.createLinearGradient(0, 0, 0, size * 0.48);
    lidShade.addColorStop(0.0, 'rgba(10,6,12,0.44)');
    lidShade.addColorStop(0.6, 'rgba(10,6,12,0.12)');
    lidShade.addColorStop(1.0, 'rgba(10,6,12,0)');
    ctx.fillStyle = lidShade;
    ctx.beginPath();
    ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Soft secondary upper-right sky/window bounce reflection for wet spherical glass volume
    ctx.fillStyle = 'rgba(255,250,244,0.38)';
    ctx.beginPath();
    ctx.ellipse(cx + irisR * 0.36, cy - irisR * 0.28, irisR * 0.13, irisR * 0.10, 0.48, 0, Math.PI * 2);
    ctx.fill();

    // Iconic HUGE bright upper-left rounded window catchlight (pure heart-melting sparkle!)
    ctx.fillStyle = '#fffefa';
    ctx.beginPath();
    ctx.ellipse(cx - irisR * 0.30, cy - irisR * 0.30, irisR * 0.29, irisR * 0.24, -0.44, 0, Math.PI * 2);
    ctx.fill();

    // Cute tiny companion upper sparkle right beside main window reflection
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.arc(cx - irisR * 0.02, cy - irisR * 0.44, irisR * 0.09, 0, Math.PI * 2);
    ctx.fill();

    // Tiny mid-left star glint for extra glassy pleading sparkle
    ctx.fillStyle = 'rgba(255,253,248,0.88)';
    ctx.beginPath();
    ctx.arc(cx - irisR * 0.48, cy + irisR * 0.04, irisR * 0.06, 0, Math.PI * 2);
    ctx.fill();

    // Sparkling lower-right bounce droplet
    ctx.fillStyle = 'rgba(255,251,244,0.92)';
    ctx.beginPath();
    ctx.ellipse(cx + irisR * 0.32, cy + irisR * 0.32, irisR * 0.13, irisR * 0.095, -0.42, 0, Math.PI * 2);
    ctx.fill();

    // Delicate glowing lower jewel rim arc
    ctx.strokeStyle = `${hexToCss(glowHex)}a8`;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, irisR * 0.85, Math.PI * 0.22, Math.PI * 0.78);
    ctx.stroke();

    // Signature Puss-in-Boots watery tear-film meniscus shimmer right along the lower curve!
    ctx.strokeStyle = 'rgba(255,253,248,0.52)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, irisR * 0.74, Math.PI * 0.29, Math.PI * 0.71);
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
