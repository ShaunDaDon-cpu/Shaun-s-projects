// "Mog Battles": deterministic renderer, window.renderFrame(t) draws the frame at time t.
import * as THREE from 'three';
import { Char, box, cyl, sphere, mat, canvasTex, plane, signTex, roundRect, clamp, lerp, ease, easeOut, easeBack, seg, rnd, faceTex } from './kit.js';
import { buildWorld } from './world.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const W_OUT = 1080, H_OUT = 1920;
const RS = parseFloat(new URLSearchParams(location.search).get('rs') || '0.75');
const CC0 = ['building_a', 'building_b', 'building_c', 'building_d', 'building_e', 'building_f', 'building_g', 'building_h', 'skyscraper_a', 'skyscraper_b', 'skyscraper_c', 'sedan', 'sedan_sports', 'suv', 'taxi', 'van', 'hatchback_sports', 'delivery_van', 'police_car', 'bush_large', 'fence'];
async function loadCC0() {
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const A = {}; await Promise.all(CC0.map(async (n) => { A[n] = (await L.loadAsync(`assets/cc0/${n}.glb`)).scene; }));
  return A;
}
const ARENA = new THREE.Vector3(0, 0.32, -14);   // stage centre on the plaza
const CAF = new THREE.Vector3(900, 0, 0);       // school cafeteria
const BAR = new THREE.Vector3(800, 0, 0);       // barber shop
const ROOM = new THREE.Vector3(1000, 0, 0);     // Jay's bedroom
const GYM = new THREE.Vector3(-100, 0.3, -2);   // Muscle Beach outdoor gym

