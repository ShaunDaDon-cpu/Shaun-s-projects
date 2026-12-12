// Four alternative character styles: bean, bigeye, noodle, mochi.
import * as THREE from 'three';
import { mat, sph, cap, put } from './toon.js';
const ink = () => mat('#161616', 0.4), white = () => mat('#ffffff', 0.35);
function bigEye(g, x, y, z, r, opts = {}) { // white eye with pupil and shine
  g.add(put(sph(r, white()), x, y, z, 0, 0, 0, 1, opts.tall || 1.1, 0.55));
  g.add(put(sph(r * 0.55, mat(opts.iris || '#161616', 0.4)), x + (opts.look || 0) * r * 0.2, y - r * 0.08, z + r * 0.38, 0, 0, 0, 1, (opts.tall || 1.1) * 1.05, 0.5));
  g.add(put(sph(r * 0.17, white()), x + r * 0.15, y + r * 0.2, z + r * 0.62, 0, 0, 0, 1, 1, 0.5));
}
function smile(g, x, y, z, r, open) {
  if (open) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24, Math.PI, Math.PI), mat('#4a1520', 0.6)); put(m, x, y, z); g.add(m); g.add(put(new THREE.Mesh(new THREE.CircleGeometry(r * 0.5, 16, Math.PI, Math.PI), mat('#ff7a8a', 0.6)), x, y - r * 0.5, z + 0.003)); return; }
  g.add(put(new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 24, Math.PI * 0.7), ink()), x, y + r * 0.6, z, 0, 0, Math.PI + Math.PI * 0.15));
}
const blush = (g, x, y, z, ry) => g.add(put(new THREE.Mesh(new THREE.CircleGeometry(0.14, 20), mat('#ff9aa8', 1)), x, y, z, 0, ry, 0, 1, 0.6, 1));
const shell = (r, tl, m, tilt = 0.3) => put(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32, 0, Math.PI * 2, 0, tl), m), 0, 0, 0, -tilt, 0, 0);
function hairExtras(H, kind, R, m, bow) {
  if (kind === 'pony') { H.add(put(cap(R * 0.24, R * 0.8, m), 0, R * 0.2, -R * 1.02, 0.4, 0, 0)); H.add(put(sph(R * 0.13, mat(bow)), 0, R * 0.72, -R * 0.82)); }
  if (kind === 'pigtails') for (const s of [-1, 1]) { H.add(put(sph(R * 0.36, m), s * R * 1.02, R * 0.15, -R * 0.15, 0, 0, 0, 1, 1.25, 1)); H.add(put(sph(R * 0.12, mat(bow)), s * R * 0.9, R * 0.5, -R * 0.05)); }
  if (kind === 'spiky') for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.6; H.add(put(new THREE.Mesh(new THREE.ConeGeometry(R * 0.22, R * 0.5, 10), m), Math.sin(a) * R * 0.5, R * 0.95, Math.cos(a) * R * 0.15 + R * 0.1, 0.5, 0, -Math.sin(a) * 0.7)); }
}
const finish = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

