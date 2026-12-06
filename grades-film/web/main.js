import { THREE, seg, lerp, lerpV, easeIO, easeOut, easeIn, backOut, rng, noise1, rbox, mat, at, canvasTex, redraw, plane, rr, Char, bubbleWrap, GRADE } from './core.js';
import { buildSets, CAST, zombieCfg, studentCfg, mk, paperAirplane, car, bus, chipsBag, chip, phone, dust, puff, stars, spinStars, drawBoard } from './sets.js';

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
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 2000);
const hemi = new THREE.HemisphereLight('#ffffff', '#b9a68e', 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
scene.add(sun); scene.add(sun.target);
const fill = new THREE.DirectionalLight('#cfe3ff', 0.6); scene.add(fill); scene.add(fill.target);

let sets, TL;
const OFF = { classroom: [0, 0, 0], street: [300, 0, 0], home: [0, 0, 300], hall: [600, 0, 0], hospital: [0, 0, -300], deskTop: [-300, 0, 0] };

// ---------- shot context helpers ----------
let cur = null; // {shot, state, group}
const S = []; // shots
function lineOf(i) { return TL.lines[i - 1]; }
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
  sun.position.set(t[0] + off[0] + d[0] * 60, t[1] + off[1] + d[1] * 60, t[2] + off[2] + d[2] * 60);
  const sc = sun.shadow.camera; sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix();
  sun.color.set(o.color || '#fff3df'); sun.intensity = o.int ?? 2.6;
  hemi.intensity = o.hemi ?? 1.3; hemi.color.set(o.sky || '#ffffff'); hemi.groundColor.set(o.ground || '#b9a68e');
  fill.target.position.copy(sun.target.position); fill.position.set(sun.target.position.x - d[0] * 40, sun.target.position.y + 10, sun.target.position.z - d[2] * 40 + 30); fill.intensity = o.fill ?? 0.6;
}
const shake = (t, amp, f = 30) => [noise1(t * f, 1) * amp, noise1(t * f, 7) * amp, noise1(t * f, 3) * amp];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// ---------- overlay state (per frame) ----------
let OV;
function resetOV() { OV = { red: 0, flash: 0, black: 0, tint: null, tintA: 0, bonk: -1 }; }

// alarm helper (hall)
function alarmHall(t, on) {
  sets.alarm.forEach(({ b, pl }, i) => { const p = on ? 0.5 + 0.5 * Math.sin(t * 9 + i) : 0; b.material.emissiveIntensity = on ? 1 + p * 3 : 0; pl.intensity = on ? 60 * p : 0; });
  sets.hallLights.forEach((l) => { l.material.emissiveIntensity = on ? 0.25 : 1; });
}
function alarmClass(t, on) {
  sets.classAlarm.forEach(({ b, pl }, i) => { const p = on ? 0.5 + 0.5 * Math.sin(t * 9 + i * 2) : 0; b.material.emissiveIntensity = on ? 1 + p * 3 : 0; pl.intensity = on ? 160 * p : 0; });
}
function mistUpdate(t, on, spread = 1) {
  sets.mist.forEach((s, i) => { const r = rng(i + 3); const a = r(), b = r(); const k = ((t * 0.25 + a) % 1); s.visible = on; s.position.set((b - 0.5) * 9 * spread, 0.6 + k * 1.5, -88 + k * 7 * spread); s.material.opacity = Math.sin(k * Math.PI) * 0.6; s.scale.setScalar(4 + k * 4); });
}

