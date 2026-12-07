import { THREE, rbox, mat, at, canvasTex, plane, rr, rng, Char } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- utils
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const groups = new Map(); const kill = [];
  const walk = (o) => {
    if (o.userData.keep) return;
    if (o.isMesh && !o.isSkinnedMesh) {
      let g = o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (g.index) g = g.toNonIndexed();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.morphAttributes = {};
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
const MC = new Map();
const M = (c, o = {}) => { const k = c + JSON.stringify(o); if (!MC.has(k)) MC.set(k, mat(c, o)); return MC.get(k); };
function gnd(w, d, m) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; return p; }
const tex = (w, h, f, rep) => { const t = canvasTex(w, h, f); if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; };

// ---------------------------------------------------------------- cars
function wheel(g, x, y, z, r = 0.85, rim = '#d9dde3', flat = false) {
  const w = new THREE.Group(); w.position.set(x, y, z);
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.7, 24), M('#141416', { roughness: 0.9 })); tire.rotation.z = Math.PI / 2; w.add(tire);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.74, 20), M(rim, { metalness: 0.85, roughness: 0.25 })); hub.rotation.z = Math.PI / 2; w.add(hub);
  for (let i = 0; i < 5; i++) { const sp = at(rbox(0.14, r * 1.1, 0.16, M('#2a2a2e', { metalness: 0.6 }), 0.03), Math.sign(x) * 0.38, 0, 0, i / 5 * Math.PI * 2); w.add(sp); }
  if (flat) { w.scale.set(1, 0.72, 1.12); w.position.y -= 0.22; }
  g.add(w); return w;
}
export function sportsCar(color = '#c1121f', rim = '#d9dde3') {
  const g = new THREE.Group(); const paint = M(color, { metalness: 0.55, roughness: 0.22 });
  const glass = M('#1b2430', { metalness: 0.6, roughness: 0.08 });
  g.add(at(rbox(4.2, 1.1, 9.2, paint, 0.45), 0, 1.15, 0));            // main body
  g.add(at(rbox(4.0, 0.7, 3.2, paint, 0.35), 0, 1.25, 3.4, 0.12));       // hood slope
  g.add(at(rbox(3.4, 1.0, 3.8, glass, 0.45), 0, 2.05, -0.6));             // cabin glass
  g.add(at(rbox(3.5, 0.18, 2.6, paint, 0.09), 0, 2.58, -0.8));            // roof
  g.add(at(rbox(3.6, 0.9, 0.2, glass, 0.08), 0, 2.0, 1.45, -0.75));       // windshield
  g.add(at(rbox(4.3, 0.35, 9.3, M('#111', { roughness: 0.6 }), 0.12), 0, 0.55, 0));   // skirt
  for (const x of [-1.45, 1.45]) { g.add(at(rbox(1.0, 0.22, 0.12, M('#eaf6ff', { emissive: '#dff1ff', emissiveIntensity: 1.2 }), 0.06), x, 1.35, 4.6)); g.add(at(rbox(1.2, 0.2, 0.12, M('#ff2a2a', { emissive: '#ff0000', emissiveIntensity: 0.9 }), 0.06), x, 1.45, -4.6)); }
  g.add(at(rbox(3.0, 0.4, 0.14, M('#0d0d0d'), 0.08), 0, 0.95, 4.62));     // grille
  g.add(at(rbox(4.0, 0.12, 0.9, paint, 0.05), 0, 2.15, -4.3)); for (const x of [-1.4, 1.4]) g.add(at(rbox(0.15, 0.5, 0.3, M('#111'), 0.04), x, 1.85, -4.3)); // spoiler
  for (const x of [-2.15, 2.15]) g.add(at(rbox(0.25, 0.25, 0.5, paint, 0.08), x, 2.0, 1.2));    // mirrors
  for (const [x, z] of [[-2.0, 2.9], [2.0, 2.9], [-2.0, -2.9], [2.0, -2.9]]) wheel(g, x, 0.85, z, 0.85, rim);
  return g;
}
export function suv(color = '#111111') {
  const g = new THREE.Group(); const paint = M(color, { metalness: 0.5, roughness: 0.25 }); const glass = M('#1b2430', { metalness: 0.6, roughness: 0.08 });
  g.add(at(rbox(4.4, 1.9, 9.6, paint, 0.4), 0, 1.75, 0));
  g.add(at(rbox(4.2, 1.6, 6.2, glass, 0.35), 0, 3.3, -0.9));
  g.add(at(rbox(4.3, 0.2, 6.0, paint, 0.1), 0, 4.15, -0.9));
  for (const z of [-3.2, -0.9, 1.4]) g.add(at(rbox(4.32, 1.4, 0.18, paint, 0.04), 0, 3.3, z));
  g.add(at(rbox(3.4, 0.9, 0.16, M('#c9ced6', { metalness: 0.9, roughness: 0.2 }), 0.08), 0, 1.6, 4.8));
  for (const x of [-1.6, 1.6]) { g.add(at(rbox(0.9, 0.3, 0.12, M('#eaf6ff', { emissive: '#dff1ff', emissiveIntensity: 1.2 }), 0.06), x, 2.3, 4.8)); g.add(at(rbox(0.5, 0.9, 0.12, M('#ff2a2a', { emissive: '#ff0000', emissiveIntensity: 0.8 }), 0.06), x, 2.2, -4.8)); }
  for (const [x, z] of [[-2.1, 3.0], [2.1, 3.0], [-2.1, -3.0], [2.1, -3.0]]) wheel(g, x, 1.0, z, 1.0, '#c9ced6');
  return g;
}
export function junkCar() {
  const g = new THREE.Group(); const rust = M('#8a5a3c', { roughness: 0.95 }), rust2 = M('#6f6a5e', { roughness: 0.95 });
  g.add(at(rbox(4.2, 1.6, 8.6, rust, 0.3), 0, 1.6, 0, 0, 0, 0.06));
  g.add(at(rbox(3.8, 1.3, 4.0, rust2, 0.25), 0, 3.0, -0.6, 0, 0, 0.06));
  g.add(at(rbox(4.24, 1.2, 2.2, M('#4b6a8a', { roughness: 0.9 }), 0.1), 0, 1.7, 0.6, 0, 0, 0.06)); // mismatched door
  g.add(at(rbox(3.4, 1.0, 0.15, M('#2a2f33', { roughness: 0.4 }), 0.05), 0, 3.0, 1.45, -0.4));
  g.add(at(rbox(3.6, 0.5, 2.0, M('#3a3a3a'), 0.1), 0, 2.45, 3.4, 0.35)); // popped hood
  wheel(g, -2.0, 0.85, 2.8, 0.85, '#6a6a6a'); wheel(g, 2.0, 0.85, 2.8, 0.85, '#6a6a6a', true); wheel(g, 2.0, 0.85, -2.8, 0.85, '#6a6a6a');
  g.add(at(rbox(1.2, 1.2, 1.2, M('#9a9a9a'), 0.05), -2.0, 0.6, -2.8)); // on cinder block
  return g;
}

