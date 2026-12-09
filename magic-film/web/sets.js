import { THREE, rbox, mat, at, canvasTex, redraw, plane, rr, rng, Char } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const OFF = { town: [0, 0, 0], hideout: [0, 0, 900], vault: [900, 0, 0], diner: [-900, 0, 900], street: [-900, 0, 0] };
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
function skyDome() {
  const g = new THREE.SphereGeometry(1400, 32, 16);
  const cols = new Float32Array(g.attributes.position.count * 3); g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); m.userData.keep = true; m.renderOrder = -10;
  m.userData.paint = (top, hor) => { const p = g.attributes.position, ct = new THREE.Color(top), ch = new THREE.Color(hor), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { const k = THREE.MathUtils.clamp(p.getY(i) / 700, 0, 1); c.copy(ch).lerp(ct, Math.pow(k, 0.55)); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; } g.attributes.color.needsUpdate = true; };
  m.userData.paint('#0b1440', '#3a4f9a');
  return m;
}
function starField(n = 700, R = 1300) {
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
export function billTex() { return canvasTex(128, 64, (g) => { g.fillStyle = '#9fd38a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#3f7a3a'; g.lineWidth = 5; g.strokeRect(4, 4, 120, 56); g.fillStyle = '#3f7a3a'; g.beginPath(); g.arc(64, 32, 16, 0, 7); g.fill(); g.fillStyle = '#d8f0c8'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 64, 33); g.fillStyle = '#3f7a3a'; g.font = 'bold 16px sans-serif'; g.fillText('100', 24, 18); g.fillText('100', 104, 48); }); }
export function cardTex(face = 'A♠', red = false) { return canvasTex(128, 180, (g) => { g.fillStyle = '#ffffff'; rr(g, 0, 0, 128, 180, 14); g.fill(); g.strokeStyle = '#2a2a2a'; g.lineWidth = 4; rr(g, 4, 4, 120, 172, 12); g.stroke(); g.fillStyle = red ? '#d62828' : '#1a1a1a'; g.font = 'bold 64px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(face, 64, 92); }); }
export function cardBackTex() { return canvasTex(128, 180, (g) => { g.fillStyle = '#ffffff'; rr(g, 0, 0, 128, 180, 14); g.fill(); g.fillStyle = '#6a2bd1'; rr(g, 10, 10, 108, 160, 8); g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(10, 10 + i * 32); g.lineTo(118, 42 + i * 32); g.stroke(); } g.fillStyle = '#ffd23f'; g.font = 'bold 40px serif'; g.textAlign = 'center'; g.fillText('★', 64, 104); }); }
// crown emblem (gold)
export function crownMesh(s = 1, m) {
  const g = new THREE.Group(); m = m || M('#ffcf33', { metalness: 0.7, roughness: 0.25, emissive: '#6a4800', emissiveIntensity: 0.25 });
  g.add(at(rbox(3 * s, 0.8 * s, 0.6 * s, m, 0.1 * s), 0, 0.4 * s, 0));
  for (const [x, h] of [[-1.2, 1.3], [0, 1.8], [1.2, 1.3]]) { const p = at(rbox(0.6 * s, h * s, 0.6 * s, m, 0.1 * s), x * s, (0.8 + h / 2) * s, 0); g.add(p); g.add(at(rbox(0.5 * s, 0.5 * s, 0.5 * s, M('#e8423f', { roughness: 0.3 }), 0.2 * s), x * s, (0.8 + h + 0.2) * s, 0)); }
  return g;
}
function flagPole(h = 8) { const g = new THREE.Group(); g.add(at(rbox(0.25, h, 0.25, M('#cfd3d8', { metalness: 0.5 }), 0.05), 0, h / 2, 0)); const f = plane(3.2, 2, textTex(320, 200, '#6a2bd1', [['♛', 150, '#ffcf33', 0.55, 'serif']]), { side: THREE.DoubleSide }); f.position.set(1.7, h - 1.1, 0); f.userData.keep = true; g.add(f); g.userData.flag = f; return g; }
function chair(c = '#7a4a2a') { const g = new THREE.Group(); g.add(at(rbox(2, 0.3, 2, M(c), 0.06), 0, 1.6, 0)); g.add(at(rbox(2, 2.4, 0.3, M(c), 0.06), 0, 2.9, -0.85)); for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) g.add(at(rbox(0.25, 1.6, 0.25, M(c), 0.04), x, 0.8, z)); return g; }
function room(w, h, d, wallMat, floorMat, ceil = '#3a3a40') {
  const g = new THREE.Group();
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; g.add(f);
  const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M(ceil)); c.rotation.x = Math.PI / 2; c.position.y = h; g.add(c);
  for (const [x, z, ry, ww] of [[0, -d / 2, 0, w], [0, d / 2, Math.PI, w], [-w / 2, 0, Math.PI / 2, d], [w / 2, 0, -Math.PI / 2, d]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(ww, h), wallMat); p.position.set(x, h / 2, z); p.rotation.y = ry; p.receiveShadow = true; g.add(p); }
  return g;
}

