// Soft round "toon" character: big sphere head, dot eyes, capsule body.
import * as THREE from 'three';
const M = new Map();
export const mat = (c, r = 0.85) => { const k = c + r; if (!M.has(k)) M.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 })); return M.get(k); };
const FM = new Map(); export function flatOf(m) { if (!FM.has(m.uuid)) { const f = m.clone(); f.flatShading = true; f.needsUpdate = true; FM.set(m.uuid, f); } return FM.get(m.uuid); }
export const sph = (r, m, ws = 32, hs = 24) => new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m);
export const cap = (r, h, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 8, 20), m);
export const put = (o, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); return o; };

export class Toon {
  // cfg: skin, top, top2 (sleeve/trim), pants, shoes, hair, hairColor, hood, strings, kid(0..1 smaller body), lashes, blush, freckles, glasses, beard, tie, dress, cap, capColor, bow
  constructor(cfg) {
    this.cfg = cfg; const c = cfg; const root = this.root = new THREE.Group();
    const skin = mat(c.skin), top = mat(c.top), pants = mat(c.pants), shoes = mat(c.shoes || '#f2f2f2', 0.6), hair = mat(c.hairColor || '#3a2414', 0.75), ink = mat('#1b1b1b', 0.5);
    const B = this.body = new THREE.Group(); root.add(B);
    const HU = c.human; const legH = HU ? (c.kid ? 1.15 : 2.3) : c.teen ? 1.25 : c.kid ? 0.45 : 0.75, torsoH = HU ? (c.kid ? 0.95 : 1.55) : c.teen ? 1.2 : c.kid ? 0.7 : 0.95, torsoR = HU ? (c.kid ? 0.55 : 0.7) : c.teen ? 0.68 : c.kid ? 0.55 : 0.62;
    const legR = HU ? (c.kid ? 0.24 : 0.3) : 0.24, armL = HU ? (c.kid ? 0.95 : 1.5) : c.kid ? 0.55 : 0.75, armR = HU ? (c.kid ? 0.17 : 0.2) : 0.19;
    // legs
    const hipY = 0.3 + legH; this.hipY = hipY; this.legs = {};
    for (const s of [-1, 1]) {
      const lp = new THREE.Group(); lp.position.set(s * 0.27, hipY, 0); B.add(lp); this.legs[s < 0 ? 'l' : 'r'] = lp;
      const leg = cap(legR, legH, c.dress ? skin : pants); put(leg, 0, 0.25 + legH / 2 + 0.05 - hipY, 0); lp.add(leg);
      const sh = sph(HU ? 0.36 : 0.3, shoes); put(sh, 0, 0.2 - hipY, HU ? 0.16 : 0.1, 0, 0, 0, 1, 0.62, HU ? 1.55 : 1.35); lp.add(sh);
    }
    // torso
    this.torsoG = B; const torso = cap(torsoR, torsoH, top); put(torso, 0, hipY + torsoH / 2 + 0.1, 0, 0, 0, 0, 1, 1, 0.82); B.add(torso);
    if (!c.dress) { const p = cap(torsoR * 0.98, 0.1, pants); put(p, 0, hipY + 0.12, 0, 0, 0, 0, 1, 1, 0.82); B.add(p); }
    else { const sk = new THREE.Mesh(new THREE.ConeGeometry(torsoR * 1.45, torsoH * 0.9, 28, 1, true), top); sk.material.side = THREE.DoubleSide; put(sk, 0, hipY + 0.15, 0, 0, 0, 0, 1, 1, 0.85); B.add(sk); }
    if (c.stripes) for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.TorusGeometry(torsoR * 1.005, 0.07, 8, 32), mat(c.stripes)); put(st, 0, hipY + (HU ? 0.55 + i * 0.42 : 0.45 + i * 0.28), 0, Math.PI / 2, 0, 0, 1, 0.82, 1); B.add(st); }
    if (c.strings) for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45), mat('#f5f5f5')); put(st, s * 0.13, hipY + torsoH * 0.75, torsoR * 0.82, 0.12, 0, 0); B.add(st); }
    if (c.tie) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.05), mat(c.tie)); put(t, 0, hipY + torsoH * 0.7, torsoR * 0.84); B.add(t); }
    if (c.logo) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), mat(c.logo)); put(l, 0, hipY + torsoH * 0.65, torsoR * 0.83 + 0.005); B.add(l); }
    const shY = hipY + torsoH + 0.05;
    // arms (pivot at shoulder)
    this.arms = {};
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(s * (torsoR + (HU ? 0.02 : 0.12)), shY - (HU ? 0.12 : 0), 0); if (HU) piv.rotation.z = s * 0.06; B.add(piv);
      if (HU && c.sleeves === 'short') { const sl = cap(armR * 1.35, armL * 0.28, mat(c.top)); put(sl, 0, -armL * 0.22, 0); piv.add(sl); const a = cap(armR, armL, skin); put(a, 0, -armL / 2 - 0.12, 0); piv.add(a); }
      else { const a = cap(armR, armL, mat(c.top2 || c.top)); put(a, 0, -armL / 2 - 0.12, 0); piv.add(a); }
      const h = sph(HU ? armR * 1.35 : 0.2, skin); put(h, 0, -armL - (HU ? 0.3 : 0.2), 0, 0, 0, 0, 1, 1.15, 0.8); piv.add(h);
      piv.rotation.z = s * 0.12; this.arms[s < 0 ? 'l' : 'r'] = piv;
    }
    // head
    const R = this.R = HU ? (c.kid ? 0.78 : 0.82) : c.teen ? 0.92 : c.kid ? 1.0 : 1.05; const H = this.head = new THREE.Group(); H.position.set(0, shY + (HU ? R + 0.22 : R * 0.88), 0); B.add(H); if (HU) B.add(put(cap(0.22, 0.25, skin), 0, shY + 0.1, 0));
    H.add(put(sph(R, skin, 48, 36), 0, 0, 0, 0, 0, 0, 1, 0.97, 0.95));
    for (const s of [-1, 1]) H.add(put(sph(0.17, skin), s * R * 0.98, -0.05, 0, 0, 0, 0, 0.5, 1, 0.8)); // ears
    // face
    const F = this.face = new THREE.Group(); H.add(F); this.fz = R * 0.95;
    this.eyes = []; for (const s of [-1, 1]) { const e = sph(0.095, ink, 16, 12); put(e, s * 0.33, 0.02, this.fz * 0.97, 0, 0, 0, 0.85, 1.25, 0.5); F.add(e); this.eyes.push(e); if (c.lashes) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.025), ink); put(l, s * 0.42, 0.11, this.fz * 0.94, 0, 0, s * 0.6); F.add(l); } }
    this.lids = []; for (const s of [-1, 1]) { const l = put(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 6, 16, Math.PI), ink), s * 0.33, 0.0, this.fz * 0.98, 0, 0, Math.PI); l.visible = false; F.add(l); this.lids.push(l); }
    this.shine = []; for (const s of [-1, 1]) { const h = put(sph(0.035, mat('#ffffff', 0.3), 10, 8), s * 0.33 + 0.03, 0.08, this.fz * 1.0); h.visible = false; F.add(h); this.shine.push(h); }
    this.brows = []; for (const s of [-1, 1]) { const b = cap(0.04, 0.22, mat(c.browColor || c.hairColor || '#2a1a10', 0.6)); b.rotation.z = Math.PI / 2; const g = new THREE.Group(); g.add(b); put(g, s * 0.34, 0.33, this.fz * 0.92); F.add(g); this.brows.push(g); }
    this.nose = put(sph(0.07, mat(c.skin)), 0, -0.13, this.fz * 1.0); F.add(this.nose);
    if (c.blush) for (const s of [-1, 1]) F.add(put(new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), mat('#ff9aa8', 1)), s * 0.55, -0.2, this.fz * 0.87 + 0.01, 0, s * 0.55, 0, 1, 0.6, 1));
    if (c.freckles) for (const s of [-1, 1]) for (const [dx, dy] of [[0, 0], [0.08, -0.05], [-0.06, -0.06]]) F.add(put(sph(0.02, mat('#a0603a')), s * (0.45 + dx), -0.14 + dy, this.fz * 0.9, 0, 0, 0, 1, 1, 0.4));
    this.mouthG = new THREE.Group(); put(this.mouthG, 0, -0.37, this.fz * 0.93); F.add(this.mouthG);
    if (c.glasses) for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 24), mat(c.glasses, 0.4)); put(r, s * 0.33, 0.03, this.fz * 1.0); F.add(r); }
    if (c.glasses) F.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32), mat(c.glasses, 0.4)), 0, 0.06, this.fz * 1.02, 0, 0, Math.PI / 2));
    if (c.beard) { const bd = sph(R * 0.82, mat(c.beard, 0.8)); put(bd, 0, -0.42, 0.18, 0, 0, 0, 1, 0.62, 0.9); H.add(bd); const mo = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 20, Math.PI), mat(c.beard)); put(mo, 0, -0.27, this.fz * 0.95, 0, 0, Math.PI); F.add(mo); this.mouthG.position.y = -0.48; this.mouthG.position.z = this.fz * 0.9 + 0.08; }
    if (!c.onesie && !c.bonnet) this.hair(c.hair, hair, R); else if (c.bonnet) {} 

    // ---- pajama / unique extras ----
    if (c.pj) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.05, 6, 20), mat(c.pj)); put(r, 0, 0.45 + i * legH / 3.6 - hipY, 0, Math.PI / 2); this.legs[s < 0 ? 'l' : 'r'].add(r); }
    if (c.socks) for (const s of [-1, 1]) this.legs[s < 0 ? 'l' : 'r'].add(put(cap(0.25, 0.12, mat(c.socks)), 0, 0.36 - hipY, 0));
    if (c.hoodDown) { const hd = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.17, 10, 24), mat(c.top)); put(hd, 0, shY + 0.02, -0.12, Math.PI / 2 - 0.25, 0, 0, 1.1, 1, 1); B.add(hd); }
    if (c.bags) for (const s of [-1, 1]) F.add(put(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 16, Math.PI), mat('#b08aa0', 0.9)), s * 0.33, -0.11, this.fz * 0.97, 0, 0, Math.PI));
    if (c.headphones) { const hm = mat(c.headphones, 0.4); const band = new THREE.Mesh(new THREE.TorusGeometry(R * 1.12, 0.07, 8, 32, Math.PI), hm); put(band, 0, 0.05, -0.05); H.add(band); for (const s of [-1, 1]) H.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 24), hm), s * R * 1.08, 0.0, 0, 0, 0, Math.PI / 2)); }
    if (c.onesie) { const o = c.onesie, om = mat(o.color, 0.9);
      H.add(put(new THREE.Mesh(new THREE.SphereGeometry(R * 1.14, 48, 32, 0, Math.PI * 2, 0, 2.2), om), 0, 0.02, -0.05, -0.75, 0, 0));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.86, 0.1, 10, 40), om); put(rim, 0, 0.0, R * 0.62, 0.22, 0, 0, 0.98, 1.05, 1); H.add(rim);
      if (o.kind === 'dino') for (let i = 0; i < 6; i++) { const a = -0.7 + i * 0.42; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 4), mat(o.spike || '#ffd23f', 0.8)); put(sp, 0, Math.cos(a) * R * 1.18, -Math.sin(a) * R * 1.18 + 0.05, -a, 0, 0); H.add(sp); }
      if (o.kind === 'dino') for (let i = 0; i < 3; i++) B.add(put(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 4), mat(o.spike || '#ffd23f', 0.8)), 0, shY - 0.15 - i * 0.3, -torsoR * 0.85, -Math.PI / 2 + 0.2));
      if (o.kind === 'dino') { const tl = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.0, 16), om); put(tl, 0, hipY + 0.15, -torsoR - 0.35, -Math.PI / 2 - 0.6); B.add(tl); }
      if (o.kind === 'bunny') for (const s of [-1, 1]) { H.add(put(cap(0.18, 0.8, om), s * 0.4, R * 1.45, -0.1, 0, 0, s * -0.18)); H.add(put(cap(0.09, 0.6, mat('#ffb6c8')), s * 0.4, R * 1.45, 0.06, 0, 0, s * -0.18)); }
      if (o.kind === 'bear') for (const s of [-1, 1]) H.add(put(sph(0.3, om), s * R * 0.75, R * 0.85, -0.05, 0, 0, 0, 1, 1, 0.6));
      if (o.belly) this.torsoG.add(put(sph(torsoR * 0.75, mat(o.belly, 0.9)), 0, hipY + torsoH * 0.5, torsoR * 0.45, 0, 0, 0, 0.9, 1.1, 0.6));
    }
    if (c.bonnet) { H.add(put(sph(R * 1.1, mat(c.bonnet, 0.35)), 0, R * 0.62, -R * 0.45, 0, 0, 0, 1.08, 0.9, 1.0)); const bb = new THREE.Mesh(new THREE.TorusGeometry(R * 0.98, 0.1, 8, 40), mat(c.bonnet, 0.35)); put(bb, 0, R * 0.62, R * 0.05, -1.45, 0, 0, 1.0, 1, 1); H.add(bb); }
    if (c.teddy) { const tb = new THREE.Group(); const tm = mat(c.teddy); tb.add(put(sph(0.35, tm), 0, 0, 0, 0, 0, 0, 1, 1.15, 0.9)); tb.add(put(sph(0.28, tm), 0, 0.45, 0.02)); for (const s of [-1, 1]) { tb.add(put(sph(0.1, tm), s * 0.2, 0.68, 0)); tb.add(put(sph(0.04, ink), s * 0.09, 0.5, 0.25)); } tb.add(put(sph(0.1, mat('#f6d89a')), 0, 0.4, 0.24, 0, 0, 0, 1.2, 0.9, 0.7)); this.arms.l.add(put(tb, 0.05, -0.95, 0.35)); this.arms.l.rotation.set(-0.5, 0, 0.35); }

    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (c.facet && o.material && !o.material.isMeshBasicMaterial) o.material = flatOf(o.material); } });
    this.expr('neutral');
  }
  hair(kind, m, R) {
    const H = this.head; const shell = (r, tl, tilt = 0.35, sx = 1.0) => put(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32, 0, Math.PI * 2, 0, tl), m), 0, 0, 0, -tilt, 0, 0, sx, 1, 1);
    const back = () => put(new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 48, 32, Math.PI * 0.05, Math.PI * 0.9 + 0.0, 0.3, 1.85), m), 0, 0, 0, 0, Math.PI, 0); // back half lower
    switch (kind) {
      case 'short': H.add(shell(R * 1.05, 1.2, 0.45)); H.add(put(sph(R * 0.55, m), 0.25, R * 0.62, 0.45, 0.3, 0, -0.3, 1.2, 0.45, 0.9)); break; // side-swept fringe
      case 'spiky': H.add(shell(R * 1.04, 1.1, 0.4)); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 1.6 - Math.PI * 0.8; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 12), m); put(sp, Math.sin(a) * 0.55, R * 0.92, Math.cos(a) * 0.35 + 0.05, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.6); H.add(sp); } break;
      case 'curlyboy': for (let i = 0; i < 26; i++) { const t = Math.acos(1 - (i / 26) * 1.0); const p = i * 2.4; const x = Math.sin(t) * Math.cos(p), y = Math.cos(t), z = Math.sin(t) * Math.sin(p); if (z > 0.55 && y < 0.85) continue; H.add(put(sph(0.3, m, 16, 12), x * R, y * R * 0.98, z * R - 0.05)); } break;
      case 'cap': { H.add(shell(R * 1.03, 1.05, 0.2)); const cm = mat(this.cfg.capColor || '#e8423f', 0.7); H.add(put(new THREE.Mesh(new THREE.SphereGeometry(R * 1.08, 48, 24, 0, Math.PI * 2, 0, 1.25), cm), 0, 0.02, 0, -0.15, 0, 0)); H.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 32, 1, false, 0, Math.PI), cm), 0, R * 0.45, R * 0.9 + 0.05, 0.15, -Math.PI / 2, 0, 1, 1, 0.9)); break; }
      case 'bun': H.add(shell(R * 1.05, 1.35, 0.25)); H.add(put(sph(0.42, m), 0, R * 1.08, -0.15)); break;
      case 'pony': H.add(shell(R * 1.05, 1.35, 0.25)); H.add(put(cap(0.25, 0.9, m), 0, R * 0.25, -R * 1.05, 0.35, 0, 0)); H.add(put(sph(0.14, mat(this.cfg.bow || '#ff5ab0')), 0, R * 0.8, -R * 0.82)); break;
      case 'pigtails': H.add(shell(R * 1.05, 1.35, 0.25)); for (const s of [-1, 1]) { H.add(put(sph(0.38, m), s * R * 1.05, R * 0.2, -0.2, 0, 0, 0, 1, 1.25, 1)); H.add(put(sph(0.12, mat(this.cfg.bow || '#ff5ab0')), s * R * 0.92, R * 0.55, -0.1)); } break;
      case 'long': H.add(shell(R * 1.06, 1.4, 0.25)); H.add(put(cap(R * 0.98, R * 0.9, m), 0, -R * 0.45, -R * 0.28, 0, 0, 0, 1.05, 1, 0.65)); break;
      case 'afro': for (let i = 0; i < 40; i++) { const t = Math.acos(1 - (i / 40) * 1.25); const p = i * 2.4; const x = Math.sin(t) * Math.cos(p), y = Math.cos(t), z = Math.sin(t) * Math.sin(p); if (z > 0.5 && y < 0.8) continue; H.add(put(sph(0.36, m, 16, 12), x * R * 1.05, y * R * 1.05 + 0.1, z * R * 1.0 - 0.1)); } break;
      case 'buzz': H.add(shell(R * 1.015, 1.15, 0.45)); break;
      case 'bob': H.add(shell(R * 1.07, 1.45, 0.3)); for (const s of [-1, 1]) H.add(put(cap(0.28, 0.6, m), s * R * 0.92, -R * 0.25, -0.1, 0, 0, s * 0.1)); H.add(put(sph(R * 0.6, m), 0, R * 0.55, R * 0.5, 0.35, 0, 0, 1.4, 0.4, 0.8)); break;
    }
  }
  mouth(kind) {
    if (!this.mc) this.mc = {};
    if (!this.mc[kind]) { const g = new THREE.Group(); const ink = mat('#1b1b1b', 0.5); const dark = mat('#3a1010', 0.6);
      const arc = (r, a, flip, rz = 0) => put(new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 8, 24, a), ink), 0, flip ? -r * 0.6 : r * 0.6, 0, 0, 0, (flip ? 0 : Math.PI) + (Math.PI - a) / 2 * (flip ? 1 : -1) + rz);
      if (kind === 'smile') g.add(arc(0.16, Math.PI * 0.7, false));
      else if (kind === 'frown') g.add(arc(0.14, Math.PI * 0.6, true));
      else if (kind === 'smirk') { const sm = new THREE.Group(); sm.add(arc(0.2, Math.PI * 0.5, false)); put(sm, 0.06, 0.02, 0, 0, 0, 0.3); g.add(sm); }
      else if (kind === 'o') g.add(put(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.03, 8, 20), ink), 0, 0, 0));
      else if (kind === 'talk') g.add(put(new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), dark), 0, 0, 0, 0, 0, 0, 1.2, 0.75, 1));
      else if (kind === 'scream') { g.add(put(new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), dark), 0, -0.05, 0, 0, 0, 0, 0.85, 1.3, 1)); g.add(put(new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), mat('#ff7a8a', 0.6)), 0, -0.2, 0.004, 0, 0, 0, 1.2, 0.6, 1)); }
      else if (kind === 'wobble') { for (let i = 0; i < 4; i++) g.add(put(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.025, 6, 12, Math.PI), ink), -0.14 + i * 0.09, 0, 0, 0, 0, i % 2 ? Math.PI : 0)); }
      else if (kind === 'pout') g.add(arc(0.08, Math.PI * 0.7, true));
      else g.add(put(cap(0.025, 0.16, ink), 0, 0, 0, 0, 0, Math.PI / 2));
      g.visible = false; this.mouthG.add(g); this.mc[kind] = g; }
    for (const k in this.mc) this.mc[k].visible = k === kind;
  }
  expr(kind, talking = false) {
    const [bl, br] = this.brows; bl.rotation.z = br.rotation.z = 0; bl.position.y = br.position.y = 0.33; this.eyes.forEach((e) => { e.visible = true; e.scale.set(0.85, 1.25, 0.5); });
    this.lids.forEach((l) => (l.visible = false)); this.shine.forEach((h) => (h.visible = false));
    const E = { neutral: ['line'], happy: ['smile', 0.12, 0.05], smug: ['smirk', -0.2, 0.25], deadpan: ['line', 0, -0.06, true], angry: ['frown', 0.35, -0.06], shocked: ['o', -0.1, 0.12], sad: ['frown', -0.35, 0.03], grin: ['grin', 0.1, 0.06],
      annoyed: ['line', 0.2, -0.07, true], tired: ['line', 0, -0.1, true], scared: ['wobble', -0.35, 0.1], scream: ['scream', -0.35, 0.14], sleep: ['line', 0, -0.04], snore: ['o', 0, -0.04], puppy: ['pout', -0.4, 0.06], worried: ['wobble', -0.3, 0.05], whisper: ['o', -0.25, 0.05] }[kind] || ['line'];
    this.mouth(talking ? 'talk' : E[0]);
    if (E[1] !== undefined) { bl.rotation.z = -E[1]; br.rotation.z = E[1]; bl.position.y = br.position.y = 0.33 + E[2]; }
    if (kind === 'smug') { bl.rotation.z = 0.15; bl.position.y = 0.42; br.rotation.z = 0.1; br.position.y = 0.3; this.eyes.forEach((e) => e.scale.set(0.85, 0.8, 0.5)); }
    if (kind === 'annoyed') { bl.rotation.z = -0.05; bl.position.y = 0.3; br.rotation.z = 0.25; br.position.y = 0.36; }
    if (E[3]) this.eyes.forEach((e) => e.scale.set(0.85, kind === 'tired' ? 0.55 : 0.7, 0.5));
    if (kind === 'shocked' || kind === 'scared') this.eyes.forEach((e) => e.scale.set(0.95, 1.5, 0.5));
    if (kind === 'scream') this.eyes.forEach((e) => e.scale.set(1.0, 1.7, 0.5));
    if (kind === 'puppy') { this.eyes.forEach((e) => e.scale.set(1.25, 1.6, 0.5)); this.shine.forEach((h) => (h.visible = true)); }
    if (kind === 'sleep' || kind === 'snore' || kind === 'blink') { this.eyes.forEach((e) => (e.visible = false)); this.lids.forEach((l) => (l.visible = true)); }
    return this;
  }
  place(x, y, z, ry = 0) { this.root.position.set(x, y, z); this.root.rotation.y = ry; return this; }
  // p: { lArm:[x,y,z], rArm, lLeg, rLeg, head:[x,y,z], body:[x,y,z], bob }
  pose(p = {}) {
    const A = this.arms, L = this.legs; const z = [0, 0, 0];
    const la = p.lArm || [0, 0, -0.12], ra = p.rArm || [0, 0, 0.12];
    A.l.rotation.set(la[0], la[1], la[2]); A.r.rotation.set(ra[0], ra[1], ra[2]);
    const ll = p.lLeg || z, rl = p.rLeg || z; L.l.rotation.set(ll[0], ll[1], ll[2]); L.r.rotation.set(rl[0], rl[1], rl[2]);
    const h = p.head || z; this.head.rotation.set(h[0], h[1], h[2]);
    const b = p.body || z; this.body.rotation.set(b[0], b[1], b[2]); this.body.position.y = p.bob || 0;
    return this;
  }
  walk(ph, amt = 1, extra = {}) {
    const s = Math.sin(ph) * 0.55 * amt;
    return this.pose({ lLeg: [s, 0, 0], rLeg: [-s, 0, 0], lArm: [-s * 0.8, 0, -0.12], rArm: [s * 0.8, 0, 0.12], bob: Math.abs(Math.cos(ph)) * 0.08 * amt, ...extra });
  }
}

