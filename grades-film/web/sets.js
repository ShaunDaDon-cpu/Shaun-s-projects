import { THREE, rbox, mat, at, canvasTex, plane, rr, rng, Char, GRADE } from './core.js';

// ---------- textures ----------
const checker = (a, b, n = 8, line = null) => {
  const t = canvasTex(512, 512, (g) => {
    const s = 512 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * s, y * s, s, s); }
    if (line) { g.strokeStyle = line; g.lineWidth = 3; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 512); g.moveTo(0, i * s); g.lineTo(512, i * s); g.stroke(); } }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
const planks = (c1, c2) => {
  const t = canvasTex(512, 512, (g) => {
    const r = rng(7);
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(0, i * 64, 512, 64); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, i * 64, 512, 3); const off = r() * 512; g.fillRect(off, i * 64, 3, 64); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
const textTex = (w, h, bg, lines, opts = {}) => canvasTex(w, h, (g) => {
  g.fillStyle = bg; rr(g, 0, 0, w, h, opts.r || 0); g.fill();
  if (opts.border) { g.strokeStyle = opts.border; g.lineWidth = opts.bw || 16; rr(g, 8, 8, w - 16, h - 16, opts.r || 0); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach(([txt, size, color, y, font]) => { g.font = `${font || '900'} ${size}px "Luckiest Guy", Impact, sans-serif`; g.fillStyle = color; g.fillText(txt, w / 2, y * h); });
});
function floorMesh(w, d, tex, rep) {
  const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rep[0], rep[1]); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
}
function wall(w, h, color, tex) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }) : mat(color, { roughness: 0.9 }));
  m.receiveShadow = true; return m;
}
function sky(top, bottom) {
  const g = new THREE.SphereGeometry(900, 32, 16);
  const cols = []; const p = g.attributes.position; const ct = new THREE.Color(top), cb = new THREE.Color(bottom);
  for (let i = 0; i < p.count; i++) { const k = THREE.MathUtils.clamp(p.getY(i) / 500, 0, 1); const c = cb.clone().lerp(ct, Math.pow(k, 0.6)); cols.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
}

// ---------- props ----------
export function desk(withChair = true) {
  const g = new THREE.Group();
  g.add(at(rbox(4.4, 0.3, 3, '#c98d4f', 0.06), 0, 3.0, 0));
  for (const [x, z] of [[-1.9, -1.2], [1.9, -1.2], [-1.9, 1.2], [1.9, 1.2]]) g.add(at(rbox(0.25, 2.9, 0.25, '#555b66', 0.05), x, 1.45, z));
  if (withChair) {
    g.add(at(rbox(2.6, 0.25, 2.4, '#3d7bd9', 0.08), 0, 1.9, 2.6));
    g.add(at(rbox(2.6, 2.2, 0.25, '#3d7bd9', 0.08), 0, 3.0, 3.75));
    for (const [x, z] of [[-1.1, 1.6], [1.1, 1.6], [-1.1, 3.6], [1.1, 3.6]]) g.add(at(rbox(0.2, 1.9, 0.2, '#555b66', 0.04), x, 0.95, z));
  }
  return g;
}
export function paperAirplane() {
  const geo = new THREE.BufferGeometry();
  const v = [0, 0, 1.2, -0.7, 0.05, -0.6, 0, 0, -0.5, 0, 0, 1.2, 0, 0, -0.5, 0.7, 0.05, -0.6, 0, 0, 1.2, 0, -0.25, -0.5, 0, 0, -0.5];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.7 }));
  m.castShadow = true; return m;
}
export function car(color = '#e8423f') {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const front = new THREE.Group(); front.position.z = 2.0; body.add(front);
  body.add(at(rbox(4.2, 1.5, 4.4, color, 0.35), 0, 1.4, -0.2));
  front.add(at(rbox(4.2, 1.35, 2.4, color, 0.35), 0, 1.32, 0.9));
  front.add(at(rbox(3.6, 0.5, 0.3, '#cfd3d8', 0.1), 0, 0.85, 2.12));
  for (const x of [-1.4, 1.4]) front.add(at(rbox(0.8, 0.45, 0.2, mat('#fff8c9', { emissive: '#fff3a0', emissiveIntensity: 0.6 }), 0.1), x, 1.45, 2.1));
  body.add(at(rbox(3.7, 1.4, 3.4, color, 0.4), 0, 2.7, -0.6));
  const glass = mat('#2b3d55', { roughness: 0.1, metalness: 0.4 });
  body.add(at(rbox(3.4, 1.1, 0.2, glass, 0.08), 0, 2.75, 1.12, -0.25));
  body.add(at(rbox(3.76, 1.0, 2.6, glass, 0.1), 0, 2.75, -0.7));
  const wheels = [];
  for (const [x, z] of [[-2.0, 2.0], [2.0, 2.0], [-2.0, -1.8], [2.0, -1.8]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.6, 20), mat('#1d1d1f')); w.rotation.z = Math.PI / 2; w.position.set(x, 0.75, z); w.castShadow = true; g.add(w); wheels.push(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.64, 12), mat('#bfc5cc', { metalness: 0.6, roughness: 0.3 })); hub.rotation.z = Math.PI / 2; hub.position.copy(w.position); g.add(hub);
  }
  g.userData = { body, front, wheels }; return g;
}
export function bus() {
  const g = new THREE.Group(); const y = '#ffc515';
  const body = new THREE.Group(); g.add(body);
  const front = new THREE.Group(); front.position.z = 7; body.add(front);
  body.add(at(rbox(5.2, 4.6, 14, y, 0.5), 0, 3.4, 0));
  front.add(at(rbox(5.0, 2.4, 3.2, y, 0.5), 0, 2.2, 1.4));
  front.add(at(rbox(4.6, 0.6, 0.4, '#2d2d2d', 0.1), 0, 1.2, 3.0));
  for (const x of [-1.6, 1.6]) front.add(at(rbox(0.9, 0.6, 0.2, mat('#fff8c9', { emissive: '#fff3a0', emissiveIntensity: 0.7 }), 0.15), x, 2.6, 3.02));
  const glass = mat('#2b3d55', { roughness: 0.1, metalness: 0.4 });
  body.add(at(rbox(4.8, 1.8, 0.2, glass, 0.1), 0, 4.4, 7.02));
  for (let i = 0; i < 5; i++) for (const x of [-2.62, 2.62]) body.add(at(rbox(0.12, 1.4, 2.0, glass, 0.05), x, 4.3, 5 - i * 2.6));
  for (const x of [-2.63, 2.63]) body.add(at(rbox(0.1, 0.35, 13.5, '#111', 0.02), x, 2.9, 0));
  const sign = plane(3.6, 0.7, textTex(512, 100, '#111', [['SCHOOL BUS', 70, '#ffc515', 0.55]]));
  sign.position.set(0, 5.95, 7.03); body.add(sign);
  for (const [x, z] of [[-2.4, 5.2], [2.4, 5.2], [-2.4, -4.5], [2.4, -4.5]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.8, 20), mat('#1d1d1f')); w.rotation.z = Math.PI / 2; w.position.set(x, 1.1, z); w.castShadow = true; g.add(w);
  }
  g.userData = { body, front }; return g;
}
export function tree(s = 1, r = Math.random) {
  const g = new THREE.Group();
  g.add(at(rbox(1.0 * s, 5 * s, 1.0 * s, '#8a5a35', 0.15), 0, 2.5 * s, 0));
  const leaf = ['#3fae49', '#4cc157', '#37a043'];
  g.add(at(rbox(5 * s, 3.4 * s, 5 * s, leaf[0], 1.2 * s), 0, 6 * s, 0));
  g.add(at(rbox(3.8 * s, 2.6 * s, 3.8 * s, leaf[1], 1.0 * s), 0.4 * s, 8.2 * s, 0.2 * s));
  g.add(at(rbox(2.6 * s, 1.8 * s, 2.6 * s, leaf[2], 0.8 * s), -0.2 * s, 9.7 * s, -0.2 * s));
  return g;
}
export function house(color, roof, w = 14, h = 9, d = 12, opts = {}) {
  const g = new THREE.Group();
  g.add(at(rbox(w, h, d, color, 0.2), 0, h / 2, 0));
  if (opts.flat) {
    g.add(at(rbox(w + 0.6, 0.6, d + 0.6, roof, 0.15), 0, h + 0.3, 0));
  } else {
    const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.8, 0); shape.lineTo(w / 2 + 0.8, 0); shape.lineTo(0, h * 0.55); shape.lineTo(-w / 2 - 0.8, 0);
    const rg = new THREE.ExtrudeGeometry(shape, { depth: d + 1.2, bevelEnabled: false });
    const rm = new THREE.Mesh(rg, mat(roof)); rm.position.set(0, h, -d / 2 - 0.6); rm.castShadow = true; rm.receiveShadow = true; g.add(rm);
  }
  const win = mat('#9fd8ff', { roughness: 0.15, metalness: 0.2, emissive: '#3a6f9a', emissiveIntensity: 0.25 });
  const fr = mat('#ffffff');
  const wins = opts.wins || [[-w / 4, h * 0.7], [w / 4, h * 0.7], [-w / 4, h * 0.3], [w / 4, h * 0.3]];
  for (const [x, y] of wins) { g.add(at(rbox(2.6, 2.6, 0.3, fr, 0.08), x, y, d / 2)); g.add(at(rbox(2.2, 2.2, 0.36, win, 0.05), x, y, d / 2)); g.add(at(rbox(0.15, 2.2, 0.4, fr, 0.02), x, y, d / 2)); g.add(at(rbox(2.2, 0.15, 0.4, fr, 0.02), x, y, d / 2)); }
  if (!opts.noDoor) { g.add(at(rbox(2.4, 4.2, 0.3, opts.door || '#7b4a2a', 0.1), 0, 2.1, d / 2)); g.add(at(rbox(0.3, 0.3, 0.2, '#f1c40f', 0.1), 0.8, 2.1, d / 2 + 0.2)); }
  return g;
}
export function fence(len) {
  const g = new THREE.Group();
  for (let x = -len / 2; x <= len / 2; x += 1.2) g.add(at(rbox(0.4, 2.2, 0.25, '#ffffff', 0.06), x, 1.1, 0));
  g.add(at(rbox(len, 0.25, 0.2, '#ffffff', 0.04), 0, 1.6, 0.05)); g.add(at(rbox(len, 0.25, 0.2, '#ffffff', 0.04), 0, 0.7, 0.05));
  return g;
}
export function lampPost() {
  const g = new THREE.Group();
  g.add(at(rbox(0.4, 9, 0.4, '#3b3f46', 0.1), 0, 4.5, 0));
  g.add(at(rbox(0.3, 0.3, 2.2, '#3b3f46', 0.1), 0, 9, 0.9));
  g.add(at(rbox(0.9, 0.4, 0.9, mat('#fffbe0', { emissive: '#fff4b0', emissiveIntensity: 0.8 }), 0.1), 0, 8.75, 1.9));
  return g;
}
export function locker(color) {
  const g = new THREE.Group();
  const t = lockerTex();
  const m = new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.45, metalness: 0.25 });
  g.add(at(rbox(2.4, 8, 1.6, m, 0.06), 0, 4, 0));
  return g;
}
let _lt; function lockerTex() {
  if (_lt) return _lt;
  _lt = canvasTex(128, 512, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 512);
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 6; i++) g.fillRect(34, 40 + i * 12, 60, 5);
    for (let i = 0; i < 6; i++) g.fillRect(34, 420 + i * 12, 60, 5);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(92, 230, 14, 50);
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 6; g.strokeRect(6, 6, 116, 500);
  });
  return _lt;
}
export function poster(txt, bg, fg, w = 4, h = 5.5, sub = '') {
  return plane(w, h, textTex(256, 352, bg, [[txt, txt.length > 7 ? 40 : 58, fg, 0.42], [sub, 26, fg, 0.72]], { border: '#ffffff', bw: 10 }));
}
export function chipsBag() {
  const g = new THREE.Group();
  const tex = textTex(128, 160, '#e63946', [['CHIPS', 30, '#ffd60a', 0.45], ['★', 40, '#ffffff', 0.75]], { border: '#ffd60a', bw: 8 });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.3 });
  g.add(at(rbox(0.9, 1.15, 0.38, m, 0.12), 0, 0, 0));
  g.add(at(rbox(0.95, 0.12, 0.2, '#c1121f', 0.04), 0, 0.6, 0));
  return g;
}
export function chip() { return at(rbox(0.22, 0.04, 0.18, '#f2c14e', 0.02), 0, 0, 0); }
export function phone() { const g = new THREE.Group(); g.add(at(rbox(0.5, 0.9, 0.08, '#111', 0.06), 0, 0, 0)); g.add(at(rbox(0.42, 0.78, 0.02, mat('#7fd0ff', { emissive: '#5ab8ff', emissiveIntensity: 0.9 }), 0.02), 0, 0, 0.05)); return g; }
export function dust(color = '#d9d2c3') {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity: 0.85 });
  const r = rng(3); for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.5 + r() * 0.5, 10, 8), m); s.userData.dir = [Math.cos(i / 9 * 6.28), 0.3 + r() * 0.5, Math.sin(i / 9 * 6.28)]; g.add(s); }
  g.userData.m = m; return g;
}
export function puff(g, k, spread = 3) { g.visible = k > 0 && k < 1; g.children.forEach((s) => { const d = s.userData.dir; s.position.set(d[0] * spread * k, d[1] * spread * k * 0.8, d[2] * spread * k); s.scale.setScalar(0.4 + k * 1.4); }); g.userData.m.opacity = 0.85 * (1 - k); }
export function stars() {
  const g = new THREE.Group();
  const tex = canvasTex(64, 64, (c) => { c.fillStyle = '#ffe14d'; c.strokeStyle = '#7a5b00'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - Math.PI / 2; const r = i % 2 ? 12 : 28; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } c.closePath(); c.fill(); c.stroke(); });
  for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex })); s.scale.setScalar(0.55); g.add(s); }
  return g;
}
export function spinStars(g, t, r = 1.1) { g.children.forEach((s, i) => { const a = t * 6 + i / g.children.length * 6.28; s.position.set(Math.cos(a) * r, Math.sin(t * 9 + i) * 0.12, Math.sin(a) * r); }); }

