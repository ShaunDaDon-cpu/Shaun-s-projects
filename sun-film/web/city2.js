import { THREE, rbox, mat, at, canvasTex, plane, rng } from './core.js';

const MC = new Map();
const M = (c, o = {}) => { const k = c + JSON.stringify(o); if (!MC.has(k)) MC.set(k, mat(c, o)); return MC.get(k); };
const TC = new Map();
const T = (key, w, h, f, rep) => { if (!TC.has(key)) { const t = canvasTex(w, h, f); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(...rep); TC.set(key, t); } return TC.get(key); };

// ---------------------------------------------------------------- profile-extruded cars (look like real cars)
function extrude(pts, width, m, bevel = 0.25) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); // profile x -> world z (front = +z)
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
function rimWheel(g, x, z, r, rim) {
  const w = new THREE.Group(); w.position.set(x, r, z);
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.75, 28), M('#121214', { roughness: 0.85 })); tire.rotation.z = Math.PI / 2; w.add(tire);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.68, r * 0.68, 0.8, 24), M(rim, { metalness: 0.95, roughness: 0.15 })); hub.rotation.z = Math.PI / 2; w.add(hub);
  for (let i = 0; i < 10; i++) w.add(at(rbox(0.1, r * 1.2, 0.12, M('#1a1a1c', { metalness: 0.7 }), 0.02), Math.sign(x) * 0.42, 0, 0, i / 10 * Math.PI * 2));
  g.add(w);
}
const CARS = {
  // [body profile (z, y)], [glass profile], wheel z, wheel r, width
  lambo: { body: [[-4.6, 0.55], [4.7, 0.55], [4.9, 0.95], [3.0, 1.55], [1.2, 1.75], [-3.2, 1.95], [-4.6, 1.75]], glass: [[1.4, 1.7], [-0.4, 2.75], [-2.4, 2.65], [-3.6, 1.95]], wz: 2.9, wr: 0.85, w: 4.3 },
  bentley: { body: [[-4.8, 0.6], [4.8, 0.6], [4.95, 1.65], [3.0, 2.0], [-4.3, 2.05], [-4.9, 1.6]], glass: [[2.2, 2.0], [0.6, 3.15], [-2.3, 3.15], [-3.8, 2.05]], wz: 3.0, wr: 0.9, w: 4.3 },
  suv: { body: [[-4.9, 0.7], [4.9, 0.7], [5.0, 2.2], [3.4, 2.6], [-4.9, 2.6]], glass: [[2.8, 2.6], [1.6, 4.1], [-4.7, 4.1], [-4.9, 2.6]], wz: 3.1, wr: 1.0, w: 4.5 },
};
export function fancyCar(kind = 'lambo', color = '#ff7a1a', rim = '#d0d4da') {
  const c = CARS[kind]; const g = new THREE.Group();
  const paint = M(color, { metalness: 0.7, roughness: 0.18 });
  g.add(extrude(c.body, c.w, paint, 0.35));
  g.add(extrude(c.glass, c.w - 0.5, M('#0f1720', { metalness: 0.9, roughness: 0.05 }), 0.2));
  const fz = Math.max(...c.body.map((p) => p[0])), bz = Math.min(...c.body.map((p) => p[0]));
  for (const x of [-1, 1]) {
    g.add(at(rbox(1.0, 0.22, 0.2, M('#f2fbff', { emissive: '#e6f6ff', emissiveIntensity: 2 }), 0.08), x * (c.w / 2 - 0.8), c.body[1][1] - 0.15 + 0.4, fz + 0.05));
    g.add(at(rbox(1.3, 0.2, 0.2, M('#ff2a2a', { emissive: '#ff0000', emissiveIntensity: 1.2 }), 0.08), x * (c.w / 2 - 0.8), c.body[c.body.length - 1][1] - 0.25, bz - 0.05));
  }
  g.add(at(rbox(c.w * 0.5, 0.35, 0.15, M('#0b0b0b'), 0.06), 0, 0.95, fz + 0.06));
  for (const [x, z] of [[-1, c.wz], [1, c.wz], [-1, -c.wz], [1, -c.wz]]) rimWheel(g, x * (c.w / 2 - 0.15), z, c.wr, rim);
  return g;
}

