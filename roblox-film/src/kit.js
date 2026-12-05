// Shared building blocks: materials, primitives, text textures, faces, R6 characters, props.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeBack = (t) => { t = clamp(t); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const seg = (x, a, b) => clamp((x - a) / (b - a));
export const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts }));
  return matCache.get(key);
}
const geoCache = new Map();
function rbox(w, h, d, r) {
  const key = [w, h, d, r].join();
  if (!geoCache.has(key)) geoCache.set(key, r > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d));
  return geoCache.get(key);
}
export function box(w, h, d, color, x = 0, y = 0, z = 0, r = 0.06, opts) {
  const m = new THREE.Mesh(rbox(w, h, d, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), typeof color === 'object' ? color : mat(color, opts));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof color === 'object' ? color : mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function sphere(r, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), typeof color === 'object' ? color : mat(color));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}

// ---------- canvas textures ----------
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData = { canvas: c, g };
  return t;
}
export function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function signTex(text, bg, fg, w = 1024, h = 256, font = 'Luckiest Guy', outline = null) {
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    let size = h * 0.62; g.font = `${size}px "${font}"`;
    while (g.measureText(text).width > w * 0.9) { size *= 0.94; g.font = `${size}px "${font}"`; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (outline) { g.lineWidth = size * 0.14; g.strokeStyle = outline; g.lineJoin = 'round'; g.strokeText(text, w / 2, h * 0.55); }
    g.fillStyle = fg; g.fillText(text, w / 2, h * 0.55);
  });
}
export function plane(w, h, tex, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: !!opts.transparent, roughness: 0.8, emissive: opts.glow ? 0xffffff : 0x000000, emissiveMap: opts.glow ? tex : null, emissiveIntensity: opts.glow || 0, side: opts.double ? THREE.DoubleSide : THREE.FrontSide }));
  return m;
}

// ---------- faces ----------
const faceCache = new Map();
function shade(hex, k) {
  const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString();
}
// "Chiseled" face style: sharp brows, narrow almond eyes, cheek contours, small serious mouth.
function chiselFace(expr, open, skin, eyeColor, extras = '') {
  return canvasTex(512, 470, (g, W, H) => {
    const cx = W / 2, ey = H * 0.43, dx = W * 0.205, my = H * 0.76;
    const dark = new THREE.Color(skin).multiplyScalar(0.55);
    const shadow = (a) => `rgba(${Math.round(dark.r * 255)},${Math.round(dark.g * 255)},${Math.round(dark.b * 255)},${a})`;
    // soft cheek contours
    for (const sd of [-1, 1]) {
      const x0 = cx + sd * W * 0.4;
      g.save(); g.filter = 'blur(16px)'; g.strokeStyle = shadow(0.35); g.lineWidth = 30; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, H * 0.52); g.quadraticCurveTo(x0 + sd * 18, H * 0.72, x0 - sd * 26, H * 0.92); g.stroke(); g.restore();
    }
    g.save(); g.filter = 'blur(10px)'; g.fillStyle = shadow(0.25); g.beginPath(); g.ellipse(cx, my + 36, 40, 12, 0, 0, 7); g.fill(); g.restore();
    const wide = expr === 'shock', soft = expr === 'happy' || expr === 'love', sad = ['sad', 'cry', 'worried'].includes(expr), mad = ['angry', 'determined'].includes(expr);
    // eyes
    for (const sd of [-1, 1]) {
      const x = cx + sd * dx, ew = W * 0.165, eh = wide ? 40 : soft ? 14 : 24;
      g.save(); g.beginPath();
      g.moveTo(x - ew, ey + 2); g.bezierCurveTo(x - ew * 0.5, ey - eh * 1.25, x + ew * 0.5, ey - eh * 1.25, x + ew, ey - 2 * sd * -1);
      g.bezierCurveTo(x + ew * 0.5, ey + eh * 0.9, x - ew * 0.5, ey + eh * 0.9, x - ew, ey + 2); g.closePath();
      g.fillStyle = '#fbfbf7'; g.fill(); g.clip();
      g.fillStyle = eyeColor; g.beginPath(); g.arc(x - sd * 4, ey + 1, wide ? 29 : 25, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,40,20,0.6)'; g.lineWidth = 4; g.stroke();
      g.fillStyle = '#0c1410'; g.beginPath(); g.arc(x - sd * 4, ey + 1, wide ? 11 : 10, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x - sd * 4 + 7, ey - 6, 5, 0, 7); g.fill();
      g.restore();
      // heavy upper lid + thin lower lid + crease
      g.strokeStyle = '#121212'; g.lineCap = 'round'; g.lineWidth = 13;
      g.beginPath(); g.moveTo(x - ew - 4 * sd * -1, ey + 3); g.bezierCurveTo(x - ew * 0.5, ey - eh * 1.25, x + ew * 0.5, ey - eh * 1.25, x + ew + 6, ey - 1); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(x - ew * 0.75, ey + eh * 0.6); g.quadraticCurveTo(x, ey + eh * 0.95, x + ew * 0.8, ey + eh * 0.45); g.stroke();
      g.strokeStyle = shadow(0.65); g.lineWidth = 3; g.beginPath(); g.moveTo(x - ew * 0.7, ey - eh - 8); g.quadraticCurveTo(x, ey - eh * 1.6 - 6, x + ew * 0.9, ey - eh - 6); g.stroke();
    }
    // brows: thick, tapered, angled toward the nose
    for (const sd of [-1, 1]) {
      const inner = cx + sd * W * 0.07, outer = cx + sd * W * 0.37;
      const by = H * 0.26 + (mad ? 10 : sad ? -6 : wide ? -22 : 0);
      const tilt = mad ? 18 : sad ? -16 : 6;
      g.fillStyle = '#141414'; g.beginPath();
      g.moveTo(inner, by + tilt + 4); g.quadraticCurveTo((inner + outer) / 2, by - 22, outer + sd * 10, by + 10);
      g.quadraticCurveTo((inner + outer) / 2, by + 8, inner, by + tilt + 38); g.closePath(); g.fill();
    }
    // mouth
    g.strokeStyle = '#151515'; g.lineCap = 'round'; g.lineWidth = 9;
    if (open) { g.fillStyle = '#2a1212'; g.beginPath(); g.ellipse(cx, my + 4, 34, 16, 0, 0, 7); g.fill(); g.fillStyle = '#f4f4f0'; g.fillRect(cx - 24, my - 10, 48, 8); }
    else if (wide) { g.fillStyle = '#2a1212'; g.beginPath(); g.ellipse(cx, my + 6, 16, 20, 0, 0, 7); g.fill(); }
    else if (expr === 'grin' || expr === 'evil' || expr === 'smug' || expr === 'smile' || soft) {
      g.beginPath(); g.moveTo(cx - 64, my + 2); g.quadraticCurveTo(cx - 10, my + 12, cx + 30, my); g.quadraticCurveTo(cx + 52, my - 6, cx + 66, my - 16); g.stroke();
      if (expr === 'grin' || expr === 'evil') { g.fillStyle = '#f4f4f0'; g.beginPath(); g.moveTo(cx - 40, my + 4); g.quadraticCurveTo(cx, my + 20, cx + 42, my - 3); g.quadraticCurveTo(cx, my + 6, cx - 40, my + 4); g.fill(); }
    } else if (sad) { g.beginPath(); g.moveTo(cx - 60, my + 10); g.quadraticCurveTo(cx, my - 8, cx + 60, my + 10); g.stroke(); }
    else { g.beginPath(); g.moveTo(cx - 66, my); g.quadraticCurveTo(cx - 30, my - 8, cx, my - 1); g.quadraticCurveTo(cx + 30, my - 8, cx + 66, my); g.stroke(); }
    g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 26, my + 26); g.quadraticCurveTo(cx, my + 32, cx + 26, my + 26); g.stroke();
    if (extras.includes('freckles')) { g.fillStyle = 'rgba(120,60,30,0.55)'; for (let i = 0; i < 46; i++) { const sd = i % 2 ? 1 : -1; const fx = cx + sd * (40 + rnd(i) * 110), fy = H * 0.5 + rnd(i + 7) * H * 0.16 - Math.abs(fx - cx) * 0.05; g.beginPath(); g.arc(fx, fy, 3 + rnd(i + 3) * 2.5, 0, 7); g.fill(); } for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(cx - 20 + rnd(i + 50) * 40, H * 0.52 + rnd(i + 60) * 30, 3, 0, 7); g.fill(); } }
    if (extras.includes('goatee')) { g.fillStyle = 'rgba(25,18,12,0.85)'; g.beginPath(); g.moveTo(cx - 70, my - 12); g.quadraticCurveTo(cx, my - 30, cx + 70, my - 12); g.quadraticCurveTo(cx, my - 20, cx - 70, my - 12); g.fill(); g.fillStyle = 'rgba(25,18,12,0.6)'; for (let i = 0; i < 70; i++) { g.beginPath(); g.arc(cx - 60 + rnd(i + 90) * 120, my + 40 + rnd(i + 95) * 40, 2.2, 0, 7); g.fill(); } }
    if (extras.includes('stubble')) { g.fillStyle = 'rgba(40,30,25,0.18)'; for (let i = 0; i < 160; i++) { g.beginPath(); g.arc(cx - 150 + rnd(i + 200) * 300, my - 10 + rnd(i + 300) * 110, 1.8, 0, 7); g.fill(); } }
    if (expr === 'cry') { g.fillStyle = 'rgba(70,160,255,0.9)'; for (const sd of [-1, 1]) { roundRect(g, cx + sd * dx - 9, ey + 14, 18, 130, 9); g.fill(); } }
  });
}

