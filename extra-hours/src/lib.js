// Core helpers: materials, primitives, R6 characters with expressive faces, props.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';

export { THREE };

// ---------- math ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t) => Math.pow(clamp(t), 3);
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const backOut = (t) => { t = clamp(t); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
export function noise1(x) { const i = Math.floor(x), f = x - i; const u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; }
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- materials ----------
const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!opts.unique && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.75, metalness: opts.metal ?? 0, ...(opts.emissive ? { emissive: opts.emissive, emissiveIntensity: opts.ei ?? 1 } : {}), ...(opts.transparent ? { transparent: true, opacity: opts.opacity ?? 1 } : {}) });
  if (!opts.unique) matCache.set(key, m);
  return m;
}
export function box(w, h, d, color, x = 0, y = 0, z = 0, opts = {}) {
  const g = opts.round ? new RoundedBoxGeometry(w, h, d, 2, Math.min(opts.round, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(g, opts.material || mat(color, opts));
  m.position.set(x, y, z);
  m.castShadow = opts.cast ?? true; m.receiveShadow = opts.receive ?? true;
  return m;
}
export function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, opts.seg || 20), opts.material || mat(color, opts));
  m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; return m;
}
export function sphere(r, color, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), opts.material || mat(color, opts));
  m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; return m;
}
export function group(...kids) { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; }

// ---------- canvas textures ----------
export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opts.repeat); }
  return t;
}
export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// A flat sign/label plane
export function signPlane(w, h, draw, pxPerUnit = 200, opts = {}) {
  const tex = canvasTex(Math.round(w * pxPerUnit), Math.round(h * pxPerUnit), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, transparent: !!opts.transparent, ...(opts.glow ? { emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: opts.glow } : {}) }));
  m.receiveShadow = true; return m;
}

