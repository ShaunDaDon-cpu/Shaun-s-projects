// Sets: the town (exterior), Time Mart interior, home interior, workshop.
import * as THREE from 'three';
import { box, cyl, sphere, mat, canvasTex, signTex, plane, makeClock, makeTree, makeCar, roundRect, rnd } from './kit.js';

export const TM_IN = new THREE.Vector3(500, 0, 0);   // Time Mart interior origin
export const HOME = new THREE.Vector3(600, 0, 0);    // home interior origin
export const SHOP = new THREE.Vector3(700, 0, 0);    // kitchen / sewing / garage strip

function tileTex(a, b, n = 8) {
  const t = canvasTex(256, 256, (g, W) => { const s = W / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function woodTex() {
  const t = canvasTex(256, 256, (g, W) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#c98d55' : '#bd8049'; g.fillRect(0, i * 32, W, 32); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, i * 32 + 30, W, 2); g.fillRect((i * 97) % W, i * 32, 2, 32); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function windowTex(wall, lit = false) {
  return canvasTex(128, 128, (g, W) => { g.fillStyle = wall; g.fillRect(0, 0, W, W); g.fillStyle = '#fff'; g.fillRect(14, 14, 100, 100); g.fillStyle = lit ? '#ffe9a8' : '#8fd3ff'; g.fillRect(20, 20, 88, 88); g.fillStyle = '#fff'; g.fillRect(61, 20, 6, 88); g.fillRect(20, 61, 88, 6); g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.moveTo(24, 56); g.lineTo(56, 24); g.lineTo(70, 24); g.lineTo(24, 70); g.fill(); });
}

function building(w, h, d, wall, roof, opts = {}) {
  const g = new THREE.Group();
  g.add(box(w, h, d, wall, 0, h / 2, 0, 0.15));
  g.add(box(w + 0.8, 0.7, d + 0.8, roof, 0, h + 0.35, 0, 0.15));
  const wt = windowTex(wall, opts.lit);
  const cols = Math.max(1, Math.floor(w / 5)), rows = Math.max(1, Math.floor((h - 1) / 5));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (opts.door && r === 0 && c === Math.floor(cols / 2)) continue;
    const p = plane(2.6, 2.6, wt); p.position.set(-w / 2 + (c + 0.5) * (w / cols), 3 + r * 5, d / 2 + 0.03); g.add(p);
  }
  if (opts.door) g.add(box(2.6, 4, 0.2, opts.doorColor || '#7b4a2a', 0, 2, d / 2 + 0.05, 0.05));
  if (opts.awning) { const a = box(w * 0.8, 0.3, 2.2, opts.awning, 0, 4.8, d / 2 + 1.1, 0.1); a.rotation.x = 0.18; g.add(a); }
  return g;
}

// Kenney CC0 model instance (City Kit Commercial / Car Kit), tinted into the bright palette
function kenney(A, name, scale, tint, flat = false) {
  const g = A[name].clone(true);
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    o.material = o.material.clone();
    if (flat) { o.material.map = null; o.material.color.set(tint); o.material.flatShading = true; }
    else if (tint) o.material.color.set(tint).multiplyScalar(1.45);
    o.material.roughness = 0.7; o.material.metalness = 0;
  });
  g.scale.setScalar(scale);
  const b = new THREE.Box3().setFromObject(g);
  const wrap = new THREE.Group(); g.position.y = -b.min.y; wrap.add(g);
  return wrap;
}

// Grocery-store interior seen through Time Mart's doors and windows (local coords of the Time Mart group)
function buildStoreInterior(tm) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(32, 22), new THREE.MeshStandardMaterial({ map: (() => { const t = tileTex('#ffffff', '#e9e1ff', 8); t.repeat.set(4, 3); return t; })(), roughness: 0.35 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0.06, 0); fl.receiveShadow = true; tm.add(fl);
  tm.add(box(32, 0.3, 22, '#ffffff', 0, 13.85, 0, 0));
  for (const x of [-10, 0, 10]) tm.add(box(1.4, 0.25, 16, mat('#ffffff', { emissive: '#fff6d8', emissiveIntensity: 1.2 }), x, 13.6, 0, 0.05));
  const light = new THREE.PointLight('#fff4e0', 260, 40, 1.3); light.position.set(0, 11.5, 2); tm.add(light);
  const light2 = new THREE.PointLight('#fff4e0', 160, 30, 1.3); light2.position.set(0, 10, -7); tm.add(light2);
  const prod = ['#ff4d4d', '#4dd2ff', '#ffd84d', '#7dff7a', '#ff8ad8', '#ffa54d', '#ffffff', '#b06bff'];
  // aisles running front-to-back
  [-11, -5.5, 5.5, 11].forEach((x, ai) => {
    const g = new THREE.Group(); g.position.set(x, 0, -2.5); tm.add(g);
    g.add(box(1.6, 6.5, 13, '#ffffff', 0, 3.25, 0, 0.08));
    for (let r = 0; r < 4; r++) for (const sd of [-1, 1]) {
      g.add(box(0.5, 0.15, 13, '#9d6bf0', sd * 1.0, 1.0 + r * 1.55, 0, 0.02));
      for (let c = 0; c < 9; c++) { const p = box(0.6, 0.9 + rnd(ai * 99 + r * 9 + c) * 0.4, 1.0, prod[(ai + r * 3 + c) % 8], sd * 1.05, 1.6 + r * 1.55, -5.6 + c * 1.4, 0.08); p.castShadow = false; g.add(p); }
    }
    const sg = plane(4.2, 1.1, signTex(['BREAD', 'SNACKS', 'DRINKS', 'CEREAL'][ai], '#ffe14d', '#3a0d73', 512, 128)); sg.position.set(0, 10.2, 6.6); g.add(sg);
    g.add(box(0.08, 3, 0.08, '#888', 0, 12.2, 6.6, 0));
  });
  // produce stand + sign at the back of the centre aisle
  tm.add(box(9, 2.4, 3, '#3aa655', 0, 1.2, -8.6, 0.15), box(9.4, 0.3, 3.4, '#c98d55', 0, 2.5, -8.6, 0.05));
  for (let i = 0; i < 18; i++) tm.add(sphere(0.42, ['#e8302a', '#ff9a2b', '#ffe03b', '#7ad94a'][i % 4], -3.6 + (i % 9) * 0.9, 3.0 + Math.floor(i / 9) * 0.5, -9.2 + Math.floor(i / 9) * 0.9));
  const ps = plane(10, 2, signTex('FRESH PRODUCE', '#3aa655', '#ffffff', 1024, 200)); ps.position.set(0, 7.5, -10.95); tm.add(ps);
  // glowing fridges along the back wall
  for (const x of [-11, 11]) { tm.add(box(8, 8, 2, mat('#e8f6ff', { emissive: '#7fc8ff', emissiveIntensity: 0.35 }), x, 4, -9.9, 0.1)); for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) tm.add(cyl(0.3, 0.3, 1.0, ['#e52b2b', '#2b7be5', '#2bbd4b'][(r + c) % 3], x - 2.8 + c * 1.1, 2.0 + r * 2.2, -8.8, 10)); }
  // checkout lanes near the windows
  for (const x of [-11, 11]) { tm.add(box(5, 2.8, 1.8, '#7b2bd1', x, 1.4, 7.6, 0.1), box(5.2, 0.25, 2, '#ffd34a', x, 2.9, 7.6, 0.05), box(1.4, 1.2, 1.2, '#2d2d38', x + 1.4, 3.6, 7.6, 0.1)); }
  tm.add(box(1.0, 1.4, 1.5, '#ff4d4d', -3, 0.7, 8, 0.15), box(1.0, 1.4, 1.5, '#ff4d4d', -3, 2.1, 8, 0.15)); // basket stack
}