// ======================================================================
// SHOTS
// ======================================================================
function defineShots() {
  // ---- 1: Wide classroom -> classmate throws paper airplane -> close-up BONK, F bar crashes
  shot({
    line: 1, set: 'classroom',
    light: { t: [0, 3, 6], dir: [-0.5, 1, -0.3], s: 20, hemi: 1.4 },
    build(g) {
      const n = mk(CAST.narrator); n.place(-3.5, 0.1, 6.1, Math.PI); g.add(n.root);
      const th = mk({ ...studentCfg(7, 'B'), hair: 'capback', hatColor: '#6a4c93', shirt: '#2a9d8f', face: { blush: false } }); th.place(3.5, 0.1, 13.6, Math.PI + 0.25); g.add(th.root);
      const ap = paperAirplane(); ap.scale.setScalar(0.95); ap.material.emissive = new THREE.Color('#ffffff'); ap.material.emissiveIntensity = 0.5; g.add(ap);
      const ghosts = []; for (let i = 0; i < 6; i++) { const gh = paperAirplane(); gh.scale.setScalar(0.95); gh.castShadow = false; gh.material = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4 - i * 0.06, side: THREE.DoubleSide, depthWrite: false }); g.add(gh); ghosts.push(gh); }
      const st = stars(); g.add(st);
      const extras = [];
      [[3.5, 3.5], [-10.5, 3.5], [10.5, 3.5], [-3.5, 11], [-10.5, 11], [10.5, 11], [-10.5, -4], [-3.5, -4], [3.5, -4], [10.5, -4]].forEach(([x, z], i) => { const c = mk(studentCfg(i + 1)); c.place(x, 0.1, z + 2.6, Math.PI); if (c.bar.hugeTex) c.bar.sprite.scale.setScalar(0.72); else c.bar.sprite.scale.set(2.6, 0.65, 1); g.add(c.root); extras.push(c); });
      return { n, th, ap, ghosts, st, extras };
    },
    update(t, s, c) {
      const hit = 1.12, throwT = 0.42;
      const after = t - hit;
      const sitP = { lLeg: [-1.57, 0, 0], rLeg: [-1.57, 0, 0] };
      s.extras.forEach((e, i) => { e.pose({ ...sitP, lArm: [-0.9, 0, 0.1], rArm: [-0.9 + Math.sin(t * 9 + i) * 0.08, 0, -0.1], head: [0.35, after > 0.05 ? (i % 2 ? 0.5 : -0.5) * easeOut(seg(after, 0.05, 0.3)) : 0, 0] }); e.face(after > 0.1 ? (i % 3 ? 'shocked' : 'happy') : 'focus'); });
      // thrower: wind up, throw, then laugh
      const wind = easeOut(seg(t, 0.05, 0.32)), fling = easeOut(seg(t, 0.32, throwT + 0.06));
      const laugh = after > 0.05 ? Math.sin(after * 30) * 0.06 : 0;
      s.th.pose({ ...sitP, rArm: [lerp(-0.9, -2.9, wind) + fling * 1.7, 0, 0.1], lArm: [after > 0.1 ? -2.0 : -0.9, 0, after > 0.1 ? 0.5 : 0.1], head: [-0.1 + laugh, 0, 0], body: [laugh, 0, 0] });
      s.th.face(after > 0.05 ? 'happy' : t > 0.2 ? 'smug' : 'neutral');
      // airplane
      const P0 = [2.3, 6.3, 13.0], P1 = [-0.5, 8.6, 10.5], P2 = [-3.45, 5.15, 6.75];
      const bez = (u) => { const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, cc = u * u; return [a * P0[0] + b * P1[0] + cc * P2[0], a * P0[1] + b * P1[1] + cc * P2[1], a * P0[2] + b * P1[2] + cc * P2[2]]; };
      const uAt = (tt) => seg(tt, throwT, hit);
      const placePlane = (o, u) => { const p = bez(u); const q = bez(Math.min(1, u + 0.02) + (u >= 0.98 ? 0.0 : 0)); o.position.set(...p); if (u < 0.98) o.lookAt(...q); o.rotateZ(Math.sin(u * 7) * 0.3); };
      if (t < throwT) { s.ap.visible = false; }
      else if (t < hit) { s.ap.visible = true; placePlane(s.ap, uAt(t)); }
      else { const kk = seg(t, hit, hit + 1.0); s.ap.visible = kk < 1; s.ap.position.set(-3.5 + easeOut(kk) * 1.5, 5.9 + Math.sin(kk * Math.PI) * 0.6 - easeIn(kk) * 2.8, 6.0 - kk * 0.9); s.ap.rotation.set(0.6 + kk * 2.5, 0.8, kk * 3); }
      s.ghosts.forEach((gh, i) => { const tt = t - (i + 1) * 0.03; gh.visible = t < hit && tt > throwT; if (gh.visible) placePlane(gh, uAt(tt)); });
      // narrator
      const wob = after > 0 ? Math.exp(-after * 4) : 0;
      s.n.pose({ ...sitP, lArm: [-1.0, 0, 0.15], rArm: [-1.0, 0, -0.15], head: [after > 0 ? 0.35 * wob : 0.18, after > 0 ? Math.sin(after * 18) * 0.35 * wob : 0, after > 0 ? 0.25 * Math.sin(after * 5) * Math.min(1, after * 3) : 0], body: [0, 0, after > 0 ? Math.sin(after * 6) * 0.05 : 0] });
      s.n.face(after < 0 ? 'deadpan' : after < 0.3 ? 'hurt' : 'dizzy');
      s.st.visible = after > 0.25; s.st.position.set(-3.5, 5.55, 6.1); spinStars(s.st, t, 0.9); s.st.scale.setScalar(0.6);
      s.n.bar.damage(t, hit, GRADE.F.dmg);
      OV.bonk = after >= 0 ? after : -1;
      OV.red = after > 0 ? 0.35 + 0.3 * (Math.sin(t * 14) > 0 ? 1 : 0) + (after < 0.5 ? 0.4 : 0) : 0;
      // camera: wide establishing, follow plane, cut to close-up on impact
      if (after < 0) {
        s.n.bar.sprite.scale.set(3.6, 0.9, 1); s.n.bar.sprite.position.y = 6.35;
        const k = easeIO(seg(t, 0, hit));
        c.cam(lerpV([-10.5, 12.5, -10], [-9.0, 11.0, -6.5], k), lerpV([0.5, 3.0, 8.5], [-1.2, 4.0, 8.0], k), 54);
      } else {
        s.n.bar.sprite.scale.set(2.2, 0.55, 1); s.n.bar.sprite.position.y = 6.35;
        const push = easeIO(seg(after, 0, 1.6));
        let p = [-3.75, 5.0, 1.5 + push * 0.4], l = [-3.5, 5.45, 6.1];
        p = add3(p, shake(t, 0.12 * Math.exp(-after * 5)));
        c.cam(p, l, 40, -0.04 + 0.03 * Math.sin(after * 20) * Math.exp(-after * 4));
      }
    },
    events: () => [[0.1, 'whoosh_small'], [0.42, 'whoosh_small'], [1.12, 'bonk'], [1.17, 'hp_drain'], [1.45, 'giggle'], [1.5, 'dizzy_tweet'], [1.6, 'lowhp_loop', { dur: 1.0 }]],
  });

  // ---- 2: Report card F stamps
  shot({
    line: 2, set: 'deskTop',
    light: { t: [0, 0, 0], dir: [-0.4, 1, 0.3], s: 10, hemi: 1.5 },
    build(g) {
      const tex = canvasTex(600, 840, () => {});
      const card = plane(5.2, 7.28, tex, { transparent: false, roughness: 0.9 }); card.rotation.x = -Math.PI / 2; card.rotation.z = 0.08; card.position.y = 0.06; card.castShadow = false; g.add(card);
      const shadow = at(rbox(5.3, 0.04, 7.38, mat('#000000', { transparent: true, opacity: 0.25 }), 0.01, false), 0.12, 0.02, 0.12); shadow.rotation.y = 0.08; g.add(shadow);
      return { tex };
    },
    update(t, s, c) {
      const L = c.w; const times = [L(2, 1) - 0.05, L(2, 2) - 0.05, L(2, 3), L(2, 4) - 0.1, L(2, 4) + 0.15];
      s.times = times;
      redraw(s.tex, (g, w, h) => reportCard(g, w, h, t, times, 'F'));
      const k = easeOut(seg(t, 0, 1.9));
      const last = times[times.length - 1];
      let p = [0.1, 12.5 - k * 1.8, 6.5 - k * 1.2];
      let sh = [0, 0, 0]; for (const tt of times) if (t > tt && t < tt + 0.12) sh = shake(t, 0.12);
      c.cam(add3(p, sh), [0, 0, 0.5], 40, -0.06 + k * 0.05);
      OV.red = t > last ? 0.25 : 0;
    },
    events: (w) => [[w(2, 1) - 0.05, 'stamp'], [w(2, 2) - 0.05, 'stamp'], [w(2, 3), 'stamp'], [w(2, 4) - 0.1, 'stamp'], [w(2, 4) + 0.15, 'stamp_big']],
  });

  // ---- 3: C kid survives car crash
  const KX = -40, KZ = -2.6;
  shot({
    line: 3, set: 'street',
    light: { t: [KX, 0, 0], dir: [0.6, 1, 0.5], s: 26 },
    build(g) {
      const k = mk(CAST.cKid); g.add(k.root);
      const cr = car('#e8423f'); g.add(cr); cr.rotation.y = Math.PI / 2;
      const ds = dust('#bbbbbb'); g.add(ds);
      const smoke = dust('#666666'); g.add(smoke);
      const by = [mk(studentCfg(21)), mk(studentCfg(22))]; by[0].place(KX + 9, 0.4, -9, -Math.PI / 2 - 0.3); by[1].place(KX + 11, 0.4, -10, -Math.PI / 2); by.forEach((b) => g.add(b.root));
      return { k, cr, ds, smoke, by };
    },
    update(t, s, c) {
      const hit = c.w(3, 6) - 0.05; // "crash"
      const carX = t < hit ? lerp(KX - 70, KX - 4.9, Math.pow(seg(t, 0, hit), 1.0)) : KX - 4.9 + easeOut(seg(t, hit, hit + 0.25)) * 0.6;
      s.cr.position.set(carX, 0, KZ);
      const after = t - hit;
      const crumple = after > 0 ? easeOut(seg(after, 0, 0.12)) : 0;
      s.cr.userData.front.scale.set(1 + crumple * 0.08, 1 - crumple * 0.15, 1 - crumple * 0.5);
      s.cr.userData.body.rotation.x = after > 0 ? -Math.sin(seg(after, 0, 0.5) * Math.PI) * 0.12 : 0;
      s.cr.userData.wheels.forEach((w) => (w.rotation.x = carX * 1.3));
      puff(s.smoke, seg(after, 0.0, 1.6), 3); s.smoke.position.set(KX - 1.2, 1.5, KZ);
      // kid
      if (after <= 0) {
        s.k.place(KX, 0, KZ, 0.7).pose({ lArm: [0, 0, -0.05], rArm: [-0.2, 0, 0.05], head: [0, -1.1 * easeOut(seg(t, hit - 0.7, hit - 0.45)), 0] });
        s.k.face(t > hit - 0.5 ? 'shocked' : 'neutral');
      } else if (after < 0.85) {
        const f = seg(after, 0, 0.85);
        s.k.place(KX + f * 7, Math.sin(f * Math.PI) * 3.0, KZ + f * 1.2, -Math.PI / 2);
        s.k.pose({ body: [0, 0, -f * Math.PI * 2], lArm: [0, 0, -1.2], rArm: [0, 0, 1.2], lLeg: [0.6, 0, 0], rLeg: [-0.6, 0, 0] }); s.k.face('hurt');
      } else {
        const f = seg(after, 0.85, 1.25);
        s.k.place(KX + 7, 0, KZ + 1.2, -Math.PI / 2 + f * 0.9);
        const dust = seg(after, 1.4, 2.2);
        s.k.pose({ bob: -0.4 * (1 - backOut(f)), lArm: [-0.4 - Math.sin(dust * 18) * 0.5 * (dust > 0 && dust < 1 ? 1 : 0), 0, 0.6], rArm: [0, 0, 0.1], head: [0, 0, 0] });
        s.k.face(after < 1.3 ? 'dizzy' : 'happy');
      }
      puff(s.ds, seg(after, 0.85, 1.6), 2.5); s.ds.position.set(KX + 7, 0.3, KZ + 1.2);
      s.k.bar.damage(t, hit, GRADE.C.dmg);
      s.by.forEach((b, i) => { b.pose({ head: [0, after > 0 ? -0.5 : 0, 0] }); b.face(after > 0.1 ? 'shocked' : 'neutral'); });
      // camera: low 3/4 along road
      const pk = easeIO(seg(t, 0, c.d));
      let p = lerpV([KX + 10, 3.4, 11.5], [KX + 13, 4.2, 10.5], pk), l = lerpV([KX - 4, 4.0, KZ], [KX + 4, 3.8, KZ], easeIO(seg(t, hit - 0.2, hit + 1.2)));
      if (after > 0 && after < 0.6) p = add3(p, shake(t, 0.25 * (1 - after / 0.6)));
      c.cam(p, l, 52);
    },
    events: (w) => [[0.1, 'car_rush', { dur: 1.3 }], [w(3, 6) - 0.05, 'crash'], [w(3, 6) + 0.85, 'thud'], [w(3, 6) + 1.4, 'dustoff']],
  });

  // ---- 4: B kid falls from rooftop
  const RX = 60;
  shot({
    line: 4, set: 'street',
    light: { t: [RX, 6, -10], dir: [0.5, 1, 0.8], s: 22 },
    build(g) {
      const k = mk(CAST.bKid); g.add(k.root);
      const ds = dust('#d9d2c3'); g.add(ds);
      return { k, ds };
    },
    update(t, s, c) {
      const step = 0.45, land = c.w(4, 8) - 0.05; // "rooftop"
      const roofY = 14.9, roofZ = -12.4, landZ = -10.3;
      if (t < step) { s.k.place(RX, roofY, roofZ, 0).pose({ lArm: [0, 0, -0.2], rArm: [0, 0, 0.2] }).face('neutral'); }
      else if (t < land) {
        const f = seg(t, step, land);
        s.k.place(RX, lerp(roofY, 0, easeIn(f)), lerp(roofZ, landZ, f), 0);
        s.k.pose({ lArm: [0, 0, -2.6 + Math.sin(t * 30) * 0.4], rArm: [0, 0, 2.6 + Math.cos(t * 30) * 0.4], lLeg: [Math.sin(t * 25) * 0.6, 0, 0], rLeg: [-Math.sin(t * 25) * 0.6, 0, 0], body: [0.2, 0, 0] });
        s.k.face('scared');
      } else {
        const a = t - land; const sq = a < 0.35 ? Math.sin(seg(a, 0, 0.35) * Math.PI) : 0;
        s.k.place(RX, 0, landZ, 0);
        s.k.root.scale.set(1 + sq * 0.25, 1 - sq * 0.35, 1 + sq * 0.25);
        const thumbs = seg(a, 0.45, 0.7);
        s.k.pose({ rArm: [-1.6 * easeOut(thumbs), 0, 0.2], lArm: [0, 0, -0.1], head: [0, 0, 0.15 * thumbs] });
        s.k.face(a < 0.3 ? 'hurt' : 'happy');
        if (a > 1.2) { const wk = (a - 1.2); s.k.place(RX + wk * 4, 0, landZ, Math.PI / 2 * Math.min(1, wk * 4)); s.k.walk(wk * 9, 0.7, { rArm: [-1.6, 0, 0.2] }); }
      }
      puff(s.ds, seg(t, land, land + 0.8), 3); s.ds.position.set(RX, 0.3, landZ);
      s.k.bar.damage(t, land, GRADE.B.dmg);
      // camera tilt down following
      const f = easeIO(seg(t, 0.2, land + 0.1));
      const p = lerpV([RX + 5, 5, 7], [RX + 6.5, 3.6, 6.5], f);
      const yy = t < land ? lerp(15.5, 3.8, f) : 3.8;
      let l = [RX, yy, lerp(roofZ, landZ, f)];
      const pp = t > land && t < land + 0.4 ? add3(p, shake(t, 0.25 * (1 - (t - land) / 0.4))) : p;
      c.cam(pp, l, 52);
    },
    events: (w) => [[0.45, 'fall_whistle', { dur: w(4, 8) - 0.5 }], [w(4, 8) - 0.05, 'land'], [w(4, 8) + 0.5, 'ding']],
  });

  // ---- 5: A girl vs bus
  const GX = 110, GZ = -2.6;
  shot({
    line: 5, set: 'street',
    light: { t: [GX + 4, 0, 0], dir: [-0.4, 1, 0.7], s: 26 },
    build(g) {
      const k = mk(CAST.aGirl); g.add(k.root);
      const ph = phone(); k.rArm.add(ph); ph.position.set(0, -1.9, 0.3); ph.rotation.x = -1.3;
      const pivot = new THREE.Group(); g.add(pivot);
      const b = bus(); b.rotation.y = -Math.PI / 2; pivot.add(b);
      const smoke = dust('#555555'); g.add(smoke);
      const spark = stars(); g.add(spark);
      return { k, pivot, b, smoke, spark };
    },
    update(t, s, c) {
      const hit = c.w(5, 5) - 0.02; // "A's"
      const after = t - hit;
      const front = GX + 0.7;
      s.k.place(GX, 0, GZ, -0.5).pose({ rArm: [-1.25, 0, -0.35], lArm: [-0.9, 0, 0.45], head: [0.42, 0, 0] });
      s.k.face(after > 1.2 && after < 1.7 ? 'blink' : 'smug');
      // bus: pivot at impact point; bus local center offset +10.2 in x
      s.pivot.position.set(front, 0, GZ);
      const bx = t < hit ? lerp(70, 0, seg(t, 0, hit)) : 0;
      s.b.position.set(10.3 + bx, 0, 0);
      const cr = after > 0 ? easeOut(seg(after, 0, 0.1)) : 0;
      s.b.userData.front.scale.set(1 + cr * 0.15, 1 - cr * 0.25, 1 - cr * 0.8);
      s.b.userData.body.scale.set(1, 1, 1 - cr * 0.05);
      s.pivot.rotation.z = after > 0 ? Math.sin(seg(after, 0, 0.7) * Math.PI) * 0.22 : 0;
      puff(s.smoke, seg(after, 0, 1.6), 4); s.smoke.position.set(front + 1.5, 2.5, GZ);
      s.spark.visible = after > 0 && after < 1.2; s.spark.position.set(GX, 6.4, GZ); spinStars(s.spark, t, 2.0);
      s.k.bar.damage(t, hit, GRADE.A.dmg);
      let p = lerpV([GX - 6.5, 2.6, GZ + 15], [GX - 5.5, 2.8, GZ + 13], easeIO(seg(t, 0, c.d))), l = [GX + 2.5, 3.8, GZ];
      if (after > 0 && after < 0.6) p = add3(p, shake(t, 0.3 * (1 - after / 0.6)));
      c.cam(p, l, 54);
    },
    events: (w) => [[0.2, 'bus_horn'], [0.1, 'engine', { dur: 1.6 }], [w(5, 5) - 0.02, 'crash_big'], [w(5, 5) + 0.4, 'sparkle']],
  });

  // ---- 6: Stubbed toe at home
  shot({
    line: 6, set: 'home',
    light: { t: [0, 0, -2], dir: [-0.6, 1, 0.5], s: 16, hemi: 1.4, color: '#ffe6c7' },
    build(g) { const n = mk(CAST.narrator); g.add(n.root); const st = stars(); g.add(st); return { n, st }; },
    update(t, s, c) {
      const hit = c.w(6, 4) - 0.05; // "stubbed"
      const fall = c.w(6, 7) + 0.1;
      const z = -0.95;
      if (t < hit) {
        const x = lerp(-9, 0.95, seg(t, 0, hit));
        s.n.place(x, 0, z, Math.PI / 2).walk(x * 2.2, 0.6); s.n.face('deadpan');
      } else if (t < fall) {
        const a = t - hit; const hop = Math.abs(Math.sin(a * 12)) * 0.6;
        s.n.place(0.95 - a * 0.4, hop, z, Math.PI / 2 + Math.sin(a * 8) * 0.2);
        s.n.pose({ rLeg: [-1.0, 0, 0], lArm: [0, 0, -1.4 + Math.sin(a * 16) * 0.4], rArm: [0, 0, 1.4 - Math.sin(a * 16) * 0.4], head: [-0.2, 0, 0] }); s.n.face('hurt');
      } else {
        const a = t - fall; const f = easeIn(seg(a, 0, 0.35));
        s.n.place(0.95 - (fall - hit) * 0.4, 0, z, Math.PI / 2);
        s.n.pose({ body: [f * Math.PI / 2 * 0.98 + (a > 0.35 ? Math.sin((a - 0.35) * 25) * 0.04 * Math.exp(-(a - 0.35) * 6) : 0), 0, 0], lArm: [-2.8 * f, 0, 0], rArm: [-2.8 * f, 0, 0] });
        s.n.face(a < 0.4 ? 'hurt' : 'dizzy');
      }
      const after = t - hit;
      s.n.bar.damage(t, hit, 0.5);
      s.st.visible = t > fall + 0.4; s.st.position.set(0.95 - (fall - hit) * 0.4 + 4.6, 1.0, z); spinStars(s.st, t, 0.9);
      // camera: follow, punch in at hit
      const x = s.n.root.position.x;
      let p = [x + 6.5, 4.4, 6.5], l = [x, 2.8, z];
      if (after > 0) { const k = easeOut(seg(after, 0, 0.15)) * (1 - easeIO(seg(after, 0.6, 0.9))); p = lerpV(p, [x + 5.2, 4.6, 5.0], k); l = lerpV(l, [x, 3.2, z], k); }
      if (t > fall + 0.3) { const k = easeIO(seg(t, fall + 0.3, fall + 1.2)); p = lerpV(p, [x + 3.5, 7.5, 6.5], k); l = lerpV(l, [x + 3.0, 0.6, z], k); }
      if (after > 0 && after < 0.4) p = add3(p, shake(t, 0.15));
      c.cam(p, l, 44);
      OV.red = after > 0 && after < 0.5 ? 0.5 : 0;
    },
    events: (w) => [[0.05, 'footsteps', { dur: w(6, 4) - 0.1, rate: 2.6 }], [w(6, 4) - 0.05, 'toe_thunk'], [w(6, 4) + 0.1, 'hp_drain'], [w(6, 7) + 0.45, 'faceplant']],
  });

  // ---- 7: Bubble wrap waddle down hallway
  shot({
    line: 7, set: 'hall',
    light: { t: [0, 0, -10], dir: [0.3, 1, 0.5], s: 20, hemi: 1.5 },
    build(g) {
      const n = mk({ ...CAST.narrator, helmet: true }); bubbleWrap(n); g.add(n.root);
      const mom = mk(CAST.mom); mom.place(0.5, 0, -32, 0); g.add(mom.root);
      const ex = []; const spots = [[-5, -4, 1], [5, -6, -1], [-5, -12, 1], [5, -14, -1], [-4.5, -19, 1], [4.6, -2, -1]];
      spots.forEach(([x, z, sd], i) => { const e = mk(studentCfg(30 + i)); e.place(x, 0, z, sd * Math.PI / 2); g.add(e.root); ex.push(e); });
      return { n, mom, ex };
    },
    update(t, s, c) {
      const z = lerp(-16, -6.5, seg(t, 0, c.d));
      const ph = t * 9;
      s.n.place(0, 0, z, 0).pose({ lLeg: [Math.sin(ph) * 0.25, 0, -0.08], rLeg: [-Math.sin(ph) * 0.25, 0, 0.08], lArm: [0, 0, -0.75], rArm: [0, 0, 0.75], body: [0, 0, Math.sin(ph) * 0.12], bob: Math.abs(Math.sin(ph)) * 0.15 });
      s.n.face('deadpan'); s.n.bar.set({ flash: 0 });
      s.mom.pose({ rArm: [0, 0, 2.6 + Math.sin(t * 10) * 0.3], lArm: [0, 0, -0.1] }).face('happy');
      s.ex.forEach((e, i) => {
        const look = Math.atan2(-(e.root.position.x), z - e.root.position.z);
        e.pose({ head: [0, Math.max(-0.9, Math.min(0.9, look - e.root.rotation.y)) * 0.8, 0], lArm: i % 2 ? [-0.6, 0, 0] : [0, 0, 0], rArm: i === 2 ? [-2.0, 0, -0.3] : [0, 0, 0] });
        e.face(['shocked', 'happy', 'happy', 'shocked', 'smug', 'happy'][i]);
      });
      const p = [lerp(1.2, 0.6, seg(t, 0, c.d)), 4.6, z + 9.5], l = [0, 3.6, z - 2];
      c.cam(p, l, 46);
    },
    events: (w) => [[0.1, 'bubble_steps', { dur: 3.2, rate: 2.85 }], [0.3, 'giggle']],
  });

  // ---- 8: Tyler reveal
  const TZ = -40;
  shot({
    line: 8, set: 'hall',
    light: { t: [0, 0, TZ], dir: [0.4, 1, 0.8], s: 14, hemi: 1.2 },
    build(g) {
      const ty = mk(CAST.tyler); ty.root.scale.setScalar(1.12); ty.place(0, 0, TZ, 0); g.add(ty.root);
      ty.bar.sprite.position.y = 6.6;
      const gl = new THREE.PointLight('#ffcc55', 40, 14, 1.5); gl.position.set(0, 7, TZ + 3); g.add(gl);
      const sp = stars(); g.add(sp);
      return { ty, sp };
    },
    update(t, s, c) {
      s.ty.root.scale.setScalar(1.12);
      s.ty.pose({ lArm: [-1.2, 0, 0.75], rArm: [-1.2, 0, -0.75], head: [-0.08, 0.15 * (1 - easeOut(seg(t, 0, 0.6))), 0], body: [0, 0, 0] }).face('smug');
      s.sp.position.set(0, 7.2, TZ); spinStars(s.sp, t, 2.4); s.sp.scale.setScalar(1.3);
      s.ty.bar.set({ flash: 0.25 + 0.25 * Math.sin(t * 10) });
      const k = easeOut(seg(t, 0, c.d));
      c.cam(lerpV([0.8, 0.9, TZ + 10], [0.5, 1.6, TZ + 6.6], k), [0, 4.8, TZ], 44, 0.05);
      OV.tint = '#ffcc33'; OV.tintA = 0.08;
    },
    events: () => [[0.0, 'tyler_sting']],
  });

  // ---- 9: Gold report cards K-8
  shot({
    line: 9, set: 'deskTop',
    light: { t: [0, 0, 0], dir: [-0.4, 1, 0.3], s: 12, hemi: 1.5 },
    build(g) {
      const cards = [];
      const labels = ['K', '1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH'];
      labels.forEach((lb, i) => {
        const tex = canvasTex(300, 400, (c) => goldCard(c, lb));
        const p = plane(2.4, 3.2, tex, { transparent: false, roughness: 0.4, metalness: 0.2 }); p.rotation.x = -Math.PI / 2; g.add(p); cards.push(p);
      });
      const sp = stars(); g.add(sp); sp.scale.setScalar(1.6);
      return { cards };
    },
    update(t, s, c) {
      const t0 = 0.05; const t1 = c.w(9, 7) + 0.2;
      s.cards.forEach((p, i) => {
        const ti = lerp(t0, t1, i / 8); const k = easeOut(seg(t, ti, ti + 0.22));
        const col = i % 3, row = Math.floor(i / 3);
        const tx = (col - 1) * 2.7, tz = (row - 1) * 3.5;
        p.position.set(tx + (1 - k) * 8, 0.05 + i * 0.01 + (1 - k) * 2, tz - (1 - k) * 3);
        p.rotation.z = (1 - k) * 1.2 + ((i * 37) % 7 - 3) * 0.03;
        p.visible = t > ti;
      });
      const k = easeIO(seg(t, 0, c.d));
      c.cam([0.2, 13.5 - k * 2.2, 7.5 - k * 1.2], [0, 0, 0.6], 44, 0.04 - k * 0.06);
      OV.tint = '#ffcc33'; OV.tintA = 0.07;
    },
    events: (w) => Array.from({ length: 9 }, (_, i) => [lerp(0.05, w(9, 7) + 0.2, i / 8), 'card_slide', { pitch: 1 + i * 0.06 }]),
  });

  // ---- 10a: The flick
  const FZ = -50;
  shot({
    line: 10, endWord: 5, set: 'hall',
    light: { t: [0, 0, FZ - 4], dir: [0.4, 1, 0.6], s: 22, hemi: 1.4 },
    build(g) {
      const ty = mk(CAST.tyler); ty.root.scale.setScalar(1.12); ty.place(-0.6, 0, FZ, Math.PI); g.add(ty.root); ty.bar.sprite.visible = false;
      const n = mk(CAST.narrator); g.add(n.root);
      return { ty, n };
    },
    update(t, s, c) {
      const fl = c.w(10, 2) + 0.05; // "flicked"
      const a = t - fl;
      s.ty.root.scale.setScalar(1.12);
      const wind = seg(t, fl - 0.5, fl - 0.1);
      s.ty.pose({ rArm: [-1.45 * easeOut(wind) - (a > 0 && a < 0.12 ? 0.25 : 0), 0, 0.15], lArm: [0, 0, -0.08], head: [0.25, 0, 0] }).face(a > 0 ? 'smug' : 'neutral');
      if (a < 0) { s.n.place(0.3, 0, FZ - 3.0, 0).pose({ head: [-0.35, 0, 0], lArm: [0, 0, -0.15], rArm: [0, 0, 0.15] }).face('scared'); }
      else {
        const f = seg(a, 0, 0.9);
        s.n.place(0.3 + f * 1.5, Math.sin(f * Math.PI) * 4, FZ - 3.2 - easeOut(f) * 34, 0);
        s.n.pose({ body: [-f * 9, 0, f * 2], lArm: [0, 0, -2], rArm: [0, 0, 2], lLeg: [0.8, 0, 0], rLeg: [-0.8, 0, 0] }).face('hurt');
      }
      s.n.bar.damage(t, fl, 0.99);
      let p = [6.0, 4.8, FZ - 1.6], l = [-0.5, 3.8, FZ - 1.6];
      if (a > 0) { const k = easeOut(seg(a, 0, 0.6)); l = lerpV(l, [0.5, 3.2, FZ - 30], k); p = add3(p, shake(t, 0.15 * Math.exp(-a * 3))); }
      c.cam(p, l, 66);
      OV.flash = a > 0 && a < 0.08 ? 0.6 : 0;
    },
    events: (w) => [[w(10, 2) - 0.3, 'whoosh_small'], [w(10, 2) + 0.05, 'flick'], [w(10, 2) + 0.07, 'whoosh_big'], [w(10, 2) + 0.9, 'crash_far']],
  });
  // ---- 10b: hospital
  shot({
    line: 10, startWord: 5, set: 'hospital',
    light: { t: [0, 2, -5], dir: [-0.6, 1, 0.4], s: 14, hemi: 1.5, color: '#eaffff' },
    build(g) {
      const n = mk(CAST.narrator); g.add(n.root);
      n.place(0, 3.45, -2.9, 0); n.root.rotation.set(-Math.PI / 2, 0, 0);
      n.bar.sprite.position.set(0, 4.4, 1.6); n.bar.sprite.scale.set(3.0, 0.75, 1);
      const band = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
      n.head.add(at(rbox(1.36, 0.42, 1.32, band, 0.15), 0, 1.05, 0)); n.head.add(at(rbox(0.5, 0.5, 0.2, band, 0.1), 0.45, 1.25, 0.62));
      n.rLeg.add(at(rbox(1.25, 1.9, 1.25, band, 0.25), 0, -0.9, 0));
      n.lArm.add(at(rbox(1.15, 1.4, 1.15, band, 0.25), 0, -1.0, 0));
      const sl = at(rbox(0.06, 6, 0.06, '#aaaaaa', 0), 0.5, 7.5, 4.2); g.add(sl);
      return { n };
    },
    update(t, s, c) {
      s.n.root.rotation.set(-Math.PI / 2, 0, 0);
      s.n.pose({ rLeg: [-0.55, 0, 0], lArm: [-0.4, 0, 0.1], head: [0, Math.sin(t * 1.5) * 0.1, 0] });
      s.n.face(t < 1.2 ? 'dizzy' : 'sad');
      s.n.bar.set({ cur: 1.5, ghost: 1.5, flash: Math.sin(t * 10) > 0 ? 0.4 : 0 });
      redraw(sets.monTex, (g, w, h) => monitor(g, w, h, t));
      const k = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([3.6, 9.6, 8.5], [2.6, 8.6, 6.8], k), [0, 3.6, -4.2], 46);
    },
    events: () => [[0.05, 'monitor', { dur: 2.2 }]],
  });

  // ---- 11: Finals -> alarm
  shot({
    line: 11, set: 'classroom',
    light: { t: [0, 0, 3], dir: [-0.7, 1, 0.3], s: 20, hemi: 1.35 },
    build(g) {
      const ex = [];
      sets.classDesks.forEach((d, i) => {
        if (i === 5) return;
        const c = mk(studentCfg(50 + i)); c.place(d.position.x, 0.1, d.position.z + 2.6, Math.PI); g.add(c.root); ex.push(c);
      });
      const n = mk(CAST.narrator); const d = sets.classDesks[5]; n.place(d.position.x, 0.1, d.position.z + 2.6, Math.PI); g.add(n.root);
      redraw(sets.boardTex, (c) => drawBoard(c, 'finals'));
      const papers = [];
      sets.classDesks.forEach((d) => { const p = at(rbox(1.6, 0.05, 2.1, '#ffffff', 0.01, false), d.position.x, 3.18, d.position.z + 0.3); g.add(p); papers.push(p); });
      return { ex, n };
    },
    leave() { redraw(sets.boardTex, (c) => drawBoard(c, 'normal')); alarmClass(0, false); },
    update(t, s, c) {
      const al = c.w(11, 6) - 0.25; // "alarms"
      const on = t > al; const a = t - al;
      alarmClass(t, on);
      const sitP = { lLeg: [-1.57, 0, 0], rLeg: [-1.57, 0, 0] };
      s.ex.forEach((e, i) => {
        const snap = on ? easeOut(seg(a, 0.05 + (i % 4) * 0.06, 0.25 + (i % 4) * 0.06)) : 0;
        e.pose({ ...sitP, lArm: [-0.9, 0, 0.1], rArm: [-0.9 + (on ? 0 : Math.sin(t * 14 + i) * 0.12), 0, -0.1], head: [lerp(0.45, -0.15, snap), snap * (i % 2 ? 0.4 : -0.4), 0] });
        e.face(on && a > 0.1 ? (i % 3 ? 'shocked' : 'scared') : 'focus');
      });
      s.n.pose({ ...sitP, lArm: [-1.0, 0, 0.1], rArm: [-1.0, 0, -0.1], head: [on ? -0.1 : 0.5, 0, on ? 0 : 0.2] }).face(on ? 'deadpan' : 'blink');
      sun.intensity = on ? 0.5 : 2.4; hemi.intensity = on ? 0.35 : 1.35;
      const k = easeIO(seg(t, 0, al));
      let p = lerpV([13, 12.5, -13], [11, 10.5, -10], k), l = [-1, 3, 5];
      if (on) { p = add3(p, shake(t, 0.12 * Math.exp(-a * 2))); }
      c.cam(p, l, 52);
    },
    events: (w) => [[w(11, 6) - 0.25, 'alarm', { dur: 10.5 }], [0, 'tense_start_marker']],
  });

  // ---- 12: Lab door
  shot({
    line: 12, set: 'hall',
    light: { t: [0, 0, -84], dir: [0.3, 1, 0.6], s: 16, int: 0.6, hemi: 0.45 },
    build(g) { const z = mk(zombieCfg(1)); z.place(0, 0, -92, 0); g.add(z.root); z.glow(true); return { z }; },
    leave() { sets.labLight.intensity = 0; mistUpdate(0, false); alarmHall(0, false); },
    update(t, s, c) {
      alarmHall(t, true); mistUpdate(t, true);
      sets.labLight.intensity = 14 + Math.sin(t * 23) * 4 + Math.sin(t * 7) * 3;
      const ap = c.w(12, 5) - 0.1; // "science"
      const k = seg(t, ap, ap + 1.0);
      s.z.place(0.4, 0, lerp(-91.5, -88.2, easeOut(k)), 0).zwalk(t * 5, 1).face('zglow');
      s.z.root.visible = t > ap - 0.05;
      const kk = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([0.6, 3.6, -70], [0.3, 4.2, -79], kk), [0, 4.6, -89], 46);
    },
    events: (w) => [[0.1, 'buzz_hum', { dur: 2.2 }], [w(12, 5) - 0.1, 'groan_low']],
  });

  // ---- 13: Zombie horde
  shot({
    line: 13, set: 'hall',
    light: { t: [0, 0, -30], dir: [0.3, 1, 0.6], s: 40, int: 0.6, hemi: 0.45 },
    build(g) {
      const zs = []; let i = 0;
      for (let row = 0; row < 11; row++) for (let col = 0; col < 4; col++) {
        const r = rng(i * 31 + 5); const z = mk(zombieCfg(i + 10)); z.glow(true);
        z.base = [-4.6 + col * 3.1 + (r() - 0.5) * 1.2, -24 - row * 5 + (r() - 0.5) * 2.5]; z.seed = r() * 6; g.add(z.root); zs.push(z); i++;
      }
      return { zs };
    },
    leave() { alarmHall(0, false); mistUpdate(0, false); },
    update(t, s, c) {
      alarmHall(t, true); mistUpdate(t + 3, true, 1);
      s.zs.forEach((z) => { const zz = z.base[1] + t * 1.6; z.place(z.base[0], 0, zz, Math.sin(z.seed) * 0.15).zwalk(t * 5 + z.seed, z.seed).face('zglow'); });
      const rev = c.w(13, 1) - 0.1;
      const k = easeIO(seg(t, rev, c.d));
      c.cam(lerpV([0.5, 4.4, -8], [0.2, 10.5, 2], k), lerpV([0, 4.5, -30], [0, 2, -40], k), lerp(40, 55, k));
    },
    events: (w) => [[0.0, 'groan_horde', { dur: 2.2 }], [0.0, 'hit_low']],
  });

  // ---- 14: Hide behind smart kids
  const HZ = -6;
  shot({
    line: 14, set: 'hall',
    light: { t: [0, 0, HZ - 4], dir: [0.3, 1, -0.6], s: 22, int: 0.7, hemi: 0.55 },
    build(g) {
      const ty = mk(CAST.tyler); ty.root.scale.setScalar(1.12); g.add(ty.root);
      const ag = mk(CAST.aGirl); g.add(ag.root);
      const nd = mk(CAST.nerd); g.add(nd.root);
      const st = []; for (let i = 0; i < 7; i++) { const c = mk(studentCfg(70 + i)); c.from = [(i - 3) * 2.2, HZ - 10 + (i % 3) * 2.5]; c.to = [(i - 3) * 1.7, HZ + 3.5 + (i % 2) * 1.6]; g.add(c.root); st.push(c); }
      const fz = [mk(zombieCfg(90)), mk(zombieCfg(91))]; fz.forEach((z) => { z.glow(true); g.add(z.root); });
      return { ty, ag, nd, st, fz };
    },
    leave() { alarmHall(0, false); },
    update(t, s, c) {
      alarmHall(t, true);
      const step = c.w(14, 13) - 0.1; // "stepped"
      const rd = c.w(14, 16); // "fight"
      const k = easeOut(seg(t, step, step + 0.5));
      s.ty.root.scale.setScalar(1.12);
      s.ty.place(0, 0, HZ - k * 3, Math.PI);
      if (t < step) s.ty.pose({}).face('neutral');
      else if (t < step + 0.5) s.ty.walk((t - step) * 12, 0.6).face('fight');
      else { const cr = seg(t, rd - 0.3, rd + 0.3); s.ty.pose({ lArm: [-1.5, 0, 0.55 + Math.sin(cr * 20) * 0.12], rArm: [-1.5, 0, -0.55 - Math.sin(cr * 20) * 0.12], head: [-0.05, 0, 0] }).face('fight'); }
      s.ag.place(-3.2, 0, HZ + 0.5, Math.PI).pose({ lArm: [0, 0, -0.3], rArm: [-1.25, 0, -0.35], head: [0.3, 0, 0] }).face('smug');
      s.nd.place(3.2, 0, HZ + 0.5, Math.PI).pose({ lArm: [-0.4, 0, 0], rArm: [-2.6, 0, -0.2] }).face('neutral');
      s.st.forEach((p, i) => {
        const f = seg(t, 0.1 + i * 0.12, 1.4 + i * 0.12);
        const x = lerp(p.from[0], p.to[0], easeIO(f)), z = lerp(p.from[1], p.to[1], easeIO(f));
        if (f < 1) p.place(x, 0, z, Math.atan2(p.to[0] - p.from[0], p.to[1] - p.from[1])).run(t * 13 + i).face('scared');
        else p.place(x, 0, z, Math.PI).pose({ bob: -0.5, lLeg: [-0.6, 0, 0], rLeg: [-0.6, 0, 0], lArm: [-2.2, 0, 0.4], rArm: [-2.2, 0, -0.4], body: [0.3, 0, 0], head: [0.1, Math.sin(t * 20 + i) * 0.08, 0] }).face('scared');
      });
      s.fz.forEach((z, i) => z.place(i ? 3.2 : -3.4, 0, HZ - 15.5 + t * 0.4, 0).zwalk(t * 4.5 + i * 2, i).face('zglow'));
      const kk = easeIO(seg(t, 0, c.d));
      let p = lerpV([0.4, 5.6, HZ - 19], [0.3, 5.0, HZ - 15.5], kk), l = lerpV([0, 4.2, HZ + 1], [0, 4.4, HZ - 2], easeIO(seg(t, step - 0.3, step + 0.6)));
      c.cam(p, l, 46);
    },
    events: (w) => [[0.1, 'run_steps', { dur: 1.8 }], [w(14, 13) - 0.1, 'stomp'], [w(14, 16) - 0.25, 'knuckles'], [0.3, 'groan_low']],
  });

  // ---- 15: Zombies walk past me
  const MZ = -30;
  shot({
    line: 15, set: 'hall',
    light: { t: [0, 0, MZ], dir: [0.3, 1, 0.6], s: 22, int: 0.7, hemi: 0.5 },
    build(g) {
      const n = mk({ ...CAST.narrator, helmet: true }); bubbleWrap(n); n.place(0, 0, MZ, 0); g.add(n.root);
      const zs = []; for (let i = 0; i < 10; i++) { const z = mk(zombieCfg(120 + i)); z.glow(true); z.lane = (i % 2 ? 1 : -1) * (2.7 + (i % 3) * 0.9); z.z0 = MZ - 6 - Math.floor(i / 2) * 3.2; g.add(z.root); zs.push(z); }
      return { n, zs };
    },
    leave() { alarmHall(0, false); },
    update(t, s, c) {
      alarmHall(t, true);
      s.n.pose({ lArm: [0, 0, -0.75], rArm: [0, 0, 0.75], body: [0, 0, Math.sin(t * 40) * 0.012] }).face('scared');
      s.zs.forEach((z, i) => { z.place(z.lane, 0, z.z0 + t * 4.5, 0).zwalk(t * 6 + i, i).face('zglow'); });
      const k = easeIO(seg(t, 0, c.d));
      c.cam(lerpV([0.3, 4.6, MZ + 10], [0.2, 4.8, MZ + 7.5], k), [0, 4.0, MZ], 44);
    },
    events: () => [[0.0, 'shuffle', { dur: 2.0 }], [0.4, 'groan_low']],
  });

  // ---- 16: They went straight for Tyler
  shot({
    line: 16, set: 'hall',
    light: { t: [0, 0, -12], dir: [0.3, 1, 0.6], s: 20, int: 0.7, hemi: 0.5 },
    build(g) {
      const ty = mk(CAST.tyler); ty.root.scale.setScalar(1.12); ty.place(0, 0, -9, Math.PI); g.add(ty.root);
      const zs = []; [[-2.5, -17], [2.6, -17.5], [-0.2, -19], [-4.5, -20], [4.2, -21]].forEach(([x, z], i) => { const zz = mk(zombieCfg(140 + i)); zz.p = [x, z]; zz.glow(true); g.add(zz.root); zs.push(zz); });
      return { ty, zs };
    },
    leave() { alarmHall(0, false); },
    update(t, s, c) {
      alarmHall(t, true);
      const turn = c.w(16, 3) - 0.15; // "Tyler"
      const k = easeOut(seg(t, turn - 0.4, turn));
      s.zs.forEach((z, i) => { const ang = Math.atan2(0 - z.p[0], -9 - z.p[1]); z.place(z.p[0], 0, z.p[1] + seg(t, turn, c.d) * 1.5, lerp(0.8 * (i % 2 ? 1 : -1), ang, k)).zwalk(t * 4 + i, i).face('zglow'); });
      s.ty.root.scale.setScalar(1.12);
      s.ty.pose({ lArm: [-1.5 + k * 1.4, 0, 0.55 * (1 - k)], rArm: [-1.5 + k * 1.4, 0, -0.55 * (1 - k)], head: [0, 0, 0], body: [-0.05 * k, 0, 0] }).face(t > turn ? 'scared' : 'fight');
      const kk = easeOut(seg(t, turn - 0.2, c.d));
      c.cam(lerpV([1.8, 5.8, -25], [0.6, 5.0, -17], kk), [0, 5.0, -9], lerp(44, 34, kk));
    },
    events: (w) => [[w(16, 3) - 0.3, 'groan_swell'], [w(16, 3) - 0.15, 'hit_low']],
  });

  // ---- 17: Brains close-up
  shot({
    line: 17, set: 'hall',
    light: { t: [0, 0, -20], dir: [0.5, 1, 0.8], s: 14, int: 0.8, hemi: 0.5 },
    build(g) { const z = mk(zombieCfg(200)); z.place(0, 0, -22, 0); g.add(z.root); const bg = []; for (let i = 0; i < 4; i++) { const b = mk(zombieCfg(201 + i)); b.place(-4 + i * 2.6, 0, -32 - i * 2, 0); b.glow(true); g.add(b.root); bg.push(b); } return { z, bg }; },
    leave() { alarmHall(0, false); },
    update(t, s, c) {
      alarmHall(t, true);
      const br = c.w(17, 10) - 0.1; // "brains"
      const sniffT = c.w(17, 7); // "hunt"
      const on = t > br;
      s.z.glow(on);
      s.z.pose({ lArm: [-1.45, 0, 0.05], rArm: [-1.45, 0, -0.05], head: [t > sniffT && !on ? -0.15 + Math.sin(t * 22) * 0.05 : 0.05, Math.sin(t * 1.4) * 0.12, Math.sin(t * 0.9) * 0.1] });
      s.z.face(on ? 'zglow' : t > sniffT ? 'zsniff' : 'zombie');
      s.bg.forEach((b, i) => b.zwalk(t * 4 + i, i).face('zglow'));
      const k = easeIO(seg(t, 0, c.d));
      let p = lerpV([0.4, 4.9, -17.0], [0.15, 4.75, -19.4], k);
      if (on) p = add3(p, shake(t, 0.05 * Math.exp(-(t - br) * 3)));
      c.cam(p, [0, 4.65, -22], 40);
      OV.tint = on ? '#33ff55' : null; OV.tintA = on ? 0.1 * Math.exp(-(t - br) * 2) : 0;
    },
    events: (w) => [[0.1, 'groan_low'], [w(17, 7), 'sniff3'], [w(17, 10) - 0.1, 'hit_glow']],
  });

  // ---- 18: Dogpile on Tyler
  shot({
    line: 18, set: 'hall',
    light: { t: [0, 0, -10], dir: [0.3, 1, 0.6], s: 18, int: 0.7, hemi: 0.5 },
    build(g) {
      const ty = mk(CAST.tyler); ty.root.scale.setScalar(1.12); ty.place(0, 0, -10, 0); g.add(ty.root);
      const zs = []; const r = rng(77);
      for (let i = 0; i < 11; i++) {
        const z = mk(zombieCfg(220 + i)); z.glow(true); g.add(z.root);
        const a = r() * 6.28; z.from = [Math.cos(a) * 8, -10 + Math.sin(a) * 6 - 3];
        const layer = Math.floor(i / 4);
        z.to = [(r() - 0.5) * 3.2, 1.0 + layer * 1.7, -10 + (r() - 0.5) * 2.6]; z.rot = [Math.PI / 2 + (r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.8]; z.t0 = 0.1 + i * 0.12;
        zs.push(z);
      }
      return { ty, zs };
    },
    leave() { alarmHall(0, false); },
    update(t, s, c) {
      alarmHall(t, true);
      s.ty.root.scale.setScalar(1.12);
      const cover = seg(t, 0.1, 1.0);
      s.ty.pose({ rArm: [-3.1 + Math.sin(t * 9) * 0.25, 0, 0], lArm: [0, 0, -0.4], bob: -cover * 1.2, lLeg: [-0.6 * cover, 0, 0], rLeg: [-0.6 * cover, 0, 0] }).face('scared');
      s.ty.bar.sprite.position.y = 6.35 + cover * 3.6;
      s.ty.bar.damage(t, 0.55, GRADE.Ap.dmg);
      s.zs.forEach((z) => {
        const f = seg(t, z.t0, z.t0 + 0.45);
        if (f <= 0) { z.place(z.from[0], 0, z.from[1], Math.atan2(-z.from[0], -10 - z.from[1])).zwalk(t * 6, 1).face('zglow'); return; }
        const e = easeOut(f);
        z.root.position.set(lerp(z.from[0], z.to[0], e), z.to[1] * e + Math.sin(f * Math.PI) * 3, lerp(z.from[1], z.to[2], e));
        z.root.rotation.set(z.rot[0] * e, z.rot[1], z.rot[2] * e);
        z.pose({ lArm: [-1.5 + Math.sin(t * 20 + z.t0) * 0.4, 0, 0], rArm: [-1.5 - Math.sin(t * 18) * 0.4, 0, 0], lLeg: [Math.sin(t * 15) * 0.4, 0, 0], rLeg: [-Math.sin(t * 15) * 0.4, 0, 0] }).face('zglow');
      });
      const k = easeIO(seg(t, 0, c.d));
      let p = lerpV([0.8, 8.5, 9], [0.4, 9.5, 5], k);
      if (t > 0.3 && t < 1.5) p = add3(p, shake(t, 0.08));
      c.cam(p, [0, 4.0, -10], 46);
    },
    events: () => Array.from({ length: 11 }, (_, i) => [0.1 + i * 0.12 + 0.45, 'thud_soft']).concat([[0.2, 'groan_horde', { dur: 2.4 }]]),
  });

  // ---- 19: Honor students hunted (chase + trash can)
  shot({
    line: 19, set: 'street',
    light: { t: [-100, 0, 0], dir: [0.6, 0.8, 0.5], s: 30, color: '#ffd7a8', int: 2.3 },
    build(g) {
      const run = [mk(CAST.aGirl), mk(CAST.nerd), mk(studentCfg(301, 'A'))]; run.forEach((r) => g.add(r.root));
      const zs = []; for (let i = 0; i < 7; i++) { const z = mk(zombieCfg(300 + i)); z.glow(true); g.add(z.root); zs.push(z); }
      const hider = mk(CAST.nerd); g.add(hider.root);
      const pz = []; for (let i = 0; i < 3; i++) { const z = mk(zombieCfg(320 + i)); z.glow(true); g.add(z.root); pz.push(z); }
      return { run, zs, hider, pz };
    },
    update(t, s, c) {
      const cut = c.w(19, 6) - 0.1; // "every"
      const A = t < cut;
      s.run.forEach((r) => (r.root.visible = A)); s.zs.forEach((z) => (z.root.visible = A));
      s.hider.root.visible = !A; s.pz.forEach((z) => (z.root.visible = !A));
      if (A) {
        const x0 = -180 + t * 11;
        s.run.forEach((r, i) => r.place(x0 - i * 2.2, 0, -3.5 + i * 2.6, Math.PI / 2).run(t * 16 + i * 2).face('scared'));
        s.zs.forEach((z, i) => z.place(x0 - 8 - (i % 4) * 2.4 - Math.floor(i / 4) * 2, 0, -4 + (i % 4) * 2.3, Math.PI / 2).zwalk(t * 9 + i, i, { lLeg: [Math.sin(t * 9 + i) * 0.8, 0, 0], rLeg: [-Math.sin(t * 9 + i) * 0.8, 0, 0] }).face('zglow'));
        c.cam([x0 + 9, 3.2, 7.5], [x0 - 2, 3.2, -0.5], 52);
      } else {
        const a = t - cut;
        const lid = sets.can.userData.lid; const cx = -120, cz = -9.5;
        const peek = seg(a, 0.1, 0.4) * (1 - seg(a, 1.6, 1.8));
        lid.position.y = 3.6 + peek * 0.9; lid.rotation.z = peek * 0.15;
        s.hider.place(cx, 0.4 - 1.6 + peek * 2.2, cz, 0); s.hider.root.scale.setScalar(0.62); s.hider.pose({ head: [0, Math.sin(a * 4) * 0.4, 0] }).face('scared');
        s.pz.forEach((z, i) => z.place(cx - 10 + a * 4 + i * 2.6, 0, cz - 2.6 - i * 0.2, Math.PI / 2).zwalk(a * 6 + i, i).face('zglow'));
        c.cam([cx + 1.5, 9.0, cz + 11], [cx, 3.4, cz], 42);
      }
    },
    leave() { const lid = sets.can.userData.lid; lid.position.y = 3.6; lid.rotation.z = 0; },
    events: (w) => [[0.0, 'run_steps', { dur: w(19, 6) - 0.1 }], [0.2, 'groan_horde', { dur: 1.6 }], [w(19, 6), 'lid_clank'], [w(19, 6) + 0.6, 'shuffle', { dur: 1.2 }]],
  });

  // ---- 20: Walking home eating chips
  const CX = -150;
  shot({
    line: 20, set: 'street',
    light: { t: [CX, 0, 6], dir: [0.8, 0.55, 0.6], s: 22, color: '#ffc58f', int: 2.4, sky: '#ffd9b0', hemi: 1.1 },
    build(g) {
      const n = mk({ ...CAST.narrator, helmet: true }); bubbleWrap(n); g.add(n.root);
      const bag = chipsBag(); n.lArm.add(bag); bag.position.set(0.1, -1.9, 0.5); bag.rotation.set(-1.3, 0, 0);
      const ch = chip(); n.rArm.add(ch); ch.position.set(0, -1.95, 0.45);
      const bgz = []; for (let i = 0; i < 4; i++) { const z = mk(zombieCfg(400 + i)); z.glow(true); g.add(z.root); bgz.push(z); }
      const vic = mk(studentCfg(410, 'A')); g.add(vic.root);
      return { n, bgz, vic, ch };
    },
    update(t, s, c) {
      const x = CX + t * 2.4;
      const ph = t * 6.5;
      const bite = (t % 1.1) / 1.1; const up = bite < 0.35 ? Math.sin(bite / 0.35 * Math.PI) : 0;
      s.n.place(x, 0.4, 8.6, Math.PI / 2 - 0.35).walk(ph, 0.45, { lArm: [-1.25, 0, 0.35], rArm: [-0.6 - up * 1.2, 0, -0.35 * up], head: [0.05, 0, 0] });
      s.ch.visible = bite < 0.3;
      const chew = Math.floor(t * 7) % 2;
      s.n.face(Math.abs(t - 1.9) < 0.08 ? 'blink' : bite > 0.3 ? (chew ? 'chew1' : 'chew2') : 'deadpan');
      s.vic.place(x - 9, 0, -7 + t * 6, 0).run(t * 16).face('scared');
      s.bgz.forEach((z, i) => z.place(x - 10.5 + (i % 2) * 2.5, 0, -13 + t * 5.5 - i * 1.8, 0).zwalk(t * 9 + i, i).face('zglow'));
      c.cam([x + 8.5, 4.6, 12.2], [x - 0.5, 3.9, 7.0], 46);
    },
    events: () => [[0.05, 'footsteps', { dur: 2.7, rate: 2.1 }], [0.35, 'crunch'], [1.45, 'crunch'], [2.55, 'crunch'], [0.6, 'scream_far']],
  });

  // ---- 21+22: The sniff
  shot({
    line: 21, toLine: 22, set: 'street',
    light: { t: [CX + 10, 0, 8], dir: [0.8, 0.55, 0.6], s: 16, color: '#ffc58f', int: 2.4, sky: '#ffd9b0', hemi: 1.1 },
    build(g) {
      const n = mk({ ...CAST.narrator, helmet: true }); bubbleWrap(n); g.add(n.root);
      const bag = chipsBag(); n.lArm.add(bag); bag.position.set(0.1, -1.9, 0.5); bag.rotation.set(-1.3, 0, 0);
      const ch = chip(); n.rArm.add(ch); ch.position.set(0, -1.95, 0.45);
      const z = mk(zombieCfg(9)); g.add(z.root);
      return { n, z, ch };
    },
    update(t, s, c) {
      const NX = CX + 9, NZ = 8.6;
      const sn = c.w(21, 5) - 0.15; // "sniffed"
      const t22 = c.vo(22);
      const dis = c.w(22, 3) - 0.2; // "disappointed"
      const bite = ((t + 0.4) % 1.6) / 1.6; const up = bite < 0.3 && (t < sn - 0.4 || t > t22 + 0.2) ? Math.sin(bite / 0.3 * Math.PI) : 0;
      s.n.place(NX, 0.4, NZ, 0.12).pose({ lArm: [-1.2, 0, 0.3], rArm: [-0.5 - up * 1.1, 0, -0.3 * up], head: [0.02, 0, 0] });
      s.ch.visible = bite < 0.25;
      const chew = Math.floor(t * 7) % 2;
      s.n.face(Math.abs(t - (t22 - 0.3)) < 0.07 || Math.abs(t - (dis + 0.9)) < 0.07 ? 'blink' : bite > 0.25 && bite < 0.8 ? (chew ? 'chew1' : 'chew2') : 'deadpan');
      const zp0 = [NX + 8, NZ - 9], zp1 = [NX + 3.0, NZ - 1.6];
      if (t < sn - 0.1) {
        const k = easeOut(seg(t, 0, sn - 0.1));
        s.z.place(lerp(zp0[0], zp1[0], k), 0.4, lerp(zp0[1], zp1[1], k), Math.atan2(zp1[0] - zp0[0], zp1[1] - zp0[1]) * (1 - k)).zwalk(t * 6, 2).face('zombie');
      } else if (t < t22 + 0.05) {
        const lean = easeOut(seg(t, sn - 0.1, sn + 0.25));
        const sniffing = t < sn + 0.95;
        s.z.place(zp1[0], 0.4, zp1[1], -0.9 * lean).pose({ body: [0.22 * lean, 0, 0], head: [-0.05 * lean + (sniffing ? Math.abs(Math.sin((t - sn) * 18)) * 0.12 : 0), -0.2 * lean, sniffing ? 0 : -0.25 * seg(t, sn + 0.95, sn + 1.3)], lArm: [-0.5, 0, 0.1], rArm: [-0.5, 0, -0.1] });
        s.z.face(sniffing ? 'zsniff' : 'zombie');
      } else {
        const a = t - t22;
        const back = easeOut(seg(a, 0, 0.35));
        const turn = easeIO(seg(t, dis + 0.15, dis + 0.6));
        const walk = Math.max(0, t - (dis + 0.45));
        const ang = -0.9 + turn * (Math.PI + 0.9 - 0.5);
        s.z.place(zp1[0] + Math.sin(ang) * walk * 1.5, 0.4, zp1[1] + Math.cos(ang) * walk * 1.5, ang);
        if (walk > 0) s.z.walk(walk * 5, 0.35, { lArm: [0.05, 0, 0.05], rArm: [0.05, 0, -0.05], head: [0.45, 0, 0], body: [0.15, 0, 0] });
        else s.z.pose({ body: [0.36 * (1 - back) + 0.1, 0, 0], head: [0.3, Math.sin(a * 9) * 0.45 * seg(a, 0.15, 0.3) * (1 - seg(a, 0.9, 1.05)), 0], lArm: [0.05, 0, 0.05], rArm: [0.05, 0, -0.05] });
        s.z.face('zsad');
      }
      const k = easeIO(seg(t, 0, sn));
      let p = lerpV([NX + 2.0, 4.8, NZ + 12.5], [NX + 1.3, 5.3, NZ + 8.4], k), l = lerpV([NX + 1.8, 4.0, NZ - 3], [NX + 1.1, 4.9, NZ - 1], k);
      if (t > t22) { const k2 = easeIO(seg(t, dis, c.d)); p = lerpV(p, [NX + 1.2, 5.0, NZ + 10], k2); l = lerpV(l, [NX + 1.2, 4.3, NZ - 3], k2); }
      c.cam(p, l, 44);
      if (t > c.d - 0.02) OV.black = 1;
    },
    events: (w, vo) => [[0.05, 'shuffle', { dur: w(21, 5) - 0.3 }], [w(21, 5) - 0.1, 'sniff3'], [vo(22) - 0.55, 'crunch'], [vo(22) + 0.05, 'sad_trombone'], [w(22, 3) + 0.4, 'shuffle', { dur: 1.6 }]],
  });
}

