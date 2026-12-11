import { THREE, rbox, mat, at, canvasTex, redraw, plane, rr, rng, Char } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const OFF = { home: [0, 0, 0], bella: [600, 0, 0], agency: [0, 0, 600] };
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
  kai: { skin: '#e0ac7e', shirt: '#22b5a5', pants: '#2d3550', shoes: '#f2f2f2', hair: 'messy', hairColor: '#3a2414', hood: true, decal: 'hoodie', face: { browColor: '#3a2414' } },
  mom: { skin: '#e0ac7e', shirt: '#5ab0ff', pants: '#3d405b', shoes: '#ffffff', hair: 'ponytail', hairColor: '#5a3a1a', decal: 'apron', face: { lashes: true, browColor: '#5a3a1a' } },
  bella: { skin: '#f6d8bc', shirt: '#ff5ab0', pants: '#ff5ab0', shoes: '#ffd23f', hair: 'ponytail', hairColor: '#ffd86a', decal: 'dress', goldChain: true, face: { lashes: true, browColor: '#c89a3a' } },
  director: { skin: '#f3c9a0', shirt: '#4a4f5c', sleeve: '#4a4f5c', pants: '#2e323c', shoes: '#111111', hair: 'bun', hairColor: '#151515', glasses: '#111111', decal: 'suit', decalColor: '#ff5ab0', face: { lashes: true, browColor: '#151515' } },
  bro: { skin: '#e0ac7e', shirt: '#e8423f', pants: '#2d3550', shoes: '#ffd23f', hair: 'curly', hairColor: '#3a2414', decal: 'tee', decalColor: '#ffffff', face: { freckles: true, browColor: '#3a2414' } },
  gramps: { skin: '#e0ac7e', shirt: '#6a8a4a', pants: '#5a4a3a', shoes: '#3a2a1a', hair: 'capback', hatColor: '#2f6fd6', hairColor: '#d8d8de', beard: '#d8d8de', glasses: '#3a3a3a', decal: 'vest', face: { browColor: '#d8d8de', thickBrows: true } },
};
const SK = ['#f3c9a0', '#e0ac7e', '#a8714c', '#7a4a2e', '#f6d8bc', '#c68a5e'];
const SH = ['#e8423f', '#2f6fd6', '#3dbf6a', '#ffb347', '#9b6bd1', '#ff7ab8', '#22b5a5', '#ffd23f', '#5a6a7a'];
const HAIR = ['messy', 'swoop', 'ponytail', 'bun', 'curly', 'bowl', 'buzz', 'beanie', 'pigtails'];
export function momCfg(i) { const c = npcCfg(i + 40); const r = rng(i * 13 + 5); c.hair = ['ponytail', 'bun', 'curly', 'pigtails', 'swoop'][Math.floor(r() * 5)]; c.face = { lashes: true }; c.decal = r() > 0.5 ? 'sweater' : 'tee'; c.decalColor = '#ffffff'; return c; }
export function npcCfg(i) { const r = rng(i * 7 + 3); const p = (a) => a[Math.floor(r() * a.length)]; return { skin: p(SK), shirt: p(SH), pants: p(['#2d3550', '#3d405b', '#5a4a3a', '#2a2a2a', '#3b6fd8']), shoes: p(['#ffffff', '#222', '#8a5a34', '#e8423f']), hair: p(HAIR), hairColor: p(['#2a1a10', '#5a3a1a', '#e8b04a', '#111111', '#8a4a22']), hatColor: p(['#e8423f', '#2f6fd6', '#222']), face: { lashes: r() > 0.5 } }; }
export const mk = (cfg, s = 1) => { const c = new Char(cfg); c.root.scale.setScalar(s); return c; };

// ---------------------------------------------------------------- textures
const stripeTex = (a, b) => canvasTex(256, 256, (g) => { g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.fillStyle = b; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 26, 256); g.fillStyle = 'rgba(255,255,255,0.25)'; for (let x = 0; x < 256; x += 64) for (let y = 16; y < 256; y += 48) { g.beginPath(); g.arc(x + 45, y, 5, 0, 7); g.fill(); } });
export function clockTex(txt = '7:00') { return canvasTex(256, 256, (g) => drawClockFace(g, txt)); }
export function drawClockFace(g, txt) { g.clearRect(0, 0, 256, 256); g.fillStyle = '#fff8e6'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.lineWidth = 14; g.strokeStyle = '#c0392b'; g.stroke(); g.fillStyle = '#333'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillRect(128 + Math.sin(a) * 95 - 4, 128 - Math.cos(a) * 95 - 8, 8, 16); } const [h, m] = txt.split(':').map(Number); const ha = ((h % 12) + m / 60) / 12 * Math.PI * 2, ma = m / 60 * Math.PI * 2; g.lineCap = 'round'; g.strokeStyle = '#222'; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(ha) * 55, 128 - Math.cos(ha) * 55); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(ma) * 85, 128 - Math.cos(ma) * 85); g.stroke(); g.fillStyle = '#c0392b'; g.beginPath(); g.arc(128, 128, 10, 0, 7); g.fill(); }
export function doorLeaf(color, dir = 1, w = 3.2, h = 6) {
  const pv = new THREE.Group(); const leaf = new THREE.Group(); leaf.position.x = w / 2; pv.add(leaf);
  leaf.add(at(rbox(w, h, 0.25, M(color, { roughness: 0.55 }), 0.06), 0, h / 2, 0));
  for (const [y, hh] of [[h * 0.72, h * 0.34], [h * 0.28, h * 0.34]]) { leaf.add(at(rbox(w * 0.7, hh, 0.08, M(color, { roughness: 0.7 }), 0.05), 0, y, 0.15)); leaf.add(at(rbox(w * 0.7, hh, 0.08, M(color, { roughness: 0.7 }), 0.05), 0, y, -0.15)); }
  const kn = M('#ffcf33', { metalness: 0.85, roughness: 0.25 }); for (const z of [0.25, -0.25]) leaf.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), kn), w / 2 - 0.4, h * 0.48, z));
  pv.userData.open = (k) => { pv.rotation.y = dir * 1.75 * k; };
  return pv;
}