// ---------------------------------------------------------------- props (poor)
export function trashBag(r) { const g = new THREE.Group(); const c = ['#1d2321', '#2c3a2f', '#1a1a1d'][Math.floor(r() * 3)]; g.add(at(rbox(1.3, 1.1, 1.2, M(c, { roughness: 0.35, metalness: 0.1 }), 0.5), 0, 0.55, 0, 0, r() * 3, (r() - 0.5) * 0.3)); g.add(at(rbox(0.3, 0.35, 0.3, M(c), 0.1), 0, 1.2, 0)); return g; }
export function trashCan(tipped) {
  const g = new THREE.Group(); const m = M('#7d8a8f', { metalness: 0.6, roughness: 0.5 });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.7, 2.0, 16, 1, true), M('#7d8a8f', { metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide })); c.position.y = 1; g.add(c);
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.15, 16), m), tipped ? 1.6 : 0, tipped ? 0.1 : 2.05, tipped ? 0.8 : 0, tipped ? 1.4 : 0.1));
  if (tipped) { g.rotation.z = Math.PI / 2; g.position.y = 0.8; }
  return g;
}
export function litter(r, n, area) { const g = new THREE.Group(); const cs = ['#e9e4d4', '#c9b98f', '#d94b3b', '#4a7bd0', '#f2f2f2']; for (let i = 0; i < n; i++) g.add(at(rbox(0.35 + r() * 0.4, 0.04, 0.3 + r() * 0.3, M(cs[Math.floor(r() * cs.length)]), 0.02), (r() - 0.5) * area[0], 0.04, (r() - 0.5) * area[1], 0, r() * 3, 0)); return g; }
export function box(r) { const s = 0.8 + r() * 0.8; return at(rbox(s * 1.3, s, s, M('#b08a5a', { roughness: 1 }), 0.05), 0, s / 2, 0, 0, r() * 3, (r() - 0.5) * 0.2); }
export function tire() { const t = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.32, 10, 20), M('#151515', { roughness: 0.9 })); t.rotation.x = Math.PI / 2; t.position.y = 0.32; return t; }
export function couch() { const g = new THREE.Group(); const m = M('#6b4f3a', { roughness: 1 }); g.add(at(rbox(5, 1.2, 2.2, m, 0.3), 0, 0.9, 0)); g.add(at(rbox(5, 1.8, 0.6, m, 0.3), 0, 1.9, -0.8, -0.15)); for (const x of [-2.4, 2.4]) g.add(at(rbox(0.6, 1.4, 2.2, m, 0.3), x, 1.4, 0)); g.add(at(rbox(1.2, 0.3, 1.0, M('#c9b98f'), 0.1), 1.2, 1.6, 0.2)); g.rotation.z = 0.04; return g; }
export function fireBarrel() {
  const g = new THREE.Group(); g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.2, 16), M('#6a4632', { metalness: 0.5, roughness: 0.8 })), 0, 1.1, 0));
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 8), new THREE.MeshBasicMaterial({ color: '#ff9a2a', toneMapped: false })); f.position.y = 2.8; f.userData.keep = true; g.add(f);
  const pl = new THREE.PointLight('#ff8a3a', 25, 14, 1.4); pl.position.y = 3.2; g.add(pl); g.userData = { f, pl }; return g;
}
export function graffiti(txt, c1 = '#ff4d6d', c2 = '#ffd23f') {
  const t = canvasTex(512, 256, (g, w, h) => { g.font = '900 120px "Luckiest Guy", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 18; g.strokeStyle = '#111'; g.save(); g.translate(w / 2, h / 2); g.rotate(-0.08); g.strokeText(txt, 0, 0); g.fillStyle = c1; g.fillText(txt, 0, 0); g.lineWidth = 4; g.strokeStyle = c2; g.strokeText(txt, 0, 0); g.restore(); });
  return plane(6, 3, t, { transparent: true });
}
export function powerPole(h = 13) { const g = new THREE.Group(); g.add(at(rbox(0.5, h, 0.5, M('#5a4030'), 0.08), 0, h / 2, 0, 0, 0, 0.05)); g.add(at(rbox(4, 0.3, 0.3, M('#5a4030'), 0.05), 0.3, h - 1, 0)); return g; }

// run-down house
const SHABBY = ['#8b8f7a', '#9a8473', '#7f8c8d', '#a39074', '#86907f', '#9e8a8a', '#7d8471'];
export function shack(r, opts = {}) {
  const g = new THREE.Group(); const w = 12, h = 8, d = 10;
  const wall = M(opts.color || SHABBY[Math.floor(r() * SHABBY.length)], { roughness: 1 });
  g.add(at(rbox(w, h, d, wall, 0.1), 0, h / 2, 0));
  if (opts.flat) g.add(at(rbox(w + 0.6, 0.6, d + 0.6, M('#4a4040', { roughness: 1 }), 0.1), 0, h + 0.3, 0));
  else {
    const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.8, 0); shape.lineTo(w / 2 + 0.8, 0); shape.lineTo(0, h * 0.5); shape.lineTo(-w / 2 - 0.8, 0);
    const rm = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d + 1.2, bevelEnabled: false }), M(['#4b3b35', '#3e4a4f', '#5a4636'][Math.floor(r() * 3)], { roughness: 1 })); rm.position.set(0, h, -d / 2 - 0.6); rm.rotation.z = (r() - 0.5) * 0.06; rm.castShadow = true; g.add(rm);
    if (r() < 0.5) g.add(at(rbox(4, 0.15, 5, M('#2f6fb0', { roughness: 0.6 }), 0.05), (r() - 0.5) * 4, h + 2.2, 0, 0.0, 0, 0.42 * (r() < 0.5 ? 1 : -1))); // tarp
  }
  const win = M('#2b3440', { roughness: 0.3, emissive: '#ffb65c', emissiveIntensity: 0 });
  const winLit = M('#2b3440', { roughness: 0.3, emissive: '#ffb65c', emissiveIntensity: 0.6 });
  const board = M('#8a6a45', { roughness: 1 });
  for (const [x, y] of [[-3, 5.6], [3, 5.6], [-3, 2.4], [3, 2.4]]) {
    if (x > 0 && y < 3) continue;
    g.add(at(rbox(2.6, 2.4, 0.3, M('#d8d0bc', { roughness: 1 }), 0.05), x, y, d / 2));
    g.add(at(rbox(2.2, 2.0, 0.36, r() < 0.35 ? winLit : win, 0.04), x, y, d / 2));
    if (r() < 0.45) { g.add(at(rbox(2.8, 0.4, 0.15, board, 0.03), x, y + 0.3, d / 2 + 0.25, 0, 0, 0.5)); g.add(at(rbox(2.8, 0.4, 0.15, board, 0.03), x, y - 0.3, d / 2 + 0.25, 0, 0, -0.45)); }
  }
  g.add(at(rbox(2.4, 4.2, 0.3, M('#4a3426', { roughness: 1 }), 0.05), 2.6, 2.1, d / 2));
  // wall patches + stains
  for (let i = 0; i < 3; i++) g.add(at(rbox(1.5 + r() * 2, 1 + r() * 1.5, 0.12, M(SHABBY[Math.floor(r() * SHABBY.length)], { roughness: 1 }), 0.02), (r() - 0.5) * 8, 1 + r() * 6, d / 2 + 0.06));
  // porch steps + broken fence
  g.add(at(rbox(3, 0.5, 1.5, M('#6f6a5e'), 0.05), 2.6, 0.25, d / 2 + 0.8));
  for (let x = -6; x <= 6; x += 1.3) { if (r() < 0.25) continue; g.add(at(rbox(0.3, 1.6 + r() * 0.6, 0.15, M('#8d7b62', { roughness: 1 }), 0.03), x, 0.8, d / 2 + 4, 0, 0, (r() - 0.5) * 0.4)); }
  return g;
}