// ---------- report cards ----------
function reportCard(g, w, h, t, times, letter) {
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#3d5a80'; g.lineWidth = 14; g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = '#3d5a80'; g.textAlign = 'center'; g.font = '900 64px "Luckiest Guy", Impact, sans-serif'; g.fillText('REPORT CARD', w / 2, 100);
  g.font = '700 30px sans-serif'; g.fillStyle = '#444'; g.fillText('Student: ME  •  Grade 7', w / 2, 150);
  const subj = ['MATH', 'SCIENCE', 'ENGLISH', 'HISTORY', 'GYM'];
  g.textAlign = 'left'; g.font = '900 44px "Luckiest Guy", Impact, sans-serif';
  subj.forEach((s, i) => {
    const y = 240 + i * 110; g.fillStyle = '#222'; g.fillText(s, 60, y + 16);
    g.strokeStyle = '#ccc'; g.lineWidth = 3; g.beginPath(); g.moveTo(60, y + 50); g.lineTo(w - 60, y + 50); g.stroke();
    const ts = times[i]; if (t > ts) { const k = Math.min(1, (t - ts) / 0.1); const sc = 1.8 - 0.8 * k; g.save(); g.translate(w - 130, y); g.rotate(-0.18 + i * 0.07); g.scale(sc, sc); g.globalAlpha = Math.min(1, k * 1.5);
      g.strokeStyle = '#e01e2b'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.stroke(); g.fillStyle = '#e01e2b'; g.font = '900 72px "Luckiest Guy", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, 0, 6); g.restore(); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; }
  });
  if (t > times[4] + 0.25) { g.save(); g.translate(w / 2, h - 90); g.rotate(-0.06); const k = Math.min(1, (t - times[4] - 0.25) / 0.12); g.scale(2 - k, 2 - k); g.fillStyle = '#e01e2b'; g.font = '900 52px "Luckiest Guy", Impact, sans-serif'; g.textAlign = 'center'; g.fillText('HEALTH: TINY', 0, 0); g.restore(); }
}
function goldCard(g, lb) {
  const w = 300, h = 400;
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#fff7d6'); gr.addColorStop(1, '#ffe69a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d4a017'; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#9a6b00'; g.textAlign = 'center'; g.font = '900 34px "Luckiest Guy", Impact, sans-serif'; g.fillText('TYLER', w / 2, 62);
  g.font = '700 24px sans-serif'; g.fillText(lb === 'K' ? 'KINDERGARTEN' : lb + ' GRADE', w / 2, 96);
  const rg = g.createRadialGradient(w / 2, 230, 10, w / 2, 230, 110); rg.addColorStop(0, '#fff3b0'); rg.addColorStop(1, 'rgba(255,200,0,0)'); g.fillStyle = rg; g.fillRect(0, 120, w, 220);
  g.font = '900 150px "Luckiest Guy", Impact, sans-serif'; g.lineWidth = 10; g.strokeStyle = '#7a5200'; g.strokeText('A+', w / 2, 290); g.fillStyle = '#ffb300'; g.fillText('A+', w / 2, 290);
  g.font = '700 22px sans-serif'; g.fillStyle = '#9a6b00'; g.fillText('PERFECT • 99,999 HP', w / 2, 360);
}
function monitor(g, w, h, t) {
  g.fillStyle = '#021a10'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#21ff6a'; g.lineWidth = 4; g.beginPath();
  for (let x = 0; x < w; x++) { const tt = t * 1.25 - (w - x) / w * 1.6; const ph = ((tt % 0.8) + 0.8) % 0.8; let y = 100; if (ph < 0.06) y -= Math.sin(ph / 0.06 * Math.PI) * 60; else if (ph < 0.1) y += 20; g.lineTo(x, y); }
  g.stroke();
  g.fillStyle = '#21ff6a'; g.font = '900 28px monospace'; g.fillText('HP: LOW', 12, 34); g.fillStyle = '#ff5050'; g.fillText('♥', 200, 34);
}

// ======================================================================
// CAPTIONS
// ======================================================================
const HI = { "F's.": '#ff3b3b', "C's": '#ffc21a', "B's": '#38d65a', "A's": '#ffb300', 'Tyler.': '#ff9a3c', 'Tyler': '#ff9a3c', 'Zombies.': '#7dff6a', 'zombies': '#7dff6a', 'brains.': '#ff8fd0', 'health.': '#ff5a5a', 'health': '#ff5a5a', 'hospital.': '#7fd3ff', 'chips.': '#ffd60a', 'disappointed.': '#9ad1ff', 'bubble': '#bfe9ff', 'wrap': '#bfe9ff', 'alarms': '#ff3b3b', 'half': '#ff5a5a', 'toe': '#ffb4a2', 'sniffed': '#b9ff9e', 'Hundreds': '#7dff6a', 'flicked': '#ff9a3c', 'biggest': '#ff8fd0', 'brain': '#ff8fd0', 'honor': '#ffb300' };
let WORDS = [];
function drawCaption(gt) {
  let wd = null;
  for (let i = 0; i < WORDS.length; i++) { const w = WORDS[i]; const next = WORDS[i + 1]; const end = next && next[1] - w[2] < 0.6 ? next[1] : w[2] + 0.35; if (gt >= w[1] - 0.03 && gt < end) { wd = w; break; } }
  if (!wd) return;
  const txt = wd[0].replace(/[.,]$/g, '').toUpperCase();
  const key = wd[0].replace(/,$/, '');
  const col = HI[wd[0]] || HI[key] || '#ffffff';
  const age = gt - wd[1];
  const sc = age < 0.1 ? lerp(1.35, 1, easeOut(Math.max(0, age) / 0.1)) : 1;
  cg.save(); cg.translate(W / 2, H * 0.62); cg.scale(sc, sc); cg.rotate(-0.025);
  let size = 132; cg.font = `${size}px "Luckiest Guy"`; while (cg.measureText(txt).width > W * 0.86) { size -= 6; cg.font = `${size}px "Luckiest Guy"`; }
  cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.lineJoin = 'round';
  cg.shadowColor = 'rgba(0,0,0,0.55)'; cg.shadowOffsetY = 10; cg.shadowBlur = 0;
  cg.lineWidth = 26; cg.strokeStyle = '#000'; cg.strokeText(txt, 0, 0);
  cg.shadowColor = 'transparent'; cg.fillStyle = col; cg.fillText(txt, 0, 0);
  cg.restore();
}

// ======================================================================
// FRAME
// ======================================================================
function shotAt(gt) { for (let i = S.length - 1; i >= 0; i--) if (gt >= S[i].start) return S[i]; return S[0]; }
function ensure(sh) {
  if (cur && cur.shot === sh) return;
  if (cur) { cur.shot.set && sets[cur.shot.set].remove(cur.group); cur.shot.leave && cur.shot.leave(); }
  const group = new THREE.Group(); sets[sh.set].add(group);
  const state = sh.build(group);
  cur = { shot: sh, state, group };
  for (const k of Object.keys(OFF)) sets[k].visible = k === sh.set;
  scene.fog = sh.set === 'street' ? new THREE.Fog('#d9f1ff', 120, 500) : null;
  scene.background = new THREE.Color(sh.set === 'deskTop' ? '#c98d4f' : '#000000');
}
function ctxFor(sh) {
  const off = OFF[sh.set];
  return {
    d: sh.end - sh.start,
    w: (line, idx) => gw(line, idx) - sh.start,
    vo: (line) => lineOf(line).voStart - sh.start,
    cam: (p, l, fov, roll) => camSet(off, p, l, fov, roll),
  };
}
function renderAt(gt) {
  resetOV();
  const sh = shotAt(gt); ensure(sh);
  const c = ctxFor(sh);
  lightSet(OFF[sh.set], sh.light || {});
  sh.update(gt - sh.start, cur.state, c);
  renderer.render(scene, camera);
  cg.clearRect(0, 0, W, H);
  cg.drawImage(canvas, 0, 0);
  if (OV.tint && OV.tintA > 0) { cg.globalAlpha = OV.tintA; cg.fillStyle = OV.tint; cg.fillRect(0, 0, W, H); cg.globalAlpha = 1; }
  // soft vignette
  const vg = cg.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.32)'); cg.fillStyle = vg; cg.fillRect(0, 0, W, H);
  if (OV.red > 0) { const rg = cg.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.68); rg.addColorStop(0, 'rgba(255,0,0,0)'); rg.addColorStop(1, `rgba(255,0,20,${0.55 * OV.red})`); cg.fillStyle = rg; cg.fillRect(0, 0, W, H); }
  if (OV.flash > 0) { cg.fillStyle = `rgba(255,255,255,${OV.flash})`; cg.fillRect(0, 0, W, H); }
  if (OV.bonk >= 0 && OV.bonk < 0.75) {
    const k = OV.bonk; const sc = k < 0.12 ? lerp(0.3, 1.25, k / 0.12) : lerp(1.25, 1.0, Math.min(1, (k - 0.12) / 0.15));
    cg.save(); cg.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.15 : 1; cg.translate(W * 0.33, H * 0.3); cg.rotate(-0.2); cg.scale(sc, sc);
    cg.fillStyle = '#fff'; cg.strokeStyle = '#000'; cg.lineWidth = 10; cg.beginPath();
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const r = i % 2 ? 150 : 225; cg.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.8); }
    cg.closePath(); cg.fillStyle = '#ffe14d'; cg.fill(); cg.stroke();
    cg.font = '150px "Luckiest Guy"'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.lineJoin = 'round';
    cg.lineWidth = 24; cg.strokeStyle = '#000'; cg.strokeText('BONK!', 0, 8); cg.fillStyle = '#ff3b3b'; cg.fillText('BONK!', 0, 8);
    cg.restore();
  }
  drawCaption(gt);
  if (OV.black > 0) { cg.fillStyle = '#000'; cg.fillRect(0, 0, W, H); }
}

