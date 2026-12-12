// Sets for "Bedtime Monster": brother's room (+hallway) and sister's room. Night lighting.
import * as THREE from 'three';
import { mat, sph, cap, put } from './toon.js';
import { canvasTex, redraw } from './core.js';
export const OFF = { bro: [0, 0, 0], sis: [300, 0, 0] };
export const box = (w, h, d, m, r = 0.12) => { const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1); const o = new THREE.Mesh(g, typeof m === 'string' ? mat(m) : m); o.castShadow = true; o.receiveShadow = true; return o; };
const cyl = (r, h, m, n = 24) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n), typeof m === 'string' ? mat(m) : m); o.castShadow = true; o.receiveShadow = true; return o; };
const shade = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

export function drawClock(g, w, h, txt) { g.fillStyle = '#0a0a0e'; g.fillRect(0, 0, w, h); g.font = `bold ${h * 0.62}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ff3b3b'; g.shadowColor = '#ff3b3b'; g.shadowBlur = 18; g.fillText(txt, w / 2, h / 2 + 4); g.font = `bold ${h * 0.16}px monospace`; g.fillText('AM', w * 0.9, h * 0.22); }
function wallTex(base, pat) { return canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); if (pat === 'stars') { g.fillStyle = 'rgba(255,240,180,0.55)'; for (let i = 0; i < 26; i++) { const x = (i * 197) % w, y = (i * 311) % h; star(g, x, y, 14 + (i % 3) * 6); } } if (pat === 'stripe') { g.fillStyle = 'rgba(255,255,255,0.07)'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 30, h); } }); }
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
function poster(draw, w = 2, h = 2.8) { const t = canvasTex(256, 360, draw); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); return m; }
function room(st, W, D, Hh, wallM, floorC) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(floorC, 0.9)); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; st.add(fl);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), wallM); put(back, 0, Hh / 2, -D / 2); back.receiveShadow = true; st.add(back);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(D, Hh), wallM); put(sw, s * W / 2, Hh / 2, 0, 0, -s * Math.PI / 2, 0); sw.receiveShadow = true; st.add(sw); }
  const front = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), wallM); put(front, 0, Hh / 2, D / 2, 0, Math.PI, 0); front.receiveShadow = true; st.add(front);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat('#2a2a3a')); put(ceil, 0, Hh, 0, Math.PI / 2, 0, 0); st.add(ceil);
  st.add(put(box(W, 0.35, 0.12, '#f4f0ea'), 0, 0.17, -D / 2 + 0.06)); for (const s of [-1, 1]) st.add(put(box(0.12, 0.35, D, '#f4f0ea'), s * (W / 2 - 0.06), 0.17, 0));
}
export function door(w = 3.2, h = 7, col = '#f4f0ea') { // pivot at hinge (left edge)
  const piv = new THREE.Group(); const d = box(w, h, 0.18, col); put(d, w / 2, h / 2, 0); piv.add(d);
  for (const [y] of [[h * 0.72], [h * 0.3]]) piv.add(put(box(w * 0.7, h * 0.3, 0.05, mat('#e6e0d6')), w / 2, y, 0.11));
  piv.add(put(sph(0.14, mat('#d8b040', 0.3)), w - 0.35, h * 0.47, 0.22)); return shade(piv);
}
export function bed(c) { // headboard at -z; mattress top at y 1.5
  const g = new THREE.Group();
  g.add(put(box(4.6, 0.4, 7.6, c.frame), 0, 1.0, 0)); for (const [x, z] of [[-2.1, -3.6], [2.1, -3.6], [-2.1, 3.6], [2.1, 3.6]]) g.add(put(box(0.4, 0.8, 0.4, c.frame), x, 0.4, z));
  g.add(put(box(4.6, 3.2, 0.4, c.frame), 0, 1.6, -3.9));
  g.add(put(box(4.4, 0.55, 7.3, '#f4f4f8'), 0, 1.25, 0.05));
  return shade(g);
}
export function blanket(col, w = 4.7, d = 5.2) { const g = new THREE.Group(); g.add(put(box(w, 0.25, d, col), 0, 0, 0)); g.add(put(box(w, 0.26, 0.6, '#ffffff'), 0, 0.01, -d / 2 + 0.3)); return shade(g); }
export function pillow(col = '#ffffff') { return shade(put(sph(1, mat(col, 0.9)), 0, 0, 0, 0, 0, 0, 1.2, 0.35, 0.7)); }
export function teddy(col = '#ff9ab8') { const tb = new THREE.Group(); const tm = mat(col), ink = mat('#1b1b1b', 0.4); tb.add(put(sph(0.35, tm), 0, 0, 0, 0, 0, 0, 1, 1.15, 0.9)); tb.add(put(sph(0.28, tm), 0, 0.45, 0.02)); for (const s of [-1, 1]) { tb.add(put(sph(0.1, tm), s * 0.2, 0.68, 0)); tb.add(put(sph(0.04, ink), s * 0.09, 0.5, 0.25)); tb.add(put(sph(0.12, tm), s * 0.3, -0.02, 0.1)); tb.add(put(sph(0.13, tm), s * 0.16, -0.38, 0.08)); } tb.add(put(sph(0.1, mat('#ffe0e8')), 0, 0.4, 0.24, 0, 0, 0, 1.2, 0.9, 0.7)); return shade(tb); }
export function cat() { // black cat, faces +z; userData.puff(k) scream pose
  const g = new THREE.Group(); const f = mat('#2a2a34', 0.7), ink = mat('#111', 0.3);
  const body = put(sph(0.55, f), 0, 0.55, 0, 0, 0, 0, 0.8, 0.8, 1.2); g.add(body);
  const h = new THREE.Group(); h.position.set(0, 1.15, 0.45); g.add(h); h.add(sph(0.45, f));
  for (const s of [-1, 1]) { h.add(put(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.35, 12), f), s * 0.26, 0.42, -0.02, 0, 0, s * -0.25)); const e = put(sph(0.11, mat('#ffe14a', 0.2), 16, 12), s * 0.17, 0.05, 0.38, 0, 0, 0, 1, 1, 0.5); e.material.emissive = new THREE.Color('#ffd23f'); e.material.emissiveIntensity = 0.8; h.add(e); h.add(put(sph(0.045, ink, 10, 8), s * 0.17, 0.05, 0.43, 0, 0, 0, 0.5, 1.5, 0.5)); }
  h.add(put(sph(0.05, mat('#ff8aa0')), 0, -0.07, 0.44)); const mouth = put(new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), mat('#5a1020')), 0, -0.2, 0.42, 0, 0, 0, 1, 1, 1); mouth.visible = false; h.add(mouth);
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) h.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.45), mat('#ddd')), s * 0.32, -0.1 + i * 0.05, 0.36, 0, 0, Math.PI / 2 + i * 0.15 * s));
  const tail = new THREE.Group(); tail.position.set(0, 0.6, -0.55); tail.add(put(cap(0.08, 0.9, f), 0, 0.5, 0)); g.add(tail);
  for (const [x, z] of [[-0.22, 0.4], [0.22, 0.4], [-0.22, -0.35], [0.22, -0.35]]) g.add(put(cap(0.09, 0.25, f), x, 0.15, z));
  // spikes (puffed fur) hidden until scream
  const fur = new THREE.Group(); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; fur.add(put(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 6), f), Math.cos(a) * 0.45, 0.6 + Math.sin(a) * 0.4, (i % 3 - 1) * 0.3, 0, 0, a - Math.PI / 2)); } fur.visible = false; g.add(fur);
  g.userData = { head: h, tail, mouth, fur, body, set(k, t = 0) { body.scale.set(0.8 + 0.15 * k, 0.8 + 0.35 * k, 1.2); body.position.y = 0.55 + 0.25 * k; fur.visible = k > 0.3; fur.scale.setScalar(0.5 + k * 0.7); mouth.visible = k > 0.3; tail.rotation.x = -0.5 * (1 - k) + Math.sin(t * 3) * 0.2 * (1 - k); h.position.y = 1.15 + 0.2 * k; } };
  return shade(g);
}
export function sock() { const g = new THREE.Group(); g.add(put(cap(0.16, 0.6, mat('#ffffff')), 0, 0.12, 0, Math.PI / 2, 0.3, 0)); g.add(put(cap(0.16, 0.25, mat('#ffffff')), 0.25, 0.12, 0.4, 0, 0, Math.PI / 2)); g.add(put(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 6, 16), mat('#e8423f')), 0, 0.12, -0.25, 0, 0.3, 0)); return shade(g); }
export function goldfish() { const g = new THREE.Group(); const m = mat('#f0a030', 0.7); g.add(put(sph(0.2, m), 0, 0.08, 0, 0, 0, 0, 1.4, 0.45, 0.8)); g.add(put(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 3), m), -0.32, 0.08, 0, 0, 0, Math.PI / 2)); g.add(put(sph(0.03, mat('#5a3010')), 0.16, 0.14, 0.1)); return shade(g); }
export function nightlight() { const g = new THREE.Group(); g.add(put(box(0.5, 0.7, 0.15, '#f4f0ea'), 0, 0, 0)); const b = put(sph(0.28, mat('#fff3b0', 0.4)), 0, 0.05, 0.12, 0, 0, 0, 1, 1, 0.5); b.material.emissive = new THREE.Color('#ffd86a'); b.material.emissiveIntensity = 0; g.add(b); g.userData.bulb = b; return g; }

export function buildSets(scene) {
  const S = {};
  // ---------------- brother's room ----------------
  { const st = new THREE.Group(); st.position.set(...OFF.bro); scene.add(st); S.bro = st;
    room(st, 20, 18, 9, new THREE.MeshStandardMaterial({ map: wallTex('#3d4a6a', 'stripe'), roughness: 0.95 }), '#6a5040');
    // door in back wall at x=3 (hinge at x=1.4), hallway behind
    st.add(put(box(0.3, 7.4, 0.4, '#f4f0ea'), 1.25, 3.7, -8.95)); st.add(put(box(0.3, 7.4, 0.4, '#f4f0ea'), 4.75, 3.7, -8.95)); st.add(put(box(3.8, 0.35, 0.4, '#f4f0ea'), 3, 7.4, -8.95));
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 7), mat('#000000')); hole.visible = false; st.add(hole);
    const backWall = st.children[1]; backWall.geometry = new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-10, -4.5); s.lineTo(10, -4.5); s.lineTo(10, 4.5); s.lineTo(-10, 4.5); s.lineTo(-10, -4.5); const h = new THREE.Path(); h.moveTo(1.4, -4.5); h.lineTo(1.4, 2.5); h.lineTo(4.6, 2.5); h.lineTo(4.6, -4.5); s.holes.push(h); return s; })());
    const dr = door(3.2, 7, '#f4f0ea'); dr.position.set(1.4, 0, -9); st.add(dr); S.broDoor = dr; dr.userData.keep = true;
    // hallway (behind door): warm light
    const hall = new THREE.Group(); hall.position.set(3, 0, -13); st.add(hall);
    const hf = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), mat('#8a6a50')); hf.rotation.x = -Math.PI / 2; hall.add(hf);
    const hb = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), mat('#e8d8b8')); put(hb, 0, 4.5, -3); hall.add(hb);
    for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(8, 9), mat('#e8d8b8')); put(sw, s * 7, 4.5, 1, 0, -s * Math.PI / 2, 0); hall.add(sw); }
    hall.add(put(poster((g, w, h) => { g.fillStyle = '#c8a070'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(14, 14, w - 28, h - 28); g.fillStyle = '#8fd0ff'; g.fillRect(24, 24, w - 48, h - 120); g.fillStyle = '#5ccf7a'; g.fillRect(24, h - 160, w - 48, 64); }, 1.6, 2.2), -3, 5, -2.95));
    const hl = new THREE.PointLight('#ffcf8a', 40, 18, 1.6); hl.position.set(0, 7, -1); hall.add(hl); S.hallLight = hl;
    // bed (left, head at back wall)
    const b = bed({ frame: '#4a3a30' }); b.position.set(-6, 0, -4.8); st.add(b);
    const bl = blanket('#2f6fd6', 4.7, 5); bl.position.set(-6, 1.6, -3.2); st.add(bl); S.broBlanket = bl; bl.userData.keep = true;
    const pl = pillow('#f0f0f0'); pl.position.set(-6, 1.75, -7.4); st.add(pl);
    // nightstand + clock
    st.add(put(box(1.8, 2, 1.6, '#4a3a30'), -2.6, 1, -7.8));
    const ct = canvasTex(256, 120, (g, w, h) => drawClock(g, w, h, '1:59')); S.broClockTex = ct;
    st.add(put(box(1.3, 0.7, 0.6, '#1a1a1a'), -2.6, 2.35, -7.7)); const cf = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.54), new THREE.MeshBasicMaterial({ map: ct })); put(cf, -2.6, 2.35, -7.39); st.add(cf);
    const cl = new THREE.PointLight('#ff3b3b', 3, 3, 2); cl.position.set(-2.6, 2.4, -7); st.add(cl);
    // desk, monitor glow, posters
    st.add(put(box(4.5, 0.25, 2.2, '#2a2a2a'), 6.5, 3, -7.6)); for (const x of [4.5, 8.5]) st.add(put(box(0.2, 3, 2, '#2a2a2a'), x, 1.5, -7.6));
    st.add(put(box(2.6, 1.6, 0.15, '#111'), 6.5, 4.3, -8.3)); const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ color: '#203050' })); put(scr, 6.5, 4.3, -8.2); st.add(scr);
    st.add(put(poster((g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff5ab0'); gr.addColorStop(1, '#3b1a6a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(w / 2, h * 0.45, 70, 0, 7); g.fill(); g.fillStyle = '#000'; g.fillRect(0, h * 0.62, w, h); }), -9.95, 5.4, -2, 0, Math.PI / 2, 0));
    st.add(put(poster((g, w, h) => { g.fillStyle = '#e8423f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 90px sans-serif'; g.textAlign = 'center'; g.fillText('23', w / 2, h / 2 + 30); }, 1.8, 2.5), -9.95, 5.2, 2.5, 0, Math.PI / 2, 0));
    // window with moon
    const wt = canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a1030'); gr.addColorStop(1, '#2a3060'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(180, 70, 30, 0, 7); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 30; i++) g.fillRect((i * 83) % w, (i * 47) % (h * 0.7), 2, 2); });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: wt })); put(win, 9.95, 5.2, -2, 0, -Math.PI / 2, 0); st.add(win);
    st.add(put(box(0.2, 3.8, 0.25, '#f4f0ea'), 9.9, 5.2, -2)); st.add(put(box(0.2, 0.25, 3.8, '#f4f0ea'), 9.9, 5.2, -2));
    const rug = new THREE.Mesh(new THREE.CircleGeometry(3, 32), mat('#c0504d', 1)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.02, 0); st.add(rug);
    const moon = new THREE.SpotLight('#9ab0ff', 60, 30, 0.6, 0.6, 1.2); moon.position.set(9.5, 7, -2); moon.target.position.set(0, 0, 0); st.add(moon); st.add(moon.target);
  }
  // ---------------- sister's room ----------------
  { const st = new THREE.Group(); st.position.set(...OFF.sis); scene.add(st); S.sis = st;
    room(st, 20, 18, 9, new THREE.MeshStandardMaterial({ map: wallTex('#f0a8c8', 'stars'), roughness: 0.95 }), '#c8a888');
    // door on left wall z=4 (hinge z=2.4)
    const dr = door(3.2, 7, '#ffffff'); dr.position.set(-9.95, 0, 5.6); dr.rotation.y = Math.PI / 2; st.add(dr); S.sisDoor = dr; dr.userData.keep = true;
    { const lw = st.children.find((o) => o.geometry && o.geometry.parameters && o.geometry.parameters.width === 18 && Math.abs(o.position.x + 10) < 0.1);
      if (lw) lw.geometry = new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-9, -4.5); s.lineTo(9, -4.5); s.lineTo(9, 4.5); s.lineTo(-9, 4.5); s.lineTo(-9, -4.5); const h = new THREE.Path(); h.moveTo(-5.6, -4.5); h.lineTo(-5.6, 2.5); h.lineTo(-2.4, 2.5); h.lineTo(-2.4, -4.5); s.holes.push(h); return s; })());
      const hall = new THREE.Group(); hall.position.set(-13, 0, 4); st.add(hall); const hf = new THREE.Mesh(new THREE.PlaneGeometry(6, 12), mat('#8a6a50')); hf.rotation.x = -Math.PI / 2; hall.add(hf);
      const hb = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), mat('#e8d8b8')); put(hb, -3, 4.5, 0, 0, Math.PI / 2, 0); hall.add(hb);
      for (const s2 of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(6, 9), mat('#e8d8b8')); put(sw, 0, 4.5, s2 * 6, 0, s2 > 0 ? Math.PI : 0, 0); hall.add(sw); }
      const hl = new THREE.PointLight('#ffcf8a', 25, 9, 1.6); hl.position.set(-1, 7, 0); hall.add(hl); S.sisHall = hl;
      st.add(put(box(0.4, 7.4, 0.3, '#ffffff'), -9.95, 3.7, 2.25)); st.add(put(box(0.4, 7.4, 0.3, '#ffffff'), -9.95, 3.7, 5.75)); st.add(put(box(0.4, 0.35, 3.8, '#ffffff'), -9.95, 7.4, 4)); }
    // bed against back wall, left
    const b = bed({ frame: '#ffffff' }); b.position.set(-4, 0, -4.8); st.add(b);
    st.add(put(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.18, 8, 24, Math.PI), mat('#ffffff')), -4, 3.1, -8.7));
    const bl = blanket('#ff9ab8', 4.7, 5); bl.position.set(-4, 1.6, -3.2); st.add(bl); S.sisBlanket = bl; bl.userData.keep = true;
    const pl = pillow('#fff0f6'); pl.position.set(-4.8, 1.75, -7.3); st.add(pl); S.pillow1 = pl; pl.userData.keep = true;
    const pl2 = pillow('#ffd6ea'); pl2.position.set(-3.1, 1.75, -7.4); st.add(pl2); S.pillow2 = pl2; pl2.userData.keep = true;
    // window centered back-right with curtains, sill; cat outside
    const wt = canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a1030'); gr.addColorStop(1, '#30386a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(60, 60, 26, 0, 7); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 30; i++) g.fillRect((i * 83) % w, (i * 47) % h, 2, 2); g.fillStyle = '#10142a'; g.fillRect(0, h * 0.78, w, h); });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: wt })); put(win, 4, 5, -8.98); st.add(win);
    st.add(put(box(4.4, 0.25, 0.25, '#ffffff'), 4, 7.1, -8.88)); st.add(put(box(4.4, 0.3, 1.1, '#ffffff'), 4, 2.9, -8.45)); st.add(put(box(0.25, 4.3, 0.25, '#ffffff'), 1.9, 5, -8.88)); st.add(put(box(0.25, 4.3, 0.25, '#ffffff'), 6.1, 5, -8.88)); st.add(put(box(4.2, 0.18, 0.2, '#ffffff'), 4, 5, -8.86)); st.add(put(box(0.18, 4.2, 0.2, '#ffffff'), 4, 5, -8.86));
    st.add(put(cyl(0.06, 6.4, '#ffffff'), 4, 7.5, -7.75, 0, 0, Math.PI / 2)); S.curtains = []; for (const s of [-1, 1]) { const c = put(box(1.5, 5.2, 0.2, '#b07ad8'), 4 + s * 2.6, 4.9, -7.75); c.userData.keep = true; c.userData.s = s; st.add(c); S.curtains.push(c); }
    S.setCurtains = (k) => S.curtains.forEach((c) => { c.position.x = 4 + c.userData.s * (0.78 + 1.82 * k); });
    const ct = cat(); ct.position.set(3.55, 3.05, -8.55); ct.rotation.y = Math.PI / 2; ct.userData.head.rotation.y = -1.35; st.add(ct); S.cat = ct; ct.userData.keep = true; ct.scale.setScalar(0.85);
    // closet on right wall (doors face -x), double doors hinge at z=-2.6 and z=2.6
    st.add(put(box(0.3, 7.6, 0.3, '#ffffff'), 9.9, 3.8, -2.75)); st.add(put(box(0.3, 7.6, 0.3, '#ffffff'), 9.9, 3.8, 2.75)); st.add(put(box(0.3, 0.35, 5.8, '#ffffff'), 9.9, 7.4, 0)); const inside = new THREE.Group(); inside.position.set(11.5, 0, 0); st.add(inside);
    { const im = mat('#3a2e3a', 0.9); const bk = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 7.4), im); put(bk, 1.6, 3.7, 0, 0, -Math.PI / 2, 0); inside.add(bk); for (const s2 of [-1, 1]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 7.4), im); put(sd, 0, 3.7, s2 * 2.7, 0, s2 > 0 ? Math.PI : 0, 0); inside.add(sd); } const tp = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.4), im); put(tp, 0, 7.4, 0, Math.PI / 2, 0, 0); inside.add(tp); const bt = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.4), mat('#5a4a40')); put(bt, 0, 0.01, 0, -Math.PI / 2, 0, 0); inside.add(bt); } inside.add(put(cyl(0.06, 5.2, '#cccccc'), -0.3, 6.2, 0, Math.PI / 2, 0, 0));
    [['#5ab0ff', -1.8], ['#ffd23f', -0.9], ['#ff7ab8', 0], ['#7dd87a', 0.9], ['#ffffff', 1.8]].forEach(([c, z]) => inside.add(put(box(0.2, 2.6, 0.75, c), -0.3, 4.7, z)));
    st.children.forEach(() => {});
    const hole = st.children.find((o) => o.geometry && o.geometry.parameters && o.geometry.parameters.width === 18 && Math.abs(o.position.x - 10) < 0.1);
    if (hole) hole.geometry = new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-9, -4.5); s.lineTo(9, -4.5); s.lineTo(9, 4.5); s.lineTo(-9, 4.5); s.lineTo(-9, -4.5); const h = new THREE.Path(); h.moveTo(-2.6, -4.5); h.lineTo(-2.6, 2.7); h.lineTo(2.6, 2.7); h.lineTo(2.6, -4.5); s.holes.push(h); return s; })());
    S.closet = []; for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(9.85, 0, s * 2.6); const d = box(0.18, 7.2, 2.6, '#ffffff'); put(d, 0, 3.6, -s * 1.3); piv.add(d); piv.add(put(sph(0.12, mat('#d8b040', 0.3)), -0.15, 3.6, -s * 2.3)); piv.userData.s = s; piv.userData.keep = true; st.add(piv); S.closet.push(piv); }
    S.closetDark = new THREE.PointLight('#000000', 0); 
    // toys, rug, lamp, nightstand + nightlight
    const rug = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), mat('#fff0a0', 1)); rug.rotation.x = -Math.PI / 2; rug.position.set(1.5, 0.02, 2); st.add(rug);
    st.add(put(box(1.8, 2, 1.6, '#ffffff'), -0.6, 1, -7.8));
    const lamp = new THREE.Group(); lamp.add(put(cyl(0.18, 0.9, '#ffd6ea'), 0, 0.45, 0)); lamp.add(put(new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.8, 24, 1, true), mat('#fff0f6')), 0, 1.2, 0)); lamp.position.set(-0.6, 2, -7.8); st.add(lamp);
    const nl = nightlight(); nl.position.set(-9.9, 1.2, 0.5); nl.rotation.y = Math.PI / 2; st.add(nl); S.nl = nl; nl.userData.keep = true;
    S.nlLight = new THREE.PointLight('#ffd86a', 0, 10, 1.6); S.nlLight.position.set(-9.2, 1.3, 0.5); st.add(S.nlLight);
    const blocks = [['#5ab0ff', 6, 4], ['#ffd23f', 6.8, 4.2], ['#7dd87a', 6.4, 3.4]]; blocks.forEach(([c, x, z], i) => st.add(put(box(0.6, 0.6, 0.6, c), x, 0.3 + (i === 2 ? 0.6 : 0), z, 0, i * 0.4, 0)));
    const ball = sph(0.45, mat('#ff5a5a')); ball.position.set(5, 0.45, 6); st.add(ball);
    const ct2 = canvasTex(256, 120, (g, w, h) => drawClock(g, w, h, '2:04')); S.sisClockTex = ct2; st.add(put(box(1.2, 0.6, 0.5, '#ffffff'), -0.6, 2.3 + 0.0, -7.2)); const cf = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.48), new THREE.MeshBasicMaterial({ map: ct2 })); put(cf, -0.3, 2.3, -6.94); st.add(cf);
    // under-bed props
    const sk = sock(); sk.position.set(-3.4, 0.0, -2.5); st.add(sk); const gf = goldfish(); gf.position.set(-4.6, 0.0, -2.0); gf.rotation.y = 0.6; st.add(gf); S.sock = sk; S.gf = gf;
    const moon = new THREE.SpotLight('#9ab0ff', 70, 30, 0.6, 0.6, 1.2); moon.position.set(4, 6, -8.5); moon.target.position.set(-1, 0, 2); st.add(moon); st.add(moon.target); S.sisMoon = moon;
    const warm = new THREE.PointLight('#ffb070', 14, 12, 1.6); warm.position.set(-0.6, 3.5, -7); st.add(warm); S.sisLamp = warm;
  }
  return S;
}