// modern house
const MOD = [['#f4f4f2', '#2d2f33'], ['#ffffff', '#c9a227'], ['#ece7df', '#3a3d42'], ['#f7f3ea', '#8a5a35']];
export function modernHouse(r) {
  const g = new THREE.Group(); const [c1, c2] = MOD[Math.floor(r() * MOD.length)];
  const A = M(c1, { roughness: 0.5 }), B = M(c2, { roughness: 0.45, metalness: 0.2 });
  const glass = M('#9fd6ff', { roughness: 0.05, metalness: 0.6, emissive: '#6fb8ff', emissiveIntensity: 0.25 });
  const wood = M('#a0683a', { roughness: 0.7 });
  g.add(at(rbox(18, 7, 12, A, 0.12), 0, 3.5, 0));
  g.add(at(rbox(12, 6, 11, B, 0.12), -3 + r() * 6, 10, -1));
  g.add(at(rbox(19, 0.5, 13, A, 0.05), 0, 7.2, 0));
  g.add(at(rbox(12.6, 0.5, 11.6, A, 0.05), -3 + 3, 13.2, -1));
  g.add(at(rbox(10, 5, 0.3, glass, 0.05), -3, 3.2, 6.05)); g.add(at(rbox(7, 4, 0.3, glass, 0.05), 1, 10, 4.6));
  for (let i = 0; i < 8; i++) g.add(at(rbox(0.35, 5.5, 0.25, wood, 0.04), 4.5 + i * 0.6, 3.3, 6.1));
  g.add(at(rbox(12, 0.15, 3, A, 0.03), 0, 7.4, 7.2)); g.add(at(rbox(12, 1.4, 0.12, M('#cfefff', { transparent: true, opacity: 0.45 }), 0.02), 0, 8.2, 8.6));
  // driveway + hedges + lights
  g.add(at(rbox(6, 0.12, 10, M('#d8d4cc'), 0.02), 6, 0.06, 11));
  for (const x of [-8, -4.5, -1]) g.add(at(rbox(3, 1.6, 1.6, M('#3d8b46', { roughness: 0.9 }), 0.6), x, 0.8, 8.5));
  for (const x of [-8.5, 8.5]) g.add(at(rbox(0.4, 0.4, 0.4, M('#fff4c0', { emissive: '#ffe08a', emissiveIntensity: 1.2 }), 0.1), x, 2.5, 6.3));
  return g;
}
export function palm(r) {
  const g = new THREE.Group(); const h = 9 + r() * 3; const lean = (r() - 0.5) * 0.3;
  for (let i = 0; i < 8; i++) g.add(at(rbox(0.8 - i * 0.03, h / 8 + 0.1, 0.8 - i * 0.03, M('#9a7650', { roughness: 0.9 }), 0.2), Math.sin(lean) * i * h / 8, i * h / 8 + h / 16, 0));
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; const f = at(rbox(0.9, 0.2, 5, M('#3fae49', { roughness: 0.8 }), 0.1), Math.sin(lean) * h + Math.cos(a) * 2.2, h + 0.2, Math.sin(a) * 2.2); f.rotation.y = -a + Math.PI / 2; f.rotation.x = 0.45; g.add(f); }
  return g;
}

