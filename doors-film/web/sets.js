import { THREE, rbox, mat, at, canvasTex, redraw, plane, rr, rng, Char } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const OFF = { hall: [0, 0, 0], living: [0, 0, 600], office: [600, 0, 0] };
const MC = new Map();
export const M = (c, o = {}) => { const k = c + JSON.stringify(o); if (!MC.has(k)) MC.set(k, mat(c, o)); return MC.get(k); };

// ---------------------------------------------------------------- utils
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const groups = new Map(); const kill = [];
  const walk = (o) => {
    if (o.userData.keep) return;
    if (o.isMesh && !o.isInstancedMesh) {
      let g = o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (g.index) g = g.toNonIndexed();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.clearGroups(); g.morphAttributes = {};
      const key = o.material.uuid + (o.castShadow ? 's' : 'n');
      if (!groups.has(key)) groups.set(key, { m: o.material, cs: o.castShadow, gs: [] });
      groups.get(key).gs.push(g); kill.push(o);
    }
    o.children.forEach(walk);
  };
  root.children.forEach(walk);
  kill.forEach((o) => o.parent.remove(o));
  for (const { m, cs, gs } of groups.values()) {
    const mg = mergeGeometries(gs, false); if (!mg) continue;
    const mesh = new THREE.Mesh(mg, m); mesh.castShadow = cs; mesh.receiveShadow = true; root.add(mesh);
  }
}
export const textTex = (w, h, bg, lines, opts = {}) => canvasTex(w, h, (g) => {
  if (bg) { g.fillStyle = bg; rr(g, 0, 0, w, h, opts.r || 0); g.fill(); }
  if (opts.border) { g.strokeStyle = opts.border; g.lineWidth = opts.bw || 16; rr(g, 8, 8, w - 16, h - 16, opts.r || 0); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach(([txt, size, color, y, font]) => { g.font = `${size}px ${font || '"Luckiest Guy"'}`; g.fillStyle = color; g.fillText(txt, w / 2, y * h); });
});
export function glowTex(inner = 'rgba(255,250,220,1)', mid = 'rgba(160,200,255,0.4)') {
  return canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, inner); r.addColorStop(0.3, mid); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
}
export function halo(size, tex) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex || glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
  s.scale.setScalar(size); s.userData.keep = true; return s;
}

// ---------------------------------------------------------------- pixel textures
const pixC = new Map();
export function house(color, roof, trim = '#ffffff', w = 14, h = 9, d = 12, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  g.add(at(rbox(w, h, d, M(color, { roughness: 0.8 }), 0.2), 0, h / 2, 0));
  const shape = new THREE.Shape(); const ow = w + 1.6; shape.moveTo(-ow / 2, 0); shape.lineTo(ow / 2, 0); shape.lineTo(0, h * 0.55); shape.lineTo(-ow / 2, 0);
  const rm = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d + 1.2, bevelEnabled: false }), M(roof, { roughness: 0.7 }));
  rm.position.set(0, h, -d / 2 - 0.6); rm.castShadow = true; rm.receiveShadow = true; rm.userData.gable = { w: ow, h: h * 0.55 }; g.add(rm);
  g.add(at(rbox(2, 4, 2, M('#8a4a3a'), 0.1), w * 0.28, h + 3, -1));
  const fr = M(trim);
  const wins = []; const lit = r() > 0.25;
  const glassMat = mat(lit ? '#ffd98a' : '#2a3a5a', { emissive: lit ? '#ffb347' : '#0a1020', emissiveIntensity: lit ? 0.9 : 0.2, roughness: 0.3 });
  for (const [x, y] of [[-w / 4 - 0.5, h * 0.7], [w / 4 + 0.5, h * 0.7], [-w / 4 - 0.5, h * 0.3], [w / 4 + 0.5, h * 0.3]]) {
    g.add(at(rbox(3.0, 3.0, 0.3, fr, 0.08), x, y, d / 2));
    const gl = at(rbox(2.5, 2.5, 0.34, glassMat, 0.04), x, y, d / 2 + 0.02); gl.userData.keep = true; g.add(gl);
    const lv = [];
    for (const s of [-1, 1]) { const pv = new THREE.Group(); pv.position.set(x + s * 1.25, y, d / 2 + 0.25); pv.userData.keep = true; const leaf = at(rbox(1.25, 2.5, 0.16, M('#cfe6ff', { roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.55 }), 0.03), -s * 0.625, 0, 0); leaf.add(at(rbox(1.3, 0.14, 0.2, fr, 0.02), 0, 1.2, 0)); leaf.add(at(rbox(1.3, 0.14, 0.2, fr, 0.02), 0, -1.2, 0)); leaf.add(at(rbox(0.14, 2.5, 0.2, fr, 0.02), -s * 0.6, 0, 0)); pv.add(leaf); g.add(pv); lv.push({ pv, s }); }
    wins.push({ lv, gl, glassMat, x, y });
  }
  g.add(at(rbox(2.6, 4.4, 0.3, M('#6e3f22'), 0.1), 0, 2.2, d / 2)); g.add(at(rbox(0.3, 0.3, 0.2, M('#f1c40f'), 0.1), 0.85, 2.2, d / 2 + 0.2));
  g.add(at(rbox(4.5, 0.4, 2.2, M('#9a9a9a'), 0.08), 0, 0.2, d / 2 + 1.1));
  g.userData.wins = wins; g.userData.glassMat = glassMat;
  return g;
}
export function tree(s = 1) {
  const g = new THREE.Group();
  g.add(at(rbox(1.0 * s, 5 * s, 1.0 * s, M('#7a4f2e'), 0.15), 0, 2.5 * s, 0));
  g.add(at(rbox(5 * s, 3.4 * s, 5 * s, M('#3c9a46'), 1.2 * s), 0, 6 * s, 0));
  g.add(at(rbox(3.8 * s, 2.6 * s, 3.8 * s, M('#47ad52'), 1.0 * s), 0.4 * s, 8.2 * s, 0.2 * s));
  g.add(at(rbox(2.6 * s, 1.8 * s, 2.6 * s, M('#35903f'), 0.8 * s), -0.2 * s, 9.7 * s, -0.2 * s));
  return g;
}
export function lampPost() {
  const g = new THREE.Group();
  g.add(at(rbox(0.4, 9, 0.4, M('#3b3f46'), 0.1), 0, 4.5, 0)); g.add(at(rbox(0.3, 0.3, 2.2, M('#3b3f46'), 0.1), 0, 9, 0.9));
  const b = at(rbox(0.9, 0.4, 0.9, mat('#fffbe0', { emissive: '#fff1b0', emissiveIntensity: 1.6 }), 0.1), 0, 8.75, 1.9); g.add(b);
  return g;
}
export function bench() { const g = new THREE.Group(); const w = M('#9a6a3e'); g.add(at(rbox(4, 0.3, 1.2, w, 0.06), 0, 1.4, 0)); g.add(at(rbox(4, 1, 0.25, w, 0.06), 0, 2.2, -0.55)); for (const x of [-1.7, 1.7]) g.add(at(rbox(0.25, 1.4, 1.0, M('#3b3f46'), 0.04), x, 0.7, 0)); return g; }
export function skyDome() {
  const g = new THREE.SphereGeometry(1400, 32, 16);
  const cols = new Float32Array(g.attributes.position.count * 3); g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); m.userData.keep = true; m.renderOrder = -10;
  m.userData.paint = (top, hor) => { const p = g.attributes.position, ct = new THREE.Color(top), ch = new THREE.Color(hor), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { const k = THREE.MathUtils.clamp(p.getY(i) / 700, 0, 1); c.copy(ch).lerp(ct, Math.pow(k, 0.55)); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; } g.attributes.color.needsUpdate = true; };
  m.userData.paint('#0b1440', '#3a4f9a');
  return m;
}
export function starField(n = 700, R = 1300) {
  const r = rng(77), pos = [];
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, e = 0.08 + r() * 1.4; pos.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 3.2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false })); p.userData.keep = true; return p;
}

