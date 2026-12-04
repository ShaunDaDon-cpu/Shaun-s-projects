// "Aura Points": deterministic renderer, window.renderFrame(t) draws the frame at time t.
// Everything is built here from scratch: Maple Ridge High (outside, hallway, classroom, cafeteria) + the alley behind it where Bob lives.
import * as THREE from 'three';
import { Char, box, cyl, sphere, mat, canvasTex, plane, signTex, roundRect, clamp, lerp, ease, easeOut, easeBack, seg, rnd, makeTree, makeCar } from './kit.js';
import { SEAN_OUTFITS, BOB } from './cast.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W_OUT = 1080, H_OUT = 1920;
const RS = parseFloat(new URLSearchParams(location.search).get('rs') || '0.75');
const EXT = new THREE.Vector3(0, 0, 0);       // front of the school + courtyard
const HALL = new THREE.Vector3(300, 0, 0);    // locker hallway
const CLASS = new THREE.Vector3(500, 0, 0);   // classroom
const CAF = new THREE.Vector3(700, 0, 0);     // cafeteria
const ALLEY = new THREE.Vector3(900, 0, 0);   // alley behind the school (Bob's home)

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
  const ex = at(EXT), hl = at(HALL), cl = at(CLASS), cf = at(CAF), al = at(ALLEY);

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
    ext.add(box(96, 20, 22, bm, 0, 10, -32, 0));
    ext.add(box(98, 1.2, 24, '#e9e4da', 0, 20.4, -32, 0.1));
    const glass = new THREE.MeshStandardMaterial({ color: '#8fc4e6', metalness: 0.6, roughness: 0.08, emissive: '#26506e', emissiveIntensity: 0.25 });
    for (const y of [6.5, 14.5]) for (let i = -4; i <= 4; i++) { if (i === 0) continue; ext.add(box(8.4, 4.6, 0.3, glass, i * 10.4, y, -20.9, 0.02)); ext.add(box(9.0, 0.5, 0.6, '#f2eee6', i * 10.4, y - 2.6, -20.7, 0.05)); for (const dx of [-2.8, 0, 2.8]) ext.add(box(0.25, 4.6, 0.4, '#f2eee6', i * 10.4 + dx, y, -20.8, 0)); }
    // entrance block
    ext.add(box(20, 24, 4, '#e9e4da', 0, 12, -20, 0.1));
    ext.add(box(12, 8, 0.4, glass, 0, 4.2, -17.9, 0.02), box(0.4, 8, 0.6, '#3a3d44', 0, 4.2, -17.8, 0), box(12.6, 0.4, 0.6, '#3a3d44', 0, 8.3, -17.8, 0));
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
    bus.position.set(28, 0, 60); ext.add(bus);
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
  const driveCars = () => cars.forEach((c, i) => { const lane = i % 2 ? 3 : -3; const along = ((rnd(i) * 520 + (i % 2 ? 1 : -1) * T * 22) % 520 + 520) % 520 - 260; if (i < 5) { c.position.set(along, 0, [60, -70, 190, 60, -200][i] + lane); c.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2; } else { c.position.set([-110, 85, 230, -250, 85][i - 5] + lane, 0, along); c.rotation.y = i % 2 ? 0 : Math.PI; } });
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
    const ps = plane(5, 3, signTex('SCIENCE!', '#2bbd4b', '#ffffff', 512, 300)); ps.position.set(-15.65, 10, 0); ps.rotation.y = Math.PI / 2; cls.add(ps);
  }

  // ================= CAFETERIA =================
  const caf = new THREE.Group(); caf.position.copy(CAF); prop(caf, 'caf');
  const cafSeats = [];
  {
    floor(caf, 50, 44, tileTex(10, 9, '#eef1f4', '#dfe4ea'), 0.02, 0, 0);
    wall(caf, 50, 18, 0.6, '#f4efe2', 0, 9, -22); wall(caf, 0.6, 18, 44, '#f4efe2', -25, 9, 0); wall(caf, 50, 18, 0.6, '#f4efe2', 0, 9, 22);
    wall(caf, 0.6, 3, 44, '#f4efe2', 25, 1.5, 0); wall(caf, 0.6, 4, 44, '#f4efe2', 25, 16, 0);
    for (let z = -18; z <= 18; z += 7.2) { caf.add(box(0.2, 11, 6.6, mat('#cfeaff', { emissive: '#bfe3ff', emissiveIntensity: 0.9 }), 25.1, 8.5, z, 0)); caf.add(box(0.7, 11, 0.6, '#ffffff', 25, 8.5, z + 3.6, 0)); }
    const ceil = wall(caf, 51, 0.4, 45, '#fafafa', 0, 18, 0); ceil.receiveShadow = false;
    for (const x of [-15, -5, 5, 15]) for (const z of [-12, 0, 12]) caf.add(box(4, 0.1, 3, glow('#fffbe8', 1.2), x, 17.75, z, 0.02));
    // serving counter along the back
    caf.add(box(26, 3.6, 3, '#c9ced6', -6, 1.8, -19.5, 0.05), box(26, 0.3, 3.4, '#e8ecf0', -6, 3.75, -19.5, 0.05), box(26, 0.2, 3, glow('#fff2c8', 0.5), -6, 7.6, -19.5, 0.02));
    for (let i = 0; i < 6; i++) caf.add(box(3, 0.6, 2, ['#f2b134', '#7cc94a', '#e8742a', '#d8c6a0'][i % 4], -17 + i * 4.4, 4.1, -19.5, 0.1));
    const s1 = plane(16, 2.8, signTex('CAFETERIA', '#1f3b5c', '#ffffff', 1024, 180, 'Fredoka')); s1.position.set(-6, 12, -21.65); caf.add(s1);
    const s2 = plane(8, 3.4, canvasTex(512, 220, (g, w, h) => { g.fillStyle = '#2a2a2e'; g.fillRect(0, 0, w, h); g.fillStyle = '#7dff7a'; g.font = '600 44px Fredoka'; g.fillText('TODAY', 30, 60); g.fillStyle = '#fff'; g.font = '600 38px Fredoka'; g.fillText('Pizza  •  Salad', 30, 120); g.fillText('Fruit cup  •  Milk', 30, 175); })); s2.position.set(14, 10, -21.65); caf.add(s2);
    // long tables + benches
    for (const x of [-12, 4]) for (const z of [-6, 6]) {
      caf.add(box(12, 0.35, 3.4, '#ffffff', x, 3.0, z, 0.08), box(0.4, 2.9, 2.6, '#9aa3ad', x - 4.5, 1.45, z, 0), box(0.4, 2.9, 2.6, '#9aa3ad', x + 4.5, 1.45, z, 0));
      for (const sd of [-1, 1]) { caf.add(box(12, 0.3, 1.3, '#3a7bbf', x, 1.9, z + sd * 2.5, 0.06), box(0.3, 1.8, 0.3, '#9aa3ad', x - 4, 0.9, z + sd * 2.5, 0), box(0.3, 1.8, 0.3, '#9aa3ad', x + 4, 0.9, z + sd * 2.5, 0)); for (let k = 0; k < 4; k++) cafSeats.push([V(CAF.x + x - 4.2 + k * 2.8, 0, CAF.z + z + sd * 2.5), sd > 0 ? Math.PI : 0]); }
      for (let i = 0; i < 4; i++) caf.add(box(1.6, 0.12, 1.1, ['#3bb4ff', '#ff8fa8', '#f2b134'][i % 3], x - 4.2 + i * 2.8, 3.24, z + (i % 2 ? 0.8 : -0.8), 0.04));
    }
    const pl = new THREE.Group(); for (const [x, z] of [[-23, -18], [23, 19]]) { pl.add(cyl(1.0, 0.8, 1.6, '#c9a074', x, 0.8, z, 12), box(2.2, 3, 2.2, '#3faa4a', x, 3.0, z, 0.8)); } caf.add(pl);
  }

  // ================= ALLEY (Bob's home) =================
  const alley = new THREE.Group(); alley.position.copy(ALLEY); prop(alley, 'alley');
  const flies = [];
  {
    // cracked concrete with slab seams, stains and grit
    const concTex = rep(canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#7f7c76'; g.fillRect(0, 0, w, h); let s = 21; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 4000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.1)'; g.fillRect(r() * w, r() * h, 2, 2); }
      for (let i = 0; i < 7; i++) { const gr = g.createRadialGradient(r() * w, r() * h, 2, r() * w, r() * h, 40 + r() * 70); gr.addColorStop(0, 'rgba(30,25,20,0.28)'); gr.addColorStop(1, 'rgba(30,25,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
      g.strokeStyle = 'rgba(40,38,34,0.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, 1); g.lineTo(w, 1); g.moveTo(1, 0); g.lineTo(1, h); g.stroke();
      g.lineWidth = 1.6; g.strokeStyle = 'rgba(30,28,25,0.8)'; for (let i = 0; i < 6; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 50; y += (r() - 0.3) * 30; g.lineTo(x, y); } g.stroke(); } }), 3, 22);
    floor(alley, 16, 130, concTex, 0.02, 0, -20);
    // tall grimy brick walls: grey-painted brick on the left, dark brown brick on the right
    for (const sd of [-1, 1]) { const bm = new THREE.MeshStandardMaterial({ map: brickTex(4, 12, sd < 0 ? '#6d6c6e' : '#6a4638'), roughness: 0.95 }); const b = box(6, 34, 130, bm, sd * 10.5, 17, -20, 0); b.castShadow = true; alley.add(b); }
    // graffiti + grime along the lower walls (made-up tags, no real names or logos)
    const TAGS = ['ZONK', 'KRASH', 'SKEE', 'BLOX', 'NOVA', 'WAVY', 'DUSK', 'LOOP', 'ZIGGY', 'R1D', 'OKAY', 'MRH', 'FLIP', 'JAX', 'YEET', 'BOING'];
    const gCols = ['#ff4f6d', '#ff7ac8', '#f2f2f2', '#5fe08a', '#4fc3ff', '#ffd23f', '#b57bff', '#e63946'];
    for (const sd of [-1, 1]) for (let pnl = 0; pnl < 4; pnl++) {
      const tex = canvasTex(1536, 384, (g, w, h) => { let s = 101 + pnl * 7 + (sd + 1) * 31; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
        const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(20,18,16,0.75)'); gr.addColorStop(0.25, 'rgba(20,18,16,0.25)'); gr.addColorStop(1, 'rgba(20,18,16,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(15,12,10,0.18)'; g.fillRect(r() * w, 0, 3 + r() * 6, h * (0.3 + r() * 0.6)); }
        g.lineJoin = 'round'; g.lineCap = 'round';
        for (let i = 0; i < 9; i++) { const x = 60 + r() * (w - 160), y = 150 + r() * 160, c = gCols[Math.floor(r() * gCols.length)], c2 = gCols[Math.floor(r() * gCols.length)];
          if (r() < 0.55) { const sz = 70 + r() * 70; g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.3); g.font = `${sz}px "Luckiest Guy"`; g.lineWidth = sz * 0.22; g.strokeStyle = '#111'; g.strokeText(TAGS[Math.floor(r() * TAGS.length)], 0, 0); g.lineWidth = sz * 0.1; g.strokeStyle = c2; g.strokeText(TAGS[Math.floor(r() * TAGS.length)].slice(0, 0) || '', 0, 0); g.fillStyle = c; g.fillText(TAGS[Math.floor(r() * TAGS.length)], 0, 0); g.restore(); }
          else { g.strokeStyle = c; g.lineWidth = 5 + r() * 6; g.beginPath(); let px = x, py = y; g.moveTo(px, py); for (let k = 0; k < 9; k++) { const nx = px + 20 + r() * 40, ny = y + (r() - 0.5) * 120; g.bezierCurveTo(px + 30, py - 70, nx - 30, ny + 70, nx, ny); px = nx; py = ny; } g.stroke(); }
          if (r() < 0.5) { g.strokeStyle = c; g.lineWidth = 3; for (let k = 0; k < 5; k++) { const dx = x + r() * 200; g.beginPath(); g.moveTo(dx, y + 10); g.lineTo(dx, y + 30 + r() * 60); g.stroke(); } } } });
      const pl = plane(32, 8, tex, { transparent: true }); pl.rotation.y = -sd * Math.PI / 2; pl.position.set(sd * 7.44, 4, 28 - pnl * 32); alley.add(pl); }
    // drainpipes and a long horizontal pipe like the photo
    const pipeM = mat('#9a9a9e', { metalness: 0.5, roughness: 0.4 });
    for (const z of [28, 4, -22]) alley.add(cyl(0.22, 0.22, 30, pipeM, -7.2, 15, z, 10));
    const hp = cyl(0.2, 0.2, 70, pipeM, -7.15, 5.2, 0, 10); hp.rotation.x = Math.PI / 2; alley.add(hp);
    for (let z = -34; z <= 34; z += 6) alley.add(box(0.3, 0.12, 0.12, '#55555a', -7.3, 5.2, z, 0.02));
    alley.add(cyl(0.25, 0.25, 30, pipeM, 7.2, 15, -26, 8));
    alley.add(box(2.2, 1.8, 1.6, '#b8b8bc', 6.6, 9, 2, 0.1), box(2.2, 1.8, 1.6, '#b8b8bc', -6.6, 12, -24, 0.1));
    // the old dumpster, now with graffiti on its side
    const dm = mat('#2f6b4a'); alley.add(box(4, 4, 7, dm, 5.2, 2.2, -14, 0.1), box(4.4, 0.4, 7.4, '#24553a', 5.2, 4.3, -14, 0.05)); const lid = box(4.4, 0.25, 3.6, '#24553a', 5.2, 4.8, -16, 0.05); lid.rotation.x = 0.4; alley.add(lid);
    for (const z of [-11, -17]) { const wh = cyl(0.4, 0.4, 0.4, '#111', 6.8, 0.4, z); wh.rotation.z = Math.PI / 2; alley.add(wh); }
    const binTag = (word, c) => canvasTex(512, 256, (g, w, h) => { g.lineJoin = 'round'; g.font = '130px "Luckiest Guy"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 26; g.strokeStyle = '#111'; g.strokeText(word, w / 2, h / 2); g.fillStyle = c; g.fillText(word, w / 2, h / 2); g.strokeStyle = '#f2f2f2'; g.lineWidth = 6; g.beginPath(); g.moveTo(40, 210); g.bezierCurveTo(160, 160, 330, 250, 470, 190); g.stroke(); });
    const dTag = plane(6, 3, binTag('ZONK', '#ff7ac8'), { transparent: true }); dTag.rotation.y = -Math.PI / 2; dTag.position.set(3.17, 2.3, -14); alley.add(dTag);
    // green wheelie bins with tags (like the photo) — the front-left one is the bin Bob pops out of
    const wheelieBin = (x, z, ry, word, c) => { const g = new THREE.Group(); const bm2 = mat('#2e7a4c');
      g.add(box(4.4, 0.2, 3.4, bm2, 0, 0.6, 0, 0.02)); // floor
      g.add(box(4.4, 3.8, 0.18, bm2, 0, 2.0, 1.62, 0.04), box(4.4, 3.8, 0.18, bm2, 0, 2.0, -1.62, 0.04), box(0.18, 3.8, 3.4, bm2, 2.12, 2.0, 0, 0.04), box(0.18, 3.8, 3.4, bm2, -2.12, 2.0, 0, 0.04));
      g.add(box(4.6, 0.22, 0.3, '#24603b', 0, 3.85, 1.7, 0.05));
      const hinge = new THREE.Group(); hinge.position.set(0, 3.95, -1.7); const lid2 = box(4.6, 0.22, 3.6, '#256b42', 0, 0, 1.8, 0.06); hinge.add(lid2); g.add(hinge); g.userData.hinge = hinge;
      for (const sx of [-1.6, 1.6]) { const wh = cyl(0.45, 0.45, 0.35, '#151515', sx, 0.45, -1.3, 14); wh.rotation.z = Math.PI / 2; g.add(wh); }
      const tg = plane(3.6, 1.8, binTag(word, c), { transparent: true }); tg.position.set(0, 2.3, 1.73); g.add(tg);
      g.position.set(x, 0, z); g.rotation.y = ry; alley.add(g); return g; };
    W.popBin = wheelieBin(-5.0, 11, 0.45, 'NOVA', '#5fe08a');
    wheelieBin(5.0, -34, -0.2, 'SKEE', '#4fc3ff'); wheelieBin(4.2, -40, 0.15, 'WAVY', '#ffd23f');
    // fire escape on the right wall + the back building at the end of the alley
    for (const y of [10, 17, 24]) { alley.add(box(2.6, 0.2, 9, '#2a2a2e', 6.2, y, -36, 0)); for (let z = -40; z <= -32; z += 1) alley.add(box(0.08, 1.8, 0.08, '#2a2a2e', 4.95, y + 0.9, z, 0)); }
    alley.add(box(16, 40, 1, new THREE.MeshStandardMaterial({ map: brickTex(4, 9, '#7a4a3a'), roughness: 0.9 }), 0, 20, -50, 0));
    for (let row = 0; row < 5; row++) for (let col = 0; col < 3; col++) { const lit = (row * 3 + col) % 4 === 1; alley.add(box(2.6, 3.2, 0.2, lit ? glow('#ffc98a', 1.1) : mat('#2b3140', { metalness: 0.3, roughness: 0.2 }), -4.5 + col * 4.5, 9 + row * 6, -49.45, 0.02), box(3.0, 0.25, 0.4, '#c7b8a4', -4.5 + col * 4.5, 7.3 + row * 6, -49.3, 0.02)); }
    for (const y of [12, 18, 24, 30]) { alley.add(box(11, 0.2, 2.4, '#1f1f23', 0, y, -48.6, 0)); for (let x = -5.4; x <= 5.4; x += 0.9) alley.add(box(0.07, 1.6, 0.07, '#1f1f23', x, y + 0.8, -47.45, 0)); alley.add(box(11, 0.08, 0.08, '#1f1f23', 0, y + 1.6, -47.45, 0)); const st2 = box(0.9, 0.12, 7.5, '#1f1f23', 3.5, y - 3, -48.6, 0); st2.rotation.x = 0; st2.rotation.z = 0; st2.rotation.set(0, Math.PI / 2, 0.75); alley.add(st2); }
    const door = box(5, 6, 0.3, '#3c3c40', -1.5, 3, -49.4, 0.04); alley.add(door); const dTg = plane(5, 2.5, binTag('BOING', '#ff4f6d'), { transparent: true }); dTg.position.set(-1.5, 3.2, -49.2); alley.add(dTg);
    // chain-link gate at the mouth of the alley (left side, half open)
    const chain = rep(canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(70,70,74,0.95)'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); }), 6, 8);
    const gate = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 9), new THREE.MeshStandardMaterial({ map: chain, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 })); gate.position.set(-5.2, 4.5, 40); gate.rotation.y = 0.5; alley.add(gate);
    alley.add(cyl(0.18, 0.18, 9.4, '#3a3a3e', -7.3, 4.7, 41.0, 8), cyl(0.18, 0.18, 9.4, '#3a3a3e', 7.3, 4.7, 41.0, 8), cyl(0.12, 0.12, 9.2, '#3a3a3e', -3.25, 4.6, 39.0, 8));
    // trash scattered all down the alley: papers, cardboard, little bags, cans, bottles
    for (let i = 0; i < 70; i++) { const sd = i % 2 ? 1 : -1, x = sd * (4.2 + rnd(i) * 2.8), z = 36 - rnd(i + 50) * 80; if (Math.abs(x + 4.2) < 4 && Math.abs(z + 6) < 5) continue; if (x < -3 && Math.abs(z - 11) < 3) continue; const k = i % 5;
      let o; if (k === 0) o = box(0.7, 0.03, 0.9, i % 3 ? '#f1eee4' : '#ddd6c2', x, 0.05, z, 0.005);
      else if (k === 1) o = box(1.6 + rnd(i + 3), 0.06, 1.2, '#b98a55', x, 0.06, z, 0.01);
      else if (k === 2) { o = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshStandardMaterial({ color: i % 4 ? '#18181a' : '#e8e8ee', roughness: 0.3 })); o.scale.set(1, 0.7, 0.9); o.position.set(x, 0.38, z); o.castShadow = true; }
      else if (k === 3) { o = cyl(0.14, 0.14, 0.4, ['#c0392b', '#2f8f9d', '#9a9aa0'][i % 3], x, 0.14, z, 8); o.rotation.z = Math.PI / 2; }
      else { o = cyl(0.1, 0.16, 0.6, '#3f7d4a', x, 0.16, z, 8); o.rotation.z = Math.PI / 2; }
      o.rotation.y = rnd(i + 9) * 3; alley.add(o); }
    // warm lamp over Bob's spot
    alley.add(box(0.6, 0.6, 2, '#2a2a2e', -7.0, 13, -4, 0.05), box(1.4, 0.6, 1, glow('#ffd48a', 2.2), -6.4, 12.5, -3.2, 0.2));
    const lampLight = new THREE.PointLight('#ffc070', 30, 26, 1.6); lampLight.position.set(-5.8, 12, -3); alley.add(lampLight);
    // ---- Bob's home: flattened cardboard, two black trash bags, HELP sign, tall cup, scattered papers ----
    const home = new THREE.Group(); home.position.set(-4.2, 0, -6); alley.add(home); W.home = home;
    const card1 = box(5.6, 0.08, 3.4, '#b98a55', 0.4, 0.06, 0.6, 0.01); card1.rotation.y = 0.12; const card2 = box(3.6, 0.08, 2.6, '#c9a06a', 1.8, 0.1, 2.4, 0.01); card2.rotation.y = -0.4; home.add(card1, card2);
    const bagM = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.25, metalness: 0.15 });
    const bag = (x, z, sx, sy, sz, ry) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), bagM); b.scale.set(sx, sy, sz); b.position.y = sy * 0.9; b.castShadow = true; b.receiveShadow = true; g.add(b);
      for (let i = 0; i < 4; i++) { const w2 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), bagM); w2.position.set(Math.cos(i * 1.7) * sx * 0.7, sy * (0.5 + 0.35 * rnd(i + x)), Math.sin(i * 1.7) * sz * 0.7); w2.castShadow = true; g.add(w2); }
      const knot = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 8), bagM); knot.position.set(0, sy * 1.85, 0); g.add(knot); const ear1 = box(0.5, 0.2, 0.15, bagM, 0.25, sy * 2.2, 0, 0.05); ear1.rotation.z = 0.6; const ear2 = ear1.clone(); ear2.position.x = -0.25; ear2.rotation.z = -0.6; g.add(ear1, ear2);
      g.position.set(x, 0, z); g.rotation.y = ry; home.add(g); return g; };
    bag(-0.6, 0.2, 1.7, 1.15, 1.5, 0.3); bag(1.4, -0.4, 1.5, 1.0, 1.4, -0.5);
    // HELP sign leaning on the bags
    const hs = new THREE.Group(); hs.add(box(2.8, 1.9, 0.08, '#c39a63', 0, 0, 0, 0.02)); const ht = plane(2.6, 1.7, canvasTex(256, 170, (g, w, h) => { g.fillStyle = '#c9a06a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,60,30,0.4)'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 20 + i * 26); g.lineTo(w, 22 + i * 26); g.stroke(); } g.font = '96px "Luckiest Guy"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1a1a1a'; g.fillText('Help', w / 2, h / 2 + 6); })); ht.position.z = 0.05; hs.add(ht); hs.position.set(2.6, 1.0, 1.7); hs.rotation.set(-0.35, -0.5, 0.04); home.add(hs);
    // tall cup
    home.add(cyl(0.32, 0.24, 1.2, '#efeae0', 3.3, 0.62, 0.4, 14), cyl(0.34, 0.34, 0.12, '#d6402e', 3.3, 1.25, 0.4, 14), cyl(0.04, 0.04, 0.7, '#e63946', 3.42, 1.55, 0.4, 6));
    // scattered papers + litter
    for (let i = 0; i < 14; i++) { const p = box(0.7, 0.03, 0.9, i % 3 ? '#f4f1e6' : '#e8e0c8', -2 + rnd(i) * 7.5, 0.05 + i * 0.003, -1.5 + rnd(i + 4) * 5.5, 0.005); p.rotation.y = rnd(i + 9) * 3; home.add(p); }
    for (let i = 0; i < 3; i++) { const c = cyl(0.18, 0.18, 0.5, ['#c0392b', '#2f8f9d', '#9a9aa0'][i], -1.8 + i * 2.4, 0.18, 3.2 - i * 0.6, 10); c.rotation.z = Math.PI / 2; c.rotation.y = i; home.add(c); }
  }
  const sandwich = hold(new THREE.Group(), 'sandwich');
  sandwich.add(box(1.0, 0.18, 0.8, '#e8c48a', 0, 0, 0, 0.06), box(1.04, 0.08, 0.84, '#7cc94a', 0, 0.12, 0, 0.02), box(0.98, 0.1, 0.8, '#c9564a', 0, 0.2, 0, 0.02), box(1.0, 0.18, 0.8, '#e8c48a', 0, 0.32, 0, 0.06));
  const banana = hold(new THREE.Group(), 'banana'); // a peel lying on the ground: stubby middle + three splayed flaps
  banana.add(box(0.34, 0.3, 0.34, '#f5d23a', 0, 0.15, 0, 0.1), box(0.12, 0.14, 0.12, '#5a4320', 0, 0.36, 0, 0.03));
  for (let i = 0; i < 3; i++) { const f = new THREE.Group(); f.rotation.y = i * 2.1 + 0.3; const fl = box(0.3, 0.07, 0.8, '#f5d23a', 0, 0.04, 0.45, 0.03); fl.rotation.x = -0.12; const tip = box(0.18, 0.06, 0.14, '#9b7a2a', 0, 0.06, 0.84, 0.02); f.add(fl, tip); banana.add(f); }
  banana.scale.setScalar(1.35);
  const phone = hold(new THREE.Group(), 'phone'); phone.add(box(0.5, 0.06, 0.9, '#111', 0, 0, 0, 0.04)); const scr = box(0.44, 0.02, 0.8, glow('#7fd3ff', 1.5), 0, 0.035, 0, 0.01); phone.add(scr);
  const hoodie = hold(new THREE.Group(), 'hoodie'); hoodie.add(box(1.9, 1.7, 0.5, '#1c1c1e', 0, -0.9, 0, 0.15), box(0.6, 1.4, 0.45, '#1c1c1e', -1.2, -0.9, 0, 0.12), box(0.6, 1.4, 0.45, '#1c1c1e', 1.2, -0.9, 0, 0.12), box(1.2, 0.5, 0.5, '#2a2a2c', 0, 0.1, -0.1, 0.2));
  const tray = hold(new THREE.Group(), 'tray'); tray.add(box(1.6, 0.1, 1.1, '#3bb4ff', 0, 0, 0, 0.03), box(0.6, 0.12, 0.5, '#f2b134', -0.3, 0.12, 0, 0.05), sphere(0.2, '#e63946', 0.4, 0.2, 0.1), cyl(0.16, 0.16, 0.45, '#ffffff', 0.45, 0.28, -0.3, 10));

  // ---------------- cast ----------------
  const shirts = ['#2bbd4b', '#ff8fa8', '#3bb4ff', '#f2b134', '#a35bff', '#ff6b3b', '#20c9b0', '#e8e8e8', '#e63946', '#5b6bff', '#f4f1e6', '#1f3b5c'];
  const pants = ['#2d3a6a', '#333', '#5a3a22', '#1f4d2b', '#4a4a5a', '#8a8a8c'];
  const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#5c3a21', '#6b4026'];
  const hairs = ['messy', 'spiky', 'long', 'slick', 'buzz', 'bun', 'fade', 'afro', 'twists', 'wavy', 'coils'];
  const hairCols = ['#2b1a10', '#5a3418', '#e8c34a', '#151515', '#b5522a', '#7a4a25'];
  const C = {
    sean: new Char(SEAN_OUTFITS.jeans),
    bob: new Char(BOB),
    bobAura: new Char({ ...BOB, sign: 'AURA\nIS NEAR!' }),
    amara: new Char({ skin: '#8d5a3b', shirt: '#f6c1cf', decal: 'cardigan', pants: '#3d5a80', hair: 'long', hairColor: '#1a1210', shoes: '#ffffff', earrings: true, faceStyle: 'toon', expr: 'smile' }),
    teacher: new Char({ skin: '#f1c27d', shirt: '#a8d4ff', decal: 'vest', pants: '#5a4a3a', hair: 'bun', hairColor: '#8a8a8a', shoes: '#5a3a22', glasses: true, expr: 'smile' }),
    kid: new Char({ skin: '#e0ac69', shirt: '#ff6b3b', decal: 'star', pants: '#2d3a6a', hair: 'spiky', hairColor: '#2b1a10', shoes: '#ffffff', backpack: '#2bbd4b', expr: 'smile' }),
    hooper: new Char({ skin: '#5c3a21', shirt: '#e63946', sleeves: false, pants: '#222', hair: 'fade', hairColor: '#120c08', shoes: '#ffffff', expr: 'grin' }),
    corny: new Char({ skin: '#ffdbac', shirt: '#a35bff', decal: 'heart', pants: '#8a6a3a', hair: 'bowl', hairColor: '#e8c34a', shoes: '#ff4fa0', glasses: true, expr: 'grin' }),
    gone: new Char({ skin: '#c68642', shirt: '#e8e8e8', decal: 'polo', pants: '#4a4a5a', hair: 'messy', hairColor: '#2b1a10', shoes: '#333', expr: 'worried' }),
    roaster: new Char({ skin: '#f1c27d', shirt: '#20c9b0', decal: 'hoodie', pants: '#333', hair: 'slick', hairColor: '#b5522a', shoes: '#fff', cap: '#111111', capBack: true, expr: 'grin' }),
  };
  const npcs = [];
  for (let i = 0; i < 26; i++) npcs.push(new Char({ skin: skins[i % 7], shirt: shirts[i % 12], pants: pants[i % 6], hair: hairs[(i * 7) % 11], hairColor: hairCols[(i * 5) % 6], shoes: ['#ffffff', '#222', '#e63946'][i % 3], decal: ['star', 'hoodie', null, 'polo', 'stripes'][i % 5], backpack: i % 3 === 0 ? ['#2bbd4b', '#3a7bbf', '#f2b134', '#e63946'][i % 4] : undefined, expr: ['smile', 'happy', 'grin', 'smile'][i % 4] }));
  const allChars = [...Object.values(C), ...npcs];
  allChars.forEach((c) => scene.add(c.group));
  const npcAura = npcs.map((_, i) => [870, 2310, 15200, 640, 5100, 120, 9800, 3300, 42, 7700, 1900, 260][i % 12]);

  // fading: give a character its own materials so it can turn see-through
  // fading: the frame is rendered with and without the character and the two are blended,
  // so the whole body (hair included) turns evenly see-through instead of stacking transparent layers
  const fadeable = (c) => {
    const torsoMeshes = [], all = [];
    c.group.traverse((o) => {
      if (!o.isMesh) return; all.push(o);
      let torso = false; for (let p = o.parent; p; p = p.parent) { if (p === c.armL || p === c.armR) torso = true; if (p === c.neck) { torso = false; break; } if (p === c.group) break; }
      if (o.parent === c.upper) torso = true;
      if (torso && o.material !== c.skinM) torsoMeshes.push(o);
    });
    c.fadeA = 1; c.fadeT = 1;
    c.fade = (a, torsoA = a) => { c.fadeA = a; c.fadeT = torsoA; all.forEach((o) => (o.castShadow = a > 0.5)); };
    c.onlyTorso = (on) => { const keep = new Set(torsoMeshes); all.forEach((o) => { if (!keep.has(o)) o.visible = !on; }); };
  };
  fadeable(C.sean); fadeable(C.gone);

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
  const notes = (x, y) => ov(() => { X.save(); for (let i = 0; i < 4; i++) { const k = ((T * 1.1 + i / 4) % 1); X.globalAlpha = 1 - k; const xx = x + Math.sin(k * 6 + i) * 70 + (i - 1.5) * 60, yy = y - k * 300; txt(i % 2 ? '♫' : '♪', xx, yy, 90, ['#ffe14d', '#ff4fa0', '#7dff7a', '#7fd3ff'][i], '#000', 0.1, 'center', 'sans-serif'); } X.restore(); });
  const hearts = (x, y) => ov(() => { X.save(); for (let i = 0; i < 6; i++) { const k = ((T * 0.7 + i / 6) % 1); X.globalAlpha = 1 - k; txt('♥', x + Math.sin(k * 5 + i * 2) * 120, y - k * 380, 70 + (i % 3) * 20, '#ff4fa0', '#fff', 0.08, 'center', 'sans-serif'); } X.restore(); });
  const stars = (x, y) => ov(() => { for (let i = 0; i < 4; i++) { const a = T * 5 + i * Math.PI / 2; X.save(); X.translate(x + Math.cos(a) * 110, y + Math.sin(a) * 30); X.rotate(T * 6); X.fillStyle = '#ffe14d'; X.strokeStyle = '#000'; X.lineWidth = 4; X.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? 12 : 30, aa = -Math.PI / 2 + k * Math.PI / 5; X.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } X.closePath(); X.fill(); X.stroke(); X.restore(); } });
  const poof = (x, y, p) => ov(() => { if (p <= 0 || p >= 1) return; X.save(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = 40 + easeOut(p) * 220; X.globalAlpha = (1 - p) * 0.9; X.fillStyle = '#f4f4f4'; X.beginPath(); X.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 70 * (1 - p * 0.5), 0, 7); X.fill(); } X.restore(); });
  const headPt = (c, dy = 0) => c.neck.localToWorld(V(0, 1.75 + dy, 0));
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  // AURA tag floating over a head
  const auraCol = (n) => (n >= 100000 ? ['#ffd23b', '#5a3a00'] : n >= 3000 ? ['#7dff7a', '#0f3a1a'] : n >= 500 ? ['#ffe14d', '#3a2a00'] : ['#ff5a5a', '#3a0a0a']);
  const aura = (c, val, opts = {}) => ov(() => {
    const [x, y, z] = toScreen(headPt(c, opts.dy || 0)); if (z > 1) return;
    const k = opts.k ?? 1; if (k <= 0) return;
    const sc = (opts.size || 1) * easeBack(clamp(k * 2)); const label = typeof val === 'number' ? fmt(val) : val;
    const [col, dark] = opts.col || (typeof val === 'number' ? auraCol(val) : ['#cfd2d8', '#22242a']);
    X.save(); X.translate(x, y - 40 + Math.sin(T * 2.4 + x) * 6); X.scale(sc, sc); X.globalAlpha = opts.alpha ?? 1;
    if (opts.glitch) X.translate((rnd(Math.floor(T * 30)) - 0.5) * 18 * opts.glitch, 0);
    X.font = '64px "Luckiest Guy"'; const tw = X.measureText(label).width + 60;
    const gl = X.createRadialGradient(0, 0, 10, 0, 0, tw * 0.8); gl.addColorStop(0, col + '66'); gl.addColorStop(1, col + '00'); X.fillStyle = gl; X.fillRect(-tw, -tw * 0.6, tw * 2, tw * 1.2);
    X.fillStyle = dark + 'dd'; roundRect(X, -tw / 2, -46, tw, 92, 46); X.fill(); X.lineWidth = 6; X.strokeStyle = col; X.stroke();
    X.font = '26px "Luckiest Guy"'; X.fillStyle = col; X.textAlign = 'center'; X.fillText('AURA', 0, -62);
    if (opts.glitch) { X.globalAlpha *= 0.6; txt(label, 6, 4, 64, '#ff2d6b', 'rgba(0,0,0,0)', 0); txt(label, -6, 2, 64, '#2de1ff', 'rgba(0,0,0,0)', 0); X.globalAlpha = opts.alpha ?? 1; }
    txt(label, 0, 4, 64, col, '#000', 0.12);
    X.restore();
  });
  // +/- popups that float up from a head
  const delta = (c, val, p, opts = {}) => ov(() => {
    if (p <= 0 || p >= 1) return; const [x, y] = toScreen(headPt(c, 0.4)); const up = val > 0;
    X.save(); X.globalAlpha = clamp((1 - p) * 3); X.translate(x + (opts.dx || 160), y - 120 - easeOut(p) * 220); const s = easeBack(clamp(p * 5)) * (opts.size || 1); X.scale(s, s); X.rotate(up ? -0.08 : 0.08);
    txt((up ? '+' : '') + fmt(val), 0, 0, 100, up ? '#7dff7a' : '#ff4545', '#000', 0.2); X.restore();
  });
  const fliesAt = (v, n = 6, r = 60) => ov(() => { const [x, y] = toScreen(v); X.save(); for (let i = 0; i < n; i++) { const a = T * (7 + i) + i * 2, b = T * (5 + i * 0.7); const fx = x + Math.cos(a) * r * (0.6 + 0.4 * Math.sin(b)), fy = y - 30 + Math.sin(a * 1.3) * r * 0.6; X.fillStyle = '#111'; X.beginPath(); X.ellipse(fx, fy, 7, 5, 0, 0, 7); X.fill(); X.fillStyle = 'rgba(220,230,255,0.7)'; const fl = Math.sin(T * 80 + i) > 0 ? 8 : 3; X.beginPath(); X.ellipse(fx - 5, fy - 6, 6, fl, -0.5, 0, 7); X.ellipse(fx + 5, fy - 6, 6, fl, 0.5, 0, 7); X.fill(); X.strokeStyle = 'rgba(0,0,0,0.25)'; X.lineWidth = 2; X.beginPath(); X.moveTo(fx - 18, fy + 4); X.quadraticCurveTo(fx - 10, fy + 10, fx - 4, fy + 2); X.stroke(); } X.restore(); });
  const glowBody = (c, col, a) => ov(() => { if (a <= 0) return; const [x, y] = toScreen(c.upper.localToWorld(V(0, 1, 0))); const g = X.createRadialGradient(x, y, 20, x, y, 520); g.addColorStop(0, col.replace(')', `,${0.5 * a})`).replace('rgb', 'rgba')); g.addColorStop(1, col.replace(')', ',0)').replace('rgb', 'rgba')); X.fillStyle = g; X.fillRect(x - 520, y - 520, 1040, 1040); });
  const frontCam = (c, dist, h, side = 0, fov = 40, lookH = 4.75) => {
    const p = c.group.position, y = c.group.rotation.y, f = V(Math.sin(y), 0, Math.cos(y)), r = V(Math.cos(y), 0, -Math.sin(y));
    return [p.clone().addScaledVector(f, dist).addScaledVector(r, side).add(V(0, h, 0)), p.clone().add(V(0, lookH, 0)), fov];
  };
  const walkS = (s, speed = 8, amt = 1, off = 0) => { s.walk = T * speed + off; s.walkAmt = amt; };
  const hallKids = (opts = {}) => { // students hanging around the lockers
    const spots = opts.spots || [[-4.6, -8, 1.4], [-4.4, -12, 1.6], [4.6, -6, -1.6], [4.2, -14, -1.4], [-4.6, -20, 1.6], [4.4, -22, -1.5], [4.8, 8, -1.6], [-4.8, 12, 1.5]];
    spots.forEach(([x, z, yaw], i) => { const c = npcs[(opts.off || 0) + i]; const s = put(c, hl(x, 0, z), yaw); s.expr = opts.expr || ['smile', 'happy', 'smile', 'grin'][i % 4]; if (opts.talk) s.talk = Math.sin(T * 2 + i) > 0.3; s.headYaw = Math.sin(T * 0.8 + i) * 0.2; if (opts.react) opts.react(s, c, i); });
  };
  const hallWalkers = (n0, n1, zr = [-50, 25]) => { for (let i = n0; i < n1; i++) { const c = npcs[i]; const dir = i % 2 ? 1 : -1; const x = (i % 4 < 2 ? -2 : 2) + (rnd(i) - 0.5); const span = zr[1] - zr[0]; const z = zr[0] + (((rnd(i + 3) * span + dir * 6 * T) % span) + span) % span; const s = put(c, hl(x, 0, z), dir > 0 ? 0 : Math.PI); walkS(s, 8, 1, i); } };
  const classKids = (opts = {}) => { desks.forEach((d, i) => { if (opts.skip === i) return; const c = npcs[12 + i]; const s = sitAt(c, V(d.x, 0, d.z + 0.9), Math.PI); s.expr = opts.expr || 'neutral'; if (opts.react) opts.react(s, c, i); }); };
  const cafKids = (opts = {}) => { cafSeats.forEach(([p, yaw], i) => { if (i % 2 && !opts.full) return; if (opts.skip && opts.skip.includes(i)) return; const c = npcs[i % 26]; if (used.has(c)) return; const s = sitAt(c, p, yaw); s.expr = ['smile', 'happy', 'grin', 'smile'][i % 4]; s.talk = Math.sin(T * 2 + i) > 0.4; s.armL = [-1.3, 0]; if (opts.react) opts.react(s, c, i); }); };

  // ================= SHOTS =================
  const SH = {};
  const SEAN = C.sean;
  // 1: establishing — drone down onto Maple Ridge High, numbers over every head
  SH[1] = (u, d) => {
    mood('day'); P.ext.visible = true; const k = u / d; driveCars();
    for (let i = 0; i < 12; i++) { const c = npcs[i]; const lane = (i % 2 ? 1 : -1) * (8 + rnd(i + 5) * 7); const z = 22 - ((rnd(i) * 42 + T * (3 + rnd(i + 2) * 2)) % 42); const s = put(c, ex(lane, 0, z), Math.PI); walkS(s, 8, 1, i); if (k > 0.45) aura(c, npcAura[i], { k: (k - 0.45 - i * 0.02) * 3, size: 0.8 }); }
    const s = put(SEAN, ex(0, 0, lerp(4, 10, k)), 0); walkS(s, 7, 0.8); s.expr = 'unimpressed';
    scene.fog.near = lerp(260, 90, k); scene.fog.far = lerp(900, 380, k);
    const k1 = ease(seg(k, 0, 0.62)), k2 = ease(seg(k, 0.55, 1));
    if (k < 0.58) camLerp([ex(-150, 190, 330), ex(-10, 0, -30), 48], [ex(0, 38, 105), ex(0, 10, -20), 46], k1);
    else camLerp([ex(0, 38, 105), ex(0, 10, -20), 46], [ex(0, 7, 27), ex(0, 5.2, 6), 46], k2);
    if (k > 0.35) aura(SEAN, 4000, { k: (k - 0.35) * 3, size: 1.1 });
  };
  // 2: something fye — a dunk in the courtyard, aura goes up
  SH[2] = (u, d, S) => {
    mood('day'); P.ext.visible = true; const tw = w(S, 'fye');
    const jump = seg(u, 0.1, 0.75), air = Math.sin(jump * Math.PI);
    const s = put(C.hooper, ex(-70 + lerp(-3, 0, jump), 0, -2 + lerp(-4, -7, jump)), Math.PI); s.bob = air * 3.5; s.expr = jump > 0.6 ? 'grin' : 'determined';
    s.armR = [lerp(-1, -3.0, jump), 0.1]; s.armL = [lerp(-0.5, -2.6, jump), 0.1]; s.legs = [air * -0.4, air * 0.3];
    P.ball.visible = true; if (jump < 0.7) P.ball.position.copy(C.hooper.handR.localToWorld(V(0, -0.6, 0.4))); else { const f = seg(u, 0.75, 1.3); P.ball.position.copy(ex(-70, lerp(9.6, 0.6, f) + Math.abs(Math.sin(f * 9)) * (1 - f) * 2, -11.4 + f * 3)); }
    for (let i = 0; i < 3; i++) { const st = put(npcs[14 + i], ex(-80 + i * 2.6, 0, -1 - i * 1.5), Math.PI - 0.8); st.expr = jump > 0.7 ? 'shock' : 'smile'; if (jump > 0.7) { st.armL = [-2.8, 0.2]; st.armR = [-2.8, 0.2]; st.bob = Math.abs(Math.sin(T * 9 + i)) * 0.4; } }
    camSet(ex(-60, 5.5, 7), ex(-70, 6.5, -7.5), 50);
    const up = seg(u, 0.75, 1.3); aura(C.hooper, lerp(1200, 1700, up), { size: 1 }); delta(C.hooper, 500, seg(u, 0.75, 1.9));
  };
  // 3: something corny — finger guns + wink at nobody, aura goes down
  SH[3] = (u, d, S) => {
    // corny: strutting all cool... slips on a banana peel and lands flat on his back
    mood('day'); P.ext.visible = true; const tc = w(S, 'corny');
    const bp = ex(6, 0, 13), yaw = Math.PI / 2, dir = V(Math.sin(yaw), 0, Math.cos(yaw));
    const tsl = tc - 0.05, slip = seg(u, tsl, tsl + 0.45), fall = easeOut(slip), down = u > tsl + 0.45;
    const along = u < tsl ? lerp(-4.2, 0, u / tsl) : 0.6 * fall;
    const s = put(C.corny, bp.clone().addScaledVector(dir, along - 0.35), yaw);
    if (u < tsl) { walkS(s, 8, 1); s.expr = 'smug'; s.armR = [-0.3, -0.1]; s.armL = [0.3, 0.1]; s.headRoll = 0.12; }
    else {
      C.corny.group.rotation.x = -1.5 * fall; C.corny.group.position.y = Math.sin(slip * Math.PI) * 1.1 + fall * 0.55;
      s.legs = [lerp(0, -1.3, Math.sin(slip * Math.PI)), lerp(0, -0.9, Math.sin(slip * Math.PI))]; s.armL = [-2.8 * Math.sin(slip * Math.PI) - 0.4 * fall, 0.6]; s.armR = [-2.8 * Math.sin(slip * Math.PI) - 0.4 * fall, -0.6];
      s.expr = down ? 'closed' : 'shock';
    }
    // the peel squirts out from under his foot
    if (!P.banana.parent || P.banana.parent !== scene) scene.add(P.banana); P.banana.visible = true;
    const fly = seg(u, tsl, tsl + 0.6); P.banana.position.copy(bp).addScaledVector(dir, 2.6 * fly); P.banana.position.y = Math.sin(fly * Math.PI) * 1.4; P.banana.rotation.set(fly * 5, 0.4 + fly * 3, 0);
    for (let i = 0; i < 3; i++) { const sp = ex(1.5 + i * 3.6, 0, 7.5 - (i % 2) * 1.2); const st = put(npcs[17 + i], sp, Math.atan2(bp.x - sp.x, bp.z - sp.z)); st.expr = down ? 'grin' : 'unimpressed'; st.armL = [-0.6, -0.9]; st.armR = [-0.6, -0.9]; if (down && i !== 1) { st.armR = [-2.4, -0.2]; st.bob = Math.abs(Math.sin(T * 9 + i)) * 0.25; } }
    const fc = ease(seg(u, tsl, tsl + 0.6)), tx = lerp(4.0, 2.6, fc); camLerp([ex(tx + 1.5, 7.5, 33), ex(tx, lerp(3.4, 2.2, fc), 12.5), 40], [ex(tx + 1, 7.0, 31), ex(tx, lerp(3.4, 2.2, fc), 12.5), 40], ease(u / d));
    const dn = seg(u, w(S, 'down'), w(S, 'down') + 0.5); aura(C.corny, lerp(850, 550, dn), { size: 1 }); delta(C.corny, -300, seg(u, w(S, 'down'), w(S, 'down') + 1.1));
    if (u > tsl + 0.4 && u < tsl + 0.9) bigText('SLIP!', 640, 620, u - tsl - 0.4, '#ffe14d', 120, 0.08);
    if (down) { const [x, y] = toScreen(headPt(C.corny, 0)); stars(x, y - 40); }
  };
  // 4: hit zero — a kid counts down and poofs out of existence
  SH[4] = (u, d, S) => {
    mood('in'); P.hall.visible = true; const tz = w(S, 'zero'), td = w(S, 'disappear');
    hallKids({ off: 0, spots: [[-4.6, -10, 1.4], [4.4, -8, -1.6], [4.6, -14, -1.5]], react: (s) => { if (u > td) { s.expr = 'shock'; s.armL = [-2.6, 0.3]; s.armR = [-2.6, 0.3]; } } });
    const g = C.gone; const s = put(g, hl(0, 0, -8), 0); s.expr = u < tz ? 'worried' : 'shock'; s.armL = [-0.3, 0.2]; s.armR = [-0.3, 0.2];
    const val = Math.max(0, Math.round(lerp(3, 0, seg(u, 0.1, tz + 0.2))));
    const vanish = seg(u, td, td + 0.35); g.fade(1 - vanish); if (vanish >= 1) g.group.visible = false;
    if (vanish < 1) aura(g, val, { size: 1.2, glitch: val === 0 ? 1 : 0 });
    poof(...toScreen(hl(0, 4.5, -8)).slice(0, 2), seg(u, td, td + 0.6));
    camLerp([hl(0, 5, 6), hl(0, 5, -8), 48], [hl(0, 5, 2), hl(0, 5, -8), 44], ease(u / d));
    if (u > td + 0.3) bigText('POOF.', W_OUT / 2, 520, (u - td - 0.3), '#ffffff', 140);
  };
  // 5: Sean chilling at 4,000 — low-angle hero shot
  SH[5] = (u, d, S) => {
    mood('in'); P.hall.visible = true;
    const s = put(SEAN, hl(-4.0, 0, 4), 1.35); s.expr = 'unimpressed'; s.armL = [-0.15, 0.12]; s.armR = [-0.15, 0.12]; s.headYaw = -0.2; s.tilt = 0.05; SEAN.group.rotation.z = 0.1;
    hallWalkers(0, 6, [-50, -4]);
    camLerp([hl(1.5, 3.4, 9.5), hl(-3.6, 5.0, 3.6), 44], [hl(0.6, 3.6, 8.0), hl(-3.8, 5.2, 3.8), 38], ease(u / d));
    aura(SEAN, 4000, { size: 1.2 });
    const tw = w(S, 'four'); if (u > tw) pill('CHILLIN\'', W_OUT / 2, 330, u - tw, '#1f3b5c', '#7dff7a', 70);
  };
  // 6: Amara walks by in slow-mo, Sean's head tracks her
  SH[6] = (u, d) => {
    mood('in'); P.hall.visible = true; const k = u / d;
    const a = put(C.amara, hl(1.8, 0, lerp(-10, 6, k)), 0); walkS(a, 4, 0.7); a.expr = 'smile'; a.headYaw = -0.3;
    const s = put(SEAN, hl(-4.0, 0, 4), 1.35); s.expr = k > 0.3 ? 'shock' : 'unimpressed'; s.armL = [-1.4, -0.7]; s.armR = [-1.4, -0.7]; s.headYaw = lerp(-0.8, 0.5, k);
    hallKids({ off: 6, spots: [[4.6, -14, -1.6], [-4.6, -16, 1.6]] });
    camSet(hl(-5.5, 6.2, 9.5), hl(lerp(0, 1.4, k), 5, lerp(-4, 2, k)), 44);
    aura(C.amara, 25000, { size: 1 }); aura(SEAN, 4000, { size: 0.9 });
    hearts(...toScreen(headPt(SEAN, -0.6)).slice(0, 2)); tint('#ff9ad5', 0.08);
    for (let i = 0; i < 5; i++) { const [x, y] = toScreen(C.amara.upper.localToWorld(V(-1.5 + i * 0.8, 2.5 + Math.sin(i * 3) * 1.4, 0))); sparkle(x, y, 22, T + i); }
  };
  // 7: leaning on the locker, all smooth
  const lean = (u, open) => {
    const sL = seanLocker; P.hall.visible = true; sL.hinge.rotation.y = open;
  };
  SH[7] = (u, d, S) => {
    // the locker is already hanging open: he leans on it all smooth... and falls straight in
    mood('in'); lean(u, 1.9); const k = seg(u, 0.2, 1.0); const tf = w(S, 'smooth') + 0.35;
    const f = easeOut(seg(u, tf, tf + 0.5));
    const s = put(SEAN, hl(-3.2 - lerp(0, 0.3, k) - f * 0.6, f * 0.6, 0.7), 0); SEAN.group.rotation.z = lerp(lerp(0, 0.18, ease(k)), 1.45, f);
    s.expr = f > 0.1 ? 'shock' : k > 0.6 ? 'smug' : 'unimpressed'; s.headRoll = -0.1 * (1 - f);
    s.armL = [lerp(-1.4, -2.9, f), lerp(-0.7, 0.4, f)]; s.armR = [lerp(-1.4, -2.9, f), lerp(-0.7, 0.4, f)]; s.legs = [f * -0.3, lerp(0, 0.35, k) + f * 0.3];
    if (f >= 1) shake = 0.05 * (1 - seg(u, tf + 0.5, tf + 0.85));
    hallWalkers(0, 5, [-50, -4]);
    const cz = ease(seg(u, tf - 0.1, tf + 0.5));
    camLerp([hl(3.5, 5.2, 11), hl(-4.4, 5, 0.7), 40], [hl(lerp(2.5, 4.2, cz), lerp(5.6, 5.0, cz), lerp(9, 12.5, cz)), hl(-4.0, lerp(5.4, 3.4, cz), 0.7), lerp(36, 46, cz)], ease(Math.min(u / tf, 1)));
    aura(SEAN, f < 0.5 ? 4000 : 3000, { size: 0.9 }); delta(SEAN, -1000, seg(u, tf + 0.4, tf + 1.4), { dx: 230 });
    if (k > 0.8 && f === 0) sparkle(640, 640, 34, T);
    if (f >= 1) bigText('BONK', 700, 600, u - tf - 0.5, '#ffffff', 130, 0.1);
  };
  // shots 9 -> 10 are one continuous take: he climbs out, brushes off quick, and walks off down the hall
  const WALK9 = 1.75, WALK_V = 2.4;
  const walkCam = (z) => [hl(3.8, 5.4, z + 12.5), hl(-1.3, 2.9, z), 48];
  const walkOff = (tw) => { const z = 0.7 + Math.max(0, tw) * WALK_V; return { x: lerp(-2.2, -1.3, clamp(tw / 1.2)), z }; };
  // 9: CROWD — "OHHHH!"
  SH[9] = (u, d) => {
    mood('in'); lean(u, 1.9);
    // lies in the locker while everyone reacts, climbs out, a quick brush of the jeans, then walks off (continues into shot 10)
    const up = ease(seg(u, 0.55, 1.05)), brush = u > 1.1 && u < WALK9 - 0.05, tw = u - WALK9, wk = walkOff(tw);
    const s = put(SEAN, tw > 0 ? hl(wk.x, 0, wk.z) : hl(lerp(-3.8, -2.2, up), 0.6 * (1 - up), 0.7), 0); SEAN.group.rotation.z = 1.45 * (1 - up);
    s.expr = up < 0.2 ? 'closed' : up < 1 ? 'worried' : tw > 0 ? 'smug' : 'unimpressed';
    s.armL = [lerp(-2.9, -0.3, up), lerp(0.4, 0.1, up)]; s.armR = [lerp(-2.9, -0.3, up), lerp(0.4, 0.1, up)]; s.legs = [-0.3 * (1 - up), (0.65 + Math.sin(T * 6) * 0.1) * (1 - up)];
    if (brush) { const k = Math.sin(T * 22); s.hunch = 0.42; s.headPitch = 0.3; s.armL = [-0.55 + k * 0.28, 0.18]; s.armR = [-0.55 - k * 0.28, 0.18]; s.legs = [0, 0];
      ov(() => { for (let i = 0; i < 5; i++) { const ph = (T * 2.6 + i / 5) % 1; const lg = i % 2 ? SEAN.legL : SEAN.legR; const [x, y] = toScreen(lg.localToWorld(V((rnd(i) - 0.5) * 0.8, -0.5 - rnd(i + 2) * 0.8, 0.6))); X.save(); X.globalAlpha = (1 - ph) * 0.7; X.fillStyle = '#e8e2d6'; X.beginPath(); X.arc(x + (rnd(i + 5) - 0.5) * 60 + ph * 40 * (i % 2 ? -1 : 1), y - ph * 50, 14 + ph * 26, 0, 7); X.fill(); X.restore(); } }); }
    if (tw > 0) { walkS(s, 7, 0.8); s.armL = [-0.2, 0.1]; s.armR = [-1.4, -0.6]; }
    hallKids({ off: 0, spots: HALL9, react: (s2, c, i) => { s2.expr = i % 2 ? 'shock' : 'grin'; s2.armR = [-1.6, 0.0]; s2.armL = i % 3 ? [-2.7, 0.4] : [0, 0]; s2.bob = Math.abs(Math.sin(T * 8 + i)) * 0.3 * (u < 0.9 ? 1 : 0.5); s2.talk = u < 0.9 ? 'open' : false; } });
    const z = ease(seg(u, 0.5, 1.2)), wc = ease(seg(u, WALK9 - 0.2, d));
    const c1 = [hl(1.4, 6.2, 12.5), hl(-2.4, 3.2, 0.7), 48], c2 = walkCam(wk.z);
    const mid = [c1[0].clone().lerp(c2[0], wc), c1[1].clone().lerp(c2[1], wc), lerp(c1[2], c2[2], wc)];
    camLerp([hl(3.5, 13, 15), hl(-2.5, 1.5, 0.5), 54], mid, z);
    aura(SEAN, lerp(3000, 1000, seg(u, 0.2, 0.7)), { size: 0.9 }); delta(SEAN, -2000, seg(u, 0.2, 1.3), { dx: 260 });
    if (u < 0.7) shake = 0.03;
  };
  const HALL9 = [[1.5, -3.5, -0.8], [3.4, -1.6, -1.3], [3.8, -5, -1.0], [0.5, -6.5, -0.5], [4.6, -8.5, -1.8], [2.6, -10, -2.6]];
  // 10: plays it off... trips on his own shoelace
  SH[10] = (u, d, S) => {
    mood('in'); lean(u, 1.9); P.hall.visible = true; const tt2 = w(S, 'tripped');
    const d9 = timing.shots.find((q) => q.id === 9).dur, tw0 = d9 - WALK9;
    const fall = easeOut(seg(u, tt2 + 0.15, tt2 + 0.55)); const wk = walkOff(Math.min(u, tt2 + 0.15) + tw0);
    const z = wk.z + fall * 1.6;
    const s = put(SEAN, hl(wk.x, fall * 0.5, z), 0); SEAN.group.rotation.x = fall * 1.45;
    s.expr = fall > 0.05 ? 'shock' : 'smug'; if (fall < 0.05) { walkS(s, 7, 0.8); s.armL = [-0.2, 0.1]; s.armR = [-1.4, -0.6]; } else { s.armL = [-2.6, 0.4]; s.armR = [-2.6, 0.4]; s.legs = [-0.3, 0.2]; }
    hallKids({ off: 0, spots: HALL9, react: (s2, c, i) => { s2.expr = i % 2 ? 'smile' : 'grin'; s2.headYaw = 0.3; } });
    if (fall >= 1) shake = 0.04 * (1 - seg(u, tt2 + 0.55, tt2 + 0.8));
    hallKids({ off: 6, spots: [[-4.6, 11, 1.6], [-4.6, 14, 1.4]], react: (s2) => { if (fall > 0.5) { s2.expr = 'grin'; s2.armR = [-1.6, 0]; } } });
    const cw = walkCam(wk.z), fz = ease(seg(u, tt2 + 0.1, tt2 + 0.7)); camSet(cw[0].clone().add(V(0, fz * 3.5, fz * 1.5)), hl(-1.3, lerp(2.9, 0.6, fz), z + fz * 2.5), cw[2]);
    // dangling shoelace
    ov(() => { if (fall > 0.6) return; const a = toScreen(SEAN.legR.localToWorld(V(0.3, -1.75, 0.55))), b = toScreen(SEAN.legL.localToWorld(V(-0.1, -1.95, 0.4))); X.save(); X.strokeStyle = '#ffffff'; X.lineWidth = 5; X.beginPath(); X.moveTo(a[0], a[1]); X.quadraticCurveTo((a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 30, b[0], b[1]); X.stroke(); X.restore(); });
    aura(SEAN, lerp(1000, 100, seg(u, tt2 + 0.5, tt2 + 1.0)), { size: 0.9 }); delta(SEAN, -900, seg(u, tt2 + 0.5, tt2 + 1.5), { dx: 230 });
  };
  // 11: phone goes off in class — ringtone notes (only named, never played)
  SH[11] = (u, d, S) => {
    mood('in'); P.cls.visible = true; const tr = w(S, 'ringtone'), tb = w(S, 'baby');
    const ring = u > tr - 0.6;
    const sd = desks[5]; const s = sitAt(SEAN, V(sd.x, 0, sd.z + 0.9), Math.PI); s.expr = ring ? (u > tb ? 'cry' : 'shock') : 'unimpressed';
    classKids({ skip: 5, react: (s2, c, i) => { if (ring) { s2.headYaw = Math.sign(sd.x - c.group.position.x) * -0.5 * seg(u, tr - 0.5, tr); s2.expr = u > tb ? 'grin' : 'shock'; } } });
    const t = put(C.teacher, cl(-4, 0, -12.5), 0); t.expr = ring ? 'angry' : 'smile'; t.armR = ring ? [-1.6, 0] : [-2.4, 0.1]; t.armL = [-1.4, -0.5];
    attach(P.phone, SEAN.handR, 0, -0.1, 0.5, 0.3, 0, 0); P.phone.position.x = ring ? Math.sin(T * 60) * 0.06 : 0; s.armR = ring ? [-1.4, 0.1] : [-0.8, 0];
    const k = ease(seg(u, tr - 0.5, d)); camLerp([cl(10, 10, 16), cl(-1, 3, -2), 48], [cl(sd.x - CLASS.x + 2.6, 6.2, sd.z - 3.2), cl(sd.x - CLASS.x, 5.2, sd.z + 0.9), 46], k);
    if (ring) { const [x, y] = toScreen(P.phone.getWorldPosition(V(0, 0, 0))); notes(x, y - 60); pill('♪ RING RING ♪', W_OUT / 2, 330, u - tr + 0.6, '#ff4fa0', '#fff', 64); }
    aura(SEAN, lerp(100, 12, seg(u, tb + 0.4, tb + 1.0)), { size: 0.9 }); delta(SEAN, -88, seg(u, tb + 0.4, tb + 1.4), { dx: 200 });
  };
  // 12: "Twelve aura, bruh. Twelve."
  SH[12] = (u, d) => {
    mood('in'); P.hall.visible = true;
    const s = put(SEAN, hl(0, 0, 0), 0); s.expr = 'sad'; s.hunch = 0.08;
    SEAN.fade(lerp(1, 0.75, u / d));
    camLerp([hl(0, 5.4, 8), hl(0, 4.9, 0), 40], [hl(0, 5.4, 6.5), hl(0, 5.0, 0), 36], ease(u / d));
    aura(SEAN, 12, { size: 1.5 + Math.sin(T * 20) * 0.03 });
    vignette(0.6); ov(() => { X.save(); X.globalAlpha = 0.15; X.fillStyle = '#1a2a6a'; X.fillRect(0, 0, W_OUT, H_OUT); X.restore(); });
  };
  // 13: so low nobody sees him — kids walk right past (and through) him
  SH[13] = (u, d, S) => {
    // a kid walks straight into invisible Sean, bounces off, and looks around confused
    mood('in'); P.hall.visible = true; SEAN.fade(0.32);
    const tb = w(S, 'people'), hit = seg(u, tb, tb + 0.25), back = easeOut(hit), conf = u > tb + 0.2;
    const s = put(SEAN, hl(0.8, 0, back * 0.35), 0.2); s.expr = u > tb ? 'shock' : 'worried'; s.armR = [-2.6 + Math.sin(T * 9) * 0.3, -0.3]; s.headYaw = 0.3;
    if (u > tb) { SEAN.group.rotation.x = -0.12 * Math.sin(hit * Math.PI); s.armL = [-0.8, 0.4]; }
    hallWalkers(0, 8, [-30, -3]);
    const kz = u < tb ? lerp(-4.5, -1.15, u / tb) : -1.15 - back * 0.6;
    const kd = put(npcs[9], hl(0.8, 0, kz), 0); kd.talk = false;
    if (u < tb) { walkS(kd, 8, 1); kd.expr = 'smile'; }
    else { npcs[9].group.rotation.x = -0.18 * Math.sin(hit * Math.PI); kd.expr = conf ? 'worried' : 'shock';
      if (conf) { kd.headYaw = Math.sin((u - tb) * 5) * 0.6; kd.headRoll = 0.15; kd.armR = [-2.9, -0.5]; kd.armL = [-0.9, 0.3 + Math.sin((u - tb) * 6) * 0.2]; } }
    camLerp([hl(4.6, 8.0, 4.5), hl(0.0, 3.4, -0.6), 58], [hl(4.6, 7.6, 3.8), hl(0.0, 3.6, -0.6), 54], ease(u / d));
    aura(SEAN, 12, { size: 0.9, alpha: 0.7 });
    if (u > tb) { const [x, y] = toScreen(headPt(npcs[9], 0.6)); pill('???', x, y, u - tb - 0.15, '#ffffff', '#111', 54); }
    if (u > tb && u < tb + 0.5) bigText('BUMP', 560, 700, u - tb, '#ffffff', 110, 0.08);
  };
  // 14: KID — "Yo, who left this hoodie here?" (only the hoodie still shows)
  SH[14] = (u, d) => {
    mood('day'); P.ext.visible = true; SEAN.fade(0.1, 0.95);
    const b = V(-14, 0, -2); const s = sitAt(SEAN, V(b.x, 0, b.z), 0, 1.75); s.expr = 'unimpressed'; s.armL = [-1.3, 0]; s.armR = [-1.3, 0];
    const tug = seg(u, d * 0.55, d * 0.8);
    SEAN.group.position.x += Math.sin(T * 30) * 0.05 * tug;
    const k = put(C.kid, ex(-10.6, 0, -0.2), -1.3); k.expr = 'shock'; k.armR = [lerp(-1.0, -1.8, tug), 0.4]; k.headPitch = 0.15; k.headYaw = -0.2;
    camLerp([ex(-13.2, 5, 11), ex(-12.6, 4.0, -1.4), 42], [ex(-13.2, 4.8, 9.5), ex(-12.8, 4.0, -1.4), 38], ease(u / d));
    aura(SEAN, 12, { size: 0.8, alpha: 0.5 });
    if (u > 0.3) pill('HOODIE?', W_OUT * 0.7, 420, u - 0.3, '#3a7bbf', '#fff', 60);
  };
  // 15: until midnight — dusk on the school steps, clock spinning toward 12
  SH[15] = (u, d) => {
    mood('dusk'); P.ext.visible = true; SEAN.fade(0.3);
    const s = sitAt(SEAN, V(0, 0, -12.4), 0, 1.3); s.expr = 'worried'; s.armL = [-1.1, 0.2]; s.armR = [-1.1, -0.2]; s.hunch = 0.25;
    camLerp([ex(0, 7, 6), ex(0, 4, -11), 46], [ex(0, 6, 3), ex(0, 4.6, -11), 40], ease(u / d));
    aura(SEAN, 12, { size: 0.8, alpha: 0.6 });
    ov(() => { const cx = W_OUT / 2, cy = 470, r = 190, k = clamp(u / d); X.save(); X.fillStyle = 'rgba(0,0,0,0.35)'; X.beginPath(); X.arc(cx + 8, cy + 10, r, 0, 7); X.fill(); X.fillStyle = '#fffaf0'; X.beginPath(); X.arc(cx, cy, r, 0, 7); X.fill(); X.lineWidth = 14; X.strokeStyle = '#1f3b5c'; X.stroke();
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; X.fillStyle = '#1f3b5c'; X.beginPath(); X.arc(cx + Math.sin(a) * r * 0.82, cy - Math.cos(a) * r * 0.82, i % 3 ? 6 : 11, 0, 7); X.fill(); }
      const mins = lerp(-80, -2, ease(k)); const ma = mins / 60 * Math.PI * 2, ha = (12 + mins / 60) / 12 * Math.PI * 2;
      X.lineCap = 'round'; X.strokeStyle = '#111'; X.lineWidth = 14; X.beginPath(); X.moveTo(cx, cy); X.lineTo(cx + Math.sin(ha) * r * 0.5, cy - Math.cos(ha) * r * 0.5); X.stroke(); X.lineWidth = 9; X.beginPath(); X.moveTo(cx, cy); X.lineTo(cx + Math.sin(ma) * r * 0.75, cy - Math.cos(ma) * r * 0.75); X.stroke();
      X.fillStyle = '#e63946'; X.beginPath(); X.arc(cx, cy, 14, 0, 7); X.fill(); X.restore(); });
    pill('MIDNIGHT = 0', W_OUT / 2, 740, seg(u, 0.3, 0.7), '#e63946', '#fff', 64);
  };
  // 16: backflip... lands on his neck
  SH[16] = (u, d, S) => {
    mood('day'); P.ext.visible = true; SEAN.fade(0.32); const tb = w(S, 'backflip'), tl = w(S, 'landed');
    const crouch = seg(u, tb - 0.2, tb + 0.15), jump = seg(u, tb + 0.15, tl - 0.05), fallOver = ease(seg(u, tl + 0.5, tl + 0.9));
    const s = put(SEAN, ex(-70, 0, 0), Math.PI / 2); s.expr = jump > 0 ? (jump >= 1 ? 'cry' : 'shock') : 'determined';
    const pivot = ex(-70, 2.5 + Math.sin(jump * Math.PI) * 5, 0);
    let pitch = -ease(jump) * Math.PI; if (jump >= 1) pitch = -Math.PI - fallOver * 1.4;
    SEAN.group.rotation.x = pitch;
    const off = V(0, 2.5, 0).applyEuler(new THREE.Euler(pitch, Math.PI / 2, 0, 'YXZ'));
    let pv = pivot.clone(); if (jump >= 1) pv = ex(-70 - fallOver * 0.0, 2.6 - fallOver * 1.4, 0);
    SEAN.group.position.copy(pv.sub(off)); SEAN.baseY = SEAN.group.position.y;
    s.armL = jump > 0 && jump < 1 ? [-2.8, 0.3] : [-0.4 - crouch, 0.3]; s.armR = s.armL; s.legs = jump >= 1 ? [Math.sin(T * 14) * 0.25 * (1 - fallOver), -Math.sin(T * 14) * 0.25 * (1 - fallOver)] : [-crouch * 0.4, -crouch * 0.4]; s.hunch = crouch * 0.4 * (1 - jump);
    if (jump >= 1 && u < tl + 0.15) shake = 0.08;
    const st = put(npcs[3], ex(-62, 0, 6), -2.4); st.expr = jump >= 1 ? 'grin' : 'smile'; attach(P.phone, npcs[3].handR, 0, -0.1, 0.5, 0.3, 0, 0); st.armR = [-1.7, 0.2];
    camSet(ex(-70, 4.5, 15), ex(-70, 3.8, 0), 48);
    if (jump >= 1) { stars(...toScreen(ex(-70, 1.2, 0)).slice(0, 2)); bigText('CRACK', W_OUT / 2, 520, u - tl, '#ff4545', 150, 0.08); }
    aura(SEAN, jump >= 1 ? lerp(12, 9, seg(u, tl, tl + 0.5)) : 12, { size: 0.8, alpha: 0.7, dy: jump >= 1 ? -6 : 0 }); delta(SEAN, -3, seg(u, tl, tl + 1.0), { dx: 200 });
  };
  // 17: asks Amara to sit with him at lunch
  SH[17] = (u, d) => {
    mood('in'); P.caf.visible = true; SEAN.fade(0.32);
    const ap = cafSeats[7][0]; const a = sitAt(C.amara, ap, Math.PI); a.expr = 'smile'; a.armL = [-1.3, 0]; a.armR = [-1.3, 0];
    cafKids({ skip: [5, 6, 7] });
    const k = u / d; const arrive = ease(seg(u, 0, d * 0.6)); const s = put(SEAN, V(ap.x + lerp(9, 3.6, arrive), 0, ap.z + 0.8), -Math.PI / 2); walkS(s, 7, 1 - seg(u, d * 0.5, d * 0.6)); s.expr = 'smile';
    attach(P.tray, SEAN.handR, 0, -0.2, 0.9, 1.3, 0, 0); s.armR = [-1.3, 0]; s.armL = [-1.3, 0];
    a.headYaw = 0.9 * seg(u, d * 0.5, d * 0.8);
    camLerp([V(ap.x + 0.4, 6.6, ap.z - 9.5), V(ap.x + 1.8, 4.8, ap.z + 0.4), 46], [V(ap.x + 0.4, 6.4, ap.z - 8.5), V(ap.x + 1.8, 4.9, ap.z + 0.4), 42], ease(k));
    aura(SEAN, 9, { size: 0.8, alpha: 0.7 }); aura(C.amara, 25000, { size: 0.7 });
  };
  // 18: AMARA — "Sorry... who are you?"
  SH[18] = (u, d) => {
    mood('in'); P.caf.visible = true; SEAN.fade(lerp(0.32, 0.22, u / d));
    const ap = cafSeats[7][0]; const a = sitAt(C.amara, ap, Math.PI - 0.8); a.expr = 'worried'; a.headYaw = 0.35; a.headPitch = -0.12; a.headRoll = 0.12; a.armL = [-1.3, 0]; a.armR = [-1.3, 0];
    cafKids({ skip: [5, 6, 7] });
    const s = put(SEAN, V(ap.x + 3.6, 0, ap.z + 0.8), -Math.PI / 2); s.expr = 'shock'; attach(P.tray, SEAN.handR, 0, -0.2, 0.9, 1.3, 0, 0); s.armR = [-1.3, 0]; s.armL = [-1.3, 0];
    const f = frontCam(C.amara, 6.5, 5.4, -1.2, 32, 5.2); camLerp(f, [f[0].clone().lerp(f[1], 0.18), f[1], 28], ease(u / d));
    aura(SEAN, lerp(9, 5, seg(u, d * 0.55, d * 0.8)), { size: 0.8, alpha: 0.6 }); delta(SEAN, -4, seg(u, d * 0.55, d), { dx: -200 });
  };
  // 19: five aura — he can see through his own hands
  SH[19] = (u, d, S) => {
    mood('in'); P.hall.visible = true; SEAN.fade(0.16); const th = w(S, 'hands');
    const s = put(SEAN, hl(0, 0, 0), 0); s.expr = u > th - 0.4 ? 'shock' : 'sad'; const up = ease(seg(u, 0.4, 1.2)); s.armL = [lerp(0, -2.05, up), lerp(0, -0.42, up)]; s.armR = [lerp(0, -2.05, up), lerp(0, -0.42, up)];
    hallWalkers(0, 6, [-40, -5]);
    camLerp([hl(0.4, 6.0, 7.0), hl(0, 5.4, 0), 44], [hl(0.3, 5.9, 5.6), hl(0, 5.4, 0), 40], ease(u / d));
    aura(SEAN, 5, { size: 1.1, alpha: 0.8 });
    if (u > th - 0.2) bigText('SEE-THROUGH', W_OUT / 2, 420, u - th + 0.2, '#7fd3ff', 110);
  };
  // 20: walks to the only man with nothing to lose (dusk, along the back of the school)
  SH[20] = (u, d) => {
    // Sean walks into the alley... the lid of a green bin flies open and Bob pokes his head out, banana peel on his head
    mood('dusk'); P.alley.visible = true; SEAN.fade(0.25); const k = u / d;
    const tp = 1.15, lidK = easeOut(seg(u, tp - 0.05, tp + 0.15)), rise = easeBack(seg(u, tp, tp + 0.35)), stop = u > tp;
    const sz = stop ? lerp(30, 14, tp / d) + Math.min(u - tp, 0.25) * 2 : lerp(30, 14, k);
    const s = put(SEAN, al(1, 0, sz), Math.PI); if (!stop) walkS(s, 6, 0.8); s.expr = stop ? 'shock' : 'sad'; s.hunch = stop ? 0 : 0.15; if (stop) { s.armL = [-0.9, 0.3]; s.armR = [-0.9, -0.3]; s.headYaw = -0.5; }
    const bin = W.popBin; bin.userData.hinge.rotation.x = -1.9 * lidK;
    if (u > tp - 0.05) {
      const bp = bin.position.clone().add(ALLEY); const yaw = Math.atan2(SEAN.group.position.x - bp.x, SEAN.group.position.z - bp.z);
      const b = put(C.bob, V(bp.x, lerp(-4.2, -0.05, rise), bp.z), yaw); C.bob.signPin.visible = false; b.legs = [0, 0]; b.armL = [0, 0]; b.armR = [0, 0];
      b.expr = 'crazy'; b.headYaw = Math.sin((u - tp) * 7) * 0.25; b.headRoll = 0.1;
      // the banana peel rides on his head, then slides off and drops to the ground
      const sl = seg(u, tp + 0.55, tp + 1.05); if (!P.banana.parent || P.banana.parent !== scene) scene.add(P.banana); P.banana.visible = true;
      const top = headPt(C.bob, 0.05); const side = V(Math.cos(yaw), 0, -Math.sin(yaw));
      const ground = bp.clone().addScaledVector(side, 2.8).add(V(0, 0, 2.2));
      P.banana.position.copy(top).lerp(ground, ease(sl)); P.banana.position.y = lerp(top.y, 0.02, sl * sl) + Math.sin(sl * Math.PI) * 0.8;
      P.banana.rotation.set(sl * 2.4, yaw + sl * 2, -0.3 - sl * 1.2);
      if (u > tp + 1.05) { P.banana.rotation.set(0, yaw + 2, 0); P.banana.position.y = 0.02; }
    }
    const ck = ease(seg(u, tp - 0.2, tp + 0.5));
    camLerp([al(0, 3.5, 44), al(0, 5, 10), 46], [al(lerp(0, 1.2, ck), lerp(4.5, 6.2, ck), lerp(34, 31, ck)), al(lerp(-1, -3.4, ck), lerp(4, 5.6, ck), lerp(0, 10, ck)), lerp(44, 46, ck)], ease(Math.min(1, u / (tp + 0.5))));
    aura(SEAN, 5, { size: 0.7, alpha: 0.6 });
    if (u > tp + 0.1) aura(C.bob, 'UNKNOWN', { size: 0.8, glitch: 0.4, k: seg(u, tp + 0.2, tp + 0.6) });
    if (u > tp && u < tp + 0.6) bigText('POP!', 360, 560, u - tp, '#5fe08a', 120, 0.08);
  };
  // Bob at home: sitting on the trash bags
  const bobHome = (c = C.bob) => { const s = put(c, al(-4.4, 0.7, -6.2), 0.25); s.legs = [-1.35, -1.25]; s.armR = [-1.35, 0.12]; s.armL = [-1.0, 0.05]; return s; };
  // 21: "Bob." reveal — slow push, UNKNOWN floats over his head
  SH[21] = (u, d) => {
    mood('dusk'); P.alley.visible = true; const k = u / d;
    const b = bobHome(); b.expr = 'crazy'; b.headYaw = Math.sin(T * 1.3) * 0.2;
    camLerp([al(2.5, 3.0, 8), al(-4, 4.2, -6), 44], [al(0.6, 4.6, 2.2), al(-4.2, 5.8, -6), 34], ease(k));
    aura(C.bob, 'UNKNOWN', { size: 1.1, glitch: 0.5, k: seg(u, 0.3, 0.8) });
    bigText('BOB', W_OUT / 2, 1250, seg(u, 0.2, 0.6), '#ffe14d', 190);
    vignette(0.5);
  };
  // 22-23: Bob drops wisdom
  SH[22] = (u, d) => {
    mood('dusk'); P.alley.visible = true; SEAN.fade(0.25);
    const b = bobHome(); b.expr = 'rant'; b.headYaw = 0.25;
    const s = put(SEAN, al(0.6, 0, 0.5), -2.6); s.expr = 'worried';
    camLerp([al(2.4, 6.4, 5.6), al(-4.2, 5.5, -6), 36], [al(2.0, 6.2, 4.6), al(-4.2, 5.6, -6), 33], ease(u / d));
    aura(C.bob, 'UNKNOWN', { size: 0.9, glitch: 0.4 });
  };
  SH[23] = (u, d) => {
    mood('dusk'); P.alley.visible = true; SEAN.fade(0.25);
    const b = bobHome(); b.expr = Math.sin(T * 3) > 0 ? 'crazy' : 'rant'; b.headYaw = Math.sin(T * 2) * 0.15; b.hunch = 0.25;
    const s = put(SEAN, al(0.6, 0, 0.5), -2.6); s.expr = 'unimpressed';
    camLerp([al(-2.2, 5.6, 2.0), al(-4.3, 5.8, -6), 34], [al(-2.6, 5.8, 0.8), al(-4.3, 6.0, -6), 30], ease(u / d));
    aura(C.bob, 'UNKNOWN', { size: 1, glitch: 0.4 });
  };
  // 24: he eats a ground sandwich (flies!) ... and his aura goes UP: "???" pops over UNKNOWN
  SH[24] = (u, d, S) => {
    mood('dusk'); P.alley.visible = true; SEAN.fade(0.25); const ts = w(S, 'sandwich'), tu = w(S, 'popped');
    const b = bobHome(); C.bob.signPin.visible = false;
    const reach = seg(u, ts - 0.4, ts + 0.1), lift = seg(u, ts + 0.1, ts + 0.8), bite = u > ts + 0.9;
    b.armL = [lerp(lerp(-1.0, -0.6, reach), -1.75, ease(lift)), lerp(0.05, -0.75, lift)]; b.hunch = 0.4 * reach * (1 - lift);
    b.expr = bite ? (Math.sin(T * 16) > 0 ? 'happy' : 'grin') : 'crazy'; b.talk = bite ? 'open' : false;
    attach(P.sandwich, C.bob.handL, 0, -0.2, 0.55, 0.4, 0, 0);
    if (reach <= 0) { P.sandwich.removeFromParent(); scene.add(P.sandwich); P.sandwich.visible = true; P.sandwich.position.copy(al(-1.6, 0.15, -3.6)); P.sandwich.rotation.set(0, 0.6, 0); }
    if (bite) P.sandwich.scale.setScalar(clamp(1 - (u - ts - 0.9) * 0.5, 0.4, 1)); else P.sandwich.scale.setScalar(1);
    const s = put(SEAN, al(0.6, 0, 0.5), -2.6); s.expr = u > ts ? 'shock' : 'unimpressed';
    camLerp([al(2.4, 6.0, 2.8), al(-3.9, 5.6, -5.8), 48], [al(2.0, 6.0, 2.0), al(-3.9, 5.8, -5.8), 44], ease(u / d));
    fliesAt(P.sandwich.getWorldPosition(V(0, 0, 0)), 7, 70);
    aura(C.bob, 'UNKNOWN', { size: 0.95, glitch: 0.4 });
    if (u > tu) { ov(() => { const [x, y] = toScreen(headPt(C.bob, 1.4)); X.save(); X.translate(x, y - 60); const k = easeBack(clamp((u - tu) * 3)); X.scale(k, k); X.rotate(Math.sin(T * 10) * 0.08); txt('???', 0, 0, 150, '#ffe14d', '#000', 0.2); X.restore(); }); }
  };
  // 25: next day — Sean walks in calm, doesn't care
  SH[25] = (u, d) => {
    mood('morning'); P.ext.visible = true; SEAN.fade(0.38); const k = u / d;
    const s = put(SEAN, ex(0, 0, lerp(20, 12, k)), Math.PI); walkS(s, 6, 0.7); s.expr = 'unimpressed'; s.armL = [-0.1, 0]; s.armR = [-0.1, 0];
    for (let i = 0; i < 6; i++) { const st = put(npcs[i], ex((i % 2 ? 1 : -1) * (6 + (i % 3) * 3), 0, lerp(22, 10, k) - (i % 3) * 3), Math.PI); walkS(st, 8, 1, i); }
    camLerp([ex(0, 4.6, 0), ex(0, 4.6, 16), 46], [ex(0, 4.8, 3), ex(0, 4.6, 12), 42], ease(k));
    aura(SEAN, 5, { size: 0.8, alpha: 0.7 });
    pill('NEXT DAY', W_OUT / 2, 330, seg(u, 0.1, 0.4), '#f2b134', '#1f3b5c', 80);
  };
  // 26: teacher calls on him — "Nah, I'm good." +2,000
  SH[26] = (u, d, S) => {
    mood('in'); P.cls.visible = true; const tn = w(S, 'nah'); SEAN.fade(lerp(0.4, 0.6, seg(u, tn, tn + 0.8)));
    const sd = desks[5]; const s = sitAt(SEAN, V(sd.x, 0, sd.z + 0.9), Math.PI); SEAN.group.rotation.x = -0.18; s.expr = u > tn ? 'smug' : 'unimpressed'; s.armL = [-2.8, 0.6]; s.armR = [-2.8, -0.6]; s.headYaw = 0.15;
    classKids({ skip: 5, react: (s2, c, i) => { if (u > tn + 0.3) { s2.expr = 'shock'; s2.headYaw = Math.sign(sd.x - c.group.position.x) * -0.4; } } });
    const t = put(C.teacher, cl(-4, 0, -12.5), 0.2); t.expr = u > tn ? 'shock' : 'smile'; t.armR = [-1.6, -0.2];
    if (u < tn) camLerp([cl(-4, 5.4, -4), cl(-4, 5.6, -12.5), 38], [cl(-4, 5.4, -5), cl(-4, 5.6, -12.5), 36], u / tn);
    else camLerp([cl(sd.x - CLASS.x - 2.4, 6.4, sd.z - 5.4), cl(sd.x - CLASS.x, 5.0, sd.z + 1), 46], [cl(sd.x - CLASS.x - 2, 6.2, sd.z - 4.6), cl(sd.x - CLASS.x, 5.2, sd.z + 1), 42], ease(seg(u, tn, d)));
    if (u > tn) { aura(SEAN, lerp(5, 2005, easeOut(seg(u, tn + 0.3, tn + 1.0))), { size: 1 }); delta(SEAN, 2000, seg(u, tn + 0.3, tn + 1.3), { dx: 230 }); }
  };
  // 27: someone roasts his fit — he doesn't even look up. +5,000
  SH[27] = (u, d, S) => {
    mood('in'); P.hall.visible = true; const tl = w(S, 'look'); SEAN.fade(lerp(0.6, 0.85, seg(u, tl, tl + 0.8)));
    const k = u / d; const s = put(SEAN, hl(-0.5, 0, lerp(-6, 4, k)), 0); walkS(s, 6, 0.7); s.expr = 'unimpressed'; s.headPitch = 0.3; attach(P.phone, SEAN.handR, 0, -0.1, 0.5, 0.3, 0, 0); s.armR = [-1.4, 0.15];
    const r = put(C.roaster, hl(3.4, 0, -2), -2.2); r.expr = u > tl ? 'shock' : 'grin'; r.armR = u > tl ? [0, 0] : [-1.6, 0.1]; r.talk = u < tl; r.bob = u < tl ? Math.abs(Math.sin(T * 10)) * 0.2 : 0;
    const r2 = put(npcs[7], hl(4.6, 0, -4.5), -2.0); r2.expr = u > tl ? 'shock' : 'happy';
    camSet(hl(3.6, 5.6, lerp(12, 14, k)), hl(0.8, 4.4, lerp(-2, 2, k)), 48);
    if (u < tl) pill('LOL THAT FIT', ...toScreen(headPt(C.roaster, 1.2)).slice(0, 2), seg(u, 0.2, 0.5), '#ffffff', '#111', 46);
    aura(SEAN, lerp(2005, 7005, easeOut(seg(u, tl + 0.2, tl + 0.9))), { size: 1 }); if (u > tl) delta(SEAN, 5000, seg(u, tl + 0.2, tl + 1.2), { dx: -230 });
  };
  // 28: Amara says hey — "wassup", keeps walking. +10,000
  SH[28] = (u, d, S) => {
    mood('in'); P.hall.visible = true; const tw = w(S, 'wassup'); SEAN.fade(lerp(0.85, 1, seg(u, tw, tw + 0.6)));
    const k = u / d; const s = put(SEAN, hl(-1.2, 0, lerp(-4, 6, k)), 0); walkS(s, 6, 0.7); s.expr = u > tw ? 'smug' : 'unimpressed'; s.headYaw = u > tw && u < tw + 0.8 ? 0.6 : 0; s.headPitch = u > tw && u < tw + 0.4 ? -0.2 : 0;
    const a = put(C.amara, hl(3.2, 0, 2), -1.6); a.expr = 'smile'; a.armR = u < tw ? [-2.9 + Math.sin(T * 10) * 0.25, -0.3] : [0, 0]; a.headYaw = lerp(-0.3, 0.6, k);
    hallKids({ off: 10, spots: [[-4.6, -10, 1.4], [4.4, -12, -1.6]] });
    camLerp([hl(-6, 5.2, 12), hl(0.5, 4.6, 0), 44], [hl(-5, 5.4, 14), hl(0.5, 4.6, 3), 42], ease(k));
    aura(SEAN, lerp(7005, 17005, easeOut(seg(u, tw + 0.2, tw + 0.9))), { size: 1 }); if (u > tw) delta(SEAN, 10000, seg(u, tw + 0.2, tw + 1.3), { dx: 230 });
    aura(C.amara, 25000, { size: 0.7 });
  };
  // 29: AMARA — "Wait... who is THAT?"
  SH[29] = (u, d) => {
    mood('in'); P.hall.visible = true; SEAN.fade(1);
    const s = put(SEAN, hl(-1.2, 0, lerp(-12, -18, u / d)), Math.PI); walkS(s, 6, 0.7); s.expr = 'smug';
    const a = put(C.amara, hl(2.4, 0, 3), Math.PI - 0.3); a.expr = 'shock'; a.armL = [-2.0, -0.4]; a.headRoll = 0.1;
    const f1 = put(npcs[20], hl(5.0, 0, 5.0), Math.PI - 0.5); f1.expr = 'shock';
    camLerp([hl(0.6, 5.8, -4.5), hl(2.6, 5.2, 3), 40], [hl(0.9, 5.8, -3.4), hl(2.6, 5.4, 3), 36], ease(u / d));
    hearts(...toScreen(headPt(C.amara, -0.3)).slice(0, 2)); aura(SEAN, 17005, { size: 0.8 });
  };
  // 30: by lunch — a million, confetti, crowd
  SH[30] = (u, d, S) => {
    mood('in'); P.caf.visible = true; SEAN.fade(1); const tm = w(S, 'million');
    const sp = cafSeats[10][0]; const s = sitAt(SEAN, sp, 0); s.expr = 'smug'; s.armL = [-1.3, 0.1]; s.armR = [-1.3, -0.1];
    cafKids({ skip: [9, 10, 11, 12, 13, 14, 15], full: true, react: (s2, c, i) => { s2.headYaw = Math.atan2(sp.x - c.group.position.x, sp.z - c.group.position.z) - c.group.rotation.y; s2.headYaw = ((s2.headYaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; s2.headYaw = clamp(s2.headYaw, -1, 1); s2.expr = 'shock'; } });
    for (let i = 0; i < 4; i++) { const st = put(npcs[22 + i], V(sp.x - 4 + i * 2.6, 0, sp.z - 4.5), 0); st.expr = 'grin'; st.armL = [-2.8, 0.2]; st.armR = [-2.8, 0.2]; st.bob = Math.abs(Math.sin(T * 7 + i)) * 0.35; }
    camLerp([V(sp.x + 2.4, 7.0, sp.z + 11), V(sp.x, 5.2, sp.z), 46], [V(sp.x + 1.8, 6.6, sp.z + 9), V(sp.x, 5.4, sp.z), 42], ease(u / d));
    const up = easeOut(seg(u, 0.2, tm + 0.2));
    aura(SEAN, Math.round(lerp(17005, 1000000, up * up)), { size: 1.2 + 0.3 * seg(u, tm, tm + 0.3) });
    if (u > tm) { confetti(u - tm); glowBody(SEAN, 'rgb(255,215,80)', seg(u, tm, tm + 0.4)); bigText('1,000,000', W_OUT / 2, 1150, u - tm, '#ffd23b', 150); }
  };
  // 31: the secret — calm golden-hour orbit on the courtyard bench
  SH[31] = (u, d) => {
    mood('dusk'); P.ext.visible = true; SEAN.fade(1); const k = u / d;
    const s = sitAt(SEAN, V(14, 0, -2), 0, 1.75); s.expr = 'smug'; s.armL = [-0.6, 0.2]; s.armR = [-0.6, -0.2]; s.headYaw = Math.sin(T * 0.6) * 0.15; SEAN.group.rotation.x = -0.12;
    const a = lerp(-0.5, 0.5, ease(k)); camSet(ex(14 + Math.sin(a) * 9, 5.4, -2 + Math.cos(a) * 9), ex(14, 4.2, -2), 42);
    aura(SEAN, 1000000, { size: 1 }); glowBody(SEAN, 'rgb(255,200,90)', 0.5);
    for (let i = 0; i < 4; i++) sparkle(200 + i * 230, 900 + Math.sin(T * 2 + i) * 50, 20, T + i);
  };
  // 32: Bob's sign now says AURA IS NEAR — nobody knows his number, not even Bob
  SH[32] = (u, d, S) => {
    mood('dusk'); P.alley.visible = true; const tb = w(S, 'number');
    const b = bobHome(C.bobAura); b.expr = u > tb ? 'shock' : 'crazy'; if (u > tb - 0.3) { b.headPitch = -0.45; b.headYaw = 0.1; }
    camLerp([al(1.6, 4.8, 4.4), al(-4.2, 5.2, -6), 40], [al(0.8, 5.4, 2.4), al(-4.3, 6.2, -6), 36], ease(u / d));
    aura(C.bobAura, 'UNKNOWN', { size: 1, glitch: 0.6 });
    if (u > tb) { const [x, y] = toScreen(headPt(C.bobAura, 1.5)); pill('?', x + 160, y - 60, u - tb, '#ffffff', '#111', 60); }
  };
  // 33: BOB — "Told you, kid." UNKNOWN glitches into ∞, then the end card
  SH[33] = (u, dFull) => {
    const END = 4.5, d = dFull - END; if (u > d) { endCard(u - d, END); return; }
    mood('dusk'); P.alley.visible = true;
    const b = bobHome(C.bobAura); b.expr = u > 0.5 ? 'crazy' : 'smug'; b.headYaw = 0.25;
    camLerp([al(-1.8, 6.2, 1.2), al(-4.3, 6.0, -6), 32], [al(-2.6, 6.4, -1.0), al(-4.3, 6.4, -6), 28], ease(u / d));
    const g = seg(u, 0.5, 1.1);
    if (g < 1) aura(C.bobAura, g > 0.5 && Math.sin(T * 60) > 0 ? '∞' : 'UNKNOWN', { size: 1.1, glitch: 1 + g * 3 });
    else { aura(C.bobAura, '∞', { size: 1.7 + Math.sin(T * 4) * 0.05, col: ['#ffd23b', '#3a2200'] }); glowBody(C.bobAura, 'rgb(255,215,80)', 0.7); }
    if (g >= 1) for (let i = 0; i < 6; i++) sparkle(150 + i * 160, 300 + Math.sin(T * 3 + i) * 60, 26, T + i);
    tint('#000000', seg(u, d - 0.5, d));
  };

  const endCard = (u, D) => {
    mood('day'); P.ext.visible = true; camSet(ex(0, 40, 60), ex(0, 0, 0), 50);
    ov(() => {
      const bg = X.createLinearGradient(0, 0, 0, H_OUT); bg.addColorStop(0, '#1f3b5c'); bg.addColorStop(1, '#3a7bbf'); X.fillStyle = bg; X.fillRect(0, 0, W_OUT, H_OUT);
      X.save(); X.globalAlpha = 0.12; X.translate(W_OUT / 2, H_OUT * 0.42); X.rotate(u * 0.4); X.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { X.rotate(Math.PI / 6); X.beginPath(); X.moveTo(0, 0); X.lineTo(-90, -1400); X.lineTo(90, -1400); X.fill(); } X.restore();
      const pop = (t0) => easeBack(clamp((u - t0) * 3));
      const word = (s, y, t0, col, size, rot) => { const k = pop(t0); if (k <= 0) return; X.save(); X.translate(W_OUT / 2, y); X.scale(k, k); X.rotate(rot + Math.sin(u * 4) * 0.02); txt(s, 0, 0, size, col, '#000', 0.2); X.restore(); };
      word('FOLLOW', H_OUT * 0.27, 0.1, '#ffe14d', 210, -0.06);
      word('FOR MORE', H_OUT * 0.38, 0.35, '#7dff7a', 170, 0.04);
      word('+∞ AURA', H_OUT * 0.48, 0.6, '#ffd23b', 120, -0.04);
      const kb = pop(0.9); if (kb > 0) { const press = u > 1.5 && u < 1.75 ? 0.92 : 1; X.save(); X.translate(W_OUT / 2, H_OUT * 0.66); X.scale(kb * press, kb * press); X.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(X, -220, -60, 440, 130, 65); X.fill(); X.fillStyle = u > 1.6 ? '#3a3a44' : '#fe2c55'; roundRect(X, -220, -70, 440, 130, 65); X.fill(); X.font = '70px "Luckiest Guy"'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillStyle = '#fff'; X.fillText(u > 1.6 ? 'FOLLOWING ✓' : '+ FOLLOW', 0, 2); X.restore(); }
      if (u > 1.2) { const hx = W_OUT / 2 + 60, hy = H_OUT * 0.66 + 90 + (u > 1.5 && u < 1.75 ? -20 : 0); X.save(); X.translate(hx, hy); X.rotate(-0.35); X.fillStyle = '#ffe0c0'; X.strokeStyle = '#000'; X.lineWidth = 6; roundRect(X, -24, -90, 48, 110, 24); X.fill(); X.stroke(); roundRect(X, -44, 0, 88, 90, 30); X.fill(); X.stroke(); X.restore(); }
      { const kc = pop(1.9); if (kc > 0) { X.save(); X.translate(W_OUT / 2, H_OUT * 0.815); X.scale(kc, kc);
          X.fillStyle = '#ffffff'; X.strokeStyle = '#000'; X.lineWidth = 8; roundRect(X, -470, -95, 940, 190, 50); X.fill(); X.stroke();
          X.beginPath(); X.moveTo(-300, 92); X.lineTo(-340, 150); X.lineTo(-240, 92); X.closePath(); X.fill(); X.stroke(); X.fillRect(-306, 84, 72, 14);
          txt('HAVE AN IDEA YOU WANT MADE?', 0, -38, 62, '#fe2c55', '#000', 0.12); txt('LEAVE IT IN THE COMMENTS!', 0, 42, 62, '#1f3b5c', '#000', 0.0); X.restore(); } }
      for (let i = 0; i < 6; i++) { const x = 150 + i * 160, y = H_OUT * 0.94 + Math.sin(u * 3 + i) * 30; X.save(); X.translate(x, y); X.rotate(u * 2 + i); X.fillStyle = '#ffe14d'; X.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? 8 : 30; const a = k * Math.PI / 4; X.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } X.fill(); X.restore(); }
      X.fillStyle = '#000'; X.globalAlpha = 1 - clamp(u / 0.25); X.fillRect(0, 0, W_OUT, H_OUT); X.globalAlpha = 1;
    });
  };

  // ---------------- captions ----------------
  const SPEAKER = { BOB: ['BOB', '#8a5a2a', () => (used.has(C.bobAura) ? C.bobAura : C.bob)], AMARA: ['AMARA', '#d6457a', () => C.amara], KID: ['KID', '#e8742a', () => C.kid], CROWD: ['EVERYBODY', '#7b2bd1', null] };
  const chunks = timing.shots.map((S) => {
    const out2 = []; let cur = null;
    S.words.forEach((x) => {
      const clean = x.w.replace(/[.,:;"]+$/g, '').replace(/^"/, '').replace(/\.\.\./g, '');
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
    T = t; shake = 0; OV = [];
    let si = shots.findIndex((S) => t >= S.start && t < S.start + S.dur); if (si < 0) si = shots.length - 1;
    const S = shots[si]; const u = t - S.start;
    used.clear(); allChars.forEach((c) => { c.group.visible = false; c.reset(); c.group.rotation.set(0, 0, 0, 'YXZ'); c.group.scale.setScalar(1); });
    C.sean.fade(1); C.gone.fade(1); C.bob.signPin.visible = true;
    dynamic.forEach((o) => (o.visible = false)); holdables.forEach((o) => (o.visible = false)); P.sandwich.scale.setScalar(1);
    if (seanLocker) seanLocker.hinge.rotation.y = 0;
    mood('day');
    SH[S.id](u, S.dur, S);
    if (W.flag) W.flag.rotation.y = Math.sin(T * 2) * 0.15;
    driveCars();
    const sp2 = SPEAKER[S.who];
    if (sp2 && sp2[2] && t >= S.vo_start && t < S.vo_start + S.vo_dur) { const c = sp2[2](); const e = S.env[Math.floor((t - S.vo_start) * 60)] || 0; c.s.talk = e > 0.22 ? 'open' : false; }
    if (S.who === 'N' && used.has(SEAN) && [5, 7, 12].includes(S.id) && t >= S.vo_start && t < S.vo_start + S.vo_dur) { const e = S.env[Math.floor((t - S.vo_start) * 60)] || 0; SEAN.s.talk = e > 0.22 ? 'open' : false; }
    used.forEach((c) => c.apply(t));
    if (shake > 0) { cam.position.x += (rnd(t * 60) - 0.5) * shake * 2; cam.position.y += (rnd(t * 60 + 9) - 0.5) * shake * 2; }
    const tgt = cam.userData.target || V(0, 0, 0); const camDist = cam.position.distanceTo(tgt);
    // depth precision: push the near plane out on wide shots so flat ground layers don't z-fight (flicker)
    cam.near = clamp(camDist * 0.04, 0.1, 6); cam.updateProjectionMatrix();
    // stable shadows: the shadow box size moves in steps and its centre snaps to whole shadow texels,
    // so shadow edges don't crawl/shimmer from frame to frame as the camera flies
    const ext2 = clamp(25 * Math.pow(1.25, Math.ceil(Math.log(Math.max(1, camDist * 1.2 / 25)) / Math.log(1.25))), 25, 200);
    const texel = (2 * ext2) / sun.shadow.mapSize.x;
    const ld = V(40, 70, 35).normalize(), lr = V(0, 1, 0).cross(ld).normalize(), lu = ld.clone().cross(lr).normalize();
    const pr = Math.round(tgt.dot(lr) / texel) * texel, pu = Math.round(tgt.dot(lu) / texel) * texel, pd = tgt.dot(ld);
    const stgt = lr.clone().multiplyScalar(pr).add(lu.clone().multiplyScalar(pu)).add(ld.clone().multiplyScalar(pd));
    sun.position.copy(stgt).addScaledVector(ld, 86); sun.target.position.copy(stgt);
    sun.shadow.normalBias = 0.03 * Math.max(1, ext2 / 25); sun.shadow.bias = -0.0004 * Math.max(1, ext2 / 50);
    const sc2 = sun.shadow.camera; sc2.left = sc2.bottom = -ext2; sc2.right = sc2.top = ext2; sc2.near = 1; sc2.far = 300; sc2.updateProjectionMatrix();
    const faders = [C.sean, C.gone].filter((c) => used.has(c) && c.group.visible && c.fadeA < 0.999);
    if (!faders.length) { renderer.render(scene, cam); X.drawImage(glc, 0, 0, W_OUT, H_OUT); }
    else {
      faders.forEach((c) => (c.group.visible = false));
      renderer.render(scene, cam); X.drawImage(glc, 0, 0, W_OUT, H_OUT);
      for (const c of faders) {
        c.group.visible = true;
        if (Math.abs(c.fadeT - c.fadeA) > 0.01) { c.onlyTorso(true); renderer.render(scene, cam); X.globalAlpha = c.fadeT; X.drawImage(glc, 0, 0, W_OUT, H_OUT); c.onlyTorso(false); }
        renderer.render(scene, cam); X.globalAlpha = c.fadeA; X.drawImage(glc, 0, 0, W_OUT, H_OUT); X.globalAlpha = 1;
        c.group.visible = false;
      }
      faders.forEach((c) => (c.group.visible = true));
    }
    const vg = X.createRadialGradient(W_OUT / 2, H_OUT / 2, H_OUT * 0.35, W_OUT / 2, H_OUT / 2, H_OUT * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.25)'); X.fillStyle = vg; X.fillRect(0, 0, W_OUT, H_OUT);
    OV.forEach((f) => f());
    drawCaption(si, t);
  }
  return { renderFrame, out };
}
const W = {};