// ---------------------------------------------------------------- people
const POORC = ['#6b5a45', '#5b6b4a', '#6e6e6e', '#7a4b3a', '#4f5a66', '#8a7a5e', '#5a4a5e'];
export function poorCfg(i) {
  const r = rng(i * 5099 + 11); const pick = (a) => a[Math.floor(r() * a.length)];
  const old = r() < 0.6;
  return { skin: pick(['#f3c9a0', '#8d5a3b', '#c68863', '#e0b48a', '#6b4226']), shirt: pick(POORC), pants: pick(['#3d3a35', '#4a4f5a', '#5a4a3a', '#2f3a45']), shoes: pick(['#3a2a20', '#2a2a2a', '#555']), sleeves: r() < 0.3 ? 'short' : 'long', hair: pick(['beanie', 'messy', 'buzz', 'curly', 'bun']), hairColor: pick(['#3a2a20', '#777', '#9a9a9a', '#2b1d14', '#5a3a1a']), hatColor: pick(['#7a2e2e', '#2f4f6f', '#4f6f3f', '#555']), decal: 'patched', beard: old && r() < 0.6 ? pick(['#5a4a3a', '#8a8a8a', '#2b1d14']) : null, scarf: r() < 0.4 ? pick(['#8a3a3a', '#3a5a8a', '#6a6a3a']) : null, blanket: r() < 0.35 ? pick(['#6a5a8a', '#8a6a4a', '#4a6a6a']) : null, face: { stubble: old, dirt: r() < 0.7, browColor: '#2b1d14' } };
}
const RICHC = ['#1c1f2a', '#f5f1e8', '#2b2d42', '#6b0f1a', '#0b3d2e', '#e8e2d0', '#111111'];
export function richCfg(i) {
  const r = rng(i * 7919 + 3); const pick = (a) => a[Math.floor(r() * a.length)];
  const woman = r() < 0.45; const suitC = pick(RICHC);
  if (woman) return { skin: pick(['#f6d2b0', '#c68863', '#ffdcb5', '#8d5a3b']), shirt: pick(['#c9184a', '#ffd23f', '#f5f1e8', '#7b2cbf', '#0b3d2e', '#111111']), pants: '#f5f1e8', shoes: pick(['#c9a227', '#111', '#c9184a']), sleeves: 'short', hair: pick(['ponytail', 'bun', 'pigtails']), hairColor: pick(['#f2c94c', '#1a1110', '#8a3324', '#c99a3b']), hatColor: '#ffd23f', decal: 'dress', glasses: r() < 0.5 ? '#111' : null, goldChain: r() < 0.6, watch: true, face: { lashes: true, blush: true } };
  return { skin: pick(['#f6d2b0', '#c68863', '#ffdcb5', '#8d5a3b', '#6b4226']), shirt: suitC, sleeve: suitC, cuff: '#ffffff', pants: suitC, shoes: pick(['#0d0d0d', '#5a3a1a']), hair: pick(['swoop', 'buzz', 'capback', 'flat']), hairColor: pick(['#f2c94c', '#1a1110', '#2b1d14', '#9a9a9a']), hatColor: '#111', decal: 'suit', decalColor: pick(['#c9a227', '#c9184a', '#1f3a93', '#0b0b0b']), glasses: r() < 0.6 ? '#111' : null, goldChain: r() < 0.4, watch: true, face: { thickBrows: r() < 0.5 } };
}
const pose = (c, p) => { c.pose(p); return c; };
function npc(cfg, x, z, ry, kind, expr, s = 1) {
  const c = new Char(cfg); c.root.scale.setScalar(s); c.place(x, kind === 'sit' ? 0.2 : 0, z, ry); c.root.userData.keep = true;
  if (kind === 'sit') pose(c, { lLeg: [-1.5, 0, 0.1], rLeg: [-1.5, 0, -0.1], lArm: [-0.7, 0, 0.3], rArm: [-0.7, 0, -0.3], head: [0.35, 0, 0.1], body: [-0.15, 0, 0] });
  else if (kind === 'warm') pose(c, { lArm: [-1.3, 0, 0.3], rArm: [-1.3, 0, -0.3], head: [0.3, 0, 0] });
  else if (kind === 'phone') pose(c, { rArm: [-1.9, 0, 0.3], head: [0.25, 0, 0] });
  else if (kind === 'talk') pose(c, { rArm: [-0.9, 0, 0.4], lArm: [-0.2, 0, -0.1], head: [0, 0.3, 0] });
  else if (kind === 'lean') pose(c, { body: [-0.1, 0, 0.12], lArm: [-0.2, 0, 0.5], head: [0, -0.2, 0] });
  c.face(expr); return c;
}