// ================================================================ BUILD

// ---------------------------------------------------------------- textures
const tileTex = (a, b, n = 8, px = 256) => { const t = canvasTex(px, px, (g) => { const s = px / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * s, y * s, s, s); } g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, px); g.moveTo(0, i * s); g.lineTo(px, i * s); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const brickTex = (c = '#b5563c', m = '#d9c7b0') => { const t = canvasTex(256, 256, (g) => { g.fillStyle = m; g.fillRect(0, 0, 256, 256); const r = rng(5); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const ox = (y % 2) * 16; const k = 0.85 + r() * 0.3; const cc = new THREE.Color(c).multiplyScalar(k); g.fillStyle = '#' + cc.getHexString(); g.fillRect(x * 32 + ox + 2, y * 16 + 2, 28, 12); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const steelTex = () => { const t = canvasTex(256, 256, (g) => { g.fillStyle = '#8d96a3'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#848d9a' : '#949dab'; g.fillRect(0, i * 64, 256, 64); g.strokeStyle = '#5d6672'; g.lineWidth = 3; g.strokeRect(2, i * 64 + 2, 252, 60); g.fillStyle = '#c3cad4'; for (const x of [10, 128, 246]) for (const y of [10, 54]) { g.beginPath(); g.arc(x, i * 64 + y, 4, 0, 7); g.fill(); } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const damaskTex = () => { const t = canvasTex(256, 256, (g) => { g.fillStyle = '#7a1424'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,190,120,0.18)'; for (const [x, y] of [[64, 64], [192, 192], [192, 64], [64, 192]]) { g.beginPath(); g.ellipse(x, y, 22, 36, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y, 36, 14, 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 6, 256); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const woodTex = (c = '#9a6a3e') => { const t = canvasTex(256, 256, (g) => { const r = rng(9); for (let i = 0; i < 8; i++) { const cc = new THREE.Color(c).multiplyScalar(0.85 + r() * 0.3); g.fillStyle = '#' + cc.getHexString(); g.fillRect(0, i * 32, 256, 32); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, i * 32, 256, 2); g.fillRect(((i * 97) % 200) + 20, i * 32, 2, 32); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const TM = (tex, rx, ry, o = {}) => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, ...o }); };
export function chair(c = '#7a4a2a') { const g = new THREE.Group(); g.add(at(rbox(2, 0.3, 2, M(c), 0.06), 0, 1.6, 0)); g.add(at(rbox(2, 2.4, 0.3, M(c), 0.06), 0, 2.9, -0.85)); for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) g.add(at(rbox(0.25, 1.6, 0.25, M(c), 0.04), x, 0.8, z)); return g; }
function room(w, h, d, wallMat, floorMat, ceil = '#3a3a40') {
  const g = new THREE.Group();
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; g.add(f);
  const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M(ceil)); c.rotation.x = Math.PI / 2; c.position.y = h; g.add(c);
  for (const [x, z, ry, ww] of [[0, -d / 2, 0, w], [0, d / 2, Math.PI, w], [-w / 2, 0, Math.PI / 2, d], [w / 2, 0, -Math.PI / 2, d]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(ww, h), wallMat); p.position.set(x, h / 2, z); p.rotation.y = ry; p.receiveShadow = true; g.add(p); }
  return g;
}

// ---------------------------------------------------------------- CAST
export const CAST = {
  me: { skin: '#e0ac7e', shirt: '#22b5a5', pants: '#2d3550', shoes: '#f2f2f2', hair: 'messy', hairColor: '#3a2414', hood: true, decal: 'hoodie', face: { browColor: '#3a2414' } },
  danny: { skin: '#c68a5e', shirt: '#ff8a2a', pants: '#3b6fd8', shoes: '#e8423f', hair: 'bowl', hairColor: '#2a1a10', decal: 'rocket', face: { browColor: '#2a1a10', freckles: true } },
  dad: { skin: '#c68a5e', shirt: '#2f6fd6', pants: '#3a3a3a', shoes: '#5a3a22', hair: 'buzz', hairColor: '#2a1a10', beard: '#2a1a10', decal: 'tee', decalColor: '#ffffff', face: { thickBrows: true } },
  mom: { skin: '#f3c9a0', shirt: '#ff7ab8', pants: '#3d405b', shoes: '#ffffff', hair: 'ponytail', hairColor: '#8a4a22', face: { lashes: true } },
  sis: { skin: '#e0ac7e', shirt: '#ffd23f', pants: '#9b6bd1', shoes: '#ff7ab8', hair: 'pigtails', hairColor: '#3a2414', face: { lashes: true, freckles: true } },
  grandma: { skin: '#c68a5e', shirt: '#9b6bd1', pants: '#5a4a6a', shoes: '#ffb3d0', hair: 'bun', hairColor: '#e8e8ee', glasses: '#8a3a5a', decal: 'sweater', face: { lashes: true, browColor: '#cfcfd6' } },
  doorman: { skin: '#d9d2e6', shirt: '#2a1440', sleeve: '#2a1440', pants: '#1a0c2a', shoes: '#0a0a0a', hair: 'tophat', hatColor: '#1a0c2a', hairColor: '#cfcfd6', decal: 'suit', decalColor: '#7a3aff', face: { thickBrows: true, browColor: '#3a2a4a' } },
};
const SK = ['#f3c9a0', '#e0ac7e', '#a8714c', '#7a4a2e', '#f6d8bc', '#c68a5e'];
const SH = ['#e8423f', '#2f6fd6', '#3dbf6a', '#ffb347', '#9b6bd1', '#ff7ab8', '#22b5a5', '#ffd23f', '#5a6a7a'];
const HAIR = ['messy', 'swoop', 'ponytail', 'bun', 'curly', 'bowl', 'buzz', 'beanie', 'pigtails'];
export function npcCfg(i) { const r = rng(i * 7 + 3); const p = (a) => a[Math.floor(r() * a.length)]; return { skin: p(SK), shirt: p(SH), pants: p(['#2d3550', '#3d405b', '#5a4a3a', '#2a2a2a', '#3b6fd8']), shoes: p(['#ffffff', '#222', '#8a5a34', '#e8423f']), hair: p(HAIR), hairColor: p(['#2a1a10', '#5a3a1a', '#e8b04a', '#111111', '#8a4a22']), hatColor: p(['#e8423f', '#2f6fd6', '#222']), face: { lashes: r() > 0.5 } }; }
export const mk = (cfg, s = 1) => { const c = new Char(cfg); c.root.scale.setScalar(s); return c; };

// ---------------------------------------------------------------- textures
const stripeTex = (a, b) => canvasTex(256, 256, (g) => { g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.fillStyle = b; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 26, 256); g.fillStyle = 'rgba(255,255,255,0.25)'; for (let x = 0; x < 256; x += 64) for (let y = 16; y < 256; y += 48) { g.beginPath(); g.arc(x + 45, y, 5, 0, 7); g.fill(); } });
export function clockTex(txt = '7:00') { return canvasTex(256, 256, (g) => drawClockFace(g, txt)); }
export function drawClockFace(g, txt) { g.clearRect(0, 0, 256, 256); g.fillStyle = '#fff8e6'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.lineWidth = 14; g.strokeStyle = '#c0392b'; g.stroke(); g.fillStyle = '#333'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillRect(128 + Math.sin(a) * 95 - 4, 128 - Math.cos(a) * 95 - 8, 8, 16); } const [h, m] = txt.split(':').map(Number); const ha = ((h % 12) + m / 60) / 12 * Math.PI * 2, ma = m / 60 * Math.PI * 2; g.lineCap = 'round'; g.strokeStyle = '#222'; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(ha) * 55, 128 - Math.cos(ha) * 55); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(ma) * 85, 128 - Math.cos(ma) * 85); g.stroke(); g.fillStyle = '#c0392b'; g.beginPath(); g.arc(128, 128, 10, 0, 7); g.fill(); }
export function photoTex() { return canvasTex(400, 500, (g) => {
  g.fillStyle = '#f6efe0'; g.fillRect(0, 0, 400, 500); g.fillStyle = '#9fd0f0'; g.fillRect(24, 24, 352, 380); g.fillStyle = '#7ac46a'; g.fillRect(24, 300, 352, 104);
  // blocky kid in a rocket shirt
  const cx = 200; g.fillStyle = '#c68a5e'; g.fillRect(cx - 50, 92, 100, 96); g.fillStyle = '#2a1a10'; g.fillRect(cx - 54, 80, 108, 34); g.fillStyle = '#111'; g.fillRect(cx - 26, 130, 12, 16); g.fillRect(cx + 14, 130, 12, 16); g.beginPath(); g.arc(cx, 158, 18, 0, Math.PI); g.fill();
  g.fillStyle = '#ff8a2a'; g.fillRect(cx - 70, 190, 140, 120); g.fillRect(cx - 112, 196, 40, 100); g.fillRect(cx + 72, 196, 40, 100); g.fillStyle = '#c68a5e'; g.fillRect(cx - 112, 296, 40, 30); g.fillRect(cx + 72, 296, 40, 30);
  g.save(); g.translate(cx, 250); g.rotate(-0.5); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -42); g.quadraticCurveTo(18, -18, 14, 30); g.lineTo(-14, 30); g.quadraticCurveTo(-18, -18, 0, -42); g.fill(); g.fillStyle = '#e8423f'; g.beginPath(); g.moveTo(0, -42); g.quadraticCurveTo(11, -30, 12, -22); g.lineTo(-12, -22); g.quadraticCurveTo(-11, -30, 0, -42); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(-8, 30); g.lineTo(0, 54); g.lineTo(8, 30); g.fill(); g.restore();
  g.fillStyle = '#3b6fd8'; g.fillRect(cx - 70, 310, 64, 80); g.fillRect(cx + 6, 310, 64, 80);
  g.fillStyle = 'rgba(255,200,120,0.18)'; g.fillRect(24, 24, 352, 380);
  g.font = '44px "Patrick Hand"'; g.fillStyle = '#3a2a1a'; g.textAlign = 'center'; g.fillText('Danny, 1998', 200, 462);
  g.font = 'bold 30px monospace'; g.fillStyle = '#ff7a1a'; g.textAlign = 'right'; g.fillText("'98 7 14", 364, 392);
}); }
export function tagTex(txt) { return textTex(256, 128, '#f3e3b0', [[txt, 84, '#7a1a1a', 0.56]], { border: '#7a5a2a', bw: 8, r: 20 }); }

