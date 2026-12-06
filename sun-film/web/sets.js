import { THREE, rbox, mat, at, canvasTex, plane, rr, rng, Char } from './core.js';
import { house, tree, lampPost, fence } from './props.js';

export const OFF = { poor: [0, 0, 0], rich: [300, 0, 0], home: [0, 0, 300], desk: [-300, 0, 0], tower: [600, 0, 0] };

export const textTex = (w, h, bg, lines, opts = {}) => canvasTex(w, h, (g) => {
  g.fillStyle = bg; rr(g, 0, 0, w, h, opts.r || 0); g.fill();
  if (opts.border) { g.strokeStyle = opts.border; g.lineWidth = opts.bw || 16; rr(g, 8, 8, w - 16, h - 16, opts.r || 0); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach(([txt, size, color, y, font]) => { g.font = `${font || '900'} ${size}px "Luckiest Guy", Impact, sans-serif`; g.fillStyle = color; g.fillText(txt, w / 2, y * h); });
});
export function glowTex(inner = 'rgba(255,250,200,1)', mid = 'rgba(255,200,60,0.5)') {
  return canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, inner); r.addColorStop(0.3, mid); r.addColorStop(1, 'rgba(255,160,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
}
export function halo(size, tex) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex || glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  s.scale.setScalar(size); return s;
}
const emis = (c, i = 1) => mat(c, { emissive: c, emissiveIntensity: i });

function ground(w, d, color, rough = 0.8) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(color, { roughness: rough })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; }

// ---------- the Goldman tower (with its "sun" on top) ----------
export function goldTower(h = 80) {
  const g = new THREE.Group();
  const gold = mat('#e8b923', { metalness: 0.5, roughness: 0.3 });
  const glass = mat('#ffe7a0', { emissive: '#ffcf5a', emissiveIntensity: 0.25, metalness: 0.4, roughness: 0.2 });
  g.add(at(rbox(16, h, 16, glass, 0.4), 0, h / 2, 0));
  for (let y = 4; y < h; y += 6) g.add(at(rbox(16.6, 0.8, 16.6, gold, 0.2), 0, y, 0));
  for (const x of [-8, 8]) for (const z of [-8, 8]) g.add(at(rbox(1.4, h, 1.4, gold, 0.3), x, h / 2, z));
  g.add(at(rbox(12, 6, 12, gold, 0.5), 0, h + 3, 0));
  g.add(at(rbox(6, 6, 6, gold, 0.5), 0, h + 9, 0));
  const G = textTex(512, 256, '#7a5200', [['G', 220, '#ffd23f', 0.55]], { r: 40, border: '#ffd23f' });
  const sign = plane(9, 4.5, G, { emissive: '#ffffff', emissiveMap: G, emissiveIntensity: 0.4 }); sign.position.set(0, h - 6, 8.5); g.add(sign);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 16), new THREE.MeshBasicMaterial({ color: '#fff6c2', toneMapped: false })); sun.position.y = h + 20; g.add(sun);
  const hl = halo(60); hl.position.y = h + 20; g.add(hl);
  g.userData = { sun, halo: hl, h };
  return g;
}

// ---------- rain (deterministic) ----------
export function makeRain(n = 1400, box = [60, 40, 60]) {
  const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 6); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const ln = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#9fb8ff', transparent: true, opacity: 0.45, fog: false }));
  const r = rng(77); const seeds = Array.from({ length: n }, () => [r(), r(), r()]);
  ln.userData = { seeds, box }; ln.frustumCulled = false; return ln;
}
export function rainUpdate(ln, t, c, speed = 38, len = 1.4) {
  const { seeds, box } = ln.userData; const p = ln.geometry.attributes.position.array;
  seeds.forEach(([a, b, d], i) => {
    const x = c[0] + (a - 0.5) * box[0], z = c[2] + (b - 0.5) * box[2];
    const y = c[1] + box[1] - ((t * speed + d * box[1] * 3) % box[1]);
    p.set([x, y, z, x - 0.12, y + len, z], i * 6);
  });
  ln.geometry.attributes.position.needsUpdate = true;
}