// Garage walls and clutter around the bike (local coords of the SHOP strip)
function buildGarage(S) {
  const blockT = canvasTex(256, 256, (g, W) => { g.fillStyle = '#a9b8c6'; g.fillRect(0, 0, W, W); g.strokeStyle = '#8e9dab'; g.lineWidth = 4; for (let r = 0; r < 8; r++) { g.beginPath(); g.moveTo(0, r * 32); g.lineTo(W, r * 32); g.stroke(); for (let c = 0; c < 4; c++) { const x = c * 64 + (r % 2) * 32; g.beginPath(); g.moveTo(x, r * 32); g.lineTo(x, r * 32 + 32); g.stroke(); } } });
  blockT.wrapS = blockT.wrapT = THREE.RepeatWrapping; blockT.repeat.set(4, 3);
  const wallM = new THREE.MeshStandardMaterial({ map: blockT, roughness: 0.9 });
  S.add(box(1, 12, 18, wallM, 17.5, 6, 0.5, 0), box(21, 12, 1, wallM, 27.5, 6, 9.0, 0), box(21, 12, 1, wallM, 27.5, 6, -7.6, 0));
  S.add(box(21, 0.2, 17, '#8f949c', 27.5, 0.12, 0.5, 0));
  const oil = new THREE.Mesh(new THREE.CircleGeometry(1.6, 20), new THREE.MeshStandardMaterial({ color: '#3d4048', transparent: true, opacity: 0.5 })); oil.rotation.x = -Math.PI / 2; oil.position.set(23, 0.25, 3); S.add(oil);
  // roll-up garage door
  const doorT = canvasTex(256, 256, (g, W) => { g.fillStyle = '#e8e8ea'; g.fillRect(0, 0, W, W); g.fillStyle = '#c9cbd0'; for (let y = 0; y < W; y += 32) g.fillRect(0, y, W, 6); });
  doorT.wrapT = THREE.RepeatWrapping; doorT.repeat.set(1, 3);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(11, 8.5), new THREE.MeshStandardMaterial({ map: doorT, roughness: 0.6 })); door.rotation.y = Math.PI; door.position.set(28, 4.4, 8.45); S.add(door);
  S.add(box(11.6, 0.5, 0.4, '#555a63', 28, 8.9, 8.3, 0.05), box(1.2, 0.5, 0.3, '#333', 28, 0.9, 8.3, 0.1));
  // workbench + pegboard with tools on the side wall
  S.add(box(2.8, 0.4, 8, '#a0612e', 19.4, 3.4, 1.5, 0.05), box(2.4, 3.2, 0.3, '#6b3f1f', 19.4, 1.6, -2.2, 0), box(2.4, 3.2, 0.3, '#6b3f1f', 19.4, 1.6, 5.2, 0));
  const pegT = canvasTex(512, 256, (g, W, H) => { g.fillStyle = '#c99b62'; g.fillRect(0, 0, W, H); g.fillStyle = '#a57a45'; for (let x = 12; x < W; x += 24) for (let y = 12; y < H; y += 24) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    g.fillStyle = '#5b6470'; g.fillRect(40, 40, 18, 150); g.fillRect(24, 40, 50, 22); g.fillStyle = '#e63946'; g.fillRect(120, 60, 70, 26); g.fillStyle = '#5b6470'; g.fillRect(185, 66, 90, 14);
    g.fillStyle = '#ffb703'; g.fillRect(310, 50, 22, 120); g.fillStyle = '#5b6470'; g.fillRect(300, 40, 42, 20); g.fillRect(390, 40, 14, 170); g.beginPath(); g.arc(397, 40, 26, 0, 7); g.fill(); g.fillStyle = '#c99b62'; g.beginPath(); g.arc(397, 32, 12, 0, 7); g.fill(); });
  const peg = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ map: pegT })); peg.rotation.y = Math.PI / 2; peg.position.set(18.05, 6.6, 1.5); S.add(peg);
  S.add(box(1.4, 0.8, 0.9, '#e63946', 19.4, 4.0, 3.5, 0.1), cyl(0.35, 0.35, 0.8, '#3a86ff', 19.2, 4.0, -0.5, 12), cyl(0.35, 0.35, 0.8, '#ffbe0b', 19.6, 4.0, 0.4, 12));
  // tyre stack, toolbox, shelf with paint cans
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.42, 10, 22), mat('#1c1c1c')); t.rotation.x = Math.PI / 2; t.position.set(21, 0.55 + i * 0.85, 7); t.castShadow = true; S.add(t); }
  S.add(box(2.2, 2.6, 1.4, '#d62828', 34, 1.3, 7.4, 0.12), box(2.3, 0.15, 1.5, '#9aa3ad', 34, 1.9, 7.4, 0.02), box(2.3, 0.15, 1.5, '#9aa3ad', 34, 1.0, 7.4, 0.02));
  S.add(box(6, 0.3, 1.4, '#8a5a32', 22.5, 6.5, 8.0, 0.04));
  for (let i = 0; i < 5; i++) S.add(cyl(0.45, 0.45, 1.0, ['#ff006e', '#3a86ff', '#8338ec', '#fb5607', '#06d6a0'][i], 20.4 + i * 1.05, 7.15, 8.0, 12));
  // hanging work light
  S.add(box(0.06, 2.2, 0.06, '#333', 26, 10.9, 0.5, 0), box(3.2, 0.3, 0.8, mat('#ffffff', { emissive: '#fff6d8', emissiveIntensity: 1.0 }), 26, 9.7, 0.5, 0.05));
}

// Town park: paths, fountain, pond, playground, benches, flowers, trees
function buildPark(scene, A, W, cx, cz, w, d, full) {
  const P = new THREE.Group(); P.position.set(cx, 0, cz); scene.add(P);
  const lawn = box(w, 0.1, d, '#7ee070', 0, 0.05, 0, 0); lawn.castShadow = false; P.add(lawn);
  const pathM = mat('#f2d9a6');
  const path = (pw, pd, x, z, ry = 0) => { const m = box(pw, 0.14, pd, pathM, x, 0.1, z, 0); m.rotation.y = ry; m.castShadow = false; P.add(m); };
  path(w, 3, 0, 0); path(3, d, 0, 0); path(Math.hypot(w, d) * 0.45, 2.4, -w * 0.2, -d * 0.2, Math.atan2(d, w));
  // central fountain plaza
  P.add(cyl(6, 6, 0.16, '#efe6d2', 0, 0.12, 0, 32), cyl(3.4, 3.6, 1.0, '#d9d4c8', 0, 0.6, 0, 24), cyl(3.0, 3.0, 0.2, '#57b8ff', 0, 1.05, 0, 24), cyl(0.5, 0.7, 2.6, '#d9d4c8', 0, 2.2, 0, 12), cyl(1.2, 0.6, 0.4, '#d9d4c8', 0, 3.4, 0, 16));
  W.fountainJets = W.fountainJets || [];
  const jet = cyl(0.25, 0.4, 1.4, new THREE.MeshStandardMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.7, emissive: '#5ab0e0', emissiveIntensity: 0.3 }), 0, 4.2, 0, 10); P.add(jet); W.fountainJets.push(jet);
  // pond with lily pads + ducks
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: '#46a8f0', roughness: 0.15, metalness: 0.1 }));
  pond.rotation.x = -Math.PI / 2; pond.scale.set(full ? 7 : 9, full ? 4.5 : 5.5, 1); pond.position.set(-w * 0.28, 0.13, d * 0.22); P.add(pond);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 40), mat('#cfc6b0')); rim.rotation.x = -Math.PI / 2; rim.scale.copy(pond.scale); rim.position.copy(pond.position); P.add(rim);
  for (let i = 0; i < 5; i++) { const lp = cyl(0.6, 0.6, 0.05, '#3fae4a', pond.position.x + (rnd(i + 3) - 0.5) * 9, 0.18, pond.position.z + (rnd(i + 7) - 0.5) * 5, 12); lp.castShadow = false; P.add(lp); }
  for (let i = 0; i < 3; i++) { const dk = new THREE.Group(); dk.add(box(0.9, 0.5, 0.6, '#ffe14d', 0, 0.35, 0, 0.2), box(0.45, 0.45, 0.45, '#ffe14d', 0.45, 0.75, 0, 0.18), box(0.3, 0.12, 0.25, '#ff8a1f', 0.8, 0.72, 0, 0.04)); dk.position.set(pond.position.x - 2 + i * 1.8, 0.1, pond.position.z + (i - 1) * 0.9); dk.rotation.y = i; P.add(dk); }
  // flower beds
  const fcols = ['#ff4d6d', '#ffd23b', '#c86bff', '#ff8a1f', '#ffffff'];
  for (const [fx, fz] of [[-w * 0.12, -4.5], [w * 0.12, -4.5], [-w * 0.12, 4.5], [w * 0.12, 4.5]]) { P.add(box(5, 0.5, 2.2, '#7a4a25', fx, 0.25, fz, 0.1)); for (let i = 0; i < 10; i++) P.add(sphere(0.32, fcols[i % 5], fx - 2 + (i % 5), 0.75, fz - 0.5 + Math.floor(i / 5))); }
  // benches + lamps along the paths
  const bench = (x, z, ry) => { const b = new THREE.Group(); b.add(box(3.2, 0.25, 1.1, '#a0612e', 0, 1.1, 0, 0.05), box(3.2, 1.0, 0.2, '#a0612e', 0, 1.7, -0.5, 0.05), box(0.2, 1.0, 1.0, '#333', -1.4, 0.55, 0, 0), box(0.2, 1.0, 1.0, '#333', 1.4, 0.55, 0, 0)); b.position.set(x, 0.1, z); b.rotation.y = ry; P.add(b); };
  bench(-w * 0.3, -2.6, 0); bench(w * 0.3, -2.6, 0); bench(-w * 0.3, 2.6, Math.PI); bench(w * 0.3, 2.6, Math.PI); bench(2.6, -d * 0.3, -Math.PI / 2);
  for (const [lx, lz] of [[-w * 0.42, 2.2], [w * 0.42, 2.2], [-w * 0.15, -2.2], [w * 0.15, 2.2], [2.2, d * 0.35]]) P.add(cyl(0.15, 0.2, 5, '#2d2d38', lx, 2.5, lz), box(0.9, 0.5, 0.9, '#fff6c2', lx, 5.2, lz, 0.15, { emissive: '#ffe9a0', emissiveIntensity: 0.4 }));
  // trees + hedge border
  const tspots = full ? [[-w * 0.42, -d * 0.36], [-w * 0.1, -d * 0.4], [w * 0.2, -d * 0.4], [w * 0.44, -d * 0.1], [w * 0.4, d * 0.4], [w * 0.05, d * 0.38], [-w * 0.44, d * 0.05], [-w * 0.05, d * 0.15]] : [[-w * 0.42, -d * 0.3], [w * 0.3, -d * 0.35], [w * 0.42, d * 0.3], [w * 0.1, d * 0.4], [-w * 0.05, -d * 0.38]];
  tspots.forEach(([x, z], i) => P.add(makeTree(x, z, 0.9 + rnd(i + 11) * 0.5, i)));
  for (let x = -w / 2 + 2; x < w / 2; x += 4.5) for (const z of [-d / 2, d / 2]) { if (Math.abs(x) < 3) continue; const b = kenney(A, 'bush_large', 7, '#4fc24c', true); b.position.set(x, 0, z); b.rotation.y = x; P.add(b); }
  for (let z = -d / 2 + 4; z < d / 2; z += 4.5) for (const x of [-w / 2, w / 2]) { if (Math.abs(z) < 3) continue; const b = kenney(A, 'bush_large', 7, '#4fc24c', true); b.position.set(x, 0, z); b.rotation.y = z; P.add(b); }
  if (!full) return P;
  // playground on sand
  const pg = new THREE.Group(); pg.position.set(w * 0.27, 0, d * 0.22); P.add(pg);
  const sand = box(16, 0.12, 11, '#f3dc9a', 0, 0.08, 0, 0); sand.castShadow = false; pg.add(sand);
  // slide
  pg.add(box(2.4, 4.2, 2.4, '#ff4d6d', -5, 2.1, -2.5, 0.2), box(2.8, 0.3, 2.8, '#ffd23b', -5, 4.35, -2.5, 0.05));
  const sl = box(1.8, 0.25, 6.2, '#3bb4ff', -5, 2.3, 0.9, 0.1); sl.rotation.x = 0.62; pg.add(sl);
  for (let i = 0; i < 5; i++) pg.add(box(1.6, 0.15, 0.15, '#666', -5, 0.6 + i * 0.75, -3.9, 0));
  // swing set
  const sf = mat('#e63946'); pg.add(box(7, 0.35, 0.35, sf, 2.6, 5, -3, 0.1));
  for (const x of [-0.8, 6]) for (const z of [-4.2, -1.8]) { const l = box(0.3, 5.3, 0.3, sf, x, 2.5, z, 0.05); l.rotation.x = z < -3 ? 0.22 : -0.22; pg.add(l); }
  W.swings = W.swings || [];
  for (const x of [1.3, 3.9]) { const sw = new THREE.Group(); sw.position.set(x, 5, -3); sw.add(box(0.06, 3.6, 0.06, '#444', -0.6, -1.8, 0, 0), box(0.06, 3.6, 0.06, '#444', 0.6, -1.8, 0, 0), box(1.5, 0.2, 0.7, '#ffd23b', 0, -3.65, 0, 0.05)); pg.add(sw); W.swings.push(sw); }
  // merry-go-round + see-saw
  const mgr = new THREE.Group(); mgr.position.set(4, 0, 3); mgr.add(cyl(2.4, 2.4, 0.35, '#7b2bd1', 0, 0.6, 0, 24), cyl(0.2, 0.2, 1.6, '#ffd23b', 0, 1.4, 0, 8)); for (let i = 0; i < 4; i++) { const h = box(0.12, 0.9, 0.12, '#ffd23b', Math.cos(i * Math.PI / 2) * 1.8, 1.2, Math.sin(i * Math.PI / 2) * 1.8, 0); mgr.add(h); } pg.add(mgr); W.merry = mgr;
  pg.add(box(0.6, 0.9, 0.6, '#555', -2, 0.45, 3.5, 0.05)); const ss = box(6, 0.25, 0.8, '#20c9b0', -2, 1.0, 3.5, 0.08); ss.rotation.z = 0.18; pg.add(ss); W.seesaw = ss;
  // picnic tables
  for (const [x, z] of [[-w * 0.3, -d * 0.25], [-w * 0.16, -d * 0.3]]) { const t = new THREE.Group(); t.add(box(4, 0.25, 2.2, '#c98d55', 0, 2.2, 0, 0.05), box(4, 0.2, 0.7, '#c98d55', 0, 1.2, 1.6, 0.05), box(4, 0.2, 0.7, '#c98d55', 0, 1.2, -1.6, 0.05), box(0.25, 2.2, 3.6, '#8a5a32', -1.5, 1.1, 0, 0), box(0.25, 2.2, 3.6, '#8a5a32', 1.5, 1.1, 0, 0)); t.position.set(x, 0.1, z); P.add(t); }
  // park sign at the entrance facing the street
  const sg = new THREE.Group(); sg.add(box(0.4, 4, 0.4, '#6b3f1f', -3.2, 2, 0, 0), box(0.4, 4, 0.4, '#6b3f1f', 3.2, 2, 0, 0)); const sp = plane(7, 1.8, signTex('TOWN PARK', '#2f9e55', '#ffffff', 1024, 256)); sp.position.set(0, 4.3, 0.25); sg.add(sp, box(7.2, 2, 0.3, '#2f9e55', 0, 4.3, 0, 0.05));
  sg.position.set(0, 0, -d / 2 - 0.5); sg.rotation.y = Math.PI; P.add(sg);
  return P;
}

