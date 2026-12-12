import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as THREE from 'three';
import { seg, lerp, lerpV, easeIO, easeOut, backOut, noise1, redraw } from './core.js';
import { Toon } from './toon.js';
import { Person } from './human.js';
import { OFF, buildSets, drawClock, teddy } from './sets.js';

const W = 1080, H = 1920, FPS = 60;
const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
const comp = document.createElement('canvas'); comp.width = W; comp.height = H; document.body.appendChild(comp); const cg = comp.getContext('2d');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.05, 500);
const hemi = new THREE.HemisphereLight('#9aa8ff', '#3a2a3a', 0.9); scene.add(hemi);
const key = new THREE.DirectionalLight('#aab8ff', 0.9); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; scene.add(key); scene.add(key.target);
const fill = new THREE.DirectionalLight('#ffd0a0', 0.35); scene.add(fill); scene.add(fill.target);
const flash = new THREE.PointLight('#fff4e0', 0, 7, 1.5); scene.add(flash); // phone flashlight

let sets, TL;
const S = []; let cur = null; let OV;
const lineOf = (i) => TL.lines[i - 1];
const gw = (line, idx) => { const w = lineOf(line).words; return w[Math.min(idx, w.length - 1)][1]; };
const shot = (o) => (S.push(o), o);
function camSet(off, p, l, fov = 40) { camera.position.set(p[0] + off[0], p[1] + off[1], p[2] + off[2]); camera.up.set(0, 1, 0); camera.lookAt(l[0] + off[0], l[1] + off[1], l[2] + off[2]); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } }
function lightSet(off, t = [0, 2, -2]) {
  key.target.position.set(t[0] + off[0], t[1] + off[1], t[2] + off[2]); key.position.set(t[0] + off[0] + 30, t[1] + off[1] + 60, t[2] + off[2] + 40);
  const sc = key.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
  fill.target.position.copy(key.target.position); fill.position.set(key.target.position.x - 30, key.target.position.y + 20, key.target.position.z + 30);
}
const shake = (t, a, f = 32) => [noise1(t * f, 1) * a, noise1(t * f, 7) * a, noise1(t * f, 3) * a];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const facing = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);
function resetOV() { OV = { flash: 0, black: 0, vig: 0.45, zz: 0, clock: '1:59', sclock: '2:04', nl: 0, bubbles: [] }; }

// cast
const YOU = { sleeves: 'short', teen: true, skin: '#f6d2b4', top: '#ff9f43', stripes: '#ffffff', pants: '#3a4258', pj: '#ffd23f', shoes: '#d8d8d8', socks: '#3a4258', hair: 'curlyboy', hairColor: '#7a4a24', bags: true, freckles: true };
const SIS = { kid: 1, skin: '#f6d2b4', top: '#b07a4a', pants: '#b07a4a', shoes: '#b07a4a', hairColor: '#7a4a24', lashes: true, blush: true, freckles: true, onesie: { kind: 'bear', color: '#b07a4a', belly: '#f0d0a8' } };
const SIS_S = 1; const SEAT = 1.52 - 0.7 + 0.13; const YB = 0.33, SB = 0.24;
function mkYou(g) { const c = new Person(YOU); g.add(c.root); return c; }
function mkSis(g, withTeddy = true) { const c = new Person(SIS); c.root.scale.setScalar(SIS_S); g.add(c.root); if (withTeddy) { c.teddy = teddy('#ff9ab8'); c.teddy.scale.setScalar(0.55); c.teddy.position.set(0, c.hipY + 0.2, c.front + 0.22); c.root.add(c.teddy); } return c; }
const HUG = { lArm: [-1.25, 0, 0.55], rArm: [-1.25, 0, -0.55] };
// lying: faceUp lies on back (head toward -z before yaw); yaw rotates the whole thing around y
function lie(c, x, y, z, yaw = 0, faceUp = true) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, faceUp ? 0 : Math.PI, 0)); const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw); c.root.quaternion.copy(qy.multiply(q)); c.root.position.set(x, y, z); return c; }
const SITK = { lLeg: [-1.57, 0, 0.05], rLeg: [-1.57, 0, -0.05] };
const talk = (t, l, kind) => { const L = lineOf(l); const a = L.voStart - L.shotStart, b = a + L.voDur - 0.15; return t > a && t < b && Math.floor(t * 9) % 3 !== 0; };
const blinkAt = (t, ts) => ts.some((b) => t > b && t < b + 0.14);

