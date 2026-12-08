import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { THREE, seg, lerp, lerpV, easeIO, easeOut, easeIn, backOut, rng, noise1, rbox, mat, at, canvasTex, redraw, plane } from './core.js';
import { OFF, buildSets, CAST, richCfg, poorCfg, skyPaint, mk, glowUp, halo, glowTex, jar, chainLinks, rainUpdate, drawMiaSun, drawPhoto, drawBill, textTex } from './sets.js';

const W = 1080, H = 1920, FPS = 60;
const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const comp = document.createElement('canvas'); comp.width = W; comp.height = H; document.body.appendChild(comp);
const cg = comp.getContext('2d');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 2500);
const hemi = new THREE.HemisphereLight('#ffffff', '#b9a68e', 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);
const fill = new THREE.DirectionalLight('#cfe3ff', 0.6); scene.add(fill); scene.add(fill.target);

let sets, TL;
const ENV = { poor: { city: true, fog: ['#1c2234', 60, 520], env: 0.2 }, rich: { city: true, fog: ['#d6ecff', 240, 1300], env: 0.65 }, home: { bg: '#000000', env: 0.04 }, desk: { bg: '#000000', env: 0.3 }, tower: { bg: '#000000', env: 0.2 } };
const SUNDIR = [-0.55, 1, 0.15];
const L_NIGHT = { dir: SUNDIR, color: '#fff1cf', int: 3.0, hemi: 0.75, sky: '#6878a8', ground: '#22222a', fill: 0.3, s: 40 };
const L_CITY = { dir: SUNDIR, color: '#fff1cf', int: 3.2, hemi: 1.25, sky: '#ffffff', ground: '#8a9a7a', fill: 0.3, s: 260, t: [-150, 0, -20] };
const L_NOON = { dir: SUNDIR, color: '#fff1cf', int: 3.2, hemi: 1.5, sky: '#ffffff', ground: '#b9e08e', fill: 0.6, s: 40 };
const L_CANDLE = { dir: [0.3, 1, 0.6], color: '#ffb36b', int: 0.35, hemi: 0.42, sky: '#6a5a8a', ground: '#2a1d14', fill: 0.15, s: 16 };
const L_GOLD = { dir: [0.1, 1, 0.5], color: '#ffd27a', int: 2.0, hemi: 1.3, sky: '#ffe7a0', ground: '#c97a00', fill: 0.5, s: 24 };
const L_STAIR = { dir: [0.3, 1, 0.4], color: '#ffe0b0', int: 0.9, hemi: 0.75, sky: '#d8c8b0', ground: '#4a3a2a', fill: 0.3, s: 20 };
const L_DESK = { dir: [-0.4, 1, 0.3], color: '#fff3df', int: 2.4, hemi: 1.3, s: 10 };

// ---------- shot helpers ----------
let cur = null;
const S = [];
function lineOf(i) { return TL.lines[i - 1]; }
function gw(line, idx) { return lineOf(line).words[idx][1]; }
function shot(o) { S.push(o); return o; }
let camOff = [0, 0, 0];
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
const mixL = (a, b, k) => { const o = {}; for (const key of Object.keys(b)) { const x = a[key], y = b[key]; o[key] = typeof y === 'number' ? lerp(x ?? y, y, k) : Array.isArray(y) ? lerpV(x || y, y, k) : (typeof y === 'string' && y[0] === '#') ? '#' + new THREE.Color(x || y).lerp(new THREE.Color(y), k).getHexString() : y; } return o; };
const col = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k))).getHexString();

let OV;
function resetOV() { OV = { flash: 0, flashCol: '255,255,255', black: 0, tint: null, tintA: 0, glows: [], split: null, bg: null, fog: null, rain: 1, rainSpeed: 38, lamps: 1, letter: 0, wobble: 0, title: null, nightAll: null, doors: 0, storm: 1, skyDark: 0, clouds: 1, labels: null }; }

// poses
const SIT = { lLeg: [-1.57, 0, 0], rLeg: [-1.57, 0, 0] };
const breathe = (t, a = 0.03) => [Math.sin(t * 2.2) * a, 0, 0];
function stairP(u) {
  const f = Math.max(0, Math.min(12, Math.floor(u))), k = Math.min(1, u - f);
  const x = f % 2 ? 5 : -5, z0 = f % 2 ? -6 : 6, dir = f % 2 ? 1 : -1;
  if (k < 0.8) { const q = k / 0.8; return { p: [x, f * 6 + 6 * q + 0.1, z0 + dir * 12 * q], ry: dir > 0 ? 0 : Math.PI }; }
  const q = (k - 0.8) / 0.2; const zl = -z0 + dir * 0.75;
  return { p: [lerp(x, -x, q), f * 6 + 6.1, zl], ry: f % 2 ? -Math.PI / 2 : Math.PI / 2 };
}
function crayonDraw(tex, k) { redraw(tex, (g, w, h) => drawMiaSun(g, w, h, k)); }
function lampsUpdate(t, mode) { sets.poorLamps.forEach(({ pl, bulb }, i) => { let on = typeof mode === 'function' ? mode(i) : mode; on *= 0.85 + 0.15 * (noise1(t * 7 + i * 4, i) > -0.6 ? 1 : 0.2); pl.intensity = 40 * on; bulb.material.emissiveIntensity = 0.1 + 1.2 * on; }); }
function dripsUpdate(t, rate = 1) { sets.drips.forEach((d) => { const u = d.userData; const k = ((t * u.sp * rate + u.ph) % 3) / 3; const len = u.len * (0.3 + 0.7 * k); d.scale.y = len; d.position.y = 22 - len / 2; }); }
function alarmUpdate(t, on) { sets.alarm.forEach(({ b, pl }, i) => { const p = on ? 0.5 + 0.5 * Math.sin(t * 10 + i * 3) : 0; b.material.emissiveIntensity = on ? 1 + p * 3 : 0; pl.intensity = on ? 300 * p : 0; }); }
function sunKid(cfg = CAST.sunkid) { const k = glowUp(mk(cfg)); return k; }
function pushGlow(p, r, a, c = '255,236,170') { OV.glows.push({ p, r, a, c }); }