// ---------- faces ----------
const faceCache = new Map();
const INK = '#1d1a22';
function drawEye(ctx, x, y, kind, s = 1) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'closed') { ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(x, y - 6, 22, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); return; }
  if (kind === 'happyclosed') { ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(x, y + 10, 22, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); return; }
  if (kind === 'line') { ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x + 22, y); ctx.stroke(); return; }
  const r = 27 * s;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const pr = kind === 'tiny' ? 7 : kind === 'big' ? 17 : 14;
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y + 2, pr, 0, Math.PI * 2); ctx.fill();
  if (kind !== 'tiny') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + pr * 0.35, y - pr * 0.35, pr * 0.33, 0, Math.PI * 2); ctx.fill(); }
  if (kind === 'lid' || kind === 'squint') { // heavy upper lid
    ctx.fillStyle = 'rgba(0,0,0,0)';
  }
}
function lid(ctx, x, y, amount, skin) { // cover top part of eye
  const r = 31;
  ctx.save(); ctx.beginPath(); ctx.rect(x - r - 4, y - r * 1.2 - 4, 2 * r + 8, (2 * r * 1.12 + 8) * amount); ctx.clip();
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.16, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); const yy = y - r * 1.12 + (2 * r * 1.12) * amount; ctx.moveTo(x - r + 2, yy); ctx.lineTo(x + r - 2, yy); ctx.stroke();
}
function brow(ctx, x, y, ang, side, lift = 0) {
  ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.lineCap = 'round';
  const dx = 22, a = ang * side;
  ctx.beginPath(); ctx.moveTo(x - dx, y - lift + Math.sin(-a) * dx * 0.9); ctx.lineTo(x + dx, y - lift + Math.sin(a) * dx * 0.9); ctx.stroke();
}
export function faceTexture(expr, open, blink, skin = '#f1c27d') {
  const key = expr + '|' + open + '|' + blink + '|' + skin;
  if (faceCache.has(key)) return faceCache.get(key);
  const tex = canvasTex(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    const L = 84, R = 172, EY = 112, MY = 188;
    let eye = 'normal', bl = 0, br = 0, lift = 0, lids = 0, eyeS = 1;
    let mouth = 'flat'; let bags = false;
    switch (expr) {
      case 'happy': mouth = 'smile'; break;
      case 'grin': mouth = 'grin'; lift = 4; break;
      case 'shocked': eye = 'tiny'; eyeS = 1.15; mouth = 'O'; lift = 14; break;
      case 'smug': lids = 0.45; mouth = 'smirk'; bl = 0.05; br = -0.25; break;
      case 'angry': bl = 0.45; mouth = 'frown'; lids = 0.18; break;
      case 'sad': bl = -0.35; mouth = 'frown'; lift = 6; break;
      case 'sleep': eye = 'closed'; mouth = 'snore'; break;
      case 'determined': bl = 0.3; lids = 0.22; mouth = 'firm'; break;
      case 'squint': lids = 0.5; bl = 0.2; br = -0.2; mouth = 'wavy'; break;
      case 'worried': bl = -0.3; mouth = 'wavy'; lift = 8; break;
      case 'joy': eye = 'happyclosed'; mouth = 'grin'; break;
      case 'deadpan': lids = 0.42; mouth = 'flat'; break;
      case 'fierce': bl = 0.55; lids = 0.3; mouth = 'gritted'; break;
      case 'tired': lids = 0.5; bl = -0.15; mouth = 'flat'; bags = true; break;
      case 'tiredsmile': lids = 0.5; bl = -0.2; mouth = 'smile'; bags = true; break;
      case 'yawn': eye = 'closed'; mouth = 'yawn'; lift = 10; break;
      case 'soft': lids = 0.2; bl = -0.2; mouth = 'smile'; break;
      case 'wide': eye = 'big'; eyeS = 1.12; mouth = 'grin'; lift = 8; break;
      default: break;
    }
    if (blink && eye !== 'closed' && eye !== 'happyclosed') eye = 'line';
    // blush
    ctx.fillStyle = 'rgba(255,120,120,0.22)';
    ctx.beginPath(); ctx.ellipse(52, 160, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(204, 160, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
    drawEye(ctx, L, EY, eye, eyeS); drawEye(ctx, R, EY, eye, eyeS);
    if (lids > 0 && eye !== 'line' && eye !== 'closed' && eye !== 'happyclosed') { lid(ctx, L, EY, lids, skin); lid(ctx, R, EY, lids, skin); }
    if (bags) { ctx.strokeStyle = 'rgba(70,40,70,0.55)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; for (const x of [L, R]) { ctx.beginPath(); ctx.arc(x, EY + 22, 22, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke(); } }
    if (expr !== 'sleep' && expr !== 'yawn') { brow(ctx, L, 62, bl, 1, lift); brow(ctx, R, 62, br || bl, -1, lift); }
    ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const mx = 128;
    if (open && mouth !== 'yawn') { // talking mouth variants
      ctx.fillStyle = '#5a1f2a';
      if (mouth === 'grin' || mouth === 'smile') { ctx.beginPath(); ctx.moveTo(mx - 34, MY - 12); ctx.quadraticCurveTo(mx, MY + 40, mx + 34, MY - 12); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else if (mouth === 'frown' || mouth === 'gritted') { ctx.beginPath(); ctx.ellipse(mx, MY + 4, 26, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.ellipse(mx, MY, 20, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#ff7d8f'; ctx.beginPath(); ctx.ellipse(mx, MY + 10, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath();
      switch (mouth) {
        case 'smile': ctx.arc(mx, MY - 26, 30, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); break;
        case 'grin': ctx.fillStyle = '#5a1f2a'; ctx.moveTo(mx - 38, MY - 14); ctx.quadraticCurveTo(mx, MY + 44, mx + 38, MY - 14); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(mx - 28, MY - 12, 56, 10); break;
        case 'O': ctx.fillStyle = '#5a1f2a'; ctx.ellipse(mx, MY + 2, 16, 21, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break;
        case 'smirk': ctx.moveTo(mx - 26, MY + 2); ctx.quadraticCurveTo(mx + 10, MY + 10, mx + 30, MY - 12); ctx.stroke(); break;
        case 'frown': ctx.arc(mx, MY + 30, 28, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke(); break;
        case 'yawn': ctx.fillStyle = '#5a1f2a'; ctx.ellipse(mx, MY + 6, 30, 36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff7d8f'; ctx.beginPath(); ctx.ellipse(mx, MY + 26, 18, 9, 0, 0, Math.PI * 2); ctx.fill(); break;
        case 'snore': ctx.fillStyle = '#5a1f2a'; ctx.ellipse(mx, MY, 11, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break;
        case 'firm': ctx.moveTo(mx - 24, MY); ctx.lineTo(mx + 24, MY); ctx.stroke(); break;
        case 'wavy': ctx.moveTo(mx - 30, MY); ctx.quadraticCurveTo(mx - 15, MY - 12, mx, MY); ctx.quadraticCurveTo(mx + 15, MY + 12, mx + 30, MY); ctx.stroke(); break;
        case 'gritted': ctx.fillStyle = '#fff'; rr(ctx, mx - 32, MY - 12, 64, 26, 8); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(mx - 32, MY + 1); ctx.lineTo(mx + 32, MY + 1); ctx.stroke(); break;
        default: ctx.moveTo(mx - 18, MY); ctx.lineTo(mx + 18, MY); ctx.stroke();
      }
    }
  });
  faceCache.set(key, tex);
  return tex;
}

// ---------- outfits (torso front decals) ----------
const outfitCache = new Map();
export function outfitTex(kind, base) {
  const key = kind + base;
  if (outfitCache.has(key)) return outfitCache.get(key);
  const t = canvasTex(256, 256, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 256, 256);
    const line = (x1, y1, x2, y2, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    switch (kind) {
      case 'blazer':
        c.fillStyle = '#f4f4f4'; c.beginPath(); c.moveTo(88, 0); c.lineTo(168, 0); c.lineTo(128, 150); c.closePath(); c.fill();
        c.fillStyle = '#d62839'; c.beginPath(); c.moveTo(118, 8); c.lineTo(138, 8); c.lineTo(144, 120); c.lineTo(128, 140); c.lineTo(112, 120); c.closePath(); c.fill();
        line(88, 0, 128, 160, '#1b2440', 8); line(168, 0, 128, 160, '#1b2440', 8);
        c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(128, 190, 9, 0, 7); c.fill(); c.beginPath(); c.arc(128, 225, 9, 0, 7); c.fill();
        c.fillStyle = '#ffd23f'; c.font = 'bold 34px sans-serif'; c.fillText('★', 172, 92); break;
      case 'police':
        c.fillStyle = '#ffd23f'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 16 : 34; c.lineTo(70 + Math.cos(a) * r, 82 + Math.sin(a) * r); } c.fill();
        line(128, 0, 128, 256, '#1b2a55', 6); c.fillStyle = '#ddd'; for (let y = 40; y < 256; y += 50) { c.beginPath(); c.arc(128, y, 7, 0, 7); c.fill(); }
        c.fillStyle = '#1b2a55'; c.fillRect(0, 220, 256, 36); c.fillStyle = '#c8a640'; c.fillRect(110, 222, 36, 32);
        c.fillStyle = '#e8e8e8'; c.fillRect(160, 70, 60, 14); break;
      case 'fire':
        for (const y of [150, 205]) { c.fillStyle = '#c9c9c9'; c.fillRect(0, y, 256, 26); c.fillStyle = '#f5f05a'; c.fillRect(0, y + 6, 256, 14); }
        c.fillStyle = '#3a3a3a'; for (let y = 30; y < 140; y += 36) c.fillRect(118, y, 20, 14);
        line(128, 0, 128, 256, '#a86f12', 5); break;
      case 'scrubs':
        c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.moveTo(80, 0); c.lineTo(176, 0); c.lineTo(128, 90); c.closePath(); c.fill();
        c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(160, 120, 60, 50); c.fillStyle = '#e44'; c.fillRect(176, 112, 6, 26); break;
      case 'pjstripe':
        for (let x = 0; x < 256; x += 40) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x, 0, 16, 256); }
        c.fillStyle = '#fff'; for (let y = 50; y < 256; y += 55) { c.beginPath(); c.arc(128, y, 9, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.moveTo(70, 0); c.lineTo(186, 0); c.lineTo(128, 60); c.closePath(); c.fill(); break;
      case 'pjdots':
        c.fillStyle = 'rgba(255,255,255,0.5)'; for (let y = 10; y < 256; y += 42) for (let x = (y / 42 % 2) * 21 + 10; x < 256; x += 42) { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(70, 0); c.lineTo(186, 0); c.lineTo(128, 60); c.closePath(); c.fill(); break;
      case 'hawaiian': {
        const cols = ['#ff6fa3', '#ffd23f', '#ffffff', '#ff8c42'];
        for (let i = 0; i < 26; i++) { const x = hash(i) * 256, y = hash(i + 50) * 256; c.fillStyle = cols[i % 4]; for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; c.beginPath(); c.ellipse(x + Math.cos(a) * 11, y + Math.sin(a) * 11, 9, 6, a, 0, 7); c.fill(); } c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
        for (let i = 0; i < 14; i++) { const x = hash(i + 9) * 256, y = hash(i + 90) * 256; c.fillStyle = '#2f9e44'; c.beginPath(); c.ellipse(x, y, 22, 8, hash(i) * 3, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.moveTo(80, 0); c.lineTo(176, 0); c.lineTo(128, 70); c.closePath(); c.fill(); break; }
      case 'swim':
        c.fillStyle = 'rgba(255,255,255,0.85)'; for (let x = -40; x < 300; x += 52) { c.beginPath(); c.moveTo(x, 256); c.lineTo(x + 26, 256); c.lineTo(x + 90, 0); c.lineTo(x + 64, 0); c.closePath(); c.fill(); }
        break;
      case 'tank':
        c.fillStyle = '#f1c27d'; c.fillRect(0, 0, 60, 60); c.fillRect(196, 0, 60, 60); c.beginPath(); c.arc(128, 0, 50, 0, Math.PI); c.fill();
        c.fillStyle = '#fff'; c.font = 'bold 60px sans-serif'; c.textAlign = 'center'; c.fillText('☀', 128, 170); break;
      case 'cardigan':
        c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.moveTo(96, 0); c.lineTo(160, 0); c.lineTo(128, 100); c.closePath(); c.fill();
        line(128, 90, 128, 256, 'rgba(0,0,0,0.3)', 6); c.fillStyle = '#fff6d6'; for (let y = 120; y < 256; y += 40) { c.beginPath(); c.arc(140, y, 8, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(30, 170, 60, 50); c.fillStyle = '#e85d75'; c.font = '30px sans-serif'; c.fillText('✿', 40, 205); break;
      case 'vest':
        c.fillStyle = '#ff7b00'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#e6ff3c'; c.fillRect(0, 130, 256, 28); c.fillRect(30, 0, 26, 256); c.fillRect(200, 0, 26, 256);
        c.fillStyle = base; c.fillRect(96, 0, 64, 40); break;
      case 'hoodie':
        c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(60, 150, 136, 60); line(100, 0, 92, 90, '#fff', 6); line(156, 0, 164, 90, '#fff', 6);
        c.fillStyle = '#fff'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('8TH', 128, 125); break;
      case 'chef':
        c.fillStyle = '#ddd'; for (const y of [60, 120, 180]) { c.beginPath(); c.arc(95, y, 9, 0, 7); c.fill(); c.beginPath(); c.arc(161, y, 9, 0, 7); c.fill(); }
        c.fillStyle = '#d62839'; c.fillRect(70, 0, 116, 22); break;
      case 'blouse':
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(90, 0); c.lineTo(166, 0); c.lineTo(128, 70); c.closePath(); c.fill();
        c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(128, 80, 10, 0, 7); c.fill();
        c.fillStyle = '#fff'; c.fillRect(150, 140, 70, 34); c.fillStyle = '#333'; c.font = 'bold 22px sans-serif'; c.fillText('BANK', 155, 166); break;
      case 'tee':
        c.fillStyle = 'rgba(0,0,0,0.15)'; c.beginPath(); c.arc(128, 0, 40, 0, Math.PI); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 18 : 40; c.lineTo(128 + Math.cos(a) * r, 135 + Math.sin(a) * r); } c.fill(); break;
      case 'mail':
        c.fillStyle = '#d62839'; c.fillRect(0, 100, 256, 20); c.fillStyle = '#fff'; c.fillRect(150, 40, 70, 46); line(150, 40, 185, 66, '#888', 4); line(220, 40, 185, 66, '#888', 4); break;
      case 'clockhoodie':
        c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(56, 168, 144, 60); line(104, 0, 96, 70, '#fff', 6); line(152, 0, 160, 70, '#fff', 6);
        c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 110, 40, 0, 7); c.fill(); c.strokeStyle = '#2b2d42'; c.lineWidth = 7; c.stroke();
        line(128, 110, 128, 84, '#2b2d42', 7); line(128, 110, 146, 118, '#2b2d42', 7); break;
      case 'apron':
        c.fillStyle = '#fff'; c.fillRect(54, 70, 148, 186); line(54, 70, 20, 0, '#fff', 12); line(202, 70, 236, 0, '#fff', 12);
        c.fillStyle = '#e9ecef'; c.fillRect(84, 150, 88, 50); c.fillStyle = '#e63946'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('DINER', 128, 130);
        c.fillStyle = '#fff'; c.fillRect(150, 12, 64, 24); c.fillStyle = '#333'; c.font = 'bold 18px sans-serif'; c.fillText('ROSA', 182, 31); break;
      case 'banker':
        c.fillStyle = '#f4f4f4'; c.beginPath(); c.moveTo(92, 0); c.lineTo(164, 0); c.lineTo(128, 120); c.closePath(); c.fill();
        line(92, 0, 128, 130, '#14213d', 8); line(164, 0, 128, 130, '#14213d', 8);
        c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(176, 60); c.lineTo(204, 60); c.lineTo(190, 78); c.lineTo(204, 96); c.lineTo(176, 96); c.lineTo(190, 78); c.closePath(); c.fill();
        c.fillStyle = '#fff'; c.fillRect(40, 70, 70, 26); c.fillStyle = '#14213d'; c.font = 'bold 18px sans-serif'; c.fillText('HOUR BANK', 42, 90); break;
      case 'stars':
        c.fillStyle = '#ffd23f'; c.font = '34px sans-serif'; for (let i = 0; i < 14; i++) c.fillText('★', hash(i) * 220, 30 + hash(i + 7) * 220);
        c.fillStyle = '#fff'; for (let y = 50; y < 256; y += 55) { c.beginPath(); c.arc(128, y, 8, 0, 7); c.fill(); } break;
      case 'robe':
        c.fillStyle = 'rgba(255,255,255,0.25)'; for (let y = 0; y < 256; y += 24) c.fillRect(0, y, 256, 8);
        line(80, 0, 150, 256, 'rgba(0,0,0,0.25)', 10); c.fillStyle = '#ffb4a2'; c.fillRect(0, 150, 256, 20); break;
      case 'gold':
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(92, 0); c.lineTo(164, 0); c.lineTo(128, 110); c.closePath(); c.fill();
        c.fillStyle = '#7b2cbf'; c.beginPath(); c.moveTo(108, 20); c.lineTo(148, 20); c.lineTo(128, 50); c.closePath(); c.fill(); c.beginPath(); c.moveTo(108, 80); c.lineTo(148, 80); c.lineTo(128, 50); c.closePath(); c.fill();
        line(92, 0, 128, 120, '#b8860b', 8); line(164, 0, 128, 120, '#b8860b', 8);
        c.fillStyle = '#fff'; for (const y of [160, 200]) { c.beginPath(); c.arc(128, y, 9, 0, 7); c.fill(); } c.font = 'bold 40px sans-serif'; c.fillText('$', 176, 100); break;
      case 'suit':
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(92, 0); c.lineTo(164, 0); c.lineTo(128, 120); c.closePath(); c.fill();
        c.fillStyle = '#3a86ff'; c.fillRect(120, 10, 16, 100); line(92, 0, 128, 130, '#111', 8); line(164, 0, 128, 130, '#111', 8); break;
      default: break;
    }
  });
  outfitCache.set(key, t);
  return t;
}

// ---------- characters ----------
export class Char {
  constructor(o) {
    this.o = o; this.id = o.id || Math.random();
    this.skin = o.skin || '#f1c27d';
    this.expr = o.expr || 'neutral'; this.talk = false; this.forceBlink = false;
    const root = this.root = new THREE.Group();
    const body = this.body = new THREE.Group(); root.add(body);
    const shirt = o.shirt || '#3a86ff', pants = o.pants || '#2b2d42', sleeves = o.sleeves || shirt;
    // legs
    this.legL = new THREE.Group(); this.legR = new THREE.Group();
    this.legL.position.set(-0.5, 2, 0); this.legR.position.set(0.5, 2, 0);
    this.legL.add(box(0.98, 2, 0.98, pants, 0, -1, 0, { round: 0.06 })); this.legR.add(box(0.98, 2, 0.98, pants, 0, -1, 0, { round: 0.06 }));
    if (o.shoes) { this.legL.add(box(1.0, 0.35, 1.04, o.shoes, 0, -1.83, 0.02)); this.legR.add(box(1.0, 0.35, 1.04, o.shoes, 0, -1.83, 0.02)); }
    body.add(this.legL, this.legR);
    // torso
    this.torso = new THREE.Group(); this.torso.position.set(0, 2, 0); body.add(this.torso);
    const tor = box(2, 2, 1, shirt, 0, 1, 0, { round: 0.06 }); this.torso.add(tor);
    if (o.outfit) {
      const dec = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshStandardMaterial({ map: outfitTex(o.outfit, shirt), roughness: 0.8 }));
      dec.position.set(0, 1, 0.505); dec.receiveShadow = true; this.torso.add(dec);
    }
    // arms
    this.armL = new THREE.Group(); this.armR = new THREE.Group();
    this.armL.position.set(-1.5, 1.5, 0); this.armR.position.set(1.5, 1.5, 0);
    this.armL.add(box(0.98, 2, 0.98, sleeves, 0, -0.5, 0, { round: 0.06 })); this.armR.add(box(0.98, 2, 0.98, sleeves, 0, -0.5, 0, { round: 0.06 }));
    if (o.hands !== false && sleeves !== this.skin) { this.armL.add(box(1.0, 0.45, 1.0, this.skin, 0, -1.3, 0)); this.armR.add(box(1.0, 0.45, 1.0, this.skin, 0, -1.3, 0)); }
    this.torso.add(this.armL, this.armR);
    this.handL = new THREE.Group(); this.handL.position.set(0, -1.45, 0); this.armL.add(this.handL);
    this.handR = new THREE.Group(); this.handR.position.set(0, -1.45, 0); this.armR.add(this.handR);
    // head
    this.head = new THREE.Group(); this.head.position.set(0, 2, 0); this.torso.add(this.head);
    this.headMat = new THREE.MeshStandardMaterial({ color: this.skin, roughness: 0.6 });
    const hm = new THREE.Mesh(new RoundedBoxGeometry(1.3, 1.25, 1.2, 3, 0.28), this.headMat); hm.position.y = 0.66; hm.castShadow = true; hm.receiveShadow = true;
    this.head.add(hm);
    this.faceMat = new THREE.MeshBasicMaterial({ transparent: true, map: faceTexture('neutral', false, false, this.skin) });
    this.faceMat.toneMapped = false;
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.06), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, map: faceTexture('neutral', false, false, this.skin) }));
    this.face.position.set(0, 0.64, 0.605); this.head.add(this.face);
    this.addHair(o.hair, o.hairColor || '#4a2c1d');
    if (o.uniqueHair) {
      const hc = new THREE.Color(o.hairColor || '#4a2c1d').getHexString();
      this.hairMat = new THREE.MeshStandardMaterial({ color: o.hairColor, roughness: 0.75 });
      this.head.traverse(m => { if (m.isMesh && m.material && m.material !== this.headMat && m.material.color && m.material.color.getHexString() === hc) m.material = this.hairMat; });
    }
    if (o.hat) this.addHat(o.hat);
    if (o.glasses) this.addGlasses(o.glasses);
    if (o.mask) { const m = box(1.15, 0.5, 0.06, '#9fd8cb', 0, 0.35, 0.62, { cast: false }); this.head.add(m); }
    if (o.scarf) { this.torso.add(box(2.1, 0.35, 1.15, o.scarf, 0, 1.92, 0)); this.torso.add(box(0.45, 0.9, 0.12, o.scarf, 0.5, 1.4, 0.58)); }
    const s = o.scale || 1; root.scale.set(s * (o.sx || 1), s * (o.sy || 1), s * (o.sx || 1));
    this.props = {};
  }
  addHair(style, col) {
    const H = this.head, add = (m) => { H.add(m); return m; };
    if (!style || style === 'none') return;
    const top = (h = 0.32, y = 1.32) => add(box(1.42, h, 1.34, col, 0, y, -0.02, { round: 0.1 }));
    switch (style) {
      case 'spiky': top(0.35, 1.32);
        for (let i = 0; i < 6; i++) { const m = box(0.42, 0.55, 0.42, col, -0.5 + (i % 3) * 0.5, 1.55, i < 3 ? 0.25 : -0.3); m.rotation.z = (i % 3 - 1) * -0.45; m.rotation.x = i < 3 ? 0.35 : -0.25; add(m); }
        add(box(1.42, 0.3, 0.3, col, 0, 1.15, 0.52)); add(box(0.2, 0.7, 1.2, col, -0.68, 0.95, -0.05)); add(box(0.2, 0.7, 1.2, col, 0.68, 0.95, -0.05)); add(box(1.4, 0.9, 0.2, col, 0, 0.95, -0.62)); break;
      case 'short': top(0.3); add(box(1.42, 0.25, 0.28, col, 0, 1.18, 0.5)); add(box(0.16, 0.5, 1.2, col, -0.69, 1.0, -0.05)); add(box(0.16, 0.5, 1.2, col, 0.69, 1.0, -0.05)); add(box(1.4, 0.8, 0.2, col, 0, 0.95, -0.62)); break;
      case 'buzz': top(0.18, 1.3); break;
      case 'long': top(0.35); add(box(1.46, 0.3, 0.3, col, 0.15, 1.17, 0.52)); add(box(0.25, 1.6, 1.25, col, -0.72, 0.55, -0.05)); add(box(0.25, 1.6, 1.25, col, 0.72, 0.55, -0.05)); add(box(1.5, 1.8, 0.3, col, 0, 0.45, -0.62)); break;
      case 'bob': top(0.35); add(box(1.46, 0.3, 0.3, col, 0, 1.17, 0.52)); add(box(0.25, 1.0, 1.25, col, -0.72, 0.8, -0.05)); add(box(0.25, 1.0, 1.25, col, 0.72, 0.8, -0.05)); add(box(1.5, 1.1, 0.3, col, 0, 0.8, -0.62)); break;
      case 'pigtails': top(0.32); add(box(1.42, 0.28, 0.28, col, 0, 1.18, 0.52)); add(box(1.4, 0.8, 0.2, col, 0, 0.95, -0.62));
        for (const sx of [-1, 1]) { add(sphere(0.12, '#ff4d6d', sx * 0.78, 1.05, -0.1)); const p = box(0.42, 0.9, 0.42, col, sx * 0.95, 0.65, -0.1, { round: 0.18 }); p.rotation.z = sx * 0.35; add(p); } break;
      case 'bun': top(0.3); add(box(1.42, 0.22, 0.25, col, 0, 1.2, 0.52)); add(box(1.4, 0.7, 0.2, col, 0, 1.0, -0.62)); add(sphere(0.38, col, 0, 1.68, -0.2)); break;
      case 'ponytail': top(0.32); add(box(1.42, 0.28, 0.28, col, 0, 1.18, 0.52)); add(box(1.4, 0.8, 0.2, col, 0, 0.95, -0.62)); { const p = box(0.38, 1.1, 0.38, col, 0, 0.7, -0.85, { round: 0.15 }); p.rotation.x = -0.4; add(p); } break;
      case 'curly': top(0.35); for (let i = 0; i < 9; i++) add(sphere(0.3, col, -0.55 + (i % 3) * 0.55, 1.42 + hash(i) * 0.1, -0.45 + Math.floor(i / 3) * 0.45)); break;
    }
  }
  addHat(kind) {
    const H = this.head, add = (m) => { H.add(m); return m; };
    switch (kind) {
      case 'police': add(cyl(0.78, 0.72, 0.45, '#1b2a55', 0, 1.45, 0)); add(box(1.0, 0.08, 0.5, '#111', 0, 1.25, 0.55)); add(box(0.6, 0.12, 0.04, '#1b2a55', 0, 1.67, 0)); add(sphere(0.12, '#ffd23f', 0, 1.47, 0.76)); { const t = cyl(0.82, 0.82, 0.12, '#1b2a55', 0, 1.7, 0); t.scale.z = 1.05; add(t); } break;
      case 'fire': { const d = new THREE.Mesh(new THREE.SphereGeometry(0.8, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#e63946', { rough: 0.35 })); d.position.y = 1.2; d.castShadow = true; add(d); add(cyl(1.05, 1.1, 0.08, '#e63946', 0, 1.2, -0.1, { rough: 0.35 })); add(box(0.45, 0.5, 0.08, '#ffd23f', 0, 1.55, 0.72)); add(box(0.15, 0.55, 1.4, '#c1121f', 0, 1.88, 0)); } break;
      case 'surgeon': { const d = new THREE.Mesh(new THREE.SphereGeometry(0.75, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#5bb7a3')); d.position.y = 1.18; d.scale.set(1.0, 0.6, 0.95); add(d); } break;
      case 'chef': add(cyl(0.6, 0.6, 0.9, '#ffffff', 0, 1.7, 0)); add(sphere(0.7, '#ffffff', 0, 2.2, 0)); break;
      case 'hard': { const d = new THREE.Mesh(new THREE.SphereGeometry(0.78, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ffbe0b', { rough: 0.3 })); d.position.y = 1.22; add(d); add(box(1.2, 0.08, 1.5, '#ffbe0b', 0, 1.23, 0.15)); } break;
      case 'mail': add(cyl(0.74, 0.74, 0.35, '#2b4a8a', 0, 1.42, 0)); add(box(1.0, 0.08, 0.45, '#2b4a8a', 0, 1.27, 0.55)); break;
      case 'sunhat': add(cyl(1.4, 1.4, 0.06, '#f2d49b', 0, 1.32, 0)); add(cyl(0.68, 0.72, 0.5, '#f2d49b', 0, 1.55, 0)); add(cyl(0.73, 0.73, 0.14, '#ff6fa3', 0, 1.42, 0)); break;
      case 'beanie': { const d = new THREE.Mesh(new THREE.SphereGeometry(0.76, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#e63946')); d.position.y = 1.15; add(d); add(sphere(0.2, '#fff', 0, 1.95, 0)); } break;
      case 'top': add(cyl(0.6, 0.6, 1.0, '#222', 0, 1.8, 0)); add(cyl(0.95, 0.95, 0.06, '#222', 0, 1.32, 0)); add(cyl(0.61, 0.61, 0.15, '#d62839', 0, 1.42, 0)); break;
    }
  }
  addGlasses(kind) {
    const g = new THREE.Group(); g.position.set(0, 0.72, 0.64); this.head.add(g); this.glasses = g;
    if (kind === 'sun') {
      const m = mat('#111', { rough: 0.15, metal: 0.4 });
      g.add(box(0.5, 0.32, 0.06, null, -0.3, 0, 0, { material: m })); g.add(box(0.5, 0.32, 0.06, null, 0.3, 0, 0, { material: m })); g.add(box(1.36, 0.07, 0.06, null, 0, 0.13, 0, { material: m }));
      const sh = box(0.12, 0.05, 0.02, '#fff', -0.42, 0.06, 0.04, { emissive: '#ffffff', ei: 0.6 }); g.add(sh);
    } else {
      const m = mat('#b08d57', { metal: 0.6, rough: 0.3 });
      for (const sx of [-0.3, 0.3]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 20), m); t.position.x = sx; g.add(t); }
      g.add(box(0.2, 0.04, 0.04, null, 0, 0, 0, { material: m }));
    }
  }
  hold(side, obj) { (side === 'L' ? this.handL : this.handR).add(obj); return obj; }
  reset() {
    for (const p of [this.armL, this.armR, this.legL, this.legR, this.head, this.torso, this.body]) p.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0); this.torso.position.set(0, 2, 0);
    this.expr = 'neutral'; this.talk = false; this.forceBlink = false; this.root.visible = true;
    if (this.glasses) this.glasses.position.set(0, 0.72, 0.64);
  }
  place(x, y, z, ry = 0) { this.root.position.set(x, y, z); this.root.rotation.set(0, ry, 0); return this; }
  idle(t, amt = 1) {
    const b = Math.sin(t * 2.2 + this.id) * 0.03 * amt;
    this.torso.position.y = 2 + b; this.armL.rotation.z = -0.05 - b; this.armR.rotation.z = 0.05 + b;
    this.head.rotation.z = Math.sin(t * 1.3 + this.id * 2) * 0.03 * amt;
  }
  walk(t, speed = 1, amp = 0.7) {
    const s = Math.sin(t * 9 * speed);
    this.legL.rotation.x = s * amp; this.legR.rotation.x = -s * amp;
    this.armL.rotation.x = -s * amp * 0.9; this.armR.rotation.x = s * amp * 0.9;
    this.body.position.y = Math.abs(Math.cos(t * 9 * speed)) * 0.12 * amp;
  }
  sit() { this.legL.rotation.x = this.legR.rotation.x = -Math.PI / 2; this.body.position.y = 0; }
  update(t) { // face
    const blinkPhase = (t + hash(this.id) * 5) % 3.4;
    const blink = this.forceBlink || blinkPhase < 0.12;
    const open = this.talk ? (Math.sin(t * 26 + this.id) > -0.1) : false;
    this.face.material.map = faceTexture(this.expr, open, blink, this.skin);
  }
}

// ---------- props ----------
export const Props = {
  gavel() { const g = group(cyl(0.12, 0.12, 1.8, '#8b5a2b', 0, 0, 0), cyl(0.35, 0.35, 0.95, '#6b3f1d', 0, 0.9, 0)); g.children[1].rotation.z = Math.PI / 2; return g; },
  scalpel() { const g = group(box(0.14, 0.8, 0.14, '#3d5a80', 0, 0, 0), box(0.06, 0.55, 0.2, '#e0e6ee', 0, 0.65, 0, { metal: 0.9, rough: 0.2 })); return g; },
  flashlight() { const g = group(cyl(0.16, 0.16, 1.0, '#222', 0, 0, 0), cyl(0.27, 0.18, 0.35, '#333', 0, 0.6, 0), cyl(0.24, 0.24, 0.03, '#fff8c0', 0, 0.78, 0, { emissive: '#fff4b0', ei: 2 })); return g; },
  crowbar() { const g = group(cyl(0.09, 0.09, 3.2, '#c1121f', 0, 0.6, 0, { metal: 0.6, rough: 0.35 })); const hk = cyl(0.09, 0.09, 0.7, '#c1121f', 0.25, 2.3, 0, { metal: 0.6, rough: 0.35 }); hk.rotation.z = -0.9; g.add(hk); return g; },
  drink() { const g = group(cyl(0.3, 0.2, 0.7, '#ffffff', 0, 0, 0, { transparent: true, opacity: 0.45, rough: 0.1 }), cyl(0.26, 0.18, 0.5, '#ff7f50', 0, -0.06, 0)); const st = cyl(0.03, 0.03, 0.9, '#8b5a2b', 0.12, 0.55, 0); st.rotation.z = -0.4; const um = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.25, 8), mat('#ff4d8d')); um.position.set(0.3, 1.0, 0); um.rotation.z = -0.4; g.add(st, um); return g; },
  stopSign() { const g = group(cyl(0.08, 0.08, 3.6, '#aaa', 0, 1.2, 0, { metal: 0.5 })); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 8), new THREE.MeshStandardMaterial({ color: '#d62839' })); s.rotation.x = Math.PI / 2; s.rotation.y = Math.PI / 8; s.position.y = 3.3; g.add(s); const txt = signPlane(1.4, 0.5, (c, w, h) => { c.fillStyle = '#d62839'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `bold ${h * 0.8}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('STOP', w / 2, h / 2 + 4); }); txt.position.set(0, 3.3, 0.05); g.add(txt); return g; },
  gummyWorm(col = '#ff4d6d') { const g = new THREE.Group(); const cols = [col, '#ffd23f', '#3ddc97']; for (let i = 0; i < 6; i++) g.add(sphere(0.16, cols[i % 3], Math.sin(i * 0.9) * 0.15, i * 0.22, 0, { rough: 0.2 })); return g; },
  marshStick() { const g = group(cyl(0.04, 0.04, 2.4, '#8b5a2b', 0, 1.0, 0)); g.add(box(0.3, 0.35, 0.3, '#fff7e6', 0, 2.25, 0, { round: 0.1 })); return g; },
  bottle(col = '#ff9f1c') { const g = group(cyl(0.22, 0.22, 0.75, col, 0, 0.375, 0, { rough: 0.4 }), cyl(0.12, 0.16, 0.22, '#ffffff', 0, 0.86, 0)); g.add(box(0.3, 0.3, 0.02, '#fff', 0, 0.42, 0.22)); return g; },
  ham() { const g = group(sphere(0.9, '#d9776b', 0, 0, 0, { rough: 0.5 })); g.children[0].scale.set(1.2, 0.85, 0.9); g.add(cyl(0.12, 0.15, 0.9, '#f4efe1', 1.2, 0.1, 0)); g.children[1].rotation.z = Math.PI / 2; return g; },
  knife() { return group(box(0.14, 0.5, 0.14, '#333', 0, 0, 0), box(0.05, 1.0, 0.22, '#dfe6ee', 0, 0.75, 0, { metal: 0.9, rough: 0.2 })); },
  cuffs() { const m = mat('#c0c6cc', { metal: 0.9, rough: 0.25 }); const g = new THREE.Group(); for (const x of [-0.25, 0.25]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 16), m); t.position.x = x; g.add(t); } return g; },
  hourglass(scale = 1) {
    const g = new THREE.Group(); const gm = mat('#c9a227', { metal: 0.7, rough: 0.3 });
    g.add(cyl(0.45, 0.45, 0.12, null, 0, 0.06, 0, { material: gm }), cyl(0.45, 0.45, 0.12, null, 0, 1.34, 0, { material: gm }));
    for (const a of [0, 2.1, 4.2]) g.add(cyl(0.04, 0.04, 1.3, null, Math.cos(a) * 0.38, 0.7, Math.sin(a) * 0.38, { material: gm }));
    const glass = new THREE.MeshStandardMaterial({ color: '#dff6ff', transparent: true, opacity: 0.35, roughness: 0.05 });
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.55, 16), glass); top.rotation.x = Math.PI; top.position.y = 1.0; g.add(top);
    const bot = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.55, 16), glass); bot.position.y = 0.4; g.add(bot);
    const sand = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.32, 16), new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb703', emissiveIntensity: 1.6 })); sand.position.y = 0.3; g.add(sand);
    const sand2 = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.25, 16), new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb703', emissiveIntensity: 1.6 })); sand2.rotation.x = Math.PI; sand2.position.y = 0.98; g.add(sand2);
    g.scale.setScalar(scale); return g;
  },
  sandwich() { return group(box(0.9, 0.12, 0.7, '#f2cc8f', 0, 0, 0), box(0.95, 0.08, 0.75, '#81b29a', 0, 0.09, 0), box(0.9, 0.1, 0.7, '#e07a5f', 0, 0.17, 0), box(0.9, 0.12, 0.7, '#f2cc8f', 0, 0.27, 0)); },
  plate() { return cyl(0.6, 0.5, 0.08, '#ffffff', 0, 0, 0, { rough: 0.2 }); },
  jar(fill = 1) { const g = group(cyl(0.7, 0.7, 1.6, '#e0fbfc', 0, 0.8, 0, { transparent: true, opacity: 0.35, rough: 0.05 }), cyl(0.72, 0.72, 0.2, '#c1121f', 0, 1.7, 0)); const coins = cyl(0.62, 0.62, 1.45 * fill, '#ffd23f', 0, 0.08 + 0.72 * fill, 0, { metal: 0.6, rough: 0.3 }); g.add(coins); return g; },
  briefcase() { return group(box(1.2, 0.9, 0.3, '#5a3418'), box(0.4, 0.15, 0.1, '#222', 0, 0.55, 0)); },
  pan() { const g = group(cyl(0.7, 0.6, 0.18, '#333', 0, 0, 0, { metal: 0.5, rough: 0.4 }), box(0.12, 0.1, 1.4, '#222', 0, 0.02, -1.0)); return g; },
  pancake() { return cyl(0.5, 0.5, 0.12, '#e9a752', 0, 0, 0, { rough: 0.6 }); },
  sponge() { return box(0.5, 0.3, 0.35, '#ffd23f', 0, 0, 0, { round: 0.08 }); },
  pencil() { return group(cyl(0.05, 0.05, 0.9, '#ffbe0b', 0, 0, 0), cyl(0.0, 0.05, 0.15, '#333', 0, 0.52, 0)); },
  clipboard() { return group(box(1.0, 1.3, 0.08, '#8b5a2b'), box(0.85, 1.05, 0.02, '#fff', 0, -0.05, 0.05), box(0.4, 0.15, 0.1, '#aaa', 0, 0.6, 0.05)); },
};
