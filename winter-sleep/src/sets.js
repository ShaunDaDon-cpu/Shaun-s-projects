// All environments. Each set is a Group placed at its own world origin.
import { THREE, box, cyl, sphere, group, mat, canvasTex, signPlane, rr, hash, Props } from './lib.js';

const FONT = 'Lilita';
function textSign(w, h, lines, { bg = '#fff', fg = '#222', border = null, size = 0.62, font = FONT, glow = 0, radius = 0.12 } = {}) {
  return signPlane(w, h, (c, W, H) => {
    c.fillStyle = bg; rr(c, 0, 0, W, H, H * radius); c.fill();
    if (border) { c.strokeStyle = border; c.lineWidth = H * 0.06; rr(c, H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1, H * radius); c.stroke(); }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    const n = lines.length; const fs = (H / n) * size;
    lines.forEach((l, i) => { const txt = typeof l === 'string' ? l : l.t; c.fillStyle = l.c || fg; c.font = `${fs * (l.s || 1)}px ${font}`; c.fillText(txt, W / 2, H * (i + 0.55) / n); });
  }, 200, { glow });
}

function prism(w, h, d, color) { // roof prism, ridge along z
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(g, mat(color)); m.castShadow = m.receiveShadow = true; return m;
}

export function makeFire(n = 26, scale = 1) {
  const g = new THREE.Group();
  const tex = canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
  const sprites = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, color: 0xffaa33, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const s = new THREE.Sprite(m); g.add(s); sprites.push(s);
  }
  const light = new THREE.PointLight(0xff8a2b, 30 * scale, 18 * scale, 1.6); light.position.y = 1.5 * scale; g.add(light);
  g.userData.update = (t) => {
    sprites.forEach((s, i) => {
      const life = 0.9 + hash(i) * 0.6; const p = ((t + hash(i + 7) * 3) % life) / life;
      const ang = hash(i + 3) * Math.PI * 2, r = (1 - p) * 0.9 * scale * hash(i + 11);
      s.position.set(Math.cos(ang) * r + Math.sin(t * 7 + i) * 0.1 * scale, p * 3.2 * scale, Math.sin(ang) * r);
      const sz = (1 - p * 0.8) * 1.6 * scale; s.scale.set(sz, sz * 1.3, 1);
      s.material.color.setHSL(0.02 + (1 - p) * 0.09, 1, 0.45 + (1 - p) * 0.2); s.material.opacity = (1 - p) * 0.9;
    });
    light.intensity = (26 + Math.sin(t * 23) * 5 + Math.sin(t * 9.7) * 4) * scale;
  };
  return g;
}

function pine(x, z, s = 1) {
  const g = group(cyl(0.35, 0.45, 2, '#6b4226', 0, 1, 0));
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(2.6 - i * 0.6, 2.6, 7), mat('#2d6a4f')); c.position.y = 2.6 + i * 1.5; c.castShadow = true; g.add(c);
    const sn = new THREE.Mesh(new THREE.ConeGeometry(1.3 - i * 0.3, 1.1, 7), mat('#f4f8ff')); sn.position.y = 3.5 + i * 1.5; g.add(sn);
  }
  g.position.set(x, 0, z); g.scale.setScalar(s); return g;
}

function house(colors, facing = 1) {
  const [wall, roof, door] = colors;
  const g = new THREE.Group();
  g.add(box(8, 6, 7, wall, 0, 3, 0));
  // wood trim
  g.add(box(8.2, 0.4, 7.2, '#f6f1e9', 0, 0.2, 0));
  const r = prism(9.4, 3.4, 8, roof); r.position.y = 6; g.add(r);
  const sn = prism(9.8, 3.62, 8.3, '#f7fbff'); sn.position.y = 6.02; g.add(sn);
  g.add(box(1.2, 3, 1.2, '#8d5a3b', 2.2, 8.4, 1.5)); g.add(box(1.4, 0.4, 1.4, '#f7fbff', 2.2, 10, 1.5));
  // windows (unique emissive mat so they can switch off)
  const wm = new THREE.MeshStandardMaterial({ color: '#ffe8a3', emissive: '#ffbf47', emissiveIntensity: 1.4 });
  g.userData.winMat = wm;
  const front = 4.0 * facing;
  g.add(box(0.2, 3.2, 1.8, door, front + 0.02 * facing, 1.6, 0));
  g.add(box(0.25, 0.3, 2.2, '#f6f1e9', front, 3.3, 0));
  for (const z of [-2.3, 2.3]) {
    const w = box(0.15, 1.6, 1.6, null, front + 0.05 * facing, 3.4, z, { material: wm, cast: false }); g.add(w);
    g.add(box(0.25, 0.18, 1.9, '#f6f1e9', front + 0.06 * facing, 2.55, z)); g.add(box(0.28, 0.18, 1.9, '#f7fbff', front + 0.1 * facing, 2.62, z));
    g.add(box(0.2, 1.7, 0.12, '#f6f1e9', front + 0.08 * facing, 3.4, z)); g.add(box(0.2, 0.12, 1.7, '#f6f1e9', front + 0.08 * facing, 3.4, z));
  }
    // body rotated so x is front; houses are 8 wide on x? we built front on x axis -> body is 8 (x) by 7 (z)
  return g;
}

