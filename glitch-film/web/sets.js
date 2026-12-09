import { THREE, rbox, mat, at, canvasTex, redraw, plane, rr, rng, Char } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const OFF = { street: [0, 0, 0], room: [0, 0, 900], block: [900, 0, 0], note: [-900, 0, 900] };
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
export function pixTex(pal, seed = 1, n = 16, draw) {
  const key = pal.join() + seed + n + (draw ? draw.name : '');
  if (pixC.has(key)) return pixC.get(key);
  const t = canvasTex(n, n, (g) => { const r = rng(seed); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = pal[Math.floor(r() * pal.length)]; g.fillRect(x, y, 1, 1); } if (draw) draw(g, n, r); });
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  pixC.set(key, t); return t;
}
export const PM = (pal, seed, o = {}, draw) => new THREE.MeshStandardMaterial({ map: pixTex(pal, seed, 16, draw), roughness: o.rough ?? 0.9, ...o.m });
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const palOf = (hex) => [shade(hex, 0.86), shade(hex, 0.93), hex, hex, shade(hex, 1.06), shade(hex, 1.12)];
// gray noise for instance-colored voxels
export const NOISE = () => pixTex(['#c8c8c8', '#d8d8d8', '#e6e6e6', '#f0f0f0', '#ffffff', '#dcdcdc'], 5, 8);

// block materials (original pixel style)
export function blockMats() {
  const grassTop = PM(['#5fbf3c', '#6ccb45', '#55b236', '#7ad450', '#4ea832'], 11);
  const dirt = PM(['#8a5a34', '#7a4e2c', '#94643c', '#6d4426', '#a06e44'], 12);
  const grassSide = PM(['#8a5a34', '#7a4e2c', '#94643c', '#6d4426'], 13, {}, function gs(g, n, r) { for (let x = 0; x < n; x++) { const h = 3 + Math.floor(r() * 3); for (let y = 0; y < h; y++) { g.fillStyle = ['#5fbf3c', '#6ccb45', '#55b236'][Math.floor(r() * 3)]; g.fillRect(x, y, 1, 1); } } });
  const stone = PM(['#8d9096', '#7d8086', '#9a9da3', '#6f7278', '#a6a9ae'], 14);
  const sand = PM(['#e8d79a', '#efe0a6', '#dcc98a', '#f5e8b4'], 15);
  const log = PM(['#6b4a2b', '#5a3d22', '#7a5532', '#4e3420'], 16, {}, function lg(g, n) { g.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = 1; x < n; x += 4) g.fillRect(x, 0, 1, n); });
  const logTop = PM(['#b08a56', '#a07a48', '#c09a66'], 17, {}, function lt(g, n) { g.strokeStyle = '#7a5532'; g.lineWidth = 1; for (const rr2 of [2, 4.5, 7]) { g.strokeRect(8 - rr2, 8 - rr2, rr2 * 2, rr2 * 2); } });
  const leaves = PM(['#2f8f2a', '#3aa232', '#267a22', '#46b13c', '#1f6a1c'], 18);
  const planks = PM(['#c08a4e', '#b07c44', '#cc965a', '#a8743e'], 19, {}, function pl(g, n) { g.fillStyle = 'rgba(60,30,10,0.45)'; for (let y = 3; y < n; y += 4) g.fillRect(0, y, n, 1); g.fillRect(5, 0, 1, 3); g.fillRect(11, 4, 1, 3); g.fillRect(3, 8, 1, 3); g.fillRect(13, 12, 1, 3); });
  const water = new THREE.MeshStandardMaterial({ map: pixTex(['#3c7bd9', '#3570cc', '#4488e0', '#2f66bf'], 20), transparent: true, opacity: 0.85, roughness: 0.15, metalness: 0.1 });
  const glass = new THREE.MeshStandardMaterial({ map: pixTex(['#dff3ff', '#cfeaff', '#ffffff'], 21, 16, function gl(g, n) { g.clearRect(2, 2, n - 4, n - 4); g.fillStyle = 'rgba(200,235,255,0.25)'; g.fillRect(2, 2, n - 4, n - 4); }), transparent: true, opacity: 0.9, roughness: 0.1 });
  const cobble = PM(['#7a7d82', '#909398', '#65686d', '#a3a6ab', '#56595e'], 22, {}, function cb(g, n, r) { g.fillStyle = '#4a4c50'; for (let i = 0; i < 10; i++) g.fillRect(Math.floor(r() * n), Math.floor(r() * n), 2, 1); });
  const asphalt = PM(['#3d4148', '#353940', '#454951', '#2f3239'], 23);
  return { grassTop, dirt, grassSide, stone, sand, log, logTop, leaves, planks, water, glass, cobble, asphalt };
}
const BOXG = new THREE.BoxGeometry(1, 1, 1);
// instanced block layer: list of [x,y,z] centers, size s; mats = single or array(6)
export function blockLayer(list, s, mats, cast = true) {
  const m = new THREE.InstancedMesh(BOXG, mats, Math.max(1, list.length));
  const o = new THREE.Object3D();
  list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.count = list.length; m.castShadow = cast; m.receiveShadow = true; m.userData.keep = true; m.userData.list = list; m.userData.s = s;
  m.frustumCulled = false; return m;
}

