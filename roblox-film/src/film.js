// "Pay With Your Hours" — deterministic renderer: window.renderFrame(t) draws frame at time t.
import * as THREE from 'three';
import { Char, box, cyl, sphere, mat, canvasTex, plane, makeClock, setClockHands, makeCar, makeReceiptMesh, roundRect, clamp, lerp, ease, easeOut, easeBack, seg, rnd, signTex } from './kit.js';
import { buildWorld, TM_IN, HOME, SHOP } from './world.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const CC0 = ['building_a', 'building_b', 'building_c', 'building_d', 'building_e', 'building_f', 'building_g', 'building_h', 'skyscraper_a', 'skyscraper_b', 'skyscraper_c', 'sedan', 'sedan_sports', 'suv', 'taxi', 'van', 'hatchback_sports', 'delivery_van', 'police_car', 'bush_large', 'fence'];
async function loadCC0() {
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const A = {}; await Promise.all(CC0.map(async (n) => { A[n] = (await L.loadAsync(`assets/cc0/${n}.glb`)).scene; }));
  return A;
}

const W_OUT = 1080, H_OUT = 1920;
const params = new URLSearchParams(location.search);
const RS = parseFloat(params.get('rs') || '0.75');      // 3D render scale

export async function init(timing) {
  const glc = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(Math.round(W_OUT * RS), Math.round(H_OUT * RS), false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;

  const out = document.createElement('canvas'); out.width = W_OUT; out.height = H_OUT;
  document.body.appendChild(out);
  const X = out.getContext('2d');

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(50, W_OUT / H_OUT, 0.1, 1200);
  const hemi = new THREE.HemisphereLight('#d6ecff', '#8ccf7a', 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e0', 2.6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const W = buildWorld(scene, await loadCC0());

  // ---------- cast ----------
  const C = {
    leo: new Char({ skin: '#f1c27d', shirt: '#ff8a1f', decal: 'hoodie', pants: '#3a5fa8', hair: 'messy', hairColor: '#5a3418', shoes: '#f4f4f4', expr: 'smile' }),
    dad: new Char({ skin: '#e0ac69', shirt: '#2f6fdc', decal: 'polo', pants: '#40404a', hair: 'side', hairColor: '#3a2a1a', shoes: '#5a3a22', glasses: true, cap: '#d62f2f', old: 1, expr: 'smile' }),
    mom: new Char({ skin: '#c68642', shirt: '#ff5c9a', decal: 'heart', pants: '#2d2d5a', hair: 'long', hairColor: '#2b1a10', shoes: '#ffffff', expr: 'smile' }),
    gran: new Char({ skin: '#f3d1b5', shirt: '#8e5bd6', decal: 'cardigan', pants: '#5a4a6a', hair: 'bun', hairColor: '#d0d0d0', shoes: '#3a2a4a', glasses: true, old: 0.6, beardWhenOld: false, expr: 'smile' }),
    tyler: new Char({ skin: '#f5d0a9', shirt: '#ffffff', decal: 'dollar', sleeves: 'short', pants: '#1f1f1f', hair: 'buzz', hairColor: '#e8c34a', shoes: '#ff3b6b', chain: true, cap: '#111111', capBack: true, backpack: '#e63946', expr: 'smug' }),
    mayor: new Char({ skin: '#ffe0bd', shirt: '#5b2bb5', decal: 'suit', pants: '#2a1a4a', hair: 'slick', hairColor: '#151515', shoes: '#111', tophat: true, expr: 'grin' }),
  };
  const shirts = ['#2bbd4b', '#ff4fa0', '#3bb4ff', '#ffd23b', '#a35bff', '#ff6b3b', '#20c9b0', '#e8e8e8', '#ff3b3b', '#5b6bff'];
  const pants = ['#2d3a6a', '#333', '#5a3a22', '#1f4d2b', '#4a4a5a'];
  const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#f5d0a9'];
  const hairs = ['messy', 'spiky', 'long', 'slick', 'buzz', 'bun'];
  const hairCols = ['#2b1a10', '#5a3418', '#e8c34a', '#151515', '#b5522a', '#7a4a25'];
  const npcs = [];
  for (let i = 0; i < 40; i++) npcs.push(new Char({ skin: skins[i % 6], shirt: shirts[i % 10], pants: pants[i % 5], hair: hairs[(i * 7) % 6], hairColor: hairCols[(i * 5) % 6], shoes: '#222', decal: i % 3 === 0 ? 'star' : null, expr: ['smile', 'happy', 'smile', 'grin'][i % 4] }));
  const allChars = [...Object.values(C), ...npcs];
  allChars.forEach((c) => scene.add(c.group));

  // ---------- props ----------
  const P = {};
  const add = (k, o) => { P[k] = o; scene.add(o); return o; };
  P.clocks = Array.from({ length: 10 }, () => { const c = makeClock(0.55); scene.add(c); return c; });
  P.handReceipt = makeReceiptMesh();
  P.receipts = Array.from({ length: 45 }, () => { const r = makeReceiptMesh(); scene.add(r); return r; });
  P.puffs = Array.from({ length: 14 }, () => { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, roughness: 1 })); scene.add(s); return s; });
  add('car', makeCar('#e8202a'));
  P.soda = cyl(0.32, 0.32, 1.0, '#e52b2b', 0, 0, 0, 14); scene.add(P.soda);
  P.soda2 = cyl(0.32, 0.32, 1.0, '#e52b2b', 0, 0, 0, 14);
  P.sneakers = new THREE.Group(); P.sneakers.add(box(0.9, 0.6, 1.7, '#3bffb0', -0.55, 0, 0, 0.25, { emissive: '#0b5' , emissiveIntensity: 0.3 }), box(0.9, 0.6, 1.7, '#3bffb0', 0.55, 0, 0, 0.25, { emissive: '#0b5', emissiveIntensity: 0.3 }), box(2.1, 0.12, 1.8, '#ffffff', 0, -0.33, 0, 0.04));
  P.breadHeld = new THREE.Group(); P.breadHeld.add(box(1.3, 0.7, 0.8, '#d99a4e', 0, 0, 0, 0.3));
  P.breadScan = new THREE.Group(); P.breadScan.add(box(1.8, 0.9, 1.0, '#d99a4e', 0, 0, 0, 0.4), box(1.4, 0.25, 0.7, '#f0c27b', 0, 0.42, 0, 0.1));
  P.bags = new THREE.Group(); P.bags.add(box(1.0, 1.3, 0.6, '#7b2bd1', 0, -0.6, 0.2, 0.08), box(0.8, 1.1, 0.5, '#ffd34a', 0, -0.5, 0.75, 0.08));
  P.cart = new THREE.Group(); { const m = mat('#b8c0cc', { metalness: 0.7, roughness: 0.3 }); P.cart.add(box(2.4, 0.15, 3.2, m, 0, 1.4, 0, 0.03), box(0.12, 1.4, 3.2, m, -1.2, 2.1, 0, 0.03), box(0.12, 1.4, 3.2, m, 1.2, 2.1, 0, 0.03), box(2.4, 1.4, 0.12, m, 0, 2.1, 1.6, 0.03), box(2.4, 0.12, 0.12, m, 0, 2.9, -1.9, 0.03)); for (const [x, z] of [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]]) P.cart.add(cyl(0.3, 0.3, 0.2, '#222', x, 0.3, z)); P.cart.children.slice(-4).forEach((w) => (w.rotation.z = Math.PI / 2)); P.cart.add(box(0.9, 0.9, 0.9, '#ff7a3b', -0.5, 2.0, 0.4, 0.1), box(0.8, 1.2, 0.8, '#3bb4ff', 0.6, 2.1, -0.4, 0.1)); }
  scene.add(P.cart);
  P.sign = new THREE.Group(); { const t = signTex('BUYING 1 MINUTE', '#d8b27a', '#3a2412', 768, 384, 'Luckiest Guy'); const s = plane(3.4, 1.7, t); s.position.z = 0.08; P.sign.add(box(3.6, 1.9, 0.12, '#c49a5e', 0, 0, 0, 0.03), s); }
  P.tumble = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), new THREE.MeshStandardMaterial({ color: '#a07a45', wireframe: true })); scene.add(P.tumble);
  P.wrench = box(0.25, 1.1, 0.2, '#9aa3ad', 0, 0, 0, 0.05, { metalness: 0.8, roughness: 0.3 });
  P.bowl = new THREE.Group(); P.bowl.add(cyl(0.9, 0.55, 0.7, '#ffffff', 0, 0, 0), cyl(0.75, 0.75, 0.1, '#ff9ccf', 0, 0.32, 0)); scene.add(P.bowl);
  P.spoon = box(0.15, 1.3, 0.15, '#c98d55', 0, 0, 0, 0.05);
  const makeCone = () => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 14), mat('#e3a857')); c.rotation.x = Math.PI; c.position.y = -0.2; g.add(c, sphere(0.5, '#ff9ccf', 0.05, 0.55, 0), sphere(0.42, '#9bf0c8', -0.12, 1.1, 0.08), sphere(0.15, '#e8304a', -0.1, 1.5, 0.1), sphere(0.12, '#ff9ccf', 0.35, 0.3, 0.3)); return g; };
  P.cone = makeCone(); P.cone2 = makeCone();
  P.splats = new THREE.Group(); for (let i = 0; i < 9; i++) P.splats.add(sphere(0.2 + rnd(i) * 0.15, i % 2 ? '#ff9ccf' : '#9bf0c8', (rnd(i + 1) - 0.5) * 1.8, 1 + rnd(i + 2) * 3.6, 0.55));
  P.mess = new THREE.Group(); for (let i = 0; i < 8; i++) P.mess.add(sphere(0.25 + rnd(i + 30) * 0.2, i % 2 ? '#ff9ccf' : '#9bf0c8', (rnd(i + 3) - 0.5) * 8, 0, (rnd(i + 4) - 0.5) * 2)); scene.add(P.mess);
  P.chairL = new THREE.Group(); P.chairL.add(box(2.2, 0.3, 2.2, '#8a5a32', 0, 2.0, 0, 0.05), box(2.2, 2.6, 0.3, '#8a5a32', 0, 3.3, -1.0, 0.05), box(0.3, 2, 0.3, '#8a5a32', -0.9, 1, 0.9), box(0.3, 2, 0.3, '#8a5a32', 0.9, 1, 0.9), box(0.3, 2, 0.3, '#8a5a32', -0.9, 1, -0.9), box(0.3, 2, 0.3, '#8a5a32', 0.9, 1, -0.9));
  P.chairL.position.set(HOME.x - 6, 0, -4.9); P.chairL.rotation.y = Math.PI; scene.add(P.chairL);
  P.stalls = new THREE.Group(); scene.add(P.stalls);
  const stallSpots = [];
  for (let i = 0; i < 18; i++) { const x = -96 + i * 11.5 + (i > 8 ? 10 : 0), z = i % 2 ? 8.2 : -13.5; stallSpots.push([x, z]); const t = new THREE.Group(); t.add(box(4.5, 0.3, 2.4, ['#ff8fa3', '#7fd0ff', '#ffd36e', '#9cf09c'][i % 4], 0, 2.9, 0, 0.08), box(0.3, 2.8, 0.3, '#8a5a32', -2, 1.4, -1), box(0.3, 2.8, 0.3, '#8a5a32', 2, 1.4, -1), box(0.3, 2.8, 0.3, '#8a5a32', -2, 1.4, 1), box(0.3, 2.8, 0.3, '#8a5a32', 2, 1.4, 1)); t.add(i % 3 === 0 ? box(1.4, 0.7, 0.9, '#d99a4e', 0, 3.4, 0, 0.3) : i % 3 === 1 ? box(1.6, 0.1, 1.2, '#ff7ab8', 0, 3.1, 0, 0.02) : box(1.2, 1.0, 1.0, '#9aa3ad', 0, 3.55, 0, 0.1)); t.position.set(x, 0.3, z); P.stalls.add(t); }
  const dynamic = [...W.traffic, P.car, P.soda, P.cart, P.tumble, P.mess, P.stalls, ...P.clocks, ...P.receipts, ...P.puffs];

  // ---------- helpers ----------
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ti = (x, y, z) => V(TM_IN.x + x, y, z);
  const hm = (x, y, z) => V(HOME.x + x, y, z);
  const sp = (x, y, z) => V(SHOP.x + x, y, z);
  let T = 0, shake = 0;
  const camSet = (p, t, fov = 50, roll = 0) => {
    cam.position.copy(p); cam.fov = fov; cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(t); cam.updateProjectionMatrix();
    cam.userData.target = t.clone();
  };
  const camLerp = (a, b, k) => camSet(a[0].clone().lerp(b[0], k), a[1].clone().lerp(b[1], k), lerp(a[2] ?? 50, b[2] ?? 50, k), lerp(a[3] || 0, b[3] || 0, k));
  const used = new Set();
  const put = (c, p, yaw = 0, base = 0) => { used.add(c); c.group.visible = true; c.group.position.copy(p); c.baseY = p.y + base; c.group.rotation.set(0, yaw, 0); return c.s; };
  const sit = (c) => { c.legL.rotation.x = c.legR.rotation.x = -Math.PI / 2; };
  const attach = (obj, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (obj.parent !== parent) parent.add(obj); obj.position.set(x, y, z); obj.rotation.set(rx, ry, rz); obj.visible = true; };
  const holdables = [P.bowl, P.handReceipt, P.soda2, P.sneakers, P.breadHeld, P.breadScan, P.bags, P.sign, P.wrench, P.spoon, P.cone, P.cone2, P.splats];
  const chest = (c, dy = 3) => c.group.localToWorld(V(0, dy, 0.6));
  const toScreen = (v) => { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W_OUT, (-p.y * 0.5 + 0.5) * H_OUT]; };
  const flyClock = (i, from, to, p, spin = 1) => {
    const c = P.clocks[i]; if (p <= 0 || p >= 1) { c.visible = false; return; }
    c.visible = true; const k = ease(p);
    c.position.copy(from).lerp(to, k); c.position.y += Math.sin(k * Math.PI) * 2.2;
    c.scale.setScalar(Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5) * (1 - seg(p, 0.85, 1) * 0.8));
    c.lookAt(cam.position); c.rotation.z += p * 6 * spin; setClockHands(c, T * 3);
  };
  const puff = (center, p, n = 8, r = 1.6, i0 = 0) => {
    for (let i = 0; i < n; i++) { const s = P.puffs[i0 + i]; if (p <= 0 || p >= 1) { s.visible = false; continue; } s.visible = true; const a = (i / n) * Math.PI * 2; const k = easeOut(p); s.position.set(center.x + Math.cos(a) * r * k, center.y + Math.sin(a * 1.3) * r * 0.6 * k + k * 0.6, center.z + Math.sin(a) * r * k); s.scale.setScalar((1 - p) * 1.3 + 0.1); s.material.opacity = 0.9 * (1 - p); }
  };
  const w = (S, word, nth = 0) => { let n = 0; for (const x of S.words) { if (x.w.toLowerCase().replace(/[^a-z0-9'-]/g, '') === word) { if (n === nth) return x.s - S.start; n++; } } return 0; };

  // 2D overlay queue
  let OV = [];
  const ov = (fn) => OV.push(fn);
  const pill = (txt, x, y, p, bg = '#ff2d3d', fg = '#fff', size = 84, icon = true) => ov(() => {
    if (p <= 0) return; const s = easeBack(clamp(p * 3)); X.save(); X.translate(x, y); X.scale(s, s); X.rotate(-0.05);
    X.font = `${size}px "Luckiest Guy"`; const tw = X.measureText(txt).width + (icon ? size * 1.0 : 0); const h = size * 1.35;
    X.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(X, -tw / 2 - 26 + 8, -h / 2 + 10, tw + 52, h, h / 2); X.fill();
    X.fillStyle = bg; roundRect(X, -tw / 2 - 26, -h / 2, tw + 52, h, h / 2); X.fill();
    X.lineWidth = 8; X.strokeStyle = '#fff'; X.stroke();
    X.fillStyle = fg; X.textAlign = 'left'; X.textBaseline = 'middle';
    let x0 = -tw / 2;
    if (icon) { X.beginPath(); X.arc(x0 + size * 0.38, 4, size * 0.36, 0, 7); X.fillStyle = '#fff'; X.fill(); X.strokeStyle = bg; X.lineWidth = 7; X.beginPath(); X.moveTo(x0 + size * 0.38, 4); X.lineTo(x0 + size * 0.38, 4 - size * 0.24); X.moveTo(x0 + size * 0.38, 4); X.lineTo(x0 + size * 0.56, 4 + size * 0.08); X.stroke(); x0 += size * 1.0; }
    X.fillStyle = fg; X.fillText(txt, x0, size * 0.08); X.restore();
  });
  const card = (txt, p, y = 300, bg = '#111', fg = '#ffe14d', size = 96) => ov(() => {
    if (p <= 0) return; const s = easeBack(clamp(p * 4)); X.save(); X.translate(W_OUT / 2, y); X.scale(s, s); X.rotate(-0.03);
    X.font = `${size}px "Luckiest Guy"`; const tw = X.measureText(txt).width; const h = size * 1.5;
    X.fillStyle = bg; roundRect(X, -tw / 2 - 44, -h / 2, tw + 88, h, 26); X.fill(); X.lineWidth = 10; X.strokeStyle = fg; X.stroke();
    X.fillStyle = fg; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(txt, 0, size * 0.08); X.restore();
  });
  const bigText = (txt, x, y, p, fill = '#ffe14d', size = 150, rot = -0.06) => ov(() => {
    if (p <= 0) return; const s = easeBack(clamp(p * 3)); X.save(); X.translate(x, y); X.scale(s, s); X.rotate(rot);
    X.font = `${size}px "Luckiest Guy"`; X.textAlign = 'center'; X.textBaseline = 'middle'; X.lineJoin = 'round';
    X.lineWidth = size * 0.2; X.strokeStyle = '#000'; X.strokeText(txt, 0, 0); X.fillStyle = fill; X.fillText(txt, 0, 0); X.restore();
  });
  const sparkle = (x, y, r, t) => ov(() => { X.save(); X.translate(x, y); X.rotate(t * 2); const s = r * (0.6 + 0.4 * Math.sin(t * 9)); X.fillStyle = '#fff6b0'; X.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? s * 0.22 : s; const a = i * Math.PI / 4; X.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } X.fill(); X.restore(); });
  const tint = (col, a) => ov(() => { if (a <= 0) return; X.fillStyle = col; X.globalAlpha = a; X.fillRect(0, 0, W_OUT, H_OUT); X.globalAlpha = 1; });
  const receipt = (title, rows, total, p, opts = {}) => ov(() => {
    if (p <= 0) return; const k = easeBack(clamp(p * 2.6));
    X.save(); X.translate(opts.x ?? W_OUT / 2, (opts.y ?? 640) + (1 - k) * 900); X.rotate(opts.rot ?? -0.06); const sc = opts.scale ?? 1; X.scale(sc, sc);
    const w2 = 640, h2 = 760;
    X.fillStyle = 'rgba(0,0,0,0.35)'; X.fillRect(-w2 / 2 + 18, -h2 / 2 + 22, w2, h2);
    X.fillStyle = '#fffdf6'; X.beginPath(); X.moveTo(-w2 / 2, -h2 / 2); for (let i = 0; i <= 16; i++) X.lineTo(-w2 / 2 + i * w2 / 16, -h2 / 2 + (i % 2 ? 18 : 0)); X.lineTo(w2 / 2, h2 / 2); for (let i = 16; i >= 0; i--) X.lineTo(-w2 / 2 + i * w2 / 16, h2 / 2 - (i % 2 ? 18 : 0)); X.closePath(); X.fill();
    X.fillStyle = '#5b2bb5'; X.font = '74px "Luckiest Guy"'; X.textAlign = 'center'; X.fillText('TIME MART', 0, -h2 / 2 + 110);
    X.fillStyle = '#555'; X.font = '600 34px "Fredoka"'; X.fillText('* * * RECEIPT * * *', 0, -h2 / 2 + 160);
    X.textAlign = 'left'; X.fillStyle = '#222'; X.font = '600 44px "Fredoka"';
    rows.forEach((r, i) => { X.fillText(r[0], -w2 / 2 + 44, -h2 / 2 + 250 + i * 64); X.textAlign = 'right'; X.fillText(r[1], w2 / 2 - 44, -h2 / 2 + 250 + i * 64); X.textAlign = 'left'; });
    X.strokeStyle = '#999'; X.setLineDash([12, 10]); X.lineWidth = 4; X.beginPath(); X.moveTo(-w2 / 2 + 40, h2 / 2 - 230); X.lineTo(w2 / 2 - 40, h2 / 2 - 230); X.stroke(); X.setLineDash([]);
    X.fillStyle = '#222'; X.font = '600 40px "Fredoka"'; X.fillText('PAID BY: DAD', -w2 / 2 + 44, h2 / 2 - 170);
    X.fillStyle = '#e0182d'; X.font = '92px "Luckiest Guy"'; X.textAlign = 'center'; X.fillText(total, 0, h2 / 2 - 60);
    if (opts.stamp) { const sk = easeBack(clamp((opts.stamp) * 3)); if (opts.stamp > 0) { X.save(); X.translate(130, -40); X.rotate(-0.35); X.scale(2.2 - sk * 1.2, 2.2 - sk * 1.2); X.globalAlpha = clamp(opts.stamp * 4); X.strokeStyle = '#e0182d'; X.lineWidth = 12; roundRect(X, -200, -70, 400, 140, 20); X.stroke(); X.fillStyle = '#e0182d'; X.font = '86px "Luckiest Guy"'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText('FOR: LEO', 0, 6); X.restore(); } }
    X.restore();
  });

  // ---------- crowd ----------
  const crowdWalk = (n0, n1, opts = {}) => {
    for (let i = n0; i < n1; i++) {
      const c = npcs[i]; const lane = i % 2 ? 8 : -8; const dir = (i % 4 < 2) ? 1 : -1; const sp2 = 4 + rnd(i) * 2;
      let x = ((rnd(i + 3) * 220 + dir * sp2 * T) % 220 + 220) % 220 - 110;
      if (opts.xr && (x < opts.xr[0] || x > opts.xr[1])) continue;
      const s = put(c, V(x, 0.3, lane + (rnd(i + 7) - 0.5) * 2.5), dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      s.walk = T * 9 + i; s.walkAmt = 1; s.expr = c.o.expr;
    }
  };
  const plazaCrowd = (n0, n1) => {
    for (let i = n0; i < n1; i++) {
      // stroll in loops around the plaza: position advances with the walk cycle, body faces travel direction
      const c = npcs[i]; const dir = i % 2 ? 1 : -1; const rx = 5 + rnd(i * 5) * 7, rz = 2.2 + rnd(i * 7) * 1.3;
      const sp3 = 3.2 + rnd(i * 11) * 1.2; const a = rnd(i * 3) * Math.PI * 2 + dir * sp3 * T / rx;
      const p = V(3 + Math.cos(a) * rx, 0.3, -14 + Math.sin(a) * rz);
      const s = put(c, p, Math.atan2(-Math.sin(a) * rx * dir, Math.cos(a) * rz * dir));
      s.walk = T * 8 + i; s.walkAmt = 0.8;
    }
  };

  const traffic = (xr = [-130, 130]) => W.traffic.forEach((c, i) => {
    const dir = i % 2 ? 1 : -1, sp3 = 9 + rnd(i + 40) * 5;
    const x = ((rnd(i + 50) * 260 + dir * sp3 * T) % 260 + 260) % 260 - 130;
    if (x < xr[0] || x > xr[1]) return;
    c.visible = true; c.position.set(x, 0.12, dir > 0 ? 2.6 : -2.6); c.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  });

  // people enjoying the park (npcs 30-39) + playground motion
  const parkLife = () => {
    W.swings.forEach((sw, i) => { sw.rotation.x = Math.sin(T * 2.6 + i * 1.7) * 0.55; });
    W.merry.rotation.y = T * 1.6; W.seesaw.rotation.z = Math.sin(T * 2.2) * 0.2;
    W.fountainJets.forEach((j, i) => { j.scale.y = 1 + Math.sin(T * 9 + i) * 0.15; });
    for (let i = 30; i < 40; i++) {
      const c = npcs[i]; const dir = i % 2 ? 1 : -1; const r = 7.5 + (i % 3) * 1.6;
      const a = rnd(i * 13) * 6.28 + dir * 3.4 * T / r;
      const s = put(c, V(23 + Math.cos(a) * r, 0.2, 48 + Math.sin(a) * r * 0.75), Math.atan2(-Math.sin(a) * dir, Math.cos(a) * 0.75 * dir));
      s.walk = T * 8 + i; s.walkAmt = 0.8; s.expr = 'happy';
    }
  };

  // ---------- lighting moods ----------
  const mood = (m) => {
    if (m === 'sunset') { scene.background = W.skySunset; sun.color.set('#ffb878'); sun.intensity = 2.8; hemi.color.set('#ffdcc0'); hemi.groundColor.set('#b08a6a'); hemi.intensity = 1.75; scene.fog.color.set('#ffc9a0'); }
    else if (m === 'morning') { scene.background = W.skyMorning; sun.color.set('#ffd9b0'); sun.intensity = 2.5; hemi.color.set('#ffe6cc'); hemi.groundColor.set('#8ccf7a'); hemi.intensity = 1.45; scene.fog.color.set('#ffe6cc'); }
    else { scene.background = W.skyDay; sun.color.set('#fff4e0'); sun.intensity = 2.6; hemi.color.set('#d6ecff'); hemi.groundColor.set('#8ccf7a'); hemi.intensity = 1.5; scene.fog.color.set('#cfeaff'); }
  };

  // ================= SHOTS =================
  // each shot(u, d, S): u = local seconds, d = duration, S = timing entry
  const SH = {};
  SH[1] = (u, d, S) => {
    // wide aerial over the whole town -> zoom into the giant clock (the rule)
    crowdWalk(0, 24); plazaCrowd(24, 30); traffic(); parkLife();
    const ang = 0.6 - u * 0.1;
    const A = [V(Math.sin(ang) * 150, 105, Math.cos(ang) * 150 - 20), V(0, 4, -18), 46];
    const B = [V(0, 24, -4), V(0, 22.6, -23.5), 44];
    const Cc = [V(0, 22.8, -11.5), V(0, 22.6, -23.5), 44];
    const z1 = 2.0, z2 = 3.4;
    if (u < z1) camSet(A[0], A[1], A[2]);
    else if (u < z2) { const k = ease(seg(u, z1, z2)); camLerp(A, B, k); }
    else camLerp(B, Cc, easeOut(seg(u, z2, d)));
    const spin = u < z1 ? T * 0.02 : 0.04 + Math.pow(Math.max(0, u - z1), 2.2) * 0.8;
    setClockHands(W.bigClock, spin);
    if (u > z2) shake = 0.15 * seg(u, z2, z2 + 0.3) * (1 - seg(u, z2 + 0.4, d));
    card('THE RULE', seg(u, z1 + 0.1, z1 + 1.0), 250, '#5b2bb5', '#ffe14d', 90);
    if (u > z2 + 0.1) { bigText('NO MONEY', W_OUT / 2, 430, seg(u, z2 + 0.1, z2 + 0.6), '#ffffff', 120, -0.05); bigText('ONLY TIME', W_OUT / 2, 570, seg(u, z2 + 0.35, z2 + 0.9), '#ffe14d', 140, -0.05); }
  };
  SH[2] = (u, d, S) => {
    const tf = w(S, 'five');
    const m = put(C.mayor, ti(0, 0, -2.4), 0); m.expr = u > tf ? 'evil' : 'grin';
    const kid = npcs[0]; const s = put(kid, ti(-0.6, 0, 2.6), Math.PI); s.expr = u < tf ? 'happy' : 'shock'; s.armR = [-1.2 * seg(u, 0.3, 0.6), 0];
    const sk = easeOut(seg(u, 0.05, 0.55));
    attach(P.soda, scene); P.soda.position.copy(ti(lerp(1.6, -0.6, sk), 4.0, lerp(-0.4, 1.0, sk)));
    camLerp([ti(-8.2, 6.4, 7.0), ti(0, 4.3, 0.2), 46], [ti(-7.0, 6.1, 6.0), ti(0, 4.4, 0.2), 44], ease(u / d));
    W.setScreen(u > tf ? '-5 MIN' : '1 SODA', u > tf ? '#2a0b0b' : '#0b2a14', u > tf ? '#ff5d5d' : '#5dff8a');
    flyClock(0, chest(kid), C.mayor.group.localToWorld(V(0.6, 2.7, 0.6)), seg(u, tf, tf + 0.75));
    const [x, y] = toScreen(kid.group.localToWorld(V(0, 6.2, 0)));
    pill('-5 MIN', x, y - 60, seg(u, tf, tf + 0.5));
  };
  SH[3] = (u, d, S) => {
    const t1 = w(S, 'one');
    const teen = npcs[1]; const s = put(teen, ti(14.2, 0, 0.5), -Math.PI / 2 - 0.35);
    s.armL = [-1.45, -0.2]; s.armR = [-1.45, -0.2]; s.expr = u < t1 ? 'happy' : 'shock'; s.old = u < t1 ? 0 : 0.5;
    attach(P.sneakers, teen.upper, 0, 1.0, 2.3, 0.2, 0, 0); P.sneakers.position.y = 1.0 + Math.sin(u * 12) * 0.08;
    camLerp([ti(5.8, 4.4, 4.2), ti(14, 5.0, 0.3), 48], [ti(7.0, 4.5, 3.5), ti(14, 5.0, 0.3), 45], ease(u / d));
    puff(teen.group.localToWorld(V(0, 5.3, 0)), seg(u, t1, t1 + 0.6), 8, 1.8);
    const [x, y] = toScreen(teen.group.localToWorld(V(0, 7.2, 0)));
    pill('-1 YEAR', x, y - 30, seg(u, t1, t1 + 0.5));
  };
  SH[4] = (u, d, S) => {
    crowdWalk(0, 10, { xr: [10, 60] });
    const t6 = w(S, 'six');
    const cx = lerp(-60, 70, u / d);
    P.car.visible = true; P.car.position.set(cx, 0.12, -3); P.car.rotation.set(0, Math.PI / 2, 0);
    P.car.children.forEach((c) => {});
    const drv = npcs[2]; const s = put(drv, V(cx - 0.6, -0.2, -2.3), Math.PI / 2); s.old = 1; s.expr = 'grin'; s.armL = [-1.4, 0]; s.armR = [-1.4, 0]; sit(drv);
    drv.legL.visible = drv.legR.visible = false;
    const look = V(cx, 2, -3);
    camSet(V(-10 + u * 2, 1.8, 4.2), V(lerp(look.x, -4, 0.35), 2.4, -3), 52);
    for (let i = 0; i < 8; i++) { const pp = ((u * 3 + i / 8) % 1); const s2 = P.puffs[i]; s2.visible = true; s2.position.set(cx - 5 - pp * 8, 0.6 + pp * 1.5, -3 + Math.sin(i) * 1.2); s2.scale.setScalar(0.4 + pp * 1.2); s2.material.opacity = 0.8 * (1 - pp); }
    const [x, y] = toScreen(V(cx, 7, -3));
    pill('-6 YEARS', clamp(x, 260, 820), Math.max(360, y - 40), seg(u, t6, t6 + 0.5));
  };
  SH[5] = (u, d, S) => {
    const ty = put(C.tyler, V(68, 0.3, -17), 0); ty.hunch = 0; ty.old = 1; ty.expr = 'smug'; ty.armL = [0, 0.15]; ty.armR = [0, 0.15];
    for (let i = 3; i < 8; i++) { const s = put(npcs[i], V(60 + (i - 3) * 4, 0.3, -22 + (i % 2) * 1.5), Math.PI * 0.05 * (i - 5)); s.expr = 'shock'; s.armR = [-1.4 * (i % 2), 0]; }
    const k = ease(seg(u, 0, d * 0.95));
    camSet(V(68, lerp(1.4, 2.3, k), -9.0), V(68, lerp(1.3, 1.95, k), -17), 34);
    pill('AGE: 14', 300, 360, seg(u, w(S, 'fourteen'), w(S, 'fourteen') + 0.4), '#3b7bff', '#fff', 80, false);
    if (u > 0.3) { const [x, y] = toScreen(V(68.4, 3.2, -16.4)); sparkle(x, y, 40, T); sparkle(x - 90, y + 140, 26, T + 1); }
  };
  SH[6] = (u, d, S) => {
    const ty = put(C.tyler, V(68, 0.3, -17), 0); ty.old = 1; ty.hunch = 0.3; ty.cane = true; ty.expr = 'smile'; ty.headRoll = Math.sin(T * 20) * 0.03;
    for (let i = 3; i < 8; i++) { const s = put(npcs[i], V(60 + (i - 3) * 4, 0.3, -22 + (i % 2) * 1.5), 0); s.expr = 'shock'; }
    const pk = easeOut(seg(u, 0, 0.18));
    camSet(V(68, 4.6, lerp(-6.5, -9.6, pk)), V(68, 3.9, -17), lerp(48, 42, pk));
    shake = 0.12 * (1 - seg(u, 0, 0.4));
    pill('AGE: 14', 300, 360, 1, '#3b7bff', '#fff', 80, false);
    pill('LOOKS: 70', 720, 470, seg(u, w(S, 'seventy'), w(S, 'seventy') + 0.4), '#ff2d3d', '#fff', 80, false);
  };
  SH[7] = (u, d, S) => {
    const ty = put(C.tyler, V(68, 0.3, -17), -0.45); ty.old = 1; ty.hunch = 0.25; ty.expr = 'smug';
    const sip = seg(u, 0, 0.3) * (1 - seg(u, 0.35, 0.6));
    ty.armL = [lerp(-0.3, -2.0, sip), -0.35]; ty.armR = [-1.6 * seg(u, 0.45, 0.7), 0.1];
    attach(P.soda2, C.tyler.handL, 0, -0.3, 0.4, Math.PI / 2, 0, 0);
    const cough = u > 0.95 ? Math.sin(u * 50) * 0.06 * (1 - seg(u, 0.95, 1.5)) : 0;
    ty.bob = cough; ty.headPitch = cough * 2;
    camSet(V(65.6, 4.9, -10.0), V(68, 4.0, -17), 42);
    if (u > 0.5) { const [x, y] = toScreen(C.tyler.group.localToWorld(V(1.6, 4.5, 2))); bigText('👍', x, y, seg(u, 0.5, 0.8), '#ffe14d', 120, 0); }
  };
  SH[8] = (u, d, S) => {
    for (let i = 20; i < 26; i++) { const sd = i % 2 ? 1 : -1; const s0 = put(npcs[i], V(sd * (6 + (i - 20)), 0.32, -15 + (i % 3)), -sd * 0.9); s0.expr = 'happy'; s0.armR = [-2.6, 0.2]; s0.bob = Math.abs(Math.sin(T * 6 + i)) * 0.3; }
    const tw2 = w(S, 'owns');
    const m = put(C.mayor, V(0, 0.32, -18.5), 0); m.expr = 'grin'; m.armL = [-0.3, 1.1 + Math.sin(T * 3) * 0.08]; m.armR = [-0.3, 1.1 + Math.sin(T * 3) * 0.08];
    if (u < tw2) camLerp([V(0, 1.2, -8.5), V(0, 5.5, -18.5), 50], [V(0, 1.5, -10.5), V(0, 5.6, -18.5), 46], ease(u / Math.max(0.1, tw2)));
    else camLerp([V(0, 1.5, -10.5), V(0, 5.6, -18.5), 46], [V(0, 2.2, -5.5), V(0, 11.5, -21.7), 54], ease(seg(u, tw2, tw2 + 0.6)));
    const [x, y] = toScreen(V(0, 5.6, -18.2));
    for (let i = 0; i < 5; i++) sparkle(x + Math.cos(i * 1.3 + T) * 220, y + Math.sin(i * 2.1 + T) * 260, 30 + (i % 2) * 18, T + i);
    pill('AGE: FOREVER 35', W_OUT / 2, 330, seg(u, 0.9, 1.3), '#ffd23b', '#3a0d73', 70, false);
  };
  SH[9] = (u, d, S) => {
    const m = put(C.mayor, V(0, 0.32, -17.5), 0); m.expr = 'evil'; m.armL = [0, 0.5]; m.armR = [0, 0.5];
    const pocket = C.mayor.group.localToWorld(V(0.6, 2.7, 0.6));
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + i * 0.4, c = npcs[10 + i];
      const s = put(c, V(Math.sin(a) * 9, 0.32, -17.5 + Math.cos(a) * 7), a + Math.PI);
      const t0 = 0.35 + i * 0.32; s.expr = u > t0 ? 'shock' : 'smile'; s.old = u > t0 ? 0.35 : 0; s.armR = [-1.3, 0];
      if (i < P.clocks.length) flyClock(i, chest(c), pocket, seg(u, t0, t0 + 0.8), i % 2 ? 1 : -1);
    }
    camLerp([V(15, 12, 2), V(0, 3, -16.5), 50], [V(-12, 11, 1), V(0, 3, -16.5), 50], ease(u / d));
    if (u > 0.9) { const [x, y] = toScreen(pocket); sparkle(x, y, 50, T * 2); }
  };
  SH[10] = (u, d, S) => {
    const tn = w(S, 'not');
    const l = put(C.leo, hm(-6, 0.5, -4.6), 0); sit(C.leo); l.expr = u < tn ? 'happy' : 'smug';
    l.armL = [-0.9, 0]; l.armR = u < tn ? [-1.2 + Math.sin(u * 8) * 0.1, 0] : [-2.6, 0.1 + Math.sin(u * 22) * 0.25];
    if (u < tn) attach(P.breadHeld, C.leo.handR, 0, -0.1, 0.4);
    camLerp([hm(-6, 8.2, 6.5), hm(-6, 4.4, -4.6), 42], [hm(-5.6, 7.8, 5.0), hm(-6, 4.5, -4.6), 40], ease(u / d));
    pill('$0 SPENT', 800, 380, seg(u, w(S, 'never'), w(S, 'never') + 0.4), '#22b04a', '#fff', 72, false);
  };
  SH[11] = (u, d, S) => {
    const l = put(C.leo, hm(7.4, 0, -8.2), -0.25); l.expr = 'smug'; l.armL = [-0.85, -0.55]; l.armR = [-0.85, -0.55]; l.headPitch = -0.1;
    camLerp([hm(3.0, 5.6, 6.0), hm(8.6, 5.6, -10), 46], [hm(4.2, 5.4, 3.0), hm(8.6, 5.6, -10), 44], ease(u / d));
    if (u > 0.6) sparkle(...toScreen(hm(7.4, 5.6, -7.6)), 34, T);
  };
  SH[12] = (u, d, S) => {
    const s = put(C.dad, hm(-2, 0, -6.5), Math.PI); s.hunch = 0; s.old = 1; s.beard = false; s.expr = 'smile';
    camLerp([hm(-2, 5.2, 3.8), hm(-2, 4.2, -6.5), 44], [hm(-2, 5.0, 2.2), hm(-2, 4.3, -6.5), 42], ease(u / d));
    pill('AGE: 40', W_OUT / 2, 380, seg(u, w(S, 'forty'), w(S, 'forty') + 0.4), '#3b7bff', '#fff', 84, false);
  };
  SH[13] = (u, d, S) => {
    const turn = ease(seg(u, 0, 0.35));
    const s = put(C.dad, hm(-2, 0, -6.5), lerp(Math.PI, 0, turn)); s.old = 1; s.beard = true; s.hunch = lerp(0, 0.42, seg(u, 0.35, 0.8)); s.expr = 'happy'; s.tilt = Math.sin(T * 25) * 0.015 * seg(u, 0.4, 0.6);
    const pk = easeOut(seg(u, 0.3, 0.5));
    camSet(hm(-2, lerp(5.0, 4.9, pk), lerp(1.5, 0.2, pk)), hm(-2, 4.0, -6.5), lerp(46, 42, pk));
    shake = 0.1 * seg(u, 0.32, 0.4) * (1 - seg(u, 0.5, 0.9));
    pill('AGE: 40', 290, 360, 1, '#3b7bff', '#fff', 72, false);
    pill('LOOKS: 95', 760, 470, seg(u, w(S, 'ninety-five'), w(S, 'ninety-five') + 0.4), '#ff2d3d', '#fff', 80, false);
  };
  SH[14] = (u, d, S) => {
    crowdWalk(0, 8, { xr: [22, 110] });
    const k = u / d;
    const dad = put(C.dad, V(lerp(5, 1.2, k), 0.32, lerp(-11, -19.5, k)), Math.PI + 0.35); dad.old = 1; dad.cane = true; dad.walk = T * 6; dad.walkAmt = 0.5; dad.expr = 'happy';
    attach(P.bags, C.dad.handL, 0, 0, 0);
    const op = seg(u, d * 0.4, d * 0.8); W.tmDoorL.position.x = -1.5 - op * 2.8; W.tmDoorR.position.x = 1.5 + op * 2.8;
    const l = put(C.leo, V(-7.5, 0.32, -6.5), Math.PI - 0.55); l.expr = 'worried'; l.headYaw = 0.2;
    camLerp([V(-12.5, 6.6, 2.5), V(0, 3.6, -17), 44], [V(-12, 6.3, 1.5), V(0, 3.8, -17), 41], ease(k));
  };
  SH[15] = (u, d, S) => {
    const op = easeBack(seg(u, 0.1, 0.45));
    W.drawer.position.z = 0.2 + op * 1.9;
    const l = put(C.leo, hm(4, 0, -5.4), Math.PI); l.expr = u < 0.4 ? 'smile' : 'shock'; l.armL = [-1.2 * (1 - seg(u, 0.4, 0.6)), 0.2]; l.armR = [-1.2 * (1 - seg(u, 0.4, 0.6)), 0.2]; l.headPitch = -0.15;
    const src = hm(4, 3.8, -7.8);
    P.receipts.forEach((r, i) => { const p = u - 0.42 - rnd(i) * 0.25; if (p < 0) { r.visible = false; return; } r.visible = true; const vx = (rnd(i + 1) - 0.5) * 9, vy = 6 + rnd(i + 2) * 8, vz = 1.5 + rnd(i + 3) * 6; r.position.set(src.x + vx * p, Math.max(0.05, src.y + vy * p - 9.8 * p * p * 0.7), src.z + vz * p); r.rotation.set(p * 9 + i, p * 7 * (rnd(i + 4) - 0.5), p * 5); });
    camSet(hm(9.4, 5.4, -7.8), hm(3.6, 3.9, -6.2), 50);
    shake = u > 0.42 ? 0.12 * (1 - seg(u, 0.42, 0.9)) : 0;
  };
  const receiptPile = (cx, cz, n = 45, rad = 3.2) => P.receipts.forEach((r, i) => { if (i >= n) { r.visible = false; return; } r.visible = true; const a = rnd(i) * 7, rr = Math.sqrt(rnd(i + 9)) * rad; r.position.set(cx + Math.cos(a) * rr, 0.05 + i * 0.004, cz + Math.sin(a) * rr); r.rotation.set(-Math.PI / 2, 0, a); });
  const receiptShot = (u, d, S, rows, total, expr, camA, camB) => {
    W.drawer.position.z = 2.1; receiptPile(HOME.x + 4, -6.6);
    const l = put(C.leo, hm(4, 0, -5.0), 0.25); l.expr = expr; l.armR = [-1.5, -0.1]; l.armL = [-1.5, -0.1];
    attach(P.handReceipt, C.leo.handR, -0.5, -0.1, 0.4, -Math.PI / 2 + 0.3, 0, 0);
    camLerp(camA, camB, ease(u / d));
    receipt('TIME MART', rows, total, seg(u, 0, 0.5), { y: 450, scale: 0.62, rot: Math.sin(u) * 0.03 - 0.05 });
  };
  SH[16] = (u, d, S) => receiptShot(u, d, S, [['SCHOOL LUNCH', 'x1,460'], ['MILK', 'x1,460']], '2 YEARS', 'shock', [hm(4.8, 5.4, 3.0), hm(4, 5.3, -5), 42], [hm(4.6, 5.2, 2.0), hm(4, 5.2, -5), 40]);
  SH[17] = (u, d, S) => receiptShot(u, d, S, [['BRACES', 'x1'], ['TIGHTENING', 'x24']], '3 YEARS', 'sad', [hm(1.0, 4.6, 2.0), hm(4.1, 5.3, -5), 42, 0.12], [hm(1.5, 4.6, 1.2), hm(4.1, 5.3, -5), 40, 0.16]);
  SH[18] = (u, d, S) => receiptShot(u, d, S, [['BIRTHDAY CAKE', 'x13'], ['CANDLES', 'x91']], 'EVERY YEAR', 'cry', [hm(6.8, 5.2, 2.2), hm(4, 5.3, -5), 42, -0.08], [hm(6.0, 5.1, 1.2), hm(4, 5.3, -5), 40, -0.1]);
  SH[19] = (u, d, S) => {
    W.drawer.position.z = 2.1; receiptPile(HOME.x + 4, -6.4);
    const l = put(C.leo, hm(4, 0, -6.4), 0.3 + u * 0.1); l.expr = 'cry'; l.armL = [-0.6, 0.3]; l.armR = [-0.6, 0.3]; l.headPitch = 0.35;
    const a = u * 0.25;
    camSet(hm(4 + Math.sin(a) * 4, 13.5 - u * 1.2, -6.4 + Math.cos(a) * 4), hm(4, 1, -6.4), 52);
    const tn = w(S, 'name');
    const spots = [[260, 380, -0.2], [800, 360, 0.15], [270, 1300, 0.1], [820, 1280, -0.12], [540, 470, 0.04]];
    spots.forEach(([x, y, r], i) => receipt('TIME MART', [['ITEM', '???']], '-1 YR', seg(u, 0.12 * i, 0.12 * i + 0.5), { x, y, rot: r, scale: 0.42, stamp: seg(u, tn - 0.1 + i * 0.05, tn + 0.4 + i * 0.05) }));
  };
  SH[20] = (u, d, S) => {
    const s = put(C.dad, hm(-13, 0, -10.2), 0); s.old = 1; s.cane = true; s.expr = 'sad'; s.headPitch = 0.1;
    const l = put(C.leo, hm(-10.6, 0, -2.6), Math.PI + 0.3); l.expr = 'cry';
    camLerp([hm(-4.6, 6.2, 1.2), hm(-12.6, 4.2, -10.2), 44], [hm(-5.4, 6.0, -0.2), hm(-12.6, 4.3, -10.2), 40], ease(u / d));
  };
  SH[21] = (u, d, S) => {
    mood('morning'); traffic([40, 130]);
    const k = u / d;
    const p = V(lerp(16, 5, k), 0.32, lerp(-5, -15, k));
    const s = put(C.dad, p, -Math.PI * 0.75 + 0.15); s.old = 1; s.walk = T * 5; s.walkAmt = 0.45; s.expr = 'smile'; s.armL = [-1.1, 0]; s.armR = [-1.1, 0];
    P.cart.visible = true; P.cart.position.copy(C.dad.group.localToWorld(V(0, -0.32, 2.8))); P.cart.rotation.y = C.dad.group.rotation.y;
    camLerp([V(30, 6, 4), V(14, 3, -8), 46], [V(24, 5.5, -1), V(6, 3, -14), 46], ease(k));
    card('NEXT MORNING...', seg(u, 0, 0.4), 300, '#ffe14d', '#3a0d73', 84);
  };
  SH[22] = (u, d, S) => {
    const ti2 = w(S, 'inflation'), tt = w(S, 'ten');
    const m = put(C.mayor, ti(0, 0, -2.4), 0); m.expr = 'evil'; m.headPitch = 0.1; m.armL = [-0.6, 0.1]; m.armR = [-0.6, 0.1];
    const dd = put(C.dad, ti(-0.8, 0, 2.6), Math.PI + 0.1); dd.old = 1; dd.cane = true; dd.expr = 'shock';
    W.setScreen(u > tt ? '-10 YRS' : 'TOTAL', '#2a0b0b', '#ff5d5d');
    if (u < ti2) camLerp([ti(-3.2, 7.8, 8.0), ti(0.2, 4.9, -2.4), 42], [ti(-2.8, 7.6, 7.0), ti(0.2, 4.9, -2.4), 40], ease(u / ti2));
    else { const pk = easeOut(seg(u, ti2, ti2 + 0.15)); camSet(ti(0.1, 4.95, lerp(3.4, 2.2, pk)), ti(0, 4.75, -2.4), lerp(40, 30, pk)); shake = 0.2 * (1 - seg(u, ti2 + 0.1, ti2 + 0.7)); tint('#ff0018', 0.18 * (1 - seg(u, ti2, d))); }
    bigText('-10 YEARS', W_OUT / 2, 420, seg(u, tt, tt + 0.4), '#ff3b3b', 140);
  };
  SH[23] = (u, d, S) => {
    const m = put(C.mayor, ti(0, 0, -2.4), 0); m.expr = 'shock';
    const dd = put(C.dad, ti(-0.8, 0, 2.6), Math.PI + 0.1 - 0.9 * seg(u, 0.6, 0.9)); dd.old = 1; dd.cane = true; dd.expr = u > 0.6 ? 'shock' : 'sad';
    const k = easeOut(seg(u, 0, 0.65));
    const mom = put(C.mom, ti(lerp(10, 1.6, k), 0, lerp(8, 3.4, k)), lerp(-2.2, -1.9, k)); mom.walk = T * 12; mom.walkAmt = 1 - seg(u, 0.55, 0.7); mom.expr = 'angry'; mom.armL = [-1.5 * seg(u, 0.55, 0.75), 0];
    const whip = ease(seg(u, 0, 0.35));
    camSet(ti(-4.5, 5.8, 11), ti(lerp(9, 0, whip), 4.2, lerp(7, 2.4, whip)), 44);
    tint('#ffffff', 0.8 * (1 - seg(u, 0, 0.12)));
  };
  SH[24] = (u, d, S) => {
    const m = put(C.mayor, ti(0, 0, -2.4), 0); m.expr = 'shock';
    const dd = put(C.dad, ti(-0.8, 0, 2.6), Math.PI - 0.8); dd.old = 1; dd.cane = true; dd.expr = 'shock';
    const mom = put(C.mom, ti(1.6, 0, 3.4), -0.4); mom.expr = 'determined'; mom.armL = [-0.9, 0.3]; mom.headYaw = 0.3;
    camLerp([ti(5.6, 3.6, 9.0), ti(1.6, 4.8, 3.4), 42], [ti(5.0, 3.8, 8.0), ti(1.6, 4.9, 3.4), 40], ease(u / d));
  };
  SH[25] = (u, d, S) => {
    const m = put(C.mayor, ti(0, 0, -2.4), 0); m.expr = 'shock';
    const mom = put(C.mom, ti(1.6, 0, 3.4), -1.0); mom.expr = 'determined';
    const g = put(C.gran, ti(-4.5, 0, 5.4), 0.35); g.hunch = 0.05; g.expr = 'determined';
    const r = Math.sin(u * 14);
    g.armL = [-0.7 + r * 0.25, -0.35]; g.armR = [-0.7 - r * 0.25, -0.35];
    camLerp([ti(-2.4, 3.6, 13.5), ti(-4.5, 4.6, 5.4), 42], [ti(-2.8, 3.8, 11.8), ti(-4.5, 4.7, 5.4), 40], ease(u / d));
    if (u > 0.5) { const [x, y] = toScreen(C.gran.group.localToWorld(V(-0.25, 4.85, 0.7))); sparkle(x, y, 46, T * 1.5); }
  };
  SH[26] = (u, d, S) => {
    const t2 = w(S, 'mom'), t3 = w(S, 'i');
    if (u < t2) {
      const k = u / t2;
      const g = put(C.gran, sp(-26.5, 0, -2.4), -0.6); g.hunch = 0.05; g.expr = 'happy'; const r = Math.sin(u * 16); g.armL = [-2.6 + r * 0.2, 0.3]; g.armR = [-2.6 - r * 0.2, 0.3];
      W.bread.scale.setScalar(0.3 + easeBack(k) * 0.8);
      camSet(sp(-31, 6.2, 4.5), sp(-25.8, 4.2, -3.5), 46);
      pill('0 MIN', 780, 380, seg(u, t2 * 0.5, t2 * 0.5 + 0.4), '#22b04a', '#fff', 80);
      tint('#ffffff', 0.7 * (1 - seg(u, 0, 0.1)));
    } else if (u < t3) {
      const k = (u - t2) / (t3 - t2);
      const m = put(C.mom, sp(-1.8, 0, -6.9), 0.15); m.expr = 'happy'; m.armL = [-1.3 + Math.sin(u * 20) * 0.1, 0]; m.armR = [-1.3, 0];
      W.fabric.position.x = -1.2 + Math.sin(u * 10) * 0.4;
      W.shirtMade.scale.setScalar(easeBack(k));
      camSet(sp(-3.5, 7.8, 5.0), sp(-1.4, 4.4, -6.2), 44);
      pill('0 MIN', 300, 380, seg(u, t2 + 0.2, t2 + 0.6), '#22b04a', '#fff', 80);
      tint('#ffffff', 0.7 * (1 - seg(u, t2, t2 + 0.1)));
    } else {
      const k = (u - t3) / (d - t3);
      // Leo down on one knee facing the bike, wrench in hand
      const l = put(C.leo, sp(26.2, -1.0, -0.4), Math.PI); l.legs = [-1.2, 1.3]; l.hunch = 0.3;
      l.expr = k > 0.65 ? 'happy' : 'determined'; l.headPitch = 0.15;
      const twist = Math.sin(u * 22);
      l.armR = [-1.05 + twist * 0.18, 0.15 + twist * 0.12]; l.armL = [-0.9, -0.2];
      attach(P.wrench, C.leo.handR, 0, -0.25, 0.35, 1.3, 0, twist * 0.5);
      W.bike.children[0].rotation.z = W.bike.children[1].rotation.z = -u * 9 * seg(k, 0.65, 1);
      camSet(sp(35.5, 5.6, -7.1), sp(26.2, 2.0, -1.4), 66);
      const [wx, wy] = toScreen(C.leo.handR.localToWorld(V(0, -0.6, 0.4)));
      const at = (dt) => seg(u, t3 + dt, t3 + dt + 0.25);
      bigText('CLANK!', 290, 620, at(0.1), '#ffe14d', 110, -0.12);
      bigText('TWIST!', 790, 780, at(0.5), '#ff9a3b', 110, 0.1);
      bigText('FIXED!', W_OUT / 2, 1150, at(0.95), '#4dff7a', 160, -0.05);
      if (k > 0.6) { sparkle(wx, wy - 40, 46, T * 2); sparkle(wx + 120, wy + 60, 30, T * 2 + 1); }
      pill('0 MIN', W_OUT / 2, 260, seg(u, t3 + 0.2, t3 + 0.6), '#22b04a', '#fff', 72);
      tint('#ffffff', 0.7 * (1 - seg(u, t3, t3 + 0.1)));
    }
  };
  SH[27] = (u, d, S) => {
    const tc = w(S, "can't");
    const m = put(C.mayor, ti(0.8, 0, -2.4), 0); m.expr = u < tc ? 'grin' : 'shock'; m.armR = [-1.25, 0];
    attach(P.breadScan, C.mayor.handR, 0, -0.2, 0.6, Math.PI / 2, 0, 0);
    const err = u > tc && Math.floor(u * 6) % 2 === 0;
    W.setScreen(u > tc ? 'ERROR' : 'SCAN...', err ? '#ff1a1a' : '#2a0b0b', err ? '#ffffff' : '#ff5d5d');
    if (u < tc + 0.5) camLerp([ti(5.4, 5.9, 4.2), ti(2.8, 5.6, -0.2), 40], [ti(4.6, 5.8, 3.4), ti(2.8, 5.7, -0.2), 36], ease(u / (tc + 0.5)));
    else camSet(ti(1.6, 5.2, 3.6), ti(0.8, 4.85, -2.4), 34);
    if (u > tc) { tint('#ff0018', 0.16 * (Math.floor(u * 6) % 2)); bigText('ERROR!', W_OUT / 2, 420, seg(u, tc, tc + 0.3), '#ff3b3b', 150, 0.04); }
  };
  SH[28] = (u, d, S) => {
    P.stalls.visible = true; if (u > w(S, 'whole')) { traffic(); parkLife(); }
    const tw2 = w(S, 'whole');
    stallSpots.forEach(([x, z], i) => { if (i >= 30) return; const c = npcs[i % 30]; const s = put(c, V(x, 0.3, z + (z > 0 ? 2.0 : -2.2)), z > 0 ? Math.PI : 0); s.expr = 'happy'; s.armL = [-1.2 + Math.sin(T * 12 + i) * 0.3, 0]; s.armR = [-1.2 - Math.sin(T * 12 + i) * 0.3, 0]; });
    for (let i = 18; i < 30; i++) { const c = npcs[i]; const s = put(c, V(-40 + (i - 18) * 7, 0.32, -15 + (i % 2) * 2), Math.PI * (i % 2)); s.expr = 'happy'; s.armL = [-1.2, 0]; s.armR = [-1.2 + Math.sin(T * 10 + i) * 0.4, 0]; }
    const l = put(C.leo, V(-7, 0.32, -4.5), 0.4); l.expr = 'happy'; l.armR = [-2.8, 0.3];
    if (u < tw2) camLerp([V(-4, 4.4, 2.0), V(-18, 3.2, 9.5), 48], [V(-5.5, 4.6, 2.2), V(-20, 3.2, 9.5), 46], ease(u / tw2));
    else camLerp([V(-5.5, 4.6, 2.2), V(-20, 3.2, 9.5), 46], [V(40, 85, 70), V(-5, 0, -5), 50], ease(seg(u, tw2, d)));
  };
  SH[29] = (u, d, S) => {
    const m = put(C.mayor, V(0, 0.32, -18), 0); m.expr = 'worried'; m.armR = [-0.7, 0.2]; m.armL = [-0.7, 0.2]; m.headPitch = 0.3;
    P.tumble.visible = true; P.tumble.position.set(lerp(-22, 22, u / d), 1.4 + Math.abs(Math.sin(u * 5)) * 0.8, -12); P.tumble.rotation.z = -u * 6;
    camLerp([V(0, 3.4, -3), V(0, 4.6, -18), 46], [V(0, 3.6, -5), V(0, 4.8, -18), 44], ease(u / d));
    pill('0 CLOCKS', W_OUT / 2, 380, seg(u, 0.25, 0.6), '#6b7280', '#fff', 84);
  };
  SH[30] = (u, d, S) => {
    const t4 = w(S, 'day', 1);
    const late = u > t4;
    const m = put(C.mayor, V(0, 0.32, -18), 0);
    m.old = late ? 0.85 : 0.4; m.cane = late; m.expr = late ? 'worried' : 'shock';
    if (!late) { m.armR = [-2.6, 0.2]; m.headPitch = -0.1; }
    camSet(late ? V(0.6, 5.2, -11.2) : V(-0.5, 5.4, -10.2), V(0, 4.6, -18), late ? 38 : 42);
    card(late ? 'DAY 4' : 'DAY 1', seg(u, late ? t4 : 0, (late ? t4 : 0) + 0.3), 330, '#111', '#ffe14d', 110);
    tint('#ffffff', 0.7 * (1 - seg(u, t4, t4 + 0.1)) * (late ? 1 : 0));
  };
  SH[31] = (u, d, S) => {
    crowdWalk(0, 10, { xr: [-25, 35] });
    const m = put(C.mayor, V(5, 0.32, -6.5), 0.4); m.old = 1; m.hunch = 0.3; m.expr = 'cry'; m.armL = [-1.55, -0.25]; m.armR = [-1.55, -0.25];
    attach(P.sign, C.mayor.upper, 0, 1.3, 2.1, 0.0, 0, Math.sin(T * 6) * 0.05);
    camLerp([V(10, 10.5, 4), V(5, 2.6, -6.5), 46], [V(9, 9.8, 3), V(5, 2.8, -6.5), 44], ease(u / d));
  };
  SH[32] = (u, d, S) => {
    const ty = put(C.tyler, V(25, 0.8, -12.2), 0); sit(C.tyler); ty.old = 1; ty.hunch = 0.2; ty.expr = 'smug';
    const sh = seg(u, 0.1, 0.35) * (1 - seg(u, 1.3, 1.6));
    ty.armL = [-0.4 * sh, 1.2 * sh]; ty.armR = [-0.4 * sh, 1.2 * sh]; ty.headRoll = 0.15 * sh;
    const m = put(C.mayor, V(19.5, 0.32, -8), 2.2); m.old = 1; m.hunch = 0.3; m.expr = 'cry';
    camLerp([V(27, 5.4, 0), V(24.8, 3.4, -12), 42], [V(26.6, 5.2, -1.5), V(24.8, 3.5, -12), 40], ease(u / d));
  };
  // porch scenes
  const porchDad = (expr = 'sad') => {
    const s = put(C.dad, V(-31, 1.03, 20.0), Math.PI); sit(C.dad); s.old = 1; s.expr = expr; s.hunch = 0.25;
    const rock = Math.sin(T * 2.2) * 0.06; W.chair.rotation.x = rock; C.dad.group.rotation.x = rock; return s;
  };
  SH[33] = (u, d, S) => {
    mood('sunset');
    porchDad('sad');
    const k = seg(u, 0, d * 0.72);
    const l = put(C.leo, V(lerp(-40, -34.0, k), 0.8, lerp(18.2, 18.8, k)), lerp(1.47, 1.17, seg(u, d * 0.62, d * 0.8)));
    // stride locked to distance travelled, so feet never slide; legs settle only once he has stopped
    l.walk = k * 6.0 * 1.25 * 2; l.walkAmt = 1 - seg(u, d * 0.66, d * 0.72); l.expr = 'sad';
    camLerp([V(-32.6, 4.6, 6.0), V(-32.6, 3.6, 19.5), 56], [V(-32.6, 4.5, 7.5), V(-32.6, 3.7, 19.5), 54], ease(u / d));
  };
  SH[34] = (u, d, S) => {
    const t2 = w(S, 'took'), t3 = w(S, 'cost');
    if (u < t2) {
      mood('day');
      const l = put(C.leo, sp(-24.5, 0, -2.6), 0.45); l.expr = 'determined'; l.armR = [-1.2 + Math.sin(u * 20) * 0.2, -0.2]; l.armL = [-1.2, -0.3];
      attach(P.bowl, C.leo.handL, 0.3, -0.2, 0.7); attach(P.spoon, C.leo.handR, 0, -0.2, 0.5, 1.3, 0, 0);
      P.mess.visible = true; P.mess.position.copy(sp(-25, 3.7, -5.4)); P.mess.scale.setScalar(seg(u, 0, t2));
      camSet(sp(-21.8, 6.6, 3.2), sp(-24.6, 4.0, -4.6), 44);
    } else if (u < t3) {
      mood('day');
      const l = put(C.leo, sp(-24.5, 0, -2.0), 0.2); l.expr = 'happy'; l.armR = [-2.5, 0.15]; l.armL = [-0.3, 0.3];
      attach(P.cone2, C.leo.handR, 0, -0.4, 0.2, -Math.PI + 0.5, 0, 0); attach(P.splats, C.leo.upper, 0, -0.8, 0);
      P.mess.visible = true; P.mess.position.copy(sp(-25, 3.7, -5.4)); P.mess.scale.setScalar(1.3);
      camSet(sp(-23.5, 5.0, 4.4), sp(-24.5, 4.6, -2), 38);
      card('3 HOURS LATER...', seg(u, t2, t2 + 0.3), 300, '#ff7ab8', '#ffffff', 84);
      tint('#ffffff', 0.7 * (1 - seg(u, t2, t2 + 0.1)));
    } else {
      mood('sunset');
      const s = porchDad('shock'); s.headYaw = -0.5;
      const l = put(C.leo, V(-33.6, 0.8, 18.4), Math.PI / 2 + 0.5); l.expr = 'happy'; l.armR = [-1.4, 0];
      attach(P.cone2, C.leo.handR, 0, -0.4, 0.2, -Math.PI + 1.6, 0, 0);
      camSet(V(-31, 6.0, 9.5), V(-32, 4.0, 19.2), 46);
      const [x, y] = toScreen(V(-29.3, 5.2, 18.6));
      pill('-0 MIN', W_OUT / 2, 330, seg(u, t3 + 0.1, t3 + 0.5), '#22b04a', '#fff', 84);
    }
  };
  SH[35] = (u, d, S) => {
    mood('sunset');
    const s = porchDad(u < 0.15 ? 'shock' : 'happy'); s.armR = [-1.9, -0.25];
    attach(P.cone2, C.dad.handR, 0, -0.35, 0.2, -Math.PI + 0.2, 0, 0);
    const l = put(C.leo, V(-33.7, 0.8, 18.9), Math.PI / 2 + 0.4); l.expr = 'happy'; l.armL = [-1.4 * seg(u, 0.9, 1.3), 0]; l.armR = [-1.4 * seg(u, 0.9, 1.3), 0];
    const k = ease(seg(u, 0.9, d - 0.3));
    camLerp([V(-30.6, 4.7, 13.6), V(-30.6, 4.1, 20.0), 40], [V(-16, 16, -6), V(-29, 3, 18), 46], k);
    if (u > 1.1) for (let i = 0; i < 4; i++) sparkle(200 + i * 230, 300 + Math.sin(T * 2 + i) * 40, 24, T + i);
    tint('#000000', seg(u, d - 0.9, d - 0.1));
  };

  // ---------- captions ----------
  const SPEAKER = { TYLER: ['TYLER', '#ffd23b', C.tyler], DAD: ['DAD', '#4f8bff', C.dad], MAYOR: ['MAYOR', '#a46bff', C.mayor], MAYOR_OLD: ['MAYOR', '#a46bff', C.mayor], MOM: ['MOM', '#ff5c9a', C.mom], GRANDMA: ['GRANDMA', '#b98cff', C.gran] };
  const chunks = timing.shots.map((S) => {
    const out2 = []; let cur = null;
    S.words.forEach((x, i) => {
      const clean = x.w.replace(/[.,:;]+$/g, '').replace(/\.\.\./g, '');
      const key = clean.toLowerCase().replace(/[^a-z0-9'-]/g, '');
      const word = { t: clean.toUpperCase(), hl: S.hl.includes(key) };
      const brk = /[.,?!:]$/.test(x.w) || /\.\.\.$/.test(x.w);
      if (!cur || cur.words.length >= 2 || (cur.len + clean.length > 11)) { cur = { s: x.s, words: [], len: 0, e: x.e }; out2.push(cur); }
      cur.words.push(word); cur.len += clean.length; cur.e = x.e;
      if (brk) cur = null;
    });
    out2.forEach((c, i) => { c.end = i + 1 < out2.length ? out2[i + 1].s : Math.min(S.start + S.dur, c.e + 0.35); });
    return out2;
  });
  const drawCaption = (si, t) => {
    const S = timing.shots[si];
    const c = chunks[si].find((c2) => t >= c2.s - 0.02 && t < c2.end);
    if (!c) return;
    const age = t - c.s; const pop = 1 + 0.22 * Math.max(0, 1 - age / 0.1);
    const size = 128, y = H_OUT * 0.70;
    X.save(); X.font = `${size}px "Luckiest Guy"`; X.textBaseline = 'middle'; X.lineJoin = 'round';
    const parts = c.words.map((wd) => ({ ...wd, w: X.measureText(wd.t).width }));
    const gap = 34; const total = parts.reduce((a, p2) => a + p2.w, 0) + gap * (parts.length - 1);
    const sc = Math.min(pop, (W_OUT - 100) / total * 1);
    X.translate(W_OUT / 2, y); X.scale(sc, sc);
    let x = -total / 2;
    for (const p2 of parts) {
      X.lineWidth = 26; X.strokeStyle = '#000'; X.strokeText(p2.t, x, 6);
      X.fillStyle = p2.hl ? '#ffe14d' : '#ffffff'; X.fillText(p2.t, x, 0); x += p2.w + gap;
    }
    X.restore();
    const sp2 = SPEAKER[S.who];
    if (sp2) {
      X.save(); X.font = '58px "Luckiest Guy"'; const tw = X.measureText(sp2[0]).width;
      X.fillStyle = sp2[1]; roundRect(X, W_OUT / 2 - tw / 2 - 30, y - 175, tw + 60, 78, 39); X.fill(); X.lineWidth = 6; X.strokeStyle = '#fff'; X.stroke();
      X.fillStyle = '#fff'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(sp2[0], W_OUT / 2, y - 132); X.restore();
    }
  };

  // ---------- frame ----------
  const shots = timing.shots;
  const ticking = (t) => { /* idle clock motion */ setClockHands(W.bigClock, t * 0.02); };
  async function renderFrame(t) {
    T = t; shake = 0; OV = [];
    let si = shots.findIndex((S) => t >= S.start && t < S.start + S.dur); if (si < 0) si = shots.length - 1;
    const S = shots[si]; const u = t - S.start;
    // reset dynamic state
    used.clear(); allChars.forEach((c) => { c.group.visible = false; c.reset(); c.group.rotation.set(0, 0, 0); c.legL.visible = c.legR.visible = true; });
    dynamic.forEach((o) => (o.visible = false)); holdables.forEach((o) => { o.visible = false; });
    W.drawer.position.z = 0.2; W.bread.scale.setScalar(1); W.shirtMade.scale.setScalar(1); W.tmDoorL.position.x = -1.5; W.tmDoorR.position.x = 1.5; W.chair.rotation.x = 0;
    W.setScreen('READY'); ticking(t); mood('day'); W.creekTex.offset.x = -t * 0.12;
    SH[S.id](u, S.dur, S);
    // lip flap for side characters
    const sp2 = SPEAKER[S.who];
    if (sp2 && t >= S.vo_start && t < S.vo_start + S.vo_dur) { const e = S.env[Math.floor((t - S.vo_start) * 60)] || 0; sp2[2].s.talk = e > 0.22 ? 'open' : false; }
    used.forEach((c) => { const legs = [c.legL.rotation.x, c.legR.rotation.x]; c.apply(t); if (legs[0] < -1) { c.legL.rotation.x = legs[0]; c.legR.rotation.x = legs[1]; } });
    // camera shake
    if (shake > 0) { cam.position.x += (rnd(t * 60) - 0.5) * shake * 2; cam.position.y += (rnd(t * 60 + 9) - 0.5) * shake * 2; }
    // sun follows the action
    const tgt = cam.userData.target || V(0, 0, 0);
    const dist = cam.position.distanceTo(tgt);
    const ext = clamp(dist * 1.2, 25, 170);
    sun.position.set(tgt.x + 40, tgt.y + 70, tgt.z + 35); sun.target.position.copy(tgt);
    const sc2 = sun.shadow.camera; sc2.left = sc2.bottom = -ext; sc2.right = sc2.top = ext; sc2.near = 1; sc2.far = 300; sc2.updateProjectionMatrix();
    renderer.render(scene, cam);
    X.drawImage(glc, 0, 0, W_OUT, H_OUT);
    // vignette
    const vg = X.createRadialGradient(W_OUT / 2, H_OUT / 2, H_OUT * 0.35, W_OUT / 2, H_OUT / 2, H_OUT * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.28)'); X.fillStyle = vg; X.fillRect(0, 0, W_OUT, H_OUT);
    OV.forEach((f) => f());
    drawCaption(si, t);
  }
  return { renderFrame, out };
}