function toonFace(expr, open, skin, extras = '') {
  return canvasTex(512, 470, (g, W, H) => {
    const cx = W / 2, ey = H * 0.46, dx = W * 0.215, my = H * 0.78;
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (extras.includes('stubble')) { // scruffy grey stubble: jaw, chin, upper lip and lower cheeks
      let sd = 5; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      const gr = g.createLinearGradient(0, H * 0.6, 0, H * 0.8); gr.addColorStop(0, 'rgba(120,110,100,0)'); gr.addColorStop(1, 'rgba(120,110,100,0.16)'); g.fillStyle = gr; g.fillRect(0, H * 0.6, W, H * 0.4);
      for (let i = 0; i < 1700; i++) { const x = r() * W, y = H * 0.6 + r() * H * 0.4; const edge = Math.abs(x - cx) / cx; if (r() > (y - H * 0.6) / (H * 0.12)) continue;
        g.fillStyle = r() > 0.5 ? 'rgba(85,78,70,0.55)' : 'rgba(140,130,118,0.55)'; g.fillRect(x, y, 2.2, 3.2 + r() * 2); }
    }
    // per-expression parameters: lid (0 open .. 1 shut), look (pupil x shift), brows [left raise, right raise, tilt], mouth
    const P = {
      neutral: { lid: 0.45, look: 6, bL: 0, bR: 0, tilt: 0, m: 'flat' },
      unimpressed: { lid: 0.5, look: 12, bL: 26, bR: -2, tilt: 0, m: 'grimace' },
      smug: { lid: 0.55, look: 10, bL: 18, bR: -4, tilt: 0, m: 'smirk' },
      happy: { lid: 0.2, look: 0, bL: 10, bR: 10, tilt: 0, m: 'smile', closed: true },
      grin: { lid: 0.25, look: 0, bL: 12, bR: 12, tilt: 0, m: 'teeth' },
      smile: { lid: 0.3, look: 0, bL: 6, bR: 6, tilt: 0, m: 'smile' },
      shock: { lid: 0.0, look: 0, bL: 26, bR: 26, tilt: 0, m: 'o' },
      angry: { lid: 0.35, look: 0, bL: -10, bR: -10, tilt: 16, m: 'grimace' },
      determined: { lid: 0.4, look: 0, bL: -6, bR: -6, tilt: 12, m: 'flat' },
      worried: { lid: 0.2, look: 0, bL: 14, bR: 14, tilt: -14, m: 'frown' },
      sad: { lid: 0.45, look: 0, bL: 8, bR: 8, tilt: -16, m: 'frown' },
      cry: { lid: 0.35, look: 0, bL: 10, bR: 10, tilt: -18, m: 'wail', tears: true },
      closed: { lid: 1.0, look: 0, bL: 0, bR: 0, tilt: 0, m: 'flat' },
      crazy: { lid: 0.0, look: 0, bL: 36, bR: -4, tilt: 0, m: 'teeth', crazy: true },
      rant: { lid: 0.0, look: 0, bL: 34, bR: 30, tilt: 14, m: 'yell', crazy: true },
      toowide: { lid: 0.0, look: 0, bL: 16, bR: 16, tilt: 0, m: 'wide', stare: true },
      creep: { lid: 0.0, look: 0, bL: 22, bR: 10, tilt: -10, m: 'wide', stare: true, creep: true }, // replacement: unblinking pinprick stare, smile ear to ear
      hollow: { lid: 0.1, look: 0, bL: 4, bR: 4, tilt: -6, m: 'flat', stare: true },
    }[expr] || { lid: 0.45, look: 6, bL: 0, bR: 0, tilt: 0, m: 'flat' };
    // eyes
    for (const sd of [-1, 1]) {
      const x = cx + sd * dx, rx = P.crazy ? (sd < 0 ? 66 : 50) : 58, ry = P.crazy ? (sd < 0 ? 62 : 44) : 50;
      if (P.crazy) { // bulging mismatched eyes, tiny pupils pointing different ways, bloodshot
        g.fillStyle = '#fbfbf4'; g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(210,40,40,0.75)'; g.lineWidth = 2.5; for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; g.beginPath(); g.moveTo(x + Math.cos(a) * rx * 0.95, ey + Math.sin(a) * ry * 0.95); g.lineTo(x + Math.cos(a + 0.15) * rx * 0.6, ey + Math.sin(a + 0.2) * ry * 0.6); g.stroke(); }
        const px = x + (sd < 0 ? -14 : 12), py = ey + (sd < 0 ? -12 : 10); g.fillStyle = '#0d0d0d'; g.beginPath(); g.arc(px, py, sd < 0 ? 15 : 12, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px + 4, py - 5, 4, 0, 7); g.fill();
        g.strokeStyle = '#0d0d0d'; g.lineWidth = 7; g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, 7); g.stroke(); continue; }
      if (P.creep) { // sunken dark sockets, huge bloodshot eyes, pinprick pupils
        const sg = g.createRadialGradient(x, ey, 40, x, ey, 92); sg.addColorStop(0, 'rgba(20,8,20,0.85)'); sg.addColorStop(1, 'rgba(20,8,20,0)'); g.fillStyle = sg; g.beginPath(); g.ellipse(x, ey + 6, 92, 88, 0, 0, 7); g.fill();
        g.fillStyle = '#f3f0dc'; g.beginPath(); g.ellipse(x, ey, 64, 64, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(200,30,30,0.8)'; g.lineWidth = 2.5; for (let k = 0; k < 9; k++) { const a = k * 0.7 + 0.2; g.beginPath(); g.moveTo(x + Math.cos(a) * 62, ey + Math.sin(a) * 62); g.quadraticCurveTo(x + Math.cos(a + 0.3) * 44, ey + Math.sin(a - 0.2) * 44, x + Math.cos(a + 0.1) * 26, ey + Math.sin(a + 0.1) * 26); g.stroke(); }
        g.fillStyle = '#0d0d0d'; g.beginPath(); g.arc(x + sd * -3, ey + 2, 8, 0, 7); g.fill();
        g.strokeStyle = '#0d0d0d'; g.lineWidth = 7; g.beginPath(); g.ellipse(x, ey, 64, 64, 0, 0, 7); g.stroke();
        g.strokeStyle = 'rgba(30,10,30,0.7)'; g.lineWidth = 4; for (const o of [80, 94]) { g.beginPath(); g.arc(x, ey - o + 70, o, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke(); }
        continue; }
      if (P.closed) { g.strokeStyle = '#121212'; g.lineWidth = 12; g.beginPath(); g.arc(x, ey + 12, 30, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); continue; }
      g.save(); g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, 7); g.clip();
      g.fillStyle = '#f7f7f2'; g.fillRect(x - rx, ey - ry, rx * 2, ry * 2);
      if (extras.includes('amber')) { const gx = x + P.look * 1.3; const gl = g.createRadialGradient(gx, ey + 6, 4, gx, ey + 6, 46); gl.addColorStop(0, '#fff3a0'); gl.addColorStop(0.45, '#ffb21e'); gl.addColorStop(1, '#c46a00'); g.fillStyle = gl; g.beginPath(); g.ellipse(gx, ey + 6, 40, 44, 0, 0, 7); g.fill(); g.fillStyle = '#1a0d00'; g.beginPath(); g.ellipse(gx, ey + 6, 13, 26, 0, 0, 7); g.fill(); }
      else if (P.stare) { g.fillStyle = '#0d0d0d'; g.beginPath(); g.arc(x, ey + 4, 13, 0, 7); g.fill(); }
      else { g.fillStyle = '#0d0d0d'; g.beginPath(); g.ellipse(x + P.look * 1.3, ey + 6, 40, 44, 0, 0, 7); g.fill(); }
      if (!P.stare) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x + P.look * 1.3 + 13, ey - 6, 9, 10, 0, 0, 7); g.fill(); }
      // heavy upper lid in skin colour
      const lidY = ey - ry + P.lid * ry * 1.6;
      g.fillStyle = skin; g.fillRect(x - rx - 2, ey - ry - 2, rx * 2 + 4, lidY - (ey - ry) + 2);
      g.restore();
      g.strokeStyle = '#0d0d0d'; g.lineWidth = 9; g.beginPath(); g.moveTo(x - rx + 2, lidY + 2); g.quadraticCurveTo(x, lidY - 4, x + rx - 2, lidY + 2); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      if (P.lid > 0.3) { g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - rx + 8, lidY - 12); g.quadraticCurveTo(x, lidY - 20, x + rx - 8, lidY - 12); g.stroke(); }
    }
    // thick tapered brows
    for (const sd of [-1, 1]) {
      const x = cx + sd * dx, raise = sd < 0 ? P.bL : P.bR, by = ey - 82 - raise;
      const inner = x - sd * 58, outer = x + sd * 62;
      g.fillStyle = '#0d0d0d'; g.beginPath();
      g.moveTo(inner, by + P.tilt + 8); g.quadraticCurveTo(x, by - 26 - (raise > 15 ? 12 : 0), outer, by + 8);
      g.quadraticCurveTo(x, by + 2, inner, by + P.tilt + 30); g.closePath(); g.fill();
      if (raise > 15) { g.beginPath(); g.moveTo(inner + sd * 6, by + 6); g.lineTo(inner - sd * 12, by - 6); g.lineWidth = 6; g.strokeStyle = '#0d0d0d'; g.stroke(); }
    }
    // mouth
    g.strokeStyle = '#0d0d0d'; g.lineWidth = 9;
    const teeth = (w2, h2, off = 0) => { g.save(); g.translate(cx + off, my); g.fillStyle = '#0d0d0d'; roundRect(g, -w2 / 2, -h2 / 2, w2, h2, h2 / 2); g.fill(); g.fillStyle = '#f4f4f0'; roundRect(g, -w2 / 2 + 8, -h2 / 2 + 7, w2 - 16, h2 - 14, (h2 - 14) / 2); g.fill(); g.fillStyle = '#0d0d0d'; g.fillRect(-w2 / 2 + 8, -2, w2 - 16, 5); g.restore(); };
    const m = open && !['o', 'wail', 'yell', 'wide'].includes(P.m) ? 'talk' : P.m;
    if (m === 'wide' && P.creep) { // ear-to-ear grin, sharp teeth, cheek creases
      const hh = open ? 80 : 56, L = cx - 215, R = cx + 215;
      g.save(); g.fillStyle = '#0d0d0d'; g.beginPath(); g.moveTo(L, my - 90); g.quadraticCurveTo(cx, my + hh * 2.1, R, my - 90); g.quadraticCurveTo(cx, my - 10, L, my - 90); g.fill();
      g.fillStyle = '#5a0f16'; g.beginPath(); g.ellipse(cx, my + hh * 0.55, 120, hh * 0.35, 0, 0, 7); g.fill();
      g.fillStyle = '#efeadb'; g.strokeStyle = '#0d0d0d'; g.lineWidth = 3;
      for (let k = -7; k <= 7; k++) { const t = k / 8, tx = cx + k * 25, ty = my - 52 + t * t * -36 + 8; g.beginPath(); g.moveTo(tx - 12, ty - 4); g.lineTo(tx + 12, ty - 4); g.lineTo(tx, ty + 30 - t * t * 14); g.closePath(); g.fill(); g.stroke(); }
      for (let k = -6; k <= 6; k++) { const t = k / 7, tx = cx + k * 26 + 12, by2 = my + hh * 1.0 * (1 - t * t) - 34 * t * t; g.beginPath(); g.moveTo(tx - 12, by2 + 4); g.lineTo(tx + 12, by2 + 4); g.lineTo(tx, by2 - 26 + t * t * 10); g.closePath(); g.fill(); g.stroke(); }
      g.strokeStyle = '#0d0d0d'; g.lineWidth = 6; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(cx + sd * 200, my - 120); g.quadraticCurveTo(cx + sd * 232, my - 92, cx + sd * 214, my - 58); g.stroke(); g.beginPath(); g.moveTo(cx + sd * 190, my - 44); g.lineTo(cx + sd * 176, my - 20); g.stroke(); }
      g.restore(); }
    else if (m === 'wide') { const hh = open ? 70 : 44; g.save(); g.fillStyle = '#0d0d0d'; g.beginPath(); g.moveTo(cx - 205, my - 70); g.quadraticCurveTo(cx, my + hh * 1.9, cx + 205, my - 70); g.quadraticCurveTo(cx, my + hh * 0.2, cx - 205, my - 70); g.fill(); g.fillStyle = '#f4f4f0'; g.beginPath(); g.moveTo(cx - 180, my - 58); g.quadraticCurveTo(cx, my + hh * 1.3, cx + 180, my - 58); g.quadraticCurveTo(cx, my + hh * 0.45, cx - 180, my - 58); g.fill(); g.strokeStyle = '#0d0d0d'; g.lineWidth = 4; for (let k = -6; k <= 6; k++) { const tx = cx + k * 26; g.beginPath(); g.moveTo(tx, my - 40 + Math.abs(k) * -2); g.lineTo(tx, my + hh * 0.9 - k * k * 1.6); g.stroke(); } g.restore(); }
    if (m === 'grimace') teeth(130, 52, 8);
    else if (m === 'teeth') { g.save(); g.fillStyle = '#0d0d0d'; g.beginPath(); g.moveTo(cx - 80, my - 18); g.quadraticCurveTo(cx, my + 60, cx + 80, my - 18); g.closePath(); g.fill(); g.fillStyle = '#f4f4f0'; g.beginPath(); g.moveTo(cx - 66, my - 10); g.quadraticCurveTo(cx, my + 14, cx + 66, my - 10); g.closePath(); g.fill(); g.restore(); }
    else if (m === 'talk') { g.fillStyle = '#0d0d0d'; roundRect(g, cx - 52, my - 24, 104, 60, 26); g.fill(); g.fillStyle = '#f4f4f0'; g.fillRect(cx - 40, my - 18, 80, 12); g.fillStyle = '#c2495a'; g.beginPath(); g.ellipse(cx, my + 24, 30, 10, 0, 0, 7); g.fill(); }
    else if (m === 'yell') { g.fillStyle = '#0d0d0d'; roundRect(g, cx - 80, my - 40, 160, 96, 40); g.fill(); g.fillStyle = '#f4f4f0'; g.fillRect(cx - 62, my - 34, 124, 16); g.fillStyle = '#c2495a'; g.beginPath(); g.ellipse(cx, my + 38, 44, 14, 0, 0, 7); g.fill(); }
    else if (m === 'smile') { g.beginPath(); g.arc(cx, my - 34, 56, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke(); }
    else if (m === 'smirk') { g.beginPath(); g.moveTo(cx - 50, my + 6); g.quadraticCurveTo(cx + 20, my + 12, cx + 58, my - 16); g.stroke(); }
    else if (m === 'frown') { g.beginPath(); g.arc(cx, my + 44, 44, 1.25 * Math.PI, 1.75 * Math.PI); g.stroke(); }
    else if (m === 'o') { g.fillStyle = '#0d0d0d'; g.beginPath(); g.ellipse(cx, my + 4, 24, 30, 0, 0, 7); g.fill(); }
    else if (m === 'wail') { g.fillStyle = '#0d0d0d'; g.beginPath(); g.moveTo(cx - 54, my + 24); g.quadraticCurveTo(cx, my - 40, cx + 54, my + 24); g.closePath(); g.fill(); }
    else { g.beginPath(); g.moveTo(cx - 40, my); g.lineTo(cx + 40, my + 2); g.stroke(); }
    if (P.tears) { g.fillStyle = 'rgba(70,160,255,0.9)'; for (const sd of [-1, 1]) { roundRect(g, cx + sd * dx - 10, ey + 30, 20, 140, 10); g.fill(); } }
  });
}

export function faceTex(expr, open, old, skin, style = null, eyeColor = '#2fae6a', extras = '') {
  const key = [expr, open, old, skin, style, eyeColor, extras].join('|');
  if (faceCache.has(key)) return faceCache.get(key);
  if (style === 'chisel') { const t = chiselFace(expr, open, skin, eyeColor, extras); faceCache.set(key, t); return t; }
  if (style === 'toon') { const t = toonFace(expr, open, skin, extras); faceCache.set(key, t); return t; }
  const t = canvasTex(512, 470, (g, W, H) => {
    const cx = W / 2, ey = H * 0.43, my = H * 0.69, dx = 82;
    g.lineCap = 'round'; g.lineJoin = 'round';
    const dark = shade(skin, 0.62);
    // wrinkles for old folks
    if (old) {
      g.strokeStyle = dark; g.lineWidth = 7;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(cx - 95, H * 0.17 + i * 20); g.quadraticCurveTo(cx, H * 0.13 + i * 20, cx + 95, H * 0.17 + i * 20); g.stroke(); }
      for (const s of [-1, 1]) {
        g.beginPath(); g.arc(cx + s * dx, ey + 30, 40, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
        g.beginPath(); g.moveTo(cx + s * (dx + 52), ey - 8); g.lineTo(cx + s * (dx + 72), ey - 2); g.stroke();
        g.beginPath(); g.moveTo(cx + s * (dx + 52), ey + 8); g.lineTo(cx + s * (dx + 72), ey + 16); g.stroke();
      }
    }
    // blush
    if (['happy', 'love', 'grin', 'smile'].includes(expr) && !old) {
      g.fillStyle = 'rgba(255,110,120,0.35)';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 128, my - 30, 34, 18, 0, 0, 7); g.fill(); }
    }
    // eyes
    const eye = (x, y, rx, ry) => {
      g.fillStyle = '#16120f'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + rx * 0.3, y - ry * 0.35, rx * 0.32, ry * 0.26, 0, 0, 7); g.fill();
    };
    g.strokeStyle = '#16120f'; g.lineWidth = 15;
    if (expr === 'happy' || expr === 'love') {
      for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * dx, ey + 14, 30, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); }
    } else if (expr === 'smug') {
      for (const s of [-1, 1]) { eye(cx + s * dx, ey + 6, 24, 22); g.fillStyle = skin; g.fillRect(cx + s * dx - 30, ey - 30, 60, 30); g.strokeStyle = '#16120f'; g.lineWidth = 10; g.beginPath(); g.moveTo(cx + s * dx - 30, ey); g.lineTo(cx + s * dx + 30, ey - 2); g.stroke(); }
    } else if (expr === 'shock') {
      for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx + s * dx, ey, 40, 46, 0, 0, 7); g.fill(); g.lineWidth = 8; g.stroke(); g.fillStyle = '#16120f'; g.beginPath(); g.arc(cx + s * dx, ey + 4, 14, 0, 7); g.fill(); }
    } else if (expr === 'closed') {
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * dx - 26, ey + 6); g.lineTo(cx + s * dx + 26, ey + 6); g.stroke(); }
    } else {
      const ry = expr === 'angry' || expr === 'determined' ? 30 : 38;
      for (const s of [-1, 1]) eye(cx + s * dx, ey, 28, ry);
    }
    // brows
    g.strokeStyle = old ? '#e9e9e9' : '#2b1d14'; g.lineWidth = old ? 18 : 13;
    const brow = (s, inner, outer) => { g.beginPath(); g.moveTo(cx + s * (dx - 34), ey - 62 + inner); g.lineTo(cx + s * (dx + 34), ey - 62 + outer); g.stroke(); };
    if (expr === 'angry' || expr === 'determined') { brow(-1, 22, -4); brow(1, 22, -4); }
    else if (expr === 'sad' || expr === 'cry' || expr === 'worried') { brow(-1, -14, 10); brow(1, -14, 10); }
    else if (expr === 'shock') { brow(-1, -22, -22); brow(1, -22, -22); }
    else if (expr === 'smug' || expr === 'evil') { brow(-1, 12, 2); brow(1, -16, -20); }
    else if (old) { brow(-1, 0, 4); brow(1, 0, 4); }
    // mouth
    g.strokeStyle = '#16120f'; g.lineWidth = 13; g.fillStyle = '#3a1414';
    const openMouth = (w, h, smile = 0) => {
      g.beginPath(); g.ellipse(cx, my + smile, w, h, 0, 0, 7); g.fill();
      g.fillStyle = '#e46a7a'; g.beginPath(); g.ellipse(cx, my + smile + h * 0.45, w * 0.6, h * 0.4, 0, 0, 7); g.fill();
    };
    if (open) {
      if (expr === 'shock') openMouth(30, 40);
      else if (expr === 'sad' || expr === 'cry' || expr === 'worried') openMouth(36, 22, 8);
      else if (expr === 'angry' || expr === 'determined') { g.fillStyle = '#3a1414'; roundRect(g, cx - 50, my - 12, 100, 36, 12); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 42, my - 10, 84, 12); }
      else { g.beginPath(); g.moveTo(cx - 62, my - 14); g.quadraticCurveTo(cx, my + 70, cx + 62, my - 14); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 50, my - 12, 100, 13); }
    } else {
      if (expr === 'smile' || expr === 'happy' || expr === 'love') { g.beginPath(); g.arc(cx, my - 40, 52, 0.22 * Math.PI, 0.78 * Math.PI); g.stroke(); }
      else if (expr === 'grin' || expr === 'evil') { g.beginPath(); g.moveTo(cx - 66, my - 16); g.quadraticCurveTo(cx, my + 50, cx + 66, my - 16); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(cx - 60, my - 2); g.lineTo(cx + 60, my - 2); g.lineWidth = 5; g.stroke(); }
      else if (expr === 'smug') { g.beginPath(); g.moveTo(cx - 40, my + 4); g.quadraticCurveTo(cx + 20, my + 10, cx + 52, my - 18); g.stroke(); }
      else if (expr === 'sad' || expr === 'cry' || expr === 'worried') { g.beginPath(); g.arc(cx, my + 40, 40, 1.25 * Math.PI, 1.75 * Math.PI); g.stroke(); }
      else if (expr === 'shock') { g.beginPath(); g.ellipse(cx, my, 20, 24, 0, 0, 7); g.fill(); }
      else if (expr === 'angry' || expr === 'determined') { g.beginPath(); g.moveTo(cx - 44, my + 6); g.lineTo(cx + 44, my + 6); g.stroke(); }
      else { g.beginPath(); g.moveTo(cx - 34, my); g.lineTo(cx + 34, my); g.stroke(); }
    }
    if (expr === 'cry') {
      g.fillStyle = 'rgba(70,160,255,0.95)';
      for (const s of [-1, 1]) { roundRect(g, cx + s * dx - 11, ey + 28, 22, 150, 11); g.fill(); }
    }
  });
  faceCache.set(key, t);
  return t;
}