// ---------------------------------------------------------------- voxelizer (smooth -> cubes)
const _v = new THREE.Vector3(), _inv = new THREE.Matrix4(), _box = new THREE.Box3();
function insideMesh(mesh, wp) {
  _inv.copy(mesh.matrixWorld).invert(); _v.copy(wp).applyMatrix4(_inv);
  const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox;
  if (_v.x < b.min.x || _v.x > b.max.x || _v.y < b.min.y || _v.y > b.max.y || _v.z < b.min.z || _v.z > b.max.z) return false;
  const gb = mesh.userData.gable; // triangle prism: base width w at y=0 to apex at y=h (x centered), extruded along z
  if (gb) { const half = gb.w / 2 * (1 - _v.y / gb.h); return Math.abs(_v.x) <= half; }
  if (mesh.userData.round) { const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, rx = (b.max.x - b.min.x) / 2, rz = (b.max.z - b.min.z) / 2; return ((_v.x - cx) / rx) ** 2 + ((_v.z - cz) / rz) ** 2 <= 1.05; }
  if (mesh.userData.roundZ) { const cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2, rx = (b.max.x - b.min.x) / 2, ry = (b.max.y - b.min.y) / 2; return ((_v.x - cx) / rx) ** 2 + ((_v.y - cy) / ry) ** 2 <= 1.05; }
  return true;
}
// returns a Group holding an InstancedMesh with per-instance colors; .userData.set(k, t) animates a pop-in
export function voxelize(src, cell = 0.5, seed = 3) {
  src.updateMatrixWorld(true);
  const pinv = src.matrixWorld.clone().invert();
  const cells = new Map();
  const meshes = []; src.traverse((o) => { if (o.isMesh && !o.userData.novox && o.visible) meshes.push(o); });
  for (const me of meshes) {
    me.geometry.computeBoundingBox(); _box.copy(me.geometry.boundingBox).applyMatrix4(me.matrixWorld).applyMatrix4(pinv);
    const c = me.userData.vcol || (me.material.color ? '#' + me.material.color.getHexString() : '#cccccc');
    const i0 = Math.floor(_box.min.x / cell), i1 = Math.ceil(_box.max.x / cell), j0 = Math.floor(_box.min.y / cell), j1 = Math.ceil(_box.max.y / cell), k0 = Math.floor(_box.min.z / cell), k1 = Math.ceil(_box.max.z / cell);
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) {
      const wp = new THREE.Vector3((i + 0.5) * cell, (j + 0.5) * cell, (k + 0.5) * cell).applyMatrix4(src.matrixWorld);
      if (insideMesh(me, wp)) cells.set(i + ',' + j + ',' + k, c);
    }
  }
  const keys = [...cells.keys()].filter((key) => { const [i, j, k] = key.split(',').map(Number); return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, d]) => !cells.has(i + a + ',' + (j + b) + ',' + (k + d))); });
  const r = rng(seed);
  const im = new THREE.InstancedMesh(BOXG, new THREE.MeshStandardMaterial({ map: NOISE(), roughness: 0.85 }), Math.max(1, keys.length));
  const T = [], O = [], col = new THREE.Color();
  keys.forEach((key, n) => { const [i, j, k] = key.split(',').map(Number); T.push([(i + 0.5) * cell, (j + 0.5) * cell, (k + 0.5) * cell]); O.push([(r() - 0.5) * 6, 2 + r() * 6, (r() - 0.5) * 6, r() * 0.35]); col.set(cells.get(key)); col.offsetHSL(0, 0, (r() - 0.5) * 0.06); im.setColorAt(n, col); });
  im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
  const g = new THREE.Group(); g.add(im); g.position.copy(src.position); g.rotation.copy(src.rotation); g.scale.copy(src.scale);
  g.userData.keep = true;
  const o = new THREE.Object3D();
  g.userData.set = (k) => {
    for (let n = 0; n < T.length; n++) {
      const [ox, oy, oz, dl] = O[n]; const q = Math.max(0, Math.min(1, (k - dl) / 0.65)); const e = 1 - Math.pow(1 - q, 3);
      o.position.set(T[n][0] + ox * (1 - e), T[n][1] + oy * (1 - e), T[n][2] + oz * (1 - e)); o.scale.setScalar(cell * 0.985 * (q > 0 ? Math.min(1, 0.3 + e) : 0)); o.rotation.set((1 - e) * ox, (1 - e) * oz, 0); o.updateMatrix(); im.setMatrixAt(n, o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  g.userData.set(1); g.userData.count = T.length;
  return g;
}
// a thing that can turn from smooth into cubes: k in 0..1 (0 smooth, 1 cubes)
export function glitchable(parent, smooth, cell = 0.5, seed = 3) {
  parent.add(smooth);
  const vox = voxelize(smooth, cell, seed); parent.add(vox); vox.visible = false;
  return {
    smooth, vox,
    set(k, t = 0) {
      smooth.visible = k < 0.5;
      if (smooth.visible) { const j = k > 0.05 ? (Math.sin(t * 90) > 0 ? 0.25 * k : -0.25 * k) : 0; smooth.position.x = smooth.userData.px ?? (smooth.userData.px = smooth.position.x); smooth.position.x += j; }
      const vx = this.vox; vx.visible = k > 0.3; if (vx.visible) vx.userData.set(Math.min(1, (k - 0.3) / 0.7 * 1.35));
    },
  };
}

// ---------------------------------------------------------------- glitch FX (neon cubes + shimmer)
const NEON = ['#ff3df2', '#3df5ff', '#7dff3d', '#ffe53d', '#8a5bff', '#ffffff'];
export function glitchCloud(n = 260, seed = 9) {
  const im = new THREE.InstancedMesh(BOXG, new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95 }), n);
  const r = rng(seed), col = new THREE.Color(); const P = [];
  for (let i = 0; i < n; i++) { col.set(NEON[Math.floor(r() * NEON.length)]); im.setColorAt(i, col); P.push([r(), r(), r(), r(), r()]); }
  im.frustumCulled = false; im.userData.keep = true; im.userData.P = P;
  const o = new THREE.Object3D();
  // shape: fn(i, rnd[]) -> [x,y,z,scale]
  im.userData.update = (t, shape) => { for (let i = 0; i < n; i++) { const s = shape(i, P[i], t); if (!s) { o.scale.setScalar(0); } else { o.position.set(s[0], s[1], s[2]); o.scale.setScalar(s[3]); o.rotation.set(0, 0, 0); } o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true; };
  return im;
}
// glitch rift (vertical portal): neon cube frame + window into another world
export function rift(w, h, inner) {
  const g = new THREE.Group(); g.userData.keep = true;
  const win = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: inner, toneMapped: false, side: THREE.DoubleSide, fog: false }));
  win.position.y = h / 2; g.add(win);
  const cl = glitchCloud(220, 4); g.add(cl);
  const hl = halo(Math.max(w, h) * 2.2, glowTex('rgba(255,160,255,0.9)', 'rgba(80,220,255,0.35)')); hl.position.y = h / 2; hl.material.opacity = 0.55; g.add(hl);
  g.userData.update = (t, open = 1) => {
    win.scale.set(Math.max(0.001, open), Math.max(0.001, open), 1); win.position.y = h / 2;
    cl.userData.update(t, (i, p) => { if (p[4] > open + 0.05) return null; const per = 2 * (w + h); let d = ((p[0] * per) + t * (2 + p[1] * 3) * (p[2] > 0.5 ? 1 : -1)) % per; if (d < 0) d += per; let x, y; if (d < w) { x = -w / 2 + d; y = 0; } else if (d < w + h) { x = w / 2; y = d - w; } else if (d < 2 * w + h) { x = w / 2 - (d - w - h); y = h; } else { x = -w / 2; y = h - (d - 2 * w - h); } const j = (Math.sin(t * 17 + i) > 0.6 ? 0.6 : 0) * (p[3] - 0.5); return [x * open + j, (y - h / 2) * open + h / 2 + (p[3] - 0.5) * 1.2, (p[1] - 0.5) * 0.8, (0.25 + p[3] * 0.6) * (0.6 + 0.4 * Math.sin(t * 9 + i)) * open]; });
    hl.scale.setScalar(Math.max(w, h) * 2.2 * (0.9 + 0.1 * Math.sin(t * 7)) * open);
  };
  return g;
}