// ---------------------------------------------------------------- luxury mansion (reference 1)
export function mansion(r) {
  const g = new THREE.Group();
  const cream = M('#efe3cf', { roughness: 0.6 }), brown = M('#8a5a3a', { roughness: 0.5 }), stone = M('#b8a48a', { roughness: 0.8 });
  const glass = M('#a9d8f2', { metalness: 0.8, roughness: 0.04, emissive: '#ffd9a0', emissiveIntensity: 0.18 });
  const rail = M('#d9f2ff', { transparent: true, opacity: 0.35, roughness: 0.02, metalness: 0.5 });
  const light = M('#fff1c8', { emissive: '#ffd27a', emissiveIntensity: 2.2 });
  const frame = M('#3a3330', { metalness: 0.5, roughness: 0.4 });
  const floors = [[26, 0, 16], [22, 6.5, 14], [16, 13, 12]];
  floors.forEach(([w, y, d], i) => {
    const xo = i === 1 ? 2 : i === 2 ? -3 : 0;
    g.add(at(rbox(w, 6, d, cream, 0.1), xo, y + 3, -i * 0.6));
    g.add(at(rbox(w * 0.78, 4.8, 0.3, glass, 0.03), xo, y + 2.9, d / 2 - i * 0.6 + 0.05));
    for (let k = 0; k <= 6; k++) g.add(at(rbox(0.18, 4.9, 0.4, frame, 0.02), xo - w * 0.39 + k * w * 0.78 / 6, y + 2.9, d / 2 - i * 0.6 + 0.15));
    // brown overhang slab with downlights
    g.add(at(rbox(w + 2.5, 0.8, d + 3, brown, 0.15), xo, y + 6.2, -i * 0.6 + 0.6));
    for (let k = 0; k < 7; k++) g.add(at(rbox(0.35, 0.08, 0.35, light, 0.04), xo - w / 2 + 1.5 + k * (w - 3) / 6, y + 5.77, d / 2 - i * 0.6 + 1.6));
    if (i < 2) { g.add(at(rbox(w * 0.8, 1.3, 0.12, rail, 0.02), xo, y + 7.3, d / 2 - i * 0.6 + 1.9)); for (let k = 0; k < 4; k++) g.add(at(rbox(0.8, 0.8, 0.8, M('#7a5a46'), 0.1), xo - w * 0.3 + k * w * 0.2, y + 7.0, d / 2 - i * 0.6 + 1.2)); }
  });
  // garage + stairs + stone base
  g.add(at(rbox(9, 4.5, 0.3, M('#d8d2c8', { metalness: 0.3, roughness: 0.3 }), 0.05), 8, 2.3, 8.2));
  for (let k = 0; k < 6; k++) g.add(at(rbox(4, 0.5, 1, stone, 0.05), -6, 0.25 + k * 0.5, 13 - k * 1.0));
  g.add(at(rbox(28, 0.6, 18, stone, 0.1), 0, 0.3, 0));
  // round hedges + flowers
  for (const [x, z] of [[-12, 12], [-9.5, 12.6], [12, 12], [14, 9]]) g.add(at(new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), M('#3f8f3c', { roughness: 0.9 })), x, 1.2, z));
  for (const [x, z] of [[-13, 10], [13.5, 11]]) g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), M('#ff6fa0', { roughness: 0.7 })), x, 2.2, z));
  // glossy driveway
  g.add(at(rbox(14, 0.12, 14, M('#3a3a40', { metalness: 0.35, roughness: 0.15 }), 0.03), 4, 0.6, 15));
  return g;
}