// ---------- dirt splats (irregular brown blotches on flat planes) ----------
const dirtTexes = [];
function dirtTex(i) {
  if (!dirtTexes[i]) {
    let seed = 7 + i * 31; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    dirtTexes[i] = canvasTex(128, 128, (g, w, h) => {
      const cols = ['rgba(74,52,30,0.85)', 'rgba(96,70,40,0.8)', 'rgba(55,42,28,0.75)'];
      for (let k = 0; k < 9; k++) { g.fillStyle = cols[k % 3]; g.beginPath();
        g.ellipse(64 + (rnd() - 0.5) * 60, 64 + (rnd() - 0.5) * 60, 10 + rnd() * 22, 8 + rnd() * 18, rnd() * 3, 0, Math.PI * 2); g.fill(); }
      for (let k = 0; k < 14; k++) { g.fillStyle = cols[k % 3]; g.beginPath(); g.arc(64 + (rnd() - 0.5) * 110, 64 + (rnd() - 0.5) * 110, 2 + rnd() * 5, 0, Math.PI * 2); g.fill(); }
    });
  }
  return dirtTexes[i];
}
function splat(parent, x, y, z, size, i = 0, ry = 0, rx = 0) {
  const m = new THREE.MeshStandardMaterial({ map: dirtTex(i % 3), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); pl.position.set(x, y, z); pl.rotation.set(rx, ry, (i * 1.7) % 6.28); if (rx) pl.rotation.order = 'YXZ'; pl.renderOrder = 5; parent.add(pl); return pl;
}

// ---------- cloth tears (jagged rip showing what's underneath, with frayed threads) ----------
const tearTexes = new Map(); // v2
function tearTex(fill, edge, i) {
  const key = fill + edge + i;
  if (!tearTexes.has(key)) {
    let seed = 11 + i * 53; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    tearTexes.set(key, canvasTex(128, 128, (g, w, h) => {
      const pts = []; const n = 18;
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; const r = (k % 2 ? 36 : 48) + rnd() * 10; pts.push([64 + Math.cos(a) * r * 1.2, 64 + Math.sin(a) * r * 0.8]); }
      const path = () => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
      g.lineJoin = 'miter'; path(); g.strokeStyle = edge; g.lineWidth = 9; g.stroke(); path(); g.fillStyle = fill; g.fill();
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(64, 54, 34, 12, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = edge; g.lineWidth = 2.5;
      for (let k = 0; k < 10; k++) { const [x, y] = pts[(k * 2) % n]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (64 - x) * 0.3 + (rnd() - 0.5) * 8, y + (64 - y) * 0.3 + rnd() * 6); g.stroke(); }
    }));
  }
  return tearTexes.get(key);
}
function tear(parent, x, y, z, w, h, fill, edge, i = 0, ry = 0) {
  w *= 1.6; h *= 1.6; const m = new THREE.MeshStandardMaterial({ map: tearTex(fill, edge, i % 3), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); pl.position.set(x, y, z); pl.rotation.set(0, ry, ((i * 0.9) % 1.2) - 0.6); pl.renderOrder = 6; parent.add(pl); return pl;
}

// ---------- baggy washed jeans (dark green-black wash, faded thighs/knees, distressed white prints, rips) ----------
const jeanCache = new Map();
function jeansTex(part, o) {
  const key = part + (o.jeansText || 'SEAN') + 'v3';
  if (jeanCache.has(key)) return jeanCache.get(key);
  const W = 256, H = 480; let sd = 77 + part.length * 13; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const blob = (g, x, y, rx, ry, col, blur) => { g.save(); g.filter = `blur(${blur}px)`; g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.restore(); };
  const base = (g, w, h) => {
    g.fillStyle = '#242a25'; g.fillRect(0, 0, w, h);
    blob(g, w * 0.5, h * 0.22, w * 0.32, h * 0.16, 'rgba(150,168,150,0.30)', 22);
    blob(g, w * 0.5, h * 0.55, w * 0.26, h * 0.09, 'rgba(150,168,150,0.26)', 18);
    blob(g, w * 0.5, h * 0.85, w * 0.3, h * 0.08, 'rgba(150,168,150,0.18)', 18);
    const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, 'rgba(0,0,0,0.35)'); sh.addColorStop(0.2, 'rgba(0,0,0,0)'); sh.addColorStop(0.8, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 5000; k++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.12)'; g.fillRect(r() * w, r() * h, 1.3, 1.3 + r() * 2); }
  };
  const stitch = (g, pts, col = 'rgba(200,190,160,0.55)') => { g.save(); g.setLineDash([5, 4]); g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore(); };
  const print = (g, w, h, draw) => { // white print, then knock it back for a cracked/distressed look
    const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'); q.fillStyle = '#e9e7e0'; q.strokeStyle = '#e9e7e0'; draw(q);
    q.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 2600; k++) { q.fillStyle = `rgba(0,0,0,${0.4 + r() * 0.6})`; q.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
    for (let k = 0; k < 40; k++) { q.lineWidth = 1; q.strokeStyle = 'rgba(0,0,0,0.9)'; q.beginPath(); const x = r() * w, y = r() * h; q.moveTo(x, y); q.lineTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 8); q.stroke(); }
    g.globalAlpha = 0.9; g.drawImage(c, 0, 0); g.globalAlpha = 1; };
  const sLogo = (q, x, y, rad) => { q.lineWidth = rad * 0.13; q.beginPath(); q.arc(x, y, rad, 0, 7); q.stroke(); q.font = `900 ${rad * 1.5}px "Arial Black", Impact, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('S', x, y + rad * 0.05); };
  const rip = (g, x, y, wd) => { g.fillStyle = '#0c0f0c'; g.beginPath(); g.moveTo(x - wd / 2, y); for (let k = 0; k <= 10; k++) g.lineTo(x - wd / 2 + (wd * k) / 10, y - 3 - r() * 7); for (let k = 10; k >= 0; k--) g.lineTo(x - wd / 2 + (wd * k) / 10, y + 3 + r() * 7); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(200,200,190,0.45)'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { const yy = y - 3 + k * 3; g.beginPath(); g.moveTo(x - wd * 0.3 + r() * 10, yy); g.lineTo(x + wd * 0.3 - r() * 10, yy + (r() - 0.5) * 3); g.stroke(); }
    g.fillStyle = '#0c0f0c'; g.beginPath(); g.ellipse(x + wd * 0.15, y + 14, wd * 0.28, 3.5, 0, 0, 7); g.fill(); };
  const t = canvasTex(W, H, (g, w, h) => {
    base(g, w, h); const name = (o.jeansText || 'SEAN').toUpperCase();
    if (part === 'frontL') { // screen-left leg: coin pocket, small credit text, rip, stacked circle logos off the outer edge
      stitch(g, [[0, 70], [40, 66], [80, 46], [98, 10], [100, 0]]); stitch(g, [[20, 22], [70, 22], [70, 52]]);
      print(g, w, h, (q) => { q.font = '600 15px Arial, sans-serif'; q.textAlign = 'left'; ['made by ' + name.toLowerCase(), '//all rights reserved', '©2026'].forEach((ln, i) => q.fillText(ln, 22, 170 + i * 20));
        sLogo(q, 24, 318, 64); sLogo(q, 38, 408, 64); });
      rip(g, 160, 262, 100);
    } else if (part === 'frontR') { // screen-right leg: fly stitch, rips, huge stacked letters running off the outer edge
      stitch(g, [[w, 70], [w - 40, 66], [w - 80, 46], [w - 98, 10], [w - 100, 0]]); stitch(g, [[16, 0], [16, 120], [30, 140]]);
      rip(g, 110, 70, 110); rip(g, 120, 448, 90);
      print(g, w, h, (q) => { q.font = '900 190px "Arial Black", Impact, sans-serif'; q.textAlign = 'left'; q.textBaseline = 'alphabetic'; const lines = [name.slice(0, 2), name.slice(2, 4) || name.slice(0, 2), name.slice(0, 2)]; lines.forEach((ln, i) => { q.save(); q.translate(40, 205 + i * 118); q.scale(0.95, 0.72); q.fillText(ln, 0, 0); q.restore(); }); });
    } else if (part === 'back') { // back: yoke seam, patch pocket with circle logo
      stitch(g, [[0, 40], [w, 70]]); const px = w * 0.2, pw = w * 0.6, py = 90, ph = 120;
      g.fillStyle = 'rgba(255,255,255,0.04)'; g.beginPath(); g.moveTo(px, py); g.lineTo(px + pw, py); g.lineTo(px + pw, py + ph); g.lineTo(px + pw / 2, py + ph + 28); g.lineTo(px, py + ph); g.closePath(); g.fill();
      stitch(g, [[px, py], [px + pw, py], [px + pw, py + ph], [px + pw / 2, py + ph + 28], [px, py + ph], [px, py]]); stitch(g, [[px + 8, py + 8], [px + pw - 8, py + 8]]);
      print(g, w, h, (q) => sLogo(q, w / 2, py + 72, 42));
    }
  });
  jeanCache.set(key, t); return t;
}

// ---------- washed navy zip-up jacket (open over a white tee) ----------
const jacketCache = new Map();
function jacketTex(part, col) {
  const key = part + col + 'v3'; if (jacketCache.has(key)) return jacketCache.get(key);
  let sd = 5 + part.length * 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const W = part === 'front' ? 512 : 256, H = 512;
  const t = canvasTex(W, H, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    const soft = (blur, c, lw, p) => { g.save(); g.filter = `blur(${blur}px)`; g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); g.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); g.stroke(); g.restore(); };
    for (let k = 0; k < 9; k++) { g.save(); g.filter = 'blur(26px)'; g.fillStyle = 'rgba(160,175,200,0.16)'; g.beginPath(); g.ellipse(r() * w, r() * h, 40 + r() * 60, 30 + r() * 50, r() * 3, 0, 7); g.fill(); g.restore(); }
    // creases: diagonal folds, bunched horizontal wrinkles near the bottom (cuffs / hem)
    for (let k = 0; k < 7; k++) { const x = r() * w, y = r() * h * 0.8; const dx = (r() - 0.5) * 120, dy = 40 + r() * 80;
      soft(10, 'rgba(8,12,24,0.42)', 16 + r() * 10, [x, y, x + dx * 0.3, y + dy * 0.3, x + dx * 0.7, y + dy * 0.6, x + dx, y + dy]);
      soft(9, 'rgba(190,205,230,0.2)', 10, [x + 16, y, x + dx * 0.3 + 16, y + dy * 0.3, x + dx * 0.7 + 16, y + dy * 0.6, x + dx + 16, y + dy]); }
    for (let k = 0; k < 5; k++) { const y = h * 0.78 + k * h * 0.04; soft(6, 'rgba(8,12,24,0.35)', 9, [0, y, w * 0.3, y + 10, w * 0.7, y - 8, w, y + 4]); }
    const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, 'rgba(0,0,0,0.3)'); sh.addColorStop(0.15, 'rgba(0,0,0,0)'); sh.addColorStop(0.85, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 6000; k++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.1)'; g.fillRect(r() * w, r() * h, 1.3, 1.3); }
    if (part === 'front') {
      const cx = w * 0.5, tw = 62, zy = h * 0.5; // half-zipped: tee shows in a V down to the zipper pull, closed below
      g.fillStyle = '#ecebe6'; g.beginPath(); g.moveTo(cx - tw - 26, 0); g.lineTo(cx + tw + 26, 0); g.lineTo(cx + tw, 70); g.lineTo(cx + 4, zy); g.lineTo(cx - 4, zy); g.lineTo(cx - tw, 70); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 6; g.beginPath(); g.arc(cx, -30, 70, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
      for (const sd2 of [-1, 1]) { // jacket edges + zipper teeth along each side of the V
        g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 12; g.beginPath(); g.moveTo(cx + sd2 * (tw + 4), 66); g.lineTo(cx + sd2 * 6, zy); g.stroke();
        g.fillStyle = '#9aa1ab'; for (let k = 0; k <= 22; k++) { const t2 = k / 22, x = cx + sd2 * (tw - 2) * (1 - t2) + sd2 * 2 * t2, y = 72 + (zy - 72) * t2; g.save(); g.translate(x, y); g.rotate(Math.atan2(zy - 72, -sd2 * tw)); g.fillRect(-2, -3, 4, 6); g.restore(); } }
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(cx - 5, zy, 10, h - zy); g.fillStyle = '#9aa1ab'; for (let y = zy + 4; y < h - 4; y += 8) { g.fillRect(cx - 5, y, 4, 4); g.fillRect(cx + 1, y + 4, 4, 4); }
      g.fillStyle = '#c3c9d2'; g.fillRect(cx - 7, zy - 6, 14, 20); g.fillStyle = '#aeb5bf'; g.fillRect(cx - 4, zy + 12, 8, 26); g.fillStyle = '#6e7580'; g.fillRect(cx - 2, zy + 30, 4, 5);
      // small grey crest on the chest
      const bx = cx + 150, by = 140; g.strokeStyle = '#c9ced6'; g.fillStyle = '#c9ced6'; g.lineWidth = 4;
      g.beginPath(); g.ellipse(bx, by + 8, 34, 18, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(bx - 26, by - 4); g.lineTo(bx - 18, by - 28); g.lineTo(bx - 8, by - 10); g.lineTo(bx, by - 32); g.lineTo(bx + 8, by - 10); g.lineTo(bx + 18, by - 28); g.lineTo(bx + 26, by - 4); g.closePath(); g.fill();
      g.font = '700 14px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('SEAN', bx, by + 13);
    }
  });
  jacketCache.set(key, t); return t;
}

// ---------- outfit 3: wrinkled white tee, inked forearms, grey sweat shorts over plaid boxers ----------
const o3Cache = new Map();
function o3Tex(part, o) {
  const key = part + o.skin + 'v5'; if (o3Cache.has(key)) return o3Cache.get(key);
  let sd = 31 + part.length * 17; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const soft = (g, blur, c, lw, p) => { g.save(); g.filter = `blur(${blur}px)`; g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); g.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); g.stroke(); g.restore(); };
  const wrinkles = (g, w, h, n, dark, lite) => { for (let k = 0; k < n; k++) { const y = r() * h, x = r() * w * 0.4, len = w * (0.4 + r() * 0.6), bend = (r() - 0.5) * 40;
    soft(g, 4, dark, 5 + r() * 5, [x, y, x + len * 0.3, y + bend, x + len * 0.7, y - bend, x + len, y + (r() - 0.5) * 20]);
    soft(g, 3, lite, 3, [x, y - 6, x + len * 0.3, y + bend - 6, x + len * 0.7, y - bend - 6, x + len, y - 6]); } };
  const W = part === 'legs' ? 160 : 256, H = part === 'legs' ? 320 : 256;
  const t = canvasTex(W, H, (g, w, h) => {
    if (part === 'tee' || part === 'teeFront' || part === 'sleeve') {
      g.fillStyle = '#efeeea'; g.fillRect(0, 0, w, h);
      wrinkles(g, w, h, part === 'sleeve' ? 12 : 22, 'rgba(80,80,92,0.34)', 'rgba(255,255,255,0.95)');
      const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, 'rgba(0,0,0,0.12)'); sh.addColorStop(0.15, 'rgba(0,0,0,0)'); sh.addColorStop(0.85, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.12)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
      const hem = part === 'sleeve' ? h - 22 : h - 18; g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, hem, w, h - hem);
      g.save(); g.setLineDash([4, 3]); g.strokeStyle = 'rgba(120,120,125,0.7)'; g.lineWidth = 1.5; for (const y of [hem + 4, hem + 10]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.restore();
      if (part === 'teeFront') { // crew neck: skin showing in the neck hole, ribbed collar
        g.fillStyle = o.skin; g.beginPath(); g.ellipse(w / 2, 0, 52, 26, 0, 0, Math.PI); g.fill();
        g.strokeStyle = '#e4e3de'; g.lineWidth = 10; g.beginPath(); g.ellipse(w / 2, 0, 57, 31, 0, 0, Math.PI); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2; g.beginPath(); g.ellipse(w / 2, 0, 63, 37, 0, 0, Math.PI); g.stroke(); }
    } else if (part === 'ink') { // forearm base: skin with faint grey-wash shading between the tattoo pieces
      g.fillStyle = o.skin; g.fillRect(0, 0, w, h); const top = h * 0.5; // full sleeve filler: smoke, dotwork, stars, filigree, wrapping every side down to the hand
      g.save(); g.filter = 'blur(12px)'; for (let k = 0; k < 10; k++) { g.fillStyle = `rgba(16,8,4,${0.08 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * w, top + r() * (h - top), 24 + r() * 30, 14 + r() * 20, r() * 3, 0, 7); g.fill(); } g.restore();
      g.fillStyle = 'rgba(16,8,4,0.4)'; for (let k = 0; k < 350; k++) { g.beginPath(); g.arc(r() * w, top + r() * (h - top), 0.8 + r() * 1, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(16,8,4,0.85)'; g.lineWidth = 3; g.lineCap = 'round';
      for (let k = 0; k < 6; k++) { const cx = r() * w, cy = top + 15 + r() * (h - top - 30); g.beginPath(); for (let a = 0; a < 8; a += 0.25) { const rr = 2 + a * 2.2; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.stroke(); }
      for (let k = 0; k < 5; k++) { const cx = r() * w, cy = top + 10 + r() * (h - top - 20), R = 7 + r() * 6; g.beginPath(); for (let p2 = 0; p2 < 10; p2++) { const a = (p2 / 10) * Math.PI * 2 - Math.PI / 2, rr = p2 % 2 ? R * 0.45 : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fillStyle = 'rgba(16,8,4,0.85)'; g.fill(); }
      g.fillStyle = 'rgba(16,8,4,0.85)'; g.fillRect(0, top - 4, w, 5);
    } else if (part === 'legs') { // plaid boxers on top, gathered elastic, baggy grey sweat shorts
      const bx = h * 0.17; const pl = ['#7c1f35', '#2a2c48', '#7c1f35'];
      g.fillStyle = '#7c1f35'; g.fillRect(0, 0, w, bx);
      for (let x = 0; x < w; x += 40) { g.fillStyle = 'rgba(35,38,70,0.7)'; g.fillRect(x, 0, 16, bx); g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x + 26, 0, 3, bx); g.fillStyle = 'rgba(20,20,30,0.35)'; g.fillRect(x + 32, 0, 2, bx); }
      for (let y = 6; y < bx; y += 30) { g.fillStyle = 'rgba(35,38,70,0.5)'; g.fillRect(0, y, w, 13); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(0, y + 20, w, 3); }
      for (let x = 0; x < w; x += 14) soft(g, 2, 'rgba(0,0,0,0.25)', 3, [x, 0, x + 2, bx * 0.3, x - 2, bx * 0.7, x, bx]);
      g.fillStyle = '#9c9c9e'; g.fillRect(0, bx, w, h - bx);
      const eb = bx + h * 0.08; g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(0, bx, w, eb - bx);
      for (let x = 2; x < w; x += 5) { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, bx + 2); g.quadraticCurveTo(x + (r() - 0.5) * 3, (bx + eb) / 2, x + (r() - 0.5) * 3, eb); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, bx, w, 2); g.fillRect(0, eb, w, 3);
      soft(g, 9, 'rgba(0,0,0,0.45)', 18, [w * 0.5, eb + 10, w * 0.45, h * 0.5, w * 0.58, h * 0.7, w * 0.5, h * 0.85]);
      soft(g, 8, 'rgba(255,255,255,0.35)', 12, [w * 0.62, eb + 10, w * 0.56, h * 0.5, w * 0.68, h * 0.7, w * 0.62, h * 0.84]);
      soft(g, 8, 'rgba(0,0,0,0.35)', 14, [w * 0.15, eb + 20, w * 0.22, h * 0.5, w * 0.12, h * 0.68, w * 0.2, h * 0.84]);
      soft(g, 8, 'rgba(0,0,0,0.35)', 14, [w * 0.85, eb + 20, w * 0.78, h * 0.55, w * 0.88, h * 0.7, w * 0.8, h * 0.84]);
      for (let k = 0; k < 5; k++) { const y = h * 0.66 + k * 10; soft(g, 3, 'rgba(0,0,0,0.35)', 4, [0, y, w * 0.3, y + 8, w * 0.7, y - 6, w, y + 3]); }
      const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, 'rgba(0,0,0,0.25)'); sh.addColorStop(0.18, 'rgba(0,0,0,0)'); sh.addColorStop(0.82, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = sh; g.fillRect(0, bx, w, h - bx);
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, h * 0.84, w, 3); g.fillStyle = '#77777a'; g.fillRect(0, h * 0.845, w, h * 0.155);
      for (let k = 0; k < 2500; k++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'; g.fillRect(r() * w, bx + r() * (h - bx), 1.4, 1.4); }
    }
  });
  o3Cache.set(key, t); return t;
}