// ---------------------------------------------------------------- props
export function keyMesh(s = 1, tag) {
  const g = new THREE.Group(); const m = M('#ffcf33', { metalness: 0.85, roughness: 0.22, emissive: '#7a5a00', emissiveIntensity: 0.35 });
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.28 * s, 0.08 * s, 8, 20), m); r.position.y = 0.5 * s; g.add(r);
  g.add(at(rbox(0.12 * s, 0.8 * s, 0.08 * s, m, 0.03 * s), 0, 0, 0)); g.add(at(rbox(0.25 * s, 0.1 * s, 0.08 * s, m, 0.02 * s), 0.15 * s, -0.3 * s, 0)); g.add(at(rbox(0.2 * s, 0.1 * s, 0.08 * s, m, 0.02 * s), 0.13 * s, -0.15 * s, 0));
  if (tag) { const p = plane(0.9 * s, 0.45 * s, tagTex(tag), { side: THREE.DoubleSide }); p.position.set(0.55 * s, 0.75 * s, 0); p.rotation.z = -0.3; g.add(p); g.userData.tag = p; }
  return g;
}
export function keyRing(n = 16, s = 1) {
  const g = new THREE.Group(); const m = M('#c9a227', { metalness: 0.85, roughness: 0.3 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7 * s, 0.08 * s, 8, 28), m); g.add(ring);
  const keys = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const k = keyMesh(0.9 * s); const pv = new THREE.Group(); pv.position.set(Math.cos(a) * 0.7 * s, Math.sin(a) * 0.7 * s, 0); pv.rotation.z = a + Math.PI / 2; k.position.y = -0.55 * s; k.rotation.x = (i % 3 - 1) * 0.3; pv.add(k); g.add(pv); keys.push(pv); }
  g.userData.keys = keys; return g;
}
export function hammer() { const g = new THREE.Group(); g.add(at(rbox(0.25, 1.8, 0.25, M('#a0703a'), 0.06), 0, 0, 0)); g.add(at(rbox(0.9, 0.4, 0.4, M('#5a6068', { metalness: 0.7, roughness: 0.3 }), 0.08), 0, 0.9, 0)); return g; }
export function cane() { const g = new THREE.Group(); g.add(at(rbox(0.18, 3.6, 0.18, M('#5a3a22'), 0.05), 0, -1.6, 0)); g.add(at(rbox(0.6, 0.18, 0.18, M('#5a3a22'), 0.05), 0.24, 0.2, 0)); return g; }
export function keyJar() { const g = new THREE.Group(); const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.2, 18), new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.35, roughness: 0.05 })); g.add(jar); g.add(at(rbox(1.15, 0.2, 1.15, M('#e8423f'), 0.05), 0, 0.65, 0)); const r = rng(5); for (let i = 0; i < 14; i++) { const k = keyMesh(0.45); k.position.set((r() - 0.5) * 0.6, -0.4 + r() * 0.7, (r() - 0.5) * 0.6); k.rotation.set(r() * 6, r() * 6, r() * 6); g.add(k); } return g; }
export function sandwich() { const g = new THREE.Group(); g.add(at(rbox(0.9, 0.12, 0.9, M('#f0d090'), 0.04), 0, 0, 0)); g.add(at(rbox(0.95, 0.08, 0.95, M('#6abf4b'), 0.03), 0, 0.09, 0)); g.add(at(rbox(0.92, 0.08, 0.92, M('#e86a5a'), 0.03), 0, 0.16, 0)); g.add(at(rbox(0.9, 0.12, 0.9, M('#f0d090'), 0.04), 0, 0.26, 0)); return g; }
// door leaf: pivot at hinge; open with userData.open(k)
export function doorLeaf(color, dir = 1, w = 3.2, h = 6) {
  const pv = new THREE.Group(); const leaf = new THREE.Group(); leaf.position.x = w / 2; pv.add(leaf);
  leaf.add(at(rbox(w, h, 0.25, M(color, { roughness: 0.55 }), 0.06), 0, h / 2, 0));
  for (const [y, hh] of [[h * 0.72, h * 0.34], [h * 0.28, h * 0.34]]) { leaf.add(at(rbox(w * 0.7, hh, 0.08, M(color, { roughness: 0.7 }), 0.05), 0, y, 0.15)); leaf.add(at(rbox(w * 0.7, hh, 0.08, M(color, { roughness: 0.7 }), 0.05), 0, y, -0.15)); }
  const kn = M('#ffcf33', { metalness: 0.85, roughness: 0.25 }); for (const z of [0.25, -0.25]) leaf.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), kn), w / 2 - 0.4, h * 0.48, z));
  pv.userData.open = (k) => { pv.rotation.y = dir * 1.75 * k; };
  return pv;
}