// ======================================================================
// INIT / API
// ======================================================================
async function init() {
  const ff = new FontFace('Luckiest Guy', 'url(/node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2)');
  document.fonts.add(await ff.load());
  TL = await (await fetch('/timeline.json')).json();
  WORDS = TL.lines.flatMap((l) => l.words);
  sets = buildSets(scene);
  defineShots();
  // resolve shot times
  S.forEach((s) => {
    const L = lineOf(s.line);
    s.start = s.startWord != null ? L.words[s.startWord][1] - 0.04 : L.shotStart;
    const E = lineOf(s.toLine || s.line);
    s.end = s.endWord != null ? L.words[s.endWord][1] - 0.04 : E.shotEnd;
  });
  S.sort((a, b) => a.start - b.start);
  for (let i = 0; i < S.length - 1; i++) S[i].end = S[i + 1].start;
  window.TOTAL = S[S.length - 1].end + 0.25;
  // events (global time)
  const ev = [];
  S.forEach((s) => {
    if (!s.events) return;
    const w = (line, idx) => gw(line, idx) - s.start, vo = (line) => lineOf(line).voStart - s.start;
    s.events(w, vo).forEach(([lt, name, o]) => ev.push({ t: +(s.start + lt).toFixed(3), name, ...(o || {}) }));
  });
  window.EVENTS = ev.sort((a, b) => a.t - b.t);
  window.SHOTS = S.map((s) => ({ line: s.line, set: s.set, start: s.start, end: s.end }));
  window.READY = true;
}
window.renderFrame = (i) => { renderAt(i / FPS); return comp.toDataURL('image/jpeg', 0.93); };
window.renderTime = (t) => { renderAt(t); return comp.toDataURL('image/jpeg', 0.9); };
init().catch((e) => { window.ERR = String(e.stack || e); });