// ---------------------------------------------------------------- sky
export function citySky() {
  const g = new THREE.SphereGeometry(1000, 48, 24); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false }));
  m.userData.keep = true; skyPaint(m, 1, 0); return m;
}
// storm: 1 = poor side stormy, 0 = clear everywhere. dark: 0..1 darkens rich side (blackout)
export function skyPaint(m, storm, dark) {
  const p = m.geometry.attributes.position, c = m.geometry.attributes.color; const v = new THREE.Vector3(), col = new THREE.Color();
  const top = new THREE.Color('#3f9bff'), hor = new THREE.Color('#bfe6ff'), gold = new THREE.Color('#ffe2a0');
  const sTop = new THREE.Color('#3b4254'), sHor = new THREE.Color('#7d8597'); const black = new THREE.Color('#05060c');
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const up = Math.max(0, v.y);
    col.copy(hor).lerp(top, Math.pow(up, 0.55));
    const toward = Math.max(0, -v.x * 0.8 + 0.2 * (1 - up)); col.lerp(gold, 0.35 * Math.pow(Math.max(0, -v.x), 3) * (1 - up));
    const sc = sHor.clone().lerp(sTop, Math.pow(up, 0.6));
    const k = storm * THREE.MathUtils.smoothstep(v.x, -0.15, 0.25);
    col.lerp(sc, k);
    if (dark > 0) col.lerp(black, dark * (1 - k));
    c.setXYZ(i, col.r, col.g, col.b);
  }
  c.needsUpdate = true;
}