// ---------------------------------------------------------------- CAST
export const CAST = {
  me: { skin: '#c68a5e', shirt: '#e8423f', pants: '#2d3550', shoes: '#f2f2f2', hair: 'messy', hairColor: '#2a1a10', hood: true, decal: 'hoodie', face: { browColor: '#2a1a10' } },
  ava: { skin: '#f3c9a0', shirt: '#d63aa0', pants: '#2a2a3a', shoes: '#ffffff', hair: 'ponytail', hairColor: '#e8b04a', decal: 'vest', decalColor: '#ffd23f', face: { lashes: true, freckles: true } },
  jinx: { skin: '#e0ac7e', shirt: '#2e9e5b', pants: '#3b3f46', shoes: '#222222', hair: 'beanie', hatColor: '#1a1a1a', hatColor2: '#333333', hairColor: '#3a2a1a', hood: true, decal: 'hoodie', face: { browColor: '#3a2a1a' } },
  theo: { skin: '#7a4a2e', shirt: '#6a4ad1', pants: '#2d3550', shoes: '#ffd23f', hair: 'curly', hairColor: '#120a06', glasses: '#1a1a1a', decal: 'sweater', face: { browColor: '#120a06' } },
  crown: { skin: '#f1d0b0', shirt: '#1d1d2a', sleeve: '#1d1d2a', pants: '#1d1d2a', shoes: '#111111', hair: 'tophat', hatColor: '#111111', hairColor: '#cfcfd6', decal: 'suit', decalColor: '#c9302c', goldChain: true, watch: true, face: { thickBrows: true, browColor: '#8a8a92' } },
  mrscrown: { skin: '#f6d8bc', shirt: '#6a2bd1', pants: '#4a1f9a', shoes: '#ffcf33', hair: 'bun', hairColor: '#f0e0a0', decal: 'dress', goldChain: true, face: { lashes: true } },
  blake: { skin: '#f1d0b0', shirt: '#1d1d2a', sleeve: '#1d1d2a', pants: '#1d1d2a', shoes: '#111111', hair: 'swoop', hairColor: '#e8d080', decal: 'suit', decalColor: '#ffcf33', face: { browColor: '#b89a50' } },
  gray: { skin: '#a8714d', shirt: '#8a8f98', sleeve: '#8a8f98', pants: '#5a5f68', shoes: '#3a2a1a', hair: 'buzz', hairColor: '#2a2a2a', glasses: '#2a2a2a', decal: 'suit', decalColor: '#4a5a7a', face: { thickBrows: true } },
  guard: { skin: '#c68a5e', shirt: '#121216', sleeve: '#121216', pants: '#121216', shoes: '#000000', hair: 'buzz', hairColor: '#111', glasses: '#000000', decal: 'suit', decalColor: '#121216', face: { thickBrows: true } },
  cop: { skin: '#e0ac7e', shirt: '#2f5fb6', pants: '#1d2a4a', shoes: '#111111', hair: 'capback', hatColor: '#1d2a4a', hairColor: '#3a2a1a', face: { thickBrows: true } },
  mom: { skin: '#c68a5e', shirt: '#3dbf9a', pants: '#3d405b', shoes: '#ffffff', hair: 'ponytail', hairColor: '#2a1a10', face: { lashes: true } },
  dad: { skin: '#c68a5e', shirt: '#2f6fd6', pants: '#3a3a3a', shoes: '#5a3a22', hair: 'buzz', hairColor: '#2a1a10', beard: '#2a1a10', face: { thickBrows: true } },
  grandma: { skin: '#c68a5e', shirt: '#ff8fb8', pants: '#8a6aa8', shoes: '#ffb3d0', hair: 'bun', hairColor: '#e8e8ee', glasses: '#8a3a5a', decal: 'sweater', face: { lashes: true, browColor: '#cfcfd6' } },
  waiter: { skin: '#e0ac7e', shirt: '#ffffff', sleeve: '#ffffff', pants: '#111111', shoes: '#111111', hair: 'beanie', hatColor: '#1a1a1a', hatColor2: '#333333', hairColor: '#3a2a1a', decal: 'vest', decalColor: '#111111', face: { browColor: '#3a2a1a' } },
};
const SK = ['#f3c9a0', '#e0ac7e', '#a8714c', '#7a4a2e', '#f6d8bc', '#c68a5e'];
const SH = ['#e8423f', '#2f6fd6', '#3dbf6a', '#ffb347', '#9b6bd1', '#ff7ab8', '#22b5a5', '#ffd23f', '#5a6a7a'];
const HAIR = ['messy', 'swoop', 'ponytail', 'bun', 'curly', 'bowl', 'buzz', 'beanie', 'pigtails'];
export function npcCfg(i) { const r = rng(i * 7 + 3); const p = (a) => a[Math.floor(r() * a.length)]; return { skin: p(SK), shirt: p(SH), pants: p(['#2d3550', '#3d405b', '#5a4a3a', '#2a2a2a', '#3b6fd8']), shoes: p(['#ffffff', '#222', '#8a5a34', '#e8423f']), hair: p(HAIR), hairColor: p(['#1c120c', '#4a2c1a', '#d8b060', '#8a4a2a', '#2a2a2a']), hatColor: p(SH), sleeves: r() > 0.5 ? 'short' : undefined, face: { lashes: r() > 0.5, freckles: r() > 0.7 } }; }
export const mk = (cfg, s = 1) => { const c = new Char(cfg); c.root.scale.setScalar(s); return c; };

