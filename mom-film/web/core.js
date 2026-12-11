import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE };

// ---------- math helpers ----------
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const seg = (t, a, b) => clamp01((t - a) / (b - a));
export const lerp = (a, b, k) => a + (b - a) * k;
export const easeIO = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
export const easeOut = (k) => 1 - Math.pow(1 - k, 3);
export const easeIn = (k) => k * k * k;
export const backOut = (k) => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
export const lerpV = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// deterministic pseudo-random
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
export const noise1 = (t, s = 0) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 3.1 + s * 2.3) * 0.3 + Math.sin(t * 5.3 + s * 0.7) * 0.2;

// ---------- geometry / material caches ----------
const gCache = new Map();
export function rgeo(w, h, d, r = 0.1) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const k = `${w},${h},${d},${r}`;
  if (!gCache.has(k)) gCache.set(k, r > 0.005 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d));
  return gCache.get(k);
}
const mCache = new Map();
export function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!mCache.has(k)) mCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.0, ...o }));
  return mCache.get(k);
}
export function rbox(w, h, d, m, r = 0.1, shadow = true) {
  const mesh = new THREE.Mesh(rgeo(w, h, d, r), typeof m === 'string' ? mat(m) : m);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  return mesh;
}
export function at(o, x, y, z, rx = 0, ry = 0, rz = 0) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData = { c, g, draw };
  return t;
}
export function redraw(tex, fn) { const { c, g } = tex.userData; g.clearRect(0, 0, c.width, c.height); fn(g, c.width, c.height); tex.needsUpdate = true; }
export function plane(w, h, tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, ...o });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.receiveShadow = true; return p;
}
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// ---------- faces ----------
const EXPR = {
  neutral: { eyes: 'open', brows: [0, 0, 0], mouth: 'smile' },
  happy: { eyes: 'happy', brows: [0.1, 0.1, -4], mouth: 'grin' },
  smug: { eyes: 'half', brows: [-0.25, 0.25, 0], mouth: 'smirk' },
  shocked: { eyes: 'wide', brows: [0.35, 0.35, -12], mouth: 'o' },
  scared: { eyes: 'wide', brows: [0.45, 0.45, -8], mouth: 'wavy', sweat: true },
  dizzy: { eyes: 'spiral', brows: [0.3, -0.2, -4], mouth: 'wavy' },
  hurt: { eyes: 'x', brows: [0.45, 0.45, 0], mouth: 'scream' },
  angry: { eyes: 'open', brows: [-0.5, -0.5, 6], mouth: 'grit' },
  fight: { eyes: 'open', brows: [-0.45, -0.45, 6], mouth: 'grin' },
  sad: { eyes: 'open', brows: [0.5, 0.5, -2], mouth: 'frown' },
  deadpan: { eyes: 'flat', brows: [0, 0, 2], mouth: 'flat' },
  chew1: { eyes: 'flat', brows: [0, 0, 2], mouth: 'chewO' },
  chew2: { eyes: 'flat', brows: [0, 0, 2], mouth: 'chewC' },
  blink: { eyes: 'closed', brows: [0, 0, 2], mouth: 'flat' },
  focus: { eyes: 'open', brows: [-0.15, -0.15, 2], mouth: 'flat' },
  zombie: { eyes: 'zombie', brows: [-0.3, 0.2, 2], mouth: 'zombie' },
  zglow: { eyes: 'glow', brows: [-0.5, -0.5, 6], mouth: 'zombie' },
  zsniff: { eyes: 'closed', brows: [0.2, 0.2, -4], mouth: 'sniff' },
  cry: { eyes: 'open', brows: [0.55, 0.55, -2], mouth: 'frown', tears: true },
  hopeful: { eyes: 'wide', brows: [0.45, 0.45, -6], mouth: 'smile' },
  whisper: { eyes: 'halfsad', brows: [0.5, 0.5, -2], mouth: 'o' },
  talk: { eyes: 'open', brows: [0.15, 0.15, -2], mouth: 'o' },
  yell: { eyes: 'open', brows: [-0.5, -0.5, 6], mouth: 'scream' },
  zsad: { eyes: 'halfsad', brows: [0.55, 0.55, -2], mouth: 'frown' },
};
export const EXPRS = Object.keys(EXPR);