// ---------- jar ----------
export function jar() {
  const g = new THREE.Group();
  const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.2, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#d8f3ff', transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide }));
  g.add(gl); g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.25, 20), mat('#c0c6cc', { metalness: 0.7, roughness: 0.3 })), 0, 0.68, 0));
  g.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), mat('#d8f3ff', { transparent: true, opacity: 0.4 })), 0, -0.6, 0, -Math.PI / 2));
  return g;
}
export function chainLinks(a, b, n = 12, color = '#9aa0a6') {
  const g = new THREE.Group(); const m = mat(color, { metalness: 0.8, roughness: 0.3 });
  for (let i = 0; i < n; i++) { const k = i / (n - 1); const l = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 6, 12), m); l.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * 0.5, a[2] + (b[2] - a[2]) * k); l.rotation.set(0, i % 2 ? Math.PI / 2 : 0, 0); l.lookAt(new THREE.Vector3(...b)); if (i % 2) l.rotateZ(Math.PI / 2); l.castShadow = true; g.add(l); l.userData.k = k; }
  return g;
}

// ---------- characters ----------
export const CAST = {
  me: { skin: '#f3c9a0', shirt: '#6c7a89', pants: '#2b3a67', shoes: '#e9e9e9', hair: 'messy', hairColor: '#3a2416', hood: true, decal: 'hoodie', face: { freckles: true, browColor: '#3a2212' } },
  mia: { skin: '#f3c9a0', shirt: '#ffd6e8', pants: '#5a6fa8', shoes: '#ff5fa2', sleeves: 'short', hair: 'pigtails', hairColor: '#4a2c1a', hatColor: '#b57bff', decal: 'tee', decalColor: '#b57bff', face: { lashes: true, blush: true, freckles: true } },
  mom: { skin: '#f3c9a0', shirt: '#8e9aaf', pants: '#3d405b', shoes: '#5c5c5c', hair: 'bun', hairColor: '#4a2c1a', decal: 'apron', face: { lashes: true } },
  sunkid: { skin: '#ffe9a8', shirt: '#fff3c4', pants: '#f2d27a', shoes: '#e8b923', hair: 'curly', hairColor: '#ffbf1f', decal: 'torn', face: { blush: true } },
  sunkidHoodie: { skin: '#ffe9a8', shirt: '#8a4fff', pants: '#3d2c8d', shoes: '#ffffff', hood: true, hair: 'curly', hairColor: '#ffbf1f', decal: 'hoodie', face: { blush: true } },
  goldman: { skin: '#f6d2b0', shirt: '#1c1c22', sleeve: '#1c1c22', cuff: '#ffffff', pants: '#1c1c22', shoes: '#0d0d0d', hair: 'tophat', hairColor: '#cfcfcf', hatColor: '#111111', decal: 'vest', decalColor: '#d4a017', face: { thickBrows: true, browColor: '#9a9a9a' } },
  guard: { skin: '#8d5a3b', shirt: '#22252e', pants: '#22252e', shoes: '#0d0d0d', hair: 'buzz', hairColor: '#111', glasses: '#000000', decal: 'vest', decalColor: '#444', face: { thickBrows: true } },
};
const RSH = ['#ff8fab', '#ffd23f', '#06d6a0', '#3a86ff', '#ffffff', '#f4a261'];
export function richCfg(i) {
  const r = rng(i * 7919 + 3);
  return { skin: ['#f3c9a0', '#c68863', '#ffdcb5', '#8d5a3b'][Math.floor(r() * 4)], shirt: RSH[Math.floor(r() * RSH.length)], pants: '#ffffff', shoes: '#ffffff', sleeves: 'short', hair: ['swoop', 'ponytail', 'capback', 'bun'][Math.floor(r() * 4)], hairColor: ['#f2c94c', '#1a1110', '#c99a3b'][Math.floor(r() * 3)], hatColor: '#ffffff', glasses: '#111111', decal: ['stripes', 'tee', null][Math.floor(r() * 3)], decalColor: '#ffffff', face: { blush: true, lashes: r() < 0.5 } };
}
export const mk = (cfg, s = 1) => { const c = new Char(cfg); c.root.scale.setScalar(s); return c; };
export function glowUp(c, color = '#ffcf40', i = 0.9) {
  c.root.traverse((o) => { if (o.isMesh && o !== c.faceMesh && o.material && o.material.emissive) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(color); o.material.emissiveIntensity = i; } });
  c.glow(true);
  const h = halo(16); h.position.y = 3; c.root.add(h); c.halo = h; return c;
}

