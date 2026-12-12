import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as THREE from 'three';
import { Toon, toonDog } from './toon.js';
const W = 1080, H = 1350;
const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
const comp = document.createElement('canvas'); comp.width = W; comp.height = H; document.body.appendChild(comp); const cg = comp.getContext('2d');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(26, W / H, 0.1, 500);
scene.add(new THREE.HemisphereLight('#ffffff', '#c8b8a8', 1.3));
const sun = new THREE.DirectionalLight('#fff3df', 2.2); sun.position.set(12, 30, 24); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; scene.add(sun);
const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: '#f4e9dc', roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const SK = { lt: '#f6d2b4', md: '#e0ac7e', tan: '#c08a5e', dk: '#8a5a3a' };
const SHEETS = [
  { title: 'BIG BROTHER (YOU)', bg: '#bfe6ff', items: [
    ['A', 'Green hoodie', { skin: SK.md, top: '#5fa877', pants: '#3a4258', shoes: '#ffffff', hair: 'short', hairColor: '#4a2e1a', strings: true }, 'deadpan'],
    ['B', 'Red cap', { skin: SK.dk, top: '#3b6fd8', pants: '#2a2a2a', shoes: '#e8423f', hair: 'cap', capColor: '#e8423f', hairColor: '#1a1a1a', logo: '#ffd23f' }, 'deadpan'],
    ['C', 'Curly', { skin: SK.lt, top: '#ff9f43', pants: '#3a4258', shoes: '#ffffff', hair: 'curlyboy', hairColor: '#7a4a24', stripes: '#ffffff' }, 'deadpan'],
  ] },
  { title: 'MIDDLE SISTER (THE BOSS)', bg: '#ffd6ea', items: [
    ['A', 'Bun', { skin: SK.md, top: '#e8427a', pants: '#3a4258', shoes: '#ffffff', hair: 'bun', hairColor: '#4a2e1a', lashes: true, kid: 0.6 }, 'smug'],
    ['B', 'Ponytail', { skin: SK.tan, top: '#9b6bd1', top2: '#ffffff', pants: '#2a2a2a', shoes: '#ff7ab8', hair: 'pony', hairColor: '#1a1a1a', lashes: true, bow: '#ffd23f', kid: 0.6 }, 'smug'],
    ['C', 'Long hair', { skin: SK.lt, top: '#ffd23f', pants: '#5a7ad8', shoes: '#ffffff', hair: 'long', hairColor: '#c89a3a', lashes: true, freckles: true, kid: 0.6 }, 'smug'],
  ] },
  { title: 'LITTLE SISTER (THE CUTE ONE)', bg: '#fff0b8', items: [
    ['A', 'Pigtails', { skin: SK.md, top: '#ff7ab8', pants: '#ff7ab8', shoes: '#ffffff', hair: 'pigtails', hairColor: '#4a2e1a', bow: '#ffd23f', lashes: true, blush: true, dress: true, kid: 1 }, 'happy', 0.75],
    ['B', 'Afro puffs', { skin: SK.dk, top: '#22b5a5', pants: '#ffd23f', shoes: '#ff5ab0', hair: 'afro', hairColor: '#1a1a1a', lashes: true, blush: true, kid: 1 }, 'happy', 0.75],
    ['C', 'Bob', { skin: SK.lt, top: '#9b6bd1', pants: '#9b6bd1', shoes: '#ffd23f', hair: 'bob', hairColor: '#e8504a', lashes: true, blush: true, freckles: true, dress: true, kid: 1 }, 'happy', 0.75],
  ] },
  { title: 'MOM & DAD', bg: '#d8f0c8', items: [
    ['MOM A', '', { skin: SK.md, top: '#5ab0ff', pants: '#3d405b', shoes: '#ffffff', hair: 'long', hairColor: '#5a3a1a', lashes: true }, 'deadpan'],
    ['MOM B', '', { skin: SK.dk, top: '#c0504d', pants: '#2a2a2a', shoes: '#111111', hair: 'bun', hairColor: '#1a1a1a', lashes: true, glasses: '#1a1a1a' }, 'deadpan'],
    ['DAD A', '', { skin: SK.md, top: '#3a6a4a', pants: '#6a5a4a', shoes: '#3a2a1a', hair: 'short', hairColor: '#3a2414', beard: '#3a2414' }, 'deadpan', 1.05],
    ['DAD B', '', { skin: SK.lt, top: '#ffffff', pants: '#2a2a2a', shoes: '#3a2a1a', hair: 'buzz', hairColor: '#8a6a4a', tie: '#2f6fd6', glasses: '#3a3a3a' }, 'deadpan', 1.05],
  ] },
  { title: 'THE DOG', bg: '#ffe0c0', dogs: [
    ['A', 'Golden', { fur: '#e8b04a', belly: '#f6d89a', ear: '#c8902a', floppy: true, collar: '#e8423f' }],
    ['B', 'Husky', { fur: '#6a7080', belly: '#ffffff', ear: '#4a505a', collar: '#2f6fd6' }],
    ['C', 'Little white', { fur: '#f4f0ea', belly: '#ffffff', ear: '#c8a888', floppy: true, spot: '#c8a888', collar: '#ff5ab0', s: 0.75 }],
  ] },
];
let group = null;
function build(i) {
  if (group) scene.remove(group); group = new THREE.Group(); scene.add(group);
  const sh = SHEETS[i]; const list = sh.items || sh.dogs; const n = list.length; const gap = sh.dogs ? 3.4 : (n === 4 ? 2.45 : 2.8);
  const xs = list.map((_, k) => (k - (n - 1) / 2) * gap);
  list.forEach((it, k) => {
    if (sh.dogs) { const d = toonDog(it[2]); d.position.set(xs[k], 0, 0); d.rotation.y = 0.45; d.position.z = -0.4; group.add(d); return; }
    const c = new Toon(it[2]); c.expr(it[3]); c.root.scale.setScalar(it[4] || 1); c.root.position.set(xs[k], 0, 0); c.root.rotation.y = 0.3 - xs[k] * 0.03; if (sh.title.startsWith('MIDDLE')) { c.arms.r.rotation.set(-1.45, 0, 0.25); } group.add(c.root);
  });
  scene.background = new THREE.Color(sh.bg);
  const span = (n - 1) * gap + (sh.dogs ? 3.4 : 2.4); const dist = (span / 2) / Math.tan(THREE.MathUtils.degToRad(26 * W / H / 2)) * 1.05;
  camera.position.set(0, 2.8, dist); camera.lookAt(0, sh.dogs ? 1.4 : 1.9, 0);
  renderer.render(scene, camera);
  cg.clearRect(0, 0, W, H); cg.drawImage(canvas, 0, 0);
  cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.lineJoin = 'round';
  const txt = (s, x, y, size, fill) => { cg.font = `${size}px "Luckiest Guy"`; cg.lineWidth = size * 0.18; cg.strokeStyle = '#000'; cg.strokeText(s, x, y); cg.fillStyle = fill; cg.fillText(s, x, y); };
  let ts = 88; cg.font = `${ts}px "Luckiest Guy"`; while (cg.measureText(sh.title).width > W * 0.9) { ts -= 4; cg.font = `${ts}px "Luckiest Guy"`; }
  txt(sh.title, W / 2, 110, ts, '#ffd23f');
  list.forEach((it, k) => { const v = new THREE.Vector3(xs[k], 0, 0).project(camera); const x = (v.x * 0.5 + 0.5) * W; const fy = (-v.y * 0.5 + 0.5) * H; txt(it[0], x, fy + 90, n === 4 ? 52 : 80, '#ffffff'); if (it[1]) txt(it[1], x, fy + 160, n === 4 ? 30 : 38, '#ffffff'); });
  return comp.toDataURL('image/png');
}
(async () => {
  const ff = new FontFace('Luckiest Guy', 'url(/node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2)'); document.fonts.add(await ff.load());
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
  window.N = SHEETS.length; window.sheet = build; window.READY = true;
})().catch((e) => { window.ERR = String(e.stack || e); });