// ======================================================================
function defineShots() {
  const stdPoor = { set: 'poor', light: L_NIGHT };

  // ---- 1: AERIAL hook — the whole city split by the gold line: rich side (sun tower) | our side (storm)
  shot({
    line: 1, set: 'poor', light: L_CITY,
    build(g) { return {}; },
    update(t, s, c) {
      lampsUpdate(t, 0.6); OV.rain = 0; OV.nightAll = false;
      const u = seg(t, 0, c.d), k = 1 - Math.pow(1 - u, 1.6);
      c.cam(lerpV([-196, 9, 64], [-150, 118, 205], k), lerpV([-160, 22, -10], [-150, 8, -55], k), lerp(58, 60, k), lerp(-0.12, 0, k));
      const a = seg(t, 0.25, 0.6);
      OV.labels = [['RICH SIDE', W * 0.25, 470, '#ffd23f', a], ['OUR SIDE', W * 0.75, 470, '#c9d4ff', a]];
      pushGlow([-300, 220, -78], 260, 0.7, '255,236,170');
    },
    events: () => [[0, 'mus_A'], [0.0, 'hit_low'], [0.0, 'rain', { dur: 3.0, g: 0.35 }], [0.05, 'whoosh_big'], [0.3, 'splash_party']],
  });

  // ---- 2: lamps die one by one -> dark
  shot({
    line: 2, ...stdPoor,
    build(g) { const me = mk(CAST.me); g.add(me.root); return { me }; },
    update(t, s, c) {
      const kd = c.w(2, 5), kk = c.w(2, 8);
      lampsUpdate(t, (i) => { const off = lerp(kd, kk, (6 - i) / 6); return t > off ? 0 : 1; });
      const x = lerp(24, 10, t / c.d); s.me.place(x, 0, -2, -Math.PI / 2); s.me.walk(t * 6, 0.5, { head: [0.25, 0, 0] }); s.me.face('sad');
      if (t > kk) { s.me.pose({ head: [-0.4, 0.3, 0] }); s.me.face('scared'); }
      const k = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([34, 2.5, 16], [30, 2.2, 13], k), [0, 6, -4], 46);
      OV.black = 0.2 * seg(t, kk, kk + 0.4);
    },
    events: (w) => [0, 1, 2, 3, 4, 5, 6].map((i) => [lerp(w(2, 5), w(2, 8), (6 - i) / 6), 'lamp_off']).concat([[0, 'rain', { dur: 2.4 }]]),
  });

  // ---- 3a: rich side, noon forever (drone over mansions to the tower)
  shot({
    line: 3, endWord: 9, set: 'rich', light: L_NOON,
    build(g) {
      const ks = []; for (let i = 0; i < 6; i++) { const c = mk(richCfg(i + 11)); g.add(c.root); ks.push(c); }
      const clk = textTex(512, 256, '#111', [['12:00', 170, '#ffd23f', 0.55]], { r: 30, border: '#e8b923' }); const cp = plane(6, 3, clk, { emissive: '#ffffff', emissiveMap: clk, emissiveIntensity: 0.6 }); cp.position.set(14, 9, -6); g.add(cp); g.add(at(rbox(0.4, 8, 0.4, '#e8b923', 0.05), 14, 4, -6.3));
      return { ks };
    },
    update(t, s, c) {
      s.ks.forEach((k, i) => { const x = -30 + ((t * (5 + i) + i * 11) % 60); k.place(x, 0, 1 + (i % 3) * 2.5, Math.PI / 2); k.run(t * 9 + i, { head: [0, 0, 0] }); k.face('happy'); });
      const k = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([30, 5, 24], [8, 24, 18], k), lerpV([0, 6, -10], [0, 160, -78], k), 52);
    },
    events: () => [[0, 'whoosh_big'], [0.2, 'birds', { dur: 3 }], [0.3, 'kids_laugh']],
  });
  // ---- 3b: our side: me + Mia on the curb watching the far glow
  shot({
    line: 3, startWord: 9, ...stdPoor,
    build(g) { const me = mk(CAST.me); me.place(0, 0.3, 1.0, -Math.PI / 2 - 0.15); g.add(me.root); const mia = mk(CAST.mia, 0.75); mia.place(0.2, 0.3, 3.6, -Math.PI / 2 - 0.3); g.add(mia.root); return { me, mia }; },
    update(t, s, c) {
      lampsUpdate(t, 0.4);
      s.me.pose({ ...SIT, lArm: [-0.9, 0, 0.3], rArm: [-0.4, 0, -0.2], head: [-0.25, -0.15, 0], body: breathe(t) }); s.me.face('sad');
      s.mia.pose({ ...SIT, lArm: [-1.1, 0, 0.1], rArm: [-1.1, 0, -0.1], head: [-0.3, -0.25, 0.1], body: breathe(t + 1) }); s.mia.face('sad');
      const k = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([9, 8.5, 7.5], [7.5, 8, 6.5], k), [-300, 120, -78], 46);
    },
    events: (w) => [[0, 'rain', { dur: 3.2 }], [w(3, 14) - 0.1, 'thunder_far']],
  });

  // ---- 4a: the bill
  shot({
    line: 4, endWord: 6, set: 'desk', light: L_DESK,
    build(g) {
      sets.deskTop.material.color.set('#7a5a40');
      const tex = canvasTex(512, 700, (c, w, h) => drawBill(c, w, h)); const b = plane(5, 6.8, tex, { roughness: 0.9 }); b.rotation.x = -Math.PI / 2; g.add(b);
      const st = textTex(512, 200, 'rgba(0,0,0,0)', [['PAST DUE', 130, '#e01e2b', 0.55]], { border: '#e01e2b', bw: 14, r: 20 });
      const sp = plane(3.6, 1.4, st, { transparent: true }); sp.rotation.x = -Math.PI / 2; g.add(sp);
      return { b, sp };
    },
    update(t, s, c) {
      const k = easeOut(seg(t, 0, 0.45));
      s.b.position.set(lerp(8, 0, k), 0.05, lerp(-3, 0, k)); s.b.rotation.z = lerp(0.6, 0.06, k);
      const ts = c.w(4, 5); const q = seg(t, ts, ts + 0.12); s.sp.visible = t > ts; s.sp.scale.setScalar(lerp(1.8, 1, q)); s.sp.position.set(0.4, 0.1, 1.9); s.sp.rotation.z = 0.18;
      c.cam([0, 9.5 - 0.6 * seg(t, 0, c.d), 0.6], [0, 0, 0.2], 46);
    },
    events: (w) => [[0.05, 'paper_slide'], [w(4, 5), 'stamp']],
  });
  // ---- 4b: mom counting coins
  shot({
    line: 4, startWord: 6, set: 'home', light: L_CANDLE,
    build(g) {
      const mom = mk(CAST.mom); mom.place(-1.6, 0.9, -3.4, 0.15); g.add(mom.root);
      const coins = []; for (let i = 0; i < 3; i++) { const cn = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 16), mat('#c0c6cc', { metalness: 0.8, roughness: 0.3 })); g.add(cn); coins.push(cn); }
      return { mom, coins };
    },
    update(t, s, c) {
      const tap = Math.floor(t * 1.6) % 3;
      s.mom.pose({ ...SIT, lArm: [-1.25, 0, 0.1], rArm: [-1.3 + 0.12 * Math.sin(t * 10), 0, -0.25], head: [0.45, 0, 0], body: [0.15, 0, 0] });
      s.mom.face(t > c.w(4, 14) ? 'sad' : 'deadpan');
      s.coins.forEach((cn, i) => cn.position.set(-1.2 + i * 0.55, 3.45 + (i === tap ? 0.06 : 0), -1.4));
      const k = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([3.5, 5.8, 7], [2.2, 5.4, 4.5], k), [-1.4, 4.6, -2], 44);
    },
    events: (w) => [[0.2, 'coins'], [1.1, 'coins'], [2.0, 'coins'], [0, 'rain_in', { dur: 3.4 }]],
  });

  // ---- 5: Mia at the window
  shot({
    line: 5, set: 'home', light: L_CANDLE,
    build(g) { const mia = mk(CAST.mia, 0.75); mia.place(3, 1.9, -5.9, Math.PI); g.add(mia.root); g.add(at(rbox(3, 1.9, 2.2, '#6b4a33', 0.1), 3, 0.95, -6)); return { mia }; },
    update(t, s, c) {
      const sw = c.w(5, 6);
      s.mia.pose({ lArm: [-2.3, 0, -0.25], rArm: [-2.3, 0, 0.25], head: [-0.15, 0, 0] });
      if (t > sw) { s.mia.place(3, 1.9, -5.9, Math.PI - 2.6 * easeOut(seg(t, sw, sw + 0.4))); s.mia.pose({ lArm: [-0.2, 0, 0.1], rArm: [-0.2, 0, -0.1], head: [0.15, 0, 0] }); }
      s.mia.face(t > sw + 0.3 ? 'sad' : 'neutral');
      const k = easeIO(seg(t, 0, c.d));
      if (t < sw) c.cam(lerpV([-2.5, 5.5, 4], [-1, 5.2, 1.5], k), [3, 5.6, -7], 44);
      else c.cam(lerpV([5, 4.6, -1.5], [4.4, 4.5, -2.4], seg(t, sw, c.d)), [3, 4.4, -5.9], 40);
    },
    events: (w) => [[0, 'rain_in', { dur: 3.5 }], [0, 'music_box']],
  });

  // ---- 6: the crayon drawing (purple, with a face)
  shot({
    line: 6, set: 'desk', light: L_DESK,
    build(g) {
      sets.deskTop.material.color.set('#a87850');
      const tex = canvasTex(512, 512, () => {}); const p = plane(6, 6, tex); p.rotation.x = -Math.PI / 2; p.rotation.z = -0.05; p.position.y = 0.04; p.material.polygonOffset = true; p.material.polygonOffsetFactor = -2; p.material.polygonOffsetUnits = -2; g.add(p);
      const cr = new THREE.Group(); cr.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 10), mat('#8a4fff')), 0, 1.1, 0)); cr.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 10), mat('#6a2fdf')), 0, -0.2, 0, Math.PI)); g.add(cr);
      const hand = at(rbox(0.9, 0.5, 0.9, '#f3c9a0', 0.2), 0, 0, 0); g.add(hand);
      return { tex, cr, hand };
    },
    update(t, s, c) {
      const kEnd = c.w(6, 13) + 0.2; const k = Math.min(1, t / kEnd) * 1.0;
      const kk = t < c.w(6, 10) ? 0.75 * t / c.w(6, 10) : lerp(0.75, 1, seg(t, c.w(6, 10), kEnd));
      crayonDraw(s.tex, kk);
      const a = kk * 12; const R = 6 * 0.22 * (kk < 0.45 ? 1 : 1.4);
      const px = Math.cos(a) * R, pz = Math.sin(a) * R - 0.5;
      s.cr.position.set(px, 0.35, pz); s.cr.rotation.set(0.5, 0, -0.5);
      s.hand.position.set(px + 0.6, 1.3, pz + 0.5);
      const show = kk >= 1;
      s.cr.visible = s.hand.visible = !show;
      c.cam(lerpV([0, 9, 2.5], [0, 7.5, 1.6], easeIO(seg(t, 0, c.d))), [0, 0, 0], 44, show ? 0.05 * Math.sin(t * 3) : 0);
    },
    events: (w) => [[0.1, 'crayon', { dur: w(6, 13) }], [w(6, 13) + 0.1, 'boing']],
  });

  // ---- 7: birthday cupcake
  shot({
    line: 7, set: 'home', light: L_CANDLE,
    build(g) {
      const mia = mk(CAST.mia, 0.75); mia.place(0.6, 1.1, -2.9, 0); g.add(mia.root);
      const me = mk(CAST.me); me.place(4.2, 0, 0.6, -1.2); g.add(me.root);
      const cup = new THREE.Group(); cup.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.38, 0.6, 16), mat('#ff8fab')), 0, 0.3, 0)); cup.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 10), mat('#fff6f0')), 0, 0.7, 0)); cup.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), mat('#3a86ff')), 0, 1.3, 0));
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffcf5a', toneMapped: false })); fl.scale.y = 1.7; fl.position.y = 1.65; cup.add(fl); g.add(cup);
      const ban = textTex(1024, 200, '#ff8fab', [['HAPPY 7TH MIA!', 140, '#ffffff', 0.55]], { r: 30 }); const bp = plane(9, 1.75, ban); bp.position.set(-3, 11.6, -7.6); bp.rotation.z = 0.04; g.add(bp);
      return { mia, me, cup };
    },
    update(t, s, c) {
      const put = easeOut(seg(t, 0.1, 0.8));
      s.cup.position.set(lerp(3.4, 2.0, put), 3.4 + Math.sin(put * Math.PI) * 0.4, lerp(0.5, -1.2, put));
      s.me.pose({ rArm: [lerp(-1.6, -0.3, seg(t, 0.8, 1.3)), 0, 0.3], head: [0.3, 0, 0] }); s.me.face('happy');
      s.mia.pose({ ...SIT, lArm: [-1.2, 0, 0.1], rArm: [-1.2, 0, -0.1], head: [0.3, 0, 0] }); s.mia.face(t > c.w(7, 4) ? 'sad' : 'happy');
      c.cam(lerpV([-2.2, 6.6, 5.5], [-1.4, 6.0, 3.6], easeIO(seg(t, 0, c.d))), [0.8, 4.4, -2.0], 42);
    },
    events: () => [[0.3, 'thud_soft'], [0.6, 'sparkle']],
  });

  // ---- 8: "Can I see it? Just once?"
  shot({
    line: 8, set: 'home', light: L_CANDLE,
    build(g) { const mia = mk(CAST.mia, 0.75); mia.place(0.6, 1.1, -2.9, 0); g.add(mia.root); const me = mk(CAST.me); me.place(1.2, 0, 3.2, Math.PI); g.add(me.root); return { mia, me }; },
    update(t, s, c) {
      const sw = c.w(8, 4);
      s.mia.pose({ ...SIT, lArm: [-1.6, 0, 0.3], rArm: [-1.6, 0, -0.3], head: [-0.15, 0, 0.08 * Math.sin(t * 2)] }); s.mia.face('hopeful');
      s.me.pose({ head: [0.25, 0, 0] }); s.me.face(t > sw + 0.2 ? 'sad' : 'neutral');
      if (t < sw) c.cam(lerpV([0.9, 4.3, 1.5], [0.8, 4.35, 0.4], easeIO(seg(t, 0, sw))), [0.6, 4.3, -2.9], 40);
      else c.cam(lerpV([0.8, 5.0, -0.3], [0.9, 5.1, 0.6], seg(t, sw, c.d)), [1.2, 5.0, 3.2], 38);
    },
    events: () => [[0.05, 'music_box']],
  });

  // ---- 9a: the jar
  shot({
    line: 9, endWord: 7, set: 'home', light: L_CANDLE,
    build(g) { const me = mk(CAST.me); me.place(1.5, 0, 2.2, Math.PI * 0.95); g.add(me.root); const j = jar(); g.add(j); return { me, j }; },
    update(t, s, c) {
      const up = easeOut(seg(t, c.w(9, 5) - 0.3, c.w(9, 5) + 0.2));
      s.me.pose({ rArm: [lerp(-0.3, -2.0, up), 0, 0.15], head: [-0.15 * up, 0, 0] }); s.me.face(t > c.w(9, 4) ? 'fight' : 'focus');
      const hw = new THREE.Vector3(); s.me.rArm.updateWorldMatrix(true, false); hw.set(0, -1.9, 0); s.me.rArm.localToWorld(hw); s.j.position.set(hw.x - OFF.home[0], hw.y - OFF.home[1] + 0.5, hw.z - OFF.home[2]);
      c.cam(lerpV([0.6, 5.6, -3.2], [0.9, 5.8, -2.0], easeIO(seg(t, 0, c.d))), [1.6, 5.5, 2.2], 42);
    },
    events: (w) => [[w(9, 5) - 0.1, 'jar_clink'], [w(9, 5), 'sting_small']],
  });
  // ---- 9b: on our roof, aiming at the tower
  shot({
    line: 9, startWord: 7, ...stdPoor,
    build(g) { const me = mk(CAST.me); me.place(-1.5, 8.6, -13, -Math.PI / 2 - 0.1); g.add(me.root); const j = jar(); j.position.set(1.2, 2.2, 1.0); me.rArm.add(j); j.position.set(0, -1.9, 0.4); return { me }; },
    update(t, s, c) {
      lampsUpdate(t, 0.5);
      s.me.pose({ rArm: [-1.9, 0, 0.1], lArm: [-0.2, 0, -0.1], head: [-0.15, 0.1, 0] }); s.me.face('fight');
      const zt = c.w(9, 16); const z = easeIO(seg(t, zt - 0.2, zt + 0.6));
      c.cam(lerpV([5, 12.5, -11.5], [3.6, 12.2, -12.2], easeIO(seg(t, 0, zt))), lerpV([-300, 150, -78], [-300, 212, -78], z), lerp(52, 14, z));
    },
    events: (w) => [[0, 'rain', { dur: 3.3 }], [0, 'mus_B'], [w(9, 16) - 0.2, 'whoosh_big']],
  });

  // ---- 10a: climbing the gold fence (it's "midnight", but over here it's noon)
  shot({
    line: 10, endWord: 6, set: 'rich', light: L_NOON,
    build(g) {
      const me = mk(CAST.me); g.add(me.root);
      const gd = mk(CAST.guard); gd.place(8, 1.0, -48, -0.4); g.add(gd.root); g.add(at(rbox(2.4, 1.6, 2.2, '#c9a227', 0.1), 8, 0.8, -48));
      return { me, gd };
    },
    update(t, s, c) {
      const k = seg(t, 0, c.d);
      const y = k < 0.6 ? lerp(0, 6.6, k / 0.6) : lerp(6.6, 0, easeIn((k - 0.6) / 0.4));
      const z = k < 0.6 ? -50.8 : lerp(-50.8, -54, (k - 0.6) / 0.4);
      s.me.place(-2, y, z, Math.PI); const cl = Math.sin(t * 14);
      s.me.pose({ lArm: [-2.8 + cl * 0.3, 0, -0.1], rArm: [-2.8 - cl * 0.3, 0, 0.1], lLeg: [-0.8 * Math.max(0, cl), 0, 0], rLeg: [-0.8 * Math.max(0, -cl), 0, 0] }); s.me.face('focus');
      s.gd.pose({ ...SIT, head: [0.5 + 0.05 * Math.sin(t * 2), 0, 0.3], lArm: [-0.3, 0, 0.2], rArm: [-0.3, 0, -0.2] }); s.gd.face('blink');
      c.cam(lerpV([10, 4, -36], [8, 6, -38], k), [-1, 4.5, -52], 48);
      OV.title = { txt: '12:00 AM', a: 1 };
    },
    events: () => [[0.1, 'fence_clank'], [0.5, 'fence_clank'], [0.9, 'fence_clank'], [0.2, 'snore']],
  });
  // ---- 10b: vents
  shot({
    line: 10, startWord: 6, endWord: 8, set: 'tower', light: L_STAIR,
    build(g) { const me = mk(CAST.me); g.add(me.root); return { me }; },
    update(t, s, c) {
      const z = -30 + t * 9;
      s.me.place(-200, 10.75, z, 0); s.me.root.rotation.x = Math.PI / 2;
      const cr = Math.sin(t * 12);
      s.me.pose({ lArm: [-Math.PI + 0.4 + cr * 0.4, 0, 0], rArm: [-Math.PI + 0.4 - cr * 0.4, 0, 0], lLeg: [cr * 0.3, 0, 0], rLeg: [-cr * 0.3, 0, 0], head: [-1.1, 0, 0] }); s.me.face('focus');
      c.cam([-200, 12.6, z + 9], [-200, 11.2, z], 54);
    },
    events: (w, vo, d) => [[0, 'vent_bangs', { dur: 1.2 }]],
  });
  // ---- 10c: 99 floors of stairs
  shot({
    line: 10, startWord: 8, set: 'tower', light: L_STAIR,
    build(g) { const me = mk(CAST.me); g.add(me.root); return { me }; },
    update(t, s, c) {
      sets.heat.forEach((pl, i) => { pl.intensity = 20 + i * 4; });
      const u = lerp(0, 3.2, t / c.d); const sp = stairP(u);
      s.me.place(...sp.p, sp.ry); s.me.run(t * 14, { body: [0.3, 0, 0] }); s.me.face('fight');
      const k = easeIO(seg(t, 0, c.d));
      c.cam([0.5, lerp(1.5, 14, k), 0.5], [0.2, 90, 0], lerp(80, 70, k), t * 0.25);
    },
    events: () => [[0, 'run_steps', { dur: 1.8 }]],
  });

  // ---- 11: hotter
  shot({
    line: 11, set: 'tower', light: { ...L_STAIR, color: '#ffb070', int: 1.4 },
    build(g) { const me = mk(CAST.me); g.add(me.root); return { me }; },
    update(t, s, c) {
      sets.heat.forEach((pl, i) => { pl.intensity = i > 9 ? 120 + 40 * Math.sin(t * 8 + i) : 30; });
      const u = lerp(10.9, 11.6, t / c.d); const sp = stairP(u);
      s.me.place(...sp.p, sp.ry); s.me.walk(t * 6, 0.6, { body: [0.35, 0, 0], head: [-0.2, 0, 0] }); s.me.face('scared');
      const P = add3(sp.p, [sp.ry === 0 ? 0 : 0, 3.5, sp.ry === 0 ? 6 : -6]);
      c.cam(add3(P, shake(t, 0.06, 6)), add3(sp.p, [0, 4.8, 0]), 46);
      OV.tint = '#ff7a1a'; OV.tintA = 0.12 + 0.18 * seg(t, 0, c.d); OV.wobble = 1;
    },
    events: () => [[0, 'heartbeat', { dur: 2.5 }], [0.2, 'pant'], [0, 'sizzle', { dur: 2.5, g: 0.4 }]],
  });

  // ---- 12: the door + sign
  shot({
    line: 12, set: 'tower', light: { ...L_STAIR, color: '#ffb070', int: 1.4 },
    build(g) { const me = mk(CAST.me); me.place(-0.5, 78.1, -3.2, Math.PI); g.add(me.root); return { me }; },
    update(t, s, c) {
      sets.heat.forEach((pl, i) => { pl.intensity = i > 11 ? 150 + 50 * Math.sin(t * 9) : 30; });
      const sw = c.w(12, 6) - 0.05;
      s.me.pose({ rArm: [t > 0.6 && t < sw ? -1.4 : -0.1, 0, 0.1], head: [t > sw ? -0.35 : 0, 0, 0] }); s.me.face(t > sw ? 'scared' : 'focus');
      if (t < sw) c.cam(lerpV([3, 83.5, 4], [2, 83, 1], easeIO(seg(t, 0, sw))), [0, 81.5, -7.6], 46);
      else c.cam(lerpV([2.6, 84.6, -1.4], [2.2, 84.4, -2.2], seg(t, sw, c.d)), [0, 83.8, -7.6], 50);
      OV.tint = '#ff7a1a'; OV.tintA = 0.22; OV.wobble = 0.6;
      pushGlow([0, 78.3, -7.2], 260, 0.35 + 0.15 * Math.sin(t * 9));
    },
    events: (w) => [[0.6, 'knock_handle'], [w(12, 9) - 0.1, 'sting_small'], [0, 'heartbeat', { dur: 3.6 }]],
  });

  // ---- 13: "I looked." — door opens, light floods his face
  shot({
    line: 13, set: 'tower', light: { ...L_STAIR, color: '#fff0c0', int: 2.5 },
    build(g) { const me = mk(CAST.me); me.place(0, 78.1, -4.4, Math.PI); g.add(me.root); return { me }; },
    update(t, s, c) {
      s.me.pose({ lArm: [-0.2, 0, -0.1], rArm: [lerp(-1.4, -0.4, seg(t, 0, 0.4)), 0, 0.1], head: [-0.1, 0, 0] }); s.me.face(t > 0.45 ? 'shocked' : 'focus');
      if (t > 0.45) s.me.glow(true);
      c.cam(lerpV([0.5, 83.0, -7.0], [0.4, 83.0, -7.3], seg(t, 0, c.d)), [0, 82.9, -4.4], 48);
      OV.flash = 0.35 * seg(t, 0.3, 0.6) + 0.3 * seg(t, c.d - 0.25, c.d); OV.flashCol = '255,240,190';
      pushGlow([0, 82, -7.5], 900, 0.9 * seg(t, 0.3, 0.6));
    },
    events: () => [[0.1, 'door_creak'], [0.42, 'flash_boom'], [0.45, 'mus_stop'], [0.5, 'choir', { dur: 3.0 }]],
  });

  // ---- 14: "It wasn't a sun." — white-out resolves into a silhouette on a throne
  shot({
    line: 14, set: 'tower', light: L_GOLD,
    build(g) { const kid = sunKid(); kid.place(200, 0.9, -5.5, 0); g.add(kid.root); return { kid }; },
    update(t, s, c) {
      s.kid.pose({ ...SIT, lArm: [-0.2, 0, 0.35], rArm: [-0.2, 0, -0.35], head: [0.5, 0, 0] }); s.kid.face('sad');
      dripsUpdate(t);
      const k = easeOut(seg(t, 0, c.d));
      c.cam(lerpV([200, 5, 16], [200, 5, 12], k), [200, 6, -6], 44);
      OV.flash = lerp(1, 0.25, k); OV.flashCol = '255,246,210';
      pushGlow([200, 4.5, -5.5], 700, 1);
    },
    events: () => [[0, 'sizzle', { dur: 1.5, g: 0.5 }]],
  });

  // ---- 15a: it was a kid. my age.
  shot({
    line: 15, endWord: 6, set: 'tower', light: L_GOLD,
    build(g) { const kid = sunKid(); kid.place(200, 0.9, -5.5, 0); g.add(kid.root); return { kid }; },
    update(t, s, c) {
      const lu = easeOut(seg(t, c.w(15, 4) - 0.2, c.w(15, 4) + 0.3));
      s.kid.pose({ ...SIT, lArm: [-0.2, 0, 0.35], rArm: [-0.2, 0, -0.35], head: [lerp(0.5, -0.05, lu), 0, 0] }); s.kid.face(lu > 0.5 ? 'cry' : 'sad');
      dripsUpdate(t);
      c.cam(lerpV([200, 5.3, 1.5], [200, 5.3, 0.0], easeIO(seg(t, 0, c.d))), [200, 5.0, -5.5], 40);
      pushGlow([200, 5.5, -5.5], 380, 0.55);
    },
    events: () => [[0, 'mus_D'], [0, 'sizzle', { dur: 2.4, g: 0.4 }]],
  });
  // ---- 15b: chained to a golden chair, walls melting
  shot({
    line: 15, startWord: 6, set: 'tower', light: L_GOLD,
    build(g) {
      const kid = sunKid(); kid.place(200, 0.9, -5.5, 0); g.add(kid.root);
      const c1 = chainLinks([198.4, 3.0, -5.2], [197.2, 3.4, -5.5], 7), c2 = chainLinks([201.6, 3.0, -5.2], [202.8, 3.4, -5.5], 7), c3 = chainLinks([199.5, 0.6, -3.6], [198.0, 0.15, -2.2], 8), c4 = chainLinks([200.5, 0.6, -3.6], [202.0, 0.15, -2.2], 8);
      [c1, c2, c3, c4].forEach((x) => g.add(x));
      const me = mk(CAST.me); me.place(201.5, 0, 9, Math.PI + 0.15); g.add(me.root);
      return { kid, me };
    },
    update(t, s, c) {
      s.kid.pose({ ...SIT, lArm: [-0.3, 0, 0.35], rArm: [-0.3, 0, -0.35], head: [0.1, 0, 0] }); s.kid.face('cry');
      s.me.pose({ head: [-0.1, 0, 0] }); s.me.face('shocked');
      dripsUpdate(t, 1.4);
      const k = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([206, 7, 18], [203, 10, 16], k), lerpV([200, 4, -5], [200, 9, -8], k), 52);
      pushGlow([200, 5.5, -5.5], 420, 0.6);
    },
    events: (w) => [[0, 'chain_rattle'], [w(15, 11), 'sizzle', { dur: 2.5, g: 0.8 }]],
  });

  // ---- 16: the old photo
  shot({
    line: 16, set: 'desk', light: { ...L_DESK, color: '#ffe0a0' },
    build(g) {
      sets.deskTop.material.color.set('#e0a526');
      const tex = canvasTex(600, 450, (c, w, h) => drawPhoto(c, w, h)); const p = plane(6, 4.5, tex, { roughness: 0.9 }); p.rotation.x = -Math.PI / 2; p.rotation.z = 0.08; p.position.y = 0.05; g.add(p);
      return {};
    },
    update(t, s, c) {
      const k = easeIO(seg(t, 0, c.d)); const bz = seg(t, c.w(16, 13) - 0.2, c.w(16, 13) + 0.6);
      c.cam(lerpV([0, 8.5, 1.4], lerpV([-0.4, 6.5, 0.8], [1.1, 3.6, 0.3], easeIO(bz)), k), lerpV([0, 0, 0], [1.1, 0, -0.2], easeIO(bz)), 40, 0.05);
    },
    events: (w) => [[0.05, 'paper_slide'], [w(16, 14), 'glint']],
  });
  // ---- 17: the plaque
  shot({
    line: 17, set: 'desk', light: { ...L_DESK, color: '#ffe0a0' },
    build(g) {
      sets.deskTop.material.color.set('#e0a526');
      const plq = textTex(1024, 320, '#c9a227', [['PURCHASED', 140, '#4a3000', 0.38], ['1952', 140, '#4a3000', 0.75]], { r: 30, border: '#7a5200', bw: 22 });
      const p = plane(6, 1.9, plq, { metalness: 0.6, roughness: 0.3 }); p.rotation.x = -Math.PI / 2; p.position.y = 0.06; g.add(p);
      return {};
    },
    update(t, s, c) { const k = easeOut(seg(t, 0, c.d)); c.cam(lerpV([-4, 2.5, 3], [-0.5, 4, 2.2], k), [0, 0, 0], 40, -0.1 + 0.1 * k); },
    events: (w) => [[w(17, 5) - 0.1, 'stamp_big']],
  });

  // ---- 18a: rich side sunbathing (they were selling sunlight...)
  shot({
    line: 18, endWord: 5, set: 'rich', light: L_NOON,
    build(g) {
      const ks = []; [[-6, 9], [-2, 9.5], [2, 9.5], [6, 9]].forEach(([x, z], i) => { const c = mk(richCfg(i + 30)); c.place(x, 0.8, z + 2, 0); c.root.rotation.x = -Math.PI / 2; g.add(c.root); g.add(at(rbox(2.6, 0.6, 6.5, i % 2 ? '#ff8fab' : '#ffffff', 0.15), x, 0.3, z + 0.5)); ks.push(c); });
      return { ks };
    },
    update(t, s, c) {
      s.ks.forEach((k, i) => { k.pose({ lArm: [-0.1, 0, 0.6], rArm: [-0.1, 0, -0.6], head: [0, 0, 0] }); k.face('smug'); });
      c.cam(lerpV([-8, 12, 18], [-4, 9, 16], easeIO(seg(t, 0, c.d))), [0, 1, 8], 48);
    },
    events: () => [[0, 'birds', { dur: 2 }]],
  });
  // ---- 18b: ...they were selling him
  shot({
    line: 18, startWord: 5, set: 'tower', light: L_GOLD,
    build(g) { const kid = sunKid(); kid.place(200, 0.9, -5.5, 0); g.add(kid.root); return { kid }; },
    update(t, s, c) {
      s.kid.pose({ ...SIT, lArm: [-0.3, 0, 0.35], rArm: [-0.3, 0, -0.35], head: [0.45, 0, 0] }); s.kid.face('sad');
      dripsUpdate(t);
      c.cam(lerpV([200, 9, 6], [200, 7.4, 2.5], easeIO(seg(t, 0, c.d))), [200, 4.5, -5.5], 44);
      pushGlow([200, 5.5, -5.5], 380, 0.55);
    },
    events: () => [[0, 'hit_low']],
  });

  // ---- 19a: the whisper + tear
  shot({
    line: 19, endWord: 12, set: 'tower', light: L_GOLD,
    build(g) { const kid = sunKid(); kid.place(200, 0.9, -5.5, 0); g.add(kid.root); const tear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: '#aef0ff', toneMapped: false })); g.add(tear); return { kid, tear }; },
    update(t, s, c) {
      const lu = easeOut(seg(t, 0.2, 0.8));
      s.kid.pose({ ...SIT, lArm: [-0.3, 0, 0.35], rArm: [-0.3, 0, -0.35], head: [lerp(0.4, -0.2, lu), 0, 0] }); s.kid.face(t > c.w(19, 7) ? 'whisper' : 'cry');
      const tt = c.w(19, 11); s.tear.visible = t > tt - 0.4; s.tear.position.set(200 + 0.35, 5.0 - 3.5 * easeIn(seg(t, tt, tt + 0.45)), -4.8);
      c.cam(lerpV([200.6, 5.4, -2.0], [200.4, 5.35, -2.6], easeIO(seg(t, 0, c.d))), [200, 5.25, -5.5], 38);
      pushGlow([200, 5.2, -5.5], 300, 0.4);
    },
    events: (w) => [[w(19, 7), 'whisper_air'], [w(19, 11) + 0.4, 'drip']],
  });
  // ---- 19b: it rains on your side
  shot({
    line: 19, startWord: 12, ...stdPoor,
    build(g) { return {}; },
    update(t, s, c) {
      lampsUpdate(t, 0.6); OV.rainSpeed = 55;
      const fl = (t > 0.35 && t < 0.45) || (t > 0.55 && t < 0.62) ? 0.7 : 0; OV.flash = fl; OV.flashCol = '210,225,255';
      c.cam(lerpV([10, 3, 18], [6, 5, 14], easeIO(seg(t, 0, c.d))), [0, 6, -14], 52);
    },
    events: () => [[0.3, 'thunder'], [0, 'rain', { dur: 2.2, g: 1.2 }]],
  });

  // ---- 20: bucket under the leak, Mia at the window
  shot({
    line: 20, set: 'home', light: L_CANDLE,
    build(g) { const mia = mk(CAST.mia, 0.75); mia.place(3, 1.9, -5.9, Math.PI); g.add(mia.root); g.add(at(rbox(3, 1.9, 2.2, '#6b4a33', 0.1), 3, 0.95, -6)); const dr = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat('#8fc8ff', { roughness: 0.1 })); g.add(dr); return { mia, dr }; },
    update(t, s, c) {
      s.mia.pose({ lArm: [-2.3, 0, -0.25], rArm: [-2.3, 0, 0.25] }); s.mia.face('sad');
      const k = (t * 1.6) % 1; s.dr.position.set(-5, lerp(13.8, 0.9, easeIn(k)), 3);
      c.cam(lerpV([-7.5, 1.6, 8], [-6.5, 2.2, 7.4], easeIO(seg(t, 0, c.d))), [-1.5, 3.5, -3], 46);
    },
    events: () => [[0.55, 'drip'], [1.18, 'drip'], [1.8, 'drip'], [0, 'rain_in', { dur: 2.4 }]],
  });

  // ---- 21a: alarms! Goldman + guards burst in
  shot({
    line: 21, endWord: 12, set: 'tower', light: { ...L_GOLD, int: 1.2 },
    build(g) {
      const kid = sunKid(); kid.place(200, 0.9, -5.5, 0); g.add(kid.root);
      const me = mk(CAST.me); me.place(200.5, 0, -0.5, 0); g.add(me.root);
      const gm = mk(CAST.goldman); g.add(gm.root); const g1 = mk(CAST.guard), g2 = mk({ ...CAST.guard, skin: '#f3c9a0' }); g.add(g1.root); g.add(g2.root);
      return { kid, me, gm, g1, g2 };
    },
    update(t, s, c) {
      alarmUpdate(t, true); dripsUpdate(t);
      s.kid.pose({ ...SIT, lArm: [-0.3, 0, 0.35], rArm: [-0.3, 0, -0.35], head: [-0.1, 0, 0] }); s.kid.face('scared');
      const bt = c.w(21, 7) - 0.15, k = easeOut(seg(t, bt, bt + 0.7));
      s.me.place(200.5, 0, -0.5, lerp(Math.PI, 0, easeOut(seg(t, 0.2, 0.6)))); s.me.pose({ head: [0, 0, 0] }); s.me.face('scared');
      OV.doors = easeOut(seg(t, bt - 0.05, bt + 0.25)); s.gm.place(200, 0, lerp(23, 9, k), Math.PI); s.gm.walk(t * 9, k < 1 ? 0.8 : 0); s.gm.face('angry');
      s.g1.place(197.5, 0, lerp(25, 11, k), Math.PI); s.g1.run(t * 12 + 1); s.g1.face('angry');
      s.g2.place(202.5, 0, lerp(25, 11, k), Math.PI); s.g2.run(t * 12 + 2); s.g2.face('angry');
      if (k >= 1) { s.g1.pose({}); s.g2.pose({}); }
      c.cam(add3(lerpV([194, 7, -10], [195, 7.5, -11], seg(t, 0, c.d)), shake(t, 0.08)), [201, 4.5, 6], 52);
      OV.tint = '#ff0000'; OV.tintA = 0.12 + 0.1 * Math.sin(t * 10);
    },
    events: (w) => [[0, 'alarm', { dur: 6.0 }], [0, 'mus_E'], [w(21, 7) - 0.1, 'door_bang'], [w(21, 7), 'stomp_run', { dur: 1.0 }]],
  });
  // ---- 21b: "Step away from the product."
  shot({
    line: 21, startWord: 12, set: 'tower', light: { ...L_GOLD, int: 1.2 },
    build(g) { const gm = mk(CAST.goldman); gm.place(200, 0, 9, Math.PI); g.add(gm.root); const g1 = mk(CAST.guard); g1.place(196.5, 0, 11, Math.PI); g.add(g1.root); return { gm, g1 }; },
    update(t, s, c) {
      alarmUpdate(t, true);
      OV.doors = 1; s.gm.pose({ rArm: [-1.6, 0, 0.15], head: [0.05, 0, 0] }); s.gm.face('angry'); s.g1.pose({ lArm: [-0.4, 0, 0.5], rArm: [-0.4, 0, -0.5] }); s.g1.face('angry');
      c.cam(lerpV([198.8, 5.2, 0.8], [199.0, 5.3, 1.8], easeOut(seg(t, 0, c.d))), [200, 5.8, 9], 40, -0.08);
      OV.tint = '#ff0000'; OV.tintA = 0.12 + 0.1 * Math.sin(t * 10);
    },
    events: () => [[0, 'sting_small']],
  });

  // ---- 22a: the jar falls
  shot({
    line: 22, endWord: 5, set: 'tower', light: { ...L_GOLD, int: 1.2 },
    build(g) {
      const me = mk(CAST.me); me.place(200.5, 0, -0.5, Math.PI); g.add(me.root); const j = jar(); g.add(j);
      const shards = []; for (let i = 0; i < 14; i++) { const sh = new THREE.Mesh(new THREE.TetrahedronGeometry(0.18), mat('#d8f3ff', { transparent: true, opacity: 0.6 })); g.add(sh); shards.push(sh); }
      return { me, j, shards };
    },
    update(t, s, c) {
      alarmUpdate(t, true);
      s.me.pose({ rArm: [-0.4, 0, 0.1] }); s.me.face('fight');
      const bt = c.w(22, 4) - 0.05, k = seg(t, 0.15, bt);
      OV.doors = 1; s.j.visible = t < bt; s.j.position.set(201.2, lerp(2.6, 0.6, easeIn(k)), -1.3); s.j.rotation.set(k * 3, 0, k * 2);
      const r = rng(5);
      s.shards.forEach((sh, i) => { const a = r() * 6.28, sp = 2 + r() * 3, q = Math.max(0, t - bt); sh.visible = t > bt; sh.position.set(201.2 + Math.cos(a) * sp * q, Math.max(0.1, 0.4 + 4 * q - 12 * q * q), -1.3 + Math.sin(a) * sp * q); sh.rotation.set(q * 9, q * 7 + i, 0); });
      c.cam(lerpV([202.5, 1.4, -4.6], [202.2, 1.2, -4.3], seg(t, 0, c.d)), [201.0, 1.4, -1.3], 50);
    },
    events: (w) => [[w(22, 4) - 0.05, 'glass_shatter']],
  });
  // ---- 22b: I broke the chain
  shot({
    line: 22, startWord: 5, set: 'tower', light: { ...L_GOLD, int: 1.6 },
    build(g) {
      const kid = sunKid(); kid.place(200, 0.9, -5.5, 0); g.add(kid.root);
      const me = mk(CAST.me); me.place(197.6, 0, -3.8, Math.PI * 0.35); g.add(me.root);
      const ch = chainLinks([198.4, 3.0, -5.2], [197.2, 3.4, -5.5], 7); g.add(ch);
      return { kid, me, ch };
    },
    update(t, s, c) {
      alarmUpdate(t, true);
      OV.doors = 1; const bt = c.w(22, 6) + 0.15, q = Math.max(0, t - bt);
      s.me.pose({ lArm: [-1.5 - (t < bt ? 0.3 * Math.sin(t * 30) : -0.8), 0, -0.3], rArm: [-1.5 - (t < bt ? 0.3 * Math.sin(t * 30 + 1) : -0.8), 0, 0.3], body: [t < bt ? -0.25 : 0.1, 0, 0] }); s.me.face('fight');
      s.ch.children.forEach((l, i) => { if (t > bt) { const a = i * 1.7; l.position.set(l.userData.bx ?? (l.userData.bx = l.position.x), 0, 0); l.position.set(l.userData.bx + Math.cos(a) * q * 6, 3.2 + 5 * q - 14 * q * q, -5.3 + Math.sin(a) * q * 6); } });
      s.kid.pose({ ...SIT, lArm: [t > bt ? -2.6 : -0.3, 0, 0.35], rArm: [-0.3, 0, -0.35], head: [-0.1, 0, 0] }); s.kid.face(t > bt + 0.2 ? 'shocked' : 'scared');
      c.cam(add3(lerpV([201, 5, 2.5], [201.5, 5.2, 3.5], seg(t, 0, c.d)), shake(t, t > bt ? 0.2 * Math.exp(-q * 4) : 0)), [198.6, 3.6, -5], 46);
      OV.flash = t > bt ? Math.max(0, 0.9 - q * 2.5) : 0; OV.flashCol = '255,240,200';
      pushGlow([200, 5.5, -5.5], 600, t > bt ? 1 : 0.5);
    },
    events: (w) => [[w(22, 6) + 0.15, 'chain_break'], [w(22, 6) + 0.15, 'mus_stop']],
  });

  // ---- 23: the rich side goes black
  shot({
    line: 23, set: 'rich', light: L_NOON,
    build(g) {
      const ks = []; [[-5, 9.5, 0.4], [5, 9.5, -0.3], [-12, 12, 0.9], [11.5, 11, -0.9]].forEach(([x, z, ry], i) => { const c = mk(richCfg(i + 1)); c.place(x, 0, z, ry + Math.PI); g.add(c.root); ks.push(c); });
      return { ks };
    },
    update(t, s, c) {
      const bt = c.w(23, 7) - 0.05, off = seg(t, bt, bt + 0.08), dim = seg(t, 0.2, bt);
      const twr = sets.richTower.userData; twr.sun.visible = twr.halo.visible = t < bt; twr.sun.material.color.set(col('#fff6c2', '#ff9a3c', dim));
      OV.skyDark = 0.35 * dim + 0.65 * off;
      OV.bg = null;
      s.ks.forEach((k) => { k.pose({ head: [-0.5, 0, 0], lArm: [off > 0 ? -2.8 : 0, 0, 0], rArm: [off > 0 ? -2.8 : 0, 0, 0] }); k.face(off > 0 ? 'scared' : 'shocked'); });
      c.cam(lerpV([0, 4, 34], [0, 3.5, 30], seg(t, 0, c.d)), [0, 110, -78], 56);
      OV.black = 0.82 * off;
    },
    leave() { const twr = sets.richTower.userData; twr.sun.visible = twr.halo.visible = true; twr.sun.material.color.set('#fff6c2'); },
    light2: (t, c) => { const bt = c.w(23, 7) - 0.05; const k = seg(t, bt, bt + 0.08); return mixL(mixL(L_NOON, { color: '#ff9a3c', int: 1.6 }, seg(t, 0.2, bt)), { int: 0.02, hemi: 0.08, fill: 0 }, k); },
    events: (w) => [[0.1, 'power_down'], [w(23, 7) - 0.05, 'blackout']],
  });

  // ---- 24: sunrise on our street
  shot({
    line: 24, set: 'poor', light: L_NIGHT,
    build(g) { const ns = []; [[-17, -8.5], [17, -8.5], [34, -8.5], [-34, -8.5]].forEach(([x, z], i) => { const c = mk(richCfg(i + 60)); c.cfg; g.add(c.root); c.place(x, 0, z, 0); ns.push(c); }); return { ns }; },
    update(t, s, c) {
      const sr = seg(t, c.w(24, 8) - 0.6, c.d);
      OV.rain = 1 - seg(t, 0, c.w(24, 8)); lampsUpdate(t, 1 - sr);
      OV.storm = 1 - sr; OV.clouds = 1 - seg(sr, 0, 0.6);
      s.ns.forEach((n, i) => { const k = seg(t, c.w(24, 10) + i * 0.15, c.w(24, 10) + 0.6 + i * 0.15); n.place(n.root.position.x, 0, lerp(-9.5, -6.5, k), 0); n.pose({ head: [-0.6 * k, 0, 0], rArm: [-2.8 * k, 0, 0.2] }); n.face(k > 0.5 ? 'shocked' : 'neutral'); });
      c.cam(lerpV([0, 2, 22], [0, 7, 30], easeIO(seg(t, 0, c.d))), lerpV([0, 4, -10], [0, 14, -20], easeIO(seg(t, 0, c.d))), 54);
      pushGlow([0, 14, -22], 900 * sr, sr * 0.9, '255,214,120');
    },
    light2: (t, c) => { const sr = seg(t, c.w(24, 8) - 0.6, c.d); return mixL(L_NIGHT, { ...L_NOON, color: '#ffd9a0', int: 2.6, dir: [0.3, 0.8, 0.7] }, sr); },
    events: (w) => [[0, 'rain', { dur: 2.6, fade: 1 }], [w(24, 8) - 0.5, 'mus_F'], [w(24, 9), 'sunrise_swell'], [w(24, 10), 'birds', { dur: 3 }]],
  });

  // ---- 25a: Mia runs outside, looks up
  shot({
    line: 25, endWord: 7, set: 'poor', light: { ...L_NOON, color: '#ffe0b0', dir: [0.3, 0.8, 0.7], int: 2.6 },
    build(g) { const mia = mk(CAST.mia, 0.75); g.add(mia.root); return { mia }; },
    update(t, s, c) {
      OV.rain = 0; lampsUpdate(t, 0); OV.storm = 0; OV.clouds = 0;
      const stopT = c.w(25, 3); const k = seg(t, 0, stopT);
      s.mia.place(0, 0, lerp(-9, -2, easeOut(k)), 0);
      if (t < stopT) { s.mia.run(t * 13); s.mia.face('hopeful'); } else { s.mia.pose({ head: [-0.7 * easeOut(seg(t, stopT, stopT + 0.4)), 0, 0] }); s.mia.face('shocked'); }
      c.cam(lerpV([3, 1.5, 9], [2, 1.2, 6], seg(t, 0, c.d)), [0, 3.5, -3], 50);
    },
    events: () => [[0, 'door_bang'], [0.15, 'run_steps', { dur: 1.0 }]],
  });
  // ---- 25b: "Huh. I drew it right."
  shot({
    line: 25, startWord: 7, set: 'poor', light: { ...L_NOON, color: '#ffe0b0', dir: [0.3, 0.8, 0.7], int: 2.6 },
    build(g) { const mia = mk(CAST.mia, 0.75); mia.place(0, 0, -2, 0); g.add(mia.root); const pic = canvasTex(256, 256, (c2, w, h) => drawMiaSun(c2, w, h, 1)); const pp = plane(1.8, 1.8, pic); g.add(pp); return { mia, pp }; },
    update(t, s, c) {
      OV.rain = 0; lampsUpdate(t, 0); OV.storm = 0; OV.clouds = 0;
      const up = easeOut(seg(t, 0.2, 0.6));
      s.mia.pose({ head: [-0.45, 0, 0], rArm: [lerp(-0.2, -2.4, up), 0, 0.2] }); s.mia.face(t > c.w(25, 8) ? 'happy' : 'deadpan');
      s.pp.position.set(1.3, lerp(2.5, 5.4, up), -1.6); s.pp.rotation.set(-0.5, 0, 0);
      c.cam(lerpV([0.4, 2.0, 3.2], [0.4, 2.2, 2.6], seg(t, 0, c.d)), [0.6, 4.4, -2], 50);
    },
    events: () => [[0.2, 'paper_slide'], [0.3, 'sparkle']],
  });

  // ---- 26: the reveal — the glowing kid on our roof, purple hoodie, smiling and waving
  shot({
    line: 26, set: 'poor', light: { ...L_NOON, color: '#ffe0b0', dir: [0.3, 0.8, 0.7], int: 2.6 },
    build(g) {
      const kid = sunKid(CAST.sunkidHoodie); kid.place(1.5, 8.6, -12, 0); g.add(kid.root);
      const me = mk(CAST.me); me.place(-1.8, 8.6, -12.5, 0.15); g.add(me.root);
      const mia = mk(CAST.mia, 0.75); mia.place(0, 0, -2, Math.PI); g.add(mia.root);
      return { kid, me, mia };
    },
    update(t, s, c) {
      OV.rain = 0; lampsUpdate(t, 0); OV.storm = 0; OV.clouds = 0;
      const wv = Math.sin(t * 9);
      s.kid.pose({ ...SIT, rArm: [-2.9, 0, 0.2 + wv * 0.35], lArm: [-0.4, 0, 0.2], head: [0.15, 0.1 * wv, 0] }); s.kid.face('happy');
      s.me.pose({ ...SIT, lArm: [-0.6, 0, 0.2], rArm: [-0.6, 0, -0.2], head: [0.15, 0.3, 0] }); s.me.face('happy');
      s.mia.pose({ rArm: [-2.9, 0, -0.2 - wv * 0.35], head: [-0.5, 0, 0] }); s.mia.face('happy');
      const k = easeIO(seg(t, 0, 3.0));
      c.cam(lerpV([0.5, 1.5, 4.5], [0, 6.5, 22], k), lerpV([0.5, 9, -12], [0, 8, -12], k), lerp(46, 50, k));
      pushGlow([1.5, 12, -12], 520, 0.8, '255,226,140');
      OV.black = seg(t, c.d - 0.9, c.d - 0.1);
    },
    events: () => [[0.1, 'sparkle'], [1.0, 'kids_laugh'], [0.0, 'birds', { dur: 5 }]],
  });
}