function drawEye(g, x, y, kind, s, side) {
  g.save();
  g.fillStyle = '#141414'; g.strokeStyle = '#141414'; g.lineCap = 'round'; g.lineWidth = 9;
  if (kind === 'open' || kind === 'half' || kind === 'halfsad') {
    g.beginPath(); g.ellipse(x, y, 16, 23, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 5, y - 9, 6.5, 0, 7); g.fill();
    g.beginPath(); g.arc(x - 5, y + 9, 3, 0, 7); g.fill();
    if (kind !== 'open') {
      g.globalCompositeOperation = 'destination-out';
      g.fillRect(x - 30, y - 40, 60, kind === 'half' ? 38 : 36);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#141414'; g.lineWidth = 7;
      g.beginPath(); const yy = y - (kind === 'half' ? 2 : 4); const tilt = kind === 'halfsad' ? (side < 0 ? 6 : -6) : 0;
      g.moveTo(x - 19, yy + tilt); g.lineTo(x + 19, yy - tilt); g.stroke();
    }
  } else if (kind === 'wide') {
    g.fillStyle = '#fff'; g.lineWidth = 6;
    g.beginPath(); g.ellipse(x, y, 25, 30, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#141414'; g.beginPath(); g.arc(x, y + 2, 9, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 3, y - 2, 3, 0, 7); g.fill();
  } else if (kind === 'happy') {
    g.lineWidth = 10; g.beginPath(); g.arc(x, y + 8, 17, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  } else if (kind === 'closed') {
    g.lineWidth = 8; g.beginPath(); g.arc(x, y - 8, 17, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  } else if (kind === 'flat') {
    g.beginPath(); g.ellipse(x, y + 4, 15, 13, 0, 0, Math.PI); g.fill();
    g.lineWidth = 7; g.beginPath(); g.moveTo(x - 20, y + 3); g.lineTo(x + 20, y + 3); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 5, y + 8, 4, 0, 7); g.fill();
  } else if (kind === 'x') {
    g.lineWidth = 9; const d = 14;
    g.beginPath(); g.moveTo(x - d * side, y - d); g.lineTo(x + d * side, y); g.lineTo(x - d * side, y + d); g.stroke();
  } else if (kind === 'spiral') {
    g.lineWidth = 5; g.beginPath();
    for (let a = 0; a < 16; a += 0.2) { const r = a * 1.6; g.lineTo(x + Math.cos(a * side) * r, y + Math.sin(a * side) * r); }
    g.stroke();
  } else if (kind === 'zombie') {
    g.fillStyle = '#f4f2d8'; g.lineWidth = 5;
    const r = side < 0 ? 22 : 17;
    g.beginPath(); g.ellipse(x, y, r, r + 3, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#7a1010'; g.beginPath(); g.arc(x + side * 3, y + 3, side < 0 ? 4 : 6, 0, 7); g.fill();
  } else if (kind === 'glow') {
    const gr = g.createRadialGradient(x, y, 2, x, y, 36);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#b6ff5e'); gr.addColorStop(0.6, 'rgba(80,255,60,0.55)'); gr.addColorStop(1, 'rgba(80,255,60,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 36, 0, 7); g.fill();
  }
  g.restore();
}
function drawMouth(g, kind) {
  const x = 128, y = 172;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#141414'; g.fillStyle = '#141414'; g.lineWidth = 8;
  switch (kind) {
    case 'smile': g.beginPath(); g.arc(x, y - 22, 30, Math.PI * 0.22, Math.PI * 0.78); g.stroke(); break;
    case 'grin':
      g.beginPath(); g.moveTo(x - 36, y - 10); g.quadraticCurveTo(x, y - 6, x + 36, y - 10); g.quadraticCurveTo(x + 30, y + 30, x, y + 30); g.quadraticCurveTo(x - 30, y + 30, x - 36, y - 10); g.fill();
      g.fillStyle = '#fff'; g.fillRect(x - 28, y - 7, 56, 11);
      g.fillStyle = '#e0586a'; g.beginPath(); g.ellipse(x, y + 22, 14, 6, 0, 0, 7); g.fill(); break;
    case 'smirk': g.beginPath(); g.moveTo(x - 24, y + 2); g.quadraticCurveTo(x + 6, y + 10, x + 30, y - 12); g.stroke(); break;
    case 'o': g.beginPath(); g.ellipse(x, y + 4, 15, 21, 0, 0, 7); g.fill(); g.fillStyle = '#e0586a'; g.beginPath(); g.ellipse(x, y + 16, 9, 6, 0, 0, 7); g.fill(); break;
    case 'scream': g.beginPath(); g.ellipse(x, y + 4, 28, 22, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - 20, y - 14, 40, 8); g.fillStyle = '#e0586a'; g.beginPath(); g.ellipse(x, y + 16, 14, 7, 0, 0, 7); g.fill(); break;
    case 'wavy': g.lineWidth = 7; g.beginPath(); for (let i = 0; i <= 20; i++) { const xx = x - 30 + i * 3; g.lineTo(xx, y + Math.sin(i * 0.95) * 6); } g.stroke(); break;
    case 'grit': rr(g, x - 32, y - 12, 64, 26, 8); g.fill(); g.fillStyle = '#fff'; rr(g, x - 27, y - 8, 54, 18, 4); g.fill(); g.strokeStyle = '#141414'; g.lineWidth = 3; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(x + i * 10, y - 8); g.lineTo(x + i * 10, y + 10); } g.moveTo(x - 27, y + 1); g.lineTo(x + 27, y + 1); g.stroke(); break;
    case 'frown': g.beginPath(); g.arc(x, y + 26, 26, Math.PI * 1.22, Math.PI * 1.78); g.stroke(); break;
    case 'flat': g.lineWidth = 7; g.beginPath(); g.moveTo(x - 20, y); g.lineTo(x + 20, y); g.stroke(); break;
    case 'chewO': g.beginPath(); g.ellipse(x + 4, y, 13, 9, 0.2, 0, 7); g.fill(); g.fillStyle = '#e8b44a'; g.fillRect(x - 2, y - 4, 9, 6); break;
    case 'chewC': g.lineWidth = 7; g.beginPath(); g.moveTo(x - 16, y + 3); g.lineTo(x + 2, y - 2); g.lineTo(x + 20, y + 3); g.stroke(); break;
    case 'zombie':
      g.beginPath(); g.moveTo(x - 34, y - 2); g.lineTo(x + 34, y - 8); g.lineTo(x + 26, y + 20); g.lineTo(x - 28, y + 18); g.closePath(); g.fill();
      g.fillStyle = '#eee6c0'; for (let i = 0; i < 6; i++) { g.fillRect(x - 28 + i * 10, y - 4 - i * 0.8, 6, 9); } break;
    case 'sniff': g.beginPath(); g.ellipse(x, y, 8, 6, 0, 0, 7); g.fill(); break;
  }
  g.restore();
}
const faceCache = new Map();
export function faceTex(style, expr) {
  const k = JSON.stringify(style) + expr;
  if (faceCache.has(k)) return faceCache.get(k);
  const e = EXPR[expr];
  const tex = canvasTex(256, 256, (g) => {
    const [bl, br, by] = e.brows;
    if (style.blush) { g.fillStyle = 'rgba(255,105,120,0.35)'; g.beginPath(); g.ellipse(64, 150, 20, 11, 0, 0, 7); g.ellipse(192, 150, 20, 11, 0, 0, 7); g.fill(); }
    if (style.freckles) { g.fillStyle = 'rgba(120,60,30,0.6)'; for (const [fx, fy] of [[60, 140], [72, 148], [54, 152], [196, 140], [184, 148], [202, 152]]) { g.beginPath(); g.arc(fx, fy, 3.2, 0, 7); g.fill(); } }
    drawEye(g, 88, 108, e.eyes, style, -1); drawEye(g, 168, 108, e.eyes, style, 1);
    if (style.lashes && ['open', 'wide', 'half', 'halfsad', 'flat'].includes(e.eyes)) {
      g.strokeStyle = '#141414'; g.lineWidth = 5; g.lineCap = 'round';
      for (const [x, s] of [[88, -1], [168, 1]]) { g.beginPath(); g.moveTo(x + s * 14, y0(e) - 18); g.lineTo(x + s * 26, y0(e) - 28); g.stroke(); }
    }
    // brows
    g.strokeStyle = style.browColor || '#141414'; g.lineWidth = style.thickBrows ? 11 : 8; g.lineCap = 'round';
    const byy = 70 + by;
    g.beginPath(); g.moveTo(66, byy + bl * 22); g.lineTo(106, byy - bl * 22); g.stroke();
    g.beginPath(); g.moveTo(150, byy - br * 22); g.lineTo(190, byy + br * 22); g.stroke();
    drawMouth(g, e.mouth);
    if (style.bandaid) {
      g.save(); g.translate(188, 158); g.rotate(-0.5); g.fillStyle = '#e9c39a'; rr(g, -26, -9, 52, 18, 8); g.fill();
      g.fillStyle = '#d4a77a'; g.fillRect(-9, -9, 18, 18); g.fillStyle = '#b98a5f'; for (const p of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { g.beginPath(); g.arc(p[0], p[1], 1.6, 0, 7); g.fill(); } g.restore();
    }
    if (style.stubble) { g.fillStyle = 'rgba(40,30,25,0.35)'; g.beginPath(); g.ellipse(128, 200, 78, 46, 0, 0, Math.PI); g.fill(); g.fillStyle = 'rgba(40,30,25,0.5)'; for (let i = 0; i < 70; i++) { const a = Math.PI * (i * 0.61803 % 1), r = 40 + (i * 37 % 34); g.fillRect(128 + Math.cos(a) * r * 1.6 - 1, 200 + Math.sin(a) * r * 0.9 - 1, 3, 3); } }
    if (style.dirt) { g.fillStyle = 'rgba(80,60,40,0.4)'; g.beginPath(); g.ellipse(52, 172, 18, 10, 0.5, 0, 7); g.ellipse(206, 60, 14, 8, -0.4, 0, 7); g.fill(); }
    if (style.scar) { g.strokeStyle = '#4a2a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(170, 60); g.lineTo(190, 92); for (let i = 0; i < 3; i++) { g.moveTo(172 + i * 7, 70 + i * 9); g.lineTo(186 + i * 7, 66 + i * 9); } g.stroke(); }
    if (e.tears) { g.fillStyle = '#8fe0ff'; for (const tx of [78, 178]) { g.fillRect(tx - 7, 120, 14, 70); g.beginPath(); g.arc(tx, 192, 11, 0, 7); g.fill(); } }
    if (e.sweat) { g.fillStyle = '#7fd3ff'; g.beginPath(); g.moveTo(214, 52); g.quadraticCurveTo(230, 82, 214, 88); g.quadraticCurveTo(198, 82, 214, 52); g.fill(); }
  });
  faceCache.set(k, tex);
  return tex;
}
const y0 = () => 108;

// ---------- torso decals ----------
function decal(kind, c) {
  return canvasTex(256, 256, (g) => {
    g.lineCap = 'round';
    if (kind === 'hoodie') {
      g.fillStyle = 'rgba(0,0,0,0.13)'; rr(g, 58, 150, 140, 70, 18); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 4; g.beginPath(); g.moveTo(58, 185); g.lineTo(198, 185); g.stroke();
      g.strokeStyle = '#f2f2f2'; g.lineWidth = 6; g.beginPath(); g.moveTo(108, 8); g.lineTo(104, 78); g.moveTo(148, 8); g.lineTo(152, 78); g.stroke();
      g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc(104, 82, 6, 0, 7); g.arc(152, 82, 6, 0, 7); g.fill();
      
    } else if (kind === 'letterman') {
      g.fillStyle = '#f5f5f5'; g.fillRect(0, 0, 256, 16); g.fillRect(0, 236, 256, 20);
      g.fillStyle = '#7a0f16'; g.fillRect(0, 238, 256, 6);
      g.fillStyle = '#f5f5f5'; g.fillRect(124, 16, 8, 220);
      g.fillStyle = '#ddd'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(142, 50 + i * 40, 6, 0, 7); g.fill(); }
      g.font = '900 120px Georgia, serif'; g.textAlign = 'center'; g.lineWidth = 12; g.strokeStyle = '#f5f5f5'; g.strokeText('T', 72, 150); g.fillStyle = '#ffcf33'; g.fillText('T', 72, 150);
    } else if (kind === 'rocket') {
      g.fillStyle = 'rgba(0,0,0,0.15)'; g.beginPath(); g.arc(128, 0, 46, 0, Math.PI); g.fill();
      g.save(); g.translate(128, 140); g.rotate(-0.5);
      g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(-14, 52); g.lineTo(0, 92); g.lineTo(14, 52); g.fill();
      g.fillStyle = '#e8423f'; g.beginPath(); g.moveTo(-26, 30); g.lineTo(-40, 58); g.lineTo(-18, 50); g.fill(); g.beginPath(); g.moveTo(26, 30); g.lineTo(40, 58); g.lineTo(18, 50); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -70); g.quadraticCurveTo(30, -30, 24, 50); g.lineTo(-24, 50); g.quadraticCurveTo(-30, -30, 0, -70); g.fill();
      g.fillStyle = '#e8423f'; g.beginPath(); g.moveTo(0, -70); g.quadraticCurveTo(18, -50, 20, -36); g.lineTo(-20, -36); g.quadraticCurveTo(-18, -50, 0, -70); g.fill();
      g.fillStyle = '#3db5ff'; g.beginPath(); g.arc(0, -6, 12, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#1a3a6a'; g.stroke();
      g.restore();
      g.fillStyle = '#ffffff'; for (const [x, y] of [[50, 60], [200, 90], [60, 200], [210, 210], [190, 40]]) { g.fillRect(x, y, 6, 6); }
    } else if (kind === 'tee') {
      g.fillStyle = c || '#ffffff'; g.fillRect(0, 100, 256, 34);
      g.fillStyle = 'rgba(0,0,0,0.15)'; g.beginPath(); g.arc(128, 0, 46, 0, Math.PI); g.fill();
    } else if (kind === 'sweater') {
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(78, 0); g.lineTo(128, 60); g.lineTo(178, 0); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 6;
      for (let x = 40; x < 256; x += 60) { g.beginPath(); for (let y = 70; y < 256; y += 20) { g.lineTo(x + (y % 40 ? 10 : -10), y); } g.stroke(); }
      g.fillStyle = '#ffd34d'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.fillText('★', 128, 160);
    } else if (kind === 'vest') {
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(88, 0); g.lineTo(128, 90); g.lineTo(168, 0); g.fill();
      g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(120, 20); g.lineTo(136, 20); g.lineTo(140, 120); g.lineTo(128, 136); g.lineTo(116, 120); g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(190, 120, 40, 50); g.fillStyle = '#2c7be5'; g.fillRect(196, 112, 5, 30); g.fillStyle = '#e74c3c'; g.fillRect(206, 112, 5, 26);
    } else if (kind === 'apron') {
      g.fillStyle = '#fff4f7'; g.beginPath(); g.moveTo(70, 40); g.lineTo(186, 40); g.lineTo(200, 256); g.lineTo(56, 256); g.fill();
      g.strokeStyle = '#fff4f7'; g.lineWidth = 8; g.beginPath(); g.moveTo(70, 44); g.lineTo(98, 0); g.moveTo(186, 44); g.lineTo(158, 0); g.stroke();
      g.fillStyle = '#ff7aa8'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.fillText('♥', 128, 170);
    } else if (kind === 'labcoat') {
      g.fillStyle = '#4d6b8a'; g.beginPath(); g.moveTo(96, 0); g.lineTo(128, 120); g.lineTo(160, 0); g.fill();
      g.strokeStyle = '#c9c9c9'; g.lineWidth = 5; g.beginPath(); g.moveTo(96, 0); g.lineTo(128, 256); g.moveTo(160, 0); g.lineTo(128, 256); g.stroke();
      g.fillStyle = '#bfbfbf'; g.fillRect(30, 150, 50, 40);
      g.fillStyle = '#6dd36d'; g.beginPath(); g.ellipse(70, 220, 30, 14, 0.4, 0, 7); g.fill();
    } else if (kind === 'torn') {
      g.fillStyle = c || '#3f6f3a';
      for (const [x, y, s] of [[60, 70, 30], [180, 160, 38], [110, 210, 26]]) { g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; const r = s * (i % 2 ? 0.55 : 1); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
      g.fillStyle = 'rgba(60,40,20,0.35)'; g.beginPath(); g.ellipse(150, 60, 40, 20, 0.3, 0, 7); g.fill();
    } else if (kind === 'nerd') {
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(98, 0); g.lineTo(128, 40); g.lineTo(158, 0); g.fill();
      g.fillStyle = '#1f3a93'; g.beginPath(); g.moveTo(122, 30); g.lineTo(134, 30); g.lineTo(130, 46); g.lineTo(126, 46); g.fill();
      g.fillStyle = '#1f3a93'; g.beginPath(); g.moveTo(112, 18); g.lineTo(128, 30); g.lineTo(112, 42); g.moveTo(144, 18); g.lineTo(128, 30); g.lineTo(144, 42); g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(176, 110, 46, 56); g.fillStyle = '#e67e22'; g.fillRect(184, 100, 6, 36); g.fillStyle = '#27ae60'; g.fillRect(196, 100, 6, 30); g.fillStyle = '#2980b9'; g.fillRect(208, 100, 6, 34);
    } else if (kind === 'suit') {
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(84, 0); g.lineTo(128, 120); g.lineTo(172, 0); g.fill();
      g.fillStyle = c || '#c9302c'; g.beginPath(); g.moveTo(120, 6); g.lineTo(136, 6); g.lineTo(142, 110); g.lineTo(128, 126); g.lineTo(114, 110); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(84, 0); g.lineTo(120, 150); g.moveTo(172, 0); g.lineTo(136, 150); g.stroke();
      g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(186, 96); g.lineTo(222, 96); g.lineTo(212, 112); g.lineTo(196, 112); g.fill();
      g.fillStyle = '#e8b923'; for (const y of [160, 200]) { g.beginPath(); g.arc(128, y, 6, 0, 7); g.fill(); }
    } else if (kind === 'dress') {
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.moveTo(70, 0); g.lineTo(128, 70); g.lineTo(186, 0); g.fill();
      g.fillStyle = '#ffd23f'; g.fillRect(0, 180, 256, 18);
      g.fillStyle = '#fff6c2'; for (const [x, y] of [[60, 110], [190, 80], [150, 140], [90, 220], [200, 230]]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
      g.fillStyle = '#e8b923'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(80 + i * 12, 30 + Math.sin(i / 8 * Math.PI) * 30, 5, 0, 7); g.fill(); }
    } else if (kind === 'patched') {
      g.fillStyle = 'rgba(60,45,30,0.35)'; for (const [x, y, rx, ry] of [[70, 200, 50, 26], [190, 60, 36, 20], [140, 140, 26, 40]]) { g.beginPath(); g.ellipse(x, y, rx, ry, 0.4, 0, 7); g.fill(); }
      const P = [[40, 40, 60, 50, '#8a6d3b'], [160, 170, 64, 56, '#5b6b3a'], [150, 20, 44, 40, '#7a4b4b']];
      for (const [x, y, w, h, cc] of P) { g.fillStyle = cc; g.fillRect(x, y, w, h); g.strokeStyle = '#e8e0c8'; g.setLineDash([6, 6]); g.lineWidth = 3; g.strokeRect(x + 4, y + 4, w - 8, h - 8); g.setLineDash([]); }
      g.fillStyle = 'rgba(0,0,0,0.55)'; for (const [x, y] of [[100, 110], [215, 130], [60, 150]]) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, r = i % 2 ? 6 : 13; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 250); for (let x = 0; x <= 256; x += 16) g.lineTo(x, 240 + (x % 32 ? 12 : 0)); g.stroke();
    } else if (kind === 'stripes') {
      g.fillStyle = c || 'rgba(255,255,255,0.6)'; for (let y = 30; y < 256; y += 56) g.fillRect(0, y, 256, 22);
    }
  });
}

// ---------- characters ----------
export class Char {
  constructor(cfg) {
    this.cfg = cfg;
    const root = (this.root = new THREE.Group());
    const body = (this.body = new THREE.Group()); root.add(body);
    const skin = mat(cfg.skin), shirt = mat(cfg.shirt), pants = mat(cfg.pants), shoes = mat(cfg.shoes || '#2a2a2e');
    const sleeve = mat(cfg.sleeve || cfg.shirt);
    // legs
    const mkLeg = (x) => {
      const p = new THREE.Group(); p.position.set(x, 2, 0);
      p.add(at(rbox(0.98, 1.75, 0.98, pants, 0.12), 0, -0.85, 0));
      p.add(at(rbox(1.0, 0.42, 1.14, shoes, 0.12), 0, -1.79, 0.06));
      if (cfg.socks) p.add(at(rbox(1.0, 0.16, 1.0, mat(cfg.socks), 0.05), 0, -1.52, 0));
      body.add(p); return p;
    };
    this.lLeg = mkLeg(-0.5); this.rLeg = mkLeg(0.5);
    // torso
    this.torso = new THREE.Group(); this.torso.position.set(0, 2, 0); body.add(this.torso);
    this.torso.add(at(rbox(2, 2, 1, shirt, 0.12), 0, 1, 0));
    if (cfg.belt !== false) this.torso.add(at(rbox(2.02, 0.22, 1.02, mat(cfg.beltColor || '#3a2a1e'), 0.05), 0, 0.11, 0));
    if (cfg.decal) { const d = plane(1.94, 1.94, decal(cfg.decal, cfg.decalColor)); d.position.set(0, 1, 0.505); this.torso.add(d); }
    if (cfg.hood) this.torso.add(at(rbox(1.7, 0.6, 0.6, shirt, 0.25), 0, 2.0, -0.45, 0.5));
    if (cfg.backpack) { this.torso.add(at(rbox(1.5, 1.6, 0.6, mat(cfg.backpack), 0.2), 0, 1.1, -0.75)); this.torso.add(at(rbox(1.2, 0.6, 0.25, mat(cfg.backpack), 0.1), 0, 0.7, -1.1)); }
    // arms (pivot at shoulder)
    const mkArm = (x) => {
      const p = new THREE.Group(); p.position.set(x, 3.8, 0);
      if (cfg.sleeves === 'short') {
        p.add(at(rbox(0.98, 0.75, 0.98, sleeve, 0.12), 0, -0.2, 0));
        p.add(at(rbox(0.9, 1.3, 0.9, skin, 0.12), 0, -1.17, 0));
      } else {
        p.add(at(rbox(0.98, 1.55, 0.98, sleeve, 0.12), 0, -0.6, 0));
        if (cfg.cuff) p.add(at(rbox(1.0, 0.18, 1.0, mat(cfg.cuff), 0.05), 0, -1.32, 0));
        p.add(at(rbox(0.86, 0.48, 0.86, skin, 0.14), 0, -1.6, 0));
      }
      body.add(p); return p;
    };
    this.lArm = mkArm(-1.5); this.rArm = mkArm(1.5);
    // head
    this.neck = new THREE.Group(); this.neck.position.set(0, 4, 0); body.add(this.neck);
    this.head = new THREE.Group(); this.neck.add(this.head);
    this.head.add(at(rbox(1.25, 1.2, 1.2, skin, 0.3), 0, 0.62, 0));
    this.faceStyle = cfg.face || {};
    this.faceMat = new THREE.MeshStandardMaterial({ map: faceTex(this.faceStyle, 'neutral'), transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
    this.faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 1.08), this.faceMat);
    this.faceMesh.position.set(0, 0.6, 0.603); this.head.add(this.faceMesh);
    this.expr = 'neutral';
    buildHair(this, cfg);
    if (cfg.glasses) {
      const gm = mat(cfg.glasses);
      const gl = new THREE.Group(); gl.position.set(0, 0.68, 0.64);
      for (const x of [-0.26, 0.26]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.04, 8, 24), gm); ring.position.x = x; gl.add(ring);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.25, roughness: 0.1 })); lens.position.x = x; gl.add(lens);
      }
      gl.add(at(rbox(0.16, 0.05, 0.05, gm, 0.01), 0, 0.02, 0));
      this.head.add(gl);
    }
    if (cfg.beard) this.head.add(at(rbox(1.28, 0.55, 0.3, mat(cfg.beard), 0.14), 0, 0.12, 0.5));
    if (cfg.goldChain) { const gm = mat('#ffcf33', { metalness: 0.8, roughness: 0.25, emissive: '#7a5200', emissiveIntensity: 0.3 }); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.2; this.torso.add(at(rbox(0.2, 0.2, 0.12, gm, 0.05), Math.sin(a) * 0.55, 1.95 - Math.cos(a) * 0.55 + 0.4, 0.56)); } }
    if (cfg.scarf) { this.torso.add(at(rbox(1.7, 0.45, 1.2, mat(cfg.scarf), 0.2), 0, 1.95, 0)); this.torso.add(at(rbox(0.45, 1.1, 0.2, mat(cfg.scarf), 0.1), 0.45, 1.35, 0.6, 0, 0, 0.12)); }
    if (cfg.blanket) { this.torso.add(at(rbox(2.4, 2.4, 0.3, mat(cfg.blanket, { roughness: 1 }), 0.15), 0, 0.9, -0.7, 0.12)); this.torso.add(at(rbox(2.5, 0.5, 1.4, mat(cfg.blanket, { roughness: 1 }), 0.2), 0, 2.0, -0.2)); }
    if (cfg.watch) { const w = at(rbox(1.0, 0.25, 1.0, mat('#ffcf33', { metalness: 0.8, roughness: 0.2 }), 0.08), 0, -1.25, 0); this.rArm.add(w); }
    this.root.traverse((o) => { if (o.isMesh && o !== this.faceMesh) o.castShadow = true; });
    if (cfg.bar) { this.bar = new HealthBar(cfg.bar); this.bar.sprite.position.set(0, cfg.barY || 6.35, 0); root.add(this.bar.sprite); }
  }
  face(expr) { if (expr !== this.expr) { this.expr = expr; this.faceMat.map = faceTex(this.faceStyle, expr); this.faceMat.needsUpdate = true; } return this; }
  glow(on) { this.faceMat.emissive = new THREE.Color(on ? '#ffffff' : '#000000'); this.faceMat.emissiveMap = on ? this.faceMat.map : null; this.faceMat.emissiveIntensity = on ? 1.6 : 0; this.faceMat.needsUpdate = true; }
  place(x, y, z, ry = 0) { this.root.position.set(x, y, z); this.root.rotation.set(0, ry, 0); return this; }
  // full pose reset + params (radians)
  pose(p = {}) {
    const z3 = [0, 0, 0];
    const set = (o, v) => { v = v || z3; o.rotation.set(v[0], v[1], v[2]); };
    set(this.lArm, p.lArm); set(this.rArm, p.rArm); set(this.lLeg, p.lLeg); set(this.rLeg, p.rLeg);
    set(this.head, p.head); set(this.body, p.body);
    this.body.position.set(0, p.bob || 0, 0);
    return this;
  }
  walk(phase, amp = 0.7, extra = {}) {
    const s = Math.sin(phase);
    return this.pose({ lLeg: [s * amp, 0, 0], rLeg: [-s * amp, 0, 0], lArm: [-s * amp * 0.9, 0, -0.05], rArm: [s * amp * 0.9, 0, 0.05], bob: Math.abs(Math.cos(phase)) * 0.12 * amp, ...extra });
  }
  run(phase, extra = {}) {
    const s = Math.sin(phase);
    return this.pose({ lLeg: [s * 1.1, 0, 0], rLeg: [-s * 1.1, 0, 0], lArm: [-s * 1.2, 0, -0.1], rArm: [s * 1.2, 0, 0.1], body: [0.18, 0, 0], bob: Math.abs(Math.cos(phase)) * 0.3, ...extra });
  }
  zwalk(phase, seed = 0, extra = {}) {
    const s = Math.sin(phase);
    return this.pose({ lLeg: [s * 0.45, 0, 0], rLeg: [-s * 0.45, 0, 0], lArm: [-1.45 + Math.sin(phase * 0.5 + seed) * 0.12, 0, 0.05], rArm: [-1.5 + Math.cos(phase * 0.5 + seed) * 0.12, 0, -0.05], head: [0.15, Math.sin(phase * 0.3 + seed) * 0.2, 0.25 * Math.sin(seed * 3 + phase * 0.25)], body: [0.08, 0, Math.sin(phase) * 0.07], bob: Math.abs(Math.cos(phase)) * 0.08, ...extra });
  }
}

