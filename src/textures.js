// Small procedural canvas textures, chunky on purpose (PS2-era 64-128 px).
import * as THREE from 'three';
import { rng } from './shared.js';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, { repeat = true, nearest = false, mips = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = mips;
  t.anisotropy = 2;
  return t;
}
const hex = (h) => '#' + h.toString(16).padStart(6, '0');
function jitter(ctx, r, x, y, w, h, base, amt) {
  const c = new THREE.Color(base); const k = 1 + (r() - 0.5) * amt;
  ctx.fillStyle = `rgb(${Math.min(255, c.r * 255 * k) | 0},${Math.min(255, c.g * 255 * k) | 0},${Math.min(255, c.b * 255 * k) | 0})`;
  ctx.fillRect(x, y, w, h);
}
function speckle(ctx, r, w, h, n, alpha) {
  for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; ctx.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`; ctx.fillRect(r() * w | 0, r() * h | 0, 1 + (r() * 2 | 0), 1); }
}

// Facade atlas: 4 x 2 tiles of 128 px, all near-white so the per-building colour multiplies them.
// 0 brick, 1 cast stone blocks, 2 board-formed concrete, 3 lap siding, 4 stucco, 5 curtain-wall panels, 6 rough brick, 7 metal panels
export function facadeAtlas() {
  const T = 128, c = canvas(T * 4, T * 2), x = c.getContext('2d'), r = rng(7);
  const tile = (i, fn) => { x.save(); x.translate((i % 4) * T, (i >> 2) * T); x.beginPath(); x.rect(0, 0, T, T); x.clip(); fn(); x.restore(); };
  tile(0, () => { x.fillStyle = '#cfcfcf'; x.fillRect(0, 0, T, T); for (let row = 0; row < 16; row++) for (let k = -1; k < 5; k++) jitter(x, r, k * 32 + (row % 2) * 16 + 1, row * 8 + 1, 30, 6, 0xf2f2f2, 0.22); speckle(x, r, T, T, 300, 0.12); });
  tile(1, () => { x.fillStyle = '#d6d6d6'; x.fillRect(0, 0, T, T); for (let row = 0; row < 4; row++) for (let k = -1; k < 3; k++) jitter(x, r, k * 64 + (row % 2) * 32 + 1, row * 32 + 1, 62, 30, 0xf6f6f6, 0.08); speckle(x, r, T, T, 500, 0.08); });
  tile(2, () => { x.fillStyle = '#efefef'; x.fillRect(0, 0, T, T); // precast / cast-in-place concrete: big panels, faint joints
    for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) { x.fillStyle = `rgba(0,0,0,${0.015 + r() * 0.035})`; x.fillRect(j * 64, k * 64, 64, 64); }
    x.fillStyle = 'rgba(0,0,0,0.10)'; x.fillRect(0, 63, T, 2); x.fillRect(63, 0, 2, T);
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(0,0,0,0.16)'; x.beginPath(); x.arc(16 + (i % 2) * 64, 16 + (i >> 1) * 64, 1.3, 0, 7); x.fill(); }
    speckle(x, r, T, T, 400, 0.05); });
  tile(3, () => { x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, T, T); for (let k = 0; k < 10; k++) { const g = x.createLinearGradient(0, k * 12.8, 0, (k + 1) * 12.8); g.addColorStop(0, 'rgba(0,0,0,0.18)'); g.addColorStop(0.25, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, k * 12.8, T, 12.8); } });
  tile(4, () => { x.fillStyle = '#efefef'; x.fillRect(0, 0, T, T); speckle(x, r, T, T, 1400, 0.09); });
  tile(5, () => { x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, T, T); x.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 0; k <= 4; k++) { x.fillRect(k * 32 - 1, 0, 2, T); x.fillRect(0, k * 32 - 1, T, 2); } });
  tile(6, () => { x.fillStyle = '#b8b8b8'; x.fillRect(0, 0, T, T); for (let row = 0; row < 16; row++) for (let k = -1; k < 5; k++) jitter(x, r, k * 32 + (row % 2) * 16 + 1, row * 8 + 1, 30, 6, 0xe6e6e6, 0.4); speckle(x, r, T, T, 500, 0.2); });
  tile(7, () => { x.fillStyle = '#eeeeee'; x.fillRect(0, 0, T, T); for (let k = 0; k < 16; k++) { x.fillStyle = `rgba(0,0,0,${k % 2 ? 0.08 : 0.02})`; x.fillRect(k * 8, 0, 8, T); } x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(0, 63, T, 2); });
  const t = tex(c, { repeat: false }); t.flipY = false; // rows are addressed top-down in the facade shader
  return t;
}

export function roofTex() {
  const T = 128, c = canvas(T, T), x = c.getContext('2d'), r = rng(11);
  x.fillStyle = '#e0e0e0'; x.fillRect(0, 0, T, T);
  for (let row = 0; row < 16; row++) for (let k = 0; k < 9; k++) jitter(x, r, k * 16 + (row % 2) * 8 - 8, row * 8, 15, 7, 0xeeeeee, 0.18);
  x.fillStyle = 'rgba(0,0,0,0.25)'; for (let row = 0; row < 16; row++) x.fillRect(0, row * 8 + 7, T, 1);
  return tex(c);
}
export function flatRoofTex() {
  const T = 128, c = canvas(T, T), x = c.getContext('2d'), r = rng(12);
  x.fillStyle = '#ececec'; x.fillRect(0, 0, T, T); speckle(x, r, T, T, 1800, 0.12);
  for (let i = 0; i < 10; i++) { x.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.04})`; x.fillRect(r() * T, r() * T, 20 + r() * 40, 20 + r() * 40); }
  return tex(c);
}

