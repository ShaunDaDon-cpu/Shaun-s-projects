import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { THREE, seg, lerp, lerpV, easeIO, easeOut, easeIn, backOut, rng, noise1, rbox, mat, at, canvasTex, redraw, plane } from './core.js';
import { OFF, buildSets, CAST, npcCfg, momCfg, mk, halo, glowTex, textTex, M, drawTV, drawClockFace, drawOutside, drawWindow, cakeTall, cupcake, giftBox, sneaker, phoneM, bike, purse, tape, remote, carKeys, memJar, truck, receiptTex } from './sets.js';

const W = 1080, H = 1920, FPS = 60;
const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const comp = document.createElement('canvas'); comp.width = W; comp.height = H; document.body.appendChild(comp);
const cg = comp.getContext('2d');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 3000);
const hemi = new THREE.HemisphereLight('#ffffff', '#b9a68e', 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);
const fill = new THREE.DirectionalLight('#cfe3ff', 0.6); scene.add(fill); scene.add(fill.target);


let sets, TL;
const ENV = { home: { bg: '#000000', env: 0.3 }, bella: { bg: '#ffe6f2', env: 0.5 }, agency: { bg: '#8fd0ff', env: 0.45 } };
const L_DAY = { dir: [0.5, 1, 0.3], color: '#fff1d6', int: 1.2, hemi: 1.1, sky: '#fff3e0', ground: '#8a6a4a', fill: 0.4, s: 24 };
const L_NIGHT = { dir: [-0.4, 1, 0.5], color: '#8aa0ff', int: 0.35, hemi: 0.42, sky: '#8a9aff', ground: '#3a2a2a', fill: 0.2, s: 24 };
const L_BEL = { dir: [0.3, 1, 0.6], color: '#fff0f6', int: 1.4, hemi: 1.3, sky: '#fff0f8', ground: '#ffc0de', fill: 0.5, s: 28 };
const L_AG = { dir: [0.35, 1, 0.5], color: '#fff8fb', int: 1.7, hemi: 1.2, sky: '#ffffff', ground: '#e8d0dc', fill: 0.5, s: 45 };
// ---------- shot helpers ----------
let cur = null;
const S = [];
function lineOf(i) { return TL.lines[i - 1]; }
function gw(line, idx) { const w = lineOf(line).words; return w[Math.min(idx, w.length - 1)][1]; }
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
// keys = [[t, pos, look, fov, pos2?, look2?]]; cut=true -> hard cuts with drift to pos2/look2
function camPath(c, t, keys, cut = false, roll = 0) {
  let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  if (cut || a === b) { const drift = cut ? Math.min(1, (t - a[0]) / Math.max(0.01, (b === a ? c.d : b[0]) - a[0])) : 0; const p2 = a[4] || a[1], l2 = a[5] || a[2]; c.cam(lerpV(a[1], p2, easeIO(drift)), lerpV(a[2], l2, easeIO(drift)), a[3] || 42, roll); return i; }
  const k = easeIO(seg(t, a[0], b[0])); c.cam(lerpV(a[1], b[1], k), lerpV(a[2], b[2], k), lerp(a[3] || 42, b[3] || 42, k), roll); return i;
}
let OV;
function resetOV() { OV = { flash: 0, flashCol: '255,255,255', black: 0, glows: [], title: 0, vig: 0.3, night: 0, door: 0, clock: '7:00', tv: 'off', atv: 'ad', fade: [0, 0, 0, 0, 0, 0], broken: 0, release: 0 }; }
const SIT = { lLeg: [-1.57, 0, 0], rLeg: [-1.57, 0, 0] };
function pushGlow(p, r, a, c = '255,220,120') { OV.glows.push({ p, r, a, c }); }
const sparkle = (t, t0, p, r = 260, c = '255,230,140') => { const k = seg(t, t0, t0 + 0.08) * (1 - seg(t, t0 + 0.1, t0 + 0.6)); if (k > 0) pushGlow(p, r * (0.6 + 0.6 * k), k, c); };
function inHand(c, obj, side = 'r', off = [0, -2.05, 0.3]) { obj.position.set(...off); (side === 'r' ? c.rArm : c.lArm).add(obj); return obj; }
function faceCam(o) { o.parent.updateMatrixWorld(true); const wq = new THREE.Quaternion(); o.parent.getWorldQuaternion(wq); const dir = camera.position.clone().sub(o.getWorldPosition(new THREE.Vector3())); const m = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); o.quaternion.setFromRotationMatrix(m).premultiply(wq.invert()); }
// see-through: k=0 solid, k=1 invisible
function ghost(ch, k) {
  if (!ch.userData) ch.userData = {};
  if (!ch.userData.gm) { ch.userData.gm = []; ch.root.traverse((o) => { if (o.isMesh) { if (o.material !== ch.faceMat) o.material = o.material.clone(); o.material.transparent = true; ch.userData.gm.push(o.material); } }); }
  ch.userData.gm.forEach((m) => { m.opacity = 1 - k; m.depthWrite = k < 0.05; });
}
const talkF = (t, on, a = 'talk', b = 'neutral') => (on && Math.floor(t * 9) % 2 ? a : b);
const CUPOFF = [0, -1.95, 0.5];
// keep the cupcake upright on the palm whatever the arm angle
function cupUp(m, cup) { cup.rotation.x = -m.rArm.rotation.x; cup.visible = m.rArm.rotation.x < -0.6; }
function wp(o, set) { const v = new THREE.Vector3(); o.getWorldPosition(v); const f = OFF[set]; return [v.x - f[0], v.y - f[1], v.z - f[2]]; }
const facing = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);