function buildHair(c, cfg) {
  const h = c.head, hm = mat(cfg.hairColor || '#2b1d14', { roughness: 0.8 });
  const add = (w, hh, d, x, y, z, rx = 0, ry = 0, rz = 0, m = hm, r = 0.14) => h.add(at(rbox(w, hh, d, m, r), x, y, z, rx, ry, rz));
  switch (cfg.hair) {
    case 'messy': // narrator: spiky messy
      add(1.36, 0.42, 1.3, 0, 1.2, -0.02, 0, 0, 0, hm, 0.16);
      add(1.34, 0.9, 0.3, 0, 0.88, -0.52);
      for (const [x, z, rx, rz, s] of [[-0.42, 0.3, 0.5, 0.35, 0.45], [0.05, 0.3, 0.6, -0.1, 0.5], [0.45, 0.22, 0.45, -0.45, 0.42], [-0.2, -0.25, -0.4, 0.3, 0.45], [0.3, -0.3, -0.5, -0.3, 0.45], [0, 0, 0, 0, 0.5]]) add(0.36, s, 0.36, x, 1.42, z, rx, 0, rz, hm, 0.1);
      add(0.42, 0.26, 0.16, -0.36, 1.08, 0.6, 0.2, 0, 0.3); add(0.36, 0.22, 0.16, 0.2, 1.1, 0.62, 0.25, 0, -0.2);
      break;
    case 'swoop': // tyler: blond swoop + fade
      add(1.32, 0.3, 1.28, 0, 1.15, -0.02);
      add(1.0, 0.5, 1.1, 0.12, 1.36, 0.05, 0, 0, -0.08, hm, 0.2);
      add(0.95, 0.38, 0.5, 0.2, 1.42, 0.52, -0.5, 0, -0.25, hm, 0.16);
      add(1.32, 0.7, 0.24, 0, 0.92, -0.55);
      break;
    case 'beanie': {
      const bm = mat(cfg.hatColor || '#2e9e5b');
      add(1.4, 0.7, 1.36, 0, 1.22, -0.02, 0, 0, 0, bm, 0.32);
      add(1.44, 0.26, 1.4, 0, 0.98, -0.02, 0, 0, 0, mat(cfg.hatColor2 || '#22774a'), 0.1);
      add(0.36, 0.36, 0.36, 0, 1.65, 0, 0, 0, 0, mat('#f4f4f4'), 0.17);
      break; }
    case 'capback': {
      const cm = mat(cfg.hatColor || '#d63031');
      add(1.36, 0.28, 1.3, 0, 0.96, 0, 0, 0, 0, hm, 0.12);
      add(1.36, 0.5, 1.32, 0, 1.22, 0, 0, 0, 0, cm, 0.24);
      add(1.0, 0.1, 0.75, 0, 1.06, -0.95, 0.12, 0, 0, cm, 0.04);
      add(0.4, 0.12, 0.05, 0, 1.15, 0.665, 0, 0, 0, mat('#ffffff'), 0.02);
      break; }
    case 'ponytail': {
      add(1.34, 0.36, 1.3, 0, 1.16, -0.02, 0, 0, 0, hm, 0.16);
      add(1.34, 1.05, 0.28, 0, 0.8, -0.52);
      add(0.26, 0.9, 1.2, -0.62, 0.86, -0.05, 0, 0, 0, hm, 0.1); add(0.26, 0.9, 1.2, 0.62, 0.86, -0.05, 0, 0, 0, hm, 0.1);
      add(0.5, 1.4, 0.5, 0, 0.62, -0.82, -0.35, 0, 0, hm, 0.22);
      add(0.4, 0.2, 0.4, 0, 1.12, -0.7, 0, 0, 0, mat(cfg.hatColor || '#f1c40f'), 0.08);
      add(1.4, 0.14, 1.36, 0, 1.08, 0, 0, 0, 0, mat(cfg.hatColor || '#f1c40f', { metalness: 0.5, roughness: 0.3 }), 0.06);
      add(1.2, 0.3, 0.2, 0, 1.08, 0.58, 0.3, 0, 0, hm, 0.08);
      break; }
    case 'pigtails':
      add(1.34, 0.36, 1.3, 0, 1.16, -0.02, 0, 0, 0, hm, 0.16);
      add(1.34, 0.7, 0.26, 0, 0.95, -0.54);
      add(1.3, 0.22, 0.3, 0, 1.05, 0.55, 0.2);
      for (const x of [-0.85, 0.85]) { add(0.5, 0.5, 0.5, x, 0.95, -0.2, 0, 0, 0, hm, 0.22); add(0.42, 0.9, 0.42, x * 1.05, 0.4, -0.2, 0, 0, x * 0.2, hm, 0.2); add(0.3, 0.2, 0.3, x * 0.92, 0.95, -0.2, 0, 0, 0, mat(cfg.hatColor || '#ff5fa2'), 0.08); }
      break;
    case 'tophat':
      add(1.32, 0.3, 1.28, 0, 1.12, -0.02, 0, 0, 0, hm, 0.1);
      add(2.0, 0.12, 1.9, 0, 1.3, 0, 0, 0, 0, mat(cfg.hatColor || '#111'), 0.05);
      add(1.25, 1.2, 1.2, 0, 1.95, 0, 0, 0, 0, mat(cfg.hatColor || '#111'), 0.08);
      add(1.27, 0.22, 1.22, 0, 1.48, 0, 0, 0, 0, mat('#d4a017'), 0.05);
      add(1.0, 0.18, 0.16, 0, 0.32, 0.62, 0, 0, 0, hm, 0.06);
      break;
    case 'bun':
      add(1.34, 0.36, 1.3, 0, 1.16, -0.02, 0, 0, 0, hm, 0.16);
      add(1.34, 0.6, 0.26, 0, 0.98, -0.54);
      add(0.7, 0.6, 0.7, 0, 1.55, -0.25, 0, 0, 0, hm, 0.3);
      add(0.24, 0.6, 1.0, -0.62, 0.95, -0.1, 0, 0, 0, hm, 0.08); add(0.24, 0.6, 1.0, 0.62, 0.95, -0.1, 0, 0, 0, hm, 0.08);
      break;
    case 'curly':
      for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; const r = i % 2 ? 0.5 : 0.35; add(0.48, 0.48, 0.48, Math.cos(a) * r, 1.28 + (i % 3) * 0.06, Math.sin(a) * r - 0.05, 0, a, 0, hm, 0.22); }
      add(1.3, 0.4, 1.25, 0, 1.15, -0.05, 0, 0, 0, hm, 0.18);
      add(1.32, 0.7, 0.3, 0, 0.9, -0.52, 0, 0, 0, hm, 0.12);
      break;
    case 'bowl':
      add(1.38, 0.5, 1.34, 0, 1.12, -0.02, 0, 0, 0, hm, 0.2);
      add(1.38, 0.24, 0.24, 0, 0.94, 0.6, 0, 0, 0, hm, 0.08);
      add(1.38, 0.8, 0.3, 0, 0.82, -0.55);
      break;
    case 'buzz':
      add(1.3, 0.16, 1.26, 0, 1.18, -0.02, 0, 0, 0, hm, 0.07);
      break;
    case 'zpatch':
      add(0.6, 0.2, 0.5, -0.25, 1.22, -0.1, 0, 0, 0.15, hm, 0.08);
      add(0.4, 0.3, 0.4, 0.35, 1.22, 0.2, 0.3, 0, -0.3, hm, 0.08);
      add(1.2, 0.5, 0.24, 0, 0.95, -0.55, 0, 0, 0, hm, 0.06);
      break;
    case 'zmohawk':
      for (let i = 0; i < 4; i++) add(0.25, 0.4, 0.3, 0, 1.3, 0.4 - i * 0.32, -0.3, 0, 0, hm, 0.06);
      break;
  }
  if (cfg.helmet) {
    const hm2 = new THREE.MeshStandardMaterial({ color: '#e8f6ff', roughness: 0.1, transparent: true, opacity: 0.55 });
    h.add(at(rbox(1.62, 0.85, 1.55, mat('#ff6b35'), 0.38), 0, 1.38, -0.02));
    h.add(at(rbox(0.2, 0.9, 0.2, mat('#222'), 0.05), -0.7, 0.75, 0.25));
    h.add(at(rbox(0.2, 0.9, 0.2, mat('#222'), 0.05), 0.7, 0.75, 0.25));
  }
}