// ======================================================================
export function buildSets(scene) {
  const S = {};
  const mkSet = (k) => { const g = new THREE.Group(); g.position.set(...OFF[k]); scene.add(g); S[k] = g; return g; };

  // ---------------- POOR street (always night, raining) ----------------
  const P = mkSet('poor');
  P.add(ground(400, 400, '#20242e'));
  { const rd = ground(400, 14, '#2b303b', 0.4); rd.position.set(0, 0.02, 3); P.add(rd); }
  P.add(at(rbox(400, 0.4, 5, '#3d4250', 0.05), 0, 0.2, -5.5));
  for (let x = -180; x < 180; x += 6) P.add(at(rbox(3, 0.05, 0.4, '#8a8f99', 0.02), x, 0.05, 3));
  const pud = mat('#3e5f9e', { roughness: 0.02, metalness: 0.8, emissive: '#1d2c55', emissiveIntensity: 0.6 });
  [[-12, 5], [7, 1], [22, 6], [-30, 2]].forEach(([x, z], i) => { const p = new THREE.Mesh(new THREE.CircleGeometry(1.6 + i * 0.3, 20), pud); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.04, z); p.scale.x = 1.8; P.add(p); });
  const cols = ['#4b5868', '#5a5f73', '#3f4f5e', '#566070', '#4a4f63'];
  const houses = [];
  for (let i = -4; i <= 4; i++) {
    const our = i === 0;
    const h = house(our ? '#6d7f96' : cols[((i % 5) + 5) % 5], our ? '#4a3b3b' : '#2f3542', 12, 8, 10, { flat: our, door: '#3b2a20' });
    h.position.set(i * 17, 0, -14); P.add(h); houses.push(h);
    h.traverse((o) => { if (o.isMesh && o.material.emissive && o.material.color.getHexString() === '9fd8ff') { o.material = o.material.clone(); o.material.color.set('#2a3550'); o.material.emissive.set(i === 0 || i % 3 === 0 ? '#ffb65c' : '#121a2e'); o.material.emissiveIntensity = i === 0 || i % 3 === 0 ? 0.8 : 0.3; } });
  }
  // our roof: a little ledge + antenna
  P.add(at(rbox(0.2, 3, 0.2, '#999', 0.05), 4, 10.2, -16));
  const lamps = [];
  for (let x = -60; x <= 60; x += 20) { const l = lampPost(); l.position.set(x + 8, 0, -5); P.add(l); const pl = new THREE.PointLight('#ffcf8a', 40, 18, 1.6); pl.position.set(x + 8, 8.3, -3.1); P.add(pl); const bulb = l.children[2]; lamps.push({ pl, bulb }); }
  // the far-away golden tower glowing over the rich side
  const farTower = goldTower(120); farTower.position.set(-170, 0, -260); farTower.scale.setScalar(1.2); P.add(farTower);
  farTower.traverse((o) => { if (o.material) o.material.fog = false; });
  const rain = makeRain(1600, [70, 40, 70]); P.add(rain);
  S.poorLamps = lamps; S.rain = rain; S.farTower = farTower; S.ourHouse = houses[4];

  // ---------------- RICH side (always noon) ----------------
  const R = mkSet('rich');
  R.add(ground(500, 500, '#7ed957'));
  { const rd = ground(500, 14, '#f5e6b8', 0.5); rd.position.set(0, 0.02, 3); R.add(rd); }
  for (let x = -200; x < 200; x += 8) R.add(at(rbox(4, 0.05, 0.4, '#ffd23f', 0.02), x, 0.05, 3));
  const mans = [['#ffffff', '#e8b923'], ['#fff1d6', '#c9302c'], ['#f7f7ff', '#3a86ff'], ['#ffe9f0', '#e8b923']];
  for (let i = -3; i <= 3; i++) { if (i === 0) continue; const [c, r] = mans[((i % 4) + 4) % 4]; const h = house(c, r, 20, 12, 14, { wins: [[-6, 8.5], [6, 8.5], [-6, 3.5], [6, 3.5]], door: '#c9a227' }); h.position.set(i * 30, 0, -22); R.add(h); }
  for (let i = -6; i <= 6; i++) { const t = tree(0.8, rng(i + 50)); t.position.set(i * 15 + 7, 0, -8); R.add(t); }
  // pool party
  const pool = at(rbox(16, 0.3, 8, mat('#3fd0ff', { roughness: 0.05, metalness: 0.2, emissive: '#1aa6e0', emissiveIntensity: 0.35 }), 0.2), 0, 0.15, 14); R.add(pool);
  R.add(at(rbox(17.4, 0.25, 9.4, '#ffffff', 0.1), 0, 0.1, 14));
  for (const x of [-10, 10]) { R.add(at(rbox(2, 0.5, 5, '#ff8fab', 0.15), x, 0.8, 14)); R.add(at(rbox(0.2, 5, 0.2, '#ffffff', 0.05), x, 2.5, 18)); R.add(at(new THREE.Mesh(new THREE.ConeGeometry(3, 1.2, 8), mat(x < 0 ? '#ffd23f' : '#3a86ff')), x, 5.3, 18)); }
  const tower = goldTower(80); tower.position.set(0, 0, -70); R.add(tower);
  // gold gate + fence in front of the tower
  const gold = mat('#e8b923', { metalness: 0.6, roughness: 0.3 });
  for (let x = -26; x <= 26; x += 1.3) R.add(at(rbox(0.35, 7, 0.35, gold, 0.05), x, 3.5, -52));
  for (let x = -26; x <= 26; x += 1.3) R.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 4), gold), x, 7.4, -52));
  R.add(at(rbox(52, 0.4, 0.4, gold, 0.05), 0, 6, -52)); R.add(at(rbox(52, 0.4, 0.4, gold, 0.05), 0, 1.2, -52));
  const skyM = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), new THREE.MeshBasicMaterial({ color: '#7fd0ff', side: THREE.BackSide, fog: false })); R.add(skyM);
  S.richTower = tower; S.richSky = skyM; S.pool = pool;

  // ---------------- HOME (tiny, candle-lit) ----------------
  const Hm = mkSet('home');
  Hm.add(ground(30, 30, '#5a4636'));
  const wallM = mat('#3e4a5c', { roughness: 0.95 });
  Hm.add(at(rbox(30, 14, 0.5, wallM, 0.02), 0, 7, -8)); Hm.add(at(rbox(0.5, 14, 30, wallM, 0.02), -12, 7, 0)); Hm.add(at(rbox(0.5, 14, 30, wallM, 0.02), 12, 7, 0));
  // window w/ rain streak texture
  const winTex = canvasTex(256, 256, () => {}); winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  const win = plane(7, 6, winTex, { emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 0.6 }); win.position.set(3, 7, -7.7); Hm.add(win);
  Hm.add(at(rbox(7.6, 0.4, 0.6, '#d8d0c0', 0.05), 3, 3.9, -7.5)); Hm.add(at(rbox(7.6, 0.4, 0.6, '#d8d0c0', 0.05), 3, 10.1, -7.5)); Hm.add(at(rbox(0.3, 6, 0.6, '#d8d0c0', 0.05), 3, 7, -7.5));
  // table + chairs
  const wood = mat('#8a5a35');
  Hm.add(at(rbox(8, 0.4, 4.5, wood, 0.08), 0, 3.2, 0)); for (const [x, z] of [[-3.6, -1.8], [3.6, -1.8], [-3.6, 1.8], [3.6, 1.8]]) Hm.add(at(rbox(0.4, 3.1, 0.4, wood, 0.05), x, 1.55, z));
  const candle = new THREE.Group(); candle.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.8, 12), mat('#fff6e0')), 0, 0.4, 0));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffcf5a', toneMapped: false })); flame.scale.y = 1.8; flame.position.y = 1.0; candle.add(flame);
  const fh = halo(2.5); fh.position.y = 1.0; candle.add(fh);
  candle.position.set(1.5, 3.4, 0.3); Hm.add(candle);
  const candleL = new THREE.PointLight('#ffb35c', 30, 22, 1.4); candleL.position.set(1.5, 5, 0.6); Hm.add(candleL);
  // fridge w/ drawings
  Hm.add(at(rbox(3.5, 8, 3, '#d9dde3', 0.3), -9.5, 4, -5.5));
  const draw = canvasTex(256, 256, (g) => drawMiaSun(g, 256, 256, 1)); const dp = plane(1.8, 1.8, draw); dp.position.set(-9.5, 5.5, -3.95); Hm.add(dp);
  // bucket for the leak
  const bucket = new THREE.Group(); bucket.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.7, 1.4, 16, 1, true), mat('#8d99ae', { side: THREE.DoubleSide, metalness: 0.4 })), 0, 0.7, 0)); bucket.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), mat('#5a7bbf', { roughness: 0.05 })), 0, 0.9, 0, -Math.PI / 2)); bucket.position.set(-5, 0, 3); Hm.add(bucket);
  Hm.add(at(rbox(3, 0.1, 3, '#2a3240', 0.02), -5, 13.9, 3));
  S.winTex = winTex; S.candle = { flame, light: candleL, halo: fh }; S.bucket = bucket;

  // ---------------- DESK (close-up props) ----------------
  const D = mkSet('desk');
  const deskTop = ground(60, 60, '#8a5a35', 0.7); D.add(deskTop); S.deskTop = deskTop;

  // ---------------- TOWER (stairwell + sun room) ----------------
  const T = mkSet('tower');
  // stairwell: square spiral around a shaft, 14 floors of 6 units
  const conc = mat('#8f8a84', { roughness: 0.9 }), rail = mat('#c9a227', { metalness: 0.6, roughness: 0.3 });
  const stairs = new THREE.Group(); T.add(stairs);
  for (let f = 0; f < 13; f++) {
    const y0 = f * 6, x = f % 2 ? 5 : -5, z0 = f % 2 ? -6 : 6, dir = f % 2 ? 1 : -1;
    for (let i = 0; i < 12; i++) stairs.add(at(rbox(5, 0.5, 1.05, conc, 0.04), x, y0 + (i + 1) * 0.5 - 0.25, z0 + dir * (i + 0.5)));
    const sl = rbox(5, 0.4, 13.5, conc, 0.04); sl.position.set(x, y0 + 2.6, 0); sl.rotation.x = dir * Math.atan2(6, 12) * -1; stairs.add(sl);
    stairs.add(at(rbox(16, 0.5, 3.5, conc, 0.04), 0, y0 + 6 - 0.25, -z0 * 1.0 + dir * 0.75 - (dir > 0 ? -0.0 : 0) ));
    const rl = rbox(0.2, 0.2, 13, rail, 0.05); rl.position.set(x + (f % 2 ? -2.5 : 2.5), y0 + 4.1, 0); rl.rotation.x = -dir * Math.atan2(6, 12); stairs.add(rl);
    const num = textTex(256, 256, '#e8e2d8', [[String(87 + f), 150, '#333', 0.55]], { r: 20 }); const np = plane(2.6, 2.6, num); np.position.set(-7.85, y0 + 3.4, 0); np.rotation.y = Math.PI / 2; stairs.add(np);
  }
  stairs.add(at(rbox(16, 0.5, 16, conc, 0.04), 0, -0.25, 0));
  const shaftWalls = [[0, -8, 0], [0, 8, Math.PI], [-8, 0, Math.PI / 2], [8, 0, -Math.PI / 2]];
  shaftWalls.forEach(([x, z, ry]) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(16, 90), mat('#b3aca2', { roughness: 1 })); w.position.set(x, 45, z); w.rotation.y = ry; w.receiveShadow = true; T.add(w); });
  const heat = []; for (let f = 0; f < 14; f++) { const pl = new THREE.PointLight('#ff9a3c', 0, 14, 1.5); pl.position.set(0, f * 6 + 4, 0); T.add(pl); heat.push(pl); }
  // top landing + door + sign (floor 99 at y=78)
  const top = new THREE.Group(); top.position.set(0, 78, 0); T.add(top);
  top.add(at(rbox(5, 8, 0.6, mat('#d4a017', { metalness: 0.5, roughness: 0.35 }), 0.1), 0, 4, -7.6));
  top.add(at(rbox(0.5, 0.5, 0.4, '#fff1a8', 0.1), 1.8, 3.8, -7.2));
  const signTex = textTex(512, 320, '#ffd23f', [['DO NOT LOOK', 78, '#111', 0.36], ['AT THE SUN', 78, '#111', 0.68]], { r: 24, border: '#111', bw: 18 });
  const sign = plane(4, 2.5, signTex); sign.position.set(0, 5.8, -7.25); top.add(sign);
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.3), new THREE.MeshBasicMaterial({ color: '#fff3b0', toneMapped: false })); doorGlow.position.set(0, 0.25, -7.25); top.add(doorGlow);
  S.heat = heat; S.stairTop = top;

  // sun room (local origin 200,0,0 inside tower set)
  const SR = new THREE.Group(); SR.position.set(200, 0, 0); T.add(SR);
  SR.add(ground(40, 40, '#e0a526', 0.5));
  const wallG = mat('#f2b632', { emissive: '#ff8a00', emissiveIntensity: 0.35, roughness: 0.6 });
  SR.add(at(rbox(40, 22, 0.6, wallG, 0.02), 0, 11, -12)); SR.add(at(rbox(0.6, 22, 30, wallG, 0.02), -14, 11, 0)); SR.add(at(rbox(0.6, 22, 30, wallG, 0.02), 14, 11, 0));
  const drips = []; const dr = rng(9);
  for (let i = 0; i < 46; i++) { const side = i % 3; const m = rbox(0.5 + dr() * 0.6, 1, 0.5, emis('#ff9e1b', 0.8), 0.2); const a = dr(), len = 2 + dr() * 6;
    if (side === 0) m.position.set(-13 + a * 26, 22, -11.6); else m.position.set(side === 1 ? -13.6 : 13.6, 22, -10 + a * 22);
    m.userData = { len, ph: dr() * 3, sp: 0.4 + dr() * 0.6 }; SR.add(m); drips.push(m); }
  // throne
  const throne = new THREE.Group(); throne.position.set(0, 0, -6); SR.add(throne);
  throne.add(at(rbox(5.5, 2.4, 4.5, gold, 0.3), 0, 1.2, 0)); throne.add(at(rbox(5.5, 9, 1, gold, 0.3), 0, 4.5, -2)); throne.add(at(rbox(1, 3, 4.5, gold, 0.3), -2.8, 3, 0)); throne.add(at(rbox(1, 3, 4.5, gold, 0.3), 2.8, 3, 0));
  throne.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), mat('#ff3b3b', { metalness: 0.3, emissive: '#aa0000', emissiveIntensity: 0.4 })), 0, 8.4, -1.9));
  // photo + plaque leaning under throne front
  const photoTex = canvasTex(400, 300, (g, w, h) => drawPhoto(g, w, h));
  const ph = plane(1.6, 1.2, photoTex); ph.position.set(-1.2, 0.7, 2.31); ph.rotation.x = -0.25; throne.add(ph);
  const plq = textTex(512, 160, '#c9a227', [['PURCHASED, 1952', 60, '#5a3d00', 0.55]], { r: 20, border: '#7a5200', bw: 12 });
  const pq = plane(1.6, 0.5, plq); pq.position.set(1.3, 1.2, 2.42); throne.add(pq);
  const roomL = new THREE.PointLight('#ffd27a', 300, 60, 1.2); roomL.position.set(0, 9, -3); SR.add(roomL);
  // alarm beacons
  const alarm = [];
  for (const x of [-12, 12]) { const b = at(rbox(1.2, 1.2, 1.2, mat('#ff2020', { emissive: '#ff0000', emissiveIntensity: 0 }), 0.3), x, 18, -10); SR.add(b); const pl = new THREE.PointLight('#ff2020', 0, 40, 1.3); pl.position.set(x, 16, -8); SR.add(pl); alarm.push({ b, pl }); }
  // entry door frame (camera-side)
  S.drips = drips; S.throne = throne; S.roomL = roomL; S.alarm = alarm; S.sunRoom = SR; S.wallG = wallG;

  // vent duct (inside tower set at local -200,0,0)
  const V = new THREE.Group(); V.position.set(-200, 10, 0); T.add(V);
  const metal = mat('#a7b0ba', { metalness: 0.7, roughness: 0.35 });
  for (let z = -40; z < 10; z += 4) { V.add(at(rbox(5, 0.3, 4, metal, 0.02), 0, 0, z)); V.add(at(rbox(5, 0.3, 4, metal, 0.02), 0, 4.2, z)); V.add(at(rbox(0.3, 4.2, 4, metal, 0.02), -2.5, 2.1, z)); V.add(at(rbox(0.3, 4.2, 4, metal, 0.02), 2.5, 2.1, z)); V.add(at(rbox(5.2, 0.15, 0.3, '#6c757d', 0.02), 0, 0.2, z + 2)); }
  for (let z = -36; z < 10; z += 12) { const sl = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), new THREE.MeshBasicMaterial({ color: '#ffe08a', toneMapped: false })); sl.rotation.x = -Math.PI / 2; sl.position.set(0, 0.17, z); V.add(sl); const pl = new THREE.PointLight('#ffd27a', 20, 10, 1.5); pl.position.set(0, 1, z); V.add(pl); }

  return S;
}