function defineShots() {
  const BR = 'bro', SI = 'sis';
  const YH = 3.77, SH = 1.92; // standing head heights

  // 1 — knock at night; you asleep in bed
  shot({ line: 1, set: BR, build(g) { return { y: mkYou(g) }; },
    update(t, s, c) { const tk = c.w(1, 4); lie(s.y, -6, 1.5 + YB, -3.6, 0, true); s.y.pose({ lArm: [0, 0, -0.1], rArm: [0, 0, 0.1] }).expr('sleep'); sets.broBlanket.position.set(-6, 2.45, -4.6);
      const kn = [0, 0.35, 0.7].some((d) => t > tk + d && t < tk + d + 0.12); sets.broDoor.rotation.y = kn ? -0.012 : 0;
      c.cam(lerpV([4.5, 7.2, 7.5], [3.6, 6.6, 6.2], seg(t, 0, c.d)), [-3.2, 2.0, -5.2], 50); },
    events: (w) => [[0, 'mus_A'], [w(1, 4), 'knock'], [w(1, 4) + 0.35, 'knock'], [w(1, 4) + 0.7, 'knock']] });

  // 2 — It's 2 AM (clock flips, then your eyes open)
  shot({ line: 2, set: BR, build(g) { return { y: mkYou(g) }; },
    update(t, s, c) { const t2 = c.w(2, 1); OV.clock = t < t2 ? '1:59' : '2:00'; lie(s.y, -6, 1.5 + YB, -3.6, 0, true); sets.broBlanket.position.set(-6, 2.45, -4.6);
      if (t < t2 + 0.55) { s.y.pose({}).expr('sleep'); c.cam(lerpV([-2.6, 2.6, -5.2], [-2.6, 2.5, -5.8], seg(t, 0, t2 + 0.55)), [-2.6, 2.35, -7.4], 30); }
      else { s.y.pose({}).expr(t < t2 + 0.9 ? 'sleep' : 'tired'); c.cam(lerpV([-6, 5.6, -4.6], [-6, 5.3, -4.9], seg(t, t2, c.d)), [-6, 2.2, -7.2], 34); } },
    events: (w) => [[w(2, 1), 'beep']] });

  // 3 — you open it anyways
  shot({ line: 3, set: BR, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { const to = c.w(3, 1); const k = seg(t, 0, to); s.y.place(lerp(0.5, 3.1, easeIO(k)), 0, lerp(-3, -7.7, easeIO(k)), Math.PI + 0.1); if (k < 1) s.y.walk(t * 6, 0.8); else s.y.pose({ rArm: [-1.4, 0, 0.3] }); s.y.expr('tired');
      const dk = easeOut(seg(t, to, to + 0.9)); sets.broDoor.rotation.y = -dk * 1.3; sets.hallLight.intensity = 40 * dk;
      s.s.place(3, 0, -11.2, 0).pose(HUG).expr('worried');
      c.cam(lerpV([7.4, 4.8, 2.0], [6.6, 4.4, 0.8], seg(t, 0, c.d)), [2.6, 2.6, -10.2], 42); },
    events: (w) => [[w(3, 1), 'door_open']] });

  // 4 — teddy bear like it's a hostage
  shot({ line: 4, set: BR, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { sets.broDoor.rotation.y = -1.3; sets.hallLight.intensity = 40; const th = c.w(4, 9); const sq = t > th ? 1 + 0.12 * Math.max(0, Math.sin((t - th) * 9)) : 1;
      s.y.root.visible = false;
      s.s.place(3, 0, -11.2, 0).pose({ ...HUG, head: [-0.35, 0, 0] }).expr(blinkAt(t, [1.4]) ? 'blink' : 'worried'); s.s.teddy.scale.set(sq > 1 ? 1 / sq : 1, sq, 1);
      c.cam(lerpV([3.1, 3.6, -7.2], [3.05, 3.3, -8.0], easeIO(seg(t, 0, c.d))), [3, 1.8, -11.2], 38); } });

  // 5 — you ask what she wants
  shot({ line: 5, set: BR, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { sets.broDoor.rotation.y = -1.3; sets.hallLight.intensity = 40;
      s.y.place(3.1, 0, -7.9, Math.PI + 0.05).pose({ rArm: [-2.4, 0, 0.35], head: [0.25, 0, 0] }).expr('tired', talk(t, 5) && t > c.w(5, 2)); s.s.place(3, 0, -11.2, 0).pose(HUG).expr('worried');
      c.cam(lerpV([4.7, 2.4, -13.0], [4.5, 2.5, -12.5], seg(t, 0, c.d)), [3.1, 3.4, -7.9], 36); } });

  // 6 — "There's a monster under my bed."
  shot({ line: 6, set: BR, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { sets.broDoor.rotation.y = -1.3; sets.hallLight.intensity = 40; s.y.place(3.1, 0, -7.9, Math.PI).pose({ rArm: [-2.4, 0, 0.35] }).expr('tired');
      s.s.place(3, 0, -11.2, 0).pose({ ...HUG, head: [-0.4, 0, 0.12 * Math.sin(t * 2)] }).expr('puppy', talk(t, 6));
      c.cam(lerpV([3.6, 3.3, -8.3], [3.5, 3.1, -8.7], seg(t, 0, c.d)), [3, 1.8, -11.2], 40); },
    events: (w) => [[w(6, 2) + 0.1, 'sting_soft']] });

  // 7 — Excellent. Love that for her.
  shot({ line: 7, set: BR, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { sets.broDoor.rotation.y = -1.3; sets.hallLight.intensity = 40;
      s.y.place(3.1, 0, -7.9, Math.PI).pose({ rArm: [-2.4, 0, 0.35], head: [0.3, 0, 0] }).expr(blinkAt(t, [0.9, 2.1]) ? 'blink' : 'deadpan'); s.s.place(3, 0, -11.2, 0).pose(HUG).expr('puppy');
      c.cam(lerpV([4.3, 2.8, -12.8], [4.1, 3.0, -11.9], easeIO(seg(t, 0, c.d))), [3.1, 3.6, -7.9], 34); } });

  // 8 — walk her back to her room
  shot({ line: 8, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { sets.sisDoor.rotation.y = Math.PI / 2 - 1.5; sets.sisHall.intensity = 25; const k = easeIO(seg(t, 0.2, c.d - 0.4));
      const sp = [lerp(-12, -3.2, k), lerp(4.2, -0.2, k)], yp = [lerp(-13.6, -5.4, k), lerp(4.4, 1.4, k)];
      s.s.place(sp[0], 0, sp[1], facing([-12, 4.2], [-3.2, -0.2])); k < 1 ? s.s.walk(t * 8, 0.8, { ...HUG }) : s.s.pose(HUG); s.s.pose({ ...HUG, lLeg: s.s.legs.l.rotation.toArray().slice(0, 3), rLeg: s.s.legs.r.rotation.toArray().slice(0, 3) }); s.s.expr('worried');
      s.y.place(yp[0], 0, yp[1], facing([-13.6, 4.4], [-5.4, 1.4])); k < 1 ? s.y.walk(t * 5, 0.7) : s.y.pose({}); s.y.expr(blinkAt(t, [2.2]) ? 'blink' : 'tired');
      c.cam(lerpV([3.0, 4.6, 8.2], [2.2, 4.4, 7.4], seg(t, 0, c.d)), [-6, 2.2, 2.4], 48); },
    events: (w, _, d) => [[0, 'steps', { dur: d - 0.6 }]] });

  // 9 — you check under the bed (seen from under it)
  shot({ line: 9, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { const k = easeOut(seg(t, 0, 0.6)); lie(s.y, -4, 0.26, lerp(4.4, 3.2, k), 0, false); s.y.pose({ head: [-1.4, 0, 0], lArm: [-2.9, 0, -0.2], rArm: [-2.9, 0, 0.3] }).expr('deadpan');
      s.s.place(-2.6, SEAT, -2.2, 0.3).pose({ ...HUG, ...SITK }).expr('worried');
      flash.position.set(OFF.sis[0] - 4, 0.6, -0.2); flash.intensity = 6;
      c.cam([-4.1, 0.28, -6.4], [-4, 0.8, 1.0], 34); } });

  // 10 — a sock and a Goldfish from 2019
  shot({ line: 10, set: SI, build(g) { return { y: mkYou(g) }; },
    update(t, s, c) { lie(s.y, -4, 0.36, 4.2, 0, false); s.y.pose({ head: [-1.15, 0, 0], lArm: [-2.9, 0, -0.2], rArm: [-2.9, 0, 0.3] }).expr('deadpan');
      flash.position.set(OFF.sis[0] - 4, 0.55, -0.4); flash.intensity = 7;
      const tg = c.w(10, 6); if (t < tg) c.cam(lerpV([-2.9, 0.6, -0.3], [-3.1, 0.5, -0.8], seg(t, 0, tg)), [-3.4, 0.1, -2.5], 44); else c.cam(lerpV([-4.0, 0.5, -0.6], [-4.2, 0.45, -0.9], seg(t, tg, c.d)), [-4.6, 0.1, -2.0], 40); } });

  // 11 — evicted. Case closed.
  shot({ line: 11, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { const tc = c.w(11, 4); const dust = t > tc && t < tc + 0.8 ? Math.sin((t - tc) * 22) * 0.25 : 0;
      s.y.place(0.4, 0, 0.6, facing([0.4, 0.6], [-2.6, -2.2])).pose({ lArm: [-1.1 + dust, 0, 0.25], rArm: [-1.1 - dust, 0, -0.25] }).expr(blinkAt(t, [0.8]) ? 'blink' : 'deadpan');
      s.s.place(-2.6, SEAT, -2.2, 0.4).pose({ ...HUG, ...SITK }).expr('worried');
      c.cam(lerpV([-1.4, 4.0, -3.6], [-1.3, 3.9, -3.1], seg(t, 0, c.d)), [0.4, 3.1, 0.6], 40); },
    events: (w) => [[w(11, 4), 'pat']] });

  // 12 — she points at the closet
  shot({ line: 12, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { const tp = c.w(12, 1); const k = backOut(seg(t, tp - 0.1, tp + 0.3));
      s.s.place(-2.6, SEAT, -2.2, 1.0).pose({ lArm: HUG.lArm, rArm: [-1.55 * k, 0, 0.1], ...SITK, head: [0, 0.2 * k, 0] }).expr('scared');
      s.y.root.visible = false;
      c.cam(lerpV([1.0, 3.2, 2.6], [0.7, 3.1, 2.1], seg(t, 0, c.d)), [-2.4, 2.6, -2.2], 40); } });

  // 13 — you check the closet (from inside it)
  shot({ line: 13, set: SI, build(g) { return { y: mkYou(g) }; },
    update(t, s, c) { const tc = c.w(13, 1); const k = easeOut(seg(t, tc, tc + 0.6)); sets.closet.forEach((d) => (d.rotation.y = d.userData.s * k * 1.7));
      s.y.place(lerp(5.5, 7.4, easeOut(seg(t, 0, tc))), 0, 0, Math.PI / 2).pose({ lArm: [-1.4 * (1 - k * 0.6), 0, 0.3], rArm: [-1.4 * (1 - k * 0.6), 0, -0.3] }).expr('deadpan');
      c.cam([12.6, 2.4, 0.15], [7.4, 3.4, 0], 40); },
    events: (w) => [[w(13, 1), 'closet_open']] });

  // 14 — nothing. unfortunately, she's not done.
  shot({ line: 14, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { sets.closet.forEach((d) => (d.rotation.y = d.userData.s * 1.7)); const tu = c.w(14, 1); const tr = easeIO(seg(t, tu, tu + 0.6));
      s.y.place(7.4, 0, 0, lerp(Math.PI / 2, -2.1, tr)).pose({ head: [0, 0, 0] }).expr(t > tu + 0.6 ? 'annoyed' : 'deadpan');
      s.s.place(-2.6, SEAT, -2.2, 0.2).pose({ lArm: HUG.lArm, rArm: [-2.5, 0, 0.5], ...SITK, head: [-0.15, 0, 0] }).expr('scared');
      c.cam(lerpV([-1.6, 3.6, -1.8], [-1.0, 3.6, -1.5], seg(t, 0, c.d)), [7.4, 3.4, 0], 36); } });

  // 15 — she points at the window
  shot({ line: 15, set: SI, build(g) { return { s: mkSis(g) }; },
    update(t, s, c) { sets.setCurtains(0); const k = backOut(seg(t, 0.1, 0.5));
      s.s.place(-2.6, SEAT, -2.2, 0.5).pose({ lArm: HUG.lArm, rArm: [-2.6 * k, 0, 0.6 * k], ...SITK, head: [-0.1, 0, 0] }).expr('scared');
      c.cam(lerpV([0.4, 3.0, 1.8], [0.1, 2.9, 1.3], seg(t, 0, c.d)), [-2.2, 2.7, -2.6], 42); } });

  // 16 — you check the window. something's there.
  shot({ line: 16, set: SI, build(g) { return { y: mkYou(g) }; },
    update(t, s, c) { sets.setCurtains(0); const ts = c.w(16, 4); const k = easeIO(seg(t, 0, ts - 0.2));
      s.y.place(lerp(3.0, 4.0, k), 0, lerp(-1.5, -6.2, k), Math.PI); k < 1 ? s.y.walk(t * 5, 0.6) : s.y.pose({ lArm: [-1.5, 0, 0.2], rArm: [-1.5, 0, -0.2] }); s.y.expr(t > ts ? 'shocked' : 'deadpan');
      const eyes = t > ts; sets.cat.userData.head.rotation.y = -1.35; sets.cat.visible = true; OV.catEyes = eyes;
      if (t < ts) c.cam(lerpV([3, 5.2, 3.5], [3.4, 5.0, 2.0], seg(t, 0, ts)), [4, 4.2, -8], 42); else { s.y.root.visible = false; c.cam(lerpV([4.2, 4.2, -3.4], [4.1, 4.2, -4.4], seg(t, ts, c.d)), [4, 3.9, -8.5], 34); } },
    events: (w) => [[w(16, 4), 'sting_low']] });

  // 17 — it's a cat
  shot({ line: 17, set: SI, build(g) { return { y: mkYou(g) }; },
    update(t, s, c) { const k = easeOut(seg(t, 0, 0.35)); sets.setCurtains(k); s.y.place(4.0, 0, -6.2, Math.PI).pose({ lArm: [-1.5, 0, 0.6 * k], rArm: [-1.5, 0, -0.6 * k] }).expr('deadpan');
      sets.cat.userData.set(0, t); sets.cat.userData.head.rotation.y = -1.35 + 0.1 * Math.sin(t * 2); s.y.root.visible = false;
      c.cam(lerpV([4.0, 4.0, -5.4], [4.0, 3.9, -6.0], seg(t, 0, c.d)), [3.9, 3.85, -8.5], 34); },
    events: (w) => [[0.05, 'curtain'], [w(17, 2) + 0.2, 'meow']] });

  // 18-20 — screams
  const SCR = (l) => { const L = lineOf(l); return L.voStart - L.shotStart + L.voDur + 0.05; };
  shot({ line: 18, set: SI, build(g) { return { s: mkSis(g) }; },
    update(t, s, c) { sets.setCurtains(1); const ts = SCR(18); const on = t > ts;
      s.s.place(-2.6, SEAT, -2.2, 0.6).pose({ lArm: on ? [-2.9, 0, -0.4] : HUG.lArm, rArm: on ? [-2.9, 0, 0.4] : HUG.rArm, ...SITK }).expr(on ? 'scream' : 'scared');
      c.cam(add3(lerpV([-1.2, 3.0, 1.0], [-1.5, 2.95, 0.3], seg(t, 0, c.d)), on ? shake(t, 0.06) : [0, 0, 0]), [-2.5, 2.8, -2.2], 36); },
    events: () => [[SCR(18), 'scream_sis']] });
  shot({ line: 19, set: SI, build(g) { return { y: mkYou(g) }; },
    update(t, s, c) { sets.setCurtains(1); const ts = SCR(19); const on = t > ts; s.y.place(4.0, 0, -6.2, 0.15).pose({ lArm: on ? [-2.9, 0, -0.4] : [0, 0, -0.1], rArm: on ? [-2.9, 0, 0.4] : [0, 0, 0.1] }).expr(on ? 'scream' : 'shocked');
      c.cam(add3([4.8, 3.9, -1.8], on ? shake(t, 0.07) : [0, 0, 0]), [4.0, 3.5, -6.2], 38); },
    events: () => [[SCR(19), 'scream_you']] });
  shot({ line: 20, set: SI, build() { return {}; },
    update(t, s, c) { sets.setCurtains(1); const ts = SCR(20); const k = backOut(seg(t, ts - 0.05, ts + 0.25)); sets.cat.userData.set(Math.min(1, k), t); sets.cat.userData.head.rotation.y = -1.45;
      c.cam(add3([4.0, 3.9, -5.6], t > ts ? shake(t, 0.05) : [0, 0, 0]), [3.9, 3.95, -8.5], 32); },
    events: () => [[SCR(20), 'cat_scream']] });

  // 21 — three separate species, all equally unwell
  shot({ line: 21, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { sets.setCurtains(1); const calm = t > 1.4; sets.cat.userData.set(calm ? Math.max(0, 1 - (t - 1.4) * 2) : 1, t);
      s.y.place(4.0, 0, -6.2, -0.4).pose({ lArm: calm ? [0, 0, -0.1] : [-2.9, 0, -0.4], rArm: calm ? [0, 0, 0.1] : [-2.9, 0, 0.4] }).expr(calm ? 'deadpan' : 'scream');
      s.s.place(-2.6, SEAT, -2.2, 0.6).pose({ ...HUG, ...SITK }).expr(calm ? 'worried' : 'scream');
      c.cam(lerpV([0.8, 6.4, 8.6], [0.8, 6.0, 8.0], seg(t, 0, c.d)), [0.9, 2.8, -4.6], 50); } });

  // 22 — tuck her in, turn to leave
  shot({ line: 22, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { sets.setCurtains(1); const tt = c.w(22, 4); const k = easeIO(seg(t, 0.2, tt - 0.2)); const tr = easeIO(seg(t, tt + 0.1, tt + 0.8));
      lie(s.s, -3.6, 1.52 + SB, -5.2, 0, true); s.s.pose({ lArm: [-0.2, 0, -0.1], rArm: [-0.2, 0, 0.1] }).expr('worried');
      sets.sisBlanket.position.set(-4, lerp(1.62, 2.02, k), lerp(-2.6, -5.0, k)); sets.sisBlanket.scale.set(1, 1, lerp(1, 0.75, k));
      s.y.place(-0.9, 0, -4.4, lerp(-Math.PI / 2, Math.PI / 2 - 0.3, tr)).pose({ lArm: [-1.2 * (1 - tr), 0, 0.2], rArm: [-1.2 * (1 - tr), 0, -0.2], body: [0.3 * (1 - tr) * (t > 0.2 ? 1 : 0), 0, 0] }).expr('tired');
      c.cam(lerpV([-4.8, 5.6, 3.4], [-4.4, 5.4, 2.6], seg(t, 0, c.d)), [-2.2, 2.0, -4.8], 44); } });

  // 23 — she grabs your shirt
  shot({ line: 23, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g) }; },
    update(t, s, c) { const tg = c.w(23, 1); const g = backOut(seg(t, tg - 0.1, tg + 0.2)); const jerk = Math.sin(seg(t, tg, tg + 0.4) * Math.PI) * 0.15;
      lie(s.s, -2.6, 1.52 + SB, -5.2, 0.35, true); s.s.pose({ rArm: [-0.2 - 1.5 * g, 0, 0.6 * g], lArm: [-0.2, 0, -0.1] }).expr('puppy');
      sets.sisBlanket.position.set(-4, 2.02, -5.0); sets.sisBlanket.scale.set(1, 1, 0.75);
      s.y.place(lerp(-0.7, -0.95, g), 0, -4.4, Math.PI / 2 - 0.3).pose({ body: [-jerk, 0, 0] }).expr(t > tg ? 'shocked' : 'tired');
      c.cam(lerpV([-3.2, 8.6, -2.6], [-3.1, 8.2, -3.0], seg(t, 0, c.d)), [-2.3, 1.6, -6.0], 46); },
    events: (w) => [[w(23, 1), 'grab']] });

  // 24 — "Please stay."
  shot({ line: 24, set: SI, build(g) { return { s: mkSis(g) }; },
    update(t, s, c) { lie(s.s, -2.6, 1.52 + SB, -5.2, 0.35, true); s.s.pose({ rArm: [-0.8, 0, 0.5], head: [0, -0.45, 0] }).expr('puppy', talk(t, 24));
      sets.sisBlanket.position.set(-4, 2.02, -5.0); sets.sisBlanket.scale.set(1, 1, 0.75);
      c.cam(lerpV([-2.6, 4.8, -5.4], [-2.8, 4.5, -5.7], seg(t, 0, c.d)), [-3.2, 1.95, -6.9], 34); },
    events: () => [[0.05, 'aww']] });

  // 25 — emotionally held hostage too
  shot({ line: 25, set: SI, build(g) { return { y: mkYou(g) }; },
    update(t, s, c) { s.y.place(-0.95, 0, -4.4, -0.3).pose({ head: [0.12, 0, 0] }).expr(blinkAt(t, [1.2, 2.6]) ? 'blink' : 'deadpan');
      s.y.root.rotation.y = 0.6; c.cam(lerpV([1.6, 3.8, -0.4], [1.3, 3.75, -1.1], easeIO(seg(t, 0, c.d))), [-0.95, 3.5, -4.4], 34); } });

  // sleeping layout helpers
  const sisSleep = (s, hug = true) => { lie(s, -3.4, 1.52 + SB, -5.3, 0, true); s.pose({ lArm: [-2.6, 0, -0.5], rArm: hug ? [-0.6, 0, 0.6] : [-2.6, 0, 0.5] }); sets.pillow1.position.set(-3.4, 1.75, -7.3); sets.pillow2.position.set(-2.5, 2.05, -5.5); sets.pillow2.rotation.set(0, 1.4, 0.4); sets.sisBlanket.position.set(-3.6, 2.02, -4.9); sets.sisBlanket.scale.set(1, 1, 0.8); };
  const youFloor = (y, faceTurn = 0) => { lie(y, -0.9, YB, -1.0, 0, true); y.pose({ lArm: [0, 0, -0.15], rArm: [0, 0, 0.15], head: [0, faceTurn, 0] }); };

  // 26 — now you're sleeping on the floor (top-down)
  shot({ line: 26, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g, false) }; },
    update(t, s, c) { sisSleep(s.s); s.s.expr('sleep'); youFloor(s.y); s.y.expr('deadpan');
      c.cam(lerpV([-1.3, 8.6, -2.6], [-1.3, 8.0, -2.8], seg(t, 0, c.d)), [-1.4, 0, -3.1], 52); } });

  // 27 — no pillow. no blanket. she took both.
  shot({ line: 27, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g, false) }; },
    update(t, s, c) { sisSleep(s.s); youFloor(s.y); const tb = c.w(27, 4); s.s.expr('smug'); s.y.expr('deadpan');
      if (t < tb) c.cam(lerpV([-0.9, 3.4, -2.4], [-0.9, 3.1, -2.8], seg(t, 0, tb)), [-0.9, 0.5, -4.4], 40); else c.cam(lerpV([-1.6, 5.4, -3.2], [-1.8, 5.1, -3.6], seg(t, tb, c.d)), [-3.3, 2.0, -6.2], 40); } });

  // 28 — the bodyguard doesn't get benefits
  shot({ line: 28, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g, false) }; },
    update(t, s, c) { sisSleep(s.s); s.s.expr('sleep'); youFloor(s.y); s.y.expr(blinkAt(t, [1.6]) ? 'blink' : 'deadpan');
      c.cam(lerpV([-0.9, 3.8, -2.9], [-0.9, 3.3, -3.3], easeIO(seg(t, 0, c.d))), [-0.9, 0.55, -4.6], 34); } });

  // 29 — every time you close your eyes, she whispers
  const peek = (s, k) => { s.place(-2.0, SEAT, -4.6, Math.PI / 2).pose({ ...SITK, body: [0.55 * k, 0, 0], head: [0.5 * k, 0, 0], lArm: [-0.5, 0, -0.1], rArm: [-0.5, 0, 0.1] }); };
  shot({ line: 29, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g, false) }; },
    update(t, s, c) { youFloor(s.y); const tc = c.w(29, 4); s.y.expr(t > tc ? 'sleep' : 'deadpan'); const k = easeOut(seg(t, c.w(29, 7) - 0.3, c.w(29, 7) + 0.3)); peek(s.s, k); s.s.expr('worried'); s.s.root.visible = k > 0.02;
      sets.sisBlanket.position.set(-4, 2.02, -5.0); sets.sisBlanket.scale.set(1, 1, 0.75);
      c.cam([1.7, 1.5, -3.0], [-1.4, 1.9, -4.8], 50); } });

  // 30 — "Are you still there?"
  shot({ line: 30, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g, false) }; },
    update(t, s, c) { youFloor(s.y); s.y.expr('sleep'); peek(s.s, 1); s.s.expr('whisper', talk(t, 30));
      c.cam(lerpV([1.3, 0.7, -4.0], [1.1, 0.75, -4.1], seg(t, 0, c.d)), [-1.0, 2.45, -4.6], 38); } });

  // 31 — Yes. Unfortunately.
  shot({ line: 31, set: SI, build(g) { return { y: mkYou(g) }; },
    update(t, s, c) { youFloor(s.y); s.y.expr(t < 0.25 ? 'sleep' : blinkAt(t, [1.8]) ? 'blink' : 'deadpan');
      c.cam(lerpV([-0.9, 3.2, -3.3], [-0.9, 2.9, -3.6], easeIO(seg(t, 0, c.d))), [-0.9, 0.55, -4.6], 34); } });

  // 32 — 4 AM, snoring like she pays the mortgage
  shot({ line: 32, set: SI, build(g) { return { y: mkYou(g), s: mkSis(g, false) }; },
    update(t, s, c) { const t4 = c.w(32, 1), ts = c.w(32, 4); OV.sclock = t < t4 ? '3:59' : '4:00'; sisSleep(s.s, false); youFloor(s.y); s.y.expr('deadpan');
      const sn = Math.sin(t * 3.2) > 0; s.s.expr(sn ? 'snore' : 'sleep'); s.s.body.scale.set(1, 1, 1 + (sn ? 0.04 : 0));
      if (t < ts - 0.1) c.cam(lerpV([-0.3, 2.45, -5.7], [-0.3, 2.4, -6.0], seg(t, 0, ts)), [-0.3, 2.3, -6.94], 26);
      else { OV.zz = 1; c.cam(lerpV([-2.2, 5.6, -2.6], [-2.4, 5.2, -3.0], seg(t, ts, c.d)), [-3.4, 1.9, -6.0], 38); } },
    events: (w, _, d) => [[w(32, 1), 'beep'], [w(32, 4) - 0.1, 'snore', { dur: d - (w(32, 4) - 0.1) }]] });

  // 33 — wide awake, staring at the closet
  shot({ line: 33, set: SI, build(g) { return { y: mkYou(g) }; },
    update(t, s, c) { const tc = c.w(33, 5), ts = c.w(33, 8); youFloor(s.y, 0.25); s.y.expr('scared');
      const crack = easeIO(seg(t, tc, tc + 1.2)) * 0.45; sets.closet.forEach((d) => (d.rotation.y = d.userData.s > 0 ? crack : 0));
      if (t < tc) c.cam(lerpV([-0.6, 5.0, -3.0], [-0.6, 4.6, -3.3], seg(t, 0, tc)), [-0.9, 0.6, -4.6], 34);
      else if (t < ts) c.cam(lerpV([-0.4, 1.4, -3.6], [0.2, 1.6, -3.0], seg(t, tc, ts)), [9.8, 3.0, 0.2], 34);
      else c.cam(lerpV([-0.6, 3.9, -3.5], [-0.6, 3.5, -3.7], seg(t, ts, c.d)), [-0.9, 0.4, -4.8], 50); },
    events: (w) => [[0, 'mus_D'], [w(33, 5), 'creak']] });

  // 34 — now you need a nightlight
  shot({ line: 34, set: SI, build(g) { const o = { y: mkYou(g) }; o.td = teddy('#ff9ab8'); o.td.scale.setScalar(1.3); o.y.root.add(o.td); o.td.position.set(0, o.y.chestY, o.y.front + 0.35); return o; },
    update(t, s, c) { const tn = c.w(34, 12); OV.nl = t > tn ? 1 : 0;
      s.y.place(-8.6, 1.55 - 1.55 + 0.05, 0.4, Math.PI / 2 + 0.2).pose({ lLeg: [-1.45, 0, 0.1], rLeg: [-1.45, 0, -0.1], lKnee: 0.35, rKnee: 0.35, body: [-0.1, 0, 0], ...HUG, head: [0, -0.2, 0.08 * Math.sin(t * 7)] }).expr(t > tn ? 'worried' : 'scared'); s.y.root.position.y = -s.y.hipY + 0.2;
      c.cam(lerpV([-3.6, 3.0, 3.6], [-4.2, 2.8, 3.0], seg(t, 0, c.d)), [-8.4, 1.9, 0.4], 44); },
    events: (w) => [[w(34, 12), 'click'], [w(34, 12) + 0.05, 'nl_on']] });
}

