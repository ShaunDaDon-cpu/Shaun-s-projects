import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { THREE, seg, lerp, lerpV, easeIO, easeOut, easeIn, backOut, rng, noise1, rbox, mat, at, canvasTex, redraw, plane } from './core.js';
import { OFF, buildSets, CAST, npcCfg, mk, halo, glowTex, textTex, M, cardTex, cardBackTex, crownMesh, drawLedger, drawPhone, billTex } from './sets.js';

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
const ENV = { town: { fog: ['#cfeaff', 220, 1100], env: 0.5 }, hideout: { bg: '#0a0806', env: 0.15 }, vault: { bg: '#05060a', env: 0.3 }, diner: { bg: '#0a0406', env: 0.2 }, street: { fog: ['#1a2650', 120, 700], env: 0.2 } };
const L_DAY = { dir: [-0.35, 1, 0.6], color: '#fff1d6', int: 3.1, hemi: 1.45, sky: '#ffffff', ground: '#c8b890', fill: 0.55, s: 40 };
const L_HIDE = { dir: [0.3, 1, 0.5], color: '#ffcf8a', int: 0.5, hemi: 0.35, sky: '#ffcf8a', ground: '#3a2a1a', fill: 0.15, s: 16 };
const L_VAULT = { dir: [0.4, 1, 0.6], color: '#dfe8ff', int: 1.2, hemi: 0.8, sky: '#c8d4ff', ground: '#3a4048', fill: 0.3, s: 22 };
const L_DINER = { dir: [0.3, 1, 0.8], color: '#ffcf8a', int: 0.6, hemi: 0.55, sky: '#ffcf8a', ground: '#4a1a14', fill: 0.2, s: 14 };
const L_NIGHT = { dir: [0.45, 1, 0.7], color: '#b8c8ff', int: 1.3, hemi: 0.85, sky: '#7088d8', ground: '#2a3a3a', fill: 0.3, s: 40 };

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
function resetOV() { OV = { flash: 0, flashCol: '255,255,255', black: 0, tint: null, tintA: 0, glows: [], sepia: 0, rewind: 0, money: 0, moneyT: 0, smoke: 0, banner: 1, vaultEmpty: false, vaultDoor: 0, porch: () => 0, title: 0, sirens: 0, ledger: 0, myDoor: 0 }; }
const SIT = { lLeg: [-1.57, 0, 0], rLeg: [-1.57, 0, 0] };
function pushGlow(p, r, a, c = '255,220,120') { OV.glows.push({ p, r, a, c }); }
const sparkle = (t, t0, p, r = 260, c = '255,230,140') => { const k = seg(t, t0, t0 + 0.08) * (1 - seg(t, t0 + 0.1, t0 + 0.6)); if (k > 0) pushGlow(p, r * (0.6 + 0.6 * k), k, c); };

// ---------- props ----------
const PT = {};
function cardMesh(face = 'A♠', red = false, s = 1) { const g = new THREE.Group(); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.7 * s, 1.0 * s), new THREE.MeshStandardMaterial({ map: PT.cards[face] || (PT.cards[face] = cardTex(face, red)), roughness: 0.6 })); const b = new THREE.Mesh(new THREE.PlaneGeometry(0.7 * s, 1.0 * s), new THREE.MeshStandardMaterial({ map: PT.back, roughness: 0.6 })); b.rotation.y = Math.PI; b.position.z = -0.005; g.add(f); g.add(b); return g; }
function fan(c) { const g = new THREE.Group(); g.position.set(0, -2.05, 0.45); g.rotation.x = -Math.PI / 2 + 0.2; ['A♥', 'K♠', 'Q♥', 'J♣', '7♦'].forEach((f, i) => { const m = cardMesh(f, i % 2 === 0, 1.1); m.rotation.z = (i - 2) * 0.28; m.position.set((i - 2) * 0.12, 0.45, i * 0.01); g.add(m); }); c.rArm.add(g); return g; }
function inHand(c, obj, side = 'r', off = [0, -2.05, 0.3]) { obj.position.set(...off); (side === 'r' ? c.rArm : c.lArm).add(obj); return obj; }
function keyMesh() { const g = new THREE.Group(); const m = M('#ffcf33', { metalness: 0.85, roughness: 0.2, emissive: '#7a5a00', emissiveIntensity: 0.4 }); const r = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 8, 20), m); r.position.y = 0.5; g.add(r); g.add(at(rbox(0.12, 0.8, 0.08, m, 0.03), 0, 0, 0)); g.add(at(rbox(0.25, 0.1, 0.08, m, 0.02), 0.15, -0.3, 0)); g.add(at(rbox(0.2, 0.1, 0.08, m, 0.02), 0.13, -0.15, 0)); return g; }
function phoneMesh(tex) { const g = new THREE.Group(); g.add(at(rbox(0.75, 1.4, 0.1, M('#111'), 0.08), 0, 0, 0)); const p = plane(0.68, 1.3, tex, { emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.9 }); p.position.z = 0.056; g.add(p); return g; }
function envelope(tex) { const p = plane(1.6, 1.1, tex, { side: THREE.DoubleSide }); return p; }
function chains() { const g = new THREE.Group(); const m = M('#9aa3ad', { metalness: 0.85, roughness: 0.3 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const l = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 6, 12), m); l.position.set(Math.cos(a) * 1.35, 1.0 + r * 0.7, Math.sin(a) * 0.85); l.rotation.set(i % 2 ? Math.PI / 2 : 0, a, 0); g.add(l); } const lock = at(rbox(0.5, 0.6, 0.3, M('#c9a227', { metalness: 0.8, roughness: 0.3 }), 0.06), 0, 1.6, 0.95); g.add(lock); return g; }
// crowd helper: n NPCs in an area facing a point
function crowd(g, n, seed, area, face = [0, -14], skip = []) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const x = lerp(area[0], area[1], r()), z = lerp(area[2], area[3], r());
    if (skip.some(([sx, sz, rr]) => Math.hypot(x - sx, z - sz) < rr)) continue;
    const c = mk(npcCfg(seed * 31 + i)); c.place(x, 0.05, z, Math.atan2(face[0] - x, face[1] - z)); g.add(c.root); out.push({ c, ph: r() * 6, x, z });
  }
  return out;
}
const cheer = (p, t, k = 1) => p.forEach(({ c, ph }) => { const s = Math.sin(t * 9 + ph); c.pose({ lArm: [-2.6 * k + 0.3 * s, 0, 0.3], rArm: [-2.6 * k - 0.3 * s, 0, -0.3], bob: Math.max(0, s) * 0.35 * k }); c.face(k > 0.5 ? 'happy' : 'neutral'); });
const idle = (p, t, face = 'neutral') => p.forEach(({ c, ph }) => { c.pose({ head: [0, 0.15 * Math.sin(t * 0.8 + ph), 0], lArm: [0.05 * Math.sin(t + ph), 0, 0.05], rArm: [-0.05 * Math.sin(t + ph), 0, -0.05] }); c.face(face); });
function faceCam(o) { o.parent.updateMatrixWorld(true); const wq = new THREE.Quaternion(); o.parent.getWorldQuaternion(wq); const dir = camera.position.clone().sub(o.getWorldPosition(new THREE.Vector3())); const m = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); o.quaternion.setFromRotationMatrix(m).premultiply(wq.invert()); }
function moneyRain(t, k) { OV.money = k; OV.moneyT = t; }