export async function init(timing) {
  const glc = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(Math.round(W_OUT * RS), Math.round(H_OUT * RS), false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
  const out = document.createElement('canvas'); out.width = W_OUT; out.height = H_OUT; document.body.appendChild(out);
  const X = out.getContext('2d');
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(50, W_OUT / H_OUT, 0.1, 1200);
  const hemi = new THREE.HemisphereLight('#d6ecff', '#8ccf7a', 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e0', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const W = buildWorld(scene, await loadCC0(), { theme: 'beach' });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ar = (x, y, z) => V(ARENA.x + x, ARENA.y + y, ARENA.z + z);
  const cf = (x, y, z) => V(CAF.x + x, y, CAF.z + z);
  const bb = (x, y, z) => V(BAR.x + x, y, BAR.z + z);
  const rm = (x, y, z) => V(ROOM.x + x, y, ROOM.z + z);
  const gy = (x, y, z) => V(GYM.x + x, GYM.y + y, GYM.z + z);

  // ---------------- cast ----------------
  const jayLook = { skin: '#8d5524', shirt: '#3b7bff', decal: 'hoodie', pants: '#4a4a5a', hairColor: '#120c08', shoes: '#ff4d4d', expr: 'smile' };
  const C = {
    jay: new Char({ ...jayLook, hair: 'messy' }),
    jayCut: new Char({ ...jayLook, hair: 'bowl', backpack: '#ffb703' }),
    marlax: new Char({ skin: '#c98b5e', shirt: '#9c4a24', decal: 'sweater', pants: '#2a2420', hair: 'crop', hairColor: '#f1ece0', shoes: '#f4f4f4', silverCross: true, earrings: true, faceStyle: 'chisel', eyeColor: '#2fae6a', expr: 'neutral' }),
    marlaxShades: new Char({ skin: '#c98b5e', shirt: '#9c4a24', decal: 'sweater', pants: '#2a2420', hair: 'crop', hairColor: '#f1ece0', shoes: '#f4f4f4', silverCross: true, earrings: true, faceStyle: 'chisel', eyeColor: '#2fae6a', roundShades: true, expr: 'grin' }),
    duelA: new Char({ skin: '#f6d2b8', shirt: '#1a1a1e', pants: '#2a2a30', hair: 'wavy', hairColor: '#241812', shoes: '#f4f4f4', faceStyle: 'chisel', eyeColor: '#6fa8dc', faceExtras: 'stubble', expr: 'neutral' }),
    duelB: new Char({ skin: '#82522f', shirt: '#f4f4f4', pants: '#2a2a30', hair: 'lineup', hairColor: '#0f0a07', shoes: '#f4f4f4', faceStyle: 'chisel', eyeColor: '#b47a2c', expr: 'neutral' }),
    jayStone: new Char({ skin: '#e2e2e2', shirt: '#cfcfcf', decal: 'hoodie', pants: '#bdbdbd', hair: 'messy', hairColor: '#a8a8a8', shoes: '#a8a8a8', expr: 'shock' }),
    ref: new Char({ skin: '#f1c27d', shirt: '#ffffff', decal: 'stripes', pants: '#111111', hair: 'buzz', hairColor: '#3a2a1a', shoes: '#111', cap: '#111111', expr: 'determined' }),
    barber: new Char({ skin: '#e0ac69', shirt: '#ffffff', decal: 'apron', pants: '#2f2f38', hair: 'slick', hairColor: '#151515', shoes: '#111', mustache: '#151515', expr: 'smug' }),
    mullet: new Char({ skin: '#ffdbac', shirt: '#ff4fa0', decal: 'star', pants: '#2d3a6a', hair: 'mullet', hairColor: '#e8c34a', shoes: '#fff', expr: 'smug' }),
    teacher: new Char({ skin: '#f5d0a9', shirt: '#a8d4ff', decal: 'vest', pants: '#5a4a3a', hair: 'side', hairColor: '#8a8a8a', shoes: '#5a3a22', glasses: true, expr: 'smug' }),
    loser: new Char({ skin: '#c68642', shirt: '#ffffff', decal: 'text:LOSER', pants: '#2d3a6a', hair: 'spiky', hairColor: '#2b1a10', shoes: '#222', expr: 'sad' }),
    winner: new Char({ skin: '#ffdbac', shirt: '#ffd23b', decal: 'star', pants: '#222', hair: 'slick', hairColor: '#b5522a', shoes: '#fff', shades: true, expr: 'smug' }),
    buff: new Char({ skin: '#c68642', shirt: '#ff3b3b', sleeves: false, pants: '#1f2a44', hair: 'buzz', hairColor: '#151515', shoes: '#fff', shades: true, expr: 'grin' }),
    boom: new Char({ skin: '#5c3a21', shirt: '#20c9b0', decal: 'hoodie', pants: '#222', hair: 'fade', hairColor: '#120c08', shoes: '#fff', cap: '#ff4d4d', capBack: true, expr: 'happy' }),
  };
  const shirts = ['#2bbd4b', '#ff4fa0', '#3bb4ff', '#ffd23b', '#a35bff', '#ff6b3b', '#20c9b0', '#e8e8e8', '#ff3b3b', '#5b6bff'];
  const pants = ['#2d3a6a', '#333', '#5a3a22', '#1f4d2b', '#4a4a5a'];
  const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#5c3a21'];
  const hairs = ['messy', 'spiky', 'long', 'slick', 'buzz', 'bun', 'fade', 'afro', 'twists'];
  const hairCols = ['#2b1a10', '#5a3418', '#e8c34a', '#151515', '#b5522a', '#7a4a25'];
  const npcs = [];
  for (let i = 0; i < 40; i++) npcs.push(new Char({ skin: skins[i % 6], shirt: shirts[i % 10], pants: pants[i % 5], hair: hairs[(i * 7) % 9], hairColor: hairCols[(i * 5) % 6], shoes: '#222', decal: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'hoodie' : null, expr: ['smile', 'happy', 'grin', 'smile'][i % 4] }));
  const allChars = [...Object.values(C), ...npcs];
  allChars.forEach((c) => scene.add(c.group));

  // ---------------- the cat (hairless, very smug) ----------------
  const catFace = (kind) => canvasTex(256, 220, (g, w, h) => {
    g.strokeStyle = 'rgba(150,90,80,0.55)'; g.lineWidth = 5; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(w * 0.3, h * 0.14 + i * 11); g.quadraticCurveTo(w * 0.5, h * 0.08 + i * 11, w * 0.7, h * 0.14 + i * 11); g.stroke(); }
    const eye = (x, closed) => {
      if (closed) { g.strokeStyle = '#1a1a1a'; g.lineWidth = 8; g.beginPath(); g.arc(x, h * 0.48, 22, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); return; }
      g.fillStyle = '#d8e85a'; g.beginPath(); g.ellipse(x, h * 0.46, 30, kind === 'smug' ? 16 : 24, 0, 0, 7); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.ellipse(x, h * 0.46, 7, kind === 'smug' ? 14 : 21, 0, 0, 7); g.fill();
      g.strokeStyle = '#2a1a1a'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 32, h * 0.4 - (kind === 'smug' ? 2 : 10)); g.lineTo(x + 32, h * 0.4 - (kind === 'smug' ? 6 : 12)); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 8, h * 0.42, 5, 0, 7); g.fill();
    };
    eye(w * 0.3, false); eye(w * 0.7, kind === 'wink');
    g.fillStyle = '#e56b7b'; g.beginPath(); g.moveTo(w * 0.46, h * 0.64); g.lineTo(w * 0.54, h * 0.64); g.lineTo(w * 0.5, h * 0.7); g.fill();
    g.strokeStyle = '#3a2020'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.5, h * 0.7); g.quadraticCurveTo(w * 0.44, h * 0.8, w * 0.38, h * 0.74); g.moveTo(w * 0.5, h * 0.7); g.quadraticCurveTo(w * 0.56, h * 0.8, w * 0.62, h * 0.74); g.stroke();
    g.strokeStyle = 'rgba(60,40,40,0.7)'; g.lineWidth = 3; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(w * 0.5 + s * 40, h * 0.7 + i * 6); g.lineTo(w * 0.5 + s * 110, h * 0.64 + i * 14); g.stroke(); }
  });
  // cougar-style glare for the ending: heavy slanted lids, narrowed yellow eyes, furrowed brow, white muzzle
  const menaceFace = () => canvasTex(256, 220, (g, w, h) => {
    const mz = g.createRadialGradient(w * 0.5, h * 0.8, 8, w * 0.5, h * 0.8, 80); mz.addColorStop(0, 'rgba(255,255,255,0.95)'); mz.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = mz; g.beginPath(); g.ellipse(w * 0.5, h * 0.8, 78, 46, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(70,40,30,0.75)'; g.lineCap = 'round'; g.lineWidth = 6; g.beginPath(); g.moveTo(w * 0.47, h * 0.06); g.quadraticCurveTo(w * 0.44, h * 0.22, w * 0.46, h * 0.33); g.moveTo(w * 0.53, h * 0.06); g.quadraticCurveTo(w * 0.56, h * 0.22, w * 0.54, h * 0.33); g.stroke();
    for (const sd of [-1, 1]) {
      const x = w * 0.5 + sd * w * 0.2, y = h * 0.44;
      g.save(); g.beginPath(); g.moveTo(x - sd * 34, y + 6); g.quadraticCurveTo(x, y - 10, x + sd * 34, y - 8); g.quadraticCurveTo(x, y + 18, x - sd * 34, y + 6); g.closePath(); g.fillStyle = '#e6e46a'; g.fill(); g.clip();
      g.fillStyle = '#c2b83a'; g.beginPath(); g.arc(x, y + 4, 14, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.ellipse(x, y + 3, 4, 10, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 5, y - 1, 3, 0, 7); g.fill(); g.restore();
      g.strokeStyle = '#1b1210'; g.lineWidth = 9; g.beginPath(); g.moveTo(x - sd * 40, y + 10); g.quadraticCurveTo(x, y - 12, x + sd * 38, y - 10); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(x - sd * 30, y + 12); g.quadraticCurveTo(x, y + 20, x + sd * 30, y + 2); g.stroke();
      g.strokeStyle = 'rgba(60,35,25,0.8)'; g.lineWidth = 8; g.beginPath(); g.moveTo(x - sd * 38, y - 4); g.lineTo(x + sd * 36, y - 26); g.stroke();
    }
    g.fillStyle = '#e8828a'; g.strokeStyle = '#5a2a2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(w * 0.42, h * 0.62); g.lineTo(w * 0.58, h * 0.62); g.lineTo(w * 0.5, h * 0.73); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#3a2020'; g.lineWidth = 4; g.beginPath(); g.moveTo(w * 0.5, h * 0.73); g.lineTo(w * 0.5, h * 0.8); g.moveTo(w * 0.42, h * 0.84); g.quadraticCurveTo(w * 0.5, h * 0.8, w * 0.58, h * 0.84); g.stroke();
    g.strokeStyle = 'rgba(245,245,245,0.9)'; g.lineWidth = 2.5; for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(w * 0.5 + sd * 34, h * 0.76 + i * 5); g.lineTo(w * 0.5 + sd * 128, h * 0.66 + i * 16); g.stroke(); }
  });
  const CAT_FACES = { neutral: catFace('neutral'), smug: catFace('smug'), wink: catFace('wink'), menace: menaceFace() };
  function makeCat() {
    const g = new THREE.Group(); const skin = mat('#e8b4a4', { roughness: 0.55 }), pink = mat('#f0a0a8');
    g.add(box(1.0, 0.95, 1.9, skin, 0, 1.15, 0, 0.35));
    const legs = []; for (const [x, z] of [[-0.32, 0.65], [0.32, 0.65], [-0.32, -0.65], [0.32, -0.65]]) { const l = new THREE.Group(); l.position.set(x, 0.9, z); l.add(box(0.3, 0.95, 0.3, skin, 0, -0.45, 0, 0.12)); g.add(l); legs.push(l); }
    const head = new THREE.Group(); head.position.set(0, 1.85, 1.0); g.add(head);
    head.add(box(1.25, 1.05, 1.0, skin, 0, 0, 0, 0.3));
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.75, 4), skin); e.position.set(s * 0.38, 0.78, -0.05); e.rotation.set(0, Math.PI / 4, s * -0.25); head.add(e); const ei = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.5, 4), pink); ei.position.set(s * 0.38, 0.74, 0.07); ei.rotation.set(0, Math.PI / 4, s * -0.25); head.add(ei); }
    const fm = new THREE.MeshBasicMaterial({ map: CAT_FACES.smug, transparent: true }); fm.toneMapped = false;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.99), fm); face.position.z = 0.505; head.add(face);
    const shades = new THREE.Group();
    { const lensT = canvasTex(128, 96, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a2f45'); gr.addColorStop(0.55, '#07080c'); gr.addColorStop(1, '#1a2238'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(w * 0.12, h * 0.15); g.lineTo(w * 0.42, h * 0.15); g.lineTo(w * 0.22, h * 0.7); g.lineTo(w * 0.06, h * 0.7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(w * 0.5, h * 0.2, w * 0.08, h * 0.4); });
      const lensShape = new THREE.Shape(); lensShape.moveTo(-0.3, 0.17); lensShape.lineTo(0.3, 0.17); lensShape.quadraticCurveTo(0.33, -0.05, 0.18, -0.19); lensShape.quadraticCurveTo(0, -0.24, -0.2, -0.17); lensShape.quadraticCurveTo(-0.33, -0.05, -0.3, 0.17);
      const lensGeo = new THREE.ShapeGeometry(lensShape); const uv = lensGeo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) + 0.33) / 0.66, (uv.getY(k) + 0.24) / 0.41);
      const frameM = mat('#111111', { metalness: 0.5, roughness: 0.25 });
      for (const sx of [-0.31, 0.31]) { const L = new THREE.Mesh(lensGeo, new THREE.MeshStandardMaterial({ map: lensT, metalness: 0.7, roughness: 0.08 })); L.position.set(sx, 0.08, 0.56); shades.add(L); const rim = new THREE.Mesh(new THREE.ShapeGeometry(lensShape), frameM); rim.scale.set(1.12, 1.15, 1); rim.position.set(sx, 0.08, 0.552); shades.add(rim); }
      shades.add(box(1.32, 0.08, 0.06, frameM, 0, 0.24, 0.56, 0.02), box(0.16, 0.05, 0.05, frameM, 0, 0.15, 0.57, 0.01));
      for (const sx of [-1, 1]) shades.add(box(0.05, 0.06, 0.7, frameM, sx * 0.64, 0.2, 0.22, 0.01)); }
    head.add(shades);
    const tail = new THREE.Group(); tail.position.set(0, 1.35, -0.95); const t1 = cyl(0.09, 0.12, 1.0, skin, 0, 0.45, -0.1, 8); t1.rotation.x = -0.5; tail.add(t1); const t2 = cyl(0.06, 0.09, 0.8, skin, 0, 1.05, -0.05, 8); t2.rotation.x = 0.5; tail.add(t2); g.add(tail);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(g);
    return { g, legs, head, fm, shades, tail };
  }
  const cat = makeCat();
  const catPose = (p, yaw, opts = {}) => {
    cat.g.visible = true; cat.g.position.copy(p); cat.g.rotation.set(0, yaw, 0); cat.g.scale.setScalar(opts.scale || 1.25);
    const wph = opts.walk || 0, wa = opts.walkAmt || 0; cat.legs.forEach((l, i) => { l.rotation.x = Math.sin(wph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 * wa; });
    cat.head.rotation.set(opts.pitch || -0.05, opts.headYaw || 0, 0); cat.tail.rotation.z = Math.sin(T * 3) * 0.3;
    cat.fm.map = CAT_FACES[opts.face || 'smug']; cat.shades.visible = !!opts.shades; cat.shades.position.set(0, 0, 0); cat.shades.rotation.set(0, 0, 0);
  };

  // ---------------- props ----------------
  const P = {};
  const dynamic = [];
  const prop = (o, k) => { scene.add(o); o.visible = false; dynamic.push(o); if (k) P[k] = o; return o; };
  const holdables = [];
  const hold = (o, k) => { o.visible = false; holdables.push(o); P[k] = o; return o; };
  // arena: stage, banner arch, spotlights, rope posts
  const arena = new THREE.Group(); arena.position.copy(ARENA); prop(arena, 'arena');
  arena.add(cyl(6.5, 6.8, 0.6, '#7b2bd1', 0, 0.3, 0, 40), cyl(6.0, 6.0, 0.05, '#ffd23b', 0, 0.62, 0, 40), cyl(3.0, 3.0, 0.06, '#ffffff', 0, 0.64, 0, 40));
  const vsT = canvasTex(256, 256, (g, w) => { g.fillStyle = '#ff3b6b'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill(); g.font = '150px "Luckiest Guy"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('VS', w / 2, w / 2 + 10); });
  const vsDisc = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), new THREE.MeshStandardMaterial({ map: vsT })); vsDisc.rotation.x = -Math.PI / 2; vsDisc.position.y = 0.68; arena.add(vsDisc);
  for (const sx of [-8, 8]) arena.add(box(1.4, 10, 1.4, '#ffd23b', sx, 5, -6.5, 0.2, { metalness: 0.4, roughness: 0.3 }));
  const banner = plane(15, 3.2, signTex('MOG BATTLES', '#7b2bd1', '#ffe14d', 1024, 220, 'Luckiest Guy', '#3a0d73'), { glow: 0.4 }); banner.position.set(0, 9.0, -6.4); arena.add(banner);
  arena.add(box(17.4, 0.6, 1.0, '#ffd23b', 0, 10.9, -6.5, 0.1));
  for (let i = 0; i < 12; i++) arena.add(sphere(0.25, mat(i % 2 ? '#ffffff' : '#ff4fa0', { emissive: i % 2 ? '#ffffff' : '#ff4fa0', emissiveIntensity: 0.8 }), -7.2 + i * 1.3, 10.9, -5.9));
  for (const sx of [-9, 9]) { arena.add(cyl(0.2, 0.25, 9, '#333', sx, 4.5, -4)); const lamp = box(1.2, 1.0, 1.2, mat('#fff7c8', { emissive: '#fff2a0', emissiveIntensity: 1.2 }), sx, 9.2, -4, 0.2); arena.add(lamp); const beam = new THREE.Mesh(new THREE.ConeGeometry(3.5, 10, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#fff6c0', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })); beam.position.set(sx * 0.55, 4.6, -2); beam.rotation.z = sx > 0 ? -0.55 : 0.55; arena.add(beam); }
  // velvet rope along the aisle
  for (let z = 1; z <= 9; z += 2.6) for (const sx of [-2.4, 2.4]) arena.add(cyl(0.12, 0.18, 1.6, '#ffd23b', sx, 0.8, 6.5 + z * 0.3 + z));
  for (const sx of [-2.4, 2.4]) { const r = cyl(0.07, 0.07, 9, '#c1121f', sx, 1.4, 12.2, 8); r.rotation.x = Math.PI / 2; arena.add(r); }

  // cafeteria
  const caf = new THREE.Group(); caf.position.copy(CAF); prop(caf, 'caf');
  { const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ map: (() => { const t = canvasTex(128, 128, (g, w) => { g.fillStyle = '#e9edf2'; g.fillRect(0, 0, w, w); g.fillStyle = '#cfd6df'; g.fillRect(0, 0, w / 2, w / 2); g.fillRect(w / 2, w / 2, w / 2, w / 2); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 8); return t; })() })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.02; fl.receiveShadow = true; caf.add(fl);
    caf.add(box(40, 12, 1, '#9fd3c7', 0, 6, -12, 0), box(1, 12, 30, '#9fd3c7', -18, 6, 0, 0), box(1, 12, 30, '#9fd3c7', 18, 6, 0, 0));
    const s1 = plane(14, 2.6, signTex('CAFETERIA', '#ff8a1f', '#ffffff', 1024, 190)); s1.position.set(0, 9.5, -11.45); caf.add(s1);
    const s2 = plane(8, 3, signTex("TODAY: MYSTERY MEAT", '#222', '#7dff7a', 1024, 380, 'Fredoka')); s2.position.set(-9, 6, -11.45); caf.add(s2);
    for (const z of [-6, 0, 6]) { caf.add(box(20, 0.35, 3, '#ffffff', 0, 2.9, z, 0.08), box(0.4, 2.8, 2.6, '#9aa3ad', -8, 1.4, z, 0), box(0.4, 2.8, 2.6, '#9aa3ad', 8, 1.4, z, 0)); for (const sd of [-1, 1]) caf.add(box(20, 0.3, 1.0, '#ff8a1f', 0, 1.8, z + sd * 2.1, 0.06)); for (let i = 0; i < 6; i++) caf.add(box(1.4, 0.15, 1.0, ['#3bb4ff', '#ff4fa0', '#ffd23b'][i % 3], -7.5 + i * 3, 3.15, z + (i % 2 ? 0.6 : -0.6), 0.04)); } }
  // barber shop
  const bar = new THREE.Group(); bar.position.copy(BAR); prop(bar, 'bar');
  { const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), new THREE.MeshStandardMaterial({ map: (() => { const t = canvasTex(128, 128, (g, w) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; g.fillRect(i * 32, j * 32, 32, 32); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 5); return t; })() })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.02; fl.receiveShadow = true; bar.add(fl);
    bar.add(box(30, 12, 1, '#7fc8ff', 0, 6, -7, 0), box(1, 12, 24, '#7fc8ff', -12, 6, 0, 0), box(1, 12, 24, '#7fc8ff', 12, 6, 0, 0));
    const mir = box(9, 5, 0.2, mat('#d8f1ff', { metalness: 0.6, roughness: 0.05, emissive: '#5a8aa0', emissiveIntensity: 0.25 }), 0, 6.2, -6.4, 0.05); bar.add(mir, box(9.6, 5.6, 0.15, '#ffd23b', 0, 6.2, -6.5, 0.05), box(10, 0.4, 1.6, '#ffffff', 0, 3.3, -5.9, 0.05));
    const nr = plane(4.4, 2.0, signTex('NO REFUNDS', '#e63946', '#ffffff', 768, 340)); nr.position.set(8.0, 7.2, -6.38); bar.add(nr, box(4.7, 2.3, 0.1, '#111', 8.0, 7.2, -6.45, 0.03));
    const poleT = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = -h; y < h * 2; y += 48) { g.fillStyle = '#e63946'; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 40); g.lineTo(w, y + 56); g.lineTo(0, y + 16); g.fill(); g.fillStyle = '#1d5fd6'; g.beginPath(); g.moveTo(0, y + 24); g.lineTo(w, y + 64); g.lineTo(w, y + 76); g.lineTo(0, y + 36); g.fill(); } });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.2, 20), new THREE.MeshStandardMaterial({ map: poleT })); pole.position.set(-8, 6, -6.2); bar.add(pole); W.barberPole = pole;
    for (let i = 0; i < 26; i++) { const h = box(0.25, 0.04, 0.08, '#120c08', -1.5 + rnd(i) * 3, 0.06, -1 + rnd(i + 5) * 2.4, 0); h.rotation.y = rnd(i + 9) * 3; bar.add(h); } }
  // Jay's bedroom
  const room = new THREE.Group(); room.position.copy(ROOM); prop(room, 'room');
  { const fl = new THREE.Mesh(new THREE.PlaneGeometry(24, 20), new THREE.MeshStandardMaterial({ map: (() => { const t = canvasTex(128, 128, (g, w) => { g.fillStyle = '#d8a46a'; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < w; y += 16) g.fillRect(0, y, w, 2); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t; })() })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.02; fl.receiveShadow = true; room.add(fl);
    room.add(box(24, 12, 1, '#5b8cff', 0, 6, -8, 0), box(1, 12, 20, '#5b8cff', -11, 6, 0, 0), box(1, 12, 20, '#5b8cff', 11, 6, 0, 0));
    const rug = new THREE.Mesh(new THREE.CircleGeometry(4, 32), mat('#ffd23b')); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.05, 0); room.add(rug);
    const wv = plane(6, 4, canvasTex(300, 200, (g, w, h) => { g.fillStyle = '#7cc8ff'; g.fillRect(0, 0, w, h * 0.55); g.fillStyle = '#2f9be6'; g.fillRect(0, h * 0.55, w, h * 0.2); g.fillStyle = '#f3dba0'; g.fillRect(0, h * 0.75, w, h); g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(w * 0.8, h * 0.2, 20, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(w / 2 - 4, 0, 8, h); g.fillRect(0, h / 2 - 4, w, 8); }));
    wv.position.set(-1, 7, -7.45); room.add(wv, box(6.6, 4.6, 0.2, '#ffffff', -1, 7, -7.55, 0.05));
    const poster = (txt, bg, fg, x, y, r) => { const p2 = plane(3, 4, signTex(txt, bg, fg, 300, 400, 'Luckiest Guy')); p2.position.set(x, y, -7.45); p2.rotation.z = r; room.add(p2); };
    poster('GOALS', '#ff4fa0', '#fff', -7.5, 7.5, 0.05); poster('#1', '#7dff7a', '#1a3a6a', 7.6, 8.2, -0.06);
    room.add(box(6, 0.35, 2.6, '#8a5a32', 4, 3.2, -5.6, 0.05), box(0.3, 3.0, 2.4, '#6b3f1f', 1.3, 1.5, -5.6, 0), box(0.3, 3.0, 2.4, '#6b3f1f', 6.7, 1.5, -5.6, 0));
    room.add(cyl(0.3, 0.4, 0.2, '#333', 6.0, 3.5, -6.2, 10), cyl(0.06, 0.06, 1.6, '#333', 6.0, 4.3, -6.2, 6), box(0.9, 0.5, 0.6, mat('#fff6c2', { emissive: '#ffe9a0', emissiveIntensity: 0.8 }), 6.0, 5.1, -6.0, 0.15));
    room.add(box(2.2, 0.3, 2.2, '#e63946', 4, 2.0, -2.6, 0.05), box(2.2, 2.6, 0.3, '#e63946', 4, 3.3, -1.55, 0.05), cyl(0.15, 0.15, 1.9, '#333', 4, 0.95, -2.6, 8));
    room.add(box(5, 1.4, 8, '#ffffff', -6.6, 0.9, -3.2, 0.1), box(5.2, 0.5, 6, '#3bb4ff', -6.6, 1.8, -2.2, 0.2), box(3.6, 0.6, 1.6, '#ffffff', -6.6, 1.9, -6.4, 0.25), box(5, 3, 0.4, '#8a5a32', -6.6, 1.5, -7.4, 0.05));
    room.add(box(4, 0.25, 1, '#ffffff', 7.5, 4.2, -7.3, 0.03)); const ts = plane(3.6, 0.7, signTex('MY TROPHIES:', '#ffffff', '#1a3a6a', 512, 100)); ts.position.set(7.5, 4.8, -7.4); room.add(ts); }
  // Muscle Beach outdoor gym (part of the beach, always present)
  const gym = new THREE.Group(); gym.position.copy(GYM); scene.add(gym);
  { gym.add(box(16, 0.12, 9, '#3a3a44', 0, 0.06, 0, 0.02));
    const sgn = plane(10, 2, signTex('MUSCLE BEACH', '#ff3b3b', '#ffffff', 1024, 200)); sgn.position.set(0, 8.4, 4.1); sgn.rotation.y = Math.PI; gym.add(sgn, box(0.4, 9, 0.4, '#ffffff', -5.3, 4.5, 4.3, 0.05), box(0.4, 9, 0.4, '#ffffff', 5.3, 4.5, 4.3, 0.05), box(10.8, 2.4, 0.3, '#ffffff', 0, 8.4, 4.35, 0.05));
    gym.add(box(0.3, 7, 0.3, '#888', -7, 3.5, -2.5, 0.05), box(0.3, 7, 0.3, '#888', -7, 3.5, 2.5, 0.05), box(0.25, 0.25, 5.3, '#aaa', -7, 7, 0, 0.05));
    gym.add(box(1.6, 1.2, 4, '#222', 6.5, 0.7, 2.0, 0.1)); for (let i = 0; i < 4; i++) { const pl = cyl(0.7 - i * 0.08, 0.7 - i * 0.08, 0.25, '#e63946', 7.4, 0.8 + i * 0.3, -2.6, 16); gym.add(pl); } }
  const barbell = hold(new THREE.Group(), 'barbell'); { const bar = cyl(0.12, 0.12, 7, '#cccccc', 0, 0, 0, 10); bar.rotation.z = Math.PI / 2; barbell.add(bar); for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const pl = cyl(1.4 - i * 0.2, 1.4 - i * 0.2, 0.35, '#111', sx * (2.7 + i * 0.4), 0, 0, 20); pl.rotation.z = Math.PI / 2; barbell.add(pl); } }
  // 3D sun: glowing ball, a spinning ring of ray spikes, and a soft halo
  const sun3 = new THREE.Group(); prop(sun3, 'sun3');
  { const core = new THREE.Mesh(new THREE.SphereGeometry(4.2, 32, 20), new THREE.MeshBasicMaterial({ color: '#ffe14d', fog: false })); core.material.toneMapped = false; sun3.add(core);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.45, 12, 48), new THREE.MeshBasicMaterial({ color: '#ff9f1c', fog: false })); rim.material.toneMapped = false; sun3.add(rim);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 10), new THREE.MeshBasicMaterial({ color: '#fffbe0', fog: false })); shine.position.set(-1.6, 1.6, 3.4); shine.material.toneMapped = false; sun3.add(shine);
    const rays = new THREE.Group(); sun3.add(rays); sun3.userData.rays = rays;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, len = i % 2 ? 4.2 : 6.0; const c = new THREE.Mesh(new THREE.ConeGeometry(0.85, len, 4), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffb703' : '#ffd23b', fog: false })); c.material.toneMapped = false; c.position.set(Math.cos(a) * (5.6 + len / 2), Math.sin(a) * (5.6 + len / 2), 0); c.rotation.z = a - Math.PI / 2; rays.add(c); }
    const haloT = canvasTex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 10, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,240,160,0.9)'); gr.addColorStop(0.45, 'rgba(255,220,110,0.35)'); gr.addColorStop(1, 'rgba(255,220,110,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloT, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); halo.scale.set(40, 40, 1); halo.position.z = -1; sun3.add(halo); }
  // realistic sun for the selfie shot: white-hot core + big bloom halo
  const sunReal = new THREE.Group(); prop(sunReal, 'sunReal');
  { const core = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); core.material.toneMapped = false; sunReal.add(core);
    const bT = canvasTex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,250,0.95)'); gr.addColorStop(0.35, 'rgba(220,235,255,0.35)'); gr.addColorStop(1, 'rgba(200,225,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
    const bloom = new THREE.Sprite(new THREE.SpriteMaterial({ map: bT, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); bloom.scale.set(46, 46, 1); sunReal.add(bloom); }
  const chair = new THREE.Group(); prop(chair, 'chair');
  chair.add(cyl(0.9, 1.2, 0.3, '#bbbbbb', 0, 0.15, 0, 20), cyl(0.3, 0.3, 1.4, '#cccccc', 0, 0.9, 0, 12), box(2.6, 0.5, 2.4, '#c1121f', 0, 1.85, 0, 0.2), box(2.6, 3.0, 0.5, '#c1121f', 0, 3.2, -1.0, 0.2), box(0.4, 0.4, 2.2, '#c1121f', -1.4, 2.6, 0, 0.1), box(0.4, 0.4, 2.2, '#c1121f', 1.4, 2.6, 0, 0.1), box(2.0, 0.2, 0.8, '#999', 0, 0.6, 1.6, 0.05));

  // hand props
  const boombox = hold(new THREE.Group(), 'boombox'); boombox.add(box(2.4, 1.3, 0.8, '#3a3a44', 0, 0, 0, 0.15)); for (const s of [-0.65, 0.65]) { const sp1 = cyl(0.45, 0.45, 0.1, '#111', s, 0, 0.42, 20); sp1.rotation.x = Math.PI / 2; boombox.add(sp1); const sp2 = cyl(0.2, 0.2, 0.12, '#666', s, 0, 0.45, 16); sp2.rotation.x = Math.PI / 2; boombox.add(sp2); } boombox.add(box(1.6, 0.15, 0.15, '#888', 0, 0.85, 0, 0.05), box(0.15, 0.4, 0.15, '#888', -0.75, 0.7, 0, 0), box(0.15, 0.4, 0.15, '#888', 0.75, 0.7, 0, 0));
  const popcorn = hold(new THREE.Group(), 'popcorn'); { const pt = canvasTex(64, 64, (g, w) => { for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? '#fff' : '#e63946'; g.fillRect(x, 0, 16, w); } }); popcorn.add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.9, 16), new THREE.MeshStandardMaterial({ map: pt }))); for (let i = 0; i < 7; i++) popcorn.add(sphere(0.16, '#fff3c4', (rnd(i) - 0.5) * 0.6, 0.5 + rnd(i + 1) * 0.2, (rnd(i + 2) - 0.5) * 0.6)); }
  const ticketSign = hold(new THREE.Group(), 'ticketSign'); ticketSign.add(cyl(0.06, 0.06, 2.2, '#8a5a32', 0, -0.6, 0, 8)); { const t = plane(2.2, 1.1, signTex('TICKETS $5', '#ffd23b', '#c1121f', 512, 256)); t.position.set(0, 0.9, 0.06); ticketSign.add(t, box(2.3, 1.2, 0.08, '#fff', 0, 0.9, 0, 0.02)); }
  const bags = hold(new THREE.Group(), 'bags'); for (let i = 0; i < 5; i++) bags.add(box(1.4, 1.1, 0.9, i % 2 ? '#c9a070' : '#d8b07c', (i % 2 ? 0.15 : -0.1), i * 1.0, 0, 0.1));
  bags.children.forEach((b, i) => b.add(box(0.6, 0.35, 0.1, '#2bbd4b', 0, 0.62, 0.3, 0.03)));
  const pack = hold(box(1.5, 1.6, 0.8, '#ff6b3b', 0, 0, 0, 0.2), 'pack');
  const dumbbell = hold(new THREE.Group(), 'dumbbell'); dumbbell.add(cyl(0.05, 0.05, 0.6, '#999', 0, 0, 0, 8), box(0.18, 0.18, 0.18, '#333', 0, 0.3, 0, 0.03), box(0.18, 0.18, 0.18, '#333', 0, -0.3, 0, 0.03));
  const notebook = hold(new THREE.Group(), 'notebook'); notebook.add(box(1.4, 0.12, 1.0, '#ff4d4d', 0, 0, 0, 0.03), box(1.3, 0.1, 0.92, '#ffffff', 0, 0.06, 0, 0.02));
  const pencil = hold(cyl(0.05, 0.05, 0.9, '#ffd23b', 0, 0, 0, 6), 'pencil');
  const cukes = hold(new THREE.Group(), 'cukes'); for (const s of [-0.3, 0.3]) { const c = cyl(0.22, 0.22, 0.06, '#7cc94a', s, 0.78, 0.63, 16); c.rotation.x = Math.PI / 2; cukes.add(c); const c2 = cyl(0.16, 0.16, 0.065, '#c8ef9a', s, 0.78, 0.635, 16); c2.rotation.x = Math.PI / 2; cukes.add(c2); }
  cukes.add(box(1.5, 0.5, 1.4, '#ffffff', 0, 1.42, 0, 0.2), box(1.4, 0.3, 0.1, '#ffffff', 0, 1.15, 0.66, 0.05));
  const scissors = hold(new THREE.Group(), 'scissors'); { const a = box(0.08, 0.7, 0.04, '#ccc', -0.05, 0.3, 0, 0.01); a.rotation.z = 0.2; const b2 = box(0.08, 0.7, 0.04, '#ccc', 0.05, 0.3, 0, 0.01); b2.rotation.z = -0.2; scissors.add(a, b2, new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 6, 12), mat('#e63946'))); }
  const whistle = hold(box(0.3, 0.18, 0.18, '#c0c0c0', 0, 0, 0, 0.06, { metalness: 0.6, roughness: 0.3 }), 'whistle');
  const tray = hold(new THREE.Group(), 'tray'); tray.add(box(1.4, 0.1, 1.0, '#3bb4ff', 0, 0, 0, 0.03), box(0.5, 0.3, 0.4, '#9b6b4a', -0.3, 0.18, 0, 0.1), sphere(0.2, '#7cc94a', 0.35, 0.2, 0.1));
  // the mirror: its glass shows Marlax admiring himself
  const reflT = canvasTex(320, 420, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d8f4ff'); gr.addColorStop(1, '#9fd6ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c98b5e'; roundRect(g, w * 0.14, h * 0.24, w * 0.72, h * 0.62, 26); g.fill();
    const fc = faceTex('grin', 0, 0, '#c98b5e', 'chisel', '#2fae6a').userData.canvas; g.drawImage(fc, w * 0.16, h * 0.32, w * 0.68, h * 0.52);
    g.fillStyle = '#f1ece0'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(w * 0.2 + i * w * 0.075, h * 0.24, 26, 0, 7); g.fill(); } g.fillRect(w * 0.14, h * 0.2, w * 0.72, h * 0.08);
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(0, h * 0.3); g.lineTo(w * 0.3, 0); g.lineTo(w * 0.42, 0); g.lineTo(0, h * 0.45); g.fill();
  });
  const mirror = hold(new THREE.Group(), 'mirror'); mirror.add(box(1.9, 2.4, 0.14, '#ffd23b', 0, 0, 0, 0.08, { metalness: 0.5, roughness: 0.3 }), box(0.3, 1.0, 0.18, '#ffd23b', 0, -1.6, 0, 0.06));
  { const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.1), new THREE.MeshBasicMaterial({ map: reflT })); gl.material.toneMapped = false; gl.position.z = 0.08; mirror.add(gl); const back = box(1.7, 2.2, 0.05, '#8a5a32', 0, 0, -0.08, 0.03); mirror.add(back); }

  // ---------------- helpers ----------------
  let T = 0, shake = 0, OV = [];
  const used = new Set();
  const camSet = (p, t, fov = 50, roll = 0) => { cam.position.copy(p); cam.fov = fov; cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(t); cam.updateProjectionMatrix(); cam.userData.target = t.clone(); };
  const camLerp = (a, b, k) => camSet(a[0].clone().lerp(b[0], k), a[1].clone().lerp(b[1], k), lerp(a[2] ?? 50, b[2] ?? 50, k), lerp(a[3] || 0, b[3] || 0, k));
  const put = (c, p, yaw = 0) => { used.add(c); c.group.visible = true; c.group.position.copy(p); c.baseY = p.y; c.group.rotation.set(0, yaw, 0); return c.s; };
  const sit = (c) => { c.s.legs = [-Math.PI / 2, -Math.PI / 2]; };
  const attach = (o, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (o.parent !== parent) parent.add(o); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.visible = true; };
  const toScreen = (v) => { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W_OUT, (-p.y * 0.5 + 0.5) * H_OUT]; };
  const head = (c, dy = 0.7) => c.neck.localToWorld(V(0, dy, 0.4));
  const w = (S, word, nth = 0) => { let n = 0; for (const x of S.words) { if (x.w.toLowerCase().replace(/[^a-z0-9'-]/g, '') === word) { if (n === nth) return x.s - S.start; n++; } } return 0; };
  const ov = (fn) => OV.push(fn);
  const pill = (txt, x, y, p, bg = '#ff2d3d', fg = '#fff', size = 84) => ov(() => {
    if (p <= 0) return; const s = easeBack(clamp(p * 3)); X.save(); X.translate(x, y); X.scale(s, s); X.rotate(-0.05);
    X.font = `${size}px "Luckiest Guy"`; const tw = X.measureText(txt).width; const h = size * 1.35;
    X.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(X, -tw / 2 - 18, -h / 2 + 10, tw + 52, h, h / 2); X.fill();
    X.fillStyle = bg; roundRect(X, -tw / 2 - 26, -h / 2, tw + 52, h, h / 2); X.fill(); X.lineWidth = 8; X.strokeStyle = '#fff'; X.stroke();
    X.fillStyle = fg; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(txt, 0, size * 0.08); X.restore();
  });
  const card = (txt, p, y = 300, bg = '#111', fg = '#ffe14d', size = 96) => ov(() => {
    if (p <= 0) return; const s = easeBack(clamp(p * 4)); X.save(); X.translate(W_OUT / 2, y); X.scale(s, s); X.rotate(-0.03);
    X.font = `${size}px "Luckiest Guy"`; const tw = X.measureText(txt).width; const h = size * 1.5;
    X.fillStyle = bg; roundRect(X, -tw / 2 - 44, -h / 2, tw + 88, h, 26); X.fill(); X.lineWidth = 10; X.strokeStyle = fg; X.stroke();
    X.fillStyle = fg; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(txt, 0, size * 0.08); X.restore();
  });
  const bigText = (txt, x, y, p, fill = '#ffe14d', size = 150, rot = -0.06) => ov(() => {
    if (p <= 0) return; const s = easeBack(clamp(p * 3)); X.save(); X.translate(x, y); X.scale(s, s); X.rotate(rot);
    X.font = `${size}px "Luckiest Guy"`; X.textAlign = 'center'; X.textBaseline = 'middle'; X.lineJoin = 'round'; X.lineWidth = size * 0.2; X.strokeStyle = '#000'; X.strokeText(txt, 0, 0); X.fillStyle = fill; X.fillText(txt, 0, 0); X.restore();
  });
  const sparkle = (x, y, r, t, col = '#fff6b0') => ov(() => { X.save(); X.translate(x, y); X.rotate(t * 2); const s = r * (0.6 + 0.4 * Math.sin(t * 9)); X.fillStyle = col; X.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? s * 0.22 : s; const a = i * Math.PI / 4; X.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } X.fill(); X.restore(); });
  const flare = (x, y, p) => ov(() => { if (p <= 0) return; X.save(); X.translate(x, y); const k = easeOut(clamp(p * 2)); const gl = X.createRadialGradient(0, 0, 0, 0, 0, 160 * k); gl.addColorStop(0, 'rgba(255,255,255,0.95)'); gl.addColorStop(0.3, 'rgba(255,250,200,0.5)'); gl.addColorStop(1, 'rgba(255,250,200,0)'); X.fillStyle = gl; X.beginPath(); X.arc(0, 0, 160 * k, 0, 7); X.fill(); X.fillStyle = '#fff'; X.rotate(T); for (let a = 0; a < 4; a++) { X.rotate(Math.PI / 2); X.beginPath(); X.moveTo(0, -8); X.lineTo(320 * k, 0); X.lineTo(0, 8); X.fill(); } X.restore(); });
  const tint = (col, a) => ov(() => { if (a <= 0) return; X.fillStyle = col; X.globalAlpha = a; X.fillRect(0, 0, W_OUT, H_OUT); X.globalAlpha = 1; });
  const flashback = () => ov(() => {
    X.save(); X.globalCompositeOperation = 'color'; X.fillStyle = 'rgba(160,120,70,0.75)'; X.fillRect(0, 0, W_OUT, H_OUT); X.restore();
    X.save(); for (let i = 0; i < 260; i++) { X.fillStyle = `rgba(255,255,255,${0.04 + rnd(i + Math.floor(T * 24) * 13) * 0.08})`; X.fillRect(rnd(i * 3 + Math.floor(T * 24)) * W_OUT, rnd(i * 7 + Math.floor(T * 24)) * H_OUT, 3, 3); } X.restore();
    X.save(); X.font = '64px "Luckiest Guy"'; X.fillStyle = '#fff'; X.globalAlpha = 0.6 + 0.4 * Math.sin(T * 8); X.fillText('● FLASHBACK', 60, 140); X.restore();
  });
  // MOG METER: tug-of-war bar; v = -1 (all right side) .. +1 (all left side)
  const meter = (lName, lCol, rName, rCol, v, appear = 1) => ov(() => {
    if (appear <= 0) return;
    const k = easeBack(clamp(appear * 3)); const vv = clamp(v + Math.sin(T * 9) * 0.03 * (1 - Math.abs(v)), -1, 1);
    const Wb = 880, Hb = 58, x0 = (W_OUT - Wb) / 2, y0 = 196;
    X.save(); X.translate(W_OUT / 2, y0 + Hb / 2); X.scale(k, k); X.translate(-W_OUT / 2, -(y0 + Hb / 2));
    X.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(X, x0 - 10, y0 - 54, Wb + 20, Hb + 66, 26); X.fill();
    X.font = '40px "Luckiest Guy"'; X.textBaseline = 'middle'; X.lineJoin = 'round'; X.lineWidth = 8; X.strokeStyle = '#000';
    X.textAlign = 'left'; X.strokeText(lName, x0 + 6, y0 - 26); X.fillStyle = lCol; X.fillText(lName, x0 + 6, y0 - 26);
    X.textAlign = 'right'; X.strokeText(rName, x0 + Wb - 6, y0 - 26); X.fillStyle = rCol; X.fillText(rName, x0 + Wb - 6, y0 - 26);
    X.textAlign = 'center'; X.font = '30px "Luckiest Guy"'; X.strokeText('MOG METER', W_OUT / 2, y0 - 26); X.fillStyle = '#ffffff'; X.fillText('MOG METER', W_OUT / 2, y0 - 26);
    const split = x0 + Wb * (0.5 + vv / 2);
    X.save(); roundRect(X, x0, y0, Wb, Hb, Hb / 2); X.clip();
    X.fillStyle = lCol; X.fillRect(x0, y0, split - x0, Hb); X.fillStyle = rCol; X.fillRect(split, y0, x0 + Wb - split, Hb);
    X.fillStyle = 'rgba(255,255,255,0.25)'; X.fillRect(x0, y0 + 6, Wb, 12); X.restore();
    X.lineWidth = 6; X.strokeStyle = '#ffffff'; roundRect(X, x0, y0, Wb, Hb, Hb / 2); X.stroke();
    const gl = X.createRadialGradient(split, y0 + Hb / 2, 0, split, y0 + Hb / 2, 60); gl.addColorStop(0, 'rgba(255,255,255,0.9)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = gl; X.beginPath(); X.arc(split, y0 + Hb / 2, 60, 0, 7); X.fill();
    X.fillStyle = '#ffffff'; X.strokeStyle = '#000'; X.lineWidth = 5; X.beginPath(); X.moveTo(split, y0 - 12); X.lineTo(split + 18, y0 + Hb / 2); X.lineTo(split, y0 + Hb + 12); X.lineTo(split - 18, y0 + Hb / 2); X.closePath(); X.fill(); X.stroke();
    X.font = '34px "Luckiest Guy"'; X.lineWidth = 7; const pl = Math.round(50 + vv * 50);
    X.textAlign = 'left'; X.strokeText(pl + '%', x0 + 20, y0 + Hb / 2 + 2); X.fillStyle = '#fff'; X.fillText(pl + '%', x0 + 20, y0 + Hb / 2 + 2);
    X.textAlign = 'right'; X.strokeText((100 - pl) + '%', x0 + Wb - 20, y0 + Hb / 2 + 2); X.fillText((100 - pl) + '%', x0 + Wb - 20, y0 + Hb / 2 + 2);
    X.restore();
  });
  const confetti = (p, n = 90) => ov(() => { if (p <= 0) return; for (let i = 0; i < n; i++) { const x = rnd(i) * W_OUT + Math.sin(T * 3 + i) * 30, y = ((rnd(i + 3) * H_OUT * 0.5 + p * 1400 + i * 7) % (H_OUT + 100)) - 50; X.save(); X.translate(x, y); X.rotate(T * 4 + i); X.fillStyle = ['#ff4fa0', '#ffd23b', '#3bb4ff', '#7dff7a', '#ffffff', '#ff8a1f'][i % 6]; X.fillRect(-12, -6, 24, 12); X.restore(); } });
  const notes = (x, y) => ov(() => { X.save(); X.font = 'bold 90px sans-serif'; X.textAlign = 'center'; for (let i = 0; i < 3; i++) { const k = ((T * 0.8 + i / 3) % 1); X.globalAlpha = 1 - k; X.fillStyle = ['#ffe14d', '#ff4fa0', '#7dff7a'][i]; X.lineWidth = 8; X.strokeStyle = '#000'; const xx = x + Math.sin(k * 6 + i) * 60 + (i - 1) * 70, yy = y - k * 260; X.strokeText(i % 2 ? '♫' : '♪', xx, yy); X.fillText(i % 2 ? '♫' : '♪', xx, yy); } X.restore(); });
  const sweat = (x, y) => ov(() => { X.save(); for (let i = 0; i < 3; i++) { const k = ((T * 1.4 + i / 3) % 1); X.globalAlpha = 1 - k * 0.6; X.fillStyle = '#7fd3ff'; X.strokeStyle = '#1d5fd6'; X.lineWidth = 4; const xx = x + (i - 1) * 90, yy = y + k * 120; X.beginPath(); X.moveTo(xx, yy - 30); X.quadraticCurveTo(xx + 20, yy, xx, yy + 14); X.quadraticCurveTo(xx - 20, yy, xx, yy - 30); X.fill(); X.stroke(); } X.restore(); });
  const notebookCard = (p) => ov(() => {
    if (p <= 0) return; const k = easeBack(clamp(p * 2.5)); X.save(); X.translate(W_OUT / 2, 560 + (1 - k) * 900); X.rotate(-0.05);
    X.fillStyle = 'rgba(0,0,0,0.3)'; X.fillRect(-330, -380, 680, 780); X.fillStyle = '#fffdf0'; X.fillRect(-340, -390, 680, 780);
    X.strokeStyle = '#9fd3ff'; X.lineWidth = 3; for (let y = -280; y < 380; y += 60) { X.beginPath(); X.moveTo(-340, y); X.lineTo(340, y); X.stroke(); } X.strokeStyle = '#ff7a7a'; X.beginPath(); X.moveTo(-250, -390); X.lineTo(-250, 390); X.stroke();
    X.fillStyle = '#e63946'; X.font = '86px "Luckiest Guy"'; X.textAlign = 'center'; X.fillText('OPERATION MOG', 20, -300);
    X.textAlign = 'left'; X.fillStyle = '#1d3a8a'; X.font = '600 60px "Fredoka"'; ['1. GYM', '2. SKINCARE', '3. HAIRCUT', '4. BEAT MARLAX'].forEach((l, i) => X.fillText(l, -220, -150 + i * 120 + 18)); X.restore();
  });

  // crowd around the stage (U-shape, aisle left open)
  const crowdSpots = []; for (let i = 0; i < 34; i++) { const a = -1.95 + (i / 33) * 3.9, r = 9.6 + (i % 3) * 1.5; const x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) < 2.9 && z > 0) continue; crowdSpots.push([x, z, a]); }
  const crowd = (opts = {}) => crowdSpots.forEach(([x, z, a], i) => {
    const c = npcs[6 + (i % 34)]; if (!c) return;
    const s = put(c, ar(x, 0, z), a + Math.PI); const hype = opts.hype ?? 1;
    s.expr = opts.expr || ['happy', 'grin', 'shock', 'happy'][i % 4]; s.bob = Math.abs(Math.sin(T * 7 + i)) * 0.35 * hype;
    if (opts.point) { s.armR = [-1.5, 0]; s.expr = 'grin'; } else if (hype > 0.5) { s.armL = [-2.7 + Math.sin(T * 9 + i) * 0.3, 0.2]; s.armR = [-2.7 + Math.cos(T * 9 + i) * 0.3, 0.2]; }
    if (opts.bored) { s.expr = 'closed'; s.bob = 0; s.hunch = 0.35; s.headRoll = Math.sin(i) * 0.2; s.armL = [0, 0]; s.armR = [0, 0]; }
    if (opts.silent) { s.bob = 0; s.armL = [0, 0]; s.armR = [0, 0]; s.expr = 'shock'; }
  });
  const crowdWalk = (n0, n1, xr = [-110, 110]) => { for (let i = n0; i < n1; i++) { const c = npcs[i]; const lane = i % 2 ? 8 : -8; const dir = (i % 4 < 2) ? 1 : -1; const x = ((rnd(i + 3) * 220 + dir * (4 + rnd(i) * 2) * T) % 220 + 220) % 220 - 110; if (x < xr[0] || x > xr[1]) continue; const s = put(c, V(x, 0.3, lane + (rnd(i + 7) - 0.5) * 2), dir > 0 ? Math.PI / 2 : -Math.PI / 2); s.walk = T * 9 + i; s.walkAmt = 1; } };
  const mood = (m) => {
    if (m === 'sunset') { scene.background = W.skySunset; sun.color.set('#ffb878'); sun.intensity = 2.8; hemi.color.set('#ffdcc0'); hemi.groundColor.set('#b08a6a'); hemi.intensity = 1.75; scene.fog.color.set('#ffc9a0'); }
    else if (m === 'dusk') { scene.background = W.skySunset; sun.color.set('#ff9a6a'); sun.intensity = 1.8; hemi.color.set('#c8b0ff'); hemi.groundColor.set('#6a5a7a'); hemi.intensity = 1.4; scene.fog.color.set('#c8a0c0'); }
    else { scene.background = W.skyDay; sun.color.set('#fff4e0'); sun.intensity = 2.6; hemi.color.set('#d6ecff'); hemi.groundColor.set('#8ccf7a'); hemi.intensity = 1.5; scene.fog.color.set('#bfe6ff'); }
  };
  const onStage = (c, x, z, yaw) => put(c, ar(x, 0.62, z), yaw);
  const easeIn2 = (t) => t * t * t;
  // camera placed relative to where a character is facing: dist in front, side offset, height
  const frontCam = (c, dist, h, side = 0, fov = 40, lookH = 4.75) => {
    const p = c.group.position, y = c.group.rotation.y, f = V(Math.sin(y), 0, Math.cos(y)), r = V(Math.cos(y), 0, -Math.sin(y));
    return [p.clone().addScaledVector(f, dist).addScaledVector(r, side).add(V(0, h, 0)), p.clone().add(V(0, lookH, 0)), fov];
  };

  // ================= SHOTS =================
  const SH = {};
  SH[1] = (u, d, S) => {
    P.arena.visible = true; crowd(); crowdWalk(0, 6, [-110, -30]);
    const a = onStage(C.duelA, -1.6, 0, Math.PI / 2 - 0.45); a.expr = 'determined'; const b = onStage(C.duelB, 1.6, 0, -Math.PI / 2 + 0.45); b.expr = 'determined';
    const ang = 0.7 - u * 0.08;
    const A = [V(Math.sin(ang) * 140, 95, Math.cos(ang) * 140 - 14), V(0, 2, -14), 46];
    const B = [V(4, 9, 8), V(0, 3, -14), 46];
    const z1 = 1.6; if (u < z1) camSet(A[0], A[1], A[2]); else camLerp(A, B, ease(seg(u, z1, d - 0.3)));
    const tm = w(S, 'mog'); bigText('WE MOG.', W_OUT / 2, 470, seg(u, tm, tm + 0.35), '#ffe14d', 170);
  };
  SH[2] = (u, d, S) => {
    P.arena.visible = true; crowd();
    const a = onStage(C.duelA, -1.35, 0, Math.PI / 2 - 0.5); a.expr = 'determined'; a.headPitch = Math.sin(T * 3) * 0.04; a.headYaw = -0.15; const b = onStage(C.duelB, 1.35, 0, -Math.PI / 2 + 0.5); b.expr = 'angry'; b.headYaw = 0.15;
    const tb = w(S, 'whoever'); if (u > tb) { a.expr = 'smug'; b.expr = 'shock'; }
    camLerp([ar(0, 5.4, 14.5), ar(0, 4.2, 0), 42], [ar(0, 5.4, 13.6), ar(0, 4.3, 0), 41], ease(u / d));
    bigText('VS', W_OUT / 2, 640, seg(u, 0.1, 0.4), '#ff3b6b', 150, 0);
    pill('WINNER!', 380, 420, seg(u, tb + 0.6, tb + 1.0), '#22b04a', '#fff', 70);
    meter('LEFT KID', '#7d8cff', 'RIGHT KID', '#ff6b6b', lerp(0, 0.85, ease(seg(u, tb, tb + 0.6))), seg(u, 0, 0.3));
  };
  SH[3] = (u, d, S) => {
    crowdWalk(10, 20, [10, 110]);
    const k = u / d;
    const wn = put(C.duelA, V(lerp(-10, -2, k), 0.3, 7.6), Math.PI / 2); wn.walk = T * 8; wn.walkAmt = 1; wn.expr = 'smug'; wn.headPitch = -0.15;
    const ls = put(C.duelB, V(lerp(-15, -7, k), 0.3, 7.6), Math.PI / 2); ls.walk = T * 8 + 1; ls.walkAmt = 0.8; ls.expr = 'sad'; ls.armL = [-1.2, -0.25]; ls.armR = [-1.2, -0.25]; ls.hunch = 0.2;
    attach(P.pack, C.duelB.upper, 0, 1.2, 1.6);
    camSet(V(lerp(0, 5, k), 4.6, -0.5), V(lerp(-8.5, -3.5, k), 3.6, 7.6), 46);
    pill('RULE #2', W_OUT / 2, 330, seg(u, 0.2, 0.5), '#7b2bd1', '#ffe14d', 76);
  };
  SH[4] = (u, d, S) => {
    const ls = put(C.duelB, V(-4, 0.3, -6.5), 0.3); ls.expr = 'cry'; ls.armL = [-1.55, -0.3]; ls.armR = [-1.55, -0.3]; ls.walk = T * 5; ls.walkAmt = 0.4; ls.tilt = Math.sin(T * 5) * 0.08;
    attach(P.bags, C.duelB.upper, -0.9, 1.3, 1.5, 0, 0, Math.sin(T * 5) * 0.12);
    camLerp([V(3.5, 4.4, 2.5), V(-4, 5.2, -6.5), 46], [V(3.0, 4.6, 1.8), V(-4, 5.4, -6.5), 44], ease(u / d));
    pill('1 WEEK', 790, 380, seg(u, w(S, 'week'), w(S, 'week') + 0.4), '#e63946', '#fff', 84);
  };
  SH[5] = (u, d, S) => {
    // selfie-style low angle: Marlax with his own face, blazing sun and lens flare behind him, handheld sway
    P.arena.visible = true; crowd({ hype: 0.6 });
    const m = put(C.marlax, ar(0, 0, 9.0), Math.PI); m.expr = 'neutral'; m.headRoll = Math.sin(T * 1.6) * 0.06; m.headPitch = 0.22 + Math.sin(T * 1.1) * 0.03; m.headYaw = Math.sin(T * 0.9) * 0.08; m.bob = Math.sin(T * 2.2) * 0.05;
    const sway = Math.sin(T * 1.3), bob = Math.sin(T * 2.1);
    const p0 = ar(0.5 + sway * 0.25, 3.2 + bob * 0.06, 5.6), tgt = ar(-0.5 + sway * 0.1, 5.0, 9.0);
    camSet(p0, tgt, 62, sway * 0.05);
    cam.updateMatrixWorld();
    P.sunReal.visible = true; P.sunReal.position.copy(cam.localToWorld(V(15 + sway * 0.6, 33, -70)));
    const [sx, sy] = toScreen(P.sunReal.position);
    ov(() => {
      // bloom wash, starburst, anamorphic streak and ghost flares along the axis through the centre
      X.save(); X.globalCompositeOperation = 'lighter';
      const g1 = X.createRadialGradient(sx, sy, 0, sx, sy, 900); g1.addColorStop(0, 'rgba(255,255,255,0.55)'); g1.addColorStop(0.3, 'rgba(200,225,255,0.18)'); g1.addColorStop(1, 'rgba(200,225,255,0)'); X.fillStyle = g1; X.fillRect(0, 0, W_OUT, H_OUT);
      X.translate(sx, sy); X.rotate(T * 0.15);
      for (let i = 0; i < 12; i++) { X.rotate(Math.PI / 6); const len = 380 + (i % 3) * 160; const gr = X.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = gr; X.beginPath(); X.moveTo(0, -7); X.lineTo(len, 0); X.lineTo(0, 7); X.fill(); }
      X.setTransform(1, 0, 0, 1, 0, 0);
      const st2 = X.createLinearGradient(sx - 700, sy, sx + 700, sy); st2.addColorStop(0, 'rgba(120,180,255,0)'); st2.addColorStop(0.5, 'rgba(200,230,255,0.45)'); st2.addColorStop(1, 'rgba(120,180,255,0)'); X.fillStyle = st2; X.fillRect(sx - 700, sy - 5, 1400, 10);
      const cx = W_OUT / 2, cy = H_OUT / 2;
      [[0.35, 40, 'rgba(120,255,200,0.22)'], [0.6, 90, 'rgba(160,120,255,0.12)'], [0.9, 26, 'rgba(255,220,120,0.3)'], [1.25, 140, 'rgba(120,200,255,0.10)'], [1.55, 55, 'rgba(120,255,160,0.18)']].forEach(([k, r, c]) => { const gx = sx + (cx - sx) * k * 2, gy = sy + (cy - sy) * k * 2; X.fillStyle = c; X.beginPath(); for (let a = 0; a < 6; a++) X.lineTo(gx + Math.cos(a * Math.PI / 3) * r, gy + Math.sin(a * Math.PI / 3) * r); X.fill(); });
      X.restore();
    });
  };
  // continues the same sun scene after the sound plays
  SH[37] = (u, d, S) => SH[5](u, d, S);
  SH[6] = (u, d, S) => {
    P.arena.visible = true; crowd();
    const m = put(C.marlax, ar(0, 0, 8.5), Math.PI); m.expr = u > w(S, 'smile') ? 'grin' : 'smug';
    camLerp([ar(0, 5.0, 4.4), ar(0, 4.7, 8.5), 34], [ar(0, 4.95, 5.0), ar(0, 4.7, 8.5), 30], ease(u / d));
    pill('47 – 0', W_OUT / 2, 330, seg(u, 0.05, 0.4), '#ffd23b', '#3a0d73', 110);
    const ts = w(S, 'smile'); const [x, y] = toScreen(C.marlax.neck.localToWorld(V(0.05, 0.25, 0.65))); flare(x, y, seg(u, ts + 0.2, ts + 0.6));
    const tg = w(S, 'sunglasses'); const sg = seg(u, tg, tg + 0.3); if (sg > 0) ov(() => { const k = easeBack(clamp(sg * 3)); X.save(); X.translate(820, 520); X.scale(k, k); X.rotate(-0.15); X.fillStyle = '#111'; X.strokeStyle = '#fff'; X.lineWidth = 8; roundRect(X, -150, -45, 130, 90, 30); X.fill(); X.stroke(); roundRect(X, 20, -45, 130, 90, 30); X.fill(); X.stroke(); X.fillRect(-25, -30, 50, 14); X.restore(); });
  };
  SH[7] = (u, d, S) => {
    P.arena.visible = true; crowd({ hype: 1.3 });
    const m = put(C.marlax, ar(0, 0, 8.5), Math.PI); m.expr = 'smug'; const o = easeOut(seg(u, 0, 0.4)); m.armL = [-0.3 * o, 1.4 * o]; m.armR = [-0.3 * o, 1.4 * o]; m.headPitch = -0.12;
    camLerp([ar(1.5, 2.5, 2.0), ar(0, 4.8, 8.5), 46], [ar(1.2, 2.6, 2.8), ar(0, 4.9, 8.5), 44], ease(u / d));
    shake = 0.05;
  };
  SH[8] = (u, d, S) => {
    const j = put(C.jay, V(25, 0.62, -12.0), 0); sit(C.jay); j.expr = 'sad'; j.hunch = 0.15; j.headPitch = 0.02;
    camLerp([V(29.5, 3.8, -2.0), V(25, 3.2, -12), 42], [V(28.8, 3.7, -3.5), V(25, 3.4, -12), 40], ease(u / d));
    tint('#3a5a9a', 0.12); pill('0 WINS', 800, 380, seg(u, w(S, 'lost'), w(S, 'lost') + 0.4), '#6b7280', '#fff', 80);
    ov(() => { for (let i = 0; i < 8; i++) { const k = ((T * 0.25 + rnd(i)) % 1); X.save(); X.translate(rnd(i + 3) * W_OUT + Math.sin(T * 2 + i) * 40, k * H_OUT); X.rotate(T + i); X.fillStyle = ['#d98a3a', '#c8662a', '#e0a040'][i % 3]; X.beginPath(); X.ellipse(0, 0, 22, 12, 0, 0, 7); X.fill(); X.restore(); } });
  };
  const flashStage = (u, d, foe, foeExpr, armsFn, react, foeName) => {
    P.arena.visible = true; crowd();
    const j = onStage(C.jay, 1.35, 0, -Math.PI / 2 + 0.75); j.expr = u > d * 0.45 ? 'cry' : 'worried'; j.hunch = 0; j.headYaw = 0.2;
    if (foe) { const f = onStage(foe, -1.35, 0, Math.PI / 2 - 0.5); f.expr = foeExpr; f.headYaw = -0.15; armsFn && armsFn(f); }
    camLerp([ar(0, 5.4, 14.5), ar(0, 4.2, 0), 42], [ar(0, 5.4, 13.6), ar(0, 4.3, 0), 41], ease(u / d));
    react && react(j, u, d);
    flashback();
    if (foeName) meter(foeName, '#ff9f43', 'JAY', '#3b7bff', lerp(0.1, 0.95, ease(seg(u, 0.2, d * 0.5))), seg(u, 0, 0.25));
  };
  SH[9] = (u, d, S) => flashStage(u, d, C.mullet, 'smug', (f) => { const fl = Math.sin(T * 6); f.headRoll = fl * 0.15; f.armR = [-2.6, 0.3]; }, (j, u2, d2) => {
    const tf = d2 * 0.42, land = tf + 0.32; const k = clamp((u2 - tf) / (land - tf)); const fall = k * k;
    const g = C.jay.group; g.rotation.order = 'YXZ'; let ang = -fall * 1.5; if (u2 > land) ang = -1.5 + Math.sin((u2 - land) * 26) * 0.08 * Math.exp(-(u2 - land) * 7);
    g.rotation.x = ang; j.expr = u2 < tf ? 'worried' : u2 < land ? 'shock' : 'closed'; j.armL = [0, 0.1]; j.armR = [0, 0.1];
    if (u2 > land) { bigText('BONK!', W_OUT / 2 + 150, 820, seg(u2, land, land + 0.15), '#ffffff', 120, 0.15); const [x, y] = toScreen(ar(1.35, 1.2, 1.5)); sparkle(x, y - 100, 40, T * 3); sparkle(x + 90, y - 160, 26, T * 3 + 1); }
  }, 'MULLET KID');
  SH[10] = (u, d, S) => flashStage(u, d, C.teacher, 'smug', (f) => { f.armR = [-2.3, -0.5]; f.headPitch = -0.1; }, (j, u2, d2) => {
    const ts = d2 * 0.5;
    if (u2 > ts) {
      C.jay.group.visible = false; used.delete(C.jay);
      const st = onStage(C.jayStone, 1.35, 0, -Math.PI / 2 + 0.75); st.expr = 'shock'; st.headYaw = 0.2; st.armL = [-0.6, 0.35]; st.armR = [-0.6, 0.35];
      tint('#ffffff', 0.85 * (1 - seg(u2, ts, ts + 0.15))); shake = 0.12 * (1 - seg(u2, ts, ts + 0.3));
      const [hx, hy] = toScreen(head(C.jayStone, 0.75)); const cr = seg(u2, ts + 0.15, ts + 0.45);
      if (cr > 0) ov(() => { X.save(); X.strokeStyle = '#2a2a2a'; X.lineWidth = 7; X.lineJoin = 'miter'; X.beginPath(); const pts = [[-70, -90], [-30, -40], [-55, 0], [-5, 40], [-30, 90], [20, 150], [0, 230], [40, 320]]; const n = Math.max(2, Math.floor(pts.length * cr)); pts.slice(0, n).forEach(([px, py], k) => (k ? X.lineTo(hx + px, hy + py) : X.moveTo(hx + px, hy + py))); X.stroke(); X.restore(); });
      bigText('*CRACK*', W_OUT / 2 + 140, 780, seg(u2, ts + 0.15, ts + 0.3), '#d0d0d0', 90, 0.12);
    } else { j.expr = 'shock'; }
  }, 'TEACHER');
  SH[11] = (u, d, S) => {
    P.arena.visible = true; crowd();
    const tl = d * 0.32, fly = easeIn2(seg(u, tl, d * 0.98));
    const sunPos = ar(-6, 70, -90);
    const startJ = ar(1.45, 0.62, 0.2), startC = ar(-1.5, 1.25, 0);
    const j = put(C.jay, startJ.clone().lerp(sunPos, fly), -Math.PI / 2 + 0.8); j.expr = u < tl ? 'cry' : 'shock'; j.hunch = 0; j.headYaw = 0.2;
    if (u > tl) { j.armL = [-3.0, 0.4]; j.armR = [-3.0, 0.4]; j.legs = [0.4, -0.4]; C.jay.group.rotation.order = 'YXZ'; C.jay.group.rotation.z = (u - tl) * 9; C.jay.group.rotation.x = (u - tl) * 4; }
    catPose(startC, Math.PI / 2 - 0.5, { face: 'smug', pitch: u > tl ? -0.6 : -0.15 });
    P.sunReal.visible = true; P.sunReal.position.copy(sunPos);
    const look = easeOut(seg(u, tl - 0.1, tl + 0.5));
    camSet(ar(0, lerp(5.0, 3.0, look), lerp(15.0, 17.0, look)), ar(lerp(0, -3, look), lerp(3.9, 40, look), lerp(0, -40, look)), lerp(44, 52, look));
    if (u > d * 0.9) { const [x, y] = toScreen(sunPos); sparkle(x + 40, y + 60, 70 * (1 - seg(u, d * 0.9, d)), T * 4); }
    flashback();
    meter('NAKED CAT', '#ff9ad5', 'JAY', '#3b7bff', lerp(0.2, 1.0, ease(seg(u, 0.1, tl + 0.1))), seg(u, 0, 0.25));
  };
  // cushion for the cat
  const cushion = new THREE.Group(); cushion.add(box(2.4, 0.6, 2.4, '#c1121f', 0, 0, 0, 0.25)); for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) cushion.add(sphere(0.18, '#ffd23b', x, -0.05, z)); prop(cushion, 'cushion');
  SH[12] = (u, d, S) => {
    // still in the flashback: the crowd points while two guys toss the cat in the air
    P.arena.visible = true; crowd({ point: true });
    const toss = (u * 1.35) % 1, up = Math.sin(toss * Math.PI);
    const h1 = onStage(npcs[2], -2.3, 0, Math.PI / 2 - 0.4), h2 = onStage(npcs[3], -0.7, 0, -Math.PI / 2 + 0.4);
    for (const h of [h1, h2]) { const arm = -2.4 - (1 - up) * 0.5; h.armL = [arm, 0.15]; h.armR = [arm, 0.15]; h.expr = 'grin'; h.bob = (1 - up) * 0.15; }
    catPose(ar(-1.5, 0.62 + 5.6 + up * 5.5, 0), 0.3, { face: 'smug', pitch: -0.2 });
    cat.g.rotation.x = toss * Math.PI * 2; cat.g.rotation.z = Math.sin(toss * Math.PI) * 0.4;
    camSet(ar(0, 6.2, 17.5), ar(-0.3, 6.6, 0), 50);
    flashback();
  };
  SH[13] = (u, d, S) => {
    P.room.visible = true;
    const j = put(C.jay, rm(4, 0.5, -2.6), Math.PI); sit(C.jay); j.expr = 'determined'; j.armR = [-1.1 + Math.sin(T * 14) * 0.08, -0.2]; j.armL = [-0.9, 0.1]; j.headPitch = 0.35;
    attach(P.notebook, scene, 0, 0, 0); P.notebook.position.copy(rm(4, 3.55, -4.6)); attach(P.pencil, C.jay.handR, 0, -0.2, 0.3, 1.0, 0, 0);
    camLerp([rm(9.5, 7.0, 3.5), rm(4.5, 3.8, -4.2), 48], [rm(8.6, 6.6, 2.4), rm(4.5, 3.8, -4.2), 46], ease(u / d));
    notebookCard(seg(u, 0.35, 0.9));
  };
  SH[14] = (u, d, S) => {
    // Muscle Beach: Jay with a tiny dumbbell next to a guy lifting a giant barbell
    const j = put(C.jay, gy(-1.5, 0.15, 0.5), Math.PI + 0.25); j.expr = 'worried'; const rep = Math.abs(Math.sin(u * 4.5)); j.armR = [-0.6 - rep * 1.9, 0.1]; j.tilt = Math.sin(T * 30) * 0.02; j.armL = [0, 0.15];
    attach(P.dumbbell, C.jay.handR, 0, -0.1, 0.2, 0, 0, Math.PI / 2);
    const b = put(C.buff, gy(4.2, 0.15, -0.6), Math.PI - 0.2); C.buff.group.scale.setScalar(1.3); const lift = Math.abs(Math.sin(u * 2.2)); b.armL = [-2.5 - lift * 0.6, 0.35]; b.armR = [-2.5 - lift * 0.6, 0.35]; b.expr = 'grin';
    attach(P.barbell, C.buff.upper, 0, 4.1 + lift * 0.6, 0.2);
    camLerp([gy(1.4, 5.4, -19.5), gy(1.2, 4.6, 0), 46], [gy(1.2, 5.3, -18.0), gy(1.2, 4.7, 0), 44], ease(u / d));
    card('DAY 1', seg(u, 0, 0.3), 300, '#111', '#ffe14d', 110);
    const [x, y] = toScreen(head(C.jay, 1.0)); sweat(x, y - 60);
    pill('0.5 KG', 800, 560, seg(u, 0.6, 0.9), '#3bb4ff', '#fff', 64); pill('500 KG', 290, 520, seg(u, 0.9, 1.2), '#e63946', '#fff', 64);
  };
  SH[15] = (u, d, S) => {
    P.room.visible = true;
    const j = put(C.jay, rm(-4.4, 0.75, -2.2), 0.25); sit(C.jay); j.expr = 'smile'; j.headPitch = -0.12; j.armL = [-0.3, 0.1]; j.armR = [-0.3, 0.1];
    attach(P.cukes, C.jay.neck, 0, 0, 0);
    camLerp([rm(-2.6, 5.2, 4.5), rm(-4.3, 4.7, -2.2), 40], [rm(-2.9, 5.1, 3.4), rm(-4.3, 4.8, -2.2), 36], ease(u / d));
    card('DAY 2', seg(u, 0, 0.3), 300, '#111', '#ffe14d', 110);
    ov(() => { X.save(); X.font = '70px "Luckiest Guy"'; X.fillStyle = '#7cc94a'; X.lineWidth = 10; X.strokeStyle = '#000'; X.textAlign = 'center'; const tx = 'GLOW UP ' + '.'.repeat(1 + Math.floor(T * 3) % 3); X.strokeText(tx, W_OUT / 2, 520); X.fillText(tx, W_OUT / 2, 520); X.restore(); });
  };
  SH[16] = (u, d, S) => {
    P.bar.visible = true; P.chair.visible = true;
    const spin = ease(seg(u, 0.5, d - 0.5)) * Math.PI * 2;
    P.chair.position.copy(bb(0, 0, -1.5)); P.chair.rotation.y = Math.PI + spin;
    const who = spin < Math.PI ? C.jay : C.jayCut;
    const j = put(who, bb(0, 1.15, -1.5), Math.PI + spin); sit(who); j.expr = spin < Math.PI ? 'smile' : 'shock';
    const br = put(C.barber, bb(2.6, 0, -0.6), -Math.PI / 2 - 0.4); br.expr = 'smug'; br.armR = [-1.3 + Math.sin(T * 18) * 0.15, -0.2];
    attach(P.scissors, C.barber.handR, 0, -0.2, 0.2, Math.PI / 2, 0, 0);
    camSet(bb(0.4, 4.8, 8.5), bb(0, 3.8, -1.5), 42);
    card('DAY 3', seg(u, 0, 0.3), 300, '#111', '#ffe14d', 110);
    if (spin > Math.PI) bigText('...', W_OUT / 2, 560, seg(u, d - 0.6, d - 0.3), '#fff', 140, 0);
    W.barberPole.rotation.y = T * 2;
  };
  SH[17] = (u, d, S) => {
    P.bar.visible = true; P.chair.visible = true; P.chair.position.copy(bb(0, 0, -1.5)); P.chair.rotation.y = Math.PI;
    const j = put(C.jayCut, bb(0, 1.15, -1.5), Math.PI); sit(C.jayCut); j.expr = 'cry';
    const br = put(C.barber, bb(4.5, 0, -2.5), 0.6); br.expr = 'smug'; br.armR = [-2.4, -0.6];
    camLerp([bb(3.2, 5.2, 4.5), bb(6.0, 5.6, -5.5), 44], [bb(3.6, 5.3, 3.8), bb(6.2, 5.8, -5.5), 42], ease(u / d));
    W.barberPole.rotation.y = T * 2;
  };
  const cafeteria = (opts = {}) => {
    P.caf.visible = true;
    let n = 0; for (const z of [-6, 0, 6]) for (let i = 0; i < 6; i++) { if (z === -6 && i === 4) continue; const sd = i % 2 ? 1 : -1; const c = npcs[6 + n++]; const s = put(c, cf(-7 + i * 2.6, 0.2, z + sd * 2.1), sd > 0 ? Math.PI : 0); sit(c); s.expr = opts.shock ? 'shock' : ['happy', 'smile', 'grin'][n % 3]; s.armR = [-1.2 + (opts.shock ? 0 : Math.sin(T * 6 + n) * 0.25), 0]; if (opts.shock) s.headYaw = 0; }
    const j = put(C.jayCut, cf(3.4, 0.2, -8.1), 0); sit(C.jayCut); return j;
  };
  SH[18] = (u, d, S) => {
    const j = cafeteria(); j.expr = 'smile'; j.armR = [-1.3 + Math.sin(T * 6) * 0.2, 0];
    const m = put(C.marlax, cf(-1.5, 0, 10), Math.PI + 0.15); m.expr = 'smug'; const pt = easeOut(seg(u, d * 0.45, d * 0.75)); m.armR = [-1.55 * pt, -0.1 * pt]; m.headYaw = 0.1;
    camLerp([cf(-4.5, 6.2, 15.5), cf(1.5, 3.5, -6), 44], [cf(-3.5, 5.8, 14.0), cf(2.5, 3.5, -7), 40], ease(u / d));
  };
  SH[19] = (u, d, S) => {
    const cut = d * 0.62;
    if (u < cut) {
      const j = cafeteria(); j.expr = 'smile';
      const m = put(C.marlax, cf(-1.5, 0, 10), Math.PI + 0.15); m.expr = 'smug'; m.armR = [-1.55, -0.1];
      camLerp([cf(-1.0, 5.0, 4.4), cf(-1.4, 4.75, 10), 34], [cf(-1.1, 4.95, 5.4), cf(-1.4, 4.75, 10), 32], ease(u / cut));
    } else {
      const j = cafeteria({ shock: true }); j.expr = 'shock'; j.headPitch = -0.05;
      const pk = easeOut(seg(u, cut, cut + 0.15));
      camSet(cf(3.4, 5.0, lerp(-1.2, -3.6, pk)), cf(3.4, 4.85, -8.1), lerp(46, 36, pk));
      shake = 0.15 * (1 - seg(u, cut, cut + 0.5));
      tint('#ffffff', 0.7 * (1 - seg(u, cut, cut + 0.12)));
      bigText('*RECORD SCRATCH*', W_OUT / 2, 420, seg(u, cut, cut + 0.2), '#ffffff', 80, -0.04);
    }
  };
  SH[20] = (u, d, S) => {
    P.arena.visible = true; crowd(); crowdWalk(0, 6);
    const tk = put(C.loser, ar(4.2, 0, 13.5), Math.PI - 0.5); tk.expr = 'grin'; tk.armR = [-2.6, 0.1]; attach(P.ticketSign, C.loser.handR, 0, -0.2, 0.2, Math.PI / 2, 0, 0);
    const pc = put(npcs[4], ar(-4, 0, 12), Math.PI + 0.3); pc.expr = 'happy'; pc.armR = [-1.4, 0]; attach(P.popcorn, npcs[4].handR, 0, -0.2, 0.5);
    camLerp([ar(0, 2.5, 19), ar(0, 3.5, 6), 50], [ar(2, 22, 26), ar(0, 0, 0), 52], ease(u / d));
  };
  SH[21] = (u, d, S) => {
    P.arena.visible = true; crowd({ hype: 1.2 });
    const k = u / d;
    const m = put(C.marlax, ar(0, 0, lerp(15, 9.5, k)), Math.PI); m.walk = T * 6; m.walkAmt = 1; m.expr = 'grin';
    const bx = put(C.boom, ar(1.6, 0, lerp(17.5, 12, k)), Math.PI); bx.walk = T * 6 + 1; bx.walkAmt = 1; bx.expr = 'happy'; bx.armR = [-2.9, 0.2];
    attach(P.boombox, C.boom.handR, 0, 0.35, 0.2, 0, 0, 0);
    camLerp([ar(-2.6, 4.2, 4.5), ar(0, 4.2, 14), 46], [ar(-2.2, 4.4, 4.0), ar(0, 4.4, 10), 44], ease(k));
    const [x, y] = toScreen(C.boom.handR.localToWorld(V(0, 0.4, 0.3))); notes(x, y - 60);
  };
  SH[22] = (u, d, S) => {
    P.arena.visible = true; crowd({ silent: true });
    const k = seg(u, 0, d * 0.8);
    const j = put(C.jayCut, ar(0, 0, lerp(15, 10, k)), Math.PI); j.walk = T * 6; j.walkAmt = 1 - seg(u, d * 0.75, d * 0.82); j.expr = 'worried';
    camLerp([ar(0, 4.6, 3.8), ar(0, 4.2, 14), 44], [ar(0, 4.7, 4.6), ar(0, 4.4, 10.5), 40], ease(k));
    const tc = d * 0.72; const [cx2, cy2] = toScreen(ar(-4.5, 5.5, 9.6)); if (u > tc) { bigText('*cough*', clamp(cx2, 200, 880), cy2 - 120, seg(u, tc, tc + 0.2), '#ffffff', 64, 0.1); }
    tint('#203050', 0.12);
  };
  const faceOff = (jExpr, mExpr) => {
    P.arena.visible = true; crowd({ hype: 0.3 });
    const j = onStage(C.jayCut, 2.0, 0, -Math.PI / 2); j.expr = jExpr; const m = onStage(C.marlax, -2.0, 0, Math.PI / 2); m.expr = mExpr; return [j, m];
  };
  SH[23] = (u, d, S) => {
    const [j, m] = faceOff('worried', 'smug');
    const r = onStage(C.ref, 0, -2.4, 0); r.expr = 'determined'; r.armR = [-1.3, 0.2]; attach(P.whistle, C.ref.handR, 0, -0.1, 0.25);
    camLerp([ar(0, 5.0, 10), ar(0, 4.0, -1.0), 42], [ar(0, 4.8, 8.5), ar(0, 4.2, -1.0), 40], ease(u / d));
    pill('LOOK AWAY = LOSE', W_OUT / 2, 360, seg(u, w(S, 'look'), w(S, 'look') + 0.4), '#ff2d3d', '#fff', 66);
    meter('MARLAX', '#e0702a', 'JAY', '#3b7bff', 0.55, seg(u, 0, 0.3));
  };
  SH[24] = (u, d, S) => {
    const [j] = faceOff('worried', 'neutral'); j.headRoll = Math.sin(T * 14) * 0.02;
    camLerp(frontCam(C.jayCut, 2.6, 4.75, 0.5, 42, 4.6), frontCam(C.jayCut, 2.3, 4.75, 0.4, 38, 4.6), ease(u / d));
    const [x, y] = toScreen(head(C.jayCut, 1.0)); sweat(x, y - 40);
    ov(() => { const g = X.createRadialGradient(W_OUT / 2, H_OUT / 2, H_OUT * 0.2, W_OUT / 2, H_OUT / 2, H_OUT * 0.6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)'); X.fillStyle = g; X.fillRect(0, 0, W_OUT, H_OUT); });
    meter('MARLAX', '#e0702a', 'JAY', '#3b7bff', 0.65, 1);
  };
  SH[25] = (u, d, S) => {
    const [j, m] = faceOff('determined', 'smug');
    const r = easeOut(seg(u, 0.2, 0.8)); j.armR = [lerp(0, 0.9, r), lerp(0, -0.35, r)]; j.headYaw = lerp(0, -0.6, r); j.headPitch = 0.15 * r;
    camLerp(frontCam(C.jayCut, 4.2, 5.8, -2.4, 46, 3.8), frontCam(C.jayCut, 3.8, 5.6, -2.2, 44, 3.9), ease(u / d));
    meter('MARLAX', '#e0702a', 'JAY', '#3b7bff', 0.7, 1);
  };
  SH[26] = (u, d, S) => {
    const [j, m] = faceOff('determined', 'smug');
    const up = easeBack(seg(u, 0.1, 0.55)); j.armL = [lerp(0, -1.5, up), -0.3]; j.armR = [lerp(0.9, -1.5, up), -0.3];
    attach(P.mirror, C.jayCut.upper, 0, lerp(-0.6, 2.4, up), lerp(0.8, 1.25, up), 0, 0, 0);
    camLerp(frontCam(C.jayCut, 3.6, 6.6, 4.2, 50, 4.6), frontCam(C.jayCut, 3.3, 6.4, 3.8, 48, 4.7), ease(u / d));
    const tm = w(S, 'mirror'); if (u > tm) { const [x, y] = toScreen(C.jayCut.upper.localToWorld(V(0, 2.4, 2.1))); for (let i = 0; i < 4; i++) sparkle(x + Math.cos(i * 1.6 + T) * 180, y + Math.sin(i * 2.1 + T) * 220, 34, T + i); }
    meter('MARLAX', '#e0702a', 'JAY', '#3b7bff', lerp(0.7, 0.05, ease(seg(u, w(S, 'mirror'), w(S, 'mirror') + 0.5))), 1);
  };
  SH[27] = (u, d, S) => {
    const [j, m] = faceOff('determined', 'shock'); j.armL = [-1.5, -0.3]; j.armR = [-1.5, -0.3]; attach(P.mirror, C.jayCut.upper, 0, 2.4, 1.25);
    m.headPitch = -0.05;
    camLerp(frontCam(C.marlax, 2.6, 4.75, -1.5, 42, 4.6), frontCam(C.marlax, 2.3, 4.75, -1.3, 38, 4.6), ease(u / d));
    const [x, y] = toScreen(head(C.marlax, 0.7)); for (let i = 0; i < 6; i++) sparkle(x + Math.cos(i + T * 2) * 260, y + Math.sin(i * 1.3 + T * 2) * 300, 30, T + i, i % 2 ? '#ff9ad5' : '#fff6b0');
    meter('MARLAX', '#e0702a', 'JAY', '#3b7bff', Math.sin(T * 5) * 0.2, 1);
  };
  SH[28] = (u, d, S) => {
    const [j, m] = faceOff('worried', 'grin'); j.armL = [-1.5, -0.3]; j.armR = [-1.5, -0.3]; attach(P.mirror, C.jayCut.upper, 0, 2.4, 1.25);
    m.tilt = Math.sin(T * 1.5) * 0.04; m.headRoll = Math.sin(T * 1.5) * 0.08;
    camLerp([ar(4.5, 8.2, 5.0), ar(-2.0, 5.0, 0), 44], [ar(4.0, 7.8, 5.6), ar(-2.0, 5.0, 0), 40], ease(u / d));
    const [x, y] = toScreen(head(C.marlax, 0.9)); ov(() => { X.save(); X.font = 'bold 90px sans-serif'; X.textAlign = 'center'; for (let i = 0; i < 4; i++) { const k = ((T * 0.7 + i / 4) % 1); X.globalAlpha = 1 - k; X.fillStyle = '#ff4fa0'; X.fillText('♥', x + (i - 1.5) * 70, y - 60 - k * 260); } X.restore(); });
    meter('MARLAX', '#e0702a', 'JAY', '#3b7bff', Math.sin(T * 3) * 0.15 - 0.05, 1);
  };
  SH[29] = (u, d, S) => {
    const t5 = w(S, 'five'), t60 = w(S, 'an');
    const phase = u < t5 ? 0 : u < t60 ? 1 : 2;
    mood(phase === 0 ? 'day' : phase === 1 ? 'sunset' : 'dusk');
    P.arena.visible = true; crowd({ bored: phase > 0, hype: phase === 0 ? 0.4 : 0 });
    const j = onStage(C.jayCut, 2.0, 0, -Math.PI / 2); j.expr = phase === 2 ? 'closed' : 'worried'; const lo = [0, 0.35, 0.8][phase]; j.armL = [-1.5 + lo, -0.3]; j.armR = [-1.5 + lo, -0.3]; j.hunch = lo * 0.4;
    attach(P.mirror, C.jayCut.upper, 0, 2.4 - lo * 1.2, 1.25 - lo * 0.2);
    const m = onStage(C.marlax, -2.0, 0, Math.PI / 2); m.expr = 'grin';
    camSet(ar(0, 6.2, 12.5), ar(0, 3.6, 0), 46);
    pill(['1:00', '5:00', '1:00:00'][phase], W_OUT / 2, 360, seg(u, [0, t5, t60][phase], [0, t5, t60][phase] + 0.25), '#111', '#ffe14d', 110);
    tint('#ffffff', 0.6 * (1 - seg(u, t5, t5 + 0.1)) * (phase === 1 ? 1 : 0)); tint('#ffffff', 0.6 * (1 - seg(u, t60, t60 + 0.1)) * (phase === 2 ? 1 : 0));
    meter('MARLAX', '#e0702a', 'JAY', '#3b7bff', lerp(-0.1, -0.7, u / d), 1);
  };
  SH[30] = (u, d, S) => {
    mood('sunset'); P.arena.visible = true; crowd({ hype: u > w(S, 'winner') ? 1.4 : 0.2 });
    const tw = w(S, 'winner');
    const j = onStage(C.jayCut, 2.0, 0, -Math.PI / 2 + (u > tw ? 0.9 : 0)); j.expr = u > tw ? 'happy' : 'worried';
    const r = onStage(C.ref, 0.2, -1.6, 0); r.expr = 'determined'; attach(P.whistle, C.ref.handR, 0, -0.1, 0.25);
    if (u > tw) { j.armR = [-2.9, -0.2]; r.armL = [-2.6, 0.3]; } else { r.armR = [-1.3, 0.2]; }
    const m = onStage(C.marlax, -2.0, 0, Math.PI / 2 - 0.4); m.expr = 'grin'; m.armR = [-1.4, 0]; attach(P.mirror, C.marlax.upper, 0, 2.4, 1.6, 0, Math.PI, 0);
    camLerp([ar(0.5, 5.0, 9.5), ar(0.2, 4.2, 0), 44], [ar(0.6, 4.9, 8.0), ar(0.3, 4.4, 0), 40], ease(u / d));
    bigText('WINNER: JAY!', W_OUT / 2, 430, seg(u, tw + 0.2, tw + 0.5), '#ffe14d', 120);
    confetti(seg(u, tw, d));
    meter('MARLAX', '#e0702a', 'JAY', '#3b7bff', u < w(S, 'winner') ? -0.75 : lerp(-0.75, -1, easeOut(seg(u, w(S, 'winner'), w(S, 'winner') + 0.3))), 1);
  };
  SH[31] = (u, d, S) => {
    mood('sunset'); P.arena.visible = true; crowd({ hype: 1.5 });
    const lift = easeOut(seg(u, 0, 0.8));
    const j = put(C.jayCut, ar(0, 0.62 + lift * 3.4 + Math.sin(T * 2.5) * 0.15, 0), Math.PI / 2 * 0); j.expr = 'happy'; j.armL = [-2.9, 0.3]; j.armR = [-2.9, 0.3];
    for (let i = 0; i < 4; i++) { const h = onStage(npcs[2 + i], -1.6 + i * 1.07, -0.2 + (i % 2) * 0.5, 0); h.armL = [-3.0, 0.1]; h.armR = [-3.0, 0.1]; h.expr = 'grin'; }
    camLerp([ar(0, 2.5, 8.5), ar(0, 6.5, 0), 50], [ar(1.2, 2.7, 7.2), ar(0, 7.2, 0), 48], ease(u / d));
    confetti(u / d + 0.3);
  };
  SH[32] = (u, d, S) => {
    mood('sunset'); P.arena.visible = true; crowd({ hype: 0.6 });
    const j = onStage(C.jayCut, 0, 0, 0); j.expr = u > w(S, 'well') ? 'smile' : 'smug'; j.armL = [-1.0, -0.55]; j.armR = [-1.0, -0.55];
    camLerp([ar(0, 5.3, 6.2), ar(0, 5.15, 0), 38], [ar(0, 5.3, 5.5), ar(0, 5.15, 0), 36], ease(u / d));
    const tw = w(S, 'well');
    if (u < tw) pill('48 – 0', W_OUT / 2, 360, seg(u, 0, 0.3), '#ffd23b', '#3a0d73', 110);
    else { pill('1 – 0', W_OUT / 2, 360, seg(u, tw, tw + 0.25), '#ffd23b', '#3a0d73', 110); ov(() => { X.save(); X.font = '70px "Luckiest Guy"'; X.globalAlpha = 0.6; X.fillStyle = '#fff'; X.textAlign = 'center'; X.fillText('48 – 0', W_OUT / 2, 520); X.strokeStyle = '#e63946'; X.lineWidth = 10; X.beginPath(); X.moveTo(W_OUT / 2 - 140, 500); X.lineTo(W_OUT / 2 + 140, 500); X.stroke(); X.restore(); }); }
  };
  SH[33] = (u, d, S) => {
    mood('sunset'); P.arena.visible = true; crowd({ hype: 0.4 });
    const turn = ease(seg(u, d * 0.35, d * 0.75));
    const j = onStage(C.jayCut, 0, 0, lerp(Math.PI, 0, turn)); j.expr = turn > 0.9 ? 'shock' : 'smug';
    camLerp([ar(0.4, 5.0, 6.0), ar(0, 4.5, 0), 40], [ar(0.3, 5.0, 5.0), ar(0, 4.6, 0), 36], ease(u / d));
    if (turn > 0.9) { shake = 0.08; tint('#000000', 0.15); }
  };
  SH[34] = (u, d, S) => {
    mood('sunset'); P.arena.visible = true; crowd({ hype: 1.2 });
    const k = u / d;
    catPose(ar(0, 0, lerp(16, 8, k)), Math.PI, { shades: true, walk: T * 5, walkAmt: 1, face: 'smug', pitch: -0.15 });
    const bx = put(C.boom, ar(1.8, 0, lerp(19, 11.5, k)), Math.PI); bx.walk = T * 6; bx.walkAmt = 1; bx.armR = [-2.9, 0.2]; bx.expr = 'happy'; attach(P.boombox, C.boom.handR, 0, 0.35, 0.2);
    const j = onStage(C.jayCut, 0, 2.5, 0); j.expr = 'shock';
    camSet(ar(-1.6, 1.6, lerp(5.5, 3.2, k)), ar(0.2, 2.4, lerp(15, 8.5, k)), 46);
    const [x, y] = toScreen(C.boom.handR.localToWorld(V(0, 0.4, 0.3))); notes(x, y - 40);
    for (let i = 0; i < 4; i++) sparkle(200 + i * 230, 1500 + Math.sin(T * 3 + i) * 40, 26, T + i);
    meter('NAKED CAT', '#ff9ad5', 'JAY', '#3b7bff', lerp(-0.5, 0.5, ease(u / d)), seg(u, 0, 0.3));
  };
  SH[35] = (u, d, S) => {
    crowdWalk(10, 20, [10, 110]);
    const k = u / d;
    catPose(V(lerp(-12, -4, k), 0.3, 7.6), Math.PI / 2, { shades: true, walk: T * 7, walkAmt: 1, face: 'smug', pitch: -0.2 });
    const j = put(C.jayCut, V(lerp(-18, -10, k), 0.3, 7.6), Math.PI / 2); j.walk = T * 7; j.walkAmt = 0.8; j.expr = 'cry'; j.armL = [-1.55, -0.3]; j.armR = [-1.55, -0.3]; j.hunch = 0.15;
    attach(P.bags, C.jayCut.upper, 0, 1.3, 1.5, 0, 0, Math.sin(T * 5) * 0.12);
    camSet(V(lerp(-14, -7, k), 4.0, -3.5), V(lerp(-14.5, -7.5, k), 2.8, 7.6), 56);
    pill('0:02', W_OUT / 2, 330, seg(u, 0.1, 0.4), '#e63946', '#fff', 110);
    meter('NAKED CAT', '#ff9ad5', 'JAY', '#3b7bff', lerp(0.5, 1.0, easeOut(seg(u, 0, 0.5))), 1);
  };
  SH[36] = (u, dFull, S) => {
    const END = 3.0, d = dFull - END;   // last 3 s are the FOLLOW & SHARE end card
    if (u > d) { endCard(u - d, END); return; }
    mood('sunset'); P.arena.visible = true; crowd({ point: true, hype: 1 });
    const lift = easeOut(seg(u, 0, 0.7));
    const h1 = onStage(npcs[2], -0.75, 0, 0); h1.armL = [-3.0, 0]; h1.armR = [-3.0, 0]; h1.expr = 'grin';
    const h2 = onStage(npcs[3], 0.75, 0, 0); h2.armL = [-3.0, 0]; h2.armR = [-3.0, 0]; h2.expr = 'grin';
    const off = seg(u, d * 0.42, d * 0.62);
    catPose(ar(0, 0.62 + lerp(0.5, 5.8, lift), 0), 0, { shades: off < 1, face: off > 0.5 ? 'menace' : 'smug', pitch: lerp(-0.05, 0.12, off) });
    cat.shades.position.y = -off * 0.9; cat.shades.rotation.x = off * 0.5;
    const zoom = ease(seg(u, d * 0.35, d * 0.75));
    camSet(ar(0, lerp(6.5, 9.1, zoom), lerp(12, 6.6, zoom)), ar(0, lerp(6, 8.9, zoom), 0), lerp(50, 34, zoom));
    if (zoom < 0.5) confetti(u / d);
    if (off >= 1) { ov(() => { const g = X.createRadialGradient(W_OUT / 2, H_OUT / 2, H_OUT * 0.18, W_OUT / 2, H_OUT / 2, H_OUT * 0.62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)'); X.fillStyle = g; X.fillRect(0, 0, W_OUT, H_OUT); }); }
    tint('#000000', seg(u, d - 0.7, d - 0.05));
  };

  const endCard = (u, D) => {
    mood('sunset'); P.arena.visible = true; camSet(ar(0, 40, 60), ar(0, 0, 0), 50);
    ov(() => {
      const bg = X.createLinearGradient(0, 0, 0, H_OUT); bg.addColorStop(0, '#2a0a5e'); bg.addColorStop(1, '#7b2bd1'); X.fillStyle = bg; X.fillRect(0, 0, W_OUT, H_OUT);
      X.save(); X.globalAlpha = 0.12; X.translate(W_OUT / 2, H_OUT * 0.42); X.rotate(u * 0.4); X.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { X.rotate(Math.PI / 6); X.beginPath(); X.moveTo(0, 0); X.lineTo(-90, -1400); X.lineTo(90, -1400); X.fill(); } X.restore();
      for (let i = 0; i < 14; i++) { const k = ((u * 0.5 + rnd(i)) % 1); X.save(); X.globalAlpha = 1 - k; X.font = 'bold 80px sans-serif'; X.textAlign = 'center'; X.fillStyle = i % 2 ? '#ff4fa0' : '#ff8fcf'; X.fillText('♥', rnd(i + 3) * W_OUT, H_OUT - k * H_OUT * 0.9); X.restore(); }
      const pop = (t0) => easeBack(clamp((u - t0) * 3));
      const word = (txt, y, t0, col, size, rot) => { const k = pop(t0); if (k <= 0) return; X.save(); X.translate(W_OUT / 2, y); X.scale(k, k); X.rotate(rot + Math.sin(u * 4) * 0.02); X.font = `${size}px "Luckiest Guy"`; X.textAlign = 'center'; X.textBaseline = 'middle'; X.lineJoin = 'round'; X.lineWidth = size * 0.2; X.strokeStyle = '#000'; X.strokeText(txt, 0, 0); X.fillStyle = col; X.fillText(txt, 0, 0); X.restore(); };
      word('FOLLOW', H_OUT * 0.27, 0.1, '#ffe14d', 210, -0.06);
      word('&', H_OUT * 0.36, 0.3, '#ffffff', 120, 0);
      word('SHARE', H_OUT * 0.45, 0.45, '#7dff7a', 210, 0.05);
      word('!!!', H_OUT * 0.545, 0.65, '#ff4fa0', 190, -0.04);
      // follow button with a tapping hand
      const kb = pop(0.9); if (kb > 0) { const press = u > 1.5 && u < 1.75 ? 0.92 : 1; X.save(); X.translate(W_OUT / 2 - 170, H_OUT * 0.68); X.scale(kb * press, kb * press); X.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(X, -200, -60, 400, 130, 65); X.fill(); X.fillStyle = u > 1.6 ? '#3a3a44' : '#fe2c55'; roundRect(X, -200, -70, 400, 130, 65); X.fill(); X.font = '70px "Luckiest Guy"'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillStyle = '#fff'; X.fillText(u > 1.6 ? 'FOLLOWING ✓' : '+ FOLLOW', 0, 2); X.restore(); }
      const ks = pop(1.1); if (ks > 0) { X.save(); X.translate(W_OUT / 2 + 250, H_OUT * 0.68); X.scale(ks, ks); X.fillStyle = '#ffffff'; X.beginPath(); X.arc(0, 0, 80, 0, 7); X.fill(); X.fillStyle = '#ff8a1f'; X.beginPath(); X.moveTo(-36, 30); X.quadraticCurveTo(-30, -20, 14, -20); X.lineTo(14, -48); X.lineTo(52, -4); X.lineTo(14, 38); X.lineTo(14, 10); X.quadraticCurveTo(-14, 8, -36, 30); X.fill(); X.font = '42px "Luckiest Guy"'; X.textAlign = 'center'; X.fillStyle = '#fff'; X.lineWidth = 8; X.strokeStyle = '#000'; X.strokeText('SHARE', 0, 130); X.fillText('SHARE', 0, 130); X.restore(); }
      if (u > 1.2) { const hx = W_OUT / 2 - 110 + Math.sin(Math.min(1, (u - 1.2) * 2) * Math.PI / 2) * -40, hy = H_OUT * 0.68 + 90 + (u > 1.5 && u < 1.75 ? -20 : 0); X.save(); X.translate(hx, hy); X.rotate(-0.35); X.fillStyle = '#ffe0c0'; X.strokeStyle = '#000'; X.lineWidth = 6; roundRect(X, -24, -90, 48, 110, 24); X.fill(); X.stroke(); roundRect(X, -44, 0, 88, 90, 30); X.fill(); X.stroke(); X.restore(); }
      for (let i = 0; i < 6; i++) { const x = 150 + i * 160, y = H_OUT * 0.85 + Math.sin(u * 3 + i) * 30; X.save(); X.translate(x, y); X.rotate(u * 2 + i); X.fillStyle = '#ffe14d'; X.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? 8 : 30; const a = k * Math.PI / 4; X.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } X.fill(); X.restore(); }
      X.fillStyle = '#000'; X.globalAlpha = 1 - clamp(u / 0.25); X.fillRect(0, 0, W_OUT, H_OUT); X.globalAlpha = 1;
    });
  };

  // ---------------- captions ----------------
  const SPEAKER = { MARLAX: ['MARLAX', '#9c4a24', C.marlax], REFEREE: ['REFEREE', '#111111', C.ref], BARBER: ['BARBER', '#1d5fd6', C.barber], CROWD: ['CROWD', '#7b2bd1', null] };
  const chunks = timing.shots.map((S) => {
    const out2 = []; let cur = null;
    S.words.forEach((x) => {
      const clean = x.w.replace(/[.,:;]+$/g, '').replace(/\.\.\./g, '');
      const key = clean.toLowerCase().replace(/[^a-z0-9'-]/g, '');
      const word = { t: clean.toUpperCase(), hl: S.hl.includes(key) };
      const brk = /[.,?!:]$/.test(x.w) || /\.\.\.$/.test(x.w);
      if (!cur || cur.words.length >= 2 || (cur.len + clean.length > 11)) { cur = { s: x.s, words: [], len: 0, e: x.e }; out2.push(cur); }
      cur.words.push(word); cur.len += clean.length; cur.e = x.e; if (brk) cur = null;
    });
    out2.forEach((c, i) => { c.end = i + 1 < out2.length ? out2[i + 1].s : Math.min(S.start + S.dur, c.e + 0.35); });
    return out2;
  });
  const drawCaption = (si, t) => {
    const S = timing.shots[si]; const c = chunks[si].find((c2) => t >= c2.s - 0.02 && t < c2.end); if (!c) return;
    const pop = 1 + 0.22 * Math.max(0, 1 - (t - c.s) / 0.1); const size = 128, y = H_OUT * 0.70;
    X.save(); X.font = `${size}px "Luckiest Guy"`; X.textBaseline = 'middle'; X.lineJoin = 'round';
    const parts = c.words.map((wd) => ({ ...wd, w: X.measureText(wd.t).width })); const gap = 34; const total = parts.reduce((a, p2) => a + p2.w, 0) + gap * (parts.length - 1);
    const sc = Math.min(pop, (W_OUT - 100) / total); X.translate(W_OUT / 2, y); X.scale(sc, sc); let x = -total / 2;
    for (const p2 of parts) { X.lineWidth = 26; X.strokeStyle = '#000'; X.strokeText(p2.t, x, 6); X.fillStyle = p2.hl ? '#ffe14d' : '#ffffff'; X.fillText(p2.t, x, 0); x += p2.w + gap; }
    X.restore();
    const sp2 = SPEAKER[S.who];
    if (sp2) { X.save(); X.font = '58px "Luckiest Guy"'; const tw = X.measureText(sp2[0]).width; X.fillStyle = sp2[1]; roundRect(X, W_OUT / 2 - tw / 2 - 30, y - 175, tw + 60, 78, 39); X.fill(); X.lineWidth = 6; X.strokeStyle = '#fff'; X.stroke(); X.fillStyle = '#fff'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(sp2[0], W_OUT / 2, y - 132); X.restore(); }
  };

  // ---------------- frame ----------------
  const shots = timing.shots;
  async function renderFrame(t) {
    T = t; shake = 0; OV = [];
    let si = shots.findIndex((S) => t >= S.start && t < S.start + S.dur); if (si < 0) si = shots.length - 1;
    const S = shots[si]; const u = t - S.start;
    used.clear(); allChars.forEach((c) => { c.group.visible = false; c.reset(); c.group.rotation.set(0, 0, 0); c.group.scale.setScalar(1); });
    dynamic.forEach((o) => (o.visible = false)); holdables.forEach((o) => (o.visible = false)); cat.g.visible = false;
    mood('day'); W.beachTick && W.beachTick(t);
    SH[S.id](u, S.dur, S);
    if (S.id === 11) { P.cushion.visible = true; P.cushion.position.copy(ar(-1.5, 0.95, 0)); }
    allChars.forEach((c) => { if (!c.group.visible) c.group.rotation.order = 'XYZ'; });
    const sp2 = SPEAKER[S.who];
    if (sp2 && sp2[2] && t >= S.vo_start && t < S.vo_start + S.vo_dur) { const e = S.env[Math.floor((t - S.vo_start) * 60)] || 0; sp2[2].s.talk = e > 0.22 ? 'open' : false; }
    if (S.who === 'CROWD' && t >= S.vo_start && t < S.vo_start + S.vo_dur) npcs.forEach((c) => { if (used.has(c)) c.s.talk = 'open'; });
    used.forEach((c) => c.apply(t));
    if (shake > 0) { cam.position.x += (rnd(t * 60) - 0.5) * shake * 2; cam.position.y += (rnd(t * 60 + 9) - 0.5) * shake * 2; }
    const tgt = cam.userData.target || V(0, 0, 0); const ext = clamp(cam.position.distanceTo(tgt) * 1.2, 25, 170);
    sun.position.set(tgt.x + 40, tgt.y + 70, tgt.z + 35); sun.target.position.copy(tgt);
    const sc2 = sun.shadow.camera; sc2.left = sc2.bottom = -ext; sc2.right = sc2.top = ext; sc2.near = 1; sc2.far = 300; sc2.updateProjectionMatrix();
    renderer.render(scene, cam);
    X.drawImage(glc, 0, 0, W_OUT, H_OUT);
    const vg = X.createRadialGradient(W_OUT / 2, H_OUT / 2, H_OUT * 0.35, W_OUT / 2, H_OUT / 2, H_OUT * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.28)'); X.fillStyle = vg; X.fillRect(0, 0, W_OUT, H_OUT);
    OV.forEach((f) => f());
    drawCaption(si, t);
  }
  return { renderFrame, out };
}