// ---------------------------------------------------------------- canvas drawings
export function drawKid(g, x, y, s, o = {}) { // x,y = feet center, s = head size px
  const skin = o.skin || '#e0ac7e', shirt = o.shirt || '#22b5a5', pants = o.pants || '#2d3550', hair = o.hair || '#3a2414';
  const step = o.step || 0;
  g.fillStyle = pants; g.fillRect(x - 0.75 * s, y - 1.3 * s + Math.max(0, step) * 0.2 * s, 0.72 * s, 1.3 * s); g.fillRect(x + 0.03 * s, y - 1.3 * s + Math.max(0, -step) * 0.2 * s, 0.72 * s, 1.3 * s);
  g.fillStyle = shirt; g.fillRect(x - 0.8 * s, y - 2.7 * s, 1.6 * s, 1.42 * s);
  const ar = o.arms || 0; g.save(); g.translate(x - 0.8 * s, y - 2.7 * s); g.rotate(ar); g.fillStyle = shirt; g.fillRect(-0.7 * s, 0, 0.68 * s, 1.35 * s); g.fillStyle = skin; g.fillRect(-0.7 * s, 1.0 * s, 0.68 * s, 0.35 * s); g.restore();
  g.save(); g.translate(x + 0.8 * s, y - 2.7 * s); g.rotate(-ar); g.fillStyle = shirt; g.fillRect(0.02 * s, 0, 0.68 * s, 1.35 * s); g.fillStyle = skin; g.fillRect(0.02 * s, 1.0 * s, 0.68 * s, 0.35 * s); g.restore();
  g.fillStyle = skin; rr(g, x - 0.55 * s, y - 3.75 * s, 1.1 * s, 1.05 * s, 0.18 * s); g.fill();
  g.fillStyle = hair; rr(g, x - 0.6 * s, y - 3.85 * s, 1.2 * s, 0.36 * s, 0.12 * s); g.fill();
  if (o.pony) { g.fillRect(x + 0.45 * s, y - 3.6 * s, 0.3 * s, 0.7 * s); }
  g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x - 0.22 * s, y - 3.25 * s, 0.07 * s, 0, 7); g.arc(x + 0.22 * s, y - 3.25 * s, 0.07 * s, 0, 7); g.fill();
  g.strokeStyle = '#1a1a1a'; g.lineWidth = Math.max(1.5, 0.06 * s); g.beginPath(); g.arc(x, y - 3.08 * s, 0.22 * s, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
}
function scene2D(g, w, h, kind, t = 0) {
  if (kind === 'baby') { g.fillStyle = '#bfe0ff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9d2b0'; g.fillRect(0, h * 0.72, w, h); drawKid(g, w * 0.36, h * 0.86, h * 0.11, { shirt: '#5ab0ff', pony: true }); const st = Math.sin(t * 6); drawKid(g, w * 0.6 + Math.sin(t * 1.5) * w * 0.03, h * 0.86, h * 0.06, { shirt: '#ffd23f', step: st, arms: -0.9 }); }
  else if (kind === 'bike') { g.fillStyle = '#9fd8ff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5cc06a'; g.fillRect(0, h * 0.7, w, h); g.fillStyle = '#9a9a9a'; g.fillRect(0, h * 0.78, w, h * 0.08); const bx = w * (0.3 + 0.1 * Math.sin(t)); g.strokeStyle = '#222'; g.lineWidth = h * 0.02; for (const dx of [-0.09, 0.09]) { g.beginPath(); g.arc(bx + dx * w, h * 0.78, h * 0.07, 0, 7); g.stroke(); } g.strokeStyle = '#e8423f'; g.beginPath(); g.moveTo(bx - 0.09 * w, h * 0.78); g.lineTo(bx, h * 0.68); g.lineTo(bx + 0.09 * w, h * 0.78); g.stroke(); drawKid(g, bx, h * 0.72, h * 0.075, { arms: -0.6 }); drawKid(g, w * 0.78, h * 0.86, h * 0.09, { shirt: '#5ab0ff', pony: true, arms: -2.4 }); }
  else if (kind === 'bday') { g.fillStyle = '#ffe3a8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = ['#ff5ab0', '#5ab0ff', '#ffd23f'][i % 3]; g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8 + w / 16, h * 0.1); g.lineTo(i * w / 8 + w / 8, 0); g.fill(); } g.fillStyle = '#a0603a'; g.fillRect(w * 0.1, h * 0.72, w * 0.8, h * 0.3); g.fillStyle = '#fff'; g.fillRect(w * 0.36, h * 0.6, w * 0.28, h * 0.13); g.fillStyle = '#ff5ab0'; g.fillRect(w * 0.36, h * 0.6, w * 0.28, h * 0.03); for (let i = 0; i < 5; i++) { g.fillStyle = '#5ab0ff'; g.fillRect(w * (0.39 + i * 0.05), h * 0.53, w * 0.012, h * 0.07); g.fillStyle = Math.sin(t * 20 + i) > -0.5 ? '#ffcf33' : '#ff8a2a'; g.beginPath(); g.ellipse(w * (0.396 + i * 0.05), h * 0.515, w * 0.01, h * 0.02, 0, 0, 7); g.fill(); } drawKid(g, w * 0.22, h * 0.8, h * 0.09, { arms: -2.5 }); drawKid(g, w * 0.8, h * 0.8, h * 0.1, { shirt: '#5ab0ff', pony: true }); }
  else if (kind === 'school') { g.fillStyle = '#ffd8a8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0392b'; g.fillRect(w * 0.1, h * 0.2, w * 0.8, h * 0.45); g.fillStyle = '#fff'; g.font = `${h * 0.1}px "Luckiest Guy"`; g.textAlign = 'center'; g.fillText('1ST DAY!', w / 2, h * 0.47); drawKid(g, w * 0.5, h * 0.95, h * 0.08, { arms: 0.3 }); }
  else if (kind === 'hug') { g.fillStyle = '#ffc8e0'; g.fillRect(0, 0, w, h); drawKid(g, w * 0.4, h * 0.92, h * 0.12, { shirt: '#5ab0ff', pony: true, arms: -0.6 }); drawKid(g, w * 0.62, h * 0.92, h * 0.08, { arms: 0.6 }); g.fillStyle = '#ff3b6b'; g.font = `${h * 0.12}px sans-serif`; g.textAlign = 'center'; g.fillText('♥', w * 0.5, h * 0.25); }
  else if (kind === 'beach') { g.fillStyle = '#8fd4ff'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f9fd6'; g.fillRect(0, h * 0.55, w, h * 0.15); g.fillStyle = '#ffe0a0'; g.fillRect(0, h * 0.7, w, h); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(w * 0.8, h * 0.18, h * 0.08, 0, 7); g.fill(); drawKid(g, w * 0.4, h * 0.92, h * 0.09, { arms: -2.6 }); drawKid(g, w * 0.62, h * 0.92, h * 0.07, { shirt: '#e8423f' }); }
}
const PHOTOS = [['baby', 'Kai, 1'], ['bike', 'first bike!'], ['bday', 'Kai turns 5'], ['school', '1st day'], ['beach', 'beach day'], ['hug', 'me + mom']];
export function photoTex(i) { return canvasTex(300, 380, (g, w, h) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(18, 18, w - 36, h - 90); g.clip(); g.translate(18, 18); scene2D(g, w - 36, h - 90, PHOTOS[i][0], 0.6); g.restore(); g.fillStyle = '#3a3a5a'; g.font = '40px "Patrick Hand"'; g.textAlign = 'center'; g.fillText(PHOTOS[i][1], w / 2, h - 30); }); }
export function drawTV(g, w, h, mode, t) {
  g.fillStyle = '#111'; g.fillRect(0, 0, w, h);
  if (mode === 'off') return;
  if (mode === 'game') { const r = rng(4); for (let i = 0; i < 30; i++) { g.fillStyle = ['#ff5ab0', '#5ab0ff', '#ffd23f', '#7dff7a'][i % 4]; g.fillRect((r() * w + t * 140 * (1 + i % 3)) % w, r() * h, 24, 24); } g.fillStyle = '#fff'; g.font = `${h * 0.14}px "Luckiest Guy"`; g.textAlign = 'center'; g.fillText('LEVEL 99', w / 2, h * 0.2); drawKid(g, w * 0.5, h * 0.9, h * 0.1, { arms: Math.sin(t * 8) - 1 }); return; }
  if (mode === 'ad') { g.fillStyle = '#ffd1e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff3b8a'; g.font = `${h * 0.13}px "Luckiest Guy"`; g.textAlign = 'center'; g.fillText('A BETTER MOM', w / 2, h * 0.2); g.fillText('IS ONE CALL AWAY', w / 2, h * 0.34); drawKid(g, w * 0.42, h * 0.96, h * 0.1, { shirt: '#ff5ab0', pony: true, arms: -0.5 }); drawKid(g, w * 0.6, h * 0.96, h * 0.07, { arms: Math.sin(t * 5) * 0.4 - 2.4 }); return; }
  if (mode === 'kids') { const sh = ['#e8423f', '#2f6fd6', '#3dbf6a', '#ffb347', '#9b6bd1', '#22b5a5', '#ff7ab8', '#ffd23f']; const bg = ['#ffe3a8', '#bfe0ff', '#c8f0b0', '#ffc8e0']; for (let i = 0; i < 8; i++) { const cx = (i % 4) * w / 4, cy = Math.floor(i / 4) * h / 2; g.fillStyle = bg[i % 4]; g.fillRect(cx + 3, cy + 3, w / 4 - 6, h / 2 - 6); drawKid(g, cx + w / 8, cy + h / 2 - 8, h * 0.075, { shirt: sh[i], skin: SK[i % 6], arms: Math.sin(t * 4 + i) * 0.5 - (i % 2 ? 2.4 : 0.3) }); } }
  else scene2D(g, w, h, mode, t);
  g.fillStyle = 'rgba(255,255,255,0.06)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  g.font = `${h * 0.08}px "Silkscreen"`; g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText('▶ PLAY', w * 0.04, h * 0.1); g.textAlign = 'right'; g.fillText(mode === 'kids' ? 'CH 3' : 'JUN 14', w * 0.96, h * 0.94);
}
export function receiptTex() { return canvasTex(300, 520, (g, w, h) => {
  g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e4d8'; for (let x = 0; x < w; x += 20) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 10, h - 12); g.lineTo(x + 20, h); g.fill(); }
  g.textAlign = 'center'; g.fillStyle = '#ff3b8a'; g.font = '34px "Luckiest Guy"'; g.fillText('SECOND MOM', w / 2, 56); g.fillText('PROGRAM', w / 2, 94);
  g.fillStyle = '#333'; g.font = '30px "Patrick Hand"'; g.textAlign = 'left';
  [['Client:', 'Kai'], ['Mom:', 'Miss Bella'], ['Shoes', '1'], ['Phone', '1'], ['Bike', '1']].forEach(([a, b], i) => { g.fillText(a, 24, 160 + i * 40); g.textAlign = 'right'; g.fillText(b, w - 24, 160 + i * 40); g.textAlign = 'left'; });
  g.strokeStyle = '#999'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(20, 370); g.lineTo(w - 20, 370); g.stroke(); g.setLineDash([]);
  g.fillText('PAYMENT:', 24, 410);
  g.save(); g.translate(w / 2, 462); g.rotate(-0.08); g.strokeStyle = '#e8232f'; g.lineWidth = 5; g.strokeRect(-128, -30, 256, 60); g.fillStyle = '#e8232f'; g.font = '30px "Luckiest Guy"'; g.textAlign = 'center'; g.fillText('1 MEMORY / DAY', 0, 12); g.restore();
}); }
export function calTex() { return canvasTex(256, 300, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8423f'; g.fillRect(0, 0, w, 56); g.fillStyle = '#fff'; g.font = '40px "Luckiest Guy"'; g.textAlign = 'center'; g.fillText('JUNE', w / 2, 44);
  g.strokeStyle = '#ccc'; g.lineWidth = 2; for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) g.strokeRect(4 + c * 35.4, 62 + r * 47, 35.4, 47);
  g.font = '15px "Patrick Hand"'; g.fillStyle = '#2f6fd6'; for (const [r, c] of [[0, 1], [0, 3], [1, 0], [1, 2], [1, 5], [2, 1], [2, 4], [3, 0], [3, 3], [4, 2]]) g.fillText('SHIFT', 4 + c * 35.4 + 17.7, 62 + r * 47 + 30);
  g.strokeStyle = '#ff3b8a'; g.lineWidth = 4; g.beginPath(); g.arc(4 + 5 * 35.4 + 17.7, 62 + 2 * 47 + 23, 21, 0, 7); g.stroke(); g.fillStyle = '#ff3b8a'; g.font = '15px "Luckiest Guy"'; g.fillText('KAI 12!', 4 + 5 * 35.4 + 17.7, 62 + 2 * 47 + 29);
}); }

