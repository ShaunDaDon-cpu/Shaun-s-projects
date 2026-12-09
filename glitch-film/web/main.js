import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { THREE, seg, lerp, lerpV, easeIO, easeOut, easeIn, backOut, rng, noise1, rbox, mat, at, canvasTex, redraw, plane } from './core.js';
import { OFF, buildSets, CAST, npcCfg, mk, blockify, halo, glowTex, drawClock, drawNote, drawYard, glitchCloud, blockLayer, textTex, M, cone } from './sets.js';

const W = 1080, H = 1920, FPS = 60;
const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const comp = document.createElement('canvas'); comp.width = W; comp.height = H; document.body.appendChild(comp);
const cg = comp.getContext('2d');
const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; const tg = tmp.getContext('2d');
const small = document.createElement('canvas'); const sg = small.getContext('2d');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 3000);
const hemi = new THREE.HemisphereLight('#ffffff', '#b9a68e', 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);
const fill = new THREE.DirectionalLight('#cfe3ff', 0.6); scene.add(fill); scene.add(fill.target);

let sets, TL;
const ENV = { street: { fog: ['#26386f', 140, 760], env: 0.3 }, room: { bg: '#05060c', env: 0.12 }, block: { fog: ['#cfe8ff', 170, 360], env: 0.55 }, note: { bg: '#000000', env: 0.3 } };
const L_NIGHT = { dir: [0.45, 1, -0.7], color: '#b8c8ff', int: 1.7, hemi: 1.0, sky: '#7088d8', ground: '#2a3a3a', fill: 0.35, s: 60 };
const L_DAY = { dir: [-0.5, 1, 0.55], color: '#fff1d6', int: 3.0, hemi: 1.45, sky: '#ffffff', ground: '#9ac07a', fill: 0.55, s: 60 };
const L_ROOM = { dir: [0.2, 1, -1.2], color: '#a8c4ff', int: 0.55, hemi: 0.6, sky: '#8090d0', ground: '#4a3a2a', fill: 0.2, s: 18 };
const L_BLOCK = { dir: [-0.35, 1, -0.75], color: '#fff4d6', int: 3.2, hemi: 1.45, sky: '#cfe8ff', ground: '#7fb85a', fill: 0.5, s: 50 };

// ---------- shot helpers ----------
let cur = null;
const S = [];
function lineOf(i) { return TL.lines[i - 1]; }
// time (shot-local) of the k-th cat meow on line 4: the user's recorded meows sit in their own gaps; TTS falls back to the word 'meows'
function catT(c, k) { const L4 = lineOf(4); return L4.cats ? L4.cats[k] - (gw(4, 0) - c.w(4, 0)) : c.w(4, k ? 5 : 2); }
function gw(line, idx) { return lineOf(line).words[idx][1]; }
function shot(o) { S.push(o); return o; }
function camSet(off, p, l, fov = 42, roll = 0) {
  camera.position.set(p[0] + off[0], p[1] + off[1], p[2] + off[2]);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(l[0] + off[0], l[1] + off[1], l[2] + off[2]);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
function lightSet(off, o) {
  const t = o.t || [0, 0, 0], d = o.dir || [0.5, 1, 0.6], s = o.s || 20;
  sun.target.position.set(t[0] + off[0], t[1] + off[1], t[2] + off[2]);
  sun.position.set(t[0] + off[0] + d[0] * 150, t[1] + off[1] + d[1] * 150, t[2] + off[2] + d[2] * 150);
  const sc = sun.shadow.camera; sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.near = 1; sc.far = 500; sc.updateProjectionMatrix();
  sun.color.set(o.color || '#fff3df'); sun.intensity = o.int ?? 2.6;
  hemi.intensity = o.hemi ?? 1.3; hemi.color.set(o.sky || '#ffffff'); hemi.groundColor.set(o.ground || '#b9a68e');
  fill.target.position.copy(sun.target.position); fill.position.set(sun.target.position.x - d[0] * 40, sun.target.position.y + 10, sun.target.position.z - d[2] * 40 + 30); fill.intensity = o.fill ?? 0.6;
}
const shake = (t, amp, f = 30) => [noise1(t * f, 1) * amp, noise1(t * f, 7) * amp, noise1(t * f, 3) * amp];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const at3 = (l, k) => l; // marker
// piecewise camera keyed by local times: keys = [[t, pos, look, fov], ...]; cut=true -> hard cuts, else eased blend
function camPath(c, t, keys, cut = false, roll = 0) {
  let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  if (cut || a === b) { const drift = cut ? Math.min(1, (t - a[0]) / Math.max(0.01, (b === a ? c.d : b[0]) - a[0])) : 0; const p2 = a[4] || a[1], l2 = a[5] || a[2]; c.cam(lerpV(a[1], p2, easeIO(drift)), lerpV(a[2], l2, easeIO(drift)), a[3] || 42, roll); return i; }
  const k = easeIO(seg(t, a[0], b[0])); c.cam(lerpV(a[1], b[1], k), lerpV(a[2], b[2], k), lerp(a[3] || 42, b[3] || 42, k), roll); return i;
}

let OV;
function resetOV() { OV = { flash: 0, flashCol: '255,255,255', black: 0, tint: null, tintA: 0, glows: [], glitch: 0, pixel: 0, day: 0, mask: null, cloud: null, houseX: null, parkK: null, schoolK: null, mailK: null, stopK: null, catK: null, cones: null, rift: null, riftOpen: 1, winOpen: 0, lampK: 1, clock: null, bubble: null, letter: 0, title: null }; }

const SIT = { lLeg: [-1.57, 0, 0], rLeg: [-1.57, 0, 0] };
const breathe = (t, a = 0.03) => [Math.sin(t * 2.2) * a, 0, 0];
function pushGlow(p, r, a, c = '255,140,255') { OV.glows.push({ p, r, a, c }); }
const blob = (cx, cz, r, edge = 2.2) => (x, z) => { const d = Math.hypot(x - cx, z - cz); const a = Math.atan2(z - cz, x - cx); const rr = r + 1.2 * Math.sin(a * 5 + 1) + 0.8 * Math.sin(a * 9); return Math.max(0, Math.min(1, (rr - d) / edge)); };
const westOf = (X, edge = 5) => (x, z) => { const xx = X + 4 * Math.sin(z * 0.13) + 2.5 * Math.sin(z * 0.41 + 2); return Math.max(0, Math.min(1, (xx - x) / edge)); };
// neon cubes along a boundary
const edgeCloudLine = (X, z0, z1, hmax = 18) => (i, p, t) => { const z = lerp(z0, z1, p[0]); const xx = X + 4 * Math.sin(z * 0.13) + 2.5 * Math.sin(z * 0.41 + 2); const y = (p[1] * hmax + t * (2 + p[2] * 6)) % hmax; const on = Math.sin(t * (8 + p[3] * 14) + i) > -0.2; return on ? [xx + (p[2] - 0.5) * 3, y, z, (0.25 + p[4] * 0.9) * (1 - y / hmax * 0.6)] : null; };
const edgeCloudCircle = (cx, cz, r, hmax = 9) => (i, p, t) => { const a = p[0] * Math.PI * 2 + t * 0.3 * (p[2] - 0.5); const rr = r + 1.2 * Math.sin(a * 5 + 1) + 0.8 * Math.sin(a * 9); const y = (p[1] * hmax + t * (1.5 + p[2] * 4)) % hmax; const on = Math.sin(t * (8 + p[3] * 14) + i) > -0.3; return on ? [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr, (0.2 + p[4] * 0.6) * (1 - y / hmax * 0.7)] : null; };

function paperPlane() {
  const geo = new THREE.BufferGeometry();
  const v = [0, 0, 1.2, -0.7, 0.05, -0.6, 0, 0, -0.5, 0, 0, 1.2, 0, 0, -0.5, 0.7, 0.05, -0.6, 0, 0, 1.2, 0, -0.25, -0.5, 0, 0, -0.5];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.7, emissive: '#000000' }));
  m.castShadow = true; return m;
}
function bubbleSprite() { const tx = canvasTex(256, 160, () => {}); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, toneMapped: false })); s.scale.set(3.6, 2.25, 1); s.renderOrder = 50; s.userData.tx = tx; return s; }
function drawBubble(s, txt) { redraw(s.userData.tx, (g, w, h) => { g.imageSmoothingEnabled = false; const P = 8; g.fillStyle = '#000'; g.fillRect(P, P, w - 2 * P, h - 5 * P); g.fillRect(w * 0.3, h - 5 * P, 3 * P, 3 * P); g.fillStyle = '#fff'; g.fillRect(2 * P, 2 * P, w - 4 * P, h - 7 * P); g.fillRect(w * 0.3 + P, h - 5 * P - P, P, 2 * P); g.fillStyle = '#111'; g.font = '44px Silkscreen'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h * 0.38); }); }