// ======================================================================
function defineShots() {
  const TN = 'town', HO = 'hideout', VA = 'vault', DI = 'diner', ST = 'street';
  const L1 = { ...L_DAY, t: [0, 0, -10] };

  // 1: rule. NO MAGIC sign -> crane up over the square
  shot({ line: 1, set: TN, light: L1,
    build(g) { const p = crowd(g, 26, 1, [-20, 20, -6, 16]); return { p }; },
    update(t, s, c) { idle(s.p, t); const k = easeIO(seg(t, 0, c.d)); c.cam(lerpV([23, 6.5, 39], [30, 24, 58], k), lerpV([17, 6.4, 26], [2, 6, -14], easeIO(seg(t, 0.5, c.d))), lerp(36, 46, k)); },
    events: () => [[0, 'mus_A'], [0.02, 'stamp']] });

  // 2: Mr. Crown owns the bank, the police, half the houses
  shot({ line: 2, set: TN, light: L1,
    build(g) { const cr = mk(CAST.crown); cr.place(0, 2.4, -26.6, 0); g.add(cr.root); const gs = [-3, 3].map((x) => { const q = mk(CAST.guard); q.place(x, 2.4, -27.6, 0); g.add(q.root); return q; }); return { cr, gs }; },
    update(t, s, c) {
      s.cr.pose({ rArm: [0, 0, -2.5 + 0.35 * Math.sin(t * 6)], lArm: [0, 0, 0.1], head: [0, 0.2 * Math.sin(t * 2), 0] }); s.cr.face('smug'); s.gs.forEach((q) => q.pose({ lArm: [-0.4, 0, 0.6], rArm: [-0.4, 0, -0.6] }).face('deadpan'));
      const tb = c.w(2, 8), tp = c.w(2, 10), th = c.w(2, 12);
      camPath(c, t, [[0, [3, 6.2, -16], [0, 6.2, -26.6], 34, [2, 6.4, -17.5], [0, 6.4, -26.6]], [tb - 0.1, [0, 14, 10], [0, 14, -30], 52, [0, 12, 4], [0, 15, -30]], [tp - 0.1, [18, 8, -2], [52, 8, -6], 46, [22, 8, -4], [52, 9, -6]], [th - 0.1, [-28, 9, 20], [-58, 6, 0], 48, [-32, 10, 16], [-58, 6, -6]]], true);
    },
    events: (w) => [[w(2, 8), 'whoosh_small'], [w(2, 10), 'whoosh_small'], [w(2, 12), 'whoosh_small']] });

  // 3: the magic safety fee (bill at a door)
  shot({ line: 3, set: TN, light: { ...L_DAY, t: [-50, 0, -7] },
    build(g) { const q = mk(CAST.guard); q.place(-47.2, 0, -7.6, -Math.PI / 2); g.add(q.root); const h = mk(npcCfg(77)); h.place(-50.6, 0, -6.6, Math.PI / 2); g.add(h.root);
      const tx = textTex(480, 330, '#fff8ea', [['MAGIC SAFETY FEE', 50, '#1a1a1a', 0.2], ['$200', 120, '#d62828', 0.52], ['PAY OR ELSE ♛', 42, '#6a2bd1', 0.84]], { border: '#6a2bd1', bw: 10 });
      const e = envelope(tx); inHand(h, e, 'r', [0, -2.15, 0.6]); e.rotation.set(-1.3, 0, 0); return { q, h, e }; },
    update(t, s, c) {
      const tf = c.w(3, 6); s.q.pose({ rArm: [-1.0, 0, 0], lArm: [0, 0, 0.1] }).face('deadpan'); s.h.pose({ rArm: [-1.25, 0, -0.2], head: [0.35, 0, 0] }).face(t > tf ? 'shocked' : 'sad');
      s.e.rotation.set(-1.3 - 0.25, 0, 0);
      s.h.root.parent.updateMatrixWorld(true); const ep = new THREE.Vector3(); s.e.getWorldPosition(ep); ep.sub(new THREE.Vector3(...OFF.town));
      camPath(c, t, [[0, [-44, 6.5, -1], [-49, 4.5, -7], 40, [-45, 6.2, -2], [-49, 4.5, -7]], [tf - 0.15, [ep.x - 1.4, ep.y + 2.2, ep.z + 2.4], [ep.x, ep.y, ep.z], 36, [ep.x - 1.2, ep.y + 2.0, ep.z + 2.1], [ep.x, ep.y, ep.z]]], true); if (t > tf - 0.15) faceCam(s.e);
    },
    events: (w) => [[0.1, 'knock'], [w(3, 6), 'sting_small']] });

  // 4: nobody knows where the money goes (vault, chute pours)
  shot({ line: 4, set: VA, light: { ...L_VAULT, t: [0, 0, -3] },
    build(g) { const n = 160; const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshStandardMaterial({ map: PT.bill, side: THREE.DoubleSide }), n); im.frustumCulled = false; g.add(im); return { im, n }; },
    update(t, s, c) { const o = new THREE.Object3D(); const r = rng(5); for (let i = 0; i < s.n; i++) { const p = r(), a = r() * 6.3, sp = r(); const y = 9 - ((t * (6 + sp * 4) + p * 9) % 9); o.position.set(Math.cos(a) * (1 + (9 - y) * 0.25), y + 0.3, -3 + Math.sin(a) * (1 + (9 - y) * 0.2)); o.rotation.set(t * 3 + i, t * 2 + i * 0.7, 0); o.updateMatrix(); s.im.setMatrixAt(i, o.matrix); } s.im.instanceMatrix.needsUpdate = true;
      const k = easeIO(seg(t, 0, c.d)); c.cam(lerpV([10, 3, 12], [7, 6, 10], k), [0, 4.5, -3], 46); },
    events: () => [[0, 'coins', { dur: 1.6 }]] });

  // 5: four of us (hideout, round table)
  const crew = (g, standing = false) => { const o = {}; [['ava', -5.2, 0, Math.PI / 2], ['jinx', 0, -5.2, 0], ['theo', 5.2, 0, -Math.PI / 2], ['me', 0, 5.2, Math.PI]].forEach(([k, x, z, ry]) => { const c = mk(CAST[k]); c.place(x, standing ? 0 : 0.1, z, ry); g.add(c.root); o[k] = c; }); return o; };
  shot({ line: 5, set: HO, light: L_HIDE,
    build(g) { return crew(g); },
    update(t, s, c) { const k = easeIO(seg(t, 0, c.d)); for (const [n, ch] of Object.entries(s)) { ch.pose({ ...SIT, lArm: [-1.0, 0, 0.2], rArm: [-1.0, 0, -0.2], body: [0.3, 0, 0], head: [-0.1 + 0.15 * Math.sin(t * 3 + n.length), 0, 0] }); ch.face(t > c.d * 0.5 ? 'fight' : 'focus'); }
      c.cam(lerpV([9, 13, 13], [6, 9.5, 9], k), [0, 3.4, 0], 44); },
    events: () => [[0.1, 'heist_hit']] });

  // 6: intros: Ava cards / Jinx wallet / Theo mind / me chains
  shot({ line: 6, set: HO, light: L_HIDE,
    build(g) { const o = {}; [['ava', -6], ['jinx', -2], ['theo', 2], ['me', 6]].forEach(([k, x]) => { const c = mk(CAST[k]); c.place(x, 0, 2.5, 0); g.add(c.root); o[k] = c; });
      o.fan = fan(o.ava); o.wal = inHand(o.jinx, at(rbox(0.9, 0.15, 0.65, M('#5a3a22'), 0.05), 0, 0, 0), 'r', [0, -2.15, 0.4]); o.ch = chains(); o.me.root.add(o.ch); o.ch2 = o.ch.children.slice(); return o; },
    update(t, s, c) {
      const ta = c.w(6, 0), tj = c.w(6, 3), tt = c.w(6, 6), tm = c.w(6, 9), te = c.w(6, 12);
      s.ava.pose({ rArm: [-1.5, 0, -0.1], lArm: [-0.4, 0, 0.2], head: [0, 0.2, 0] }).face(t > ta + 0.3 ? 'smug' : 'neutral'); s.fan.scale.setScalar(Math.max(0.01, backOut(seg(t, ta + 0.1, ta + 0.5))));
      const wf = seg(t, tj, tj + 0.6); s.jinx.pose({ rArm: [-1.3 - 0.8 * Math.sin(wf * Math.PI), 0, -0.1] }).face(t > tj ? 'smug' : 'neutral'); s.wal.rotation.set(wf * Math.PI * 4, 0, 0); s.wal.position.y = -2.15 - Math.sin(wf * Math.PI) * 0.6;
      s.theo.pose({ lArm: [-2.75, 0, -0.6], rArm: [-2.75, 0, 0.6] }).face(t > tt ? 'focus' : 'neutral'); s.theo.glow(t > tt + 0.1 && t < tm);
      const free = seg(t, te - 0.15, te + 0.5); s.ch.children.forEach((l, i) => { l.position.y = (l.userData.y0 ??= l.position.y) - free * free * (2 + (i % 5)); l.position.x = (l.userData.x0 ??= l.position.x) * (1 + free * 0.8); }); s.ch.visible = free < 0.98;
      s.me.pose({ lArm: free > 0.1 ? [-2.8, 0, 0.4] : [0, 0, 0.05], rArm: free > 0.1 ? [-2.8, 0, -0.4] : [0, 0, -0.05], body: [0, 0, free < 0.1 ? 0.05 * Math.sin(t * 20) : 0] }).face(free > 0.1 ? 'happy' : 'focus');
      if (t > tt + 0.1 && t < tm) pushGlow([2, 4.7, 3.2], 300, 0.5, '170,110,255');
      sparkle(t, te, [6, 3, 3.5], 380);
      camPath(c, t, [[0, [-5.2, 5.6, 8.0], [-6, 4.4, 2.5], 34, [-5.5, 5.5, 7.6], [-6, 4.4, 2.5]], [tj - 0.05, [-1.5, 4.6, 7.6], [-2, 3.6, 2.5], 34, [-1.7, 4.4, 7.2], [-2, 3.4, 2.5]], [tt - 0.05, [2, 5.0, 6.4], [2, 4.7, 2.5], 30, [2, 5.0, 5.8], [2, 4.7, 2.5]], [tm - 0.05, [6.5, 5.6, 10], [6, 3.4, 2.5], 38, [6.4, 5.4, 9.2], [6, 3.4, 2.5]]], true);
    },
    events: (w) => [[w(6, 0) + 0.15, 'card_fan'], [w(6, 3) + 0.1, 'swish'], [w(6, 6) + 0.1, 'mind'], [w(6, 12), 'chains_drop']] });

  // 7: Saturday noon, the square fills up
  shot({ line: 7, set: TN, light: L1,
    build(g) { const p = crowd(g, 46, 7, [-18, 18, -6, 18], [0, -14]); const a = mk(CAST.ava); a.place(-3, 1.8, -13, 0); g.add(a.root); const m = mk(CAST.me); m.place(3, 1.8, -13, 0); g.add(m.root); return { p, a, m }; },
    update(t, s, c) { OV.banner = 0.05; idle(s.p, t); s.a.walk(t * 6, 0.3).face('happy'); s.m.pose({ rArm: [-2.6, 0, -0.3] }).face('happy');
      const k = easeIO(seg(t, 0, c.d)); c.cam(lerpV([0, 46, 60], [0, 12, 22], k), lerpV([0, 0, -10], [0, 5, -14], k), lerp(50, 44, k)); },
    events: () => [[0, 'mus_B'], [0.2, 'crowd_murmur', { dur: 3.8 }]] });

  // 8: A magic show (banner drops)
  shot({ line: 8, set: TN, light: L1,
    build(g) { const p = crowd(g, 34, 8, [-16, 16, -6, 6]); return { p }; },
    update(t, s, c) { const k = backOut(seg(t, 0.05, 0.45)); OV.banner = Math.max(0.05, k); cheer(s.p, t, seg(t, 0.3, 0.6)); for (let i = 0; i < 6; i++) sparkle(t, 0.3 + i * 0.07, [-8 + i * 3.2, 9 + (i % 2) * 2, -17], 220, ['255,230,140', '255,140,220', '140,220,255'][i % 3]);
      c.cam(lerpV([0, 8, 15], [0, 8.5, 12], seg(t, 0, c.d)), [0, 8.5, -16], 46); },
    events: () => [[0.05, 'banner'], [0.3, 'crowd_gasp'], [0.35, 'sparkle']] });

  // 9: "We need a volunteer!"
  shot({ line: 9, set: TN, light: L1,
    build(g) { const a = mk(CAST.ava); a.place(-3, 1.8, -12.5, 0.15); g.add(a.root); const f = fan(a); return { a, f }; },
    update(t, s, c) { s.a.pose({ lArm: [-3.0, 0, 0.3], rArm: [-1.2, 0, -0.2], head: [-0.15, 0, 0] }).face(Math.floor(t * 9) % 2 ? 'talk' : 'happy'); c.cam(lerpV([-1.2, 2.6, -4.5], [-1.5, 2.8, -5.2], seg(t, 0, c.d)), [-3, 5.4, -12.5], 40); },
    events: () => [] });

  // 10: man in a gray coat raises his hand
  shot({ line: 10, set: TN, light: L1,
    build(g) { const p = crowd(g, 40, 10, [-16, 16, -6, 14], [0, -14], [[2.5, -3, 2.6], [0.5, -6, 2.6], [-1.5, -9, 2.6]]); const gm = mk(CAST.gray); gm.place(2.5, 0.05, -3, Math.atan2(-2.5, -11)); g.add(gm.root); const a = mk(CAST.ava); a.place(-3, 1.8, -12.5, 0.6); g.add(a.root); return { p, gm, a }; },
    update(t, s, c) { idle(s.p, t, 'neutral'); const tr = c.w(10, 6); const up = easeOut(seg(t, tr - 0.3, tr + 0.2)); s.gm.pose({ rArm: [-2.9 * up, 0, -0.2] }).face('neutral'); s.a.pose({ rArm: [-1.6, 0.5, 0] }).face(t > c.w(10, 8) ? 'smug' : 'neutral');
      c.cam(lerpV([-5.4, 7.4, -13.9], [-5.1, 7.2, -13.4], seg(t, 0, c.d)), lerpV([1.5, 3.5, -4], [2.5, 4.6, -3], seg(t, 0, c.d)), 36); },
    events: (w) => [[w(10, 8), 'pop_small']] });

  // stage helpers: Theo + gray man on stage
  const stagePair = (g) => { const th = mk(CAST.theo); th.place(-1.9, 1.8, -12.4, 0.7); g.add(th.root); const gm = mk(CAST.gray); gm.place(1.9, 1.8, -12.4, -0.7); g.add(gm.root); return { th, gm }; };
  // 11: Theo stared into his eyes
  shot({ line: 11, set: TN, light: L1,
    build(g) { return stagePair(g); },
    update(t, s, c) { s.th.pose({ lArm: [-2.75, 0, -0.6], rArm: [-2.75, 0, 0.6] }).face('focus'); s.th.glow(t > 0.3); s.gm.pose({}).face('neutral'); pushGlow([-2.0, 6.5, -12.1], 260 + 40 * Math.sin(t * 8), 0.45 * seg(t, 0.2, 0.6), '170,110,255');
      c.cam(lerpV([1.2, 6.9, -8.0], [0.8, 6.8, -8.6], seg(t, 0, c.d)), [-2.2, 6.2, -12.4], 38); },
    leave() {},
    events: () => [[0.2, 'mind']] });
  // 12: "You're thinking of a number. Seven million dollars."
  shot({ line: 12, set: TN, light: L1,
    build(g) { return stagePair(g); },
    update(t, s, c) { const talking = t > 0.05 && t < c.d - 0.2; s.th.pose({ lArm: [-2.75, 0, -0.6], rArm: [-2.75, 0, 0.6], head: [0, 0.1 * Math.sin(t * 2), 0] }).face(talking && Math.floor(t * 9) % 2 ? 'talk' : 'smug'); s.th.glow(true); s.gm.pose({ lArm: [-0.3, 0, 0.4], rArm: [-0.3, 0, -0.4] }).face(t > c.w(12, 5) ? 'scared' : 'neutral');
      pushGlow([-2.0, 6.5, -12.1], 240, 0.35, '170,110,255'); c.cam(lerpV([0, 6.6, 3.0], [0, 6.4, 1.4], seg(t, 0, c.d)), [0, 5.0, -12.4], 40); },
    events: (w) => [[w(12, 5), 'sting_small']] });
  // 13: the man went pale
  shot({ line: 13, set: TN, light: L1,
    build(g) { const o = stagePair(g); o.skin = []; o.gm.root.traverse((m) => { if (m.isMesh && m.material.color && m.material.color.getHexString() === 'a8714d') o.skin.push(m.material); }); return o; },
    update(t, s, c) { const k = seg(t, 0.1, 0.7); s.skin.forEach((m) => m.color.set('#a8714d').lerp(new THREE.Color('#e9e6de'), k)); s.gm.pose({ head: [0.05 * Math.sin(t * 30) * k, 0, 0] }).face('scared'); s.th.pose({}).face('smug');
      c.cam(lerpV([-0.2, 6.6, -9.5], [0, 6.6, -9.9], seg(t, 0, c.d)), [2.2, 6.4, -12.4], 40); },
    leave() { this.__s && 0; },
    events: () => [[0.1, 'gulp']] });

  // 14: I snapped my fingers
  shot({ line: 14, set: TN, light: L1,
    build(g) { const m = mk(CAST.me); m.place(3.6, 1.8, -12.0, -0.25); g.add(m.root); return { m }; },
    update(t, s, c) { const ts = c.w(14, 1); s.m.pose({ rArm: [-2.6, 0, -0.35 + (t > ts ? 0.15 : 0)], head: [-0.1, 0, 0] }).face(t > ts ? 'smug' : 'focus'); sparkle(t, ts, [4.6, 8.3, -11.6], 420);
      if (t > ts) OV.flash = 0.6 * (1 - seg(t, ts, ts + 0.25));
      c.cam(lerpV([1.0, 6.2, -4.8], [1.2, 6.3, -5.6], seg(t, 0, c.d)), [3.9, 6.6, -12], 40); },
    events: (w) => [[w(14, 1), 'snap']] });

  // 15: money started falling from the sky
  shot({ line: 15, set: TN, light: L1,
    build(g) { const p = crowd(g, 46, 15, [-18, 18, -6, 12]); return { p }; },
    update(t, s, c) { moneyRain(t, 1); cheer(s.p, t, seg(t, 0.3, 0.8)); c.cam(lerpV([2, 4.2, 23], [0, 4.6, 19], seg(t, 0, c.d)), [0, 11, -10], 52); },
    events: () => [[0, 'money_rain', { dur: 6 }], [0.3, 'crowd_cheer', { dur: 2.4 }]] });

  // 16: "Arrest them!"
  shot({ line: 16, set: TN, light: L1,
    build(g) { const cr = mk(CAST.crown); cr.place(0, 2.4, -26.0, 0); g.add(cr.root); const cops = [-5, 5, -8, 8].map((x, i) => { const q = mk(CAST.cop); q.place(x, 2.4, -27 + i, 0); g.add(q.root); return q; }); return { cr, cops }; },
    update(t, s, c) { moneyRain(t + 2.2, 1); s.cr.pose({ rArm: [-1.6, 0, 0], lArm: [-0.4, 0, 0.6], body: [0.1, 0, 0] }).face('yell'); s.cops.forEach((q, i) => { q.root.position.z = -27 + i + t * 9; q.run(t * 14 + i).face('angry'); });
      c.cam(add3(lerpV([-2.6, 3.2, -17.5], [-2.3, 3.0, -18.5], seg(t, 0, c.d)), shake(t, 0.08)), [0, 6.8, -26], 38); },
    events: () => [[0, 'mus_C'], [0.05, 'whistle']] });

  // 17: Ava threw one card -> smoke
  shot({ line: 17, set: TN, light: L1,
    build(g) { const o = {}; [['ava', -3], ['theo', -0.8], ['me', 1.6], ['jinx', 4]].forEach(([k, x]) => { const c = mk(CAST[k]); c.place(x, 1.8, -12.5, 0); g.add(c.root); o[k] = c; }); const gm = mk(CAST.gray); gm.place(6.5, 1.8, -12.8, -0.3); g.add(gm.root); o.gm = gm; o.card = cardMesh('A♠', false, 1.4); g.add(o.card); return o; },
    update(t, s, c) { moneyRain(t + 4.4, 0.6); const th = c.w(17, 1), tl = c.w(17, 6); const tk = seg(t, th, th + 0.45);
      s.ava.pose({ rArm: [lerp(-2.6, -0.8, easeOut(seg(t, th - 0.05, th + 0.15))), 0, -0.4] }).face('fight'); ['theo', 'me', 'jinx'].forEach((k) => s[k].pose({}).face('smug')); s.gm.pose({}).face('neutral');
      s.card.visible = tk > 0 && tk < 1; s.card.position.set(lerp(-2.4, 0.5, tk), lerp(5.4, 2.2, tk) + Math.sin(tk * Math.PI) * 1.4, lerp(-12, -8.5, tk)); s.card.rotation.set(0, tk * 18, 0.3);
      OV.smoke = easeOut(seg(t, th + 0.4, tl + 0.4)); if (t > th + 0.42 && t < th + 0.6) OV.flash = 0.5;
      c.cam(lerpV([0, 6.5, 6], [0, 6.2, 4], seg(t, 0, c.d)), [0.5, 5, -12], 44); },
    events: (w) => [[w(17, 1), 'whoosh_small'], [w(17, 1) + 0.42, 'smoke_bomb']] });

  // 18: when it cleared, we were gone
  shot({ line: 18, set: TN, light: L1,
    build(g) { const cops = [-4, -1, 2, 5].map((x, i) => { const q = mk(CAST.cop); q.place(x, 1.8, -12 + (i % 2), 0); g.add(q.root); return q; }); const card = cardMesh('A♠', false, 1.4); card.rotation.x = -Math.PI / 2; card.position.set(0.5, 1.83, -10.5); card.rotation.z = 0.4; g.add(card); return { cops }; },
    update(t, s, c) { OV.smoke = 1 - easeIO(seg(t, 0, c.d * 0.8)); s.cops.forEach((q, i) => q.pose({ head: [0, 0.8 * Math.sin(t * 3 + i), 0], lArm: [-0.4, 0, 0.5], rArm: [-0.4, 0, -0.5] }).face('shocked'));
      c.cam(lerpV([0, 6, 4], [0, 4.5, -1], easeIO(seg(t, 0, c.d))), [0.5, 3, -11], 44); },
    events: () => [[0.6, 'sting_small']] });

  // 19: here's what really happened (rewind)
  shot({ line: 19, set: TN, light: L1,
    build(g) { const p = crowd(g, 40, 19, [-18, 18, -6, 16]); return { p }; },
    update(t, s, c) { OV.rewind = 1; moneyRain(6 - t * 3, 1); s.p.forEach(({ c: ch, ph }) => ch.walk(-t * 10 + ph, 0.6)); c.cam(lerpV([0, 30, 34], [0, 26, 30], seg(t, 0, c.d)), [0, 2, -12], 46, 0.03 * Math.sin(t * 20)); },
    events: () => [[0, 'mus_stop'], [0, 'rewind', { dur: 1.4 }]] });

  // 20: Theo's dad counted money for Mr. Crown (vault flashback)
  shot({ line: 20, set: VA, light: { ...L_VAULT, t: [-6, 0, 6] },
    build(g) { const d = mk(CAST.gray); d.place(-6, 0.25, 8.2, Math.PI); g.add(d.root); const ch = new THREE.Group(); ch.add(at(rbox(2, 0.3, 2, M('#3a3a3a'), 0.06), 0, 1.6, 0)); ch.position.set(-6, 0, 8.2); g.add(ch); const cr = mk(CAST.crown); cr.place(-2.8, 0, 10.6, Math.PI + 0.5); g.add(cr.root); return { d, cr }; },
    update(t, s, c) { OV.sepia = 1; const ct = Math.sin(t * 12); s.d.pose({ ...SIT, lArm: [-1.3 + 0.15 * ct, 0, 0.2], rArm: [-1.3 - 0.15 * ct, 0, -0.2], head: [0.4, 0, 0] }).face('sad'); s.cr.pose({ lArm: [-1.4, 0, 0.9], rArm: [-1.4, 0, -0.9] }).face('smug');
      c.cam(lerpV([-6, 6.2, -1], [-5, 6.4, 0.5], seg(t, 0, c.d)), [-5, 4.4, 8.5], 42); },
    events: () => [[0, 'mus_D'], [0.1, 'coins', { dur: 2 }]] });

  // 21: ledger close-up: seven million
  shot({ line: 21, set: VA, light: { ...L_VAULT, t: [-6, 0, 6] },
    build() { return {}; },
    update(t, s, c) { OV.sepia = 1; OV.ledger = seg(t, c.w(21, 0), c.w(21, 2) + 0.5); c.cam(lerpV([-6.2, 7.4, 8.2], [-6.0, 6.6, 7.6], seg(t, 0, c.d)), [-6.1, 3.62, 6.35], 40); },
    events: (w) => [[w(21, 0), 'pencil', { dur: 0.6 }], [w(21, 2), 'sting_small']] });

  // 22: the night before, Jinx took the vault key (diner flashback)
  shot({ line: 22, set: DI, light: L_DINER,
    build(g) { const cr = mk(CAST.crown); cr.place(0, 0.15, 3.6, Math.PI); g.add(cr.root); const j = mk(CAST.waiter); j.place(-3.4, 0, 3.6, Math.PI / 2); g.add(j.root); const k = keyMesh(); k.scale.setScalar(0.9); g.add(k); return { cr, j, k }; },
    update(t, s, c) { OV.sepia = 1; const tk = c.w(22, 4), tkey = c.w(22, 7); const grab = seg(t, tk - 0.1, tk + 0.5);
      s.cr.pose({ ...SIT, lArm: [-1.2 + 0.3 * Math.sin(t * 5), 0, 0.2], rArm: [-1.1, 0, -0.2], head: [0.2 * Math.sin(t * 2), 0.3, 0] }).face(Math.floor(t * 4) % 3 ? 'happy' : 'smug');
      const show = easeIO(seg(t, tkey - 0.5, tkey + 0.1)); s.j.root.rotation.y = lerp(Math.PI / 2, 3.95, show);
      s.j.pose({ lArm: [-1.6 * (1 - show), 0, 0.3], rArm: show > 0 ? [lerp(-0.6, -2.5, show), 0, lerp(-0.3, -0.5, show)] : [-0.6 - 0.6 * Math.sin(grab * Math.PI), 0.4, -0.3] }).face(t > tk ? 'smug' : 'neutral');
      s.j.root.parent.updateMatrixWorld(true); const hand = new THREE.Vector3(0, -2.0, 0.3); s.j.rArm.localToWorld(hand); s.j.root.parent.worldToLocal(hand); const pocket = [-1.15, 3.0, 3.6];
      s.k.visible = grab > 0.3; s.k.position.set(...lerpV(pocket, [hand.x, hand.y, hand.z], seg(grab, 0.3, 0.8))); s.k.rotation.set(0, t * 2, 0.4);
      if (t > tkey - 0.05) pushGlow([s.k.position.x, s.k.position.y + 0.3, s.k.position.z], 160 + 60 * Math.sin(t * 10), 0.7);
      camPath(c, t, [[0, [-8, 7, 10], [-1, 3.8, 3.6], 40, [-7, 6.6, 9], [-1, 3.8, 3.6]], [tkey - 0.4, [-6.8, 5.8, 0.0], [-3.4, 5.0, 3.6], 40, [-6.4, 5.6, 0.4], [-3.4, 5.0, 3.6]]], true); },
    events: (w) => [[0.05, 'plate'], [w(22, 7), 'glint']] });

  // 23: we gave the town its money back (vault door opens)
  shot({ line: 23, set: VA, light: { ...L_VAULT, t: [0, 0, 8] },
    build(g) { const o = {}; [['ava', -4], ['jinx', -1.3], ['theo', 1.3], ['me', 4]].forEach(([k, x]) => { const c = mk(CAST[k]); c.place(x, 0, 21, Math.PI); g.add(c.root); o[k] = c; }); return o; },
    update(t, s, c) { const op = easeIO(seg(t, 0.05, 1.3)); OV.vaultDoor = op; const walk = seg(t, 1.0, c.d);
      ['ava', 'jinx', 'theo', 'me'].forEach((k, i) => { s[k].root.position.z = 21 - walk * 7; s[k].walk(t * 9 + i, walk > 0 && walk < 1 ? 0.6 : 0, {}).face('happy'); });
      if (t > c.w(23, 4)) moneyRain(t, 0.25);
      c.cam(lerpV([2, 4, -2], [1, 4.2, 1], seg(t, 0, c.d)), [0, 6, 17], 50); },
    events: () => [[0.05, 'vault_open']] });

  // 24: but the Crowns don't lose (empty vault)
  shot({ line: 24, set: VA, light: { ...L_VAULT, int: 0.7, hemi: 0.5, t: [0, 0, 0] },
    build(g) { const cr = mk(CAST.crown); cr.place(0, 0, 1, 0.3); g.add(cr.root); return { cr }; },
    update(t, s, c) { OV.vaultEmpty = true; s.cr.pose({ lArm: [-2.8 + 0.4 * Math.sin(t * 14), 0, 0.4], rArm: [-2.8 - 0.4 * Math.sin(t * 14), 0, -0.4] }).face('yell'); c.cam(add3(lerpV([3.6, 1.6, 9.5], [3.2, 1.8, 8.6], seg(t, 0, c.d)), shake(t, 0.05)), [0, 4.8, 1], 40); },
    events: () => [[0, 'mus_E'], [0.05, 'hit_low']] });

  // street helpers
  const crownFam = (g, x0 = 6) => { const o = { mr: mk(CAST.crown), mrs: mk(CAST.mrscrown), bl: mk(CAST.blake, 0.8), gs: [] }; g.add(o.mr.root); g.add(o.mrs.root); g.add(o.bl.root); for (let i = 0; i < 10; i++) { const q = mk(CAST.guard); g.add(q.root); o.gs.push(q); } return o; };
  const famPlace = (o, dx = 0, t = 0, walking = false) => { o.mr.place(3.5 + dx, 0.05, -10.5, Math.PI); o.mrs.place(6.2 + dx, 0.05, -10.0, Math.PI - 0.2); o.bl.place(1.2 + dx, 0.05, -9.8, Math.PI + 0.2); o.gs.forEach((q, i) => { q.place(-3 + (i % 5) * 3.6 + dx + (i < 5 ? 0 : 1.8), 0.05, -5.5 + Math.floor(i / 5) * 3.2, Math.PI); if (walking) q.walk(t * 7 + i, 0.6).face('deadpan'); else q.pose({ lArm: [-0.4, 0, 0.6], rArm: [-0.4, 0, -0.6] }).face('deadpan'); }); };
  const meAtDoor = (g) => { const m = mk(CAST.me); m.place(0, 0.4, -15.4, 0); g.add(m.root); return m; };
  // 25: the Crown family at my door with twenty guards
  shot({ line: 25, set: ST, light: { ...L_NIGHT, t: [10, 0, -8] },
    build(g) { const o = crownFam(g); o.me = meAtDoor(g); return o; },
    update(t, s, c) { OV.porch = (x) => (x === 0 ? 1 : 0); const k = seg(t, 0, c.d); const dx = lerp(34, 0, easeOut(k)); famPlace(s, dx, t, k < 0.95); [s.mr, s.mrs, s.bl].forEach((q, i) => { k < 0.95 ? q.walk(t * 7 + i, 0.5) : q.pose({}); q.face('smug'); }); s.me.pose({}).face('scared');
      c.cam(lerpV([-7, 9, -13], [-6, 7.5, -12], k), lerpV([24, 3, -6], [6, 4, -8], easeIO(k)), 46); },
    events: () => [[0, 'march', { dur: 3.4 }]] });

  // 26: Mrs. Crown: "Return every dollar, or your family loses this house."
  shot({ line: 26, set: ST, light: { ...L_NIGHT, t: [3, 0, -10] },
    build(g) { const o = crownFam(g); o.me = meAtDoor(g); famPlace(o); return o; },
    update(t, s, c) { OV.porch = (x) => (x === 0 ? 1 : 0); const talking = t < c.d - 0.2; s.mrs.place(4.0, 0.05, -12.2, Math.PI - 0.3); s.mrs.pose({ rArm: [-1.6, -0.3, 0], head: [0, 0.1 * Math.sin(t * 3), 0] }).face(talking && Math.floor(t * 9) % 2 ? 'yell' : 'angry'); s.mr.pose({}).face('smug'); s.bl.pose({}).face('smug'); s.me.pose({}).face('scared');
      c.cam(lerpV([2.0, 5.1, -16.4], [2.3, 5.1, -16.0], seg(t, 0, c.d)), [4.0, 4.9, -12.2], 36); },
    events: () => [] });

  // 27: mom, dad, grandma step out
  shot({ line: 27, set: ST, light: { ...L_NIGHT, t: [0, 0, -14] },
    build(g) { const o = { me: meAtDoor(g), mom: mk(CAST.mom), dad: mk(CAST.dad), gma: mk(CAST.grandma, 0.9) }; [o.mom, o.dad, o.gma].forEach((q) => g.add(q.root)); return o; },
    update(t, s, c) { OV.porch = (x) => (x === 0 ? 1 : 0); OV.myDoor = easeOut(seg(t, 0, 0.4));
      const ts = [c.w(27, 2), c.w(27, 5), c.w(27, 8)]; const tgt = [[-3.2, -14.6], [3.2, -14.4], [-6.2, -14.0]];
      [s.mom, s.dad, s.gma].forEach((q, i) => { const k = easeOut(seg(t, ts[i] - 0.35, ts[i] + 0.4)); q.place(lerp(0, tgt[i][0], k), 0.4, lerp(-18.5, tgt[i][1], k), 0); q.root.visible = k > 0; k < 1 ? q.walk(t * 9, 0.6) : q.pose({ lArm: [0, 0, 0.3], rArm: [0, 0, -0.3] }); q.face('fight'); });
      s.me.place(0, 0.4, -13.8, 0); s.me.pose({}).face(t > ts[0] ? 'hopeful' : 'scared');
      c.cam(lerpV([0.5, 6.4, -1.0], [0.3, 6.2, -2.4], seg(t, 0, c.d)), [-1.2, 4.0, -15.5], 48); },
    events: (w) => [[0.05, 'door_creak'], [w(27, 2), 'step'], [w(27, 5), 'step'], [w(27, 8), 'slipper']] });

  // 28: every porch light on the street turns on
  shot({ line: 28, set: ST, light: { ...L_NIGHT, t: [0, 0, 0] },
    build() { return {}; },
    update(t, s, c) { const k = seg(t, 0.1, c.d - 0.2); OV.porch = (x) => (Math.abs(x) <= k * 95 ? 1 : 0); c.cam(lerpV([70, 16, 4], [64, 15, 3], seg(t, 0, c.d)), [-30, 2, -12], 46); },
    events: () => [[0.1, 'lights_on', { dur: 1.8 }]] });

  // 29: every family walked outside and stood with us
  shot({ line: 29, set: ST, light: { ...L_NIGHT, t: [0, 0, -8] },
    build(g) { const o = crownFam(g); famPlace(o); o.me = meAtDoor(g); o.fam = [mk(CAST.mom), mk(CAST.dad), mk(CAST.grandma, 0.9)]; o.fam.forEach((q, i) => { q.place([-2.6, 2.6, -5][i], 0.4, -14.3, 0); g.add(q.root); });
      const r = rng(29); o.walkers = []; for (let i = 0; i < 34; i++) { const c = mk(npcCfg(300 + i)); const sx = (r() - 0.5) * 120, side = r() > 0.5 ? -1 : 1; const tx = -14 + (i % 12) * 2.4 - (i % 12 > 5 ? -3.5 : 0), tz = -15.5 + Math.floor(i / 12) * 1.6 - (Math.abs(-14 + (i % 12) * 2.4) < 8 ? 3.8 : 0); g.add(c.root); o.walkers.push({ c, sx, sz: side * 20, tx: tx + (tx > -7 ? 14 : 0), tz, d: r() * 0.8 }); } o.me.place(0, 0.4, -13.8, 0); return o; },
    update(t, s, c) { OV.porch = () => 1; s.walkers.forEach(({ c: ch, sx, sz, tx, tz, d }, i) => { const k = easeOut(seg(t, d, d + 1.8)); const x = lerp(sx, tx, k), z = lerp(sz, tz, k); ch.place(x, 0.05, z, k < 1 ? Math.atan2(tx - sx, tz - sz) : 0); k < 1 ? ch.walk(t * 9 + i, 0.6) : ch.pose({ lArm: [-0.2, 0, 0.3], rArm: [-0.2, 0, -0.3] }); ch.face('fight'); });
      s.fam.forEach((q) => q.pose({}).face('fight')); s.me.pose({}).face('happy'); s.mr.pose({}).face(t > 1.4 ? 'shocked' : 'smug'); s.mrs.pose({}).face('shocked'); s.bl.pose({}).face('scared'); s.gs.forEach((q, i) => q.pose({ head: [0, 0.5 * Math.sin(t * 2 + i), 0] }).face('scared'));
      const k = easeIO(seg(t, 0, c.d)); c.cam(lerpV([24, 9, 5], [16, 20, 12], k), [0, 3, -12], 48); },
    events: () => [[0, 'mus_F'], [0.2, 'crowd_steps', { dur: 2.6 }]] });

  // 30: "You can't prove anything."
  shot({ line: 30, set: ST, light: { ...L_NIGHT, t: [3, 0, -10] },
    build(g) { const o = crownFam(g); famPlace(o); return o; },
    update(t, s, c) { OV.porch = () => 1; s.mr.place(3.0, 0.05, -11.2, Math.PI - 0.2); s.mr.pose({ lArm: [-0.3, 0, 0.5], rArm: [-1.3, 0.4, -0.2] }).face(t < c.d - 0.2 && Math.floor(t * 9) % 2 ? 'talk' : 'smug'); c.cam(lerpV([1.6, 5.0, -16.0], [1.8, 5.0, -15.6], seg(t, 0, c.d)), [3.0, 4.8, -11.2], 38); },
    events: () => [] });

  // 31: I smiled. "Check your pocket."
  shot({ line: 31, set: ST, light: { ...L_NIGHT, t: [0, 0, -14] },
    build(g) { const m = mk(CAST.me); m.place(0, 0.4, -13.8, 0.25); g.add(m.root); return { m }; },
    update(t, s, c) { const tq = c.w(31, 2); s.m.pose({ rArm: t > tq ? [-1.3, 0.3, 0] : [0, 0, 0] }).face(t > tq && Math.floor(t * 9) % 2 ? 'talk' : 'smug'); c.cam(lerpV([1.8, 5.4, -8.0], [1.6, 5.3, -8.6], seg(t, 0, c.d)), [0.1, 4.6, -13.8], 40); },
    events: () => [[0.05, 'ding']] });

  // 32: his phone had been live-streaming since the magic show
  shot({ line: 32, set: ST, light: { ...L_NIGHT, t: [3, 0, -10] },
    build(g) { const cr = mk(CAST.crown); cr.place(3.0, 0.05, -11.2, Math.PI - 0.2); g.add(cr.root); const ph = phoneMesh(PT.phone); inHand(cr, ph, 'r', [0, -2.15, 0.35]); ph.rotation.set(-Math.PI / 2 + 0.1, Math.PI, 0); return { cr, ph }; },
    update(t, s, c) { OV.porch = () => 1; const up = easeOut(seg(t, 0, 0.5)); s.cr.pose({ rArm: [-0.2 - 1.2 * up, 0.2, 0.1], head: [0.4 * up, 0, 0] }).face(t > c.w(32, 3) ? 'shocked' : 'neutral'); drawPhone(PT.phone, Math.floor(48213 + t * 1800), t);
      s.cr.root.parent.updateMatrixWorld(true); const hp = new THREE.Vector3(); s.ph.getWorldPosition(hp); const off = OFF.street; hp.sub(new THREE.Vector3(...off));
      camPath(c, t, [[0, [0.6, 6.4, -15.4], [3, 4.8, -11.2], 38, [1.0, 6.2, -15], [3, 4.6, -11.2]], [0.7, [hp.x - 1.6, hp.y + 0.9, hp.z - 1.7], [hp.x, hp.y, hp.z], 34, [hp.x - 1.3, hp.y + 0.7, hp.z - 1.4], [hp.x, hp.y, hp.z]]], true); s.ph.parent.updateMatrixWorld(true); const wq = new THREE.Quaternion(); s.ph.parent.getWorldQuaternion(wq); const dir = camera.position.clone().sub(s.ph.getWorldPosition(new THREE.Vector3())); const m = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); s.ph.quaternion.setFromRotationMatrix(m).premultiply(wq.invert()); },
    events: (w) => [[0.1, 'swish'], [w(32, 3), 'notif']] });

  // 33: the whole town heard every word (everyone holding up phones)
  shot({ line: 33, set: ST, light: { ...L_NIGHT, t: [0, 0, -12] },
    build(g) { const o = crownFam(g); famPlace(o); o.gs.forEach((q) => (q.root.visible = false)); o.p = crowd(g, 30, 33, [-16, 16, -17, -12], [3, -10], [[0, -14, 1.5], [3, -11, 2]]); o.p.forEach(({ c }) => { const ph = phoneMesh(PT.phone); ph.scale.setScalar(0.8); inHand(c, ph, 'r', [0, -2.1, 0.4]); ph.rotation.set(-0.3, 0, 0); }); return o; },
    update(t, s, c) { OV.porch = () => 1; drawPhone(PT.phone, Math.floor(53000 + t * 2500), t + 2.7); s.p.forEach(({ c: ch, ph }) => ch.pose({ rArm: [-2.0 + 0.05 * Math.sin(t * 3 + ph), 0, -0.1] }).face('angry')); s.mr.pose({ lArm: [-0.5, 0, 0.6], rArm: [-0.5, 0, -0.6] }).face('scared'); s.mrs.pose({}).face('shocked'); s.bl.pose({}).face('shocked');
      c.cam(lerpV([8, 9.5, 0], [7, 9, -1.5], seg(t, 0, c.d)), [0, 3.6, -14], 44); },
    events: () => [[0.05, 'crowd_gasp']] });

  // 34: police turn on Crown; the crew; crane to sky
  shot({ line: 34, set: ST, light: { ...L_NIGHT, t: [0, 0, -10] },
    build(g) { const o = crownFam(g); famPlace(o); o.gs.forEach((q) => (q.root.visible = false)); o.cops = [0, 1].map((i) => { const q = mk(CAST.cop); g.add(q.root); return q; }); o.crew = ['ava', 'jinx', 'theo', 'me'].map((k, i) => { const c = mk(CAST[k]); c.place(-4.5 + i * 3, 0.05, -15, 0); g.add(c.root); return c; }); o.p = crowd(g, 26, 34, [-18, 18, -17, -13], [3, -10], [[-1, -15, 5]]); return o; },
    update(t, s, c) { OV.porch = () => 1; OV.sirens = 1; const ar = easeOut(seg(t, 0.2, 1.4)); s.cops.forEach((q, i) => { q.place(lerp(14, 4.5 + i * 1.6 - 0.8, ar), 0.05, -10.0 + i * 0.4, -Math.PI / 2); ar < 1 ? q.run(t * 12 + i) : q.pose({ lArm: [-1.2, 0, 0.2], rArm: [-1.2, 0, -0.2] }); q.face('angry'); });
      s.mr.pose({ lArm: [-0.3, 0, -0.5], rArm: [-0.3, 0, 0.5], head: [0.3, 0, 0] }).face(ar > 0.8 ? 'cry' : 'shocked'); s.mrs.pose({}).face('shocked'); s.bl.pose({}).face('sad');
      s.crew.forEach((q, i) => { const k = q === s.crew[3]; q.pose(k ? { rArm: [-2.7, 0, -0.3] } : { lArm: [-2.6, 0, 0.3], rArm: [-2.6, 0, -0.3] }).face('happy'); }); s.p.forEach(({ c: ch, ph }) => ch.pose({ lArm: [-2.6, 0, 0.3], rArm: [-2.6 + 0.3 * Math.sin(t * 8 + ph), 0, -0.3], bob: Math.max(0, Math.sin(t * 8 + ph)) * 0.3 }).face('happy'));
      sparkle(t, c.w(34, 6), [3.5, 6.5, -14.5], 380);
      const k = easeIO(seg(t, 1.4, c.d)); c.cam(lerpV([9, 8, 1], [6, 40, 16], k), lerpV([2, 4, -12], [0, 0, -14], k), lerp(44, 50, k)); OV.title = seg(t, c.d - 1.4, c.d - 0.9); OV.black = seg(t, c.d - 0.5, c.d); },
    events: (w) => [[0.1, 'siren', { dur: 3 }], [w(34, 6), 'sparkle'], [w(34, 10), 'final_hit']] });
}

