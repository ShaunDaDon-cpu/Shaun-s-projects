import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { THREE, seg, lerp, lerpV, easeIO, easeOut, easeIn, backOut, rng, noise1, rbox, mat, at, canvasTex, redraw, plane } from './core.js';
import { OFF, buildSets, CAST, npcCfg, mk, halo, glowTex, textTex, M, keyMesh, keyRing, hammer, cane, keyJar, sandwich, drawClockFace } from './sets.js';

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
const ENV = { hall: { bg: '#000000', env: 0.35 }, living: { bg: '#000000', env: 0.2 }, office: { bg: '#05020a', env: 0.12 } };
const L_HALL = { dir: [0.3, 1, 0.4], color: '#fff1d6', int: 1.1, hemi: 1.15, sky: '#fff3e0', ground: '#a07a5a', fill: 0.4, s: 30 };
const L_LIV = { dir: [-0.4, 1, 0.5], color: '#ffcf8a', int: 0.5, hemi: 0.6, sky: '#b8c4ff', ground: '#5a3a2a', fill: 0.25, s: 20 };
const L_OFF = { dir: [0.2, 1, 0.6], color: '#c8a8ff', int: 0.5, hemi: 0.5, sky: '#8a6aff', ground: '#1a0a2a', fill: 0.2, s: 24 };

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
function resetOV() { OV = { flash: 0, flashCol: '255,255,255', black: 0, glows: [], door: Array(9).fill(0), glowD: Array(9).fill(0), clock: '7:00', title: 0, beams: 0, vig: 0.3 }; }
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
const facing = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);
// hall door indices: north 0..4 at x -20,-10,0,10,20 ; south 5..8 at x -15,-5,5,15
const DX = [-20, -10, 0, 10, 20, -15, -5, 5, 15];