// ---------------------------------------------------------------- POOR side (local x: -150 is the dividing line)
export function buildPoor(P, S, goldTower, lampPost, makeRain) {
  const r = rng(404);
  const asphalt = tex(512, 512, (g, w, h) => { g.fillStyle = '#5c5f63'; g.fillRect(0, 0, w, h); const q = rng(3); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${q() < 0.5 ? 0 : 255},${q() < 0.5 ? 0 : 255},${q() < 0.5 ? 0 : 255},0.05)`; g.fillRect(q() * w, q() * h, 3, 3); } g.strokeStyle = 'rgba(20,20,20,0.6)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { g.beginPath(); let x = q() * w, y = q() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (q() - 0.5) * 60; y += (q() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); } g.fillStyle = 'rgba(30,30,30,0.7)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(q() * w, q() * h, 18 + q() * 16, 10 + q() * 8, q(), 0, 7); g.fill(); } }, [40, 40]);
  const dirt = tex(256, 256, (g, w, h) => { g.fillStyle = '#7a7056'; g.fillRect(0, 0, w, h); const q = rng(8); for (let i = 0; i < 900; i++) { g.fillStyle = q() < 0.5 ? 'rgba(60,50,30,0.25)' : 'rgba(120,130,80,0.25)'; g.fillRect(q() * w, q() * h, 4, 4); } }, [60, 60]);
  P.add(gnd(300, 420, new THREE.MeshStandardMaterial({ map: dirt, roughness: 1 })));
  const road = gnd(300, 14, new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.6 })); road.position.set(0, 0.03, 3); P.add(road);
  for (const z of [-60, 60]) { const rd = gnd(300, 12, new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.6 })); rd.position.set(0, 0.03, z); P.add(rd); }
  P.add(at(rbox(300, 0.4, 5, M('#7c7a74'), 0.05), 0, 0.2, -5.5)); P.add(at(rbox(300, 0.4, 5, M('#7c7a74'), 0.05), 0, 0.2, 11.5));
  for (let x = -146; x < 146; x += 6) if (r() < 0.7) P.add(at(rbox(3, 0.05, 0.4, M('#c9c0a0'), 0.02), x, 0.06, 3));
  const pud = M('#5d7390', { roughness: 0.02, metalness: 0.7 });
  for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(1.3 + r() * 1.4, 18), pud); p.rotation.x = -Math.PI / 2; p.position.set(-140 + r() * 280, 0.05, -2 + r() * 10); p.scale.x = 1.7; P.add(p); }
  // main street houses (z=-14 facing +z); ours at x=0 with a flat roof
  const houses = [];
  for (let i = -8; i <= 8; i++) { const h = shack(rng(i + 90), { flat: i === 0, color: i === 0 ? '#8d9aa8' : null }); h.position.set(i * 17, 0, -14); P.add(h); houses.push(h); }
  // back rows (city depth)
  for (const [z, ry] of [[-40, 0], [-80, Math.PI], [-100, 0], [40, Math.PI], [78, 0], [100, Math.PI], [-140, 0], [140, Math.PI]]) for (let x = -138; x <= 140; x += 19) { if (r() < 0.12) continue; const h = shack(rng(x * 7 + z), {}); h.position.set(x + (r() - 0.5) * 3, 0, z); h.rotation.y = ry + (r() - 0.5) * 0.1; P.add(h); }
  // trash everywhere
  for (let i = 0; i < 60; i++) { const tb = trashBag(r); tb.position.set(-145 + r() * 290, 0, r() < 0.6 ? -7.5 + r() * 1.5 : 10 + r() * 3); P.add(tb); }
  for (let i = 0; i < 18; i++) { const tc = trashCan(r() < 0.4); tc.position.set(-140 + r() * 280, tc.position.y, -7.2 + (r() < 0.5 ? 0 : 18)); P.add(tc); }
  for (let i = 0; i < 20; i++) { const b = box(r); b.position.set(-145 + r() * 290, b.position.y, -8 + r() * 2.5); P.add(b); }
  for (let i = 0; i < 10; i++) { const t = tire(); t.position.set(-140 + r() * 280, 0.32, -6 + r() * 18); P.add(t); }
  P.add(litter(r, 260, [290, 24]));
  const c1 = couch(); c1.position.set(-24, 0.4, -7.2); P.add(c1);
  const jc = junkCar(); jc.position.set(62, 0, 8.5); jc.rotation.y = Math.PI / 2 + 0.1; P.add(jc);
  const jc2 = junkCar(); jc2.position.set(-58, 0, 8.5); jc2.rotation.y = -Math.PI / 2; P.add(jc2);
  const dump = at(rbox(6, 3.4, 3.6, M('#2f5d3a', { metalness: 0.4, roughness: 0.7 }), 0.15), 42, 1.7, -7.8); P.add(dump);
  [['NO SUN', '#9fb8ff'], ['GOLDMAN = THIEF', '#ff4d6d'], ['WE WANT LIGHT', '#ffd23f'], ['11 YEARS', '#7dff6a']].forEach(([t, c], i) => { const gf = graffiti(t, c); gf.position.set(-51 + i * 34, 4.5, -8.9); P.add(gf); });
  // power poles with sagging wires
  const wireM = new THREE.LineBasicMaterial({ color: '#1a1a1a' }); const pts = [];
  for (let x = -140; x <= 140; x += 28) { const pp = powerPole(); pp.position.set(x + 4, 0, 13); P.add(pp); }
  for (let x = -140; x < 140; x += 28) for (const o of [-1.4, 1.9]) for (let k = 0; k < 10; k++) { const a = k / 10, b = (k + 1) / 10; pts.push(x + 4 + o * 0 + 28 * a + o, 12 - Math.sin(a * Math.PI) * 1.6, 13, x + 4 + 28 * b + o, 12 - Math.sin(b * Math.PI) * 1.6, 13); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const wires = new THREE.LineSegments(wg, wireM); wires.userData.keep = true; P.add(wires);
  // street lamps (flicker), some tilted
  const lamps = [];
  for (let x = -60; x <= 60; x += 20) { const l = lampPost(); l.position.set(x + 8, 0, -5); l.rotation.z = r() < 0.4 ? (r() - 0.5) * 0.12 : 0; l.userData.keep = true; P.add(l); const pl = new THREE.PointLight('#ffcf8a', 30, 16, 1.6); pl.position.set(x + 8, 8.3, -3.1); P.add(pl); lamps.push({ pl, bulb: l.children[2] }); }
  // fire barrel group w/ homeless people
  const fb = fireBarrel(); fb.position.set(-30, 0, 11); P.add(fb);
  // the dividing line at local x=-150: gold stripe, low gold barrier, warning signs
  const lineM = M('#ffcf33', { emissive: '#ffb000', emissiveIntensity: 0.7 });
  P.add(at(rbox(1.6, 0.1, 420, lineM, 0.02), -150, 0.06, 0));
  for (let z = -200; z <= 200; z += 2.2) if (Math.abs(z - 3) > 7) P.add(at(rbox(0.35, 3.2, 0.35, M('#c9a227', { metalness: 0.6, roughness: 0.3 }), 0.05), -148.5, 1.6, z));
  P.add(at(rbox(0.3, 0.3, 420, M('#c9a227', { metalness: 0.6, roughness: 0.3 }), 0.05), -148.5, 3.0, 0));
  const warn = canvasTex(512, 300, (g, w, h) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#111'; g.textAlign = 'center'; g.font = '900 54px "Luckiest Guy", Impact'; g.fillText('GOLDMAN SUN CO.', w / 2, 90); g.font = '900 40px "Luckiest Guy", Impact'; g.fillText('NO SUNLIGHT PAST', w / 2, 170); g.fillText('THIS LINE', w / 2, 225); });
  for (const z of [-8, 14]) { const sp = plane(5, 3, warn); sp.position.set(-146, 5.5, z); sp.rotation.y = Math.PI / 2; P.add(sp); P.add(at(rbox(0.3, 4, 0.3, M('#444'), 0.05), -146, 2, z)); }
  const gate = at(rbox(0.5, 0.5, 13, M('#e01e2b', { emissive: '#600', emissiveIntensity: 0.3 }), 0.1), -147.5, 2.6, 3); P.add(gate);
  // storm clouds over the poor side
  const clouds = new THREE.Group(); clouds.userData.keep = true; const cm = new THREE.MeshStandardMaterial({ color: '#4a5060', roughness: 1, transparent: true, opacity: 1 });
  for (let i = 0; i < 70; i++) { const c = rbox(30 + r() * 30, 8 + r() * 8, 30 + r() * 30, cm, 4); c.position.set(-122 + r() * 285, 98 + r() * 14, -210 + r() * 420); c.castShadow = true; c.receiveShadow = false; clouds.add(c); }
  P.add(clouds);
  const rain = makeRain(1800, [80, 45, 80]); rain.userData.keep = true; P.add(rain);
  // background homeless NPCs (static)
  const people = [
    npc(poorCfg(1), -27.5, 9.2, Math.PI * 0.8, 'warm', 'sad'), npc(poorCfg(2), -32.5, 9.4, -Math.PI * 0.7, 'warm', 'deadpan'), npc(poorCfg(3), -30, 13.3, 0.1 + Math.PI, 'warm', 'sad'),
    npc(poorCfg(4), 17, -8.4, 0, 'sit', 'sad'), npc(poorCfg(5), -24, -6.8, 0, 'sit', 'deadpan'), npc(poorCfg(6), -12.5, -8.2, 0.3, 'lean', 'sad'),
    npc(poorCfg(7), 40, -8.2, 0, 'sit', 'blink'), npc(poorCfg(8), 30, -8.4, 0.2, 'sit', 'deadpan'), npc(poorCfg(9), -44, -8.0, 0.2, 'sit', 'sad'),
    npc(poorCfg(10), 52, -8.2, 0, 'lean', 'sad'), npc(poorCfg(11), -70, -8, 0, 'sit', 'sad'), npc(poorCfg(12), 68, -8, -0.2, 'lean', 'deadpan'),
  ];
  people.forEach((c) => P.add(c.root));
  mergeStatic(P);
  Object.assign(S, { poorLamps: lamps, rain, clouds, cloudMat: cm, fireBarrel: fb, poorPeople: people });
}

// ---------------------------------------------------------------- RICH side (local x: +150 is the dividing line)
export function buildRich(R, S, goldTower) {
  const r = rng(808);
  const lawn = tex(256, 256, (g, w, h) => { g.fillStyle = '#5fc65a'; g.fillRect(0, 0, w, h); const q = rng(5); for (let i = 0; i < 600; i++) { g.fillStyle = q() < 0.5 ? 'rgba(40,120,40,0.18)' : 'rgba(160,230,120,0.18)'; g.fillRect(q() * w, q() * h, 4, 4); } }, [60, 60]);
  R.add(gnd(300, 420, new THREE.MeshStandardMaterial({ map: lawn, roughness: 0.9 })));
  const roadM = M('#3b3e45', { roughness: 0.5 });
  for (const z of [3, -60, 60]) { const rd = gnd(300, 14, roadM); rd.position.set(0, 0.03, z); R.add(rd); for (let x = -146; x < 146; x += 8) R.add(at(rbox(4, 0.05, 0.4, M('#ffd23f'), 0.02), x, 0.06, z)); }
  for (const z of [-5.5, 11.5]) R.add(at(rbox(300, 0.4, 5, M('#f2efe8'), 0.05), 0, 0.2, z));
  // the tower in the middle with a plaza
  const tower = goldTower(120); tower.position.set(0, 0, -78); R.add(tower);
  R.add(at(new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 0.3, 48), M('#f5ecd2', { roughness: 0.6 })), 0, 0.15, -78));
  const fount = new THREE.Group(); fount.add(at(new THREE.Mesh(new THREE.CylinderGeometry(5, 5.5, 1.2, 32), M('#ffffff')), 0, 0.6, 0)); fount.add(at(new THREE.Mesh(new THREE.CircleGeometry(4.6, 32), M('#3fd0ff', { emissive: '#1aa6e0', emissiveIntensity: 0.4 })), 0, 1.22, 0, -Math.PI / 2)); fount.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 3.5, 12), M('#c9a227', { metalness: 0.7, roughness: 0.3 })), 0, 2.5, 0)); fount.position.set(0, 0, -40); R.add(fount);
  // gold gate + fence (z=-52)
  const gold = M('#e8b923', { metalness: 0.6, roughness: 0.3 });
  for (let x = -26; x <= 26; x += 1.3) { R.add(at(rbox(0.35, 7, 0.35, gold, 0.05), x, 3.5, -52)); R.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 4), gold), x, 7.4, -52)); }
  R.add(at(rbox(52, 0.4, 0.4, gold, 0.05), 0, 6, -52)); R.add(at(rbox(52, 0.4, 0.4, gold, 0.05), 0, 1.2, -52));
  // modern houses along the main street + around the tower
  for (let x = -136; x <= 140; x += 30) { if (Math.abs(x) < 28) continue; const h = modernHouse(rng(x + 7)); h.position.set(x, 0, -24); R.add(h); }
  for (const [z, ry] of [[-110, 0], [-150, Math.PI], [40, Math.PI], [80, 0], [118, Math.PI], [-190, 0]]) for (let x = -130; x <= 140; x += 32) { if (z < -90 && z > -160 && Math.abs(x) < 34) continue; const h = modernHouse(rng(x * 3 + z)); h.position.set(x + (r() - 0.5) * 4, 0, z); h.rotation.y = ry; R.add(h); }
  for (let x = -140; x <= 140; x += 15) { if (Math.abs(x) < 20) continue; const p = palm(r); p.position.set(x + 3, 0, -9); R.add(p); }
  for (let x = -130; x <= 140; x += 22) { const p = palm(r); p.position.set(x, 0, 16); R.add(p); }
  // pool party in front of the plaza
  R.add(at(rbox(16, 0.3, 8, M('#3fd0ff', { roughness: 0.05, metalness: 0.2, emissive: '#1aa6e0', emissiveIntensity: 0.35 }), 0.2), 0, 0.15, 14)); R.add(at(rbox(17.4, 0.25, 9.4, M('#ffffff'), 0.1), 0, 0.1, 14));
  for (const x of [-10, 10]) { R.add(at(rbox(2, 0.5, 5, M('#ff8fab'), 0.15), x, 0.8, 14)); R.add(at(rbox(0.2, 5, 0.2, M('#ffffff'), 0.05), x, 2.5, 18)); R.add(at(new THREE.Mesh(new THREE.ConeGeometry(3, 1.2, 8), M(x < 0 ? '#ffd23f' : '#3a86ff')), x, 5.3, 18)); }
  // fancy cars
  const carCols = ['#c1121f', '#111111', '#f5f5f5', '#ffcf33', '#1f3a93', '#0b3d2e'];
  for (let x = -130; x <= 140; x += 19) { if (Math.abs(x) < 12) continue; const kind = r(); const c = kind < 0.6 ? sportsCar(carCols[Math.floor(r() * carCols.length)], r() < 0.5 ? '#ffcf33' : '#d9dde3') : suv(r() < 0.5 ? '#111111' : '#f5f5f5'); c.position.set(x, 0, r() < 0.5 ? -1 : 7); c.rotation.y = Math.PI / 2 * (r() < 0.5 ? 1 : -1); R.add(c); }
  const hero = sportsCar('#ffcf33', '#111'); hero.position.set(-8, 0, 7.5); hero.rotation.y = 0.5; R.add(hero);
  const limo = suv('#0d0d0d'); limo.scale.set(1, 1, 1.6); limo.position.set(14, 0, -1); limo.rotation.y = -Math.PI / 2; R.add(limo);
  // rich NPCs (suits, dresses, gold)
  const people = [
    npc(richCfg(101), -16, -6.5, 0.3, 'phone', 'smug'), npc(richCfg(102), -13.5, -6.2, -0.5, 'talk', 'happy'), npc(richCfg(103), 22, -6.8, 0, 'lean', 'smug'),
    npc(richCfg(104), 33, 9.8, Math.PI, 'phone', 'smug'), npc(richCfg(105), 36, 9.6, Math.PI - 0.6, 'talk', 'happy'), npc(richCfg(106), -40, 9.6, Math.PI, 'talk', 'smug'),
    npc(richCfg(107), 60, -6.6, 0.2, 'phone', 'smug'), npc(richCfg(108), -62, -6.5, -0.2, 'lean', 'happy'), npc(richCfg(109), 7, -46, 0, 'talk', 'smug'),
  ];
  people.forEach((c) => R.add(c.root));
  mergeStatic(R);
  Object.assign(S, { richTower: tower, richPeople: people });
}
