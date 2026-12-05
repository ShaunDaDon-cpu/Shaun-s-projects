// "The Replacements": deterministic renderer, window.renderFrame(t) draws the frame at time t.
// In this town, if you miss one day of work, someone replaces you. Main street, Sean's house (kitchen + dining room behind
// a big front window), the delivery truck, and the factory at the edge of town (outside + inside) are all built here.
import * as THREE from 'three';
import { Char, box, cyl, sphere, mat, canvasTex, plane, signTex, roundRect, clamp, lerp, ease, easeOut, easeBack, seg, rnd, makeTree, makeCar, faceTex } from './kit.js';
import { SEAN_OUTFITS, BOB } from './cast.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W_OUT = 1080, H_OUT = 1920;
const RS = parseFloat(new URLSearchParams(location.search).get('rs') || '0.75');
const FEXT = new THREE.Vector3(2000, 0, 0); // factory, outside
const FIN = new THREE.Vector3(2600, 0, 0);  // factory, inside
const BEDR = new THREE.Vector3(3300, 0, 0); // Sean's bedroom

export async function init(timing) {
  const glc = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true, alpha: true });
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
    const lit = [1, 1, 0, 1], wcol = ['#ffc468', '#ffb050', '#3a4458', '#ffd890'];
    const winT = rep(canvasTex(128, 128, (g, w) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, w); for (let k = 0; k < 4; k++) { const x = (k % 2) * 64, y = Math.floor(k / 2) * 64; g.fillStyle = wcol[k]; g.fillRect(x + 14, y + 16, 36, 30); g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x + 12, y + 46, 40, 4); } }), 1, 1);
    const winE = rep(canvasTex(128, 128, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); for (let k = 0; k < 4; k++) if (lit[k]) { const x = (k % 2) * 64, y = Math.floor(k / 2) * 64; g.fillStyle = wcol[k]; g.fillRect(x + 14, y + 16, 36, 30); } }), 1, 1);
    const PAL = ['#f4b8b8', '#f3e9a6', '#c8b6ee', '#bfe3c6', '#b9d3ee', '#f6d0a8', '#e6e6ea', '#8f86c8', '#f7c6d9'];
    const wallM = PAL.map((c) => new THREE.MeshStandardMaterial({ color: c, map: winT, roughness: 0.85, emissive: '#ffffff', emissiveMap: winE, emissiveIntensity: 1.3 }));
    const towerM = new THREE.MeshStandardMaterial({ color: '#c8ccd8', map: winT, roughness: 0.6, emissive: '#ffffff', emissiveMap: winE, emissiveIntensity: 1.1 });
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
      const kind = { '1,0': 'towers', '2,0': 'hospital', '2,2': 'park', '0,2': 'cemetery', '1,2': 'street' }[i + ',' + j] || 'mixed';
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
  // ---------------- extra moods ----------------
  const SKY2 = { gloom: sky([[0, '#0e1222'], [0.55, '#232a40'], [0.85, '#3a3a4e'], [1, '#4a4250']]), fdusk: sky([[0, '#2a2140'], [0.5, '#7a3a4a'], [0.8, '#c8603a'], [1, '#e8904a']]) };
  const mood2 = (m) => {
    if (m === 'factory') { scene.background = new THREE.Color('#0e0806'); sun.color.set('#ff8a40'); sun.intensity = 0.35; hemi.color.set('#ff9a50'); hemi.groundColor.set('#1a0e08'); hemi.intensity = 0.6; scene.fog.color.set('#1a0d06'); scene.fog.near = 40; scene.fog.far = 170; }
    else if (m === 'gloom') { W.street.forEach((l) => (l.intensity = 55)); scene.background = SKY2.gloom; sun.color.set('#8a9ac8'); sun.intensity = 0.45; hemi.color.set('#5a6a90'); hemi.groundColor.set('#14141c'); hemi.intensity = 0.5; scene.fog.color.set('#262b3c'); scene.fog.near = 25; scene.fog.far = 160; W.winM.emissiveIntensity = 2.6; W.lampM.emissiveIntensity = 2.2; }
    else if (m === 'fdusk') { scene.background = SKY2.fdusk; sun.color.set('#ff8a5a'); sun.intensity = 1.3; hemi.color.set('#c07a8a'); hemi.groundColor.set('#3a2a2a'); hemi.intensity = 1.0; scene.fog.color.set('#8a4a4a'); scene.fog.near = 60; scene.fog.far = 300; }
    else mood(m);
  };
  // ---------- building textures: lap siding, shingles, stucco, glowing windows ----------
  const TX = new Map();
  const tbox = (w, h, d, m, x, y, z, unit = 4) => { const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv; for (let f = 0; f < 6; f++) { const su = f < 2 ? d / unit : w / unit, sv = f === 2 || f === 3 ? d / unit : h / unit; for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); } } const b = new THREE.Mesh(g, m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; };
  const texM = (key, draw) => { if (!TX.has(key)) { const t = canvasTex(256, 256, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; TX.set(key, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); } return TX.get(key); };
  const noiseOn = (g, w2, n, a, seed = 3) => { let sd = seed; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let k = 0; k < n; k++) { g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; g.fillRect(r() * w2, r() * w2, 2 + r() * 3, 2); } };
  const sidingM = (col) => texM('sd' + col, (g, w2) => { g.fillStyle = col; g.fillRect(0, 0, w2, w2); for (let k = 0; k < 8; k++) { const y = k * 32; const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.85, 'rgba(0,0,0,0.04)'); gr.addColorStop(1, 'rgba(0,0,0,0.28)'); g.fillStyle = gr; g.fillRect(0, y, w2, 32); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y + 30, w2, 2); } for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect((k * 97) % w2, Math.floor(k * 1.7 % 8) * 32, 2, 30); } noiseOn(g, w2, 900, 0.04); });
  const shingleM = (col) => texM('sh' + col, (g, w2) => { g.fillStyle = col; g.fillRect(0, 0, w2, w2); let sd = 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) { const c = new THREE.Color(col).offsetHSL(0, 0, (r() - 0.5) * 0.1); g.fillStyle = '#' + c.getHexString(); const xx = x * 32 + (y % 2) * 16; g.fillRect(xx + 1, y * 32, 30, 30); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(xx, y * 32 + 28, 32, 4); g.fillRect(xx, y * 32, 2, 30); } noiseOn(g, w2, 600, 0.05, 9); });
  const stuccoM = (col) => texM('st' + col, (g, w2) => { g.fillStyle = col; g.fillRect(0, 0, w2, w2); noiseOn(g, w2, 4000, 0.05, 5); g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 0, w2, 3); });
  const brickM = (col) => texM('br' + col, (g, w2) => { g.fillStyle = '#cfc6b8'; g.fillRect(0, 0, w2, w2); let sd = 4; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) { const c = new THREE.Color(col).offsetHSL(0, 0, (r() - 0.5) * 0.12); g.fillStyle = '#' + c.getHexString(); g.fillRect(x * 32 + (y % 2) * 16 + 2, y * 16 + 2, 28, 12); } noiseOn(g, w2, 800, 0.05, 11); });
  const winTex = canvasTex(128, 128, (g, w2) => { const gr = g.createRadialGradient(64, 70, 10, 64, 64, 90); gr.addColorStop(0, '#fff0b0'); gr.addColorStop(0.6, '#ffc060'); gr.addColorStop(1, '#d87a28'); g.fillStyle = gr; g.fillRect(0, 0, w2, w2); g.fillStyle = 'rgba(160,60,40,0.55)'; g.fillRect(0, 0, 24, w2); g.fillRect(104, 0, 24, w2); g.fillStyle = 'rgba(90,40,20,0.35)'; g.fillRect(40, 84, 50, 44); g.fillStyle = '#f4f1e6'; g.fillRect(60, 0, 8, w2); g.fillRect(0, 60, w2, 8); });
  W.winM = new THREE.MeshStandardMaterial({ map: winTex, emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 0.15, roughness: 0.3 });
  const windowAt = (g, x, y, z, w2, h2, shut) => { const p2 = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), W.winM); p2.position.set(x, y, z + 0.02); g.add(p2); g.add(box(w2 + 0.5, 0.3, 0.3, '#f4f1e6', x, y + h2 / 2 + 0.1, z, 0.03), box(w2 + 0.7, 0.3, 0.6, '#f4f1e6', x, y - h2 / 2 - 0.1, z + 0.1, 0.03), box(0.25, h2, 0.3, '#f4f1e6', x - w2 / 2 - 0.1, y, z, 0.03), box(0.25, h2, 0.3, '#f4f1e6', x + w2 / 2 + 0.1, y, z, 0.03)); if (shut) for (const sx of [-1, 1]) g.add(box(w2 * 0.45, h2 + 0.2, 0.15, shut, x + sx * (w2 * 0.75 + 0.2), y, z, 0.03)); };
  const town = new THREE.Group(); prop(town, 'town');
  const HX = 2, HZ = 31; const hs = (x, y, z) => V(HX + x, y, HZ + z);
  const noShadow = (g) => g.traverse((o) => { if (o.isMesh) o.castShadow = false; });

  // ================= MAIN STREET =================
  {
    buildTown(town);
    floor(town, 190, 130, grassTex, 0.01, -12, -5);
    floor(town, 182, 7, concTex(36, 2), 0.12, -12, 49.5);            // sidewalk (north side of the road)
    floor(town, 182, 6, concTex(36, 2), 0.12, -12, 70.5);            // far sidewalk
    const T2 = new THREE.Group(); town.add(T2);
    const shop = (x, z, w, h, d, col, sign, sCol, awnA, awnB) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); T2.add(g);
      g.add(tbox(w, h, d, sign === 'BAKERY' ? stuccoM(col) : brickM(col), 0, h / 2, -d / 2), box(w + 0.6, 0.6, d + 0.6, '#e9e6df', 0, h + 0.3, -d / 2, 0.05), box(w + 0.3, 0.8, d + 0.3, '#8a8580', 0, 0.4, -d / 2, 0.03));
      { const dp = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.42, 4), W.winM); dp.position.set(-w * 0.2, 3.2, 0.1); g.add(dp); } g.add( box(w * 0.44, 0.4, 0.4, '#ffffff', -w * 0.2, 1.1, 0.15, 0.03));
      g.add(box(3, 5.6, 0.25, '#7a4a2a', w * 0.25, 2.8, 0.08, 0.03), box(0.2, 0.2, 0.3, '#e8c34a', w * 0.25 - 1, 2.8, 0.25, 0.02));
      const sg = plane(w * 0.8, 1.8, signTex(sign, '#ffffff', sCol, 1024, 220, 'Fredoka')); sg.position.set(0, h - 1.8, 0.06); g.add(sg);
      const awn = plane(w * 0.5, 2.2, canvasTex(256, 48, (g2, w2, h2) => { for (let k = 0; k < w2; k += 32) { g2.fillStyle = (k / 32) % 2 ? awnA : awnB; g2.fillRect(k, 0, 32, h2); } })); awn.position.set(-w * 0.2, 5.9, 1.0); awn.rotation.x = -0.6; g.add(awn);
      return g;
    };
    const bak = shop(-60, 42, 16, 11, 12, '#f6c6d4', 'BAKERY', '#c0392b', '#ffffff', '#e8607a');
    for (let k = 0; k < 5; k++) bak.add(box(0.9, 0.5, 0.6, '#d9944a', -5.6 + k * 0.85, 1.6, 0.3, 0.2));
    shop(-40, 42, 14, 10, 12, '#9aa8c0', 'POST OFFICE', '#1f3b5c', '#ffffff', '#3a5a9a');
    // every house different: width, depth, stories, roof style, colours, porch, garage -- all with warm lit windows
    const house = (x, z, o) => {
      const { w = 14, d = 12, st = 1, col, roofCol = '#4a3e3a', shut, roof = 'side', ry = 0, doorX = -3, ww = 2.4, wh = 2.6, garage = null, porch = false, chim = true } = o;
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; T2.add(g);
      const SH = 6.4, h = 0.8 + st * SH;
      g.add(tbox(w, h, d, sidingM(col), 0, h / 2, -d / 2), box(w + 0.4, 0.8, d + 0.4, '#6a6560', 0, 0.4, -d / 2, 0.03));
      for (const sx of [-1, 1]) g.add(box(0.45, h, 0.45, '#f4f1e6', sx * w / 2, h / 2, 0.02, 0.03));
      if (st > 1) g.add(box(w + 0.2, 0.35, 0.35, '#f4f1e6', 0, 0.8 + SH, 0.05, 0.03));
      if (roof === 'side') {
        const rise = d * 0.34, run = d / 2 + 0.4, L = Math.hypot(run, rise) + 0.3, ang = Math.atan2(rise, run);
        for (const sd of [-1, 1]) { const r = tbox(w + 1, 0.5, L, shingleM(roofCol), 0, h + rise / 2, -d / 2 + sd * run / 2, 2); r.rotation.x = sd * ang; g.add(r); }
        for (const sx of [-1, 1]) { const sh2 = new THREE.Shape(); sh2.moveTo(-d / 2, 0); sh2.lineTo(d / 2, 0); sh2.lineTo(0, rise); sh2.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh2, { depth: 0.3, bevelEnabled: false }), mat(col)); m.rotation.y = Math.PI / 2; m.position.set(sx * w / 2 - 0.15, h, -d / 2); g.add(m); }
        if (chim) g.add(box(1.4, rise + 2, 1.4, '#7a4a3a', w * 0.28, h + rise / 2 + 0.6, -d * 0.7, 0.05));
      } else if (roof === 'front') {
        const rise = w * 0.32, run = w / 2 + 0.4, L = Math.hypot(run, rise) + 0.3, ang = Math.atan2(rise, run);
        for (const sd of [-1, 1]) { const r = tbox(L, 0.5, d + 1, shingleM(roofCol), sd * run / 2, h + rise / 2, -d / 2, 2); r.rotation.z = -sd * ang; g.add(r); }
        for (const zz of [0.05, -d - 0.35]) { const sh2 = new THREE.Shape(); sh2.moveTo(-w / 2, 0); sh2.lineTo(w / 2, 0); sh2.lineTo(0, rise); sh2.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh2, { depth: 0.3, bevelEnabled: false }), mat(col)); m.position.set(0, h, zz - 0.3); g.add(m); }
        windowAt(g, 0, h + rise * 0.38, 0.08, 1.3, 1.3);
      } else { g.add(box(w + 0.6, 0.7, d + 0.6, '#3a3a40', 0, h + 0.35, -d / 2, 0.03), box(w + 0.8, 0.3, 0.5, '#f4f1e6', 0, h + 0.75, 0.1, 0.03)); }
      // door (+ glowing transom), step, optional porch roof
      g.add(box(2.6, 5.2, 0.25, '#4a2e22', doorX, 3.4, 0.08, 0.03), box(3.2, 0.3, 0.4, '#f4f1e6', doorX, 6.15, 0.1, 0.03), box(0.2, 0.2, 0.3, '#e8c34a', doorX + 0.9, 3.4, 0.25, 0.02));
      { const tr = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), W.winM); tr.position.set(doorX, 5.5, 0.23); g.add(tr); }
      g.add(box(3.6, 0.8, 2.2, '#8a847a', doorX, 0.4, 1.1, 0.03));
      if (porch) { g.add(box(5, 0.3, 3, '#f4f1e6', doorX, 6.6, 1.4, 0.03)); for (const px of [-2.2, 2.2]) g.add(box(0.3, 5.8, 0.3, '#f4f1e6', doorX + px, 3.7, 2.7, 0.02)); }
      if (garage !== null) g.add(box(5, 4.4, 0.25, '#d8d4cc', garage, 3.0, 0.08, 0.03), box(5.4, 0.3, 0.35, '#f4f1e6', garage, 5.35, 0.1, 0.02));
      // windows on every storey
      const n = Math.max(1, Math.floor((w - 1) / 4));
      for (let s2 = 0; s2 < st; s2++) for (let i = 0; i < n; i++) {
        const wx = -w / 2 + (i + 0.5) * w / n; if (s2 === 0 && (Math.abs(wx - doorX) < 2.4 || (garage !== null && Math.abs(wx - garage) < 3.4))) continue;
        windowAt(g, wx, 0.8 + s2 * SH + 3.8, 0.08, ww, wh, shut);
      }
      return g; };
    // north side of main street
    house(-86, 42, { w: 16, d: 12, st: 2, col: '#c8b49a', roofCol: '#4a3a34', shut: '#2a3a4a', porch: true, doorX: -4 });
    house(-21, 40, { w: 14, d: 12, st: 1, col: '#e8dca0', roofCol: '#6a4a3e', shut: '#3f5a3a', ww: 3.0 });
    house(26, 41, { w: 10, d: 12, st: 3, col: '#b8c8d8', roof: 'flat', doorX: -2, ww: 2.0, wh: 2.8 });
    house(38.6, 41, { w: 8, d: 9, st: 1, col: '#e8b8c8', roof: 'front', roofCol: '#4e5058', doorX: -1.6, ww: 1.8 });
    // south side (facing the street)
    [[-92, 77, { w: 12, st: 2, col: '#d8c8a8', roof: 'front', roofCol: '#5a4a44', doorX: 2.5 }],
     [-76, 78.5, { w: 16, st: 1, col: '#a8b8a0', roofCol: '#3e4448', garage: 4, doorX: -3.5, shut: '#5a3a2a' }],
     [-58, 76, { w: 10, st: 3, col: '#b8a8c8', roof: 'flat', doorX: 0, ww: 2.0 }],
     [-44, 76, { w: 10, st: 3, col: '#c8a898', roof: 'flat', doorX: 0, ww: 2.0, wh: 3.0 }],
     [-28, 77.5, { w: 14, st: 2, col: '#e0d0b0', roofCol: '#6a3e34', porch: true, shut: '#2a4a3a' }],
     [-11, 79, { w: 12, st: 1, col: '#a8c0c8', roof: 'front', roofCol: '#4a4a52', doorX: 2.6 }],
     [5, 77, { w: 16, st: 2, col: '#d8b0a0', roofCol: '#4a3a3a', doorX: -5, chim: false }],
     [22, 78, { w: 10, st: 2, col: '#c8c8a0', roof: 'front', roofCol: '#5a5048', doorX: 2.2 }],
     [37, 79.5, { w: 14, st: 1, col: '#b0a8b8', roofCol: '#3e3a44', garage: -3, doorX: 3.5 }],
     [54, 77, { w: 12, st: 2, col: '#d0b8b8', roof: 'front', roofCol: '#4a3a3a', doorX: -2.5, shut: '#3a3a5a' }],
     [69, 78, { w: 10, st: 1, col: '#a8b8c8', roofCol: '#5a4a3a', doorX: 2 }]].forEach(([x, z, o]) => house(x, z, { ...o, ry: Math.PI }));
    for (const tx of [-99, -84, -66, -51, -32, -20, -3, 14, 30, 45, 62]) town.add(makeTree(tx, 74 + (tx % 3), 0.75, Math.abs(tx) % 3));
    // school at the east end
    const sch = new THREE.Group(); sch.position.set(58, 0, 42); T2.add(sch);
    sch.add(box(28, 13, 14, new THREE.MeshStandardMaterial({ map: brickTex(7, 3), roughness: 0.9 }), 0, 6.5, -7, 0.1), box(28.6, 0.8, 14.6, '#e9e4da', 0, 13.2, -7, 0.05));
    sch.add(box(6, 6, 0.3, mat('#8fc4e6', { emissive: '#26506e', emissiveIntensity: 0.3 }), 0, 3, 0.05, 0.02));
    for (const sx of [-9, 9]) for (const y of [3.5, 9]) sch.add(box(5, 3, 0.2, mat('#8fc4e6', { emissive: '#26506e', emissiveIntensity: 0.25 }), sx, y, 0.05, 0.02));
    { const sg = plane(18, 2.2, signTex('MAPLE RIDGE ELEMENTARY', '#1f3b5c', '#ffffff', 1024, 130, 'Fredoka')); sg.position.set(0, 7.6, 0.08); sch.add(sg); }
    for (let k = 0; k < 6; k++) town.add(box(2.4, 2, 2.4, '#3f8f4a', 44 + k * 2.6, 1, 44.5, 0.8)); // hedge
    // "days without a sick day" board
    const brd = new THREE.Group(); brd.position.set(-30, 0, 47.2); T2.add(brd); W.board = brd;
    brd.add(box(0.4, 5, 0.4, '#55585e', -3.2, 2.5, 0, 0.05), box(0.4, 5, 0.4, '#55585e', 3.2, 2.5, 0, 0.05), box(7.4, 4.4, 0.3, '#2a2a2e', 0, 6.4, 0, 0.05));
    const bp = plane(7, 4, canvasTex(700, 400, (g, w2, h2) => { g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, w2, h2); g.fillStyle = '#1f3b5c'; g.font = '56px "Luckiest Guy"'; g.textAlign = 'center'; g.fillText('DAYS WITHOUT', w2 / 2, 80); g.fillText('A SICK DAY', w2 / 2, 145); g.fillStyle = '#e02b2b'; g.font = '170px "Luckiest Guy"'; g.fillText('9,999', w2 / 2, 330); g.fillStyle = '#1f3b5c'; g.font = '34px "Fredoka"'; g.fillText('KEEP IT UP, NEIGHBORS!', w2 / 2, 385); })); bp.position.set(0, 6.4, 0.17); brd.add(bp);
    // lamp posts on the sidewalk (they glow at night)
    W.lampM = mat('#fff3c8', { emissive: '#fff3c8', emissiveIntensity: 0.4 });
    for (let x = -90; x <= 80; x += 22) if (x !== 42 && x !== -2) T2.add(box(0.35, 8, 0.35, '#55585e', x, 4, 52.6, 0.05), box(1.4, 0.5, 0.8, W.lampM, x, 8, 52.2, 0.1));
  }
  // ---------------- Sean's house: kitchen + dining room inside, big front window ----------------
  const hg = new THREE.Group(); hg.position.set(HX, 0, HZ); town.add(hg);
  {
    const ext = sidingM('#a9c9e8'), inn = '#f4ead6';
    const wallSeg = (x0, x1, y0, y1, z, t, col) => hg.add(typeof col === 'string' ? box(x1 - x0, y1 - y0, t, col, (x0 + x1) / 2, (y0 + y1) / 2, z, 0.02) : tbox(x1 - x0, y1 - y0, t, col, (x0 + x1) / 2, (y0 + y1) / 2, z));
    for (const [z, t, col] of [[7.15, 0.4, ext], [6.9, 0.1, inn]]) {
      wallSeg(-10, -7, 0, 9.5, z, t, col); wallSeg(-7, -4, 6.6, 9.5, z, t, col); wallSeg(-4, 2, 0, 9.5, z, t, col);
      wallSeg(2, 8, 0, 2.8, z, t, col); wallSeg(2, 8, 7, 9.5, z, t, col); wallSeg(8, 10, 0, 9.5, z, t, col);
    }
    hg.add(tbox(20.4, 9.5, 0.4, ext, 0, 4.75, -7.2), box(19.8, 9.3, 0.1, inn, 0, 4.75, -6.95, 0.01));
    for (const sx of [-1, 1]) hg.add(tbox(0.4, 9.5, 14.4, ext, sx * 10.2, 4.75, 0), box(0.1, 9.3, 13.8, inn, sx * 9.95, 4.75, 0, 0.01));
    hg.add(box(20, 0.3, 14, '#f8f4ec', 0, 9.6, 0, 0.01));
    floor(hg, 19.8, 13.8, rep(canvasTex(128, 128, (g, w2) => { g.fillStyle = '#c99a64'; g.fillRect(0, 0, w2, w2); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let k = 0; k < 4; k++) g.fillRect(0, k * 32, w2, 2); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, 10, w2, 8); }), 5, 4), 0.05);
    // roof
    for (const sd of [-1, 1]) { const r = tbox(21.4, 0.6, 9.3, shingleM('#4a3e58'), 0, 11.9, sd * 3.85, 2); r.rotation.x = sd * 0.58; hg.add(r); }
    for (const sx of [-1, 1]) { const sh2 = new THREE.Shape(); sh2.moveTo(-7.4, 0); sh2.lineTo(7.4, 0); sh2.lineTo(0, 4.6); sh2.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh2, { depth: 0.4, bevelEnabled: false }), mat('#a9c9e8')); m.rotation.y = Math.PI / 2; m.position.set(sx * 10.2 - 0.2, 9.5, 0); hg.add(m); }
    hg.add(box(1.6, 4, 1.6, '#a05a4a', -6, 13, -2, 0.05));
    // window: frame, sill, glass, curtains
    for (const [w2, h2, x, y] of [[6.6, 0.35, 5, 7.1], [6.6, 0.35, 5, 2.7], [0.35, 4.6, 1.85, 4.9], [0.35, 4.6, 8.15, 4.9]]) hg.add(box(w2, h2, 0.5, '#ffffff', x, y, 7.2, 0.03));
    hg.add(box(7, 0.3, 0.9, '#ffffff', 5, 2.55, 7.6, 0.03));
    W.glass = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.2), new THREE.MeshStandardMaterial({ color: '#bcd8f0', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, depthWrite: false })); W.glass.position.set(5, 4.9, 7.05); hg.add(W.glass);
    for (const sx of [1.6, 8.4]) hg.add(box(1.1, 4.8, 0.2, '#e8a0b0', sx, 4.9, 6.7, 0.1));
    // front door + porch
    W.door = box(3, 6.6, 0.3, '#c0392b', -5.5, 3.3, 7.1, 0.04); hg.add(W.door); hg.add(box(0.3, 0.3, 0.3, '#e8c34a', -4.5, 3.2, 7.35, 0.05));
    hg.add(box(6, 0.4, 3, '#d8d2c4', -5.5, 0.2, 8.6, 0.05));
    // kitchen along the back wall
    hg.add(box(2.4, 7, 2.4, '#f4f4f4', -8.5, 3.5, -5.6, 0.12), box(0.15, 2, 0.15, '#bbb', -7.4, 4.8, -4.35, 0.03));
    hg.add(box(11.6, 3, 2.2, '#7a9ab8', -1.4, 1.5, -5.8, 0.05), box(11.8, 0.25, 2.4, '#efeae0', -1.4, 3.1, -5.75, 0.03));
    hg.add(box(3.2, 0.06, 2.0, '#1a1a1a', -4.4, 3.25, -5.7, 0.02), box(3, 2, 0.1, '#2a2a2e', -4.4, 1.5, -4.65, 0.03));
    for (const [bx, bz] of [[-5.2, -6.2], [-3.6, -6.2], [-5.2, -5.2], [-3.6, -5.2]]) { const b = cyl(0.45, 0.45, 0.04, '#5a1a1a', bx, 3.3, bz, 16); hg.add(b); }
    hg.add(box(2.4, 0.3, 1.4, '#c9d4dc', 1.6, 3.2, -5.8, 0.05));
    hg.add(box(11.6, 2.2, 1.4, '#7a9ab8', -1.4, 7.4, -6.2, 0.05));
    // dining table + chairs + plates under a pendant lamp
    hg.add(box(6.4, 0.3, 3.8, '#9a6a3a', 5, 3.0, 1.5, 0.05)); for (const [lx, lz] of [[2.2, 0], [7.8, 0], [2.2, 3], [7.8, 3]]) hg.add(box(0.3, 2.9, 0.3, '#7a4a2a', lx, 1.45, lz, 0.03));
    const chair = (x, z, ry) => { const c = new THREE.Group(); c.add(box(1.8, 0.25, 1.8, '#b07a48', 0, 1.82, 0, 0.04), box(1.8, 2.6, 0.25, '#b07a48', 0, 3.1, -0.85, 0.04)); for (const [a, b] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) c.add(box(0.2, 1.8, 0.2, '#8a5a32', a, 0.9, b, 0.02)); c.position.set(x, 0, z); c.rotation.y = ry; hg.add(c); return c; };
    chair(5, -1.2, 0); W.nearChair = chair(5, 4.2, Math.PI); chair(1.0, 1.5, Math.PI / 2); chair(9.0, 1.5, -Math.PI / 2);
    for (const [px, pz] of [[5, 0.4], [5, 2.6], [2.8, 1.5], [7.2, 1.5]]) hg.add(cyl(0.75, 0.6, 0.1, '#ffffff', px, 3.2, pz, 20));
    hg.add(cyl(0.08, 0.08, 1.6, '#333', 5, 8.8, 1.5, 6)); { const sh3 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.9, 20, 1, true), mat('#2a5a4a', { side: THREE.DoubleSide })); sh3.position.set(5, 7.7, 1.5); hg.add(sh3); }
    W.bulbM = mat('#fff1c8', { emissive: '#ffd890', emissiveIntensity: 0.3 }); hg.add(sphere(0.35, W.bulbM, 5, 7.3, 1.5));
    W.lamp = new THREE.PointLight('#ffcf8a', 0, 30, 1.4); W.lamp.position.set(5, 7.0, 1.5); hg.add(W.lamp);
    W.fill = new THREE.PointLight('#fff4e0', 0, 30, 1.2); W.fill.position.set(-2, 8, 3); hg.add(W.fill);
    // wall calendar with one day crossed out
    { const cal = plane(2.2, 2.6, canvasTex(220, 260, (g, w2, h2) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w2, h2); g.fillStyle = '#e02b2b'; g.fillRect(0, 0, w2, 50); g.fillStyle = '#fff'; g.font = '34px "Luckiest Guy"'; g.textAlign = 'center'; g.fillText('MARCH', w2 / 2, 38); g.strokeStyle = '#999'; g.lineWidth = 2; for (let r2 = 0; r2 < 5; r2++) for (let c2 = 0; c2 < 7; c2++) g.strokeRect(8 + c2 * 29.5, 60 + r2 * 39, 29.5, 39); g.strokeStyle = '#e02b2b'; g.lineWidth = 6; g.beginPath(); g.moveTo(100, 145); g.lineTo(126, 180); g.moveTo(126, 145); g.lineTo(100, 180); g.stroke(); })); cal.position.set(9.88, 5.4, -2.5); cal.rotation.y = -Math.PI / 2; hg.add(cal); }
    noShadow(hg);
  }
  // mailbox out front
  W.porch = new THREE.PointLight('#ffb050', 0, 16, 1.3); W.porch.position.set(-23, 5.8, 42.5); town.add(W.porch);
  W.winSpill = new THREE.PointLight('#ffa040', 0, 14, 1.4); W.winSpill.position.set(-17.7, 4.4, 41.6); town.add(W.winSpill);
  // streetlight pools (warm) -- one right over Bob's spot on the far sidewalk
  W.street = [];
  for (const [x, z] of [[-68, 52.2], [-46, 52.2], [20, 52.2], [-41, 68.6], [-4, 50]]) { const pl = new THREE.PointLight('#ffc070', 0, 24, 1.3); pl.position.set(x, 7.6, z); town.add(pl); W.street.push(pl); }
  town.add(box(0.35, 8, 0.35, '#55585e', -36.5, 4, 68.2, 0.05), box(3.6, 0.3, 0.3, '#55585e', -38.3, 8.2, 68.4, 0.03), box(1.4, 0.5, 0.8, W.lampM, -40.4, 8, 68.6, 0.1));
  const mbox = new THREE.Group(); town.add(mbox); mbox.position.set(HX - 9, 0, 44.6);
  mbox.add(box(0.35, 3.4, 0.35, '#7a4a2a', 0, 1.7, 0, 0.03), box(1.3, 1.1, 2.0, '#2a5a8a', 0, 3.8, 0, 0.45), box(0.1, 0.8, 0.12, '#e02b2b', 0.7, 4.3, 0.4, 0.02));
  { const nm = plane(1.7, 0.6, signTex('SEAN', '#ffffff', '#1f3b5c', 512, 180, 'Fredoka')); nm.position.set(0.66, 3.8, 0); nm.rotation.y = Math.PI / 2; mbox.add(nm); }
  // the delivery truck that brings the new people
  const truck = new THREE.Group(); prop(truck, 'truck');
  {
    truck.add(box(13, 7.4, 6.4, '#f2f2ee', -2.4, 5.0, 0, 0.12), box(4.6, 4.8, 6.0, '#5a6a7a', 6.6, 3.6, 0, 0.3), box(0.2, 2.2, 5.0, mat('#bfe4ff', { emissive: '#8fb0c8', emissiveIntensity: 0.3 }), 8.95, 4.6, 0, 0.02));
    truck.add(box(19, 0.8, 6.6, '#2a2a2e', 0.2, 1.4, 0, 0.05));
    const lbl = signTex('FRESH FACES CO.', null, '#2a5a8a', 1024, 160, 'Fredoka');
    for (const sd of [-1, 1]) { const p2 = plane(11, 1.7, lbl); p2.position.set(-2.4, 6.0, sd * 3.22); p2.rotation.y = sd > 0 ? 0 : Math.PI; truck.add(p2); const sm = plane(3.2, 1.6, canvasTex(200, 100, (g, w2, h2) => { g.strokeStyle = '#2a5a8a'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.arc(w2 / 2, 0, 70, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke(); }), { transparent: true }); sm.position.set(-2.4, 4.1, sd * 3.22); sm.rotation.y = sd > 0 ? 0 : Math.PI; truck.add(sm); }
    truck.userData.wheels = [];
    for (const x of [-6, 0, 6.4]) for (const z of [-3.1, 3.1]) { const wh = new THREE.Group(); const t2 = cyl(1.3, 1.3, 0.9, '#151515', 0, 0, 0, 16); t2.rotation.x = Math.PI / 2; wh.add(t2, box(0.4, 2.0, 0.95, '#888', 0, 0, 0, 0.05)); wh.position.set(x, 1.3, z); wh.userData.r = 1.3; truck.add(wh); truck.userData.wheels.push(wh); }
    truck.add(box(0.3, 0.6, 1.2, glow('#fff6c8', 1.2), 8.95, 2.6, 2.2, 0.05), box(0.3, 0.6, 1.2, glow('#fff6c8', 1.2), 8.95, 2.6, -2.2, 0.05));
  }

  // ================= THE FACTORY (outside, edge of town) =================
  const fext = new THREE.Group(); fext.position.copy(FEXT); prop(fext, 'fext');
  {
    floor(fext, 900, 900, rep(canvasTex(128, 128, (g, w2) => { g.fillStyle = '#5a6a3a'; g.fillRect(0, 0, w2, w2); let sd = 3; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let k = 0; k < 700; k++) { g.fillStyle = r() > 0.5 ? 'rgba(90,70,40,0.3)' : 'rgba(0,30,0,0.15)'; g.fillRect(r() * w2, r() * w2, 3, 3); } }), 120, 120), 0.0);
    floor(fext, 14, 140, asphaltTex, 0.04, 0, 60);
    const fm = new THREE.MeshStandardMaterial({ map: brickTex(14, 5, '#6a5a52'), roughness: 0.95 });
    fext.add(box(80, 24, 44, fm, 0, 12, -12, 0.1));
    for (let k = 0; k < 7; k++) { const r = box(11.6, 0.6, 9, '#3a3a40', -34 + k * 11.4, 27, -12, 0.03); r.rotation.z = 0.45; r.scale.z = 4.8; fext.add(r); }
    const winM = mat('#ffb060', { emissive: '#ff8a2a', emissiveIntensity: 1.4 });
    for (let k = -3; k <= 3; k++) if (k) for (const y of [8, 17]) fext.add(box(6, 4, 0.3, winM, k * 10.5, y, 10.1, 0.02));
    fext.add(box(16, 13, 0.3, mat('#ff9a40', { emissive: '#ff7a1a', emissiveIntensity: 1.8 }), 0, 6.5, 10.0, 0.02), box(17.6, 1, 1, '#2a2a2e', 0, 13.4, 10.5, 0.05));
    { const gl = new THREE.PointLight('#ff9a40', 120, 60, 1.2); gl.position.set(0, 9, 20); fext.add(gl); }
    { const sg = plane(22, 3.4, signTex('THE FACTORY', '#2a2a2e', '#ffb060', 1024, 160, 'Fredoka')); sg.position.set(0, 20.5, 10.2); fext.add(sg); }
    for (const [x, z, h] of [[-28, -20, 48], [-14, -24, 56], [22, -22, 44]]) { fext.add(cyl(2.4, 3, h, '#6a5048', x, h / 2, z, 16)); fext.add(cyl(2.6, 2.6, 1.4, '#c0392b', x, h - 4, z, 16)); }
    W.stacks = [[-28, 48, -20], [-14, 56, -24], [22, 44, -22]];
    const fen = mat('#55585e');
    for (let x = -60; x <= 60; x += 4) if (Math.abs(x) > 9) { fext.add(box(0.3, 5, 0.3, fen, x, 2.5, 40, 0.02)); }
    for (const sx of [-1, 1]) for (const y of [1.5, 4.6]) fext.add(box(51, 0.15, 0.15, fen, sx * 35, y, 40, 0.01));
    for (const [x, z, s2] of [[15, 46, 3], [18.5, 45.5, 2.6], [15.8, 46.2, 2.2]]) fext.add(box(s2, s2, s2, '#8a6a42', x, s2 / 2 + (z === 46.2 ? 3 : 0), z, 0.05));
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; const t2 = makeTree(Math.cos(a) * 150, Math.sin(a) * 150 - 40, 1.6, k % 3); fext.add(t2); }
    for (let k = 0; k < 14; k++) fext.add(box(18 + rnd(k) * 20, 10 + rnd(k + 2) * 30, 18, '#3a3048', -200 + k * 30, 15, -260, 0.1));
  }

  // ================= THE FACTORY (inside) =================
  const fin = new THREE.Group(); fin.position.copy(FIN); prop(fin, 'fin');
  const BELTZ = [-14, -2, 10], BL = 72;
  const beltTex = rep(canvasTex(128, 64, (g, w2, h2) => { g.fillStyle = '#1d1d20'; g.fillRect(0, 0, w2, h2); g.fillStyle = '#34343a'; for (let k = 0; k < 4; k++) g.fillRect(k * 32, 0, 6, h2); }), 18, 1);
  const beltItems = [];
  const lamps = [];
  {
    floor(fin, 100, 90, concTex(20, 18, '#5a5650'), 0.02);
    const dw = mat('#3a2e28');
    fin.add(box(100, 26, 1, dw, 0, 13, -42, 0.02), box(1, 26, 90, dw, -48, 13, 0, 0.02), box(1, 26, 90, dw, 48, 13, 0, 0.02), box(100, 26, 1, dw, 0, 13, 44, 0.02), box(100, 1, 90, '#2a221e', 0, 26, 0, 0.02));
    for (let k = -4; k <= 4; k++) fin.add(box(6, 9, 0.3, mat('#ff9a50', { emissive: '#c0501a', emissiveIntensity: 0.9 }), k * 10.5, 16, -41.4, 0.02));
    for (let k = -4; k <= 4; k++) fin.add(box(0.8, 0.8, 90, '#4a3a32', k * 10.5, 22, 0, 0.02));
    { const sg = plane(32, 8, canvasTex(1280, 320, (g, w2, h2) => { g.fillStyle = '#7a1414'; g.fillRect(0, 0, w2, h2); g.strokeStyle = '#f4f1e6'; g.lineWidth = 10; g.strokeRect(14, 14, w2 - 28, h2 - 28); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = '150px "Luckiest Guy"'; g.fillText('SMILE,', w2 / 2, 165); g.font = '72px "Luckiest Guy"'; g.fillText("WE DON'T MISS A DAY OF WORK HERE", w2 / 2, 270); }), { glow: 0.35 }); sg.position.set(0, 8.0, -41.1); fin.add(sg); }
    const beltM = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.7 });
    for (const bz of [...BELTZ, -26, -35]) {
      fin.add(box(BL + 2, 1.0, 3.8, '#6a6a70', 0, 1.9, bz, 0.05));
      const top = new THREE.Mesh(new THREE.PlaneGeometry(BL, 3.2), beltM); top.rotation.x = -Math.PI / 2; top.position.set(0, 2.42, bz); fin.add(top);
      for (let x = -34; x <= 34; x += 8) for (const sz of [-1.6, 1.6]) fin.add(box(0.4, 1.6, 0.4, '#4a4a50', x, 0.8, bz + sz, 0.02));
    }
    // "hundreds": rows of simple grey workers on the back lines
    const mq = new THREE.Group();
    for (const bz of [-26, -35]) for (const sd of [-1, 1]) for (let x = -33; x <= 33; x += 4.4) { const zz = bz + sd * 2.6; mq.add(box(2, 2, 1, '#4a4a52', x, 1, zz, 0.05), box(2.1, 2, 1.1, '#5d5f66', x, 3, zz, 0.05), box(1.2, 1.2, 1.2, '#b89a7a', x, 4.65, zz, 0.15), box(0.6, 1.8, 0.6, '#5d5f66', x - 1.3, 3.2, zz - sd * 0.6, 0.05), box(0.6, 1.8, 0.6, '#5d5f66', x + 1.3, 3.2, zz - sd * 0.6, 0.05)); }
    fin.add(mq);
    // hanging lamps
    for (const [lx, lz] of [[-24, -8], [0, -8], [24, -8], [-24, 14], [0, 14], [24, 14]]) {
      fin.add(cyl(0.06, 0.06, 8, '#222', lx, 21, lz, 6));
      const sh3 = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.4, 16, 1, true), mat('#2a2a2e', { side: THREE.DoubleSide })); sh3.position.set(lx, 16.4, lz); fin.add(sh3);
      const bm = mat('#ffd8a0', { emissive: '#ffb060', emissiveIntensity: 2 }); fin.add(sphere(0.5, bm, lx, 15.9, lz));
      const pl = new THREE.PointLight('#ff9a4a', 90, 42, 1.5); pl.position.set(lx, 15, lz); fin.add(pl); lamps.push([pl, bm]);
    }
    // belt items: arms, heads, smiles
    const SK = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#5c3a21'];
    const smileTex = canvasTex(256, 110, (g, w2) => { g.strokeStyle = '#0d0d0d'; g.lineWidth = 22; g.lineCap = 'round'; g.beginPath(); g.arc(w2 / 2, -60, 150, 0.22 * Math.PI, 0.78 * Math.PI); g.stroke(); });
    const wideTex = faceTex('creep', 0, 0, '#e0ac69', 'toon');
    for (let k = 0; k < 18; k++) {
      const arm = new THREE.Group(); arm.add(box(2.1, 0.9, 0.9, SK[k % 6], 0, 0, 0, 0.12), box(0.5, 0.8, 0.8, SK[k % 6], 1.25, 0, 0, 0.2)); arm.rotation.y = rnd(k) * 0.3; fin.add(arm); beltItems.push([0, k, arm]);
      const head = new THREE.Group(); head.add(box(1.2, 1.2, 1.2, SK[(k + 2) % 6], 0, 0.6, 0, 0.22)); if (k % 3 !== 1) { const f = plane(1.1, 1.0, k % 3 === 0 ? wideTex : faceTex('neutral', 0, 0, SK[(k + 2) % 6], 'toon'), { transparent: true }); f.position.set(0, 0.62, 0.61); head.add(f); } fin.add(head); beltItems.push([1, k, head]);
      const sm = new THREE.Group(); const sp = plane(1.5, 0.65, smileTex, { transparent: true, double: true }); sp.position.y = 0.55; sm.add(sp, box(0.3, 0.3, 0.3, '#888', 0, 0.15, 0, 0.05)); fin.add(sm); beltItems.push([2, k, sm]);
    }
    // Dad's painting bench (front right) and the empty kid-sized station (front left)
    fin.add(box(5, 0.3, 2.6, '#7a5a3a', 8, 2.9, 25, 0.05)); for (const [a, b] of [[-2.2, -1], [2.2, -1], [-2.2, 1], [2.2, 1]]) fin.add(box(0.3, 2.8, 0.3, '#5a4028', 8 + a, 1.4, 25 + b, 0.02));
    for (const [px, col] of [[6, '#e02b2b'], [6.7, '#0d0d0d'], [10.2, '#f4f4f0']]) fin.add(cyl(0.3, 0.3, 0.5, col, px, 3.3, 25.8, 12));
    for (const hx of [9.6, 10.5]) fin.add(box(1.0, 1.0, 1.0, '#c68642', hx, 3.55, 24.4, 0.18));
    fin.add(box(3, 0.25, 1.8, '#7a5a3a', -12, 2.0, 25, 0.05)); for (const a of [-1.3, 1.3]) fin.add(box(0.25, 1.9, 1.6, '#5a4028', -12 + a, 0.95, 25, 0.02));
    fin.add(box(0.25, 7, 0.25, '#55585e', -14.2, 3.5, 24, 0.02), box(1.6, 0.2, 0.2, '#55585e', -13.5, 6.8, 24, 0.02));
    const kid = new THREE.Group(); kid.add(box(1.7, 1.7, 0.5, '#5d5f66', 0, 0, 0, 0.1), box(0.5, 1.1, 0.45, '#5d5f66', -1.05, 0.2, 0, 0.08), box(0.5, 1.1, 0.45, '#5d5f66', 1.05, 0.2, 0, 0.08)); kid.position.set(-12.8, 5.7, 24.1); fin.add(kid);
    W.tagBlank = plane(0.9, 0.38, signTex('______', '#f4f1e6', '#333', 512, 210, 'Fredoka')); W.tagBlank.position.set(-12.4, 6.0, 24.36); fin.add(W.tagBlank);
    W.tagSean = plane(0.9, 0.38, signTex('SEAN', '#f4f1e6', '#c0392b', 512, 210, 'Luckiest Guy')); W.tagSean.position.set(-12.4, 6.0, 24.37); fin.add(W.tagSean);
    noShadow(fin);
  }
  // ================= SEAN'S BEDROOM =================
  const bed = new THREE.Group(); bed.position.copy(BEDR); prop(bed, 'bed');
  {
    const wc = '#b9d3ee';
    floor(bed, 16, 14, rep(canvasTex(128, 128, (g, w2) => { g.fillStyle = '#b98a58'; g.fillRect(0, 0, w2, w2); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let k = 0; k < 4; k++) g.fillRect(0, k * 32, w2, 2); }), 4, 4), 0.02);
    bed.add(box(16.4, 9, 0.4, wc, 0, 4.5, -7.2, 0.02), box(0.4, 9, 14.4, wc, -8.2, 4.5, 0, 0.02));
    bed.add(box(0.4, 9, 6.7, wc, 8.2, 4.5, 3.35, 0.02), box(0.4, 9, 3.7, wc, 8.2, 4.5, -5.35, 0.02), box(0.4, 2.4, 3, wc, 8.2, 7.8, -2, 0.02));
    bed.add(box(16.4, 0.3, 14.4, '#f4f4f0', 0, 9.1, 0, 0.02));
    const hall = plane(3, 6.6, canvasTex(64, 128, (g, w2, h2) => { const gr = g.createLinearGradient(0, 0, 0, h2); gr.addColorStop(0, '#ffe8b8'); gr.addColorStop(1, '#f0c890'); g.fillStyle = gr; g.fillRect(0, 0, w2, h2); }), { glow: 0.9 }); hall.position.set(9.2, 3.3, -2); hall.rotation.y = -Math.PI / 2; bed.add(hall);
    W.bdoor = new THREE.Group(); W.bdoor.position.set(8.0, 0, -0.5); W.bdoor.add(box(0.25, 6.6, 3, '#f4f4f0', 0, 3.3, -1.5, 0.04), box(0.35, 0.3, 0.3, '#e8c34a', -0.2, 3.2, -2.6, 0.05)); bed.add(W.bdoor);
    W.hallLight = new THREE.PointLight('#ffd8a0', 0, 18, 1.3); W.hallLight.position.set(9.5, 5, -2); bed.add(W.hallLight);
    // bed, pillow, blanket
    bed.add(box(4.6, 1.4, 7.4, '#6a4a7a', -1, 0.7, -3.4, 0.08), box(4.2, 0.8, 7.0, '#f4f4f0', -1, 1.8, -3.4, 0.2), box(4.8, 4, 0.4, '#6a4a7a', -1, 2.0, -7.0, 0.1));
    bed.add(box(2.6, 0.6, 1.3, '#ffffff', -1, 2.45, -6.0, 0.25));
    W.covBlanket = box(4.5, 1.7, 5.0, '#3a7bbf', -1, 3.45, -2.0, 0.6); W.covBlanket.visible = false; bed.add(W.covBlanket);
    bed.add(box(4.4, 1.25, 4.6, '#3a7bbf', -1, 2.75, -1.9, 0.3), box(4.45, 0.3, 0.5, '#f4f4f0', -1, 3.3, -4.15, 0.12));
    // nightstand + lamp, window, poster, rug
    bed.add(box(2, 2.2, 2, '#c08a52', 2.6, 1.1, -6, 0.05), cyl(0.3, 0.4, 0.3, '#444', 2.6, 2.35, -6, 12), cyl(0.06, 0.06, 1.0, '#444', 2.6, 2.9, -6, 6));
    { const sh = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.9, 16, 1, true), mat('#ffe0a0', { emissive: '#ffb860', emissiveIntensity: 1.2, side: THREE.DoubleSide })); sh.position.set(2.6, 3.6, -6); bed.add(sh); }
    W.bedLamp = new THREE.PointLight('#ffc070', 0, 16, 1.4); W.bedLamp.position.set(2.6, 3.4, -5.4); bed.add(W.bedLamp);
    bed.add(cyl(0.3, 0.3, 0.2, '#ffffff', 2.0, 2.3, -5.6, 12), box(0.25, 0.04, 0.8, '#e02b2b', 3.0, 2.25, -5.6, 0.01));
    { const win = plane(3.6, 3.2, canvasTex(64, 64, (g, w2, h2) => { const gr = g.createLinearGradient(0, 0, 0, h2); gr.addColorStop(0, '#0a0e20'); gr.addColorStop(0.7, '#1d2440'); gr.addColorStop(1, '#3a3450'); g.fillStyle = gr; g.fillRect(0, 0, w2, h2); g.fillStyle = '#fff'; for (let k = 0; k < 12; k++) g.fillRect(rnd(k) * w2, rnd(k + 5) * h2 * 0.6, 1, 1); }), { glow: 0.6 }); win.position.set(5, 5.2, -6.98); bed.add(win); for (const [w2, h2, x, y] of [[4, 0.3, 5, 6.9], [4, 0.3, 5, 3.5], [0.3, 3.6, 3.15, 5.2], [0.3, 3.6, 6.85, 5.2], [0.2, 3.2, 5, 5.2]]) bed.add(box(w2, h2, 0.3, '#ffffff', x, y, -6.9, 0.03)); }
    { const po = plane(2.4, 3.2, canvasTex(240, 320, (g, w2, h2) => { g.fillStyle = '#1d2a5a'; g.fillRect(0, 0, w2, h2); g.fillStyle = '#fff'; for (let k = 0; k < 30; k++) g.fillRect(rnd(k) * w2, rnd(k + 9) * h2, 3, 3); g.fillStyle = '#e0e0e8'; g.beginPath(); g.moveTo(120, 50); g.lineTo(160, 160); g.lineTo(160, 240); g.lineTo(80, 240); g.lineTo(80, 160); g.closePath(); g.fill(); g.fillStyle = '#e02b2b'; g.beginPath(); g.moveTo(120, 50); g.lineTo(150, 130); g.lineTo(90, 130); g.closePath(); g.fill(); g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(90, 240); g.lineTo(120, 300); g.lineTo(150, 240); g.fill(); })); po.position.set(-7.98, 5.4, -2.5); po.rotation.y = Math.PI / 2; bed.add(po); }
    { const rug = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), mat('#e8a0b0')); rug.rotation.x = -Math.PI / 2; rug.position.set(3.6, 0.04, 0.5); bed.add(rug); }
    noShadow(bed);
  }
  // the head Dad is painting: smile drawn in stages
  const paintHead = new THREE.Group(); fin.add(paintHead); paintHead.position.set(7.6, 3.05, 25.2);
  const paintStages = [];
  {
    const src = faceTex('smile', 0, 0, '#c68642', 'toon').userData.canvas;
    for (let k = 0; k <= 6; k++) paintStages.push(canvasTex(512, 470, (g, w2, h2) => { g.drawImage(src, 0, 0, w2, h2 * 0.7, 0, 0, w2, h2 * 0.7); g.save(); g.beginPath(); g.rect(0, h2 * 0.7, w2 * (0.2 + 0.6 * k / 6), h2 * 0.3); g.clip(); g.drawImage(src, 0, 0); g.restore(); }));
    paintHead.add(box(1.4, 1.4, 1.4, '#c68642', 0, 0.7, 0, 0.25));
    W.paintFace = plane(1.3, 1.2, paintStages[0], { transparent: true }); W.paintFace.position.set(0, 0.72, 0.71); paintHead.add(W.paintFace);
    paintHead.rotation.y = 0.5;
  }
  const brush = hold(new THREE.Group(), 'brush'); brush.add(cyl(0.06, 0.06, 1.3, '#c08a52', 0, 0, 0, 6), cyl(0.09, 0.04, 0.3, '#0d0d0d', 0, -0.75, 0, 6));

  // ---------------- props ----------------
  const pan = hold(new THREE.Group(), 'pan'); pan.add(cyl(0.9, 0.8, 0.2, '#2a2a2e', 0, 0, 0.9, 18), box(0.2, 0.15, 1.2, '#2a2a2e', 0, 0, 0, 0.05));
  const pancake = prop(cyl(0.75, 0.75, 0.16, '#d9944a', 0, 0, 0, 18), 'pancake');
  const stack = prop(new THREE.Group(), 'stack'); for (let k = 0; k < 6; k++) stack.add(cyl(0.72, 0.72, 0.14, k % 2 ? '#d9944a' : '#c9843a', 0, k * 0.15, 0, 18)); stack.add(box(0.4, 0.12, 0.4, '#ffe9a0', 0, 0.95, 0, 0.05));
  const eggs = prop(new THREE.Group(), 'eggs'); for (const [ex2, ez] of [[-0.25, 0], [0.3, 0.15]]) { const wh = cyl(0.36, 0.36, 0.05, '#fbfbf4', ex2, 0, ez, 16); wh.scale.z = 0.8; eggs.add(wh, sphere(0.14, '#ffb400', ex2, 0.05, ez)); }
  const syrupPool = cyl(0.5, 0.5, 0.03, mat('#8a4a10', { roughness: 0.1 }), 0, 0.06, 0.05, 18); eggs.add(syrupPool);
  const syrup = hold(new THREE.Group(), 'syrup'); syrup.add(cyl(0.32, 0.36, 1.2, mat('#9a5a1a', { roughness: 0.2, transparent: true, opacity: 0.9 }), 0, 0, 0, 14), cyl(0.15, 0.25, 0.35, '#9a5a1a', 0, 0.75, 0, 12), cyl(0.12, 0.12, 0.2, '#e02b2b', 0, 1.0, 0, 10), box(0.62, 0.5, 0.05, '#f4f1e6', 0, 0, 0.34, 0.02));
  const stream = prop(cyl(0.05, 0.05, 1, mat('#8a4a10', { roughness: 0.1 }), 0, 0, 0, 8), 'stream');
  const spatula = hold(new THREE.Group(), 'spatula'); spatula.add(cyl(0.06, 0.06, 1.3, '#2a2a2e', 0, 0, 0, 6), box(0.5, 0.6, 0.06, '#9a9aa0', 0, -0.85, 0, 0.02));
  const soup = hold(new THREE.Group(), 'soup'); soup.add(cyl(0.55, 0.35, 0.4, '#f4f4f0', 0, 0, 0, 16), cyl(0.5, 0.5, 0.05, '#e8a040', 0, 0.17, 0, 16));
  const blanket = hold(box(2.6, 2.6, 1.7, '#7aa0d8', 0, 0, 0, 0.5), 'blanket');
  const thermo = (k) => { const g = new THREE.Group(); g.add(cyl(0.05, 0.05, 0.9, '#f4f4f0', 0, 0, 0, 6), sphere(0.08, '#e02b2b', 0, -0.45, 0)); return hold(g, k); };
  thermo('thermoA'); thermo('thermoB');
  const purse = hold(box(0.9, 0.7, 0.35, '#8a3a5a', 0, 0, 0, 0.1), 'purse');
  const letter = hold(box(0.9, 0.04, 0.6, '#f4f1e6', 0, 0, 0, 0.01), 'letter');
  const tray = hold(new THREE.Group(), 'tray'); tray.add(box(2.4, 0.1, 1.4, '#9a9aa0', 0, 0, 0, 0.02)); for (let k = 0; k < 3; k++) tray.add(box(0.6, 0.45, 1.0, '#d9944a', -0.75 + k * 0.75, 0.28, 0, 0.2));
  const hatTex = canvasTex(64, 64, (g) => { for (let k = 0; k < 8; k++) { g.fillStyle = ['#ff4fa0', '#ffd23b', '#3bb4ff', '#7dff7a'][k % 4]; g.fillRect(0, k * 8, 64, 8); } });
  const hats = []; for (let k = 0; k < 5; k++) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 16), new THREE.MeshStandardMaterial({ map: hatTex })); hats.push(hold(h, 'hat' + k)); }
  const balloon = hold(new THREE.Group(), 'balloon'); balloon.add(cyl(0.015, 0.015, 4, '#ffffff', 0, -2, 0, 4), sphere(0.9, '#ff4fa0', 0, 0.6, 0));

  // ---------------- cast ----------------
  const DAD = { skin: '#5c3a21', shirt: '#4f7a5a', decal: 'polo', pants: '#c2a77a', hair: 'lineup', hairColor: '#141414', shoes: '#3a2a1e', faceStyle: 'toon', expr: 'smile' };
  const GREY = { shirt: '#5d5f66', decal: null, pants: '#3f4148', shoes: '#2a2a2e', faceStyle: 'toon', expr: 'hollow' };
  const C = {
    sean: new Char({ ...SEAN_OUTFITS.jeans, backpack: '#e63946' }),
    boy: new Char(SEAN_OUTFITS.jeans),
    dad: new Char(DAD),
    fake: new Char({ ...DAD, expr: 'creep' }),
    wdad: new Char({ ...DAD, ...GREY }),
    mom: new Char({ skin: '#7a4a2c', shirt: '#e86a8a', decal: 'cardigan', pants: '#3d5a80', hair: 'long', hairColor: '#1a1210', shoes: '#ffffff', earrings: true, faceStyle: 'toon', expr: 'smile' }),
    baker: new Char({ skin: '#b9cf96', shirt: '#f4f4f0', pants: '#4a4a5a', hair: 'buzz', hairColor: '#5a3418', shoes: '#222', faceStyle: 'toon', expr: 'smile' }),
    mail: new Char({ skin: '#e0ac69', shirt: '#3a5a9a', decal: 'polo', pants: '#2d3a6a', cap: '#3a5a9a', hair: 'crop', hairColor: '#2b1a10', shoes: '#222', faceStyle: 'toon', expr: 'grin' }),
    bob: new Char({ ...BOB, sign: 'NOBODY\nIS REAL', bindle: false }),
    gary: new Char({ skin: '#f1c27d', shirt: '#8fb8e8', decal: 'stripes', pants: '#8fb8e8', hair: 'messy', hairColor: '#b5522a', shoes: '#c0392b', faceStyle: 'toon', expr: 'sad' }),          // the neighbor who calls in sick (pajamas)
    gary2: new Char({ skin: '#f1c27d', shirt: '#e8e8e8', decal: 'polo', pants: '#2d3a6a', hair: 'messy', hairColor: '#b5522a', shoes: '#222', faceStyle: 'toon', expr: 'creep' }),        // ...and his replacement
  };
  const SEAN = C.sean;
  // baker's tall chef hat, mailman's leg cast + crutch + bag
  C.baker.neck.add(cyl(0.62, 0.55, 1.1, '#ffffff', 0, 1.75, 0, 18), sphere(0.78, '#ffffff', 0, 2.4, 0));
  C.mail.legR.add(box(1.2, 1.5, 1.2, '#f4f4f0', 0, -1.1, 0, 0.2));
  C.mail.handL.add(cyl(0.09, 0.09, 4.2, '#9a9aa0', 0, -0.4, 0, 6));
  C.mail.group.add(box(0.5, 1.6, 1.8, '#7a5a3a', -1.25, 2.6, 0, 0.1));
  const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#5c3a21', '#6b4026'];
  const shirts = ['#2bbd4b', '#ff8fa8', '#3bb4ff', '#f2b134', '#a35bff', '#ff6b3b', '#20c9b0', '#e8e8e8', '#e63946', '#5b6bff'];
  const hairs = ['messy', 'spiky', 'long', 'slick', 'buzz', 'bun', 'fade', 'afro', 'twists', 'wavy', 'coils'];
  const hairCols = ['#2b1a10', '#5a3418', '#e8c34a', '#151515', '#b5522a', '#7a4a25'];
  const npcs = []; for (let i = 0; i < 14; i++) npcs.push(new Char({ skin: skins[i % 7], shirt: shirts[i % 10], pants: ['#2d3a6a', '#333', '#5a3a22', '#1f4d2b', '#4a4a5a'][i % 5], hair: hairs[(i * 7) % 11], hairColor: hairCols[(i * 5) % 6], shoes: ['#ffffff', '#222', '#e63946'][i % 3], decal: ['star', 'hoodie', null, 'polo', 'stripes'][i % 5], backpack: i >= 10 ? ['#2bbd4b', '#3a7bbf', '#f2b134', '#a35bff'][i - 10] : undefined, faceStyle: 'toon', expr: 'smile' }));
  const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const workers = []; for (let i = 0; i < 24; i++) { const c = new Char({ ...GREY, skin: skins[(i * 3) % 7], hair: hairs[(i * 5) % 11], hairColor: hairCols[i % 6] }); const tg = plane(0.95, 0.42, signTex('MISSED: ' + DAYS[i % 6], '#f4f1e6', '#c0392b', 512, 220, 'Fredoka')); tg.position.set(0.5, 3.45, 0.56); c.group.add(tg); workers.push(c); }
  const allChars = [...Object.values(C), ...npcs, ...workers];
  allChars.forEach((c) => scene.add(c.group));
  // the reflection lives in its own little scene, drawn faintly over the window glass
  const scene2 = new THREE.Scene(); scene2.add(new THREE.HemisphereLight('#ffffff', '#555566', 2.2)); { const dl = new THREE.DirectionalLight('#ffffff', 1.2); dl.position.set(0, 10, 20); scene2.add(dl); }
  const ghost = new Char(SEAN_OUTFITS.jeans); scene2.add(ghost.group);
  const key = new THREE.PointLight('#ffb070', 0, 16, 1.4); scene.add(key);

  const puffs = []; for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: '#e8e2d8', transparent: true, opacity: 0.8, roughness: 1 })); prop(m); puffs.push(m); }
  let puffI = 0;
  const puff = (p, r, a, col = '#ece6dc') => { if (a <= 0) return; const m = puffs[puffI++ % puffs.length]; m.visible = true; m.position.copy(p); m.scale.setScalar(r); m.material.opacity = clamp(a); m.material.color.set(col); };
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
  // ================= SHOT HELPERS =================
  const shots = timing.shots;
  const tw = (x, y, z) => V(x, y, z);
  const fx = at(FEXT), fi = at(FIN);
  const townOn = (m = 'day') => { P.town.visible = true; mood2('gloom'); W.gloomKey = true; if (m === 'night') W.nightKey = true; if (m === 'morning' || m === 'dusk' || m === 'in') nightLamps(1); };
  const nightLamps = (k) => { W.lamp.intensity = 70 * k; W.fill.intensity = 25 * k; W.bulbM.emissiveIntensity = 0.3 + 2.2 * k; };
  // townsfolk strolling the sidewalks
  const stroll = (list, opts = {}) => list.forEach((c, i) => {
    const dir = i % 2 ? 1 : -1, z = i % 2 ? 48 : 51, sp = 5 + (i % 3);
    const x = ((i * 23 + dir * T * sp) % 160 + 160) % 160 - 95 + (opts.dx || 0);
    const s = put(c, tw(x, 0.12, z), dir > 0 ? Math.PI / 2 : -Math.PI / 2); walkS(s, 9, 1, i); s.expr = 'smile'; if (opts.fn) opts.fn(s, c, i);
  });
  const neighbors = npcs.slice(0, 10), kids = npcs.slice(10, 14);
  const beltsRun = (speed = 2.2) => beltItems.forEach(([b, k, o]) => { o.visible = true; const x = ((k * 4 + T * speed) % BL) - BL / 2; o.position.set(x, 2.5, BELTZ[b] + (b === 0 ? (k % 2 ? 0.6 : -0.6) : 0)); });
  const workersAt = (fn) => workers.forEach((c, i) => {
    const b = Math.floor(i / 8), side = (i % 8) < 4 ? -1 : 1, x = -27 + (i % 4) * 18;
    const s = put(c, fi(x, 0, BELTZ[b] + side * 2.7), side < 0 ? 0 : Math.PI);
    const ph = T * 3.2 + i * 1.3; s.armL = [-1.1 + Math.sin(ph) * 0.25, 0.1]; s.armR = [-1.1 - Math.sin(ph) * 0.25, -0.1]; s.headPitch = 0.35; s.hunch = 0.25; s.expr = 'hollow';
    if (fn) fn(s, c, i);
  });
  const factoryOn = () => { P.fin.visible = true; mood2('factory'); const f = 0.85 + 0.15 * Math.sin(T * 13) * Math.sin(T * 7.3); lamps.forEach(([pl, bm], i) => { pl.intensity = 90 * (i === 4 ? f : 1); }); };
  const wdadAt = (s0 = {}) => { const s = put(C.wdad, fi(8.2, 0, 23.1), 0); s.expr = 'hollow'; s.armR = [-1.5, 0.25]; s.armL = [-0.6, -0.1]; s.headPitch = 0.45; s.hunch = 0.2; Object.assign(s, s0); attach(P.brush, C.wdad.handR, 0, -0.5, 0, 0, 0, 0.3); return s; };
  // sweat drops beside a head
  const sweat = (c) => ov(() => { const [x, y] = toScreen(headPt(c, -0.6)); for (let i = 0; i < 3; i++) { const k = (T * 1.3 + i / 3) % 1; X.globalAlpha = 1 - k; X.fillStyle = '#7fd0ff'; X.strokeStyle = '#1d5a8a'; X.lineWidth = 4; const sx = x + (i - 1) * 140 + (i === 1 ? 160 : 0), sy = y - 120 + k * 160; X.beginPath(); X.moveTo(sx, sy - 30); X.quadraticCurveTo(sx + 20, sy, sx, sy + 12); X.quadraticCurveTo(sx - 20, sy, sx, sy - 30); X.fill(); X.stroke(); } X.globalAlpha = 1; });
  const heart = (x, y, p) => ov(() => { if (p <= 0 || p >= 1) return; X.globalAlpha = 1 - p; txt('♥', x, y - p * 200, 110, '#ff4fa0', '#fff', 0.08, 'center', 'sans-serif'); X.globalAlpha = 1; });
  const grain = (a) => ov(() => { X.save(); X.globalAlpha = a; const f = Math.floor(T * 24); for (let i = 0; i < 260; i++) { X.fillStyle = rnd(i + f * 7) > 0.5 ? '#fff' : '#000'; X.fillRect(rnd(i * 3 + f) * W_OUT, rnd(i * 5 + f * 2) * H_OUT, 3, 3); } X.restore(); });
  const flash = (a, col = '#ffffff') => tint(col, a);

  // ================= SHOTS =================
  const SH = {};
  // TikTok cover (t < 0, no words): Sean asleep in bed while the replacer stands in the open doorway
  SH.cover = () => {
    P.bed.visible = true; mood2('gloom'); W.gloomKey = false; const br = at(BEDR);
    W.bedLamp.intensity = 40; W.bdoor.rotation.y = 1.35; W.hallLight.intensity = 55; W.bedKey = true;
    const s = put(SEAN, br(-1, 2.75, -0.7), 0); SEAN.group.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); s.expr = 'closed'; s.headYaw = -0.75;
    const r = put(C.boy, br(2.9, 0, -3.5), -Math.PI / 2 - 0.25); r.expr = 'creep'; r.tilt = 0.38; r.headPitch = 0.3; r.headRoll = -0.22; r.armL = [-0.9, 0.05]; r.armR = [-1.25, -0.05];
    camSet(br(-7.4, 5.6, -4.6), br(2.0, 4.2, -3.9), 56);
    vignette(0.6);
  };

  // 1  aerial over the bright little town, settling onto main street
  // 1  the example: the neighbor stays home sick... the truck pulls up... his replacement walks in
  SH[1] = (u, d, S) => {
    townOn('gloom'); W.porch.intensity = 14; W.winSpill.intensity = 16; W.gloomKey = true; W.keyI = 9;
    place(P.truck, -33, 0, 60, 0);
    const tGrab = 0.95, tLift = 1.35, tPoof = 3.6;
    // the replacer walks up the path
    const k = seg(u, 0.1, tGrab), k1 = seg(k, 0, 0.55), k2 = seg(k, 0.55, 1);
    const cp = k < 0.55 ? [lerp(-30.5, -27.0, k1), lerp(54, 47.5, k1), Math.atan2(3.5, -6.5)] : [lerp(-27.0, -24.0, k2), lerp(47.5, 43.8, k2), lerp(Math.atan2(3, -3.7), Math.PI, k2)];
    const c2 = put(C.gary2, tw(cp[0], 0.12, cp[1]), cp[2]); c2.expr = 'creep'; if (k < 1) walkS(c2, 9);
    const lift = ease(seg(u, tGrab, tLift)), drop = ease(seg(u, tPoof + 0.25, tPoof + 0.7));
    c2.armR = [lerp(0, -2.45, lift) * (1 - drop), lerp(0.05, 0.75, lift) * (1 - drop)];
    c2.headYaw = Math.PI * ease(seg(u, 1.8, 2.7)) + (u > 2.7 ? Math.sin(T * 3) * 0.04 : 0);       // the head turns all the way around
    c2.headRoll = 0.12 * seg(u, 2.2, 2.7);
    if (u < tPoof) {
      const g = put(C.gary, tw(-24, 0.12, 41.4), 0.0); attach(P.thermoA, C.gary.neck, 0.3, 0.32, 0.7, 0.3, 0, 1.3);
      if (u < tGrab) { g.expr = u > 0.55 ? 'worried' : 'sad'; g.hunch = 0.2; g.armL = [-0.5, 0.1]; }
      else {
        C.gary2.apply(T); C.gary2.group.updateMatrixWorld(true); const hp = C.gary2.handR.getWorldPosition(V(0, 0, 0));
        const gy = lerp(0.12, hp.y - 4.35, lift); C.gary.group.position.set(lerp(-24, hp.x - 0.3, lift), gy, lerp(41.4, hp.z - 0.6, lift)); C.gary.baseY = gy;
        g.expr = 'shock'; g.headPitch = -0.35; g.armL = [-2.3, -0.35]; g.armR = [-2.3, 0.35];               // both hands on the arm
        g.legs = [Math.sin(T * 15) * 0.55, -Math.sin(T * 15) * 0.55]; g.headRoll = Math.sin(T * 11) * 0.08;  // kicking
      }
    }
    if (u < 2.7) camLerp([tw(-20.5, 6.4, 57), tw(-25.4, 4.6, 43), 50], [tw(-21.0, 6.4, 55), tw(-25.6, 5.4, 42.8), 48], ease(u / 2.7));
    else camLerp([tw(-21.0, 6.4, 55), tw(-25.6, 5.4, 42.8), 48], [tw(-21.2, 5.9, 48.8), tw(-23.9, 5.55, 43.6), 34], ease(seg(u, 2.7, d)));
    if (u > 1.4 && u < tPoof) shake = 0.03;
    if (u > tPoof && u < tPoof + 0.6) { const [x, y] = toScreen(tw(-25.3, 5.0, 42.6)); poof(x, y, (u - tPoof) / 0.6, 0.8); }
  };
  // 2  Sean on his way to school, everyone smiling
  SH[2] = (u, d) => {
    townOn('day'); stroll(neighbors, { dx: 20 });
    const s = put(SEAN, tw(-18 + u * 2.4, 0.12, 49.8), Math.PI / 2); walkS(s, 9); s.expr = 'smile'; s.headYaw = -0.5;
    const sx = -18 + u * 2.4, tl = w(shots[1], 'whole') || 1.2;
    if (u < tl) camSet(tw(sx + 7, 4.4, 56.5), tw(sx, 3.8, 49.8), 40);
    else camLerp([tw(sx + 7, 4.4, 56.5), tw(sx, 3.8, 49.8), 40], [tw(sx + 5, 9, 64), tw(sx, 5, 46), 50], ease((u - tl) / (d - tl)));
  };
  // 3  house... name... family
  SH[3] = (u, d, S) => {
    townOn('day'); const tn = w(S, 'name'), tf = w(S, 'family');
    if (u < tn - 0.1) camLerp([hs(4, 9, 30), hs(0, 6, 0), 46], [hs(3, 8, 26), hs(0, 6, 2), 44], u / tn);
    else if (u < tf - 0.1) { camLerp([tw(HX - 5.5, 4.4, 47.5), tw(HX - 8.4, 3.8, 44.6), 34], [tw(HX - 5.8, 4.2, 47), tw(HX - 8.4, 3.8, 44.6), 30], (u - tn) / 1); }
    else {
      const fam = [[C.dad, -1.2], [C.mom, 1.2], [SEAN, 0]]; fam.forEach(([c, x], i) => { const s = put(c, tw(HX - 5.5 + x, 0.4, 41.2 + (c === SEAN ? 1 : 0)), 0); s.expr = 'happy'; s.armR = [-2.6 + Math.sin(T * 8 + i) * 0.3, 0.3]; });
      camLerp([tw(HX - 5.5, 4.8, 64), tw(HX - 5.5, 3.4, 41), 40], [tw(HX - 5.5, 4.6, 61), tw(HX - 5.5, 3.4, 41), 38], (u - tf) / (d - tf));
    }
  };
  // 4  nobody notices: the whole street smiles and waves in perfect sync
  SH[4] = (u, d, S) => {
    townOn('day'); const tn = w(S, 'notices');
    neighbors.slice(0, 7).forEach((c, i) => { const s = put(c, tw(-24 + i * 4.2, 0.12, 49 + (i % 2) * 1.5), 0); s.expr = 'smile'; s.armR = [-2.7 + Math.sin(T * 6) * 0.25, 0.25]; s.headYaw = u > tn ? 0 : Math.sin(i * 2) * 0.6 * (1 - seg(u, tn - 0.3, tn)); });
    camLerp([tw(-11.4, 4.6, 72), tw(-11.4, 3.8, 49), 44], [tw(-11.4, 4.4, 64), tw(-11.4, 3.9, 49), 38], ease(u / d));
    vignette(0.4 * seg(u, tn, d));
  };
  // 5  "days without a sick day" board
  SH[5] = (u, d) => {
    townOn('day'); stroll(neighbors.slice(0, 6), { dx: 30 });
    camLerp([tw(-30, 6.4, 60), tw(-30, 6.4, 47), 44], [tw(-30, 6.4, 56), tw(-30, 6.4, 47), 40], ease(u / d));
  };
  // 6  the baker works with a fever
  SH[6] = (u, d, S) => {
    townOn('day'); const s = put(C.baker, tw(-60 + 4.0, 0.12, 44), 0.15); s.expr = 'smile'; s.armL = [-1.45, -0.1]; s.armR = [-1.45, 0.1]; s.tilt = Math.sin(T * 2.2) * 0.07; s.headRoll = Math.sin(T * 1.7) * 0.08;
    attach(P.tray, C.baker.handL, 0.9, -0.55, 0.1, 0, 0, 0); attach(P.thermoA, C.baker.neck, 0.3, 0.32, 0.7, 0.3, 0, 1.3);
    camLerp([tw(-55.4, 5.6, 54), tw(-56.2, 4.4, 44), 40], [tw(-55.8, 5.4, 50.5), tw(-56.2, 4.6, 44), 36], ease(u / d));
    sweat(C.baker); const tf = w(S, 'fever'); pill('104°', W_OUT * 0.74, H_OUT * 0.33, u - tf, '#e02b2b', '#fff', 80);
  };
  // 7  the mailman delivers with a broken leg
  SH[7] = (u, d) => {
    townOn('day'); const x = -44 + u * 2.0; const hop = Math.abs(Math.sin(u * 5.5));
    const s = put(C.mail, tw(x, 0.12 + hop * 0.6, 48.4), Math.PI / 2); s.expr = 'grin'; s.legs = [0.1, -0.6]; s.armL = [-0.25, 0.25]; s.armR = [-1.3, 0.1]; s.tilt = -0.08;
    attach(P.letter, C.mail.handR, 0, -0.3, 0.3, 0, 0, 0);
    camSet(tw(x + 4.5, 4.2, 58), tw(x + 0.5, 3.6, 48.4), 44);
  };
  // 8  birthday kids going to school
  SH[8] = (u, d) => {
    townOn('day');
    [...kids, npcs[9]].forEach((c, i) => { const s = put(c, tw(34 + u * 2.6 + i * 2.8, 0.12, 48.6 + (i % 2) * 2), Math.PI / 2); walkS(s, 9, 1, i); s.expr = 'smile'; attach(P['hat' + i], c.neck, 0, 1.85, 0, 0, 0, 0.15); });
    attach(P.balloon, kids[1].handL, 0, -2.6, 0, 0, 0, 0);
    const kx = 34 + u * 2.6 + 6; camSet(tw(kx + 9, 4.2, 56), tw(kx, 4.2, 49.5), 46);
  };
  // 9  Dad stayed home to take care of me (dusk, lamp on)
  // Sean sick in bed; Dad opens the door, peeks in, then comes over and feels his forehead
  SH[9] = (u, d) => {
    P.bed.visible = true; mood2('gloom'); W.gloomKey = false; const br = at(BEDR);
    W.bedLamp.intensity = 45; const ko = ease(seg(u, 0.15, 0.75)); W.bdoor.rotation.y = 1.35 * ko; W.hallLight.intensity = 40 * ko;
    const s = put(SEAN, br(-1, 2.75, -0.7), 0); SEAN.group.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); s.expr = u > 2.6 ? 'closed' : 'sad'; s.headYaw = -0.75;
    attach(P.thermoB, SEAN.neck, 0.3, 0.32, 0.7, 0.3, 0, 1.3);
    const kw = ease(seg(u, 1.25, 2.3));
    const sd = put(C.dad, br(lerp(9.4, 1.6, kw), 0, lerp(-2.0, -3.9, kw)), -Math.PI / 2); sd.expr = u < 2.3 ? 'smile' : 'worried';
    if (u < 1.25) { sd.tilt = 0.25 * ease(seg(u, 0.6, 1.0)); sd.headYaw = -0.2; sd.armR = [-0.6, 0.1]; }
    else if (kw < 1) walkS(sd, 8, 1);
    else { const kr = ease(seg(u, 2.3, 2.7)); sd.tilt = 0.32 * kr; sd.armL = [lerp(0, -1.15, kr), 0.15 * kr]; sd.headPitch = 0.35 * kr; }
    W.bedKey = true;
    if (u < 2.2) camLerp([br(-6.8, 7.4, -6.6), br(5.5, 0.6, -0.8), 64], [br(-6.6, 7.2, -6.4), br(5.0, 0.8, -1.2), 60], ease(u / 2.2));
    else camLerp([br(-5.8, 6.4, -0.4), br(0.2, 3.4, -4.8), 50], [br(-5.4, 6.2, -1.0), br(0.0, 3.3, -4.8), 46], seg(u, 2.2, d));
  };
  // 10  next morning: a man making pancakes, back to us
  SH[10] = (u, d) => {
    townOn('morning'); nightLamps(1);
    const s = put(C.fake, hs(-4.4, 0, -3.4), Math.PI); s.expr = 'smile'; s.armR = [-1.3, 0.1]; attach(P.pan, C.fake.handR, 0, -0.4, 0.4, Math.PI / 2, 0, 0);
    const fl = (u * 0.9) % 1; place(P.pancake, HX - 4.4, 3.9 + Math.sin(fl * Math.PI) * 2.2, HZ - 4.6, 0); P.pancake.rotation.x = fl * Math.PI * 2;
    place(P.stack, HX - 1.2, 3.35, HZ - 5.6, 0);
    camLerp([hs(5, 5.4, 4.5), hs(-4, 4.6, -4), 46], [hs(3.5, 5.0, 3), hs(-4.2, 4.6, -4), 40], ease(u / d));
  };
  // 11  he turns around: Dad's face, Dad's voice... but wrong
  SH[11] = (u, d, S) => {
    townOn('morning'); nightLamps(1);
    const k = ease(seg(u, 0.2, 1.4)); const s = put(C.fake, hs(-4.4, 0, -3.4), lerp(Math.PI, 0.35, k)); s.expr = 'smile'; s.armR = [-1.0, 0.1]; attach(P.spatula, C.fake.handR, 0, -0.5, 0.2, 0, 0, 0);
    place(P.stack, HX - 1.2, 3.35, HZ - 5.6, 0);
    const tv = w(S, 'voice');
    camLerp([hs(-1, 5.6, 3.6), hs(-4.4, 5.2, -3.4), 42], [hs(-2.6, 5.5, 0.4), hs(-4.3, 5.4, -3.4), 34], ease(u / d));
    if (u > tv) { cam.fov = lerp(cam.fov, 26, ease(seg(u, tv, tv + 0.4))); cam.updateProjectionMatrix(); }
  };
  // 12  "Morning, champ!"
  SH[12] = (u, d) => {
    townOn('morning'); nightLamps(1);
    const s = put(C.fake, hs(-3.8, 0, -2.6), 0.5); s.expr = 'creep'; s.headRoll = 0.18 + Math.sin(T * 1.3) * 0.03; s.armR = [-2.4, 0.3]; attach(P.spatula, C.fake.handR, 0, -0.5, 0.2, 0, 0, 0);
    camLerp([hs(-1.2, 5.6, 3.8), hs(-3.8, 5.0, -2.6), 36], [hs(-1.6, 5.5, 2.8), hs(-3.8, 5.1, -2.6), 34], ease(u / d));
  };
  // 13  Mom kisses him goodbye like nothing's wrong; Sean watches from the table
  SH[13] = (u, d, S) => {
    townOn('morning'); nightLamps(1);
    const f = put(C.fake, hs(-0.6, 0, -1.8), -0.5); f.expr = 'creep'; attach(P.spatula, C.fake.handR, 0, -0.5, 0.2, 0, 0, 0);
    const tk = w(S, 'kissed'); const kk = seg(u, tk - 0.3, tk + 0.1) - seg(u, tk + 0.6, tk + 0.9);
    const m = put(C.mom, hs(-2.6, 0, -1.9), 1.4); m.expr = kk > 0.5 ? 'closed' : 'happy'; m.tilt = -0.25 * kk; m.headPitch = 0.1 * kk; m.armL = [-0.4, -0.1]; attach(P.purse, C.mom.handL, 0, -0.5, 0, 0, 0, 0);
    if (u > tk + 0.9) { const k = seg(u, tk + 0.9, d); m.armR = [-2.5, 0.3]; C.mom.group.position.set(HX + lerp(-2.6, -5.5, k), 0, HZ + lerp(-1.9, 5.5, k)); C.mom.group.rotation.y = lerp(1.4, -0.4, Math.min(1, k * 3)); walkS(m, 8); }
    const s = sitAt(SEAN, hs(9.0, 0, 1.5), -Math.PI / 2); s.expr = 'worried'; s.headYaw = 0.25;
    camLerp([hs(4.2, 6.4, 6.6), hs(-1.6, 4.6, -1.8), 58], [hs(3.8, 6.3, 6.4), hs(-1.6, 4.6, -1.8), 56], u / d);
    const [hx, hy] = toScreen(headPt(C.fake)); heart(hx, hy - 80, seg(u, tk, tk + 0.9));
  };
  // 14  syrup... on his eggs
  SH[14] = (u, d, S) => {
    townOn('morning'); nightLamps(1);
    place(P.eggs, HX + 2.8, 3.27, HZ + 1.5, 0); const ts = w(S, 'syrup'); const pk = seg(u, ts - 0.2, ts + 0.3);
    const bottle = hs(3.1, 5.6, 1.3); place(P.syrup, bottle.x, bottle.y, bottle.z, 0); P.syrup.rotation.set(0, 0, lerp(0.2, 2.3, ease(pk)));
    const pour = seg(u, ts + 0.2, ts + 0.5);
    if (pour > 0) { P.stream.visible = true; const top = 5.0, bot = 3.35; P.stream.position.set(HX + 2.6, (top + bot) / 2, HZ + 1.4); P.stream.scale.set(1, top - bot, 1); }
    syrupPool.scale.setScalar(lerp(0.05, 1.3, seg(u, ts + 0.3, d)));
    const s = put(C.fake, hs(1.0, 0, 0.6), 1.3); s.expr = 'creep'; s.armR = [-1.9, -0.2];
    camLerp([hs(4.4, 5.4, 3.6), hs(2.8, 3.4, 1.5), 40], [hs(3.9, 4.9, 2.9), hs(2.8, 3.4, 1.5), 34], ease(u / d));
  };
  // 15  My dad HATES syrup
  SH[15] = (u, d, S) => {
    townOn('morning'); nightLamps(1);
    const s = sitAt(SEAN, hs(5, 0, 4.2), Math.PI); const th = w(S, 'hates'); s.expr = u > th ? 'shock' : 'worried';
    const k = ease(seg(u, th - 0.05, th + 0.18));
    camLerp([hs(5, 5.8, -2.4), hs(5, 4.8, 4.2), 42], [hs(5, 5.4, -0.2), hs(5, 4.9, 4.2), 34], k);
    if (u > th && u < th + 0.12) shake = 0.15;
    vignette(0.55 * k); tint('#3a0000', 0.18 * k);
  };
  // 16  skipped school
  SH[16] = (u, d) => {
    townOn('day');
    kids.forEach((c, i) => { const s = put(c, tw(50 + i * 1.5 + u * 1.5, 0.12, 47.5 + i * 0.7), 0.9); walkS(s, 9, 1, i); });
    const k = seg(u, 0.6, d); const s = put(SEAN, tw(lerp(48, 36, k), 0.12, 48.6), k > 0 ? -Math.PI / 2 : Math.PI / 2); s.expr = k > 0 ? 'determined' : 'worried'; if (k > 0) walkS(s, 10); s.headYaw = k > 0 ? 0.9 * Math.sin(u * 3) : 0; s.hunch = 0.25 * (k > 0);
    camLerp([tw(42, 4.5, 62), tw(48, 4.5, 46), 44], [tw(38, 4.5, 61), tw(42, 4.2, 47), 44], ease(u / d));
  };
  // 17  following the delivery truck -- Bob across the street holding his sign (hidden clue)
  SH[17] = (u, d) => {
    townOn('day');
    const tx = -66 + u * 18; place(P.truck, tx, 0, 60, 0); roll(P.truck, u * 18);
    const sx = -56 + u * 7.5; const s = put(SEAN, tw(sx, 0.12, 50.6), Math.PI / 2); walkS(s, 15, 1.2); s.expr = 'determined'; s.tilt = 0.12;
    const b = put(C.bob, tw(-41.5, 0.12, 70.4), Math.PI + 0.08); b.expr = 'crazy'; b.headYaw = clamp(wrapA(lookAt(C.bob, V(sx, 0, 50))), -0.9, 0.9);
    camLerp([tw(-47, 4.6, 44.5), tw(-42, 4.4, 62), 44], [tw(-45, 4.6, 45.5), tw(-40.5, 4.5, 64), 40], ease(u / d));
  };
  // 18  the factory at the edge of town (dusk), the truck rolls in, Sean peeks from the crates
  SH[18] = (u, d) => {
    P.fext.visible = true; mood2('gloom');
    const k = seg(u, 0, d); place(P.truck, FEXT.x, 0, FEXT.z + lerp(52, 14, k), -Math.PI / 2); roll(P.truck, u * 6);
    const s = put(SEAN, fx(13, 0, 47.5), Math.PI + 0.35); s.expr = 'worried'; s.hunch = 0.35;
    W.stacks.forEach(([x, h, z], i) => { for (let j = 0; j < 5; j++) { const q = (T * 0.25 + j / 5 + i * 0.3) % 1; puff(fx(x + q * 8, h + q * 14, z), 2.4 + q * 5, (1 - q) * 0.55, '#5a4a4a'); } });
    camLerp([fx(33, 4.2, 62), fx(4, 9, 0), 50], [fx(31, 3.8, 58), fx(2, 9, 0), 48], ease(u / d));
  };
  // 19  inside: hundreds of workers building people
  SH[19] = (u, d) => {
    factoryOn(); beltsRun(); workersAt();
    camLerp([fi(0, 24, 42), fi(0, 2, -10), 52], [fi(0, 16, 34), fi(0, 3, -10), 50], ease(u / d));
    grain(0.06);
  };
  // 20  ARMS. FACES. SMILES.
  SH[20] = (u, d, S) => {
    factoryOn(); beltsRun(1.6); workersAt();
    const tf = w(S, 'faces'), ts = w(S, 'smiles');
    if (u < tf - 0.05) camLerp([fi(-6, 5.2, BELTZ[0] + 5.5), fi(-2, 2.6, BELTZ[0]), 36], [fi(-5, 5.0, BELTZ[0] + 5.2), fi(-1, 2.6, BELTZ[0]), 34], u / tf);
    else if (u < ts - 0.05) camLerp([fi(-6, 4.2, BELTZ[1] + 5.2), fi(-2, 3.1, BELTZ[1]), 34], [fi(-5, 4.0, BELTZ[1] + 4.8), fi(-1, 3.1, BELTZ[1]), 32], (u - tf) / (ts - tf));
    else camLerp([fi(-6, 4.0, BELTZ[2] + 5.2), fi(-2, 3.1, BELTZ[2]), 34], [fi(-5, 3.8, BELTZ[2] + 4.6), fi(-1, 3.1, BELTZ[2]), 30], (u - ts) / (d - ts));
    grain(0.06);
  };
  // 21  every worker was someone who missed a day (name tags)
  SH[21] = (u, d) => {
    factoryOn(); beltsRun(); workersAt((s, c, i) => { if (Math.floor(i / 8) === 2 && i % 8 >= 4) { c.group.rotation.y = 0; s.headPitch = 0; s.armL = [0, 0]; s.armR = [0, 0]; s.hunch = 0; } });
    const x = lerp(-12, 12, u / d); camSet(fi(x, 4.6, 21.5), fi(x, 3.9, 12.7), 46);
    grain(0.06);
  };
  // 22  Dad... painting a face
  SH[22] = (u, d, S) => {
    factoryOn(); beltsRun(); workersAt();
    const s = wdadAt(); const tp = w(S, 'painting'); const pk = seg(u, tp - 0.2, d);
    s.armR = [-1.45 + Math.sin(T * 7) * 0.08, 0.35]; W.paintFace.material.map = paintStages[Math.floor(pk * 6)];
    if (u < tp - 0.1) camLerp([fi(15, 6, 36), fi(8, 4.4, 23.5), 40], [fi(13, 5.6, 32), fi(8, 4.6, 23.5), 36], ease(u / tp));
    else camLerp([fi(11.4, 5.4, 30.4), fi(7.9, 4.0, 24.4), 36], [fi(11.0, 5.3, 29.6), fi(7.9, 4.1, 24.4), 33], (u - tp) / (d - tp));
    const k = put(SEAN, fi(14, 0, 31), -2.4); k.expr = 'shock';
  };
  // 23  "Go home. Now." (whisper)
  SH[23] = (u, d) => {
    factoryOn(); beltsRun(1.0); workersAt();
    const s = wdadAt({ expr: 'worried', headPitch: -0.05, hunch: 0.1 }); s.headYaw = 0.55; s.armR = [-0.5, 0.2];
    camLerp([fi(11.4, 5.4, 30.2), fi(8.2, 5.0, 23.1), 34], [fi(11.0, 5.4, 29.2), fi(8.2, 5.1, 23.1), 30], ease(u / d));
  };
  // 24  Then I understood.
  SH[24] = (u, d) => {
    factoryOn(); beltsRun(1.0); workersAt();
    const s = put(SEAN, fi(14, 0, 31), -2.4); s.expr = 'worried';
    camLerp([fi(9.6, 5.4, 26.4), fi(14, 4.8, 31), 40], [fi(10.6, 5.3, 27.3), fi(14, 4.9, 31), 34], ease(u / d));
  };
  // 25  it doesn't replace you to punish you (high wide)
  SH[25] = (u, d) => {
    factoryOn(); beltsRun(); workersAt();
    camLerp([fi(-30, 22, 30), fi(0, 0, -6), 50], [fi(-22, 21, 32), fi(0, 0, -6), 50], u / d);
    grain(0.06);
  };
  // 26  ...because the factory needs workers. (the empty kid-sized station; the tag reads SEAN)
  SH[26] = (u, d, S) => {
    factoryOn(); beltsRun(1.0); workersAt();
    const tw2 = w(S, 'workers'); W.tagSean.visible = u > tw2; W.tagBlank.visible = u <= tw2;
    camLerp([fi(-8.5, 6.2, 34), fi(-12.6, 5.2, 24), 40], [fi(-11.4, 6.1, 27.6), fi(-12.5, 5.9, 24.2), 30], ease(u / d));
    if (u > tw2) vignette(0.6 * seg(u, tw2, tw2 + 0.5));
  };
  // 27  I ran all the way home (night)
  SH[27] = (u, d) => {
    townOn('night'); nightLamps(1); W.lampM.emissiveIntensity = 2.2;
    const x = 40 - u * 9; const s = put(SEAN, tw(x, 0.12, 50), -Math.PI / 2); walkS(s, 16, 1.3); s.expr = 'cry'; s.tilt = 0.18;
    camLerp([tw(x - 9, 4.6, 54), tw(x, 4, 50), 50], [tw(x - 8, 4.4, 53), tw(x, 4, 50), 50], 0);
    hStreaks(0.25, 1);
  };
  // shared: the family dinner seen through the lit window
  const dinner = (u, turn = 0, momIn = 1) => {
    townOn('night'); nightLamps(1); W.lampM.emissiveIntensity = 2.2; W.nearChair.visible = false;
    const b = sitAt(C.boy, hs(5, 0, -1.2), 0); b.expr = turn > 0.5 ? 'creep' : 'smile'; b.headYaw = 0; b.headPitch = lerp(0.12, -0.08, turn); b.armL = [-1.1, 0]; b.armR = [-1.1 + Math.sin(T * 3) * 0.15 * (1 - turn), 0];
    const f = sitAt(C.fake, hs(1.0, 0, 1.5), Math.PI / 2); f.expr = 'creep'; f.headYaw = -0.5;
    const m = put(C.mom, hs(lerp(-1.5, 0.4, momIn), 0, lerp(-3.4, -3.0, momIn)), 0.5 * momIn + 0.2); m.expr = 'happy'; m.armL = [-1.6 * momIn, -0.3]; m.armR = [-1.2 * momIn, 0.2];
    return b;
  };
  // 28  through the window: a boy at the table wearing my clothes
  SH[28] = (u, d, S) => {
    dinner(u, 0, 0); const tc = w(S, 'clothes');
    const s = put(SEAN, tw(HX + 3, 0.12, HZ + 12.8), Math.PI + 0.25); s.expr = 'worried';
    if (u < tc - 0.2) camLerp([tw(HX + 9, 6.0, 58), tw(HX + 5, 4.8, HZ + 5), 44], [tw(HX + 7.5, 5.6, 48), tw(HX + 5, 4.6, HZ + 2), 40], ease(u / tc));
    else camLerp([tw(HX + 6.2, 5.0, HZ + 10.2), tw(HX + 5, 4.2, HZ - 1.2), 30], [tw(HX + 6.0, 4.9, HZ + 9.6), tw(HX + 5, 4.2, HZ - 1.2), 26], (u - tc) / (d - tc));
  };
  // 29  "There you are, sweetie." -- the boy turns to the window; Sean's reflection in the glass. Silence. Black.
  SH[29] = (u, d, S) => {
    const vEnd = S.vo_start - S.start + S.vo_dur, tBlack = vEnd + 1.15, tEnd = tBlack + 0.35;
    if (u >= tEnd) { endCard(u - tEnd, d - tEnd); return; }
    const turn = seg(u, vEnd - 0.4, vEnd + 0.4);
    dinner(u, turn, ease(seg(u, 0, 0.8)));
    const sp = tw(HX + 3.4, 0.12, HZ + 9.3); const s = put(SEAN, sp, Math.PI - 0.15); s.expr = 'shock';
    camLerp([tw(HX + 10.5, 5.4, HZ + 16), tw(HX + 4.8, 4.7, HZ + 3), 36], [tw(HX + 9.8, 5.3, HZ + 14.6), tw(HX + 4.8, 4.7, HZ + 3), 32], ease(seg(u, 0, vEnd + 1)));
    // reflection: mirror of Sean across the glass plane
    const gz = HZ + 7.05; ghost.reset(); ghost.group.visible = true; cam.updateMatrixWorld(); const hp = V(0.66, 0.3, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(10.5).add(cam.position); ghost.group.position.set(hp.x, hp.y - 4.7, hp.z); ghost.group.rotation.set(0, Math.atan2(cam.position.x - hp.x, cam.position.z - hp.z), 0, 'YXZ'); ghost.s.expr = 'shock';
    W.reflect = 0.4;
    if (u > tBlack) tint('#000000', 1);
  };

  const endCard = (u, D) => {
    townOn('night'); camSet(tw(0, 40, 90), tw(0, 0, 0), 50);
    ov(() => {
      X.fillStyle = '#050505'; X.fillRect(0, 0, W_OUT, H_OUT);
      const pop = (t0) => easeBack(clamp((u - t0) * 3));
      const word = (s, y, t0, col, size, rot) => { const k = pop(t0); if (k <= 0) return; X.save(); X.translate(W_OUT / 2, y); X.scale(k, k); X.rotate(rot); txt(s, 0, 0, size, col, '#000', 0.2); X.restore(); };
      word('WOULD', H_OUT * 0.25, 0.15, '#ffffff', 170, -0.04);
      word('YOU', H_OUT * 0.35, 0.4, '#e02b2b', 240, 0.03);
      word('MISS', H_OUT * 0.455, 0.65, '#ffffff', 200, -0.03);
      word('WORK?', H_OUT * 0.555, 0.9, '#ffffff', 200, 0.02);
      { const ka = pop(1.3); if (ka > 0) { const y = H_OUT * 0.73 + Math.abs(Math.sin(u * 5)) * 40; X.save(); X.translate(W_OUT / 2, y); X.scale(ka, ka); X.fillStyle = '#e02b2b'; X.strokeStyle = '#fff'; X.lineWidth = 8; X.beginPath(); X.moveTo(-45, -90); X.lineTo(45, -90); X.lineTo(45, 0); X.lineTo(100, 0); X.lineTo(0, 100); X.lineTo(-100, 0); X.lineTo(-45, 0); X.closePath(); X.fill(); X.stroke(); X.restore(); } }
      X.fillStyle = '#000'; X.globalAlpha = 1 - clamp(u / 0.2); X.fillRect(0, 0, W_OUT, H_OUT); X.globalAlpha = 1;
    });
  };

  // ---------------- captions ----------------
  const SPEAKER = { FAKEDAD: ['DAD?', '#8a2a2a', () => C.fake], REALDAD: ['DAD', '#4f7a5a', () => C.wdad], MOM: ['MOM', '#c0396a', () => C.mom] };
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
    if (sp2) { X.save(); X.font = '56px "Luckiest Guy"'; const tw3 = X.measureText(sp2[0]).width; X.fillStyle = sp2[1]; roundRect(X, W_OUT / 2 - tw3 / 2 - 30, y - 170, tw3 + 60, 76, 38); X.fill(); X.lineWidth = 6; X.strokeStyle = '#fff'; X.stroke(); X.fillStyle = '#fff'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(sp2[0], W_OUT / 2, y - 128); X.restore(); }
  };

  // ---------------- frame ----------------
  async function renderFrame(t) {
    T = t; shake = 0; OV = []; puffI = 0; W.reflect = 0; W.nightKey = false; W.bedKey = false; W.gloomKey = false; W.keyI = 0;
    let si = shots.findIndex((S) => t >= S.start && t < S.start + S.dur); if (si < 0) si = shots.length - 1;
    const S = shots[si]; const u = t - S.start;
    used.clear(); allChars.forEach((c) => { c.group.visible = false; c.reset(); c.group.rotation.set(0, 0, 0, 'YXZ'); c.group.scale.setScalar(1); });
    dynamic.forEach((o) => (o.visible = false)); holdables.forEach((o) => (o.visible = false)); W.bedLamp.intensity = 0; W.hallLight.intensity = 0; W.bdoor.rotation.y = 0; W.covBlanket.visible = false;
    nightLamps(0); W.lampM.emissiveIntensity = 0.4; W.winM.emissiveIntensity = 0.15; W.porch.intensity = 0; W.winSpill.intensity = 0; W.street.forEach((l) => (l.intensity = 0)); W.nearChair.visible = true; W.tagSean.visible = false; W.tagBlank.visible = true; W.paintFace.material.map = paintStages[0]; syrupPool.scale.setScalar(0.01);
    mood('day'); scene.fog.near = 90; scene.fog.far = 380;
    if (t < 0) { SH.cover(); used.forEach((c) => c.apply(1.3)); renderer.render(scene, cam); X.drawImage(glc, 0, 0, W_OUT, H_OUT); OV.forEach((f) => f()); return; }
    key.intensity = 0; SH[S.id](u, S.dur, S);
    if (W.gloomKey) { key.color.set('#ffd0a0'); key.intensity = W.keyI || 30; key.distance = W.keyI ? 16 : 40; key.position.copy(cam.position).add(V(2, 1.5, 0)); } else key.distance = 16;
    if (W.bedKey) { key.color.set('#ffd8b0'); key.intensity = 30; key.position.copy(cam.position).add(V(0, 1.2, 0)); }
    if (P.fin.visible || W.nightKey) { key.color.set(P.fin.visible ? '#ffb070' : '#b8c8ff'); key.intensity = P.fin.visible ? 40 : 22; key.position.copy(cam.position).add(V(0, 1.2, 0)); }
    const sp2 = SPEAKER[S.who];
    if (sp2 && sp2[2] && t >= S.vo_start && t < S.vo_start + S.vo_dur) { const c = sp2[2](); const e = S.env[Math.floor((t - S.vo_start) * 60)] || 0; c.s.talk = e > 0.22 ? 'open' : false; }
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
    if (W.reflect > 0) { // faint reflection, clipped to the window pane
      ghost.apply(t); renderer.setClearColor(0x000000, 0); renderer.render(scene2, cam);
      const gz = HZ + 7.05; const cs = [[HX + 2.1, 2.9], [HX + 7.9, 2.9], [HX + 7.9, 6.9], [HX + 2.1, 6.9]].map(([x, y]) => toScreen(V(x, y, gz)));
      X.save(); X.beginPath(); cs.forEach(([x, y], i) => (i ? X.lineTo(x, y) : X.moveTo(x, y))); X.closePath(); X.clip(); X.globalAlpha = W.reflect; X.drawImage(glc, 0, 0, W_OUT, H_OUT); X.restore();
    }
    const vg = X.createRadialGradient(W_OUT / 2, H_OUT / 2, H_OUT * 0.35, W_OUT / 2, H_OUT / 2, H_OUT * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.22)'); X.fillStyle = vg; X.fillRect(0, 0, W_OUT, H_OUT);
    OV.forEach((f) => f());
    if (!(S.id === 29 && u >= S.vo_start - S.start + S.vo_dur + 1.15)) drawCaption(si, t);
  }
  return { renderFrame, out };
}
const W = {};