export function toonDog(c) {
  const g = new THREE.Group(); const fur = mat(c.fur), belly = mat(c.belly || c.fur), ear = mat(c.ear || c.fur), ink = mat('#1b1b1b', 0.4);
  g.add(put(sph(1.0, fur), 0, 1.25, 0, 0, 0, 0, 0.85, 0.8, 1.25));
  g.add(put(sph(0.7, belly), 0, 1.05, 0.25, 0, 0, 0, 0.9, 0.7, 1.1));
  if (c.spot) g.add(put(sph(0.5, mat(c.spot)), 0.35, 1.7, -0.3, 0, 0, 0, 1, 0.5, 1));
  for (const [x, z] of [[-0.42, 0.65], [0.42, 0.65], [-0.42, -0.65], [0.42, -0.65]]) { g.add(put(cap(0.2, 0.45, fur), x, 0.42, z)); g.add(put(sph(0.22, belly), x, 0.12, z + 0.06, 0, 0, 0, 1, 0.6, 1.2)); }
  const h = new THREE.Group(); h.position.set(0, 2.2, 1.05); g.add(h);
  h.add(sph(0.82, fur, 40, 30));
  h.add(put(sph(0.42, belly), 0, -0.25, 0.6, 0, 0, 0, 1.15, 0.85, 0.9)); h.add(put(sph(0.13, ink), 0, -0.06, 0.98, 0, 0, 0, 1.3, 0.9, 0.8));
  for (const s of [-1, 1]) { h.add(put(sph(0.09, ink, 16, 12), s * 0.3, 0.15, 0.74, 0, 0, 0, 0.9, 1.2, 0.5)); const e = c.floppy ? put(sph(0.35, ear), s * 0.72, 0.05, -0.05, 0, 0, s * 0.3, 0.55, 1.2, 0.8) : put(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 16), ear), s * 0.45, 0.82, -0.05, 0, 0, s * -0.3); h.add(e); }
  h.add(put(sph(0.12, mat('#ff7a8a')), 0, -0.46, 0.78, 0, 0, 0, 1, 0.5, 1));
  if (c.collar) g.add(put(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 10, 28), mat(c.collar)), 0, 1.82, 0.85, Math.PI / 2 - 0.5, 0, 0));
  g.add(put(cap(0.13, 0.6, fur), 0, 1.7, -1.25, -0.7, 0, 0));
  g.scale.setScalar(c.s || 1); g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