// ---------------------------------------------------------------- props (smooth Roblox style)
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
export function mailbox(color = '#2f6fd6') {
  const g = new THREE.Group();
  g.add(at(rbox(0.3, 3, 0.3, M('#6a4a2a'), 0.05), 0, 1.5, 0));
  const bx = at(rbox(1.0, 1.0, 1.8, M(color, { roughness: 0.4, metalness: 0.3 }), 0.35), 0, 3.4, 0); g.add(bx);
  g.add(at(rbox(0.08, 0.8, 0.2, M('#e8423f'), 0.02), 0.55, 3.7, 0.3));
  return g;
}
export function stopSign() {
  const g = new THREE.Group();
  g.add(at(rbox(0.25, 7, 0.25, M('#9aa0a8', { metalness: 0.5 }), 0.05), 0, 3.5, 0));
  const t = textTex(256, 256, null, [['STOP', 82, '#ffffff', 0.54]]);
  const oct = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.15, 8), M('#d62828', { roughness: 0.5 })); oct.rotation.set(Math.PI / 2, Math.PI / 8, 0); oct.position.set(0, 7.2, 0.15); oct.userData.roundZ = true; oct.castShadow = true; g.add(oct);
  const p = plane(2.4, 2.4, t, { transparent: true }); p.position.set(0, 7.2, 0.24); p.userData.novox = true; g.add(p);
  return g;
}
export function cat(color = '#f29a3a') {
  const g = new THREE.Group(); const m = M(color, { roughness: 0.9 }), w = M('#ffffff');
  g.add(at(rbox(0.9, 0.8, 1.6, m, 0.3), 0, 0.75, 0));
  const hd = new THREE.Group(); hd.position.set(0, 1.35, 0.85); g.add(hd); g.userData.head = hd;
  hd.add(at(rbox(0.95, 0.85, 0.85, m, 0.3), 0, 0, 0));
  hd.add(at(rbox(0.28, 0.35, 0.12, m, 0.05), -0.3, 0.52, 0, 0, 0, 0.2)); hd.add(at(rbox(0.28, 0.35, 0.12, m, 0.05), 0.3, 0.52, 0, 0, 0, -0.2));
  const eye = M('#1a1a1a'); hd.add(at(rbox(0.14, 0.2, 0.05, eye, 0.03), -0.2, 0.08, 0.43)); hd.add(at(rbox(0.14, 0.2, 0.05, eye, 0.03), 0.2, 0.08, 0.43));
  hd.add(at(rbox(0.3, 0.2, 0.08, w, 0.06), 0, -0.18, 0.42)); hd.add(at(rbox(0.1, 0.07, 0.06, M('#ff8fa8'), 0.02), 0, -0.08, 0.47));
  for (const [x, z] of [[-0.3, 0.55], [0.3, 0.55], [-0.3, -0.55], [0.3, -0.55]]) g.add(at(rbox(0.25, 0.5, 0.25, m, 0.08), x, 0.25, z));
  const tl = at(rbox(0.2, 1.2, 0.2, m, 0.08), 0, 1.3, -0.85, -0.4); g.add(tl); g.userData.tail = tl;
  return g;
}
export function pixelCat() {
  const outer = new THREE.Group(); const g = new THREE.Group(); outer.add(g);
  const tab = PM(['#f0a43a', '#eaa035', '#f5b048', '#e8982e', '#f7b955'], 41, {}, function tabby(c, n, r) { c.fillStyle = '#c9742a'; for (let y = 1; y < n; y += 4) for (let x = 0; x < n; x++) if (r() > 0.25) c.fillRect(x, y + (r() > 0.7 ? 1 : 0), 1, 1); c.fillStyle = '#d98a30'; for (let k = 0; k < 18; k++) c.fillRect(Math.floor(r() * n), Math.floor(r() * n), 1, 1); });
  const pale = PM(['#f7c873', '#f3c06a', '#fad282'], 42);
  const paw = PM(['#f0a43a', '#eaa035'], 43, {}, function pw(c, n) { c.fillStyle = '#f4f4f0'; c.fillRect(0, n * 0.6, n, n); c.fillStyle = '#dedcd6'; c.fillRect(0, n * 0.6, n, 1); });
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(BOXG, m); b.scale.set(w, h, d); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  box(0.85, 0.8, 1.9, tab, 0, 1.0, -0.1);                           // body
  for (const [x, z] of [[-0.26, 0.6], [0.26, 0.6], [-0.26, -0.8], [0.26, -0.8]]) box(0.3, 0.62, 0.3, paw, x, 0.31, z); // legs + white paws
  const hd = new THREE.Group(); hd.position.set(0, 1.3, 1.1); g.add(hd); outer.userData.head = hd;
  const hb = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(BOXG, m); b.scale.set(w, h, d); b.position.set(x, y, z); hd.add(b); return b; };
  hb(0.95, 0.8, 0.8, tab, 0, 0, 0);                                  // head
  hb(0.55, 0.32, 0.22, pale, 0, -0.22, 0.48);                         // muzzle
  hb(0.16, 0.1, 0.04, M('#ff8fa8'), 0, -0.12, 0.6);                    // nose
  for (const sx of [-1, 1]) {
    hb(0.24, 0.2, 0.24, tab, sx * 0.3, 0.5, -0.12);                   // ears
    hb(0.22, 0.2, 0.04, M('#4fbf3a', { emissive: '#1f5a14', emissiveIntensity: 0.25 }), sx * 0.24, 0.1, 0.41); // green eyes
    hb(0.08, 0.2, 0.05, M('#141414'), sx * 0.2, 0.1, 0.42);            // pupils
    hb(0.08, 0.08, 0.05, M('#f4f4f0'), sx * 0.42, 0.1, 0.405);          // white corner
  }
  const tl = new THREE.Group(); tl.position.set(0, 1.3, -1.0); tl.rotation.x = -0.9; g.add(tl); outer.userData.tail = tl;
  const t1 = new THREE.Mesh(BOXG, tab); t1.scale.set(0.16, 0.16, 1.0); t1.position.set(0, 0, -0.5); tl.add(t1);
  const t2 = new THREE.Mesh(BOXG, tab); t2.scale.set(0.16, 0.16, 0.6); t2.position.set(0, 0.25, -1.2); t2.rotation.x = 0.7; tl.add(t2);
  const tip = new THREE.Mesh(BOXG, M('#f4f0e6')); tip.scale.set(0.17, 0.17, 0.2); tip.position.set(0, 0.45, -1.42); tip.rotation.x = 0.7; tl.add(tip);
  outer.userData.set = (k) => { const p = Math.min(1, k); const s = p < 1 ? Math.max(0.01, p * (1 + 0.5 * Math.sin(p * Math.PI))) : 1; g.scale.set(s, s, s); };
  return outer;
}
export function cone() { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 12), M('#ff7a1a', { roughness: 0.6 })); c.position.y = 0.95; c.castShadow = true; c.userData.round = true; g.add(c); g.add(at(rbox(1.3, 0.16, 1.3, M('#ff7a1a'), 0.05), 0, 0.08, 0)); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.42, 0.3, 12), M('#ffffff')); s.position.y = 0.95; g.add(s); return g; }
export function familyCar(color = '#e8423f') {
  const g = new THREE.Group(); const body = M(color, { roughness: 0.35, metalness: 0.4 }), gl = M('#1a2740', { roughness: 0.1, metalness: 0.6 });
  g.add(at(rbox(4.2, 1.6, 8.4, body, 0.45), 0, 1.4, 0)); g.add(at(rbox(3.8, 1.5, 4.6, body, 0.5), 0, 2.85, -0.6));
  g.add(at(rbox(3.86, 1.1, 4.0, gl, 0.3), 0, 2.9, -0.6));
  for (const [x, z] of [[-2, 2.7], [2, 2.7], [-2, -2.7], [2, -2.7]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.6, 16), M('#18181a')); w.rotation.z = Math.PI / 2; w.position.set(x, 0.85, z); w.castShadow = true; g.add(w); }
  for (const x of [-1.4, 1.4]) g.add(at(rbox(0.8, 0.4, 0.1, mat('#fff6d8', { emissive: '#fff1b0', emissiveIntensity: 0.6 }), 0.1), x, 1.6, 4.22));
  return g;
}
export function box(r, c = '#c8945a') { const s = 1 + r() * 0.6; const g = new THREE.Group(); g.add(at(rbox(s * 1.3, s, s, M(c, { roughness: 1 }), 0.06), 0, s / 2, 0)); g.add(at(rbox(s * 1.32, 0.05, 0.3, M('#d9c08a'), 0.01), 0, s + 0.01, 0)); return g; }
function swing() { const g = new THREE.Group(); const m = M('#e8423f'); for (const x of [-3, 3]) { g.add(at(rbox(0.3, 6, 0.3, m, 0.05), x, 3, -1, 0.2)); g.add(at(rbox(0.3, 6, 0.3, m, 0.05), x, 3, 1, -0.2)); } g.add(at(rbox(6.4, 0.35, 0.35, m, 0.05), 0, 5.8, 0)); for (const x of [-1.4, 1.4]) { g.add(at(rbox(0.08, 3.6, 0.08, M('#555'), 0.01), x - 0.5, 4, 0)); g.add(at(rbox(0.08, 3.6, 0.08, M('#555'), 0.01), x + 0.5, 4, 0)); g.add(at(rbox(1.3, 0.15, 0.6, M('#2f6fd6'), 0.04), x, 2.2, 0)); } return g; }
function slide() { const g = new THREE.Group(); g.add(at(rbox(2.5, 0.3, 2.5, M('#ffd23f'), 0.05), 0, 4, 0)); for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) g.add(at(rbox(0.3, 4, 0.3, M('#2f6fd6'), 0.05), x, 2, z)); g.add(at(rbox(2, 0.25, 6.5, M('#3dbf6a'), 0.08), 0, 2.1, 4.2, 0.6)); g.add(at(rbox(1.6, 0.2, 3.6, M('#8a8a8a'), 0.04), 0, 2.2, -3, -0.9)); return g; }
function bench() { const g = new THREE.Group(); const w = M('#9a6a3e'); g.add(at(rbox(4, 0.3, 1.2, w, 0.06), 0, 1.4, 0)); g.add(at(rbox(4, 1, 0.25, w, 0.06), 0, 2.2, -0.55)); for (const x of [-1.7, 1.7]) g.add(at(rbox(0.25, 1.4, 1.0, M('#3b3f46'), 0.04), x, 0.7, 0)); return g; }
function school() {
  const g = new THREE.Group(); const br = M('#c0583a', { roughness: 0.9 });
  g.add(at(rbox(44, 14, 18, br, 0.2), 0, 7, 0)); g.add(at(rbox(14, 20, 18.4, M('#b04a30', { roughness: 0.9 }), 0.2), 0, 10, 0));
  g.add(at(rbox(46, 0.8, 20, M('#e8e2d6'), 0.1), 0, 14.2, 0)); g.add(at(rbox(15, 0.8, 19.6, M('#e8e2d6'), 0.1), 0, 20.2, 0));
  const wm = mat('#ffe6a0', { emissive: '#ffb347', emissiveIntensity: 0.5, roughness: 0.3 });
  for (let x = -19; x <= 19; x += 4.5) if (Math.abs(x) > 8) for (const y of [4, 10]) g.add(at(rbox(2.6, 3, 0.3, wm, 0.05), x, y, 9.1));
  g.add(at(rbox(5, 6, 0.3, M('#2a4a7a'), 0.08), 0, 3, 9.25));
  const sg = plane(11, 2.4, textTex(880, 192, '#f3efe4', [['SCHOOL', 140, '#2a4a7a', 0.56]], { r: 20, border: '#2a4a7a', bw: 10 })); sg.position.set(0, 16.5, 9.3); g.add(sg);
  const fl = new THREE.Group(); fl.position.set(18, 0, 12); fl.add(at(rbox(0.3, 16, 0.3, M('#cfd3d8'), 0.05), 0, 8, 0)); fl.add(at(rbox(4, 2.5, 0.1, M('#3d7bd9'), 0.02), 2, 14.5, 0)); g.add(fl);
  return g;
}
function clockTower() {
  const g = new THREE.Group();
  g.add(at(rbox(10, 34, 10, M('#d9d2c3', { roughness: 0.9 }), 0.2), 0, 17, 0)); g.add(at(rbox(11.5, 1, 11.5, M('#a89c88'), 0.1), 0, 34.5, 0));
  const rf = new THREE.Mesh(new THREE.ConeGeometry(8, 9, 4), M('#5a3a6a')); rf.rotation.y = Math.PI / 4; rf.position.y = 39.5; rf.castShadow = true; g.add(rf);
  const ct = canvasTex(512, 256, () => {}); const cp = plane(8, 4, ct, { emissive: '#ffffff', emissiveMap: ct, emissiveIntensity: 1.2 }); cp.position.set(0, 28, 5.16); cp.userData.keep = true; cp.material.toneMapped = false; g.add(cp);
  g.add(at(rbox(8.8, 4.8, 0.4, M('#2a2a32'), 0.1), 0, 28, 4.9));
  g.userData.clock = ct; return g;
}
export function drawClock(tex, txt, col = '#ff3b3b', bg = '#0a0a10') {
  redraw(tex, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.font = `${Math.floor(h * 0.78)}px Silkscreen`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 18; g.fillStyle = col; g.fillText(txt, w / 2, h * 0.55); });
}
function fence(len, c = '#ffffff') {
  const g = new THREE.Group();
  for (let x = -len / 2; x <= len / 2 + 0.01; x += 1.2) g.add(at(rbox(0.4, 2.2, 0.25, M(c), 0.06), x, 1.1, 0));
  g.add(at(rbox(len, 0.25, 0.2, M(c), 0.04), 0, 1.6, 0.05)); g.add(at(rbox(len, 0.25, 0.2, M(c), 0.04), 0, 0.7, 0.05));
  return g;
}

