// Environments for EXTRA HOURS. Each set is a Group at its own world x-offset.
import { THREE, box, cyl, sphere, group, mat, canvasTex, signPlane, rr, hash, Props } from './lib.js';

const FONT = 'Lilita';
export function textSign(w, h, lines, { bg = '#fff', fg = '#222', border = null, size = 0.62, glow = 0, radius = 0.12, transparent = false } = {}) {
  return signPlane(w, h, (c, W, H) => {
    if (bg) { c.fillStyle = bg; rr(c, 0, 0, W, H, H * radius); c.fill(); }
    if (border) { c.strokeStyle = border; c.lineWidth = H * 0.06; rr(c, H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1, H * radius); c.stroke(); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const n = lines.length; const fs = (H / n) * size;
    lines.forEach((l, i) => { const txt = typeof l === 'string' ? l : l.t; c.fillStyle = l.c || fg; c.font = `${fs * (l.s || 1)}px ${FONT}`; c.fillText(txt, W / 2, H * (i + 0.55) / n); });
  }, 200, { glow, transparent });
}
function prism(w, h, d, color) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(g, mat(color)); m.castShadow = m.receiveShadow = true; return m;
}
// clock face texture: n hour marks
export function clockTex(n, { bg = '#fffaf0', ink = '#2b2d42', label = null, accent = '#e63946' } = {}) {
  return canvasTex(512, 512, (c) => {
    c.fillStyle = bg; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill(); c.lineWidth = 16; c.strokeStyle = ink; c.stroke();
    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${n > 20 ? 34 : 44}px ${FONT}`;
    for (let i = 1; i <= n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2; c.fillText(String(i), 256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200); }
    if (label) { c.fillStyle = accent; c.font = `46px ${FONT}`; c.fillText(label, 256, 350); }
  });
}
export function clock(n, r = 1, opts = {}) { // face + 2 hands; userData.set(hours, minutesFrac)
  const g = new THREE.Group();
  g.add(cyl(r * 1.06, r * 1.06, 0.2, opts.rim || '#2b2d42', 0, 0, -0.1, { seg: 40 })); g.children[0].rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardMaterial({ map: clockTex(n, opts), roughness: 0.6 })); face.position.z = 0.01; g.add(face);
  const hp = new THREE.Group(), mp = new THREE.Group(); hp.position.z = mp.position.z = 0.05;
  hp.add(box(r * 0.08, r * 0.55, 0.04, '#2b2d42', 0, r * 0.25, 0, { cast: false })); mp.add(box(r * 0.05, r * 0.8, 0.04, opts.accent || '#e63946', 0, r * 0.38, 0, { cast: false }));
  g.add(hp, mp); g.add(sphere(r * 0.07, '#2b2d42', 0, 0, 0.08));
  g.userData.set = (h, m) => { hp.rotation.z = -h / n * Math.PI * 2; mp.rotation.z = -m * Math.PI * 2; };
  return g;
}

function house(colors, facing = 1, big = false) {
  const [wall, roof, door] = colors; const g = new THREE.Group();
  const W = big ? 12 : 8, Hh = big ? 9 : 5.5, D = big ? 10 : 7;
  g.add(box(W, Hh, D, wall, 0, Hh / 2, 0));
  const r = prism(W + 1.4, big ? 4.5 : 3.0, D + 1, roof); r.position.y = Hh; g.add(r);
  const F = (W / 2) * facing;
  const wm = new THREE.MeshStandardMaterial({ color: '#ffe8a3', emissive: '#ffbf47', emissiveIntensity: 0 }); g.userData.winMat = wm;
  g.add(box(0.2, 3.2, 1.8, door, F + 0.08 * facing, 1.6, 0));
  for (const z of [-D / 3, D / 3]) {
    g.add(box(0.15, 1.6, 1.6, null, F + 0.06 * facing, Hh * 0.55, z, { material: wm, cast: false }));
    g.add(box(0.22, 0.18, 1.9, '#f6f1e9', F + 0.1 * facing, Hh * 0.55 - 0.85, z));
    g.add(box(0.2, 1.7, 0.12, '#f6f1e9', F + 0.1 * facing, Hh * 0.55, z)); g.add(box(0.2, 0.12, 1.7, '#f6f1e9', F + 0.1 * facing, Hh * 0.55, z));
  }
  if (big) { for (const z of [-3.5, -1.2, 1.2, 3.5]) g.add(cyl(0.35, 0.4, Hh - 0.4, '#ffffff', F + 1.3 * facing, (Hh - 0.4) / 2, z)); g.add(box(2.6, 0.4, D + 1, '#ffffff', F + 1.3 * facing, Hh - 0.2, 0)); }
  return g;
}
function tree(x, z, s = 1, col = '#52b788') {
  const g = group(cyl(0.35, 0.5, 3, '#7f5539', 0, 1.5, 0));
  for (let k = 0; k < 4; k++) g.add(sphere(1.6 - k * 0.15, k % 2 ? col : '#40916c', (hash(k + x) - 0.5) * 1.6, 3.8 + k * 0.45, (hash(k + z) - 0.5) * 1.6));
  g.position.set(x, 0, z); g.scale.setScalar(s); return g;
}
function lampPost() {
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff1b8', emissive: '#ffd36e', emissiveIntensity: 0 });
  const g = group(cyl(0.15, 0.2, 6, '#2b2d42', 0, 3, 0), box(0.8, 0.9, 0.8, '#2b2d42', 0, 6.3, 0), box(0.6, 0.6, 0.6, null, 0, 6.3, 0, { material: bulbMat, cast: false }));
  g.userData.bulbMat = bulbMat; return g;
}
export function dog(col = '#c68642') {
  const g = new THREE.Group();
  g.add(box(1.6, 0.8, 0.8, col, 0, 1.0, 0, { round: 0.15 }));
  const head = group(box(0.8, 0.75, 0.75, col, 0, 0, 0, { round: 0.15 }), box(0.45, 0.35, 0.5, '#f1d0a9', 0.45, -0.12, 0), sphere(0.08, '#111', 0.68, 0, 0), box(0.18, 0.4, 0.3, '#5a3418', 0, 0.35, 0.25), box(0.18, 0.4, 0.3, '#5a3418', 0, 0.35, -0.25));
  head.add(sphere(0.07, '#111', 0.38, 0.12, 0.2)); head.add(sphere(0.07, '#111', 0.38, 0.12, -0.2));
  head.position.set(0.95, 1.45, 0); g.add(head); g.userData.head = head;
  const legs = []; for (const [x, z] of [[0.55, 0.25], [0.55, -0.25], [-0.55, 0.25], [-0.55, -0.25]]) { const l = new THREE.Group(); l.position.set(x, 0.7, z); l.add(box(0.25, 0.7, 0.25, col, 0, -0.35, 0)); g.add(l); legs.push(l); }
  const tail = box(0.15, 0.15, 0.7, col, 0, 0, -0.3); const tp = new THREE.Group(); tp.position.set(-0.8, 1.3, 0); tp.rotation.y = Math.PI / 2; tp.add(tail); g.add(tp);
  g.userData.anim = (t, walking) => { legs.forEach((l, i) => l.rotation.z = walking ? Math.sin(t * 12 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.5 : 0); tp.rotation.x = Math.sin(t * 18) * 0.6; g.position.y = walking ? Math.abs(Math.sin(t * 12)) * 0.08 : 0; };
  return g;
}

export function buildTown() {
  const S = new THREE.Group();
  const grassTex = canvasTex(128, 128, (c) => { c.fillStyle = '#7cc46a'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(40,110,40,${hash(i) * 0.3})`; c.fillRect(hash(i + 1) * 128, hash(i + 2) * 128, 2, 4); } }, { repeat: [60, 60] });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ map: grassTex })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 160), new THREE.MeshStandardMaterial({ color: '#5c6378', roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, -20); road.receiveShadow = true; S.add(road);
  for (let z = 55; z > -95; z -= 6) S.add(box(0.3, 0.02, 2.6, '#ffd166', 0, 0.04, z, { cast: false }));
  for (const sx of [-1, 1]) S.add(box(2.4, 0.3, 160, '#c9ced6', sx * 5.7, 0.15, -20));
  // poor street (z > 0): small faded houses
  const poor = [['#9a8c98', '#4a4e69', '#c9ada7'], ['#a3b18a', '#3a5a40', '#dad7cd'], ['#b5838d', '#6d6875', '#e5989b'], ['#8d99ae', '#2b2d42', '#edf2f4'], ['#c9ada7', '#22223b', '#9a8c98'], ['#cdb4db', '#6d597a', '#ffc8dd']];
  const houses = []; let i = 0;
  for (const z of [30, 18, 6]) for (const side of [-1, 1]) { const h = house(poor[i % poor.length], -side); h.position.set(side * 11.5, 0, z); S.add(h); houses.push(h); i++; }
  S.userData.houses = houses;
  // narrator's porch on house at (-11.5, 0, 18) facing +x
  const porch = new THREE.Group(); porch.position.set(-11.5, 0, 18); S.add(porch); S.userData.porch = porch;
  porch.add(box(3, 0.5, 7.4, '#b08968', 5.5, 0.25, 0)); porch.add(box(1, 0.25, 3, '#b08968', 7.4, 0.12, 0));
  for (const z of [-3.5, 3.5]) porch.add(cyl(0.15, 0.15, 4.4, '#f6f1e9', 6.8, 2.45, z));
  porch.add(box(3.2, 0.25, 7.8, '#6d6875', 5.5, 4.6, 0));
  const bench = group(box(1.2, 0.3, 3.4, '#7f5539', 0, 1.6, 0), box(0.3, 1.6, 3.4, '#7f5539', -0.5, 2.4, 0), box(1.0, 1.1, 0.25, '#7f5539', 0, 0.95, -1.5), box(1.0, 1.1, 0.25, '#7f5539', 0, 0.95, 1.5));
  bench.position.set(4.8, 0.5, 1.2); porch.add(bench);
  // rich hill (x>0, z<-8): mansions, gold lawn, fountain
  const richLawn = new THREE.Mesh(new THREE.PlaneGeometry(40, 50), new THREE.MeshStandardMaterial({ color: '#95d5b2' })); richLawn.rotation.x = -Math.PI / 2; richLawn.position.set(27, 0.03, -34); richLawn.receiveShadow = true; S.add(richLawn);
  const m1 = house(['#fff1c1', '#d4a017', '#7b2cbf'], -1, true); m1.position.set(30, 0, -22); S.add(m1);
  const m2 = house(['#fde2e4', '#c9a227', '#2a9d8f'], -1, true); m2.position.set(30, 0, -42); S.add(m2);
  houses.push(m1, m2);
  const fountain = group(cyl(3, 3.2, 1, '#e9ecef', 0, 0.5, 0), cyl(2.6, 2.6, 0.1, '#4cc9f0', 0, 0.95, 0, { rough: 0.1 }), cyl(0.4, 0.5, 3, '#e9ecef', 0, 2, 0), cyl(1.3, 0.6, 0.4, '#ffd23f', 0, 3.5, 0, { metal: 0.6 }));
  fountain.position.set(17, 0, -30); S.add(fountain);
  const richSign = textSign(6, 1.4, [{ t: 'RICH HILL', c: '#7b2cbf' }], { bg: '#ffd23f', size: 0.75 }); richSign.position.set(9.5, 2.6, -12); richSign.rotation.y = -Math.PI / 2 + 0.4; S.add(richSign); S.add(box(0.3, 2.2, 0.3, '#7f5539', 9.5, 1.1, -12));
  const richClock = clock(30, 1.4, { label: '30 HRS', accent: '#d4a017' }); richClock.position.set(22.8, 7.0, -22); richClock.rotation.y = -Math.PI / 2; S.add(richClock); S.userData.richClock = richClock;
  // hour bank (-15, 0, -18) facing +x
  const bank = new THREE.Group(); bank.position.set(-16, 0, -18); S.add(bank); S.userData.bank = bank;
  bank.add(box(12, 11, 16, '#e9ecef', 0, 5.5, 0));
  for (let k = 0; k < 4; k++) bank.add(box(4 - k * 0.6, 0.5, 18 - k * 0.4, '#dee2e6', 6.8 + (3 - k) * 0.6, 0.25 + k * 0.5, 0));
  for (const z of [-6, -2, 2, 6]) bank.add(cyl(0.6, 0.65, 9, '#ffffff', 7.2, 6.5, z));
  bank.add(box(2.4, 1.0, 17, '#f8f9fa', 7.2, 11.4, 0));
  const ped = prism(17, 3.2, 2.4, '#f8f9fa'); ped.rotation.y = Math.PI / 2; ped.position.set(7.2, 11.9, 0); bank.add(ped);
  const bs = textSign(10, 1.6, [{ t: 'HOUR BANK', c: '#14213d' }], { bg: '#ffd23f', size: 0.78 }); bs.rotation.y = Math.PI / 2; bs.position.set(8.45, 11.4, 0); bank.add(bs);
  const bigHG = Props.hourglass(3.2); bigHG.position.set(7.3, 12.2, 0); bank.add(bigHG); S.userData.bigHG = bigHG;
  bank.add(box(0.3, 5.5, 3.6, '#5a3418', 6.05, 2.75, 0));
  // ATM by the bank
  const atm = group(box(1.6, 3.4, 1.2, '#14213d', 0, 1.7, 0, { round: 0.1 }), box(0.05, 0.9, 1.0, '#4cc9f0', 0.62, 2.6, 0, { emissive: '#4cc9f0', ei: 0.8 }), box(0.3, 0.12, 0.8, '#ffd23f', 0.75, 1.9, 0, { metal: 0.6 }));
  const atmSign = textSign(1.6, 0.5, [{ t: 'HOURS ATM', c: '#ffd23f' }], { bg: '#14213d', size: 0.8 }); atmSign.rotation.y = Math.PI / 2; atmSign.position.set(0.82, 3.2, 0); atm.add(atmSign);
  atm.position.set(-8.2, 0.3, -9); S.add(atm);
  // clock tower at end of road
  const tower = new THREE.Group(); tower.position.set(0, 0, -62); S.add(tower);
  tower.add(box(8, 26, 8, '#d6ccc2', 0, 13, 0)); tower.add(box(9, 1, 9, '#bfb3a5', 0, 26.5, 0));
  const tr = new THREE.Mesh(new THREE.ConeGeometry(6.5, 7, 4), mat('#6d2e46')); tr.rotation.y = Math.PI / 4; tr.position.y = 30.5; tower.add(tr);
  const tClock = clock(24, 3.3); tClock.position.set(0, 21, 4.05); tower.add(tClock); S.userData.towerClock = tClock;
  // lemonade stand (shot 15)
  const lem = new THREE.Group(); lem.position.set(-5.2, 0.3, 26); lem.rotation.y = Math.PI / 2; S.add(lem); S.userData.lemonade = lem;
  lem.add(box(4, 2.2, 1.6, '#ffd166', 0, 1.1, 0)); lem.add(box(4.4, 0.2, 2.0, '#f4a261', 0, 2.3, 0));
  for (const x of [-2, 2]) lem.add(cyl(0.08, 0.08, 2.6, '#7f5539', x, 3.6, -0.6));
  const lsg = textSign(4.2, 1.1, [{ t: 'LEMONADE 25¢', c: '#e63946' }], { bg: '#fffbe6', size: 0.7 }); lsg.position.set(0, 4.6, -0.6); lem.add(lsg);
  lem.add(cyl(0.45, 0.45, 1.0, '#fff3b0', -0.8, 2.9, 0, { transparent: true, opacity: 0.8 })); for (let k = 0; k < 3; k++) lem.add(cyl(0.18, 0.15, 0.4, '#ffffff', 0.6 + k * 0.45, 2.6, 0.3));
  // car for washing
  const car = new THREE.Group(); car.position.set(2.4, 0, 9); S.add(car); S.userData.car = car;
  car.add(box(3.2, 1.6, 7, '#e63946', 0, 1.4, 0, { round: 0.35, rough: 0.3 })); car.add(box(2.8, 1.3, 3.4, '#e63946', 0, 2.7, -0.4, { round: 0.3, rough: 0.3 }));
  car.add(box(2.85, 1.0, 0.1, '#9bd1ff', 0, 2.75, 1.32, { rough: 0.1 })); for (const z of [-2.3, 2.3]) for (const x of [-1.6, 1.6]) { const w = cyl(0.7, 0.7, 0.5, '#222', x, 0.7, z); w.rotation.z = Math.PI / 2; car.add(w); }
  const bubbles = new THREE.Group(); car.add(bubbles); S.userData.bubbles = bubbles;
  for (let k = 0; k < 24; k++) bubbles.add(sphere(0.18 + hash(k) * 0.2, '#ffffff', 1.65, 1 + hash(k + 1) * 2.2, -2.5 + hash(k + 2) * 5, { transparent: true, opacity: 0.85, rough: 0.1 }));
  car.add(cyl(0.5, 0.45, 0.8, '#3a86ff', 2.6, 0.4, 2.5));
  // trees + lamps
  const lamps = [];
  for (let z = 36; z > -50; z -= 12) for (const sx of [-1, 1]) { const lp = lampPost(); lp.position.set(sx * 6.6, 0, z); S.add(lp); lamps.push(lp); }
  S.userData.lamps = lamps;
  for (let k = 0; k < 30; k++) { const side = k % 2 ? 1 : -1; const x = side * (19 + hash(k) * 20), z = 44 - k * 2.2; if (x > 0 && z < -5) continue; S.add(tree(x, z, 0.9 + hash(k + 3) * 0.5)); }
  for (let k = 0; k < 10; k++) S.add(tree(44 + hash(k) * 10, -10 - k * 5, 1.2, '#74c69d'));
  return S;
}