// ---------------- captions ----------------
const HI = { MONSTER: '#ff4a4a', '2': '#ffd23f', AM: '#ffd23f', '4': '#ffd23f', HOSTAGE: '#ff7a7a', TEDDY: '#ff9ab8', BEAR: '#ff9ab8', EXCELLENT: '#7dff7a', OLDEST: '#ffd23f', FUCKING: '#ff4a4a', SOCK: '#ffffff', GOLDFISH: '#ff9f43', '2019': '#ffd23f', EVICTED: '#7dff7a', CLOSED: '#7dff7a', CLOSET: '#c49aff', WINDOW: '#8fd0ff', CAT: '#ffd23f', SCREAMS: '#ff4a4a', SCREAM: '#ff4a4a', UNWELL: '#7dff7a', STAY: '#ff9ab8', GREAT: '#7dff7a', HOSTAGE2: '#ff7a7a', FLOOR: '#ffd23f', PILLOW: '#ffffff', BLANKET: '#ff9ab8', BOTH: '#ff4a4a', BODYGUARD: '#ffd23f', BENEFITS: '#7dff7a', UNFORTUNATELY: '#8fd0ff', MORTGAGE: '#7dff7a', SCARED: '#ff4a4a', HELL: '#ff4a4a', NIGHTLIGHT: '#ffd23f' };
let WORDS = [];
let CH = null;
function buildChunks() {
  CH = []; const lines = TL.lines;
  lines.forEach((l, li) => { const ws = l.words; let cur = [];
    const flush = () => { if (cur.length) CH.push({ ws: cur, li }); cur = []; };
    ws.forEach((w) => { const len = cur.reduce((a, x) => a + x[0].length + 1, 0); if (cur.length >= 5 || len + w[0].length > 26) flush(); cur.push(w); if (/[.?!]$/.test(w[0]) && cur.length >= 2) flush(); });
    flush(); });
  CH.forEach((c, i) => { const n = CH[i + 1]; c.t0 = c.ws[0][1] - 0.05; const last = c.ws[c.ws.length - 1][2]; c.t1 = n && n.li === c.li ? n.ws[0][1] - 0.05 : Math.min(last + 0.6, n ? n.ws[0][1] - 0.05 : last + 0.6); });
}
function drawCaption(gt) {
  if (!CH) buildChunks();
  const ch = CH.find((c) => gt >= c.t0 && gt < c.t1); if (!ch) return;
  const words = ch.ws.map((w) => w[0].replace(/["“”]/g, '').toUpperCase());
  let split = 1, best = 1e9; for (let k = 1; k <= words.length; k++) { const a = words.slice(0, k).join(' ').length, b = words.slice(k).join(' ').length; const d = Math.abs(a - b) + (k === words.length ? 0 : 0); if (words.length <= 2 ? k === words.length : d < best) { best = d; split = k; } }
  if (words.join(' ').length <= 14) split = words.length;
  const rows = [words.slice(0, split), words.slice(split)].filter((r) => r.length);
  let act = -1; ch.ws.forEach((w, i) => { if (gt >= w[1] - 0.03) act = i; });
  const size = 78; cg.save(); cg.font = `700 ${size}px "Oswald"`; cg.textBaseline = 'middle'; cg.lineJoin = 'round';
  const sp = cg.measureText(' ').width; const lh = size * 1.12; const y0 = H * 0.7 - (rows.length - 1) * lh / 2; let idx = 0;
  rows.forEach((r, ri) => { const wsz = r.map((w) => cg.measureText(w).width); const tw = wsz.reduce((a, b) => a + b, 0) + sp * (r.length - 1); let x = W / 2 - tw / 2; const y = y0 + ri * lh;
    r.forEach((w, wi) => { const on = idx === act;
      if (on) { cg.fillStyle = '#e0241b'; const px = 10, py = 4; cg.beginPath(); cg.roundRect(x - px, y - size * 0.56 - py, wsz[wi] + px * 2, size * 1.12 + py * 2, 6); cg.fill(); }
      cg.shadowColor = 'rgba(0,0,0,0.85)'; cg.shadowBlur = on ? 0 : 10; cg.shadowOffsetY = on ? 0 : 3; cg.lineWidth = 7; cg.strokeStyle = 'rgba(0,0,0,0.75)'; if (!on) cg.strokeText(w, x, y);
      cg.shadowColor = 'transparent'; cg.fillStyle = '#ffffff'; cg.fillText(w, x, y); x += wsz[wi] + sp; idx++; }); });
  cg.restore();
}

// ---------------- frame ----------------
function shotAt(gt) { for (let i = S.length - 1; i >= 0; i--) if (gt >= S[i].start) return S[i]; return S[0]; }
function resetProps() {
  sets.broDoor.rotation.y = 0; sets.hallLight.intensity = 0; sets.sisDoor.rotation.y = Math.PI / 2; sets.sisHall.intensity = 0; sets.closet.forEach((d) => (d.rotation.y = 0));
  sets.setCurtains(0); sets.cat.userData.set(0, 0); sets.cat.visible = true; sets.broBlanket.position.set(-6, 1.62, -3.2);
  sets.sisBlanket.position.set(-4, 1.62, -2.6); sets.sisBlanket.scale.set(1, 1, 1); sets.pillow1.position.set(-4.8, 1.75, -7.3); sets.pillow2.position.set(-3.1, 1.75, -7.4); sets.pillow2.rotation.set(0, 0, 0); flash.intensity = 0;
}
function ensure(sh) {
  if (cur && cur.shot === sh) return;
  if (cur) sets[cur.shot.set].remove(cur.g);
  const g = new THREE.Group(); sets[sh.set].add(g); cur = { shot: sh, g, state: sh.build(g) };
}
const FX = { clock: '', sclock: '' };
function renderAt(gt) {
  resetOV(); resetProps();
  const sh = shotAt(gt); ensure(sh); const off = OFF[sh.set];
  for (const k of Object.keys(OFF)) sets[k].visible = k === sh.set;
  const c = { d: sh.end - sh.start, w: (line, idx) => gw(line, idx) - sh.start, cam: (p, l, fov) => camSet(off, p, l, fov) };
  sh.update(gt - sh.start, cur.state, c);
  lightSet(off);
  if (OV.clock !== FX.clock) { FX.clock = OV.clock; redraw(sets.broClockTex, (g, w, h) => drawClock(g, w, h, OV.clock)); }
  if (OV.sclock !== FX.sclock) { FX.sclock = OV.sclock; redraw(sets.sisClockTex, (g, w, h) => drawClock(g, w, h, OV.sclock)); }
  sets.nl.userData.bulb.material.emissiveIntensity = OV.nl * 2.5; sets.nlLight.intensity = OV.nl * 30;
  scene.background = new THREE.Color('#05060c');
  renderer.render(scene, camera);
  cg.clearRect(0, 0, W, H); cg.drawImage(canvas, 0, 0);
  const proj = (p) => { const v = new THREE.Vector3(p[0] + off[0], p[1] + off[1], p[2] + off[2]).project(camera); return v.z > 1 ? null : [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; };
  const glow = (p, r, a, col) => { const q = proj(p); if (!q) return; cg.save(); cg.globalCompositeOperation = 'lighter'; const g = cg.createRadialGradient(q[0], q[1], 0, q[0], q[1], r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.4, `rgba(${col},${a * 0.35})`); g.addColorStop(1, `rgba(${col},0)`); cg.fillStyle = g; cg.fillRect(q[0] - r, q[1] - r, r * 2, r * 2); cg.restore(); };
  if (OV.catEyes) for (const dx of [-0.17, 0.17]) glow([4.0 + dx * 0.3, 4.12, -8.1], 60, 0.9, '255,220,60');
  if (OV.nl) glow([-9.75, 1.25, 0.5], 420, 0.75, '255,210,120');
  if (OV.zz) { cg.save(); cg.font = '120px "Luckiest Guy"'; cg.textAlign = 'center'; cg.lineJoin = 'round'; for (let i = 0; i < 3; i++) { const ph = ((gt * 0.6 + i / 3) % 1); const x = W * 0.38 + ph * 260 + i * 10, y = H * 0.36 - ph * 360; cg.globalAlpha = Math.sin(ph * Math.PI); cg.font = `${80 + ph * 80}px "Luckiest Guy"`; cg.lineWidth = 14; cg.strokeStyle = '#000'; cg.strokeText('Z', x, y); cg.fillStyle = '#ffffff'; cg.fillText('Z', x, y); } cg.restore(); }
  const vg = cg.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${OV.vig})`); cg.fillStyle = vg; cg.fillRect(0, 0, W, H);
  if (OV.black > 0) { cg.fillStyle = `rgba(0,0,0,${Math.min(1, OV.black)})`; cg.fillRect(0, 0, W, H); }
  drawCaption(gt);
}

async function init() {
  const ff = new FontFace('Luckiest Guy', 'url(/node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2)'); document.fonts.add(await ff.load()); const ff2 = new FontFace('Oswald', 'url(/node_modules/@fontsource/oswald/files/oswald-latin-700-normal.woff2)', { weight: '700' }); document.fonts.add(await ff2.load());
  TL = await (await fetch('/timeline.json')).json(); WORDS = TL.lines.flatMap((l) => l.words);
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.12; }
  sets = buildSets(scene);
  defineShots();
  S.forEach((s) => { const L = lineOf(s.line); s.start = s.startWord != null ? L.words[s.startWord][1] - 0.04 : L.shotStart; });
  S.sort((a, b) => a.start - b.start);
  for (let i = 0; i < S.length - 1; i++) S[i].end = S[i + 1].start;
  S[S.length - 1].end = lineOf(S[S.length - 1].line).shotEnd;
  window.TOTAL = S[S.length - 1].end;
  const ev = []; S.forEach((s) => { if (!s.events) return; const w = (line, idx) => gw(line, idx) - s.start; s.events(w, null, s.end - s.start).forEach(([lt, name, o]) => ev.push({ t: +(s.start + lt).toFixed(3), name, ...(o || {}) })); });
  window.EVENTS = ev.sort((a, b) => a.t - b.t);
  window.SHOTS = S.map((s) => ({ line: s.line, set: s.set, start: s.start, end: s.end }));
  window.READY = true;
}
window.renderTime = (t) => { renderAt(t); return comp.toDataURL('image/jpeg', 0.9); };
init().catch((e) => { window.ERR = String(e.stack || e); });