// ======================================================================
// CAPTIONS
// ======================================================================
const HI = { SUN: '#ffd23f', SUNLIGHT: '#ffd23f', SUNRISE: '#ffb347', NOON: '#ffd23f', DARK: '#7a8cff', MIA: '#ff8fd0', PURPLE: '#b57bff', FACE: '#b57bff', GOLDMAN: '#ffc400', "GOLDMAN'S": '#ffc400', "GOLDMANS'": '#ffc400', TOWER: '#ffc400', JAR: '#9fe8ff', KID: '#fff1a8', CHAINED: '#c0c6cc', GOLDEN: '#ffc400', MELTING: '#ff8a1a', BABY: '#fff1a8', GLOWED: '#fff1a8', '1952': '#ffc400', HIM: '#ff5a5a', CRY: '#8fe0ff', RAINS: '#8fe0ff', RAINING: '#8fe0ff', ALARMS: '#ff3b3b', PRODUCT: '#ff3b3b', CHAIN: '#c0c6cc', BLACK: '#8a8a8a', RIGHT: '#ff8fd0', GLOWING: '#fff1a8', HOODIE: '#b57bff', SMILE: '#ffd23f', BILL: '#ff5a5a', LOOKED: '#ffffff', SEVEN: '#ff8fd0', ONCE: '#ff8fd0', HOTTER: '#ff8a1a', 'NINETY-NINE': '#ffc400', MIDNIGHT: '#7a8cff' };
let WORDS = [];
function drawCaption(gt) { if (window.NOCAP) return;
  let wd = null;
  for (let i = 0; i < WORDS.length; i++) { const w = WORDS[i]; const next = WORDS[i + 1]; const end = next && next[1] - w[2] < 0.6 ? next[1] : w[2] + 0.35; if (gt >= w[1] - 0.03 && gt < end) { wd = w; break; } }
  if (!wd) return;
  const txt = wd[0].replace(/["“”]/g, '').replace(/[.,:?]+$/g, '').toUpperCase();
  const fg = HI[txt] || '#ffffff';
  const age = gt - wd[1];
  const sc = age < 0.1 ? lerp(1.35, 1, easeOut(Math.max(0, age) / 0.1)) : 1;
  cg.save(); cg.translate(W / 2, H * 0.64); cg.scale(sc, sc); cg.rotate(-0.025);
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
  let g2 = null; if (sh.split) { g2 = new THREE.Group(); sets[sh.split].add(g2); groups.push([sh.split, g2]); }
  const state = sh.build(g, g2);
  cur = { shot: sh, state, groups };
}
function ctxFor(sh) {
  const off = OFF[sh.set];
  return { d: sh.end - sh.start, w: (line, idx) => gw(line, idx) - sh.start, vo: (line) => lineOf(line).voStart - sh.start, cam: (p, l, fov, roll) => camSet(off, p, l, fov, roll) };
}
let skyKey = '', cloudK = -1;
function envFor(k) {
  const e = ENV[k];
  const bg = (OV.bg && k === cur.shot.set) ? OV.bg : e.bg;
  scene.background = e.city ? null : new THREE.Color(bg); scene.environmentIntensity = e.env ?? 0.3;
  scene.fog = e.fog ? new THREE.Fog((OV.fog && k === cur.shot.set) ? OV.fog : e.fog[0], e.fog[1], e.fog[2]) : null;
  for (const s of Object.keys(OFF)) sets[s].visible = s === k || (e.city && ENV[s].city);
  sets.sky.visible = !!e.city;
  if (e.city) {
    const all = OV.nightAll ?? (cur.shot.set === 'poor'); const key = OV.storm.toFixed(3) + '|' + OV.skyDark.toFixed(3) + all; if (key !== skyKey) { skyPaint(sets.sky, OV.storm, OV.skyDark, all); skyKey = key; }
    if (OV.clouds !== cloudK) { cloudK = OV.clouds; sets.clouds.visible = OV.clouds > 0.02; const cs = OV.clouds > 0.5; sets.clouds.traverse((o) => { if (o.isMesh) o.castShadow = cs; }); }
  }
}
function sceneFx(k, gt) {
  if (k === 'poor' || k === 'rich') { const fb = sets.fireBarrel.userData; const f = 0.8 + 0.2 * noise1(gt * 11, 4); fb.f.scale.set(1, f, 1); fb.pl.intensity = 25 * f; }
  if (k === 'rich') sets.rain.visible = false;
  if (k === 'poor') { sets.rain.visible = OV.rain > 0.02; sets.rain.material.opacity = 0.45 * OV.rain; const cp = camera.position; rainUpdate(sets.rain, gt, [cp.x - OFF.poor[0], Math.max(0, cp.y - 15), cp.z - OFF.poor[2] - 20], OV.rainSpeed); }
  if (k === 'tower' && sets.sunDoors) sets.sunDoors.forEach(({ pv, sgn }) => { pv.rotation.y = sgn * 1.9 * OV.doors; });
  if (k === 'home') {
    redraw(sets.winTex, (g, w, h) => { g.fillStyle = '#0d1630'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,180,255,0.55)'; g.lineWidth = 2; const r = rng(3); for (let i = 0; i < 60; i++) { const x = r() * w, y = ((gt * 300 + r() * h * 3) % (h + 60)) - 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 26); g.stroke(); } });
    const f = 0.85 + 0.15 * noise1(gt * 9, 2); sets.candle.light.intensity = 30 * f; sets.candle.flame.scale.set(1, 1.8 * f, 1); sets.candle.halo.scale.setScalar(2.5 * f);
  }
}
function renderAt(gt) {
  resetOV();
  const sh = shotAt(gt); ensure(sh);
  const c = ctxFor(sh);
  const lt = gt - sh.start;
  sh.update(lt, cur.state, c);
  const L = sh.light2 ? sh.light2(lt, c) : (sh.light || {});
  cg.clearRect(0, 0, W, H);
  if (OV.split) {
    const sp = OV.split, xs = Math.round(sp.x);
    renderer.setScissorTest(true);
    [[sh.set, sp.a, 0, xs, L], [sp.b.set, sp.b, xs, W - xs, sp.b.light]].forEach(([k, o, x0, ww, lt2]) => {
      envFor(k); lightSet(OFF[k], lt2); camera.aspect = ww / H; camera.updateProjectionMatrix();
      camSet(OFF[k], o.cam[0], o.cam[1], o.cam[2]); camera.aspect = ww / H; camera.updateProjectionMatrix();
      sceneFx(k, gt);
      renderer.setViewport(x0, 0, ww, H); renderer.setScissor(x0, 0, ww, H); renderer.render(scene, camera);
    });
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
    cg.drawImage(canvas, 0, 0);
    cg.fillStyle = '#ffffff'; cg.fillRect(xs - 5, 0, 10, H);
    // labels
    [['RICH SIDE', xs / 2, '#ffd23f'], ['OUR SIDE', xs + (W - xs) / 2, '#9fb8ff']].forEach(([txt, x, fc]) => { cg.save(); cg.font = '64px "Luckiest Guy"'; cg.textAlign = 'center'; cg.lineJoin = 'round'; cg.lineWidth = 14; cg.strokeStyle = '#000'; cg.strokeText(txt, x, 300); cg.fillStyle = fc; cg.fillText(txt, x, 300); cg.restore(); });
  } else {
    envFor(sh.set); lightSet(OFF[sh.set], L); sceneFx(sh.set, gt);
    renderer.render(scene, camera);
    cg.drawImage(canvas, 0, 0);
  }
  if (OV.wobble > 0) { const k = OV.wobble; for (let y = 0; y < H; y += 40) { const dx = Math.sin(y * 0.02 + gt * 12) * 5 * k; cg.drawImage(comp, 0, y, W, 40, dx, y, W, 40); } }
  if (OV.tint && OV.tintA > 0) { cg.globalAlpha = OV.tintA; cg.fillStyle = OV.tint; cg.fillRect(0, 0, W, H); cg.globalAlpha = 1; }
  // glows (projected)
  if (!OV.split) OV.glows.forEach(({ p, r, a, c: cc }) => {
    const off = OFF[sh.set]; const v = new THREE.Vector3(p[0] + off[0], p[1] + off[1], p[2] + off[2]).project(camera); if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
    cg.save(); cg.globalCompositeOperation = 'lighter'; const g = cg.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${cc},${0.9 * a})`); g.addColorStop(0.35, `rgba(${cc},${0.35 * a})`); g.addColorStop(1, `rgba(${cc},0)`); cg.fillStyle = g; cg.fillRect(x - r, y - r, r * 2, r * 2); cg.restore();
  });
  const vg = cg.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.34)'); cg.fillStyle = vg; cg.fillRect(0, 0, W, H);
  if (OV.flash > 0) { cg.fillStyle = `rgba(${OV.flashCol},${Math.min(1, OV.flash)})`; cg.fillRect(0, 0, W, H); }
  if (OV.labels && !window.NOCAP) OV.labels.forEach(([txt, x, y, fc, a]) => { cg.save(); cg.globalAlpha = a; cg.font = '86px "Luckiest Guy"'; cg.textAlign = 'center'; cg.lineJoin = 'round'; cg.lineWidth = 18; cg.strokeStyle = '#000'; cg.strokeText(txt, x, y); cg.fillStyle = fc; cg.fillText(txt, x, y); cg.restore(); });
  if (OV.title) { cg.save(); cg.globalAlpha = OV.title.a; cg.font = '72px "Luckiest Guy"'; cg.textAlign = 'center'; cg.lineJoin = 'round'; cg.lineWidth = 16; cg.strokeStyle = '#000'; cg.strokeText(OV.title.txt, W / 2, 260); cg.fillStyle = '#9fb8ff'; cg.fillText(OV.title.txt, W / 2, 260); cg.restore(); }
  if (OV.black > 0) { cg.fillStyle = `rgba(0,0,0,${Math.min(1, OV.black)})`; cg.fillRect(0, 0, W, H); }
  drawCaption(gt);
}

// ======================================================================
async function init() {
  const ff = new FontFace('Luckiest Guy', 'url(/node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2)');
  document.fonts.add(await ff.load());
  TL = await (await fetch('/timeline.json')).json();
  WORDS = TL.lines.flatMap((l) => l.words);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; }
  sets = buildSets(scene);
  defineShots();
  S.forEach((s) => { const L = lineOf(s.line); s.start = s.startWord != null ? L.words[s.startWord][1] - 0.04 : L.shotStart; });
  S.sort((a, b) => a.start - b.start);
  for (let i = 0; i < S.length - 1; i++) S[i].end = S[i + 1].start;
  S[S.length - 1].end = lineOf(S[S.length - 1].line).shotEnd;
  window.TOTAL = S[S.length - 1].end;
  const ev = [];
  S.forEach((s) => {
    if (!s.events) return;
    const w = (line, idx) => gw(line, idx) - s.start, vo = (line) => lineOf(line).voStart - s.start;
    s.events(w, vo, s.end - s.start).forEach(([lt, name, o]) => ev.push({ t: +(s.start + lt).toFixed(3), name, ...(o || {}) }));
  });
  window.EVENTS = ev.sort((a, b) => a.t - b.t);
  window.SHOTS = S.map((s) => ({ line: s.line, set: s.set, start: s.start, end: s.end }));
  window.DBG = { sets, scene, sun, hemi, fill, renderer };
  window.READY = true;
}
window.renderFrame = (i) => { renderAt(i / FPS); return comp.toDataURL('image/jpeg', 0.93); };
window.renderTime = (t) => { renderAt(t); return comp.toDataURL('image/jpeg', 0.9); };
init().catch((e) => { window.ERR = String(e.stack || e); });