// Winding creek behind Time Mart: flowing water ribbon, sandy banks, rocks, reeds, bridges, trees
function ribbon(pts, width, y) {
  const pos = [], uv = [], idx = [];
  let len = 0;
  pts.forEach((p, i) => {
    const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    const dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    if (i) len += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    pos.push(p.x + nx * width / 2, y, p.z + nz * width / 2, p.x - nx * width / 2, y, p.z - nz * width / 2);
    uv.push(len / 12, 0, len / 12, 1);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function buildCreek(scene, W) {
  const zc = (x) => -96 + 9 * Math.sin(x / 26) + 4 * Math.sin(x / 9.5 + 1);
  const pts = []; for (let x = -175; x <= 175; x += 2) pts.push({ x, z: zc(x) });
  const bank = new THREE.Mesh(ribbon(pts, 17, 0.07), mat('#e2cc92')); bank.receiveShadow = true; scene.add(bank);
  const bank2 = new THREE.Mesh(ribbon(pts, 13, 0.09), mat('#c9b07a')); bank2.receiveShadow = true; scene.add(bank2);
  const waterT = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#3c9ff0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + rnd(i) * 0.3})`; const x = rnd(i + 1) * w, y = rnd(i + 2) * h; g.fillRect(x, y, 18 + rnd(i + 3) * 40, 3); } g.fillStyle = 'rgba(20,90,170,0.35)'; g.fillRect(0, h * 0.42, w, h * 0.16); });
  waterT.wrapS = waterT.wrapT = THREE.RepeatWrapping; W.creekTex = waterT;
  const water = new THREE.Mesh(ribbon(pts, 9.5, 0.14), new THREE.MeshStandardMaterial({ map: waterT, roughness: 0.12, metalness: 0.15, emissive: '#1a5a9a', emissiveIntensity: 0.25 }));
  water.receiveShadow = true; scene.add(water);
  // rocks, reeds and trees along both banks
  const rockM = mat('#9aa0a8', { flatShading: true }), reedM = mat('#3f9e3a'), catM = mat('#6b3f1f');
  for (let i = 0; i < 70; i++) {
    const x = -170 + i * 5 + rnd(i) * 3, side = i % 2 ? 1 : -1, z = zc(x) + side * (5.2 + rnd(i + 5) * 2.2);
    if (i % 3 === 0) { const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + rnd(i + 9) * 0.9, 0), rockM); r.position.set(x, 0.35, z); r.rotation.set(rnd(i) * 3, rnd(i + 1) * 3, 0); r.castShadow = true; scene.add(r); }
    else { for (let k = 0; k < 4; k++) { const h = 1.6 + rnd(i * 4 + k) * 1.4; const rd = box(0.14, h, 0.14, reedM, x + (k - 1.5) * 0.35, h / 2, z + rnd(i + k) * 0.6, 0); rd.rotation.z = (rnd(i + k * 3) - 0.5) * 0.4; scene.add(rd); if (k % 2) scene.add(box(0.28, 0.7, 0.28, catM, rd.position.x, h, rd.position.z, 0.1)); } }
  }
  for (let i = 0; i < 24; i++) { const x = -165 + i * 14 + rnd(i + 40) * 6, side = i % 2 ? 1 : -1; if (Math.abs(x) < 8 || Math.abs(x + 60) < 8) continue; scene.add(makeTree(x, zc(x) + side * (11 + rnd(i + 2) * 5), 1.0 + rnd(i + 3) * 0.4, i)); }
  // lily pads + stepping stones
  for (let i = 0; i < 16; i++) { const x = -120 + i * 15 + rnd(i) * 6; const lp = cyl(0.7, 0.7, 0.05, '#3fae4a', x, 0.2, zc(x) + (rnd(i + 3) - 0.5) * 5, 12); lp.castShadow = false; scene.add(lp); }
  for (let i = 0; i < 5; i++) { const st = cyl(0.9, 1.0, 0.4, '#b9bec6', 34, 0.25, zc(34) - 3.6 + i * 1.8, 10); scene.add(st); }
  // wooden arch bridges
  for (const bx of [0, -60]) {
    const bz = zc(bx), ang = Math.atan2(zc(bx + 1) - zc(bx - 1), 2);
    const br = new THREE.Group(); br.position.set(bx, 0, bz); br.rotation.y = -ang; scene.add(br);
    for (let i = 0; i < 9; i++) { const zz = -8 + i * 2, y = 0.4 + Math.sin((i / 8) * Math.PI) * 1.6; const pl = box(5, 0.35, 2.1, '#a0612e', 0, y, zz, 0.05); pl.rotation.x = -Math.cos((i / 8) * Math.PI) * 0.35; br.add(pl); }
    for (const sx of [-2.6, 2.6]) for (let i = 0; i <= 8; i += 2) { const y = 0.4 + Math.sin((i / 8) * Math.PI) * 1.6; br.add(box(0.3, 1.8, 0.3, '#7a4a25', sx, y + 0.9, -8 + i * 2, 0.04)); }
    for (const sx of [-2.6, 2.6]) for (let i = 0; i < 8; i++) { const y = 0.4 + Math.sin(((i + 0.5) / 8) * Math.PI) * 1.6; const rl = box(0.22, 0.22, 2.1, '#7a4a25', sx, y + 1.75, -7 + i * 2, 0.04); rl.rotation.x = -Math.cos(((i + 0.5) / 8) * Math.PI) * 0.35; br.add(rl); }
  }
  // dirt path from the back park down to the near bridge
  const path = box(4, 0.12, 14, '#e2cc92', 0, 0.06, -80, 0); path.castShadow = false; scene.add(path);
}


// ---------------- Beach boardwalk town (same coordinates as the regular town) ----------------
function makePalm(x, z, h = 9, lean = 0.25, rot = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const tm = mat('#a0723f'); let px = 0, py = 0;
  for (let i = 0; i < 7; i++) { const segH = h / 7; const c = cyl(0.42 - i * 0.03, 0.5 - i * 0.03, segH * 1.05, tm, px, py + segH / 2, 0, 8); c.rotation.z = -lean * 0.4; g.add(c); px += Math.sin(lean * 0.4) * segH * (i / 4); py += segH; }
  const top = new THREE.Group(); top.position.set(px, py, 0); g.add(top);
  const leaf = mat('#2fae4a'), leaf2 = mat('#3fc95a');
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const f = box(4.2, 0.18, 1.1, i % 2 ? leaf : leaf2, Math.cos(a) * 2.0, -0.5, Math.sin(a) * 2.0, 0.08); f.rotation.y = -a; f.rotation.z = Math.cos(a) * 0.45; f.rotation.x = -Math.sin(a) * 0.45; top.add(f); }
  for (let i = 0; i < 3; i++) top.add(sphere(0.38, '#6b4423', Math.cos(i * 2.1) * 0.5, -0.5, Math.sin(i * 2.1) * 0.5));
  return g;
}
function buildBeach(scene, A, W) {
  scene.fog = new THREE.Fog('#bfe6ff', 280, 760);
  // sand + wet sand + ocean
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(1600, 900), mat('#f3dba0', { roughness: 0.95 })); sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0, 150); sand.receiveShadow = true; scene.add(sand);
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(1600, 14), mat('#d9bd82', { roughness: 0.6 })); wet.rotation.x = -Math.PI / 2; wet.position.set(0, 0.02, -50); wet.receiveShadow = true; scene.add(wet);
  const waveT = canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1f8fe0'); gr.addColorStop(1, '#3fb6f0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.12 + rnd(i) * 0.25})`; g.fillRect(rnd(i + 1) * w, rnd(i + 2) * h, 24 + rnd(i + 3) * 50, 3); } });
  waveT.wrapS = waveT.wrapT = THREE.RepeatWrapping; waveT.repeat.set(30, 14); W.waveTex = waveT;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 700), new THREE.MeshStandardMaterial({ map: waveT, roughness: 0.12, metalness: 0.2, emissive: '#0d4f8a', emissiveIntensity: 0.25 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.06, -55 - 350); sea.receiveShadow = true; scene.add(sea);
  const foamM = mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.3 });
  W.foam = []; for (let i = 0; i < 3; i++) { const f = new THREE.Group(); for (let x = -260; x <= 260; x += 6) { const b = box(6.4, 0.12, 0.9 + rnd(x + i) * 0.8, foamM, x, 0.1, Math.sin(x * 0.07 + i) * 0.8, 0.05); b.castShadow = false; f.add(b); } f.position.z = -56 - i * 7; scene.add(f); W.foam.push(f); }
  W.beachTick = (t) => { W.waveTex.offset.set(t * 0.01, -t * 0.04); W.foam.forEach((f, i) => { const k = ((t * 0.18 + i / 3) % 1); f.position.z = -70 + k * 16; f.scale.z = 1 - k * 0.5; f.children.forEach((b) => (b.visible = k < 0.92)); }); };
  // boardwalk with railing and lamps
  const plankT = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#c4935a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, h / 2, w, 3); });
  plankT.wrapS = plankT.wrapT = THREE.RepeatWrapping; plankT.repeat.set(60, 2);
  const bw = new THREE.Mesh(new THREE.BoxGeometry(320, 0.4, 9), new THREE.MeshStandardMaterial({ map: plankT, roughness: 0.8 })); bw.position.set(0, 0.2, 8.5); bw.receiveShadow = true; bw.castShadow = true; scene.add(bw);
  const railM = mat('#ffffff');
  for (let x = -158; x <= 158; x += 4) { if (Math.abs(x) < 4) continue; scene.add(box(0.25, 1.4, 0.25, railM, x, 1.1, 4.3, 0.04)); }
  for (const [a, b] of [[-158, -4], [4, 158]]) { const r = box(b - a, 0.2, 0.3, railM, (a + b) / 2, 1.85, 4.3, 0.05); scene.add(r); }
  for (let x = -150; x <= 150; x += 22) { const l = new THREE.Group(); l.add(cyl(0.18, 0.24, 6.5, '#2f6fdc', 0, 3.25, 0), sphere(0.6, mat('#fff6c2', { emissive: '#ffe9a0', emissiveIntensity: 0.6 }), 0, 6.8, 0)); l.position.set(x + 7, 0.4, 12.3); scene.add(l); }
  // beach shops facing the ocean
  const shops = [['SURF SHOP', '#2fb6e6', 'surf'], ['ICE CREAM', '#ff8fb8', 'cone'], ['SMOOTHIES', '#7ee070', 'cup'], ['ARCADE', '#a35bff', 'star'], ['TACOS', '#ffb347', 'none'], ['SHADES', '#ffe14d', 'glasses'], ['BEACH TOYS', '#ff6b6b', 'ball'], ['FRIES', '#ffd23b', 'none'], ['DONUTS', '#ff9ad5', 'donut'], ['TOWELS', '#20c9b0', 'none'], ['LEMONADE', '#fff176', 'cup'], ['HOT DOGS', '#ff7043', 'none']];
  const stripeT = (c) => { const t = canvasTex(128, 32, (g, w, h) => { for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16) % 2 ? '#ffffff' : c; g.fillRect(x, 0, 16, h); } }); return t; };
  shops.forEach(([name, col, top], i) => {
    const x = -110 + i * 20, w = 15, h = 7 + (i % 3) * 1.5, d = 9;
    const g = new THREE.Group(); g.position.set(x, 0.4, 19.5); g.rotation.y = Math.PI; scene.add(g);
    g.add(box(w, h, d, col, 0, h / 2, 0, 0.2), box(w + 0.6, 0.6, d + 0.6, '#ffffff', 0, h + 0.3, 0, 0.1));
    const aw = new THREE.Mesh(new THREE.BoxGeometry(w - 1, 0.25, 3.2), new THREE.MeshStandardMaterial({ map: stripeT(col) })); aw.position.set(0, h * 0.58, d / 2 + 1.5); aw.rotation.x = 0.28; aw.castShadow = true; g.add(aw);
    g.add(box(w - 3, 2.6, 0.3, '#ffffff', 0, 1.3 + 0.3, d / 2 + 0.1, 0.05), box(w - 3.4, 2.3, 0.2, '#8fd8ff', 0, 1.6, d / 2 + 0.22, 0.04));
    const sg = plane(w - 2, 2.2, signTex(name, '#ffffff', '#1a3a6a', 1024, 160, 'Luckiest Guy')); sg.position.set(0, h - 1.3, d / 2 + 0.06); g.add(sg);
    // giant roof props
    const ty = h + 0.6;
    if (top === 'surf') { const b = box(1.4, 6, 0.3, '#ff6b3b', 0, ty + 3, 0, 0.5); b.rotation.z = 0.2; g.add(b, box(0.3, 5.6, 0.32, '#ffffff', 0.2, ty + 3, 0, 0.1)); }
    if (top === 'cone') { const c = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.4, 16), mat('#e3a857')); c.rotation.x = Math.PI; c.position.set(0, ty + 1.7, 0); g.add(c, sphere(1.5, '#ff9ccf', 0, ty + 3.8, 0), sphere(1.2, '#9bf0c8', 0.3, ty + 5.4, 0), sphere(0.35, '#e8304a', 0.3, ty + 6.7, 0)); }
    if (top === 'cup') { g.add(cyl(1.3, 1.0, 3.2, '#ffffff', 0, ty + 1.6, 0, 16), cyl(1.32, 1.32, 0.3, col, 0, ty + 3.3, 0, 16), cyl(0.12, 0.12, 2.6, '#ff4fa0', 0.5, ty + 4.2, 0, 8)); }
    if (top === 'star') { for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; const r = box(0.8, 2.4, 0.5, mat('#ffe14d', { emissive: '#ffd000', emissiveIntensity: 0.4 }), Math.sin(a) * 1.1, ty + 2.2 + Math.cos(a) * 1.1, 0, 0.2); r.rotation.z = -a; g.add(r); } }
    if (top === 'glasses') { g.add(box(2.4, 1.4, 0.4, '#111', -1.5, ty + 1.2, 0, 0.4), box(2.4, 1.4, 0.4, '#111', 1.5, ty + 1.2, 0, 0.4), box(1.0, 0.3, 0.3, '#111', 0, ty + 1.5, 0, 0.1)); }
    if (top === 'ball') { const b = sphere(1.6, '#ffffff', 0, ty + 1.6, 0); g.add(b); for (let k = 0; k < 3; k++) { const s2 = new THREE.Mesh(new THREE.SphereGeometry(1.62, 16, 8, k * Math.PI * 2 / 3, 0.9), mat(['#ff3b3b', '#3bb4ff', '#ffd23b'][k])); s2.position.set(0, ty + 1.6, 0); g.add(s2); } }
    if (top === 'donut') { const t2 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.7, 12, 24), mat('#ff9ad5')); t2.position.set(0, ty + 2.3, 0); g.add(t2); }
  });
  // hotels behind the shops + green hills
  const hot = ['building_f', 'building_g', 'building_e', 'building_a', 'skyscraper_a', 'building_h'];
  for (let i = 0; i < 11; i++) { const b = kenney(A, hot[i % hot.length], 15, ['#fff6e8', '#ffe0ec', '#e0f4ff', '#fff3c4', '#e8ffe8'][i % 5]); b.position.set(-115 + i * 23, 0, 44 + (i % 2) * 6); b.rotation.y = Math.PI; scene.add(b); }
  for (let i = 0; i < 14; i++) { const h = new THREE.Mesh(new THREE.ConeGeometry(40 + rnd(i) * 30, 50 + rnd(i + 4) * 40, 6), mat(i % 2 ? '#4cbf56' : '#3fa84a', { flatShading: true })); h.position.set(-260 + i * 40, 18, 200 + rnd(i + 2) * 60); scene.add(h); }
  // palms along the boardwalk and on the sand
  for (let x = -150; x <= 150; x += 15) scene.add(makePalm(x + 3, 14.0, 9 + rnd(x) * 3, 0.25 + rnd(x + 1) * 0.3, rnd(x + 2) * 6));
  for (const [x, z] of [[-34, -6], [30, -26], [-46, -18], [52, -14], [-70, -10], [76, -24], [18, -40], [-28, -40]]) scene.add(makePalm(x, z, 10, 0.35, x));
  // umbrellas, towels, balls, surfboards
  const umb = (x, z, c, rot = 0) => { const g = new THREE.Group(); g.add(cyl(0.1, 0.1, 5, '#ffffff', 0, 2.5, 0, 6)); const cone = new THREE.Mesh(new THREE.ConeGeometry(3, 1.3, 12, 1, true), new THREE.MeshStandardMaterial({ map: stripeT(c), side: THREE.DoubleSide })); cone.position.y = 5; cone.castShadow = true; g.add(cone); g.position.set(x, 0, z); g.rotation.z = 0.12; g.rotation.y = rot; scene.add(g); };
  const towel = (x, z, c, r = 0) => { const t = box(2.2, 0.06, 4.2, c, x, 0.05, z, 0.02); t.rotation.y = r; t.castShadow = false; scene.add(t); };
  [[-40, -30, '#ff4fa0'], [-58, -24, '#3bb4ff'], [-76, -32, '#ffd23b'], [40, -36, '#7dff7a'], [62, -30, '#ff6b3b'], [84, -38, '#a35bff'], [-92, -20, '#20c9b0'], [100, -22, '#ff4fa0']].forEach(([x, z, c], i) => { umb(x, z, c, i); towel(x + 2.5, z + 1.5, c, i * 0.3); });
  for (let i = 0; i < 5; i++) scene.add(sphere(0.8, ['#ff3b3b', '#ffd23b', '#3bb4ff'][i % 3], -60 + i * 33, 0.8, -36 + (i % 2) * 6));
  for (let i = 0; i < 4; i++) { const b = box(1.1, 5.5, 0.3, ['#ff6b3b', '#2fb6e6', '#ffe14d', '#ff4fa0'][i], 42 + i * 1.6, 2.4, -6, 0.5); b.rotation.z = (i - 1.5) * 0.08; scene.add(b); }
  // volleyball net, lifeguard tower, sandcastle, pier
  scene.add(box(0.25, 5, 0.25, '#ffffff', -60, 2.5, -8), box(0.25, 5, 0.25, '#ffffff', -46, 2.5, -8), box(14, 1.4, 0.05, mat('#ffffff', { transparent: true, opacity: 0.7 }), -53, 4.2, -8, 0));
  const lg = new THREE.Group(); lg.position.set(-26, 0, -34); scene.add(lg);
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) lg.add(box(0.35, 6, 0.35, '#ffffff', x, 3, z, 0.05));
  lg.add(box(4.6, 0.4, 4.6, '#ffffff', 0, 6.1, 0, 0.05), box(4, 3, 4, '#e63946', 0, 7.8, 0, 0.1), box(4.6, 0.4, 4.6, '#ffffff', 0, 9.5, 0, 0.05), box(2.4, 1.2, 0.2, '#8fd8ff', 0, 8.0, 2.05, 0.03));
  const lgs = plane(3.6, 0.9, signTex('LIFEGUARD', '#e63946', '#ffffff', 512, 128)); lgs.position.set(0, 9.0, 2.1); lg.add(lgs);
  const sc = new THREE.Group(); sc.position.set(16, 0, -30); scene.add(sc);
  const sm = mat('#e8c78a'); sc.add(box(4, 1.6, 4, sm, 0, 0.8, 0, 0.1)); for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { sc.add(cyl(0.7, 0.8, 2.8, sm, x, 1.4, z, 10)); const c = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.0, 10), sm); c.position.set(x, 3.3, z); sc.add(c); } sc.add(box(0.05, 1.2, 0.6, '#e63946', 0, 3.0, 0, 0), box(0.06, 1.4, 0.06, '#5a3a22', 0, 2.5, 0, 0));
  const pier = new THREE.Group(); pier.position.set(70, 0, -46); scene.add(pier);
  pier.add(new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 110), new THREE.MeshStandardMaterial({ map: plankT, roughness: 0.8 }))); pier.children[0].position.set(0, 2.2, -55);
  for (let z = 0; z >= -110; z -= 8) for (const x of [-3.6, 3.6]) pier.add(cyl(0.35, 0.35, 3, '#6b4a2a', x, 0.9, z, 8));
  pier.add(box(7, 4, 7, '#ffffff', 0, 4.4, -106, 0.1), box(7.6, 0.6, 7.6, '#2fb6e6', 0, 6.6, -106, 0.1));
  // islands + lighthouse on the horizon
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(18 + rnd(i) * 22, 14 + rnd(i + 1) * 16, 7), mat('#3fa84a', { flatShading: true })); m.position.set(-280 + i * 110, 4, -380 - rnd(i + 3) * 80); scene.add(m); }
  const lhT = canvasTex(32, 128, (g, w, h) => { for (let y = 0; y < h; y += 32) { g.fillStyle = (y / 32) % 2 ? '#e63946' : '#ffffff'; g.fillRect(0, y, w, 32); } });
  const lh = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 26, 16), new THREE.MeshStandardMaterial({ map: lhT })); lh.position.set(-170, 13, -360); scene.add(lh, sphere(2.4, mat('#fff6c2', { emissive: '#ffe9a0', emissiveIntensity: 1 }), -170, 27, -360));
  // the bench Jay sits on (same spot as the town bench)
  W.bench = new THREE.Group(); W.bench.add(box(6, 0.4, 1.8, '#a0612e', 0, 1.6, 0, 0.1), box(6, 1.6, 0.35, '#a0612e', 0, 2.6, -0.8, 0.1), box(0.4, 1.6, 1.6, '#333', -2.6, 0.8, 0, 0), box(0.4, 1.6, 1.6, '#333', 2.6, 0.8, 0, 0));
  W.bench.position.set(25, 0.3, -12); scene.add(W.bench);
  W.traffic = [];
}