// ---------- environments ----------
export function buildSets(scene) {
  const sets = {};

  // ===== CLASSROOM (origin 0,0,0) =====
  {
    const g = new THREE.Group(); scene.add(g); sets.classroom = g;
    g.add(floorMesh(40, 40, checker('#e8e1d3', '#d6ccb8', 8), [5, 5]));
    const back = wall(40, 16, '#f6e7c8'); back.position.set(0, 8, -16); g.add(back);
    const left = wall(40, 16, '#bfe0d6'); left.position.set(-18, 8, 0); left.rotation.y = Math.PI / 2; g.add(left);
    const right = wall(40, 16, '#bfe0d6'); right.position.set(18, 8, 0); right.rotation.y = -Math.PI / 2; g.add(right);
    g.add(at(rbox(40, 1.2, 0.4, '#8bc4b4', 0.05), 0, 0.6, -15.9));
    // chalkboard
    const board = new THREE.Group(); board.position.set(0, 8.5, -15.6); g.add(board);
    board.add(at(rbox(18, 7.5, 0.4, '#8a5a35', 0.1), 0, 0, 0));
    sets.boardTex = canvasTex(1024, 420, (c) => drawBoard(c, 'normal'));
    const bp = plane(17, 6.8, sets.boardTex, { transparent: false }); bp.position.z = 0.25; board.add(bp);
    // windows on left wall
    for (const z of [-8, 2]) {
      const wg = new THREE.Group(); wg.position.set(-17.8, 8, z); wg.rotation.y = Math.PI / 2; g.add(wg);
      wg.add(at(rbox(7, 7, 0.3, '#ffffff', 0.05), 0, 0, 0));
      wg.add(at(rbox(6.4, 6.4, 0.35, mat('#bfe9ff', { emissive: '#bfe9ff', emissiveIntensity: 0.9 }), 0.02), 0, 0, 0));
      wg.add(at(rbox(0.25, 6.4, 0.4, '#ffffff', 0.02), 0, 0, 0)); wg.add(at(rbox(6.4, 0.25, 0.4, '#ffffff', 0.02), 0, 0, 0));
    }
    // clock + posters
    const clock = plane(2.4, 2.4, canvasTex(128, 128, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.lineWidth = 8; c.strokeStyle = '#222'; c.stroke(); c.lineWidth = 6; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 24); c.moveTo(64, 64); c.lineTo(92, 74); c.stroke(); }));
    clock.position.set(12, 12.5, -15.7); g.add(clock);
    const p1 = poster('READ!', '#3d7bd9', '#ffffff', 3.5, 4.8, 'BOOKS = POWER'); p1.position.set(13, 7.5, -15.7); g.add(p1);
    const p2 = poster('A = 9999 HP', '#ffb300', '#ffffff', 3.5, 4.8, 'STUDY = LIVE'); p2.position.set(-13, 7.5, -15.7); g.add(p2);
    // teacher desk
    const td = new THREE.Group(); td.position.set(8, 0, -10); g.add(td);
    td.add(at(rbox(7, 3.4, 3, '#8a5a35', 0.1), 0, 1.7, 0)); td.add(at(rbox(1, 1, 1, '#e74c3c', 0.3), -2, 3.9, 0)); td.add(at(rbox(0.3, 0.5, 0.3, '#5d3', 0.1), -2, 4.6, 0));
    // student desks grid
    sets.classDesks = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const d = desk(); d.position.set(-10.5 + c * 7, 0, -4 + r * 7.5); g.add(d); sets.classDesks.push(d); }
    // ceiling lights
    for (const x of [-8, 0, 8]) for (const z of [-8, 4]) g.add(at(rbox(4, 0.3, 1.4, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 }), 0.05), x, 15.8, z));
    const ceil = wall(40, 40, '#f4f1ea'); ceil.rotation.x = Math.PI / 2; ceil.position.y = 16; g.add(ceil);
    const rear = wall(40, 16, '#f6e7c8'); rear.position.set(0, 8, 18); rear.rotation.y = Math.PI; g.add(rear);
    g.add(at(rbox(40, 1.2, 0.4, '#8bc4b4', 0.05), 0, 0.6, 17.9));
    const door = new THREE.Group(); door.position.set(10, 0, 17.8); g.add(door);
    door.add(at(rbox(5, 9.5, 0.3, '#ffffff', 0.05), 0, 4.75, 0)); door.add(at(rbox(4.2, 9, 0.4, '#8a5a35', 0.05), 0, 4.5, 0)); door.add(at(rbox(1.6, 2.2, 0.45, mat('#bfe9ff', { roughness: 0.2 }), 0.05), 0, 6.5, 0));
    const shelf = new THREE.Group(); shelf.position.set(-8, 0, 17); g.add(shelf);
    shelf.add(at(rbox(10, 6, 1.6, '#8a5a35', 0.1), 0, 3, 0));
    const bc = ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#8338ec', '#ffd166'];
    for (let row = 0; row < 2; row++) for (let i = 0; i < 12; i++) shelf.add(at(rbox(0.6, 1.8 + (i % 3) * 0.2, 1.2, bc[(i + row) % 6], 0.05), -4.2 + i * 0.75, 1.6 + row * 2.6, -0.3));
    const p3 = poster('GO TIGERS', '#e76f51', '#ffffff', 3.5, 4.8, '★ ★ ★'); p3.position.set(-1, 9.5, 17.7); p3.rotation.y = Math.PI; g.add(p3);
    const p4 = poster('NO F\'S', '#3d405b', '#ffd60a', 3.5, 4.8, 'SERIOUSLY'); p4.position.set(3.5, 9.5, 17.7); p4.rotation.y = Math.PI; g.add(p4);
    sets.classAlarm = [];
    for (const [x, z] of [[-12, 0], [12, 0], [0, 12]]) {
      const b = at(rbox(0.9, 0.9, 0.9, mat('#ff2222', { emissive: '#ff0000', emissiveIntensity: 0 }), 0.3), x, 15.2, z); g.add(b);
      const pl = new THREE.PointLight('#ff1a1a', 0, 34, 1.3); pl.position.set(x, 13.5, z); g.add(pl); sets.classAlarm.push({ b, pl });
    }
  }

  // ===== STREET (origin 300,0,0) =====
  {
    const g = new THREE.Group(); g.position.set(300, 0, 0); scene.add(g); sets.street = g;
    g.add(sky('#5fb8ff', '#d9f1ff'));
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), mat('#6cc551', { roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.05; grass.receiveShadow = true; g.add(grass);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(400, 12), mat('#4a4d55', { roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.position.y = 0.01; road.receiveShadow = true; g.add(road);
    for (let x = -200; x < 200; x += 8) { const l = rbox(4, 0.05, 0.35, '#ffd93d', 0.01, false); l.position.set(x, 0.04, 0); g.add(l); }
    for (const z of [-8.5, 8.5]) { const sw = rbox(400, 0.4, 5, '#d5d8de', 0.05, false); sw.position.set(0, 0.2, z); g.add(sw); }
    // crosswalk
    for (let i = 0; i < 6; i++) { const cw = rbox(1.2, 0.06, 10, '#ffffff', 0.01, false); cw.position.set(-3 + i * 1.6 - 40, 0.05, 0); g.add(cw); }
    const r = rng(42);
    const cols = [['#ff8fab', '#7b2d42'], ['#8ecae6', '#264653'], ['#ffd166', '#9c4221'], ['#b8e994', '#386641'], ['#cdb4db', '#5a189a'], ['#f4a261', '#6d3a1e'], ['#e9edf2', '#3a506b']];
    for (let i = -8; i <= 8; i++) {
      for (const side of [-1, 1]) {
        const [c, rf] = cols[(((i * 3 + (side > 0 ? 2 : 0)) % cols.length) + cols.length) % cols.length];
        const h = house(c, rf, 13, 8 + r() * 3, 11);
        h.position.set(i * 22, 0.3, side * 22); h.rotation.y = side > 0 ? Math.PI : 0; g.add(h);
        const f = fence(18); f.position.set(i * 22, 0.3, side * 13.5); g.add(f);
        const t = tree(0.8 + r() * 0.4); t.position.set(i * 22 + 10, 0, side * 15); g.add(t);
        if (i % 2 === 0) { const lp = lampPost(); lp.position.set(i * 22 + 5, 0.4, side * 10.5); lp.rotation.y = side > 0 ? Math.PI : 0; g.add(lp); }
      }
    }
    // flat-roof 2-story building for rooftop fall (at x=60, z=-22 side replaced) -> stands near road
    const shop = house('#ff9f43', '#c0392b', 12, 14, 10, { flat: true, wins: [[-3, 10.5], [3, 10.5], [-3, 5], [3, 5]] });
    shop.position.set(60, 0.3, -17); g.add(shop); sets.shop = shop;
    const sign = plane(8, 1.6, textTex(512, 100, '#2d3436', [['BOOK SHOP', 64, '#ffd93d', 0.55]])); sign.position.set(60, 8, -11.6); g.add(sign);
    // clouds
    for (let i = 0; i < 14; i++) { const c = new THREE.Group(); for (let j = 0; j < 4; j++) c.add(at(rbox(10 + r() * 10, 4 + r() * 3, 8, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.35 }), 2, false), j * 7 - 10, r() * 3, r() * 4)); c.position.set(-300 + i * 45, 70 + r() * 30, -150 - r() * 100); g.add(c); }
    // trash can (for hiding)
    const can = new THREE.Group(); can.position.set(-120, 0.4, -9.5); g.add(can); sets.can = can;
    can.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.2, 3.6, 20), mat('#7d8a96', { metalness: 0.5, roughness: 0.4 })), 0, 1.8, 0));
    const lid = new THREE.Group(); lid.position.set(0, 3.6, 0); can.add(lid); lid.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.25, 20), mat('#6b7782', { metalness: 0.5, roughness: 0.4 })), 0, 0.12, 0)); lid.add(at(rbox(0.8, 0.3, 0.3, '#555', 0.1), 0, 0.4, 0));
    can.userData.lid = lid;
  }

  // ===== HOME (origin 0,0,300) =====
  {
    const g = new THREE.Group(); g.position.set(0, 0, 300); scene.add(g); sets.home = g;
    g.add(floorMesh(40, 40, planks('#b07a4c', '#a06c40'), [3, 3]));
    const wp = canvasTex(256, 256, (c) => { c.fillStyle = '#ffe9d6'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#ffd6b8'; for (let x = 0; x < 256; x += 32) c.fillRect(x, 0, 14, 256); });
    wp.wrapS = wp.wrapT = THREE.RepeatWrapping; wp.repeat.set(6, 3);
    const back = wall(40, 16, null, wp); back.position.set(0, 8, -14); g.add(back);
    const left = wall(40, 16, null, wp); left.position.set(-16, 8, 0); left.rotation.y = Math.PI / 2; g.add(left);
    g.add(at(rbox(40, 1, 0.3, '#ffffff', 0.05), 0, 0.5, -13.9));
    // rug
    const rug = new THREE.Mesh(new THREE.CircleGeometry(7, 40), mat('#e07a5f')); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.03, 0); rug.receiveShadow = true; g.add(rug);
    const rug2 = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.2, 40), mat('#f2cc8f')); rug2.rotation.x = -Math.PI / 2; rug2.position.set(0, 0.04, 0); g.add(rug2);
    // couch
    const couch = new THREE.Group(); couch.position.set(-1, 0, -10); g.add(couch);
    couch.add(at(rbox(12, 2.2, 4, '#3d5a80', 0.4), 0, 1.6, 0)); couch.add(at(rbox(12, 3.5, 1.4, '#3d5a80', 0.5), 0, 3.4, -1.6));
    for (const x of [-6, 6]) couch.add(at(rbox(1.4, 3, 4, '#2f4a6b', 0.5), x, 2.2, 0));
    for (const x of [-3, 0, 3]) couch.add(at(rbox(2.6, 2, 0.8, ['#ee6c4d', '#98c1d9', '#f2cc8f'][(x + 3) / 3], 0.4), x, 3.6, -0.6, -0.2));
    // coffee table
    const ct = new THREE.Group(); ct.position.set(-1, 0, -3); g.add(ct); sets.coffeeTable = ct;
    ct.add(at(rbox(6, 0.4, 3, '#6b4226', 0.1), 0, 2.2, 0));
    for (const [x, z] of [[-2.6, -1.2], [2.6, -1.2], [-2.6, 1.2], [2.6, 1.2]]) ct.add(at(rbox(0.5, 2.0, 0.5, '#4e2f1a', 0.08), x, 1.0, z));
    ct.add(at(rbox(1.2, 0.4, 1.2, '#ffffff', 0.15), 1.5, 2.6, 0)); ct.add(at(rbox(1.6, 0.3, 1.1, '#d62828', 0.05), -1.4, 2.55, 0.2));
    // lamp & tv & frames
    const lamp = new THREE.Group(); lamp.position.set(9, 0, -11); g.add(lamp);
    lamp.add(at(rbox(0.3, 7, 0.3, '#333', 0.1), 0, 3.5, 0)); lamp.add(at(rbox(2.2, 1.8, 2.2, mat('#fff1c1', { emissive: '#ffe08a', emissiveIntensity: 0.8 }), 0.5), 0, 7.5, 0));
    for (const [x, y, c] of [[-8, 9, '#90be6d'], [-3, 10, '#577590'], [3, 9.5, '#f9c74f']]) { const f = new THREE.Group(); f.position.set(x, y, -13.8); g.add(f); f.add(at(rbox(3, 2.4, 0.2, '#ffffff', 0.05), 0, 0, 0)); f.add(at(rbox(2.5, 1.9, 0.25, c, 0.02), 0, 0, 0)); }
    const win = new THREE.Group(); win.position.set(-15.8, 8, 2); win.rotation.y = Math.PI / 2; g.add(win);
    win.add(at(rbox(7, 6, 0.3, '#ffffff', 0.05), 0, 0, 0)); win.add(at(rbox(6.4, 5.4, 0.35, mat('#c7ecff', { emissive: '#c7ecff', emissiveIntensity: 0.9 }), 0.02), 0, 0, 0));
    const plant = new THREE.Group(); plant.position.set(-12, 0, -11); g.add(plant); plant.add(at(rbox(1.6, 1.8, 1.6, '#d17a22', 0.3), 0, 0.9, 0)); plant.add(at(rbox(2.6, 2.6, 2.6, '#40916c', 1.0), 0, 3.0, 0));
  }

  // ===== HALLWAY (origin 600,0,0), runs along -z from z=20 to z=-90 =====
  {
    const g = new THREE.Group(); g.position.set(600, 0, 0); scene.add(g); sets.hall = g;
    const ft = checker('#f2efe8', '#c9d6e3', 2); const fl = floorMesh(16, 120, ft, [4, 30]); fl.position.z = -35; g.add(fl);
    const ceil = wall(16, 120, '#eef0f3'); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 13, -35); g.add(ceil);
    const lc = ['#2f6fdb', '#e63946', '#2a9d8f', '#f4a261'];
    for (const side of [-1, 1]) {
      const w = wall(120, 13, '#f7f3e8'); w.position.set(side * 8, 6.5, -35); w.rotation.y = -side * Math.PI / 2; g.add(w);
      g.add(at(rbox(0.4, 1.0, 120, '#3a506b', 0.05), side * 7.8, 0.5, -35));
      for (let z = 16; z > -88; z -= 2.5) {
        const blockI = Math.floor((z + 100) / 25);
        if (Math.abs(((z + 100) % 25)) < 2.6) continue; // gaps for posters/doors
        const l = locker(lc[(blockI + (side > 0 ? 1 : 0)) % 4]); l.position.set(side * 6.9, 0, z); l.rotation.y = -side * Math.PI / 2; g.add(l);
      }
    }
    const posters = [['FINALS WEEK', '#e63946', '#fff', 'GOOD LUCK!'], ['GO TIGERS', '#f4a261', '#fff', 'GAME FRI'], ['A = LIFE', '#2a9d8f', '#fff', 'STUDY!'], ['NO RUNNING', '#3d405b', '#fff', 'IN HALLS'], ['MATH CLUB', '#6a4c93', '#fff', 'ROOM 12']];
    posters.forEach((p, i) => { for (const side of [-1, 1]) { const pp = poster(p[0], p[1], p[2], 2.2, 3.0, p[3]); pp.position.set(side * 7.9, 6.0, -100 + 25 * ((i + (side > 0 ? 2 : 0)) % 5) + 0.6 + 25 * 0); pp.position.z = 15 - 25 * i - (side > 0 ? 0 : 0) - 1.2; pp.rotation.y = -side * Math.PI / 2; g.add(pp); } });
    sets.hallLights = [];
    for (let z = 15; z > -90; z -= 8) { const l = at(rbox(3, 0.25, 1.5, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 }), 0.05), 0, 12.85, z); g.add(l); sets.hallLights.push(l); }
    // banner
    const ban = plane(12, 2, textTex(1024, 170, '#1d3557', [['FINALS WEEK  •  STAY SMART, STAY ALIVE', 64, '#ffd60a', 0.55]])); ban.position.set(0, 10.5, -20); g.add(ban); sets.banner = ban;
    // end wall: science lab door at z=-90
    const end = wall(16, 13, '#f7f3e8'); end.position.set(0, 6.5, -90); g.add(end);
    const doorFrame = new THREE.Group(); doorFrame.position.set(0, 0, -89.8); g.add(doorFrame);
    doorFrame.add(at(rbox(0.6, 9, 0.6, '#5c677d', 0.05), -3, 4.5, 0)); doorFrame.add(at(rbox(0.6, 9, 0.6, '#5c677d', 0.05), 3, 4.5, 0)); doorFrame.add(at(rbox(6.6, 0.6, 0.6, '#5c677d', 0.05), 0, 9, 0));
    const glowM = mat('#2f8f2a', { emissive: '#3fd636', emissiveIntensity: 0.9 });
    doorFrame.add(at(rbox(5.4, 8.6, 0.1, glowM, 0.01, false), 0, 4.3, -0.2));
    const labSign = plane(6, 1.2, textTex(512, 100, '#e9edf2', [['SCIENCE LAB', 64, '#c1121f', 0.55]], { border: '#c1121f', bw: 8 })); labSign.position.set(0, 10.6, 0.35); doorFrame.add(labSign);
    const haz = canvasTex(256, 32, (c) => { for (let i = -2; i < 18; i++) { c.fillStyle = i % 2 ? '#111' : '#ffd60a'; c.beginPath(); c.moveTo(i * 16, 32); c.lineTo(i * 16 + 16, 32); c.lineTo(i * 16 + 32, 0); c.lineTo(i * 16 + 16, 0); c.fill(); } });
    const hp = plane(6.6, 0.6, haz); hp.position.set(0, 9.7, 0.35); doorFrame.add(hp);
    const brokenDoor = new THREE.Group(); brokenDoor.position.set(1.2, 0.35, -86.5); brokenDoor.rotation.set(-Math.PI / 2 + 0.12, 0.4, 0); g.add(brokenDoor);
    brokenDoor.add(at(rbox(5, 8.4, 0.5, '#8d99ae', 0.1), 0, 0, 0)); brokenDoor.add(at(rbox(2, 2.4, 0.55, mat('#bfe9ff', { roughness: 0.2 }), 0.05), 0, 2, 0));
    const bio = plane(1.6, 1.6, textTex(128, 128, '#ffd60a', [['☣', 100, '#111', 0.55]], { r: 20 })); bio.position.set(0, -1.5, 0.3); brokenDoor.add(bio);
    const lp = new THREE.PointLight('#62ff52', 0, 30, 1.6); lp.position.set(0, 4, -86); g.add(lp); sets.labLight = lp;
    // green mist
    const mistTex = canvasTex(128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(140,255,120,0.55)'); gr.addColorStop(1, 'rgba(140,255,120,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); });
    sets.mist = [];
    for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false })); s.scale.setScalar(6); g.add(s); sets.mist.push(s); }
    // alarm lights (red rotating beacons)
    sets.alarm = [];
    for (let z = 10; z > -90; z -= 20) for (const side of [-1, 1]) {
      const b = at(rbox(0.8, 0.8, 0.8, mat('#ff2222', { emissive: '#ff0000', emissiveIntensity: 0 }), 0.3), side * 7.4, 11.4, z); g.add(b);
      const pl = new THREE.PointLight('#ff1a1a', 0, 26, 1.4); pl.position.set(side * 6.5, 11, z); g.add(pl);
      sets.alarm.push({ b, pl });
    }
  }

  // ===== HOSPITAL (origin 0,0,-300) =====
  {
    const g = new THREE.Group(); g.position.set(0, 0, -300); scene.add(g); sets.hospital = g;
    g.add(floorMesh(40, 40, checker('#e6f2f2', '#d2e6e6', 8), [3, 3]));
    const back = wall(40, 16, '#cdeee6'); back.position.set(0, 8, -12); g.add(back);
    const left = wall(40, 16, '#cdeee6'); left.position.set(-14, 8, 0); left.rotation.y = Math.PI / 2; g.add(left);
    const bed = new THREE.Group(); bed.position.set(0, 0, -4); g.add(bed); sets.bed = bed;
    bed.add(at(rbox(6, 1.2, 11, '#dfe6ee', 0.2), 0, 2.4, 0)); bed.add(at(rbox(6.2, 4.4, 0.5, '#9aa9b8', 0.15), 0, 3.2, -5.6)); bed.add(at(rbox(6.2, 2.6, 0.5, '#9aa9b8', 0.15), 0, 2.3, 5.6));
    for (const [x, z] of [[-2.6, -5], [2.6, -5], [-2.6, 5], [2.6, 5]]) bed.add(at(rbox(0.3, 1.8, 0.3, '#777', 0.05), x, 0.9, z));
    bed.add(at(rbox(3.2, 0.6, 2, '#ffffff', 0.3), 0, 3.3, -4.2));
    sets.blanket = at(rbox(6.2, 0.6, 6.5, '#7fb7e6', 0.25), 0, 3.15, 1.8); bed.add(sets.blanket);
    // heart monitor
    const mon = new THREE.Group(); mon.position.set(5.5, 0, -7); mon.rotation.y = -0.5; g.add(mon);
    mon.add(at(rbox(0.3, 6, 0.3, '#888', 0.05), 0, 3, 0));
    mon.add(at(rbox(3.4, 2.6, 1.2, '#2b2d42', 0.15), 0, 6.6, 0));
    sets.monTex = canvasTex(256, 180, (c) => { c.fillStyle = '#031'; c.fillRect(0, 0, 256, 180); });
    const scr = plane(3.0, 2.1, sets.monTex, { transparent: false, emissive: '#ffffff', emissiveIntensity: 0.9 }); scr.material.emissiveMap = sets.monTex; scr.position.set(0, 6.6, 0.62); mon.add(scr);
    // IV pole
    const iv = new THREE.Group(); iv.position.set(-5, 0, -6); g.add(iv); iv.add(at(rbox(0.2, 9, 0.2, '#aaa', 0.05), 0, 4.5, 0)); iv.add(at(rbox(1, 1.5, 0.4, mat('#dff7ff', { transparent: true, opacity: 0.8 }), 0.2), 0.6, 8.3, 0));
    // window & get well balloon
    const win = new THREE.Group(); win.position.set(-13.8, 8.5, -2); win.rotation.y = Math.PI / 2; g.add(win);
    win.add(at(rbox(7, 6, 0.3, '#ffffff', 0.05), 0, 0, 0)); win.add(at(rbox(6.4, 5.4, 0.35, mat('#c7ecff', { emissive: '#c7ecff', emissiveIntensity: 0.9 }), 0.02), 0, 0, 0));
    const bal = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 16), mat('#ff6b9a', { roughness: 0.25 })); bal.position.set(-3.5, 9, -7); bal.scale.y = 1.2; g.add(bal);
    g.add(at(rbox(0.04, 4.5, 0.04, '#eee', 0), -3.5, 6, -7));
    const card = plane(4, 1.6, textTex(512, 200, '#fff', [['GET WELL', 70, '#e63946', 0.38], ['(again)', 46, '#555', 0.78]], { border: '#e63946', bw: 10 })); card.position.set(-3, 11.5, -11.9); g.add(card);
    const cal = plane(2.6, 3, textTex(256, 300, '#fff', [['DAY', 50, '#333', 0.3], ['3', 150, '#e63946', 0.66]], { border: '#e63946', bw: 12 })); cal.position.set(4, 10.5, -11.9); g.add(cal);
  }

  // ===== DESK CLOSE-UP for report cards (origin -300,0,0) =====
  {
    const g = new THREE.Group(); g.position.set(-300, 0, 0); scene.add(g); sets.deskTop = g;
    const wood = planks('#c98d4f', '#bf8444'); const top = floorMesh(40, 40, wood, [2, 2]); g.add(top);
    // pencils + eraser props
    const pencil = (x, z, r) => { const p = new THREE.Group(); p.position.set(x, 0.18, z); p.rotation.y = r; g.add(p); p.add(at(rbox(4, 0.3, 0.3, '#ffcc00', 0.05), 0, 0, 0)); p.add(at(rbox(0.5, 0.3, 0.3, '#ff8fab', 0.08), -2.2, 0, 0)); p.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.6, 8), mat('#f1d2a8')), 2.3, 0, 0, 0, 0, -Math.PI / 2)); };
    pencil(-5.5, 6.5, 0.4); pencil(6, -7, -0.9);
    g.add(at(rbox(1.4, 0.5, 0.8, '#ff8fab', 0.15), 6.5, 0.25, 6));
  }
  return sets;
}