// Ground detail (multiplied over the painted map near the camera).
export function groundDetail() {
  const T = 128, c = canvas(T, T), x = c.getContext('2d'), r = rng(3);
  x.fillStyle = '#808080'; x.fillRect(0, 0, T, T);
  for (let i = 0; i < 2600; i++) { const v = 100 + r() * 60 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(r() * T | 0, r() * T | 0, 1 + (r() * 2 | 0), 1 + (r() * 3 | 0)); }
  return tex(c);
}

// Leaf / crown cards with alpha. kind: 'decid' | 'conifer' | 'cherry' | 'cherryBare'
export function leafCard(kind) {
  const W = 128, H = 128, c = canvas(W, H), x = c.getContext('2d'), r = rng(kind.length * 31 + 5);
  const pal = {
    decid: ['#2f5a2a', '#4a7d36', '#6f9e48', '#93bb5c'],
    conifer: ['#1d3a26', '#2b5133', '#3e6a42', '#557f52'],
    cherry: ['#c98aa2', '#e3a9bf', '#f4c9d6', '#fff0f4'],
    cherryBare: ['#4b3a33', '#5c4a40', '#7b6a5e', '#8e7d70'],
    autumn: ['#7a3a1a', '#b5582a', '#d98a34', '#f0c060'],
  }[kind];
  if (kind === 'conifer') {
    for (let layer = 0; layer < 7; layer++) {
      const y = 12 + layer * 16, w = 12 + layer * 8;
      for (let k = 0; k < 40; k++) { x.fillStyle = pal[Math.min(3, (r() * 2.2 + (k / 40) * 1.6) | 0)]; const px = W / 2 + (r() - 0.5) * w * 2, py = y + r() * 18; x.beginPath(); x.ellipse(px, py, 5 + r() * 4, 3 + r() * 2, 0, 0, 7); x.fill(); }
    }
    x.fillStyle = '#3a2a1e'; x.fillRect(W / 2 - 3, H - 10, 6, 10);
  } else {
    // branches showing through
    if (kind !== 'cherryBare') { x.strokeStyle = '#4a3a2e'; x.lineWidth = 3; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(W / 2, H); x.lineTo(W / 2 + (r() - 0.5) * 90, 30 + r() * 60); x.stroke(); } }
    const blobs = kind === 'cherryBare' ? 0 : 160;
    for (let k = 0; k < blobs; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 52;
      const px = W / 2 + Math.cos(a) * d, py = 58 + Math.sin(a) * d * 0.82;
      const tone = Math.min(3, Math.max(0, ((r() * 1.6) + (1 - (py / H)) * 2.4) | 0));
      x.fillStyle = pal[tone]; x.beginPath(); x.ellipse(px, py, 7 + r() * 6, 5 + r() * 5, r() * 3, 0, 7); x.fill();
    }
    if (kind === 'cherryBare') { x.strokeStyle = pal[1]; for (let k = 0; k < 40; k++) { x.lineWidth = 1 + r() * 2; x.beginPath(); x.moveTo(W / 2 + (r() - 0.5) * 20, H); x.lineTo(W / 2 + (r() - 0.5) * 110, 8 + r() * 80); x.stroke(); } }
  }
  const t = tex(c, { repeat: false }); return t;
}

export function waterTex() {
  const T = 128, c = canvas(T, T), x = c.getContext('2d'), r = rng(21);
  x.fillStyle = '#dfe6ea'; x.fillRect(0, 0, T, T);
  for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; const px = r() * T, py = r() * T; x.fillRect(px, py, 4 + r() * 10, 1); x.fillRect(px - T, py, 4 + r() * 10, 1); }
  for (let i = 0; i < 80; i++) { x.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.1})`; x.fillRect(r() * T, r() * T, 6 + r() * 14, 1); }
  return tex(c);
}

export function blobShadow() {
  const c = canvas(64, 64), x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return tex(c, { repeat: false });
}

/** A text sign texture (for The Ave storefronts and landmark plaques). */
export function signTexture(lines, { bg = '#4b2e83', fg = '#ffffff', w = 256, h = 64, font = 'bold italic 30px "Chakra Petch", sans-serif', border = '#b7a57a' } = {}) {
  const c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.strokeStyle = border; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = font;
  const L = Array.isArray(lines) ? lines : [lines];
  L.forEach((s, i) => {
    let size = parseInt(font.match(/(\d+)px/)[1]);
    x.font = font.replace(/\d+px/, size + 'px');
    while (x.measureText(s).width > w - 16 && size > 10) { size -= 2; x.font = font.replace(/\d+px/, size + 'px'); }
    x.fillText(s, w / 2, h / (L.length + 1) * (i + 1));
  });
  return tex(c, { repeat: false });
}
export { hex };