// ======================================================================
// CAPTIONS
// ======================================================================
const HI = { MAGIC: '#c78bff', ILLEGAL: '#ff3b3b', CROWN: '#ffd23f', CROWNS: '#ffd23f', LAW: '#ff3b3b', BANK: '#7dff7a', POLICE: '#6fb0ff', HOUSES: '#ffb36b', HOUSE: '#ffb36b', FEE: '#ff5a5a', MONTH: '#ff5a5a', MONEY: '#7dff7a', FOUR: '#ffd23f', AVA: '#ff5ad1', CARDS: '#ff5ad1', CARD: '#ff5ad1', JINX: '#5aff7a', POCKETS: '#5aff7a', POCKET: '#5aff7a', THEO: '#c78bff', MINDS: '#c78bff', ESCAPE: '#ff4a4a', SATURDAY: '#ffd23f', NOON: '#ffd23f', SHOW: '#ffd23f', VOLUNTEER: '#ff5ad1', GRAY: '#b8b8b8', PERFECT: '#7dff7a', EYES: '#c78bff', NUMBER: '#c78bff', SEVEN: '#7dff7a', MILLION: '#7dff7a', DOLLARS: '#7dff7a', DOLLAR: '#7dff7a', PALE: '#e9e6de', SNAPPED: '#ffd23f', SKY: '#6fd0ff', ARREST: '#ff3b3b', SMOKE: '#d8d0ff', GONE: '#c78bff', REALLY: '#ffd23f', DAD: '#6fb0ff', STOLEN: '#ff3b3b', KEY: '#ffd23f', VAULT: '#ffd23f', BACK: '#7dff7a', LOSE: '#ff3b3b', NIGHT: '#6fb0ff', GUARDS: '#ff5a5a', TWENTY: '#ff5a5a', LOSES: '#ff3b3b', MOM: '#ff8fd0', GRANDMA: '#ff8fd0', SLIPPERS: '#ff8fd0', LIGHT: '#ffd23f', FAMILY: '#ffd23f', US: '#ffd23f', PROVE: '#ff3b3b', SMILED: '#ffd23f', PHONE: '#6fd0ff', 'LIVE-STREAMING': '#ff3b3b', TOWN: '#ffd23f', WORD: '#ffd23f', TRUTH: '#7dff7a' };
let WORDS = [];
function drawCaption(gt) {
  if (window.NOCAP) return;
  let wd = null;
  for (let i = 0; i < WORDS.length; i++) { const w = WORDS[i]; const next = WORDS[i + 1]; const end = next && next[1] - w[2] < 0.6 ? next[1] : w[2] + 0.35; if (gt >= w[1] - 0.03 && gt < end) { wd = w; break; } }
  if (!wd) return;
  const txt = wd[0].replace(/["“”]/g, '').replace(/[.,:?!]+$/g, '').replace(/\.\.\.$/, '').replace(/'S$/i, "'S").toUpperCase();
  const fg = HI[txt] || HI[txt.replace(/'S$/, '')] || '#ffffff';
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
function envFor(k) {
  const e = ENV[k];
  for (const s of Object.keys(OFF)) sets[s].visible = s === k;
  scene.environmentIntensity = e.env ?? 0.3;
  scene.background = e.bg ? new THREE.Color(e.bg) : null; scene.fog = e.fog ? new THREE.Fog(e.fog[0], e.fog[1], e.fog[2]) : null;
}
const _o = new THREE.Object3D();
let ledgerState = -1;
function sceneFx(k, gt) {
  if (k === 'town') {
    sets.banner.scale.set(1, Math.max(0.02, OV.banner), 1);
    const bi = sets.bills; const n = Math.floor(900 * OV.money);
    if (n > 0) { const r = rng(42), t = OV.moneyT; for (let i = 0; i < 900; i++) { const a = r(), b = r(), c2 = r(), d = r(); if (i >= n) { _o.position.set(0, -99, 0); _o.scale.setScalar(0.001); } else { const fall = 2.4 + c2 * 2.2; const y = 34 - ((t * fall + a * 34) % 34); _o.position.set(lerp(-22, 22, b) + Math.sin(t * 2 + i) * 0.8, Math.max(0.12, y), lerp(-20, 20, d) + Math.cos(t * 1.7 + i) * 0.8); _o.rotation.set(y > 0.2 ? t * (2 + c2 * 3) + i : -Math.PI / 2, t * (1 + d * 2) + i, y > 0.2 ? Math.sin(t * 3 + i) : 0); _o.scale.setScalar(1); } _o.updateMatrix(); bi.setMatrixAt(i, _o.matrix); } bi.visible = true; bi.instanceMatrix.needsUpdate = true; } else bi.visible = false;
    const sm = OV.smoke; sets.smoke.visible = sm > 0.01;
    if (sm > 0.01) sets.smoke.children.forEach((sp) => { const [a, b, c2, d] = sp.userData.r; const ang = a * Math.PI * 2, rad = 1 + b * 13 * Math.min(1, sm * 1.6); sp.position.set(Math.cos(ang) * rad, 1.5 + c2 * 9 * Math.min(1, sm * 1.4) + gt * 0.3 * d, -12 + Math.sin(ang) * rad * 0.8); sp.scale.setScalar((4 + d * 6) * (0.4 + 0.8 * Math.min(1, sm * 1.5))); sp.material.opacity = Math.min(1, sm * 1.4) * 0.95; sp.material.rotation = a * 6 + gt * 0.2; });
  }
  if (k === 'vault') {
    sets.vaultDoor.rotation.y = -1.9 * OV.vaultDoor; sets.doorLight.intensity = 400 * OV.vaultDoor;
    sets.money.visible = !OV.vaultEmpty;
    const lk = Math.round(OV.ledger * 40) / 40; if (lk !== ledgerState) { ledgerState = lk; drawLedger(sets.ledgerTex, lk); }
  }
  if (k === 'street') {
    sets.porch.forEach((p) => { const on = OV.porch(p.x * (p.side < 0 ? 1 : 1)); p.bm.emissiveIntensity = on * 3; if (p.pl) p.pl.intensity = on * 70; if (on > 0) pushGlow([p.x + (p.side < 0 ? -2 : 2), 4.8, p.side < 0 ? -17.6 : 17.6], 70, 0.7 * on, '255,210,120'); });
    sets.myDoor.rotation.y = -1.7 * OV.myDoor;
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
  if (OV.sepia > 0) cg.filter = `sepia(${0.75 * OV.sepia}) saturate(${1 - 0.15 * OV.sepia}) contrast(1.05)`;
  cg.drawImage(canvas, 0, 0); cg.filter = 'none';
  OV.glows.forEach(({ p, r, a, c: cc }) => {
    const off = OFF[sh.set]; const v = new THREE.Vector3(p[0] + off[0], p[1] + off[1], p[2] + off[2]).project(camera); if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H; if (!isFinite(x + y + r + a)) return;
    cg.save(); cg.globalCompositeOperation = 'lighter'; const g = cg.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${cc},${0.9 * a})`); g.addColorStop(0.35, `rgba(${cc},${0.35 * a})`); g.addColorStop(1, `rgba(${cc},0)`); cg.fillStyle = g; cg.fillRect(x - r, y - r, r * 2, r * 2); cg.restore();
  });
  if (OV.sirens > 0) { const ph = Math.sin(gt * 9); cg.save(); cg.globalCompositeOperation = 'lighter'; const gr = cg.createRadialGradient(ph > 0 ? 0 : W, H * 0.4, 0, ph > 0 ? 0 : W, H * 0.4, W * 0.9); gr.addColorStop(0, ph > 0 ? `rgba(255,40,40,${0.45 * Math.abs(ph)})` : `rgba(40,90,255,${0.45 * Math.abs(ph)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); cg.fillStyle = gr; cg.fillRect(0, 0, W, H); cg.restore(); }
  if (OV.sepia > 0) { // old-film grain + flicker + frame
    const r = rng(Math.floor(gt * 24) + 3); cg.fillStyle = `rgba(60,40,10,${0.06 + 0.04 * r()})`; cg.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) { cg.fillStyle = `rgba(40,25,5,${0.25 * r()})`; cg.fillRect(r() * W, 0, 2 + r() * 2, H); }
    for (let i = 0; i < 40; i++) { cg.fillStyle = `rgba(255,240,210,${0.3 * r()})`; cg.fillRect(r() * W, r() * H, 3, 3); }
    cg.font = '54px "Silkscreen"'; cg.fillStyle = 'rgba(255,240,200,0.85)'; cg.textAlign = 'left'; cg.fillText('FLASHBACK', 60, 150);
  }
  if (OV.rewind > 0) { // VHS rewind
    const r = rng(Math.floor(gt * 30) + 9); cg.fillStyle = 'rgba(20,10,60,0.25)'; cg.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) { const y = r() * H, h = 6 + r() * 40; cg.drawImage(comp, 0, y, W, h, (r() - 0.5) * 80, y, W, h); }
    for (let y = 0; y < H; y += 6) { cg.fillStyle = 'rgba(0,0,0,0.12)'; cg.fillRect(0, y, W, 2); }
    cg.font = '84px "Silkscreen"'; cg.fillStyle = '#fff'; cg.textAlign = 'left'; cg.fillText('◀◀ REWIND', 60, 170); cg.font = '50px "Silkscreen"'; cg.fillText('SAT 11:59 PM', 64, 240);
  }
  const vg = cg.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)'); cg.fillStyle = vg; cg.fillRect(0, 0, W, H);
  if (OV.flash > 0) { cg.fillStyle = `rgba(${OV.flashCol},${Math.min(1, OV.flash)})`; cg.fillRect(0, 0, W, H); }
  if (OV.title > 0) {
    cg.save(); cg.globalAlpha = OV.title; cg.translate(W / 2, H * 0.3); cg.scale(0.9 + 0.1 * OV.title, 0.9 + 0.1 * OV.title); cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.lineJoin = 'round';
    for (const [txt, y, col, sz] of [['THE', -120, '#ffffff', 90], ['VANISHING', 0, '#c78bff', 150], ['BANK', 140, '#ffd23f', 170]]) { cg.font = `${sz}px "Luckiest Guy"`; cg.lineWidth = 24; cg.strokeStyle = '#000'; cg.strokeText(txt, 0, y); cg.fillStyle = col; cg.fillText(txt, 0, y); }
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
  PT.cards = {}; PT.back = cardBackTex(); PT.bill = sets.bill; PT.phone = canvasTex(360, 640, () => {}); drawPhone(PT.phone, 48213, 0); drawLedger(sets.ledgerTex, 0);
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