// ---------- black-and-grey tattoo pieces (transparent decals for the forearm faces) ----------
const tatCache = new Map(); // v3
function tattooTex(kind) {
  if (tatCache.has(kind)) return tatCache.get(kind);
  let sd = 3 + kind.length * 29; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const t = canvasTex(512, 512, (g, w, h) => {
    const INK = 'rgba(16,8,4,0.92)', MID = 'rgba(16,8,4,0.45)';
    const smoke = (x, y, rx, ry, a) => { g.save(); g.filter = 'blur(18px)'; g.fillStyle = `rgba(16,8,4,${a * 0.5})`; g.beginPath(); g.ellipse(x, y, rx, ry, r() * 3, 0, 7); g.fill(); g.restore(); };
    const dots = (x, y, rad, n) => { g.fillStyle = MID; for (let k = 0; k < n; k++) { const a = r() * 7, d = Math.sqrt(r()) * rad; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3, 0, 7); g.fill(); } };
    const leaf = (x, y, len, ang) => { g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = MID; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -len * 0.35, len, 0); g.quadraticCurveTo(len * 0.5, len * 0.35, 0, 0); g.fill(); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(4, 0); g.lineTo(len * 0.85, 0); g.stroke();
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(len * k * 0.22, 0); g.lineTo(len * k * 0.22 + 14, -10); g.moveTo(len * k * 0.22, 0); g.lineTo(len * k * 0.22 + 14, 10); g.stroke(); } g.restore(); };
    const rose = (x, y, R) => {
      smoke(x, y, R * 1.3, R * 1.1, 0.5);
      const petal = (px, py, rx, ry, ang, shade) => { g.save(); g.translate(px, py); g.rotate(ang);
        g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';
        const gr = g.createRadialGradient(0, ry * 0.6, 2, 0, ry * 0.3, Math.max(rx, ry)); gr.addColorStop(0, `rgba(16,8,4,${shade})`); gr.addColorStop(1, 'rgba(16,8,4,0.08)'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill();
        g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0.1, Math.PI * 0.9); g.stroke(); g.restore(); };
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3; petal(x + Math.cos(a) * R * 0.5, y + Math.sin(a) * R * 0.42, R * 0.52, R * 0.4, a + Math.PI / 2, 0.75); }
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 1.0; petal(x + Math.cos(a) * R * 0.25, y + Math.sin(a) * R * 0.2, R * 0.38, R * 0.3, a + Math.PI / 2, 0.6); }
      petal(x, y - R * 0.04, R * 0.3, R * 0.24, 0, 0.5);
      g.strokeStyle = INK; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); for (let a = 0; a < 11; a += 0.15) { const rr = 2 + a * R * 0.022; g.lineTo(x + Math.cos(a) * rr, y - R * 0.04 + Math.sin(a) * rr * 0.8); } g.stroke();
    };
    const ribbonText = (txt, x, y, size, ang = 0) => { g.save(); g.translate(x, y); g.rotate(ang); g.font = `italic 900 ${size}px Georgia, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = g.measureText(txt).width; g.fillStyle = 'rgba(16,8,4,0.25)'; g.strokeStyle = INK; g.lineWidth = 9;
      g.beginPath(); g.moveTo(-tw / 2 - 30, -size * 0.75); g.quadraticCurveTo(0, -size * 1.1, tw / 2 + 30, -size * 0.75); g.lineTo(tw / 2 + 50, 0); g.lineTo(tw / 2 + 30, size * 0.75); g.quadraticCurveTo(0, size * 0.4, -tw / 2 - 30, size * 0.75); g.lineTo(-tw / 2 - 50, 0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = INK; g.fillText(txt, 0, -size * 0.05); g.restore(); };
    const clock = (x, y, R) => {
      smoke(x, y, R * 1.15, R * 1.15, 0.3);
      g.strokeStyle = INK; g.lineWidth = 16; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.lineWidth = 7; g.beginPath(); g.arc(x, y, R * 0.84, 0, 7); g.stroke();
      const nums = ['XII', '', '', 'III', '', '', 'VI', '', '', 'IX', '', '']; g.fillStyle = INK; g.font = `900 ${R * 0.26}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      nums.forEach((n, i) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; g.fillText(n, x + Math.cos(a) * R * 0.62, y + Math.sin(a) * R * 0.62); g.lineWidth = 8; g.beginPath(); g.moveTo(x + Math.cos(a) * R * 0.86, y + Math.sin(a) * R * 0.86); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke(); });
      g.lineWidth = 16; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R * 0.38, y - R * 0.22); g.stroke(); g.lineWidth = 10; g.beginPath(); g.moveTo(x, y); g.lineTo(x - R * 0.1, y - R * 0.6); g.stroke(); g.beginPath(); g.arc(x, y, 16, 0, 7); g.fill();
      for (let k = 0; k < 4; k++) { const a = r() * 7; g.save(); g.filter = 'blur(4px)'; g.strokeStyle = 'rgba(16,8,4,0.35)'; g.lineWidth = 14; g.beginPath(); g.arc(x, y, R * 1.08, a, a + 0.8); g.stroke(); g.restore(); } };
    const vine = (x0, y0, x1, y1) => { g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo((x0 + x1) / 2 + 60, y0, (x0 + x1) / 2 - 60, y1, x1, y1); g.stroke();
      for (let k = 1; k < 4; k++) { const tt = k / 4, x = x0 + (x1 - x0) * tt, y = y0 + (y1 - y0) * tt; g.lineWidth = 7; g.beginPath(); for (let a = 0; a < 7; a += 0.25) g.lineTo(x + Math.cos(a) * (2 + a * 5) * (k % 2 ? 1 : -1), y + Math.sin(a) * (2 + a * 5)); g.stroke(); } };
    if (kind === 'roseFront') { leaf(w * 0.3, h * 0.6, 150, 2.5); leaf(w * 0.7, h * 0.62, 140, 0.6); rose(w * 0.5, h * 0.4, 190); dots(w * 0.5, h * 0.4, 240, 300); ribbonText('within', w * 0.5, h * 0.86, 78, -0.04); }
    else if (kind === 'clockFront') { clock(w * 0.46, h * 0.42, 190); leaf(w * 0.55, h * 0.9, 120, 3.0); rose(w * 0.8, h * 0.8, 95); dots(w * 0.5, h * 0.45, 250, 300); }
    else if (kind === 'sideA') { vine(w * 0.2, 20, w * 0.75, h - 30); rose(w * 0.45, h * 0.55, 120); smoke(w * 0.5, h * 0.2, 120, 60, 0.3); g.fillStyle = INK; g.font = '700 70px Georgia, serif'; g.textAlign = 'center'; g.fillText('†', w * 0.75, h * 0.25); }
    else if (kind === 'sideB') { smoke(w * 0.5, h * 0.5, 160, 200, 0.3); g.strokeStyle = INK; g.lineWidth = 12; const cx = w * 0.5, cy = h * 0.42; g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? 70 : 165; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.stroke(); dots(cx, cy, 70, 200); ribbonText('faith', w * 0.5, h * 0.86, 74, 0.05); }
    else { vine(w * 0.15, h * 0.1, w * 0.85, h * 0.9); dots(w * 0.5, h * 0.5, 220, 300); smoke(w * 0.4, h * 0.6, 120, 140, 0.25); }
  });
  tatCache.set(kind, t); return t;
}
// ---------- torso decals ----------
export function shirtTex(kind, color) {
  return canvasTex(256, 256, (g, W, H) => {
    if (kind.startsWith('text:')) {
      const txt = kind.slice(5); g.font = '90px "Luckiest Guy"'; g.textAlign = 'center'; g.textBaseline = 'middle'; let sz = 90; while (g.measureText(txt).width > W * 0.86) { sz *= 0.9; g.font = `${sz}px "Luckiest Guy"`; }
      g.lineWidth = 10; g.strokeStyle = '#000'; g.lineJoin = 'round'; g.strokeText(txt, W / 2, H * 0.48); g.fillStyle = '#ff3b3b'; g.fillText(txt, W / 2, H * 0.48);
    } else if (kind === 'stripes') {
      g.fillStyle = '#111'; for (let x = 8; x < W; x += 56) g.fillRect(x, 0, 26, H);
    } else if (kind === 'vest') {
      g.fillStyle = '#8a5a32'; g.beginPath(); g.moveTo(W * 0.08, 0); g.lineTo(W * 0.38, 0); g.lineTo(W * 0.5, H * 0.35); g.lineTo(W * 0.62, 0); g.lineTo(W * 0.92, 0); g.lineTo(W * 0.92, H); g.lineTo(W * 0.08, H); g.closePath(); g.fill();
      g.fillStyle = '#a8743f'; for (let y = H * 0.4; y < H; y += 44) for (let x = W * 0.12; x < W * 0.9; x += 44) { g.beginPath(); g.moveTo(x + 22, y); g.lineTo(x + 44, y + 22); g.lineTo(x + 22, y + 44); g.lineTo(x, y + 22); g.fill(); }
    } else if (kind === 'apron') {
      g.fillStyle = '#2f2f38'; g.fillRect(W * 0.2, H * 0.18, W * 0.6, H * 0.82); g.fillStyle = '#c9c9d4'; g.fillRect(W * 0.32, H * 0.5, W * 0.14, H * 0.12); g.fillRect(W * 0.54, H * 0.5, W * 0.14, H * 0.12);
    } else if (kind === 'suit') {
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(W * 0.3, 0); g.lineTo(W * 0.5, H * 0.55); g.lineTo(W * 0.7, 0); g.fill();
      g.fillStyle = '#d4202f'; g.beginPath(); g.moveTo(W * 0.46, H * 0.05); g.lineTo(W * 0.54, H * 0.05); g.lineTo(W * 0.56, H * 0.45); g.lineTo(W * 0.5, H * 0.52); g.lineTo(W * 0.44, H * 0.45); g.fill();
      g.fillStyle = '#ffd34a'; g.beginPath(); g.arc(W * 0.5, H * 0.72, 10, 0, 7); g.arc(W * 0.5, H * 0.88, 10, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(W * 0.72, H * 0.5, W * 0.18, H * 0.12); // pocket
    } else if (kind === 'dollar') {
      g.font = '150px "Luckiest Guy"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd34a'; g.strokeStyle = '#7a5a00'; g.lineWidth = 8; g.strokeText('$', W / 2, H * 0.55); g.fillText('$', W / 2, H * 0.55);
    } else if (kind === 'hoodie') {
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 8; g.beginPath(); g.moveTo(W * 0.42, 0); g.lineTo(W * 0.42, H * 0.3); g.moveTo(W * 0.58, 0); g.lineTo(W * 0.58, H * 0.3); g.stroke();
      g.fillStyle = 'rgba(0,0,0,0.15)'; roundRect(g, W * 0.22, H * 0.6, W * 0.56, H * 0.25, 14); g.fill();
    } else if (kind === 'star') {
      g.fillStyle = '#ffd34a'; g.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 30 : 70, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(W / 2 + r * Math.cos(a), H / 2 + r * Math.sin(a)); }
      g.fill();
    } else if (kind === 'cardigan') {
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(W * 0.44, 0, W * 0.12, H);
      g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(W * 0.5, H * 0.15 + i * H * 0.22, 9, 0, 7); g.fill(); }
    } else if (kind === 'polo') {
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.moveTo(W * 0.3, 0); g.lineTo(W * 0.5, H * 0.18); g.lineTo(W * 0.7, 0); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(W * 0.5, H * 0.24 + i * 26, 6, 0, 7); g.fill(); }
    } else if (kind === 'knit') {
      for (let y = 0; y < H; y += 3) { g.fillStyle = `rgba(255,255,255,${0.025 + (y % 9 === 0 ? 0.03 : 0)})`; g.fillRect(0, y, W, 1); }
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.05})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 6); }
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(W / 2, 0, W * 0.26, H * 0.1, 0, 0, Math.PI); g.fill();
    } else if (kind === 'sweater') {
      g.fillStyle = 'rgba(0,0,0,0.12)'; for (let x = 0; x < W; x += 14) g.fillRect(x, 0, 5, H);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(W / 2, 0, W * 0.24, H * 0.1, 0, 0, Math.PI); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(0, H * 0.9, W, H * 0.1);
    } else if (kind === 'heart') {
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2, H * 0.72); g.bezierCurveTo(W * 0.1, H * 0.42, W * 0.32, H * 0.15, W / 2, H * 0.35); g.bezierCurveTo(W * 0.68, H * 0.15, W * 0.9, H * 0.42, W / 2, H * 0.72); g.fill();
    }
  });
}