// ======================================================================
function defineShots() {
  const ST = 'street';
  const T = (l, i) => gw(l, i);
  const tMail = T(3, 7), tStop = T(3, 11), tCat = T(3, 15);

  // ---- 1: aerial: everyone hurries inside, clock flips to 3:33
  shot({
    line: 1, set: ST, light: { ...L_NIGHT, t: [-10, 0, -10], s: 80 },
    build(g) {
      const ppl = [[-40, 7.5, -44, -18], [-14, -7.5, -22, -18], [10, 7.5, 22, 18], [-60, 7.5, -66, 18], [30, -7.5, 22, -18], [-8, 7.5, 0, 18]].map(([x0, z0, x1, z1], i) => { const c = mk(npcCfg(i + 1)); g.add(c.root); return { c, x0, z0, x1, z1, d: 0.2 * i }; });
      return { ppl };
    },
    update(t, s, c) {
      OV.clock = t > c.w(1, 7) - 0.05 ? '3:33' : '3:32';
      s.ppl.forEach(({ c: p, x0, z0, x1, z1, d }) => {
        const k = seg(t, d, d + 2.6); const ph = k < 0.5 ? k / 0.5 : 1; const x = ph < 1 ? lerp(x0, x1, ph) : x1; const z = ph < 1 ? z0 : lerp(z0, z1, (k - 0.5) / 0.5);
        p.root.visible = k < 1; const ry = ph < 1 ? (x1 > x0 ? Math.PI / 2 : -Math.PI / 2) : (z1 < z0 ? Math.PI : 0);
        p.place(x, 0.3, z, ry); p.run(t * 11 + d * 5); p.face('scared');
      });
      const k = easeOut(seg(t, 0, c.d));
      c.cam(lerpV([60, 70, 70], [8, 24, 34], k), lerpV([-10, 0, -10], [-6, 26, -66], k), lerp(55, 40, k));
      const fl = seg(t, c.w(1, 7) - 0.05, c.w(1, 7) + 0.1) * (1 - seg(t, c.w(1, 7) + 0.1, c.w(1, 7) + 0.5)); OV.flash = 0.35 * fl; OV.flashCol = '255,60,60';
      if (t > c.w(1, 7)) pushGlow([-6, 28, -64.8], 260, 0.6, '255,60,60');
    },
    events: (w) => [[0, 'mus_A'], [0, 'crickets', { dur: 3.3 }], [0.1, 'whoosh_big'], [0.4, 'run_steps', { dur: 2 }], [0.9, 'door_slam'], [1.6, 'door_slam'], [2.2, 'door_slam'], [w(1, 7), 'clock_flip'], [w(1, 7), 'hit_low']],
  });

  // ---- 2: the glitch comes (neon curtain at the end of the street)
  shot({
    line: 2, set: ST, light: { ...L_NIGHT, t: [-40, 0, 0], s: 70 },
    build(g) { return {}; },
    update(t, s, c) {
      OV.clock = '3:33';
      const k = easeIO(seg(t, 0, c.d));
      const X = lerp(-140, -118, seg(t, 0.3, c.d));
      OV.cloud = edgeCloudLine(X, -45, 45, 26); OV.mask = westOf(X, 6);
      OV.glitch = 0.15 + 0.5 * seg(t, c.w(2, 4) - 0.1, c.w(2, 4) + 0.3) * (Math.sin(t * 23) > 0 ? 1 : 0.4);
      OV.lampK = Math.sin(t * 31) > 0.2 ? 1 : 0.35;
      c.cam(lerpV([-20, 4.5, 2.5], [-38, 4.8, 2.2], k), [-120, 8, 0], 48);
      pushGlow([-118, 8, 0], 700, 0.45 + 0.2 * Math.sin(t * 13), '255,60,255');
    },
    events: (w) => [[0, 'glitch_hum', { dur: 2.1 }], [w(2, 4), 'glitch_zap'], [0.2, 'lamp_buzz', { dur: 1.8 }]],
  });

  // ---- 3a: it turns things into blocks (ground ripples into blocks along the road)
  shot({
    line: 3, endWord: 5, set: ST, light: { ...L_NIGHT, t: [-60, 0, 0], s: 50 },
    build() { return {}; },
    update(t, s, c) {
      OV.clock = '3:33';
      const X = lerp(-90, -60, easeOut(seg(t, 0, c.d)));
      OV.mask = westOf(X, 5); OV.cloud = edgeCloudLine(X, -30, 30, 14);
      c.cam(lerpV([-48, 2.2, 7], [-54, 2.6, 6], seg(t, 0, c.d)), [X - 10, 0.5, -1], 52);
      OV.glitch = 0.1;
    },
    events: (w) => [[0.05, 'block_ripple', { dur: 1.6 }]],
  });
  // ---- 3b: first the mailbox
  shot({
    line: 3, startWord: 5, endWord: 8, set: ST, light: { ...L_NIGHT, t: [-18, 0, -10], s: 20 },
    build() { return {}; },
    update(t, s, c) {
      const t0 = c.w(3, 7); OV.mailK = seg(t, t0 - 0.05, t0 + 0.55);
      c.cam(lerpV([-14.5, 3.6, -3.2], [-15.2, 3.7, -4.6], seg(t, 0, c.d)), [-17.5, 3.1, -10], 40);
      OV.glitch = 0.6 * seg(t, t0 - 0.1, t0) * (1 - seg(t, t0 + 0.1, t0 + 0.35));
    },
    events: (w) => [[w(3, 7), 'block_pop']],
  });
  // ---- 3c: then the stop sign
  shot({
    line: 3, startWord: 8, endWord: 12, set: ST, light: { ...L_NIGHT, t: [34, 0, -10], s: 20 },
    build() { return {}; },
    update(t, s, c) {
      const t0 = c.w(3, 11); OV.stopK = seg(t, t0 - 0.05, t0 + 0.55); OV.mailK = 1;
      c.cam(lerpV([30, 5.2, -1], [30.5, 6.2, -2], seg(t, 0, c.d)), [33.6, 6.6, -10], 44, 0.04);
      OV.glitch = 0.6 * seg(t, t0 - 0.1, t0) * (1 - seg(t, t0 + 0.1, t0 + 0.35));
    },
    events: (w) => [[w(3, 11), 'block_pop']],
  });
  // ---- 3d: then Mrs. Lee's cat
  shot({
    line: 3, startWord: 12, set: ST, light: { ...L_NIGHT, t: [-22, 0, -16], s: 14 },
    build() { return {}; },
    update(t, s, c) {
      const t0 = c.w(3, 15); OV.catK = seg(t, t0 - 0.05, t0 + 0.5); OV.mailK = 1; OV.stopK = 1;
      const ct = sets.catSmooth; ct.userData.tail.rotation.x = -0.4 + 0.3 * Math.sin(t * 5); ct.userData.head.rotation.y = 0.2 * Math.sin(t * 2);
      c.cam(lerpV([-20.2, 2.0, -12.0], [-20.6, 2.0, -12.9], seg(t, 0, c.d)), [-22, 1.2, -16.4], 40);
      OV.glitch = 0.6 * seg(t, t0 - 0.1, t0) * (1 - seg(t, t0 + 0.1, t0 + 0.35));
    },
    events: (w) => [[0.1, 'meow'], [w(3, 15), 'block_pop']],
  });

  // ---- 4: she still meows... in squares
  shot({
    line: 4, set: ST, light: { ...L_NIGHT, t: [-24, 0, -16], s: 14 },
    build(g) { const lee = mk(CAST.lee); lee.place(-26, 0.1, -15.4, 0.15); g.add(lee.root); const b = bubbleSprite(); g.add(b); return { lee, b }; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1;
      s.lee.pose({ ...SIT, lArm: [-0.8, 0, 0.1], rArm: [-1.1, 0.3, -0.4], head: [0.1, 0.45, 0] });
      s.lee.face(t > c.w(4, 3) ? 'deadpan' : 'neutral');
      const m1 = catT(c, 0), m2 = catT(c, 1); const on = (t > m1 - 0.05 && t < m1 + 0.7) || (t > m2 - 0.05 && t < c.d);
      s.b.visible = on; if (on) { drawBubble(s.b, t > m2 - 0.05 ? 'MEOW?' : 'MEOW'); const p = backOut(seg(t, t > m2 - 0.05 ? m2 - 0.05 : m1 - 0.05, (t > m2 - 0.05 ? m2 : m1) + 0.15)); s.b.scale.set(3.6 * p, 2.25 * p, 1); s.b.position.set(-22.6, 3.8, -16.2); }
      const vx = sets.catG.vox; const sq = (t > m1 - 0.05 && t < m1 + 0.25) || (t > m2 - 0.05 && t < m2 + 0.25) ? 1.12 : 1; vx.scale.set(0.8, 0.8 * sq, 0.8); vx.userData.tail.rotation.x = -0.9 + 0.25 * Math.sin(t * 4); vx.userData.head.rotation.y = 0.18 * Math.sin(t * 1.6);
      c.cam(lerpV([-23.6, 3.4, -6.6], [-24.0, 3.3, -7.6], seg(t, 0, c.d)), [-24.2, 2.4, -16], 60);
    },
    events: (w) => { const L4 = lineOf(4); const k0 = gw(4, 0) - w(4, 0); return L4.cats ? [[L4.cats[0] - k0, 'meow_pixel'], [L4.cats[1] - k0, 'meow_pixel']] : [[w(4, 2), 'meow_pixel'], [w(4, 5), 'meow_pixel']]; },
  });

  // ---- 5: the rule (notice board) -> windows go dark
  shot({
    line: 5, set: ST, light: { ...L_NIGHT, t: [-12, 0, -12], s: 40 },
    build(g) {
      const b = new THREE.Group(); b.position.set(-5, 0, -9.6); g.add(b);
      b.add(at(rbox(0.4, 7, 0.4, M('#6a4a2a'), 0.05), -2.6, 3.5, 0)); b.add(at(rbox(0.4, 7, 0.4, M('#6a4a2a'), 0.05), 2.6, 3.5, 0));
      const tx = textTex(600, 420, '#f6f0dc', [['TOWN RULE', 74, '#d62828', 0.17], ['BE INSIDE', 92, '#1a2a6a', 0.42], ['BY 3:33', 104, '#d62828', 0.64], ["DON'T LOOK OUT", 56, '#1a2a6a', 0.83], ['THE WINDOW', 56, '#1a2a6a', 0.95]], { border: '#6a4a2a', bw: 14 });
      const p = plane(6, 4.2, tx); p.position.set(0, 5, 0.25); b.add(p); b.add(at(rbox(6.4, 4.6, 0.3, M('#8a5a34'), 0.05), 0, 5, 0));
      return {};
    },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.clock = '3:33';
      const k = easeIO(seg(t, 0, c.w(5, 9)));
      const k2 = easeIO(seg(t, c.w(5, 9), c.d));
      c.cam(add3(lerpV([-5, 5, 1.2], [-5.6, 5.6, 2.4], k), lerpV([0, 0, 0], [14, 4, 12], k2)), lerpV([-5, 5, -9.6], [-4, 5.5, -24], k2), lerp(44, 48, k2));
      const td = c.w(5, 11);
      sets.houses.forEach((h, i) => { const dt = td + (i % 7) * 0.12; const off = t > dt; h.g.userData.wins.forEach((w) => { w.glassMat.emissiveIntensity = off ? 0.05 : (w.glassMat.userData.base ?? (w.glassMat.userData.base = w.glassMat.emissiveIntensity)); }); });
      s.dark = true;
    },
    leave() { sets.houses.forEach((h) => h.g.userData.wins.forEach((w) => { if (w.glassMat.userData.base != null) w.glassMat.emissiveIntensity = w.glassMat.userData.base; })); },
    events: (w) => [[w(5, 8), 'clock_flip'], ...[0, 1, 2, 3, 4, 5].map((i) => [w(5, 11) + i * 0.12, 'blind'])],
  });

  // ---- 6: Jayden never listens to rules (jumping on bed, then face on the window)
  shot({
    line: 6, set: 'room', light: L_ROOM,
    build(g) { const j = mk(CAST.jayden, 0.75); g.add(j.root); const me = mk(CAST.me); me.place(-8.5, 1.9, -5.2, 0); g.add(me.root); return { j, me }; },
    update(t, s, c) {
      drawYard(sets.yardTex, 0); OV.clock = '3:21';
      s.me.pose({ head: [0.2, 0, 0] }); s.me.root.position.set(-8.5, 2.95, -2.4); s.me.root.rotation.set(-Math.PI / 2, 0, 0); s.me.face('blink');
      const jt = c.w(6, 4);
      if (t < jt) { const ph = (t * 2.6) % 1; const y = 2.4 + 3.2 * 4 * ph * (1 - ph); s.j.place(8.5, y, -3, -0.3); s.j.pose({ lArm: [-2.6, 0, 0.4], rArm: [-2.6, 0, -0.4], lLeg: [0.3, 0, 0], rLeg: [-0.3, 0, 0] }); s.j.face('happy'); }
      else { const k = easeOut(seg(t, jt, jt + 0.4)); s.j.place(lerp(8.5, 1.2, k), lerp(2.4, 0.0, k), lerp(-3, -8.9, k), Math.PI); s.j.pose({ lArm: [-2.0, 0, -0.5], rArm: [-2.0, 0, 0.5], head: [-0.2, 0, 0] }); s.j.face('smug'); }
      c.cam(lerpV([3, 5.5, 9], [2, 6.0, 6.5], seg(t, 0, c.d)), t < jt ? [6, 4.5, -3] : [1.5, 4.2, -8], 46);
    },
    events: (w) => [[0.05, 'boing'], [0.43, 'boing'], [0.81, 'boing'], [1.19, 'boing'], [w(6, 4) + 0.3, 'squish']],
  });

  // ---- 7a: clock 3:33 -> 3:34, I wake up
  shot({
    line: 7, endWord: 7, set: 'room', light: L_ROOM,
    build(g) { const me = mk(CAST.me); g.add(me.root); return { me }; },
    update(t, s, c) {
      drawYard(sets.yardTex, 0.4);
      const tc = c.w(7, 6); OV.clock = t > tc - 0.05 ? '3:34' : '3:33';
      const up = easeOut(seg(t, c.w(7, 3) - 0.1, c.w(7, 3) + 0.4));
      s.me.root.position.set(-8.5, lerp(2.95, 0.95, up), lerp(-2.4, -6.2, up)); s.me.root.rotation.set(lerp(-Math.PI / 2, 0, up), 0, 0); s.me.pose({ lLeg: [-1.57 * up, 0, 0], rLeg: [-1.57 * up, 0, 0], lArm: [-0.2 * up, 0, 0.1], rArm: [-0.2 * up, 0, -0.1], head: [0, 0.3 * up, 0] }); s.me.face(up > 0.5 ? 'shocked' : 'blink');
      if (t < c.w(7, 3) - 0.2) c.cam(lerpV([-4.6, 4.3, -3.8], [-4.6, 4.0, -4.8], seg(t, 0, c.w(7, 3))), [-4.6, 3.5, -8.2], 34);
      else c.cam(lerpV([-3, 6, 2], [-3.5, 6.3, 0.5], seg(t, c.w(7, 3), c.d)), [-8.5, 4.4, -5], 44);
    },
    events: (w) => [[0.1, 'clock_tick'], [w(7, 6), 'clock_flip'], [w(7, 3), 'gasp']],
  });
  // ---- 7b: his bed was empty
  shot({
    line: 7, startWord: 7, set: 'room', light: L_ROOM,
    build() { return {}; },
    update(t, s, c) {
      drawYard(sets.yardTex, 0.5); OV.clock = '3:34';
      c.cam(lerpV([2, 6, 6], [4, 5.5, 4.5], easeIO(seg(t, 0, c.d))), [8.5, 2.5, -3.5], 44);
    },
    events: () => [[0.1, 'sting_small']],
  });

  // ---- 8a: the window was open (curtains blowing)
  shot({
    line: 8, endWord: 4, set: 'room', light: L_ROOM,
    build() { return {}; },
    update(t, s, c) {
      drawYard(sets.yardTex, 0.6); OV.clock = '3:34'; OV.winOpen = 1;
      sets.curtains.forEach((cu, i) => { cu.rotation.x = -0.25 - 0.2 * Math.sin(t * 3 + i * 1.3); cu.rotation.z = (i ? -1 : 1) * 0.08 * Math.sin(t * 2.3 + i); });
      c.cam(lerpV([0, 6.5, 9], [0, 6.6, 1.5], easeIO(seg(t, 0, c.d))), [0, 6.6, -10], 46);
    },
    leave() { sets.curtains.forEach((cu) => cu.rotation.set(0, 0, 0)); },
    events: () => [[0, 'wind', { dur: 1.9 }], [0.1, 'curtain']],
  });
  // ---- 8b: the grass outside was pixels (looking down from the window)
  shot({
    line: 8, startWord: 4, set: ST, light: { ...L_NIGHT, t: [0, 0, -14], s: 20 },
    build() { return {}; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1;
      const r = lerp(2.5, 6.5, easeOut(seg(t, 0, c.w(8, 9) + 0.3)));
      OV.mask = blob(0, -14.5, r); OV.cloud = edgeCloudCircle(0, -14.5, r, 6);
      c.cam(lerpV([1, 7.2, -17.6], [0.6, 6.8, -17.2], seg(t, 0, c.d)), [0, 0, -13.2], 52);
      OV.glitch = 0.08;
    },
    events: (w) => [[w(8, 9), 'block_ripple', { dur: 0.9 }], [0, 'glitch_hum', { dur: 1.7, g: 0.5 }]],
  });

  // ---- 9: Jayden in the yard: square head, square hands, smiling
  shot({
    line: 9, set: ST, light: { ...L_NIGHT, t: [0, 0, -14], s: 20 },
    build(g) { const j = blockify(mk(CAST.jayden, 0.75)); j.pixel(true); j.place(0, 0.3, -15.2, Math.PI); g.add(j.root); return { j }; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.mask = blob(0, -14.5, 6.5); OV.cloud = edgeCloudCircle(0, -14.5, 6.5, 6); OV.rift = 1; OV.riftOpen = 0.35 + 0.1 * Math.sin(t * 3);
      const th = c.w(9, 6), tha = c.w(9, 8), ts = c.w(9, 10);
      const handsUp = easeOut(seg(t, tha - 0.1, tha + 0.25));
      s.j.pose({ lArm: [lerp(0, -1.7, handsUp), 0, 0.2 * handsUp], rArm: [lerp(0, -1.7, handsUp), 0, -0.2 * handsUp], head: [-0.35, 0, 0] });
      s.j.face(t > ts - 0.05 ? 'happy' : 'neutral');
      const keys = [
        [0, [2.4, 7.0, -17.6], [0, 1.5, -14.6], 44, [1.6, 6.6, -17.6], [0, 2.2, -14.6]],
        [th - 0.04, [0.5, 4.0, -17.7], [0, 3.7, -15.2], 46, [0.45, 3.95, -17.6], [0, 3.7, -15.2]],
        [tha - 0.04, [1.2, 3.3, -17.8], [0, 3.1, -15.2], 58, [1.1, 3.3, -17.7], [0, 3.2, -15.2]],
        [ts - 0.04, [0.3, 3.9, -17.7], [0, 3.7, -15.2], 42, [0.25, 3.85, -17.6], [0, 3.7, -15.2]],
      ];
      camPath(c, t, keys, true);
      pushGlow([0, 4, -12.8], 500, 0.35, '200,120,255');
    },
    events: (w) => [[w(9, 6), 'pop_small'], [w(9, 8), 'pop_small'], [w(9, 10), 'sparkle']],
  });

  // ---- 10: "Bro... it's so much better over here."
  shot({
    line: 10, set: ST, light: { ...L_NIGHT, t: [0, 0, -14], s: 16 },
    build(g) { const j = blockify(mk(CAST.jayden, 0.75)); j.pixel(true); j.place(0, 0.3, -15.2, Math.PI); g.add(j.root); return { j }; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.mask = blob(0, -14.5, 6.5); OV.cloud = edgeCloudCircle(0, -14.5, 6.5, 6); OV.rift = 1; OV.riftOpen = 0.5 + 0.5 * easeOut(seg(t, 0.2, 1.6));
      const talking = t > c.w(10, 2) - 0.05 && t < c.d - 0.15;
      s.j.pose({ head: [-0.4, 0.08 * Math.sin(t * 3), 0], rArm: [-0.4 - 0.3 * Math.sin(t * 4), 0, 0.3], lArm: [0, 0, 0.1] });
      s.j.face(talking && Math.floor(t * 9) % 2 ? 'talk' : 'happy');
      c.cam(lerpV([0.8, 5.4, -17.7], [0.5, 5.1, -17.6], seg(t, 0, c.d)), [0, 3.6, -14.2], 40);
      pushGlow([0, 5, -12.8], 700, 0.5, '200,120,255');
    },
    events: () => [[0, 'rift_open', { dur: 1.6 }]],
  });

  // ---- 11a: he walked into the glitch and disappeared
  shot({
    line: 11, endWord: 6, set: ST, light: { ...L_NIGHT, t: [0, 0, -14], s: 20 },
    build(g) { const j = blockify(mk(CAST.jayden, 0.75)); j.pixel(true); g.add(j.root); return { j }; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.mask = blob(0, -14.5, 6.5); OV.cloud = edgeCloudCircle(0, -14.5, 6.5, 6); OV.rift = 1; OV.riftOpen = 1;
      const k = seg(t, 0.15, c.d - 0.1); const z = lerp(-15.2, -12.9, easeIn(k));
      s.j.place(0, 0.3, z, 0); s.j.walk(t * 8, 0.6, { head: [0, 0, 0] }); s.j.face('happy');
      const vis = 1 - seg(t, c.d - 0.45, c.d - 0.1); s.j.root.scale.set(0.75 * vis + 0.001, 0.75 * (1 + 0.5 * (1 - vis)), 0.75 * vis + 0.001);
      c.cam(lerpV([-9, 4.4, -8.6], [-7, 4.6, -10], seg(t, 0, c.d)), [0, 3.5, -13.8], 42);
      pushGlow([0, 5, -12.8], 800, 0.5 + 0.4 * seg(t, c.d - 0.5, c.d), '200,120,255');
      OV.flash = 0.6 * seg(t, c.d - 0.3, c.d); OV.flashCol = '230,160,255';
    },
    events: (w) => [[0.2, 'steps_soft', { dur: 1.2 }], [w(11, 5), 'glitch_zap']],
  });
  // ---- 11b: (room) I'm at the window, shocked
  shot({
    line: 11, startWord: 6, set: 'room', light: { ...L_ROOM, color: '#d8a0ff', int: 1.4 },
    build(g) { const me = mk(CAST.me); me.place(0, 0, -8.6, Math.PI); g.add(me.root); return { me }; },
    update(t, s, c) {
      drawYard(sets.yardTex, 0.8); OV.winOpen = 1; OV.clock = '3:35';
      s.me.pose({ lArm: [-1.6, 0, 0.3], rArm: [-2.2, 0, -0.2], head: [0.25, 0, 0], body: [0.15, 0, 0] }); s.me.face('scared');
      c.cam(add3(lerpV([1.0, 6.4, -14.5], [0.8, 6.2, -13.4], seg(t, 0, c.d)), shake(t, 0.05)), [0, 4.9, -7.6], 40);
      OV.tint = '#a050ff'; OV.tintA = 0.12;
    },
    events: () => [[0, 'sting_big']],
  });

  // ---- 12: every night the glitch got bigger (aerial)
  shot({
    line: 12, set: ST, light: { ...L_NIGHT, t: [-80, 0, 0], s: 120 },
    build() { return {}; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.rift = 1; OV.clock = '3:33';
      const X = lerp(-150, -95, easeIO(seg(t, 0, c.d)));
      OV.mask = (x, z) => Math.max(westOf(X, 6)(x, z), blob(0, -14.5, 6.5)(x, z)); OV.cloud = edgeCloudLine(X, -55, 55, 20);
      OV.parkK = 1; OV.schoolK = 1;
      const k = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([-40, 95, 80], [-60, 85, 70], k), [-110, 0, -5], 50);
      OV.glitch = Math.floor(t * 3) !== Math.floor((t - 1 / 60) * 3) ? 0.6 : 0.06;
    },
    events: () => [[0, 'mus_C'], [0.05, 'block_ripple', { dur: 2.2 }], [0.0, 'clock_flip'], [0.75, 'clock_flip'], [1.5, 'clock_flip']],
  });

  // ---- 13a: the park went square
  shot({
    line: 13, endWord: 4, set: ST, light: { ...L_NIGHT, t: [-150, 0, -26], s: 40 },
    build() { return {}; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1;
      const t0 = c.w(13, 3); const k = seg(t, t0 - 0.1, t0 + 0.6); OV.parkK = k; OV.schoolK = 0;
      OV.mask = westOf(lerp(-175, -122, seg(t, 0, t0 + 0.3)), 6); OV.cloud = edgeCloudLine(lerp(-175, -122, seg(t, 0, t0 + 0.3)), -50, 0, 14);
      c.cam(lerpV([-128, 12, 2], [-131, 14, 0], seg(t, 0, c.d)), [-150, 3, -26], 50);
      OV.glitch = 0.5 * seg(t, t0 - 0.1, t0) * (1 - seg(t, t0 + 0.1, t0 + 0.3));
    },
    events: (w) => [[w(13, 3), 'block_pop_big']],
  });
  // ---- 13b: then the school
  shot({
    line: 13, startWord: 4, endWord: 7, set: ST, light: { ...L_NIGHT, t: [-150, 0, 34], s: 40 },
    build() { return {}; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.parkK = 1;
      const t0 = c.w(13, 6); OV.schoolK = seg(t, t0 - 0.1, t0 + 0.6);
      OV.mask = westOf(-118, 6);
      c.cam(lerpV([-122, 9, 2], [-125, 10, 0], seg(t, 0, c.d)), [-150, 9, 34], 58);
      OV.glitch = 0.5 * seg(t, t0 - 0.1, t0) * (1 - seg(t, t0 + 0.1, t0 + 0.3));
    },
    events: (w) => [[w(13, 6), 'block_pop_big']],
  });
  // ---- 13c: then half our street
  shot({
    line: 13, startWord: 7, set: ST, light: { ...L_NIGHT, t: [-30, 0, 0], s: 90 },
    build() { return {}; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.parkK = 1; OV.schoolK = 1; OV.rift = 1;
      const X = lerp(-60, -15, easeOut(seg(t, 0, c.w(13, 10) + 0.3)));
      OV.mask = (x, z) => Math.max(westOf(X, 6)(x, z), blob(0, -14.5, 6.5)(x, z)); OV.cloud = edgeCloudLine(X, -50, 50, 18); OV.houseX = X;
      c.cam(lerpV([-2, 60, 46], [4, 66, 50], seg(t, 0, c.d)), [-30, 0, -4], 52);
    },
    events: (w) => [[0, 'block_ripple', { dur: 1.2 }], [w(13, 10), 'block_pop_big']],
  });

  // ---- 14a: the mayor's wall of traffic cones
  shot({
    line: 14, endWord: 9, set: ST, light: { ...L_NIGHT, t: [-26, 0, 0], s: 24 },
    build(g) { const m = mk(CAST.mayor); g.add(m.root); return { m }; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.parkK = 1; OV.schoolK = 1; OV.rift = 1; OV.houseX = -40;
      OV.mask = (x, z) => Math.max(westOf(-44, 6)(x, z), blob(0, -14.5, 6.5)(x, z)); OV.cloud = edgeCloudLine(-44, -30, 30, 14);
      OV.cones = 0;
      s.m.place(-25, 0.3, 3, -Math.PI / 2 + 0.5); s.m.pose({ rArm: [-1.4 - 0.2 * Math.sin(t * 4), 0, -0.6], lArm: [0, 0, 0.5], body: [-0.08, 0, 0] }); s.m.face('smug');
      c.cam(lerpV([-11, 3.6, 7.5], [-12.5, 3.8, 6.5], seg(t, 0, c.d)), [-28, 3, 1], 42);
    },
    events: () => [[0.1, 'cone_place'], [0.4, 'cone_place'], [0.7, 'cone_place'], [1.0, 'cone_place']],
  });
  // ---- 14b: the glitch ate the cones
  shot({
    line: 14, startWord: 9, set: ST, light: { ...L_NIGHT, t: [-26, 0, 0], s: 24 },
    build(g) { const m = mk(CAST.mayor); g.add(m.root); return { m }; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.parkK = 1; OV.schoolK = 1; OV.rift = 1; OV.houseX = -40;
      const X = lerp(-44, -27, easeIO(seg(t, 0, c.w(14, 11) + 0.2)));
      OV.mask = (x, z) => Math.max(westOf(X, 6)(x, z), blob(0, -14.5, 6.5)(x, z)); OV.cloud = edgeCloudLine(X, -30, 30, 14);
      OV.cones = (i) => { const tc = c.w(14, 11) + i * 0.07; return t < tc - 0.4 ? 0 : t < tc + 0.25 ? seg(t, tc - 0.4, tc - 0.05) : -seg(t, tc + 0.25, tc + 0.5); };
      const run = seg(t, c.w(14, 11) + 0.3, c.d);
      s.m.place(-25 + run * 10, 0.3, 3, run > 0 ? Math.PI / 2 : -Math.PI / 2 + 0.5);
      if (run > 0) { s.m.run(t * 14); s.m.face('scared'); } else { s.m.pose({ head: [0, -0.4, 0], lArm: [-0.4, 0, 0.3], rArm: [-0.4, 0, -0.3] }); s.m.face('shocked'); }
      c.cam(lerpV([-10, 4.2, 5], [-11, 4.0, 4.4], seg(t, 0, c.d)), [-30, 1.5, 0], 50);
    },
    events: (w) => [[w(14, 11), 'chomp'], [w(14, 11) + 0.2, 'chomp'], [w(14, 11) + 0.4, 'chomp'], [w(14, 11) + 0.35, 'scream_short']],
  });

  // ---- 15: people packing their cars to leave (day)
  shot({
    line: 15, set: ST, light: { ...L_DAY, t: [60, 0, 6], s: 40 },
    build(g) { const ppl = [0, 1, 2, 3].map((i) => { const c = mk(npcCfg(20 + i)); g.add(c.root); return c; }); return { ppl }; },
    update(t, s, c) {
      OV.day = 1; OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.parkK = 1; OV.schoolK = 1; OV.rift = 1; OV.houseX = -15; OV.cones = -1;
      OV.mask = (x, z) => Math.max(westOf(-15, 6)(x, z), blob(0, -14.5, 6.5)(x, z));
      const tr = [[64, 18, 64, 6.6], [86, 18, 86, 6.6], [58, -18, 62, -6.6], [108, 18, 106, 6.6]];
      s.ppl.forEach((p, i) => { const [x0, z0, x1, z1] = tr[i]; const k = ((t * 0.55 + i * 0.27) % 1); const go = k < 0.6; const q = go ? k / 0.6 : 1 - (k - 0.6) / 0.4; p.place(lerp(x0, x1, q), 0.3, lerp(z0, z1, q), go ? (z1 > z0 ? 0 : Math.PI) : (z1 > z0 ? Math.PI : 0)); p.walk(t * 9 + i, 0.6, go ? { lArm: [-1.4, 0, 0.2], rArm: [-1.4, 0, -0.2] } : {}); p.face('sad'); const b = sets.boxes[i]; b.visible = true; b.position.set(p.root.position.x, go ? 3.0 : -10, p.root.position.z + (z1 > z0 ? 1 : -1) * (go ? 1.1 : 0)); });
      for (let i = 4; i < 12; i++) { const b = sets.boxes[i]; const car = sets.cars[i % 3 + 1]; b.visible = true; b.position.set(car.position.x + ((i % 2) - 0.5) * 1.6, 3.9 + Math.floor((i - 4) / 6) * 1.2, car.position.z + ((i % 3) - 1) * 1.8); }
      const dr = sets.cars[3]; dr.position.x = 108 + 40 * easeIn(seg(t, 0.4, c.d));
      c.cam(lerpV([50, 7, -8], [58, 7.5, -8.5], seg(t, 0, c.d)), [80, 2, 9], 48);
    },
    leave() { sets.boxes.forEach((b) => { b.visible = false; }); sets.cars[3].position.x = 108; },
    events: () => [[0.1, 'car_door'], [0.5, 'trunk'], [0.6, 'car_drive', { dur: 1.6 }], [0, 'birds', { dur: 2.2 }], [1.3, 'car_door']],
  });

  // ---- 16: but I wasn't leaving without my brother (porch, day, holding his cap)
  shot({
    line: 16, set: ST, light: { ...L_DAY, t: [0, 0, -14], s: 24 },
    build(g) {
      const me = mk(CAST.me); me.place(4, 0.4, -15.4, -0.3); g.add(me.root);
      const capm = M('#e8423f'); const cap = new THREE.Group(); cap.add(at(rbox(1.3, 0.5, 1.3, capm, 0.22), 0, 0, 0)); cap.add(at(rbox(1.0, 0.1, 0.7, capm, 0.04), 0, -0.15, 0.85)); cap.position.set(0, -1.9, 0.5); cap.rotation.x = -1.2; me.rArm.add(cap);
      return { me };
    },
    update(t, s, c) {
      OV.day = 1; OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.parkK = 1; OV.schoolK = 1; OV.rift = 1; OV.riftOpen = 0.3; OV.houseX = -15; OV.cones = -1;
      OV.mask = (x, z) => Math.max(westOf(-15, 6)(x, z), blob(0, -14.5, 6.5)(x, z));
      const tf = c.w(16, 2);
      s.me.pose({ rArm: [-0.55, 0, -0.35], lArm: [0, 0, 0.1], head: [0.05, 0, 0] }); s.me.face(t > tf ? 'fight' : 'sad');
      const k = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([6.6, 4.4, -8.6], [6.0, 4.2, -9.6], k), [4, 3.6, -15.4], 40);
    },
    events: (w) => [[w(16, 2), 'sting_small']],
  });

  // ---- 17: at 3:33 I opened the window and stepped outside
  shot({
    line: 17, set: 'room', light: { ...L_ROOM, color: '#d8a0ff', int: 1.0 },
    build(g) { const me = mk(CAST.me); g.add(me.root); return { me }; },
    update(t, s, c) {
      drawYard(sets.yardTex, 1); OV.clock = t > c.w(17, 2) - 0.1 ? '3:33' : '3:32';
      const to = c.w(17, 4), tst = c.w(17, 8);
      OV.winOpen = easeOut(seg(t, to - 0.05, to + 0.5));
      const cl = easeIO(seg(t, tst - 0.4, tst + 0.6));
      s.me.place(0, lerp(0, 3.3, seg(cl, 0, 0.5)), lerp(-8.2, -12.5, cl), Math.PI);
      s.me.pose({ lArm: [lerp(-1.6, -0.6, cl), 0, 0.4], rArm: [lerp(-1.6, -0.6, cl), 0, -0.4], lLeg: [cl > 0.1 && cl < 0.6 ? -1.2 : 0, 0, 0] }); s.me.face('fight');
      if (t < c.w(17, 3)) c.cam(lerpV([-4.6, 4.1, -4.2], [-4.6, 4.0, -5.0], seg(t, 0, c.w(17, 3))), [-4.6, 3.5, -8.2], 32);
      else c.cam(lerpV([2.5, 6.5, 4], [1.5, 6.8, 1], seg(t, c.w(17, 3), c.d)), [0, 5.2, -10], 46);
      pushGlow([0, 6, -20], 600, 0.5 * OV.winOpen, '200,120,255');
    },
    events: (w) => [[w(17, 2), 'clock_flip'], [w(17, 4), 'window_open'], [w(17, 8), 'step_out']],
  });

  // ---- 18: everything went quiet. my hands turned into blocks
  shot({
    line: 18, set: ST, light: { ...L_NIGHT, t: [0, 0, -14], s: 16 },
    build(g) { const me = blockify(mk(CAST.me), ['lArm', 'rArm']); me.place(3.2, 0.3, -15.6, 0.2); g.add(me.root); const me2 = blockify(mk(CAST.me)); me2.pixel(true); me2.place(3.2, 0.3, -15.6, 0.2); g.add(me2.root); return { me, me2 }; },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.parkK = 1; OV.schoolK = 1; OV.houseX = -15; OV.cones = -1; OV.rift = 1; OV.riftOpen = 1; OV.lampK = 0.6;
      OV.mask = (x, z) => Math.max(westOf(-15, 6)(x, z), blob(0, -14.5, 7)(x, z)); OV.cloud = null;
      const th = c.w(18, 5), tb = c.w(18, 7);
      const up = easeOut(seg(t, c.w(18, 3) - 0.3, c.w(18, 3) + 0.2));
      const pose = { lArm: [lerp(0, -1.9, up), 0.35 * up, 0.25 * up], rArm: [lerp(0, -1.9, up), -0.35 * up, -0.25 * up], head: [0.45 * up, 0, 0] };
      s.me.pose(pose); s.me2.pose(pose);
      s.me.pixel(t > th - 0.03 && !(t > th + 0.05 && t < th + 0.1), ['lArm', 'rArm']);
      const full = t > tb + 0.12; s.me.root.visible = !full; s.me2.root.visible = full;
      s.me.face(t > th ? 'shocked' : 'scared'); s.me2.face('shocked');
      if (t < c.w(18, 3) - 0.1) c.cam(lerpV([8, 4.5, -6.5], [7, 4.4, -8], seg(t, 0, c.w(18, 3))), [3.2, 3.8, -15.6], 44);
      else c.cam(lerpV([5.6, 5.4, -7.4], [5.4, 5.5, -7.9], seg(t, c.w(18, 3), c.d)), [3.3, 4.4, -15.0], 30);
      OV.glitch = (t > th - 0.05 && t < th + 0.15) || (t > tb && t < tb + 0.2) ? 0.6 : 0;
      OV.pixel = seg(t, c.d - 0.35, c.d);
    },
    events: (w) => [[0, 'mus_stop'], [0.05, 'quiet_air', { dur: 3.5 }], [w(18, 5), 'block_pop'], [w(18, 7), 'block_pop_big'], [w(18, 7) + 0.4, 'heartbeat']],
  });

  // ---- 19: the reveal: a world that went on forever. square sun. square trees. no walls.
  shot({
    line: 19, set: 'block', light: { ...L_BLOCK, t: [0, 20, 0], s: 80 },
    build(g) { const me = blockify(mk(CAST.me)); me.pixel(true); g.add(me.root); return { me }; },
    update(t, s, c) {
      const C = sets.C, y0 = sets.bH(-9, 10) * C;
      s.me.place(-9 * C + 3, sets.bH(-8, 9) * C, 9 * C - 2, Math.PI * 0.85); s.me.pose({ head: [-0.1, 0.2 * Math.sin(t * 0.8), 0] }); s.me.face(t > c.w(19, 3) ? 'happy' : 'shocked');
      const tw = c.w(19, 5), tsn = c.w(19, 11), ttr = c.w(19, 13), tnw = c.w(19, 15);
      const me = s.me.root.position;
      const keys = [
        [0, [me.x + 3, me.y + 5, me.z + 7], [me.x, me.y + 4, me.z], 40, [me.x + 2, me.y + 6.5, me.z + 9], [me.x - 10, me.y + 5, me.z - 20]],
        [tw - 0.05, [me.x + 2, me.y + 8, me.z + 10], [me.x - 30, me.y + 2, me.z - 60], 55, [10, 60, 90], [0, 0, -40]],
        [tsn - 0.05, [-40, 30, 20], [-220, 330, -700], 34, [-38, 31, 18], [-220, 330, -700]],
        [ttr - 0.05, [30, 16, 40], [50, 14, 20], 46, [26, 17, 42], [50, 14, 20]],
        [tnw - 0.05, [0, 70, 120], [0, 10, 0], 52, [0, 150, 220], [0, 0, -20]],
      ];
      camPath(c, t, keys, true);
      OV.pixel = 1 - seg(t, 0, 0.35); OV.flash = 0.8 * (1 - seg(t, 0, 0.4));
      if (t > tsn - 0.05 && t < ttr - 0.05) pushGlow([-220, 330, -700], 520, 0.25, '255,240,160');
    },
    events: (w) => [[0, 'mus_D'], [0, 'reveal_whoosh'], [0.1, 'birds', { dur: 6 }], [w(19, 11), 'pop_small'], [w(19, 13), 'pop_small'], [w(19, 15), 'whoosh_big']],
  });

  // ---- 20: nobody paid rent, nobody was poor, you just built what you needed
  shot({
    line: 20, set: 'block', light: { ...L_BLOCK, t: [50, 10, -30], s: 40 },
    build(g) {
      const C = sets.C; const bl = []; const ci = 22, cj = -12; const b = sets.bH(ci, cj);
      for (let k = 4; k <= 5; k++) for (let i = -2; i <= 2; i++) for (const j of [-2, 2]) bl.push([(ci + i) * C, (b + k) * C - C / 2, (cj + j) * C]);
      const lay = blockLayer(bl, C, sets.blk.planks); lay.count = 0; g.add(lay);
      const ppl = [0, 1, 2].map((i) => { const c = blockify(mk(npcCfg(40 + i))); c.pixel(true); g.add(c.root); return c; });
      return { lay, bl, ppl, ci, cj, b };
    },
    update(t, s, c) {
      const C = sets.C;
      const n = Math.min(s.bl.length, Math.floor(t * 6)); s.lay.count = n;
      const pos = [[s.ci - 3.4, s.cj + 3], [s.ci + 3.4, s.cj + 2.6], [s.ci, s.cj + 4]];
      s.ppl.forEach((p, i) => { const [a, b2] = pos[i]; p.place(a * C, (s.b + 1) * C - C, b2 * C, Math.PI + (i - 1) * 0.5); const sw = Math.max(0, Math.sin(t * 9 + i * 2)); p.pose({ rArm: [-1.6 - 0.8 * sw, 0, 0], head: [-0.2, 0, 0] }); p.face('happy'); });
      const k = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([s.ci * C - 22, (s.b + 7) * C, s.cj * C + 26], [s.ci * C + 14, (s.b + 6) * C, s.cj * C + 28], k), [s.ci * C, (s.b + 3) * C, s.cj * C], 46);
    },
    events: () => [0.2, 0.55, 0.9, 1.3, 1.7, 2.1, 2.5, 2.9, 3.3, 3.7].map((x) => [x, 'place_block']),
  });

  // ---- 21: I found Jayden on a hill, stacking blocks
  shot({
    line: 21, set: 'block', light: { ...L_BLOCK, t: [20, 20, 0], s: 40 },
    build(g) {
      const C = sets.C; const j = blockify(mk(CAST.jayden, 0.75)); j.pixel(true); g.add(j.root);
      const me = blockify(mk(CAST.me)); me.pixel(true); g.add(me.root);
      const bi = 6, bj = 2; const by = sets.bH(bi, bj); const bl = []; for (let k = 1; k <= 4; k++) bl.push([bi * C, (by + k) * C - C / 2, bj * C]);
      const lay = blockLayer(bl, C, sets.blk.planks); g.add(lay);
      return { j, me, lay, bl, bi, bj, by };
    },
    update(t, s, c) {
      const C = sets.C; const n = Math.min(4, 2 + Math.floor((t + 0.3) / 0.8)); s.lay.count = n;
      s.j.place((s.bi + 1) * C, s.by * C, s.bj * C + 0.5, -Math.PI / 2); const sw = Math.max(0, Math.sin(t * 7.8)); s.j.pose({ rArm: [-1.5 - 1.0 * sw, 0, 0], head: [-0.1, 0, 0] }); s.j.face('happy');
      const k = easeIO(seg(t, 0, c.d));
      s.me.place(lerp(14, 12, k) * C, sets.bH(13, 6) * C, 6 * C, -Math.PI * 0.7); s.me.walk(t * 7, 0.5); s.me.face('happy');
      c.cam(lerpV([19 * C, (s.by + 2) * C, 10 * C], [17 * C, (s.by + 3) * C, 9 * C], k), [(s.bi + 1) * C, (s.by + 2) * C, s.bj * C], 44);
    },
    events: () => [[0.5, 'place_block'], [1.3, 'place_block'], [2.1, 'place_block']],
  });

  // ---- 22: building a house. four bedrooms. mom, dad, me, him
  shot({
    line: 22, set: 'block', light: { ...L_BLOCK, t: [0, 20, 0], s: 30 },
    build(g) { const j = blockify(mk(CAST.jayden, 0.75)); j.pixel(true); g.add(j.root); return { j }; },
    update(t, s, c) {
      const hy = sets.hillY; s.j.place(5, hy, 13.5, Math.PI); s.j.pose({ rArm: [-2.8, 0, 0.3 + 0.3 * Math.sin(t * 8)] }); s.j.face('happy');
      const r = [[-4.8, -4.8], [4.8, -4.8], [-4.8, 4.8], [4.8, 4.8]];
      const tt = [c.w(22, 9), c.w(22, 12), c.w(22, 15), c.w(22, 18)];
      const top = (x, z) => [[x, hy + 15, z + 9], [x, hy + 2.6, z]];
      const keys = [[0, [0, hy + 9, 30], [0, hy + 2, 0], 46], [c.w(22, 5), [0, hy + 30, 22], [0, hy, 0], 46]];
      r.forEach(([x, z], i) => { const [p, l] = top(x, z); keys.push([tt[i] - 0.3, p, l, 40]); if (i < 3) keys.push([tt[i + 1] - 0.62, p, l, 40]); });
      keys.push([c.d, keys[keys.length - 1][1], keys[keys.length - 1][2], 40]);
      camPath(c, t, keys);
      r.forEach(([x, z], i) => { if (t > tt[i] - 0.1 && t < tt[i] + 0.9) pushGlow([x, hy + 2.7, z], 260, 0.5 * (1 - seg(t, tt[i] + 0.3, tt[i] + 0.9)), '255,240,160'); });
    },
    events: (w) => [[0, 'place_block'], [w(22, 9), 'pop_small'], [w(22, 12), 'pop_small'], [w(22, 15), 'pop_small'], [w(22, 18), 'pop_small']],
  });

  // ---- 23: "I was gonna come get you when it was done."
  shot({
    line: 23, set: 'block', light: { ...L_BLOCK, t: [0, 20, 10], s: 20 },
    build(g) { const j = blockify(mk(CAST.jayden, 0.75)); j.pixel(true); g.add(j.root); const me = blockify(mk(CAST.me)); me.pixel(true); g.add(me.root); return { j, me }; },
    update(t, s, c) {
      const hy = sets.hillY; s.j.place(2, hy, 14, -0.24); s.me.place(0.5, hy, 20, Math.PI - 0.24);
      const talking = t > 0.05 && t < c.d - 0.5;
      s.j.pose({ head: [-0.25, 0, 0.06 * Math.sin(t * 2)], lArm: [-0.3, 0, 0.2], rArm: [-0.6, 0, -0.3] }); s.j.face(talking && Math.floor(t * 8) % 2 ? 'talk' : 'happy');
      s.me.pose({ head: [0.15, 0, 0] }); s.me.face(t > c.d - 0.7 ? 'cry' : 'sad');
      if (t < c.d - 0.75) c.cam(lerpV([1.1, hy + 3.9, 18.2], [1.2, hy + 3.7, 17.6], seg(t, 0, c.d)), [2, hy + 3.1, 14], 36);
      else c.cam([1.3, hy + 4.6, 15.8], [0.5, hy + 4.5, 20], 30);
    },
    events: () => [[0.1, 'soft_chime']],
  });

  // ---- 24a: that's when I understood
  shot({
    line: 24, endWord: 4, set: 'block', light: { ...L_BLOCK, t: [0, 20, 10], s: 20 },
    build(g) { const me = blockify(mk(CAST.me)); me.pixel(true); g.add(me.root); return { me }; },
    update(t, s, c) {
      const hy = sets.hillY; s.me.place(0.5, hy, 20, 0.6); s.me.pose({ head: [0, -0.3 * easeIO(seg(t, 0.3, 1.2)), 0] }); s.me.face(t > c.w(24, 3) - 0.1 ? 'shocked' : 'sad');
      c.cam(lerpV([2.4, hy + 4.8, 25], [2.0, hy + 4.6, 24.2], seg(t, 0, c.d)), [0.5, hy + 4.4, 20], 32);
    },
    events: (w) => [[w(24, 3), 'sting_small']],
  });
  // ---- 24b: the glitch wasn't eating our town (look back through the rift)
  shot({
    line: 24, startWord: 4, set: 'block', light: { ...L_BLOCK, t: [-20, 20, 24], s: 30 },
    build(g) { const me = blockify(mk(CAST.me)); me.pixel(true); g.add(me.root); return { me }; },
    update(t, s, c) {
      const C = sets.C; const rp = sets.bRift.position; s.me.place(rp.x + 4, sets.bH(-7, 13) * C, rp.z + 9, Math.PI + 0.4); s.me.face('neutral');
      c.cam(lerpV([rp.x + 9, rp.y + 7, rp.z + 17], [rp.x + 6, rp.y + 6, rp.z + 13], easeIO(seg(t, 0, c.d))), [rp.x, rp.y + 5, rp.z], 46);
      pushGlow([rp.x, rp.y + 5, rp.z], 600, 0.35, '200,120,255');
    },
    events: () => [[0.1, 'glitch_hum', { dur: 1.6, g: 0.6 }]],
  });
  // ---- 25: it was making a whole new world
  shot({
    line: 25, set: 'block', light: { ...L_BLOCK, t: [0, 0, 0], s: 140 },
    build() { return {}; },
    update(t, s, c) {
      const k = easeOut(seg(t, 0, c.d));
      c.cam(lerpV([0, 30, 50], [0, 140, 230], k), lerpV([0, 12, 0], [0, 0, -60], k), lerp(46, 58, k));
      pushGlow([-220, 330, -700], 1100, 0.5, '255,240,170');
    },
    events: () => [[0, 'mus_E'], [0.0, 'swell', { dur: 2.2 }]],
  });

  // ---- 26a: so we wrote a note
  const NOTE = { tex: null };
  shot({
    line: 26, endWord: 5, set: 'block', light: { ...L_BLOCK, t: [-12, 14, 17], s: 14 },
    build(g) {
      const tb = sets.bTable.position; const j = blockify(mk(CAST.jayden, 0.75)); j.pixel(true); g.add(j.root); const me = blockify(mk(CAST.me)); me.pixel(true); g.add(me.root);
      const pp = plane(1.5, 1.95, sets.noteTex); pp.rotation.x = -Math.PI / 2; g.add(pp); pp.position.set(tb.x, tb.y + sets.C * 0.5 + 0.03, tb.z);
      return { j, me, pp, tb };
    },
    update(t, s, c) {
      const tb = s.tb; drawNote(sets.noteTex, seg(t, 0.2, c.d) * 0.5);
      s.j.place(tb.x - 1.4, tb.y, tb.z - 2.2, 0.4); s.j.pose({ rArm: [-1.2 + 0.15 * Math.sin(t * 16), 0.2, 0], head: [0.5, 0, 0] }); s.j.face('happy');
      s.me.place(tb.x + 1.8, tb.y, tb.z - 2.0, -0.5); s.me.pose({ head: [0.45, 0, 0] }); s.me.face('happy');
      c.cam(lerpV([tb.x + 1, tb.y + 5.2, tb.z + 4], [tb.x + 0.6, tb.y + 4.5, tb.z + 3.2], seg(t, 0, c.d)), [tb.x, tb.y + 1.2, tb.z - 0.4], 44);
    },
    events: () => [[0.1, 'pencil', { dur: 1.2 }]],
  });
  // ---- 26b: folded it into a paper plane
  shot({
    line: 26, startWord: 5, endWord: 11, set: 'block', light: { ...L_BLOCK, t: [-12, 14, 17], s: 14 },
    build(g) { const tb = sets.bTable.position; const pp = plane(1.5, 1.95, sets.noteTex); pp.rotation.x = -Math.PI / 2; g.add(pp); const pl = paperPlane(); pl.scale.setScalar(1.4); g.add(pl); return { tb, pp, pl }; },
    update(t, s, c) {
      const tb = s.tb; drawNote(sets.noteTex, 1); const y = tb.y + sets.C * 0.5 + 0.03;
      const f = easeIO(seg(t, 0.15, c.d - 0.35)); s.pp.visible = f < 0.7; s.pl.visible = f >= 0.6;
      s.pp.position.set(tb.x, y + f * 0.4, tb.z); s.pp.scale.set(1 - f * 0.6, 1, 1); s.pp.rotation.set(-Math.PI / 2, 0, f * 0.6);
      s.pl.position.set(tb.x, y + 0.5 + 0.3 * seg(t, c.d - 0.4, c.d), tb.z); s.pl.rotation.set(0, 0.5 + t * 0.4, 0); s.pl.scale.setScalar(1.4 * Math.min(1, (f - 0.6) / 0.3 + 0.01));
      c.cam(lerpV([tb.x + 1.5, y + 3, tb.z + 3.2], [tb.x + 1.0, y + 2.4, tb.z + 2.4], seg(t, 0, c.d)), [tb.x, y + 0.4, tb.z], 40);
    },
    events: () => [[0.15, 'paper_fold'], [0.55, 'paper_fold'], [0.95, 'paper_fold']],
  });
  // ---- 26c: and threw it back through the glitch
  shot({
    line: 26, startWord: 11, set: 'block', light: { ...L_BLOCK, t: [-20, 14, 24], s: 30 },
    build(g) { const me = blockify(mk(CAST.me)); me.pixel(true); g.add(me.root); const pl = paperPlane(); pl.scale.setScalar(1.4); g.add(pl); return { me, pl }; },
    update(t, s, c) {
      const rp = sets.bRift.position; const C = sets.C; const mp = [rp.x + 5, sets.bH(-7, 13) * C, rp.z + 7];
      s.me.place(mp[0], mp[1], mp[2], Math.PI + 0.55); const th = easeOut(seg(t, 0.05, 0.35)); s.me.pose({ rArm: [lerp(-2.8, -1.2, th), 0, 0], head: [-0.1, 0, 0] }); s.me.face('fight');
      const k = seg(t, 0.25, c.d - 0.15); const p0 = [mp[0] - 0.8, mp[1] + 5.2, mp[2] - 0.8], p1 = [rp.x, rp.y + 5, rp.z];
      const pp = lerpV(p0, p1, easeIn(k)); pp[1] += Math.sin(k * Math.PI) * 1.5; s.pl.position.set(...pp); s.pl.lookAt(new THREE.Vector3(p1[0] + OFF.block[0], p1[1], p1[2] + OFF.block[2])); s.pl.visible = k < 0.98;
      c.cam(lerpV([mp[0] + 5, mp[1] + 6.5, mp[2] + 7], [mp[0] + 2, mp[1] + 6.5, mp[2] + 3], easeIO(seg(t, 0, c.d))), lerpV([mp[0] - 1, mp[1] + 5, mp[2] - 2], [rp.x, rp.y + 5, rp.z], easeIO(k)), 46);
      pushGlow([rp.x, rp.y + 5, rp.z], 600, 0.4 + 0.5 * seg(t, c.d - 0.3, c.d), '200,120,255');
      OV.flash = 0.7 * seg(t, c.d - 0.25, c.d); OV.flashCol = '230,160,255';
    },
    events: () => [[0.1, 'whoosh_small'], [0.4, 'paper_fly', { dur: 1.0 }], [1.5, 'glitch_zap']],
  });

  // ---- 27: it landed on Main Street (day). Mrs. Lee picks it up.
  shot({
    line: 27, set: ST, light: { ...L_DAY, t: [-10, 0, -4], s: 30 },
    build(g) { const pl = paperPlane(); pl.scale.setScalar(1.4); g.add(pl); const lee = mk(CAST.lee); g.add(lee.root); return { pl, lee }; },
    update(t, s, c) {
      OV.day = 1; OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.parkK = 1; OV.schoolK = 1; OV.rift = 1; OV.riftOpen = 1; OV.houseX = -15; OV.cones = -1;
      OV.mask = (x, z) => Math.max(westOf(-15, 6)(x, z), blob(0, -14.5, 7)(x, z));
      const tl = c.w(27, 1) + 0.25; const k = seg(t, 0, tl);
      const p = lerpV([0, 5.3, -13.5], [-14, 0.6, 2], easeOut(k)); p[1] += Math.sin(k * Math.PI) * 3; s.pl.position.set(...p);
      s.pl.rotation.set(k < 1 ? -0.2 : 0, -2.3, k < 1 ? 0.3 * Math.sin(t * 6) : 0);
      const neon = 1 - seg(t, 0, 0.6); s.pl.material.emissive.set(neon > 0 ? '#ff3df2' : '#000000'); s.pl.material.emissiveIntensity = neon;
      const tp = c.w(27, 5); const wk = seg(t, tl - 0.3, tp);
      s.lee.place(lerp(-22, -15.2, wk), 0.3, lerp(-10, 0.4, wk), 0.5); s.lee.walk(t * 7, wk > 0 && wk < 1 ? 0.5 : 0); s.lee.face('hopeful');
      if (t > tp) { s.lee.pose({ body: [0.5 * (1 - seg(t, tp + 0.2, tp + 0.6)), 0, 0], rArm: [-1.4, 0, 0] }); if (t > tp + 0.25) { const h = new THREE.Vector3(); s.lee.rArm.updateWorldMatrix(true, false); h.set(0, -1.9, 0.3); s.lee.rArm.localToWorld(h); s.pl.position.set(h.x - OFF.street[0], h.y, h.z - OFF.street[2]); } }
      c.cam(lerpV([-6, 3.2, 9], [-9, 3.0, 8.5], seg(t, 0, c.d)), lerpV([-4, 3, -8], [-14.5, 2, 1], easeIO(seg(t, 0, tl))), 46);
    },
    events: (w) => [[0, 'glitch_zap'], [0.1, 'paper_fly', { dur: 1.2 }], [w(27, 1) + 0.25, 'paper_land'], [w(27, 5) + 0.2, 'paper_slide']],
  });

  // ---- 28a: the note
  shot({
    line: 28, endWord: 12, set: 'note', light: { dir: [0.2, 1, 0.5], color: '#fff3df', int: 2.6, hemi: 1.0, s: 8 },
    build(g) {
      const pp = plane(7.6, 9.8, sets.noteTex); pp.rotation.x = -Math.PI / 2; pp.position.y = 0.1; pp.rotation.z = 0.04; g.add(pp);
      const sk = M(CAST.lee.skin); const th1 = at(rbox(1.0, 0.6, 1.6, sk, 0.25), -3.4, 0.4, 3.0, 0, 0.5, 0); const th2 = at(rbox(1.0, 0.6, 1.6, sk, 0.25), 3.5, 0.4, 3.2, 0, -0.5, 0); g.add(th1); g.add(th2);
      return {};
    },
    update(t, s, c) {
      const ws = lineOf(28).words; const gt = t + lineOf(28).words[0][1] - 0.04; let n = 0; for (const w of ws) if (gt > w[1]) n++;
      drawNote(sets.noteTex, 1);
      c.cam(lerpV([0.0, 16.0, 5.0], [0.0, 14.0, 3.6], easeIO(seg(t, 0, c.d))), lerpV([0.5, 0, 0.3], [0.5, 0, -0.3], seg(t, 0, c.d)), 54, -0.02);
    },
    events: () => [[0, 'paper_slide']],
  });
  // ---- 28b: Open your window at 3:33 -> Mrs. Lee looks up, hopeful
  shot({
    line: 28, startWord: 12, set: ST, light: { ...L_DAY, t: [-15, 0, 0], s: 16 },
    build(g) { const lee = mk(CAST.lee); lee.place(-15.2, 0.3, 0.4, 0.5); g.add(lee.root); const pp = plane(0.9, 1.15, sets.noteTex); pp.position.set(0, -1.9, 0.75); pp.rotation.x = -0.3; lee.rArm.add(pp); return { lee }; },
    update(t, s, c) {
      OV.day = 1; OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.parkK = 1; OV.schoolK = 1; OV.rift = 1; OV.houseX = -15; OV.cones = -1;
      OV.mask = (x, z) => Math.max(westOf(-15, 6)(x, z), blob(0, -14.5, 7)(x, z));
      const up = easeIO(seg(t, 0.3, 1.2));
      s.lee.pose({ rArm: [-1.2 + 0.5 * up, 0, 0], head: [-0.45 * up, 0, 0] }); s.lee.face(up > 0.5 ? 'hopeful' : 'neutral');
      c.cam(lerpV([-12.2, 2.2, 5.2], [-12.6, 2.0, 4.6], seg(t, 0, c.d)), [-15.2, 4.6, 0.4], 36);
    },
    events: () => [[0.4, 'sparkle']],
  });

  // ---- 29: the next night at 3:33, every window on our street opened at the same time
  shot({
    line: 29, set: ST, light: { ...L_NIGHT, t: [0, 0, 0], s: 120 },
    build(g) {
      const kids = []; let i = 0;
      sets.houses.forEach((h) => { if (Math.abs(h.x) > 70) return; h.g.userData.wins.slice(0, 2).forEach((w, wi) => { if ((i++ % 3) === 2) return; const c = mk(npcCfg(60 + i), 0.6); c.lLeg.visible = false; c.rLeg.visible = false; const lx = w.x, front = 6.45; const pos = new THREE.Vector3(lx, 3.85, front).applyEuler(h.g.rotation).add(h.g.position); c.place(pos.x, pos.y, pos.z, h.g.rotation.y); c.root.visible = false; g.add(c.root); kids.push({ c, h, wi }); }); });
      return { kids };
    },
    update(t, s, c) {
      OV.catK = 1; OV.mailK = 1; OV.stopK = 1; OV.parkK = 1; OV.schoolK = 1; OV.houseX = -15; OV.cones = -1; OV.rift = 1; OV.riftOpen = 1;
      OV.mask = (x, z) => Math.max(westOf(-15, 6)(x, z), blob(0, -14.5, 7)(x, z)); OV.cloud = edgeCloudLine(-15, -40, 40, 16);
      const tc = c.w(29, 4), to = c.w(29, 10);
      OV.clock = t > tc - 0.05 ? '3:33' : '3:32';
      OV.winOpen = easeOut(seg(t, to - 0.05, to + 0.45));
      s.kids.forEach(({ c: k }, i) => { k.root.visible = t > to + 0.15 + (i % 4) * 0.05; k.pose({ lArm: [-2.7, 0, 0.3 + 0.3 * Math.sin(t * 7 + i)], rArm: [-0.6, 0, -0.2], head: [-0.35, 0.3 * Math.sin(i), 0] }); k.face(i % 2 ? 'happy' : 'hopeful'); });
      const k = easeIO(seg(t, 0, c.d));
      if (t < to - 0.4) c.cam(lerpV([-8, 22, 30], [-7, 26, 20], seg(t, 0, to)), [-6, 26, -66], 40);
      else c.cam(lerpV([24, 8, 26], [10, 46, 74], easeOut(seg(t, to - 0.4, c.d))), lerpV([0, 6, -14], [-4, 0, -10], seg(t, to - 0.4, c.d)), 50);
      if (t > tc) pushGlow([-6, 28, -64.8], 260, 0.6 * (1 - seg(t, to, to + 1)), '255,60,60');
      pushGlow([0, 6, -13], 900, 0.3 + 0.25 * seg(t, to, to + 1), '200,120,255');
      OV.flash = 0.25 * (seg(t, tc - 0.05, tc + 0.05) - seg(t, tc + 0.1, tc + 0.5)); OV.flashCol = '255,60,60';
      OV.black = seg(t, c.d - 1.4, c.d - 0.2);
    },
    events: (w) => [[0, 'mus_F'], [w(29, 4), 'clock_flip'], [w(29, 10), 'windows_open'], [w(29, 10) + 0.3, 'kids_cheer']],
  });
}

