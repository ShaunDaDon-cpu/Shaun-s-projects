import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as THREE from 'three';
import { Person } from './human.js';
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
const pair = (k, e) => [k[0], k[1], () => { const t = k[2].person ? new Person(k[2]) : new Toon(k[2]); t.expr(e); t.root.scale.setScalar(k[2].s || 1); return t.root; }];
const PAIRS = [
  ['PAIR A: DINO NIGHT', '#c8e8ff',
    ['BROTHER', 'Hoodie + pj pants', { teen: true, skin: '#e0ac7e', top: '#3a4258', pants: '#5a7ad8', pj: '#9fc4ff', shoes: '#2a2a2a', socks: '#ffffff', hair: 'short', hairColor: '#2a1a10', hoodDown: true, strings: true, bags: true }],
    ['SISTER', 'Dino onesie', { kid: 1, skin: '#e0ac7e', top: '#5ccf7a', pants: '#5ccf7a', shoes: '#5ccf7a', hairColor: '#2a1a10', lashes: true, blush: true, onesie: { kind: 'dino', color: '#5ccf7a', spike: '#ffd23f', belly: '#d8f5c0' }, teddy: '#c8905a', s: 0.75 }]],
  ['PAIR B: BUNNY + HEADPHONES', '#ffd6ea',
    ['BROTHER', 'Headphones + tee', { teen: true, skin: '#8a5a3a', top: '#ffffff', pants: '#2a2a2a', pj: '#e8423f', shoes: '#e8423f', socks: '#ffffff', hair: 'buzz', hairColor: '#1a1a1a', headphones: '#2a2a2a', logo: '#3b6fd8', bags: true }],
    ['SISTER', 'Bunny onesie', { kid: 1, skin: '#8a5a3a', top: '#f4f0ea', pants: '#f4f0ea', shoes: '#ffb6c8', hairColor: '#1a1a1a', lashes: true, blush: true, onesie: { kind: 'bunny', color: '#f4f0ea', belly: '#ffd6e2' }, teddy: '#8a6a4a', s: 0.75 }]],
  ['PAIR C: CURLY + BEAR', '#fff0b8',
    ['BROTHER', 'Curly + stripes', { teen: true, skin: '#f6d2b4', top: '#ff9f43', stripes: '#ffffff', pants: '#3a4258', pj: '#ffd23f', shoes: '#ffffff', socks: '#3a4258', hair: 'curlyboy', hairColor: '#7a4a24', bags: true, freckles: true }],
    ['SISTER', 'Bear onesie', { kid: 1, skin: '#f6d2b4', top: '#b07a4a', pants: '#b07a4a', shoes: '#b07a4a', hairColor: '#7a4a24', lashes: true, blush: true, freckles: true, onesie: { kind: 'bear', color: '#b07a4a', belly: '#f0d0a8' }, teddy: '#ff9ab8', s: 0.75 }]],
  ['PAIR D: SLEEPY + BONNET', '#d8f0c8',
    ['BROTHER', 'Messy + robe', { teen: true, skin: '#c08a5e', top: '#7a5ad8', pants: '#7a5ad8', pj: '#ffd23f', shoes: '#ffffff', hair: 'spiky', hairColor: '#1a1a1a', hoodDown: true, bags: true }],
    ['SISTER', 'Silk bonnet', { kid: 1, skin: '#c08a5e', top: '#ff7ab8', pants: '#ff7ab8', shoes: '#ffffff', socks: '#ffd23f', hairColor: '#1a1a1a', lashes: true, blush: true, bonnet: '#c070e0', dress: true, teddy: '#e8b04a', s: 0.75 }]],
];
const HB = { person: true, human: true, facet: true, skin: '#f6d2b4', top: '#ff9f43', stripes: '#ffffff', pants: '#3a4258', shoes: '#ffffff', socks: '#3a4258', hair: 'curlyboy', hairColor: '#7a4a24', bags: true, freckles: true, sleeves: 'short' };
const HS = { person: true, human: true, facet: true, kid: 1, skin: '#f6d2b4', top: '#b07a4a', pants: '#b07a4a', shoes: '#b07a4a', hairColor: '#7a4a24', lashes: true, blush: true, freckles: true, onesie: { kind: 'bear', color: '#b07a4a', belly: '#f0d0a8' }, teddy: '#ff9ab8' };
if (location.hash === '#human') PAIRS.splice(0, PAIRS.length, ['LONG PAIR C', '#5b7fa8', ['BROTHER', 'Long body', HB], ['SISTER', 'Long body', HS]], ['LONG PAIR C', '#e9d8c4', ['BROTHER', 'Annoyed', HB], ['SISTER', 'Puppy', HS]]);
const SHEETS = PAIRS.map(([title, bg, b, g]) => ({ title, bg, custom: [pair(b, title === 'LONG PAIR C' && bg === '#e9d8c4' ? 'annoyed' : 'deadpan'), pair(g, bg === '#e9d8c4' ? 'puppy' : 'happy')] }));
let group = null;
function build(i) {
  if (group) scene.remove(group); group = new THREE.Group(); scene.add(group);
  const sh = SHEETS[i]; const list = sh.items || sh.dogs || sh.custom; const n = list.length; const gap = sh.custom ? (n === 6 ? 2.6 : n === 2 ? 2.7 : 3.1) : sh.dogs ? 3.4 : (n === 4 ? 2.45 : 2.8);
  const xs = list.map((_, k) => (k - (n - 1) / 2) * gap);
  list.forEach((it, k) => {
    if (sh.custom) { const o = it[2](); o.position.set(xs[k], 0, 0); o.rotation.y = n === 2 ? [0.25, -0.25][k] : n === 3 ? [0.3, -0.5, 0.2][k] : (o.rotation.y || 0); group.add(o); return; }
    if (sh.dogs) { const d = toonDog(it[2]); d.position.set(xs[k], 0, 0); d.rotation.y = 0.45; d.position.z = -0.4; group.add(d); return; }
    const c = new Toon(it[2]); c.expr(it[3]); c.root.scale.setScalar(it[4] || 1); c.root.position.set(xs[k], 0, 0); c.root.rotation.y = 0.3 - xs[k] * 0.03; if (sh.title.startsWith('MIDDLE')) { c.arms.r.rotation.set(-1.45, 0, 0.25); } group.add(c.root);
  });
  scene.background = new THREE.Color(sh.bg);
  const span = (n - 1) * gap + (sh.custom ? 3.0 : sh.dogs ? 3.4 : 2.4); const dist = (span / 2) / Math.tan(THREE.MathUtils.degToRad(26 * W / H / 2)) * 1.05;
  camera.position.set(0, 2.8, dist); camera.lookAt(0, sh.custom ? (n === 2 ? 2.6 : sh.title.includes('NOODLE') ? 2.9 : 1.9) : sh.dogs ? 1.4 : 1.9, 0);
  renderer.render(scene, camera);
  cg.clearRect(0, 0, W, H); cg.drawImage(canvas, 0, 0);
  cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.lineJoin = 'round';
  const txt = (s, x, y, size, fill) => { cg.font = `${size}px "Luckiest Guy"`; cg.lineWidth = size * 0.18; cg.strokeStyle = '#000'; cg.strokeText(s, x, y); cg.fillStyle = fill; cg.fillText(s, x, y); };
  let ts = 88; cg.font = `${ts}px "Luckiest Guy"`; while (cg.measureText(sh.title).width > W * 0.9) { ts -= 4; cg.font = `${ts}px "Luckiest Guy"`; }
  txt(sh.title, W / 2, 110, ts, '#ffd23f');
  list.forEach((it, k) => { const v = new THREE.Vector3(xs[k], 0, 0).project(camera); const x = (v.x * 0.5 + 0.5) * W; const fy = (-v.y * 0.5 + 0.5) * H; txt(it[0], x, fy + 90, sh.custom ? 44 : n === 4 ? 52 : 80, '#ffffff'); if (it[1]) txt(it[1], x, fy + (sh.custom ? 145 : 160), n === 4 ? 30 : 38, '#ffffff'); });
  return comp.toDataURL('image/png');
}
(async () => {
  const ff = new FontFace('Luckiest Guy', 'url(/node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2)'); document.fonts.add(await ff.load());
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
  window.N = SHEETS.length; window.sheet = build; window.READY = true;
})().catch((e) => { window.ERR = String(e.stack || e); });