// ======================================================================
function defineShots() {
  const HM = 'home', BE = 'bella', AG = 'agency';
  const ch = (g, k, x, y, z, ry = 0, s) => { const sc = s ?? (k === 'kai' ? 0.9 : k === 'bro' ? 0.72 : k === 'director' ? 1.05 : 1); const c = mk(typeof k === 'string' ? CAST[k] : k, sc); c.place(x, y, z, ry); g.add(c.root); return c; };
  const N = (o) => { OV.night = 1; return o; };
  const FADED = () => { OV.fade = [1, 1, 1, 1, 1, 1]; };
  const KY = 0.9 * 4.62, AY = 4.62; // head heights

  // 1 rule — kids meeting second moms in the Agency lobby
  shot({ line: 1, set: AG, light: L_AG,
    build(g) { const o = { p: [] }; [[-3.2, 4, 1], [3.4, -0.5, 2], [-2.6, -5.5, 3]].forEach(([x, z, i]) => { const kid = ch(g, npcCfg(i * 5), x - 1.3, 0, z, Math.PI / 2, 0.85); const sm = ch(g, { ...CAST.bella, shirt: ['#ff5ab0', '#9b6bd1', '#5ab0ff'][i - 1], pants: ['#ff5ab0', '#9b6bd1', '#5ab0ff'][i - 1], hairColor: ['#ffd86a', '#2a1a10', '#c0392b'][i - 1], skin: ['#f6d8bc', '#a8714c', '#f3c9a0'][i - 1] }, x + 1.3, 0, z, -Math.PI / 2); const gb = giftBox(['#ffd23f', '#5ab0ff', '#ff5ab0'][i - 1], 0.6); inHand(sm, gb, 'r', [0.2, -2.3, 0.5]); o.p.push({ kid, sm }); }); return o; },
    update(t, s, c) { s.p.forEach(({ kid, sm }, i) => { const h = 0.3 * Math.sin(t * 4 + i); kid.pose({ lArm: [-2.6 + h, 0, -0.3], rArm: [-2.6 - h, 0, 0.3], bob: Math.abs(Math.sin(t * 6 + i)) * 0.2 }).face('happy'); sm.pose({ rArm: [-1.2, 0, 0], lArm: [-0.4 - 0.2 * Math.sin(t * 3 + i), 0, -0.3] }).face('happy'); sparkle(t, 0.5 + i * 0.7, [sm.root.position.x, 4.5, sm.root.position.z], 200, '255,170,220'); });
      c.cam(lerpV([0.5, 7.0, 16.2], [0.4, 6.0, 10], easeIO(seg(t, 0, c.d))), [0, 4.0, -6], 50); },
    events: () => [[0, 'mus_A'], [0.5, 'twinkle'], [1.2, 'twinkle'], [1.9, 'twinkle']] });

  // 2 — 7 AM, cake taller than me
  shot({ line: 2, set: HM, light: L_DAY,
    build(g) { const o = {}; o.k = ch(g, 'kai', 9, 0, 3.4, Math.PI / 2); o.b = ch(g, 'bella', 17.3, 0, 4, -Math.PI / 2); o.cart = new THREE.Group(); o.cart.add(at(rbox(4.2, 1, 4.2, M('#ff8ac8'), 0.2), 0, 0.7, 0)); const ck = cakeTall(); ck.position.y = 1.2; o.cart.add(ck); g.add(o.cart); return o; },
    update(t, s, c) { const t7 = c.w(2, 4), tc = c.w(2, 8); OV.clock = t < t7 ? '6:59' : '7:00'; OV.door = easeOut(seg(t, t7, t7 + 0.5)); const ki = easeOut(seg(t, t7 + 0.2, tc));
      s.k.place(lerp(9, 11.2, seg(t, 0, t7)), 0, 3.0, Math.PI / 2 - 0.25).walk(t < t7 ? t * 6 : 0, t < t7 ? 0.4 : 0, { head: [t < tc ? 0 : -0.45, 0, 0] }).face(t < t7 ? 'blink' : 'shocked');
      s.cart.position.set(lerp(19.5, 13.6, ki), 0, 5.0); s.b.place(lerp(19.5, 15.6, ki), 0, 7.8 - 1.8 * ki, -Math.PI / 2 - 0.3).pose({ rArm: [-2.4, 0, 0.3] }).face('happy');
      if (t < tc) c.cam(lerpV([4.6, 5.6, -1.5], [6.2, 5.4, -0.6], seg(t, 0, tc)), [15.5, 5.2, 4], 42);
      else { c.cam(lerpV([7.6, 1.8, 10.0], [8.0, 1.6, 9.6], seg(t, tc, c.d)), [13.0, 4.6, 4.4], 52); sparkle(t, tc + 0.1, [13.6, 8.6, 5], 260); } },
    events: (w) => [[w(2, 4) - 0.05, 'chime'], [w(2, 4), 'door_open'], [w(2, 8), 'hit_low'], [w(2, 8) + 0.1, 'twinkle']] });

  // 3 — Miss Bella. Perfect hair. Perfect smile. Perfect everything.
  shot({ line: 3, set: HM, light: L_DAY,
    build(g) { return { b: ch(g, 'bella', 13.5, 0, 4, -Math.PI / 2), k: ch(g, 'kai', 8.6, 0, 2.2, Math.PI / 2 - 0.4) }; },
    update(t, s, c) { const th = c.w(3, 5), ts = c.w(3, 7), te = c.w(3, 9); OV.door = 1;
      s.k.pose({}).face('shocked');
      if (t < th) { s.b.pose({ rArm: [-0.6, 0, 0.6], lArm: [-0.2, 0, -1.0 + 0.1 * Math.sin(t * 3)] }).face('smug'); c.cam(lerpV([5.2, 4.8, 6.6], [5.8, 4.6, 6.0], seg(t, 0, th)), [13.5, 3.6, 4], 42); }
      else if (t < ts) { const f = seg(t, th, th + 0.5); s.b.pose({ head: [0, 0, 0.35 * Math.sin(f * Math.PI)], lArm: [-2.8, 0, -0.3] }).face('happy'); c.cam([7.6, 5.8, 3.0], [13.5, 5.0, 4], 40); sparkle(t, th + 0.25, [13.4, 6.0, 3.6], 240); }
      else if (t < te) { s.b.pose({ rArm: [-0.3, 0, 0.3] }).face('happy'); c.cam(lerpV([7.8, 4.7, 4.0], [8.2, 4.7, 4.0], seg(t, ts, te)), [13.5, 4.5, 4], 40); sparkle(t, ts + 0.2, [13.0, 4.45, 3.9], 180, '255,255,255'); }
      else { const k = backOut(seg(t, te, te + 0.4)); s.b.pose({ lArm: [-2.6 * k, 0, -0.5], rArm: [-2.6 * k, 0, 0.5], bob: 0.3 * k }).face('happy'); c.cam([6.0, 3.0, 4.8], [13.5, 4.2, 4], 46); for (let i = 0; i < 5; i++) sparkle(t, te + 0.1 + i * 0.12, [13.5 + Math.sin(i * 2) * 0.8, 3 + i * 0.9, 4 + Math.cos(i * 3) * 1.6], 200, '255,170,220'); } },
    events: (w) => [[w(3, 5) + 0.25, 'twinkle'], [w(3, 7) + 0.2, 'glint'], [w(3, 9) + 0.1, 'sparkle']] });

  // 4 — Bella: Happy birthday, sweetheart!
  shot({ line: 4, set: HM, light: L_DAY,
    build(g) { return { b: ch(g, 'bella', 13.6, 0, 4, -Math.PI / 2), k: ch(g, 'kai', 10.8, 0, 5.2, Math.PI / 2 - 0.3) }; },
    update(t, s, c) { const ta = c.w(4, 3); OV.door = 1; const talking = t < c.d - 0.3; s.k.pose({}).face(t < ta ? 'shocked' : 'happy');
      if (t < ta) { s.b.pose({ lArm: [-1.2, 0, -0.6], rArm: [-1.2, 0, 0.6], body: [0.2, 0, 0] }).face(talkF(t, talking, 'talk', 'happy')); c.cam([5.4, 6.2, -1.4], [13.6, 4.2, 4.2], 42); }
      else { const k = backOut(seg(t, ta, ta + 0.4)); s.b.pose({ lArm: [-2.6 * k, 0, -0.6], rArm: [-2.6 * k, 0, 0.6] }).face(talkF(t, talking, 'talk', 'happy')); c.cam(lerpV([7.6, 4.9, 7.0], [8.0, 4.8, 6.6], seg(t, ta, c.d)), [13.6, 4.2, 4], 44); for (let i = 0; i < 6; i++) sparkle(t, ta + 0.2 + i * 0.15, [12.8 + (i % 3) * 0.6, 3.5 + i * 0.6, 2.4 + (i % 2) * 3.2], 180, '255,190,230'); } },
    events: (w) => [[w(4, 3) + 0.2, 'sparkle']] });

  // 5 — shoes, phone, bike on the pedestal
  shot({ line: 5, set: BE, light: L_BEL,
    build(g) { const o = { k: ch(g, 'kai', -3.4, 0, 5.6, 0.7), b: ch(g, 'bella', 3.6, 0, 4.4, -0.8) }; o.sh = new THREE.Group(); const s1 = sneaker(); s1.position.x = -0.5; const s2 = sneaker(); s2.position.x = 0.5; o.sh.add(s1, s2); o.ph = phoneM(); o.bk = bike(); o.bk.rotation.y = Math.PI / 2; for (const x of [o.sh, o.ph, o.bk]) { g.add(x); x.visible = false; } return o; },
    update(t, s, c) { const t1 = c.w(5, 4), t2 = c.w(5, 7), t3 = c.w(5, 10);
      const show = (o, t0, y, sc = 1) => { o.visible = t >= t0 - 0.05; const k = backOut(seg(t, t0 - 0.05, t0 + 0.3)); o.scale.setScalar(Math.max(0.001, k * sc)); o.position.set(0, y, 2); o.rotation.y = (o === s.bk ? Math.PI / 2 + t * 0.6 : o === s.ph ? 0.4 * Math.sin(t * 2) : t * 0.8); };
      s.sh.visible = s.ph.visible = s.bk.visible = false;
      if (t < t2 - 0.05) show(s.sh, t1, 1.25, 1.4); else if (t < t3 - 0.05) show(s.ph, t2, 2.4, 1.3); else show(s.bk, t3, 1.2, 1.1);
      const jump = Math.abs(Math.sin(t * 7)) * 0.5 * seg(t, t1, t1 + 0.2);
      s.k.place(-3.4, jump, 5.6, 0.7).pose({ lArm: [-2.6 * seg(t, t1, t1 + 0.2), 0, -0.4], rArm: [-2.6 * seg(t, t1, t1 + 0.2), 0, 0.4] }).face(t < t1 ? 'shocked' : 'happy');
      s.b.pose({ lArm: [-1.5, 0, -0.5], rArm: [-0.3, 0, 0.3] }).face('happy');
      if (t < t1 - 0.05) c.cam(lerpV([0, 9.0, 24], [0, 8.0, 20], seg(t, 0, t1)), [0, 3.6, -4], 46);
      else if (t < t2 - 0.05) { c.cam([2.8, 3.4, 8.6], [0, 1.8, 2], 40); sparkle(t, t1 + 0.05, [0, 2.2, 2], 260); }
      else if (t < t3 - 0.05) { c.cam([-1.8, 3.8, 7.2], [0, 2.5, 2], 40); sparkle(t, t2 + 0.05, [0, 2.6, 2], 260); }
      else { c.cam(lerpV([8.5, 5.6, 14.0], [8.0, 5.2, 13.0], seg(t, t3, c.d)), [-0.8, 2.6, 3], 44); sparkle(t, t3 + 0.05, [0, 2.5, 2], 320); } },
    events: (w) => [[w(5, 4), 'pop'], [w(5, 4) + 0.05, 'sparkle'], [w(5, 7), 'pop'], [w(5, 7) + 0.05, 'sparkle'], [w(5, 10), 'pop'], [w(5, 10) + 0.05, 'sparkle']] });

  // 6 — real mom works two jobs; home at midnight with a gas-station cupcake
  shot({ line: 6, set: HM, light: L_NIGHT,
    build(g) { const o = { m: ch(g, 'mom', -11.9, 0.25, 4, Math.PI / 2), m2: ch(g, 'mom', 17, 0, 4, -Math.PI / 2) }; o.cup = cupcake(); inHand(o.m2, o.cup, 'r', CUPOFF); o.vest = new THREE.Group(); o.vest.add(at(rbox(1.8, 2.2, 0.3, M('#ffd23f'), 0.1), 0, 0, 0)); o.vest.add(at(rbox(1.84, 0.25, 0.34, M('#e8e8e8', { emissive: '#ffffff', emissiveIntensity: 0.4 }), 0.03), 0, -0.4, 0)); o.vest.position.set(-5.0, 3.6, 4); o.vest.rotation.y = Math.PI / 2; g.add(o.vest); o.bills = new THREE.Group(); for (let i = 0; i < 4; i++) o.bills.add(at(rbox(0.8, 0.02, 1.1, M('#ffffff'), 0.01), -7.6 + i * 0.4, 3.14 + i * 0.01, 4.6 - i * 0.5, 0, i * 0.4, 0)); g.add(o.bills); return o; },
    update(t, s, c) { N(); const ts = c.w(6, 6), tc = c.w(6, 13); OV.clock = '12:00';
      s.m.pose({ ...SIT, body: [0.45, 0, 0], head: [0.35, 0, 0], lArm: [-1.55, 0, 0.45], rArm: [-1.55, 0, -0.45] }).face('blink');
      if (t < ts) { s.m2.root.visible = false; c.cam(lerpV([-2.6, 6.4, 11.0], [-3.2, 6.0, 10.2], seg(t, 0, ts)), [-8.8, 3.0, 4], 44); }
      else { s.m2.root.visible = true; OV.door = easeOut(seg(t, ts, ts + 0.5)) * (1 - seg(t, tc, tc + 0.4)); const kw = seg(t, ts + 0.2, tc); s.m2.place(lerp(17.6, 14.0, kw), 0, 4, -Math.PI / 2).walk(kw < 1 ? t * 4 : 0, kw < 1 ? 0.35 : 0, { rArm: [lerp(0.45, -1.5, backOut(seg(t, tc + 0.15, tc + 0.6))), 0, 0], head: [0.15, 0, 0] }).face(t > tc + 0.3 ? 'hopeful' : 'sad'); cupUp(s.m2, s.cup); if (t > tc) sparkle(t, tc + 0.45, wp(s.cup, HM), 200);
        s.cup.userData.flame.scale.set(1, 1.6 + 0.3 * Math.sin(t * 30), 1);
        if (t < tc) c.cam([5.6, 4.8, 0.6], [15, 4.0, 4.4], 42); else { const hp = wp(s.cup, HM); c.cam(lerpV([hp[0] - 5.2, hp[1] + 1.2, hp[2] + 0.6], [hp[0] - 4.6, hp[1] + 1.1, hp[2] + 0.5], seg(t, tc, c.d)), [hp[0], hp[1] + 1.0, hp[2]], 42); pushGlow([hp[0], hp[1] + 0.95, hp[2]], 110 + 10 * Math.sin(t * 25), 0.8, '255,200,110'); } } },
    events: (w) => [[0, 'mus_B'], [w(6, 6) - 0.05, 'door_open'], [w(6, 7), 'steps', { dur: 1.4 }]] });

  // 7 — I didn't even say thank you
  shot({ line: 7, set: HM, light: L_NIGHT,
    build(g) { const o = { k: ch(g, 'kai', 2.4, 1.25, -8.6, 0), m: ch(g, 'mom', 3.6, 0, -4.4, Math.PI - 0.3) }; o.ph = phoneM(); o.ph.scale.setScalar(0.8); inHand(o.k, o.ph, 'r', [-0.3, -1.7, 0.6]); o.ph.rotation.x = 0.9; o.cup = cupcake(); inHand(o.m, o.cup, 'r', CUPOFF); return o; },
    update(t, s, c) { N(); OV.fade = [0, 0, 0, 0, 0, 0]; const ts = c.w(7, 3); s.k.pose({ ...SIT, rArm: [-1.1, 0, 0.25], lArm: [-1.0, 0, -0.2], head: [0.4, 0, 0] }).face('neutral'); pushGlow([2.4, 3.9, -7.8], 90, 0.5, '120,180,255');
      const dn = seg(t, ts, ts + 0.6); s.m.pose({ rArm: [-1.5 + 0.8 * dn, 0, 0] }).face(t < ts ? 'hopeful' : 'sad'); cupUp(s.m, s.cup); s.cup.visible = true;
      if (t < ts) { s.k.root.visible = true; c.cam([12.0, 5.2, -5.8], [2.9, 3.4, -6.5], 54); } else { s.k.root.visible = false; c.cam(lerpV([1.4, 4.9, -10.4], [1.6, 4.8, -10.0], seg(t, ts, c.d)), [3.6, 4.4, -4.4], 42); } },
    events: (w) => [[w(7, 3), 'sting_soft']] });

  // 8 — every day at Miss Bella's
  shot({ line: 8, set: BE, light: L_BEL,
    build(g) { const o = { k: ch(g, 'kai', -1.6, 1.25, -9.1, 0), b: ch(g, 'bella', 1.8, 1.1, -9.1, 0) }; o.pc = new THREE.Group(); o.pc.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 1.0, 12), M('#e8423f')), 0, 0, 0)); for (let i = 0; i < 8; i++) o.pc.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 4), M('#fff6d8')), Math.sin(i) * 0.3, 0.55, Math.cos(i * 2) * 0.3)); o.pc.position.set(0.1, 2.9, -8.4); g.add(o.pc); return o; },
    update(t, s, c) { const tm = c.w(8, 6); const l = Math.abs(Math.sin(t * 5)); s.k.pose({ ...SIT, body: [-0.15 * l, 0, 0], lArm: [-1.2, 0, 0], rArm: [-1.2 - 0.4 * l, 0, 0] }).face('happy'); s.b.pose({ ...SIT, lArm: [-2.2, 0, -0.3 - 0.3 * l], rArm: [-0.3, 0, 0.3] }).face('happy');
      if (t < tm) c.cam(lerpV([9.5, 5.6, 2.5], [8.0, 5.2, 0.5], seg(t, 0, tm)), [-1, 3.6, -9], 44); else { const k = easeOut(seg(t, tm, tm + 0.5)); s.b.place(1.8 - 1.4 * k, 1.1, -9.1, -0.9 * k).pose({ ...SIT, lArm: [-1.6 * k, 0, -0.6], rArm: [-1.6 * k, 0, 0.6] }); c.cam([1.6, 5.4, -0.8], [-0.2, 4.0, -9], 42); sparkle(t, tm + 0.3, [0, 5.2, -8.6], 260, '255,170,220'); } },
    events: () => [[0, 'mus_C'], [0.4, 'giggle']] });

  // 9 — Mom started forgetting things
  shot({ line: 9, set: HM, light: L_DAY,
    build(g) { const o = { m: ch(g, 'mom', -11.2, 0, 0.4, Math.PI / 2) }; o.mug = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 12), M('#e8423f')); inHand(o.m, o.mug, 'l', [0, -2.15, 0.35]); return o; },
    update(t, s, c) { FADED(); OV.fade = [0, 0, 0, 0, 0, 0]; s.m.pose({ rArm: [-2.6, 0, 0.5], lArm: [-1.1, 0, 0], head: [0, 0.4 * Math.sin(t * 1.6), 0.08] }).face(Math.floor(t * 2) % 3 === 2 ? 'blink' : 'sad'); pushGlow([-11.2, 6.8, 0.4], 120 * (0.8 + 0.2 * Math.sin(t * 4)), 0.35, '200,200,255');
      c.cam(lerpV([0.0, 5.6, 3.2], [-2.0, 5.2, 2.4], easeIO(seg(t, 0, c.d))), [-11.2, 4.0, 0.4], 42); },
    events: () => [[0, 'mus_D'], [0.2, 'wobble']] });

  // 10 — her keys / her shifts / my birthday
  shot({ line: 10, set: HM, light: L_DAY,
    build(g) { const o = { m: ch(g, 'mom', -8.6, 0, 0.6, 0.2), k: ch(g, 'kai', -13.6, 0, 8.9, facing([-13.6, 8.9], [-12.6, 5.0])) }; o.keys = carKeys(); o.keys.position.set(-7.8, 3.22, 4.4); o.keys.rotation.x = -Math.PI / 2; g.add(o.keys); return o; },
    update(t, s, c) { const t2 = c.w(10, 2), t3 = c.w(10, 4);
      if (t < t2) { s.k.root.visible = false; s.m.place(-8.6, 0, 0.6, 0.2 + 0.5 * Math.sin(t * 3)).pose({ lArm: [-0.4, 0, -0.5], rArm: [-0.4, 0, 0.5], head: [0.2, 0, 0] }).face('scared'); c.cam([-3.0, 6.4, 10.6], [-8.2, 3.2, 3.0], 44); sparkle(t, 0.3, [-7.8, 3.3, 4.4], 140); }
      else if (t < t3) { c.cam(lerpV([-12.2, 6.4, 7.4], [-12.6, 6.4, 7.4], seg(t, t2, t3)), [-15.9, 6.4, 7.4], 38); }
      else { s.k.root.visible = true; s.k.pose({ rArm: [-1.6, 0, -0.3] }).face('sad'); s.m.place(-12.6, 0, 5.0, facing([-12.6, 5.0], [-5.6, 9.6])).pose({ lArm: [-0.4, 0, -0.7], rArm: [-0.4, 0, 0.7] }).face('deadpan'); c.cam([-5.6, 5.8, 9.6], [-14.0, 4.6, 6.8], 46); } },
    events: (w) => [[0.3, 'jingle'], [w(10, 2), 'buzz'], [w(10, 4) + 0.2, 'sting_soft']] });

  // 11 — one night, she looked right at me
  shot({ line: 11, set: HM, light: L_NIGHT,
    build(g) { return { m: ch(g, 'mom', -1.6, 1.1, -8.6, 0), k: ch(g, 'kai', 2.4, 0, -4.4, Math.PI - 0.6) }; },
    update(t, s, c) { N(); FADED(); OV.fade = [0, 0, 0, 0, 0, 0]; const k = easeIO(seg(t, 0.3, c.d * 0.8)); s.m.pose({ ...SIT, head: [0, 0.5 * k, 0] }).face('deadpan'); s.k.pose({}).face('neutral');
      c.cam(lerpV([-1.6, 5.8, 2.0], [-1.5, 5.2, -2.4], easeIO(seg(t, 0, c.d))), [-1.6, 4.2, -8.6], 42); },
    events: () => [[0.1, 'drone', { dur: 2.0 }]] });

  // 12 — Mom: what's your name again?
  shot({ line: 12, set: HM, light: L_NIGHT,
    build(g) { return { m: ch(g, 'mom', -1.6, 1.1, -8.6, 0.5), k: ch(g, 'kai', 1.4, 0, -4.4, facing([1.4, -4.4], [-1.6, -8.6])) }; },
    update(t, s, c) { N(); const tw = c.w(12, 2); s.m.pose({ ...SIT, head: [0, 0, 0.15] }).face(talkF(t, t < c.d - 0.4, 'talk', 'hopeful')); s.k.pose({}).face(t < tw + 0.3 ? 'neutral' : 'shocked');
      if (t < tw) c.cam([-0.6, 5.0, -3.2], [-1.4, 4.2, -8.6], 40); else { c.cam(lerpV([-1.6, 4.5, -8.6], [-1.4, 4.4, -8.2], seg(t, tw, c.d)), [1.4, 4.0, -4.4], 40); } },
    events: (w) => [[w(12, 2) + 0.3, 'hit_low']] });

  // 13 — receipt in her purse
  shot({ line: 13, set: HM, light: L_NIGHT,
    build(g) { const o = { k: ch(g, 'kai', -8.0, 0, 7.4, Math.PI) }; o.pu = purse(); o.pu.position.set(-8.5, 3.12, 3.8); g.add(o.pu); o.rTex = receiptTex(); o.r = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), new THREE.MeshStandardMaterial({ map: o.rTex, roughness: 0.9, side: THREE.DoubleSide })); g.add(o.r); return o; },
    update(t, s, c) { N(); const tr = c.w(13, 7), tm = c.w(13, 11);
      if (t < tr) { const k = easeOut(seg(t, c.w(13, 3), tr)); s.k.root.visible = true; s.k.pose({ rArm: [-1.5 - 0.5 * k, 0, 0.2] }).face('focus'); s.r.position.set(lerp(-8.5, -8.0, k), lerp(3.6, 5.0, k), lerp(3.8, 5.4, k)); s.r.rotation.set(-0.3, Math.PI, 0); s.r.scale.setScalar(0.4 + 0.3 * k); c.cam([-4.2, 7.8, -0.6], [-8.2, 3.6, 4.8], 44); }
      else { s.k.root.visible = false; s.r.position.set(-8, 4.5, 4.5); s.r.rotation.set(0, 0, 0.04 * Math.sin(t)); s.r.scale.setScalar(1); const z = easeIO(seg(t, tm - 0.2, tm + 0.4)); c.cam([-8 + 0.05 * Math.sin(t * 2), lerp(4.6, 3.95, z), lerp(8.4, 7.5, z)], [-8, lerp(4.5, 3.9, z), 4.5], 40); if (t > tm) pushGlow([-8, 3.65, 4.6], 200, 0.35 * (0.7 + 0.3 * Math.sin(t * 8)), '255,60,60'); } },
    events: (w) => [[w(13, 3), 'paper'], [w(13, 7), 'whoosh_small'], [w(13, 11), 'hit_low']] });

  // 14 — every gift... Mom paid with a memory of me (photos fade)
  shot({ line: 14, set: HM, light: L_DAY,
    build(g) { const o = {}; o.bk = bike(); o.bk.position.set(9.5, 0, -6.5); o.bk.rotation.y = 0.4; g.add(o.bk); o.ph = phoneM(); o.ph.position.set(3.0, 2.75, -8.8); o.ph.rotation.x = -Math.PI / 2; g.add(o.ph); o.sh = new THREE.Group(); const a = sneaker(), b = sneaker(); a.position.x = -0.5; b.position.x = 0.5; o.sh.add(a, b); o.sh.position.set(6.4, 0, -6); g.add(o.sh); return o; },
    update(t, s, c) { const tm = c.w(14, 6), te = c.w(14, 13) + 0.4; const cols = [[0, 3], [1, 4], [2, 5]];
      OV.fade = [0, 0, 0, 0, 0, 0]; cols.forEach((cc, i) => { const t0 = lerp(tm + 0.3, te, i / 3), t1 = lerp(tm + 0.3, te, (i + 1) / 3); cc.forEach((pi) => { OV.fade[pi] = easeIO(seg(t, t0, t1)); }); });
      if (t < tm) { c.cam(lerpV([12, 4.4, 2], [10, 4.0, 0.5], seg(t, 0, tm)), [5.5, 2.2, -7.5], 44); [s.bk, s.ph, s.sh].forEach((o, i) => sparkle(t, 0.3 + i * 0.5, [o.position.x, o.position.y + 1.5, o.position.z], 200)); }
      else { const k = easeIO(seg(t, tm, c.d)); const x = lerp(-3.4, 5.2, k); c.cam([x, 7.0, -4.6], [x, 7.0, -11.8], 44); PXg.forEach(([px, py], i) => { const f = OV.fade[i]; if (f > 0.05 && f < 0.95) for (let j = 0; j < 3; j++) pushGlow([px + Math.sin(t * 7 + j * 2 + i) * 0.9, py + (f * 3 + j) % 1.6 - 0.8, -11.6], 50, 0.6 * Math.sin(f * Math.PI), '255,255,255'); }); } },
    events: (w) => [[w(14, 6) + 0.3, 'shimmer', { dur: 2.6 }]] });
  const PXg = [[-3.4, 8.4], [0.9, 8.6], [5.2, 8.4], [-3.4, 5.6], [0.9, 5.8], [5.2, 5.6]];

  // 15 — ran to the Agency
  shot({ line: 15, set: AG, light: L_AG,
    build(g) { return { k: ch(g, 'kai', 0, 0, 44, Math.PI) }; },
    update(t, s, c) { const z = lerp(46, 21, seg(t, 0, c.d)); s.k.place(0.6, 0, z, Math.PI).run(t * 11).face('fight'); c.cam([5.5, 5.2, z + 11], [0, 5.0, z - 10], 46); },
    events: () => [[0, 'mus_E'], [0, 'run', { dur: 1.7 }]] });

  // 16 — the Director smiled behind her desk
  shot({ line: 16, set: AG, light: L_AG,
    build(g) { return { d: ch(g, 'director', 0, 0, -13.0, 0), k: ch(g, 'kai', 2.6, 0, -6.4, Math.PI + 0.3) }; },
    update(t, s, c) { const ts = c.w(16, 2); s.d.pose({ lArm: [-1.25, 0, 0.35], rArm: [-1.25, 0, -0.35] }).face(t < ts ? 'deadpan' : 'smug'); s.k.pose({}).face('fight');
      c.cam(lerpV([0.4, 5.0, 2.5], [0.2, 4.9, -4.6], easeIO(seg(t, 0, c.d))), [0, 4.8, -13], 42); if (t > ts) sparkle(t, ts + 0.1, [0.25, 4.6, -12.3], 90, '255,255,255'); },
    events: (w) => [[w(16, 2) + 0.1, 'glint']] });

  // 17 — Director: every kid wants the better mom
  shot({ line: 17, set: AG, light: L_AG,
    build(g) { return { d: ch(g, 'director', 0, 0, -13.0, 0) }; },
    update(t, s, c) { const ty = c.w(17, 6); const tk = talkF(t, t < c.d - 0.3, 'talk', 'smug');
      if (t < ty) { s.d.pose({ rArm: [-1.6, 0, -0.2 + 0.2 * Math.sin(t * 3)], lArm: [-1.25, 0, 0.35] }).face(tk); c.cam([1.6, 5.0, -6.4], [0, 4.7, -13], 42); }
      else { const k = easeOut(seg(t, ty, ty + 0.4)); s.d.place(0, 0, -13 + 0.3 * k, 0).pose({ body: [0.15 * k, 0, 0], lArm: [-1.5, 0, 0.3], rArm: [-1.5, 0, -0.3] }).face(tk); c.cam(lerpV([0.8, 5.0, -6.4], [0.7, 4.9, -6.9], seg(t, ty, c.d)), [0, 4.6, -12.6], 40); } },
    events: () => [] });

  // 18 — only the one who paid can cancel
  shot({ line: 18, set: AG, light: L_AG,
    build(g) { const o = { d: ch(g, 'director', 0, 0, -13.0, 0), k: ch(g, 'kai', -1.8, 0, -6.6, facing([-1.8, -6.6], [0, -13])) }; o.j = memJar('#ffd23f'); o.j.position.set(0.9, 2.65, -10.2); g.add(o.j); return o; },
    update(t, s, c) { const ta = c.w(18, 7); const tk = talkF(t, t < c.d - 0.4, 'talk', 'smug'); s.k.pose({}).face('scared'); s.j.userData.orb.scale.setScalar(1 + 0.12 * Math.sin(t * 6));
      if (t < ta) { s.d.pose({ rArm: [-1.3, 0, 0.1], lArm: [-0.3, 0, 0.3] }).face(tk); c.cam([4.2, 5.0, -3.0], [0, 4.5, -13], 40); }
      else { s.d.pose({ rArm: [-1.9, 0, 0.35], lArm: [-0.3, 0, 0.3] }).face(tk); c.cam(lerpV([2.4, 3.8, -6.2], [2.2, 3.75, -6.6], seg(t, ta, c.d)), [0.9, 3.3, -10.2], 40); pushGlow([0.9, 3.1, -10.2], 220 * (0.9 + 0.1 * Math.sin(t * 6)), 0.6, '255,210,90'); } },
    events: (w) => [[w(18, 7), 'shimmer', { dur: 1.6 }], [w(18, 13) + 0.2, 'hit_low']] });

  // 19 — went home, grabbed every photo
  shot({ line: 19, set: HM, light: L_DAY,
    build(g) { const o = { k: ch(g, 'kai', 16, 0, 4, -Math.PI / 2) }; o.st = []; for (let i = 0; i < 7; i++) { const a = rbox(1.8, 0.32, 1.4, M(['#c0392b', '#2f6fd6', '#3dbf6a', '#ffd23f', '#9b6bd1', '#ff8a2a', '#22b5a5'][i]), 0.06); g.add(a); a.visible = false; o.st.push(a); } return o; },
    update(t, s, c) { FADED(); const tg = c.w(19, 4);
      if (t < tg) { OV.door = easeOut(seg(t, 0, 0.3)); const k = seg(t, 0, tg); s.k.place(lerp(16.5, 11, k), 0, 4, -Math.PI / 2).run(t * 11).face('fight'); s.st.forEach((a) => (a.visible = false)); c.cam([5.4, 5.0, 0.4], [13.5, 3.6, 4], 44); }
      else { OV.door = 1; s.k.place(-2.0, 0, -4.8, 0).pose({ lArm: [-1.4, 0, -0.1], rArm: [-1.4, 0, 0.1] }).face('fight'); const n = Math.floor(seg(t, tg, c.d - 0.2) * 7.99);
        s.st.forEach((a, i) => { a.visible = i < n || i === n; const pk = i === n ? easeOut(seg(t, tg + i * (c.d - tg - 0.2) / 8, tg + (i + 0.5) * (c.d - tg - 0.2) / 8)) : 1; a.position.set(lerp(1.5, -2.0, pk), lerp(7.5, 2.4 + i * 0.34, pk), lerp(-11, -3.6, pk)); a.rotation.set(0, 0.3 * Math.sin(i * 3) * (1 - pk), (1 - pk) * 2); });
        c.cam([-0.4, 5.6, 4.4], [-2.0, 3.4, -4.8], 42); } },
    events: (w) => { const e = [[0, 'door_open'], [0.1, 'run', { dur: 0.9 }]]; for (let i = 0; i < 7; i++) e.push([w(19, 4) + 0.15 + i * 0.25, 'pop']); return e; } });

  // 20 — brother grabbed the tapes, Grandpa grabbed truck keys
  shot({ line: 20, set: HM, light: L_DAY,
    build(g) { const o = { b: ch(g, 'bro', 1.2, 0, 9.0, facing([1.2, 9.0], [4.4, 3.8])), gp: ch(g, 'gramps', 14.2, 0, 4, -Math.PI / 2) }; o.tp = new THREE.Group(); for (let i = 0; i < 5; i++) { const tt = tape(['#ffffff', '#ffd23f', '#7ad8ff', '#ff8ac8', '#7dff7a'][i]); tt.position.y = i * 0.24; tt.rotation.y = 0.1 * Math.sin(i * 4); o.tp.add(tt); } inHand(o.b, o.tp, 'r', [0.6, -1.6, 0.9]); o.ky = carKeys(); o.ky.scale.setScalar(1.6); inHand(o.gp, o.ky, 'r', [0, -2.3, 0.2]); return o; },
    update(t, s, c) { FADED(); const tg = c.w(20, 8); OV.door = 1;
      if (t < tg) { s.gp.root.visible = false; s.b.pose({ rArm: [-1.5, 0, 0.5], lArm: [-1.5, 0, -0.5], bob: 0.1 * Math.abs(Math.sin(t * 6)) }).face('fight'); c.cam(lerpV([5.4, 4.2, 2.6], [5.0, 4.0, 3.2], seg(t, 0, tg)), [1.2, 2.4, 9.0], 42); }
      else { s.gp.root.visible = true; const j = Math.sin(t * 16) * 0.15; s.gp.pose({ rArm: [-2.9 + j, 0, 0.2] }).face('smug'); s.ky.rotation.z = j * 2; c.cam(lerpV([7.8, 5.0, 1.4], [8.4, 5.0, 1.8], seg(t, tg, c.d)), [14.2, 4.4, 4], 42); sparkle(t, tg + 0.3, [14.5, 7.3, 3.8], 160); } },
    events: (w) => [[0.2, 'clack'], [w(20, 8) + 0.2, 'jingle'], [w(20, 11), 'jingle']] });

  // 21 — we played the tapes all night
  shot({ line: 21, set: HM, light: L_NIGHT,
    build(g) { return { m: ch(g, 'mom', 1, 1.1, -8.6, 0), k: ch(g, 'kai', -2.0, 1.25, -8.6, 0.25), b: ch(g, 'bro', 3.6, 1.6, -8.6, -0.25), gp: ch(g, 'gramps', 7.6, 0, -7.4, -0.5) }; },
    update(t, s, c) { N(); FADED(); const t1 = c.w(21, 7), t2 = c.w(21, 10), t3 = c.w(21, 13);
      OV.tv = t < t2 ? 'baby' : t < t3 ? 'bike' : 'bday';
      s.m.pose({ ...SIT }).face('deadpan'); s.k.pose({ ...SIT, lArm: [-0.6, 0, -0.2] }).face('hopeful'); s.b.pose({ ...SIT }).face('hopeful'); s.gp.pose({ lArm: [-0.5, 0, -0.3] }).face('neutral');
      if (t < t1) c.cam(lerpV([1.2, 5.4, 8.4], [1.1, 5.0, 7.0], seg(t, 0, t1)), [1, 3.4, -8.6], 46);
      else if (t < t2) c.cam(lerpV([1, 4.4, 7.0], [1, 4.4, 7.3], seg(t, t1, t2)), [1, 4.4, 11.3], 42);
      else if (t < t3) c.cam([-1.2, 4.2, 7.2], [1, 4.4, 11.3], 42);
      else c.cam(lerpV([2.6, 4.5, 7.4], [2.2, 4.4, 7.6], seg(t, t3, c.d)), [1, 4.4, 11.3], 42); },
    events: () => [[0, 'mus_F'], [0.2, 'tv_on']] });

  // 22 — slowly, she started crying
  shot({ line: 22, set: HM, light: L_NIGHT,
    build(g) { return { m: ch(g, 'mom', 1, 1.1, -8.6, 0) }; },
    update(t, s, c) { N(); FADED(); OV.tv = 'bday'; const tc = c.w(22, 3); s.m.pose({ ...SIT, head: [0.05, 0, 0] }).face(t < tc ? 'sad' : 'cry');
      c.cam(lerpV([1, 4.9, -1.6], [1, 4.7, -3.0], easeIO(seg(t, 0, c.d))), [1, 4.3, -8.6], 40); },
    events: () => [] });

  // 23 — Mom: Kai. My baby's name is Kai.
  shot({ line: 23, set: HM, light: L_NIGHT,
    build(g) { return { m: ch(g, 'mom', 1.0, 1.1, -8.6, -0.5), k: ch(g, 'kai', -1.0, 1.25, -8.6, 0.5) }; },
    update(t, s, c) { N(); FADED(); OV.tv = 'bday'; const t1 = c.w(23, 1), tk = c.w(23, 5); OV.fade[5] = 1 - easeIO(seg(t, tk, tk + 0.8));
      if (t < t1) { s.k.root.visible = false; s.m.place(1.0, 1.1, -8.6, -0.3).pose({ ...SIT }).face('cry'); c.cam([1.6, 4.8, -3.0], [1.0, 4.3, -8.6], 40); }
      else { s.k.root.visible = true; const h = easeOut(seg(t, t1, t1 + 0.5)); s.m.place(lerp(1.0, 0.6, h), 1.1, -8.6, -0.5 - 0.6 * h).pose({ ...SIT, lArm: [-1.5 * h, 0, 0.6 * h], rArm: [-1.5 * h, 0, -0.6 * h] }).face(talkF(t, t < c.d - 0.6, 'talk', 'happy'));
        s.k.place(lerp(-1.0, -0.6, h), 1.25, -8.6, 0.5 + 0.6 * h).pose({ ...SIT, lArm: [-1.4 * h, 0, 0.5 * h], rArm: [-1.4 * h, 0, -0.5 * h] }).face(h > 0.5 ? 'cry' : 'shocked');
        c.cam(lerpV([0.2, 5.4, -1.4], [0.2, 5.2, -2.4], seg(t, t1, c.d)), [0.0, 3.9, -8.6], 44);
        if (t > tk) { pushGlow([5.2, 5.6, -11.7], 170, 0.6 * Math.sin(Math.min(1, (t - tk) / 1.2) * Math.PI), '255,220,170'); for (let i = 0; i < 4; i++) sparkle(t, tk + i * 0.15, [-0.5 + i * 0.4, 5.6 + i * 0.3, -8.6], 160, '255,140,190'); } } },
    events: (w) => [[w(23, 5), 'heart'], [w(23, 5) + 0.1, 'shimmer', { dur: 1.2 }]] });

  // 24 — next morning, the truck
  const famTruck = (g) => { const o = { tr: truck() }; g.add(o.tr); o.tr.rotation.y = Math.PI; const inT = (k, x, y, z, s) => { const c2 = mk(CAST[k], s); c2.place(x, y, z, 0); o.tr.add(c2.root); return c2; }; o.gp = inT('gramps', -1.1, 2.1, 0.2, 1); o.m = inT('mom', 1.1, 2.1, 0.2, 1); o.k = inT('kai', -1.1, 2.8, -3.0, 0.9); o.b = inT('bro', 1.1, 2.8, -2.9, 0.72); return o; };
  const poseTruck = (s, t, face = 'fight') => { s.gp.pose({ ...SIT, lArm: [-1.3, 0, 0], rArm: [-1.3, 0, 0] }).face('smug'); s.m.pose({ ...SIT }).face(face); s.k.pose({ lArm: [-2.0, 0, -0.2], rArm: [-2.0, 0, 0.2], bob: 0.06 * Math.sin(t * 20) }).face(face); s.b.pose({ lArm: [-2.6, 0, -0.3], rArm: [-2.6, 0, 0.3], bob: 0.06 * Math.sin(t * 22) }).face('happy'); };
  shot({ line: 24, set: AG, light: L_AG,
    build(g) { return famTruck(g); },
    update(t, s, c) { const ta = c.w(24, 9); const z = lerp(100, 50, seg(t, 0, c.d)); s.tr.position.set(0, 0.05 * Math.sin(t * 25), z); poseTruck(s, t);
      if (t < ta) c.cam([11, 5.6, z - 9], [0, 4.0, z + 1], 46); else c.cam([5, 7.5, z + 22], [0, 5.5, 17], 46); },
    events: () => [[0, 'mus_G'], [0, 'engine', { dur: 3.0 }]] });

  // 25 — parked right through the front door
  shot({ line: 25, set: AG, light: L_AG,
    build(g) { const o = famTruck(g); o.moms = []; sets.seats.slice(0, 18).forEach(([x, z], i) => { if (i % 3 === 1) return; const m = mk(momCfg(i), 1); m.place(x, 0.25, z, Math.PI); g.add(m.root); o.moms.push(m); }); o.sh = []; const gm = new THREE.MeshStandardMaterial({ color: '#dff4ff', transparent: true, opacity: 0.6, roughness: 0.05 }); const r = rng(9); for (let i = 0; i < 46; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.35 + r() * 0.4, 0.35 + r() * 0.5, 0.06), gm); m.userData.v = [(r() - 0.5) * 12, 3 + r() * 6, -6 - r() * 10, (r() - 0.5) * 9]; m.userData.p0 = [(r() - 0.5) * 7, 0.5 + r() * 7.5]; g.add(m); o.sh.push(m); } return o; },
    update(t, s, c) { const tr = c.w(25, 4), tx = c.w(25, 5); const tc = tx + 0.05; poseTruck(s, t, t > tc ? 'shocked' : 'fight');
      const z = t < tc ? lerp(44, 22.5, easeIn(seg(t, 0, tc))) : lerp(22.5, 12.5, easeOut(seg(t, tc, tc + 0.8))); s.tr.position.set(0, 0, z);
      OV.broken = t > tc ? 1 : 0; s.moms.forEach((m, i) => m.pose({ ...SIT, head: t > tc - 0.6 ? [-0.1, 0, 0] : [0, 0, 0] }).face(t > tc - 0.3 ? 'shocked' : 'neutral'));
      s.sh.forEach((m) => { const dt = t - tc; m.visible = dt > 0 && dt < 2.2; if (!m.visible) return; const v = m.userData.v; m.position.set(m.userData.p0[0] + v[0] * dt, Math.max(0.05, m.userData.p0[1] + v[1] * dt - 9 * dt * dt), 17.3 + v[2] * dt); m.rotation.set(v[3] * dt, v[3] * dt * 0.7, 0); });
      if (t < tr) c.cam([0.5, 4.2, -4.0], [0, 4.2, 22], 46);
      else { if (t > tc) { OV.flash = 0.6 * (1 - seg(t, tc, tc + 0.3)); } c.cam(add3([5.6, 2.4, 1.6], t > tc ? shake(t, 0.25 * (1 - seg(t, tc, tc + 0.8))) : [0, 0, 0]), [-1, 3.6, 15.5], 48); } },
    events: (w) => [[0, 'engine', { dur: 2.0 }], [w(25, 5), 'glass'], [w(25, 5) + 0.02, 'bang'], [w(25, 5) + 0.3, 'brake']] });

  // 26 — Mom marched up to the desk
  shot({ line: 26, set: AG, light: L_AG,
    build(g) { const o = { tr: truck(), m: ch(g, 'mom', -2, 0, 5, Math.PI), k: ch(g, 'kai', -4.2, 0, 7.2, Math.PI), b: ch(g, 'bro', -0.2, 0, 7.8, Math.PI), gp: ch(g, 'gramps', 2.4, 0, 8.4, Math.PI), d: ch(g, 'director', 0, 0, -13, 0) }; o.tr.rotation.y = Math.PI; o.tr.position.set(0, 0, 12.5); g.add(o.tr); return o; },
    update(t, s, c) { OV.broken = 1; const k = seg(t, 0, c.d); const walk = (ch2, x0, z0, x1, z1, ph) => ch2.place(lerp(x0, x1, k), 0, lerp(z0, z1, k), Math.PI).walk(t * 8 + ph, 0.7).face('fight');
      walk(s.m, -2.2, 4.4, -0.3, -4.6, 0); walk(s.k, -4.4, 6.6, -3.0, -1.6, 1); walk(s.b, -0.8, 7.4, 1.6, -1.2, 2); walk(s.gp, 2.6, 8.6, 3.4, -0.6, 3); s.d.pose({ lArm: [-1.25, 0, 0.35], rArm: [-1.25, 0, -0.35] }).face('smug');
      c.cam(lerpV([3.2, 3.4, -9.4], [3.0, 3.6, -9.8], seg(t, 0, c.d)), [-0.6, 4.2, 2], 46); },
    events: () => [[0, 'march', { dur: 1.6 }]] });

  // 27 — Mom: I'm canceling
  shot({ line: 27, set: AG, light: L_AG,
    build(g) { return { m: ch(g, 'mom', 0, 0, -7.4, Math.PI), d: ch(g, 'director', 0, 0, -13, 0) }; },
    update(t, s, c) { const ta = c.w(27, 2); const tk = talkF(t, t < c.d - 0.3, 'yell', 'fight');
      if (t < ta) { s.m.pose({ rArm: [-1.5, 0, 0] }).face(tk); s.d.root.visible = false; c.cam([0.5, 5.0, -12.2], [0, 4.5, -7.4], 40); }
      else { s.d.root.visible = true; const sl = seg(t, ta, ta + 0.15); s.m.pose({ rArm: [-1.5 + 0.4 * sl, 0, 0], body: [0.2 * sl, 0, 0] }).face(tk); s.d.pose({ lArm: [-1.25, 0, 0.35], rArm: [-1.25, 0, -0.35] }).face(t > ta + 0.15 ? 'shocked' : 'smug'); c.cam(add3([13.5, 5.0, -10.3], shake(t, 0.12 * (1 - seg(t, ta + 0.1, ta + 0.5)))), [0, 4.0, -10.3], 62); } },
    events: (w) => [[w(27, 2) + 0.1, 'thud']] });

  // 28 — Director laughed, until brother pressed play
  shot({ line: 28, set: AG, light: L_AG,
    build(g) { const o = { m: ch(g, 'mom', -1.6, 0, -7.4, Math.PI), d: ch(g, 'director', 0, 0, -13, 0), b: ch(g, 'bro', -5.2, 0, -14.4, 0.7) }; o.rm = remote(); inHand(o.b, o.rm, 'r', [0, -1.9, 0.4]); return o; },
    update(t, s, c) { const tu = c.w(28, 3), tp = c.w(28, 7); OV.atv = t < tp + 0.1 ? 'ad' : 'baby'; if (t > tp && t < tp + 0.25) OV.atv = 'static';
      s.m.pose({}).face('fight'); s.b.pose({ rArm: [-1.6, 0, 0.1] }).face(t < tp ? 'smug' : 'happy');
      if (t < tu) { const l = Math.sin(t * 14) * 0.08; s.d.pose({ head: [-0.25 + l, 0, 0], lArm: [-0.6, 0, 0.6], rArm: [-0.6, 0, -0.6], bob: Math.abs(l) }).face('happy'); c.cam([1.6, 4.8, -8.0], [0, 4.9, -13], 42); }
      else if (t < tp) { s.d.pose({}).face('smug'); c.cam(lerpV([-2.6, 3.0, -9.8], [-2.9, 2.9, -10.4], seg(t, tu, tp)), [-5.2, 2.8, -14.4], 40); }
      else { s.d.place(0, 0, -13, -0.6 * easeOut(seg(t, tp + 0.2, tp + 0.6))).pose({}).face('shocked'); c.cam([3.2, 5.4, -5.4], [0, 6.2, -16.4], 44); } },
    events: (w) => [[0.1, 'laugh', { dur: 1.0 }], [w(28, 7), 'click'], [w(28, 7) + 0.05, 'tv_on']] });

  // 29 — every mom saw their own kids
  shot({ line: 29, set: AG, light: L_AG,
    build(g) { const o = { moms: [] }; sets.seats.forEach(([x, z], i) => { const m = mk(momCfg(i), 1); m.place(x, 0.25, z, Math.PI); g.add(m.root); o.moms.push(m); }); return o; },
    update(t, s, c) { const ts = c.w(29, 6); OV.atv = 'kids'; OV.broken = 1; s.moms.forEach((m, i) => m.pose({ ...SIT, head: [-0.12, 0, 0] }).face(t > 0.4 + (i % 5) * 0.2 ? (i % 2 ? 'sad' : 'shocked') : 'neutral'));
      if (t < ts) c.cam([0, 8.0, -14.5], [lerp(-11, 11, easeIO(seg(t, 0, ts))), 2.6, 3], 50);
      else c.cam(lerpV([0, 6.6, -8.2], [0, 6.6, -8.8], seg(t, ts, c.d)), [0, 6.6, -16.6], 42); },
    events: () => [] });

  // 30 — one by one they stood up: Cancel.
  shot({ line: 30, set: AG, light: L_AG,
    build(g) { const o = { moms: [], m: ch(g, 'mom', -1.2, 0, -7.2, Math.PI), d: ch(g, 'director', 0, 0, -13, 0), k: ch(g, 'kai', 1.4, 0, -6.4, Math.PI) }; sets.seats.forEach(([x, z], i) => { const m = mk(momCfg(i), 1); m.place(x, 0.25, z, Math.PI); g.add(m.root); o.moms.push(m); }); return o; },
    update(t, s, c) { const tc = c.w(30, 11); OV.atv = 'kids'; OV.broken = 1; const order = [9, 12, 3, 15, 6, 0, 10, 13, 4, 16, 7, 1, 11, 14, 5, 17, 8, 2];
      s.moms.forEach((m, i) => { const t0 = lerp(0.2, tc - 0.3, order.indexOf(i) / 18); const up = easeOut(seg(t, t0, t0 + 0.3)); const [x, z] = sets.seats[i]; m.place(x, lerp(0.25, 0, up), z - 0.6 * up, Math.PI).pose(up > 0.5 ? { lArm: t > tc ? [-2.8, 0, -0.3] : [0, 0, 0], rArm: t > tc ? [-2.8, 0, 0.3] : [0, 0, 0] } : { ...SIT }).face(up > 0.5 ? (t > tc ? 'yell' : 'fight') : 'sad'); });
      s.m.pose(t > tc ? { rArm: [-2.8, 0, 0.3] } : {}).face(t > tc ? 'happy' : 'fight'); s.k.pose(t > tc ? { lArm: [-2.8, 0, -0.3], rArm: [-2.8, 0, 0.3] } : {}).face(t > tc ? 'happy' : 'fight'); s.d.pose({ body: [-0.2 * seg(t, tc, tc + 0.3), 0, 0], lArm: [-1.8 * seg(t, tc, tc + 0.3), 0, 0.6], rArm: [-1.8 * seg(t, tc, tc + 0.3), 0, -0.6] }).face(t > tc ? 'scared' : 'shocked');
      OV.release = seg(t, tc, tc + 1.6);
      if (t < tc) c.cam(lerpV([-3.0, 5.0, 14.5], [-2.0, 5.4, 12.5], seg(t, 0, tc)), [12, 3.4, -1], 46);
      else { OV.flash = 0.5 * (1 - seg(t, tc, tc + 0.4)); c.cam(add3(lerpV([0, 7.0, 8.0], [0, 7.6, 10.0], seg(t, tc, c.d)), shake(t, 0.1 * (1 - seg(t, tc, tc + 0.6)))), [0, 6.5, -16], 58); } },
    events: (w) => { const e = []; for (let i = 0; i < 9; i++) e.push([lerp(0.2, w(30, 11) - 0.3, i / 9), 'stand']); e.push([w(30, 11), 'burst'], [w(30, 11) + 0.1, 'sparkle']); return e; } });

  // 31 — that night: midnight, gas station cupcake
  shot({ line: 31, set: HM, light: L_NIGHT,
    build(g) { const o = { m: ch(g, 'mom', 17, 0, 4, -Math.PI / 2), k: ch(g, 'kai', 2.4, 1.25, -8.6, 0) }; o.cup = cupcake(); inHand(o.m, o.cup, 'r', CUPOFF); return o; },
    update(t, s, c) { N(); OV.clock = '12:00'; const tg = c.w(31, 9); const kw = seg(t, 0.3, tg); OV.door = easeOut(seg(t, 0.1, 0.6)) * (1 - seg(t, tg, tg + 0.4)); s.m.place(lerp(17.6, 13.6, kw), 0, 4, -Math.PI / 2).walk(kw < 1 ? t * 4 : 0, kw < 1 ? 0.35 : 0, { rArm: [lerp(0.45, -1.5, backOut(seg(t, tg + 0.15, tg + 0.6))), 0, 0] }).face(t < tg ? 'neutral' : 'happy'); cupUp(s.m, s.cup); if (t > tg) sparkle(t, tg + 0.45, wp(s.cup, HM), 200); s.cup.userData.flame.scale.set(1, 1.6 + 0.3 * Math.sin(t * 30), 1);
      const up = seg(t, tg - 0.6, tg); s.k.place(2.4, lerp(1.25, 0, up), lerp(-8.6, -7.6, up), 0).pose(up < 0.5 ? { ...SIT } : {}).face('happy');
      if (t < tg) c.cam([5.6, 4.8, 0.6], [15, 4.0, 4.4], 42); else { const hp = wp(s.cup, HM); c.cam(lerpV([hp[0] - 5.2, hp[1] + 1.2, hp[2] + 0.6], [hp[0] - 4.6, hp[1] + 1.1, hp[2] + 0.5], seg(t, tg, c.d)), [hp[0], hp[1] + 1.0, hp[2]], 42); pushGlow([hp[0], hp[1] + 0.95, hp[2]], 110 + 10 * Math.sin(t * 25), 0.8, '255,200,110'); } },
    events: () => [[0, 'mus_H'], [0.05, 'door_open'], [0.3, 'steps', { dur: 1.6 }]] });

  // 32 — and this time, I said thank you
  shot({ line: 32, set: HM, light: L_NIGHT,
    build(g) { const o = { m: ch(g, 'mom', 13.4, 0, 4.3, -Math.PI / 2 - 0.25), k: ch(g, 'kai', 11.9, 0, 3.5, Math.PI / 2 - 0.25) }; o.cup = cupcake(); inHand(o.m, o.cup, 'r', CUPOFF); return o; },
    update(t, s, c) { N(); OV.clock = '12:01'; OV.door = 0; const tt = c.w(32, 5), te = c.w(32, 6) + 0.5; s.cup.userData.flame.scale.set(1, 1.6 + 0.3 * Math.sin(t * 30), 1);
      const h = easeOut(seg(t, tt + 0.2, tt + 0.7)); s.k.place(lerp(11.9, 12.4, h), 0, 3.5, Math.PI / 2 - 0.25).pose({ lArm: [-1.6 * h, 0, 0.5 * h], rArm: [-1.6 * h, 0, -0.5 * h] }).face(t < tt ? 'hopeful' : 'happy');
      s.m.pose({ rArm: [-1.5 + 0.5 * h, 0, 0], lArm: [-1.5 * h, 0, -0.5 * h] }).face(h > 0.3 ? 'happy' : 'shocked'); cupUp(s.m, s.cup);
      c.cam(lerpV([8.0, 5.4, 7.0], [5.4, 7.4, 9.4], easeIO(seg(t, tt, c.d))), [13.2, 4.3, 4.1], 42);
      if (t > tt + 0.3) pushGlow([12.9, 4.2, 4], 260, 0.35, '255,180,200');
      OV.title = easeOut(seg(t, te, te + 0.8)) * (1 - seg(t, c.d - 0.5, c.d)); OV.black = seg(t, c.d - 0.45, c.d); },
    events: (w) => [[w(32, 5) + 0.2, 'heart'], [w(32, 6) + 0.5, 'final_hit']] });
}