// ======================================================================
// CAPTIONS
// ======================================================================
const HI = { '3:33': '#ff3b3b', '3:34': '#ff3b3b', GLITCH: '#ff3df2', BLOCKS: '#7dff3d', PIXELS: '#7dff3d', SQUARE: '#3df5ff', SQUARES: '#3df5ff', JAYDEN: '#ffcc2e', BROTHER: '#ffcc2e', CAT: '#f29a3a', MEOWS: '#f29a3a', MAILBOX: '#6fb0ff', SIGN: '#ff5a5a', WINDOW: '#9fd8ff', RULE: '#ff5a5a', RULES: '#ff5a5a', EMPTY: '#9fb8ff', SMILING: '#ffd23f', BRO: '#ffcc2e', BETTER: '#7dff3d', DISAPPEARED: '#c78bff', BIGGER: '#ff3df2', PARK: '#7dff3d', SCHOOL: '#ff8a5a', STREET: '#9fd8ff', CONES: '#ff7a1a', MAYOR: '#6fb0ff', LEAVE: '#9fb8ff', QUIET: '#9a9a9a', HANDS: '#7dff3d', FOREVER: '#7dff3d', SUN: '#ffe53d', TREES: '#3dbf6a', WALLS: '#ff5a5a', RENT: '#ffd23f', POOR: '#ffd23f', BUILT: '#c08a4e', HOUSE: '#c08a4e', BEDROOMS: '#c08a4e', MOM: '#ff8fd0', DAD: '#6fb0ff', ME: '#22b5a5', HIM: '#ffcc2e', DONE: '#ffcc2e', UNDERSTOOD: '#ffffff', WORLD: '#7dff3d', NOTE: '#fff3c4', PLANE: '#fff3c4', MONSTER: '#ff3b3b', EVERYONE: '#ffd23f', OPENED: '#ffd23f', TIME: '#ffd23f', INSIDE: '#9fb8ff' };
let WORDS = [];
function drawCaption(gt) {
  if (window.NOCAP) return;
  let wd = null;
  for (let i = 0; i < WORDS.length; i++) { const w = WORDS[i]; const next = WORDS[i + 1]; const end = next && next[1] - w[2] < 0.6 ? next[1] : w[2] + 0.35; if (gt >= w[1] - 0.03 && gt < end) { wd = w; break; } }
  if (!wd) return;
  const txt = wd[0].replace(/["“”]/g, '').replace(/[.,:?!]+$/g, '').replace(/\.\.\.$/, '').toUpperCase();
  const fg = HI[txt] || '#ffffff';
  const age = gt - wd[1];
  const sc = age < 0.1 ? lerp(1.35, 1, easeOut(Math.max(0, age) / 0.1)) : 1;
  cg.save(); cg.translate(W / 2, H * 0.66); cg.scale(sc, sc); cg.rotate(-0.025);
  let size = 132; cg.font = `${size}px "Luckiest Guy"`; while (cg.measureText(txt).width > W * 0.86) { size -= 6; cg.font = `${size}px "Luckiest Guy"`; }
  cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.lineJoin = 'round';
  cg.shadowColor = 'rgba(0,0,0,0.55)'; cg.shadowOffsetY = 10; cg.shadowBlur = 0;
  cg.lineWidth = 26; cg.strokeStyle = '#000'; cg.strokeText(txt, 0, 0);
  cg.shadowColor = 'transparent'; cg.fillStyle = fg; cg.fillText(txt, 0, 0);
  cg.restore();
}

// ======================================================================
// FRAME
// ======================================================================
function shotAt(gt) { for (let i = S.length - 1; i >= 0; i--) if (gt >= S[i].start) return S[i]; return S[0]; }
function ensure(sh) {
  if (cur && cur.shot === sh) return;
  if (cur) { cur.groups.forEach(([k, g]) => sets[k].remove(g)); cur.shot.leave && cur.shot.leave(); }
  const g = new THREE.Group(); sets[sh.set].add(g); const groups = [[sh.set, g]];
  const state = sh.build(g);
  cur = { shot: sh, state, groups };
}
function ctxFor(sh) {
  const off = OFF[sh.set];
  return { d: sh.end - sh.start, w: (line, idx) => gw(line, idx) - sh.start, cam: (p, l, fov, roll) => camSet(off, p, l, fov, roll) };
}
const _o = new THREE.Object3D();
let maskState = 'x', dayState = -1, clockState = '', roomClockState = '';
function applyMask(fn) {
  const key = fn ? 'f' : 'n'; if (!fn && maskState === 'n') return; maskState = key;
  for (const m of [sets.gGrass, sets.gRoad, sets.gWalk]) {
    const L = m.userData.list, s = m.userData.s;
    for (let i = 0; i < L.length; i++) { const p = L[i]; const k = fn ? fn(p[0], p[2]) : 0; if (k <= 0.001) { _o.position.set(p[0], -50, p[2]); _o.scale.setScalar(0.001); } else { _o.position.set(p[0], p[1] - (1 - k) * 2.2, p[2]); _o.scale.setScalar(s * Math.min(1, 0.3 + 0.7 * k)); } _o.updateMatrix(); m.setMatrixAt(i, _o.matrix); }
    m.instanceMatrix.needsUpdate = true;
  }
}
function envFor(k, gt) {
  const e = ENV[k];
  for (const s of Object.keys(OFF)) sets[s].visible = s === k;
  scene.environmentIntensity = e.env ?? 0.3;
  if (k === 'street') {
    const d = OV.day; scene.background = null;
    const fc = new THREE.Color(e.fog[0]).lerp(new THREE.Color('#cfe8ff'), d);
    scene.fog = new THREE.Fog(fc, lerp(e.fog[1], 220, d), lerp(e.fog[2], 1300, d));
    if (d !== dayState) { dayState = d; const top = new THREE.Color('#0b1440').lerp(new THREE.Color('#3d8bff'), d), hor = new THREE.Color('#3a4f9a').lerp(new THREE.Color('#cfeaff'), d); sets.sky.userData.paint('#' + top.getHexString(), '#' + hor.getHexString()); sets.stars.material.opacity = 1 - d; sets.moon.visible = sets.moonDisk.visible = d < 0.5; }
  } else { scene.background = e.bg ? new THREE.Color(e.bg) : null; scene.fog = e.fog ? new THREE.Fog(e.fog[0], e.fog[1], e.fog[2]) : null; }
}
function sceneFx(k, gt) {
  if (k === 'street') {
    applyMask(OV.mask);
    const dflt = (v, t0) => (v != null ? v : gt >= t0 ? 1 : 0);
    sets.mailG.set(dflt(OV.mailK, TT.mail), gt); sets.stopG.set(dflt(OV.stopK, TT.stop), gt); sets.catG.set(dflt(OV.catK, TT.cat), gt);
    const pk = dflt(OV.parkK, TT.park), sk = dflt(OV.schoolK, TT.school);
    sets.parkSmooth.visible = pk < 0.5; sets.parkVox.visible = pk > 0.3; if (sets.parkVox.visible) sets.parkVox.userData.set(Math.min(1, (pk - 0.3) / 0.7 * 1.35));
    sets.schoolSmooth.visible = sk < 0.5; sets.schoolVox.visible = sk > 0.3; if (sets.schoolVox.visible) sets.schoolVox.userData.set(Math.min(1, (sk - 0.3) / 0.7 * 1.35));
    const hx = OV.houseX ?? -999;
    sets.houses.forEach((h) => { const on = !!h.vox && h.x + 6 < hx; h.g.visible = !on; if (h.vox) { if (h.vox.visible !== on) { h.vox.visible = on; } } h.g.userData.wins.forEach((w) => { w.lv.forEach(({ pv, s }) => { pv.rotation.y = s * 1.8 * OV.winOpen; }); }); });
    sets.cones.forEach((cn, i) => { const v = typeof OV.cones === 'function' ? OV.cones(i) : (OV.cones ?? 0); if (v < 0) { cn.smooth.visible = false; cn.vox.visible = v > -1 && v < 0; if (cn.vox.visible) { cn.vox.userData.set(1); cn.vox.scale.setScalar(Math.max(0.001, 1 + v)); } } else { cn.vox.scale.setScalar(1); cn.set(v, gt); } });
    sets.cloudG.visible = !!OV.cloud; if (OV.cloud) sets.cloudG.userData.update(gt, OV.cloud);
    const rOn = OV.rift != null; sets.rift.visible = rOn; sets.riftLight.intensity = rOn ? 45 * OV.riftOpen : 0; if (rOn) { sets.rift.rotation.y = Math.PI; sets.rift.userData.update(gt, OV.riftOpen); }
    sets.lamps.forEach((l, i) => { l.intensity = 60 * (1 - 0.92 * OV.day) * (typeof OV.lampK === 'number' ? (i % 2 ? OV.lampK : Math.min(1, OV.lampK + 0.3)) : 1); });
    const ck = OV.clock || '3:33'; if (ck !== clockState) { clockState = ck; drawClock(sets.clockTex, ck); }
  }
  if (k === 'room') {
    sets.roomWin.forEach(({ pv, s }) => { pv.rotation.y = -s * 1.8 * OV.winOpen; });
    const ck = OV.clock || '3:33'; if (ck !== roomClockState) { roomClockState = ck; drawClock(sets.roomClock, ck); }
    sets.jBlanket.visible = true;
  }
  if (k === 'block') {
    sets.bRift.userData.update(gt, 1);
    sets.bClouds.position.x = gt * 1.5;
  }
}
const TT = {};
function renderAt(gt) {
  resetOV();
  const sh = shotAt(gt); ensure(sh);
  const c = ctxFor(sh);
  const lt = gt - sh.start;
  sh.update(lt, cur.state, c);
  const L = sh.light || {};
  cg.clearRect(0, 0, W, H);
  envFor(sh.set, gt); lightSet(OFF[sh.set], L); sceneFx(sh.set, gt);
  renderer.render(scene, camera);
  cg.drawImage(canvas, 0, 0);
  if (OV.tint && OV.tintA > 0) { cg.globalAlpha = OV.tintA; cg.fillStyle = OV.tint; cg.fillRect(0, 0, W, H); cg.globalAlpha = 1; }
  OV.glows.forEach(({ p, r, a, c: cc }) => {
    const off = OFF[sh.set]; const v = new THREE.Vector3(p[0] + off[0], p[1] + off[1], p[2] + off[2]).project(camera); if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
    cg.save(); cg.globalCompositeOperation = 'lighter'; const g = cg.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${cc},${0.9 * a})`); g.addColorStop(0.35, `rgba(${cc},${0.35 * a})`); g.addColorStop(1, `rgba(${cc},0)`); cg.fillStyle = g; cg.fillRect(x - r, y - r, r * 2, r * 2); cg.restore();
  });
  // glitch: shifted slices + neon blocks + chroma split
  if (OV.glitch > 0.01) {
    const k = OV.glitch, r = rng(Math.floor(gt * 24) + 11);
    tg.clearRect(0, 0, W, H); tg.drawImage(comp, 0, 0);
    const nb = Math.floor(3 + 10 * k);
    for (let i = 0; i < nb; i++) { const y = Math.floor(r() * H), h = Math.floor(8 + r() * 90 * k), dx = Math.floor((r() - 0.5) * 160 * k); cg.drawImage(tmp, 0, y, W, h, dx, y, W, h); }
    cg.save(); cg.globalCompositeOperation = 'lighter'; cg.globalAlpha = 0.28 * k; cg.drawImage(tmp, 10 * k, 0); cg.fillStyle = 'rgba(255,0,200,1)'; cg.globalCompositeOperation = 'multiply'; cg.restore();
    for (let i = 0; i < Math.floor(14 * k); i++) { cg.fillStyle = ['#ff3df2', '#3df5ff', '#7dff3d', '#ffe53d'][Math.floor(r() * 4)]; const s = 10 + r() * 50; cg.globalAlpha = 0.8; cg.fillRect(r() * W, r() * H, s, s * (0.3 + r())); }
    cg.globalAlpha = 1;
  }
  if (OV.pixel > 0.01) {
    const f = Math.max(4, Math.floor(4 + 60 * OV.pixel)); small.width = Math.ceil(W / f); small.height = Math.ceil(H / f);
    sg.imageSmoothingEnabled = true; sg.drawImage(comp, 0, 0, small.width, small.height);
    cg.imageSmoothingEnabled = false; cg.drawImage(small, 0, 0, small.width * f, small.height * f); cg.imageSmoothingEnabled = true;
  }
  const vg = cg.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)'); cg.fillStyle = vg; cg.fillRect(0, 0, W, H);
  if (OV.flash > 0) { cg.fillStyle = `rgba(${OV.flashCol},${Math.min(1, OV.flash)})`; cg.fillRect(0, 0, W, H); }
  if (OV.black > 0) { cg.fillStyle = `rgba(0,0,0,${Math.min(1, OV.black)})`; cg.fillRect(0, 0, W, H); }
  drawCaption(gt);
}

// ======================================================================
async function init() {
  for (const [n, u] of [['Luckiest Guy', 'luckiest-guy/files/luckiest-guy-latin-400-normal.woff2'], ['Silkscreen', 'silkscreen/files/silkscreen-latin-400-normal.woff2'], ['Patrick Hand', 'patrick-hand/files/patrick-hand-latin-400-normal.woff2']]) { const ff = new FontFace(n, `url(/node_modules/@fontsource/${u})`); document.fonts.add(await ff.load()); }
  TL = await (await fetch('/timeline.json')).json();
  WORDS = TL.lines.flatMap((l) => l.words);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; }
  sets = buildSets(scene);
  drawYard(sets.yardTex, 0); drawNote(sets.noteTex, 1);
  defineShots();
  TT.mail = gw(3, 7); TT.stop = gw(3, 11); TT.cat = gw(3, 15); TT.park = gw(13, 3); TT.school = gw(13, 6);
  S.forEach((s) => { const L = lineOf(s.line); s.start = s.startWord != null ? L.words[s.startWord][1] - 0.04 : L.shotStart; });
  S.sort((a, b) => a.start - b.start);
  for (let i = 0; i < S.length - 1; i++) S[i].end = S[i + 1].start;
  S[S.length - 1].end = lineOf(S[S.length - 1].line).shotEnd;
  window.TOTAL = S[S.length - 1].end;
  const ev = [];
  S.forEach((s) => {
    if (!s.events) return;
    const w = (line, idx) => gw(line, idx) - s.start;
    s.events(w, null, s.end - s.start).forEach(([lt, name, o]) => ev.push({ t: +(s.start + lt).toFixed(3), name, ...(o || {}) }));
  });
  window.EVENTS = ev.sort((a, b) => a.t - b.t);
  window.SHOTS = S.map((s) => ({ line: s.line, set: s.set, start: s.start, end: s.end }));
  window.DBG = { sets, scene, sun, hemi, fill, renderer };
  window.READY = true;
}
window.renderFrame = (i) => { renderAt(i / FPS); return comp.toDataURL('image/jpeg', 0.93); };
window.renderTime = (t) => { renderAt(t); return comp.toDataURL('image/jpeg', 0.9); };
init().catch((e) => { window.ERR = String(e.stack || e); });