export function drawBoard(c, mode) {
  c.fillStyle = '#2f5d50'; c.fillRect(0, 0, 1024, 420);
  c.fillStyle = 'rgba(255,255,255,0.06)'; for (let i = 0; i < 30; i++) c.fillRect((i * 97) % 1024, (i * 53) % 420, 120, 10);
  c.fillStyle = '#f5f5f5'; c.textAlign = 'center'; c.font = '900 64px "Luckiest Guy", Impact, sans-serif';
  if (mode === 'finals') { c.fillText('FINAL EXAM', 512, 120); c.font = '900 44px "Luckiest Guy", Impact, sans-serif'; c.fillText('NO TALKING  •  PENCILS ONLY', 512, 220); c.fillStyle = '#ffd60a'; c.fillText('FAIL = 1 HP', 512, 320); }
  else { c.fillText('GRADES = HEALTH', 512, 110); c.font = '900 50px "Luckiest Guy", Impact, sans-serif'; c.fillStyle = '#ffd60a'; c.fillText('A = 9999 HP    B = 800 HP', 512, 210); c.fillStyle = '#ff8fab'; c.fillText('C = 300 HP    F = 1 HP (good luck)', 512, 300); }
}

// ---------- cast ----------
export const CAST = {
  narrator: { skin: '#f3c9a0', shirt: '#ff7a1a', pants: '#2b3a67', shoes: '#f2f2f2', socks: '#ffffff', hair: 'messy', hairColor: '#4a2c1a', hood: true, decal: 'hoodie', face: { freckles: true, bandaid: true, browColor: '#3a2212' }, bar: { ...GRADE.F, hp: '1 HP', fill: 0.02 } },
  tyler: { skin: '#f6d2b0', shirt: '#b3121f', sleeve: '#f5f5f5', cuff: '#b3121f', pants: '#22252e', shoes: '#ffffff', hair: 'swoop', hairColor: '#f2c94c', decal: 'letterman', face: { thickBrows: true, browColor: '#b08a2e' }, bar: { ...GRADE.Ap, hp: '99,999 HP', fill: 1 } },
  cKid: { skin: '#8d5a3b', shirt: '#ffd23f', pants: '#c2a878', shoes: '#e63946', sleeves: 'short', hair: 'beanie', hatColor: '#2e9e5b', hatColor2: '#20734a', decal: 'tee', decalColor: '#2e9e5b', face: {}, bar: { ...GRADE.C, hp: '300 HP', fill: 0.3 } },
  bKid: { skin: '#ffdcb5', shirt: '#14b8a6', pants: '#3a3f58', shoes: '#111111', sleeves: 'short', hair: 'capback', hairColor: '#1b1b1b', hatColor: '#d63031', decal: 'stripes', decalColor: 'rgba(255,255,255,0.35)', face: { blush: true }, bar: { ...GRADE.B, hp: '800 HP', fill: 0.62 } },
  aGirl: { skin: '#c68863', shirt: '#7b2cbf', pants: '#1d1d2c', shoes: '#ffffff', hair: 'ponytail', hairColor: '#1a1110', hatColor: '#ffc300', decal: 'sweater', face: { lashes: true, blush: true }, bar: { ...GRADE.A, hp: '9,999 HP', fill: 1 } },
  nerd: { skin: '#ead0b8', shirt: '#9ad1d4', pants: '#5b4636', shoes: '#3b2416', hair: 'bowl', hairColor: '#6b3e1f', decal: 'nerd', glasses: '#1b1b1b', face: { blush: true }, bar: { ...GRADE.A, hp: '9,500 HP', fill: 0.98 } },
  mom: { skin: '#f3c9a0', shirt: '#ff8fab', pants: '#4a4e69', shoes: '#9b2226', hair: 'bun', hairColor: '#5a3825', decal: 'apron', face: { lashes: true, blush: true } },
};
const ZSKIN = ['#8fbf6a', '#7fae7a', '#9cbf84', '#7da36b', '#a2b88a'];
const ZSHIRT = ['#5c677d', '#8d6e63', '#6d597a', '#b56576', '#457b9d', '#f2f2f2', '#2a9d8f', '#b3121f'];
const ZHAIR = ['zpatch', 'zmohawk', 'buzz', 'zpatch', 'messy', 'bowl'];
export function zombieCfg(i) {
  const r = rng(i * 7919 + 13);
  const shirt = ZSHIRT[Math.floor(r() * ZSHIRT.length)];
  const lab = shirt === '#f2f2f2';
  return { skin: ZSKIN[Math.floor(r() * ZSKIN.length)], shirt, pants: ['#3d405b', '#4a4e69', '#2b2d42', '#6b705c'][Math.floor(r() * 4)], shoes: '#2b2b2b', hair: ZHAIR[Math.floor(r() * ZHAIR.length)], hairColor: ['#2b2b2b', '#4a3b2a', '#6b6b6b', '#1f3d1f'][Math.floor(r() * 4)], decal: lab ? 'labcoat' : 'torn', decalColor: '#7fae7a', sleeves: r() < 0.5 ? 'short' : 'long', face: { scar: r() < 0.4 } };
}
const SSHIRT = ['#e76f51', '#2a9d8f', '#e9c46a', '#264653', '#f4a261', '#8338ec', '#3a86ff', '#ff006e', '#06d6a0', '#ef476f'];
const SKINS = ['#f3c9a0', '#8d5a3b', '#c68863', '#ffdcb5', '#6b4226', '#ead0b8'];
const SHAIR = ['messy', 'bowl', 'buzz', 'curly', 'ponytail', 'capback', 'beanie', 'bun'];
export function studentCfg(i, grade = null) {
  const r = rng(i * 104729 + 7);
  const gr = grade || ['C', 'B', 'C', 'D', 'B'][Math.floor(r() * 5)];
  const hp = { A: '9,999 HP', B: '800 HP', C: '300 HP', D: '90 HP', F: '1 HP' }[gr];
  const fill = { A: 1, B: 0.62, C: 0.3, D: 0.12, F: 0.02 }[gr];
  const hair = SHAIR[Math.floor(r() * SHAIR.length)];
  return { skin: SKINS[Math.floor(r() * SKINS.length)], shirt: SSHIRT[Math.floor(r() * SSHIRT.length)], pants: ['#2b3a67', '#3d405b', '#6c584c', '#1d1d2c', '#4361ee'][Math.floor(r() * 5)], shoes: ['#ffffff', '#111111', '#e63946'][Math.floor(r() * 3)], sleeves: r() < 0.5 ? 'short' : 'long', hair, hairColor: ['#2b1d14', '#1a1110', '#6b3e1f', '#c99a3b', '#8a3324'][Math.floor(r() * 5)], hatColor: SSHIRT[Math.floor(r() * SSHIRT.length)], decal: ['tee', 'stripes', null, 'vest'][Math.floor(r() * 4)], decalColor: '#ffffff', backpack: r() < 0.5 ? SSHIRT[Math.floor(r() * SSHIRT.length)] : null, face: { blush: r() < 0.4, lashes: ['ponytail', 'bun'].includes(hair), freckles: r() < 0.2 }, glasses: gr === 'A' && r() < 0.6 ? '#222' : null, bar: { ...GRADE[gr], hp, fill } };
}
export const mk = (cfg) => new Char(cfg);