// ======================================================================
// CAPTIONS
// ======================================================================
const HI = { SECOND: '#ff5ab0', MOM: '#ff7ab8', "MOM'S": '#ff7ab8', TWELFTH: '#ffd23f', '7': '#ffd23f', AM: '#ffd23f', CAKE: '#ff8ac8', TALLER: '#ffd23f', BELLA: '#ff5ab0', "BELLA'S": '#ff5ab0', PERFECT: '#ffd23f', HAIR: '#ffd86a', SMILE: '#ffffff', EVERYTHING: '#ffd23f', HAPPY: '#7dff7a', BIRTHDAY: '#ffd23f', SWEETHEART: '#ff8ac8', ANYTHING: '#7dff7a', "IT'S": '#7dff7a', YOURS: '#7dff7a', SHOES: '#ff5ab0', PHONE: '#5ab0ff', BIKE: '#e8423f', REAL: '#7ad8ff', TWO: '#ffd23f', JOBS: '#ffd23f', MIDNIGHT: '#7a9aff', CUPCAKE: '#ff8ac8', GAS: '#ff8a2a', STATION: '#ff8a2a', "DIDN'T": '#ff5a5a', THANK: '#7dff7a', YOU: '#7dff7a', FORGETTING: '#bfe8ff', KEYS: '#c0c8d0', SHIFTS: '#5ab0ff', NIGHT: '#7a9aff', NAME: '#ff5a5a', RECEIPT: '#ffffff', PURSE: '#c78bff', PROGRAM: '#ff5ab0', PAYMENT: '#ff3b3b', ONE: '#ff3b3b', MEMORY: '#ff3b3b', DAY: '#ff3b3b', GIFT: '#ffd23f', PAID: '#ff3b3b', AGENCY: '#ff5ab0', DIRECTOR: '#a8b0c0', "DIRECTOR'S": '#a8b0c0', SMILED: '#ffd23f', BETTER: '#ff5ab0', EASY: '#ff5a5a', CANCEL: '#ff3b3b', CANCELING: '#ff3b3b', REMEMBER: '#bfe8ff', WHY: '#bfe8ff', PHOTO: '#ffd23f', BROTHER: '#ff8a2a', VIDEO: '#7ad8ff', TAPES: '#7ad8ff', GRANDPA: '#9ad06a', TRUCK: '#e8423f', STEPS: '#ffd23f', CRYING: '#7ad8ff', KAI: '#22e5c5', BABY: '#ff8ac8', "BABY'S": '#ff8ac8', DROVE: '#e8423f', THROUGH: '#ff3b3b', DOOR: '#ff3b3b', MARCHED: '#ff8a2a', BACK: '#7dff7a', LAUGHED: '#ff5a5a', PLAY: '#7dff7a', TV: '#7ad8ff', KIDS: '#ffd23f', SCREEN: '#7ad8ff', STOOD: '#ffd23f' };
let WORDS = [];
function drawCaption(gt) {
  if (window.NOCAP) return;
  let wd = null;
  for (let i = 0; i < WORDS.length; i++) { const w = WORDS[i]; const next = WORDS[i + 1]; const end = next && next[1] - w[2] < 0.6 ? next[1] : w[2] + 0.35; if (gt >= w[1] - 0.03 && gt < end) { wd = w; break; } }
  if (!wd) return;
  const txt = wd[0].replace(/["“”]/g, '').replace(/[.,:?!]+$/g, '').toUpperCase();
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
  const g = new THREE.Group(); sets[sh.set].add(g);
  cur = { shot: sh, state: sh.build(g), groups: [[sh.set, g]] };
}
function ctxFor(sh) { const off = OFF[sh.set]; return { d: sh.end - sh.start, w: (line, idx) => gw(line, idx) - sh.start, cam: (p, l, fov, roll) => camSet(off, p, l, fov, roll) }; }
function envFor(k) { const e = ENV[k]; for (const s of Object.keys(OFF)) sets[s].visible = s === k; scene.environmentIntensity = e.env ?? 0.3; scene.background = new THREE.Color(e.bg); scene.fog = null; }
const FX = { clock: '', night: -1, tv: '', atv: '', game: '' };
function sceneFx(k, gt) {
  if (k === 'home') {
    sets.homeDoor.userData.open(OV.door);
    if (OV.clock !== FX.clock) { FX.clock = OV.clock; redraw(sets.clockTex, (g) => drawClockFace(g, OV.clock)); }
    if (OV.night !== FX.night) { FX.night = OV.night; redraw(sets.outTex, (g) => drawOutside(g, OV.night)); redraw(sets.winTex, (g) => drawWindow(g, OV.night)); }
    sets.homeLamp.intensity = OV.night ? 150 : 50; sets.homeCeil.intensity = OV.night ? 6 : 90;
    const tk = OV.tv + Math.floor(gt * 12); if (tk !== FX.tv) { FX.tv = tk; redraw(sets.tvTex, (g, w, h) => drawTV(g, w, h, OV.tv, gt)); }
    sets.tvLight.intensity = OV.tv === 'off' ? 0 : 70 + 15 * Math.sin(gt * 9);
    sets.photos.forEach((p, i) => { p.material.opacity = 1 - OV.fade[i]; });
  } else if (k === 'bella') {
    const tk = Math.floor(gt * 12); if (tk !== FX.game) { FX.game = tk; redraw(sets.gameTex, (g, w, h) => drawTV(g, w, h, 'game', gt)); }
    sets.chand.rotation.y = gt * 0.2;
  } else if (k === 'agency') {
    const tk = OV.atv + Math.floor(gt * 12); if (tk !== FX.atv) { FX.atv = tk; redraw(sets.atvTex, (g, w, h) => { if (OV.atv === 'static') { const r = rng(Math.floor(gt * 60)); for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const v = Math.floor(r() * 255); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 4); } } else drawTV(g, w, h, OV.atv, gt); }); }
    sets.glassMid.visible = !OV.broken;
    sets.jars.forEach((j, i) => { const o = j.userData.orb; const r = OV.release; const d = Math.max(0, Math.min(1, r * 1.6 - (i % 9) * 0.06)); o.position.set(Math.sin(i * 2.3) * 3 * d, 0.45 + d * (8 + (i % 5)), Math.cos(i * 1.7) * 2 * d + d * 6); o.visible = d < 0.98; o.scale.setScalar(1 + d); if (d > 0 && d < 0.98) { const wp = new THREE.Vector3(); o.getWorldPosition(wp); const off = OFF.agency; OV.glows.push({ p: [wp.x - off[0], wp.y - off[1], wp.z - off[2]], r: 120, a: 0.8 * (1 - d), c: '255,220,140' }); } });
    sets.atvLight.intensity = 60 + 20 * Math.sin(gt * 7);
  }
}
function renderAt(gt) {
  resetOV();
  const sh = shotAt(gt); ensure(sh);
  const c = ctxFor(sh);
  sh.update(gt - sh.start, cur.state, c);
  cg.clearRect(0, 0, W, H);
  envFor(sh.set); lightSet(OFF[sh.set], sh.light || {}); sceneFx(sh.set, gt);
  renderer.render(scene, camera);
  cg.drawImage(canvas, 0, 0);
  OV.glows.forEach(({ p, r, a, c: cc }) => {
    const off = OFF[sh.set]; const v = new THREE.Vector3(p[0] + off[0], p[1] + off[1], p[2] + off[2]).project(camera); if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H; if (!isFinite(x + y + r + a)) return;
    cg.save(); cg.globalCompositeOperation = 'lighter'; const g = cg.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${cc},${0.9 * a})`); g.addColorStop(0.35, `rgba(${cc},${0.35 * a})`); g.addColorStop(1, `rgba(${cc},0)`); cg.fillStyle = g; cg.fillRect(x - r, y - r, r * 2, r * 2); cg.restore();
  });
  const vg = cg.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${OV.vig})`); cg.fillStyle = vg; cg.fillRect(0, 0, W, H);
  if (OV.flash > 0) { cg.fillStyle = `rgba(${OV.flashCol},${Math.min(1, OV.flash)})`; cg.fillRect(0, 0, W, H); }
  if (OV.title > 0) {
    cg.save(); cg.globalAlpha = OV.title; cg.translate(W / 2, H * 0.3); const sc = 0.85 + 0.15 * OV.title; cg.scale(sc, sc); cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.lineJoin = 'round';
    cg.font = '170px "Luckiest Guy"'; cg.lineWidth = 30; cg.strokeStyle = '#000'; cg.strokeText('SECOND MOM', 0, 0); const gr = cg.createLinearGradient(0, -100, 0, 100); gr.addColorStop(0, '#ffd1e8'); gr.addColorStop(1, '#ff3b8a'); cg.fillStyle = gr; cg.fillText('SECOND MOM', 0, 0);
    cg.restore();
  }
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
  defineShots();
  S.forEach((s) => { const L = lineOf(s.line); s.start = s.startWord != null ? L.words[s.startWord][1] - 0.04 : L.shotStart; });
  S.sort((a, b) => a.start - b.start);
  for (let i = 0; i < S.length - 1; i++) S[i].end = S[i + 1].start;
  S[S.length - 1].end = lineOf(S[S.length - 1].line).shotEnd;
  window.TOTAL = S[S.length - 1].end;
  const ev = [];
  S.forEach((s) => { if (!s.events) return; const w = (line, idx) => gw(line, idx) - s.start; s.events(w, null, s.end - s.start).forEach(([lt, name, o]) => ev.push({ t: +(s.start + lt).toFixed(3), name, ...(o || {}) })); });
  window.EVENTS = ev.sort((a, b) => a.t - b.t);
  window.SHOTS = S.map((s) => ({ line: s.line, set: s.set, start: s.start, end: s.end }));
  window.DBG = { sets, scene, sun, hemi, fill, renderer };
  window.READY = true;
}
window.renderFrame = (i) => { renderAt(i / FPS); return comp.toDataURL('image/jpeg', 0.93); };
window.renderTime = (t) => { renderAt(t); return comp.toDataURL('image/jpeg', 0.9); };
init().catch((e) => { window.ERR = String(e.stack || e); });