function room(w, d, h, wallMat, floorMat, opts = {}) {
  const g = new THREE.Group();
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat); back.position.set(0, h / 2, -d / 2); back.receiveShadow = true; g.add(back);
  const l = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wallMat); l.rotation.y = Math.PI / 2; l.position.set(-w / 2, h / 2, 0); l.receiveShadow = true; g.add(l);
  const r = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wallMat); r.rotation.y = -Math.PI / 2; r.position.set(w / 2, h / 2, 0); r.receiveShadow = true; g.add(r);
  g.add(box(w, 0.5, 0.15, opts.base || '#f6f1e9', 0, 0.25, -d / 2 + 0.08));
  return g;
}
function windowView(kind) {
  return canvasTex(256, 256, (c) => {
    if (kind === 'day') { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#74c0fc'); g.addColorStop(1, '#d0ebff'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = '#ffe066'; c.beginPath(); c.arc(190, 60, 28, 0, 7); c.fill(); c.fillStyle = '#8ce99a'; c.fillRect(0, 190, 256, 66); c.fillStyle = '#9a8c98'; c.fillRect(30, 150, 60, 50); c.fillRect(150, 140, 70, 60); }
    else if (kind === 'night') { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0b132b'); g.addColorStop(1, '#2c3e66'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) c.fillRect(hash(i) * 256, hash(i + 3) * 170, 2, 2); c.fillStyle = '#f8f9fa'; c.beginPath(); c.arc(70, 60, 22, 0, 7); c.fill(); c.fillStyle = '#1b263b'; c.fillRect(0, 190, 256, 66); c.fillStyle = '#ffd166'; c.fillRect(40, 160, 12, 12); c.fillRect(170, 150, 12, 12); }
    else if (kind === 'owl') { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0b132b'); g.addColorStop(1, '#2c3e66'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff'; for (let i = 0; i < 30; i++) c.fillRect(hash(i) * 256, hash(i + 3) * 120, 2, 2); c.fillStyle = '#5a3418'; c.fillRect(0, 200, 256, 14); c.fillStyle = '#7f5539'; c.beginPath(); c.ellipse(150, 165, 34, 42, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(136, 152, 13, 0, 7); c.arc(164, 152, 13, 0, 7); c.fill(); c.fillStyle = '#ffbe0b'; c.beginPath(); c.arc(136, 152, 8, 0, 7); c.arc(164, 152, 8, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(136, 152, 4, 0, 7); c.arc(164, 152, 4, 0, 7); c.fill(); }
    else if (kind === 'sunrise') { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ffcad4'); g.addColorStop(0.6, '#ffd6a5'); g.addColorStop(1, '#fdffb6'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = '#ffb703'; c.beginPath(); c.arc(128, 190, 50, 0, 7); c.fill(); c.fillStyle = '#95d5b2'; c.fillRect(0, 200, 256, 56); }
    c.strokeStyle = '#f6f1e9'; c.lineWidth = 16; c.strokeRect(0, 0, 256, 256); c.beginPath(); c.moveTo(128, 0); c.lineTo(128, 256); c.moveTo(0, 128); c.lineTo(256, 128); c.stroke();
  });
}

export function buildKitchen() {
  const S = new THREE.Group(); S.position.set(200, 0, 0);
  const wp = canvasTex(256, 256, (c) => { c.fillStyle = '#f2e8cf'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(188,71,73,0.18)'; for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) if ((x + y) / 32 % 2 === 0) c.fillRect(x, y, 32, 32); }, { repeat: [6, 4] });
  const fl = canvasTex(128, 128, (c) => { c.fillStyle = '#e9edc9'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#ccd5ae'; c.fillRect(0, 0, 64, 64); c.fillRect(64, 64, 64, 64); }, { repeat: [10, 8] });
  S.add(room(28, 22, 15, new THREE.MeshStandardMaterial({ map: wp }), new THREE.MeshStandardMaterial({ map: fl })));
  // window
  const views = { day: windowView('day'), night: windowView('night'), sunrise: windowView('sunrise') };
  const winMat = new THREE.MeshBasicMaterial({ map: views.day }); S.userData.winMat = winMat; S.userData.views = views;
  const win = new THREE.Mesh(new THREE.PlaneGeometry(5, 4.4), winMat); win.position.set(-6, 8, -10.95); S.add(win);
  S.add(box(5.6, 0.4, 0.6, '#f6f1e9', -6, 5.6, -10.7));
  // counter + sink left of window, stove right
  S.add(box(16, 4, 2.6, '#6c584c', -4, 2, -9.6)); S.add(box(16.4, 0.3, 2.9, '#e9ecef', -4, 4.15, -9.5));
  S.add(box(3, 0.2, 1.8, '#adb5bd', -6, 4.3, -9.4, { metal: 0.6 })); S.add(cyl(0.1, 0.1, 1.4, '#adb5bd', -6, 5, -10.4, { metal: 0.7 }));
  const stove = group(box(4, 4.2, 2.8, '#ffffff', 0, 2.1, 0), box(4, 0.15, 2.8, '#333', 0, 4.25, 0)); stove.position.set(7, 0, -9.6); S.add(stove);
  const pan = Props.pan(); pan.position.set(7, 4.45, -9.3); S.add(pan); S.userData.pan = pan;
  const pancake = Props.pancake(); pancake.position.set(7, 4.6, -9.3); S.add(pancake); S.userData.pancake = pancake;
  const stack = new THREE.Group(); for (let k = 0; k < 5; k++) { const p = Props.pancake(); p.position.y = k * 0.13; stack.add(p); } stack.add(box(0.3, 0.12, 0.3, '#ffe066', 0, 0.72, 0)); stack.position.set(0.8, 4.0, 1.2); S.add(stack); S.userData.stack = stack;
  S.add(box(3.4, 9, 2.8, '#d8e2dc', 11.6, 4.5, -9.4, { round: 0.2 }));
  // wall clock (18 hrs)
  const wc = clock(18, 1.2, { label: 'OUR HOUSE' }); wc.position.set(2, 10, -10.85); S.add(wc); S.userData.clock = wc;
  // calendar
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'].map((m, i) => canvasTex(200, 260, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 200, 260); c.fillStyle = ['#e63946', '#f4a261', '#2a9d8f', '#8338ec'][i % 4]; c.fillRect(0, 0, 200, 70); c.fillStyle = '#fff'; c.font = `52px ${FONT}`; c.textAlign = 'center'; c.fillText(m, 100, 55); c.fillStyle = '#adb5bd'; for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) c.fillRect(14 + k * 30, 90 + r * 32, 22, 22); c.strokeStyle = '#e63946'; c.lineWidth = 5; for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) if (hash(i * 30 + r * 6 + k) > 0.3) { c.beginPath(); c.moveTo(14 + k * 30, 90 + r * 32); c.lineTo(36 + k * 30, 112 + r * 32); c.stroke(); } }));
  const calMat = new THREE.MeshStandardMaterial({ map: months[0] }); const cal = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.1), calMat); cal.position.set(-13.95, 7.5, -4); cal.rotation.y = Math.PI / 2; S.add(cal);
  S.userData.calMat = calMat; S.userData.months = months; S.userData.cal = cal;
  // flipping page
  const pageMat = new THREE.MeshStandardMaterial({ map: months[0], side: THREE.DoubleSide }); const pg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.1), pageMat); pg.geometry.translate(0, -1.55, 0);
  const pgPivot = new THREE.Group(); pgPivot.position.set(-13.9, 9.05, -4); pgPivot.rotation.y = Math.PI / 2; pgPivot.add(pg); S.add(pgPivot); S.userData.page = pgPivot; S.userData.pageMat = pageMat;
  // table + chairs
  S.add(box(7, 0.4, 4.6, '#bc6c25', 0, 3.6, 1, { round: 0.1 })); for (const [x, z] of [[-3, -1], [3, -1], [-3, 3], [3, 3]]) S.add(box(0.4, 3.4, 0.4, '#99582a', x, 1.7, z));
  for (const x of [-5, 5]) S.add(group(box(2, 0.3, 2, '#dda15e', x, 2.2, 1), box(0.3, 2.6, 2, '#dda15e', x + Math.sign(x) * 0.85, 3.5, 1), box(0.25, 2.1, 0.25, '#99582a', x - 0.8, 1.05, 0.2), box(0.25, 2.1, 0.25, '#99582a', x + 0.8, 1.05, 1.8)));
  const cup = group(cyl(0.45, 0.45, 0.5, '#f4a261', 0, 0.25, 0), cyl(0.5, 0.5, 0.35, '#ffffff', 0, 0.6, 0)); cup.add(box(0.06, 0.5, 0.06, '#e9ecef', 0, 1.0, 0)); const flame = sphere(0.1, '#ffd166', 0, 1.33, 0, { emissive: '#ffb703', ei: 3 }); cup.add(flame);
  const cupTxt = textSign(0.8, 0.4, [{ t: '35', c: '#e63946' }], { bg: null, transparent: true, size: 0.9 }); cupTxt.position.set(0, 0.62, 0.52); cup.add(cupTxt);
  cup.position.set(-1.2, 3.8, 1.8); S.add(cup); S.userData.cupcake = cup;
  // ceiling lamp
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff1b8', emissive: '#ffd36e', emissiveIntensity: 0 }); S.userData.bulbMat = bulbMat;
  S.add(cyl(0.04, 0.04, 3, '#222', 0, 13.5, 1)); S.add(cyl(1.4, 0.6, 0.9, '#2a9d8f', 0, 11.8, 1)); S.add(sphere(0.45, null, 0, 11.4, 1, { material: bulbMat, cast: false }));
  const lamp = new THREE.PointLight(0xffd59a, 0, 26, 1.3); lamp.position.set(0, 10.6, 1); S.add(lamp); S.userData.lamp = lamp;
  return S;
}

export function buildBedroom() {
  const S = new THREE.Group(); S.position.set(300, 0, 0);
  const wp = canvasTex(256, 256, (c) => { c.fillStyle = '#457b9d'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(255,255,255,0.25)'; c.font = '30px sans-serif'; for (let i = 0; i < 12; i++) c.fillText('★', hash(i) * 230, 30 + hash(i + 4) * 220); }, { repeat: [5, 3] });
  const fl = canvasTex(256, 256, (c) => { for (let y = 0; y < 256; y += 32) { c.fillStyle = y / 32 % 2 ? '#a0673a' : '#94603a'; c.fillRect(0, y, 256, 32); } }, { repeat: [5, 5] });
  S.add(room(26, 20, 14, new THREE.MeshStandardMaterial({ map: wp }), new THREE.MeshStandardMaterial({ map: fl })));
  const views = { night: windowView('night'), owl: windowView('owl'), day: windowView('day') };
  const winMat = new THREE.MeshBasicMaterial({ map: views.night }); S.userData.winMat = winMat; S.userData.views = views;
  const win = new THREE.Mesh(new THREE.PlaneGeometry(5, 4.4), winMat); win.position.set(4.5, 8, -9.95); S.add(win);
  // bed (left)
  const bed = group(box(4.6, 1.6, 9, '#6c584c', 0, 0.8, 0), box(4.4, 1.0, 8.6, '#f8f9fa', 0, 2.0, 0, { round: 0.25 }), box(4.6, 4.4, 0.6, '#6c584c', 0, 2.2, -4.6), box(3.2, 0.7, 1.6, '#ffffff', 0, 2.8, -3.4, { round: 0.3 }), box(4.5, 0.4, 5.6, '#ffb703', 0, 2.6, 1.4));
  bed.position.set(-8, 0, -3.5); S.add(bed); S.userData.bed = bed;
  // desk (right)
  const desk = group(box(6, 0.35, 3.2, '#bc6c25', 0, 3.8, 0), box(0.35, 3.8, 3.0, '#99582a', -2.8, 1.9, 0), box(0.35, 3.8, 3.0, '#99582a', 2.8, 1.9, 0));
  desk.position.set(6.5, 0, -7.6); S.add(desk);
  S.add(group(box(2.4, 0.3, 2.4, '#e63946', 6.5, 2.4, -4.8), box(2.4, 2.4, 0.3, '#e63946', 6.5, 3.6, -3.65), box(0.3, 2.3, 0.3, '#333', 6.5, 1.15, -4.8)));
  const paper = signPlane(2.2, 1.6, (c, w, h) => { c.fillStyle = '#fffdf3'; c.fillRect(0, 0, w, h); c.strokeStyle = '#bde0fe'; c.lineWidth = 3; for (let y = 40; y < h; y += 30) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.strokeStyle = '#e63946'; c.lineWidth = 7; c.font = `40px ${FONT}`; c.fillStyle = '#2b2d42'; c.fillText('THE PLAN', 120, 50); c.fillText('$ → HOURS', 90, 150); c.fillText('→ MOM', 150, 230); c.beginPath(); c.arc(330, 190, 46, 0, 7); c.stroke(); c.fillStyle = '#e63946'; c.fillText('♥', 310, 205); }, 200);
  paper.rotation.x = -Math.PI / 2; paper.position.set(6.2, 4.0, -7.2); S.add(paper); S.userData.paper = paper;
  const books = group(box(1.4, 0.3, 1.0, '#2a9d8f', 8.6, 4.12, -8.4), box(1.3, 0.3, 1.0, '#e9c46a', 8.6, 4.42, -8.4), box(1.2, 0.3, 1.0, '#e76f51', 8.6, 4.72, -8.4)); S.add(books);
  const lampM = new THREE.MeshStandardMaterial({ color: '#fff1b8', emissive: '#ffd36e', emissiveIntensity: 1.2 });
  S.add(cyl(0.4, 0.5, 0.2, '#333', 4.4, 4.1, -8.6)); S.add(cyl(0.08, 0.08, 1.6, '#333', 4.4, 4.9, -8.6)); S.add(cyl(0.4, 0.8, 0.8, null, 4.4, 5.8, -8.6, { material: lampM }));
  const dl = new THREE.PointLight(0xffd59a, 12, 14, 1.4); dl.position.set(4.6, 5.4, -7.4); S.add(dl); S.userData.deskLight = dl;
  const wc = clock(12, 1.0); wc.position.set(-1.2, 9.5, -9.9); S.add(wc); S.userData.clock = wc; wc.userData.set(3, 0);
  const wcl = textSign(2.2, 0.6, [{ t: '3:00 AM', c: '#ffd23f' }], { bg: '#1d3557', size: 0.75 }); wcl.position.set(-1.2, 8.0, -9.95); S.add(wcl);
  const poster = textSign(3, 4, [{ t: 'NEVER', c: '#ffd23f' }, { t: 'TIRED', c: '#fff' }, { t: '⚡', c: '#ffd23f', s: 1.3 }], { bg: '#e63946', size: 0.55 }); poster.position.set(-8, 9, -9.95); S.add(poster);
  const jar = Props.jar(1); jar.scale.setScalar(1.3); jar.position.set(8.6, 3.95, -6.6); S.add(jar); S.userData.jar = jar;
  return S;
}

export function buildBankInterior() {
  const S = new THREE.Group(); S.position.set(400, 0, 0);
  const marble = canvasTex(256, 256, (c) => { c.fillStyle = '#f1f3f5'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#ced4da'; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128); c.strokeStyle = 'rgba(120,120,140,0.25)'; c.lineWidth = 2; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(hash(i) * 256, 0); c.bezierCurveTo(hash(i + 1) * 256, 90, hash(i + 2) * 256, 170, hash(i + 3) * 256, 256); c.stroke(); } }, { repeat: [8, 8] });
  const wall = canvasTex(256, 256, (c) => { c.fillStyle = '#14213d'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#1d2d50'; for (let x = 0; x < 256; x += 64) c.fillRect(x, 0, 30, 256); c.fillStyle = '#c9a227'; c.fillRect(0, 200, 256, 10); }, { repeat: [6, 2] });
  S.add(room(34, 26, 18, new THREE.MeshStandardMaterial({ map: wall }), new THREE.MeshStandardMaterial({ map: marble, roughness: 0.35 }), { base: '#c9a227' }));
  // giant hourglass behind counter
  const hg = Props.hourglass(6); hg.position.set(0, 0.2, -10); S.add(hg); S.userData.hg = hg;
  const hgl = new THREE.PointLight(0xffc04d, 30, 26, 1.3); hgl.position.set(0, 5, -8); S.add(hgl); S.userData.hgLight = hgl;
  const sign = textSign(12, 2, [{ t: 'HOUR BANK', c: '#ffd23f' }], { bg: null, transparent: true, size: 0.85, glow: 0.4 }); sign.position.set(0, 15.2, -12.9); S.add(sign);
  const motto = textSign(10, 0.9, [{ t: 'TIME IS MONEY. MONEY IS TIME.', c: '#c9a227' }], { bg: null, transparent: true, size: 0.75 }); motto.position.set(0, 13.4, -12.9); S.add(motto);
  // wall clocks with labels
  const cl = [[18, 'OUR STREET', -11], [30, 'RICH HILL', 11]];
  cl.forEach(([n, lab, x]) => { const c = clock(n, 1.6, { label: lab }); c.position.set(x, 10, -12.9); S.add(c); S.userData['clock' + n] = c; });
  // counter
  S.add(box(22, 4.2, 2.4, '#5a3418', 0, 2.1, 0, { round: 0.1 })); S.add(box(30, 1.3, 7, '#3d2b1f', 0, 0.65, -4.7)); S.add(box(22.4, 0.3, 2.8, '#c9a227', 0, 4.3, 0, { metal: 0.6, rough: 0.3 }));
  const glass = new THREE.MeshStandardMaterial({ color: '#dff6ff', transparent: true, opacity: 0.18, roughness: 0.05 });
  for (const x of [-7, 7]) S.add(box(0.2, 4.6, 0.2, '#c9a227', x, 6.6, -0.6, { metal: 0.6 }));
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 4.4), glass); gl.position.set(0, 6.6, -0.6); S.add(gl);
  // window hole in glass (just a brass frame)
  S.add(box(4.2, 0.15, 0.15, '#c9a227', 0, 4.55, -0.6, { metal: 0.6 }));
  // monitor on the counter (pivot so it can turn around)
  const mon = new THREE.Group(); mon.position.set(3.4, 4.45, -1.4); S.add(mon); S.userData.monitor = mon;
  mon.add(box(0.3, 1.2, 0.3, '#333', 0, 0.6, 0)); mon.add(box(3.6, 2.3, 0.25, '#222', 0, 2.0, 0, { round: 0.06 }));
  const screenMat = new THREE.MeshBasicMaterial({ color: '#ffffff' }); const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.0), screenMat); scr.position.set(0, 2.0, -0.14); scr.rotation.y = Math.PI; mon.add(scr);
  S.userData.screenMat = screenMat;
  // velvet ropes + bench
  for (const x of [-9, -5, -1]) S.add(group(cyl(0.12, 0.25, 2.8, '#c9a227', x, 1.4, 6, { metal: 0.7 }), sphere(0.22, '#c9a227', x, 2.9, 6, { metal: 0.7 })));
  for (const x of [-7, -3]) { const r = cyl(0.08, 0.08, 4, '#9d0208', x, 2.4, 6); r.rotation.z = Math.PI / 2; S.add(r); }
  S.add(group(box(6, 0.4, 1.8, '#5a3418', 10, 1.8, 8), box(0.4, 1.8, 1.6, '#3d2b1f', 7.5, 0.9, 8), box(0.4, 1.8, 1.6, '#3d2b1f', 12.5, 0.9, 8)));
  S.add(box(4, 0.06, 6, '#9d0208', 0, 0.03, 8, { cast: false }));
  // chandeliers
  for (const x of [-8, 8]) { S.add(cyl(0.03, 0.03, 3, '#c9a227', x, 16.5, 3)); S.add(sphere(0.8, '#fff3c4', x, 15, 3, { emissive: '#ffe08a', ei: 1.5 })); }
  // time-flow particles (shot 31)
  const flow = new THREE.Group(); S.add(flow); S.userData.flow = flow;
  const pm = new THREE.SpriteMaterial({ map: canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.4, 'rgba(255,200,80,0.7)'); g.addColorStop(1, 'rgba(255,180,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let k = 0; k < 90; k++) flow.add(new THREE.Sprite(pm));
  return S;
}

export function buildLiving() {
  const S = new THREE.Group(); S.position.set(500, 0, 0);
  const wp = canvasTex(256, 256, (c) => { c.fillStyle = '#ddbea9'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(107,112,92,0.25)'; for (let x = 0; x < 256; x += 40) c.fillRect(x, 0, 14, 256); }, { repeat: [5, 3] });
  const fl = canvasTex(256, 256, (c) => { for (let y = 0; y < 256; y += 32) { c.fillStyle = y / 32 % 2 ? '#7f5539' : '#6f4518'; c.fillRect(0, y, 256, 32); } }, { repeat: [5, 5] });
  S.add(room(26, 20, 14, new THREE.MeshStandardMaterial({ map: wp }), new THREE.MeshStandardMaterial({ map: fl })));
  S.add(cyl(5.5, 5.5, 0.06, '#9d4edd', 0, 0.04, 0, { cast: false, seg: 32 }));
  const couch = group(box(10, 1.6, 3.6, '#6b705c', 0, 1.6, -5.6, { round: 0.3 }), box(10, 3.2, 1.0, '#6b705c', 0, 3.2, -7.2, { round: 0.3 }), box(1.0, 2.6, 3.6, '#5a5f4d', -5.2, 2.0, -5.6, { round: 0.3 }), box(1.0, 2.6, 3.6, '#5a5f4d', 5.2, 2.0, -5.6, { round: 0.3 }));
  S.add(couch);
  const blanket = box(6.5, 0.35, 3.0, '#e76f51', 0, 3.9, -5.4, { round: 0.15 }); S.add(blanket); S.userData.blanket = blanket;
  S.add(cyl(0.2, 0.2, 6.5, '#c9a227', 8.5, 3.25, -7, { metal: 0.6 })); S.add(cyl(0.9, 1.4, 1.4, '#fff1b8', 8.5, 7.0, -7, { emissive: '#ffcf6e', ei: 0.9 }));
  const ll = new THREE.PointLight(0xffc46b, 14, 18, 1.4); ll.position.set(8.2, 6.4, -5.5); S.add(ll);
  const tv = group(box(4.5, 2.8, 0.3, '#111', -7, 5.5, -9.6), box(4.2, 2.5, 0.05, '#1d3557', -7, 5.5, -9.42, { emissive: '#4361ee', ei: 0.5 })); S.add(tv);
  const wc = clock(18, 1.0, { label: 'MOM' }); wc.position.set(3, 10, -9.9); S.add(wc); S.userData.clockMom = wc;
  const wc2 = clock(30, 1.0, { label: 'THEO', accent: '#d4a017' }); wc2.position.set(-3, 10, -9.9); S.add(wc2); S.userData.clockTheo = wc2;
  return S;
}