// ---------- R6 character ----------
const SKIN_GREY = new THREE.Color('#d9d9d9');
export class Char {
  constructor(o) {
    this.o = o;
    this.group = new THREE.Group();
    const skinM = new THREE.MeshStandardMaterial({ color: o.skin, roughness: 0.6 });
    this.skinM = skinM;
    let shirtM = mat(o.shirt); let pantsM = mat(o.pants);
    if (o.jacket) shirtM = new THREE.MeshStandardMaterial({ map: jacketTex('body', o.jacket), roughness: 0.75 });
    if (o.tee3) shirtM = new THREE.MeshStandardMaterial({ map: o3Tex('tee', o), roughness: 0.9 });
    if (o.boxerShorts) pantsM = new THREE.MeshStandardMaterial({ map: o3Tex('legs', o), roughness: 0.95 });
    if (o.sweats) { // heather-grey sweatpants: soft folds, bunched ribbed cuffs, gathered top under the waistband
      const tex = canvasTex(160, 320, (g, w, h) => {
        let sd = 21; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
        g.fillStyle = o.sweats; g.fillRect(0, 0, w, h);
        const soft = (blur, col, lw, pts) => { g.save(); g.filter = `blur(${blur}px)`; g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); g.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]); g.stroke(); g.restore(); };
        // long soft drape folds down the leg
        soft(7, 'rgba(0,0,0,0.30)', 12, [w * 0.48, 30, w * 0.42, 120, w * 0.56, 180, w * 0.5, 250]);
        soft(6, 'rgba(255,255,255,0.22)', 8, [w * 0.58, 40, w * 0.52, 120, w * 0.64, 180, w * 0.6, 245]);
        soft(6, 'rgba(0,0,0,0.22)', 9, [w * 0.18, 60, w * 0.25, 130, w * 0.15, 190, w * 0.22, 245]);
        soft(6, 'rgba(0,0,0,0.22)', 9, [w * 0.84, 80, w * 0.78, 150, w * 0.86, 200, w * 0.8, 248]);
        // bunching above the cuff
        for (let k = 0; k < 5; k++) { const y = 196 + k * 11; soft(3, 'rgba(0,0,0,0.30)', 4, [r() * 20, y, w * 0.35, y + 10, w * 0.65, y - 6 + r() * 6, w - r() * 20, y + 4]); soft(3, 'rgba(255,255,255,0.18)', 3, [r() * 20, y + 5, w * 0.35, y + 14, w * 0.65, y - 1, w - r() * 20, y + 9]); }
        // gathered elastic under the waistband
        g.save(); g.filter = 'blur(1.5px)'; for (let x = 3; x < w; x += 6) { g.strokeStyle = 'rgba(0,0,0,0.30)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + (r() - 0.5) * 5, 12, x + (r() - 0.5) * 6, 20 + r() * 12); g.stroke(); } g.restore();
        // edge shading so the leg reads as round
        const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, 'rgba(0,0,0,0.25)'); sh.addColorStop(0.18, 'rgba(0,0,0,0)'); sh.addColorStop(0.82, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
        // ribbed cuff sitting just above the shoes
        const c0 = 252, c1 = 284; g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, c0, w, c1 - c0);
        for (let x = 2; x < w; x += 4) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, c0, 1.5, c1 - c0); }
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, c0 - 2, w, 3); g.fillRect(0, c1, w, 3);
        // heather speckle on top of everything
        for (let k = 0; k < 3200; k++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.13)'; g.fillRect(r() * w, r() * h, 1.4, 1.4); }
      });
      pantsM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
    }
    // legs (pivot at hip y=2)
    this.legL = new THREE.Group(); this.legL.position.set(-0.5, 2, 0);
    this.legR = new THREE.Group(); this.legR.position.set(0.5, 2, 0);
    const lw = o.jeans ? 1.06 : (o.sweats || o.boxerShorts) ? 1.0 : 0.98, ld = o.jeans ? 1.1 : (o.sweats || o.boxerShorts) ? 1.04 : 1, lh = o.jeans ? 1.86 : 2;
    if (o.jeans) pantsM = new THREE.MeshStandardMaterial({ map: jeansTex('side', o), roughness: 0.9 });
    this.legL.add(box(lw, lh, ld, pantsM, 0, -lh / 2, 0, 0.08)); this.legR.add(box(lw, lh, ld, pantsM, 0, -lh / 2, 0, 0.08));
    if (o.jeans) for (const [lg, k] of [[this.legL, 'L'], [this.legR, 'R']]) {
      const f = plane(lw - 0.12, lh - 0.12, jeansTex('front' + k, o)); f.material.roughness = 0.9; f.position.set(0, -lh / 2, ld / 2 + 0.004); lg.add(f);
      const b = plane(lw - 0.12, lh - 0.12, jeansTex('back', o)); b.material.roughness = 0.9; b.position.set(0, -lh / 2, -ld / 2 - 0.004); b.rotation.y = Math.PI; lg.add(b); }
    if (o.shoes) { this.legL.add(box(1.02, 0.35, 1.08, o.shoes, 0, -1.83, 0.04, 0.08)); this.legR.add(box(1.02, 0.35, 1.08, o.shoes, 0, -1.83, 0.04, 0.08)); }
    this.group.add(this.legL, this.legR);
    // upper body pivots at waist
    this.upper = new THREE.Group(); this.upper.position.y = 2; this.group.add(this.upper);
    this.torso = box(2, 2, 1, shirtM, 0, 1, 0, 0.1); this.upper.add(this.torso);
    if (o.decal) { const d = plane(1.9, 1.9, shirtTex(o.decal, o.shirt), { transparent: true }); d.position.set(0, 1, 0.505); this.upper.add(d); }
    if (o.jacket) { // open zip-up jacket: front panel, collar, hem band, cuffs
      const jm = new THREE.MeshStandardMaterial({ map: jacketTex('body', o.jacket), roughness: 0.75 });
      const f = plane(1.94, 1.94, jacketTex('front', o.jacket)); f.material.roughness = 0.75; f.position.set(0, 1, 0.507); this.upper.add(f);
      this.upper.add(box(2.08, 0.26, 1.08, jm, 0, 0.42, 0, 0.08));
      for (const [w2, d2, x2, z2] of [[1.3, 0.16, 0, 0.42], [1.3, 0.16, 0, -0.42], [0.16, 0.9, -0.62, 0], [0.16, 0.9, 0.62, 0]]) { const c2 = box(w2, 0.3, d2, jm, x2, 2.08, z2, 0.05); this.upper.add(c2); } }
    if (o.jeans) { // denim waistband with button, belt loops and a leather name patch on the back
      const dm = mat('#2c332d', { roughness: 0.9 });
      this.upper.add(box(2.06, 0.3, 1.1, dm, 0, 0.13, 0, 0.05));
      this.upper.add(cyl(0.06, 0.06, 0.04, '#9aa0a0', 0, 0.14, 0.56, 12)); this.upper.children[this.upper.children.length - 1].rotation.x = Math.PI / 2;
      for (const x of [-0.85, -0.35, 0.35, 0.85]) { this.upper.add(box(0.09, 0.34, 0.04, dm, x, 0.13, 0.56, 0.01)); this.upper.add(box(0.09, 0.34, 0.04, dm, x, 0.13, -0.56, 0.01)); }
      const pt = canvasTex(128, 48, (g, w, h) => { g.fillStyle = '#7a5530'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(240,220,180,0.6)'; g.setLineDash([4, 3]); g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#3a2410'; g.font = '900 28px "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((o.jeansText || 'SEAN').toUpperCase(), w / 2, h / 2 + 2); });
      const patch = plane(0.5, 0.19, pt); patch.position.set(0.55, 0.14, -0.556); patch.rotation.y = Math.PI; this.upper.add(patch); }
    if (o.waistband) { // black boxer waistband peeking above the sweatpants, white lettering front and back
      const wt = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#121214'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 4, w, 3); g.fillRect(0, h - 7, w, 3);
        g.fillStyle = '#e9e9e9'; g.font = '600 34px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.waistband, w / 2, h / 2 + 2); });
      const wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.6 }); const plain = mat('#121214', { roughness: 0.6 });
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.03, 0.26, 1.03), [plain, plain, plain, plain, wm, wm]); band.position.set(0, 0.11, 0); this.upper.add(band); }
    if (o.gi) { // wrap-over martial-arts top: crossed collar, dark undershirt V, a few folds
      const gt = canvasTex(256, 256, (g, w, h) => { g.fillStyle = o.shirt; g.fillRect(0, 0, w, h); g.fillStyle = '#16161a'; g.beginPath(); g.moveTo(w * 0.3, 0); g.lineTo(w * 0.7, 0); g.lineTo(w * 0.5, h * 0.42); g.fill();
        const edge = new THREE.Color(o.shirt).offsetHSL(0, 0, 0.1).getStyle(); g.strokeStyle = edge; g.lineWidth = 16; g.beginPath(); g.moveTo(w * 0.24, 0); g.lineTo(w * 0.52, h * 0.46); g.lineTo(w * 0.62, h * 0.9); g.moveTo(w * 0.76, 0); g.lineTo(w * 0.5, h * 0.44); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 4; for (const [x1, y1, x2, y2] of [[0.1, 0.55, 0.35, 0.7], [0.75, 0.5, 0.92, 0.66], [0.15, 0.82, 0.4, 0.9], [0.7, 0.78, 0.9, 0.88]]) { g.beginPath(); g.moveTo(x1 * w, y1 * h); g.quadraticCurveTo((x1 + x2) / 2 * w, (y1 + y2) / 2 * h + 8, x2 * w, y2 * h); g.stroke(); } });
      const gp = plane(1.94, 1.94, gt); gp.position.set(0, 1, 0.506); this.upper.add(gp); }
    if (o.sash) { this.upper.add(box(2.08, 0.34, 1.08, o.sash, 0, 0.14, 0, 0.06)); this.upper.add(box(0.36, 0.3, 0.2, o.sash, -0.55, 0.14, 0.6, 0.06)); const t1 = box(0.22, 0.75, 0.08, o.sash, -0.62, -0.2, 0.62, 0.03); t1.rotation.z = 0.12; const t2 = box(0.22, 0.6, 0.08, o.sash, -0.44, -0.14, 0.63, 0.03); t2.rotation.z = -0.1; this.upper.add(t1, t2); }
    const armM = o.tee3 && !o.tattoos ? skinM : o.tee3 ? new THREE.MeshStandardMaterial({ map: o3Tex('ink', o), roughness: 0.7 }) : o.sleeves === false ? skinM : shirtM;
    this.armL = new THREE.Group(); this.armL.position.set(-1.5, 1.9, 0);
    this.armR = new THREE.Group(); this.armR.position.set(1.5, 1.9, 0);
    this.armL.add(box(0.98, 2, 1, armM, 0, -0.9, 0, 0.1)); this.armR.add(box(0.98, 2, 1, armM, 0, -0.9, 0, 0.1));
    if (o.sleeves === 'short') { this.armL.add(box(1.1, 0.82, 1.1, shirtM, 0, -0.29, 0, 0.1)); this.armR.add(box(1.1, 0.82, 1.1, shirtM, 0, -0.29, 0, 0.1)); this.armL.children[0].material = skinM; this.armR.children[0].material = skinM; }
    if (o.tee3) { const sm3 = new THREE.MeshStandardMaterial({ map: o3Tex('sleeve', o), roughness: 0.9 }); for (const arm of [this.armL, this.armR]) arm.add(box(0.99, 1.105, 1.012, sm3, 0, -0.4475, 0, 0.1));
      const tat = (arm, kind, x, z, ry) => { const p = plane(0.9, 0.9, tattooTex(kind), { transparent: true }); p.material.depthWrite = false; p.material.roughness = 0.6; p.material.polygonOffset = true; p.material.polygonOffsetFactor = -2; p.position.set(x, -1.45, z); p.rotation.y = ry; p.renderOrder = 4; arm.add(p); };
      if (o.tattoos) {
      tat(this.armL, 'roseFront', 0, 0.504, 0); tat(this.armR, 'clockFront', 0, 0.504, 0); tat(this.armL, 'sideA', -0.494, 0, -Math.PI / 2); tat(this.armR, 'sideB', 0.494, 0, Math.PI / 2);
      tat(this.armL, 'sideB', 0, -0.504, Math.PI); tat(this.armR, 'sideA', 0, -0.504, Math.PI); tat(this.armL, 'clockFront', 0.494, 0, Math.PI / 2); tat(this.armR, 'roseFront', -0.494, 0, -Math.PI / 2); }
      const f3 = plane(1.94, 1.94, o3Tex('teeFront', o)); f3.material.roughness = 0.9; f3.position.set(0, 1, 0.506); this.upper.add(f3); }
    this.upper.add(this.armL, this.armR);
    if (o.wristWraps) for (const arm of [this.armL, this.armR]) { arm.add(box(1.0, 0.42, 1.02, o.wristWraps, 0, -1.62, 0, 0.06)); arm.add(box(1.01, 0.035, 1.03, '#9c8a64', 0, -1.6, 0, 0.01)); }
    if (o.cape) { // long cape: high collar, shoulder mantle, segmented body that flutters in the wind
      const [outer, lining] = o.cape; const om = mat(outer, { roughness: 0.85 }), lm = mat(lining, { roughness: 0.8 });
      for (const arm of [this.armL, this.armR]) arm.add(box(1.22, 0.6, 1.24, om, 0, -0.12, 0, 0.18));
      for (const [w2, d2, x2, z2] of [[2.3, 0.22, 0, -0.62], [0.22, 1.1, -0.95, -0.05], [0.22, 1.1, 0.95, -0.05]]) this.upper.add(box(w2, 0.5, d2, om, x2, 2.15, z2, 0.06));
      this.upper.add(box(2.6, 0.3, 1.3, om, 0, 1.98, -0.05, 0.1));
      this.capeSegs = []; let par = new THREE.Group(); par.position.set(0, 2.0, -0.66); this.upper.add(par);
      const N = 7, L = 0.56;
      for (let i = 0; i < N; i++) { const w2 = 3.3; const seg = new THREE.Mesh(new THREE.BoxGeometry(w2, L + 0.04, 0.08), [om, om, om, om, lm, om]); seg.position.y = -L / 2; seg.castShadow = true; par.add(seg); this.capeSegs.push(par); const nx = new THREE.Group(); nx.position.y = -L; par.add(nx); par = nx; } }
    if (o.ears) for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.62, 4), skinM); e.position.set(sd * 0.68, 0.76, -0.12); e.rotation.set(-0.75, 0, -sd * 1.0); e.castShadow = true; this.earPins = this.earPins || []; this.earPins.push(e); }
    this.handR = new THREE.Group(); this.handR.position.set(0, -1.85, 0.1); this.armR.add(this.handR);
    this.handL = new THREE.Group(); this.handL.position.set(0, -1.85, 0.1); this.armL.add(this.handL);
    // head (pivot at neck)
    this.neck = new THREE.Group(); this.neck.position.y = 2; this.upper.add(this.neck);
    // blocky head: a rounded cube with a flat face
    const head = new THREE.Mesh(new RoundedBoxGeometry(1.22, 1.22, 1.2, 3, 0.16), skinM);
    head.position.y = 0.64; head.castShadow = true; this.neck.add(head);
    this.faceM = new THREE.MeshBasicMaterial({ transparent: true, map: null });
    this.faceM.toneMapped = false;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.01), this.faceM);
    face.position.set(0, 0.62, 0.603); this.neck.add(face);
    this.face = face;
    // hair
    this.hairM = new THREE.MeshStandardMaterial({ color: o.hairColor || '#4a2c17', roughness: 0.8 });
    this.hair = new THREE.Group(); this.neck.add(this.hair);
    buildHair(this.hair, o.hair, this.hairM);
    if (this.earPins) this.earPins.forEach((e) => this.neck.add(e));
    if (o.headWrap) { const wm = mat(o.headWrap, { roughness: 0.95 }), fold = mat(new THREE.Color(o.headWrap).offsetHSL(0, 0, -0.12).getStyle());
      this.neck.add(box(1.34, 0.52, 1.34, wm, 0, 1.08, 0, 0.16), box(1.18, 0.3, 1.18, wm, 0, 1.42, -0.02, 0.14));
      for (const [y2, rz] of [[1.02, 0.12], [1.2, -0.1]]) { const f2 = box(1.36, 0.06, 1.36, fold, 0, y2, 0, 0.02); f2.rotation.z = rz; this.neck.add(f2); }
      this.neck.add(box(0.42, 0.34, 0.3, wm, 0.18, 1.05, -0.72, 0.1)); const tail = box(0.34, 1.0, 0.12, wm, 0.26, 0.55, -0.74, 0.05); tail.rotation.z = 0.15; this.neck.add(tail); this.wrapTail = tail; }
    // accessories
    this.acc = {};
    if (o.glasses) { const g = new THREE.Group(); const fm = mat('#222'); g.add(box(0.36, 0.26, 0.05, fm, -0.24, 0.78, 0.63, 0.02), box(0.36, 0.26, 0.05, fm, 0.24, 0.78, 0.63, 0.02), box(0.14, 0.05, 0.05, fm, 0, 0.82, 0.63, 0)); g.children.slice(0, 2).forEach((m) => { m.material = new THREE.MeshStandardMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.35, metalness: 0.3 }); }); const rims = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 16), fm); rims.position.set(-0.24, 0.78, 0.65); const rims2 = rims.clone(); rims2.position.x = 0.24; g.add(rims, rims2); this.neck.add(g); this.acc.glasses = g; }
    if (o.roundShades) { const g = new THREE.Group(); const fm = mat('#1a1a1a', { metalness: 0.6, roughness: 0.3 }); const lm = new THREE.MeshStandardMaterial({ color: '#0d0d12', metalness: 0.8, roughness: 0.08, emissive: '#1a2a4a', emissiveIntensity: 0.25 });
      for (const sx of [-0.26, 0.26]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 24), lm); l.rotation.x = Math.PI / 2; l.position.set(sx, 0.8, 0.63); g.add(l); const r = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 24), fm); r.position.set(sx, 0.8, 0.64); g.add(r); }
      g.add(box(0.14, 0.04, 0.04, fm, 0, 0.84, 0.64, 0)); for (const sx of [-1, 1]) g.add(box(0.04, 0.04, 0.6, fm, sx * 0.6, 0.82, 0.34, 0)); this.neck.add(g); this.acc.roundShades = g; }
    if (o.shades) { // pixel-art shades: stepped black lenses with white pixel glints, a top bar and side arms
      const g = new THREE.Group(); const px = 0.078, top = 0.97, z0 = 0.635, blk = mat('#0d0d0d', { roughness: 0.6 }), wht = mat('#f2f2f2', { roughness: 0.5 });
      g.add(box(1.32, px, 0.07, blk, 0, top, z0, 0));
      const rows = [7, 7, 6, 5, 3];
      for (const side of [-1, 1]) {
        rows.forEach((n, r) => { const wdt = n * px; g.add(box(wdt, px, 0.07, blk, side < 0 ? -(0.06 + 7 * px) + wdt / 2 : 0.06 + 7 * px - wdt / 2, top - (r + 1) * px, z0, 0)); });
        for (const [r, c] of [[1, 1], [1, 2], [2, 2], [2, 3], [3, 3]]) { const x = side < 0 ? -(0.06 + 7 * px) + (c + 0.5) * px : 0.06 + (c + 0.5) * px; g.add(box(px * 0.92, px * 0.92, 0.02, wht, x, top - (r + 1) * px, z0 + 0.04, 0)); }
        g.add(box(0.05, 0.06, 0.75, blk, side * 0.64, top, z0 - 0.36, 0));
      }
      this.neck.add(g); this.acc.shades = g; }
    if (o.silverCross) {
      const sm = mat('#e6e9ee', { metalness: 0.35, roughness: 0.25, emissive: '#8a8f96', emissiveIntensity: 0.25 });
      const c = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 6, 30, Math.PI), sm); c.rotation.z = Math.PI; c.scale.y = 1.5; c.position.set(0, 1.98, 0.52); this.upper.add(c);
      const cm = mat('#222428', { metalness: 0.8, roughness: 0.3 }); this.upper.add(box(0.1, 0.42, 0.05, cm, 0, 1.2, 0.54, 0.02), box(0.28, 0.09, 0.05, cm, 0, 1.3, 0.54, 0.02));
    }
    if (o.mustache) { this.neck.add(box(0.56, 0.12, 0.08, o.mustache, -0.0, 0.42, 0.64, 0.04)); }
    if (o.longCoat) { const cm = mat(o.longCoat); for (const arm of [this.armL, this.armR]) { arm.add(box(1.06, 1.85, 1.08, cm, 0, -0.85, 0, 0.1)); arm.add(box(1.08, 0.28, 1.1, mat('#3a3d44'), 0, -1.65, 0, 0.06)); } for (const sx of [-0.5, 0.5]) { const flap = box(1.04, 1.3, 1.08, cm, 0, -0.6, 0, 0.08); this[sx < 0 ? 'legL' : 'legR'].add(flap); }
      this.upper.add(box(0.9, 1.9, 0.08, cm, -0.58, 1.0, 0.53, 0.02), box(0.9, 1.9, 0.08, cm, 0.58, 1.0, 0.53, 0.02), box(0.5, 0.35, 0.06, mat('#8a6a4a'), 0.5, 0.55, 0.58, 0.02), box(0.4, 0.35, 0.06, mat('#6a7a4a'), -0.55, 1.2, 0.58, 0.02)); }
    if (o.scarf) { const sm = new THREE.MeshStandardMaterial({ map: canvasTex(64, 256, (g2, w, h) => { for (let y = 0; y < h; y += 32) { g2.fillStyle = (y / 32) % 2 ? o.scarf[0] : o.scarf[1]; g2.fillRect(0, y, w, 32); } g2.fillStyle = 'rgba(255,255,255,0.15)'; g2.fillRect(0, 0, 6, h); }), roughness: 0.95 });
      this.upper.add(box(2.1, 0.4, 1.15, sm, 0, 1.95, 0, 0.15)); const tail = box(0.42, 2.65, 0.12, sm, 0.3, 0.675, 0.62, 0.05); tail.rotation.z = 0.06; this.upper.add(tail); const tail2 = box(0.42, 2.05, 0.12, sm, -0.2, 0.975, 0.6, 0.05); tail2.rotation.z = -0.08; this.upper.add(tail2);
      const knot = box(0.62, 0.42, 0.24, sm, 0.05, 1.8, 0.66, 0.1); knot.rotation.z = 0.12; this.upper.add(knot);
      for (let i = 0; i < 5; i++) { this.upper.add(box(0.05, 0.25, 0.05, o.scarf[1], 0.2 + i * 0.07, -0.77, 0.63, 0)); } }

    if (o.dirty) { const Z = 0.575, H = Math.PI / 2;
      // coat front panels + shirt
      splat(this.upper, -0.7, 0.35, Z, 0.55, 0); splat(this.upper, 0.75, 1.55, Z, 0.4, 1); splat(this.upper, -0.45, 1.7, Z, 0.3, 2); splat(this.upper, 0.05, 0.6, 0.51, 0.35, 1); splat(this.upper, 0.62, 0.15, Z, 0.35, 2);
      // back of coat
      splat(this.upper, 0.4, 0.8, -0.505, 0.6, 0, Math.PI); splat(this.upper, -0.5, 1.5, -0.505, 0.4, 2, Math.PI);
      // sleeves (front + outer side)
      splat(this.armL, 0.1, -0.5, 0.545, 0.4, 1); splat(this.armR, -0.15, -1.2, 0.545, 0.45, 0); splat(this.armL, -0.535, -1.1, 0, 0.5, 2, -H); splat(this.armR, 0.535, -0.4, 0, 0.45, 1, H);
      // coat flaps + muddy pant cuffs + dirty feet
      splat(this.legL, 0.15, -0.9, 0.545, 0.45, 2); splat(this.legR, -0.1, -0.35, 0.545, 0.35, 0);
      for (const [lg, k] of [[this.legL, 0], [this.legR, 1]]) { splat(lg, (k ? 0.2 : -0.2), -1.45, 0.505, 0.5, k + 1); splat(lg, 0, -1.6, 0.505, 0.6, k); splat(lg, (k ? -0.15 : 0.2), -1.83, 0.585, 0.4, 2); splat(lg, k ? 0.495 : -0.495, -1.5, 0, 0.55, k, k ? H : -H); }
      // smudge on the cheek
      splat(this.neck, 0.4, 0.56, 0.612, 0.17, 2);
      // rips: skin shows through sleeves/pants, the blue shirt through the coat
      const SK = o.skin, CE = '#1a1712', PE = '#5e5540', SH = o.shirt;
      tear(this.armL, -0.1, -1.0, 0.55, 0.55, 0.45, SK, CE, 0); tear(this.armR, 0.535, -1.15, 0.1, 0.5, 0.4, SK, CE, 1, H); tear(this.armR, 0.1, -0.35, 0.55, 0.4, 0.32, SK, CE, 2);
      tear(this.upper, 0.68, 1.15, 0.58, 0.5, 0.4, SH, CE, 1); tear(this.upper, -0.2, 1.2, -0.51, 0.7, 0.5, SH, CE, 0, Math.PI);
      tear(this.legR, 0.2, -1.05, 0.55, 0.45, 0.4, SH, CE, 2); tear(this.legL, -0.15, -1.55, 0.51, 0.55, 0.4, SK, PE, 0); tear(this.legR, 0.495, -1.45, 0.05, 0.45, 0.35, SK, PE, 1, H);
      // grubby hair: front band, sides, top
      splat(this.hair, -0.3, 1.25, 0.685, 0.3, 1); splat(this.hair, 0.4, 1.3, 0.685, 0.22, 2); splat(this.hair, -0.825, 0.95, 0.1, 0.4, 0, -H); splat(this.hair, 0.825, 0.7, -0.2, 0.35, 2, H); splat(this.hair, 0.2, 1.445, 0.1, 0.45, 1, 0, -H);
      // grubby beard
      if (o.bigBeard) { splat(this.neck, -0.44, 0.15, 0.695, 0.26, 0); splat(this.neck, 0.25, -0.3, 0.645, 0.36, 1); splat(this.neck, -0.25, -0.65, 0.645, 0.3, 2); splat(this.neck, 0.1, -1.0, 0.585, 0.3, 0); splat(this.neck, 0.44, 0.3, 0.695, 0.2, 2); } }
    if (o.bindle) { // stick over the shoulder with a tied plaid bag on the end
      const st = new THREE.Group(); const sm2 = mat('#7a5a3a', { roughness: 0.9 });
      const L = 5.0, a = 0.06; const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, L, 8), sm2); stick.castShadow = true; st.add(stick);
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.45, 6), sm2); twig.position.set(0.1, 0.6, 0); twig.rotation.z = -0.7; st.add(twig);
      st.position.set(0, -0.35 + Math.cos(a) * L * 0.5, 0.62 + Math.sin(a) * L * 0.5); st.rotation.x = a; this.handR.add(st);
      const plaid = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#3b2a26'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(220,200,190,0.45)'; g.lineWidth = 1.5; for (let k = 0; k < w; k += 12) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); } g.strokeStyle = 'rgba(160,60,50,0.5)'; g.lineWidth = 3; for (let k = 6; k < w; k += 36) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); } });
      plaid.wrapS = plaid.wrapT = THREE.RepeatWrapping; plaid.repeat.set(2, 2); const bm2 = new THREE.MeshStandardMaterial({ map: plaid, roughness: 0.95 });
      const bag = new THREE.Group(); const body = new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 14), bm2); body.scale.set(1.15, 1.05, 1.0); body.position.y = -0.95; body.castShadow = true; bag.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.38, 0.45, 10), bm2); neck.position.y = -0.3; bag.add(neck);
      for (const sx of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 6), bm2); ear.position.set(sx * 0.16, 0.0, 0.05); ear.rotation.z = -sx * 0.7; bag.add(ear); }
      const card = box(0.42, 0.5, 0.05, mat('#e8eef5'), -0.35, -0.38, 0.35, 0.02); card.rotation.set(-0.3, 0.2, 0.35); card.add(box(0.32, 0.3, 0.02, mat('#3f7fd6'), 0, 0.04, 0.03, 0.01)); bag.add(card);
      const can = cyl(0.12, 0.12, 0.38, '#4a8fe0', 0.4, -0.4, 0.2, 10); can.rotation.z = -0.5; bag.add(can);
      const pin = new THREE.Group(); pin.position.set(0, -0.35 + Math.cos(a) * L * 0.9, 0.62 + Math.sin(a) * L * 0.9); this.handR.add(pin); pin.add(bag); this.bindleBag = bag; }
    if (o.sign) { // hand-lettered cardboard sign, kept upright in front of him
      const lines = String(o.sign).split('\n');
      const tex = canvasTex(512, 400, (g, w, h) => {
        g.fillStyle = '#c99d63'; g.fillRect(0, 0, w, h); let sd = 9; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
        for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(${90 + r() * 40},${60 + r() * 30},30,${0.08 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 60, 10 + r() * 40, r() * 3, 0, 7); g.fill(); }
        g.strokeStyle = 'rgba(120,85,45,0.5)'; g.lineWidth = 3; for (let y = 30; y < h; y += 36) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 4); g.stroke(); }
        g.fillStyle = '#121212'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const fs = Math.min(150, 330 / lines.length); g.font = `900 ${fs}px Impact, "Arial Black", sans-serif`;
        lines.forEach((ln, li) => { const y = h / 2 + (li - (lines.length - 1) / 2) * fs * 1.08; let tw = g.measureText(ln).width; const sc = Math.min(1, 460 / tw); let x = w / 2 - tw * sc / 2;
          for (const ch of ln) { const cw = g.measureText(ch).width * sc; g.save(); g.translate(x + cw / 2, y + (r() - 0.5) * 12); g.rotate((r() - 0.5) * 0.22); g.scale(sc, 1); g.fillText(ch, 0, 0); g.restore(); x += cw; } });
        g.fillStyle = 'rgba(70,45,20,0.25)'; g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6);
      });
      const sg = new THREE.Group(); const board = box(2.7, 2.1, 0.07, mat('#a87d48', { roughness: 1 }), 0, 0, 0, 0.02); board.castShadow = true; sg.add(board);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(2.62, 2.04), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })); face.position.z = 0.04; sg.add(face);
      sg.position.set(0.1, 1.35, 0.15); sg.rotation.z = 0.06; const spin = new THREE.Group(); spin.add(sg); this.handL.add(spin); this.signPin = spin; }
    if (o.cup) { const cp = new THREE.Group(); cp.add(cyl(0.24, 0.18, 0.5, '#ffffff', 0, 0, 0, 14), cyl(0.245, 0.245, 0.14, '#2f6fdc', 0, -0.06, 0, 14)); cp.position.set(0, -0.05, 0.25); this.handL.add(cp); }
    if (o.bigBeard) { const bm = mat(o.bigBeard); const bd = new THREE.Group(); bd.add(box(1.2, 0.3, 0.42, bm, 0, 0.1, 0.48, 0.14), box(0.36, 0.5, 0.42, bm, -0.44, 0.22, 0.48, 0.12), box(0.36, 0.5, 0.42, bm, 0.44, 0.22, 0.48, 0.12), box(1.0, 0.8, 0.38, bm, 0, -0.42, 0.45, 0.2), box(0.7, 0.55, 0.32, bm, 0, -0.98, 0.42, 0.16)); for (const sx of [-1, 1]) { const mu = box(0.42, 0.12, 0.12, bm, sx * 0.2, 0.47, 0.64, 0.05); mu.rotation.z = -sx * 0.25; bd.add(mu); } for (let i = 0; i < 10; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.4, 6), bm); t.position.set(-0.45 + i * 0.1, -1.1 - (i % 3) * 0.12, 0.45); t.rotation.set(Math.PI, 0, (i - 5) * 0.06); bd.add(t); } this.neck.add(bd); }
    if (o.rectGlasses) {
      const g = new THREE.Group(); const fm = mat('#0a0a0a', { roughness: 0.35, metalness: 0.2 }); const sm = mat('#d8dde3', { metalness: 0.8, roughness: 0.2 });
      const lens = new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false });
      for (const sx of [-0.27, 0.27]) {
        const w = 0.47, h = 0.3, t = 0.065, z = 0.635, y = 0.66;
        g.add(box(w, t, 0.05, fm, sx, y + h / 2, z, 0.01), box(w, t * 0.8, 0.05, fm, sx, y - h / 2, z, 0.01), box(t, h, 0.05, fm, sx - w / 2, y, z, 0.01), box(t, h, 0.05, fm, sx + w / 2, y, z, 0.01));
        const ln = box(w - 0.04, h - 0.04, 0.01, lens, sx, y, z - 0.005, 0); ln.renderOrder = 10; ln.castShadow = false; g.add(ln);
      }
      g.add(box(0.1, 0.05, 0.05, fm, 0, 0.72, 0.635, 0.01));
      for (const sx of [-1, 1]) { g.add(box(0.05, 0.07, 0.62, fm, sx * 0.62, 0.76, 0.33, 0.01)); g.add(box(0.03, 0.025, 0.08, sm, sx * 0.635, 0.78, 0.56, 0), box(0.03, 0.025, 0.08, sm, sx * 0.635, 0.74, 0.56, 0)); }
      this.neck.add(g); this.acc.rectGlasses = g;
    }
    if (o.goldChain) { const gm = mat('#ffcc22', { metalness: 0.35, roughness: 0.25, emissive: '#8a6a10', emissiveIntensity: 0.3 }); const c = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 30, Math.PI), gm); c.rotation.z = Math.PI; c.scale.y = 0.9; c.position.set(0, 1.98, 0.52); this.upper.add(c); }
    if (o.earrings) { const em = mat('#f4f8ff', { metalness: 0.9, roughness: 0.1, emissive: '#ffffff', emissiveIntensity: 0.25 }); for (const sx of [-1, 1]) this.neck.add(sphere(0.07, em, sx * 0.62, 0.5, 0.08)); }
    if (o.chain) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 8, 30, Math.PI), mat('#ffcc22', { metalness: 0.9, roughness: 0.25 })); c.rotation.z = Math.PI; c.position.set(0, 1.95, 0.52); this.upper.add(c); const p = box(0.32, 0.38, 0.08, mat('#ffcc22', { metalness: 0.9, roughness: 0.25 }), 0, 1.3, 0.56, 0.05); this.upper.add(p); }
    if (o.tophat) { const h = new THREE.Group(); h.add(cyl(0.95, 0.95, 0.08, '#1a1a22', 0, 1.3, 0), cyl(0.6, 0.6, 1.05, '#1a1a22', 0, 1.85, 0), cyl(0.61, 0.61, 0.18, '#7b2bd1', 0, 1.42, 0)); this.neck.add(h); this.acc.tophat = h; }
    if (o.cap) { const h = new THREE.Group(); const cm = mat(o.cap); h.add(new THREE.Mesh(new THREE.SphereGeometry(0.66, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), cm)); h.children[0].position.y = 1.12; h.children[0].scale.y = 0.75; h.add(box(1.0, 0.08, 0.6, cm, 0, 1.14, o.capBack ? -0.75 : 0.75, 0.03)); this.neck.add(h); this.acc.cap = h; }
    if (o.backpack) { this.upper.add(box(1.6, 1.6, 0.6, o.backpack, 0, 1.0, -0.8, 0.15)); }
    if (o.headphones) { const h = new THREE.Group(); const hm = mat(o.headphones, { roughness: 0.4 }); const band = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.09, 8, 24, Math.PI), hm); band.position.y = 0.75; h.add(band); for (const sx of [-1, 1]) { const cup = cyl(0.32, 0.32, 0.28, hm, sx * 0.7, 0.7, 0, 20); cup.rotation.z = Math.PI / 2; h.add(cup, cyl(0.22, 0.22, 0.3, o.headphonesAccent || '#222', sx * 0.74, 0.7, 0, 16)); h.children[h.children.length - 1].rotation.z = Math.PI / 2; } this.neck.add(h); this.acc.headphones = h; }
    if (o.beanie) { const h = new THREE.Group(); const bm = mat(o.beanie, { roughness: 0.95 }); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.7, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), bm); dome.position.y = 1.08; dome.scale.y = 0.95; h.add(dome, cyl(0.71, 0.71, 0.32, bm, 0, 1.1, 0, 22), sphere(0.2, o.beanieTop || '#ffffff', 0, 1.78, 0)); this.neck.add(h); this.acc.beanie = h; }
    // beard (shown when old)
    this.beard = new THREE.Group();
    const bm = mat('#f2f2f2');
    this.beard.add(box(1.1, 0.5, 0.35, bm, 0, 0.18, 0.5, 0.15), box(0.85, 0.7, 0.3, bm, 0, -0.25, 0.5, 0.15), box(0.5, 0.35, 0.25, bm, 0, -0.68, 0.48, 0.1), box(0.7, 0.14, 0.12, bm, 0, 0.47, 0.64, 0.05));
    this.neck.add(this.beard);
    // cane
    this.cane = new THREE.Group();
    const cm = mat('#6b3f1f');
    this.cane.add(cyl(0.07, 0.07, 3.1, cm, 0, -1.55, 0.25), cyl(0.07, 0.07, 0.5, cm, 0, 0, 0.0));
    this.cane.children[1].rotation.x = Math.PI / 2; this.cane.children[1].position.set(0, 0, 0.1);
    this.handR.add(this.cane); this.cane.position.set(0, 0, 0.15);
    this.cane.rotation.x = 0;
    this.baseHair = new THREE.Color(o.hairColor || '#4a2c17');
    this.baseSkin = new THREE.Color(o.skin);
    this.reset();
  }
  reset() {
    this.s = { expr: this.o.expr || 'smile', talk: false, old: this.o.old || 0, beard: this.o.beard ?? null, cane: this.o.cane || false, hunch: null, walk: 0, walkAmt: 0, armR: this.o.bindle ? [-1.35, 0.12] : [0, 0], armL: this.o.sign ? [-1.0, 0.05] : [0, 0], headYaw: 0, headPitch: 0, headRoll: 0, bob: 0, tilt: 0 };
    return this;
  }
  // apply state s each frame
  apply(time) {
    const s = this.s;
    const old = s.old;
    const oldFlag = old > 0.55;
    const talkOpen = s.talk && (Math.sin(time * 38) > -0.2 || s.talk === 'open');
    this.faceM.map = faceTex(s.expr, talkOpen === true || s.talk === 'open' ? 1 : 0, oldFlag ? 1 : 0, this.o.skin, this.o.faceStyle, this.o.eyeColor, this.o.faceExtras || '');
    this.faceM.needsUpdate = true;
    this.hairM.color.copy(this.baseHair).lerp(new THREE.Color('#e8e8e8'), clamp(old * 1.6));
    this.skinM.color.copy(this.baseSkin).lerp(SKIN_GREY, clamp(old - 0.4) * 0.15);
    const showBeard = s.beard ?? (old > 0.75 && this.o.beardWhenOld !== false);
    this.beard.visible = !!showBeard;
    this.cane.visible = !!s.cane;
    const hunch = s.hunch ?? old * 0.38;
    const sway = Math.sin(s.walk) * s.walkAmt;
    this.legL.rotation.x = sway * 0.75; this.legR.rotation.x = -sway * 0.75;
    if (s.legs) { this.legL.rotation.x = s.legs[0]; this.legR.rotation.x = s.legs[1]; }
    this.upper.rotation.x = hunch;
    this.upper.rotation.z = s.tilt;
    this.armL.rotation.x = s.armL[0] - sway * 0.7; this.armL.rotation.z = -s.armL[1];
    this.armR.rotation.x = s.armR[0] + sway * 0.7; this.armR.rotation.z = s.armR[1];
    if (this.o.bindle) this.armR.rotation.x = s.armR[0] + sway * 0.12;
    if (this.o.sign) this.armL.rotation.x = s.armL[0] - sway * 0.12;
    if (s.cane) { this.armR.rotation.x = -0.35 - hunch * 0.6 + sway * 0.2; this.armR.rotation.z = 0.12; this.cane.rotation.x = 0.35 + hunch * 0.6; }
    this.neck.rotation.set(s.headPitch - hunch * 0.6, s.headYaw, s.headRoll);
    this.group.position.y = (this.baseY || 0) + Math.abs(Math.sin(s.walk)) * 0.18 * s.walkAmt + s.bob;
    if (this.capeSegs) { const wind = s.wind ?? 1; this.capeSegs.forEach((sg, i) => { const k = i / this.capeSegs.length; sg.rotation.x = i === 0 ? 0.1 + wind * 0.1 : (0.04 + 0.06 * Math.sin(time * 2.6 - i * 0.7)) * wind + Math.abs(sway) * 0.05; sg.rotation.z = (0.03 + 0.03 * Math.sin(time * 1.9 - i * 0.6)) * wind * (0.3 + k); }); }
    if (this.wrapTail) this.wrapTail.rotation.x = -0.2 - 0.15 * Math.sin(time * 3) * (s.wind ?? 1);
    if (this.signPin) this.signPin.quaternion.copy(this.upper.quaternion.clone().multiply(this.armL.quaternion).multiply(this.handL.quaternion).invert());
    if (this.bindleBag) { // keep the bag hanging straight down whatever the arm does, with a little swing
      const q = this.upper.quaternion.clone().multiply(this.armR.quaternion).multiply(this.handR.quaternion).invert();
      this.bindleBag.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(s.walk) * 0.15 * s.walkAmt, 0, Math.sin(s.walk * 0.5) * 0.08 * s.walkAmt))); }
  }
}
function buildHair(g, kind, m) {
  const B = (w, h, d, x, y, z, r = 0.12) => g.add(box(w, h, d, m, x, y, z, r));
  if (kind === 'messy') { B(1.36, 0.45, 1.36, 0, 1.25, 0); B(1.3, 0.35, 0.5, 0, 1.05, 0.48); B(0.5, 0.35, 0.3, -0.35, 0.95, 0.6); B(0.45, 0.4, 0.3, 0.3, 0.92, 0.62); B(1.36, 0.9, 0.4, 0, 0.85, -0.5); B(0.3, 0.7, 1.2, -0.62, 0.95, 0); B(0.3, 0.7, 1.2, 0.62, 0.95, 0); B(0.35, 0.35, 0.35, 0.2, 1.52, 0.1); B(0.3, 0.3, 0.3, -0.3, 1.5, -0.2); }
  else if (kind === 'spiky') { B(1.3, 0.35, 1.3, 0, 1.25, 0); for (let i = 0; i < 6; i++) { const b = box(0.3, 0.55, 0.3, m, -0.45 + (i % 3) * 0.45, 1.5, i < 3 ? 0.2 : -0.3, 0.06); b.rotation.z = (i % 3 - 1) * 0.35; g.add(b); } B(1.32, 0.3, 0.3, 0, 1.08, 0.55); }
  else if (kind === 'long') { B(1.38, 0.42, 1.38, 0, 1.25, 0); B(1.4, 2.0, 0.45, 0, 0.35, -0.5); B(0.32, 1.7, 1.0, -0.66, 0.5, -0.1); B(0.32, 1.7, 1.0, 0.66, 0.5, -0.1); B(1.3, 0.3, 0.35, 0.15, 1.1, 0.55); }
  else if (kind === 'bun') { B(1.34, 0.4, 1.34, 0, 1.22, 0); g.add(sphere(0.42, m, 0, 1.6, -0.25)); B(1.34, 0.7, 0.35, 0, 0.9, -0.5); B(0.3, 0.5, 1.0, -0.63, 1.0, 0); B(0.3, 0.5, 1.0, 0.63, 1.0, 0); }
  else if (kind === 'slick') { B(1.32, 0.38, 1.32, 0, 1.25, 0); B(1.32, 0.6, 0.35, 0, 1.0, -0.5); const q = box(1.0, 0.25, 0.4, m, 0.15, 1.38, 0.35, 0.1); q.rotation.z = -0.2; g.add(q); }
  else if (kind === 'side') { B(0.3, 0.55, 1.0, -0.63, 0.85, -0.1); B(0.3, 0.55, 1.0, 0.63, 0.85, -0.1); B(1.3, 0.5, 0.3, 0, 0.85, -0.55); }
  else if (kind === 'buzz') { B(1.3, 0.22, 1.3, 0, 1.24, 0, 0.1); B(1.3, 0.5, 0.25, 0, 1.0, -0.55); }
  else if (kind === 'wild') {
    let seed = 3; const R = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    B(1.36, 0.4, 1.36, 0, 1.24, 0, 0.18); B(1.4, 1.0, 0.45, 0, 0.85, -0.5, 0.16); B(0.36, 0.9, 1.2, -0.64, 0.9, -0.05, 0.14); B(0.36, 0.9, 1.2, 0.64, 0.9, -0.05, 0.14);
    for (let i = 0; i < 44; i++) {
      const th = R() * Math.PI * 2, el = R() * 1.1; const len = 0.35 + R() * 0.45;
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.11 + R() * 0.05, len, 6), m); tuft.castShadow = true; const dir = new THREE.Vector3(Math.cos(th) * Math.sin(el + 0.4), Math.cos(el), Math.sin(th) * Math.sin(el + 0.4) - 0.15).normalize();
      tuft.position.set(dir.x * (0.62 + len * 0.3), 1.12 + dir.y * (0.42 + len * 0.35), dir.z * (0.6 + len * 0.3)); tuft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); tuft.rotateY(R() * 3); g.add(tuft);
    } }
  else if (kind === 'coils') {
    const lumpG = new THREE.IcosahedronGeometry(0.13, 1); const lm = m; let seed = 7; const R = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    B(1.32, 0.42, 1.32, 0, 1.24, 0, 0.18); B(1.34, 0.95, 0.4, 0, 0.92, -0.5, 0.16); B(0.3, 0.62, 1.18, -0.62, 1.02, -0.05, 0.14); B(0.3, 0.62, 1.18, 0.62, 1.02, -0.05, 0.14);
    for (let i = 0; i < 320; i++) {
      const th = R() * Math.PI * 2, ph = Math.acos(1 - R() * 1.55); const rx = 0.78, ry = 0.58, rz = 0.76;
      const x = Math.sin(ph) * Math.cos(th) * rx, y = 1.22 + Math.cos(ph) * ry, z = Math.sin(ph) * Math.sin(th) * rz - 0.04;
      if (y < 1.12 || (z > 0.5 && y < 1.26)) continue;            // clean hairline above the brows
      const l = new THREE.Mesh(lumpG, lm); l.position.set(x, y, z); const k = 0.8 + R() * 0.55; l.scale.set(k, k * (0.85 + R() * 0.3), k); l.rotation.set(R() * 6, R() * 6, R() * 6); l.castShadow = true; g.add(l);
    }
    g.add(box(1.3, 0.18, 0.28, lm, 0, 1.2, 0.52, 0.08)); }
  else if (kind === 'lineup') { B(1.3, 0.3, 1.3, 0, 1.3, 0, 0.12); B(1.28, 0.62, 0.22, 0, 1.02, -0.56, 0.08); B(0.22, 0.34, 1.0, -0.6, 1.1, -0.05, 0.04); B(0.22, 0.34, 1.0, 0.6, 1.1, -0.05, 0.04); B(1.3, 0.22, 0.2, 0, 1.18, 0.56, 0.02);
    for (let i = 0; i < 20; i++) { const c = sphere(0.16, m, -0.5 + (i % 5) * 0.25, 1.48 + ((i * 3) % 4) * 0.015, -0.48 + Math.floor(i / 5) * 0.32); c.scale.y = 0.65; g.add(c); } }
  else if (kind === 'wavy') { B(1.36, 0.42, 1.36, 0, 1.28, 0, 0.18); B(1.36, 0.95, 0.4, 0, 0.88, -0.5, 0.15); B(0.32, 0.8, 1.2, -0.62, 0.95, -0.05, 0.12); B(0.32, 0.8, 1.2, 0.62, 0.95, -0.05, 0.12);
    for (let i = 0; i < 12; i++) { const c = sphere(0.24, m, -0.5 + (i % 4) * 0.33, 1.52 + ((i * 7) % 3) * 0.05, -0.4 + Math.floor(i / 4) * 0.4); c.scale.set(1.1, 0.7, 1); g.add(c); }
    const l1 = box(0.42, 0.5, 0.14, m, -0.3, 1.0, 0.64, 0.07); l1.rotation.z = -0.35; const l2 = box(0.36, 0.42, 0.14, m, 0.36, 1.04, 0.64, 0.07); l2.rotation.z = 0.4; const l3 = box(0.22, 0.42, 0.12, m, 0.05, 1.02, 0.66, 0.06); l3.rotation.z = -0.15; g.add(l1, l2, l3); }
  else if (kind === 'mullet') { B(1.3, 0.36, 1.3, 0, 1.26, 0, 0.14); B(1.3, 0.3, 0.3, 0, 1.12, 0.52, 0.1); B(1.34, 1.7, 0.5, 0, 0.55, -0.48, 0.15); B(0.26, 0.6, 1.0, -0.62, 1.0, -0.05, 0.08); B(0.26, 0.6, 1.0, 0.62, 1.0, -0.05, 0.08); }
  else if (kind === 'bowl') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), m); b.position.y = 0.98; b.scale.set(1.0, 0.85, 1.0); b.castShadow = true; g.add(b);
    for (let i = 0; i < 7; i++) { const h = 0.12 + ((i * 3) % 4) * 0.05; const t = box(0.17, h, 0.12, m, -0.51 + i * 0.17, 0.99 - h / 2, 0.64, 0.02); g.add(t); } B(0.22, 0.25, 0.2, 0.42, 1.62, 0.15, 0.05); }
  else if (kind === 'crop') { B(1.3, 0.34, 1.3, 0, 1.26, 0, 0.14); B(1.26, 0.4, 0.22, 0, 1.0, -0.56, 0.08); B(0.2, 0.34, 1.0, -0.6, 1.08, 0, 0.06); B(0.2, 0.34, 1.0, 0.6, 1.08, 0, 0.06);
    for (let i = 0; i < 22; i++) { const x = -0.5 + (i % 6) * 0.2 + (Math.floor(i / 6) % 2) * 0.1, z = -0.45 + Math.floor(i / 6) * 0.3; const c = sphere(0.17, m, x, 1.43 + ((i * 37) % 7) * 0.012, z); c.scale.y = 0.75; g.add(c); }
    for (let i = 0; i < 6; i++) { const c = sphere(0.15, m, -0.5 + i * 0.2, 1.17, 0.56); c.scale.set(1, 0.8, 0.7); g.add(c); } }
  else if (kind === 'fade') { B(1.28, 0.32, 1.28, 0, 1.27, 0, 0.12); B(1.24, 0.42, 0.22, 0, 1.0, -0.56, 0.08); B(0.2, 0.3, 1.0, -0.6, 1.1, 0, 0.06); B(0.2, 0.3, 1.0, 0.6, 1.1, 0, 0.06); const l = box(1.1, 0.06, 0.3, m, 0, 1.12, 0.52, 0.02); g.add(l); }
  else if (kind === 'afro') { const a = new THREE.Mesh(new THREE.IcosahedronGeometry(0.98, 2), m); a.position.set(0, 1.5, -0.15); a.scale.set(1.08, 0.78, 1.0); a.castShadow = true; g.add(a); B(1.3, 0.3, 0.3, 0, 1.2, 0.5, 0.12); }
  else if (kind === 'twists') { B(1.3, 0.3, 1.3, 0, 1.24, 0, 0.12); for (let i = 0; i < 14; i++) { const ang = (i / 14) * Math.PI * 2, rr = 0.42 + (i % 2) * 0.12; const t = cyl(0.1, 0.12, 0.62, m, Math.sin(ang) * rr, 1.62, Math.cos(ang) * rr - 0.05, 8); t.rotation.set(Math.cos(ang) * 0.55, 0, -Math.sin(ang) * 0.55); g.add(t); } B(0.24, 0.36, 1.0, -0.6, 1.05, -0.05, 0.08); B(0.24, 0.36, 1.0, 0.6, 1.05, -0.05, 0.08); }
}