// ---------------------------------------------------------------- props
export function cakeTall() {
  const g = new THREE.Group(); const cols = ['#ffffff', '#ffb3d6', '#ffffff', '#ffb3d6'];
  let y = 0; [[1.9, 1.7], [1.55, 1.5], [1.2, 1.4], [0.85, 1.2]].forEach(([r, h], i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), M(cols[i])); m.position.y = y + h / 2; m.castShadow = true; g.add(m); const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 8, 28), M('#ff5ab0')); rim.rotation.x = Math.PI / 2; rim.position.y = y + h; g.add(rim); y += h; });
  const tp = textTex(256, 160, null, [['12', 150, '#ffd23f', 0.55]]); const p = plane(1.4, 0.9, tp, { emissive: '#ffd23f', emissiveIntensity: 0.3 }); p.position.y = y + 0.6; g.add(p); p.userData.keep = true;
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), M(['#ff3b8a', '#5ab0ff', '#ffd23f'][i % 3])), Math.cos(a) * 1.75, 1.75, Math.sin(a) * 1.75)); }
  g.userData.h = y; return g;
}
export function cupcake() {
  const g = new THREE.Group();
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.36, 12), M('#5ab0ff')), 0, 0.18, 0));
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 8), M('#ffe9f2')), 0, 0.42, 0));
  g.add(at(rbox(0.05, 0.32, 0.05, M('#ff5ab0'), 0.01), 0, 0.78, 0));
  const fl = at(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat('#ffcf33', { emissive: '#ffaa00', emissiveIntensity: 3 })), 0, 1.0, 0); fl.scale.y = 1.6; g.add(fl); g.userData.flame = fl;
  return g;
}
export function giftBox(c = '#ff5ab0', s = 1, rib = '#ffd23f') { const g = new THREE.Group(); g.add(at(rbox(1.4 * s, 1.2 * s, 1.4 * s, M(c), 0.06 * s), 0, 0.6 * s, 0)); g.add(at(rbox(1.44 * s, 1.24 * s, 0.24 * s, M(rib), 0.03), 0, 0.6 * s, 0)); g.add(at(rbox(0.24 * s, 1.24 * s, 1.44 * s, M(rib), 0.03), 0, 0.6 * s, 0)); g.add(at(rbox(0.6 * s, 0.3 * s, 0.2 * s, M(rib), 0.08 * s), 0, 1.3 * s, 0, 0, 0, 0.5)); return g; }
export function sneaker() { const g = new THREE.Group(); g.add(at(rbox(0.7, 0.3, 1.5, M('#ffffff'), 0.1), 0, 0.15, 0)); g.add(at(rbox(0.66, 0.5, 1.0, M('#ff3b8a'), 0.15), 0, 0.5, -0.2)); g.add(at(rbox(0.68, 0.12, 0.5, M('#ffd23f'), 0.04), 0, 0.5, 0.35)); return g; }
export function phoneM() { const g = new THREE.Group(); g.add(rbox(0.7, 1.3, 0.1, M('#1a1a1a'), 0.08)); g.add(at(rbox(0.6, 1.15, 0.02, mat('#5ab0ff', { emissive: '#5ab0ff', emissiveIntensity: 1.2 }), 0.04), 0, 0, 0.055)); return g; }
export function bike() { const g = new THREE.Group(); const rm = M('#e8423f', { metalness: 0.3, roughness: 0.4 }); for (const z of [-1.4, 1.4]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.12, 8, 24), M('#1a1a1a')); w.rotation.y = Math.PI / 2; w.position.set(0, 0.95, z); g.add(w); }
  g.add(at(rbox(0.16, 0.16, 2.6, rm, 0.05), 0, 1.6, 0)); g.add(at(rbox(0.16, 1.4, 0.16, rm, 0.05), 0, 1.3, -0.6, -0.4, 0, 0)); g.add(at(rbox(0.16, 1.2, 0.16, rm, 0.05), 0, 1.4, 1.2, 0.3, 0, 0)); g.add(at(rbox(0.5, 0.15, 0.9, M('#1a1a1a'), 0.06), 0, 2.1, -0.75)); g.add(at(rbox(1.6, 0.12, 0.12, M('#cfcfcf'), 0.05), 0, 2.2, 1.35)); return g; }
