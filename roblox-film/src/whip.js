// "Whip Town": deterministic renderer, window.renderFrame(t) draws the frame at time t.
// Everybody in town pulls a toy car out of their pocket and it pops to full size. Main street, the school, the hallway,
// a detention classroom and the principal's office are all built here from scratch.
import * as THREE from 'three';
import { Char, box, cyl, sphere, mat, canvasTex, plane, signTex, roundRect, clamp, lerp, ease, easeOut, easeBack, seg, rnd, makeTree, makeCar } from './kit.js';
import { SEAN_OUTFITS, BOB } from './cast.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W_OUT = 1080, H_OUT = 1920;
const RS = parseFloat(new URLSearchParams(location.search).get('rs') || '0.75');
const EXT = new THREE.Vector3(0, 0, 0);       // front of the school + courtyard
const HALL = new THREE.Vector3(300, 0, 0);    // locker hallway
const CLASS = new THREE.Vector3(500, 0, 0);   // classroom
const OFFICE = new THREE.Vector3(1100, 0, 0); // principal's office

export async function init(timing) {
  const glc = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(Math.round(W_OUT * RS), Math.round(H_OUT * RS), false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
  const out = document.createElement('canvas'); out.width = W_OUT; out.height = H_OUT; document.body.appendChild(out);
  const X = out.getContext('2d');
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#cfe6f5', 90, 380);
  const cam = new THREE.PerspectiveCamera(50, W_OUT / H_OUT, 0.1, 1200);
  const hemi = new THREE.HemisphereLight('#e4f0ff', '#c9b99a', 1.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e0', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const at = (O) => (x, y, z) => V(O.x + x, O.y + y, O.z + z);
  const ex = at(EXT), hl = at(HALL), cl = at(CLASS), of = at(OFFICE);

  // ---------------- skies ----------------
  const sky = (stops) => canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([k, c]) => gr.addColorStop(k, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const SKY = { day: sky([[0, '#8fb8dc'], [0.5, '#d9cfc4'], [0.8, '#f2c9a2'], [1, '#f6d6b4']]), dusk: sky([[0, '#3b3f78'], [0.45, '#c07a9a'], [0.75, '#f2a772'], [1, '#ffd9a0']]), morning: sky([[0, '#7fb4e6'], [0.6, '#f6d6c0'], [1, '#ffe8c8']]), night: sky([[0, '#0b1030'], [0.6, '#1d2a5a'], [1, '#3a3f70']]) };
  const mood = (m) => {
    if (m === 'dusk') { scene.background = SKY.dusk; sun.color.set('#ffae78'); sun.intensity = 2.0; hemi.color.set('#e8c0d8'); hemi.groundColor.set('#6a5a6a'); hemi.intensity = 1.35; scene.fog.color.set('#e0a8a0'); }
    else if (m === 'night') { scene.background = SKY.night; sun.color.set('#8fa8ff'); sun.intensity = 0.9; hemi.color.set('#6a7ab8'); hemi.groundColor.set('#2a2a3a'); hemi.intensity = 1.0; scene.fog.color.set('#1d2a5a'); }
    else if (m === 'morning') { scene.background = SKY.morning; sun.color.set('#ffe0b8'); sun.intensity = 2.4; hemi.color.set('#fff0e0'); hemi.groundColor.set('#b8a88a'); hemi.intensity = 1.55; scene.fog.color.set('#f6dcc8'); }
    else if (m === 'in') { scene.background = SKY.day; sun.color.set('#fff6e8'); sun.intensity = 1.7; hemi.color.set('#ffffff'); hemi.groundColor.set('#d8cfc0'); hemi.intensity = 2.0; scene.fog.color.set('#cfe6f5'); }
    else { scene.background = SKY.day; sun.color.set('#fff4e0'); sun.intensity = 2.4; hemi.color.set('#e4f0ff'); hemi.groundColor.set('#c9b99a'); hemi.intensity = 1.6; scene.fog.color.set('#f0d2b4'); }
    scene.fog.near = 90; scene.fog.far = 380;
  };

  // ---------------- textures ----------------
  const rep = (t, a, b) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(a, b); return t; };
  const tileTex = (a, b, c1 = '#efe9dd', c2 = '#e2dbcc') => rep(canvasTex(128, 128, (g, w) => { g.fillStyle = c1; g.fillRect(0, 0, w, w); g.fillStyle = c2; g.fillRect(0, 0, w / 2, w / 2); g.fillRect(w / 2, w / 2, w / 2, w / 2); g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, w); g.fillRect(0, w / 2, w, 2); g.fillRect(w / 2, 0, 2, w); }), a, b);
  const brickTex = (a, b, base = '#c98f6e') => rep(canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#d9cfc2'; g.fillRect(0, 0, w, h); let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { const c = new THREE.Color(base).offsetHSL(0, 0, (r() - 0.5) * 0.08); g.fillStyle = '#' + c.getHexString(); g.fillRect(x * 32 + (y % 2) * 16 + 2, y * 16 + 2, 28, 12); } }), a, b);
  const grassTex = rep(canvasTex(128, 128, (g, w) => { g.fillStyle = '#7cc463'; g.fillRect(0, 0, w, w); let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,60,0,0.1)'; g.fillRect(r() * w, r() * w, 2, 3); } }), 60, 60);
  const concTex = (a, b, c = '#d8d6d0') => rep(canvasTex(128, 128, (g, w) => { g.fillStyle = c; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, w); let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.05})`; g.fillRect(r() * w, r() * w, 3, 3); } }), a, b);
  const asphaltTex = rep(canvasTex(128, 128, (g, w) => { g.fillStyle = '#4a4a50'; g.fillRect(0, 0, w, w); let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 1200; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)'; g.fillRect(r() * w, r() * w, 2, 2); } }), 8, 20);
  const floor = (grp, w, d, tex, y = 0.02, x = 0, z = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; grp.add(m); return m; };
  const wall = (grp, w, h, d, col, x, y, z) => { const b = box(w, h, d, typeof col === 'string' ? mat(col) : col, x, y, z, 0); b.castShadow = false; grp.add(b); return b; };
  const glow = (col, k = 1) => mat(col, { emissive: col, emissiveIntensity: k });
  const P = {};
  const dynamic = [];
  const prop = (o, k) => { scene.add(o); o.visible = false; dynamic.push(o); if (k) P[k] = o; return o; };
  const holdables = [];
  const hold = (o, k) => { o.visible = false; holdables.push(o); P[k] = o; return o; };


  // ================= THE TOWN around the school (blocky pastel city) =================
  function buildTown(parent) {
    const town = new THREE.Group(); parent.add(town);
    const winT = rep(canvasTex(128, 128, (g, w) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, w); g.fillStyle = '#7f95ab'; g.fillRect(26, 34, 76, 54); g.fillStyle = '#a9bdd0'; g.fillRect(26, 34, 76, 18); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(22, 88, 84, 6); }), 1, 1);
    const PAL = ['#f4b8b8', '#f3e9a6', '#c8b6ee', '#bfe3c6', '#b9d3ee', '#f6d0a8', '#e6e6ea', '#8f86c8', '#f7c6d9'];
    const wallM = PAL.map((c) => new THREE.MeshStandardMaterial({ color: c, map: winT, roughness: 0.85 }));
    const towerM = new THREE.MeshStandardMaterial({ color: '#eef3fa', map: winT, roughness: 0.6, emissive: '#3a4a60', emissiveIntensity: 0.12 });
    const roofM = mat('#6c6f78'), roofEdge = mat('#e9e6df'), road = mat('#24242a', { roughness: 0.9 }), line = mat('#f4f4f0'), walk = mat('#cfcdc6'), green = mat('#5aa04a'), dark = mat('#2e3a2a');
    const B = (w, h, d, m, x, y, z, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'string' ? mat(m) : m); b.position.set(x, y, z); b.rotation.y = ry; town.add(b); return b; };
    // box whose window texture repeats every 4 units
    const facade = (w, h, d, m, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv; for (let f = 0; f < 6; f++) { const su = f < 2 ? d / 4 : w / 4, sv = f === 2 || f === 3 ? d / 4 : h / 4; for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(su)), uv.getY(i) * Math.max(1, Math.round(sv))); } } const b = new THREE.Mesh(g, m); b.position.set(x, y, z); town.add(b); return b; };
    let seed = 41; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const bld = (x, z, w, d, h, m) => {
      facade(w, h, d, m ?? wallM[Math.floor(r() * PAL.length)], x, h / 2, z);
      B(w + 0.8, 0.8, d + 0.8, roofEdge, x, h + 0.2, z); B(w - 0.6, 0.3, d - 0.6, roofM, x, h + 0.5, z);
      if (r() > 0.5) B(3, 2, 3, '#b8bcc4', x + (r() - 0.5) * w * 0.5, h + 1.5, z + (r() - 0.5) * d * 0.5);
      if (r() > 0.7 && h < 30) { const w2 = w * 0.55, d2 = d * 0.55; facade(w2, 8, d2, wallM[Math.floor(r() * PAL.length)], x, h + 4.6, z); B(w2 + 0.6, 0.6, d2 + 0.6, roofEdge, x, h + 8.8, z); }
    };
    const tree = (x, z, s2 = 1) => { const t = makeTree(x, z, s2, Math.floor(r() * 3)); town.add(t); };
    const deadTree = (x, z, s2 = 1) => { const bm = '#8a5a3a'; B(0.8 * s2, 9 * s2, 0.8 * s2, bm, x, 4.5 * s2, z); for (let i = 0; i < 4; i++) { const br = B(0.45 * s2, 4.5 * s2, 0.45 * s2, bm, x + Math.cos(i * 1.7) * 1.5 * s2, (6 + i) * s2, z + Math.sin(i * 1.7) * 1.5 * s2); br.rotation.set(Math.sin(i * 1.7) * 0.7, 0, -Math.cos(i * 1.7) * 0.7); } };
    const pole = (x, z) => { B(0.5, 14, 0.5, '#8a8a84', x, 7, z); B(4, 0.4, 0.4, '#8a8a84', x, 12.8, z); };
    const lamp = (x, z) => { B(0.4, 9, 0.4, '#55585e', x, 4.5, z); B(1.6, 0.5, 0.8, glow('#fff3c8', 0.8), x, 9, z); };
    const billboard = (x, z, ry, tex, w = 16, h = 9, y0 = 0) => { const g = new THREE.Group(); g.add(box(0.7, 8, 0.7, '#55585e', -w * 0.3, 4 + y0, -0.4, 0), box(0.7, 8, 0.7, '#55585e', w * 0.3, 4 + y0, -0.4, 0), box(w + 0.8, h + 0.8, 0.5, '#f4f4f0', 0, 8 + y0 + h / 2, -0.4, 0.05)); const p2 = plane(w, h, tex); p2.position.set(0, 8 + y0 + h / 2, -0.1); g.add(p2); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g); };
    // ---- roads (dark asphalt, white edge lines around every block) ----
    const RX = [-250, -110, 85, 230], RZ = [-200, -70, 60, 190], RW = 14;
    for (const x of RX) B(RW, 0.06, 560, road, x, 0.03, -5);
    for (const z of RZ) B(560, 0.06, RW, road, -10, 0.035, z);
    const blocks = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) blocks.push([RX[i] + RW / 2, RX[i + 1] - RW / 2, RZ[j] + RW / 2, RZ[j + 1] - RW / 2, i, j]);
    for (const [x0, x1, z0, z1, i, j] of blocks) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
      for (const [lw, ld, lx, lz] of [[w, 0.5, cx, z0 + 0.6], [w, 0.5, cx, z1 - 0.6], [0.5, d, x0 + 0.6, cz], [0.5, d, x1 - 0.6, cz]]) B(lw, 0.08, ld, line, lx, 0.07, lz);
      if (i === 1 && j === 1) continue;  // the school's own block
      B(w - 2, 0.3, d - 2, walk, cx, 0.15, cz);
      const kind = { '1,0': 'towers', '2,0': 'hospital', '2,2': 'park', '0,2': 'cemetery' }[i + ',' + j] || 'mixed';
      if (kind === 'mixed') {
        for (let gx = x0 + 18; gx < x1 - 12; gx += 30) for (let gz = z0 + 18; gz < z1 - 12; gz += 30) {
          const q = r(); if (q < 0.15) { tree(gx, gz, 1.2); tree(gx + 8, gz + 6, 1); continue; }
          bld(gx, gz, 16 + r() * 8, 16 + r() * 8, 10 + Math.floor(r() * 4) * 6);
        }
        for (let tx = x0 + 6; tx < x1 - 4; tx += 16) for (const tz of [z0 + 4, z1 - 4]) if (r() > 0.35) tree(tx, tz, 0.8 + r() * 0.3);
        for (let tz = z0 + 14; tz < z1 - 10; tz += 16) for (const tx of [x0 + 4, x1 - 4]) if (r() > 0.45) tree(tx, tz, 0.8 + r() * 0.3);
      }
      if (kind === 'towers') {
        for (const sx of [-14, 14]) { facade(22, 118, 22, towerM, cx + sx, 59, cz); B(23, 1, 23, roofEdge, cx + sx, 118.5, cz); B(2, 4, 2, '#e63946', cx + sx + 6, 121, cz); }
        B(8, 6, 10, glow('#e8f6ff', 0.6), cx, 98, cz); B(8, 1, 10, roofEdge, cx, 101.5, cz);
        for (let k = 0; k < 5; k++) bld(x0 + 15 + k * 37, z1 - 16, 18, 16, 10 + (k % 3) * 6);
        for (let k = 0; k < 6; k++) tree(x0 + 10 + k * 34, z1 - 4, 1);
      }
      if (kind === 'hospital') {
        facade(70, 44, 36, wallM[6], cx, 22, cz + 10); B(71, 0.8, 37, roofEdge, cx, 44.4, cz + 10);
        facade(30, 20, 26, wallM[6], cx - 40, 10, cz - 20); B(31, 0.8, 27, roofEdge, cx - 40, 20.4, cz - 20);
        const cross = plane(10, 10, canvasTex(128, 128, (g, w2) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w2, w2); g.fillStyle = '#e02b2b'; g.fillRect(44, 12, 40, 104); g.fillRect(12, 44, 104, 40); })); cross.position.set(cx + 20, 34, cz + 28.1); town.add(cross);
        const hs = plane(26, 5, signTex('HOSPITAL', '#ffffff', '#e02b2b', 1024, 200, 'Fredoka')); hs.position.set(cx - 12, 38, cz + 28.1); town.add(hs);
        for (let k = 0; k < 5; k++) tree(x0 + 12 + k * 30, z1 - 6, 1);
      }
      if (kind === 'park') {
        B(w - 8, 0.4, d - 8, '#69b35a', cx, 0.3, cz);
        B(w - 8, 0.45, 5, '#d8d4c8', cx, 0.32, cz); B(5, 0.45, d - 8, '#d8d4c8', cx, 0.32, cz);
        town.add(cyl(7, 7.5, 1.4, '#c9c4b8', cx, 1.0, cz, 24)); town.add(cyl(5.8, 5.8, 0.2, '#6fc7ef', cx, 1.75, cz, 24)); town.add(cyl(0.8, 1.2, 4, '#c9c4b8', cx, 3, cz, 12));
        for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; tree(cx + Math.cos(a) * 45, cz + Math.sin(a) * 40, 1.1 + r() * 0.4); }
        for (const [bx, bz] of [[-20, 8], [20, -8]]) town.add(box(6, 1.6, 2, '#c08a52', cx + bx, 0.8, cz + bz, 0.05));
        billboard(cx - 30, cz - 30, 0.4, canvasTex(512, 288, (g, w2, h2) => { const gr = g.createLinearGradient(0, 0, 0, h2); gr.addColorStop(0, '#ffb36b'); gr.addColorStop(1, '#ff6b8a'); g.fillStyle = gr; g.fillRect(0, 0, w2, h2); g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(w2 * 0.7, h2 * 0.55, 60, 0, 7); g.fill(); g.fillStyle = '#3f8f4a'; g.beginPath(); g.moveTo(0, h2); g.quadraticCurveTo(w2 * 0.3, h2 * 0.45, w2 * 0.6, h2 * 0.8); g.quadraticCurveTo(w2 * 0.85, h2 * 0.6, w2, h2 * 0.75); g.lineTo(w2, h2); g.fill(); g.font = '64px "Luckiest Guy"'; g.fillStyle = '#fff'; g.fillText('MAPLE RIDGE', 30, 80); }));
      }
      if (kind === 'cemetery') {
        B(w - 8, 0.4, d - 8, '#3f5a3a', cx, 0.3, cz);
        for (let gx = x0 + 14; gx < x1 - 10; gx += 9) for (let gz = z0 + 16; gz < z1 - 12; gz += 11) { B(3, 3.4, 0.9, '#9a9ca2', gx, 2.1, gz); B(3.4, 0.4, 5, '#4a3a2a', gx, 0.55, gz + 3); }
        for (const [fx, fz, fw, fd] of [[cx, z0 + 4, w - 8, 0.3], [cx, z1 - 4, w - 8, 0.3], [x0 + 4, cz, 0.3, d - 8], [x1 - 4, cz, 0.3, d - 8]]) { B(fw, 0.3, fd, '#2a2a2e', fx, 3.6, fz); for (let k = 0; k < (fw > 1 ? fw : fd); k += 2.5) B(0.25, 3.8, 0.25, '#2a2a2e', fw > 1 ? fx - fw / 2 + k : fx, 1.9, fw > 1 ? fz : fz - fd / 2 + k); }
        for (let k = 0; k < 7; k++) deadTree(x0 + 12 + r() * (w - 24), z0 + 10 + r() * (d - 20), 1 + r() * 0.5);
        for (const lx of [x0 + 20, x1 - 20]) lamp(lx, z1 - 8);
      }
    }
    // burger stand + shops across from the school
    const bx = 40, bz = 92; facade(16, 8, 12, wallM[0], bx, 4, bz); B(17, 0.6, 13, roofEdge, bx, 8.3, bz);
    const awn = plane(16, 3, canvasTex(256, 48, (g, w2, h2) => { for (let x = 0; x < w2; x += 32) { g.fillStyle = (x / 32) % 2 ? '#ffffff' : '#e0322e'; g.fillRect(x, 0, 32, h2); } })); awn.position.set(bx, 6.6, bz + 7.2); awn.rotation.x = -0.5; town.add(awn);
    town.add(cyl(3.2, 3.2, 1.3, '#e0a050', bx, 9.6, bz, 20), cyl(3.4, 3.4, 0.6, '#6b3a1f', bx, 10.6, bz, 20), cyl(3.5, 3.5, 0.25, '#7cc94a', bx, 11.0, bz, 20), cyl(3.2, 2.8, 1.3, '#e0a050', bx, 11.8, bz, 20));
    // power poles + lamps along the roads, cars parked
    for (const x of RX) for (let z = -190; z < 190; z += 26) pole(x + RW / 2 + 1.5, z + 7);
    for (const z of RZ) for (let x = -240; x < 230; x += 40) lamp(x + 13, z - RW / 2 - 1.5);
    // a ring of hazy buildings beyond the town
    for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2, rr = 330 + r() * 60; bld(Math.cos(a) * rr, Math.sin(a) * rr + 20, 20 + r() * 14, 20 + r() * 14, 12 + r() * 30); }
    for (let k = 0; k < 30; k++) { const a = r() * Math.PI * 2, rr = 290 + r() * 30; tree(Math.cos(a) * rr, Math.sin(a) * rr + 20, 1.6); }
    // merge everything by material so the whole town draws in a few calls
    town.updateMatrixWorld(true); const buckets = new Map();
    town.traverse((o) => { if (!o.isMesh) return; const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.applyMatrix4(o.matrixWorld.clone().premultiply(new THREE.Matrix4().copy(town.matrixWorld).invert())); const key = o.material.uuid; if (!buckets.has(key)) buckets.set(key, [o.material, []]); buckets.get(key)[1].push(g); });
    while (town.children.length) town.remove(town.children[0]);
    for (const [, [m, gs]] of buckets) { const mg = new THREE.Mesh(mergeGeometries(gs), m); mg.castShadow = true; mg.receiveShadow = true; town.add(mg); }
  }
  // moving cars for the town fly-over
  const carCols = ['#e63946', '#3a7bbf', '#f4f4f0', '#2a2a2e', '#f2b134', '#7cc94a'];
  const cars = []; for (let i = 0; i < 10; i++) { const c = makeCar(carCols[i % 6]); c.scale.setScalar(0.85); cars.push(c); }

  // ================= OUTSIDE: Maple Ridge High =================
  const ext = new THREE.Group(); ext.position.copy(EXT); prop(ext, 'ext');
  {
    floor(ext, 1600, 1600, grassTex, 0.0); grassTex.repeat.set(190, 190);
    floor(ext, 90, 26, concTex(18, 5), 0.03, 0, -7);              // front plaza
    floor(ext, 10, 120, concTex(2, 24), 0.035, 0, 50);             // front walk
    // main building: warm brick, big glass bands, flat roof
    const bm = new THREE.MeshStandardMaterial({ map: brickTex(10, 6), roughness: 0.9 });
    ext.add(box(42, 20, 22, bm, -27, 10, -32, 0), box(42, 20, 22, bm, 27, 10, -32, 0), box(12, 11.4, 22, bm, 0, 14.3, -32, 0)); // gap behind the front doors
    { // the lobby hallway you see once the doors are smashed
      const lob = new THREE.Group(); ext.add(lob);
      lob.add(box(12, 0.2, 23, '#e9eef2', 0, 0.1, -32, 0), box(12, 0.3, 23, '#f4f4f0', 0, 8.45, -32, 0), box(12, 8.6, 0.4, '#f1e9d6', 0, 4.3, -42.8, 0));
      for (let z = -22; z > -42; z -= 3.2) { lob.add(box(1.3, 0.04, 9, '#d4dbe2', 0, 0.22, z - 1.6, 0)); lob.add(box(2.4, 0.1, 1.2, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1.2 }), 0, 8.28, z - 1.6, 0)); }
      for (const sx of [-1, 1]) {
        lob.add(box(0.3, 8.6, 21, '#f1e9d6', sx * 5.85, 4.3, -32, 0));
        for (let z = -22.2; z > -41.5; z -= 1.15) { lob.add(box(0.25, 5.2, 1.05, sx < 0 ? '#2f7fd1' : '#e0533a', sx * 5.55, 2.8, z - 0.55, 0.03)); lob.add(box(0.06, 0.5, 0.1, '#d8dde3', sx * 5.4, 4.6, z - 0.4, 0)); for (const y of [4.9, 5.05, 5.2]) lob.add(box(0.06, 0.05, 0.6, '#1d3f66', sx * 5.4, y, z - 0.55, 0)); }
      }
      const ban = plane(7, 1.5, signTex('GO TIGERS!', '#e0533a', '#ffffff', 700, 150, 'Fredoka')); ban.position.set(0, 6.3, -42.55); lob.add(ban);
      lob.add(box(4, 2.6, 0.6, '#c9a46a', 0, 1.3, -42.3, 0.05), box(3.6, 1.6, 0.1, mat('#bfe4ff', { emissive: '#bfe4ff', emissiveIntensity: 0.2 }), 0, 1.6, -41.95, 0));
      const lp = new THREE.PointLight('#fff6e8', 30, 26, 1.6); lp.position.set(0, 7, -28); lob.add(lp);
    }
    ext.add(box(98, 1.2, 24, '#e9e4da', 0, 20.4, -32, 0.1));
    const glass = new THREE.MeshStandardMaterial({ color: '#8fc4e6', metalness: 0.6, roughness: 0.08, emissive: '#26506e', emissiveIntensity: 0.25 });
    for (const y of [6.5, 14.5]) for (let i = -4; i <= 4; i++) { if (i === 0) continue; ext.add(box(8.4, 4.6, 0.3, glass, i * 10.4, y, -20.9, 0.02)); ext.add(box(9.0, 0.5, 0.6, '#f2eee6', i * 10.4, y - 2.6, -20.7, 0.05)); for (const dx of [-2.8, 0, 2.8]) ext.add(box(0.25, 4.6, 0.4, '#f2eee6', i * 10.4 + dx, y, -20.8, 0)); }
    // entrance block
    ext.add(box(4, 24, 4, '#e9e4da', -8, 12, -20, 0.1), box(4, 24, 4, '#e9e4da', 8, 12, -20, 0.1), box(12, 15.4, 4, '#e9e4da', 0, 16.3, -20, 0.1));
    ext.add(W.doors = box(12, 8, 0.4, glass, 0, 4.2, -17.9, 0.02), W.doorMid = box(0.4, 8, 0.6, "#3a3d44", 0, 4.2, -17.8, 0), box(12.6, 0.4, 0.6, '#3a3d44', 0, 8.3, -17.8, 0));
    ext.add(box(24, 0.7, 8, '#3a3d44', 0, 9.6, -14, 0.1));        // canopy
    for (const sx of [-10.5, 10.5]) ext.add(cyl(0.35, 0.35, 9.4, '#3a3d44', sx, 4.7, -10.6, 12));
    const nm = plane(17, 3, signTex('MAPLE RIDGE HIGH', '#1f3b5c', '#ffffff', 1024, 180, 'Fredoka')); nm.position.set(0, 18.5, -17.75); ext.add(nm);
    const crest = plane(4, 4, canvasTex(256, 256, (g, w) => { g.fillStyle = '#1f3b5c'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 4, 0, 7); g.fill(); g.fillStyle = '#f2b134'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 40 : 95; g.lineTo(w / 2 + Math.cos(a) * rr, w / 2 + Math.sin(a) * rr); } g.fill(); }), { transparent: true }); crest.position.set(0, 13.8, -17.75); ext.add(crest);
    // steps
    for (let i = 0; i < 3; i++) ext.add(box(16 - i * 1.2, 0.4, 1.6, '#e2ddd2', 0, 0.2 + i * 0.4, -12.6 - i * 1.6 + 3.2, 0.03));
    // planters, trees, benches, bike rack
    for (const sx of [-1, 1]) { for (let k = 0; k < 3; k++) { const x = sx * (18 + k * 14); ext.add(box(6, 1.4, 6, '#b8b2a6', x, 0.7, -14, 0.1), box(5.4, 0.3, 5.4, '#5a3d28', x, 1.45, -14, 0.05)); const t = makeTree(x, -14, 1.0, k + (sx > 0 ? 1 : 0)); t.position.y = 1.4; ext.add(t); } }
    for (const [x, z, ry] of [[-14, -2, 0], [14, -2, 0], [-30, 4, 0.2], [32, 4, -0.2]]) { const b = new THREE.Group(); b.add(box(6, 0.3, 1.8, '#c08a52', 0, 1.6, 0, 0.05), box(6, 1.4, 0.3, '#c08a52', 0, 2.5, -0.8, 0.05), box(0.3, 1.6, 1.6, '#3a3d44', -2.6, 0.8, 0, 0), box(0.3, 1.6, 1.6, '#3a3d44', 2.6, 0.8, 0, 0)); b.position.set(x, 0, z); b.rotation.y = ry; ext.add(b); }
    for (let x = -60; x <= 60; x += 30) if (x) { const t = makeTree(x * 1.3, 30, 1.3, Math.abs(x) % 3); ext.add(t); }
    for (let i = 0; i < 4; i++) { const t = makeTree(-120 + i * 80, -60, 1.6, i); ext.add(t); }
    // flag pole (plain school flag, no real flag)
    ext.add(cyl(0.2, 0.25, 22, '#d8d8dc', -26, 11, 6, 10)); const fl = plane(5, 3, canvasTex(160, 96, (g, w, h) => { g.fillStyle = '#1f3b5c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2b134'; g.fillRect(0, h * 0.4, w, h * 0.2); }), { double: true }); fl.position.set(-23.4, 20, 6); ext.add(fl); W.flag = fl;
    // school bus parked on the road
    const bus = new THREE.Group(); bus.add(box(26, 7, 7.6, '#f2b134', 0, 4.6, 0, 0.5), box(26.2, 0.6, 7.8, '#222', 0, 3.2, 0, 0.05), box(26.2, 0.6, 7.8, '#222', 0, 5.6, 0, 0.05));
    for (let i = 0; i < 8; i++) bus.add(box(2.4, 2.2, 0.1, glass, -10 + i * 2.9, 6.6, 3.85, 0.05));
    for (const x of [-8, 8]) for (const z of [-3.6, 3.6]) { const wh = cyl(1.4, 1.4, 1, '#151515', x, 1.4, z); wh.rotation.x = Math.PI / 2; bus.add(wh); }
    const bt = plane(11, 1.5, signTex('SCHOOL BUS', null, '#111111', 1024, 140, 'Fredoka')); bt.position.set(0, 8.6, 3.82); bus.add(bt);
    bus.position.set(28, 0, 60); bus.visible = false; ext.add(bus);
    // courtyard (side of the school): basketball hoop
    floor(ext, 30, 26, concTex(6, 5, '#c9c2b6'), 0.04, -70, -2);
    const court = new THREE.Group(); court.position.set(-70, 0, -2); ext.add(court);
    court.add(cyl(0.3, 0.3, 11, '#3a3d44', 0, 5.5, -11, 10), box(6, 3.8, 0.3, '#ffffff', 0, 11, -10.6, 0.05), box(2, 1.4, 0.32, '#e63946', 0, 10.4, -10.55, 0.02));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 8, 24), mat('#ff6b1f')); rim.rotation.x = Math.PI / 2; rim.position.set(0, 9.6, -9.4); court.add(rim);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.55, 1.3, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#ffffff', wireframe: true })); net.position.set(0, 8.95, -9.4); court.add(net);
    const lines = new THREE.Mesh(new THREE.RingGeometry(5.6, 5.8, 32, 1, 0, Math.PI), mat('#ffffff')); lines.rotation.x = -Math.PI / 2; lines.position.set(0, 0.06, -9.4); court.add(lines);
    buildTown(ext);
  }
  cars.forEach((c) => ext.add(c));
  const driveCars = () => cars.forEach((c, i) => { c.visible = true; const lane = i % 2 ? 3 : -3; const along = ((rnd(i) * 520 + (i % 2 ? 1 : -1) * T * 22) % 520 + 520) % 520 - 260; if (i < 5) { c.position.set(along, 0, [-70, -70, 190, -200, 190][i] + lane); c.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2; } else { c.position.set([-110, 85, 230, -250, 85][i - 5] + lane, 0, along); c.rotation.y = i % 2 ? 0 : Math.PI; } });
  const ball = prop(sphere(0.6, '#e8742a'), 'ball');

  // ================= HALLWAY =================
  const hall = new THREE.Group(); hall.position.copy(HALL); prop(hall, 'hall');
  const lockerDoorTex = (col) => canvasTex(128, 400, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.25)'; for (const y0 of [24, h - 70]) for (let i = 0; i < 5; i++) g.fillRect(24, y0 + i * 9, w - 48, 4); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, 0, 4, h); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(w - 4, 0, 4, h); g.fillStyle = '#d8d8dc'; g.fillRect(w - 30, h * 0.48, 10, 34); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(w - 28, h * 0.5 + 30, 8, 4); });
  const LOCK = ['#3a7bbf', '#2f8f9d'];
  const lockT = LOCK.map(lockerDoorTex);
  let seanLocker = null;
  {
    floor(hall, 16, 100, tileTex(4, 25), 0.02, 0, -20);
    const glossy = new THREE.Mesh(new THREE.PlaneGeometry(16, 100), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.08, metalness: 0.9, roughness: 0.05 })); glossy.rotation.x = -Math.PI / 2; glossy.position.set(0, 0.03, -20); hall.add(glossy);
    wall(hall, 0.6, 16, 100, '#f1ede4', -8.3, 8, -20); wall(hall, 0.6, 16, 100, '#f1ede4', 8.3, 8, -20);
    wall(hall, 16, 16, 0.6, '#f1ede4', 0, 8, -70);
    const ceil = wall(hall, 17, 0.4, 100, '#fafafa', 0, 16, -20); ceil.receiveShadow = false;
    for (let z = 25; z > -68; z -= 9) hall.add(box(3, 0.1, 6, glow('#fffbe8', 1.3), 0, 15.75, z, 0.02));
    // stripe band over the lockers
    wall(hall, 0.1, 0.6, 100, '#1f3b5c', -7.95, 9.6, -20); wall(hall, 0.1, 0.6, 100, '#1f3b5c', 7.95, 9.6, -20);
    // lockers both sides (2.2 wide along z, 8.6 tall, 2.6 deep)
    for (const sd of [-1, 1]) for (let i = 0; i < 40; i++) {
      const z = 26 - i * 2.3; if (z < -64) break;
      const isSean = sd < 0 && i === 11;   // z = 0.7
      const lx = sd * 6.7;
      if (isSean) {
        // hollow locker with a hinged door
        const L = new THREE.Group(); L.position.set(lx, 0, z); hall.add(L);
        const dark = mat('#1b2330');
        wall(L, 0.2, 8.6, 2.2, dark, sd * 1.3, 4.7, 0); wall(L, 2.6, 0.2, 2.2, dark, 0, 0.5, 0); wall(L, 2.6, 0.2, 2.2, dark, 0, 8.9, 0); wall(L, 2.6, 8.6, 0.1, dark, 0, 4.7, -1.12); wall(L, 2.6, 8.6, 0.1, dark, 0, 4.7, 1.12);
        L.add(box(2.2, 0.12, 2.0, '#2a3446', 0, 6.8, 0, 0.02));
        L.add(box(1.4, 1.0, 0.1, '#e8e2d0', sd * 1.1, 7.6, 0, 0.02)); // photo inside
        const hinge = new THREE.Group(); hinge.position.set(-sd * 1.3, 4.7, -1.1); L.add(hinge);
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 8.6, 2.2), [mat(LOCK[0]), mat(LOCK[0]), mat(LOCK[0]), mat(LOCK[0]), mat(LOCK[0]), mat(LOCK[0])]);
        const face = plane(2.2, 8.6, lockT[0]); face.rotation.y = sd < 0 ? Math.PI / 2 : -Math.PI / 2; face.position.set(-sd * 0.07, 0, 0); door.add(face);
        door.position.set(0, 0, 1.1); door.castShadow = true; hinge.add(door);
        const name = plane(1.2, 0.35, signTex('SEAN', '#ffffff', '#1f3b5c', 256, 80, 'Fredoka')); name.rotation.y = Math.PI / 2; name.position.set(0.075, 2.8, 0); door.add(name);
        seanLocker = { L, hinge };
      } else {
        const b = box(2.6, 8.6, 2.2, LOCK[i % 2], lx, 4.7, z, 0.02); b.castShadow = false; hall.add(b);
        const f = plane(2.15, 8.5, lockT[i % 2]); f.rotation.y = -sd * Math.PI / 2; f.position.set(lx - sd * 1.305, 4.7, z); hall.add(f);
      }
    }
    for (const sd of [-1, 1]) wall(hall, 3, 0.4, 100, '#d6d0c4', sd * 6.7, 0.2, -20);
    // posters on the walls above the lockers
    const poster = (txt, bg, fg, sd, z, wdt = 4, font = 'Fredoka') => { const p = plane(wdt, 2.2, signTex(txt, bg, fg, 512, 280, font)); p.rotation.y = -sd * Math.PI / 2; p.position.set(sd * 7.98, 11.8, z); hall.add(p); };
    poster('BE KIND', '#f2b134', '#1f3b5c', -1, 10); poster('SPIRIT WEEK', '#e63946', '#ffffff', 1, 4, 5); poster('READ MORE', '#2bbd4b', '#ffffff', -1, -12); poster('TRYOUTS FRI', '#3a7bbf', '#ffffff', 1, -18, 5); poster('NO RUNNING', '#ffffff', '#e63946', -1, -30); poster('GO EAGLES', '#1f3b5c', '#f2b134', 1, -34);
    // bright windows at the far end
    hall.add(box(10, 9, 0.2, mat('#d8f0ff', { emissive: '#cfe9ff', emissiveIntensity: 1.1 }), 0, 7, -69.6, 0.02));
    for (const x of [-2.5, 2.5]) hall.add(box(0.4, 9, 0.4, '#f1ede4', x, 7, -69.4, 0));
    hall.add(box(10, 0.4, 0.4, '#f1ede4', 0, 7, -69.4, 0));
    // clock + exit sign
    const ck = plane(2, 2, canvasTex(128, 128, (g, w) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#222'; g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 24); g.moveTo(64, 64); g.lineTo(92, 74); g.stroke(); }), { transparent: true }); ck.rotation.y = -Math.PI / 2; ck.position.set(7.98, 13, 16); hall.add(ck);
  }

  // ================= CLASSROOM =================
  const cls = new THREE.Group(); cls.position.copy(CLASS); prop(cls, 'cls');
  const desks = [];
  {
    floor(cls, 32, 34, rep(canvasTex(128, 128, (g, w) => { g.fillStyle = '#d9b48a'; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 0; y < w; y += 16) g.fillRect(0, y, w, 2); for (let i = 0; i < 8; i++) g.fillRect((i * 37) % w, i * 16, 2, 16); }), 6, 6), 0.02, 0, 1);
    wall(cls, 32, 16, 0.6, '#e8efe6', 0, 8, -16); wall(cls, 0.6, 16, 34, '#e8efe6', -16, 8, 1); wall(cls, 32, 16, 0.6, '#e8efe6', 0, 8, 18);
    // window wall (right): frames with bright glass
    wall(cls, 0.6, 3, 34, '#e8efe6', 16, 1.5, 1); wall(cls, 0.6, 3, 34, '#e8efe6', 16, 14.5, 1);
    for (let z = -14; z <= 16; z += 6) { cls.add(box(0.2, 10, 5.4, mat('#cfeaff', { emissive: '#bfe3ff', emissiveIntensity: 0.9 }), 16.1, 8, z, 0)); cls.add(box(0.7, 10, 0.6, '#ffffff', 16, 8, z + 3, 0)); }
    const ceil = wall(cls, 33, 0.4, 35, '#fafafa', 0, 16, 1); ceil.receiveShadow = false;
    for (const x of [-8, 0, 8]) for (const z of [-8, 2, 12]) cls.add(box(4, 0.1, 3, glow('#fffbe8', 1.2), x, 15.75, z, 0.02));
    // whiteboard
    cls.add(box(18, 7, 0.3, '#ffffff', 0, 8.5, -15.6, 0.05), box(18.6, 0.4, 0.6, '#b8bcc4', 0, 4.8, -15.4, 0.05));
    const wb = plane(17, 6.4, canvasTex(1024, 384, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.font = '600 64px Fredoka'; g.fillStyle = '#1d5fd6'; g.fillText('Ch. 7  Photosynthesis', 60, 90); g.fillStyle = '#333'; g.font = '600 46px Fredoka'; g.fillText('sunlight + water + CO2  →  sugar + O2', 60, 190); g.fillStyle = '#e63946'; g.fillText('Quiz on Friday!', 60, 300); g.strokeStyle = '#2bbd4b'; g.lineWidth = 6; g.beginPath(); g.arc(860, 230, 70, 0, 7); g.stroke(); g.fillStyle = '#f2b134'; g.beginPath(); g.arc(860, 230, 40, 0, 7); g.fill(); })); wb.position.set(0, 8.5, -15.43); cls.add(wb);
    const ck = plane(2.2, 2.2, canvasTex(128, 128, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#222'; g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 22); g.moveTo(64, 64); g.lineTo(40, 80); g.stroke(); }), { transparent: true }); ck.position.set(11, 13, -15.65); cls.add(ck);
    // teacher desk
    cls.add(box(7, 0.4, 3.4, '#8a5a32', -8, 3.4, -10, 0.05), box(6.6, 3.2, 3, '#7a4a25', -8, 1.6, -10, 0.05), box(1.6, 1.2, 1, '#e63946', -9.5, 4.2, -10, 0.2));
    // student desks 4 x 3, facing the board (-z)
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const x = -9 + c * 6, z = -2 + r * 6.5; const d = new THREE.Group(); d.position.set(x, 0, z); cls.add(d);
      d.add(box(3.6, 0.25, 2.4, '#f2e2c4', 0, 3.0, -1.2, 0.05), box(0.25, 2.9, 0.25, '#7a7d86', -1.5, 1.45, -1.2, 0), box(0.25, 2.9, 0.25, '#7a7d86', 1.5, 1.45, -1.2, 0));
      d.add(box(2.4, 0.25, 2.2, '#3a7bbf', 0, 1.9, 0.9, 0.05), box(2.4, 2.4, 0.25, '#3a7bbf', 0, 3.2, 2.0, 0.05), box(0.2, 1.8, 0.2, '#7a7d86', 0, 0.95, 0.9, 0));
      desks.push(V(CLASS.x + x, 0, CLASS.z + z));
    }
  }

  // detention dressing for the classroom: whiteboard + cobwebs
  {
    const db = plane(17, 6.4, canvasTex(1024, 384, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.font = '120px "Luckiest Guy"'; g.textAlign = 'center'; g.fillStyle = '#e02b2b'; g.fillText('DETENTION', w / 2, 140); g.font = '600 52px Fredoka'; g.fillStyle = '#333'; g.fillText('DAY 4,812', w / 2, 225); g.strokeStyle = '#1d5fd6'; g.lineWidth = 6; for (let i = 0; i < 24; i++) { const x = 90 + i * 36; g.beginPath(); if (i % 5 === 4) { g.moveTo(x - 150, 340); g.lineTo(x + 6, 280); } else { g.moveTo(x, 270); g.lineTo(x, 350); } g.stroke(); } }));
    db.position.set(0, 8.5, -15.4); cls.add(db);
    const web = canvasTex(256, 256, (g, w) => { g.clearRect(0, 0, w, w); g.strokeStyle = 'rgba(245,245,245,0.85)'; g.lineWidth = 2.2; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w, Math.sin(a) * w); g.stroke(); } for (let r = 30; r < w; r += 34) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; const rr = r * (i % 2 ? 0.9 : 1); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); } });
    for (const [x, y, z, ry, rz] of [[-15.6, 15.6, -15.6, 0.785, Math.PI], [15.6, 15.6, -15.6, -0.785, -Math.PI / 2], [-15.6, 0.4, -15.6, 0.785, Math.PI / 2]]) { const p = plane(6, 6, web, { transparent: true, double: true }); p.position.set(x, y, z); p.rotation.set(0, ry, rz); cls.add(p); }
  }

  // ================= MAIN STREET extras: school bell, start line, banner, welcome sign, bush =================
  {
    const tw = new THREE.Group(); tw.position.set(0, 24, -20); ext.add(tw);
    tw.add(box(6, 0.6, 6, '#e9e4da', 0, 0.3, 0, 0.1));
    for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) tw.add(box(0.6, 5.4, 0.6, '#e9e4da', x, 3, z, 0.05));
    tw.add(box(6.6, 0.8, 6.6, '#c0392b', 0, 5.9, 0, 0.1));
    const rf = new THREE.Mesh(new THREE.ConeGeometry(4.8, 3.4, 4), mat('#c0392b')); rf.rotation.y = Math.PI / 4; rf.position.y = 8; tw.add(rf);
    const piv = new THREE.Group(); piv.position.y = 5.4; tw.add(piv);
    piv.add(cyl(0.9, 1.7, 2.4, mat('#f2b134', { metalness: 0.85, roughness: 0.25 }), 0, -1.4, 0, 20), sphere(0.4, '#8a6a1a', 0, -2.7, 0));
    W.bell = piv;
    // start line + banner
    const chk = canvasTex(64, 256, (g, w, h) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); } });
    const sl = plane(2, 14, chk); sl.rotation.x = -Math.PI / 2; sl.position.set(-54, 0.09, 60); ext.add(sl);
    for (const z of [49.8, 70.2]) ext.add(box(0.6, 13, 0.6, '#f4f4f0', -54, 6.5, z, 0.05));
    const ban = plane(20.4, 3, signTex('FIRST BELL RACE', '#e63946', '#ffffff', 1024, 180, 'Luckiest Guy'), { double: true }); ban.rotation.y = Math.PI / 2; ban.position.set(-54, 11.5, 60); ext.add(ban);
    // welcome sign across the street
    const ws = new THREE.Group(); ws.add(box(0.7, 9, 0.7, '#55585e', -6, 4.5, 0, 0), box(0.7, 9, 0.7, '#55585e', 6, 4.5, 0, 0), box(17, 6.6, 0.5, '#f4f4f0', 0, 11, 0, 0.1));
    const wt = plane(16, 6, canvasTex(1024, 384, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3bb4ff'); gr.addColorStop(1, '#7b2bd1'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.font = '600 60px Fredoka'; g.fillStyle = '#fff'; g.fillText('WELCOME TO', w / 2, 90); g.font = '170px "Luckiest Guy"'; g.lineWidth = 18; g.strokeStyle = '#111'; g.lineJoin = 'round'; g.strokeText('WHIP TOWN', w / 2, 270); g.fillStyle = '#ffe14d'; g.fillText('WHIP TOWN', w / 2, 270); g.font = '600 40px Fredoka'; g.fillStyle = '#fff'; g.fillText('pop. everybody', w / 2, 345); }));
    wt.position.set(0, 11, -0.27); wt.rotation.y = Math.PI; ws.add(wt); ws.position.set(-50, 0, 76); ext.add(ws);
    // the bush Sean's cart rolls into
    const bush = new THREE.Group(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; bush.add(sphere(1.5 + rnd(i) * 0.7, ['#3fbf4a', '#2fa64a', '#56d15e'][i % 3], Math.cos(a) * 1.4, 1.6 + rnd(i + 4) * 1.4, Math.sin(a) * 1.2)); } bush.add(sphere(2.2, '#3fbf4a', 0, 2.6, 0));
    bush.position.set(-77, 0, 47.5); ext.add(bush); W.bush = bush;
  }

  // ================= PRINCIPAL'S OFFICE =================
  const office = new THREE.Group(); office.position.copy(OFFICE); prop(office, 'office');
  const odoor = new THREE.Group();
  {
    floor(office, 26, 26, rep(canvasTex(128, 128, (g, w) => { g.fillStyle = '#2f6b6b'; g.fillRect(0, 0, w, w); let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'; g.fillRect(r() * w, r() * w, 2, 2); } }), 6, 6), 0.02, 0, 0);
    wall(office, 26, 16, 0.6, '#efe6cf', 0, 8, -12.5); wall(office, 0.6, 16, 26, '#efe6cf', -12.5, 8, 0); wall(office, 0.6, 16, 26, '#efe6cf', 12.5, 8, 0);
    for (const [w2, x] of [[9.5, -7.75], [9.5, 7.75]]) wall(office, w2, 16, 0.6, '#efe6cf', x, 8, 12.5);
    wall(office, 6, 6.5, 0.6, '#efe6cf', 0, 12.75, 12.5);
    wall(office, 25, 3, 0.2, '#8a5a32', 0, 1.5, -12.1); wall(office, 0.2, 3, 25, '#8a5a32', -12.1, 1.5, 0); wall(office, 0.2, 3, 25, '#8a5a32', 12.1, 1.5, 0);
    const ceil = wall(office, 27, 0.4, 27, '#fafafa', 0, 16, 0); ceil.receiveShadow = false;
    for (const x of [-5, 5]) for (const z of [-5, 5]) office.add(box(4, 0.1, 3, glow('#fffbe8', 1.2), x, 15.75, z, 0.02));
    // window with blinds behind the desk
    office.add(box(10, 6, 0.2, mat('#cfeaff', { emissive: '#bfe3ff', emissiveIntensity: 1.0 }), 0, 9, -12.15, 0));
    for (let i = 0; i < 12; i++) office.add(box(10.2, 0.14, 0.3, '#f4f4f0', 0, 6.3 + i * 0.5, -11.95, 0.02));
    // made-up framed certificates
    for (const [x, t] of [[-8, 'GREAT JOB'], [8, 'TOP SCHOOL']]) { office.add(box(3.6, 2.8, 0.2, '#8a5a32', x, 9, -12.05, 0.05)); const c = plane(3.1, 2.3, signTex(t, '#fffbe8', '#1f3b5c', 512, 380, 'Fredoka')); c.position.set(x, 9, -11.9); office.add(c); }
    // bookshelf + plant
    office.add(box(2.4, 10, 6, '#7a4a25', -11, 5, -4, 0.05)); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) office.add(box(1.4, 1.6, 0.5, ['#e63946', '#3a7bbf', '#f2b134', '#2bbd4b'][(r + k) % 4], -10.6, 1.4 + r * 2.4, -6.3 + k * 0.9, 0.03));
    office.add(cyl(1.0, 0.8, 1.6, '#c9a074', 10, 0.8, -10, 12), box(2.2, 3, 2.2, '#3faa4a', 10, 3.0, -10, 0.8));
    // the desk
    office.add(box(10, 0.45, 3.8, '#6a3f22', 0, 3.4, -6, 0.06), box(9.6, 3.2, 3.4, '#5a3418', 0, 1.6, -6, 0.05));
    const np = plane(4, 0.9, signTex('PRINCIPAL', '#1f3b5c', '#ffe14d', 512, 110, 'Fredoka')); np.position.set(0, 2.6, -4.28); office.add(np);
    office.add(box(1.8, 0.5, 1.3, '#f4f1e6', -3, 3.85, -6, 0.02), box(1.8, 0.35, 1.3, '#efe9da', -3, 4.2, -6.1, 0.02), cyl(0.35, 0.3, 0.8, '#ffffff', 3.4, 4.0, -6.3, 12));
    // big chair
    office.add(box(3.4, 0.6, 3, '#2a2a2e', 0, 1.7, -8.8, 0.2), box(3.4, 5.4, 0.6, '#2a2a2e', 0, 4.4, -10.2, 0.3));
    // door (hinged) in the front wall
    odoor.position.set(-3, 0, 12.5); office.add(odoor);
    const dp = box(6, 9.5, 0.4, '#a0703f', 3, 4.75, 0, 0.05); odoor.add(dp);
    const dg = plane(3, 1, signTex('PRINCIPAL', '#ffffff', '#1f3b5c', 512, 160, 'Fredoka')); dg.position.set(3, 6.5, -0.22); dg.rotation.y = Math.PI; odoor.add(dg);
    odoor.add(sphere(0.3, '#e8c34a', 5.3, 4.6, -0.3));
  }

  // ================= WHIPS: toy cars that pop to full size =================
  const glassM = new THREE.MeshStandardMaterial({ color: '#9ad7ff', metalness: 0.5, roughness: 0.1, transparent: true, opacity: 0.5 });
  const wheel = (r, w2, rim, spokes = 5) => { const g = new THREE.Group(); const t2 = cyl(r, r, w2, '#151515', 0, 0, 0, 20); t2.rotation.z = Math.PI / 2; g.add(t2); const hb = cyl(r * 0.3, r * 0.3, w2 + 0.1, rim, 0, 0, 0, 12); hb.rotation.z = Math.PI / 2; g.add(hb); for (let k = 0; k < spokes; k++) { const sp = box(w2 + 0.06, r * 1.45, 0.16, rim, 0, 0, 0, 0.02); sp.rotation.x = k * Math.PI / spokes; g.add(sp); } g.userData.r = r; return g; };
  const makeWhip = (kind, col) => {
    const g = new THREE.Group(); const wheels = []; const M = { metalness: 0.45, roughness: 0.3 };
    const cm = typeof col === 'string' ? mat(col, M) : col;
    const addW = (x, y, z, r, w2, rim) => { const wh = wheel(r, w2, rim); wh.position.set(x, y, z); g.add(wh); wheels.push(wh); };
    const lights = new THREE.MeshStandardMaterial({ color: '#fff8b0', emissive: '#fff3a0', emissiveIntensity: 0.6 });
    const hl2 = (y, z, sx = 1.4, w2 = 0.9) => g.add(box(w2, 0.32, 0.12, lights, -sx, y, z, 0.05), box(w2, 0.32, 0.12, lights, sx, y, z, 0.05));
    let seat = V(0, 1.2, -0.5), len = 8.4;
    if (kind === 'car') {
      g.add(box(4.2, 1.2, 8.4, cm, 0, 1.3, 0, 0.4), box(3.6, 1.15, 3.8, cm, 0, 2.45, -0.6, 0.45));
      const ws = box(3.4, 0.95, 0.12, glassM, 0, 2.45, 1.32, 0.04); ws.rotation.x = -0.45; g.add(ws); g.add(box(3.7, 0.8, 3.0, glassM, 0, 2.5, -0.7, 0.05));
      for (const [x, z] of [[-2.05, 2.7], [2.05, 2.7], [-2.05, -2.7], [2.05, -2.7]]) addW(x, 0.85, z, 0.85, 0.6, '#d8d8dc');
      hl2(1.45, 4.21); g.add(box(4.0, 0.3, 0.6, '#222', 0, 0.9, 4.1, 0.05), box(4.0, 0.3, 0.6, '#222', 0, 0.9, -4.1, 0.05));
    } else if (kind === 'truck') {
      g.add(box(4.4, 1.6, 8.8, cm, 0, 2.9, 0, 0.4), box(3.9, 1.7, 3.8, cm, 0, 4.5, -0.3, 0.45), box(3.95, 1.1, 3.0, glassM, 0, 4.6, -0.3, 0.05));
      const ws = box(3.6, 1.2, 0.12, glassM, 0, 4.5, 1.6, 0.04); ws.rotation.x = -0.35; g.add(ws);
      for (const [x, z] of [[-2.4, 2.9], [2.4, 2.9], [-2.4, -2.9], [2.4, -2.9]]) addW(x, 1.45, z, 1.45, 1.1, '#f2b134');
      g.add(box(4.6, 0.4, 0.5, '#d8d8dc', 0, 2.2, 4.5, 0.1)); hl2(3.0, 4.41); for (const x of [-1.2, -0.4, 0.4, 1.2]) g.add(box(0.5, 0.3, 0.3, '#ffcc22', x, 5.5, 1.4, 0.05));
    } else if (kind === 'sport') {
      g.add(box(4.5, 1.0, 9.2, cm, 0, 1.05, 0, 0.45));
      const nose = box(4.3, 0.55, 3.2, cm, 0, 1.55, 2.7, 0.25); nose.rotation.x = 0.12; g.add(nose);
      g.add(box(4.3, 0.7, 2.6, cm, 0, 1.75, -3.0, 0.3), box(1.2, 0.6, 1.2, '#111', 0, 1.9, -0.4, 0.2));
      const ws = box(3.6, 0.8, 0.1, glassM, 0, 2.15, 0.9, 0.04); ws.rotation.x = -0.75; g.add(ws);
      for (const x of [-1.6, 1.6]) g.add(box(0.25, 1.0, 0.4, '#111', x, 2.5, -4.1, 0.05)); g.add(box(4.8, 0.2, 1.3, cm, 0, 3.05, -4.2, 0.08));
      for (const [x, z, r] of [[-2.15, 2.9, 0.8], [2.15, 2.9, 0.8], [-2.2, -2.9, 0.95], [2.2, -2.9, 0.95]]) addW(x, r, z, r, 0.75, cm);
      hl2(1.45, 4.62, 1.5, 1.0); seat = V(0, 1.05, -0.5); len = 9.2;
      for (const x of [-0.9, 0.9]) g.add(cyl(0.22, 0.22, 0.5, '#666', x, 0.8, -4.7, 10).rotateX(Math.PI / 2));
    } else if (kind === 'van') {
      g.add(box(4.6, 2.2, 9.8, cm, 0, 1.9, 0, 0.5), box(4.6, 0.55, 8.6, cm, 0, 7.15, -0.5, 0.25));
      const hood = box(4.5, 0.9, 1.6, cm, 0, 3.2, 4.0, 0.3); hood.rotation.x = 0.35; g.add(hood);
      for (const [x, z] of [[-2.15, 3.6], [2.15, 3.6], [-2.15, -4.6], [2.15, -4.6], [-2.15, -0.6], [2.15, -0.6]]) g.add(box(0.35, 4.1, 0.4, cm, x, 4.9, z, 0.05));
      const ws = box(4.2, 3.9, 0.1, glassM, 0, 4.9, 3.75, 0.04); ws.rotation.x = -0.2; g.add(ws);
      g.add(box(0.1, 3.9, 3.8, glassM, -2.2, 4.9, -2.6, 0.02), box(0.1, 3.9, 3.8, glassM, 2.2, 4.9, -2.6, 0.02), box(0.1, 3.9, 3.8, glassM, -2.2, 4.9, 1.5, 0.02), box(4.3, 3.9, 0.1, glassM, 0, 4.9, -4.75, 0.02));
      for (const [x, z] of [[-2.15, 3.0], [2.15, 3.0], [-2.15, -3.2], [2.15, -3.2]]) addW(x, 0.9, z, 0.9, 0.6, '#c8c8cc');
      hl2(2.0, 4.92, 1.5, 1.0);
      const stk = plane(3.8, 0.95, canvasTex(760, 190, (c, w2, h2) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w2, h2); c.strokeStyle = '#e63946'; c.lineWidth = 10; c.strokeRect(5, 5, w2 - 10, h2 - 10); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '62px "Luckiest Guy"'; c.fillStyle = '#1f3b5c'; c.fillText("WORLD'S OKAYEST", w2 / 2, 66); c.fillStyle = '#e63946'; c.fillText('TEACHER', w2 / 2, 136); }));
      stk.position.set(0, 2.1, -4.92); stk.rotation.y = Math.PI; g.add(stk);
      seat = V(1.0, 2.55, 1.6); len = 9.8;
    } else if (kind === 'conv') {
      g.add(box(4.4, 1.45, 8.8, cm, 0, 1.35, 0, 0.55));
      g.add(box(3.4, 0.6, 1.3, '#ffffff', 0, 2.1, -2.6, 0.2), box(1.4, 1.3, 0.4, '#ffffff', 0.95, 2.5, -1.0, 0.15), box(1.4, 1.3, 0.4, '#ffffff', -0.95, 2.5, -1.0, 0.15));
      const ws = box(3.8, 1.0, 0.1, glassM, 0, 2.55, 1.6, 0.04); ws.rotation.x = -0.5; g.add(ws);
      for (const x of [-2.0, 2.0]) g.add(box(0.35, 0.9, 1.6, cm, x, 2.2, -4.0, 0.15));
      for (const [x, z] of [[-2.05, 2.8], [2.05, 2.8], [-2.05, -2.8], [2.05, -2.8]]) addW(x, 0.85, z, 0.85, 0.55, '#ffffff');
      hl2(1.5, 4.41); g.add(box(4.2, 0.3, 0.5, '#f4f4f0', 0, 0.85, 4.3, 0.1)); seat = V(0.95, 1.45, -0.2);
    }
    g.userData = { wheels, lights, seat, len, kind };
    return g;
  };
  const makeCart = () => {
    const g = new THREE.Group(); const chrome = mat('#d0d4da', { metalness: 0.85, roughness: 0.25 });
    const wire = canvasTex(64, 64, (c, w2) => { c.clearRect(0, 0, w2, w2); c.strokeStyle = '#d8dde4'; c.lineWidth = 7; c.strokeRect(0, 0, w2, w2); });
    const panel = (w2, h2, x, y, z, ry, rx = 0) => { const t2 = wire.clone(); t2.wrapS = t2.wrapT = THREE.RepeatWrapping; t2.repeat.set(Math.round(w2 / 0.32), Math.round(h2 / 0.32)); t2.needsUpdate = true; const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), new THREE.MeshStandardMaterial({ map: t2, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.3 })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.castShadow = true; g.add(m); };
    panel(3.8, 1.8, -1.4, 2.9, 0, Math.PI / 2); panel(3.8, 1.8, 1.4, 2.9, 0, Math.PI / 2); panel(2.8, 1.8, 0, 2.9, 1.9, 0); panel(2.8, 1.8, 0, 2.9, -1.9, 0); panel(2.8, 3.8, 0, 2.0, 0, 0, -Math.PI / 2);
    for (const [x, z, w2, d2] of [[-1.4, 0, 0.12, 3.9], [1.4, 0, 0.12, 3.9], [0, 1.9, 2.9, 0.12], [0, -1.9, 2.9, 0.12]]) g.add(box(w2, 0.12, d2, chrome, x, 3.8, z, 0.02), box(w2, 0.1, d2, chrome, x, 2.0, z, 0.02));
    for (const [x, z] of [[-1.2, 1.6], [1.2, 1.6], [-1.2, -1.6], [1.2, -1.6]]) g.add(box(0.12, 1.5, 0.12, chrome, x, 1.25, z, 0.02));
    g.add(box(2.6, 0.08, 3.4, chrome, 0, 0.75, 0, 0.02));
    for (const x of [-1.2, 1.2]) { const b = box(0.12, 0.12, 0.9, chrome, x, 4.05, -2.3, 0.02); b.rotation.x = 0.5; g.add(b); }
    g.add(box(3.0, 0.3, 0.3, '#e63946', 0, 4.3, -2.65, 0.1));
    const wheels = []; let bad = null;
    for (const [x, z] of [[-1.2, 1.6], [1.2, 1.6], [-1.2, -1.6], [1.2, -1.6]]) { const sw = new THREE.Group(); sw.position.set(x, 0.32, z); const wh = wheel(0.32, 0.25, '#888', 3); sw.add(wh); g.add(sw); wheels.push(wh); if (x > 0 && z > 0) bad = sw; }
    g.userData = { wheels, bad, len: 4 };
    return g;
  };
  const LINE_DEF = [['car', '#e63946'], ['truck', '#3a7bbf'], ['car', '#7cc94a'], ['sport', mat('#f2c230', { metalness: 0.9, roughness: 0.22, emissive: '#5a3d00', emissiveIntensity: 0.35 })], ['van', '#d9cdb4'], ['conv', '#ff7ac8'], ['car', '#f2b134'], ['truck', '#a35bff']];
  const whips = LINE_DEF.map(([k, c]) => prop(makeWhip(k, c)));
  const cart = prop(makeCart(), 'cart');
  // Bob's whip: his green wheelie bin, on big wheels, with a jet engine strapped to the back
  const jet = prop(new THREE.Group(), 'jet');
  const flame = new THREE.Group();
  {
    const bm2 = mat('#2e7a4c'); const bin = new THREE.Group(); bin.scale.set(1.35, 1.12, 1.3); bin.position.y = 0.6; jet.add(bin);
    bin.add(box(4.4, 0.2, 3.4, bm2, 0, 0.6, 0, 0.02));
    bin.add(box(4.4, 3.8, 0.18, bm2, 0, 2.0, 1.62, 0.04), box(4.4, 3.8, 0.18, bm2, 0, 2.0, -1.62, 0.04), box(0.18, 3.8, 3.4, bm2, 2.12, 2.0, 0, 0.04), box(0.18, 3.8, 3.4, bm2, -2.12, 2.0, 0, 0.04));
    bin.add(box(4.6, 0.22, 0.3, '#24603b', 0, 3.85, 1.7, 0.05));
    const hinge = new THREE.Group(); hinge.position.set(0, 3.95, -1.7); hinge.add(box(4.6, 0.22, 3.6, '#256b42', 0, 0, 1.8, 0.06)); bin.add(hinge); jet.userData.hinge = hinge;
    const tag = plane(3.6, 1.8, canvasTex(512, 256, (g, w, h) => { g.lineJoin = 'round'; g.font = '130px "Luckiest Guy"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 26; g.strokeStyle = '#111'; g.strokeText('NOVA', w / 2, h / 2); g.fillStyle = '#5fe08a'; g.fillText('NOVA', w / 2, h / 2); }), { transparent: true }); tag.position.set(0, 2.3, 1.73); bin.add(tag);
    const ws = []; for (const [x, z] of [[-3.35, 1.4], [3.35, 1.4], [-3.35, -1.4], [3.35, -1.4]]) { const wh = wheel(1.0, 0.8, '#e63946', 4); wh.position.set(x, 1.0, z); jet.add(wh); ws.push(wh); }
    for (const z of [1.4, -1.4]) { const ax = box(6.2, 0.3, 0.3, '#333', 0, 1.0, z, 0.05); jet.add(ax); }
    // jet engine
    const eng = new THREE.Group(); eng.position.set(0, 3.0, -4.0); jet.add(eng);
    const metal = mat('#a9adb5', { metalness: 0.85, roughness: 0.25 });
    const body = cyl(1.05, 1.05, 3.4, metal, 0, 0, 0, 24); body.rotation.x = Math.PI / 2; eng.add(body);
    const ring = cyl(1.2, 1.2, 0.5, '#e63946', 0, 0, 1.6, 24); ring.rotation.x = Math.PI / 2; eng.add(ring);
    const intake = cyl(0.85, 0.85, 0.1, '#222', 0, 0, 1.86, 24); intake.rotation.x = Math.PI / 2; eng.add(intake);
    const fan = new THREE.Group(); fan.position.z = 1.9; eng.add(fan); for (let k = 0; k < 6; k++) { const bl = box(0.18, 1.5, 0.05, '#c8ccd2', 0, 0, 0, 0.02); bl.rotation.z = k * Math.PI / 6; fan.add(bl); } jet.userData.fan = fan;
    const nz = cyl(0.95, 0.7, 1.2, '#55585e', 0, 0, -2.3, 20); nz.rotation.x = Math.PI / 2; eng.add(nz);
    for (const x of [-1.0, 1.0]) eng.add(box(0.3, 1.6, 0.4, '#555', x * 0.9, -1.2, 0.8, 0.05));
    eng.add(box(0.3, 0.3, 3.2, '#ffcc22', 0, 1.06, 0, 0.05));
    const fo = new THREE.Mesh(new THREE.ConeGeometry(0.8, 4, 16), new THREE.MeshStandardMaterial({ color: '#ff8a1f', emissive: '#ff6a00', emissiveIntensity: 2.2, transparent: true, opacity: 0.85 })); fo.rotation.x = -Math.PI / 2; fo.position.z = -2;
    const fi = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3, 16), new THREE.MeshStandardMaterial({ color: '#fff3a0', emissive: '#ffe14d', emissiveIntensity: 2.5, transparent: true, opacity: 0.95 })); fi.rotation.x = -Math.PI / 2; fi.position.z = -1.5;
    flame.add(fo, fi); flame.position.z = -2.9; eng.add(flame);
    jet.userData.wheels = ws;
  }
  const puffs = []; for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: '#e8e2d8', transparent: true, opacity: 0.8, roughness: 1 })); prop(m); puffs.push(m); }
  let puffI = 0;
  const puff = (p, r, a, col = '#ece6dc') => { if (a <= 0) return; const m = puffs[puffI++ % puffs.length]; m.visible = true; m.position.copy(p); m.scale.setScalar(r); m.material.opacity = clamp(a); m.material.color.set(col); };
  const tumble = prop(new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), new THREE.MeshStandardMaterial({ color: '#a07a44', wireframe: true })), 'tumble');

  const sandwich = hold(new THREE.Group(), 'sandwich'); // half-eaten: a bite taken out of one corner
  for (const [w2, d2, x, z] of [[0.7, 0.8, -0.15, 0], [0.3, 0.42, 0.35, -0.19]]) sandwich.add(box(w2, 0.18, d2, '#e8c48a', x, 0, z, 0.05), box(w2 + 0.04, 0.08, d2 + 0.04, '#7cc94a', x, 0.12, z, 0.02), box(w2, 0.1, d2, '#c9564a', x, 0.2, z, 0.02), box(w2, 0.18, d2, '#e8c48a', x, 0.32, z, 0.05));
  sandwich.add(box(0.16, 0.06, 0.12, '#6a5a3a', -0.3, 0.42, 0.2, 0.02), box(0.1, 0.05, 0.1, '#6a5a3a', 0.05, 0.42, -0.1, 0.02));
  sandwich.scale.setScalar(1.4);
  const smudge = hold(new THREE.Group(), 'smudge');
  smudge.add(box(0.26, 0.08, 0.04, '#7cc94a', -0.22, 0.95, 0.63, 0.02), box(0.14, 0.14, 0.04, '#c9564a', 0.3, 0.5, 0.63, 0.04), box(0.18, 0.06, 0.04, '#e8c48a', 0.05, 0.28, 0.63, 0.02), box(0.08, 0.08, 0.04, '#e8c48a', -0.36, 0.42, 0.63, 0.02));
  const flag = hold(new THREE.Group(), 'flag');
  flag.add(cyl(0.06, 0.06, 3.4, '#ddd', 0, 1.2, 0, 8)); { const f = plane(2.2, 1.5, canvasTex(160, 108, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * w / 6, y * h / 4, w / 6, h / 4); } }), { double: true }); f.position.set(1.15, 2.2, 0); flag.add(f); flag.userData.cloth = f; }
  const coffee = hold(new THREE.Group(), 'coffee'); coffee.add(cyl(0.3, 0.22, 0.75, '#ffffff', 0, 0, 0, 12), cyl(0.32, 0.32, 0.12, '#5a3418', 0, 0.42, 0, 12), cyl(0.31, 0.27, 0.28, '#c08a52', 0, -0.02, 0, 12));
  const leaves = hold(new THREE.Group(), 'leaves'); for (let i = 0; i < 7; i++) { const l = box(0.45, 0.08, 0.3, ['#3fbf4a', '#2fa64a', '#56d15e'][i % 3], Math.cos(i * 2.1) * 0.5, 0.05 * i, Math.sin(i * 2.1) * 0.5, 0.02); l.rotation.set(rnd(i) - 0.5, i, rnd(i + 3) - 0.5); leaves.add(l); }
  const papers = []; for (let i = 0; i < 14; i++) { const p = box(0.9, 0.03, 1.2, i % 3 ? '#f4f1e6' : '#dfe8f4', 0, 0, 0, 0.005); prop(p); papers.push(p); }
  const paperHead = hold(box(1.0, 0.03, 1.3, '#f4f1e6', 0, 0, 0, 0.005), 'paperHead');

  // ---------------- cast ----------------
  const shirts = ['#2bbd4b', '#ff8fa8', '#3bb4ff', '#f2b134', '#a35bff', '#ff6b3b', '#20c9b0', '#e8e8e8', '#e63946', '#5b6bff', '#f4f1e6', '#1f3b5c'];
  const pants = ['#2d3a6a', '#333', '#5a3a22', '#1f4d2b', '#4a4a5a', '#8a8a8c'];
  const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#5c3a21', '#6b4026'];
  const hairs = ['messy', 'spiky', 'long', 'slick', 'buzz', 'bun', 'fade', 'afro', 'twists', 'wavy', 'coils'];
  const hairCols = ['#2b1a10', '#5a3418', '#e8c34a', '#151515', '#b5522a', '#7a4a25'];
  const C = {
    sean: new Char(SEAN_OUTFITS.jeans),
    bob: new Char({ ...BOB, sign: null, bindle: false }),
    amara: new Char({ skin: '#8d5a3b', shirt: '#f6c1cf', decal: 'cardigan', pants: '#3d5a80', hair: 'long', hairColor: '#1a1210', shoes: '#ffffff', earrings: true, faceStyle: 'toon', expr: 'smile' }),
    teacher: new Char({ skin: '#f1c27d', shirt: '#a8d4ff', decal: 'vest', pants: '#5a4a3a', hair: 'bun', hairColor: '#8a8a8a', shoes: '#5a3a22', glasses: true, expr: 'smile' }),
    kid: new Char({ skin: '#e0ac69', shirt: '#ff6b3b', decal: 'star', pants: '#2d3a6a', hair: 'spiky', hairColor: '#2b1a10', shoes: '#ffffff', backpack: '#2bbd4b', expr: 'smile' }),
    rich: new Char({ skin: '#f1c27d', shirt: '#f2c230', decal: 'polo', pants: '#f4f1e6', hair: 'slick', hairColor: '#e8c34a', shoes: '#ffffff', shades: true, chain: true, expr: 'smug' }),
    principal: new Char({ skin: '#8d5524', shirt: '#2f3a50', decal: 'suit', pants: '#2f3a50', hair: 'buzz', hairColor: '#9a9a9a', shoes: '#222', glasses: true, expr: 'neutral' }),
    oldkid: new Char({ skin: '#e0ac69', shirt: '#3bb4ff', decal: 'star', pants: '#2d3a6a', hair: 'messy', hairColor: '#5a3418', shoes: '#ffffff', old: 1, expr: 'sad' }),
  };
  const npcs = [];
  for (let i = 0; i < 26; i++) npcs.push(new Char({ skin: skins[i % 7], shirt: shirts[i % 12], pants: pants[i % 6], hair: hairs[(i * 7) % 11], hairColor: hairCols[(i * 5) % 6], shoes: ['#ffffff', '#222', '#e63946'][i % 3], decal: ['star', 'hoodie', null, 'polo', 'stripes'][i % 5], backpack: i % 3 === 0 ? ['#2bbd4b', '#3a7bbf', '#f2b134', '#e63946'][i % 4] : undefined, cap: i === 1 ? '#e63946' : undefined, shades: i === 2, expr: ['smile', 'happy', 'grin', 'smile'][i % 4] }));
  const allChars = [...Object.values(C), ...npcs];
  allChars.forEach((c) => scene.add(c.group));
  // the line-up on main street: owner + whip, west to east
  const PZ = 65.5, LANE = 59;
  const LINE = [npcs[0], npcs[1], npcs[2], C.rich, C.teacher, C.amara, npcs[3], npcs[4]].map((c, i) => ({ c, car: whips[i], x: -80 + i * 12 }));
  const SEANX = 18;

  // ---------------- helpers ----------------
  let T = 0, shake = 0, OV = [];
  const used = new Set();
  const camSet = (p, t, fov = 50, roll = 0) => { cam.position.copy(p); cam.fov = fov; cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(t); cam.updateProjectionMatrix(); cam.userData.target = t.clone(); };
  const camLerp = (a, b, k) => camSet(a[0].clone().lerp(b[0], k), a[1].clone().lerp(b[1], k), lerp(a[2] ?? 50, b[2] ?? 50, k), lerp(a[3] || 0, b[3] || 0, k));
  const put = (c, p, yaw = 0) => { used.add(c); c.group.visible = true; c.group.position.copy(p); c.baseY = p.y; c.group.rotation.set(0, yaw, 0, 'YXZ'); return c.s; };
  const sitAt = (c, p, yaw, seatY = 1.95) => { const s = put(c, V(p.x, seatY - 2 + 0.55, p.z), yaw); s.legs = [-Math.PI / 2, -Math.PI / 2]; return s; };
  const attach = (o, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (o.parent !== parent) parent.add(o); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.visible = true; };
  const toScreen = (v) => { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W_OUT, (-p.y * 0.5 + 0.5) * H_OUT, p.z]; };
  const w = (S, word, nth = 0) => { let n = 0; for (const x of S.words) { if (x.w.toLowerCase().replace(/[^a-z0-9'-]/g, '') === word) { if (n === nth) return x.s - S.start; n++; } } return 0; };
  const ov = (fn) => OV.push(fn);
  const txt = (s, x, y, size, fill, stroke = '#000', lw = 0.18, align = 'center', font = 'Luckiest Guy') => { X.font = `${size}px "${font}"`; X.textAlign = align; X.textBaseline = 'middle'; X.lineJoin = 'round'; X.lineWidth = size * lw; X.strokeStyle = stroke; X.strokeText(s, x, y); X.fillStyle = fill; X.fillText(s, x, y); };
  const pill = (t2, x, y, p, bg = '#ff2d3d', fg = '#fff', size = 84) => ov(() => {
    if (p <= 0) return; const s = easeBack(clamp(p * 3)); X.save(); X.translate(x, y); X.scale(s, s); X.rotate(-0.04);
    X.font = `${size}px "Luckiest Guy"`; const tw = X.measureText(t2).width; const h = size * 1.35;
    X.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(X, -tw / 2 - 18, -h / 2 + 10, tw + 52, h, h / 2); X.fill();
    X.fillStyle = bg; roundRect(X, -tw / 2 - 26, -h / 2, tw + 52, h, h / 2); X.fill(); X.lineWidth = 8; X.strokeStyle = '#fff'; X.stroke();
    X.fillStyle = fg; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(t2, 0, size * 0.08); X.restore();
  });
  const bigText = (t2, x, y, p, fill = '#ffe14d', size = 150, rot = -0.06) => ov(() => { if (p <= 0) return; const s = easeBack(clamp(p * 3)); X.save(); X.translate(x, y); X.scale(s, s); X.rotate(rot); txt(t2, 0, 0, size, fill, '#000', 0.2); X.restore(); });
  const sparkle = (x, y, r, t, col = '#fff6b0') => ov(() => { X.save(); X.translate(x, y); X.rotate(t * 2); const s = r * (0.6 + 0.4 * Math.sin(t * 9)); X.fillStyle = col; X.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? s * 0.22 : s; const a = i * Math.PI / 4; X.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } X.fill(); X.restore(); });
  const tint = (col, a) => ov(() => { if (a <= 0) return; X.fillStyle = col; X.globalAlpha = a; X.fillRect(0, 0, W_OUT, H_OUT); X.globalAlpha = 1; });
  const vignette = (a = 0.5, col = '0,0,0') => ov(() => { const g = X.createRadialGradient(W_OUT / 2, H_OUT / 2, H_OUT * 0.2, W_OUT / 2, H_OUT / 2, H_OUT * 0.65); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${a})`); X.fillStyle = g; X.fillRect(0, 0, W_OUT, H_OUT); });
  const confetti = (p, n = 90) => ov(() => { if (p <= 0) return; for (let i = 0; i < n; i++) { const x = rnd(i) * W_OUT + Math.sin(T * 3 + i) * 30, y = ((rnd(i + 3) * H_OUT * 0.5 + p * 1400 + i * 7) % (H_OUT + 100)) - 50; X.save(); X.translate(x, y); X.rotate(T * 4 + i); X.fillStyle = ['#ff4fa0', '#ffd23b', '#3bb4ff', '#7dff7a', '#ffffff', '#ff8a1f'][i % 6]; X.fillRect(-12, -6, 24, 12); X.restore(); } });
  const hearts = (x, y) => ov(() => { X.save(); for (let i = 0; i < 6; i++) { const k = ((T * 0.5 + i / 6) % 1); X.globalAlpha = 1 - k; txt('♥', x + Math.sin(k * 5 + i * 2) * 160, y - k * 420, 70 + (i % 3) * 20, '#ff4fa0', '#fff', 0.08, 'center', 'sans-serif'); } X.restore(); });
  const stars = (x, y) => ov(() => { for (let i = 0; i < 4; i++) { const a = T * 5 + i * Math.PI / 2; X.save(); X.translate(x + Math.cos(a) * 110, y + Math.sin(a) * 30); X.rotate(T * 6); X.fillStyle = '#ffe14d'; X.strokeStyle = '#000'; X.lineWidth = 4; X.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? 12 : 30, aa = -Math.PI / 2 + k * Math.PI / 5; X.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } X.closePath(); X.fill(); X.stroke(); X.restore(); } });
  const poof = (x, y, p, sz = 1, col = '#f4f4f4') => ov(() => { if (p <= 0 || p >= 1) return; X.save(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = (40 + easeOut(p) * 240) * sz; X.globalAlpha = (1 - p) * 0.9; X.fillStyle = col; X.beginPath(); X.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 75 * sz * (1 - p * 0.5), 0, 7); X.fill(); } X.restore(); });
  const burst = (x, y, p, col = '#ffe14d', sz = 1) => ov(() => { if (p <= 0 || p >= 1) return; X.save(); X.translate(x, y); X.globalAlpha = 1 - p; X.strokeStyle = col; X.lineCap = 'round'; X.lineWidth = 14 * sz; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.2; const r0 = (60 + p * 220) * sz, r1 = r0 + 90 * sz * (1 - p); X.beginPath(); X.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); X.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); X.stroke(); } X.restore(); });
  const fliesAt = (v, n = 5, r = 50) => ov(() => { const [x, y] = toScreen(v); X.save(); for (let i = 0; i < n; i++) { const a = T * (7 + i) + i * 2, b = T * (5 + i * 0.7); const fx = x + Math.cos(a) * r * (0.6 + 0.4 * Math.sin(b)), fy = y - 30 + Math.sin(a * 1.3) * r * 0.6; X.fillStyle = '#111'; X.beginPath(); X.ellipse(fx, fy, 7, 5, 0, 0, 7); X.fill(); X.fillStyle = 'rgba(220,230,255,0.7)'; const fl = Math.sin(T * 80 + i) > 0 ? 8 : 3; X.beginPath(); X.ellipse(fx - 5, fy - 6, 6, fl, -0.5, 0, 7); X.ellipse(fx + 5, fy - 6, 6, fl, 0.5, 0, 7); X.fill(); } X.restore(); });
  const speedLines = (a, cx = W_OUT / 2, cy = H_OUT * 0.45) => ov(() => { if (a <= 0) return; X.save(); X.globalAlpha = a; X.strokeStyle = 'rgba(255,255,255,0.9)'; X.lineCap = 'round'; const f = Math.floor(T * 30); for (let i = 0; i < 52; i++) { const ang = rnd(i * 7 + f) * Math.PI * 2; const r0 = 420 + rnd(i + f * 3) * 380, r1 = r0 + 260 + rnd(i * 3 + f) * 600; X.lineWidth = 3 + rnd(i + 5 + f) * 9; X.beginPath(); X.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0); X.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1); X.stroke(); } X.restore(); });
  const hStreaks = (a, dir = -1) => ov(() => { if (a <= 0) return; X.save(); X.globalAlpha = a; X.strokeStyle = 'rgba(255,255,255,0.85)'; X.lineCap = 'round'; const f = Math.floor(T * 30); for (let i = 0; i < 26; i++) { const y = rnd(i * 5 + f) * H_OUT, x = rnd(i * 11 + f * 2) * W_OUT, l = 180 + rnd(i + f) * 420; X.lineWidth = 3 + rnd(i * 2 + f) * 6; X.beginPath(); X.moveTo(x, y); X.lineTo(x + dir * l, y); X.stroke(); } X.restore(); });
  const headPt = (c, dy = 0) => c.neck.localToWorld(V(0, 1.75 + dy, 0));
  const scr = (v) => toScreen(v);
  const walkS = (s, speed = 8, amt = 1, off = 0) => { s.walk = T * speed + off; s.walkAmt = amt; };
  const lookAt = (c, p) => { const g = c.group.position; return Math.atan2(p.x - g.x, p.z - g.z) - c.group.rotation.y; };
  const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const place = (o, x, y, z, yaw = Math.PI / 2, sc = 1) => { o.visible = true; o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.setScalar(sc); return o; };
  const roll = (o, dist) => o.userData.wheels.forEach((wh) => (wh.rotation.x = dist / wh.userData.r));
  const lightsOn = (o, k) => { o.userData.lights.emissiveIntensity = 0.6 + k * 3; };
  const drive = (c, car, expr = 'grin') => { car.updateMatrixWorld(true); const sp = car.userData.seat; const p = car.localToWorld(V(sp.x / car.scale.x, (sp.y - 1.45) / car.scale.y, sp.z / car.scale.z)); const s = put(c, p, car.rotation.y); s.legs = [-Math.PI / 2, -Math.PI / 2]; s.armL = [-1.25, -0.15]; s.armR = [-1.25, 0.15]; s.expr = expr; return s; };
  const ride = (c, side, rise = 1, lean = 0) => { jet.updateMatrixWorld(true); const p = jet.localToWorld(V(side * 1.35, lerp(-3.0, 1.9, rise), 0.3)); const s = put(c, p, jet.rotation.y); s.legs = [0, 0]; c.group.rotation.x = lean; return s; };
  const parked = (skip = []) => LINE.forEach((L, i) => { if (!skip.includes(i)) place(L.car, L.x, 0, LANE); });
  const owners = (fn, skip = []) => LINE.forEach((L, i) => { if (skip.includes(i)) return; const s = put(L.c, V(L.x + 1, 0, PZ), Math.PI); s.expr = ['grin', 'smug', 'smile', 'smug', 'smile', 'happy', 'grin', 'smug'][i]; s.armL = [-1.4, -0.7]; s.armR = [-1.4, -0.7]; s.headYaw = Math.sin(T * 0.7 + i) * 0.15; if (fn) fn(s, L, i); });
  const dust = (car, k, n = 6, dir = 1) => { const back = car.position.clone().add(V(-dir * car.userData.len / 2, 0, 0)); for (let j = 0; j < n; j++) { const q = (T * 3 + j / n) % 1; puff(back.clone().add(V(-dir * q * 7, 0.8 + q * 1.6, (rnd(j) - 0.5) * 3)), (0.7 + q * 2.0) * k, (1 - q) * 0.75 * k); } };
  // an owner holds a toy car up, throws it at tp - 0.28, it lands and POPS to full size at tp
  const toss = (c, obj, ownerPos, spot, u, tp, yaw = Math.PI / 2, popScale = 1) => {
    const s = put(c, ownerPos, Math.PI); const t0 = tp - 0.28; const hand = ownerPos.clone().add(V(-1.6, 5.7, -0.9));
    if (u < t0) { s.armR = [-2.75, 0.1]; s.expr = 'grin'; place(obj, hand.x, hand.y, hand.z, yaw + Math.sin(T * 7) * 0.25, 0.09); }
    else if (u < tp) { const k = (u - t0) / 0.28; s.armR = [lerp(-2.75, -0.7, easeOut(k * 1.5)), 0.1]; s.expr = 'grin'; const p = hand.clone().lerp(spot, k); p.y = lerp(hand.y, 0, k) + Math.sin(k * Math.PI) * 1.6; place(obj, p.x, p.y, p.z, yaw + k * 6, 0.09); }
    else { s.armR = [-0.5, 0.2]; s.expr = 'smug'; const k = seg(u, tp, tp + 0.32); place(obj, spot.x, spot.y, spot.z, yaw, lerp(0.09, popScale, easeBack(k))); obj.scale.y *= 1 + 0.15 * Math.sin(k * Math.PI); }
    if (u > tp && u < tp + 0.6) { const [x, y] = scr(spot.clone().add(V(0, 1.6, 0))); poof(x, y, (u - tp) / 0.6, 0.9); burst(x, y, (u - tp) / 0.4); }
    return s;
  };
  const owner = (i) => V(LINE[i].x + 1, 0, PZ);
  const spot = (i) => V(LINE[i].x, 0, LANE);
  const stoneFace = (s, L, cam2) => { s.headYaw = clamp(wrapA(lookAt(L.c, cam2)), -1.1, 1.1); };

  // ================= SHOTS =================
  const SH = {};
  // TikTok cover (rendered with t < 0): Sean, proud as can be, posing with his shopping cart in front of everybody's real whips
  SH.cover = () => {
    P.ext.visible = true; mood('day'); parked(); owners((s2, L, i) => { s2.expr = ['grin', 'shock', 'grin', 'smug', 'shock', 'grin', 'smug', 'shock'][i]; s2.armR = [-2.4, 0.3]; s2.headYaw = 0.5; });
    const cx = CARTX + 2, cz = LANE + 0.5; const cam0 = ex(cx + 16, 2.4, cz + 3.2);
    place(cart, cx + 1.2, 0, cz + 2.6, 0.9); cart.userData.bad.rotation.y = 0.9;
    const sp = ex(cx + 3.6, 0, cz - 0.35); const s = put(SEAN, sp, Math.atan2(cam0.x - sp.x, cam0.z - sp.z) - 0.25);
    s.expr = 'smug'; s.armR = [-1.3, 0.35]; s.armL = [-0.15, 0.2]; s.headYaw = 0.25; s.tilt = 0.05;
    camSet(cam0, ex(cx - 4, 4.2, cz), 44);
    ov(() => {
      txt('MY WHIP', W_OUT / 2, 250, 190, '#ffe14d', '#000', 0.2);
      txt('IS A', W_OUT / 2, 400, 110, '#ffffff', '#000', 0.22);
      X.save(); X.translate(W_OUT / 2, 545); X.rotate(-0.04); txt('SHOPPING CART', 0, 0, 132, '#ff4f6d', '#000', 0.2); X.restore();
    });
    const [ax, ay] = scr(V(cx + 0.6, 3.4, cz)); ov(() => { X.save(); X.translate(ax + 150, ay - 190); X.rotate(2.25); X.fillStyle = '#ffe14d'; X.strokeStyle = '#000'; X.lineWidth = 12; X.beginPath(); X.moveTo(0, -36); X.lineTo(90, -36); X.lineTo(90, -80); X.lineTo(170, 0); X.lineTo(90, 80); X.lineTo(90, 36); X.lineTo(0, 36); X.closePath(); X.stroke(); X.fill(); X.restore(); });
    for (let i = 0; i < 4; i++) sparkle(90 + i * 150, 660 + (i % 2) * 50, 28, i * 1.3);
    vignette(0.35);
  };
  const SEAN = C.sean;
  const standoff = (s, i) => { s.expr = 'determined'; const tw = Math.sin(T * 9 + i * 2) * 0.06; s.armR = [0.1 + tw, 0.42]; s.armL = [0.1 - tw, 0.42]; };
  // 1: western standoff on main street — hands hover by pockets... then everybody looks at the camera
  SH[1] = (u, d, S) => {
    P.ext.visible = true; const tl = w(S, 'out') + 0.1; const k = ease(seg(u, 0.15, tl));
    camLerp([ex(-1, 2.3, 59.8), ex(-9, 2.5, 66), 34], [ex(12, 5.6, 53), ex(-16, 4.6, 65), 42], k);
    if (u > tl) cam.fov -= 6 * easeOut(seg(u, tl, tl + 0.25)), cam.updateProjectionMatrix();
    LINE.forEach((L, i) => { const s = put(L.c, owner(i), Math.PI); standoff(s, i); s.headYaw = (i % 2 ? 1 : -1) * 0.85; if (u > tl) { s.expr = 'smug'; stoneFace(s, L, cam.position); s.armR = [0.1, 0.42]; s.armL = [0.1, 0.42]; } });
    const tx = -58 + u * 9; place(tumble, tx, 1.1, 58.5, 0); tumble.rotation.set(0, 0, -tx / 1.1);
    if (u > tl) vignette(0.45);
  };
  // 2-4: WHIP! WHIP! WHIP! — one after another they pull a toy car out and it POPS to full size
  const pre = (i, j) => { const L = LINE[j]; const s = put(L.c, owner(j), Math.PI); if (j < i) { place(L.car, L.x, 0, LANE); s.expr = 'smug'; s.armL = [-1.4, -0.7]; s.armR = [-1.4, -0.7]; } else standoff(s, j); };
  const whipShot = (u, d, S, i) => {
    P.ext.visible = true; const tp = w(S, 'whip') + 0.03;
    LINE.forEach((L, j) => { if (j !== i) pre(i, j); });
    const x = LINE[i].x; camLerp([ex(x + 9, 2.4, 45.5), ex(x - 0.5, 3.8, 61), 50], [ex(x + 8, 2.0, 47.5), ex(x - 0.5, 3.4, 61), 52], ease(u / d));
    toss(LINE[i].c, LINE[i].car, owner(i), spot(i), u, tp);
    if (u > tp) bigText('WHIP!', W_OUT / 2 + (i - 1) * 110, 560, u - tp, ['#ff4f6d', '#4fc3ff', '#7dff7a'][i], 190, (i - 1) * 0.09);
  };
  SH[2] = (u, d, S) => whipShot(u, d, S, 0);
  SH[3] = (u, d, S) => whipShot(u, d, S, 1);
  SH[4] = (u, d, S) => {
    P.ext.visible = true; const tp0 = w(S, 'whip') + 0.03;
    LINE.forEach((L, j) => { if (j < 2) return pre(2, j); const tp = j === 2 ? tp0 : tp0 + 0.45 + (j - 3) * 0.15; toss(L.c, L.car, owner(j), spot(j), u, tp); });
    const x = LINE[2].x; const ck = ease(seg(u, 0.3, 1.05));
    camLerp([ex(x + 9, 2.4, 45.5), ex(x - 0.5, 3.8, 61), 50], [ex(-100, 12, 43), ex(-34, 1.5, 63), 48], ck);
    if (u > tp0) bigText('WHIP!', W_OUT / 2 + 110, 560, u - tp0, '#7dff7a', 190, 0.09);
  };
  // 5: dolly down the row — every whip says something
  SH[5] = (u, d) => { P.ext.visible = true; parked(); owners(); camLerp([ex(-88, 3.0, 50), ex(-76, 3.4, 60.5), 46], [ex(-60, 3.4, 49.5), ex(-48, 3.6, 60.5), 46], ease(u / d)); };
  // 6: rich kid + the gold whip, rims spinning while it's parked
  SH[6] = (u, d, S) => {
    P.ext.visible = true; parked(); owners(null, [3]); const L = LINE[3], x = L.x;
    const s = put(C.rich, V(x + 1, 0, 55.6), Math.PI); s.expr = 'smug'; s.armL = [-1.05, -0.8]; s.armR = [-1.05, -0.8]; s.hunch = -0.12; s.headYaw = 0.25 + Math.sin(T * 1.5) * 0.1;
    roll(L.car, T * 9);
    camLerp([ex(x + 8, 2.6, 46.5), ex(x + 1, 4.8, 55.6), 42], [ex(x + 4.5, 2.4, 47.2), ex(x + 1, 5.0, 55.6), 38], ease(u / d));
    const tg = w(S, 'gold'); if (u > tg) for (let i = 0; i < 7; i++) sparkle(170 + (i * 157) % 760, 700 + ((i * 263) % 700), 34, T * 1.3 + i, '#fff3a0');
  };
  // 7: the teacher's minivan... push in on the bumper sticker
  SH[7] = (u, d, S) => {
    P.ext.visible = true; parked(); owners(null, [4]); const L = LINE[4], x = L.x; const tw = w(S, "world's") - 0.1;
    const s = put(C.teacher, V(x + 6.5, 0, 56.5), Math.PI - 0.3); s.expr = 'smile'; s.armR = [-2.5, 0.45 + Math.sin(T * 9) * 0.3]; s.headRoll = 0.1;
    if (u < tw) camLerp([ex(x + 16, 4.2, 46), ex(x + 2.5, 4.2, 59), 46], [ex(x + 14, 4, 47.5), ex(x + 2.5, 4.0, 59), 44], ease(u / tw));
    else camLerp([ex(x - 13, 2.6, 57.8), ex(x - 4.9, 2.1, 59), 32], [ex(x - 9.5, 2.3, 58.6), ex(x - 4.9, 2.1, 59), 24], ease(seg(u, tw, d)));
  };
  // 8: Amara in the pink convertible, hair blowing in slow motion
  SH[8] = (u, d) => {
    P.ext.visible = true; parked(); owners(null, [5]); const L = LINE[5], x = L.x;
    const s = drive(C.amara, L.car, 'happy'); s.armL = [-1.1, -0.1]; s.armR = [-0.2, 0.25]; s.headRoll = 0.08;
    C.amara.hair.rotation.set(-0.12 + Math.sin(T * 1.4) * 0.1, Math.sin(T * 0.9) * 0.08, Math.sin(T * 1.1) * 0.07);
    const sp = V(x - 0.2, 4.9, LANE - 0.95);
    camLerp([sp.clone().add(V(8.5, 0.8, -3.2)), sp, 34], [sp.clone().add(V(5.2, 0.4, -2.6)), sp.clone().add(V(0, 0.2, 0)), 30], ease(u / d)); s.headYaw = clamp(wrapA(lookAt(C.amara, cam.position)), -1, 1) * 0.8;
    tint('#ff8fc8', 0.07); hearts(W_OUT * 0.75, 900); for (let i = 0; i < 6; i++) sparkle(120 + i * 170, 380 + Math.sin(T * 1.5 + i) * 70, 26, T * 0.6 + i, '#ffd6ec');
  };
  // 9: Me? — Sean digs in his pockets
  const seanLine = (s) => { s.expr = 'unimpressed'; };
  SH[9] = (u, d) => {
    P.ext.visible = true; parked(); owners();
    const s = put(SEAN, V(SEANX, 0, PZ), Math.PI); seanLine(s); const dig = Math.sin(T * 16) * 0.12;
    s.armR = [0.25 + dig, 0.28]; s.armL = [0.25 - dig, 0.28]; s.hunch = 0.12; s.headPitch = u < d * 0.55 ? 0.35 : 0; s.expr = u < d * 0.55 ? 'worried' : 'unimpressed';
    camLerp([ex(SEANX + 3, 5.3, PZ - 9.5), ex(SEANX, 4.8, PZ), 42], [ex(SEANX + 1.5, 5.6, PZ - 7), ex(SEANX, 5.2, PZ), 38], ease(u / d));
  };
  // 10: ...a shopping cart. With one wheel that don't work.
  const CARTX = SEANX - 1.5;
  SH[10] = (u, d, S) => {
    P.ext.visible = true; parked(); owners(); const tp = w(S, 'shopping') + 0.05, tw = w(S, 'with') - 0.05;
    const bad = cart.userData.bad;
    if (u < tw) {
      const s = toss(SEAN, cart, V(SEANX, 0, PZ), V(CARTX, 0, LANE + 0.5), u, tp); s.expr = u > tp ? 'unimpressed' : 'smug';
      camLerp([ex(SEANX + 4, 4.3, 49), ex(SEANX - 1, 3.6, 61), 46], [ex(SEANX + 3.5, 4, 50), ex(SEANX - 1, 3.4, 61), 46], ease(u / tw));
      if (u > tp) { const [x2, y2] = scr(V(CARTX, 2.5, LANE)); pill('...', x2 + 150, y2 - 260, u - tp, '#ffffff', '#111', 60); }
    } else {
      const px = CARTX + (u - tw) * 1.4; place(cart, px, 0, LANE + 0.5); roll(cart, px * 3);
      bad.rotation.y = Math.sin(T * 26) * 0.9; bad.position.y = 0.32 + Math.abs(Math.sin(T * 13)) * 0.12;
      const s = put(SEAN, V(px - 3.9, 0, LANE + 0.5), Math.PI / 2); walkS(s, 5, 0.4); s.armL = [-1.45, 0]; s.armR = [-1.45, 0]; s.expr = 'unimpressed';
      const wx = px + 1.6, wz = LANE + 0.5 - 1.2;
      camLerp([ex(wx + 3, 1.1, wz - 4.2), ex(wx - 0.4, 0.9, wz), 40], [ex(wx + 2.4, 0.9, wz - 3.4), ex(wx - 0.2, 0.7, wz), 38], ease(seg(u, tw, d)));
      for (let k = 0; k < 3; k++) { const t0 = tw + 0.15 + k * 0.42; if (u > t0 && u < t0 + 0.4) bigText('SQUEAK', 300 + k * 240, 700 + k * 170, u - t0, '#ffffff', 80, -0.15 + k * 0.15); }
    }
  };
  const seanAtCart = (s2) => { const cx = CARTX + 2.4; place(cart, cx, 0, LANE + 0.5); cart.userData.bad.rotation.y = 0.9; const s = put(SEAN, V(cx - 3.9, 0, LANE + 0.5), Math.PI / 2); s.armL = [-1.45, 0]; s.armR = [-1.45, 0]; s.expr = 'unimpressed'; return s; };
  // 11: KID — "Bro is PUSHIN' his whip."
  SH[11] = (u, d) => {
    P.ext.visible = true; parked(); owners(); seanAtCart();
    const kx = SEANX + 11; const s = put(C.kid, V(kx, 0, 62), -Math.PI / 2 + 0.25); s.expr = 'grin'; s.armR = [-1.6, -0.1]; s.bob = Math.abs(Math.sin(T * 13)) * 0.22; s.hunch = 0.12 + Math.sin(T * 13) * 0.06; s.armL = [-0.3, 0.3];
    for (const [j, z] of [[5, 65.5], [6, 58.5]]) { const s2 = put(npcs[j], V(kx + 3, 0, z), -Math.PI / 2 - (z > 60 ? 0.3 : -0.3)); s2.expr = 'grin'; s2.bob = Math.abs(Math.sin(T * 12 + j)) * 0.2; s2.armL = [-0.6, 0.4]; s2.armR = [-2.4, 0.3]; }
    camLerp([ex(kx - 7.5, 5.0, 57.5), ex(kx, 4.9, 62), 40], [ex(kx - 6, 5.2, 58.5), ex(kx, 5.0, 62), 36], ease(u / d));
  };
  // 12: WHIP! WHIP! WHIP! — the whole street honks at Sean
  SH[12] = (u, d, S) => {
    P.ext.visible = true; const ts = [0, 1, 2].map((n) => w(S, 'whip', n));
    const hit = ts.reduce((a, t0) => Math.max(a, u > t0 ? Math.max(0, 1 - (u - t0) / 0.3) : 0), 0);
    LINE.forEach((L, i) => { place(L.car, L.x, Math.sin(clamp(hit) * Math.PI / 2) * 0.5 * hit, LANE); lightsOn(L.car, hit); const s = put(L.c, owner(i), Math.PI / 2 + 0.4); s.expr = 'grin'; s.armR = [-2.4 - hit * 0.5, 0.3]; s.armL = [-0.4, 0.3]; s.bob = Math.abs(Math.sin(T * 11 + i)) * 0.15; });
    const s = seanAtCart(); s.headYaw = -0.25; s.expr = hit > 0.5 ? 'worried' : 'unimpressed';
    camLerp([ex(32, 5.6, 54.5), ex(0, 3.6, 61), 40], [ex(29, 5.2, 55.5), ex(0, 3.6, 61), 38], ease(u / d));
    shake = hit * 0.12;
    ts.forEach((t0, n) => { if (u > t0 && u < t0 + 0.7) bigText('HONK!', [270, 790, 520][n], [520, 760, 360][n], u - t0, ['#ffe14d', '#ff4f6d', '#7dff7a'][n], 130, [-0.15, 0.12, -0.05][n]); });
  };
  // 13: every Friday the whole school races to the first bell
  SH[13] = (u, d, S) => {
    P.ext.visible = true; driveCars(); const tb = w(S, 'bell'), tf = w(S, 'friday');
    for (let i = 5; i < 15; i++) { const c = npcs[i]; const lane = (i % 2 ? 1 : -1) * (2.5 + rnd(i) * 1.5); const z = 40 - ((rnd(i + 2) * 40 + T * 6) % 44); const s = put(c, ex(lane, 0, z), Math.PI); walkS(s, 9, 1, i); }
    camLerp([ex(5, 3.5, 58), ex(0, 9, -18), 50], [ex(2, 7, 22), ex(0, 28, -20), 46], ease(u / d));
    if (u > tb) W.bell.rotation.z = Math.sin((u - tb) * 15) * 0.55 * Math.exp(-(u - tb) * 0.8);
    pill('FRIDAY', W_OUT / 2, 420, u - tf, '#3bb4ff', '#ffffff', 90);
    if (u > tb) { const [x, y] = scr(ex(0, 29, -20)); bigText('DING!', x + 180, y - 40, u - tb, '#ffe14d', 110, 0.12); }
  };
  // 14: last one there gets detention. FOR A WEEK.
  SH[14] = (u, d, S) => {
    mood('in'); P.cls.visible = true; const dk = desks[5]; const td = w(S, 'detention'), tl = w(S, 'week');
    const s = sitAt(npcs[14], V(dk.x, 0, dk.z + 0.9), Math.PI); s.expr = 'sad'; s.armL = [-1.3, 0]; s.armR = [-1.3, 0]; s.headPitch = 0.15 + Math.sin(T * 1.2) * 0.05;
    camLerp([cl(dk.x - CLASS.x + 2.5, 5.6, dk.z - 7), cl(dk.x - CLASS.x, 5.0, dk.z + 0.9), 46], [cl(dk.x - CLASS.x + 1.2, 5.5, dk.z - 4.2), cl(dk.x - CLASS.x, 5.3, dk.z + 0.9), 42], ease(u / d));
    bigText('DETENTION', W_OUT / 2, 430, u - td, '#ff3b3b', 140, -0.12);
    bigText('FOR A WEEK', W_OUT / 2, 600, u - tl, '#ffffff', 130, 0.06);
    if (u > tl) vignette(0.5);
  };
  // the starting grid (race morning)
  const GRID = [[4, -60, 55.5], [3, -60, 60.3], [5, -60, 65], [0, -72, 55.5], [1, -72, 60.3], [2, -72, 65], [6, -84, 55.5], [7, -84, 65]];
  const gridCars = (fn) => GRID.forEach(([i, x, z], n) => { const car = LINE[i].car; const p = fn ? fn(n, x) : x; place(car, p, 0, z); roll(car, p); });
  const drivers = () => { drive(C.teacher, LINE[4].car, 'smile'); drive(C.rich, LINE[3].car, 'determined'); drive(C.amara, LINE[5].car, 'smile'); };
  const startCart = () => { place(cart, -94, 0, 60.3); const s = put(SEAN, V(-97.9, 0, 60.3), Math.PI / 2); s.armL = [-1.45, 0]; s.armR = [-1.45, 0]; s.expr = 'determined'; return s; };
  // 15: TEACHER — "On your marks..." (flag out the minivan window)
  SH[15] = (u, d) => {
    P.ext.visible = true; gridCars(); drivers(); startCart();
    const t = drive(C.teacher, LINE[4].car, 'smile'); C.teacher.group.position.z -= 0.3; t.armR = [-2.7 + Math.sin(T * 7) * 0.1, 0.75]; attach(P.flag, C.teacher.handR, 0, -0.1, 0, Math.PI, 0, 0); P.flag.userData.cloth.rotation.y = Math.sin(T * 8) * 0.35;
    camLerp([ex(-36, 7.6, 52.6), ex(-58.6, 4.6, 54.6), 42], [ex(-39, 7.6, 52.9), ex(-58.6, 4.9, 54.6), 38], ease(u / d));
  };
  // 16: RICH KID — VROOOOM
  SH[16] = (u, d, S) => {
    P.ext.visible = true; gridCars(); drivers(); startCart(); const car = LINE[3].car;
    car.position.x += (rnd(Math.floor(T * 40)) - 0.5) * 0.14; car.position.y += Math.abs(Math.sin(T * 50)) * 0.06; car.rotation.z = Math.sin(T * 47) * 0.02;
    const s = drive(C.rich, car, 'determined'); s.armL = [-1.35 + Math.sin(T * 30) * 0.05, -0.15]; s.armR = [-1.35 - Math.sin(T * 30) * 0.05, 0.15];
    for (let j = 0; j < 6; j++) { const q = (T * 2.2 + j / 6) % 1; puff(V(-94.8 - q * 4, 0.9 + q * 1.5, 60.3 + (j % 2 ? 0.9 : -0.9)), 0.4 + q * 1.2, (1 - q) * 0.7, '#b8b8bc'); }
    lightsOn(car, 0.5 + 0.5 * Math.sin(T * 20));
    camLerp([ex(-50, 3.4, 62.4), ex(-60.5, 3.9, 60.3), 38], [ex(-52.5, 3.8, 61.6), ex(-60.5, 4.2, 60.3), 34], ease(u / d));
    shake = 0.05; bigText('VROOOOM!', W_OUT / 2 + Math.sin(T * 40) * 8, 480, u - 0.15, '#ff8a1f', 150, -0.08);
  };
  // 17: everybody took off (except Sean)
  SH[17] = (u, d) => {
    P.ext.visible = true; const t0 = 0.3, a = 38;
    const cars = (n, x) => { const tt2 = Math.max(0, u - t0 - (x < -70 ? 0.12 : 0) - (x < -80 ? 0.12 : 0)); return x + 0.5 * a * tt2 * tt2; };
    gridCars(cars); drivers(); GRID.forEach(([i]) => { const c = LINE[i].car; if (u > t0) dust(c, clamp((u - t0) * 2), 6); });
    const t = drive(C.teacher, LINE[4].car, 'grin'); t.armR = u < 0.15 ? [-2.9, 0.55] : [-0.6, 0.55];
    const s = startCart();
    if (u < 1.5) { const lead = LINE[3].car.position.x; camSet(ex(-40, 2.4, 49.5), ex(Math.max(-62, lead + 2), 3.6, 59.5), 46); shake = 0.25 * Math.exp(-((u - 1.0) ** 2) / 0.05); }
    else { camLerp([ex(-87.5, 5.4, 52), ex(-97.9, 5.0, 60.3), 42], [ex(-89, 5.4, 53), ex(-97.9, 5.2, 60.3), 38], ease(seg(u, 1.5, d))); s.expr = 'unimpressed'; s.headYaw = 0.2;
      for (let j = 0; j < 10; j++) puff(V(-86 + j * 2.6, 1.0 + rnd(j) * 1.5, 56 + rnd(j + 3) * 8), 1.4 + rnd(j + 5) * 1.2, 0.55 * (1 - seg(u, 1.5, d)), '#e8dcc6');
      const tx = -104 + (u - 1.5) * 9; place(tumble, tx, 1.1, 56.5, 0); tumble.rotation.set(0, 0, -tx / 1.1); }
  };
  // 18: I took off too. Kinda. — the bad wheel steers him straight into a bush
  SH[18] = (u, d) => {
    P.ext.visible = true; const k = seg(u, 0, 1.7), k2 = seg(u, 1.7, 2.15);
    const cx = lerp(-94, -79.5, k), cz = 60.3 - 8.6 * k * k; const dx = 14.5, dz = -17.2 * Math.max(0.05, k); const yaw = Math.atan2(dx, dz);
    place(cart, cx, 0, cz, yaw); roll(cart, k * 40); cart.userData.bad.rotation.y = Math.sin(T * 26) * 0.9;
    if (u >= 1.7) cart.rotation.z = 0.2 * easeOut(k2);
    const back = V(cx - Math.sin(yaw) * 3.9, 0, cz - Math.cos(yaw) * 3.9);
    if (u < 1.7) { const s = put(SEAN, back, yaw); walkS(s, 14, 1); s.armL = [-1.45, 0]; s.armR = [-1.45, 0]; s.expr = k > 0.6 ? 'shock' : 'determined'; s.hunch = 0.25; }
    else { const end = V(-77, 7.2, 47.8); const p = back.clone().lerp(end, ease(k2)); p.y = lerp(0, 7.2, k2) + Math.sin(k2 * Math.PI) * 3; const s = put(SEAN, p, yaw); SEAN.group.rotation.x = Math.PI * easeOut(k2); s.expr = 'shock'; s.armL = [-3, 0.2]; s.armR = [-3, 0.2];
      if (u > 2.15) { s.legs = [Math.sin(T * 14) * 0.5, -Math.sin(T * 14) * 0.5]; } }
    camLerp([ex(-96, 6, 70), ex(-90, 3.6, 58), 46], [ex(-83, 7, 63), ex(-77, 4.6, 48.5), 48], ease(seg(u, 0.1, 2.0)));
    if (u > 2.0 && u < 2.7) { const [x, y] = scr(V(-77, 3, 47.5)); bigText('CRUNCH', x, y - 300, u - 2.0, '#7dff7a', 110, 0.1); }
  };
  // Bob's jet bin parked by the bush
  const BIN = V(-65, 0, 46.5);
  const binAt = (p, yaw = Math.PI / 2) => { place(jet, p.x, p.y, p.z, yaw); flame.visible = false; jet.userData.fan.rotation.z = T * 2; return jet; };
  const flameOn = (k, big = 1) => { flame.visible = k > 0.01; const f = 1 + 0.18 * Math.sin(T * 63) + 0.1 * Math.sin(T * 41); flame.scale.set(k * big * (0.9 + 0.1 * f), k * big * (0.9 + 0.1 * f), k * big * f); jet.userData.fan.rotation.z = T * (2 + 40 * k); };
  const SIT = V(-74.2, 0, 43.0);
  const seanSits = () => { const s = sitAt(SEAN, SIT, Math.PI + 0.1, 0.75); s.armL = [-0.4, 0.3]; s.armR = [-0.4, 0.3]; attach(P.leaves, SEAN.neck, 0, 1.95, 0); return s; };
  // 19: Sean, in the bush. Then a voice... from the trash.
  SH[19] = (u, d, S) => {
    P.ext.visible = true; binAt(BIN); const tv = w(S, 'voice'), tt3 = w(S, 'trash');
    place(cart, -79.8, 0, 51.4, 2.45); cart.rotation.z = 0.2;
    const s = seanSits(); s.expr = u < tv ? 'closed' : 'shock'; if (u < tv) s.headRoll = Math.sin(T * 3) * 0.2;
    if (u > tt3 - 0.2) s.headYaw = -1.1 * easeOut(seg(u, tt3 - 0.2, tt3 + 0.1));
    if (u < tv) { const [x, y] = scr(headPt(SEAN, 0.6)); stars(x, y); }
    if (u > tv) jet.userData.hinge.rotation.x = -Math.abs(Math.sin(T * 28)) * 0.18;
    camLerp([ex(-70.5, 5.4, 22.5), ex(-70.5, 3.6, 46), 50], [ex(-68.5, 5.6, 28), ex(-67.5, 4.0, 47.5), 46], ease(seg(u, tt3 - 0.4, d)));
    if (u > tv) { const [x, y] = scr(BIN.clone().add(V(0, 5.5, 0))); bigText('RATTLE', x, y - 120, u - tv, '#ffffff', 80, 0.1); }
  };
  // 20: BOB — "Need a ride, kid?" (and the bin has wheels... and a jet engine)
  SH[20] = (u, d, S) => {
    P.ext.visible = true; binAt(BIN); const tp = 0.1;
    place(cart, -79.8, 0, 51.4, 2.45); cart.rotation.z = 0.2;
    const s0 = seanSits(); s0.expr = 'shock'; s0.headYaw = -1.1;
    jet.userData.hinge.rotation.x = -1.9 * easeOut(seg(u, tp, tp + 0.18));
    camLerp([ex(BIN.x + 4.5, 6.8, 40.5), ex(BIN.x - 0.5, 5.6, 46.5), 42], [ex(BIN.x + 3.5, 4.8, 27), ex(BIN.x - 2.5, 3.6, 46.5), 50], ease(seg(u, 0.5, d)));
    const b = ride(C.bob, -1, easeBack(seg(u, tp, tp + 0.4))); b.expr = 'crazy'; b.armL = [-1.5, 0.95]; b.armR = [-1.5, 0.95]; b.headYaw = clamp(wrapA(lookAt(C.bob, cam.position)), -1.2, 1.2) * 0.8; b.headRoll = 0.12;
    if (u > d * 0.55) { const fk = seg(u, d * 0.55, d * 0.55 + 0.2); flameOn(fk * 0.5); for (let j = 0; j < 4; j++) { const q = (T * 2 + j / 4) % 1; puff(V(BIN.x - 7.8 - q * 3, 3.4 + q, 46.5), 0.5 + q, (1 - q) * 0.5 * fk, '#c8c8cc'); } }
    if (u > tp) { const [x, y] = scr(BIN.clone().add(V(0, 9, 0))); bigText('POP!', x - 160, y - 40, u - tp, '#5fe08a', 120, -0.1); }
  };
  // 21: Bob's whip is a trash can — Sean hops in
  const riders = (seanRise = 1, lean = 0) => { const b = ride(C.bob, -1); b.expr = 'crazy'; b.armL = [-1.2, 0.3]; b.armR = [-1.2, 0.3]; const s = ride(SEAN, 1, seanRise, lean); s.armL = [-1.2, 0.3]; s.armR = [-1.2, 0.3]; return [b, s]; };
  SH[21] = (u, d) => {
    P.ext.visible = true; binAt(BIN); jet.userData.hinge.rotation.x = -1.9; flameOn(0.45);
    place(cart, -79.8, 0, 51.4, 2.45); cart.rotation.z = 0.2;
    const k = seg(u, 0.1, 0.75);
    if (k < 1) { const b = ride(C.bob, -1); b.expr = 'crazy'; b.headYaw = 0.6; jet.updateMatrixWorld(true); const to = jet.localToWorld(V(1.35, 1.9, 0.3)); const from = SIT.clone(); const p = from.clone().lerp(to, ease(k)); p.y = lerp(0, to.y, k) + Math.sin(k * Math.PI) * 4; const s = put(SEAN, p, lerp(Math.PI, Math.PI / 2, k)); s.armL = [-2.8, 0.3]; s.armR = [-2.8, 0.3]; s.legs = [-0.8, 0.4]; s.expr = 'worried'; }
    else { const [b, s] = riders(); s.expr = 'worried'; b.headYaw = 0.4; }
    camLerp([ex(BIN.x + 3.5, 6.6, 29.5), ex(BIN.x - 2.5, 4.2, 45.5), 50], [ex(BIN.x + 1.5, 6.6, 31.5), ex(BIN.x - 2.5, 4.6, 45.5), 48], ease(u / d));
  };
  // 22: with a JET ENGINE
  SH[22] = (u, d, S) => {
    P.ext.visible = true; binAt(BIN); jet.userData.hinge.rotation.x = -1.9; const tj = w(S, 'jet');
    const [b, s] = riders(); b.expr = 'crazy'; s.expr = u > tj ? 'shock' : 'worried';
    const fk = u < tj ? 0.45 : lerp(0.45, 1.35, easeOut(seg(u, tj, tj + 0.25))); flameOn(fk);
    if (u > tj) { shake = 0.08; for (let j = 0; j < 8; j++) { const q = (T * 2.5 + j / 8) % 1; puff(V(BIN.x - 12 - q * 6, 3.4 + q * 2, 46.5 + (rnd(j) - 0.5) * 3), 0.8 + q * 2, (1 - q) * 0.5, '#b8b8bc'); } W.bush.rotation.z = Math.sin(T * 20) * 0.05; }
    camLerp([ex(BIN.x - 11, 4.4, 59), ex(BIN.x - 5.5, 3.8, 46.5), 46], [ex(BIN.x - 10, 4.2, 58), ex(BIN.x - 6, 3.8, 46.5), 42], ease(u / d));
    if (u > tj) { const [x, y] = scr(V(BIN.x - 9, 3.4, 46.5)); ov(() => { const g = X.createRadialGradient(x, y, 20, x, y, 420); g.addColorStop(0, 'rgba(255,190,80,0.55)'); g.addColorStop(1, 'rgba(255,120,0,0)'); X.fillStyle = g; X.fillRect(x - 420, y - 420, 840, 840); }); bigText('FWOOSH!', W_OUT / 2, 520, u - tj, '#ff8a1f', 150, -0.08); }
  };
  // 23: BOB — "Hold on to my sandwich."
  SH[23] = (u, d, S) => {
    P.ext.visible = true; binAt(BIN); jet.userData.hinge.rotation.x = -1.9; flameOn(0.5); const th = w(S, 'sandwich') + 0.35;
    const [b, s] = riders(); b.expr = 'grin'; b.headYaw = 0.5; s.headYaw = -0.4;
    if (u < th) { b.armR = [-0.75, lerp(0.3, 1.0, seg(u, 0, 0.5))]; attach(P.sandwich, C.bob.handR, 0, -0.25, 0.35, 0, 0, 0); s.expr = 'worried'; s.armL = [-0.95, lerp(0.3, 1.0, seg(u, th - 0.5, th))]; }
    else { b.armR = [-1.2, 0.3]; s.armL = [-1.75, 0.15]; s.expr = 'worried'; s.headYaw = -0.15; s.headPitch = -0.1; attach(P.sandwich, SEAN.handL, 0, -0.25, 0.35, 0, 0, 0); }
    camLerp([ex(BIN.x + 13, 6.6, 48.3), ex(BIN.x, 5.9, 46.5), 36], [ex(BIN.x + 11.5, 6.5, 48.3), ex(BIN.x, 6.0, 46.5), 34], ease(u / d));
    P.sandwich.updateMatrixWorld(true); fliesAt(P.sandwich.getWorldPosition(V(0, 0, 0)), 4, 40);
  };
  // 24: zero to a hundred in two seconds
  SH[24] = (u, d) => {
    P.ext.visible = true; const t0 = 0.25; const tt2 = Math.max(0, u - t0); const sx = 0.5 * 26 * tt2 * tt2;
    const p = V(BIN.x + sx, 0, BIN.z + 9.5 * ease(clamp(sx / 30))); const yaw = Math.PI / 2 - 0.35 * Math.sin(Math.PI * clamp(sx / 30));
    binAt(p, yaw); jet.userData.hinge.rotation.x = -1.9; flameOn(u < t0 ? 0.6 : 1.4); roll(jet, sx);
    const [b, s] = riders(1, u > t0 ? -0.3 : 0); b.expr = 'crazy'; b.armL = [-2.7, 0.4]; b.armR = [-2.7, 0.4]; s.expr = 'shock'; s.armR = [-0.4, 0.9]; s.armL = [-1.5, 0.15];
    attach(P.sandwich, SEAN.handL, 0, -0.25, 0.35);
    if (u > t0) { const st = clamp(tt2 * 2); SEAN.neck.scale.set(1 + 0.3 * st + Math.sin(T * 50) * 0.04, 1 - 0.14 * st, 1); C.bob.hair.rotation.x = -0.5 * st; shake = 0.06; }
    if (u < t0 + 0.2) camSet(ex(BIN.x + 14, 5.2, 41), ex(BIN.x + 1, 4.5, 49), 44);
    else { const f = V(Math.sin(yaw), 0, Math.cos(yaw)); camSet(p.clone().addScaledVector(f, 12).add(V(-2.5, 5.2, -3.5)), p.clone().add(V(0, 5.6, 0)), 46); }
    speedLines(clamp((u - t0) * 2) * 0.8);
    if (u > t0) for (let j = 0; j < 6; j++) { const q = (T * 4 + j / 6) % 1; puff(p.clone().add(V(-Math.sin(yaw) * (7 + q * 8), 3.2 + q, -Math.cos(yaw) * (7 + q * 8))), 0.6 + q * 2, (1 - q) * 0.45, '#c8c8cc'); }
    // speedometer
    const mph = Math.round(100 * clamp((u - t0) / Math.max(0.6, d - t0 - 0.5)));
    ov(() => { const cx = W_OUT / 2, cy = 330; X.save(); X.fillStyle = 'rgba(0,0,0,0.55)'; X.beginPath(); X.arc(cx, cy, 170, Math.PI, 0); X.lineTo(cx + 170, cy + 40); X.lineTo(cx - 170, cy + 40); X.closePath(); X.fill(); X.lineWidth = 16; X.strokeStyle = '#ffffff'; X.beginPath(); X.arc(cx, cy, 140, Math.PI, 0); X.stroke(); X.strokeStyle = '#ff3b3b'; X.beginPath(); X.arc(cx, cy, 140, Math.PI, Math.PI + Math.PI * mph / 100); X.stroke(); const a = Math.PI + Math.PI * mph / 100 + Math.sin(T * 60) * 0.02 * (mph > 90); X.lineWidth = 10; X.strokeStyle = '#ffe14d'; X.beginPath(); X.moveTo(cx, cy); X.lineTo(cx + Math.cos(a) * 125, cy + Math.sin(a) * 125); X.stroke(); X.restore(); txt(String(mph), cx, cy - 10, 90, '#ffffff', '#000', 0.16); txt('MPH', cx, cy + 22, 40, '#ffe14d', '#000', 0.16); });
  };
  // 25-27: passing everybody (bin in the near lane, their whip in the far lane, camera tracks the whip)
  const passShot = (u, d, S, i, fn) => {
    P.ext.visible = true; const L = LINE[i]; const tP = w(S, 'passed') + 0.4;
    const cx = -40 + u * 20; place(L.car, cx, 0, 61.5); roll(L.car, cx); dust(L.car, 0.6, 4);
    const bx = cx + (u - tP) * 30; binAt(V(bx, 0, 54.5)); jet.userData.hinge.rotation.x = -1.9; flameOn(1.3); roll(jet, bx);
    const [b, s] = riders(1, -0.25); b.expr = 'crazy'; b.armL = [-2.7, 0.4]; b.armR = [-2.7, 0.4]; s.expr = 'shock'; s.armR = [-0.4, 0.9]; s.armL = [-1.5, 0.15]; attach(P.sandwich, SEAN.handL, 0, -0.25, 0.35); SEAN.neck.scale.set(1.2, 0.9, 1);
    for (let j = 0; j < 5; j++) { const q = (T * 4 + j / 5) % 1; puff(V(bx - 7 - q * 8, 3.2 + q, 54.5), 0.6 + q * 2, (1 - q) * 0.4, '#c8c8cc'); }
    camSet(ex(cx + 2.5, 4.6, 40), ex(cx + 1, 4.4, 60), 46); hStreaks(0.5, -1);
    fn(L, cx, tP);
    if (Math.abs(u - tP) < 0.3) shake = 0.12;
  };
  SH[25] = (u, d, S) => passShot(u, d, S, 4, (L, cx, tP) => {
    const t = drive(C.teacher, L.car, u > tP ? 'shock' : 'smile'); t.armL = [-1.25, -0.15];
    const tc = tP + 0.05;
    if (u < tc) { t.armR = [-1.6, 0.3]; attach(P.coffee, C.teacher.handR, 0, -0.3, 0.2); }
    else { t.armR = [-2.6, 0.6]; const k = u - tc; scene.add(P.coffee); P.coffee.visible = true; P.coffee.position.set(cx + 1.6 - k * 9, 5.4 + k * 6 - k * k * 9, 55.6 - k * 2); P.coffee.rotation.set(k * 9, 0, k * 6);
      const [x, y] = scr(P.coffee.position); ov(() => { X.save(); X.fillStyle = '#7a4a22'; for (let j = 0; j < 9; j++) { const a = j / 9 * 6.28, r = 30 + k * 260 * (0.6 + rnd(j) * 0.6); X.beginPath(); X.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7 + k * k * 300, 16 * (1 - Math.min(0.8, k)), 0, 7); X.fill(); } X.restore(); });
      bigText('SPLASH!', W_OUT / 2 - 120, 560, k, '#c08a52', 120, -0.1); }
  });
  SH[26] = (u, d, S) => passShot(u, d, S, 5, (L, cx, tP) => {
    const a = drive(C.amara, L.car, u > tP ? 'shock' : 'happy'); a.headYaw = u > tP ? -0.5 : 0;
    if (u > tP) { const k = easeOut(seg(u, tP, tP + 0.2)); C.amara.hair.rotation.set(1.15 * k + Math.sin(T * 30) * 0.06, 0, Math.sin(T * 23) * 0.08); }
    else C.amara.hair.rotation.set(-0.25 + Math.sin(T * 8) * 0.05, 0, 0);
  });
  SH[27] = (u, d, S) => passShot(u, d, S, 3, (L, cx, tP) => {
    const r = drive(C.rich, L.car, u > tP ? 'shock' : 'smug'); r.headYaw = u > tP ? -0.6 : 0;
    if (u > tP) C.rich.acc.shades.position.y = 0.2 * easeOut(seg(u, tP, tP + 0.25));
  });
  // 28: RICH KID — "Is that a TRASH CAN?!"
  SH[28] = (u, d) => {
    P.ext.visible = true; const cx = -30 + u * 20; const car = LINE[3].car; place(car, cx, 0, 61.5); roll(car, cx); lightsOn(car, 0.3);
    const vc = LINE[4].car, ac = LINE[5].car; place(vc, cx - 16, 0, 56.5); roll(vc, cx); place(ac, cx - 30, 0, 61.5); roll(ac, cx); drive(C.teacher, vc, 'shock'); drive(C.amara, ac, 'shock');
    const r = drive(C.rich, car, 'shock'); r.armL = [-2.6, 0.6]; r.armR = [-2.6, 0.6]; C.rich.acc.shades.position.y = 0.2; r.headPitch = -0.15;
    camLerp([ex(cx + 6.8, 5.3, 60.3), ex(cx - 0.5, 4.8, 61.5), 36], [ex(cx + 5.6, 5.0, 60.6), ex(cx - 0.5, 4.9, 61.5), 34], ease(u / d)); hStreaks(0.35, 1);
    const [x, y] = scr(headPt(C.rich, 0.2)); for (let j = 0; j < 3; j++) { const q = (T * 2 + j / 3) % 1; ov(() => { X.save(); X.globalAlpha = 1 - q; X.fillStyle = '#7fd3ff'; X.beginPath(); X.ellipse(x + 150 + j * 30, y - 40 + q * 120, 14, 22, 0, 0, 7); X.fill(); X.restore(); }); }
  };
  // 29: we hit the school first
  SH[29] = (u, d) => {
    P.ext.visible = true; const k = seg(u, 0, d * 0.95);
    const B0 = V(-36, 0, 57), B1 = V(0, 0, 57), B2 = V(0, 0, -6);
    const q = (t2) => V((1 - t2) ** 2 * B0.x + 2 * (1 - t2) * t2 * B1.x + t2 * t2 * B2.x, 0, (1 - t2) ** 2 * B0.z + 2 * (1 - t2) * t2 * B1.z + t2 * t2 * B2.z);
    const p = q(k), p2 = q(Math.min(1, k + 0.01)); const yaw = Math.atan2(p2.x - p.x, p2.z - p.z);
    binAt(p, yaw); jet.userData.hinge.rotation.x = -1.9; flameOn(1.3); roll(jet, k * 90);
    const [b, s] = riders(1, -0.25); b.expr = 'crazy'; b.armL = [-2.7, 0.4]; b.armR = [-2.7, 0.4]; s.expr = 'shock'; s.armR = [-0.4, 0.9]; s.armL = [-1.5, 0.15]; attach(P.sandwich, SEAN.handL, 0, -0.25, 0.35);
    [[3, -95, 61.5], [4, -108, 56.5], [5, -120, 61.5]].forEach(([i, x0, z]) => { place(LINE[i].car, x0 + u * 18, 0, z); roll(LINE[i].car, u * 18); });
    for (let j = 0; j < 5; j++) { const q2 = (T * 4 + j / 5) % 1; puff(p.clone().add(V(-Math.sin(yaw) * (7 + q2 * 8), 3.2 + q2, -Math.cos(yaw) * (7 + q2 * 8))), 0.6 + q2 * 2, (1 - q2) * 0.45, '#c8c8cc'); }
    camSet(ex(8, 3.6, -2), p.clone().add(V(0, 4, 0)).lerp(ex(0, 4, 30), 0.3), 48);
    if (u > d * 0.8) speedLines(0.6);
  };
  // 30: through the doors... down the hallway... into the principal's office. CRASH.
  SH[30] = (u, d, S) => {
    const tA = w(S, 'down') - 0.05, tB = w(S, 'into') - 0.05, tC = w(S, 'office') + 0.05;
    const crew = () => { jet.userData.hinge.rotation.x = -1.9; const [b, s] = riders(1, -0.2); b.expr = 'crazy'; b.armL = [-2.7, 0.4]; b.armR = [-2.7, 0.4]; s.expr = 'shock'; s.armR = [-0.4, 0.9]; s.armL = [-1.5, 0.15]; attach(P.sandwich, SEAN.handL, 0, -0.25, 0.35); return [b, s]; };
    if (u < tA) {
      P.ext.visible = true; const z = lerp(-1, -28, u / tA); binAt(ex(0, 0, z), Math.PI); flameOn(1.3); roll(jet, -z); crew();
      camSet(ex(lerp(9, 6, u / tA), lerp(8.5, 7.5, u / tA), lerp(5, 1, u / tA)), ex(0, 3.6, -24), 52); const th = (-1 + 15.7) / 27 * tA;
      if (u > th) { W.doors.visible = false; W.doorMid.visible = false; const k = (u - th) / 0.5; const [x, y] = scr(ex(0, 4.2, -17.9)); ov(() => { X.save(); X.fillStyle = 'rgba(200,235,255,0.9)'; X.strokeStyle = '#fff'; for (let j = 0; j < 16; j++) { const a = rnd(j) * 6.28, r = k * (200 + rnd(j + 3) * 500); X.save(); X.translate(x + Math.cos(a) * r, y + Math.sin(a) * r + k * k * 200); X.rotate(k * 8 + j); X.beginPath(); X.moveTo(0, -30); X.lineTo(22, 20); X.lineTo(-18, 14); X.closePath(); X.fill(); X.stroke(); X.restore(); } X.restore(); }); bigText('SMASH!', W_OUT / 2, 560, u - th, '#7fd3ff', 140, -0.08); shake = 0.3 * Math.exp(-(u - th) * 6); }
    } else if (u < tB) {
      P.hall.visible = true; mood('in'); const k = seg(u, tA, tB); const z = lerp(14, -26, k); binAt(hl(0, 0, z), Math.PI); flameOn(1.3); roll(jet, -z); crew();
      const spots = [[-5.2, -14, 1.4], [5.0, -10, -1.5], [-5.0, -4, 1.6], [5.2, 2, -1.4], [-5.2, 8, 1.5], [5.0, -20, -1.6]];
      spots.forEach(([x, zz, yaw], i) => { const c = npcs[8 + i]; const near = clamp(1 - Math.abs(z - zz) / 8); const s = put(c, hl(x + Math.sign(x) * near * 1.2, 0, zz), yaw); s.expr = near > 0.2 ? 'shock' : 'smile'; s.armL = [-2.6 * near, 0.6]; s.armR = [-2.6 * near, 0.6]; c.group.rotation.z = -Math.sign(x) * near * 0.5; });
      camSet(hl(2.6, 4.6, -36), hl(0, 4, lerp(10, -10, k)), 46);
      for (let j = 0; j < 8; j++) { const pp = papers[j]; const q = ((u - tA) * 1.6 + j / 8) % 1; pp.visible = true; pp.position.copy(hl((rnd(j) - 0.5) * 8, 2 + q * 7, z + 4 + q * 6)); pp.rotation.set(T * 5 + j, j, T * 3); }
      speedLines(0.45);
    } else {
      mood('in'); P.office.visible = true; const k = easeOut(seg(u, tC - 0.12, tC + 0.3)); const z = lerp(26, -1.5, k);
      binAt(of(0, 0, z), Math.PI); flameOn(lerp(1.3, 0.2, seg(u, tC + 0.3, tC + 0.8))); roll(jet, -z); const [, sn] = crew();
      // the sandwich keeps going: out of Sean's hand and SPLAT onto the principal's face
      const tL = tC + 0.4, tH = tC + 0.95, close = u > tC + 0.72;
      if (u > tL) sn.armL = [-2.2, 0.1];
      if (u > tL && u < tH) { const k = (u - tL) / (tH - tL); attach(P.sandwich, scene); const a = of(-1.1, 6.3, -0.8), e = of(0, 5.8, -7.7); P.sandwich.position.lerpVectors(a, e, k); P.sandwich.position.y += Math.sin(Math.PI * k) * 1.4; P.sandwich.rotation.set(k * 9, k * 2, k * 5); }
      else if (u >= tH) attach(P.sandwich, C.principal.neck, 0.4, 0.66, 0.6, Math.PI / 2, 0, 0.12);
      const dk = easeOut(seg(u, tC - 0.05, tC + 0.3)); odoor.rotation.set(-0.6 * dk, -1.9 * dk, 0.4 * dk); odoor.position.set(-3 - 5 * dk, 5 * Math.sin(dk * Math.PI) * 0.6, 12.5 - 9 * dk);
      const p = sitAt(C.principal, of(0, 0, -8.6), 0); p.expr = u > tC + 0.2 ? 'shock' : 'neutral'; p.armL = [-1.3, 0]; p.armR = [-1.3, 0];
      if (u >= tH) { const kh = u - tH; p.headPitch = -0.35 * Math.exp(-kh * 6) * Math.cos(kh * 20); p.armL = [-0.9, 0.9]; p.armR = [-0.9, 0.9]; }
      if (close) camSet(of(2.3, 6.2, -4.2), of(0, 5.7, -8.6), 42); else camSet(of(3.2, 8.2, -11.2), of(-0.5, 4.2, 8), 54);
      if (u > tC + 0.15) { const kk = u - tC - 0.15; shake = 0.4 * Math.exp(-kk * 5); for (let j = 0; j < 14; j++) { const pp = papers[j]; pp.visible = true; const a = rnd(j) * 6.28, r = 2 + rnd(j + 2) * 5; pp.position.copy(of(Math.cos(a) * r * Math.min(1, kk * 2), Math.max(0.05, 4 + kk * 9 * (0.6 + rnd(j)) - kk * kk * 9), -4 + Math.sin(a) * r * Math.min(1, kk * 2))); pp.rotation.set(kk * 7 + j, j, kk * 5); }
        for (let j = 0; j < 8; j++) puff(of((rnd(j) - 0.5) * 10, 1 + rnd(j + 1) * 5, 2 + (rnd(j + 2) - 0.5) * 8), 1.5 + kk * 2, 0.6 * Math.exp(-kk * 1.5), '#e8e2d8');
        if (!close) bigText('CRASH!', W_OUT / 2, 520, kk, '#ff4f6d', 190, -0.1); }
      if (u >= tH) { const kh = u - tH; shake = Math.max(shake, 0.25 * Math.exp(-kh * 7)); bigText('SPLAT!', W_OUT / 2, 520, kh, '#9be15d', 180, 0.08);
        for (let j = 0; j < 6; j++) { const a = rnd(j + 20) * 6.28; puff(of(Math.cos(a) * (0.5 + kh * 2), 5.8 + Math.sin(a) * (0.5 + kh * 2), -7.6), 0.12 + kh * 0.25, 0.9 * Math.exp(-kh * 4), j % 2 ? '#e8c48a' : '#7cc94a'); } }
    }
  };
  // office aftermath
  const officeAfter = () => {
    mood('in'); P.office.visible = true; binAt(of(0, 0, -1.5), Math.PI); jet.userData.hinge.rotation.x = -1.9; flameOn(0.12);
    odoor.rotation.set(-0.6, -1.9, 0.4); odoor.position.set(-8, 0, 3.5);
    const [b, s] = riders(); b.armL = [-1.2, 0.3]; b.armR = [-1.2, 0.3];
    const p = sitAt(C.principal, of(0, 0, -8.6), 0); p.expr = 'unimpressed'; p.armL = [-1.3, 0]; p.armR = [-1.3, 0]; attach(P.paperHead, C.principal.neck, 0.15, 2.32, 0, 0, 0.4, 0.08);
    for (let j = 0; j < 10; j++) { const pp = papers[j]; pp.visible = true; pp.position.copy(of(-8 + rnd(j) * 16, 0.05, -10 + rnd(j + 4) * 20)); pp.rotation.set(0, j, 0); }
    for (let j = 0; j < 6; j++) { const q = (T * 0.4 + j / 6) % 1; puff(of(-5 + j * 2, 1 + q * 4, 4 + rnd(j) * 4), 1.6 + q * 2, 0.35 * (1 - q), '#e8e2d8'); }
    return [b, s, p];
  };
  // 31: PRINCIPAL — "...Detention. FOR A WEEK."
  SH[31] = (u, d, S) => {
    const [b, s, p] = officeAfter(); b.expr = 'grin'; s.expr = 'worried'; s.armL = [-1.2, 0.3]; attach(P.smudge, C.principal.neck);
    const sl = seg(u, 0.2, 1.05); if (sl < 1) attach(P.sandwich, C.principal.neck, 0.4, 0.66 - sl * sl * 1.6, 0.6 + sl * 0.3, Math.PI / 2 + sl * sl * 0.6, 0, 0.12 + sl * 0.3);
    else attach(P.sandwich, C.principal.neck, 0, -1.6, 1.1, 0.2, 0.5, 0.1);
    const tf = w(S, 'for') - 0.05;
    if (u < tf) camLerp([of(2.6, 6.2, -3.6), of(0, 5.7, -8.6), 40], [of(1.8, 6.0, -4.2), of(0, 5.8, -8.6), 34], ease(u / tf));
    else { const k = easeOut(seg(u, tf, tf + 0.18)); camLerp([of(1.8, 6.0, -4.2), of(0, 5.8, -8.6), 34], [of(1.5, 5.7, -4.6), of(0, 5.05, -8.6), 36], k); p.expr = 'angry'; p.armL = [-1.6, 0.1]; p.armR = [-1.6, 0.1]; b.expr = 'shock'; s.expr = 'shock'; shake = 0.25 * Math.exp(-(u - tf) * 6); }
  };
  // 32: BOB — "For life."
  SH[32] = (u, d) => {
    const [b, s] = officeAfter(); b.expr = 'crazy'; b.headPitch = Math.sin(T * 9) * 0.12; b.headYaw = -0.2; s.expr = 'worried'; attach(P.smudge, C.principal.neck);
    camLerp([of(4.6, 7.6, -6.8), of(1.35, 7.0, -1.8), 38], [of(3.8, 7.4, -6.2), of(1.35, 7.0, -1.8), 34], ease(u / d));
  };
  // 33: Worth it. — then the end card
  SH[33] = (u, dFull, S) => {
    const END = 4.5, d = dFull - END; if (u > d) { endCard(u - d, END); return; }
    const [b, s] = officeAfter(); b.expr = 'crazy'; s.expr = 'smug'; s.headYaw = 0.25; s.armL = [-2.35, -0.25]; attach(P.smudge, C.principal.neck);
    camLerp([of(-4.4, 7.5, -6.6), of(-1.35, 7.0, -1.8), 36], [of(-3.6, 7.3, -6.0), of(-1.35, 7.1, -1.8), 32], ease(u / d));
    const tw = w(S, 'worth'); pill('WORTH IT', W_OUT / 2, 470, u - tw - 0.2, '#7dff7a', '#111', 100);
    for (let i = 0; i < 5; i++) sparkle(180 + i * 180, 700 + Math.sin(T * 3 + i) * 60, 24, T + i);
    tint('#000000', seg(u, d - 0.35, d));
  };

  const endCard = (u, D) => {
    mood('day'); P.ext.visible = true; camSet(ex(0, 40, 60), ex(0, 0, 0), 50);
    ov(() => {
      const bg = X.createLinearGradient(0, 0, 0, H_OUT); bg.addColorStop(0, '#3bb4ff'); bg.addColorStop(1, '#7b2bd1'); X.fillStyle = bg; X.fillRect(0, 0, W_OUT, H_OUT);
      X.save(); X.globalAlpha = 0.12; X.translate(W_OUT / 2, H_OUT * 0.42); X.rotate(u * 0.4); X.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { X.rotate(Math.PI / 6); X.beginPath(); X.moveTo(0, 0); X.lineTo(-90, -1400); X.lineTo(90, -1400); X.fill(); } X.restore();
      const pop = (t0) => easeBack(clamp((u - t0) * 3));
      const word = (s, y, t0, col, size, rot) => { const k = pop(t0); if (k <= 0) return; X.save(); X.translate(W_OUT / 2, y); X.scale(k, k); X.rotate(rot + Math.sin(u * 4) * 0.02); txt(s, 0, 0, size, col, '#000', 0.2); X.restore(); };
      word("WHAT'S", H_OUT * 0.2, 0.1, '#ffffff', 170, -0.06);
      word('YOUR', H_OUT * 0.29, 0.3, '#ffffff', 170, 0.04);
      word('WHIP?', H_OUT * 0.4, 0.5, '#ffe14d', 260, -0.05);
      // little toy cars bouncing under the title
      for (let i = 0; i < 4; i++) { const k = pop(0.8 + i * 0.12); if (k <= 0) continue; const x = W_OUT * (0.2 + i * 0.2), y = H_OUT * 0.52 - Math.abs(Math.sin(u * 5 + i)) * 30; X.save(); X.translate(x, y); X.scale(k, k); X.fillStyle = ['#e63946', '#f2c230', '#ff7ac8', '#2e7a4c'][i]; X.strokeStyle = '#000'; X.lineWidth = 6; roundRect(X, -70, -30, 140, 50, 18); X.fill(); X.stroke(); roundRect(X, -40, -62, 80, 40, 14); X.fill(); X.stroke(); X.fillStyle = '#9ad7ff'; roundRect(X, -30, -54, 60, 24, 8); X.fill(); X.fillStyle = '#111'; for (const wx of [-40, 40]) { X.beginPath(); X.arc(wx, 22, 18, 0, 7); X.fill(); } X.restore(); }
      { const kc = pop(1.3); if (kc > 0) { X.save(); X.translate(W_OUT / 2, H_OUT * 0.66); X.scale(kc, kc);
          X.fillStyle = '#ffffff'; X.strokeStyle = '#000'; X.lineWidth = 8; roundRect(X, -400, -95, 800, 190, 50); X.fill(); X.stroke();
          X.beginPath(); X.moveTo(-260, 92); X.lineTo(-300, 150); X.lineTo(-200, 92); X.closePath(); X.fill(); X.stroke(); X.fillRect(-266, 84, 72, 14);
          txt('COMMENT IT', 0, 6, 110, '#fe2c55', '#000', 0.14); X.restore(); } }
      { const ka = pop(1.6); if (ka > 0) { const y = H_OUT * 0.8 + Math.abs(Math.sin(u * 5)) * 40; X.save(); X.translate(W_OUT / 2, y); X.scale(ka, ka); X.fillStyle = '#ffe14d'; X.strokeStyle = '#000'; X.lineWidth = 10; X.beginPath(); X.moveTo(-45, -90); X.lineTo(45, -90); X.lineTo(45, 0); X.lineTo(100, 0); X.lineTo(0, 100); X.lineTo(-100, 0); X.lineTo(-45, 0); X.closePath(); X.fill(); X.stroke(); X.restore(); } }
      for (let i = 0; i < 6; i++) { const x = 150 + i * 160, y = H_OUT * 0.95 + Math.sin(u * 3 + i) * 20; X.save(); X.translate(x, y); X.rotate(u * 2 + i); X.fillStyle = '#ffe14d'; X.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? 8 : 26; const a = k * Math.PI / 4; X.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } X.fill(); X.restore(); }
      X.fillStyle = '#000'; X.globalAlpha = 1 - clamp(u / 0.25); X.fillRect(0, 0, W_OUT, H_OUT); X.globalAlpha = 1;
    });
  };

  // ---------------- captions ----------------
  const SPEAKER = { BOB: ['BOB', '#8a5a2a', () => C.bob], KID: ['KID', '#e8742a', () => C.kid], CROWD: ['EVERYBODY', '#7b2bd1', null], TEACHER: ['TEACHER', '#2f8f9d', () => C.teacher], RICH: ['RICH KID', '#c99a00', () => C.rich], PRINCIPAL: ['PRINCIPAL', '#1f3b5c', () => C.principal] };
  const chunks = timing.shots.map((S) => {
    const out2 = []; let cur = null;
    S.words.forEach((x) => {
      const clean = x.w.replace(/[.,:;"]+$/g, '').replace(/^"/, '').replace(/\.\.\./g, '').replace(/^\.+/, '');
      const key = clean.toLowerCase().replace(/[^a-z0-9'-]/g, '') || clean;
      const word = { t: clean.toUpperCase(), hl: S.hl.includes(key) };
      const brk = /[.,?!:"]$/.test(x.w) || /\.\.\.$/.test(x.w);
      if (!cur || cur.words.length >= 3 || (cur.len + clean.length > 13)) { cur = { s: x.s, words: [], len: 0, e: x.e }; out2.push(cur); }
      cur.words.push(word); cur.len += clean.length; cur.e = x.e; if (brk) cur = null;
    });
    out2.forEach((c, i) => { c.end = i + 1 < out2.length ? out2[i + 1].s : Math.min(S.start + S.dur, c.e + 0.35); });
    return out2;
  });
  const drawCaption = (si, t) => {
    const S = timing.shots[si]; const c = chunks[si].find((c2) => t >= c2.s - 0.02 && t < c2.end); if (!c) return;
    const pop = 1 + 0.2 * Math.max(0, 1 - (t - c.s) / 0.1); const size = 118, y = H_OUT * 0.72;
    X.save(); X.font = `${size}px "Luckiest Guy"`; X.textBaseline = 'middle'; X.lineJoin = 'round';
    const parts = c.words.map((wd) => ({ ...wd, w: X.measureText(wd.t).width })); const gap = 30; const total = parts.reduce((a, p2) => a + p2.w, 0) + gap * (parts.length - 1);
    const sc = Math.min(pop, (W_OUT - 100) / total); X.translate(W_OUT / 2, y); X.scale(sc, sc); let x = -total / 2;
    for (const p2 of parts) { X.lineWidth = 24; X.strokeStyle = '#000'; X.textAlign = 'left'; X.strokeText(p2.t, x, 6); X.fillStyle = p2.hl ? '#ffe14d' : '#ffffff'; X.fillText(p2.t, x, 0); x += p2.w + gap; }
    X.restore();
    const sp2 = SPEAKER[S.who];
    if (sp2) { X.save(); X.font = '56px "Luckiest Guy"'; const tw = X.measureText(sp2[0]).width; X.fillStyle = sp2[1]; roundRect(X, W_OUT / 2 - tw / 2 - 30, y - 170, tw + 60, 76, 38); X.fill(); X.lineWidth = 6; X.strokeStyle = '#fff'; X.stroke(); X.fillStyle = '#fff'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(sp2[0], W_OUT / 2, y - 128); X.restore(); }
  };

  // ---------------- frame ----------------
  const shots = timing.shots;
  async function renderFrame(t) {
    T = t; shake = 0; OV = []; puffI = 0;
    let si = shots.findIndex((S) => t >= S.start && t < S.start + S.dur); if (si < 0) si = shots.length - 1;
    const S = shots[si]; const u = t - S.start;
    used.clear(); allChars.forEach((c) => { c.group.visible = false; c.reset(); c.group.rotation.set(0, 0, 0, 'YXZ'); c.group.scale.setScalar(1); });
    SEAN.neck.scale.set(1, 1, 1); C.amara.hair.rotation.set(0, 0, 0); C.bob.hair.rotation.set(0, 0, 0); C.rich.acc.shades.position.y = 0;
    dynamic.forEach((o) => (o.visible = false)); holdables.forEach((o) => (o.visible = false)); cars.forEach((c) => (c.visible = false));
    W.doors.visible = true; W.doorMid.visible = true; W.bell.rotation.z = 0; W.bush.rotation.z = 0; odoor.rotation.set(0, 0, 0); odoor.position.set(-3, 0, 12.5);
    jet.userData.hinge.rotation.x = 0; flame.visible = false; cart.rotation.set(0, 0, 0); cart.userData.bad.rotation.y = 0; cart.userData.bad.position.y = 0.32;
    whips.forEach((o) => { o.rotation.set(0, 0, 0); lightsOn(o, 0); });
    mood('day');
    if (t < 0) { SH.cover(); used.forEach((c) => c.apply(1.3)); renderer.render(scene, cam); X.drawImage(glc, 0, 0, W_OUT, H_OUT); OV.forEach((f) => f()); return; }
    SH[S.id](u, S.dur, S);
    if (W.flag) W.flag.rotation.y = Math.sin(T * 2) * 0.15;
    const sp2 = SPEAKER[S.who];
    if (sp2 && sp2[2] && t >= S.vo_start && t < S.vo_start + S.vo_dur) { const c = sp2[2](); const e = S.env[Math.floor((t - S.vo_start) * 60)] || 0; c.s.talk = e > 0.22 ? 'open' : false; }
    if (S.who === 'N' && used.has(SEAN) && [9, 33].includes(S.id) && t >= S.vo_start && t < S.vo_start + S.vo_dur) { const e = S.env[Math.floor((t - S.vo_start) * 60)] || 0; SEAN.s.talk = e > 0.22 ? 'open' : false; }
    if (S.who === 'CROWD') LINE.forEach((L) => { if (used.has(L.c) && t >= S.vo_start && t < S.vo_start + S.vo_dur) { const e = S.env[Math.floor((t - S.vo_start) * 60)] || 0; L.c.s.talk = e > 0.22 ? 'open' : false; } });
    used.forEach((c) => c.apply(t));
    if (shake > 0) { cam.position.x += (rnd(t * 60) - 0.5) * shake * 2; cam.position.y += (rnd(t * 60 + 9) - 0.5) * shake * 2; }
    const tgt = cam.userData.target || V(0, 0, 0); const camDist = cam.position.distanceTo(tgt);
    cam.near = clamp(camDist * 0.04, 0.1, 6); cam.updateProjectionMatrix();
    const ext2 = clamp(25 * Math.pow(1.25, Math.ceil(Math.log(Math.max(1, camDist * 1.2 / 25)) / Math.log(1.25))), 25, 200);
    const texel = (2 * ext2) / sun.shadow.mapSize.x;
    const ld = V(40, 70, 35).normalize(), lr = V(0, 1, 0).cross(ld).normalize(), lu = ld.clone().cross(lr).normalize();
    const pr = Math.round(tgt.dot(lr) / texel) * texel, pu = Math.round(tgt.dot(lu) / texel) * texel, pd = tgt.dot(ld);
    const stgt = lr.clone().multiplyScalar(pr).add(lu.clone().multiplyScalar(pu)).add(ld.clone().multiplyScalar(pd));
    sun.position.copy(stgt).addScaledVector(ld, 86); sun.target.position.copy(stgt);
    sun.shadow.normalBias = 0.03 * Math.max(1, ext2 / 25); sun.shadow.bias = -0.0004 * Math.max(1, ext2 / 50);
    const sc2 = sun.shadow.camera; sc2.left = sc2.bottom = -ext2; sc2.right = sc2.top = ext2; sc2.near = 1; sc2.far = 300; sc2.updateProjectionMatrix();
    renderer.render(scene, cam); X.drawImage(glc, 0, 0, W_OUT, H_OUT);
    const vg = X.createRadialGradient(W_OUT / 2, H_OUT / 2, H_OUT * 0.35, W_OUT / 2, H_OUT / 2, H_OUT * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.22)'); X.fillStyle = vg; X.fillRect(0, 0, W_OUT, H_OUT);
    OV.forEach((f) => f());
    drawCaption(si, t);
  }
  return { renderFrame, out };
}
const W = {};