// ---------------------------------------------------------------- brick block (reference 2)
const brickTex = (tint) => T('brick' + tint, 512, 512, (g, w, h) => {
  g.fillStyle = '#6b6560'; g.fillRect(0, 0, w, h); const q = rng(tint.length * 7 + 1);
  for (let row = 0; row < 32; row++) for (let col = 0; col < 9; col++) {
    const x = col * 64 - (row % 2 ? 32 : 0), y = row * 16; const v = q();
    g.fillStyle = `hsl(${tint === 'red' ? 8 + v * 10 : 20 + v * 8}, ${tint === 'red' ? 35 : 12}%, ${tint === 'red' ? 26 + v * 12 : 30 + v * 10}%)`; g.fillRect(x + 2, y + 2, 60, 12);
  }
  g.fillStyle = 'rgba(20,20,25,0.25)'; for (let i = 0; i < 30; i++) g.fillRect(q() * w, q() * h * 0.6, 3 + q() * 6, 40 + q() * 140); // rain streaks / grime
}, [2.5, 2.5]);
export function brickBlock(r, opts = {}) {
  const g = new THREE.Group(); const stories = opts.stories || (2 + Math.floor(r() * 2)); const w = 14, d = 12, h = stories * 6;
  const tint = r() < 0.6 ? 'red' : 'gray';
  const bm = new THREE.MeshStandardMaterial({ map: brickTex(tint), roughness: 0.95 });
  g.add(at(rbox(w, h, d, bm, 0.05), 0, h / 2, 0));
  g.add(at(rbox(w + 0.6, 0.6, d + 0.6, M('#3a3634', { roughness: 1 }), 0.05), 0, h + 0.3, 0));
  const win = M('#1d2733', { metalness: 0.4, roughness: 0.15 }), lit = M('#2a3340', { emissive: '#ffc070', emissiveIntensity: 0.9 }), board = M('#6d5638', { roughness: 1 });
  for (let s = 0; s < stories; s++) for (const x of [-4.5, 0, 4.5]) {
    if (s === 0 && x === 0) continue;
    const y = s * 6 + 3.4; const L = r() < 0.25;
    g.add(at(rbox(2.2, 3.2, 0.25, M('#d0c8b8', { roughness: 1 }), 0.03), x, y, d / 2));
    g.add(at(rbox(1.8, 2.8, 0.3, L ? lit : win, 0.02), x, y, d / 2));
    if (!L && r() < 0.3) { g.add(at(rbox(2.4, 0.35, 0.12, board, 0.02), x, y + 0.5, d / 2 + 0.25, 0, 0, 0.45)); g.add(at(rbox(2.4, 0.35, 0.12, board, 0.02), x, y - 0.5, d / 2 + 0.25, 0, 0, -0.4)); }
  }
  // door + wooden porch with roof
  g.add(at(rbox(2.4, 4.4, 0.3, M('#3a2a20', { roughness: 1 }), 0.03), 0, 2.2, d / 2));
  const wood = M('#5e4a36', { roughness: 1 });
  if (r() < 0.7) {
    g.add(at(rbox(8, 0.4, 3.5, wood, 0.03), 0, 0.6, d / 2 + 1.8));
    g.add(at(rbox(8.6, 0.3, 4, wood, 0.03), 0, 5.2, d / 2 + 1.9, -0.12));
    for (const x of [-3.8, 3.8]) g.add(at(rbox(0.35, 4.8, 0.35, wood, 0.03), x, 2.8, d / 2 + 3.4));
    for (let x = -3.8; x <= 3.8; x += 0.7) g.add(at(rbox(0.15, 1.4, 0.12, wood, 0.02), x, 1.5, d / 2 + 3.5, 0, 0, (r() - 0.5) * 0.15));
    g.add(at(rbox(7.6, 0.18, 0.15, wood, 0.02), 0, 2.2, d / 2 + 3.5));
  }
  // drainpipe + AC unit
  g.add(at(rbox(0.3, h, 0.3, M('#4a4a4a', { metalness: 0.5 }), 0.05), w / 2 - 0.3, h / 2, d / 2 + 0.2));
  if (r() < 0.5) g.add(at(rbox(1.6, 1.0, 0.9, M('#8a8f94', { metalness: 0.4 }), 0.08), -4.5, 9.4, d / 2 + 0.6));
  return g;
}
export function grassClump(r) {
  const g = new THREE.Group(); const gm = M(r() < 0.5 ? '#6e7a4a' : '#8a8558', { roughness: 1 });
  for (let i = 0; i < 6; i++) g.add(at(rbox(0.18, 1.6 + r() * 1.6, 0.18, gm, 0.05), (r() - 0.5) * 1.6, 0.9, (r() - 0.5) * 1.6, (r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6));
  return g;
}

// ---------------------------------------------------------------- the massive wall
export function massiveWall(H = 60) {
  const g = new THREE.Group();
  const conc = new THREE.MeshStandardMaterial({ map: T('conc', 512, 512, (c, w, h) => { c.fillStyle = '#8d8a84'; c.fillRect(0, 0, w, h); const q = rng(4); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${q() < 0.5 ? 40 : 200},${q() < 0.5 ? 40 : 200},${q() < 0.5 ? 40 : 200},0.06)`; c.fillRect(q() * w, q() * h, 3, 3); } c.strokeStyle = 'rgba(40,40,40,0.35)'; c.lineWidth = 3; for (let y = 0; y < h; y += 128) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } for (let x = 0; x < w; x += 256) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.fillStyle = 'rgba(30,30,30,0.18)'; for (let i = 0; i < 40; i++) c.fillRect(q() * w, q() * h, 4, 60 + q() * 200); }, [30, 4]), roughness: 0.95 });
  g.add(at(rbox(8, H, 440, conc, 0.2), 0, H / 2, 0));
  const gold = M('#e8b923', { metalness: 0.8, roughness: 0.25 });
  g.add(at(rbox(9, 1.6, 442, gold, 0.1), 0, H + 0.8, 0));               // gold cap
  for (let z = -210; z <= 210; z += 24) { g.add(at(rbox(12, H + 3, 5, conc, 0.3), 0, (H + 3) / 2, z)); g.add(at(rbox(12.6, 1.2, 5.6, gold, 0.1), 0, H + 3.4, z)); }
  // floodlights on top (rich side facing) + barbed wire coils (poor side)
  for (let z = -200; z <= 200; z += 24) { const fl = at(rbox(1.6, 1.0, 1.6, M('#fff6d0', { emissive: '#ffe9a8', emissiveIntensity: 2 }), 0.2), -6.5, H + 4.4, z); g.add(fl); }
  const wire = M('#5a5a5a', { metalness: 0.8, roughness: 0.4 });
  for (let z = -218; z < 218; z += 1.6) g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.07, 4, 10), wire), 3.6, H + 2.4, z, 0, Math.PI / 2 + 0.4, 0));
  // huge GOLDMAN lettering on the rich face, gate over the road
  const sign = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, w, h); c.font = '900 190px "Luckiest Guy", Impact'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.strokeStyle = '#7a5200'; c.strokeText('GOLDMAN', w / 2, h / 2 + 10); c.fillStyle = '#ffd23f'; c.fillText('GOLDMAN', w / 2, h / 2 + 10); });
  const sp = plane(70, 17.5, sign, { transparent: true, emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: 0.35 }); sp.position.set(-4.1, H * 0.62, -60); sp.rotation.y = -Math.PI / 2; g.add(sp);
  const sp2 = sp.clone(); sp2.position.z = 70; g.add(sp2);
  const poorSign = canvasTex(1024, 300, (c, w, h) => { c.font = '900 120px "Luckiest Guy", Impact'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 14; c.strokeStyle = '#111'; c.strokeText('NO SUN BEYOND', w / 2, h * 0.32); c.strokeText('THIS WALL', w / 2, h * 0.75); c.fillStyle = '#ff4d4d'; c.fillText('NO SUN BEYOND', w / 2, h * 0.32); c.fillText('THIS WALL', w / 2, h * 0.75); });
  const ps = plane(44, 13, poorSign, { transparent: true }); ps.position.set(4.1, 22, -36); ps.rotation.y = Math.PI / 2; g.add(ps);
  // closed gate at the road (z=3)
  g.add(at(rbox(9, 16, 15, M('#2a2a2e', { metalness: 0.7, roughness: 0.35 }), 0.2), 0, 8, 3));
  for (let z = -3; z <= 9; z += 1.5) g.add(at(rbox(9.4, 15, 0.3, gold, 0.05), 0, 8, z));
  return g;
}