export function purse() { const g = new THREE.Group(); g.add(at(rbox(1.6, 1.1, 0.6, M('#8a4a6a'), 0.15), 0, 0.55, 0)); const h = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 16, Math.PI), M('#5a2a4a')); h.position.y = 1.1; g.add(h); g.add(at(rbox(0.3, 0.2, 0.1, M('#ffd23f', { metalness: 0.8 }), 0.04), 0, 0.8, 0.32)); return g; }
export function tape(c = '#ffffff') { const g = new THREE.Group(); g.add(rbox(1.5, 0.22, 0.85, M('#1a1a1a'), 0.03)); g.add(at(rbox(1.0, 0.02, 0.5, M(c), 0.01), 0, 0.12, 0)); return g; }
export function remote() { const g = new THREE.Group(); g.add(rbox(0.25, 0.9, 0.12, M('#2a2a2a'), 0.05)); g.add(at(rbox(0.1, 0.1, 0.04, mat('#e8232f', { emissive: '#e8232f', emissiveIntensity: 1 }), 0.03), 0, 0.3, 0.07)); return g; }
export function carKeys() { const g = new THREE.Group(); const r = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 6, 14), M('#cfcfcf', { metalness: 0.8, roughness: 0.3 })); g.add(r); g.add(at(rbox(0.12, 0.5, 0.04, M('#d8b040', { metalness: 0.8, roughness: 0.3 }), 0.02), 0.05, -0.38, 0)); g.add(at(rbox(0.3, 0.42, 0.1, M('#1a1a1a'), 0.06), -0.2, -0.36, 0)); return g; }
export function memJar(c = '#ffd23f') { const g = new THREE.Group(); const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.0, 14), new THREE.MeshStandardMaterial({ color: '#dff4ff', transparent: true, opacity: 0.3, roughness: 0.1 })); gl.position.y = 0.5; g.add(gl); g.add(at(rbox(0.95, 0.18, 0.95, M('#ff5ab0'), 0.05), 0, 1.05, 0)); const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), mat(c, { emissive: c, emissiveIntensity: 1.6 })); orb.position.y = 0.45; g.add(orb); g.userData.orb = orb; g.userData.keep = true; return g; }
export function couch(c = '#6a7fa8', w = 10) { const g = new THREE.Group(); const cm = M(c, { roughness: 0.9 }); g.add(at(rbox(w, 1.4, 3.4, cm, 0.3), 0, 1.4, 0)); g.add(at(rbox(w, 3.2, 1.2, cm, 0.4), 0, 2.4, -1.6)); for (const x of [-w / 2 - 0.2, w / 2 + 0.2]) g.add(at(rbox(1.0, 2.4, 3.6, cm, 0.4), x, 1.8, 0)); for (const x of [-w / 4, w / 4]) g.add(at(rbox(w / 2 - 0.4, 0.6, 3.0, M(new THREE.Color(c).multiplyScalar(1.12).getStyle(), { roughness: 0.9 }), 0.3), x, 2.3, 0.2)); return g; }
export function truck() {
  const g = new THREE.Group(); const red = M('#c0392b', { roughness: 0.35, metalness: 0.2 }), dk = M('#2a2a2a'), ch = M('#d8d8d8', { metalness: 0.8, roughness: 0.25 });
  g.add(at(rbox(5, 1.6, 11, red, 0.3), 0, 2.0, 0));
  g.add(at(rbox(4.8, 1.3, 3.4, red, 0.4), 0, 3.4, 3.6)); // hood (front at +z)
  g.add(at(rbox(4.8, 0.5, 3.6, red, 0.2), 0, 5.75, 0.3)); // cab roof
  for (const x of [-2.3, 2.3]) g.add(at(rbox(0.2, 2.6, 0.4, red, 0.05), x, 4.4, 2.0)), g.add(at(rbox(0.2, 2.6, 0.4, red, 0.05), x, 4.4, -1.4));
  g.add(at(rbox(4.8, 2.6, 0.3, red, 0.05), 0, 4.2, -1.5)); // cab back
  for (const x of [-2.35, 2.35]) g.add(at(rbox(0.2, 1.3, 5, red, 0.1), x, 3.4, -3.3)); g.add(at(rbox(4.8, 1.3, 0.2, red, 0.1), 0, 3.4, -5.6));
  g.add(at(rbox(5.2, 0.7, 0.5, ch, 0.2), 0, 1.6, 5.55)); g.add(at(rbox(5.2, 0.7, 0.5, ch, 0.2), 0, 1.6, -5.55)); g.add(at(rbox(3.4, 1.0, 0.2, ch, 0.1), 0, 3.1, 5.35));
  for (const x of [-1.8, 1.8]) { const hl = at(rbox(0.9, 0.6, 0.2, mat('#fffbe0', { emissive: '#fff1b0', emissiveIntensity: 2 }), 0.1), x, 3.2, 5.36); g.add(hl); }
  const glass = new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.25, roughness: 0.05 }); const ws = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.4), glass); ws.position.set(0, 4.4, 2.15); ws.rotation.x = -0.25; ws.userData.keep = true; g.add(ws);
  g.add(at(rbox(4.4, 1.0, 1.4, M('#5a3a2a'), 0.2), 0, 3.1, 0.0)); // bench seat
  for (const [x, z] of [[-2.4, 3.4], [2.4, 3.4], [-2.4, -3.4], [2.4, -3.4]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.9, 20), dk); w.rotation.z = Math.PI / 2; w.position.set(x, 1.15, z); w.castShadow = true; g.add(w); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.95, 12), ch); hub.rotation.z = Math.PI / 2; hub.position.set(x, 1.15, z); g.add(hub); }
  return g;
}