// bubble wrap overlay
export function bubbleWrap(c) {
  const tex = canvasTex(256, 256, (g) => {
    g.fillStyle = 'rgba(220,240,255,0.18)'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const cx = x * 32 + 16 + (y % 2) * 16, cy = y * 32 + 16;
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(cx, cy, 13, 0, 7); g.fill();
      g.strokeStyle = 'rgba(160,210,255,0.8)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(cx - 4, cy - 5, 4, 0, 7); g.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1.5, 1.5);
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.15, metalness: 0.1, color: '#ffffff', depthWrite: false });
  const add = (parent, w, h, d, x, y, z) => { const b = rbox(w, h, d, m, 0.2, false); b.position.set(x, y, z); parent.add(b); return b; };
  add(c.torso, 2.4, 2.35, 1.4, 0, 1.0, 0);
  for (const a of [c.lArm, c.rArm]) add(a, 1.3, 2.25, 1.3, 0, -0.75, 0);
  for (const l of [c.lLeg, c.rLeg]) add(l, 1.25, 1.65, 1.3, 0, -0.75, 0);
  add(c.head, 1.6, 0.45, 1.5, 0, 0.0, 0); // neck roll
}

// ---------- health bar ----------
export const fmtHP = (v) => (v > 0 && v < 1 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US'));
export class HealthBar {
  constructor(o) {
    this.o = { grade: 'F', color: '#ff3b3b', max: 10, flash: 0, ...o };
    this.o.cur = this.o.max; this.o.ghost = this.o.max;
    this.tex = canvasTex(640, 160, (g) => this.draw(g));
    const m = new THREE.SpriteMaterial({ map: this.tex, depthTest: true, transparent: true });
    this.sprite = new THREE.Sprite(m); this.sprite.scale.set(3.6, 0.9, 1); this.sprite.renderOrder = 10;
    this.key = '';
    if (this.o.huge) this.buildHuge();
  }
  // A-grade: absurdly long camera-facing bar that runs off screen and through walls
  buildHuge() {
    const g = new THREE.Group(); const o = this.o;
    const LEN = 90;
    this.hugeTex = canvasTex(4096, 64, (c) => this.drawHuge(c));
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(LEN, 0.62).translate(LEN / 2, 0, 0), new THREE.MeshBasicMaterial({ map: this.hugeTex, transparent: true, depthWrite: false, toneMapped: false }));
    bar.position.x = -1.25; bar.renderOrder = 9; g.add(bar);
    const badgeTex = canvasTex(160, 160, (c) => { c.fillStyle = o.color; c.beginPath(); c.arc(80, 80, 66, 0, 7); c.fill(); c.lineWidth = 9; c.strokeStyle = '#fff'; c.stroke(); c.font = `900 ${o.grade.length > 1 ? 64 : 80}px "Luckiest Guy", Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 10; c.strokeStyle = '#000'; c.strokeText(o.grade, 80, 88); c.fillStyle = '#fff'; c.fillText(o.grade, 80, 88); });
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, depthWrite: false, toneMapped: false }));
    badge.position.set(-1.55, 0, 0.01); badge.renderOrder = 11; g.add(badge);
    const popTex = canvasTex(256, 96, (c) => { c.font = '900 64px "Luckiest Guy", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 12; c.strokeStyle = '#000'; c.strokeText('-0.01%', 128, 52); c.fillStyle = '#fff'; c.fillText('-0.01%', 128, 52); });
    const pop = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.98), new THREE.MeshBasicMaterial({ map: popTex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    pop.renderOrder = 12; pop.visible = false; g.add(pop);
    const q = new THREE.Quaternion(), pq = new THREE.Quaternion();
    bar.onBeforeRender = badge.onBeforeRender = (r, sc, cam) => {
      g.parent.getWorldQuaternion(pq); q.copy(pq).invert().multiply(cam.quaternion); g.quaternion.copy(q); g.updateMatrixWorld(true);
    };
    this.hugeBar = bar; this.pop = pop; this.sprite = g;
  }
  drawHuge(c) {
    const { color, max, cur, ghost, flash } = this.o; const W = 4096;
    c.clearRect(0, 0, W, 64);
    c.fillStyle = '#1b1d24'; c.fillRect(0, 4, W, 56);
    const f = Math.max(0, Math.min(1, cur / max)), gh = Math.max(0, Math.min(1, ghost / max));
    c.fillStyle = '#ffffff'; c.fillRect(6, 10, (W - 12) * gh, 44);
    c.fillStyle = flash > 0 ? mixHex(color, '#ffffff', flash) : color; c.fillRect(6, 10, (W - 12) * f, 44);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(6, 13, (W - 12) * f, 12);
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 6 + 46; x < W; x += 46) c.fillRect(x, 10, 3, 44);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, 5); c.fillRect(0, 59, W, 5); c.fillRect(0, 0, 5, 64);
  }
  set(p) {
    Object.assign(this.o, p);
    const k = JSON.stringify(this.o);
    if (k !== this.key) { this.key = k; if (this.hugeTex) redraw(this.hugeTex, (g) => this.drawHuge(g)); else redraw(this.tex, (g) => this.draw(g)); }
  }
  // deterministic damage animation: hit at time `hit` removing fraction `frac` of max
  damage(t, hit, frac, from = 1) {
    const M = this.o.max, start = M * from;
    if (t < hit) { if (this.pop) this.pop.visible = false; return this.set({ cur: start, ghost: start, flash: 0 }); }
    const a = t - hit, end = Math.max(0, start - M * frac);
    if (this.pop) { this.pop.visible = a < 1.3; this.pop.position.set(0.2, 0.6 + a * 0.9, 0.02); this.pop.material.opacity = a > 0.9 ? 1 - (a - 0.9) / 0.4 : 1; this.pop.scale.setScalar(a < 0.1 ? 0.5 + a * 5 : 1); }
    this.set({ cur: lerp(start, end, easeOut(seg(a, 0, 0.16))), ghost: lerp(start, end, easeIO(seg(a, 0.4, 0.95))), flash: a < 0.45 ? 0.65 * (Math.floor(a * 22) % 2) : 0 });
  }
  draw(g) {
    const { grade, color, max, cur, ghost, flash, len } = this.o;
    const L = len ?? 1;                       // bar length by grade (F short ... A long)
    const BW = 70 + 400 * L, total = 146 + BW + 12;
    const x0 = (640 - total) / 2;            // keep the whole bar centered over the head
    const bx = x0 + 120, inner = bx + 11, IW = BW - 22;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 10;
    g.fillStyle = '#1b1d24'; rr(g, bx, 44, BW, 76, 24); g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#ffffff'; g.lineWidth = 7; rr(g, bx, 44, BW, 76, 24); g.stroke();
    const w = (v) => (v <= 0 ? 0 : Math.max(18, IW * Math.min(1, v / max)));
    if (ghost > cur) { g.fillStyle = 'rgba(255,255,255,0.92)'; rr(g, inner, 55, w(ghost), 54, 16); g.fill(); }
    const col = flash > 0 ? mixHex(color, '#ffffff', flash) : color;
    const fw = w(cur);
    if (fw > 0) {
      g.fillStyle = col; rr(g, inner, 55, fw, 54, 16); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)'; rr(g, inner + 6, 59, Math.max(0, fw - 12), 16, 8); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3;
      for (let k = 1; k < Math.round(2 + L * 8); k++) { const xx = inner + (IW * k) / Math.round(2 + L * 8); if (xx < inner + fw - 4) { g.beginPath(); g.moveTo(xx, 58); g.lineTo(xx, 106); g.stroke(); } }
    }
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 10;
    g.fillStyle = color; g.beginPath(); g.arc(x0 + 80, 82, 66, 0, 7); g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
    g.font = `900 ${grade.length > 1 ? 64 : 78}px "Luckiest Guy", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = '#000'; g.strokeText(grade, x0 + 80, 90); g.fillStyle = '#fff'; g.fillText(grade, x0 + 80, 90);
    g.restore();
  }
}
export function mixHex(a, b, k) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (p, s) => (p >> s) & 255;
  const m = (s) => Math.round(lerp(ch(pa, s), ch(pb, s), k));
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}
export const GRADE = {
  F: { grade: 'F', color: '#ff2d3a', max: 10, dmg: 0.85, len: 0.12 }, D: { grade: 'D', color: '#ff8a1a', max: 25, dmg: 0.55, len: 0.32 },
  C: { grade: 'C', color: '#ffc21a', max: 45, dmg: 0.32, len: 0.52 }, B: { grade: 'B', color: '#38d65a', max: 70, dmg: 0.15, len: 0.75 },
  A: { grade: 'A', color: '#ffb300', max: 100, dmg: 0.0001, len: 1.0, huge: true }, Ap: { grade: 'A+', color: '#ffb300', max: 100, dmg: 0.0001, len: 1.0, huge: true },
};