export function buildWorld(scene, A, opts = {}) {
  const W = {};
  // sky
  scene.background = canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2f8fff'); gr.addColorStop(0.55, '#7cc4ff'); gr.addColorStop(1, '#d7f0ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  W.skyDay = scene.background;
  W.skySunset = canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3b4fb8'); gr.addColorStop(0.45, '#f08a7a'); gr.addColorStop(0.8, '#ffc36b'); gr.addColorStop(1, '#ffe2a6'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  W.skyMorning = canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5aa8ff'); gr.addColorStop(0.6, '#ffd2a8'); gr.addColorStop(1, '#fff0d0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  scene.fog = new THREE.Fog('#cfeaff', 260, 650);

  if (opts.theme === 'beach') { buildBeach(scene, A, W); } else {
  // ground
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), mat('#5cc85a'));
  grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const road = (w, d, x, z) => { const m = box(w, 0.12, d, '#4a4d57', x, 0.06, z, 0); m.castShadow = false; scene.add(m); };
  const walk = (w, d, x, z) => { const m = box(w, 0.3, d, '#dcc08f', x, 0.15, z, 0.05); m.castShadow = false; scene.add(m); };
  road(260, 12, 0, 0); road(12, 200, -110, 0); road(12, 200, 110, 0);
  walk(260, 4, 0, -8); walk(260, 4, 0, 8);
  for (let x = -125; x < 130; x += 8) { const m = box(3, 0.13, 0.4, '#ffd84a', x, 0.07, 0, 0); m.castShadow = false; scene.add(m); }
  // crosswalk
  for (let i = 0; i < 6; i++) { const m = box(1.2, 0.14, 6, '#ffffff', -6 + i * 2.2, 0.08, 0, 0); m.castShadow = false; scene.add(m); }
  // plaza
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(44, 12), new THREE.MeshStandardMaterial({ map: (() => { const t = tileTex('#f3efe6', '#e2dccf', 8); t.repeat.set(6, 2); return t; })() }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.32, -16); plaza.receiveShadow = true; scene.add(plaza);

  // ---- TIME MART exterior (front at z=-22) ----
  const tm = new THREE.Group(); tm.position.set(0, 0, -34); scene.add(tm);
  // hollow shell so the doors and windows look into a real store
  const shellM = mat('#f6f1ff');
  tm.add(box(34, 15, 1, shellM, 0, 7.5, -11.5, 0.1), box(1, 15, 24, shellM, -16.5, 7.5, 0, 0.1), box(1, 15, 24, shellM, 16.5, 7.5, 0, 0.1), box(34, 1, 24, shellM, 0, 14.5, 0, 0.1));
  tm.add(box(34, 5.8, 1, shellM, 0, 12.1, 11.5, 0.1), box(6, 2.0, 1, shellM, 0, 8.2, 11.5, 0.05));
  for (const [x0, x1] of [[-17, -13.75], [-8.25, -3], [3, 8.25], [13.75, 17]]) tm.add(box(x1 - x0, 9.2, 1, shellM, (x0 + x1) / 2, 4.6, 11.5, 0.05));
  for (const x of [-11, 11]) tm.add(box(5.5, 2.2, 1, shellM, x, 1.1, 11.5, 0.05));
  buildStoreInterior(tm);
  tm.add(box(35, 1.2, 25, '#7b2bd1', 0, 15.6, 0, 0.2));
  tm.add(box(14.2, 2.2, 1, '#7b2bd1', -10.1, 1.1, 12.1, 0.1), box(14.2, 2.2, 1, '#7b2bd1', 10.1, 1.1, 12.1, 0.1));
  for (const x of [-14, -8, 8, 14]) tm.add(box(1.3, 13, 1.3, '#ffd34a', x, 6.5, 12.3, 0.2, { metalness: 0.5, roughness: 0.3 }));
  const glass = new THREE.MeshStandardMaterial({ color: '#a8e2ff', metalness: 0.4, roughness: 0.1, emissive: '#2a5570' });
  const winGlass = new THREE.MeshStandardMaterial({ color: '#cfeeff', metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.28 });
  tm.add(box(5.5, 7, 0.2, winGlass, -11, 5.7, 12.2, 0.05), box(5.5, 7, 0.2, winGlass, 11, 5.7, 12.2, 0.05));
  // sliding doors
  W.tmDoorL = box(3, 7, 0.25, glass, -1.5, 3.7, 12.3, 0.05); W.tmDoorR = box(3, 7, 0.25, glass, 1.5, 3.7, 12.3, 0.05);
  tm.add(W.tmDoorL, W.tmDoorR, box(7, 0.6, 0.6, '#ffd34a', 0, 7.4, 12.3, 0.1));
  const sign = plane(22, 4.2, signTex(opts.storeName || 'TIME MART', '#7b2bd1', '#ffe14d', 1024, 196, 'Luckiest Guy', '#3a0d73'), { glow: 0.35 });
  sign.position.set(0, 10.4, 12.62); tm.add(sign); W.tmSign = sign;
  const tag = plane(14, 1.6, signTex(opts.storeTag || 'PAY WITH YOUR LIFE • NO MONEY ACCEPTED', '#ffe14d', '#3a0d73', 1024, 120, 'Fredoka'));
  tag.position.set(0, 13.6, 12.62); tm.add(tag);
  // giant clock on the roof
  const bigClock = makeClock(5.2); bigClock.position.set(0, 22.6, 10.5); W.bigClock = bigClock;
  if (!opts.noClock) { tm.add(bigClock); tm.add(box(2.4, 2.4, 2.4, '#7b2bd1', 0, 17.2, 10.5, 0.2)); }
  W.timeMartFront = new THREE.Vector3(0, 0, -21.7);

  // ---- town buildings ----
  const palette = ['#ff8fa3', '#7fd0ff', '#ffd36e', '#9cf09c', '#c7a6ff', '#ffb07a', '#80e8d8', '#f6f6f6'];
  const roofs = ['#d94a5a', '#3577d6', '#e5962b', '#2f9e55', '#7b48c9', '#c75b26'];
  let k = 0;
  const addB = (x, z, w, h, d, face, opts = {}) => { const b = building(w, h, d, palette[k % palette.length], roofs[k % roofs.length], { door: true, awning: k % 2 ? roofs[(k + 2) % roofs.length] : null, ...opts }); b.position.set(x, 0, z); b.rotation.y = face; scene.add(b); k++; return b; };
  // shops & apartments from Kenney City Kit (CC0), tinted bright
  const tints = ['#ffa3b1', '#94d8ff', '#ffd978', '#aef0a4', '#d2b6ff', '#ffbf94', '#93f2df', '#fff1a8'];
  const blds = ['building_a', 'building_b', 'building_c', 'building_d', 'building_e', 'building_f', 'building_g', 'building_h'];
  [-104, -89, -74, -59, -6, 9, 24, 39, 54, 69, 84, 99, 114].forEach((x, i) => {
    const b = kenney(A, blds[(i * 3) % 8], 14, tints[i % 8]); b.position.set(x, 0, 19 + (i % 3)); b.rotation.y = Math.PI; scene.add(b);
  });
  [-106, -91, -76, -61, -46, -32, 31, 100, 115].forEach((x, i) => {
    const b = kenney(A, blds[(i * 5 + 2) % 8], 14, tints[(i + 3) % 8]); b.position.set(x, 0, -24 - (i % 2) * 2); scene.add(b);
  });
  // parked cars along the curbs
  const cars = ['sedan', 'suv', 'taxi', 'van', 'hatchback_sports', 'police_car', 'delivery_van'];
  [[-90, 4.6], [-70, 4.6], [30, 4.6], [55, 4.6], [80, 4.6], [-80, -4.6], [-50, -4.6], [40, -4.6], [70, -4.6], [95, -4.6]].forEach(([x, z], i) => {
    const c = kenney(A, cars[i % cars.length], 3.0); c.position.set(x, 0.12, z); c.rotation.y = z > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(c);
  });
  // moving traffic (positioned per frame by the film)
  W.traffic = ['taxi', 'sedan', 'van', 'suv', 'sedan_sports', 'police_car'].map((n) => { const c = kenney(A, n, 3.0); c.visible = false; scene.add(c); return c; });
  // hedges and Leo's picket fence
  for (let x = -100; x <= 110; x += 9) { if (x > -42 && x < -14) continue; const b = kenney(A, 'bush_large', 9, x % 2 ? '#58cc54' : '#6edb5f', true); b.position.set(x + 2, 0.3, 12.4); b.rotation.y = x; scene.add(b); }
  for (let x = -39; x <= -18; x += 6) { if (Math.abs(x + 28) < 4) continue; const f = kenney(A, 'fence', 6, '#ffffff', true); f.position.set(x, 0, 11.8); scene.add(f); }
  // school
  const school = building(34, 12, 16, '#ffcf7a', '#c0392b', { door: true });
  school.position.set(68, 0, -32); scene.add(school);
  const ss = plane(14, 2.4, signTex('TOWN HIGH', '#c0392b', '#fff', 1024, 176)); ss.position.set(68, 9.5, -23.9); scene.add(ss);
  W.school = new THREE.Vector3(68, 0, -20);
  // bench near road
  W.bench = new THREE.Group(); W.bench.add(box(6, 0.4, 1.8, '#a0612e', 0, 1.6, 0, 0.1), box(6, 1.6, 0.35, '#a0612e', 0, 2.6, -0.8, 0.1), box(0.4, 1.6, 1.6, '#333', -2.6, 0.8, 0, 0), box(0.4, 1.6, 1.6, '#333', 2.6, 0.8, 0, 0));
  W.bench.position.set(25, 0.3, -12); scene.add(W.bench);

  // Leo's house with porch (front faces -z, toward road) at x=-30
  const house = building(18, 11, 14, '#9fd8ff', '#3b5fc4', { door: true, doorColor: '#c0392b' });
  house.position.set(-28, 0, 30); house.rotation.y = Math.PI; scene.add(house);
  const porch = box(18, 0.8, 6, '#c98d55', -28, 0.4, 20, 0.05); scene.add(porch);
  for (const x of [-36, -20]) scene.add(box(0.6, 8.4, 0.6, '#ffffff', x, 5.0, 17.5, 0.1));
  scene.add(box(19, 0.5, 7, '#3b5fc4', -28, 9.4, 20.3, 0.1));
  // rocking chair
  W.chair = new THREE.Group(); W.chair.add(box(2.4, 0.3, 2.2, '#8a5a32', 0, 1.6, 0, 0.08), box(2.4, 2.8, 0.3, '#8a5a32', 0, 3.0, -1.0, 0.08), box(0.25, 1.5, 0.25, '#8a5a32', -1.0, 0.85, 0.8, 0.04), box(0.25, 1.5, 0.25, '#8a5a32', 1.0, 0.85, 0.8, 0.04), box(0.25, 1.5, 0.25, '#8a5a32', -1.0, 0.85, -0.8, 0.04), box(0.25, 1.5, 0.25, '#8a5a32', 1.0, 0.85, -0.8, 0.04));
  W.chair.position.set(-31, 0.8, 20.5); W.chair.rotation.y = Math.PI; scene.add(W.chair);
  W.porch = new THREE.Vector3(-28, 0.8, 20);

  // trees & lamps
  const treeSpots = [[-60, 12], [-20, 12], [16, 12], [44, 13], [86, 13], [-84, -14], [-56, -14], [-26, -15], [22, -15], [52, -14], [84, -15], [-120, 30], [120, 30], [-120, -40], [130, -30], [-6, 14], [-45, 40], [-10, 42], [20, 40], [60, 45]];
  treeSpots.filter(([x, z]) => !(x > -6 && x < 52 && z > 32 && z < 64) && !(x > -28 && x < 28 && z < -44 && z > -76)).forEach(([x, z], i) => scene.add(makeTree(x, z, 0.9 + rnd(i) * 0.4, i)));
  buildPark(scene, A, W, 23, 48, 54, 30, true);
  buildPark(scene, A, W, 0, -60, 52, 26, false);
  buildCreek(scene, W);
  for (let x = -100; x <= 100; x += 25) { const l = new THREE.Group(); l.add(cyl(0.2, 0.25, 7, '#2d2d38', 0, 3.5, 0), box(1.2, 0.6, 1.2, '#fff6c2', 0, 7.2, 0, 0.2, { emissive: '#ffe9a0', emissiveIntensity: 0.4 })); l.position.set(x + 3, 0, 10.5); scene.add(l); }
  // hills + far buildings
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, r = 240 + rnd(i) * 60;
    const h = new THREE.Mesh(new THREE.ConeGeometry(30 + rnd(i + 5) * 30, 40 + rnd(i + 9) * 50, 6), mat(i % 2 ? '#47b04f' : '#3d9e48', { flatShading: true }));
    h.position.set(Math.cos(a) * r, 15, Math.sin(a) * r); scene.add(h);
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + 0.1, r = 150 + rnd(i * 3) * 25;
    const nm = i % 3 === 0 ? ['skyscraper_a', 'skyscraper_b', 'skyscraper_c'][i % 3 === 0 ? (i / 3) % 3 : 0] : ['building_f', 'building_g', 'building_a', 'building_e'][i % 4];
    const b = kenney(A, nm, 16, ['#ffb3c0', '#a6dfff', '#ffe08a', '#bdf3b2', '#ddc6ff', '#ffc9a6'][i % 6]);
    b.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); b.lookAt(0, 0, 0); scene.add(b);
  }
  // fountain on plaza
  if (!opts.noFountain) scene.add(cyl(4, 4.3, 1, '#d9d4c8', -15, 0.8, -14), cyl(3.4, 3.4, 0.3, '#57b8ff', -15, 1.25, -14), cyl(0.6, 0.8, 2.5, '#d9d4c8', -15, 2, -14));
  }

  // ---- Time Mart INTERIOR ----
  const I = new THREE.Group(); I.position.copy(TM_IN); scene.add(I);
  const ft = tileTex('#ffffff', '#e9e1ff', 8); ft.repeat.set(6, 6);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.4 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; floor.receiveShadow = true; I.add(floor);
  I.add(box(48, 16, 1, '#c9a6ff', 0, 8, -14, 0), box(1, 16, 40, '#b48cff', -22, 8, 4, 0), box(1, 16, 40, '#b48cff', 22, 8, 4, 0));
  const isg = plane(16, 3, signTex('TIME MART', null, '#ffe14d', 1024, 192, 'Luckiest Guy', '#3a0d73'), { transparent: true });
  isg.position.set(0, 12.5, -13.4); I.add(isg);
  // shelves with products
  const prodColors = ['#ff4d4d', '#4dd2ff', '#ffd84d', '#7dff7a', '#ff8ad8', '#ffa54d', '#ffffff'];
  for (let sx = -18; sx <= 18; sx += 12) {
    const sh = new THREE.Group(); sh.position.set(sx, 0, -11.5);
    // open shelving unit: back panel + sides + top, stocked with boxes, cans and bottles
    sh.add(box(10, 9, 0.4, '#ffffff', 0, 4.5, -1.0, 0.05), box(0.35, 9, 2.6, '#ffffff', -5, 4.5, 0.1, 0.05), box(0.35, 9, 2.6, '#ffffff', 5, 4.5, 0.1, 0.05), box(10.3, 0.35, 2.6, '#9d6bf0', 0, 9.0, 0.1, 0.04));
    for (let r = 0; r < 4; r++) {
      sh.add(box(10, 0.25, 2.6, '#9d6bf0', 0, 1.4 + r * 2.1, 0.1, 0.04));
      const base = 1.53 + r * 2.1;
      for (let c = 0; c < 9; c++) {
        const x = -4.2 + c * 1.05, col = prodColors[(r * 3 + c + sx) % 7], kind = (r + c + sx) % 3, rr = rnd(r * 9 + c + sx);
        let m;
        if (kind === 0) { const h = 1.3 + rr * 0.4; m = box(0.85, h, 0.55, col, x, base + h / 2, 0.2, 0.05); sh.add(m, box(0.6, 0.35, 0.02, '#ffffff', x, base + h * 0.6, 0.48, 0)); }
        else if (kind === 1) { m = cyl(0.32, 0.32, 0.8, col, x, base + 0.4, 0.25, 12); sh.add(m, cyl(0.33, 0.33, 0.25, '#ffffff', x, base + 0.45, 0.25, 12)); }
        else { m = cyl(0.24, 0.26, 1.3, col, x, base + 0.65, 0.25, 10); sh.add(m, cyl(0.12, 0.12, 0.3, '#ffffff', x, base + 1.45, 0.25, 8)); }
        m.castShadow = false;
      }
    }
    const pt = plane(3.2, 0.8, signTex(['5 MIN', '2 HRS', '1 YEAR', '3 DAYS'][(sx + 18) / 12], '#ffe14d', '#d4202f', 512, 128));
    pt.position.set(0, 9.6, 1.25); sh.add(pt);
    I.add(sh);
  }
  // counter + register
  I.add(box(12, 3.2, 2.6, '#7b2bd1', 0, 1.6, 0, 0.12), box(12.4, 0.3, 3, '#ffd34a', 0, 3.3, 0, 0.08));
  const reg = new THREE.Group(); reg.position.set(2.8, 3.45, 0.1);
  reg.add(box(2.4, 1.4, 1.8, '#2d2d38', 0, 0.7, 0, 0.12), box(2.0, 0.3, 1.0, '#555', 0, 1.5, 0.55, 0.05));
  W.regScreenTex = canvasTex(512, 256, () => {});
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshBasicMaterial({ map: W.regScreenTex, toneMapped: false }));
  scr.position.set(0, 2.35, 0.0); scr.rotation.x = -0.15; reg.add(box(2.4, 1.3, 0.3, '#2d2d38', 0, 2.35, -0.35, 0.08), scr);
  I.add(reg); W.register = reg;
  W.setScreen = (text, bg = '#0b2a14', fg = '#5dff8a') => {
    const t = W.regScreenTex; const g = t.userData.g; if (t.userData.last === text + bg) return; t.userData.last = text + bg;
    g.fillStyle = bg; g.fillRect(0, 0, 512, 256); g.fillStyle = fg; let s = 150; g.font = `${s}px "Luckiest Guy"`; while (g.measureText(text).width > 470) { s *= 0.92; g.font = `${s}px "Luckiest Guy"`; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 140); t.needsUpdate = true;
  };
  W.setScreen('READY');
  // fridge with sodas
  const fr = new THREE.Group(); fr.position.set(-16, 0, -4); fr.rotation.y = Math.PI / 2;
  fr.add(box(8, 10, 3, '#e8f6ff', 0, 5, 0, 0.15));
  fr.add(box(7.2, 9, 0.2, new THREE.MeshStandardMaterial({ color: '#bfeaff', transparent: true, opacity: 0.45, emissive: '#5ab0e0', emissiveIntensity: 0.3 }), 0, 5, 1.55, 0.05));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) fr.add(cyl(0.3, 0.3, 1.0, ['#e52b2b', '#2b7be5', '#2bbd4b'][(r + c) % 3], -3 + c * 0.85, 1.8 + r * 2.1, 0.6, 12));
  I.add(fr);
  // shoe wall
  const sw = new THREE.Group(); sw.position.set(18, 0, 0); sw.rotation.y = -Math.PI / 2;
  sw.add(box(14, 10, 1.4, '#fff1d6', 0, 5, 0, 0.1));
  for (let r = 0; r < 3; r++) { sw.add(box(13, 0.25, 2, '#c98d55', 0, 2.4 + r * 2.6, 0.9, 0.05)); for (let c = 0; c < 5; c++) sw.add(box(1.6, 0.8, 1.0, ['#ff3b6b', '#3bd4ff', '#ffe23b', '#ffffff', '#9b5bff'][(r + c) % 5], -5 + c * 2.5, 2.95 + r * 2.6, 1.2, 0.3)); }
  I.add(sw);

  // ---- HOME interior ----
  const H = new THREE.Group(); H.position.copy(HOME); scene.add(H);
  const wt = woodTex(); wt.repeat.set(5, 5);
  const hf = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.7 }));
  hf.rotation.x = -Math.PI / 2; hf.position.y = 0.01; hf.receiveShadow = true; H.add(hf);
  const wallT = canvasTex(256, 256, (g, w) => { g.fillStyle = '#ffe9c7'; g.fillRect(0, 0, w, w); g.fillStyle = '#ffdcae'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 14, w); });
  wallT.wrapS = wallT.wrapT = THREE.RepeatWrapping; wallT.repeat.set(6, 2);
  const wallM = new THREE.MeshStandardMaterial({ map: wallT });
  H.add(box(40, 14, 1, wallM, 0, 7, -12, 0), box(1, 14, 34, wallM, -18, 7, 4, 0), box(1, 14, 34, wallM, 18, 7, 4, 0));
  const win = plane(6, 5, windowTex('#ffe9c7')); win.position.set(-7, 7.5, -11.45); H.add(win);
  H.add(box(1, 0.2, 0.1, '#fff', 0, 0, 0)); // noop placeholder
  // dresser with receipt drawer (right of window)
  const dr = new THREE.Group(); dr.position.set(4, 0, -10.2); H.add(dr);
  dr.add(box(6, 4.2, 2.6, '#a66a3a', 0, 2.1, 0, 0.12));
  W.drawer = new THREE.Group(); W.drawer.position.set(0, 3.1, 0.2);
  W.drawer.add(box(5.4, 1.4, 2.6, '#c58450', 0, 0, 0, 0.08), box(1.2, 0.25, 0.3, '#ffd34a', 0, 0, 1.4, 0.08));
  const fill = box(5.0, 0.8, 2.2, '#ffffff', 0, 0.45, -0.1, 0.05); W.drawer.add(fill);
  dr.add(W.drawer);
  dr.add(box(5.4, 1.4, 0.2, '#c58450', 0, 1.2, 1.32, 0.08));
  // photo frame on dresser
  dr.add(box(1.4, 1.8, 0.2, '#ffd34a', -1.8, 5.1, -0.4, 0.05));
  // table + bread
  W.table = new THREE.Group(); W.table.position.set(-6, 0, -2); H.add(W.table);
  W.table.add(box(7, 0.4, 4.5, '#c98d55', 0, 3.2, 0, 0.1)); for (const [x, z] of [[-3, -1.8], [3, -1.8], [-3, 1.8], [3, 1.8]]) W.table.add(box(0.4, 3, 0.4, '#8a5a32', x, 1.5, z, 0.05));
  W.table.add(cyl(1.2, 1.0, 0.15, '#ffffff', 0, 3.5, 0.4), box(1.6, 0.7, 0.9, '#e0b070', 0, 3.85, 0.4, 0.3), cyl(0.35, 0.3, 1.0, new THREE.MeshStandardMaterial({ color: '#cfeeff', transparent: true, opacity: 0.6 }), 1.8, 4.0, 0.6, 12));
  // whiteboard
  const wb = plane(9, 5, canvasTex(900, 500, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9aa'; g.lineWidth = 16; g.strokeRect(0, 0, w, h);
    g.font = '72px "Luckiest Guy"'; g.fillStyle = '#2156d9'; g.fillText('MY PLAN:', 60, 120);
    g.font = '104px "Luckiest Guy"'; g.fillStyle = '#d4202f'; g.fillText('LIVE FOREVER', 60, 260);
    g.font = '48px "Fredoka"'; g.fillStyle = '#333'; g.fillText('1. buy nothing  2. ???  3. immortal', 60, 380);
    g.strokeStyle = '#20a040'; g.lineWidth = 14; g.beginPath(); g.moveTo(740, 120); g.lineTo(780, 170); g.lineTo(860, 60); g.stroke();
  }));
  wb.position.set(10.5, 7.5, -11.4); H.add(wb);
  // door frame (to the right wall area, facing +z camera) at x=-14
  H.add(box(1, 9, 1.2, '#ffffff', -15.6, 4.5, -11.3, 0.05), box(1, 9, 1.2, '#ffffff', -10.4, 4.5, -11.3, 0.05), box(6.2, 1, 1.2, '#ffffff', -13, 9.3, -11.3, 0.05));
  const dark = box(4.4, 8.8, 0.3, '#5a3a22', -13, 4.4, -11.6, 0); H.add(dark);
  // sofa
  H.add(box(8, 2, 3.2, '#e86a5a', 8, 1, 2, 0.3), box(8, 3, 1, '#e86a5a', 8, 2.5, 0.6, 0.3));

  // ---- SHOP strip: kitchen (grandma), sewing (mom), garage (Leo) ----
  const S = new THREE.Group(); S.position.copy(SHOP); scene.add(S);
  const sf = new THREE.Mesh(new THREE.PlaneGeometry(90, 30), new THREE.MeshStandardMaterial({ map: (() => { const t = tileTex('#ffffff', '#ffe0e6', 8); t.repeat.set(12, 4); return t; })() }));
  sf.rotation.x = -Math.PI / 2; sf.position.y = 0.01; sf.receiveShadow = true; S.add(sf);
  S.add(box(90, 14, 1, '#bff0d9', 0, 7, -8, 0));
  // kitchen at x=-25
  S.add(box(12, 3.4, 3, '#ffffff', -25, 1.7, -5.8, 0.1), box(12.2, 0.3, 3.2, '#5c6370', -25, 3.5, -5.8, 0.05));
  S.add(box(4, 3.4, 3, '#d9d9d9', -20, 1.7, -5.8, 0.1), box(3, 1.8, 0.2, '#222', -20, 1.7, -4.25, 0.05));
  W.bread = new THREE.Group(); W.bread.add(box(2.2, 1.0, 1.2, '#d99a4e', 0, 0.5, 0, 0.45), box(1.8, 0.3, 0.9, '#f0c27b', 0, 1.0, 0, 0.12));
  W.bread.position.set(-25.5, 3.65, -5.3); S.add(W.bread);
  // sewing at x=0
  S.add(box(8, 0.4, 4, '#c98d55', 0, 3.2, -4.5, 0.1), box(0.4, 3, 0.4, '#8a5a32', -3.5, 1.5, -4.5, 0), box(0.4, 3, 0.4, '#8a5a32', 3.5, 1.5, -4.5, 0));
  S.add(box(2.4, 1.4, 1.2, '#ffffff', 1.2, 4.1, -5, 0.2), box(0.6, 1.6, 1.0, '#ffffff', 0.4, 4.6, -5, 0.15));
  W.fabric = box(3.4, 0.08, 2.4, '#ff7ab8', -1.2, 3.45, -4.2, 0.02); S.add(W.fabric);
  W.shirtMade = box(1.8, 2.2, 0.15, '#ff7ab8', -1.2, 6.2, -7.3, 0.1); S.add(W.shirtMade);
  // garage at x=26: bike
  S.add(box(14, 0.2, 10, '#9aa0aa', 26, 0.11, -2, 0));
  W.bike = new THREE.Group(); W.bike.position.set(26, 0, -3);
  const wm = mat('#1a1a1a'); const fm = mat('#e63946', { metalness: 0.5, roughness: 0.3 });
  for (const x of [-1.6, 1.6]) { const w = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 8, 24), wm); w.position.set(x, 1.1, 0); W.bike.add(w); }
  const bar = (x1, y1, x2, y2) => { const l = Math.hypot(x2 - x1, y2 - y1); const b = cyl(0.09, 0.09, l, fm, (x1 + x2) / 2, (y1 + y2) / 2, 0, 8); b.rotation.z = Math.atan2(x1 - x2, y2 - y1); W.bike.add(b); };
  bar(-1.6, 1.1, 0, 1.1); bar(0, 1.1, 1.0, 2.3); bar(-1.6, 1.1, -0.6, 2.3); bar(-0.6, 2.3, 1.0, 2.3); bar(1.6, 1.1, 1.0, 2.3); bar(1.0, 2.3, 1.2, 2.9);
  W.bike.add(box(0.8, 0.15, 0.5, '#111', -0.6, 2.45, 0, 0.06), box(0.12, 0.12, 1.4, '#111', 1.2, 2.95, 0, 0.04));
  S.add(W.bike);
  buildGarage(S);

  return W;
}

export { makeCar };