// ======================================================================
function defineShots() {
  const HA = 'hall', LV = 'living', OF = 'office';
  const L1 = { ...L_HALL };
  const fam = (g, list) => { const o = {}; list.forEach(([k, x, z, ry, s]) => { const c = mk(CAST[k], s || 1); c.place(x, 0, z, ry); g.add(c.root); o[k] = c; }); return o; };

  // 1: rule — down the hallway, doors twitch
  shot({ line: 1, set: HA, light: L1,
    build(g) { return fam(g, [['me', 8, 0.6, -Math.PI / 2]]); },
    update(t, s, c) { for (let i = 0; i < 9; i++) OV.door[i] = Math.max(0, 0.06 * Math.sin(t * 9 + i * 1.7)) * seg(t, 0.4, 1); s.me.walk(t * 7, 0.6).face('neutral'); s.me.root.position.x = 8 - t * 2.2;
      c.cam(lerpV([24.5, 6.2, 2.4], [22.5, 5.6, 2.0], easeIO(seg(t, 0, c.d))), [-18, 3.4, -1.2], 46); },
    events: () => [[0, 'mus_A'], [0.4, 'rattle', { dur: 1.4 }]] });

  // 2: bathroom -> stranger's kitchen ; closet -> beach
  shot({ line: 2, set: HA, light: L1,
    build(g) { const o = fam(g, [['me', -17.3, -1.6, Math.PI + 0.5]]); o.k1 = mk(npcCfg(3)); o.k1.place(-21.6, 0, -9.4, 0.4); g.add(o.k1.root); o.k2 = mk(npcCfg(8), 0.8); o.k2.place(-18.6, 0, -9.0, -0.4); g.add(o.k2.root); o.bowl = at(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.35, 0.4, 14), M('#ffffff')), 0, 0, 0); inHand(o.k1, o.bowl, 'l', [0, -2.1, 0.4]); return o; },
    update(t, s, c) { const tc = c.w(2, 7), tb = c.w(2, 1), tb2 = c.w(2, 8);
      if (t < tc) { OV.door[0] = easeOut(seg(t, tb - 0.2, tb + 0.3)); s.me.place(-17.3, 0, -1.6, Math.PI + 0.5).pose({ rArm: [-1.4 * (1 - seg(t, tb + 0.3, tb + 0.7)), 0, 0] }).face(t > tb + 0.3 ? 'shocked' : 'neutral');
        s.k1.pose({ lArm: [-1.3, 0, 0], rArm: [-1.0 - 0.4 * Math.sin(t * 8), 0, 0] }).face(t > tb + 0.5 ? 'shocked' : 'happy'); s.k2.pose({}).face(t > tb + 0.5 ? 'shocked' : 'neutral');
        c.cam(lerpV([-20.6, 5.2, 4.6], [-20.4, 5.0, 4.0], seg(t, 0, tc)), [-20, 3.4, -10], 40); }
      else { OV.door[0] = 1 - seg(t, tc - 0.05, tc + 0.05); OV.door[1] = easeOut(seg(t, tb2 - 0.15, tb2 + 0.35)); s.me.place(-7.3, 0, -1.6, Math.PI + 0.5).pose({ rArm: [-1.4 * (1 - seg(t, tb2 + 0.4, tb2 + 0.8)), 0, 0], head: [0, 0, 0.1 * Math.sin(t * 3)] }).face(t > tb2 + 0.3 ? 'happy' : 'neutral');
        c.cam(lerpV([-10.6, 5.2, 4.6], [-10.4, 5.0, 3.8], seg(t, tc, c.d)), [-10, 4.0, -14], 42); }
    },
    events: (w) => [[w(2, 1) - 0.1, 'door_open'], [w(2, 1) + 0.4, 'record_scratch'], [w(2, 8) - 0.1, 'door_open'], [w(2, 8) + 0.2, 'waves', { dur: 1.6 }]] });

  // 3: seven o'clock shuffle
  shot({ line: 3, set: HA, light: L1,
    build() { return {}; },
    update(t, s, c) { const t7 = c.w(3, 3), td = c.w(3, 5); OV.clock = t < t7 ? '6:59' : '7:00';
      if (t < td - 0.05) c.cam(lerpV([0, 7.3, 0.6], [0, 7.4, 1.4], seg(t, 0, td)), [0, 7.6, 5], 40);
      else { const k = seg(t, td, c.d - 0.3); for (let i = 0; i < 9; i++) { OV.door[i] = Math.max(0, Math.sin(t * 14 + i * 2.1)) * (1 - seg(t, c.d - 0.4, c.d)); OV.glowD[i] = 1 - seg(t, c.d - 0.4, c.d); } OV.flash = 0.5 * (1 - seg(t, td, td + 0.25));
        c.cam(add3(lerpV([23.5, 5.2, 1.8], [22.5, 5.6, 2.2], k), shake(t, 0.06)), [-18, 3.4, -1.0], 46, 0.04 * Math.sin(t * 20)); }
    },
    events: (w) => [[0.05, 'tick'], [w(3, 3), 'chime'], [w(3, 5), 'shuffle', { dur: 1.8 }]] });

  // 4: the Doorman, every key in town
  shot({ line: 4, set: OF, light: L_OFF,
    build(g) { const d = mk(CAST.doorman, 1.25); d.place(0, 0, -12.6, 0); g.add(d.root); const kr = keyRing(10, 0.8); inHand(d, kr, 'r', [0, -2.2, 0.5]); kr.rotation.x = -1.2; return { d, kr }; },
    update(t, s, c) { const tk = c.w(4, 9); s.d.pose({ rArm: [-1.1 + 0.1 * Math.sin(t * 5), 0, 0], lArm: [-0.4, 0, 0.3], head: [0, 0.2 * Math.sin(t * 1.3), 0] }).face(t > c.w(4, 7) ? 'smug' : 'deadpan'); s.kr.rotation.z = t * 2;
      sets.bigRing.rotation.z = t * 0.3; sets.bigRing.userData.keys.forEach((k, i) => (k.rotation.x = 0.15 * Math.sin(t * 3 + i)));
      camPath(c, t, [[0, [0, 2.4, 6], [0, 7.5, -12.6], 40, [0, 3.4, 3], [0, 7.5, -12.6]], [tk - 0.1, [6, 19.5, -2], [0, 21.5, -16], 44, [5, 20.2, -3.5], [0, 21.5, -16]]], true); },
    events: (w) => [[0, 'mus_B'], [w(4, 9), 'jingle']] });

  // 5: I opened my bedroom door — a kid crying
  const dannyFloor = (g, x = 0.5, z = -10) => { const d = mk(CAST.danny, 0.85); d.place(x, -1.27, z, 0); g.add(d.root); return d; };
  shot({ line: 5, set: HA, light: L1,
    build(g) { const o = fam(g, [['me', 2.7, -1.6, Math.PI + 0.5]]); o.dn = dannyFloor(g); return o; },
    update(t, s, c) { const to = c.w(5, 4), tk = c.w(5, 11); OV.door[2] = easeOut(seg(t, to - 0.1, to + 0.4)); s.me.pose({ rArm: [-1.4 * (1 - seg(t, to + 0.4, to + 0.8)), 0, 0] }).face(t > tk ? 'shocked' : 'neutral');
      s.dn.pose({ ...SIT, lArm: [-1.3, 0, -0.4], rArm: [-1.3, 0, 0.4], head: [0.45 + 0.05 * Math.sin(t * 10), 0, 0], body: [0.25, 0, 0] }).face('cry');
      camPath(c, t, [[0, [-0.3, 5.2, 4.6], [0.2, 3.0, -10], 40, [-0.2, 5.0, 3.8], [0.2, 3.0, -10]], [tk - 0.1, [1.0, 3.8, -3.6], [0.5, 2.2, -10], 40, [0.9, 3.6, -4.4], [0.5, 2.2, -10]]], true); },
    events: (w) => [[w(5, 4) - 0.1, 'door_open'], [w(5, 11), 'sob', { dur: 1.2 }], [w(5, 4), 'sting_soft']] });

  // 6: Danny: "My door won't take me home."
  shot({ line: 6, set: HA, light: L1,
    build(g) { return { dn: dannyFloor(g) }; },
    update(t, s, c) { s.dn.pose({ ...SIT, lArm: [-1.0, 0, -0.3], rArm: [-1.0, 0, 0.3], head: [0.1 + 0.04 * Math.sin(t * 9), 0, 0], body: [0.15, 0, 0] }).face(talkF(t, t < c.d - 0.25, 'cry', 'sad')); OV.door[2] = 1;
      c.cam(lerpV([0.8, 3.1, -5.2], [0.7, 3.0, -5.8], seg(t, 0, c.d)), [0.5, 2.4, -10], 40); },
    events: () => [] });

  // 7: half my sandwich; he said his name was Danny
  shot({ line: 7, set: HA, light: L1,
    build(g) { const o = { dn: dannyFloor(g, 0.9, -10), me: mk(CAST.me) }; o.me.place(-1.0, -1.45, -9.8, 0.35); g.add(o.me.root); o.s1 = sandwich(); inHand(o.me, o.s1, 'r', [0, -2.15, 0.35]); o.s2 = sandwich(); o.s2.scale.setScalar(1 / 0.85); inHand(o.dn, o.s2, 'l', [0, -2.15, 0.35]); return o; },
    update(t, s, c) { OV.door[2] = 1; const tg = c.w(7, 1), tn = c.w(7, 4); const give = seg(t, tg - 0.1, tg + 0.5);
      s.me.pose({ ...SIT, rArm: [-1.4, 0, -0.5 * Math.sin(give * Math.PI)], lArm: [-0.5, 0, 0.2] }).face('happy');
      s.dn.pose({ ...SIT, lArm: [give > 0.6 ? -1.6 : -0.6, 0, 0.3], rArm: [-0.5, 0, -0.2], head: [0, -0.3, 0] }).face(t > tn ? 'happy' : t > tg + 0.4 ? 'hopeful' : 'sad'); s.s2.visible = give > 0.6;
      c.cam(lerpV([0.2, 3.8, -2.2], [0.1, 3.7, -3.0], seg(t, 0, c.d)), [0, 2.3, -9.9], 44); },
    events: (w) => [[w(7, 1) + 0.2, 'rustle'], [w(7, 9), 'twinkle']] });

  // living room
  const couch = (g, withMe = false) => { const o = { dad: mk(CAST.dad), mom: mk(CAST.mom) }; o.dad.place(1.6, 1.1, -8.6, 0); o.mom.place(-2.2, 1.1, -8.6, 0.1); g.add(o.dad.root); g.add(o.mom.root); return o; };
  const fade = (ch, base, t) => ghost(ch, Math.min(0.92, base + 0.12 * Math.max(0, Math.sin(t * 13)) + 0.08 * Math.sin(t * 3.1)));
  // 8: that night, dad turning see-through
  shot({ line: 8, set: LV, light: L_LIV,
    build(g) { return couch(g); },
    update(t, s, c) { const tk = seg(t, c.w(8, 6) - 0.2, c.d); fade(s.dad, 0.45 * tk, t); s.dad.pose({ ...SIT, lArm: [-0.2, 0, 0.1], rArm: [-0.2, 0, -0.1] }).face('neutral'); s.mom.pose({ ...SIT, head: [0, 0.3, 0] }).face('neutral');
      c.cam(lerpV([7, 6.4, 3], [5.2, 5.8, 0.6], easeIO(seg(t, 0, c.d))), [0.3, 4, -8.6], 44); },
    events: (w) => [[0, 'mus_C'], [w(8, 6), 'shimmer', { dur: 1.4 }]] });

  // 9: Mom: "why can I see the couch through your hand?"
  shot({ line: 9, set: LV, light: L_LIV,
    build(g) { return couch(g); },
    update(t, s, c) { fade(s.dad, 0.55, t); s.dad.pose({ ...SIT, lArm: [-1.5, 0.3, 0.5] }).face('scared'); s.mom.pose({ ...SIT, rArm: [-1.4, 0, 0.6], head: [0, 0.45, 0] }).face(talkF(t, t < c.d - 0.2, 'shocked', 'scared'));
      c.cam(lerpV([-1.2, 5.6, -0.4], [-1.1, 5.5, -1.4], seg(t, 0, c.d)), [-0.9, 4.6, -8.6], 42); },
    events: () => [] });

  // 10: the old photo — same shirt as Danny
  shot({ line: 10, set: LV, light: L_LIV,
    build() { return {}; },
    update(t, s, c) { const ts = c.w(10, 13); c.cam(lerpV([0, 7.4, -4.4], [0, 7.3, -8.0], easeIO(seg(t, 0, c.d))), [0, 7.3, -11.7], 40);
      if (t > ts) { const k = seg(t, ts, ts + 0.3) * (1 - seg(t, c.d - 0.3, c.d)); pushGlow([0, 6.95, -11.6], 300, 0.6 * k, '255,170,80'); } },
    events: (w) => [[0.1, 'creak'], [w(10, 13), 'sting_soft']] });

  // 11: Danny was my dad — he'd never grow up
  shot({ line: 11, set: LV, light: L_LIV,
    build(g) { const o = couch(g); o.me = mk(CAST.me); o.me.place(3, 0, -2, 0.3); g.add(o.me.root); return o; },
    update(t, s, c) { const ti = c.w(11, 5); fade(s.dad, t < ti ? 0.5 : lerp(0.5, 0.7, seg(t, ti, c.d)), t); s.dad.pose({ ...SIT, lArm: [-0.3, 0, 0.2], head: [0.2, 0, 0] }).face('sad'); s.mom.pose({ ...SIT, head: [0, 0.4, 0] }).face('scared'); s.me.pose({ lArm: [-0.3, 0, 0.2], rArm: [-0.3, 0, -0.2] }).face('shocked'); s.me.root.visible = t < ti - 0.1;
      camPath(c, t, [[0, [4.6, 5.0, 3.6], [3, 4.7, -2], 40, [4.4, 5.0, 3.0], [3, 4.7, -2]], [ti - 0.1, [2.4, 5.6, -1.0], [1.6, 4.8, -8.6], 40, [2.2, 5.5, -2.0], [1.6, 4.8, -8.6]]], true); },
    events: (w) => [[0, 'hit_low'], [w(11, 5), 'shimmer', { dur: 1.4 }]] });

  // 12: so I went to the Doorman
  shot({ line: 12, set: OF, light: L_OFF,
    build(g) { const o = { me: mk(CAST.me), d: mk(CAST.doorman, 1.25) }; o.d.place(0, 0, -12.6, 0); g.add(o.d.root); g.add(o.me.root); return o; },
    update(t, s, c) { s.me.place(0, 0, lerp(12, 3, seg(t, 0, c.d)), Math.PI).walk(t * 7, 0.6).face('fight'); s.d.pose({ lArm: [-0.3, 0, 0.2], rArm: [-0.3, 0, -0.2] }).face('deadpan');
      c.cam(lerpV([16, 22, 20], [14, 19, 16], seg(t, 0, c.d)), [0, 3, -4], 46); },
    events: () => [[0, 'mus_D'], [0, 'steps', { dur: 1.2 }]] });

  // 13: a key labeled 1998
  shot({ line: 13, set: OF, light: L_OFF,
    build() { return {}; },
    update(t, s, c) { sets.key98.rotation.y = 0.25 * Math.sin(t * 1.5); sets.bigRing.rotation.z = t * 0.2; c.cam(lerpV([3.6, 12.8, -3.0], [2.6, 12.6, -5.0], easeIO(seg(t, 0, c.d))), [0.6, 12.3, -13.6], 40);
      sparkle(t, c.w(13, 5), [1.4, 13.6, -13.4], 340); },
    events: (w) => [[w(13, 5), 'glint']] });

  // 14: Doorman: "Lost kids belong to me."
  shot({ line: 14, set: OF, light: L_OFF,
    build(g) { const o = { me: mk(CAST.me), d: mk(CAST.doorman, 1.25) }; o.d.place(0, 0, -5.6, 0); o.me.place(-1.0, 0, -0.6, Math.PI); g.add(o.d.root); g.add(o.me.root); o.kr = keyRing(10, 0.8); inHand(o.d, o.kr, 'r', [0, -2.2, 0.5]); return o; },
    update(t, s, c) { s.d.pose({ body: [0.25, 0, 0], head: [0.15, 0, 0], lArm: [-0.6, 0, 0.3], rArm: [-1.2, 0, 0] }).face(talkF(t, t < c.d - 0.2, 'talk', 'smug')); s.me.pose({}).face('scared'); s.kr.rotation.z = t;
      c.cam(lerpV([2.6, 4.0, 4.2], [2.3, 3.8, 3.4], seg(t, 0, c.d)), [0, 6.2, -5.6], 46); },
    events: () => [[0.05, 'drone', { dur: 3.5 }]] });

  // 15: He locked it — dad faded even more
  shot({ line: 15, set: OF, light: L_OFF,
    build(g) { const o = { d: mk(CAST.doorman, 1.25), k: keyMesh(0.8) }; o.d.place(7.0, 0, -0.9, Math.atan2(9.8 - 7.0, -2.96 + 0.9)); g.add(o.d.root); g.add(o.k); return o; },
    update(t, s, c) { const tl = c.w(15, 1), td = c.w(15, 4); sets.lockGlow.visible = t > tl + 0.1; const turn = seg(t, tl - 0.1, tl + 0.3);
      s.d.pose({ rArm: [-1.5, 0, 0.1] }).face('smug'); s.k.position.set(...lerpV([9.2, 3.3, -2.2], [9.75, 2.95, -2.75], seg(t, 0, tl))); s.k.rotation.set(0, -0.6, -Math.PI / 2 - turn * Math.PI / 2);
      c.cam(lerpV([12.6, 4.6, 2.4], [12.2, 4.4, 1.6], seg(t, 0, c.d)), [9.2, 3.2, -3.2], 40); if (t > tl) pushGlow([9.8, 2.9, -2.9], 120, 0.8, '255,60,60');
    },
    events: (w) => [[w(15, 1), 'lock_click']] });
  shot({ line: 15, startWord: 4, set: LV, light: L_LIV,
    build(g) { return couch(g); },
    update(t, s, c) { fade(s.dad, lerp(0.55, 0.78, seg(t, 0, c.d)), t); s.dad.pose({ ...SIT, lArm: [-1.2, 0, 0.3], head: [0.3, 0, 0] }).face('sad'); s.mom.pose({ ...SIT, lArm: [-1.0, 0, -0.5], head: [0, 0.4, 0] }).face('cry');
      c.cam(lerpV([5.6, 6.2, 1.6], [5.0, 6.0, 0.4], seg(t, 0, c.d)), [0.4, 4.4, -8.6], 42); },
    events: () => [[0, 'shimmer', { dur: 1.2 }]] });

  // 16: I ran home and told my family
  shot({ line: 16, set: LV, light: L_LIV,
    build(g) { const o = fam(g, [['mom', -4, -3, 0.5], ['sis', -1.2, -4.4, 0.2, 0.75], ['grandma', 1.6, -5.2, -0.1, 0.92]]); o.dad = mk(CAST.dad); o.dad.place(4.6, 0, -5.6, -0.4); g.add(o.dad.root); o.dn = mk(CAST.danny, 0.85); o.dn.place(-6.4, 0, -5.4, 0.7); g.add(o.dn.root); o.me = mk(CAST.me); g.add(o.me.root); return o; },
    update(t, s, c) { const k = easeOut(seg(t, 0, 0.9)); s.me.place(lerp(13, 0.4, k), 0, lerp(2, 0.6, k), k < 1 ? -Math.PI / 2 : Math.PI); k < 1 ? s.me.run(t * 14) : s.me.pose({ lArm: [-1.4 + 0.4 * Math.sin(t * 9), 0, 0.4], rArm: [-1.4 - 0.4 * Math.sin(t * 9), 0, -0.4] }); s.me.face(talkF(t, k >= 1, 'yell', 'fight'));
      fade(s.dad, 0.7, t); s.dad.pose({}).face('sad'); ['mom', 'sis', 'grandma'].forEach((n) => s[n].pose({}).face(t > 1.2 ? 'shocked' : 'neutral')); s.dn.pose({}).face('sad');
      c.cam(lerpV([0.4, 10, 11], [0.4, 9, 9], seg(t, 0, c.d)), [0, 3, -3.4], 46); },
    events: () => [[0, 'run', { dur: 0.9 }]] });

  // 17: Mom grabbed a hammer
  shot({ line: 17, set: LV, light: L_LIV,
    build(g) { const o = fam(g, [['mom', -3, -3, 0.3]]); o.h = hammer(); inHand(o.mom, o.h, 'r', [0, -2.15, 0.3]); o.h.rotation.x = Math.PI / 2; return o; },
    update(t, s, c) { const up = backOut(seg(t, 0.1, 0.5)); s.mom.pose({ rArm: [lerp(-0.2, -2.6, up), 0, -0.2] }).face('fight'); c.cam(lerpV([-1.4, 5.4, 4.4], [-1.6, 5.6, 3.4], seg(t, 0, c.d)), [-3, 5.4, -3], 42); },
    events: () => [[0.2, 'whoosh_small'], [0.45, 'clang']] });

  // 18: sister with her jar of stolen keys
  shot({ line: 18, set: LV, light: L_LIV,
    build(g) { const o = fam(g, [['sis', 2, -2, -0.2, 0.75]]); o.j = keyJar(); inHand(o.sis, o.j, 'r', [0, -2.2, 0.6]); return o; },
    update(t, s, c) { const sh = Math.sin(t * 22) * seg(t, c.w(18, 6), c.d); s.sis.pose({ rArm: [-1.5 + 0.25 * sh, 0, 0], lArm: [-0.3, 0, 0.2] }).face(t > c.w(18, 9) ? 'smug' : 'fight'); s.j.rotation.z = sh * 0.3;
      c.cam(lerpV([3.4, 3.6, 4.4], [3.2, 3.5, 3.6], seg(t, 0, c.d)), [1.9, 3.2, -2], 40); },
    events: (w) => [[w(18, 6), 'jingle']] });

  // 19: Grandma: "That's my baby."
  shot({ line: 19, set: LV, light: L_LIV,
    build(g) { const o = fam(g, [['grandma', -1.3, -1.2, 0.9, 0.92]]); o.dn = mk(CAST.danny, 0.85); o.dn.place(1.6, 0, -0.4, -1.9); g.add(o.dn.root); return o; },
    update(t, s, c) { const tb = c.w(19, 8); const hug = seg(t, tb - 0.2, tb + 0.4);
      s.gm = s.grandma; s.gm.pose({ lArm: [lerp(-2.3, -1.4, hug), 0, lerp(-0.3, 0.5, hug)], rArm: [lerp(-2.3, -1.4, hug), 0, lerp(0.3, -0.5, hug)], head: [0.15, 0, 0] }).face(t > c.w(19, 3) ? 'cry' : 'neutral'); s.gm.root.position.x = lerp(-1.3, -0.4, hug);
      s.dn.pose({ head: [-0.2, 0, 0] }).face(t > tb ? 'happy' : 'hopeful');
      c.cam(lerpV([0.6, 5.0, 9.0], [0.4, 4.8, 7.6], seg(t, 0, c.d)), [0.2, 3.8, -0.8], 42); },
    events: (w) => [[w(19, 8), 'twinkle']] });

  // 20: seven the next morning — every door at once
  shot({ line: 20, set: HA, light: L1,
    build(g) { return fam(g, [['me', -0.6, -2.4, Math.PI], ['mom', 9.4, -2.4, Math.PI], ['sis', -10.6, -2.4, Math.PI, 0.75], ['grandma', 4.4, 2.4, 0, 0.92], ['danny', -4.4, 2.4, 0, 0.85]]); },
    update(t, s, c) { const to = c.w(20, 6); OV.clock = '7:00'; const k = easeOut(seg(t, to - 0.1, to + 0.4)); for (let i = 0; i < 9; i++) { OV.door[i] = k; OV.glowD[i] = k; } if (t > to) OV.flash = 0.45 * (1 - seg(t, to, to + 0.3));
      for (const n of ['me', 'mom', 'sis', 'grandma', 'danny']) s[n].pose({ rArm: [-1.4 * (1 - seg(t, to + 0.4, to + 0.8)), 0, 0] }).face('fight');
      c.cam(lerpV([24.5, 7.8, 1.0], [24.0, 7.2, 0.6], seg(t, 0, c.d)), [-16, 2.6, -0.4], 46); },
    events: (w) => [[0, 'mus_E'], [0.05, 'chime'], [w(20, 6), 'doors_all']] });

  // 21: the Doorman burst out of our pantry
  shot({ line: 21, set: HA, light: L1,
    build(g) { const o = { d: mk(CAST.doorman, 1.25) }; g.add(o.d.root); return o; },
    update(t, s, c) { for (let i = 0; i < 9; i++) { OV.door[i] = 1; OV.glowD[i] = 1; } const k = easeOut(seg(t, 0.05, 0.6)); OV.door[4] = 1; s.d.place(20, 0, lerp(-8.5, -3.6, k), 0); k < 1 ? s.d.run(t * 14) : s.d.pose({ lArm: [-2.75, 0, -0.6], rArm: [-2.75, 0, 0.6] }); s.d.face('yell');
      c.cam(add3(lerpV([14.6, 4.8, 4.5], [14.4, 4.8, 4.2], seg(t, 0, c.d)), shake(t, 0.08 * (1 - seg(t, 0.6, 1.2)))), [20, 4.6, -4], 44); },
    events: () => [[0.05, 'bang']] });

  // 22: "Stop!"
  shot({ line: 22, set: HA, light: L1,
    build(g) { const d = mk(CAST.doorman, 1.25); d.place(20, 0, -2.4, -Math.PI / 2 + 0.3); g.add(d.root); return { d }; },
    update(t, s, c) { for (let i = 0; i < 9; i++) { OV.door[i] = 1; OV.glowD[i] = 1; } s.d.pose({ rArm: [-1.6, 0, 0.1], lArm: [-0.5, 0, 0.5], body: [0.15, 0, 0] }).face(t < 0.6 ? 'yell' : 'angry'); c.cam(add3([13.8, 6.0, 1.4], shake(t, 0.05)), [20, 5.4, -2.4], 46); },
    events: () => [] });

  // 23: Grandma tripped him with her cane
  shot({ line: 23, set: HA, light: L1,
    build(g) { const o = fam(g, [['grandma', 13.4, -0.8, Math.PI / 2, 0.92]]); o.d = mk(CAST.doorman, 1.25); g.add(o.d.root); o.cn = cane(); inHand(o.grandma, o.cn, 'r', [0, -2.05, 0.2]); return o; },
    update(t, s, c) { for (let i = 0; i < 9; i++) { OV.door[i] = 1; OV.glowD[i] = 1; } const tt = c.w(23, 1); const sw = seg(t, tt - 0.25, tt);
      s.grandma.pose({ rArm: [lerp(-0.3, -1.0, sw), 0, -0.2] }).face(t > tt ? 'smug' : 'fight'); s.cn.rotation.x = lerp(0, 1.0, sw);
      const run = seg(t, 0, tt), fall = easeIn(seg(t, tt, tt + 0.45)); s.d.place(lerp(20, 16.2, run) - fall * 1.8, 0.0 + fall * 0.5, -1.4, -Math.PI / 2); s.d.root.rotation.z = 0; s.d.root.rotation.x = 0; s.d.root.rotateX(fall * 1.45);
      fall < 1 ? s.d.run(t * 14) : s.d.pose({ lArm: [-2.8, 0, 0.3], rArm: [-2.8, 0, -0.3] }); s.d.face(fall > 0 ? 'hurt' : 'yell');
      c.cam(add3(lerpV([15.6, 3.8, 4.7], [15.4, 3.8, 4.6], seg(t, 0, c.d)), shake(t, 0.08 * seg(t, tt + 0.4, tt + 0.5) * (1 - seg(t, tt + 0.5, tt + 0.9)))), [14.6, 2.4, -1.2], 56); },
    events: (w) => [[w(23, 1), 'thwack'], [w(23, 1) + 0.45, 'thud']] });

  // 24: Mom slammed the bathroom door on his key ring
  shot({ line: 24, set: HA, light: L1,
    build(g) { const o = fam(g, [['mom', 8.0, -2.8, Math.PI / 2]]); o.d = mk(CAST.doorman, 1.25); o.d.place(14.6, 0.5, -2.2, -Math.PI / 2); o.d.root.rotateX(1.45); g.add(o.d.root); o.kr = keyRing(10, 0.8); o.kr.rotation.x = -Math.PI / 2; g.add(o.kr); return o; },
    update(t, s, c) { for (let i = 0; i < 9; i++) { OV.door[i] = 1; OV.glowD[i] = i === 3 ? 0 : 1; } const ts = c.w(24, 2); const sl = easeIn(seg(t, ts - 0.2, ts)); OV.door[3] = 1 - sl;
      s.kr.position.set(...lerpV([12.4, 0.3, -2.6], [10.6, 0.3, -4.6], seg(t, 0, ts - 0.1))); s.kr.rotation.z = t * 6 * (1 - seg(t, ts - 0.1, ts));
      s.mom.pose({ rArm: [-1.5, 0, 0], lArm: [-1.5, 0, 0] }).face(t > ts ? 'smug' : 'fight'); s.d.pose({ lArm: [-2.8, 0, 0.3], rArm: [-2.8 + 0.3 * Math.sin(t * 6), 0, -0.3] }).face('hurt');
      c.cam(add3(lerpV([6.0, 5.2, 4.6], [6.3, 5.0, 4.5], seg(t, 0, c.d)), shake(t, 0.1 * seg(t, ts, ts + 0.05) * (1 - seg(t, ts + 0.05, ts + 0.4)))), [9.8, 2.6, -3.4], 52); },
    events: (w) => [[w(24, 2), 'slam']] });

  // 25: sister found it: the 1998 key
  shot({ line: 25, set: HA, light: L1,
    build(g) { const o = fam(g, [['sis', 9, -1.2, 0.2, 0.75]]); o.k = keyMesh(1.3, '1998'); inHand(o.sis, o.k, 'r', [0, -2.3, 0.4]); return o; },
    update(t, s, c) { for (let i = 0; i < 9; i++) { OV.door[i] = i === 3 ? 0 : 1; OV.glowD[i] = i === 3 ? 0 : 1; } const tf = c.w(25, 3); const up = backOut(seg(t, tf - 0.1, tf + 0.35));
      s.sis.pose({ rArm: [lerp(-0.4, -2.9, up), 0, -0.1] }).face(t > tf ? 'happy' : 'focus'); s.k.rotation.set(Math.PI, 0, 0); faceCam(s.k); s.k.rotateZ(Math.PI);
      const kp = new THREE.Vector3(); s.k.getWorldPosition(kp); kp.sub(new THREE.Vector3(...OFF.hall)); if (t > tf) pushGlow([kp.x, kp.y, kp.z], 220 + 40 * Math.sin(t * 9), 0.6, '255,210,110');
      c.cam(lerpV([9.8, 3.2, 4.6], [9.7, 3.2, 4.2], seg(t, 0, c.d)), [9, 4.6, -1.2], 48); },
    events: (w) => [[w(25, 3), 'glint'], [w(25, 9), 'sting_soft']] });

  // 26: Danny at the 1998 door: "Will I see you again?"
  shot({ line: 26, set: HA, light: L1,
    build(g) { const o = fam(g, [['me', 11.8, 2.2, facing([11.8, 2.2], [15, 2.6])]]); o.dn = mk(CAST.danny, 0.85); o.dn.place(15, 0, 2.7, facing([15, 2.7], [11.8, 2.2])); g.add(o.dn.root); return o; },
    update(t, s, c) { for (let i = 0; i < 9; i++) { OV.door[i] = i === 3 ? 0 : 1; OV.glowD[i] = i === 8 ? 1 : 0.5; } s.dn.pose({ lArm: [-0.2, 0, 0.1] }).face(talkF(t, t < c.d - 0.2, 'talk', 'hopeful')); s.me.pose({}).face('sad');
      c.cam(lerpV([9.2, 6.0, -3.6], [9.6, 5.8, -3.0], seg(t, 0, c.d)), [15, 3.4, 3.4], 40); },
    events: () => [] });

  // 27: "In about thirty years."
  shot({ line: 27, set: HA, light: L1,
    build(g) { return fam(g, [['me', 12.4, 0.2, facing([12.4, 0.2], [15, 2.6])]]); },
    update(t, s, c) { for (let i = 0; i < 9; i++) { OV.door[i] = i === 3 ? 0 : 1; OV.glowD[i] = 0.5; } s.me.pose({}).face(talkF(t, t < c.d - 0.3, 'happy', 'happy')); c.cam(lerpV([16.8, 4.9, 3.8], [16.4, 4.9, 3.4], seg(t, 0, c.d)), [12.4, 4.6, 0.2], 44); },
    events: () => [] });

  // 28: he stepped through, and the door closed
  shot({ line: 28, set: HA, light: L1,
    build(g) { const dn = mk(CAST.danny, 0.85); g.add(dn.root); return { dn }; },
    update(t, s, c) { for (let i = 0; i < 9; i++) { OV.door[i] = i === 3 ? 0 : 1; OV.glowD[i] = 0.5; } const tc = c.w(28, 7); const w = seg(t, 0, tc - 0.3); s.dn.place(15, 0, lerp(2.8, 9, w), 0); w < 1 ? s.dn.walk(t * 7, 0.6) : s.dn.pose({ rArm: [-2.7, 0, -0.3 + 0.3 * Math.sin(t * 10)] }); s.dn.face('happy');
      OV.door[8] = 1 - easeIn(seg(t, tc - 0.2, tc + 0.2)); OV.glowD[8] = OV.door[8];
      c.cam(lerpV([13.4, 4.8, -3.6], [13.8, 4.6, -2.8], seg(t, 0, c.d)), [15, 3.6, 6], 40); },
    events: (w) => [[w(28, 7), 'door_close'], [w(28, 7) + 0.1, 'whoosh_rev']] });

  // 29: Dad standing in the hallway, solid again, crying
  shot({ line: 29, set: HA, light: L1,
    build(g) { const o = fam(g, [['me', 7.4, 0.8, -1.9], ['mom', 3.6, 2.8, 2.2], ['sis', 3.4, -2.8, 0.6, 0.75], ['grandma', 7.6, -2.6, -1.0, 0.92]]); o.dad = mk(CAST.dad); o.dad.place(5, 0, -0.4, -1.3); g.add(o.dad.root); return o; },
    update(t, s, c) { for (let i = 0; i < 9; i++) { OV.door[i] = i === 3 || i === 8 ? 0 : 1; OV.glowD[i] = 0.4; } const ts = c.w(29, 8); ghost(s.dad, Math.max(0, 0.6 * (1 - easeOut(seg(t, ts - 0.3, ts + 0.2))))); if (t > ts - 0.2) sparkle(t, ts - 0.1, [5, 4.4, -0.4], 380, '255,240,190');
      s.dad.pose({ lArm: [-0.4, 0, 0.3], rArm: [-0.4, 0, -0.3] }).face(t > ts ? 'cry' : 'shocked'); ['me', 'mom', 'sis', 'grandma'].forEach((n) => s[n].pose({}).face(t > ts ? 'happy' : 'shocked'));
      c.cam(lerpV([-2.6, 5.4, 0.4], [-1.4, 5.2, 0.0], seg(t, 0, c.d)), [5, 4.3, -0.4], 40); },
    events: (w) => [[0, 'mus_F'], [w(29, 8) - 0.1, 'sparkle']] });

  // 30: Dad: "You gave me half your sandwich."
  shot({ line: 30, set: HA, light: L1,
    build(g) { const o = fam(g, [['me', 5, 0.1, Math.PI]]); o.dad = mk(CAST.dad); o.dad.place(5, 0, -1.7, 0); g.add(o.dad.root); return o; },
    update(t, s, c) { for (let i = 0; i < 9; i++) { OV.door[i] = i === 3 || i === 8 ? 0 : 1; OV.glowD[i] = 0.4; } s.dad.pose({ lArm: [-1.4, 0, -0.2], rArm: [-1.3, 0, 0.4], head: [0.25, 0, 0] }).face(talkF(t, t < c.d - 0.3, 'talk', 'cry')); s.me.pose({ lArm: [-1.2, 0, 0.3], rArm: [-1.2, 0, -0.3] }).face('happy');
      c.cam(lerpV([-2.8, 5.2, -0.2], [-1.8, 5.0, -0.5], seg(t, 0, c.d)), [5, 4.4, -0.8], 40); },
    events: () => [] });

  // 31: finale — doors go where they need to
  shot({ line: 31, set: HA, light: L1,
    build(g) { return fam(g, [['me', 6.2, 0.8, Math.PI / 2], ['dad', 4.4, 0.4, Math.PI / 2], ['mom', 2.8, 1.2, Math.PI / 2], ['sis', 7.6, 1.4, Math.PI / 2, 0.75], ['grandma', 1.2, 0.2, Math.PI / 2, 0.92]]); },
    update(t, s, c) { const tb = c.w(31, 9); const op = easeOut(seg(t, tb - 0.2, tb + 0.4)); for (let i = 0; i < 9; i++) { OV.door[i] = i === 8 ? 0 : op; OV.glowD[i] = op; }
      ['me', 'dad', 'mom', 'sis', 'grandma'].forEach((n, i) => s[n].pose({ lArm: [-0.2, 0, 0.2], rArm: [-0.2, 0, -0.2], bob: Math.max(0, Math.sin(t * 5 + i)) * 0.15 * op }).face('happy'));
      const k = easeIO(seg(t, 0, c.d - 0.5)); c.cam(lerpV([14.5, 5.6, 2.2], [24.6, 8.6, 0.4], k), lerpV([4.4, 4.0, 0.6], [-6, 2.8, -0.6], k), lerp(42, 48, k));
      OV.title = seg(t, c.d - 2.2, c.d - 1.5); OV.black = seg(t, c.d - 0.6, c.d); },
    events: (w) => [[w(31, 9), 'doors_all'], [w(31, 17), 'final_hit']] });
}