// ================================================================ BUILD
export function buildSets(scene) {
  const S = {};
  const mkSet = (k) => { const g = new THREE.Group(); g.position.set(...OFF[k]); scene.add(g); S[k] = g; return g; };

  // ---------------------------------------------------------- KAI'S HOUSE (small, cozy, worn)
  {
    const HM = mkSet('home'); const st = new THREE.Group(); HM.add(st);
    const W2 = 16, D2 = 12, HT = 11; const wallM = TM(stripeTex('#e8dcc0', '#dccfae'), 6, 1.4);
    const r = room(32, HT, 24, wallM, TM(woodTex('#9a6a3e'), 5, 4), '#f4ecd8'); r.remove(r.children[5]); st.add(r);
    for (const [z, w] of [[(-D2 + 2.4) / 2, D2 + 2.4], [(5.6 + D2) / 2, D2 - 5.6]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, HT), wallM); p.position.set(W2, HT / 2, z); p.rotation.y = -Math.PI / 2; st.add(p); }
    { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.2, HT - 6), wallM); p.position.set(W2, 6 + (HT - 6) / 2, 4); p.rotation.y = -Math.PI / 2; st.add(p); }
    st.add(at(rbox(0.5, 0.45, 4.1, M('#ffffff'), 0.06), W2 - 0.05, 6.2, 4)); for (const z of [2.2, 5.8]) st.add(at(rbox(0.5, 6, 0.45, M('#ffffff'), 0.06), W2 - 0.05, 3, z));
    const dw = new THREE.Group(); dw.position.set(W2 - 0.02, 0, 2.4); dw.rotation.y = -Math.PI / 2; const leaf = doorLeaf('#3a6ab0', -1, 3.2, 6); leaf.userData.keep = true; dw.add(leaf); dw.userData.keep = true; HM.add(dw); S.homeDoor = leaf;
    S.outTex = canvasTex(256, 256, (g) => drawOutside(g, 0)); const op = plane(10, 10, S.outTex, { emissive: '#ffffff', emissiveMap: S.outTex, emissiveIntensity: 0.9 }); op.position.set(W2 + 2.5, 5, 4); op.rotation.y = -Math.PI / 2; HM.add(op);
    S.clockTex = clockTex('7:00'); const ck = plane(2.4, 2.4, S.clockTex); ck.position.set(W2 - 0.1, 8.6, 4); ck.rotation.y = -Math.PI / 2; HM.add(ck);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(5.5, 32), M('#8a3a3a', { roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(1, 0.02, -2); st.add(rug);
    const cc = couch('#6a7fa8'); cc.position.set(1, 0, -9); st.add(cc); st.add(at(rbox(1.6, 1.2, 0.1, M('#8a6d3b'), 0.04), -1.5, 2.6, -7.45, -0.2, 0, 0.2));
    // photo wall (fading memories)
    S.photos = []; const PX = [[-3.4, 8.4], [0.9, 8.6], [5.2, 8.4], [-3.4, 5.6], [0.9, 5.8], [5.2, 5.6]];
    PX.forEach(([x, y], i) => { st.add(at(rbox(2.6, 3.2, 0.15, M('#6e4a2e'), 0.06), x, y, -11.88)); const back = plane(2.2, 2.8, null, { color: '#fffaf0' }); back.position.set(x, y, -11.79); HM.add(back); const ph = plane(2.2, 2.8, photoTex(i)); ph.position.set(x, y, -11.77); HM.add(ph); S.photos.push(ph); });
    // TV on front wall
    st.add(at(rbox(6.4, 3.8, 0.5, M('#1a1a1a'), 0.1), 1, 4.4, 11.6)); st.add(at(rbox(8, 2.2, 2, M('#7a5a3a'), 0.1), 1, 1.1, 11)); st.add(at(rbox(2.6, 0.5, 1.6, M('#2a2a2a'), 0.05), 1, 2.45, 10.9));
    S.tvTex = canvasTex(512, 288, (g, w, h) => drawTV(g, w, h, 'off', 0)); const tv = plane(5.8, 3.26, S.tvTex, { emissive: '#ffffff', emissiveMap: S.tvTex, emissiveIntensity: 1.0, transparent: false }); tv.position.set(1, 4.4, 11.3); tv.rotation.y = Math.PI; HM.add(tv);
    S.tvLight = new THREE.PointLight('#8ab0ff', 0, 26, 1.4); S.tvLight.position.set(1, 4.4, 8.5); HM.add(S.tvLight);
    // kitchen (left)
    st.add(at(rbox(3, 4, 12, M('#f2efe6'), 0.1), -14.4, 2, 0)); st.add(at(rbox(3.2, 0.3, 12.2, M('#8a7a6a'), 0.05), -14.4, 4.15, 0));
    st.add(at(rbox(3.6, 8.5, 3.6, M('#e8e8e8'), 0.2), -14.1, 4.25, -9.4)); for (const [y, c] of [[6.6, '#ffd23f'], [5.4, '#5ab0ff']]) st.add(at(rbox(0.05, 1, 0.8, M(c), 0.02), -12.28, y, -9 + (y > 6 ? 0.4 : -0.6)));
    S.winTex = canvasTex(256, 256, (g) => drawWindow(g, 0)); const wp = plane(5, 4, S.winTex, { emissive: '#ffffff', emissiveMap: S.winTex, emissiveIntensity: 0.8 }); wp.position.set(-15.9, 6.8, 0); wp.rotation.y = Math.PI / 2; HM.add(wp); st.add(at(rbox(0.3, 4.6, 5.6, M('#ffffff'), 0.06), -15.95, 6.8, 0));
    const cal = plane(2.2, 2.58, calTex()); cal.position.set(-15.9, 6.4, 7.4); cal.rotation.y = Math.PI / 2; HM.add(cal); S.cal = cal;
    st.add(at(new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.25, 24), M('#c49a6a')), -8, 3.0, 4)); st.add(at(rbox(0.5, 3, 0.5, M('#7a5a3a'), 0.05), -8, 1.5, 4));
    for (const [x, z, ry] of [[-11.9, 4, Math.PI / 2], [-4.1, 4, -Math.PI / 2]]) st.add(at(chair('#7a5a3a'), x, 0, z, 0, ry, 0));
    st.add(at(rbox(0.3, 6, 0.3, M('#3a3a3a'), 0.05), -6.5, 3, -9.8)); st.add(at(rbox(1.8, 1.4, 1.8, mat('#fff1c8', { emissive: '#ffd080', emissiveIntensity: 1.2 }), 0.3), -6.5, 6.4, -9.8));
    S.homeLamp = new THREE.PointLight('#ffcf8a', 120, 34, 1.4); S.homeLamp.position.set(-6.5, 7.5, -8); S.homeLamp.castShadow = true; HM.add(S.homeLamp);
    S.homeCeil = new THREE.PointLight('#fff1d6', 90, 40, 1.3); S.homeCeil.position.set(0, 10, 0); HM.add(S.homeCeil);
    mergeStatic(st);
  }

  // ---------------------------------------------------------- MISS BELLA'S MANSION (pink + gold)
  {
    const B = mkSet('bella'); const st = new THREE.Group(); B.add(st);
    st.add(room(44, 18, 32, TM(stripeTex('#ffd6ea', '#ffc4e0'), 8, 2), TM(tileTex('#ffffff', '#ffe6f2', 8), 6, 4), '#fff4fa'));
    const gold = M('#e8b923', { metalness: 0.8, roughness: 0.25 });
    st.add(at(rbox(44, 0.5, 0.3, gold, 0.05), 0, 4, -15.85)); st.add(at(rbox(0.3, 0.5, 32, gold, 0.05), -21.85, 4, 0)); st.add(at(rbox(0.3, 0.5, 32, gold, 0.05), 21.85, 4, 0));
    const sky = canvasTex(256, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#5ab8ff'); gr.addColorStop(1, '#cdeeff'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; for (const [x, y] of [[50, 60], [180, 40], [140, 110]]) { g.beginPath(); g.ellipse(x, y, 34, 14, 0, 0, 7); g.fill(); } g.fillStyle = '#7fd08a'; g.fillRect(0, 200, 256, 56); g.fillStyle = '#4ac0ff'; g.fillRect(40, 214, 180, 30); });
    const wnd = plane(16, 9, sky, { emissive: '#ffffff', emissiveMap: sky, emissiveIntensity: 0.9 }); wnd.position.set(0, 8.5, -15.8); B.add(wnd); st.add(at(rbox(17, 0.6, 0.6, gold, 0.1), 0, 13.2, -15.7)); st.add(at(rbox(17, 0.6, 0.6, gold, 0.1), 0, 3.8, -15.7)); for (const x of [-8.5, 0, 8.5]) st.add(at(rbox(0.5, 9.6, 0.5, gold, 0.1), x, 8.5, -15.7));
    const cc = couch('#ff7ab8', 12); cc.position.set(0, 0, -9.5); st.add(cc);
    for (const x of [-5, 5]) { const ch2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4, 8), gold); ch2.position.set(0, 16, 0); }
    const chand = new THREE.Group(); chand.position.set(0, 14, -2); chand.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4, 6), gold), 0, 2, 0)); const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.2, 8, 24), gold); ring.rotation.x = Math.PI / 2; chand.add(ring);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; chand.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mat('#fff6d8', { emissive: '#ffe6a0', emissiveIntensity: 2 })), Math.cos(a) * 2.4, -0.3, Math.sin(a) * 2.4)); }
    B.add(chand); S.chand = chand;
    const r = rng(21); const gc = ['#ff5ab0', '#5ab0ff', '#ffd23f', '#ffffff', '#9b6bd1', '#3dbf6a'];
    for (const side of [-1, 1]) for (let i = 0; i < 16; i++) { const s2 = 0.8 + r() * 1.2; const gb = giftBox(gc[i % 6], s2, gc[(i + 2) % 6]); gb.position.set(side * (13 + r() * 6), Math.floor(i / 6) * 1.6 * (r() > 0.5 ? 1 : 0), -12 + r() * 20); gb.rotation.y = r() * 3; st.add(gb); }
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) { const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), M(['#ff5ab0', '#ffd23f', '#ffffff'][i % 3], { roughness: 0.25 })); b2.scale.y = 1.15; b2.position.set(side * (16 + (i % 3)), 11 + (i % 4) * 1.2, -12 + i * 3.6); st.add(b2); st.add(at(rbox(0.04, 6, 0.04, M('#ffffff'), 0.01), b2.position.x, b2.position.y - 4, b2.position.z)); }
    S.gameTex = canvasTex(512, 288, (g, w, h) => drawTV(g, w, h, 'game', 0)); st.add(at(rbox(0.5, 6, 10.4, M('#1a1a1a'), 0.1), -21.6, 7, 0)); const gtv = plane(9.8, 5.5, S.gameTex, { emissive: '#ffffff', emissiveMap: S.gameTex, emissiveIntensity: 1, transparent: false }); gtv.position.set(-21.3, 7, 0); gtv.rotation.y = Math.PI / 2; B.add(gtv);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 1.2, 32), M('#ffffff', { roughness: 0.3 })); ped.position.set(0, 0.6, 2); st.add(ped); const pr = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.12, 8, 32), gold); pr.rotation.x = Math.PI / 2; pr.position.set(0, 1.2, 2); st.add(pr);
    const sp = new THREE.SpotLight('#fff0f8', 260, 40, 0.45, 0.5, 1.2); sp.position.set(0, 16, 6); sp.target.position.set(0, 1, 2); B.add(sp); B.add(sp.target);
    const pl = new THREE.PointLight('#ffe0f0', 160, 50, 1.2); pl.position.set(0, 12, 4); B.add(pl);
    mergeStatic(st);
  }

  // ---------------------------------------------------------- SECOND MOM AGENCY (clean, pink, too perfect) + street outside
  {
    const A = mkSet('agency'); const st = new THREE.Group(); A.add(st);
    const WX = 20, DZ = 17, HT = 14; const wm = M('#fbf7fa', { roughness: 0.7 }), pink = M('#ff5ab0', { roughness: 0.5 }), trim = M('#e8e0e6');
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(WX * 2, DZ * 2), TM(tileTex('#ffffff', '#f2e6ee', 8), 8, 7, { roughness: 0.3 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; st.add(fl);
    st.add(at(rbox(WX * 2, 0.5, DZ * 2 + 1, M('#f4f0f2'), 0.05), 0, HT + 0.25, 0));
    st.add(at(rbox(WX * 2, HT, 0.6, wm, 0.05), 0, HT / 2, -DZ - 0.3)); for (const s2 of [-1, 1]) st.add(at(rbox(0.6, HT, DZ * 2 + 1.2, wm, 0.05), s2 * (WX + 0.3), HT / 2, 0));
    const fm = M('#ffd6ea', { roughness: 0.7 }), DW = 3.5, DH = 8; // solid pink facade, one glass entrance
    for (const s2 of [-1, 1]) st.add(at(rbox(WX - DW, HT, 0.6, fm, 0.05), s2 * (DW + (WX - DW) / 2), HT / 2, DZ + 0.3)); st.add(at(rbox(DW * 2, HT - DH, 0.6, fm, 0.05), 0, DH + (HT - DH) / 2, DZ + 0.3));
    for (const s2 of [-1, 1]) st.add(at(rbox(0.3, 0.84, DZ * 2, pink, 0.02), s2 * (WX - 0.2), 1.0, 0));
    st.add(at(rbox(WX * 2, 0.8, 0.2, pink, 0.02), 0, 1.0, -DZ + 0.05));
    const winM = M('#2a4a7a', { roughness: 0.15, metalness: 0.6 });
    for (const x of [-15, -9, 9, 15]) { st.add(at(rbox(4.2, 5, 0.2, winM, 0.05), x, 5, DZ + 0.66)); st.add(at(rbox(4.8, 0.4, 0.4, M('#ffffff'), 0.05), x, 2.4, DZ + 0.7)); }
    st.add(at(rbox(WX * 2 + 1.2, 0.8, 0.8, pink, 0.05), 0, HT + 0.4, DZ + 0.5));
    const glassM = new THREE.MeshStandardMaterial({ color: '#8fc4e8', transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.2 });
    S.glassMid = new THREE.Group(); for (const x of [-DW / 2, DW / 2]) { const gp = new THREE.Mesh(new THREE.BoxGeometry(DW, DH, 0.2), glassM); gp.position.set(x, DH / 2, DZ + 0.3); S.glassMid.add(gp); } S.glassMid.add(at(rbox(0.3, DH, 0.4, M('#c8c8d0', { metalness: 0.8 }), 0.05), 0, DH / 2, DZ + 0.3)); S.glassMid.userData.keep = true; A.add(S.glassMid);
    for (const x of [-DW, DW]) st.add(at(rbox(0.5, DH, 0.8, M('#c8c8d0', { metalness: 0.8, roughness: 0.3 }), 0.05), x, DH / 2, DZ + 0.3)); st.add(at(rbox(DW * 2 + 0.5, 0.5, 0.8, M('#c8c8d0', { metalness: 0.8 }), 0.05), 0, DH, DZ + 0.3));
    const sign = textTex(1024, 220, '#ffffff', [['SECOND MOM AGENCY', 120, '#ff3b8a', 0.56]], { border: '#ff5ab0', bw: 14, r: 40 });
    const sp = plane(18, 3.9, sign, { emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: 0.35 }); sp.position.set(0, 12.2, -DZ + 0.02); A.add(sp);
    const sp2 = plane(16, 3.4, sign, { emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: 0.5 }); sp2.position.set(0, 11.6, DZ + 0.65); A.add(sp2);
    const ban = textTex(1024, 200, '#ffd23f', [['HAPPY 12TH BIRTHDAY!', 110, '#ff3b8a', 0.56]], { r: 30 }); const bp2 = plane(14, 2.7, ban); bp2.position.set(0, 11.2, 6); bp2.rotation.y = Math.PI; A.add(bp2); S.banner = bp2;
    // TV behind the desk
    st.add(at(rbox(11, 6.4, 0.5, M('#1a1a1a'), 0.1), 0, 6.6, -DZ + 0.3));
    S.atvTex = canvasTex(512, 288, (g, w, h) => drawTV(g, w, h, 'ad', 0)); const atv = plane(10.4, 5.85, S.atvTex, { emissive: '#ffffff', emissiveMap: S.atvTex, emissiveIntensity: 1, transparent: false }); atv.position.set(0, 6.6, -DZ + 0.6); A.add(atv);
    S.atvLight = new THREE.PointLight('#ffd0e8', 60, 30, 1.4); S.atvLight.position.set(0, 6, -11); A.add(S.atvLight);
    // memory jar shelves
    S.jars = []; const jc = ['#ffd23f', '#7ad8ff', '#ff8ac8', '#7dff7a'];
    for (const s2 of [-1, 1]) { for (const y of [2.4, 5.0, 7.6]) st.add(at(rbox(7, 0.3, 1.6, M('#ffffff'), 0.05), s2 * 10.5, y, -DZ + 1.0)); for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) { const j = memJar(jc[(i + row + (s2 > 0 ? 1 : 0)) % 4]); j.scale.setScalar(0.95); j.position.set(s2 * (7.8 + i * 1.08), 2.55 + row * 2.6, -DZ + 1.0); A.add(j); S.jars.push(j); } }
    // director desk
    st.add(at(rbox(9, 3, 3, M('#ffffff', { roughness: 0.3 }), 0.12), 0, 1.5, -10.8)); st.add(at(rbox(9.1, 0.5, 3.1, pink, 0.06), 0, 2.4, -10.8));
    const np = textTex(512, 128, '#2e323c', [['DIRECTOR', 80, '#ffd23f', 0.58]], { r: 16 }); const npl = plane(3, 0.75, np); npl.position.set(0, 3.45, -9.9); npl.rotation.x = -0.35; A.add(npl); st.add(at(rbox(3.1, 0.8, 0.5, M('#2e323c'), 0.05), 0, 3.35, -10.1, -0.35, 0, 0));
    const ch3 = chair('#2e323c'); ch3.position.set(0, 0, -13.4); st.add(ch3);
    // waiting chairs (facing -z)
    S.seats = []; for (const sx of [-1, 1]) for (const z of [-2, 3, 8]) for (const k of [0, 1, 2]) { const x = sx * (9 + k * 3); const c2 = chair('#ff8ac8'); c2.position.set(x, 0, z); c2.rotation.y = Math.PI; st.add(c2); S.seats.push([x, z]); }
    for (let i = 0; i < 6; i++) st.add(at(rbox(1.4, 2.6, 1.4, M('#3dbf6a', { roughness: 0.8 }), 0.6), (i % 2 ? 1 : -1) * 18.5, 1.3 + 0.4, -14 + Math.floor(i / 2) * 12));
    for (const [x, z] of [[-10, -6], [10, -6], [-10, 6], [10, 6], [0, 0]]) { const pnl = at(rbox(5, 0.2, 2.4, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1.4 }), 0.05), x, HT - 0.15, z); st.add(pnl); }
    const L1 = new THREE.PointLight('#fff6fa', 160, 50, 1.1); L1.position.set(0, 12, 0); A.add(L1); const L2 = new THREE.PointLight('#fff6fa', 90, 40, 1.2); L2.position.set(0, 11, -10); A.add(L2);
    // outside: road + grass + trees
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(400, 300), M('#6cc46e', { roughness: 1 })); gr.rotation.x = -Math.PI / 2; gr.position.set(0, -0.02, 60); gr.receiveShadow = true; st.add(gr);
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(10, 140), M('#4a4d55', { roughness: 0.95 })); rd.rotation.x = -Math.PI / 2; rd.position.set(0, 0.01, 88); rd.receiveShadow = true; st.add(rd);
    const rd2 = new THREE.Mesh(new THREE.PlaneGeometry(300, 12), M('#4a4d55', { roughness: 0.95 })); rd2.rotation.x = -Math.PI / 2; rd2.position.set(0, 0.012, 64); st.add(rd2);
    for (let i = 0; i < 12; i++) { const ln = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.4), M('#ffd23f')); ln.rotation.x = -Math.PI / 2; ln.position.set(-60 + i * 11, 0.03, 64); st.add(ln); }
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(60, 8), M('#cfc8c0')); sw.rotation.x = -Math.PI / 2; sw.position.set(0, 0.015, DZ + 4.6); st.add(sw);
    for (const [x, z, s2] of [[-16, 26, 1.1], [16, 27, 1.0], [-30, 40, 1.3], [30, 44, 1.2], [-24, 80, 1.4], [26, 82, 1.2], [-40, 20, 1.3], [40, 18, 1.2]]) st.add(at(tree(s2), x, 0, z));
    for (const [x, z, c, rf] of [[-40, 90, '#ffb3c6', '#7a3a4a'], [40, 92, '#bfe0ff', '#3a4a6a'], [-62, 52, '#ffe0a0', '#8a4a2a'], [62, 50, '#c8f0b0', '#3a6a3a']]) st.add(at(house(c, rf, '#ffffff', 14, 9, 12, x), x, 0, z, 0, Math.PI, 0));
    mergeStatic(st);
  }
  return S;
}
// outside the front door: day / night ; window: day / night
export function drawOutside(g, night) { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, night ? '#0b1440' : '#7ac8ff'); gr.addColorStop(1, night ? '#2a3a7a' : '#dff2ff'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.fillStyle = night ? '#1a2a1a' : '#6cc46e'; g.fillRect(0, 170, 256, 86); g.fillStyle = night ? '#3a3a44' : '#bdb5aa'; g.fillRect(90, 170, 76, 86);
  if (night) { g.fillStyle = '#fff'; const r = rng(2); for (let i = 0; i < 30; i++) g.fillRect(r() * 256, r() * 150, 2, 2); g.fillStyle = 'rgba(255,220,140,0.7)'; g.beginPath(); g.arc(210, 90, 18, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillRect(208, 100, 4, 70); } else { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(200, 50, 22, 0, 7); g.fill(); } }
export function drawWindow(g, night) { drawOutside(g, night); g.fillStyle = '#ffffff'; g.fillRect(124, 0, 8, 256); g.fillRect(0, 124, 256, 8); }