// ---------- props ----------
export function makeClock(r = 1) {
  const g = new THREE.Group();
  const gold = mat('#ffc61a', { metalness: 0.8, roughness: 0.25, emissive: '#553300' });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.14, 10, 32), gold); g.add(rim);
  const faceT = canvasTex(256, 256, (c, W) => {
    c.fillStyle = '#fffdf2'; c.beginPath(); c.arc(W / 2, W / 2, W / 2, 0, 7); c.fill();
    c.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.arc(W / 2 + Math.cos(a) * W * 0.4, W / 2 + Math.sin(a) * W * 0.4, i % 3 ? 6 : 11, 0, 7); c.fill(); }
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ map: faceT, toneMapped: false }));
  face.position.z = 0.02; g.add(face);
  const back = face.clone(); back.rotation.y = Math.PI; back.position.z = -0.02; g.add(back);
  const hm = new THREE.MeshBasicMaterial({ color: '#111' });
  const hh = new THREE.Mesh(new THREE.BoxGeometry(r * 0.1, r * 0.55, 0.04), hm); hh.geometry.translate(0, r * 0.27, 0.05);
  const mh = new THREE.Mesh(new THREE.BoxGeometry(r * 0.07, r * 0.8, 0.04), hm); mh.geometry.translate(0, r * 0.4, 0.07);
  g.add(hh, mh); g.userData = { hh, mh };
  g.add(sphere(r * 0.15, gold, 0, r * 1.22, 0));
  return g;
}
export function setClockHands(c, t) { c.userData.mh.rotation.z = -t * 2 * Math.PI; c.userData.hh.rotation.z = -t * 2 * Math.PI / 12; }