export function buildTown() {
  const S = new THREE.Group(); S.name = 'town';
  const snowMat = new THREE.MeshStandardMaterial({ color: '#eef4fb', roughness: 0.95 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), snowMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
  const roadTex = canvasTex(256, 1024, (c, w, h) => { c.fillStyle = '#cdd6e2'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(120,135,160,0.35)'; for (const x of [60, 90, 166, 196]) c.fillRect(x, 0, 14, h); c.fillStyle = 'rgba(255,255,255,0.6)'; for (let i = 0; i < 300; i++) c.fillRect(hash(i) * w, hash(i + 5) * h, 6, 6); }, { repeat: [1, 6] });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 160), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, -20); road.receiveShadow = true; S.add(road);
  for (const sx of [-1, 1]) { const sw = box(2.4, 0.3, 160, '#dfe7f1', sx * 5.7, 0.15, -20); S.add(sw); }
  // houses
  const palettes = [['#4e79c4', '#7a2e2e', '#e9c46a'], ['#e76f51', '#3d405b', '#2a9d8f'], ['#8ac926', '#5a3e2b', '#ff595e'], ['#9b5de5', '#2b2d42', '#ffd23f'], ['#f4a261', '#264653', '#e63946'], ['#2a9d8f', '#6d2e46', '#f6bd60'], ['#ef476f', '#2b2d42', '#06d6a0'], ['#118ab2', '#5f0f40', '#ffd166'], ['#ffb703', '#3a2e39', '#219ebc'], ['#90be6d', '#432818', '#f94144']];
  const houses = [];
  let i = 0;
  for (const z of [24, 12, 0, -12, -24]) for (const side of [-1, 1]) {
    const h = house(palettes[i % palettes.length], -side); h.position.set(side * 12, 0, z); S.add(h); houses.push(h); i++;
  }
  S.userData.houses = houses;
  // icicles on house at (-12, 0, 12) front (facing +x) roof edge
  const ice = new THREE.Group(); ice.position.set(-12, 0, 12); S.add(ice);
  const iceMat = new THREE.MeshStandardMaterial({ color: '#cfefff', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 });
  for (let k = 0; k < 14; k++) { const L = 0.6 + hash(k) * 1.4; const c = new THREE.Mesh(new THREE.ConeGeometry(0.14, L, 6), iceMat); c.rotation.x = Math.PI; c.position.set(4.75, 6.0 - L / 2, -3.6 + k * 0.55); ice.add(c); }
  // eave gutter
  ice.add(box(0.3, 0.2, 8.2, '#e9eef5', 4.7, 6.05, 0));
  const slab = box(1.4, 0.5, 8.2, '#f7fbff', 3.6, 6.9, 0, { round: 0.2 }); slab.rotation.z = -0.62; ice.add(slab);
  S.userData.ice = ice; S.userData.slab = slab;
  // drops
  const drops = []; for (let k = 0; k < 6; k++) { const d = sphere(0.08, '#bfe9ff', 4.75, 5, -3.0 + k * 1.3, { transparent: true, opacity: 0.9, rough: 0.05 }); ice.add(d); drops.push(d); }
  S.userData.drops = drops;
  // town hall at end
  const hall = new THREE.Group(); hall.position.set(0, 0, -50); S.add(hall);
  hall.add(box(22, 10, 12, '#e8dcc8', 0, 5.6, 0));
  for (let k = 0; k < 4; k++) hall.add(box(30 - k * 2, 0.5, 4 - k * 0.2, '#d6ccbd', 0, 0.25 + k * 0.5, 7.5 + (3 - k) * 0.8));
  for (let x = -8; x <= 8; x += 4) hall.add(cyl(0.55, 0.6, 9, '#f6f1e9', x, 6.5, 6.6));
  const ped = prism(22, 4, 2.5, '#efe6d6'); ped.position.set(0, 11, 6.4); hall.add(ped);
  hall.add(box(23, 0.8, 3, '#f6f1e9', 0, 10.8, 6.4));
  const hroof = prism(23, 4.5, 12.5, '#7a2e2e'); hroof.position.set(0, 10.6, 0); hroof.rotation.y = 0; hall.add(hroof);
  hall.add(box(5, 7, 5, '#e8dcc8', 0, 17, -1)); const tr = new THREE.Mesh(new THREE.ConeGeometry(4, 4, 4), mat('#7a2e2e')); tr.rotation.y = Math.PI / 4; tr.position.set(0, 22.5, -1); hall.add(tr);
  const clock = signPlane(3.4, 3.4, (c, w, h) => { c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.48, 0, 7); c.fill(); c.strokeStyle = '#2b2d42'; c.lineWidth = 14; c.stroke(); c.lineCap = 'round'; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2, h * 0.18); c.moveTo(w / 2, h / 2); c.lineTo(w * 0.72, h * 0.6); c.stroke(); }); clock.position.set(0, 18, 1.52); hall.add(clock);
  const hs = textSign(9, 1.6, [{ t: 'TOWN HALL', c: '#2b2d42' }], { bg: '#f6f1e9', size: 0.75 }); hs.position.set(0, 11.6, 7.7); hall.add(hs);
  hall.add(box(3.4, 5.5, 0.3, '#6b3f1d', 0, 3.6, 6.05));
  // lamp posts
  for (let z = 30; z > -45; z -= 12) for (const sx of [-1, 1]) {
    const lp = group(cyl(0.15, 0.2, 6, '#2b2d42', 0, 3, 0), box(0.8, 0.9, 0.8, '#2b2d42', 0, 6.3, 0), box(0.6, 0.6, 0.6, '#fff1b8', 0, 6.3, 0, { emissive: '#ffd36e', ei: 1.5, cast: false }), box(1, 0.2, 1, '#f7fbff', 0, 6.85, 0));
    lp.position.set(sx * 6.6, 0, z); S.add(lp);
  }
  for (let k = 0; k < 40; k++) { const side = k % 2 ? 1 : -1; S.add(pine(side * (20 + hash(k) * 30), 40 - k * 3.3 + hash(k + 3) * 3, 0.9 + hash(k + 8) * 0.8)); }
  for (let k = 0; k < 18; k++) S.add(pine(-30 + hash(k + 40) * 60, -70 - hash(k + 41) * 30, 1.2 + hash(k) * 0.6));
  // snowbanks along road
  for (let k = 0; k < 24; k++) { const b = sphere(1.2, '#f4f8ff', (k % 2 ? 1 : -1) * 7.6, 0, 30 - k * 3.2); b.scale.set(1, 0.45, 1.6); S.add(b); }
  // fire truck
  const truck = new THREE.Group(); truck.position.set(-1.8, 0, -6); S.add(truck);
  truck.add(box(4.2, 3.4, 11, '#d62828', 0, 2.6, 0, { round: 0.2, rough: 0.35 }));
  truck.add(box(4.25, 0.5, 11.05, '#f1f1f1', 0, 1.6, 0, { rough: 0.4 }));
  truck.add(box(3.6, 1.6, 0.1, '#9bd1ff', 0, 3.4, 5.52, { rough: 0.1, metal: 0.2 }));
  for (const z of [-3.5, 3.5]) for (const x of [-2.1, 2.1]) { const w = cyl(1, 1, 0.7, '#222', x, 1, z); w.rotation.z = Math.PI / 2; truck.add(w); }
  const lad = new THREE.Group(); lad.position.set(0, 4.5, -1); truck.add(lad);
  for (const x of [-0.8, 0.8]) lad.add(box(0.2, 0.2, 9, '#c9c9c9', x, 0, 0, { metal: 0.5 }));
  for (let z = -4; z <= 4; z += 1) lad.add(box(1.6, 0.12, 0.12, '#c9c9c9', 0, 0, z, { metal: 0.5 }));
  truck.add(box(1.4, 0.4, 0.6, '#ff2d2d', 0, 4.5, 4.4, { emissive: '#ff2020', ei: 1.4 }));
  S.userData.truck = truck;
  // shed for fire
  const shed = new THREE.Group(); shed.position.set(-22, 0, -4); S.add(shed);
  shed.add(box(5, 3.6, 4, '#7a4b2a', 0, 1.8, 0)); const sr = prism(5.6, 1.8, 4.4, '#3d2b1f'); sr.position.y = 3.6; shed.add(sr);
  shed.add(box(0.1, 2.4, 1.6, '#2b1a10', 2.52, 1.2, 0));
  const fire = makeFire(30, 1.6); fire.position.set(0, 0.5, 0); shed.add(fire); S.userData.fire = fire;
  const smokeTex = canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(80,80,90,0.8)'); gr.addColorStop(1, 'rgba(80,80,90,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
  const smoke = new THREE.Group(); shed.add(smoke); const smokes = [];
  for (let k = 0; k < 14; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false })); smoke.add(s); smokes.push(s); }
  smoke.userData.update = (t) => smokes.forEach((s, k) => { const p = ((t * 0.35 + k / 14) % 1); s.position.set(Math.sin(k) * 0.8 + p * 3, 4 + p * 12, Math.cos(k) * 0.6); const sz = 2 + p * 7; s.scale.set(sz, sz, 1); s.material.opacity = (1 - p) * 0.55; });
  S.userData.smoke = smoke;
  // storm drain
  const drain = new THREE.Group(); drain.position.set(4.3, 0.03, 14); S.add(drain);
  drain.add(box(1.6, 0.06, 2.6, '#2b2d42', 0, 0, 0, { metal: 0.4 }));
  for (let k = -1; k <= 1; k += 0.4) drain.add(box(1.5, 0.08, 0.12, '#5c6378', 0, 0.03, k, { metal: 0.6 }));
  // snow mound for Dad
  const mound = sphere(3.4, '#f7fbff', 2.5, -0.6, 20); mound.scale.set(1.2, 0.62, 1.1); S.add(mound); S.userData.mound = mound;
  // sunscreen trail
  const trail = new THREE.Group(); S.add(trail);
  for (let k = 0; k < 14; k++) { const b = Props.bottle(k % 2 ? '#ff9f1c' : '#ffd23f'); b.position.set(Math.sin(k * 1.3) * 1.2, 0, -16 - k * 2.4); b.rotation.set(Math.PI / 2, hash(k) * 6, 0); b.position.y = 0.22; trail.add(b); }
  S.userData.trail = trail;
  // ---- mountain ranges (low-poly, snow-capped) ----
  const mtn = new THREE.Group(); S.add(mtn); S.userData.mountains = mtn;
  const rockFar = new THREE.MeshStandardMaterial({ color: '#7d8db3', roughness: 1, flatShading: true });
  const rockMid = new THREE.MeshStandardMaterial({ color: '#5d6d93', roughness: 1, flatShading: true });
  const rockNear = new THREE.MeshStandardMaterial({ color: '#46557a', roughness: 1, flatShading: true });
  const capMat = new THREE.MeshStandardMaterial({ color: '#f6f9ff', roughness: 0.85, flatShading: true });
  const peak = (x, z, h, r, m, seed) => {
    const g = new THREE.Group(); g.position.set(x, -1, z); g.rotation.y = hash(seed) * 6.28;
    const body = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6 + Math.floor(hash(seed + 1) * 3), 1), m); body.position.y = h / 2; g.add(body);
    const k = 0.36 + hash(seed + 2) * 0.14;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * k * 1.05, h * k * 1.05, body.geometry.parameters.radialSegments, 1), capMat);
    cap.position.y = h - (h * k * 1.05) / 2 + 0.3; cap.rotation.y = 0; g.add(cap);
    g.scale.set(1 + hash(seed + 3) * 0.5, 1, 1 + hash(seed + 4) * 0.3);
    mtn.add(g); return g;
  };
  for (let i = 0; i < 16; i++) peak(-260 + i * 34 + hash(i) * 14, -230 - hash(i + 20) * 60, 52 + hash(i + 40) * 48, 55 + hash(i + 60) * 25, rockFar, i);
  for (let i = 0; i < 13; i++) peak(-200 + i * 33 + hash(i + 5) * 12, -165 - hash(i + 25) * 25, 32 + hash(i + 45) * 28, 40 + hash(i + 65) * 16, rockMid, i + 100);
  for (let i = 0; i < 10; i++) peak(-150 + i * 33 + hash(i + 9) * 10, -125 - hash(i + 29) * 12, 16 + hash(i + 49) * 14, 30 + hash(i + 69) * 10, rockNear, i + 200);
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) peak(sx * (150 + hash(i + 90) * 50), 80 - i * 30, 45 + hash(i + 91 + sx) * 45, 40 + hash(i + 92) * 15, i % 2 ? rockMid : rockFar, i + 300 + sx * 50);
  // forest band between town and foothills
  for (let k = 0; k < 70; k++) { const p = pine(-120 + hash(k + 500) * 240, -95 - hash(k + 501) * 25, 1.4 + hash(k + 502) * 1.2); S.add(p); }
  // ---- chimney smoke ----
  const smokeTex2 = canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(235,235,245,0.9)'); gr.addColorStop(1, 'rgba(235,235,245,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
  const chim = new THREE.Group(); S.add(chim); const puffs = [];
  houses.forEach((h, hi) => { for (let k = 0; k < 6; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex2, transparent: true, depthWrite: false })); sp.userData = { hx: h.position.x + 2.2, hz: h.position.z + 1.5, k, hi }; chim.add(sp); puffs.push(sp); } });
  chim.userData.update = (t) => puffs.forEach(sp => { const { hx, hz, k, hi } = sp.userData; const p = ((t * 0.28 + k / 6 + hash(hi) ) % 1); sp.position.set(hx + p * 2.5 + Math.sin(t + k) * 0.3, 10.4 + p * 7, hz - p * 0.8); const sz = 0.8 + p * 3.2; sp.scale.set(sz, sz, 1); sp.material.opacity = Math.sin(p * Math.PI) * 0.55; });
  S.userData.chimney = chim;
  return S;
}

