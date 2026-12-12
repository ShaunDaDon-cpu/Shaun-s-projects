import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as THREE from 'three';
import { Toon, toonDog } from './toon.js';
import { bean, bigeye, noodle, mochi } from './styles.js';
import { CAST } from './cast.js';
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
const FAM = [
  ['YOU', { skin: '#e0ac7e', top: '#22a5a0', pants: '#3a4258', shoes: '#ffffff', hair: '#4a2e1a', style: 'spiky', strings: true }],
  ['BOSS SISTER', { skin: '#c08a5e', top: '#e8427a', pants: '#2a2a2a', shoes: '#ffffff', hair: '#1a1a1a', style: 'pony', bow: '#ffd23f' }],
  ['LITTLE SISTER', { skin: '#f6d2b4', top: '#ffd23f', pants: '#ffd23f', shoes: '#ff5ab0', hair: '#c0602a', style: 'pigtails', bow: '#ff5ab0', dress: true, open: true }],
];
const SC = [1, 0.9, 0.72];
const STY = (title, bg, fn, kidS) => ({ title, bg, custom: FAM.map((f, i) => [f[0], '', () => fn({ ...f[1], s: i === 2 ? kidS : SC[i] })]) });
const castItem = (k, fn, e) => [k, '', () => { if (k === 'DOG') { const d = toonDog(CAST.dog); d.rotation.y = 0.5; return d; } const t = new Toon(CAST[fn]); t.expr(e); t.root.scale.setScalar(CAST[fn].s || 1); return t.root; }];
const SHEETS = [
  { title: 'THE FAMILY', bg: '#bfe6ff', custom: [castItem('DAD', 'dad', 'deadpan'), castItem('MOM', 'mom', 'deadpan'), castItem('YOU', 'you', 'deadpan'), castItem('BOSS SIS', 'boss', 'smug'), castItem('LIL SIS', 'lil', 'happy'), castItem('DOG', 'dog')] },
  STY('STYLE 1: JELLY BEAN', '#c8f0e0', bean, 0.72),
  STY('STYLE 2: BIG EYES', '#ffd6ea', bigeye, 0.75),
  STY('STYLE 3: NOODLE', '#d8dcff', noodle, 0.7),
  STY('STYLE 4: MOCHI', '#fff0b8', mochi, 0.72),
];
let group = null;
function build(i) {
  if (group) scene.remove(group); group = new THREE.Group(); scene.add(group);
  const sh = SHEETS[i]; const list = sh.items || sh.dogs || sh.custom; const n = list.length; const gap = sh.custom ? (n === 6 ? 2.6 : 3.1) : sh.dogs ? 3.4 : (n === 4 ? 2.45 : 2.8);
  const xs = list.map((_, k) => (k - (n - 1) / 2) * gap);
  list.forEach((it, k) => {
    if (sh.custom) { const o = it[2](); o.position.set(xs[k], 0, 0); o.rotation.y = n === 3 ? [0.3, -0.5, 0.2][k] : (o.rotation.y || 0); group.add(o); return; }
    if (sh.dogs) { const d = toonDog(it[2]); d.position.set(xs[k], 0, 0); d.rotation.y = 0.45; d.position.z = -0.4; group.add(d); return; }
    const c = new Toon(it[2]); c.expr(it[3]); c.root.scale.setScalar(it[4] || 1); c.root.position.set(xs[k], 0, 0); c.root.rotation.y = 0.3 - xs[k] * 0.03; if (sh.title.startsWith('MIDDLE')) { c.arms.r.rotation.set(-1.45, 0, 0.25); } group.add(c.root);
  });
  scene.background = new THREE.Color(sh.bg);
  const span = (n - 1) * gap + (sh.custom ? 3.0 : sh.dogs ? 3.4 : 2.4); const dist = (span / 2) / Math.tan(THREE.MathUtils.degToRad(26 * W / H / 2)) * 1.05;
  camera.position.set(0, 2.8, dist); camera.lookAt(0, sh.custom ? (sh.title.includes('NOODLE') ? 2.9 : 1.9) : sh.dogs ? 1.4 : 1.9, 0);
  renderer.render(scene, camera);
  cg.clearRect(0, 0, W, H); cg.drawImage(canvas, 0, 0);
  cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.lineJoin = 'round';
  const txt = (s, x, y, size, fill) => { cg.font = `${size}px "Luckiest Guy"`; cg.lineWidth = size * 0.18; cg.strokeStyle = '#000'; cg.strokeText(s, x, y); cg.fillStyle = fill; cg.fillText(s, x, y); };
  let ts = 88; cg.font = `${ts}px "Luckiest Guy"`; while (cg.measureText(sh.title).width > W * 0.9) { ts -= 4; cg.font = `${ts}px "Luckiest Guy"`; }
  txt(sh.title, W / 2, 110, ts, '#ffd23f');
  list.forEach((it, k) => { const v = new THREE.Vector3(xs[k], 0, 0).project(camera); const x = (v.x * 0.5 + 0.5) * W; const fy = (-v.y * 0.5 + 0.5) * H; txt(it[0], x, fy + 90, sh.custom ? 44 : n === 4 ? 52 : 80, '#ffffff'); if (it[1]) txt(it[1], x, fy + 160, n === 4 ? 30 : 38, '#ffffff'); });
  return comp.toDataURL('image/png');
}
(async () => {
  const ff = new FontFace('Luckiest Guy', 'url(/node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2)'); document.fonts.add(await ff.load());
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
  window.N = SHEETS.length; window.sheet = build; window.READY = true;
})().catch((e) => { window.ERR = String(e.stack || e); });