export function makeTree(x, z, s = 1, kind = 0) {
  const g = new THREE.Group();
  g.add(box(0.9 * s, 4 * s, 0.9 * s, '#7a4a25', 0, 2 * s, 0, 0.1));
  const leaf = ['#3fbf4a', '#56d15e', '#2fa64a'][kind % 3];
  g.add(box(4.2 * s, 2.6 * s, 4.2 * s, leaf, 0, 5 * s, 0, 0.5), box(3 * s, 2 * s, 3 * s, leaf, 0.2, 6.7 * s, -0.2, 0.45));
  g.position.set(x, 0, z);
  return g;
}

export function makeCar(color) {
  const g = new THREE.Group();
  g.add(box(4.2, 1.1, 8.4, color, 0, 1.2, 0, 0.35, { metalness: 0.4, roughness: 0.3 }));
  g.add(box(3.6, 1.0, 3.4, color, 0, 2.15, -0.6, 0.4, { metalness: 0.4, roughness: 0.3 }));
  const glass = new THREE.MeshStandardMaterial({ color: '#9ad7ff', metalness: 0.5, roughness: 0.1, transparent: true, opacity: 0.6 });
  const ws = box(3.4, 0.9, 0.12, glass, 0, 2.15, 1.15, 0.04); ws.rotation.x = -0.4; g.add(ws);
  for (const [x, z] of [[-2.05, 2.6], [2.05, 2.6], [-2.05, -2.6], [2.05, -2.6]]) { const w = cyl(0.8, 0.8, 0.6, '#151515', x, 0.8, z); w.rotation.z = Math.PI / 2; g.add(w); const hub = cyl(0.4, 0.4, 0.62, '#cccccc', x, 0.8, z); hub.rotation.z = Math.PI / 2; g.add(hub); }
  g.add(box(0.9, 0.3, 0.1, '#fff8b0', -1.4, 1.35, 4.21, 0.05, { emissive: '#fff3a0' }), box(0.9, 0.3, 0.1, '#fff8b0', 1.4, 1.35, 4.21, 0.05, { emissive: '#fff3a0' }));
  g.add(box(4.0, 0.25, 0.8, '#111', 0, 2.0, -4.0, 0.05));
  return g;
}

export function makeReceiptMesh() {
  const t = canvasTex(64, 128, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#999'; for (let i = 0; i < 9; i++) g.fillRect(8, 14 + i * 12, 20 + (i * 17) % 30, 4); g.fillStyle = '#e33'; g.fillRect(8, 112, 40, 6); });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.1), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 }));
}