// ================================================================ BUILD
export function buildSets(scene) {
  const S = {};
  const mkSet = (k) => { const g = new THREE.Group(); g.position.set(...OFF[k]); scene.add(g); S[k] = g; return g; };

  // ---------------------------------------------------------- TOWN SQUARE (day)
  {
    const T = mkSet('town'); const st = new THREE.Group(); T.add(st);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), M('#5fae4e', { roughness: 0.95 })); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; st.add(grass);
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(90, 76), TM(tileTex('#e8dcc4', '#d6c8ac', 8), 11, 9)); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.03, -2); plaza.receiveShadow = true; st.add(plaza);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(900, 12), M('#3a3f4a')); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, 42); st.add(road);
    for (let x = -300; x < 300; x += 8) st.add(at(rbox(4, 0.05, 0.4, M('#ffd23f'), 0.02, false), x, 0.05, 42));
    // BANK (front at z=-26 podium, body front z=-34)
    const marble = M('#f4f1ea', { roughness: 0.55 }), marble2 = M('#e2ddd2', { roughness: 0.6 }), gold = M('#ffcf33', { metalness: 0.75, roughness: 0.25, emissive: '#6a4800', emissiveIntensity: 0.2 });
    st.add(at(rbox(54, 2.4, 10, marble2, 0.15), 0, 1.2, -31));
    for (let i = 0; i < 3; i++) st.add(at(rbox(46 - i * 2, 0.8, 1.6, marble2, 0.08), 0, 0.4 + i * 0.8, -25.4 + (2 - i) * 1.6 - 1.6 * 2 + 3.2 - i * 0));
    st.add(at(rbox(50, 22, 18, marble, 0.3), 0, 2.4 + 11, -43));
    for (let i = 0; i < 6; i++) { const x = -20 + i * 8; const c = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.45, 18, 20), marble); c.position.set(x, 2.4 + 9, -29); c.castShadow = true; c.receiveShadow = true; st.add(c); st.add(at(rbox(3.4, 0.8, 3.4, marble2, 0.1), x, 2.8, -29)); st.add(at(rbox(3.4, 0.8, 3.4, marble2, 0.1), x, 20.0, -29)); }
    st.add(at(rbox(52, 3, 8, marble2, 0.2), 0, 21.9, -30));
    const sh = new THREE.Shape(); sh.moveTo(-26, 0); sh.lineTo(26, 0); sh.lineTo(0, 7); sh.lineTo(-26, 0);
    const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 7, bevelEnabled: false }), marble); ped.position.set(0, 23.4, -33.5); ped.castShadow = true; st.add(ped);
    const bsign = plane(30, 2.4, textTex(1500, 120, null, [['CROWN  BANK', 100, '#c99a10', 0.55]])); bsign.position.set(0, 21.9, -25.9); st.add(bsign);
    const cr = crownMesh(1.1, gold); cr.position.set(0, 24.6, -26.4); T.add(cr);
    st.add(at(rbox(9, 13, 0.6, M('#5a3a22'), 0.1), 0, 2.4 + 6.5, -33.9)); st.add(at(rbox(0.25, 13, 0.7, gold, 0.05), 0, 2.4 + 6.5, -33.6));
    for (const x of [-15, 15]) st.add(at(rbox(5, 7, 0.4, M('#3a5a8a', { roughness: 0.2, metalness: 0.3 }), 0.05), x, 2.4 + 8, -33.9));
    for (const x of [-30, 30]) { const fp = flagPole(14); fp.position.set(x, 2.4, -27); T.add(fp); }
    // STAGE in front of the bank
    const stage = new THREE.Group(); stage.position.set(0, 0, -14); T.add(stage); S.stage = stage;
    stage.add(at(rbox(20, 1.8, 10, TM(woodTex('#8a5a34'), 3, 2), 0.1), 0, 0.9, 0));
    stage.add(at(rbox(20.4, 0.4, 10.4, M('#5a2a6a'), 0.08), 0, 1.6, 0));
    for (const x of [-9.5, 9.5]) stage.add(at(rbox(0.6, 12, 0.6, M('#3a2a1a'), 0.1), x, 6, -4.6));
    stage.add(at(rbox(20, 0.6, 0.6, M('#3a2a1a'), 0.1), 0, 12, -4.6));
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) stage.add(at(rbox(1.4, 10, 0.5, M('#b81c34', { roughness: 0.8 }), 0.25), s * (8.6 - k * 1.1), 6.9, -4.3 + k * 0.05));
    S.bannerTex = textTex(1200, 360, '#2a1450', [['★ MAGIC SHOW ★', 170, '#ffd23f', 0.52]], { border: '#ffd23f', bw: 18, r: 24 });
    const banner = new THREE.Group(); banner.position.set(0, 11.6, -4.2); stage.add(banner);
    const bp = plane(14, 4.2, S.bannerTex); bp.position.y = -2.1; banner.add(bp); S.banner = banner;
    // POLICE station (east, facing -x)
    const pol = new THREE.Group(); pol.position.set(52, 0, -6); pol.rotation.y = -Math.PI / 2; T.add(pol);
    pol.add(at(rbox(22, 13, 14, M('#c9d6e8'), 0.2), 0, 6.5, -7)); pol.add(at(rbox(23, 1.2, 15, M('#2f5fb6'), 0.1), 0, 13.4, -7));
    const ps = plane(14, 2.6, textTex(1100, 200, '#2f5fb6', [['POLICE', 150, '#ffffff', 0.55]], { r: 20 })); ps.position.set(0, 10.6, 0.05); pol.add(ps);
    const pc = crownMesh(0.6, gold); pc.position.set(0, 13.9, -0.3); pol.add(pc);
    pol.add(at(rbox(4.5, 7, 0.3, M('#2a3a5a'), 0.05), 0, 3.5, 0.05));
    for (const x of [-7, 7]) pol.add(at(rbox(4, 3.5, 0.3, M('#3a5a8a', { roughness: 0.2 }), 0.05), x, 6.5, 0.06));
    // HOUSES (west), half flying the crown flag
    const HC = [['#f2c6d8', '#7a3a5a'], ['#bfe3ff', '#2f4f8a'], ['#fff1b8', '#a0522d'], ['#c9f2c4', '#2f6a3a'], ['#ffd3a8', '#8a3a2a'], ['#e0d4ff', '#4a3a8a']];
    S.townHouses = [];
    for (let i = 0; i < 6; i++) { const [c, rf] = HC[i]; const h = house(c, rf, '#ffffff', 13, 9, 12, i + 3); const z = -22 + i * 15; h.position.set(-58, 0, z); h.rotation.y = Math.PI / 2; mergeStatic(h); T.add(h); S.townHouses.push(h); if (i % 2 === 0) { const fp = flagPole(6); fp.position.set(-51, 0, z + 5); T.add(fp); } }
    for (let i = 0; i < 5; i++) { const [c, rf] = HC[(i + 2) % 6]; const h = house(c, rf, '#ffffff', 13, 9, 12, i + 13); h.position.set(-40 + i * 20, 0, 56); h.rotation.y = Math.PI; mergeStatic(h); T.add(h); if (i % 2 === 1) { const fp = flagPole(6); fp.position.set(-44 + i * 20, 0, 49); T.add(fp); } }
    // fountain
    { const f = new THREE.Group(); f.position.set(-26, 0, 18); T.add(f); const b = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.4, 1.6, 28), marble2); b.position.y = 0.8; b.castShadow = true; f.add(b); const w = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 0.2, 28), M('#5ab8e8', { roughness: 0.1, metalness: 0.2 })); w.position.y = 1.5; f.add(w); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1, 5, 12), marble); p.position.y = 3; f.add(p); const cr2 = crownMesh(0.7, gold); cr2.position.y = 5.5; f.add(cr2); }
    // NO MAGIC billboard
    { const b = new THREE.Group(); b.position.set(18, 0, 26); b.rotation.y = 0.3; T.add(b); for (const x of [-4, 4]) b.add(at(rbox(0.5, 9, 0.5, M('#5a5f68'), 0.05), x, 4.5, -0.2));
      const tx = canvasTex(800, 560, (g) => { g.fillStyle = '#fff8ea'; g.fillRect(0, 0, 800, 560); g.strokeStyle = '#d62828'; g.lineWidth = 22; g.strokeRect(11, 11, 778, 538);
        g.fillStyle = '#1a1a1a'; g.fillRect(300, 120, 200, 140); g.fillRect(260, 250, 280, 26); g.fillStyle = '#d62828'; g.fillRect(300, 225, 200, 20); g.save(); g.translate(560, 220); g.rotate(-0.6); g.fillStyle = '#1a1a1a'; g.fillRect(-12, -110, 24, 220); g.fillStyle = '#fff'; g.fillRect(-12, -110, 24, 34); g.restore();
        g.strokeStyle = '#d62828'; g.lineWidth = 34; g.beginPath(); g.arc(400, 200, 165, 0, 7); g.stroke(); g.beginPath(); g.moveTo(283, 83); g.lineTo(517, 317); g.stroke();
        g.fillStyle = '#d62828'; g.font = '86px "Luckiest Guy"'; g.textAlign = 'center'; g.fillText('NO MAGIC', 400, 450); g.fillStyle = '#1a1a1a'; g.font = '34px "Luckiest Guy"'; g.fillText('BY ORDER OF MR. CROWN', 400, 510); });
      const p = plane(10, 7, tx); p.position.set(0, 6.2, 0.1); b.add(p); b.add(at(rbox(10.6, 7.6, 0.3, M('#3a3f46'), 0.05), 0, 6.2, -0.1)); S.noMagic = b; }
    for (const [x, z] of [[-40, -10], [-40, 30], [40, 30], [36, -24], [-36, -26], [44, 14]]) { const t = tree(1.1); t.position.set(x, 0, z); mergeStatic(t); T.add(t); }
    for (const [x, z] of [[-24, -4], [24, -4], [-24, 30], [24, 30]]) { const l = lampPost(); l.position.set(x, 0, z); T.add(l); }
    for (const [x, z, r] of [[-14, 30, 0], [8, 32, Math.PI]]) { const b = bench(); b.position.set(x, 0, z); b.rotation.y = r; T.add(b); }
    mergeStatic(st);
    S.townSky = skyDome(); S.townSky.userData.paint('#3d8bff', '#cfeaff'); T.add(S.townSky);
    // money rain (instanced bills) + cards + smoke puffs
    S.bill = billTex();
    const bills = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshStandardMaterial({ map: S.bill, side: THREE.DoubleSide, roughness: 0.8 }), 900); bills.frustumCulled = false; bills.userData.keep = true; T.add(bills); S.bills = bills;
    const smoke = new THREE.Group(); T.add(smoke); S.smoke = smoke;
    const sTex = canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 10, 128, 128, 128); r.addColorStop(0, 'rgba(240,236,255,0.95)'); r.addColorStop(0.6, 'rgba(210,200,240,0.55)'); r.addColorStop(1, 'rgba(200,190,230,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
    for (let i = 0; i < 70; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sTex, transparent: true, depthWrite: false, opacity: 0 })); sp.userData.r = [Math.random(), Math.random(), Math.random(), Math.random()]; smoke.add(sp); }
  }

  // ---------------------------------------------------------- HIDEOUT (old garage, warm bulb)
  {
    const HO = mkSet('hideout');
    const r = room(26, 13, 22, TM(brickTex('#9a4a32'), 5, 3), TM(tileTex('#8a8a86', '#7e7e7a', 6), 5, 4), '#2a2622'); HO.add(r);
    HO.add(at(rbox(18, 10, 0.4, M('#6a7480'), 0.05), 0, 5, -10.8));
    for (let i = 0; i < 8; i++) HO.add(at(rbox(18, 0.15, 0.5, M('#55606c'), 0.02), 0, 1 + i * 1.2, -10.5));
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 0.4, 28), M('#7a4a2a')); tb.position.set(0, 2.6, 0); tb.castShadow = true; tb.receiveShadow = true; HO.add(tb);
    HO.add(at(rbox(0.8, 2.5, 0.8, M('#4a2a1a'), 0.1), 0, 1.25, 0));
    for (const [x, z] of [[-5.2, 0], [5.2, 0], [0, -5.2], [0, 5.2]]) HO.add(at(rbox(2, 1.6, 2, M('#b88a5a'), 0.05), x, 0.8, z));
    // cards, wallet, crystal ball, chains on table
    HO.add(at(rbox(1.0, 0.1, 1.4, M('#6a2bd1'), 0.02), -1.5, 2.85, 1.0, 0, 0.3, 0)); HO.add(at(rbox(1.2, 0.15, 0.8, M('#5a3a22'), 0.04), 1.6, 2.88, 0.8, 0, -0.4, 0));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.7, 24, 16), M('#b9a0ff', { roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.8, emissive: '#5a2bd1', emissiveIntensity: 0.6 })); ball.position.set(0, 3.5, -1.6); HO.add(ball);
    // corkboard plan
    const cork = canvasTex(900, 560, (g) => { g.fillStyle = '#c8955a'; g.fillRect(0, 0, 900, 560); const pin = (x, y, w, h, bg, txt, rot) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = bg; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#1a1a1a'; g.font = '40px "Luckiest Guy"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, 4); g.fillStyle = '#d62828'; g.beginPath(); g.arc(0, -h / 2 + 10, 9, 0, 7); g.fill(); g.restore(); };
      g.strokeStyle = '#d62828'; g.lineWidth = 5; g.beginPath(); g.moveTo(200, 160); g.lineTo(450, 300); g.lineTo(720, 150); g.moveTo(450, 300); g.lineTo(450, 470); g.stroke();
      pin(200, 160, 230, 130, '#fff', 'MR. CROWN', -0.08); pin(720, 150, 230, 130, '#fff', 'THE BANK', 0.06); pin(450, 300, 150, 120, '#ffd23f', '$ ? $', 0.03); pin(450, 470, 280, 90, '#ff8fb8', 'SATURDAY NOON', -0.04); });
    const cp = plane(12, 7.5, cork); cp.position.set(-12.9, 6.5, -2); cp.rotation.y = Math.PI / 2; HO.add(cp);
    for (const [z, txt, col] of [[5, 'THE GREAT ZORBO', '#d62828'], [-8, 'NO CHAINS CAN HOLD ME', '#2f6fd6']]) { const p = plane(4.4, 6, textTex(440, 600, col, [['★', 160, '#ffd23f', 0.32], [txt.split(' ').slice(0, 2).join(' '), 56, '#fff', 0.66], [txt.split(' ').slice(2).join(' '), 56, '#fff', 0.8]], { border: '#ffd23f', bw: 12 })); p.position.set(12.9, 6.5, z); p.rotation.y = -Math.PI / 2; HO.add(p); }
    HO.add(at(rbox(1.2, 0.7, 1.2, mat('#fff1c0', { emissive: '#ffcf70', emissiveIntensity: 2.2 }), 0.3), 0, 9.2, 0)); HO.add(at(rbox(0.1, 3.6, 0.1, M('#222'), 0.02), 0, 11.2, 0));
    const pl = new THREE.PointLight('#ffcf8a', 220, 30, 1.6); pl.position.set(0, 8.6, 0); pl.castShadow = true; pl.shadow.mapSize.set(1024, 1024); HO.add(pl); S.bulb = pl;
    HO.add(at(rbox(8, 3.4, 3, M('#4a6a8a'), 0.3), 7, 1.7, -8)); HO.add(at(rbox(8, 3, 1, M('#4a6a8a'), 0.3), 7, 4, -9.4));
  }

  // ---------------------------------------------------------- VAULT (steel, money)
  {
    const V = mkSet('vault');
    const r = room(34, 15, 34, TM(steelTex(), 6, 3), TM(tileTex('#3a3f48', '#2e333b', 8), 6, 6), '#2a2e36'); V.add(r);
    { const fw = r.children.find((c) => Math.abs(c.position.z - 17) < 0.01); r.remove(fw); const wm = TM(steelTex(), 2, 2);
      for (const [x, y, w, h] of [[-12.25, 7.5, 9.5, 15], [12.25, 7.5, 9.5, 15], [0, 14.25, 15, 1.5], [0, 0.25, 15, 0.5]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wm); p.position.set(x, y, 17); p.rotation.y = Math.PI; V.add(p); }
      const out = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), mat('#fff6dc', { emissive: '#ffe8b0', emissiveIntensity: 1.4 })); out.position.set(0, 10, 30); out.rotation.y = Math.PI; V.add(out);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), M('#d9d2c3')); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0.01, 24); V.add(fl); }
    const money = new THREE.Group(); V.add(money); S.money = money;
    const brick = M('#7ec46a', { roughness: 0.8 }), band = M('#f4f1ea');
    const bg = new THREE.BoxGeometry(1.6, 0.6, 0.8);
    const pos = [];
    for (const sx of [-1, 1]) for (let sh = 0; sh < 4; sh++) { V.add(at(rbox(1.2, 0.3, 26, M('#5d6672', { metalness: 0.6, roughness: 0.4 }), 0.05), sx * 15.6, 1.5 + sh * 3.2, 0)); for (let z = -12; z <= 12; z += 0.85) for (let k = 0; k < 3; k++) pos.push([sx * 15.6, 1.95 + sh * 3.2 + k * 0.62, z, 0]); }
    const rr2 = rng(3); for (let i = 0; i < 260; i++) { const a = rr2() * Math.PI * 2, d = Math.sqrt(rr2()) * 6, h = Math.max(0, 4.5 * (1 - d / 6)) * rr2(); pos.push([Math.cos(a) * d, 0.3 + h, -3 + Math.sin(a) * d * 0.8, rr2() * 3]); }
    const im = new THREE.InstancedMesh(bg, brick, pos.length); const o = new THREE.Object3D();
    pos.forEach(([x, y, z, ry], i) => { o.position.set(x, y, z); o.rotation.set(0, ry || Math.PI / 2 * (Math.abs(x) > 10 ? 1 : 0), 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.castShadow = true; im.receiveShadow = true; money.add(im);
    const im2 = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.62, 0.82), band, pos.length); pos.forEach((_, i) => { im.getMatrixAt(i, o.matrix); im2.setMatrixAt(i, o.matrix); }); money.add(im2);
    // chute from ceiling
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 6, 20, 1, true), M('#c3cad4', { metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide })); ch.position.set(0, 12, -3); V.add(ch);
    // vault door on the front wall (z=+17), hinged at x=-7
    const dp = new THREE.Group(); dp.position.set(-7, 7, 16.6); V.add(dp); S.vaultDoor = dp;
    const door = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 1.6, 40), M('#b8c0cc', { metalness: 0.8, roughness: 0.3 })); door.rotation.x = Math.PI / 2; door.position.x = 7; dp.add(door);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; dp.add(at(rbox(0.5, 4, 0.5, M('#e8c050', { metalness: 0.8, roughness: 0.25 }), 0.1), 7 + Math.sin(a) * 2, Math.cos(a) * 2, -1.1, 0, 0, -a)); }
    dp.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.6, 20), M('#e8c050', { metalness: 0.8, roughness: 0.25 })), 7, 0, -1.1, Math.PI / 2, 0, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.9, 0.6, 12, 40), M('#6a7380', { metalness: 0.7, roughness: 0.4 })); ring.position.set(0, 7, 16.9); V.add(ring);
    const doorLight = new THREE.PointLight('#fff1c8', 0, 40, 1.4); doorLight.position.set(0, 7, 13); V.add(doorLight); S.doorLight = doorLight;
    // desk + ledger (flashback: Theo's dad counting)
    const desk = new THREE.Group(); desk.position.set(-6, 0, 6); V.add(desk); S.desk = desk;
    desk.add(at(rbox(7, 0.4, 3.6, M('#5a3a22'), 0.08), 0, 3.4, 0)); for (const x of [-3.1, 3.1]) desk.add(at(rbox(0.6, 3.2, 3.2, M('#4a2a1a'), 0.06), x, 1.6, 0));
    desk.add(at(rbox(0.3, 2, 0.3, M('#2a6a3a'), 0.05), 2.6, 4.4, -1.1)); desk.add(at(rbox(1.4, 0.6, 1.0, mat('#bfe8a0', { emissive: '#9fd07a', emissiveIntensity: 1.2 }), 0.2), 2.6, 5.4, -0.8, 0.5));
    S.ledgerTex = canvasTex(700, 500, () => {});
    const lp = plane(2.8, 2.0, S.ledgerTex); lp.rotation.x = -Math.PI / 2; lp.position.set(-0.4, 3.62, 0.3); desk.add(lp); S.ledgerPlane = lp;
    const dl = new THREE.PointLight('#d8ffb0', 30, 12, 1.6); dl.position.set(2.2, 5.6, 0); desk.add(dl);
  }

  // ---------------------------------------------------------- DINER (fancy restaurant, night)
  {
    const D = mkSet('diner');
    const r = room(26, 13, 22, TM(damaskTex(), 6, 3), TM(woodTex('#6a3a22'), 4, 4), '#3a1a14'); D.add(r);
    D.add(at(rbox(26, 3.2, 0.3, M('#4a2216'), 0.05), 0, 1.6, -10.8));
    const win = canvasTex(512, 512, (g) => { g.fillStyle = '#0b1440'; g.fillRect(0, 0, 512, 512); const r2 = rng(4); for (let i = 0; i < 60; i++) { g.fillStyle = '#fff'; g.fillRect(r2() * 512, r2() * 260, 2, 2); } for (let i = 0; i < 9; i++) { const x = i * 60, h = 120 + r2() * 180; g.fillStyle = '#1a2450'; g.fillRect(x, 512 - h, 52, h); g.fillStyle = '#ffd98a'; for (let y = 512 - h + 12; y < 500; y += 22) for (let xx = x + 6; xx < x + 46; xx += 14) if (r2() > 0.4) g.fillRect(xx, y, 7, 10); } });
    for (const x of [-7, 7]) { const p = plane(7, 6, win); p.position.set(x, 7, -10.9); D.add(p); D.add(at(rbox(7.6, 0.4, 0.4, M('#e8c050', { metalness: 0.6 }), 0.05), x, 10.1, -10.8)); D.add(at(rbox(7.6, 0.4, 0.4, M('#e8c050', { metalness: 0.6 }), 0.05), x, 3.9, -10.8)); }
    const tb = new THREE.Group(); D.add(tb);
    tb.add(at(rbox(9, 0.3, 4.6, M('#ffffff', { roughness: 0.9 }), 0.08), 0, 3.3, 0)); tb.add(at(rbox(9.2, 1.6, 4.8, M('#f6f4ee', { roughness: 0.9 }), 0.08), 0, 2.5, 0));
    for (const x of [-3.5, 3.5]) tb.add(at(rbox(0.5, 2.4, 0.5, M('#4a2a1a'), 0.05), x, 1.2, 0));
    for (const x of [-1.2, 1.2]) { tb.add(at(rbox(0.25, 1.4, 0.25, M('#ffcf33', { metalness: 0.8 }), 0.05), x, 4.15, -1.2)); tb.add(at(rbox(0.3, 0.5, 0.3, mat('#fff6d0', { emissive: '#ffd070', emissiveIntensity: 2 }), 0.12), x, 5.1, -1.2)); }
    tb.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 24), M('#ffffff', { roughness: 0.3 })), 0, 3.5, 1.2)); tb.add(at(rbox(1.2, 0.35, 0.8, M('#7a3a22'), 0.2), 0, 3.7, 1.2));
    const c1 = chair('#5a1a24'); c1.position.set(0, 0, 3.6); c1.rotation.y = Math.PI; D.add(c1);
    const ch = new THREE.Group(); ch.position.set(0, 11, 0); D.add(ch); ch.add(at(rbox(3, 0.6, 3, M('#ffcf33', { metalness: 0.8, roughness: 0.25 }), 0.2), 0, 0, 0)); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; ch.add(at(rbox(0.35, 0.6, 0.35, mat('#fff6d0', { emissive: '#ffd070', emissiveIntensity: 2.4 }), 0.12), Math.cos(a) * 2, -0.6, Math.sin(a) * 2)); }
    const pl = new THREE.PointLight('#ffcf8a', 160, 30, 1.6); pl.position.set(0, 9.5, 0); pl.castShadow = true; D.add(pl);
  }

  // ---------------------------------------------------------- STREET (night, porch lights)
  {
    const ST = mkSet('street'); const st = new THREE.Group(); ST.add(st);
    const gnd = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), M('#3f7a3c', { roughness: 0.95 })); gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; st.add(gnd);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(700, 12), M('#33373f', { roughness: 0.7 })); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; st.add(road);
    for (let x = -300; x < 300; x += 8) st.add(at(rbox(4, 0.05, 0.4, M('#e8c040'), 0.02, false), x, 0.05, 0));
    for (const z of [-7.5, 7.5]) st.add(at(rbox(700, 0.3, 3, M('#9a9ea6', { roughness: 0.85 }), 0.05, false), 0, 0.15, z));
    const HC = [['#f2c6d8', '#7a3a5a'], ['#bfe3ff', '#2f4f8a'], ['#fff1b8', '#a0522d'], ['#c9f2c4', '#2f6a3a'], ['#ffd3a8', '#8a3a2a'], ['#e0d4ff', '#4a3a8a'], ['#ffffff', '#3a3f4a']];
    S.porch = []; let hi = 0;
    for (const side of [-1, 1]) for (const x of [-88, -66, -44, -22, 0, 22, 44, 66, 88]) {
      const [c, rf] = HC[hi % HC.length]; const hz = side < 0 ? -24 : 24;
      const h = house(c, rf, '#ffffff', 14, 9, 12, hi + 1); h.position.set(x, 0, hz); h.rotation.y = side < 0 ? 0 : Math.PI;
      const bm = mat('#fff3c8', { emissive: '#ffcf70', emissiveIntensity: 0 }); const b = at(rbox(0.6, 0.6, 0.6, bm, 0.2), -2.0, 4.8, 6.4); b.userData.keep = true; h.add(b);
      // narrator's house: swinging front door
      let door = null; if (side < 0 && x === 0) { door = new THREE.Group(); door.position.set(-1.3, 0, 6.18); door.userData.keep = true; door.add(at(rbox(2.6, 4.4, 0.3, M('#3a6ab0'), 0.1), 1.3, 2.2, 0)); door.add(at(rbox(0.3, 0.3, 0.2, M('#f1c40f'), 0.1), 2.15, 2.2, 0.2)); h.add(door); h.add(at(rbox(2.4, 4.2, 0.1, mat('#ffcf8a', { emissive: '#ffb050', emissiveIntensity: 1.2 }), 0.02), 0, 2.2, 6.05)); }
      mergeStatic(h);
      ST.add(h);
      let pl = null; if (Math.abs(x) <= 44) { pl = new THREE.PointLight('#ffd890', 0, 18, 1.6); pl.position.set(x + (side < 0 ? -2 : 2), 4.6, hz + side * -8.2); ST.add(pl); }
      S.porch.push({ x, side, bm, pl, door, h }); hi++;
    }
    S.myDoor = S.porch.find((p) => p.door).door;
    for (const x of [-77, -33, 11, 55]) for (const side of [-1, 1]) { const lp = lampPost(); lp.position.set(x, 0, side * 9.2); lp.rotation.y = side < 0 ? 0 : Math.PI; st.add(lp); }
    S.streetLamps = []; for (const x of [-33, 11]) { const p = new THREE.PointLight('#ffe2a0', 40, 24, 1.6); p.position.set(x, 8.4, -7.3); ST.add(p); S.streetLamps.push(p); }
    for (const x of [-99, -55, -11, 33, 77]) { const t = tree(1); t.position.set(x, 0, -32); mergeStatic(t); ST.add(t); const t2 = tree(0.9); t2.position.set(x + 4, 0, 33); mergeStatic(t2); ST.add(t2); }
    mergeStatic(st);
    const sky = skyDome(); sky.userData.paint('#0b1440', '#3a4f9a'); ST.add(sky); ST.add(starField());
    const moon = halo(120, glowTex('rgba(255,255,240,1)', 'rgba(200,210,255,0.35)')); moon.position.set(-300, 380, -900); ST.add(moon);
  }
  return S;
}