// ---------------------------------------------------------------- cast
export const CAST = {
  me: { skin: '#a8714c', shirt: '#22b5a5', pants: '#2d3550', shoes: '#f2f2f2', hair: 'curly', hairColor: '#1c120c', hood: true, decal: 'hoodie', face: { browColor: '#1c120c' } },
  jayden: { skin: '#a8714c', shirt: '#ffcc2e', sleeves: 'short', pants: '#3b6fd8', shoes: '#e8423f', socks: '#ffffff', hair: 'capback', hatColor: '#e8423f', hairColor: '#1c120c', face: { blush: true, browColor: '#1c120c' } },
  lee: { skin: '#f1d0b0', shirt: '#9b6bd1', pants: '#5a5a7a', shoes: '#6a4a3a', hair: 'bun', hairColor: '#d6d6de', glasses: '#3a2a2a', decal: 'apron', face: { lashes: true, browColor: '#b8b8c0' } },
  mayor: { skin: '#e8b98f', shirt: '#24356a', sleeve: '#24356a', cuff: '#ffffff', pants: '#24356a', shoes: '#111111', hair: 'swoop', hairColor: '#7a5a3a', decal: 'suit', decalColor: '#d62828', beard: '#7a5a3a', face: { thickBrows: true, browColor: '#5a3a22' } },
  mom: { skin: '#a8714c', shirt: '#e86a8a', pants: '#3d405b', shoes: '#ffffff', hair: 'ponytail', hairColor: '#1c120c', face: { lashes: true } },
  dad: { skin: '#a8714c', shirt: '#4a8a4a', pants: '#2d3550', shoes: '#5a3a22', hair: 'buzz', hairColor: '#1c120c', beard: '#1c120c', face: { thickBrows: true } },
};
const SK = ['#f3c9a0', '#e0ac7e', '#a8714c', '#7a4a2e', '#f6d8bc', '#c68a5e'];
const SH = ['#e8423f', '#2f6fd6', '#3dbf6a', '#ffb347', '#9b6bd1', '#ff7ab8', '#22b5a5', '#ffd23f', '#5a6a7a'];
const HAIR = ['messy', 'swoop', 'ponytail', 'bun', 'curly', 'bowl', 'buzz', 'beanie', 'pigtails'];
export function npcCfg(i) { const r = rng(i * 7 + 3); const p = (a) => a[Math.floor(r() * a.length)]; return { skin: p(SK), shirt: p(SH), pants: p(['#2d3550', '#3d405b', '#5a4a3a', '#2a2a2a', '#3b6fd8']), shoes: p(['#ffffff', '#222', '#8a5a34', '#e8423f']), hair: p(HAIR), hairColor: p(['#1c120c', '#4a2c1a', '#d8b060', '#8a4a2a', '#2a2a2a']), hatColor: p(SH), sleeves: r() > 0.5 ? 'short' : undefined, face: { lashes: r() > 0.5, freckles: r() > 0.7 } }; }
export const mk = (cfg, s = 1) => { const c = new Char(cfg); c.root.scale.setScalar(s); return c; };

// pixel face (8x8 grid)
const pfC = new Map();
export function pixFace(expr = 'happy', o = {}) {
  const key = expr + JSON.stringify(o); if (pfC.has(key)) return pfC.get(key);
  const t = canvasTex(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64); const P = (x, y, c) => { g.fillStyle = c; g.fillRect(x * 8, y * 8, 8, 8); };
    const eye = o.eye || '#2a1a10', wh = '#ffffff';
    if (expr === 'shocked') { [1, 5].forEach((x) => { P(x, 2, wh); P(x + 1, 2, wh); P(x, 3, wh); P(x + 1, 3, eye); }); P(3, 5, '#3a1010'); P(4, 5, '#3a1010'); P(3, 6, '#3a1010'); P(4, 6, '#3a1010'); }
    else if (expr === 'sad') { [1, 5].forEach((x) => { P(x, 3, wh); P(x + 1, 3, eye); }); P(1, 2, eye); P(6, 2, eye); P(2, 6, '#3a1010'); P(3, 5, '#3a1010'); P(4, 5, '#3a1010'); P(5, 6, '#3a1010'); if (o.tear) { P(2, 4, '#6ad0ff'); P(2, 5, '#6ad0ff'); } }
    else if (expr === 'fight') { [1, 5].forEach((x) => { P(x, 3, wh); P(x + 1, 3, eye); }); P(1, 2, eye); P(2, 2, eye); P(5, 2, eye); P(6, 2, eye); P(2, 5, '#3a1010'); P(3, 5, '#3a1010'); P(4, 5, '#3a1010'); P(5, 5, '#3a1010'); }
    else if (expr === 'talk') { [1, 5].forEach((x) => { P(x, 2, wh); P(x + 1, 2, eye); P(x, 3, wh); P(x + 1, 3, eye); }); P(2, 5, '#3a1010'); P(3, 5, '#3a1010'); P(4, 5, '#3a1010'); P(5, 5, '#3a1010'); P(3, 6, '#ff7a8a'); P(4, 6, '#ff7a8a'); }
    else { [1, 5].forEach((x) => { P(x, 2, wh); P(x + 1, 2, eye); P(x, 3, wh); P(x + 1, 3, eye); }); P(1, 5, '#3a1010'); P(2, 6, '#3a1010'); P(3, 6, '#3a1010'); P(4, 6, '#3a1010'); P(5, 6, '#3a1010'); P(6, 5, '#3a1010'); }
    if (o.blush) { g.fillStyle = 'rgba(255,90,110,0.55)'; g.fillRect(0, 40, 8, 8); g.fillRect(56, 40, 8, 8); }
  });
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; pfC.set(key, t); return t;
}
// turn a Char into crisp pixel cubes (optionally only some parts, by progress k: parts swap in order)
export function blockify(c, parts = null) {
  const groups = parts ? parts.map((p) => c[p]) : [c.root];
  groups.forEach((grp) => grp.traverse((o) => {
    if (!o.isMesh || o === c.faceMesh || o.userData.bk) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox, sz = new THREE.Vector3(), ct = new THREE.Vector3(); b.getSize(sz); b.getCenter(ct);
    const ng = new THREE.BoxGeometry(sz.x, sz.y, sz.z); ng.translate(ct.x, ct.y, ct.z);
    const hex = o.material.color ? '#' + o.material.color.getHexString() : '#cccccc';
    o.userData.bk = { g0: o.geometry, m0: o.material, g1: ng, m1: new THREE.MeshStandardMaterial({ map: pixTex(palOf(hex), (hex.charCodeAt(2) * 7) % 97, 8), roughness: 0.9, emissive: o.material.emissive ? o.material.emissive.clone() : new THREE.Color(0), emissiveIntensity: o.material.emissiveIntensity || 0 }) };
  }));
  c.pixel = (on, which = null) => { (which ? which.map((p) => c[p]) : groups).forEach((grp) => grp.traverse((o) => { const bk = o.userData.bk; if (!bk) return; o.geometry = on ? bk.g1 : bk.g0; o.material = on ? bk.m1 : bk.m0; })); };
  if (!parts) {
    const blush = !!(c.cfg.face && c.cfg.face.blush);
    c.face = (expr) => { const map = { happy: 'happy', neutral: 'happy', grin: 'happy', shocked: 'shocked', scared: 'shocked', sad: 'sad', cry: 'sad', fight: 'fight', talk: 'talk', hopeful: 'happy' }; const e = map[expr] || 'happy'; const tx = pixFace(e, { blush, tear: expr === 'cry' }); if (c.faceMat.map !== tx) { c.faceMat.map = tx; c.faceMat.needsUpdate = true; } c.expr = expr; return c; };
    c.face('happy');
  }
  return c;
}