function room(w, d, h, floor, wall, opts = {}) {
  const g = new THREE.Group();
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), opts.floorMat || new THREE.MeshStandardMaterial({ color: floor, roughness: 0.8 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
  const wm = opts.wallMat || new THREE.MeshStandardMaterial({ color: wall, roughness: 0.9 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wm); back.position.set(0, h / 2, -d / 2); back.receiveShadow = true; g.add(back);
  const l = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wm); l.rotation.y = Math.PI / 2; l.position.set(-w / 2, h / 2, 0); l.receiveShadow = true; g.add(l);
  const r = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wm); r.rotation.y = -Math.PI / 2; r.position.set(w / 2, h / 2, 0); r.receiveShadow = true; g.add(r);
  if (opts.base !== false) { g.add(box(w, 0.5, 0.15, opts.base || '#f6f1e9', 0, 0.25, -d / 2 + 0.08)); }
  g.userData.wallMat = wm;
  return g;
}

export function buildOR() {
  const S = new THREE.Group(); S.position.set(200, 0, 0);
  const tile = canvasTex(256, 256, (c) => { c.fillStyle = '#bfe3dc'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#9ccfc5'; c.lineWidth = 6; for (let i = 0; i <= 256; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); } }, { repeat: [6, 3] });
  const fl = canvasTex(256, 256, (c) => { c.fillStyle = '#e8edf0'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#d3dbe0'; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128); }, { repeat: [8, 8] });
  S.add(room(26, 22, 14, null, null, { wallMat: new THREE.MeshStandardMaterial({ map: tile }), floorMat: new THREE.MeshStandardMaterial({ map: fl }) }));
  const table = group(box(3.2, 0.5, 8, '#dfe6ee', 0, 3.2, 0, { metal: 0.3, rough: 0.3 }), cyl(0.4, 0.6, 3, '#9aa5b1', 0, 1.5, 0, { metal: 0.6 }), box(3.0, 0.3, 7.6, '#7fc8b9', 0, 3.55, 0));
  S.add(table);
  const lampArm = group(cyl(0.15, 0.15, 6, '#c9d1d9', 0, 13, -2), box(0.3, 0.3, 4, '#c9d1d9', 0, 10, 0));
  const lamp = cyl(2.2, 1.4, 0.8, '#dfe6ee', 0, 9.6, 1.5, { metal: 0.3 }); const bulb = cyl(1.9, 1.9, 0.05, '#ffffff', 0, 9.18, 1.5, { emissive: '#ffffff', ei: 3 }); S.add(lampArm, lamp, bulb);
  const spot = new THREE.SpotLight(0xffffff, 160, 30, 0.6, 0.5, 1.2); spot.position.set(0, 9.2, 1.5); spot.target.position.set(0, 3, 0.5); S.add(spot, spot.target);
  const mon = new THREE.Group(); mon.position.set(-7, 0, -6); S.add(mon);
  mon.add(cyl(0.15, 0.4, 5, '#9aa5b1', 0, 2.5, 0)); mon.add(box(3.2, 2.2, 0.4, '#2b2d42', 0, 6, 0));
  const screen = textSign(2.9, 1.9, [{ t: '♥ 72', c: '#3ddc97' }], { bg: '#0b1d17', size: 0.7 }); screen.position.set(0, 6, 0.22); mon.add(screen);
  const tray = group(cyl(0.1, 0.1, 3.4, '#9aa5b1', 0, 1.7, 0), box(3, 0.15, 1.8, '#c9d1d9', 0, 3.4, 0, { metal: 0.5 }));
  for (let k = 0; k < 5; k++) tray.add(box(0.1, 0.05, 1, '#dfe6ee', -1 + k * 0.5, 3.5, 0, { metal: 0.9 }));
  tray.position.set(5.5, 0, -2); S.add(tray);
  const sign = textSign(6, 1.4, [{ t: 'SURGERY', c: '#fff' }], { bg: '#e63946', size: 0.75 }); sign.position.set(0, 11, -10.9); S.add(sign);
  const poster = textSign(3, 4, ['HEART', { t: '♥', s: 1.6, c: '#e63946' }, { t: '(LEFT?)', s: 0.8 }, { t: '(RIGHT?)', s: 0.8 }], { bg: '#fffaf0', size: 0.6 }); poster.position.set(8, 6, -10.9); S.add(poster);
  return S;
}

export function buildOffice() {
  const S = new THREE.Group(); S.position.set(300, 0, 0);
  const wp = canvasTex(256, 256, (c) => { c.fillStyle = '#2d6a4f'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#40916c'; for (let x = 0; x < 256; x += 64) c.fillRect(x, 0, 22, 256); c.fillStyle = '#ffd23f'; for (let y = 32; y < 256; y += 64) for (let x = 43; x < 256; x += 64) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } }, { repeat: [5, 3] });
  const wood = canvasTex(256, 256, (c) => { for (let y = 0; y < 256; y += 32) { c.fillStyle = y / 32 % 2 ? '#a0673a' : '#94603a'; c.fillRect(0, y, 256, 32); c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(hash(y) * 256, y, 3, 32); } }, { repeat: [5, 5] });
  S.add(room(28, 20, 15, null, null, { wallMat: new THREE.MeshStandardMaterial({ map: wp }), floorMat: new THREE.MeshStandardMaterial({ map: wood }) }));
  const rug = box(14, 0.06, 9, '#9d0208', 0, 0.03, 1, { cast: false }); S.add(rug); S.add(box(13, 0.07, 8, '#d00000', 0, 0.04, 1, { cast: false }));
  // window
  const win = signPlane(7, 6, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8ecae6'); g.addColorStop(1, '#e0f4ff'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(0, h * 0.78, w, h * 0.22); for (let i = 0; i < 6; i++) { c.fillStyle = ['#e76f51', '#4e79c4', '#8ac926', '#9b5de5', '#ffb703', '#ef476f'][i]; c.fillRect(i * w / 6 + 10, h * 0.55, w / 7, h * 0.25); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(i * w / 6 + 4, h * 0.56); c.lineTo(i * w / 6 + w / 14 + 10, h * 0.42); c.lineTo(i * w / 6 + w / 7 + 16, h * 0.56); c.fill(); } c.strokeStyle = '#f6f1e9'; c.lineWidth = 26; c.strokeRect(0, 0, w, h); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); });
  win.position.set(-6, 8, -9.95); S.add(win);
  // portrait
  const port = signPlane(4, 5, (c, w, h) => { c.fillStyle = '#c9a227'; c.fillRect(0, 0, w, h); c.fillStyle = '#fdf0d5'; c.fillRect(30, 30, w - 60, h - 60); c.fillStyle = '#d9a066'; c.fillRect(w / 2 - 90, 190, 180, 170); c.fillStyle = '#4a2c1d'; c.fillRect(w / 2 - 100, 160, 200, 60); c.fillStyle = '#1d1a22'; c.beginPath(); c.arc(w / 2 - 40, 260, 16, 0, 7); c.arc(w / 2 + 40, 260, 16, 0, 7); c.fill(); c.lineWidth = 8; c.strokeStyle = '#1d1a22'; c.beginPath(); c.arc(w / 2, 300, 30, 0.2, Math.PI - 0.2); c.stroke(); c.fillStyle = '#1b2440'; c.fillRect(w / 2 - 140, 360, 280, 240); c.fillStyle = '#333'; c.font = `46px ${FONT}`; c.textAlign = 'center'; c.fillText('MAYOR (AGE 11)', w / 2, h - 70); });
  port.position.set(6.5, 8.5, -9.95); S.add(port);
  // flags
  for (const x of [-12, 12]) { S.add(cyl(0.1, 0.1, 9, '#c9a227', x, 4.5, -8, { metal: 0.7 })); const f = signPlane(3, 2, (c, w, h) => { c.fillStyle = '#219ebc'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `${h * 0.7}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('❄', w / 2, h / 2); }); f.position.set(x + 1.5, 7.8, -8); S.add(f); }
  // desk
  const desk = new THREE.Group(); desk.position.set(0, 0, 0); S.add(desk);
  desk.add(box(12, 0.5, 4.5, '#6b3f1d', 0, 4.25, 0, { round: 0.1 })); desk.add(box(3.2, 4, 4, '#5a3418', -4.1, 2, 0)); desk.add(box(3.2, 4, 4, '#5a3418', 4.1, 2, 0));
  desk.add(box(11.6, 0.3, 0.1, '#c9a227', 0, 3.5, 2.03, { metal: 0.6 }));
  const np = textSign(3.4, 0.9, [{ t: 'MAYOR', c: '#ffd23f' }], { bg: '#2b2d42', size: 0.8 }); np.position.set(3.4, 4.95, 1.6); np.rotation.x = -0.25; desk.add(np);
  desk.add(box(3.6, 0.6, 0.6, '#2b2d42', 3.4, 4.65, 1.75)); np.position.z = 2.07;
  // gummy pile
  const pile = new THREE.Group(); pile.position.set(-3, 4.5, 0.3); desk.add(pile);
  const gcols = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#ff8c42', '#b5179e'];
  for (let k = 0; k < 40; k++) { const r = hash(k) * 1.2, a = hash(k + 1) * 6.28; const b = box(0.32, 0.42, 0.24, gcols[k % 6], Math.cos(a) * r, 0.2 + (1.2 - r) * 0.5 * hash(k + 2), Math.sin(a) * r * 0.6, { round: 0.1, rough: 0.15, transparent: true, opacity: 0.88 }); b.rotation.set(hash(k + 3) * 3, hash(k + 4) * 3, 0); pile.add(b); }
  S.userData.pile = pile;
  // big chair behind
  const chair = group(box(5, 0.8, 4, '#7b2cbf', 0, 2.6, -4.5, { round: 0.2 }), box(5, 9, 1, '#7b2cbf', 0, 6.5, -6.4, { round: 0.3 }), box(0.8, 2.5, 3.6, '#5a189a', -2.6, 3.8, -4.5, { round: 0.2 }), box(0.8, 2.5, 3.6, '#5a189a', 2.6, 3.8, -4.5, { round: 0.2 }), cyl(0.3, 0.3, 2.2, '#333', 0, 1.1, -4.5));
  S.add(chair);
  ['#e63946', '#2a9d8f', '#ffbe0b', '#3a86ff'].forEach((c, i) => { const bk = box(3.6 - i * 0.2, 0.36, 2.6, c, (hash(i) - 0.5) * 0.3, 3.18 + i * 0.36, -3.6, { round: 0.04 }); bk.rotation.y = (hash(i + 4) - 0.5) * 0.3; S.add(bk); });
  return S;
}

export function buildShop() {
  const S = new THREE.Group(); S.position.set(400, 0, 0);
  const wp = canvasTex(256, 256, (c) => { for (let x = 0; x < 256; x += 32) { c.fillStyle = x / 32 % 2 ? '#ffc8dd' : '#fff0f6'; c.fillRect(x, 0, 32, 256); } }, { repeat: [6, 3] });
  const fl = canvasTex(128, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#ff8fab'; c.fillRect(0, 0, 64, 64); c.fillRect(64, 64, 64, 64); }, { repeat: [12, 10] });
  S.add(room(30, 22, 26, null, null, { wallMat: new THREE.MeshStandardMaterial({ map: wp }), floorMat: new THREE.MeshStandardMaterial({ map: fl }) }));
  const counter = group(box(14, 4, 3, '#8338ec', 0, 2, 2, { round: 0.15 }), box(14.6, 0.4, 3.4, '#ffbe0b', 0, 4.2, 2));
  S.add(counter);
  // shelves with jars
  const jcols = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#ff8c42', '#b5179e', '#90be6d'];
  for (let row = 0; row < 3; row++) {
    S.add(box(26, 0.3, 2, '#bc6c25', 0, 3 + row * 3, -9.5));
    for (let k = 0; k < 11; k++) { const x = -12 + k * 2.4; const j = cyl(0.7, 0.7, 1.8, '#ffffff', x, 4.1 + row * 3, -9.5, { transparent: true, opacity: 0.35, rough: 0.05 }); S.add(j); S.add(cyl(0.6, 0.6, 1.2, jcols[(k + row) % 7], x, 3.85 + row * 3, -9.5, { rough: 0.3 })); S.add(cyl(0.72, 0.72, 0.25, '#e63946', x, 5.1 + row * 3, -9.5)); }
  }
  const price = new THREE.Group(); S.add(price); S.userData.price = price;
  const ps = textSign(11, 3.4, [{ t: '1 GUMMY WORM', c: '#2b2d42' }, { t: '= $40', c: '#e63946', s: 1.25 }], { bg: '#fffbe6', border: '#ffbe0b', size: 0.62 }); ps.position.set(0, 12.4, -10.9); price.add(ps);
  const worm = Props.gummyWorm(); worm.position.set(0, 4.4, 2); worm.rotation.z = 1.4; worm.scale.setScalar(1.4); price.add(worm);
  const pedestal = textSign(2.2, 0.7, [{ t: '$40', c: '#fff' }], { bg: '#e63946', size: 0.8 }); pedestal.position.set(2.4, 4.75, 3.71); price.add(pedestal);
  const bank = new THREE.Group(); S.add(bank); S.userData.bank = bank;
  const bs = textSign(11, 2.4, [{ t: 'CANDY BANK', c: '#fff' }], { bg: '#2a9d8f', size: 0.78 }); bs.position.set(0, 12.6, -10.9); bank.add(bs);
  const rates = textSign(6, 3.2, [{ t: 'TODAY\'S RATES', c: '#2b2d42', s: 0.8 }, { t: '1 WORM = $55', c: '#e63946' }, { t: '1 BEAR = $12', c: '#2b2d42' }], { bg: '#fffbe6', border: '#2a9d8f', size: 0.6 }); rates.position.set(8.5, 7.2, -10.9); bank.add(rates);
  for (const x of [-4.5, 4.5]) bank.add(box(0.3, 4, 0.3, '#c9a227', x, 6.2, 2, { metal: 0.7 }));
  bank.add(box(9.3, 0.3, 0.3, '#c9a227', 0, 8.2, 2, { metal: 0.7 }));
  return S;
}

export function buildBedroom() {
  const S = new THREE.Group(); S.position.set(500, 0, 0);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  const wpTexes = ['#8e7dbe', '#5e8bc0', '#c77d8e', '#7fb069'].map(col => canvasTex(256, 256, (c) => { c.fillStyle = col; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(255,255,255,0.22)'; for (let y = 16; y < 256; y += 64) for (let x = 16; x < 256; x += 64) { c.beginPath(); c.arc(x + (y / 64 % 2) * 32, y, 9, 0, 7); c.fill(); } }, { repeat: [5, 3] }));
  wallMat.map = wpTexes[0]; S.userData.wallMat = wallMat; S.userData.wpTexes = wpTexes;
  const carpet = canvasTex(64, 64, (c) => { c.fillStyle = '#c9a88a'; c.fillRect(0, 0, 64, 64); for (let i = 0; i < 80; i++) { c.fillStyle = 'rgba(0,0,0,0.05)'; c.fillRect(hash(i) * 64, hash(i + 1) * 64, 2, 2); } }, { repeat: [10, 10] });
  S.add(room(28, 22, 14, null, null, { wallMat, floorMat: new THREE.MeshStandardMaterial({ map: carpet }) }));
  // window with switchable view
  const views = {
    night: canvasTex(256, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0b132b'); g.addColorStop(1, '#3a506b'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) c.fillRect(hash(i) * 256, hash(i + 2) * 180, 2, 2); c.fillStyle = '#f8f9fa'; c.beginPath(); c.arc(190, 60, 24, 0, 7); c.fill(); c.fillStyle = '#e0e6ee'; c.fillRect(0, 200, 256, 56); }),
    day: canvasTex(256, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#8ecae6'); g.addColorStop(1, '#e0f4ff'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = '#ffe066'; c.beginPath(); c.arc(70, 70, 30, 0, 7); c.fill(); c.fillStyle = '#b7e4c7'; c.fillRect(0, 200, 256, 56); }),
    blizzard: canvasTex(256, 256, (c) => { c.fillStyle = '#9aa5b1'; c.fillRect(0, 0, 256, 256); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3; for (let i = 0; i < 160; i++) { const x = hash(i) * 280, y = hash(i + 4) * 256; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 18, y + 8); c.stroke(); } c.fillStyle = '#f1f5f9'; c.fillRect(0, 180, 256, 76); }),
  };
  const winMat = new THREE.MeshBasicMaterial({ map: views.night }); S.userData.winMat = winMat; S.userData.views = views;
  const win = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), winMat); win.position.set(-5, 8, -10.95); S.add(win);
  S.add(box(6.6, 0.4, 0.4, '#f6f1e9', -5, 5.4, -10.8)); S.add(box(6.6, 0.4, 0.4, '#f6f1e9', -5, 10.6, -10.8)); S.add(box(0.3, 5.4, 0.3, '#f6f1e9', -5, 8, -10.8)); S.add(box(6.4, 0.3, 0.3, '#f6f1e9', -5, 8, -10.8));
  for (const x of [-8.6, -1.4]) S.add(box(1.4, 7, 0.3, '#e9c46a', x, 8, -10.7));
  // bed
  const bed = new THREE.Group(); bed.position.set(3, 0, -4); S.add(bed);
  bed.add(box(9, 6, 0.8, '#6b3f1d', 0, 3, -5.2, { round: 0.2 })); bed.add(box(9, 1.6, 10, '#7f4f24', 0, 0.8, 0)); bed.add(box(8.6, 1.2, 9.6, '#f8f9fa', 0, 2.2, 0, { round: 0.3 }));
  bed.add(box(9, 2.6, 0.6, '#6b3f1d', 0, 1.3, 5.1, { round: 0.2 }));
  const pillows = [box(3.4, 0.9, 1.8, '#ffffff', -2.1, 3.1, -3.8, { round: 0.4 }), box(3.4, 0.9, 1.8, '#ffffff', 2.1, 3.1, -3.8, { round: 0.4 })]; pillows.forEach(p => bed.add(p));
  const blanketMat = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c) => { const cols = ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f', '#264653', '#ef476f']; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = cols[(x + y * 2) % 6]; c.fillRect(x * 64, y * 64, 64, 64); c.strokeStyle = '#fff'; c.setLineDash([6, 6]); c.lineWidth = 3; c.strokeRect(x * 64 + 4, y * 64 + 4, 56, 56); } }) });
  const blanket = new THREE.Group(); blanket.position.set(0, 2.9, 1.3); bed.add(blanket);
  const bl = new THREE.Mesh(new RoundedBox(9.0, 0.6, 7.6), blanketMat); bl.castShadow = bl.receiveShadow = true; blanket.add(bl);
  S.userData.blanket = blanket; S.userData.bed = bed;
  // pillow dummies
  const dummies = new THREE.Group(); bed.add(dummies); S.userData.dummies = dummies;
  for (const [x, col, hair] of [[-2.1, '#ffffff', '#7a2e2e'], [2.1, '#ffffff', '#222']]) {
    const d = new THREE.Group(); d.position.set(x, 2.9, -2.5);
    const head = box(1.6, 1.4, 1.2, col, 0, 0.8, 0, { round: 0.5 }); d.add(head);
    const face = signPlane(1.2, 1.0, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#1d1a22'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.arc(w * 0.3, h * 0.38, 14, 0, 7); c.arc(w * 0.7, h * 0.38, 14, 0, 7); c.stroke(); c.beginPath(); c.arc(w / 2, h * 0.52, 50, 0.2, Math.PI - 0.2); c.stroke(); }, 200, { transparent: true });
    face.position.set(0, 0.85, 0.62); d.add(face);
    d.add(box(1.7, 0.35, 1.3, hair, 0, 1.55, -0.05, { round: 0.15 })); if (x < 0) d.add(box(1.7, 1.2, 0.3, hair, 0, 1.0, -0.6));
    d.add(box(2.6, 1.0, 4, col, 0, 0.2, 2.6, { round: 0.45 }));
    dummies.add(d);
  }
  // nightstands
  for (const x of [-3.2, 9.2]) { S.add(box(2.4, 2.8, 2.2, '#bc6c25', x, 1.4, -8.4, { round: 0.1 })); }
  S.add(cyl(0.5, 0.7, 0.4, '#e9c46a', 9.2, 3.0, -8.4)); S.add(cyl(0.12, 0.12, 1.4, '#e9c46a', 9.2, 3.8, -8.4)); S.add(cyl(0.6, 1.0, 1.0, '#fff1b8', 9.2, 4.9, -8.4, { emissive: '#ffcf6e', ei: 0.8 }));
  const lampLight = new THREE.PointLight(0xffc46b, 8, 14, 1.5); lampLight.position.set(9.2, 5.2, -7.6); S.add(lampLight); S.userData.lampLight = lampLight;
  // alarm clock on left nightstand
  const clock = new THREE.Group(); clock.position.set(-3.2, 2.8, -8.2); S.add(clock); S.userData.clock = clock;
  const cb = cyl(0.75, 0.75, 0.5, '#e63946', 0, 0.85, 0, { rough: 0.35 }); cb.rotation.x = Math.PI / 2; clock.add(cb);
  const cf = signPlane(1.25, 1.25, (c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2, h * 0.18); c.moveTo(w / 2, h / 2); c.lineTo(w * 0.75, h / 2); c.stroke(); c.font = `40px ${FONT}`; c.fillStyle = '#222'; c.textAlign = 'center'; c.fillText('7', w / 2, h * 0.92); }, 200, { transparent: true });
  cf.position.set(0, 0.85, 0.26); clock.add(cf);
  for (const sx of [-1, 1]) { const b = sphere(0.32, '#c9a227', sx * 0.45, 1.6, 0, { metal: 0.7, rough: 0.3 }); b.scale.y = 0.6; clock.add(b); }
  clock.add(box(0.15, 0.4, 0.15, '#222', -0.5, 0.25, 0)); clock.add(box(0.15, 0.4, 0.15, '#222', 0.5, 0.25, 0));
  // door frame on right wall
  S.add(box(0.4, 9, 5.6, '#f6f1e9', 13.8, 4.5, 5));
    const door = box(0.3, 8.2, 4.4, '#a0673a', 0, 4.1, 2.2); const doorPivot = new THREE.Group(); doorPivot.position.set(13.6, 0, 2.8); doorPivot.add(door); S.add(doorPivot); S.userData.door = doorPivot;
  // dresser + picture
  S.add(box(5, 4, 2.4, '#bc6c25', -10, 2, 6, { round: 0.1 }));
  const pic = signPlane(3.2, 2.4, (c, w, h) => { c.fillStyle = '#c9a227'; c.fillRect(0, 0, w, h); c.fillStyle = '#8ecae6'; c.fillRect(20, 20, w - 40, h - 40); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(w - 90, 80, 40, 0, 7); c.fill(); c.fillStyle = '#e9c46a'; c.fillRect(20, h - 120, w - 40, 100); c.fillStyle = '#2d6a4f'; c.fillRect(120, h - 260, 26, 150); c.beginPath(); c.ellipse(133, h - 270, 90, 30, 0, 0, 7); c.fill(); });
  pic.position.set(4, 9.6, -10.95); S.add(pic);
  return S;
}
// small rounded box helper w/out circular import
function RoundedBox(w, h, d) { return new THREE.BoxGeometry(w, h, d, 1, 1, 1); }

export function buildBasement() {
  const S = new THREE.Group(); S.position.set(600, 0, 0);
  const brick = canvasTex(256, 256, (c) => { c.fillStyle = '#3d3a3f'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 32) for (let x = (y / 32 % 2) * 32 - 32; x < 256; x += 64) { c.fillStyle = `hsl(10, 25%, ${24 + hash(x * 3 + y) * 10}%)`; c.fillRect(x + 3, y + 3, 58, 26); } }, { repeat: [6, 3] });
  const conc = canvasTex(128, 128, (c) => { c.fillStyle = '#6c6f75'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 200; i++) { c.fillStyle = `rgba(0,0,0,${hash(i) * 0.12})`; c.fillRect(hash(i + 1) * 128, hash(i + 2) * 128, 3, 3); } }, { repeat: [8, 8] });
  const bRoom = room(32, 24, 15, null, null, { wallMat: new THREE.MeshStandardMaterial({ map: brick, roughness: 0.95 }), floorMat: new THREE.MeshStandardMaterial({ map: conc }), base: false }); S.add(bRoom);
  bRoom.remove(bRoom.children[1]);
  const bw = bRoom.userData.wallMat;
  for (const [w, h, x, y] of [[21, 15, -5.5, 7.5], [5, 15, 13.5, 7.5], [6, 6, 8, 12]]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bw); pl.position.set(x, y, -12); pl.receiveShadow = true; S.add(pl); }
  // boiler
  const boiler = new THREE.Group(); boiler.position.set(-6, 0, -6); S.add(boiler);
  boiler.add(cyl(3.2, 3.2, 9, '#7d5a3c', 0, 4.5, 0, { metal: 0.6, rough: 0.5 }));
  for (const y of [1.5, 4.5, 7.5]) boiler.add(cyl(3.3, 3.3, 0.3, '#5a3e2b', 0, y, 0, { metal: 0.7 }));
  boiler.add(cyl(0.6, 0.6, 7, '#8d99ae', 2.4, 11, -1, { metal: 0.7, rough: 0.4 }));
  const pipe = cyl(0.5, 0.5, 14, '#8d99ae', 6, 13, -1, { metal: 0.7, rough: 0.4 }); pipe.rotation.z = Math.PI / 2; boiler.add(pipe);
  const gauge = signPlane(1.2, 1.2, (c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 4, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 10; c.stroke(); c.strokeStyle = '#e63946'; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w * 0.8, h * 0.3); c.stroke(); }, 200, { transparent: true });
  gauge.position.set(0, 6, 3.22); boiler.add(gauge);
  const glow = box(1.6, 0.8, 0.1, '#ff7b00', 0, 2.6, 3.2, { emissive: '#ff5500', ei: 2 }); boiler.add(glow);
  const bl = new THREE.PointLight(0xff7a2a, 10, 12, 1.5); bl.position.set(0, 2.6, 4.2); boiler.add(bl);
  // button panel on back wall behind boiler (right side of it)
  const panel = new THREE.Group(); panel.position.set(-0.5, 0, -11.85); S.add(panel); S.userData.panel = panel;
  panel.add(box(2.4, 3.2, 0.3, '#ced4da', 0, 6, 0, { metal: 0.4, rough: 0.4 }));
  const btn = cyl(0.65, 0.7, 0.4, '#e63946', 0, 6, 0.3, { emissive: '#ff1a1a', ei: 0.4, rough: 0.3 }); btn.rotation.x = Math.PI / 2; panel.add(btn); S.userData.btn = btn;
  const so = textSign(3.4, 1.2, [{ t: 'STAFF ONLY', c: '#fff' }], { bg: '#d62828', size: 0.75 }); so.position.set(0, 8.4, 0.2); panel.add(so);
  // elevator on back wall right
  const elev = new THREE.Group(); elev.position.set(8, 0, -11.8); S.add(elev); S.userData.elev = elev;
  elev.add(box(0.7, 10.4, 0.6, '#adb5bd', -3.35, 5.2, 0, { metal: 0.6, rough: 0.35 })); elev.add(box(0.7, 10.4, 0.6, '#adb5bd', 3.35, 5.2, 0, { metal: 0.6, rough: 0.35 })); elev.add(box(7.4, 1.4, 0.6, '#adb5bd', 0, 9.7, 0, { metal: 0.6, rough: 0.35 }));
  // car interior (behind doors)
  const car = new THREE.Group(); car.position.set(0, 0, -3.2); elev.add(car);
  car.add(box(6, 0.2, 6, '#c9a227', 0, 0.1, 0, { metal: 0.3 })); car.add(box(6, 9, 0.2, '#e9d8a6', 0, 4.5, -3)); car.add(box(0.2, 9, 6, '#e9d8a6', -3, 4.5, 0)); car.add(box(0.2, 9, 6, '#e9d8a6', 3, 4.5, 0)); car.add(box(6, 0.2, 6, '#e9d8a6', 0, 9, 0));
  car.add(box(4, 0.15, 0.1, '#fff8dc', 0, 8.85, 0, { emissive: '#fff3c4', ei: 2 }));
  const carLight = new THREE.PointLight(0xfff0c8, 14, 10, 1.5); carLight.position.set(0, 7.5, 0); car.add(carLight);
  const dl = box(3, 9, 0.25, '#ced4da', -1.5, 4.5, 0.45, { metal: 0.5, rough: 0.55 }); const dr = box(3, 9, 0.25, '#ced4da', 1.5, 4.5, 0.45, { metal: 0.5, rough: 0.55 }); dl.add(box(0.06, 9, 0.05, '#8d99ae', 1.47, 0, 0.14)); 
  elev.add(dl, dr); S.userData.doorL = dl; S.userData.doorR = dr;
  const arrow = textSign(2, 0.8, [{ t: '▼ B∞', c: '#ff4d4d' }], { bg: '#111', size: 0.75, glow: 0.8 }); arrow.position.set(0, 10, 0.35); elev.add(arrow);
  // keypad
  const kp = new THREE.Group(); kp.position.set(4.6, 5.2, 0.35); elev.add(kp); S.userData.keypad = kp;
  kp.add(box(1.6, 2.4, 0.3, '#495057', 0, 0, 0, { metal: 0.5 }));
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.5), new THREE.MeshBasicMaterial({ color: '#0f0' })); disp.position.set(0, 0.8, 0.16); kp.add(disp); S.userData.kpDisp = disp;
  const keys = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const k = box(0.32, 0.3, 0.1, '#dee2e6', -0.42 + c * 0.42, 0.25 - r * 0.38, 0.18); kp.add(k); keys.push(k); }
  S.userData.keys = keys;
  const kcover = box(1.7, 2.5, 0.12, '#6c757d', 0, 0, 0.25, { metal: 0.6 }); const kcp = new THREE.Group(); kcp.position.set(-0.85, 0, 0); kcover.position.x = 0.85; kcp.add(kcover); kp.add(kcp); S.userData.kcover = kcp;
  // hanging bulb
  S.add(cyl(0.03, 0.03, 4, '#222', 2, 13, 2)); const bulb = sphere(0.4, '#fff2c4', 2, 11, 2, { emissive: '#ffe08a', ei: 2 }); S.add(bulb);
  const bLight = new THREE.PointLight(0xffd98a, 16, 22, 1.4); bLight.position.set(2, 10.6, 2); S.add(bLight); S.userData.bulbLight = bLight;
  // clutter
  for (let k = 0; k < 6; k++) S.add(box(2 + hash(k) * 1.5, 1.6 + hash(k + 1), 2, '#a98467', 12 + hash(k + 3) * 2, 0.9 + (k > 2 ? 1.8 : 0), 4 - (k % 3) * 2.4, { round: 0.05 }));
  // sparks for keypad
  const sparks = new THREE.Group(); kp.add(sparks); S.userData.sparks = sparks;
  for (let k = 0; k < 18; k++) { const s = box(0.08, 0.08, 0.3, '#ffd60a', 0, 0, 0.4, { emissive: '#ffb703', ei: 4, cast: false }); sparks.add(s); }
  return S;
}

function palm(h = 10, lean = 0.3) {
  const g = new THREE.Group(); let y = 0, x = 0;
  for (let i = 0; i < 8; i++) { const seg = cyl(0.55 - i * 0.03, 0.6 - i * 0.03, h / 8 + 0.1, i % 2 ? '#a47148' : '#8d5a3b', x, y + h / 16, 0); seg.rotation.z = -lean * i / 8; g.add(seg); y += h / 8; x += Math.sin(lean * i / 8) * h / 8; }
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; const leaf = box(0.9, 0.12, 5, k % 2 ? '#2b9348' : '#55a630', x + Math.cos(a) * 2, y - 0.4, Math.sin(a) * 2); leaf.rotation.y = -a + Math.PI / 2; leaf.rotation.x = 0.45; leaf.lookAt(x + Math.cos(a) * 6, y - 2.2, Math.sin(a) * 6); g.add(leaf); }
  for (let k = 0; k < 3; k++) g.add(sphere(0.4, '#6f4518', x + Math.cos(k * 2) * 0.5, y - 0.6, Math.sin(k * 2) * 0.5));
  return g;
}

export function flamingoFloat() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.75, 12, 28), mat('#ff6fa3', { rough: 0.3 })); ring.rotation.x = Math.PI / 2; ring.castShadow = true; g.add(ring);
  const neck = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.32, 10, 20, Math.PI * 1.1), mat('#ff6fa3', { rough: 0.3 })); neck.position.set(0, 1.6, 2.1); neck.rotation.y = Math.PI / 2; g.add(neck);
  g.add(sphere(0.55, '#ff6fa3', 0, 2.85, 2.6, { rough: 0.3 })); g.add(box(0.3, 0.3, 0.8, '#222', 0, 2.75, 3.25)); g.add(box(0.3, 0.3, 0.4, '#fff', 0, 2.95, 3.0));
  return g;
}
export function ringFloat(col) { const g = new THREE.Group(); const r = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.72, 12, 28), mat(col, { rough: 0.3 })); r.rotation.x = Math.PI / 2; r.castShadow = true; g.add(r); for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.74, 12, 4, 0.35), mat('#ffffff', { rough: 0.3 })); s.rotation.x = Math.PI / 2; s.rotation.z = k * Math.PI / 2; g.add(s); } return g; }

export function buildResort() {
  const S = new THREE.Group(); S.position.set(1000, 0, 0);
  const sandTex = canvasTex(128, 128, (c) => { c.fillStyle = '#f2d49b'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(160,110,40,${hash(i) * 0.25})`; c.fillRect(hash(i + 1) * 128, hash(i + 2) * 128, 2, 2); } }, { repeat: [30, 30] });
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshStandardMaterial({ map: sandTex })); sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true; S.add(sand);
  // pool
  const waterTex = canvasTex(256, 256, (c) => { c.fillStyle = '#1fb5d6'; c.fillRect(0, 0, 256, 256); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 4; for (let i = 0; i < 40; i++) { const x = hash(i) * 256, y = hash(i + 9) * 256; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 20, y - 10, x + 40, y + 10, x + 60, y); c.stroke(); } }, { repeat: [6, 6] });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 44, 40, 30), new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.6, -10); water.receiveShadow = true; S.add(water); S.userData.water = water; S.userData.waterTex = waterTex;
  S.add(box(62, 0.5, 1.2, '#ffffff', 0, 0.35, 12.6)); S.add(box(62, 0.5, 1.2, '#ffffff', 0, 0.35, -32.6)); S.add(box(1.2, 0.5, 46, '#ffffff', -30.6, 0.35, -10)); S.add(box(1.2, 0.5, 46, '#ffffff', 30.6, 0.35, -10));
  const wsign = textSign(10, 2.2, [{ t: 'WAVE POOL', c: '#fff' }], { bg: '#ff6fa3', size: 0.75 }); wsign.position.set(0, 9, -36); S.add(wsign); S.add(box(0.4, 9, 0.4, '#8d5a3b', -4, 4.5, -36.3)); S.add(box(0.4, 9, 0.4, '#8d5a3b', 4, 4.5, -36.3));
  // palms
  const pp = [[-36, 6], [-38, -14], [-35, -30], [36, 6], [37, -16], [34, -32], [-20, 22], [22, 22], [-46, 18], [46, 20], [0, -46], [-18, -44], [18, -44]];
  pp.forEach(([x, z], k) => { const p = palm(9 + hash(k) * 5, 0.25 + hash(k + 1) * 0.3); p.position.set(x, 0, z); p.rotation.y = hash(k + 5) * 6; S.add(p); });
  // tiki bar
  const tiki = new THREE.Group(); tiki.position.set(24, 0, 18); S.add(tiki); S.userData.tiki = tiki;
  tiki.add(box(10, 3.6, 3, '#8d5a3b', 0, 1.8, 0)); tiki.add(box(10.6, 0.4, 3.6, '#bc6c25', 0, 3.8, 0));
  for (const x of [-4.6, 4.6]) tiki.add(cyl(0.3, 0.3, 8, '#6f4518', x, 4, -2));
  const thatch = new THREE.Mesh(new THREE.ConeGeometry(8, 3.4, 4), mat('#d4a373')); thatch.position.set(0, 9.4, -1); thatch.rotation.y = Math.PI / 4; thatch.scale.z = 0.6; thatch.castShadow = true; tiki.add(thatch);
  const ts = textSign(6, 1.4, [{ t: 'TIKI BAR', c: '#fff' }], { bg: '#e76f51', size: 0.75 }); ts.position.set(0, 7.2, 0.3); tiki.add(ts);
  for (let k = 0; k < 5; k++) { const d = Props.drink(); d.position.set(-3.6 + k * 1.8, 4.35, 0.6); tiki.add(d); }
  // chef station
  const chef = new THREE.Group(); chef.position.set(-24, 0, 18); S.add(chef); S.userData.chefStation = chef;
  chef.add(box(7, 3.6, 3.4, '#ffffff', 0, 1.8, 0)); chef.add(box(7.4, 0.3, 3.8, '#adb5bd', 0, 3.75, 0, { metal: 0.5 }));
  const ham = Props.ham(); ham.position.set(0, 4.6, 0.2); ham.scale.setScalar(1.3); chef.add(ham); S.userData.ham = ham;
  chef.add(cyl(0.12, 0.12, 4, '#c9a227', 0, 5.8, -0.4, { metal: 0.7 })); { const l = new THREE.PointLight(0xffa64d, 10, 8, 1.5); l.position.set(0, 6, 0.5); chef.add(l); }
  const cs = textSign(5, 1.2, [{ t: 'HAM ⭑ ALL DAY', c: '#d62828' }], { bg: '#fffbe6', size: 0.7 }); cs.position.set(0, 2.2, 1.72); chef.add(cs);
  // umbrellas + loungers
  const ucols = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff6fa3'];
  for (let k = 0; k < 10; k++) { const x = -40 + k * 9, z = 20 + (k % 2) * 6; if (Math.abs(x - 24) < 7 || Math.abs(x + 24) < 6) continue; const u = new THREE.Group(); u.position.set(x, 0, z); u.add(cyl(0.12, 0.12, 6, '#fff', 0, 3, 0)); const top = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.4, 8), mat(ucols[k % 6])); top.position.y = 6.3; top.castShadow = true; u.add(top); u.add(box(2, 0.4, 5, '#ffffff', 2.4, 0.9, 0)); S.add(u); }
  // fake sky cave wall ring
  const wallTex = canvasTex(1024, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5ec8ff'); g.addColorStop(1, '#bde8ff'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.95)'; for (let i = 0; i < 14; i++) { const x = hash(i) * w, y = 40 + hash(i + 1) * 100; for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(x + j * 22, y - (j % 2) * 12, 24, 0, 7); c.fill(); } } c.strokeStyle = 'rgba(60,60,80,0.25)'; c.lineWidth = 2; for (let x = 0; x < w; x += 128) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.fillStyle = '#4f772d'; for (let x = 0; x < w; x += 8) c.fillRect(x, h - 30 - hash(x) * 25, 9, 60); });
  wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(3, 1);
  const cave = new THREE.Mesh(new THREE.CylinderGeometry(110, 110, 60, 48, 1, true), new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.BackSide })); cave.position.y = 28; S.add(cave);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(110, 48), new THREE.MeshBasicMaterial({ color: '#5ec8ff', side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 58; S.add(ceil);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(7, 32), new THREE.MeshBasicMaterial({ color: '#fff6c2' })); sun.position.set(40, 48, -90); sun.lookAt(0, 0, 0); S.add(sun);
  // elevator car on the near edge (z=+40), opening toward -z
  const ev = new THREE.Group(); ev.position.set(0, 0, 40); S.add(ev); S.userData.elevator = ev;
  ev.add(box(6, 0.3, 6, '#c9a227', 0, 0.15, 0, { metal: 0.3 })); ev.add(box(6, 9, 0.3, '#e9d8a6', 0, 4.5, 3)); ev.add(box(0.3, 9, 6, '#e9d8a6', -3, 4.5, 0)); ev.add(box(0.3, 9, 6, '#e9d8a6', 3, 4.5, 0)); ev.add(box(6.4, 0.3, 6.4, '#e9d8a6', 0, 9, 0));
  ev.add(box(16, 12, 1, '#adb5bd', -11, 6, -3.3, { metal: 0.5 })); ev.add(box(16, 12, 1, '#adb5bd', 11, 6, -3.3, { metal: 0.5 })); ev.add(box(6, 3, 1, '#adb5bd', 0, 10.5, -3.3, { metal: 0.5 }));
  const edl = box(3, 9, 0.25, '#ced4da', -1.5, 4.5, -2.9, { metal: 0.8, rough: 0.25 }), edr = box(3, 9, 0.25, '#ced4da', 1.5, 4.5, -2.9, { metal: 0.8, rough: 0.25 }); ev.add(edl, edr);
  S.userData.edl = edl; S.userData.edr = edr;
  const evl = new THREE.PointLight(0xfff0c8, 8, 8, 1.5); evl.position.set(0, 7.5, 1); ev.add(evl);
  // karaoke stage
  const stage = new THREE.Group(); stage.position.set(-20, 0, -40); S.add(stage);
  stage.add(box(12, 1, 6, '#6a4c93', 0, 0.5, 0)); stage.add(cyl(0.08, 0.08, 4, '#333', 0, 3, 1)); stage.add(sphere(0.3, '#222', 0, 5, 1));
  const kss = textSign(7, 1.5, [{ t: 'KARAOKE', c: '#ffd23f' }], { bg: '#240046', size: 0.75, glow: 0.3 }); kss.position.set(0, 7, -2.8); stage.add(kss);
  return S;
}

export function buildLiving() {
  const S = new THREE.Group(); S.position.set(700, 0, 0);
  const wp = canvasTex(256, 256, (c) => { c.fillStyle = '#e9c46a'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(180,80,60,0.35)'; for (let y = 20; y < 256; y += 60) for (let x = 20; x < 256; x += 60) { c.font = '30px sans-serif'; c.fillText('✿', x + (y / 60 % 2) * 30, y); } }, { repeat: [5, 3] });
  const wood = canvasTex(256, 256, (c) => { for (let y = 0; y < 256; y += 32) { c.fillStyle = y / 32 % 2 ? '#7f4f24' : '#6f4518'; c.fillRect(0, y, 256, 32); } }, { repeat: [5, 5] });
  S.add(room(28, 22, 14, null, null, { wallMat: new THREE.MeshStandardMaterial({ map: wp }), floorMat: new THREE.MeshStandardMaterial({ map: wood }) }));
  const rug = cyl(6, 6, 0.08, '#9d4edd', 0, 0.05, 1, { cast: false, seg: 32 }); S.add(rug); S.add(cyl(4.5, 4.5, 0.09, '#c77dff', 0, 0.06, 1, { cast: false, seg: 32 }));
  // fireplace
  const fp = new THREE.Group(); fp.position.set(-6, 0, -10.6); S.add(fp);
  fp.add(box(8, 7, 1.6, '#9c6644', 0, 3.5, 0)); fp.add(box(9, 0.6, 2.2, '#6f4518', 0, 7.2, 0.2)); fp.add(box(4.4, 3.8, 0.5, '#1a1110', 0, 2.1, 0.6, { cast: false }));
  const fire = makeFire(18, 0.8); fire.position.set(0, 0.4, 1.0); fp.add(fire); S.userData.fire = fire;
  fp.add(Props.clipboard()); fp.children[fp.children.length - 1].position.set(-2.5, 8.2, 0.5);
  // frames
  for (let k = 0; k < 3; k++) { const f = signPlane(2, 2.4, (c, w, h) => { c.fillStyle = '#c9a227'; c.fillRect(0, 0, w, h); c.fillStyle = ['#8ecae6', '#ffc8dd', '#caffbf'][k]; c.fillRect(24, 24, w - 48, h - 48); c.fillStyle = '#d9a066'; c.fillRect(w / 2 - 50, h / 2 - 60, 100, 100); c.fillStyle = '#1d1a22'; c.fillRect(w / 2 - 30, h / 2 - 30, 14, 14); c.fillRect(w / 2 + 16, h / 2 - 30, 14, 14); }); f.position.set(4 + k * 3, 8.5, -10.95); S.add(f); }
  // rocking chair
  const rc = new THREE.Group(); rc.position.set(2, 0, -2); rc.rotation.y = -0.35; S.add(rc); S.userData.rocker = rc;
  const rocker = (x) => { const r = new THREE.Mesh(new THREE.TorusGeometry(4, 0.18, 6, 24, 0.9), mat('#6f4518')); r.rotation.set(0, Math.PI / 2, Math.PI + 1.12); r.position.set(x, 4.2, -0.2); return r; };
  rc.add(rocker(-1.6), rocker(1.6));
  rc.add(box(3.6, 0.4, 3.2, '#8d5a3b', 0, 2.4, 0)); rc.add(box(3.6, 6, 0.4, '#8d5a3b', 0, 5.2, -1.6)); rc.add(box(3.4, 0.6, 3, '#e5383b', 0, 2.8, 0.1, { round: 0.2 }));
  for (const x of [-1.6, 1.6]) for (const z of [-1.4, 1.4]) rc.add(box(0.3, 2.2, 0.3, '#6f4518', x, 1.3, z));
  for (const x of [-1.8, 1.8]) rc.add(box(0.4, 0.3, 3, '#6f4518', x, 4.1, 0));
  // lamp + yarn
  S.add(cyl(0.2, 0.2, 7, '#c9a227', 9, 3.5, -6, { metal: 0.6 })); S.add(cyl(1, 1.6, 1.6, '#fff1b8', 9, 7.6, -6, { emissive: '#ffcf6e', ei: 0.8 }));
  const ll = new THREE.PointLight(0xffc46b, 14, 18, 1.4); ll.position.set(9, 7, -5); S.add(ll);
  S.add(cyl(1, 0.8, 1, '#bc6c25', 5, 0.5, 1)); S.add(sphere(0.5, '#ff4d6d', 4.7, 1.2, 0.9)); S.add(sphere(0.45, '#4cc9f0', 5.3, 1.15, 1.2));
  // window
  const win = signPlane(5, 4.5, (c, w, h) => { c.fillStyle = '#6c8ebf'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(0, h * 0.75, w, h * 0.25); c.strokeStyle = '#f6f1e9'; c.lineWidth = 24; c.strokeRect(0, 0, w, h); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); });
  win.rotation.y = -Math.PI / 2; win.position.set(13.95, 7, -2); S.add(win);
  return S;
}