export function drawLedger(tex, k = 1) {
  redraw(tex, (g, w, h) => {
    g.fillStyle = '#f3ead2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(80,120,200,0.35)'; g.lineWidth = 2; for (let y = 70; y < h; y += 44) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(200,60,60,0.5)'; g.beginPath(); g.moveTo(80, 0); g.lineTo(80, h); g.stroke();
    g.fillStyle = '#1a2450'; g.font = '40px "Patrick Hand"'; g.textBaseline = 'middle';
    g.fillText('MAGIC SAFETY FEES', 100, 46);
    const rows = [['Jan', '$583,000'], ['Feb', '$583,000'], ['Mar', '$584,000'], ['...', '...'], ['Dec', '$583,000']];
    rows.forEach(([a, b], i) => { g.fillText(a, 100, 115 + i * 44); g.textAlign = 'right'; g.fillText(b, w - 40, 115 + i * 44); g.textAlign = 'left'; });
    g.fillStyle = '#b81c34'; g.font = '52px "Patrick Hand"'; g.fillText('TOTAL', 100, 380); g.textAlign = 'right'; g.fillText('$7,000,000', w - 40, 380); g.textAlign = 'left';
    if (k > 0) { g.strokeStyle = '#d62828'; g.lineWidth = 7; g.beginPath(); g.ellipse(w - 180, 382, 170, 46, -0.03, 0, Math.PI * 2 * Math.min(1, k)); g.stroke(); }
  });
}
export function drawPhone(tex, viewers, t = 0) {
  redraw(tex, (g, w, h) => {
    g.fillStyle = '#111'; rr(g, 0, 0, w, h, 40); g.fill(); g.fillStyle = '#1e2a3a'; rr(g, 14, 14, w - 28, h - 28, 30); g.fill();
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a2a6a'); gr.addColorStop(1, '#0b1440'); g.fillStyle = gr; rr(g, 14, 14, w - 28, h - 28, 30); g.fill();
    g.fillStyle = '#e8423f'; rr(g, 36, 50, 150, 60, 12); g.fill(); g.fillStyle = '#fff'; g.font = '44px "Luckiest Guy"'; g.textBaseline = 'middle'; g.fillText('LIVE', 56, 84);
    g.fillStyle = 'rgba(0,0,0,0.45)'; rr(g, 200, 50, w - 236, 60, 12); g.fill(); g.fillStyle = '#fff'; g.font = '38px "Luckiest Guy"'; g.fillText('👁 ' + viewers.toLocaleString('en-US'), 214, 84);
    const msgs = ['WE HEARD EVERYTHING', 'HE STOLE 7 MILLION??', 'ARREST HIM', 'THOSE KIDS ARE HEROES', 'magic is real 😳'];
    g.font = '30px "Luckiest Guy"'; msgs.forEach((m, i) => { const y = h - 90 - i * 64 - ((t * 60) % 64); if (y < 140) return; g.fillStyle = 'rgba(0,0,0,0.4)'; rr(g, 36, y - 26, g.measureText(m).width + 30, 52, 14); g.fill(); g.fillStyle = ['#ffd23f', '#ff8fb8', '#9fd8ff', '#7dff9d', '#fff'][i]; g.fillText(m, 50, y); });
    for (let i = 0; i < 6; i++) { const y = h - 140 - ((t * 300 + i * 90) % 500); g.fillStyle = '#ff4f7a'; g.font = '46px serif'; g.fillText('♥', w - 90 + Math.sin(t * 5 + i) * 14, y); }
  });
}