// 1. JELLY BEAN: one capsule body, big googly eyes, tiny limbs
export function bean(c) {
  const g = new THREE.Group(); const top = mat(c.top), pants = mat(c.pants), skin = mat(c.skin), hair = mat(c.hair, 0.7);
  g.add(put(cap(1.0, 1.5, skin), 0, 2.1, 0, 0, 0, 0, 1, 1, 0.9));
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 1.1, 40), top); put(body, 0, 1.55, 0, 0, 0, 0, 1, 1, 0.9); g.add(body);
  g.add(put(new THREE.Mesh(new THREE.SphereGeometry(1.02, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), c.dress ? top : pants), 0, 1.0, 0, 0, 0, 0, 1, 1, 0.9));
  for (const s of [-1, 1]) { g.add(put(sph(0.3, mat(c.shoes)), s * 0.42, 0.2, 0.15, 0, 0, 0, 1, 0.6, 1.4)); g.add(put(cap(0.16, 0.35, skin), s * 1.08, 1.6, 0.1, 0, 0, s * 0.5)); }
  const H = new THREE.Group(); H.position.set(0, 2.85, 0); g.add(H);
  H.add(shell(1.05, 1.15, hair, 0.3)); hairExtras(H, c.style, 1.0, hair, c.bow);
  for (const s of [-1, 1]) bigEye(H, s * 0.33, -0.05, 0.8, 0.27, { look: c.look });
  smile(H, 0, -0.5, 0.92, 0.16, c.open); blush(H, -0.6, -0.3, 0.72, -0.6); blush(H, 0.6, -0.3, 0.72, 0.6);
  if (c.strings) for (const s of [-1, 1]) g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5), white()), s * 0.18, 1.75, 0.95));
  g.scale.setScalar(c.s || 1); return finish(g);
}
// 2. BIG-EYE CHIBI: huge shiny anime eyes, tiny body
export function bigeye(c) {
  const g = new THREE.Group(); const top = mat(c.top), pants = mat(c.pants), skin = mat(c.skin), hair = mat(c.hair, 0.7);
  for (const s of [-1, 1]) { g.add(put(cap(0.17, 0.35, c.dress ? skin : pants), s * 0.24, 0.5, 0)); g.add(put(sph(0.22, mat(c.shoes)), s * 0.24, 0.15, 0.08, 0, 0, 0, 1, 0.7, 1.3)); }
  if (c.dress) g.add(put(new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.1, 28), top), 0, 1.15, 0));
  else g.add(put(cap(0.5, 0.55, top), 0, 1.15, 0, 0, 0, 0, 1, 1, 0.85));
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.5, 1.45, 0); a.rotation.z = s * 0.35; a.add(put(cap(0.14, 0.45, top), 0, -0.3, 0)); a.add(put(sph(0.15, skin), 0, -0.62, 0)); g.add(a); }
  const R = 1.2; const H = new THREE.Group(); H.position.set(0, 2.75, 0); g.add(H);
  H.add(put(sph(R, skin, 48, 36), 0, 0, 0, 0, 0, 0, 1.05, 0.95, 0.95));
  H.add(shell(R * 1.06, 1.25, hair, 0.35));
  for (let i = -2; i <= 2; i++) H.add(put(sph(R * 0.33, hair, 20, 14), i * R * 0.27, R * 0.62, R * 0.62 - Math.abs(i) * 0.08, 0.6, 0, i * 0.12, 1, 1.3, 0.6)); // bangs
  hairExtras(H, c.style, R, hair, c.bow);
  for (const s of [-1, 1]) { const ey = new THREE.Group(); put(ey, s * 0.42, -0.12, R * 0.86); ey.add(put(sph(0.22, mat(c.iris || '#3a2a20', 0.3)), 0, 0, 0, 0, 0, 0, 0.9, 1.45, 0.35)); ey.add(put(sph(0.08, white()), 0.06, 0.13, 0.07, 0, 0, 0, 1, 1.2, 0.5)); ey.add(put(sph(0.04, white()), -0.06, -0.12, 0.07, 0, 0, 0, 1, 1, 0.5)); ey.rotation.y = s * 0.28; H.add(ey);
    H.add(put(new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.03, 6, 20, Math.PI * 0.8), ink()), s * 0.42, 0.06, R * 0.87, 0, s * 0.28, Math.PI * 0.1)); }
  smile(H, 0, -0.58, R * 0.9, 0.1, c.open); blush(H, -0.68, -0.42, R * 0.72, -0.7); blush(H, 0.68, -0.42, R * 0.72, 0.7);
  g.scale.setScalar(c.s || 1); return finish(g);
}
// 3. NOODLE: tall thin limbs, small oval head, long neck
export function noodle(c) {
  const g = new THREE.Group(); const top = mat(c.top), pants = mat(c.pants), skin = mat(c.skin), hair = mat(c.hair, 0.7);
  const legH = 2.2;
  for (const s of [-1, 1]) { g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, legH, 12), c.dress ? skin : pants), s * 0.25, 0.25 + legH / 2, 0)); g.add(put(sph(0.3, mat(c.shoes)), s * 0.28, 0.17, 0.15, 0, 0, 0, 1, 0.55, 1.6)); }
  if (c.dress) g.add(put(new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.4, 28), top), 0, legH + 0.55, 0));
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.36, 1.5, 24), top); put(torso, 0, legH + 1.0, 0, 0, 0, 0, 1, 1, 0.7); g.add(torso);
  g.add(put(sph(0.5, top), 0, legH + 1.72, 0, 0, 0, 0, 1, 0.4, 0.7));
  if (!c.dress) g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.3, 24), pants), 0, legH + 0.35, 0, 0, 0, 0, 1, 1, 0.7));
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.5, legH + 1.7, 0); a.rotation.z = s * 0.2; a.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.7, 10), top), 0, -0.85, 0)); a.add(put(sph(0.14, skin), 0, -1.75, 0)); g.add(a); }
  g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 10), skin), 0, legH + 1.95, 0));
  const H = new THREE.Group(); H.position.set(0, legH + 2.75, 0); g.add(H); const R = 0.62;
  H.add(put(sph(R, skin, 40, 30), 0, 0, 0, 0, 0, 0, 0.9, 1.25, 0.9));
  H.add(put(new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 40, 24, 0, Math.PI * 2, 0, 1.55), hair), 0, 0.03, 0, -0.55, 0, 0, 0.92, 1.25, 0.92));
  hairExtras(H, c.style, R * 1.1, hair, c.bow);
  for (const s of [-1, 1]) H.add(put(sph(0.065, ink(), 12, 10), s * 0.2, 0.05, R * 0.82, 0, 0, 0, 1, 1.5, 0.5));
  H.add(put(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.25, 10), skin), 0, -0.12, R * 0.88, Math.PI / 2, 0, 0));
  smile(H, 0, -0.4, R * 0.8, 0.09, c.open);
  g.scale.setScalar(c.s || 1); return finish(g);
}
// 4. MOCHI: soft blob, no neck, little feet, face in the middle
export function mochi(c) {
  const g = new THREE.Group(); const top = mat(c.top), skin = mat(c.skin), hair = mat(c.hair, 0.7);
  for (const s of [-1, 1]) g.add(put(sph(0.32, mat(c.shoes)), s * 0.55, 0.2, 0.2, 0, 0, 0, 1, 0.6, 1.2));
  g.add(put(sph(1.2, top, 48, 36), 0, 0.95, -0.1, 0, 0, 0, 1.12, 0.7, 0.95));
  g.add(put(sph(1.25, skin, 48, 36), 0, 2.15, 0.05, 0, 0, 0, 1.1, 0.85, 0.98));
  for (const s of [-1, 1]) g.add(put(sph(0.28, skin), s * 1.3, 1.05, 0.15, 0, 0, s * 0.4, 0.8, 1.1, 0.8));
  const H = new THREE.Group(); H.position.set(0, 2.15, 0.05); g.add(H);
  H.add(put(new THREE.Mesh(new THREE.SphereGeometry(1.29, 48, 28, 0, Math.PI * 2, 0, 0.95), hair), 0, 0, 0, -0.3, 0, 0, 1.1, 0.85, 0.98));
  hairExtras(H, c.style, 1.2, hair, c.bow);
  for (const s of [-1, 1]) H.add(put(sph(0.12, ink(), 16, 12), s * 0.42, -0.1, 1.17, 0, 0, 0, 1, 1.25, 0.5));
  for (const s of [-1, 1]) H.add(put(sph(0.04, white()), s * 0.42 + 0.04, -0.04, 1.23, 0, 0, 0, 1, 1, 0.5));
  smile(H, 0, -0.42, 1.17, 0.12, c.open); blush(H, -0.82, -0.32, 0.92, -0.75); blush(H, 0.82, -0.32, 0.92, 0.75);
  if (c.strings) for (const s of [-1, 1]) g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45), white()), s * 0.2, 1.05, 1.15));
  g.scale.setScalar(c.s || 1); return finish(g);
}