// ---------------------------------------------------------------- sky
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
export function buildSets(scene) {
  const S = {};
  const mkSet = (k) => { const g = new THREE.Group(); g.position.set(...OFF[k]); scene.add(g); S[k] = g; return g; };
  S.blk = blockMats();

  // ---------------------------------------------------------- STREET (Maple Street, night)
  const ST = mkSet('street'); const stat = new THREE.Group(); ST.add(stat);
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), M('#4f9a4a', { roughness: 0.95 })); gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; stat.add(gnd);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(700, 12), M('#3a3f4a', { roughness: 0.7 })); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; stat.add(road);
  const road2 = new THREE.Mesh(new THREE.PlaneGeometry(12, 700), M('#3a3f4a', { roughness: 0.7 })); road2.rotation.x = -Math.PI / 2; road2.position.set(40, 0.021, 0); road2.receiveShadow = true; stat.add(road2);
  for (let x = -340; x < 340; x += 8) if (Math.abs(x - 40) > 8) stat.add(at(rbox(4, 0.05, 0.4, M('#ffd23f'), 0.02, false), x, 0.05, 0));
  for (const z of [-7.5, 7.5]) { stat.add(at(rbox(700, 0.3, 3, M('#b9bcc2', { roughness: 0.85 }), 0.05, false), 0, 0.15, z)); }
  stat.add(at(rbox(3, 0.31, 700, M('#b9bcc2'), 0.05, false), 32.5, 0.15, 0)); stat.add(at(rbox(3, 0.31, 700, M('#b9bcc2'), 0.05, false), 47.5, 0.15, 0));
  // houses: north row (z=-22, facing +z) and south row (z=+24, facing -z)
  const HC = [['#f2c6d8', '#7a3a5a'], ['#bfe3ff', '#2f4f8a'], ['#fff1b8', '#a0522d'], ['#c9f2c4', '#2f6a3a'], ['#ffd3a8', '#8a3a2a'], ['#e0d4ff', '#4a3a8a'], ['#ffffff', '#3a3f4a'], ['#ffc8c8', '#7a2a2a']];
  const xs = [-110, -88, -66, -44, -22, 0, 22, 64, 86, 108];
  S.houses = []; S.mailboxes = [];
  let hi = 0;
  for (const side of [-1, 1]) for (const x of xs) {
    const [c, rf] = HC[hi % HC.length]; const hz = side < 0 ? -24 : 24;
    const h = house(c, rf, '#ffffff', 14, 9, 12, hi + 1); h.position.set(x, 0, hz); h.rotation.y = side < 0 ? 0 : Math.PI; ST.add(h);
    let vox = null; if (x <= -22) { vox = voxelize(h, 1.0, hi + 40); ST.add(vox); vox.visible = false; }
    mergeStatic(h);
    S.houses.push({ g: h, x, z: hz, side, vox }); hi++;
    const fz = side < 0 ? -12.5 : 12.5;
    const fl = fence(7, '#ffffff'); fl.position.set(x - 7.5, 0, fz); stat.add(fl); const fr = fence(7, '#ffffff'); fr.position.set(x + 7.5, 0, fz); stat.add(fr);
    stat.add(at(rbox(3.5, 0.12, side < 0 ? 6 : 6, M('#c9c2b4'), 0.03, false), x, 0.06, side * 13.5));
    if (!(x === -22 && side < 0) && !(x === 0 && side < 0)) { const mb = mailbox(['#2f6fd6', '#3dbf6a', '#e8423f', '#3a3f4a'][hi % 4]); mb.position.set(x + 4.5, 0, side * 10); mb.rotation.y = side < 0 ? 0 : Math.PI; stat.add(mb); }
    const tr = tree(0.9 + (hi % 3) * 0.1); tr.position.set(x - 8.5, 0, side * 17); stat.add(tr);
  }
  // our house (x=0 north) + Mrs. Lee (x=-22 north): glitchable mailbox for Mrs Lee
  S.ourHouse = S.houses.find((h) => h.x === 0 && h.side < 0); S.leeHouse = S.houses.find((h) => h.x === -22 && h.side < 0);
  { const mb = mailbox('#2f6fd6'); mb.position.set(4.5, 0, -10); stat.add(mb); }
  { const mb = mailbox('#e8423f'); mb.position.set(-22 + 4.5, 0, -10); S.mailG = glitchable(ST, mb, 0.4, 5); }
  { const sg = stopSign(); sg.position.set(33.6, 0, -10); sg.rotation.y = -0.35; S.stopG = glitchable(ST, sg, 0.35, 6); }
  { // blocky posts (thin posts are lost when voxelized)
    const post = (vox, x, z, cell, top, mat) => { const pg = new THREE.Group(); for (let y = 0; y < top - 0.01; y += cell) { const b = new THREE.Mesh(BOXG, mat); b.scale.set(cell, cell, cell); b.position.set(x, y + cell / 2, z); b.castShadow = true; pg.add(b); } vox.add(pg); const st = vox.userData.set; vox.userData.set = (k) => { st(k); const q = Math.max(0, Math.min(1, k * 1.4)); pg.scale.set(1, Math.max(0.001, q), 1); pg.visible = q > 0; }; };
    post(S.mailG.vox, 0, 0, 0.4, 3.0, PM(['#6a4a2a', '#5a3d22', '#7a5532', '#4e3420'], 51));
    post(S.stopG.vox, 0, 0, 0.35, 6.3, PM(['#9aa0a8', '#8a9098', '#aab0b8', '#7d838b'], 52));
  }
  { const ct = cat('#f29a3a'); ct.position.set(-22, 0.4, -16.6 + 0.0); S.catSmooth = ct; S.catG = glitchable(ST, ct, 0.24, 7); ST.remove(S.catG.vox); const pc = pixelCat(); pc.position.copy(ct.position); pc.rotation.copy(ct.rotation); pc.scale.setScalar(0.8); pc.visible = false; ST.add(pc); S.catG.vox = pc; }
  // porch rocking chair for Mrs Lee
  stat.add(at(rbox(1.8, 1.2, 1.6, M('#9a6a3e'), 0.1), -26, 1.0, -15.6)); stat.add(at(rbox(1.8, 2.2, 0.3, M('#9a6a3e'), 0.08), -26, 2.2, -16.4));
  // lamps
  S.lamps = [];
  for (const x of [-99, -55, -11, 11, 55, 97]) for (const side of [-1, 1]) {
    const lp = lampPost(); lp.position.set(x, 0, side * 9.2); lp.rotation.y = side < 0 ? 0 : Math.PI; stat.add(lp);
    if (side < 0 || Math.abs(x) < 60) { const pl = new THREE.PointLight('#ffe2a0', 60, 26, 1.6); pl.position.set(x, 8.4, side * 7.3); ST.add(pl); S.lamps.push(pl); }
  }
  // park (west)
  const park = new THREE.Group(); park.position.set(-150, 0, -26); ST.add(park);
  { const pg = new THREE.Mesh(new THREE.PlaneGeometry(50, 30), M('#5fb04f')); pg.rotation.x = -Math.PI / 2; pg.position.y = 0.04; pg.receiveShadow = true; park.add(pg); const sw = swing(); sw.position.set(-10, 0, 2); park.add(sw); const sl = slide(); sl.position.set(6, 0, -2); park.add(sl); for (const [x, z] of [[-18, -8], [16, -9], [-20, 8], [19, 7], [0, -11]]) { const tr = tree(1.2); tr.position.set(x, 0, z); park.add(tr); } const b = bench(); b.position.set(-1, 0, 9); park.add(b); }
  S.parkSmooth = park; S.parkVox = voxelize(park, 1.0, 8); ST.add(S.parkVox); S.parkVox.visible = false;
  // school (west, south side)
  const sc = school(); sc.position.set(-150, 0, 34); sc.rotation.y = Math.PI; ST.add(sc); S.schoolSmooth = sc; S.schoolVox = voxelize(sc, 1.2, 9); ST.add(S.schoolVox); S.schoolVox.visible = false;
  // clock tower (behind north row)
  const ctw = clockTower(); ctw.position.set(-6, 0, -70); stat.add(ctw); S.clockTex = ctw.userData.clock; drawClock(S.clockTex, '3:32');
  // background rows / trees for depth
  for (let x = -330; x <= 330; x += 24) for (const z of [-48, 52, -120, 120]) { const tr = tree(1.1 + ((x / 24 + z) % 3) * 0.15); tr.position.set(x + (z % 7), 0, z); stat.add(tr); }
  for (let x = -300; x <= 300; x += 30) for (const z of [-84, 88]) { if (Math.abs(x + 6) < 16 && z < 0) continue; const h = house(HC[Math.abs(x / 30 + z) % 8][0], HC[Math.abs(x / 30) % 8][1], '#fff', 13, 8, 11, Math.abs(x + z)); h.position.set(x, 0, z); h.rotation.y = z < 0 ? 0 : Math.PI; stat.add(h); }
  mergeStatic(stat);
  // voxel ground layers (grass / road / sidewalk) for the spreading glitch
  {
    const C = 2, grass = [], road = [], walk = [];
    for (let x = -199; x <= 199; x += C) for (let z = -59; z <= 59; z += C) {
      const p = [x, 0.3 - C / 2, z];
      if (Math.abs(z) < 6 || Math.abs(x - 40) < 6) road.push(p); else if (Math.abs(z) < 9.2 || Math.abs(x - 40) < 9.2) walk.push(p); else grass.push(p);
    }
    const B = S.blk;
    S.gGrass = blockLayer(grass, C, [B.grassSide, B.grassSide, B.grassTop, B.dirt, B.grassSide, B.grassSide], false);
    S.gRoad = blockLayer(road, C, B.asphalt, false); S.gWalk = blockLayer(walk, C, B.cobble, false);
    [S.gGrass, S.gRoad, S.gWalk].forEach((m) => ST.add(m));
  }
  S.cones = []; { for (let i = 0; i < 9; i++) { const c = cone(); c.position.set(-30, 0, -10 + i * 2.5); S.cones.push(glitchable(ST, c, 0.3, 20 + i)); } }
  S.cars = []; { const cc = ['#e8423f', '#2f6fd6', '#ffffff', '#3dbf6a', '#ffb347']; [[30, 3.4, 0], [64, 3.4, 0], [86, -3.4, Math.PI], [108, 3.4, 0], [22, -3.4, Math.PI]].forEach(([x, z, ry], i) => { const c = familyCar(cc[i]); c.rotation.y = Math.PI / 2 + ry; c.position.set(x, 0, z); ST.add(c); S.cars.push(c); }); }
  S.boxes = []; { const r = rng(5); for (let i = 0; i < 14; i++) { const b = box(r); ST.add(b); S.boxes.push(b); } }
  S.sky = skyDome(); ST.add(S.sky); S.stars = starField(); ST.add(S.stars);
  S.moon = halo(140, glowTex('rgba(255,255,245,1)', 'rgba(180,200,255,0.35)')); S.moon.position.set(160, 260, -620); ST.add(S.moon);
  S.moonDisk = new THREE.Mesh(new THREE.CircleGeometry(16, 32), new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false, toneMapped: false })); S.moonDisk.position.copy(S.moon.position); S.moonDisk.lookAt(0, 0, 0); S.moonDisk.userData.keep = true; ST.add(S.moonDisk);
  S.cloudG = glitchCloud(420, 31); ST.add(S.cloudG);
  // rift (yard portal) showing sunny block world
  const riftTex = canvasTex(256, 384, (g, w, h) => { const sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#5fb8ff'); sk.addColorStop(1, '#bfe6ff'); g.fillStyle = sk; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe94a'; g.fillRect(150, 40, 44, 44); g.fillStyle = '#ffffff'; g.fillRect(30, 70, 60, 14); g.fillRect(40, 60, 30, 10); const r = rng(2); for (let x = 0; x < w; x += 16) { const hh = 230 + Math.floor(Math.sin(x * 0.03) * 30 + r() * 10); g.fillStyle = '#5fbf3c'; g.fillRect(x, hh, 16, 16); g.fillStyle = '#8a5a34'; g.fillRect(x, hh + 16, 16, h); } g.fillStyle = '#6b4a2b'; g.fillRect(60, 170, 16, 64); g.fillStyle = '#2f8f2a'; g.fillRect(36, 130, 64, 48); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 1); for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 1, h); });
  riftTex.magFilter = THREE.NearestFilter; S.riftTex = riftTex;
  S.rift = rift(7, 10, riftTex); S.rift.position.set(0, 0.3, -14.2); ST.add(S.rift); S.rift.visible = false;
  S.riftLight = new THREE.PointLight('#c78bff', 0, 30, 1.5); S.riftLight.position.set(0, 5, -12); ST.add(S.riftLight);

  // ---------------------------------------------------------- ROOM (bedroom, night)
  const RM = mkSet('room'); const rs = new THREE.Group(); RM.add(rs);
  const wallTex = canvasTex(256, 256, (g) => { g.fillStyle = '#3d5a8a'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#466498'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 14, 256); g.fillStyle = 'rgba(255,230,120,0.5)'; const r = rng(4); for (let i = 0; i < 12; i++) { const x = r() * 256, y = r() * 256; g.fillRect(x, y, 6, 6); } }); wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(4, 2);
  const wm = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 26), M('#a8784a', { roughness: 0.6 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; rs.add(floor);
  for (let x = -14; x <= 14; x += 2.2) rs.add(at(rbox(0.06, 0.02, 26, M('#8a6038'), 0.01, false), x, 0.01, 0));
  // back wall with window hole (x -3..3, y 5..12)
  rs.add(at(rbox(12, 16, 0.6, wm, 0.02), -9, 8, -10)); rs.add(at(rbox(12, 16, 0.6, wm, 0.02), 9, 8, -10));
  rs.add(at(rbox(6, 3.2, 0.6, wm, 0.02), 0, 1.6, -10)); rs.add(at(rbox(6, 5.6, 0.6, wm, 0.02), 0, 13.2, -10));
  rs.add(at(rbox(0.6, 16, 26, wm, 0.02), -15, 8, 3)); rs.add(at(rbox(0.6, 16, 26, wm, 0.02), 15, 8, 3)); rs.add(at(rbox(30, 0.6, 26, M('#f2ead8'), 0.02), 0, 16, 3));
  const wf = M('#ffffff'); rs.add(at(rbox(6.8, 0.5, 1.4, wf, 0.08), 0, 3.2, -9.6)); rs.add(at(rbox(6.8, 0.4, 0.9, wf, 0.06), 0, 10.4, -9.8)); for (const x of [-3.2, 3.2]) rs.add(at(rbox(0.4, 7.4, 0.9, wf, 0.06), x, 6.8, -9.8));
  S.roomWin = []; for (const s of [-1, 1]) { const pv = new THREE.Group(); pv.position.set(s * 3, 6.8, -9.8); RM.add(pv); const lf = at(rbox(3, 7, 0.2, M('#cfe6ff', { transparent: true, opacity: 0.35, roughness: 0.1 }), 0.03), -s * 1.5, 0, 0); pv.add(lf); for (const [w, h, x, y] of [[3, 0.25, 0, 3.4], [3, 0.25, 0, -3.4], [0.25, 7, -s * 1.4, 0], [0.25, 7, s * 1.4, 0], [3, 0.18, 0, 0]]) lf.add(at(rbox(w, h, 0.28, wf, 0.03), x, y, 0)); S.roomWin.push({ pv, s }); }
  S.curtains = []; for (const s of [-1, 1]) { const c = at(rbox(2.4, 8.2, 0.3, M('#e8b23a', { roughness: 1 }), 0.12), s * 4.6, 6.9, -9.2); RM.add(c); S.curtains.push(c); }
  // outside view (painted night yard) + optional pixel patch
  const yardTex = canvasTex(1024, 768, () => {}); S.yardTex = yardTex;
  const yd = plane(46, 34, yardTex, { emissive: '#ffffff', emissiveMap: yardTex, emissiveIntensity: 0.55 }); yd.position.set(0, 6.5, -26); yd.material.fog = false; RM.add(yd);
  // beds
  const bed = (x, blanket, pillow) => { const g = new THREE.Group(); g.add(at(rbox(6, 1.6, 10, M('#8a5a34'), 0.15), 0, 0.8, 0)); g.add(at(rbox(6.4, 3.6, 0.6, M('#8a5a34'), 0.15), 0, 1.8, -5.1)); g.add(at(rbox(5.6, 0.9, 9.4, M('#f6f2ea'), 0.3), 0, 2.0, 0.1)); g.add(at(rbox(3.6, 0.8, 1.8, M(pillow), 0.35), 0, 2.7, -3.8)); const bl = at(rbox(5.9, 0.6, 6.4, M(blanket, { roughness: 1 }), 0.25), 0, 2.55, 1.5); g.add(bl); g.position.set(x, 0, -3.5); rs.add(g); g.userData.bl = bl; return g; };
  bed(-8.5, '#22b5a5', '#ffffff'); S.jBed = bed(8.5, '#ffcc2e', '#ffffff');
  // tossed blanket on jayden bed
  S.jBlanket = at(rbox(5.4, 0.5, 4.5, M('#ffcc2e', { roughness: 1 }), 0.25), 9.5, 2.6, 2.6, 0, 0.4, 0.15); RM.add(S.jBlanket);
  // nightstand + clock
  rs.add(at(rbox(3, 3, 2.4, M('#6e4a2e'), 0.12), -4.6, 1.5, -8.2));
  const ck = canvasTex(256, 128, () => {}); S.roomClock = ck; drawClock(ck, '3:33');
  const ckm = at(rbox(1.9, 1, 0.9, M('#1a1a20'), 0.15), -4.6, 3.5, -8.2); rs.add(ckm); const ckp = plane(1.6, 0.8, ck, { emissive: '#ffffff', emissiveMap: ck, emissiveIntensity: 1.4 }); ckp.material.toneMapped = false; ckp.position.set(-4.6, 3.5, -7.74); RM.add(ckp);
  S.clockLight = new THREE.PointLight('#ff3b3b', 6, 6, 1.5); S.clockLight.position.set(-4.6, 3.6, -7); RM.add(S.clockLight);
  // posters, rug, toys
  const pst = (txt, bg, fg, x, y, z, ry) => { const p = plane(3.2, 4.4, textTex(320, 440, bg, [[txt[0], 70, fg, 0.36], [txt[1], 54, fg, 0.62]], { border: '#ffffff', bw: 12 })); p.position.set(x, y, z); p.rotation.y = ry; rs.add(p); };
  pst(['GAME', 'NIGHT'], '#8a4fff', '#ffe53d', -14.6, 9, -3, Math.PI / 2); pst(['BLOCK', 'BUILDER'], '#3dbf6a', '#ffffff', 14.6, 9, -3, -Math.PI / 2); pst(['DREAM', 'BIG'], '#e8423f', '#ffffff', -9, 10.5, -9.6, 0);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(5, 32), M('#e86a8a', { roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.03, 4); rug.receiveShadow = true; rs.add(rug);
  rs.add(at(rbox(1.6, 0.5, 1.0, M('#222'), 0.2), 2, 0.3, 5, 0, 0.6)); rs.add(at(rbox(1.2, 1.2, 1.2, M('#3dbf6a'), 0.05), -2, 0.6, 6)); rs.add(at(rbox(1.2, 1.2, 1.2, M('#2f6fd6'), 0.05), -1.4, 1.8, 6.2, 0, 0.4));
  // sign on window: DON'T LOOK
  const dl = plane(2.2, 1.1, textTex(440, 220, '#ffe53d', [["DON'T", 74, '#111', 0.33], ['LOOK!', 74, '#e8423f', 0.75]], { r: 16 })); dl.position.set(-1.5, 4.5, -9.62); RM.add(dl);
  S.roomLamp = new THREE.PointLight('#ffcf8a', 18, 30, 1.4); S.roomLamp.position.set(-10, 10, 4); RM.add(S.roomLamp);
  S.moonBeam = new THREE.SpotLight('#a8c4ff', 220, 60, 0.5, 0.6, 1.2); S.moonBeam.position.set(0, 14, -22); S.moonBeam.target.position.set(0, 0, 4); RM.add(S.moonBeam); RM.add(S.moonBeam.target); S.moonBeam.castShadow = false;
  mergeStatic(rs);

  // ---------------------------------------------------------- BLOCK WORLD (day)
  const BW = mkSet('block'); const B = S.blk; const C = 2.4; S.C = C;
  const N = 56; // half-size in cells
  const Hf = (i, j) => { const x = i * C, z = j * C; let h = 3 + 2.2 * Math.sin(x * 0.035) + 2.0 * Math.cos(z * 0.03 + 1) + 1.2 * Math.sin((x + z) * 0.06); h += 7 * Math.exp(-((x - 0) ** 2 + (z + 0) ** 2) / 900); h -= 5 * Math.exp(-((x - 60) ** 2 + (z - 45) ** 2) / 600); return Math.round(h); };
  S.bH = Hf;
  const WL = 2; // water level (cells)
  const top = [], side = [], dirt = [], sand = [], water = [], stone = [];
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    const h = Hf(i, j); const nb = Math.min(Hf(i + 1, j), Hf(i - 1, j), Hf(i, j + 1), Hf(i, j - 1));
    const x = i * C, z = j * C;
    const isSand = h <= WL + 1 && h >= WL - 1;
    (h <= WL ? sand : isSand ? sand : top).push([x, h * C - C / 2, z]);
    for (let k = h - 1; k >= Math.min(h - 1, nb) && k >= h - 4; k--) ((h - k) > 2 ? stone : dirt).push([x, k * C - C / 2, z]);
    if (h < WL) for (let k = h + 1; k <= WL; k++) water.push([x, k * C - C / 2 - 0.25, z]);
  }
  BW.add(blockLayer(top, C, [B.grassSide, B.grassSide, B.grassTop, B.dirt, B.grassSide, B.grassSide]));
  BW.add(blockLayer(dirt, C, B.dirt)); BW.add(blockLayer(stone, C, B.stone)); BW.add(blockLayer(sand, C, B.sand));
  const wl = blockLayer(water, C, B.water, false); BW.add(wl);
  // trees
  const logs = [], leaves = [], flowers = []; const r = rng(42);
  const gy = (i, j) => Hf(i, j) * C;
  for (let n = 0; n < 160; n++) {
    const i = Math.round((r() - 0.5) * 2 * (N - 3)), j = Math.round((r() - 0.5) * 2 * (N - 3)); const h = Hf(i, j);
    if (h <= WL + 1 || (Math.abs(i) < 9 && Math.abs(j) < 9) || (Math.abs(i - 0) < 4 && j > 0 && j < 40)) continue;
    if ([[22, -12], [-24, 10], [30, 20], [-18, -26], [10, -34], [14, 6], [-9, 10], [-5, 7]].some(([a, b]) => Math.abs(i - a) < 11 && Math.abs(j - b) < 13)) continue;
    const th = 4 + Math.floor(r() * 2); for (let k = 0; k < th; k++) logs.push([i * C, h * C + k * C + C / 2, j * C]);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let k = th - 2; k <= th + 1; k++) { const edge = Math.abs(a) === 2 && Math.abs(b) === 2; if (edge || (k === th + 1 && (Math.abs(a) > 1 || Math.abs(b) > 1))) continue; if (a === 0 && b === 0 && k < th) continue; leaves.push([(i + a) * C, h * C + k * C + C / 2, (j + b) * C]); }
  }
  for (let n = 0; n < 260; n++) { const i = Math.round((r() - 0.5) * 2 * (N - 2)), j = Math.round((r() - 0.5) * 2 * (N - 2)); const h = Hf(i, j); if (h <= WL + 1) continue; flowers.push([i * C + (r() - 0.5), h * C + 0.35, j * C + (r() - 0.5), Math.floor(r() * 4)]); }
  BW.add(blockLayer(logs, C, [B.log, B.log, B.logTop, B.logTop, B.log, B.log])); BW.add(blockLayer(leaves, C, B.leaves));
  { const fc = ['#ff4d6d', '#ffe53d', '#ffffff', '#8a5bff']; const fm = new THREE.InstancedMesh(BOXG, new THREE.MeshStandardMaterial({ roughness: 0.8 }), flowers.length); const o = new THREE.Object3D(), col = new THREE.Color(); flowers.forEach((f, n) => { o.position.set(f[0], f[1], f[2]); o.scale.set(0.5, 0.7, 0.5); o.updateMatrix(); fm.setMatrixAt(n, o.matrix); col.set(fc[f[3]]); fm.setColorAt(n, col); }); fm.userData.keep = true; BW.add(fm); }
  // Jayden's house on the hilltop (4 bedrooms), partially built; rooms: MOM DAD BRO JAYDEN
  const hy = Hf(0, 0); S.hillY = hy * C; S.houseBlocks = [];
  {
    const pl = [], gl = [], lg = [];
    const base = hy; // floor level (cells)
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
      const edge = Math.abs(i) === 4 || Math.abs(j) === 4, mid = i === 0 || j === 0;
      for (let k = 1; k <= 3; k++) {
        if (!(edge || mid)) continue;
        const corner = (Math.abs(i) === 4 && Math.abs(j) === 4) || (i === 0 && Math.abs(j) === 4) || (j === 0 && Math.abs(i) === 4);
        const door = (j === 4 && (i === 2 || i === -2) && k <= 2) || (mid && !edge && (Math.abs(i) === 2 || Math.abs(j) === 2) && k <= 2);
        if (door) continue;
        const win = edge && !corner && k === 2 && (Math.abs(i) === 2 || Math.abs(j) === 2) && !(j === 4);
        const p = [i * C, (base + k) * C - C / 2, j * C];
        (corner ? lg : win ? gl : pl).push(p);
      }
    }
    S.houseMain = blockLayer(pl, C, B.planks); S.houseGlass = blockLayer(gl, C, B.glass, false); S.houseLogs = blockLayer(lg, C, [B.log, B.log, B.logTop, B.logTop, B.log, B.log]);
    [S.houseMain, S.houseGlass, S.houseLogs].forEach((m) => BW.add(m));
    // name signs (pixel font) at each room
    const sign = (txt, x, z, ry) => { const g = new THREE.Group(); g.add(at(rbox(0.3, 3.4, 0.3, M('#6b4a2b'), 0.02), 0, 1.7, 0)); const p = plane(5.2, 2.2, textTex(520, 220, '#f6e2b0', [[txt, txt.length > 4 ? 74 : 104, '#3a2210', 0.56, 'Silkscreen']], { border: '#7a5532', bw: 14 })); p.position.set(0, 3.8, 0.2); p.rotation.x = -0.5; g.add(p); g.add(at(rbox(5.4, 2.4, 0.3, M('#a8743e'), 0.03), 0, 3.8, 0, -0.5)); g.position.set(x, S.hillY, z); g.rotation.y = ry; BW.add(g); return g; };
    S.signs = [sign('MOM', -4.8, -4.8, 0.0), sign('DAD', 4.8, -4.8, 0.0), sign('BRO', -4.8, 4.8, 0.0), sign('JAYDEN', 4.8, 4.8, 0.0)];
  }
  // stack of blocks jayden is placing (animated separately) + other builders' houses
  S.stack = new THREE.Group(); S.stack.position.set(13 * C, 0, 3 * C); BW.add(S.stack);
  const smallHouse = (ci, cj, hgt, done) => { const pl = []; const b = Hf(ci, cj); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (!(Math.abs(i) === 2 || Math.abs(j) === 2)) continue; for (let k = 1; k <= hgt; k++) { if (j === 2 && i === 0 && k <= 2) continue; pl.push([(ci + i) * C, (b + k) * C - C / 2, (cj + j) * C]); } } if (done) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) pl.push([(ci + i) * C, (b + hgt + 1) * C - C / 2, (cj + j) * C]); return pl; };
  S.builds = [[22, -12, 3, true], [-24, 10, 2, false], [30, 20, 3, false], [-18, -26, 3, true], [10, -34, 1, false]];
  const sh = []; S.builds.forEach(([a, b2, h, d]) => sh.push(...smallHouse(a, b2, h, d))); BW.add(blockLayer(sh, C, [B.cobble, B.cobble, B.planks, B.planks, B.cobble, B.cobble]));
  // square sun + clouds
  const sunM = new THREE.Mesh(BOXG, new THREE.MeshBasicMaterial({ color: '#fff27a', fog: false, toneMapped: false })); sunM.scale.set(70, 70, 4); sunM.position.set(-220, 330, -700); sunM.lookAt(0, 0, 0); sunM.userData.keep = true; BW.add(sunM); S.bSun = sunM;
  S.bSunHalo = halo(300, glowTex('rgba(255,250,200,0.7)', 'rgba(255,220,120,0.2)')); S.bSunHalo.position.copy(sunM.position); BW.add(S.bSunHalo);
  const cl = []; const rc = rng(8); for (let n = 0; n < 26; n++) { const cx = (rc() - 0.5) * 560, cz = (rc() - 0.5) * 560; const w = 3 + Math.floor(rc() * 5), d = 2 + Math.floor(rc() * 3); for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) if (rc() > 0.15) cl.push([cx + a * 6, 78, cz + b * 6]); }
  S.bClouds = blockLayer(cl, 6, new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 1, transparent: true, opacity: 0.92 }), false); S.bClouds.scale.y = 0.3; S.bClouds.position.y = 55; BW.add(S.bClouds);
  S.bSky = skyDome(); S.bSky.userData.paint('#3d8bff', '#bfe6ff'); BW.add(S.bSky);
  // rift on block side (looks back into night town)
  const nightTex = canvasTex(256, 384, (g, w, h) => { const sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#0b1440'); sk.addColorStop(1, '#3a4f9a'); g.fillStyle = sk; g.fillRect(0, 0, w, h); g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(190, 60, 20, 0, 7); g.fill(); g.fillStyle = '#ffffff'; const r2 = rng(3); for (let i = 0; i < 40; i++) g.fillRect(r2() * w, r2() * 200, 2, 2); for (const [x, c] of [[10, '#f2c6d8'], [96, '#bfe3ff'], [176, '#fff1b8']]) { g.fillStyle = c; g.fillRect(x, 250, 72, 70); g.fillStyle = '#3a3f4a'; g.beginPath(); g.moveTo(x - 6, 250); g.lineTo(x + 36, 214); g.lineTo(x + 78, 250); g.fill(); g.fillStyle = '#ffd98a'; g.fillRect(x + 10, 266, 16, 16); g.fillRect(x + 46, 266, 16, 16); } g.fillStyle = '#4f9a4a'; g.fillRect(0, 320, w, 30); g.fillStyle = '#3a3f4a'; g.fillRect(0, 350, w, 34); });
  S.bRift = rift(7, 10, nightTex); S.bRift.position.set(-9 * C, S.hillY - 0.5 * C, 10 * C); S.bRift.rotation.y = 0.5; BW.add(S.bRift);
  S.bTable = new THREE.Group(); S.bTable.position.set(-5 * C, Hf(-5, 7) * C, 7 * C); BW.add(S.bTable); S.bTable.add(at(rbox(C, C * 0.5, C, B.planks, 0.02), 0, C * 0.25, 0)); S.bTable.children[0].material = B.planks;

  // ---------------------------------------------------------- NOTE (close-up, pavement)
  const NT = mkSet('note');
  const pave = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: (() => { const t = canvasTex(512, 512, (g) => { g.fillStyle = '#3a3f4a'; g.fillRect(0, 0, 512, 512); const r3 = rng(6); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${200 * r3()},${200 * r3()},${210 * r3()},0.18)`; g.fillRect(r3() * 512, r3() * 512, 2, 2); } g.fillStyle = '#ffd23f'; g.fillRect(0, 236, 200, 40); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t; })(), roughness: 0.8 }));
  pave.rotation.x = -Math.PI / 2; pave.receiveShadow = true; NT.add(pave);
  S.noteTex = canvasTex(1024, 1320, () => {});
  return S;
}
// handwritten note
export function drawNote(tex, k = 1) {
  const lines = [["It's not a monster.", '#1a2a6a'], ["It's a new world.", '#1a2a6a'], ["There's room for", '#1a2a6a'], ['everyone.', '#1a2a6a'], ['Open your window', '#d62828'], ['at 3:33', '#d62828']];
  redraw(tex, (g, w, h) => {
    g.fillStyle = '#fbf7ea'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(80,130,220,0.35)'; g.lineWidth = 3; for (let y = 180; y < h; y += 150) { g.beginPath(); g.moveTo(0, y + 30); g.lineTo(w, y + 30); g.stroke(); }
    g.strokeStyle = 'rgba(220,80,80,0.4)'; g.beginPath(); g.moveTo(90, 0); g.lineTo(90, h); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.font = '108px "Patrick Hand"'; g.textBaseline = 'alphabetic';
    const total = lines.reduce((a, l) => a + l[0].length, 0); let budget = Math.floor(total * k);
    lines.forEach(([t, c], i) => { const s = t.slice(0, Math.max(0, budget)); budget -= t.length; g.fillStyle = c; g.save(); g.translate(120, 200 + i * 150); g.rotate(-0.02 + (i % 2) * 0.015); g.fillText(s, 0, 0); g.restore(); });
    if (k >= 1) { g.font = '84px "Patrick Hand"'; g.fillStyle = '#1a2a6a'; g.fillText('- Jayden & me', 520, 1210); g.fillStyle = '#e8423f'; g.font = '90px "Patrick Hand"'; g.fillText('♥', 900, 1210); }
  });
}
// paint the outside-the-window view in the bedroom
export function drawYard(tex, pix = 0, kid = false) {
  redraw(tex, (g, w, h) => {
    const sk = g.createLinearGradient(0, 0, 0, h * 0.6); sk.addColorStop(0, '#0b1440'); sk.addColorStop(1, '#2e4590'); g.fillStyle = sk; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(780, 120, 46, 0, 7); g.fill();
    const r = rng(5); g.fillStyle = '#ffffff'; for (let i = 0; i < 90; i++) g.fillRect(r() * w, r() * h * 0.45, 2, 2);
    for (const [x, c, rf] of [[40, '#bfe3ff', '#2f4f8a'], [330, '#fff1b8', '#a0522d'], [640, '#c9f2c4', '#2f6a3a']]) { g.fillStyle = c; g.fillRect(x, 300, 260, 160); g.fillStyle = rf; g.beginPath(); g.moveTo(x - 20, 300); g.lineTo(x + 130, 220); g.lineTo(x + 280, 300); g.fill(); g.fillStyle = '#ffd98a'; g.fillRect(x + 40, 340, 50, 50); g.fillRect(x + 170, 340, 50, 50); }
    g.fillStyle = '#3a3f4a'; g.fillRect(0, 470, w, 60); g.fillStyle = '#ffd23f'; for (let x = 0; x < w; x += 90) g.fillRect(x, 497, 44, 6);
    g.fillStyle = '#3f8a3e'; g.fillRect(0, 530, w, h - 530);
    g.fillStyle = '#ffffff'; for (let x = 0; x < w; x += 26) g.fillRect(x, 540, 10, 46); g.fillRect(0, 552, w, 7);
    if (pix > 0) {
      const cx = 520, cy = 690, R = 420 * pix; const s = 30; const pal = ['#5fbf3c', '#6ccb45', '#55b236', '#7ad450', '#4ea832'];
      for (let y = 560; y < h; y += s) for (let x = 0; x < w; x += s) { const d = Math.hypot((x - cx) / 1.6, (y - cy)); if (d < R) { g.fillStyle = pal[Math.floor(r() * 5)]; g.fillRect(x, y, s, s); g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x, y + s - 3, s, 3); } else if (d < R + 30 && r() > 0.5) { g.fillStyle = ['#ff3df2', '#3df5ff', '#7dff3d'][Math.floor(r() * 3)]; g.fillRect(x, y, s * 0.6, s * 0.6); } }
    }
    if (kid) { const x = 520, y = 600; g.fillStyle = '#3b6fd8'; g.fillRect(x - 20, y + 30, 40, 50); g.fillStyle = '#ffcc2e'; g.fillRect(x - 26, y - 10, 52, 42); g.fillStyle = '#a8714c'; g.fillRect(x - 18, y - 44, 36, 34); g.fillStyle = '#e8423f'; g.fillRect(x - 20, y - 52, 40, 12); }
  });
}