// ================================================================ BUILD
export function buildSets(scene) {
  const S = {};
  const mkSet = (k) => { const g = new THREE.Group(); g.position.set(...OFF[k]); scene.add(g); S[k] = g; return g; };

  // ---------------------------------------------------------- HALLWAY with 9 portal doors
  {
    const H = mkSet('hall'); const st = new THREE.Group(); H.add(st);
    const L = 52, D = 10, HT = 10, DW = 3.2, DH = 6;
    const wallM = TM(stripeTex('#ffe6b8', '#ffd79a'), 6, 1.4), trimM = M('#ffffff', { roughness: 0.6 });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(L, D), TM(woodTex('#b0784a'), 10, 2)); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; st.add(fl);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(40, 3.4), M('#c0392b', { roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.02; st.add(rug);
    const rug2 = new THREE.Mesh(new THREE.PlaneGeometry(39, 2.6), M('#e8b04a', { roughness: 1 })); rug2.rotation.x = -Math.PI / 2; rug2.position.y = 0.03; st.add(rug2);
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(L, D), M('#fff8ee')); ce.rotation.x = Math.PI / 2; ce.position.y = HT; st.add(ce);
    for (const x of [-L / 2, L / 2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(D, HT), wallM); p.position.set(x, HT / 2, 0); p.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; st.add(p); }
    const DOORX = { n: [-20, -10, 0, 10, 20], s: [-15, -5, 5, 15] };
    const COL = ['#3a6ab0', '#e8423f', '#2e9e5b', '#9b6bd1', '#8a5a34', '#ff8a2a', '#22b5a5', '#d63aa0', '#e8b04a'];
    const wallWith = (z, xs, face) => {
      const edges = [-L / 2, ...xs.flatMap((x) => [x - DW / 2, x + DW / 2]), L / 2];
      for (let i = 0; i < edges.length; i += 2) { const a = edges[i], b = edges[i + 1]; const p = new THREE.Mesh(new THREE.PlaneGeometry(b - a, HT), wallM); p.position.set((a + b) / 2, HT / 2, z); p.rotation.y = face; p.receiveShadow = true; st.add(p); }
      for (const x of xs) { const p = new THREE.Mesh(new THREE.PlaneGeometry(DW, HT - DH), wallM); p.position.set(x, DH + (HT - DH) / 2, z); p.rotation.y = face; st.add(p);
        const s = face === 0 ? 1 : -1; st.add(at(rbox(DW + 0.9, 0.45, 0.5, trimM, 0.06), x, DH + 0.22, z + s * 0.05)); for (const dx of [-1, 1]) st.add(at(rbox(0.45, DH, 0.5, trimM, 0.06), x + dx * (DW / 2 + 0.22), DH / 2, z + s * 0.05)); }
      st.add(at(rbox(L, 0.6, 0.2, trimM, 0.04), 0, 0.3, z + (face === 0 ? 0.1 : -0.1)));
    };
    wallWith(-D / 2, DOORX.n, 0); wallWith(D / 2, DOORX.s, Math.PI);
    // pockets: little worlds behind each door
    const pocket = (x, side, w, d, h, wallMat, floorMat, ceil) => { const g = new THREE.Group(); const r = room(w, h, d, wallMat, floorMat, ceil); r.children.forEach((c) => { if (Math.abs(c.position.z - d / 2) < 0.01 && c.geometry.type === 'PlaneGeometry' && c.rotation.y !== 0) r.remove(c); }); g.add(r); g.position.set(x, 0, side * (D / 2 + d / 2 + 0.02)); g.rotation.y = side < 0 ? 0 : Math.PI; st.add(g); return g; };
    // (room(): front wall at +d/2 faces -z and is removed so the doorway sees in)
    S.doors = []; let di = 0;
    for (const [side, xs] of [[-1, DOORX.n], [1, DOORX.s]]) for (const x of xs) {
      const pv = doorLeaf(COL[di], side < 0 ? 1 : -1, DW, DH); pv.position.set(x - DW / 2, 0, side * (D / 2 + 0.02)); pv.userData.keep = true; H.add(pv);
      if (side > 0) { pv.rotation.y = 0; }
      const glow = halo(9, glowTex('rgba(255,240,200,0.9)', 'rgba(255,180,90,0.3)')); glow.position.set(x, DH / 2, side * (D / 2 + 1.5)); glow.visible = false; H.add(glow);
      S.doors.push({ pv, x, side, glow, color: COL[di] }); di++;
    }
    // N0 stranger's kitchen
    { const g = pocket(-20, -1, 9, 10, HT, TM(tileTex('#fff1b8', '#ffe28a', 8), 3, 3), TM(tileTex('#ffffff', '#3a3a3a', 8), 3, 3), '#fffaf0');
      g.add(at(rbox(8.6, 3.2, 2.2, M('#7ac4e8'), 0.1), 0, 1.6, -3.8)); g.add(at(rbox(8.8, 0.3, 2.4, M('#f4f4f4'), 0.05), 0, 3.35, -3.8)); g.add(at(rbox(1.6, 0.4, 1.2, M('#c0c0c0', { metalness: 0.6 }), 0.1), 2.5, 3.7, -3.8));
      g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.25, 20), M('#c08a5a')), 0, 3.0, 0.5)); g.add(at(rbox(0.4, 3, 0.4, M('#8a5a34'), 0.05), 0, 1.5, 0.5));
      const pl = new THREE.PointLight('#fff1c8', 60, 20, 1.6); pl.position.set(0, 8, 0); g.add(pl); S.kitchenG = g; }
    // N1 beach
    { const g = pocket(-10, -1, 9.4, 22, 14, M('#7fd0ff', { emissive: '#4ab0ff', emissiveIntensity: 0.6 }), M('#f3d98a', { roughness: 1 }), '#8fd8ff');
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 10), M('#2a9fd8', { roughness: 0.2, metalness: 0.2, emissive: '#0a4a7a', emissiveIntensity: 0.3 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.06, -6); g.add(sea);
      const sunS = halo(7, glowTex('rgba(255,250,200,1)', 'rgba(255,200,90,0.5)')); sunS.position.set(1.5, 9, -10.8); g.add(sunS);
      const palm = new THREE.Group(); palm.add(at(rbox(0.6, 8, 0.6, M('#9a6a3e'), 0.1), 0, 4, 0, 0, 0, 0.12)); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; palm.add(at(rbox(3.4, 0.2, 0.9, M('#3c9a46'), 0.1), 0.6 + Math.cos(a) * 1.6, 8 - 0.4, Math.sin(a) * 1.6, 0, -a, -0.4)); } palm.position.set(-3, 0, 2); g.add(palm);
      g.add(at(rbox(1.8, 0.2, 3.4, M('#ff7ab8'), 0.05), 2.4, 0.15, 3.5)); const pl = new THREE.PointLight('#fff6d8', 120, 40, 1.2); pl.position.set(0, 10, 0); g.add(pl); S.beachG = g; }
    // N2 lost room (dim, doors floating)
    { const g = pocket(0, -1, 9.4, 12, HT, M('#4a5270', { roughness: 0.9 }), M('#3a4058', { roughness: 0.9 }), '#2a3048');
      const fd = ['#3a6ab0', '#e8423f', '#2e9e5b', '#9b6bd1']; for (let k = 0; k < 4; k++) { const d = doorLeaf(fd[k], 1, 2.2, 4.2); d.position.set(-3.6 + k * 2.4, 2.2 + (k % 2) * 1.2, -5.6); d.rotation.z = (k - 1.5) * 0.15; g.add(d); }
      const pl = new THREE.PointLight('#9ab0ff', 50, 20, 1.6); pl.position.set(0, 8.5, 0); g.add(pl); g.add(at(rbox(0.5, 0.5, 0.5, mat('#e0e8ff', { emissive: '#b0c0ff', emissiveIntensity: 2 }), 0.2), 0, 9.3, 0)); S.lostG = g; }
    // N3 bathroom
    { const g = pocket(10, -1, 9.4, 10, HT, TM(tileTex('#bfe8f0', '#a8dce8', 8), 3, 3), TM(tileTex('#ffffff', '#dfe6ea', 8), 3, 3), '#ffffff');
      g.add(at(rbox(6, 2, 3, M('#ffffff', { roughness: 0.2 }), 0.6), 0, 1, -3.2)); g.add(at(rbox(2, 2.6, 1.6, M('#ffffff', { roughness: 0.2 }), 0.3), 3.4, 1.3, 1)); g.add(at(rbox(3, 3.4, 0.15, mat('#cfe8ff', { roughness: 0.05, metalness: 0.6 }), 0.05), -3.2, 6, -4.9));
      const pl = new THREE.PointLight('#ffffff', 60, 20, 1.6); pl.position.set(0, 8, 0); g.add(pl); }
    // N4 pantry
    { const g = pocket(20, -1, 8.4, 8, HT, TM(woodTex('#c08a5a'), 2, 2), TM(woodTex('#8a5a34'), 2, 2), '#c08a5a');
      const jc = ['#e8423f', '#ffd23f', '#3dbf6a', '#ff8a2a', '#9b6bd1']; for (let sh = 0; sh < 4; sh++) { g.add(at(rbox(8, 0.25, 1.6, M('#8a5a34'), 0.05), 0, 1.6 + sh * 2, -3.1)); for (let k = 0; k < 7; k++) g.add(at(rbox(0.7, 1.0, 0.7, M(jc[(k + sh) % 5], { roughness: 0.3 }), 0.2), -3.2 + k * 1.05, 2.25 + sh * 2, -3.1)); }
      const pl = new THREE.PointLight('#ffe0a0', 40, 16, 1.6); pl.position.set(0, 8, 0); g.add(pl); }
    // S0 snowy mountain
    { const g = pocket(-15, 1, 9.4, 18, 14, M('#cfe0ff', { emissive: '#9fb8e8', emissiveIntensity: 0.5 }), M('#ffffff', { roughness: 0.9 }), '#dfeaff');
      for (const [x, z, s] of [[-2.5, -6, 1], [2.5, -4, 0.8], [0, -8, 1.3]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(2.4 * s, 5 * s, 4), M('#2f7a4a')); c.position.set(x, 2.5 * s, z); g.add(c); const cs = new THREE.Mesh(new THREE.ConeGeometry(1.1 * s, 2 * s, 4), M('#ffffff')); cs.position.set(x, 4.3 * s, z); g.add(cs); }
      const pl = new THREE.PointLight('#e8f0ff', 90, 40, 1.2); pl.position.set(0, 10, 0); g.add(pl); }
    // S1 space
    { const g = pocket(-5, 1, 9.4, 18, 14, M('#05051a', { emissive: '#05051a' }), M('#20203a'), '#05051a');
      const r = rng(8); for (let k = 0; k < 80; k++) { const s2 = at(rbox(0.12, 0.12, 0.05, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 2 }), 0.02), (r() - 0.5) * 9, r() * 13, -8.8); g.add(s2); }
      const pln = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 16), M('#ff8a5a', { emissive: '#6a2a10', emissiveIntensity: 0.4 })); pln.position.set(1.5, 7, -6); g.add(pln); const rg = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.25, 6, 40), M('#ffd8a0')); rg.position.copy(pln.position); rg.rotation.x = 1.2; g.add(rg);
      const pl = new THREE.PointLight('#c8c8ff', 40, 30, 1.2); pl.position.set(0, 9, 0); g.add(pl); }
    // S2 underwater
    { const g = pocket(5, 1, 9.4, 14, 12, M('#1a7ab0', { emissive: '#0a4a7a', emissiveIntensity: 0.6 }), M('#e8d48a'), '#3ab0e8');
      for (let k = 0; k < 6; k++) g.add(at(rbox(0.6, 2 + k % 3, 0.6, M(['#ff5a8a', '#ffb347', '#9b6bd1'][k % 3]), 0.25), -3.5 + k * 1.4, 1 + (k % 3) * 0.5, -5 + (k % 2)));
      const fish = new THREE.Group(); fish.add(at(rbox(1.2, 0.7, 0.4, M('#ffb347'), 0.3), 0, 0, 0)); fish.add(at(rbox(0.5, 0.7, 0.1, M('#ff8a2a'), 0.05), -0.8, 0, 0)); fish.position.set(0, 5, -3); fish.userData.keep = true; g.add(fish); S.fish = fish;
      const pl = new THREE.PointLight('#8ad8ff', 70, 30, 1.2); pl.position.set(0, 9, 0); g.add(pl); }
    // S3 1998 bedroom (sunny, retro)
    { const g = pocket(15, 1, 9.4, 12, HT, TM(stripeTex('#bfe3ff', '#a8d4f8'), 3, 1.4), TM(woodTex('#c89a6a'), 2, 2), '#ffffff');
      g.add(at(rbox(3.2, 1.4, 6, M('#3b6fd8'), 0.2), -2.8, 0.7, -2)); g.add(at(rbox(3.2, 0.5, 1.4, M('#ffffff'), 0.2), -2.8, 1.6, -4.4));
      g.add(at(rbox(2.6, 2.2, 2, M('#5a5a5a'), 0.2), 2.6, 3.2, -4.4)); g.add(at(rbox(2.0, 1.6, 0.1, mat('#7ad0ff', { emissive: '#3a8ac8', emissiveIntensity: 1 }), 0.1), 2.6, 3.3, -3.38)); g.add(at(rbox(3, 2.1, 2.2, M('#8a5a34'), 0.05), 2.6, 1.05, -4.4));
      const pos = plane(2.6, 3.4, textTex(260, 340, '#1a1a5a', [['SPACE', 64, '#ffd23f', 0.2], ['🚀', 120, '#ffffff', 0.55], ['1998', 58, '#ff8a2a', 0.88]])); pos.position.set(-1, 6.2, -5.9); g.add(pos);
      const cal = plane(1.6, 2, textTex(160, 200, '#ffffff', [['JULY', 34, '#e8423f', 0.18], ['1998', 46, '#222', 0.45], ['14', 64, '#222', 0.78]])); cal.position.set(3.4, 6.4, -5.9); g.add(cal);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), mat('#fff6d0', { emissive: '#ffe8a0', emissiveIntensity: 1.5 })); win.position.set(4.68, 5.5, -1); win.rotation.y = -Math.PI / 2; g.add(win);
      const pl = new THREE.PointLight('#fff1c8', 110, 30, 1.2); pl.position.set(2, 8, -1); g.add(pl); S.g98 = g; }
    // clock on south wall between doors
    S.clockTex = clockTex('7:00'); const ck = plane(2.2, 2.2, S.clockTex, { side: THREE.DoubleSide }); ck.position.set(0, 7.6, D / 2 - 0.05); ck.rotation.y = Math.PI; H.add(ck); S.clock = ck;
    for (const x of [-20, -10, 0, 10, 20]) { const b = at(rbox(1.2, 0.4, 1.2, mat('#fffbe0', { emissive: '#fff1b0', emissiveIntensity: 1.6 }), 0.2), x, HT - 0.2, 0); st.add(b); }
    S.hallLights = [-16, 0, 16].map((x) => { const p = new THREE.PointLight('#ffe2b0', 90, 30, 1.4); p.position.set(x, 8.8, 0); H.add(p); return p; });
    mergeStatic(st);
  }

  // ---------------------------------------------------------- LIVING ROOM (night)
  {
    const LV = mkSet('living'); const st = new THREE.Group(); LV.add(st);
    st.add(room(32, 11, 24, TM(stripeTex('#d8ecd0', '#c6e0bc'), 6, 1.4), TM(woodTex('#9a6a3e'), 5, 4), '#fff8ee'));
    const rug = new THREE.Mesh(new THREE.CircleGeometry(6, 32), M('#c0392b', { roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.02, 0); st.add(rug);
    // couch against back wall (z=-12), facing +z
    const cm = M('#e8b04a', { roughness: 0.9 }); st.add(at(rbox(10, 1.4, 3.4, cm, 0.3), 0, 1.4, -9)); st.add(at(rbox(10, 3.2, 1.2, cm, 0.4), 0, 2.4, -10.6)); for (const x of [-5.2, 5.2]) st.add(at(rbox(1.2, 2.4, 3.4, cm, 0.4), x, 1.6, -9));
    for (const x of [-2.6, 2.6]) st.add(at(rbox(4.6, 0.6, 3.0, M('#f0c060', { roughness: 0.9 }), 0.3), x, 2.3, -8.8));
    // photo wall above couch
    S.photoTex = photoTex(); const fr = at(rbox(3.4, 4.2, 0.2, M('#5a3a22'), 0.08), 0, 7.4, -11.85); st.add(fr); const ph = plane(2.9, 3.6, S.photoTex); ph.position.set(0, 7.4, -11.72); LV.add(ph); S.photo = ph;
    for (const [x, y, w, h, c] of [[-4.6, 7.8, 2.2, 1.8, '#9fd0f0'], [4.6, 7.0, 2.0, 2.6, '#ffc8a0'], [-4.2, 5.6, 1.6, 1.4, '#c8f0b0']]) { st.add(at(rbox(w + 0.4, h + 0.4, 0.2, M('#ffffff'), 0.06), x, y, -11.85)); st.add(at(rbox(w, h, 0.22, M(c), 0.04), x, y, -11.8)); }
    // TV + lamp + window + kitchen counter
    st.add(at(rbox(6, 3.6, 0.5, M('#1a1a1a'), 0.1), 0, 4.4, 11.6)); st.add(at(rbox(8, 2, 2, M('#8a5a34'), 0.1), 0, 1, 11)); const tvs = at(rbox(5.4, 3.0, 0.1, mat('#5ab0ff', { emissive: '#3a80d0', emissiveIntensity: 0.8 }), 0.05), 0, 4.4, 11.3); st.add(tvs);
    st.add(at(rbox(0.3, 6, 0.3, M('#3a3a3a'), 0.05), -8.5, 3, -9.5)); const sh = at(rbox(1.8, 1.4, 1.8, mat('#fff1c8', { emissive: '#ffd080', emissiveIntensity: 1.2 }), 0.3), -8.5, 6.4, -9.5); st.add(sh);
    const win = canvasTex(256, 256, (g) => { g.fillStyle = '#0b1440'; g.fillRect(0, 0, 256, 256); const r = rng(3); for (let i = 0; i < 40; i++) { g.fillStyle = '#fff'; g.fillRect(r() * 256, r() * 160, 2, 2); } g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(190, 60, 26, 0, 7); g.fill(); });
    const wp = plane(5, 5, win); wp.position.set(-15.9, 5.5, 0); wp.rotation.y = Math.PI / 2; st.add(wp); st.add(at(rbox(0.3, 5.6, 5.6, M('#ffffff'), 0.06), -15.95, 5.5, 0));
    st.add(at(rbox(1.2, 7, 3.6, M('#8a5a34'), 0.1), 15.4, 3.5, -4)); // door to hall (closed)
    st.add(at(rbox(6, 3.4, 2.4, M('#ffffff'), 0.1), 11, 1.7, 9.6)); st.add(at(rbox(6.2, 0.3, 2.6, M('#3a3a3a'), 0.05), 11, 3.5, 9.6));
    S.livLamp = new THREE.PointLight('#ffcf8a', 140, 30, 1.4); S.livLamp.position.set(-8.5, 7, -8); S.livLamp.castShadow = true; LV.add(S.livLamp);
    const pl2 = new THREE.PointLight('#8ab0ff', 50, 30, 1.4); pl2.position.set(0, 5, 10); LV.add(pl2);
    mergeStatic(st);
  }

  // ---------------------------------------------------------- DOORMAN'S OFFICE (walls of doors)
  {
    const O = mkSet('office'); const st = new THREE.Group(); O.add(st);
    st.add(room(44, 34, 44, M('#2a1a3a', { roughness: 0.9 }), TM(tileTex('#2a2038', '#1e1828', 8), 6, 6), '#120a1c'));
    const COL = ['#3a6ab0', '#e8423f', '#2e9e5b', '#9b6bd1', '#8a5a34', '#ff8a2a', '#22b5a5', '#d63aa0', '#e8b04a'];
    const dg = new THREE.BoxGeometry(2.6, 4.6, 0.3); const mats = COL.map((c) => M(c, { roughness: 0.6 })); const r = rng(11);
    const ims = mats.map((m) => { const im = new THREE.InstancedMesh(dg, m, 140); im.count = 0; O.add(im); return im; });
    const o = new THREE.Object3D();
    for (const [face, cx, cz, ry] of [[0, 0, -21.8, 0], [1, -21.8, 0, Math.PI / 2], [2, 21.8, 0, -Math.PI / 2]]) for (let row = 0; row < 6; row++) for (let col = 0; col < 13; col++) {
      const u = -18 + col * 3.0 + (row % 2) * 1.5; if (u > 19) continue; const y = 2.6 + row * 5.2;
      o.position.set(face === 0 ? u : cx, y, face === 0 ? cz : u); o.rotation.set(0, ry, (r() - 0.5) * 0.06); o.updateMatrix(); const im = ims[Math.floor(r() * ims.length)]; if (im.count < 140) { im.setMatrixAt(im.count++, o.matrix); }
    }
    ims.forEach((im) => (im.instanceMatrix.needsUpdate = true));
    // desk + big key ring + the 1998 door (free standing)
    st.add(at(rbox(9, 0.5, 4, M('#3a1a10'), 0.1), 0, 3.6, -10)); for (const x of [-4, 4]) st.add(at(rbox(0.6, 3.4, 3.6, M('#2a120a'), 0.08), x, 1.7, -10));
    const kr = keyRing(22, 3.2); kr.position.set(0, 22, -16); O.add(kr); S.bigRing = kr;
    const k98 = keyMesh(2.6, '1998'); k98.position.set(0, 11.6, -13.6); O.add(k98); S.key98 = k98;
    const fd = doorLeaf('#ff8a2a', 1, 3.2, 6); const fdF = new THREE.Group(); fdF.position.set(9, 0, -4); fdF.rotation.y = -0.6; O.add(fdF); fd.position.x = -1.6; fdF.add(fd); S.door98 = fd;
    fdF.add(at(rbox(4.1, 0.45, 0.5, M('#ffffff'), 0.06), 0, 6.2, 0)); for (const dx of [-1, 1]) fdF.add(at(rbox(0.45, 6.4, 0.5, M('#ffffff'), 0.06), dx * 1.82, 3.2, 0));
    const plate = plane(1.6, 0.6, tagTex('1998')); plate.position.set(0, 7.0, 0.3); fdF.add(plate);
    S.lockGlow = halo(2.2, glowTex('rgba(255,80,80,1)', 'rgba(255,40,40,0.3)')); S.lockGlow.position.set(1.25, 2.9, 0.4); fdF.add(S.lockGlow); S.lockGlow.visible = false; S.door98F = fdF;
    S.offSpot = new THREE.SpotLight('#c8a8ff', 900, 60, 0.5, 0.5, 1.2); S.offSpot.position.set(0, 28, 6); S.offSpot.target.position.set(0, 0, -8); O.add(S.offSpot); O.add(S.offSpot.target); S.offSpot.castShadow = true;
    const pl = new THREE.PointLight('#7a3aff', 120, 60, 1.2); pl.position.set(0, 20, -12); O.add(pl);
    const pl2 = new THREE.PointLight('#ffcf8a', 60, 20, 1.4); pl2.position.set(0, 7, -8); O.add(pl2);
    mergeStatic(st);
  }
  return S;
}
