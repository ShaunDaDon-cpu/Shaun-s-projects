// EXTRA HOURS — shot list, cast, captions, compositor. Deterministic: frame -> image.
import { THREE, Char, Props, box, cyl, sphere, group, mat, canvasTex, rr, clamp, lerp, smooth, easeOut, easeIn, easeInOut, backOut, seg, hash, noise1 } from './lib.js';
import { buildTown, buildKitchen, buildBedroom, buildBankInterior, buildLiving, dog, textSign } from './sets.js';

export const W = 1080, H = 1920, FPS = 60;

// ---------------- renderer / scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 900);
const out = document.createElement('canvas'); out.width = W; out.height = H;
const ctx = out.getContext('2d'); document.body.appendChild(out); out.style.width = '360px';

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color('#4fb3ff') }, bot: { value: new THREE.Color('#dff3ff') } },
  vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vp;\nvoid main(){ float h = clamp(vp.y*1.4+0.15,0.0,1.0); gl_FragColor = vec4(mix(bot,top,pow(h,0.8)),1.0);\n#include <colorspace_fragment>\n}',
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat); scene.add(sky);
const hemi = new THREE.HemisphereLight(0xffffff, 0xb8c7d9, 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
scene.add(sun, sun.target);

const OX = { town: 0, kitchen: 200, bed: 300, bank: 400, living: 500 };
const sets = { town: buildTown(), kitchen: buildKitchen(), bed: buildBedroom(), bank: buildBankInterior(), living: buildLiving() };
Object.values(sets).forEach(s => scene.add(s));

function textSprite(txt, col, stroke = '#1d1a22', size = 1) {
  const tex = canvasTex(512, 256, (c) => { c.font = '150px Lilita'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 22; c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(txt, 256, 128); c.fillStyle = col; c.fillText(txt, 256, 128); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.scale.set(2 * size, size, 1); scene.add(s); s.visible = false; return s;
}
const zs = [0, 1, 2].map(() => textSprite('Z', '#bde0fe', '#1d3557', 0.8));
const coinTxt = textSprite('+25¢', '#ffd23f', '#1d1a22', 1.0);
const plusTxt = textSprite('+4 HRS', '#ffd23f', '#1d1a22', 1.2);

// ---------------- cast ----------------
const SK = { a: '#f1c27d', b: '#e0ac69', c: '#c68642', d: '#8d5524', e: '#a1665e', f: '#ffdbac' };
const C = {};
function mk(name, o) { const c = new Char({ id: Object.keys(C).length + 1, ...o }); C[name] = c; scene.add(c.root); c.root.visible = false; return c; }
const MOM_DARK = '#2b1a14', MOM_GREY = '#a7a7a7';
mk('theo', { skin: SK.d, hair: 'curly', hairColor: '#1a1110', shirt: '#f4a261', outfit: 'clockhoodie', pants: '#3d5a80', shoes: '#fff', scale: 0.78 });
mk('theoPJ', { skin: SK.d, hair: 'curly', hairColor: '#1a1110', shirt: '#4361ee', outfit: 'stars', pants: '#4361ee', scale: 0.78 });
mk('mom', { skin: SK.d, hair: 'long', hairColor: MOM_DARK, uniqueHair: true, shirt: '#e76f51', outfit: 'apron', pants: '#264653', shoes: '#222' });
mk('momHome', { skin: SK.d, hair: 'bob', hairColor: MOM_DARK, uniqueHair: true, shirt: '#ffcdb2', outfit: 'robe', pants: '#b5838d' });
mk('clerk', { skin: SK.a, hair: 'bob', hairColor: '#e9c46a', glasses: 'round', shirt: '#14213d', outfit: 'banker', pants: '#14213d' });
mk('rich', { skin: SK.f, hair: 'short', hairColor: '#f6d55c', glasses: 'sun', shirt: '#ffd23f', outfit: 'gold', pants: '#fffaf0', shoes: '#7b2cbf', scale: 0.78 });
mk('butler', { skin: SK.b, hair: 'short', hairColor: '#dcdcdc', shirt: '#111', outfit: 'suit', pants: '#111', shoes: '#111' });
mk('suitguy', { skin: SK.c, hair: 'short', hairColor: '#111', shirt: '#264653', outfit: 'suit', pants: '#264653', shoes: '#111' });
mk('cust1', { skin: SK.a, hair: 'ponytail', hairColor: '#7a2e2e', shirt: '#8338ec', outfit: 'tee', pants: '#2b2d42' });
mk('cust2', { skin: SK.e, hair: 'curly', hairColor: '#111', shirt: '#2a9d8f', outfit: 'tee', pants: '#495057' });
mk('kidc', { skin: SK.b, hair: 'pigtails', hairColor: '#c1121f', shirt: '#ff6fa3', outfit: 'tee', pants: '#3a86ff', scale: 0.7 });
// props
const atmHG = Props.hourglass(0.7); C.suitguy.hold('R', atmHG); atmHG.rotation.x = Math.PI; atmHG.position.y = -0.1;
const brief = Props.briefcase(); brief.rotation.x = Math.PI; brief.position.set(0, -0.5, 0); C.suitguy.hold('L', brief);
const juice = Props.drink(); juice.position.y = -0.2; C.rich.hold('R', juice);
const umbrella = group(cyl(0.06, 0.06, 4.4, '#222', 0, 1.6, 0), new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.0, 10), mat('#7b2cbf'))); umbrella.children[1].position.y = 3.8; C.butler.hold('R', umbrella);
const sandwich = Props.sandwich(); sandwich.rotation.x = Math.PI / 2; sandwich.position.set(0, -0.1, 0.4); C.theo.hold('R', sandwich);
const momHG = Props.hourglass(0.7); scene.add(momHG); momHG.visible = false;
const plate = Props.plate(); plate.rotation.x = Math.PI / 2; plate.position.set(0, -0.2, 0.35); C.mom.hold('R', plate);
const pencil = Props.pencil(); pencil.rotation.x = Math.PI * 0.85; C.theoPJ.hold('R', pencil);
const sponge = Props.sponge(); sponge.position.y = -0.2; C.theo.hold('L', sponge);
const cupL = cyl(0.25, 0.2, 0.6, '#fff3b0', 0, 0, 0); C.kidc.hold('R', cupL);
const bigJar = Props.jar(1); scene.add(bigJar); bigJar.visible = false;
const spatula = group(cyl(0.05, 0.05, 1.4, '#222', 0, 0, 0), box(0.5, 0.05, 0.6, '#adb5bd', 0, -0.75, 0.15, { metal: 0.6 })); spatula.rotation.x = Math.PI; C.momHome.hold('R', spatula);
const flyCake = Props.pancake(); scene.add(flyCake); flyCake.visible = false;
const dogs = [dog('#c68642'), dog('#f1faee'), dog('#3d2b1f')]; dogs.forEach(d => { d.scale.setScalar(0.85); scene.add(d); d.visible = false; });
const leashes = dogs.map(() => { const m = cyl(0.03, 0.03, 1, '#e63946', 0, 0, 0, { cast: false }); m.geometry.translate(0, 0.5, 0); scene.add(m); m.visible = false; return m; });
function rope(m, a, b) { const d = new THREE.Vector3().subVectors(b, a); m.position.copy(a); m.scale.set(1, d.length(), 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.visible = true; }

// screen textures for the bank monitor
const ROWS = 60;
function screenBase(c, w, h, title) { c.fillStyle = '#0b1d2e'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.fillRect(0, 0, w, 64); c.fillStyle = '#0b1d2e'; c.font = '44px Lilita'; c.textAlign = 'left'; c.fillText(title, 24, 48); }
const scrLogin = canvasTex(660, 400, (c, w, h) => { screenBase(c, w, h, 'HOUR BANK · TRANSFERS'); c.fillStyle = '#8ecae6'; c.font = '40px Lilita'; c.fillText('SELLER: ROSA (MOM)', 30, 150); c.fillText('HOURS SOLD: 16,060', 30, 220); c.fillStyle = '#ffd23f'; c.fillText('BUYER: ▒▒▒▒▒▒▒', 30, 290); });
const scrList = canvasTex(660, 2400, (c, w, h) => {
  c.fillStyle = '#0b1d2e'; c.fillRect(0, 0, w, h); c.font = '34px Lilita';
  for (let i = 0; i < ROWS; i++) { const y = 40 + i * 39; const yr = 2015 + Math.floor(i / 5); const mo = ['JAN', 'MAR', 'MAY', 'AUG', 'NOV'][i % 5];
    c.fillStyle = i % 2 ? '#13283d' : '#0b1d2e'; c.fillRect(0, y - 30, w, 39); c.fillStyle = '#8ecae6'; c.fillText(`${mo} ${yr}`, 20, y); c.fillStyle = '#fff'; c.fillText(`MOM  −${2 + (i * 7) % 5} HRS`, 220, y); c.fillStyle = '#ffd23f'; c.fillText('→ #7731', 480, y); }
});
scrList.wrapT = THREE.RepeatWrapping; scrList.repeat.set(1, 400 / 2400);
const scrOne = canvasTex(660, 400, (c, w, h) => { screenBase(c, w, h, 'ALL TRANSFERS → 1 ACCOUNT'); c.strokeStyle = '#ffd23f'; c.lineWidth = 6; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(40, 100 + i * 30); c.lineTo(420, 250); c.stroke(); } c.fillStyle = '#ffd23f'; rr(c, 420, 205, 210, 90, 18); c.fill(); c.fillStyle = '#0b1d2e'; c.font = '52px Lilita'; c.fillText('#7731', 450, 268); });
const scrMine = canvasTex(660, 400, (c, w, h) => { screenBase(c, w, h, 'ACCOUNT #7731'); c.fillStyle = '#fff'; c.font = '78px Lilita'; c.textAlign = 'center'; c.fillText('THEO', w / 2, 190); c.fillStyle = '#8ecae6'; c.font = '40px Lilita'; c.fillText('AGE 11 · OUR STREET', w / 2, 255); c.fillStyle = '#ffd23f'; c.fillText('BALANCE: +16,060 HRS', w / 2, 330); });
const scrSent = canvasTex(660, 400, (c, w, h) => { screenBase(c, w, h, 'TRANSFER COMPLETE'); c.fillStyle = '#3ddc97'; c.font = '60px Lilita'; c.textAlign = 'center'; c.fillText('#7731 → ROSA', w / 2, 200); c.fillStyle = '#fff'; c.font = '40px Lilita'; c.fillText('16,060 HRS RETURNED', w / 2, 290); });

// ---------------- environments ----------------
const ENV = {
  day: { top: '#3fa7ff', bot: '#e6f6ff', fog: ['#e6f6ff', 80, 280], hemi: ['#ffffff', '#9fbf8f', 1.15], sun: ['#fff4de', 2.7, [0.6, 1, 0.5]] },
  golden: { top: '#4cb0ff', bot: '#fff1c1', fog: ['#fff1c1', 80, 260], hemi: ['#fff6d6', '#d4b66a', 1.25], sun: ['#ffe1a1', 3.2, [-0.6, 1, 0.6]] },
  dusk: { top: '#3c2a6e', bot: '#ff9e6d', fog: ['#c79aa6', 50, 200], hemi: ['#b9a6ff', '#ffbb99', 0.85], sun: ['#ff9a5a', 1.8, [-0.2, 0.25, 1]] },
  night: { top: '#0b132b', bot: '#26355c', fog: ['#1c2541', 40, 160], hemi: ['#6b7fc0', '#1a1d2e', 0.7], sun: ['#9fb3ff', 0.6, [-0.5, 1, 0.6]] },
  inside: { top: '#333', bot: '#333', fog: null, hemi: ['#ffffff', '#b8a99a', 0.95], sun: ['#fff1d6', 2.0, [0.5, 1, 0.8]] },
  insideNight: { top: '#333', bot: '#333', fog: null, hemi: ['#7d8fc9', '#2a2f4a', 0.75], sun: ['#aebfff', 0.7, [-0.6, 1, 0.7]] },
  morning: { top: '#333', bot: '#333', fog: null, hemi: ['#fff1e0', '#ffcf99', 1.15], sun: ['#ffd29a', 3.0, [-0.3, 0.6, 1]] },
  bank: { top: '#333', bot: '#333', fog: null, hemi: ['#fff3d6', '#5a4630', 0.75], sun: ['#ffe8b8', 1.4, [0.3, 1, 0.7]] },
};
const fogObj = new THREE.Fog('#fff', 50, 200);
const cA = new THREE.Color(), cB = new THREE.Color();
const mixCol = (a, b, k) => cA.set(a).lerp(cB.set(b), k).clone();
function setEnv(name, focus, k = 1, name2 = null, mix = 0) {
  const e = ENV[name], f = name2 ? ENV[name2] : e, m = name2 ? mix : 0;
  skyMat.uniforms.top.value.copy(mixCol(e.top, f.top, m)); skyMat.uniforms.bot.value.copy(mixCol(e.bot, f.bot, m));
  const fog = e.fog || f.fog;
  if (fog) { fogObj.color.copy(mixCol((e.fog || f.fog)[0], (f.fog || e.fog)[0], m)); fogObj.near = lerp((e.fog || f.fog)[1], (f.fog || e.fog)[1], m); fogObj.far = lerp((e.fog || f.fog)[2], (f.fog || e.fog)[2], m); scene.fog = fogObj; } else scene.fog = null;
  hemi.color.copy(mixCol(e.hemi[0], f.hemi[0], m)); hemi.groundColor.copy(mixCol(e.hemi[1], f.hemi[1], m)); hemi.intensity = lerp(e.hemi[2], f.hemi[2], m) * k;
  sun.color.copy(mixCol(e.sun[0], f.sun[0], m)); sun.intensity = lerp(e.sun[1], f.sun[1], m) * k;
  const d = new THREE.Vector3(...e.sun[2]).normalize().lerp(new THREE.Vector3(...f.sun[2]).normalize(), m).normalize();
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(d, 60);
}

// ---------------- helpers ----------------
const tmpT = new THREE.Vector3(); const camFocus = new THREE.Vector3();
function cam(set, p, t, fov = 42) { const ox = OX[set]; camera.position.set(p[0] + ox, p[1], p[2]); tmpT.set(t[0] + ox, t[1], t[2]); camera.lookAt(tmpT); camera.fov = fov; camera.updateProjectionMatrix(); camFocus.copy(tmpT); }
function camL(set, A, B, u) { const L = (i) => lerp(A[i], B[i], u); cam(set, [L(0), L(1), L(2)], [L(3), L(4), L(5)], lerp(A[6] ?? 42, B[6] ?? 42, u)); }
function shake(T, amt) { camera.position.x += noise1(T * 23) * amt; camera.position.y += noise1(T * 19 + 40) * amt; }
const on = (name, set, x, y, z, ry = 0) => { const c = C[name]; c.reset(); c.place(x + OX[set], y, z, ry); return c; };
const show = (...n) => n.forEach(k => (sets[k].visible = true));
function townLights(k) { // k: 0 day .. 1 night
  sets.town.userData.houses.forEach((h, i) => h.userData.winMat.emissiveIntensity = k > 0.3 + hash(i) * 0.4 ? 1.4 : 0);
  sets.town.userData.lamps.forEach(l => l.userData.bulbMat.emissiveIntensity = k > 0.45 ? 1.6 : 0);
}
const hairAt = (c, k) => c.hairMat.color.copy(mixCol(MOM_DARK, MOM_GREY, k));
function kitchen(view, lamp = 0) { const u = sets.kitchen.userData; u.winMat.map = u.views[view]; u.winMat.color.set('#ffffff'); u.lamp.intensity = lamp * 26; u.bulbMat.emissiveIntensity = lamp * 2; u.stack.visible = false; u.cupcake.visible = false; u.calMat.map = u.months[0]; u.page.visible = false; u.clock.userData.set(4, 0.25); }

// ---------------- shot list ----------------
const SPK = { 'RICH KID': '#ffd23f', CLERK: '#7df0c4', MOM: '#ff9ed2' };
const shots = [];
function S(d, line, who, run) { shots.push({ d, line, who, run }); }
let FX = {};

// 1
S(2.2, 'In my town, you can *buy* extra *hours*.', null, (t, u, T) => {
  show('town'); townLights(0);
  const g = on('suitguy', 'town', -6.5, 0.3, -9, -Math.PI / 2); g.idle(T); g.expr = t > 0.9 ? 'joy' : 'neutral';
  const lift = easeOut(seg(t, 0.45, 1.0)); g.armR.rotation.x = lerp(-0.9, -2.6, lift); atmHG.scale.setScalar(lift * 0.7 + 0.001);
  const hg = sets.town.userData.bigHG; hg.rotation.y = T * 0.6;
  camL('town', [-4.6, 3.0, 4.5, -7.6, 3.8, -9.6, 44], [-5.4, 3.2, 2.6, -7.6, 3.9, -9.6, 42], easeOut(u));
  setEnv('day', camFocus);
});
// 2
S(1.9, '*Rich* kids get *thirty*-hour days.', null, (t, u, T) => {
  show('town'); townLights(0);
  const r = on('rich', 'town', 19, 0.03, -24.5, -Math.PI / 2 + 0.3); r.expr = 'joy'; r.armL.rotation.z = -2.2; r.armR.rotation.x = -1.2; r.idle(T);
  const b = on('butler', 'town', 21.6, 0.03, -27, -Math.PI / 2 + 0.4); b.expr = 'deadpan'; b.armR.rotation.x = -1.2; umbrella.visible = false;
  sets.town.userData.richClock.userData.set(T * 0.3, T * 0.7);
  camL('town', [12.0, 2.2, -20.0, 20, 4.8, -23.8, 50], [12.6, 2.4, -20.6, 20, 4.8, -23.8, 48], easeOut(u));
  setEnv('golden', camFocus);
});
// 3
S(2.4, 'I took a nap. It was still *Tuesday*.', 'RICH KID', (t, u, T) => {
  show('town'); townLights(0);
  const r = on('rich', 'town', 19, 0.03, -24.5, -Math.PI / 2 + 0.3); r.expr = 'smug'; r.talk = t > 0.1; r.armR.rotation.x = t < 1.2 ? -1.3 : -2.3; r.armL.rotation.z = -0.4; r.head.rotation.z = Math.sin(t * 3) * 0.06;
  const b = on('butler', 'town', 21.6, 0.03, -27, -Math.PI / 2 + 0.4); b.expr = 'deadpan'; b.armR.rotation.x = -1.2; umbrella.visible = false;
  camL('town', [14.6, 3.5, -22.0, 19.2, 3.3, -24.5, 34], [15.2, 3.4, -22.4, 19.2, 3.3, -24.5, 30], u);
  setEnv('golden', camFocus);
});
// 4
S(1.5, 'We get *eighteen*.', null, (t, u, T) => {
  show('town'); townLights(0);
  const n = on('theo', 'town', -3.8, 0.3, 18, Math.PI / 2 - 0.2); n.expr = 'deadpan'; sandwich.visible = false; sponge.visible = false;
  camL('town', [2.4, 2.8, 20.5, -4.0, 3.2, 17.6, 40], [1.8, 2.8, 20.1, -4.0, 3.2, 17.6, 38], u);
  setEnv('day', camFocus, 0.85);
});
// 5
S(2.2, 'Our sun sets during *lunch*.', null, (t, u, T) => {
  show('kitchen'); kitchen('day');
  const k = smooth(seg(t, 0.35, 1.2));
  const wm = sets.kitchen.userData.winMat; wm.map = k > 0.5 ? sets.kitchen.userData.views.night : sets.kitchen.userData.views.day; wm.color.copy(mixCol('#ffffff', '#c0c8ff', k));
  sets.kitchen.userData.lamp.intensity = t > 1.3 ? 26 : 0; sets.kitchen.userData.bulbMat.emissiveIntensity = t > 1.3 ? 2 : 0;
  sets.kitchen.userData.clock.userData.set(lerp(6, 11, k), k * 4);
  const n = on('theo', 'kitchen', -4.4, 0.35 * 0.78 + 0.6, 1, Math.PI / 2); n.sit(); n.expr = t < 1.4 ? 'happy' : 'deadpan'; sponge.visible = false; sandwich.visible = true;
  n.armR.rotation.x = t < 1.4 ? -1.5 - Math.abs(Math.sin(t * 5)) * 0.3 : -1.1; n.head.rotation.y = t > 1.35 ? -0.9 : 0;
  camL('kitchen', [0.6, 6.0, 8.6, -4.0, 4.6, 0.6, 44], [0.1, 5.8, 7.4, -4.0, 4.7, 0.6, 42], u);
  setEnv('inside', camFocus, 1, 'insideNight', k);
});
// 6
S(2.3, '*Mom* sells her hours to pay *rent*.', null, (t, u, T) => {
  show('bank'); bankCommon(T, scrLogin, 0);
  const m = on('mom', 'bank', -1.3, 0, 2.4, Math.PI); hairAt(m, 0.15); m.expr = 'tired'; m.armR.rotation.x = -1.6; plate.visible = false;
  const c = on('clerk', 'bank', 0.4, 1.3, -2.6, 0); c.expr = 'deadpan'; c.armL.rotation.x = -1.4;
  const p = easeInOut(seg(t, 0.4, 1.6)); momHG.visible = true; momHG.scale.setScalar(0.7);
  momHG.position.set(OX.bank + lerp(-1.0, 0.1, p), 4.6 + Math.sin(p * Math.PI) * 0.6, lerp(1.2, -1.2, p)); momHG.rotation.y = T;
  plusTxt.visible = t > 1.2; plusTxt.position.set(OX.bank + 0.5, 6.6 + (t - 1.2) * 0.6, -1.2); plusTxt.material.opacity = clamp(1 - (t - 1.6) * 2); const s = backOut(seg(t, 1.2, 1.45)) * 1.1; plusTxt.scale.set(s * 2, s, 1);
  camL('bank', [-5.0, 7.4, -5.6, -1.2, 5.0, 2.2, 46], [-4.6, 7.2, -4.8, -1.2, 5.1, 2.2, 44], u);
  setEnv('bank', camFocus);
});
// 7
S(2.2, 'Four hours? Same as *yesterday*?', 'CLERK', (t, u, T) => {
  show('bank'); bankCommon(T, scrLogin, 0);
  const m = on('mom', 'bank', -1.3, 0, 2.4, Math.PI); hairAt(m, 0.15); m.expr = 'tired'; plate.visible = false;
  const c = on('clerk', 'bank', 0.4, 1.3, -2.6, -0.25); c.expr = 'deadpan'; c.talk = t > 0.1; c.head.rotation.z = Math.sin(t * 2) * 0.05; c.armL.rotation.x = -1.3;
  camL('bank', [-2.6, 7.6, 5.6, 0.4, 6.8, -2.6, 38], [-2.3, 7.5, 4.9, 0.4, 6.9, -2.6, 35], u);
  setEnv('bank', camFocus);
});
// 8
S(2.8, 'Every hour she sells, she gets a little *older*.', null, (t, u, T) => {
  show('town'); townLights(0.6);
  const z = 1 + t * 1.6; const m = on('mom', 'town', -4.4, 0.3, z, 0.05); hairAt(m, lerp(0.2, 0.6, u)); m.walk(T, 0.55, 0.4); m.expr = 'tired'; m.body.rotation.x = 0.12 * u; m.head.rotation.x = 0.15 + 0.1 * u; plate.visible = false;
  camL('town', [-2.6, 3.6, z + 9, -4.4, 4.0, z, 38], [-2.9, 3.8, z + 7.4, -4.4, 4.4, z, 36], u);
  setEnv('dusk', camFocus);
});
// 9
S(2.0, 'Grey hair at *thirty-five*.', null, (t, u, T) => {
  show('kitchen'); kitchen('night', 1);
  const cc = sets.kitchen.userData.cupcake; cc.visible = true; cc.position.set(2.2, 3.8, 1.6); cc.children.forEach(ch => { if (ch.material && ch.material.emissive) ch.scale.setScalar(1 + Math.sin(T * 20) * 0.15); });
  const m = on('mom', 'kitchen', 5.0, 0.35, 1.2, -Math.PI / 2); m.sit(); hairAt(m, 0.75); m.expr = 'tiredsmile'; m.armL.rotation.x = m.armR.rotation.x = -1.2; plate.visible = false;
  camL('kitchen', [-1.2, 6.2, 7.0, 3.2, 4.9, 1.4, 38], [-0.6, 6.0, 6.2, 3.2, 5.0, 1.4, 34], u);
  setEnv('insideNight', camFocus); hemi.intensity = 0.9;
});
// 10
S(2.0, 'She falls asleep *standing up*.', null, (t, u, T) => {
  show('kitchen'); kitchen('night', 1);
  const m = on('mom', 'kitchen', -6, 0, -7.4, Math.PI - 1.1); hairAt(m, 0.75); plate.visible = true;
  const nod = easeInOut(seg(t, 0.3, 1.2)); m.expr = t < 0.6 ? 'tired' : 'sleep'; m.head.rotation.x = nod * 0.55; m.armR.rotation.x = lerp(-1.3, -0.7, nod); m.armL.rotation.x = -1.2; m.body.rotation.x = nod * 0.08;
  zs.forEach((s, i) => { const p = ((T * 0.6 + i / 3) % 1); s.visible = t > 1.0; s.position.set(OX.kitchen - 5.5 + p * 1.2, 6.2 + p * 2.2, -6.6); s.material.opacity = Math.sin(p * Math.PI); const sc = 0.4 + p * 0.6; s.scale.set(sc * 2, sc, 1); });
  camL('kitchen', [1.5, 6.4, -1.5, -5.8, 5.0, -7.6, 40], [0.8, 6.2, -2.4, -5.8, 5.1, -7.6, 38], u);
  setEnv('insideNight', camFocus); hemi.intensity = 0.9;
});
// 11
S(2.6, 'I\'m fine, baby. Just *resting* my eyes.', 'MOM', (t, u, T) => {
  show('kitchen'); kitchen('night', 1);
  const m = on('mom', 'kitchen', -6, 0, -7.4, 0.3); hairAt(m, 0.75); plate.visible = true;
  m.expr = t < 0.25 ? 'shocked' : 'tiredsmile'; m.talk = t > 0.35; m.armR.rotation.x = -1.0; m.head.rotation.x = 0.15; m.head.rotation.z = 0.08;
  camL('kitchen', [-3.6, 3.7, -1.2, -6.0, 4.5, -7.4, 38], [-3.9, 3.8, -2.0, -6.0, 4.6, -7.4, 34], u);
  setEnv('insideNight', camFocus); hemi.intensity = 0.9;
});
// 12
S(2.4, 'Weird thing is, I\'m *never* tired.', null, (t, u, T) => {
  show('bed'); bedroom('night');
  const j = Math.abs(Math.sin(t * 5.5)) * 1.6;
  const n = on('theoPJ', 'bed', -8, 2.4 + j, -2.5, 0.35); n.expr = 'wide'; n.armL.rotation.z = -2.4; n.armR.rotation.z = 2.4; n.legL.rotation.x = -0.3 * (j / 1.6); n.legR.rotation.x = 0.3 * (j / 1.6); pencil.visible = false;
  camL('bed', [-2.6, 5.4, 6.0, -7.8, 5.2, -2.6, 44], [-3.0, 5.5, 5.2, -7.8, 5.3, -2.6, 42], u);
  setEnv('insideNight', camFocus); hemi.intensity = 0.85;
});
// 13
S(2.6, 'I do homework at *3 a.m.* For *fun*.', null, (t, u, T) => {
  show('bed'); bedroom('owl');
  const n = on('theoPJ', 'bed', 6.4, 2.4 - 0.78 * 2 + 0.15, -5.0, Math.PI); n.sit(); n.expr = 'joy'; pencil.visible = true;
  n.armR.rotation.x = -1.3 + Math.sin(T * 14) * 0.08; n.armR.rotation.z = Math.sin(T * 9) * 0.1; n.armL.rotation.x = -1.2; n.head.rotation.y = t > 1.3 ? lerp(0, -0.9, easeOut(seg(t, 1.3, 1.7))) : 0;
  camL('bed', [10.2, 6.8, -0.2, 5.4, 5.0, -9.9, 46], [9.6, 6.8, -1.0, 5.4, 5.2, -9.9, 44], u);
  setEnv('insideNight', camFocus); hemi.intensity = 0.8;
});
// 14
S(1.7, 'So I made a *plan*.', null, (t, u, T) => {
  show('bed'); bedroom('owl');
  const n = on('theoPJ', 'bed', 6.4, 2.4 - 0.78 * 2 + 0.15, -5.0, Math.PI); n.sit(); n.expr = 'determined'; pencil.visible = true; n.armR.rotation.x = -1.35 + Math.sin(T * 16) * 0.06; n.armR.rotation.z = Math.sin(T * 11) * 0.12; n.armL.rotation.x = -1.2;
  camL('bed', [6.6, 8.8, -5.4, 6.2, 4.0, -7.3, 40], [6.5, 8.2, -5.8, 6.2, 4.0, -7.3, 36], u);
  setEnv('insideNight', camFocus); hemi.intensity = 1.0;
});
// 15
S(2.7, 'Every dollar I *earned*, I *saved*.', null, (t, u, T) => {
  show('town'); townLights(0);
  const cut = Math.min(2, Math.floor(t / 0.9)), lt = t - cut * 0.9;
  if (cut === 0) { // lemonade
    const n = on('theo', 'town', -6.7, 0.3, 26, Math.PI / 2); n.expr = 'grin'; n.armR.rotation.x = -1.3; sandwich.visible = false; sponge.visible = false;
    const k = on('kidc', 'town', -2.8, 0.3, 26.2, -Math.PI / 2); k.expr = 'happy'; k.armR.rotation.x = -1.2 - lt;
    coinTxt.visible = true; coinTxt.position.set(-5.2, 5.2 + lt, 26); const s = backOut(seg(lt, 0.1, 0.3)); coinTxt.scale.set(s * 2, s, 1);
    camL('town', [2.6, 4.4, 38.5, -5.0, 3.4, 26.2, 42], [2.1, 4.3, 37.4, -5.0, 3.4, 26.2, 40], lt / 0.9);
  } else if (cut === 1) { // dogs
    const z = 10 + lt * 7; const n = on('theo', 'town', -4.6, 0.3, z, 0.15); n.walk(T, 1.4, 0.8); n.expr = 'shocked'; n.armR.rotation.x = -1.4; n.armL.rotation.x = -1.2; n.body.rotation.x = -0.25; sandwich.visible = false; sponge.visible = false;
    scene.updateMatrixWorld(); const hp = new THREE.Vector3(); n.handR.getWorldPosition(hp);
    dogs.forEach((d, i) => { d.visible = true; d.position.set(-5.6 + i * 1.2, 0.3, z + 4.2 + (i % 2) * 0.8); d.rotation.y = -Math.PI / 2; d.userData.anim(T + i, true); rope(leashes[i], hp, new THREE.Vector3(d.position.x, 1.4, d.position.z - 0.3)); });
    cam('town', [2.5, 3.2, z + 12], [-4.5, 2.6, z + 1.5], 42);
  } else { // car wash
    const car = sets.town.userData.car; sets.town.userData.bubbles.visible = true;
    const n = on('theo', 'town', 4.6, 0, 9, -Math.PI / 2); n.expr = 'grin'; sandwich.visible = false; sponge.visible = true; n.armL.rotation.x = -1.4 + Math.sin(T * 12) * 0.35; n.armL.rotation.z = Math.cos(T * 12) * 0.3;
    coinTxt.visible = lt > 0.45; coinTxt.position.set(5.0, 5.4 + (lt - 0.45), 9); const s = backOut(seg(lt, 0.45, 0.65)); coinTxt.scale.set(s * 2, s, 1);
    camL('town', [10, 4.2, 15, 3.4, 2.6, 9, 42], [9.4, 4.0, 14.2, 3.4, 2.6, 9, 40], lt / 0.9);
  }
  setEnv('day', camFocus);
});
// 16
S(1.7, 'For one whole *year*.', null, (t, u, T) => {
  show('kitchen'); kitchen('day');
  const ud = sets.kitchen.userData; const idx = Math.min(11, Math.floor(t / 0.13));
  ud.calMat.map = ud.months[Math.min(11, idx + 1)]; ud.page.visible = idx < 11; ud.pageMat.map = ud.months[idx];
  const ph = (t % 0.13) / 0.13; ud.page.rotation.set(0, Math.PI / 2, 0); ud.page.rotateX(-ph * 2.6);
  cam('kitchen', [-9.2, 7.6, -4 + u * 0.3], [-13.9, 7.5, -4], 40);
  setEnv('inside', camFocus);
});
// 17
S(2.6, 'Enough to buy Mom back a whole *week*.', null, (t, u, T) => {
  show('bed'); bedroom('day'); sets.bed.userData.jar.visible = false;
  const n = on('theo', 'bed', 0, 0, -1, 0.15); n.expr = 'wide'; sandwich.visible = false; sponge.visible = false;
  const lift = backOut(seg(t, 0.2, 0.7)); n.armL.rotation.x = n.armR.rotation.x = lerp(-0.3, -0.75, lift); n.armL.rotation.z = -0.25; n.armR.rotation.z = 0.25;
  scene.updateMatrixWorld(); const a = new THREE.Vector3(), b = new THREE.Vector3(); n.handL.getWorldPosition(a); n.handR.getWorldPosition(b);
  bigJar.visible = true; bigJar.scale.setScalar(1.1); bigJar.position.set((a.x + b.x) / 2, Math.max(0.6, (a.y + b.y) / 2 - 1.6), (a.z + b.z) / 2 + 0.6); bigJar.rotation.y = 0;
  FX.sparkle = { x: W / 2, y: 560, k: seg(t, 0.6, 2.4) };
  camL('bed', [0.6, 4.2, 10.5, 0.2, 3.8, -1, 44], [0.5, 4.2, 9.2, 0.2, 3.9, -1, 42], u);
  setEnv('inside', camFocus, 1.05);
});
// 18
S(2.2, 'I *marched* into the Hour Bank.', null, (t, u, T) => {
  show('town'); townLights(0);
  const x = lerp(-3.4, -8.6, u); const y = 0.3 + clamp((-6.2 - x) / 2.4) * 1.9;
  const n = on('theo', 'town', x, y, -17.6, -Math.PI / 2); n.walk(T, 0.8, 0.6); n.expr = 'fierce'; sandwich.visible = false; sponge.visible = false; n.armL.rotation.x = n.armR.rotation.x = -1.1;
  scene.updateMatrixWorld(); const a = new THREE.Vector3(); n.torso.getWorldPosition(a);
  bigJar.visible = true; bigJar.scale.setScalar(0.9); bigJar.position.set(a.x - 1.0, a.y + 0.3, a.z);
  camL('town', [1.5, 1.0, -12.5, -9, 6.5, -18, 50], [0.8, 1.1, -13.4, -9, 7.0, -18, 50], u);
  setEnv('day', camFocus);
});
// 19
S(2.4, '"*Who\'s* been buying my mom\'s *hours*?"', null, (t, u, T) => {
  show('bank'); bankCommon(T, scrLogin, 0);
  const hop = t < 0.4 ? Math.sin(t / 0.4 * Math.PI) * 0.5 : 0;
  const n = on('theo', 'bank', -0.6, 0.7 + hop, 1.75, Math.PI); n.expr = 'fierce'; n.armL.rotation.x = n.armR.rotation.x = -2.75; sandwich.visible = false; sponge.visible = false;
  bigJar.visible = true; bigJar.scale.setScalar(0.9); bigJar.position.set(OX.bank - 4.2, 4.45, 0.4);
  const c = on('clerk', 'bank', 0.4, 1.3, -2.6, -0.1); c.expr = 'deadpan'; c.head.rotation.x = 0.35;
  camL('bank', [-3.6, 6.8, -5.0, -0.6, 4.6, 1.75, 40], [-3.2, 6.5, -4.3, -0.6, 4.6, 1.75, 36], u);
  setEnv('bank', camFocus);
});
// 20
S(1.8, 'That\'s *private*, kid.', 'CLERK', (t, u, T) => {
  show('bank'); bankCommon(T, scrLogin, 0);
  const c = on('clerk', 'bank', 0.4, 1.3, -2.6, 0); c.expr = 'smug'; c.talk = t > 0.1; c.armR.rotation.x = -2.3; c.armR.rotation.z = 0.2 + Math.sin(T * 14) * 0.25; c.head.rotation.x = 0.2;
  camL('bank', [-0.2, 3.9, 3.6, 0.4, 6.1, -2.6, 40], [-0.1, 3.9, 3.2, 0.4, 6.1, -2.6, 37], u);
  setEnv('bank', camFocus);
});
// 21
S(2.2, 'So I *didn\'t* leave.', null, (t, u, T) => {
  show('bank'); bankCommon(T, scrLogin, 0, 30);
  const n = on('theo', 'bank', -0.6, -1.0, 3.2, 0); n.sit(); n.legL.rotation.z = 0.6; n.legR.rotation.z = -0.6; n.armL.rotation.x = n.armR.rotation.x = -1.4; n.armL.rotation.z = -0.5; n.armR.rotation.z = 0.5; n.expr = 'determined'; sandwich.visible = false; sponge.visible = false;
  bigJar.visible = true; bigJar.scale.setScalar(0.9); bigJar.position.set(OX.bank + 1.0, 0, 3.6);
  const c = on('clerk', 'bank', 0.4, 1.3, -2.6, 0); c.expr = t < 1.2 ? 'deadpan' : 'tired'; c.head.rotation.x = 0.3;
  [['cust1', 0], ['cust2', 1]].forEach(([nm, i]) => { const p = ((t * 1.3 + i * 0.5) % 1); const x = lerp(-14, 14, p) * (i ? -1 : 1); const cc = on(nm, 'bank', x, 0, 7 + i * 2, (i ? -1 : 1) * Math.PI / 2); cc.walk(T * 3, 1.5, 0.7); });
  camL('bank', [-10, 11, 16, 0, 3, 1, 44], [-9, 10, 15, 0, 3, 1, 44], u);
  setEnv('bank', camFocus, lerp(1, 0.7, (Math.sin(T * 8) + 1) / 2 * 0.4));
});
// 22
S(2.2, 'She turned the *screen* around.', null, (t, u, T) => {
  show('bank'); bankCommon(T, scrLogin, easeInOut(seg(t, 0.3, 1.5)));
  const c = on('clerk', 'bank', 0.4, 1.3, -2.6, 0); c.expr = 'worried'; c.armL.rotation.x = -1.5;
  camL('bank', [1.6, 5.6, 9.5, 3.4, 6.4, -1.4, 40], [2.0, 5.8, 8.4, 3.4, 6.45, -1.4, 38], u);
  setEnv('bank', camFocus);
});
// 23
S(3.0, 'Every hour Mom sold since the day I was *born*...', null, (t, u, T) => {
  show('bank'); bankCommon(T, scrList, 1); scrList.offset.y = 1 - 400 / 2400 - easeInOut(u) * (1 - 400 / 2400);
  camL('bank', [3.4, 6.45, 8.4, 3.4, 6.45, -1.4, 32], [3.4, 6.45, 7.2, 3.4, 6.45, -1.4, 32], u);
  setEnv('bank', camFocus); FX.vign = 0.6;
});
// 24
S(1.8, '...went into *one* account.', null, (t, u, T) => {
  show('bank'); bankCommon(T, scrOne, 1);
  camL('bank', [3.4, 6.45, 7.4, 3.4, 6.45, -1.4, 32], [3.4, 6.45, 6.6, 3.4, 6.45, -1.4, 32], u);
  setEnv('bank', camFocus); FX.vign = 0.65;
});
// 25
S(1.8, '*Mine*.', null, (t, u, T) => {
  show('bank');
  if (t < 0.7) { bankCommon(T, scrMine, 1); cam('bank', [3.4, 6.45, 6.8 - t * 1.0], [3.4, 6.45, -1.4], 32); }
  else {
    bankCommon(T, scrMine, 1);
    const n = on('theo', 'bank', -0.6, 0.7, 1.75, Math.PI); n.expr = 'shocked'; n.armL.rotation.x = n.armR.rotation.x = -2.75; sandwich.visible = false; sponge.visible = false;
    const z = easeOut(seg(t, 0.7, 0.95)); camL('bank', [-0.6, 3.9, -4.0, -0.6, 3.8, 1.75, 40], [-0.6, 3.85, -1.0, -0.6, 3.8, 1.75, 30], z);
    if (t < 1.0) shake(T, 0.08);
  }
  setEnv('bank', camFocus); FX.vign = 0.7; FX.flash = t > 0.7 && t < 0.85 ? (0.85 - t) * 3 : 0;
});
// 26
S(2.0, 'That\'s why I\'m *never* tired.', null, (t, u, T) => {
  show('kitchen'); kitchen('night', 1);
  const m = on('mom', 'kitchen', -3.0, 0.35, 1.0, Math.PI / 2); m.sit(); hairAt(m, 0.7); m.expr = 'sleep'; m.torso.rotation.x = 0.55; m.head.rotation.z = 0.3; m.armL.rotation.x = m.armR.rotation.x = -1.4; plate.visible = false;
  const j = Math.abs(Math.sin(t * 6)) * 1.0;
  const n = on('theoPJ', 'kitchen', 4.5, j, -3.5, -0.4); n.expr = 'wide'; n.armL.rotation.z = -2.2; n.armR.rotation.z = 2.2 + Math.sin(T * 10) * 0.3; pencil.visible = false;
  camL('kitchen', [-1.5, 6.5, 12.5, 0.6, 4.4, -0.8, 44], [-1.0, 6.3, 11.4, 0.6, 4.4, -0.8, 42], u);
  setEnv('insideNight', camFocus); hemi.intensity = 0.95; FX.desat = 0.55; FX.vign = 0.6;
});
// 27
S(3.4, 'She\'s been living *short* days so I could have *long* ones.', null, (t, u, T) => {
  show('living');
  const ud = sets.living.userData; ud.clockMom.userData.set(T * 6, T * 12); ud.clockTheo.userData.set(T * 0.3, T * 0.6);
  const m = on('momHome', 'living', 0.6, 0.45, -5.4, 0); m.sit(); hairAt(m, 0.7); m.expr = 'sleep'; m.torso.rotation.z = 0.35; m.head.rotation.z = 0.35; m.armL.rotation.x = m.armR.rotation.x = -0.6; spatula.visible = false;
  const put = easeInOut(seg(t, 1.6, 2.6)); ud.blanket.position.set(lerp(3.6, 0.6, put), lerp(5.6, 3.95, put), lerp(-2.6, -4.2, put)); ud.blanket.rotation.x = lerp(-0.6, 0, put);
  const n = on('theo', 'living', 4.2, 0, -2.4, -0.9); n.expr = 'soft'; n.armL.rotation.x = n.armR.rotation.x = lerp(-1.6, -1.1, put); sandwich.visible = false; sponge.visible = false;
  const tl = easeInOut(seg(u, 0.25, 0.6));
  camL('living', [0, 9.6, 4.0, 0, 10, -9.9, 40], [1.4, 6.2, 9.0, 1.4, 3.4, -5.0, 42], tl);
  setEnv('inside', camFocus, 0.75); FX.vign = 0.5;
});
// 28
S(1.9, 'So I asked *one* question.', null, (t, u, T) => {
  show('bank'); bankCommon(T, scrMine, 1);
  const z = lerp(4.0, 1.9, easeOut(u)); const n = on('theo', 'bank', -0.6, 0, z, Math.PI); n.walk(T, 0.7, 0.5 * (1 - u)); n.expr = 'determined'; sandwich.visible = false; sponge.visible = false;
  camL('bank', [-3.6, 2.4, 8.5, -0.6, 4.4, 0, 44], [-3.4, 2.6, 7.4, -0.6, 4.6, 0, 42], u);
  setEnv('bank', camFocus);
});
// 29
S(2.0, '"Can you send them *back*?"', null, (t, u, T) => {
  show('bank'); bankCommon(T, scrMine, 1);
  const n = on('theo', 'bank', -0.6, 0.7, 1.75, Math.PI); n.expr = 'determined'; n.armL.rotation.x = n.armR.rotation.x = -2.75; sandwich.visible = false; sponge.visible = false;
  camL('bank', [-3.6, 6.2, -4.0, -0.6, 4.5, 1.75, 36], [-3.3, 6.0, -3.3, -0.6, 4.5, 1.75, 33], u);
  setEnv('bank', camFocus);
});
// 30
S(2.6, 'All of them? That\'s *eleven years*.', 'CLERK', (t, u, T) => {
  show('bank'); bankCommon(T, scrMine, 1);
  const c = on('clerk', 'bank', 0.4, 1.3, -2.6, 0); c.expr = 'shocked'; c.talk = t > 0.2; const g = easeOut(seg(t, 0.1, 0.4)); c.glasses.position.y = lerp(0.72, 0.5, g); c.armL.rotation.x = -1.6; c.armL.rotation.z = -0.4;
  camL('bank', [-0.2, 4.2, 3.4, 0.4, 6.0, -2.6, 38], [-0.1, 4.3, 3.0, 0.4, 6.0, -2.6, 34], u);
  setEnv('bank', camFocus);
});
// 31
S(2.0, 'I said *yes*.', null, (t, u, T) => {
  show('bank'); bankCommon(T, t > 0.9 ? scrSent : scrMine, 0);
  const n = on('theo', 'bank', -0.6, 0, 3.0, Math.PI); n.expr = 'determined'; n.head.rotation.x = t < 0.6 ? Math.sin(t * 16) * 0.25 : 0; sandwich.visible = false; sponge.visible = false;
  const hg = sets.bank.userData.hg; const fl = easeInOut(seg(t, 0.55, 1.3)); hg.rotation.z = fl * Math.PI; hg.position.y = 0.2 + Math.sin(fl * Math.PI) * 1.5 + (fl > 0.5 ? 8.4 * 0 : 0);
  if (fl > 0) { hg.position.y = 0.2 + fl * 8.6; }
  sets.bank.userData.hgLight.intensity = 30 + fl * 60;
  sets.bank.userData.flow.children.forEach((s, i) => { const p = ((t * 0.9 + hash(i)) % 1); const on2 = t > 0.9; s.visible = on2; s.position.set(OX.bank + (hash(i + 1) - 0.5) * 6 + Math.sin(p * 6 + i) * 1.5, 4 + p * 10 + hash(i + 2) * 2, -8 + p * 20); const sc = 0.5 + hash(i + 3) * 0.8; s.scale.set(sc, sc, 1); });
  camL('bank', [-0.6, 3.2, 12, -0.4, 7.0, -8, 46], [-0.6, 3.0, 10.5, -0.4, 7.4, -8, 46], u);
  setEnv('bank', camFocus, 1 + fl * 0.3); FX.flash = t > 0.9 && t < 1.2 ? (1.2 - t) * 1.2 : 0;
});
// 32
S(2.6, 'Next morning, Mom woke up *before* me.', null, (t, u, T) => {
  show('kitchen'); kitchen('sunrise'); sets.kitchen.userData.stack.visible = true;
  const m = on('momHome', 'kitchen', 7.0, 0, -6.6, Math.PI - 0.8); hairAt(m, 0); m.expr = 'joy'; spatula.visible = true; m.body.rotation.z = Math.sin(T * 5) * 0.08; m.body.position.y = Math.abs(Math.sin(T * 5)) * 0.15;
  const fp = (t % 1.1) / 1.1; m.armR.rotation.x = -1.4 - Math.sin(fp * Math.PI) * 0.6;
  const pc = sets.kitchen.userData.pancake; pc.position.set(7, 4.6 + Math.sin(fp * Math.PI) * 2.2, -9.3); pc.rotation.x = fp * Math.PI * 2;
  camL('kitchen', [1.0, 7.2, 6.5, 6.4, 5.0, -7.0, 44], [1.6, 7.0, 5.6, 6.4, 5.1, -7.0, 42], u);
  setEnv('morning', camFocus);
});
// 33
S(2.2, 'Why do I feel... *amazing*?', 'MOM', (t, u, T) => {
  show('kitchen'); kitchen('sunrise'); sets.kitchen.userData.stack.visible = true;
  const m = on('momHome', 'kitchen', 7.0, 0, -6.6, -0.75); hairAt(m, 0); m.expr = t < 1.2 ? 'wide' : 'joy'; m.talk = t > 0.1; spatula.visible = true; m.armL.rotation.z = -0.6; m.armR.rotation.x = -1.8; m.head.rotation.z = Math.sin(t * 3) * 0.08;
  camL('kitchen', [2.4, 5.6, -1.4, 7.0, 5.0, -6.6, 38], [2.9, 5.5, -2.0, 7.0, 5.1, -6.6, 34], u);
  setEnv('morning', camFocus);
});
// 34
S(3.6, 'And for the first time in my life... I *yawned*.', null, (t, u, T) => {
  show('kitchen'); kitchen('sunrise'); sets.kitchen.userData.stack.visible = true;
  const m = on('momHome', 'kitchen', 3.2, 0, 4.4, -0.55); hairAt(m, 0); m.expr = t < 2.0 ? 'happy' : 'joy'; spatula.visible = true; m.armR.rotation.x = -1.0; if (t > 2.0) { m.body.rotation.z = Math.sin(T * 12) * 0.05; }
  const walkIn = easeOut(seg(t, 0, 0.9)); const n = on('theoPJ', 'kitchen', lerp(-7, -0.9, walkIn), 0, 4.8, t < 0.9 ? Math.PI / 2 : 0.3); pencil.visible = false;
  if (t < 0.9) { n.walk(T, 0.6, 0.4); n.expr = 'tired'; }
  else { const y = seg(t, 1.0, 2.6); n.expr = y > 0.05 && y < 0.95 ? 'yawn' : 'tired'; const s = Math.sin(clamp(y) * Math.PI); n.armL.rotation.z = -s * 2.6; n.armR.rotation.z = s * 2.6; n.head.rotation.x = -s * 0.25; n.body.rotation.x = -s * 0.08; }
  camL('kitchen', [1.0, 5.0, 19.5, 1.0, 4.3, 4.4, 44], [1.0, 4.9, 17.8, 1.0, 4.2, 4.4, 42], easeInOut(u));
  setEnv('morning', camFocus);
});
const END_CARD = 1.6;
let acc = 0; shots.forEach((s, i) => { s.i = i + 1; s.start = acc; acc += s.d; s.end = acc; });
export const TOTAL = acc + END_CARD;
window.TOTAL = TOTAL; window.SHOTS = shots.map(s => ({ i: s.i, start: s.start, end: s.end, line: s.line, who: s.who }));

function bankCommon(T, scrTex, turn, clockSpeed = 1) {
  const ud = sets.bank.userData; ud.screenMat.map = scrTex; ud.monitor.rotation.y = turn * Math.PI;
  ud.hg.rotation.set(0, 0, 0); ud.hg.position.set(0, 0.2, -10); ud.hgLight.intensity = 30; ud.flow.children.forEach(s => s.visible = false);
  ud.clock18.userData.set(T * 0.05 * clockSpeed + 3, T * 0.2 * clockSpeed); ud.clock30.userData.set(T * 0.03 * clockSpeed + 7, T * 0.12 * clockSpeed);
}
function bedroom(view) { const ud = sets.bed.userData; ud.winMat.map = ud.views[view]; ud.jar.visible = false; }

// ---------------- captions ----------------
function buildChunks(s) {
  const toks = s.line.split(' ').map(w => ({ w: w.replace(/\*/g, ''), hl: w.includes('*') }));
  const chunks = []; let cur = []; const flush = () => { if (cur.length) chunks.push(cur); cur = []; };
  toks.forEach((tk, i) => { cur.push(tk); const len = cur.reduce((a, b) => a + b.w.length + 1, 0); const punct = /[.,!?:"…]$/.test(tk.w); const next = toks[i + 1]; if (punct || cur.length >= 2 || (next && len + next.w.length > 12)) flush(); });
  flush();
  const t0 = s.start + 0.05, t1 = s.end - 0.1;
  const wts = chunks.map(c => c.reduce((a, b) => a + b.w.length + 2, 0) + (/[.,!?:"]$/.test(c[c.length - 1].w) ? 4 : 0));
  const tot = wts.reduce((a, b) => a + b, 0); let a = t0;
  return chunks.map((c, i) => { const d = (t1 - t0) * wts[i] / tot; const r = { words: c, a, b: a + d }; a += d; return r; });
}
shots.forEach(s => s.chunks = buildChunks(s));
window.CHUNKS = shots.flatMap(s => s.chunks.map(c => ({ t: c.a, txt: c.words.map(w => w.w).join(' '), who: s.who })));

function drawCaption(T) {
  const s = shots.find(s => T >= s.start && T < s.end); if (!s) return;
  const ch = s.chunks.find(c => T >= c.a && T < c.b) || (T >= s.chunks[s.chunks.length - 1].a ? s.chunks[s.chunks.length - 1] : null); if (!ch) return;
  const age = T - ch.a; const sc = lerp(0.72, 1, backOut(clamp(age / 0.14)));
  const base = s.who ? SPK[s.who] : '#ffffff';
  const parts = ch.words.map(w => ({ txt: w.w.toUpperCase(), col: w.hl ? '#ffd23f' : base }));
  let fs = 112; ctx.font = `${fs}px Lilita`; const space = fs * 0.28;
  let width = parts.reduce((a, p) => a + ctx.measureText(p.txt).width, 0) + space * (parts.length - 1);
  if (width > 960) { fs *= 960 / width; ctx.font = `${fs}px Lilita`; width = 960; }
  const cy = 1370;
  ctx.save(); ctx.translate(W / 2, cy); ctx.scale(sc, sc); ctx.rotate((hash(Math.floor(ch.a * 100)) - 0.5) * 0.04); ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  let x = -width / 2;
  for (const p of parts) { const w = ctx.measureText(p.txt).width; ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillText(p.txt, x + 5, 9); ctx.lineWidth = fs * 0.2; ctx.strokeStyle = '#141018'; ctx.strokeText(p.txt, x, 0); ctx.fillStyle = p.col; ctx.fillText(p.txt, x, 0); x += w + space; }
  ctx.restore();
  if (s.who) {
    const tag = s.who; ctx.font = '700 46px Fredoka'; const tw = ctx.measureText(tag).width + 56; const ta = clamp((T - s.start) / 0.15);
    ctx.save(); ctx.globalAlpha = ta; ctx.translate(W / 2, cy - 112 * 0.92); ctx.scale(lerp(0.8, 1, backOut(ta)), lerp(0.8, 1, backOut(ta)));
    ctx.fillStyle = '#141018'; rr(ctx, -tw / 2 - 5, -36, tw + 10, 72, 36); ctx.fill(); ctx.fillStyle = SPK[tag]; rr(ctx, -tw / 2, -31, tw, 62, 31); ctx.fill();
    ctx.fillStyle = '#141018'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tag, 0, 3); ctx.restore(); ctx.textAlign = 'left';
  }
}
function drawEndCard(k, T) {
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 50, W / 2, H * 0.45, 950); g.addColorStop(0, '#3a2a12'); g.addColorStop(1, '#120c05'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { const x = hash(i) * W + Math.sin(T + i) * 14, y = H - ((hash(i + 9) * H + T * (50 + hash(i + 3) * 60)) % H); ctx.fillStyle = `rgba(255,${190 + hash(i) * 50 | 0},90,${0.4 + hash(i + 2) * 0.5})`; ctx.beginPath(); ctx.arc(x, y, 2 + hash(i + 5) * 4, 0, 7); ctx.fill(); }
  const s = lerp(0.8, 1, backOut(clamp(k / 0.35)));
  ctx.save(); ctx.translate(W / 2, H * 0.46); ctx.scale(s, s); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = '54px Fredoka'; ctx.fillStyle = '#ffd59a'; ctx.fillText('IN MY TOWN  ·  #6', 0, -150);
  ctx.font = '170px Lilita'; ctx.lineWidth = 30; ctx.strokeStyle = '#141018'; ctx.strokeText('EXTRA', 0, 0); ctx.fillStyle = '#ffffff'; ctx.fillText('EXTRA', 0, 0);
  ctx.strokeText('HOURS', 0, 165); ctx.fillStyle = '#ffd23f'; ctx.fillText('HOURS', 0, 165);
  ctx.restore(); ctx.textAlign = 'left';
}
function drawSparkle(sp, T) {
  if (!sp || sp.k <= 0) return;
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + T; const r = 160 + sp.k * 160 + Math.sin(T * 5 + i) * 20; const x = sp.x + Math.cos(a) * r, y = sp.y + Math.sin(a) * r * 0.8; const s = 10 + 8 * Math.sin(T * 9 + i);
    ctx.fillStyle = `rgba(255,230,120,${0.9 * (1 - sp.k * 0.4)})`; ctx.beginPath(); ctx.moveTo(x, y - s * 2); ctx.lineTo(x + s * 0.5, y - s * 0.5); ctx.lineTo(x + s * 2, y); ctx.lineTo(x + s * 0.5, y + s * 0.5); ctx.lineTo(x, y + s * 2); ctx.lineTo(x - s * 0.5, y + s * 0.5); ctx.lineTo(x - s * 2, y); ctx.lineTo(x - s * 0.5, y - s * 0.5); ctx.closePath(); ctx.fill(); }
}

// ---------------- frame ----------------
const hideables = () => [momHG, bigJar, flyCake, ...dogs, ...leashes, ...zs, coinTxt, plusTxt];
function renderAt(T) {
  if (T >= shots[shots.length - 1].end) { drawEndCard(T - shots[shots.length - 1].end, T); const fade = clamp((TOTAL - T) / 0.35); ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, W, H); return; }
  const s = shots.find(s => T >= s.start && T < s.end);
  Object.values(sets).forEach(g => g.visible = false); Object.values(C).forEach(c => (c.root.visible = false)); hideables().forEach(o => o.visible = false);
  sets.town.userData.bubbles.visible = false;
  [atmHG, brief, juice, umbrella, sandwich, plate, pencil, sponge, cupL, spatula].forEach(p => p.visible = true); atmHG.scale.setScalar(0.7);
  FX = { flash: 0, vign: 0.38, desat: 0, sparkle: null };
  const t = T - s.start, u = t / s.d;
  s.run(t, u, T);
  sky.position.copy(camera.position);
  Object.values(C).forEach(c => c.root.visible && c.update(T));
  renderer.render(scene, camera);
  ctx.drawImage(renderer.domElement, 0, 0);
  if (FX.desat > 0) { ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128,128,128,${FX.desat})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${FX.vign})`); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  drawSparkle(FX.sparkle, T);
  if (FX.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${FX.flash})`; ctx.fillRect(0, 0, W, H); }
  drawCaption(T);
  if (T < 0.35) { ctx.fillStyle = `rgba(0,0,0,${1 - T / 0.35})`; ctx.fillRect(0, 0, W, H); }
}
window.renderFrame = (f, q = 0.93) => { renderAt(f / FPS); return out.toDataURL('image/jpeg', q); };
window.renderTime = (T) => { renderAt(T); return out.toDataURL('image/jpeg', 0.9); };
window.FRAMES = Math.round(TOTAL * FPS);
window.ready = true;