// ---------- 2D drawings ----------
export function drawMiaSun(g, w, h, k = 1) {
  g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, w, h);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const cx = w / 2, cy = h * 0.46, R = w * 0.22;
  // crayon rays
  g.strokeStyle = '#8a4fff'; g.lineWidth = w * 0.03;
  const rays = 12; const shown = Math.floor(rays * Math.min(1, Math.max(0, (k - 0.45) / 0.35)));
  for (let i = 0; i < shown; i++) { const a = i / rays * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 1.2, cy + Math.sin(a) * R * 1.2); g.lineTo(cx + Math.cos(a) * R * 1.65, cy + Math.sin(a) * R * 1.65); g.stroke(); }
  // circle (wobbly, drawn progressively)
  const ck = Math.min(1, k / 0.45);
  g.fillStyle = 'rgba(160,100,255,0.55)'; g.lineWidth = w * 0.035; g.beginPath();
  for (let i = 0; i <= 60 * ck; i++) { const a = i / 60 * Math.PI * 2 - 1.5; const rr2 = R * (1 + 0.05 * Math.sin(a * 5)); g.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); }
  g.stroke(); if (ck >= 1) g.fill();
  if (k > 0.8) { // face
    g.strokeStyle = '#2b1d14'; g.lineWidth = w * 0.025; g.fillStyle = '#2b1d14';
    g.beginPath(); g.arc(cx - R * 0.35, cy - R * 0.15, w * 0.025, 0, 7); g.fill(); g.beginPath(); g.arc(cx + R * 0.35, cy - R * 0.15, w * 0.025, 0, 7); g.fill();
    g.beginPath(); g.arc(cx, cy + R * 0.1, R * 0.42, 0.2, Math.PI - 0.2); g.stroke();
  }
  if (k > 0.95) { g.fillStyle = '#ff5fa2'; g.font = `${w * 0.1}px "Luckiest Guy", sans-serif`; g.textAlign = 'center'; g.fillText('MIA 7', cx, h * 0.92); }
}
export function drawPhoto(g, w, h) {
  g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#a58c64'; g.fillRect(w * 0.06, h * 0.08, w * 0.88, h * 0.72);
  const sx = w * 0.06, sy = h * 0.08, sw = w * 0.88, sh = h * 0.72;
  g.fillStyle = '#c9b48a'; g.fillRect(sx, sy + sh * 0.7, sw, sh * 0.3);
  // grandpa: top hat, long coat
  g.fillStyle = '#3b2e1e'; g.fillRect(sx + sw * 0.22, sy + sh * 0.3, sw * 0.16, sh * 0.6); g.fillRect(sx + sw * 0.24, sy + sh * 0.02, sw * 0.12, sh * 0.13); g.fillRect(sx + sw * 0.2, sy + sh * 0.14, sw * 0.2, sh * 0.03);
  g.fillStyle = '#d8c39a'; g.fillRect(sx + sw * 0.25, sy + sh * 0.17, sw * 0.1, sh * 0.13);
  g.fillStyle = '#3b2e1e'; g.fillRect(sx + sw * 0.26, sy + sh * 0.2, sw * 0.02, sh * 0.02); g.fillRect(sx + sw * 0.31, sy + sh * 0.2, sw * 0.02, sh * 0.02); g.fillRect(sx + sw * 0.27, sy + sh * 0.26, sw * 0.06, sh * 0.015);
  // glowing baby in a crib
  const bx = sx + sw * 0.66, by = sy + sh * 0.62;
  const rg = g.createRadialGradient(bx, by, 2, bx, by, sw * 0.3); rg.addColorStop(0, 'rgba(255,250,220,1)'); rg.addColorStop(0.35, 'rgba(255,240,190,0.85)'); rg.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = rg; g.fillRect(sx, sy, sw, sh);
  g.fillStyle = '#5a4630'; g.fillRect(bx - sw * 0.14, by + sh * 0.06, sw * 0.28, sh * 0.2);
  g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(bx, by, sw * 0.06, 0, 7); g.fill();
  g.fillStyle = '#3b2e1e'; g.font = `${h * 0.08}px serif`; g.textAlign = 'center'; g.fillText('Goldman & "Sunny", 1952', w / 2, h * 0.92);
  g.fillStyle = 'rgba(80,50,10,0.18)'; g.fillRect(0, 0, w, h);
}
export function drawBill(g, w, h) {
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e8b923'; g.fillRect(0, 0, w, h * 0.16);
  g.fillStyle = '#5a3d00'; g.textAlign = 'center'; g.font = `${h * 0.08}px "Luckiest Guy", sans-serif`; g.fillText('GOLDMAN SUN CO.', w / 2, h * 0.11);
  g.fillStyle = '#222'; g.font = `${h * 0.05}px "Luckiest Guy", sans-serif`; g.fillText('MONTHLY DAYLIGHT BILL', w / 2, h * 0.24);
  g.textAlign = 'left'; g.font = `700 ${h * 0.04}px sans-serif`;
  const rows = [['Sunrise', '$900'], ['Noon (1 hr)', '$4,000'], ['Sunset', '$1,200'], ['Vitamin D', '$350'], ['10 min sun', '$2,000']];
  rows.forEach(([a, b], i) => { const y = h * (0.34 + i * 0.09); g.fillStyle = '#333'; g.fillText(a, w * 0.1, y); g.textAlign = 'right'; g.fillText(b, w * 0.9, y); g.textAlign = 'left'; g.fillStyle = '#ddd'; g.fillRect(w * 0.1, y + h * 0.02, w * 0.8, 2); });
}