// ======================================================================
// CAPTIONS
// ======================================================================
const HI = { DOORS: '#ffd23f', DOOR: '#ffd23f', "DON'T": '#ff5a5a', BATHROOM: '#7ad8ff', "STRANGER'S": '#ff8a2a', KITCHEN: '#ff8a2a', CLOSET: '#9b6bd1', BEACH: '#3dd0ff', SEVEN: '#ff5a5a', SHUFFLE: '#ff5ad1', DOORMAN: '#a87aff', KEY: '#ffd23f', KEYS: '#ffd23f', BEDROOM: '#7ad8ff', KID: '#ff8a2a', CRYING: '#7ad8ff', HOME: '#7dff7a', WEEK: '#ff5a5a', SANDWICH: '#7dff7a', DANNY: '#ff8a2a', NIGHT: '#7a9aff', DAD: '#6fb0ff', 'SEE-THROUGH': '#bfe8ff', HONEY: '#ff7ab8', COUCH: '#e8b04a', HAND: '#bfe8ff', PHOTO: '#ffd23f', SHIRT: '#ff8a2a', 'GROW': '#7dff7a', LABELED: '#ffd23f', '1998': '#ff8a2a', LOST: '#a87aff', RULE: '#ff3b3b', LOCKED: '#ff3b3b', FADED: '#bfe8ff', FAMILY: '#ffd23f', EVERYTHING: '#ffd23f', MOM: '#ff7ab8', HAMMER: '#c0c8d0', SISTER: '#ffd23f', JAR: '#ffd23f', STEALING: '#ff5a5a', GRANDMA: '#c78bff', BABY: '#ff7ab8', ONCE: '#ffd23f', PANTRY: '#e8b04a', STOP: '#ff3b3b', CANE: '#c78bff', SLAMMED: '#ff3b3b', RING: '#ffd23f', THIRTY: '#7dff7a', YEARS: '#7dff7a', CLOSED: '#ff5a5a', SOLID: '#7dff7a', AGAIN: '#7dff7a', EXACTLY: '#ffd23f', NEED: '#7dff7a' };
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
let clockState = '';
function sceneFx(k, gt) {
  if (k === 'hall') {
    sets.doors.forEach((d, i) => { d.pv.userData.open(OV.door[i]); d.glow.visible = OV.glowD[i] * OV.door[i] > 0.02; d.glow.material.opacity = Math.min(1, OV.glowD[i] * OV.door[i]); });
    if (OV.clock !== clockState) { clockState = OV.clock; redraw(sets.clockTex, (g) => drawClockFace(g, OV.clock)); }
    sets.fish.position.x = 2.5 * Math.sin(gt * 0.8); sets.fish.rotation.y = Math.cos(gt * 0.8) > 0 ? 0 : Math.PI;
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
    cg.font = '230px "Luckiest Guy"'; cg.lineWidth = 30; cg.strokeStyle = '#000'; cg.strokeText('DOORS', 0, 0); const gr = cg.createLinearGradient(0, -100, 0, 100); gr.addColorStop(0, '#ffe58a'); gr.addColorStop(1, '#ff8a2a'); cg.fillStyle = gr; cg.fillText('DOORS', 0, 0);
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
