// Human-proportioned cartoon person: faceted low-poly look, small round head, neck,
// shaped torso, elbows, knees, hands with fingers, real shoes. Same API as Toon.
import * as THREE from 'three';
import { Toon } from './toon.js';
const M = new Map();
const fm = (c, r = 0.8) => { const k = c + r; if (!M.has(k)) M.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0, flatShading: true })); return M.get(k); };
const put = (o, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); return o; };
const ico = (r, m, d = 2) => new THREE.Mesh(new THREE.IcosahedronGeometry(r, d), m);
const cyl = (rt, rb, h, m, seg = 10) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const capm = (r, h, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 3, 10), m);

export class Person {
  constructor(c) {
    this.cfg = c; const root = this.root = new THREE.Group();
    const kid = !!c.kid; const P = kid ? { hip: 0.7, torso: 0.62, neck: 0.08, R: 0.55, tw: 0.36, td: 0.24, sw: 0.4, ua: 0.36, fa: 0.32, th: 0.38, sh: 0.3, lr: 0.11, ar: 0.09 }
      : { hip: 1.79, torso: 1.15, neck: 0.15, R: 0.74, tw: 0.54, td: 0.32, sw: 0.64, ua: 0.74, fa: 0.66, th: 0.9, sh: 0.82, lr: 0.17, ar: 0.15 };
    this.P = P; this.R = P.R;
    const one = c.onesie; const skin = fm(c.skin), top = fm(one ? one.color : c.top), pants = fm(one ? one.color : c.pants), shoes = fm(one ? one.color : (c.shoes || '#eeeeee'), 0.6), ink = fm('#141414', 0.5);
    const B = this.body = new THREE.Group(); root.add(B);
    const hipY = this.hipY = P.hip; const shY = hipY + P.torso;
    this.chestY = hipY + P.torso * 0.55; this.front = P.td; this.back = P.td;
    // legs: hip pivot -> thigh -> knee pivot -> shin -> foot
    this.legs = {}; this.knees = {};
    for (const s of [-1, 1]) {
      const hp = new THREE.Group(); hp.position.set(s * P.tw * 0.48, hipY, 0); B.add(hp);
      hp.add(put(capm(P.lr * 1.12, P.th - P.lr, pants), 0, -P.th / 2, 0));
      const kn = new THREE.Group(); kn.position.set(0, -P.th, 0); hp.add(kn);
      kn.add(put(capm(P.lr, P.sh - P.lr * 1.6, pants), 0, -P.sh / 2 + 0.02, 0));
      const foot = new THREE.Group(); foot.position.set(0, -P.sh - 0.02, 0); kn.add(foot);
      const sl = P.lr * 3.0; foot.add(put(new THREE.Mesh(new THREE.BoxGeometry(P.lr * 2.0, P.lr * 1.1, sl, 1, 1, 1), shoes), 0, -P.lr * 0.2, sl * 0.28));
      foot.add(put(ico(P.lr * 1.0, shoes, 1), 0, -P.lr * 0.2, sl * 0.72, 0, 0, 0, 1, 0.55, 0.8));
      if (!one) foot.add(put(new THREE.Mesh(new THREE.BoxGeometry(P.lr * 2.05, P.lr * 0.25, sl * 1.02), fm('#f8f8f8', 0.7)), 0, -P.lr * 0.72, sl * 0.3));
      this.legs[s < 0 ? 'l' : 'r'] = hp; this.knees[s < 0 ? 'l' : 'r'] = kn;
    }
    // pelvis + torso (tapered, flat-sided)
    B.add(put(cyl(P.tw * 0.92, P.tw * 0.9, P.lr * 2.2, pants, 10), 0, hipY + 0.02, 0, 0, Math.PI / 10, 0, 1, 1, P.td / P.tw));
    const tor = cyl(P.sw * 0.86, P.tw * 0.88, P.torso, top, 10); put(tor, 0, hipY + P.torso / 2 + 0.08, 0, 0, Math.PI / 10, 0, 1, 1, P.td / P.tw * 1.05); B.add(tor);
    for (const s of [-1, 1]) B.add(put(ico(P.ar * 1.7, top, 1), s * (P.sw * 0.82), shY - 0.02, 0, 0, 0, 0, 1, 0.85, 1));
    if (c.stripes && !one) for (let i = 0; i < 3; i++) { const y = hipY + P.torso * (0.28 + i * 0.24); const k = (y - hipY - 0.08) / P.torso; const r = P.tw * 0.88 + (P.sw * 0.86 - P.tw * 0.88) * k; B.add(put(cyl(r * 1.02, r * 1.02, P.torso * 0.075, fm(c.stripes), 10), 0, y, 0, 0, Math.PI / 10, 0, 1, 1, P.td / P.tw * 1.07)); }
    if (one && one.belly) B.add(put(ico(P.tw * 0.62, fm(one.belly, 0.9), 2), 0, hipY + P.torso * 0.45, P.td * 0.62, 0, 0, 0, 0.9, 1.15, 0.45));
    // arms: shoulder pivot -> upper (sleeve) -> elbow -> forearm -> hand w/ fingers
    this.arms = {}; this.elbows = {};
    for (const s of [-1, 1]) {
      const sp = new THREE.Group(); sp.position.set(s * (P.sw * 0.9), shY - 0.04, 0); B.add(sp);
      const sleeve = c.sleeves === 'short' && !one;
      if (sleeve) { sp.add(put(cyl(P.ar * 1.55, P.ar * 1.35, P.ua * 0.55, top, 10), 0, -P.ua * 0.24, 0)); sp.add(put(capm(P.ar * 1.05, P.ua * 0.8, skin), 0, -P.ua / 2, 0)); }
      else sp.add(put(capm(P.ar * 1.15, P.ua - P.ar, top), 0, -P.ua / 2, 0));
      const el = new THREE.Group(); el.position.set(0, -P.ua, 0); sp.add(el);
      el.add(put(capm(P.ar * (sleeve ? 0.95 : 1.05), P.fa - P.ar, sleeve ? skin : top), 0, -P.fa / 2, 0));
      const hand = new THREE.Group(); hand.position.set(0, -P.fa - P.ar * 0.3, 0); el.add(hand);
      const hw = P.ar * 1.75; hand.add(put(new THREE.Mesh(new THREE.BoxGeometry(hw * 0.55, hw * 0.95, hw * 1.0), skin), 0, -hw * 0.4, 0));
      for (let i = 0; i < 4; i++) { const f = capm(hw * 0.11, hw * (i === 0 || i === 3 ? 0.42 : 0.52), skin); put(f, 0, -hw * 1.05, -hw * 0.36 + i * hw * 0.24, -0.15 + (i - 1.5) * 0.06, 0, s * 0.18); hand.add(f); }
      hand.add(put(capm(hw * 0.12, hw * 0.4, skin), -s * hw * 0.05, -hw * 0.55, hw * 0.55, 0.7, 0, 0));
      if (one) el.add(put(cyl(P.ar * 1.35, P.ar * 1.35, P.ar * 0.8, top, 10), 0, -P.fa + 0.02, 0));
      this.arms[s < 0 ? 'l' : 'r'] = sp; this.elbows[s < 0 ? 'l' : 'r'] = el; sp.userData.hand = hand;
    }
    // neck + head
    B.add(put(cyl(P.R * 0.32, P.R * 0.36, P.neck + 0.2, skin, 8), 0, shY + P.neck / 2, 0));
    const R = P.R; const H = this.head = new THREE.Group(); H.position.set(0, shY + P.neck + R * 0.92, 0); B.add(H);
    H.add(put(ico(R, skin, 3), 0, 0, 0, 0, 0, 0, 1, 1.04, 0.98));
    for (const s of [-1, 1]) H.add(put(ico(R * 0.17, skin, 1), s * R * 0.98, -R * 0.05, 0, 0, 0, 0, 0.5, 1, 0.8));
    this.headY = shY + P.neck + R * 0.92;
    // face, built for a unit head then scaled
    const F = this.face = new THREE.Group(); F.scale.setScalar(R); H.add(F); this.fz = 0.97;
    const fz = this.fz;
    this.eyes = []; for (const s of [-1, 1]) { const e = ico(0.095, ink, 1); put(e, s * 0.32, 0.04, fz * 0.97, 0, 0, 0, 0.85, 1.25, 0.5); F.add(e); this.eyes.push(e); if (c.lashes) F.add(put(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.025), ink), s * 0.41, 0.13, fz * 0.94, 0, 0, s * -0.5)); }
    this.lids = []; for (const s of [-1, 1]) { const l = put(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.026, 6, 12, Math.PI), ink), s * 0.32, 0.02, fz * 0.99, 0, 0, Math.PI); l.visible = false; F.add(l); this.lids.push(l); }
    this.shine = []; for (const s of [-1, 1]) { const h = put(ico(0.03, fm('#ffffff', 0.3), 1), s * 0.32 + 0.03, 0.1, fz * 1.0); h.visible = false; F.add(h); this.shine.push(h); }
    this.brows = []; for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.05), fm(c.browColor || c.hairColor || '#2a1a10', 0.6)); const g = new THREE.Group(); g.add(b); put(g, s * 0.33, 0.33, fz * 0.94); F.add(g); this.brows.push(g); }
    this.nose = put(ico(0.06, fm(c.skin), 1), 0, -0.12, fz * 1.0); F.add(this.nose);
    if (c.blush) for (const s of [-1, 1]) F.add(put(new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), fm('#ff9aa8', 1)), s * 0.5, -0.18, fz * 0.88 + 0.01, 0, s * 0.5, 0, 1, 0.6, 1));
    if (c.freckles) for (const s of [-1, 1]) for (const [dx, dy] of [[0, 0], [0.08, -0.05], [-0.06, -0.06]]) F.add(put(ico(0.018, fm('#a0603a'), 0), s * (0.43 + dx), -0.13 + dy, fz * 0.92, 0, 0, 0, 1, 1, 0.4));
    if (c.bags) for (const s of [-1, 1]) F.add(put(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12, Math.PI), fm('#b08aa0', 0.9)), s * 0.32, -0.08, fz * 0.97, 0, 0, Math.PI));
    this.mouthG = new THREE.Group(); put(this.mouthG, 0, -0.36, fz * 0.95); F.add(this.mouthG);
    const hair = fm(c.hairColor || '#3a2414', 0.75);
    if (one) { const om = top;
      H.add(put(new THREE.Mesh(new THREE.SphereGeometry(R * 1.16, 14, 10, 0, Math.PI * 2, 0, 2.2), om), 0, 0.02, -0.05, -0.78, 0, 0));
      H.add(put(new THREE.Mesh(new THREE.TorusGeometry(R * 0.86, R * 0.1, 6, 18), om), 0, 0, R * 0.64, 0.22, 0, 0, 0.98, 1.05, 1));
      if (one.kind === 'bear') for (const s of [-1, 1]) { H.add(put(ico(R * 0.3, om, 1), s * R * 0.75, R * 0.85, -0.05, 0, 0, 0, 1, 1, 0.6)); H.add(put(ico(R * 0.17, fm(one.belly || '#f0d0a8'), 1), s * R * 0.75, R * 0.85, R * 0.08, 0, 0, 0, 1, 1, 0.35)); }
    } else if (c.hair === 'curlyboy') {
      for (let i = 0; i < 34; i++) { const t = Math.acos(1 - (i / 34) * 1.05); const p = i * 2.4; const x = Math.sin(t) * Math.cos(p), y = Math.cos(t), z = Math.sin(t) * Math.sin(p); if (z > 0.5 && y < 0.8) continue; H.add(put(ico(R * 0.3, hair, 1), x * R * 1.0, y * R * 1.02 + 0.02, z * R - 0.04)); }
      H.add(put(new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 14, 10, 0, Math.PI * 2, 0, 1.3), hair), 0, 0, 0, -0.35, 0, 0));
    }
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.expr('neutral'); this.pose();
  }
  place(x, y, z, ry = 0) { this.root.position.set(x, y, z); this.root.rotation.y = ry; return this; }
  pose(p = {}) {
    const A = this.arms, L = this.legs, z = [0, 0, 0];
    const la = p.lArm || [0.05, 0, -0.08], ra = p.rArm || [0.05, 0, 0.08];
    A.l.rotation.set(la[0], la[1], la[2]); A.r.rotation.set(ra[0], ra[1], ra[2]);
    const eb = (a) => (a[0] < -0.6 && a[0] > -2.3 ? -0.55 : a[0] <= -2.3 ? -0.15 : -0.12);
    this.elbows.l.rotation.set(p.lElbow ?? eb(la), 0, 0); this.elbows.r.rotation.set(p.rElbow ?? eb(ra), 0, 0);
    const ll = p.lLeg || z, rl = p.rLeg || z; L.l.rotation.set(ll[0], ll[1], ll[2]); L.r.rotation.set(rl[0], rl[1], rl[2]);
    const kb = (a) => (a[0] < -0.9 ? Math.min(1.75, -a[0]) : a[0] > 0 ? a[0] * 0.9 : 0.04);
    this.knees.l.rotation.set(p.lKnee ?? kb(ll), 0, 0); this.knees.r.rotation.set(p.rKnee ?? kb(rl), 0, 0);
    const h = p.head || z; this.head.rotation.set(h[0], h[1], h[2]);
    const b = p.body || z; this.body.rotation.set(b[0], b[1], b[2]); this.body.position.y = p.bob || 0;
    return this;
  }
  walk(ph, amt = 1, extra = {}) {
    const s = Math.sin(ph) * 0.45 * amt;
    return this.pose({ lLeg: [s, 0, 0], rLeg: [-s, 0, 0], lArm: [-s * 0.7, 0, -0.08], rArm: [s * 0.7, 0, 0.08], bob: Math.abs(Math.cos(ph)) * 0.05 * amt, ...extra });
  }
}
Person.prototype.mouth = Toon.prototype.mouth;
Person.prototype.expr = function (kind, talking) { Toon.prototype.expr.call(this, kind, talking); return this; };
