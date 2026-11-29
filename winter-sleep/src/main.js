// WINTER SLEEP — shot list, cast, captions, compositor. Deterministic: frame -> image.
import { THREE, Char, Props, box, cyl, sphere, group, mat, canvasTex, rr, clamp, lerp, smooth, easeOut, easeIn, easeInOut, backOut, seg, hash, noise1 } from './lib.js';
import { makeFire, buildTown, buildOR, buildOffice, buildShop, buildBedroom, buildBasement, buildResort, buildLiving, flamingoFloat, ringFloat } from './sets.js';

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
const ctx = out.getContext('2d');
document.body.appendChild(out); out.style.width = '360px';

// sky dome
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color('#4fb3ff') }, bot: { value: new THREE.Color('#dff3ff') } },
  vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vp;\nvoid main(){ float h = clamp(vp.y*1.4+0.15,0.0,1.0); gl_FragColor = vec4(mix(bot,top,pow(h,0.8)),1.0);\n#include <colorspace_fragment>\n}',
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky);

const hemi = new THREE.HemisphereLight(0xffffff, 0xb8c7d9, 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
scene.add(sun, sun.target);
const fill = new THREE.PointLight(0xffe2b8, 0, 30, 1.2); scene.add(fill);
const spot = new THREE.SpotLight(0xfff2c8, 0, 40, 0.38, 0.45, 1.2); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot, spot.target);

// snow
const SNOW_N = 2600;
const snowGeo = new THREE.BufferGeometry(); const snowPos = new Float32Array(SNOW_N * 3); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const flake = canvasTex(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
const snowMat = new THREE.PointsMaterial({ map: flake, size: 0.35, transparent: true, depthWrite: false, color: 0xffffff });
const snow = new THREE.Points(snowGeo, snowMat); snow.frustumCulled = false; scene.add(snow);
function updateSnow(T, mode, center) {
  snow.visible = mode !== 'none'; if (!snow.visible) return;
  const sp = mode === 'blizzard' ? 7 : mode === 'slow' ? 0.5 : 1.6;
  const wind = mode === 'blizzard' ? 16 : 0.6;
  const R = 26, Hh = 30;
  snowMat.size = mode === 'blizzard' ? 0.5 : 0.32;
  for (let i = 0; i < SNOW_N; i++) {
    const bx = hash(i) * 2 * R - R, by = hash(i + 1e4) * Hh, bz = hash(i + 2e4) * 2 * R - R;
    const y = ((by - T * sp * (0.7 + hash(i + 3e4) * 0.6)) % Hh + Hh) % Hh;
    let x = bx + Math.sin(T * 0.9 + i) * 0.4 + T * wind; x = ((x + R) % (2 * R) + 2 * R) % (2 * R) - R;
    snowPos[i * 3] = center.x + x; snowPos[i * 3 + 1] = center.y - 6 + y; snowPos[i * 3 + 2] = center.z + bz;
  }
  snowGeo.attributes.position.needsUpdate = true;
}

// stars + moon (dusk sky)
const starGeo = new THREE.BufferGeometry(); const starPos = new Float32Array(900 * 3);
for (let i = 0; i < 900; i++) { const a = hash(i + 7000) * Math.PI * 2, y = 0.12 + Math.pow(hash(i + 7100), 0.7) * 0.88, r = Math.sqrt(1 - y * y); starPos[i * 3] = Math.cos(a) * r * 480; starPos[i * 3 + 1] = y * 480; starPos[i * 3 + 2] = Math.sin(a) * r * 480; }
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
const stars = new THREE.Points(starGeo, starMat); stars.frustumCulled = false; scene.add(stars);
const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 40, 128, 128, 128); g.addColorStop(0, 'rgba(255,245,220,0.55)'); g.addColorStop(1, 'rgba(255,245,220,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff6df'; c.beginPath(); c.arc(128, 128, 52, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(150, 112, 46, 0, 7); c.fill(); }), transparent: true, fog: false, depthWrite: false }));
moon.scale.set(70, 70, 1); scene.add(moon); moon.visible = false;
const birds = [];
for (let i = 0; i < 7; i++) {
  const b = new THREE.Group(); const bm = mat('#2b2140');
  const wl = new THREE.Group(), wr = new THREE.Group(); wl.add(box(1.6, 0.12, 0.55, null, -0.8, 0, 0, { material: bm, cast: false })); wr.add(box(1.6, 0.12, 0.55, null, 0.8, 0, 0, { material: bm, cast: false }));
  b.add(wl, wr, box(0.35, 0.25, 0.8, null, 0, 0, 0, { material: bm, cast: false })); b.userData = { wl, wr }; b.visible = false; scene.add(b); birds.push(b);
}

// sets
const OX = { town: 0, or: 200, office: 300, shop: 400, bed: 500, base: 600, living: 700, resort: 1000 };
const sets = { town: buildTown(), or: buildOR(), office: buildOffice(), shop: buildShop(), bed: buildBedroom(), base: buildBasement(), living: buildLiving(), resort: buildResort() };
Object.values(sets).forEach(s => scene.add(s));

// comic text sprites
function textSprite(txt, col, stroke = '#1d1a22', size = 1) {
  const tex = canvasTex(512, 256, (c) => { c.font = '150px Lilita'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 22; c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(txt, 256, 128); c.fillStyle = col; c.fillText(txt, 256, 128); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.scale.set(2 * size, 1 * size, 1); scene.add(s); s.visible = false; return s;
}
const zs = [0, 1, 2, 3, 4, 5].map(() => textSprite('Z', '#bde0fe', '#1d3557', 0.9));
const ring = textSprite('RIIING!', '#ffd23f', '#d62828', 1.6);
const dingTxt = textSprite('DING!', '#ffd23f', '#1d1a22', 2);

// ---------------- cast ----------------
const SK = { a: '#f1c27d', b: '#e0ac69', c: '#c68642', d: '#8d5524', e: '#a1665e', f: '#ffdbac' };
const C = {};
function mk(name, o) { const c = new Char({ id: Object.keys(C).length + 1, ...o }); C[name] = c; scene.add(c.root); c.root.visible = false; return c; }
mk('narr', { skin: SK.b, hair: 'spiky', hairColor: '#5a3825', shirt: '#1b2440', outfit: 'blazer', pants: '#495057', shoes: '#222', scale: 0.8, scarf: '#d62839' });
mk('narrSwim', { skin: SK.b, hair: 'spiky', hairColor: '#5a3825', shirt: '#ff8c42', outfit: 'hawaiian', sleeves: SK.b, pants: '#3a86ff', scale: 0.8, glasses: 'sun' });
mk('june', { skin: SK.c, hair: 'pigtails', hairColor: '#2b1d14', hat: 'fire', shirt: '#d4a017', outfit: 'fire', pants: '#3a3a3a', shoes: '#111', scale: 0.68 });
mk('juneSwim', { skin: SK.c, hair: 'pigtails', hairColor: '#2b1d14', shirt: '#ff6fa3', outfit: 'swim', sleeves: SK.c, pants: '#ff6fa3', scale: 0.68, glasses: 'sun' });
mk('zeke', { skin: SK.d, hair: 'buzz', hairColor: '#111', hat: 'police', shirt: '#3a6ea5', outfit: 'police', pants: '#1b2a55', shoes: '#111', scale: 0.66 });
mk('priya', { skin: SK.e, hair: 'ponytail', hairColor: '#1a1a1a', hat: 'surgeon', mask: true, shirt: '#5bb7a3', outfit: 'scrubs', pants: '#5bb7a3', shoes: '#fff', scale: 0.72 });
mk('teen', { skin: SK.a, hair: 'short', hairColor: '#d4a373', shirt: '#6a4c93', outfit: 'hoodie', pants: '#2b2d42', shoes: '#fff', scale: 0.95, sy: 1.16 });
mk('keeper', { skin: SK.f, hair: 'curly', hairColor: '#c1121f', hat: 'top', shirt: '#ffbe0b', outfit: 'tee', pants: '#2b2d42', scale: 0.72 });
mk('mom', { skin: SK.a, hair: 'long', hairColor: '#7a2e2e', shirt: '#9b5de5', outfit: 'pjdots', pants: '#9b5de5' });
mk('momR', { skin: SK.a, hair: 'long', hairColor: '#7a2e2e', hat: 'sunhat', glasses: 'sun', shirt: '#ff6f61', outfit: 'swim', sleeves: SK.a, pants: '#ff6f61' });
mk('momB', { skin: SK.a, hair: 'long', hairColor: '#7a2e2e', shirt: '#2a9d8f', outfit: 'blouse', pants: '#264653' });
mk('dad', { skin: SK.b, hair: 'short', hairColor: '#2b1d14', shirt: '#4e79c4', outfit: 'pjstripe', pants: '#4e79c4' });
mk('dadR', { skin: SK.b, hair: 'short', hairColor: '#2b1d14', glasses: 'sun', shirt: '#2ec4b6', outfit: 'hawaiian', sleeves: SK.b, pants: '#f4a261' });
mk('dadG', { skin: SK.b, hair: 'short', hairColor: '#2b1d14', hat: 'beanie', shirt: '#3a3a3a', outfit: 'vest', pants: '#2b2d42' });
mk('gran', { skin: SK.a, hair: 'bun', hairColor: '#dcdcdc', glasses: 'round', shirt: '#b39ddb', outfit: 'cardigan', pants: '#6d597a', shoes: '#5a3e2b', scale: 0.92 });
mk('granS', { skin: SK.a, hair: 'bun', hairColor: '#dcdcdc', glasses: 'sun', shirt: '#3a86ff', outfit: 'swim', sleeves: SK.a, pants: '#3a86ff', scale: 0.92 });
mk('chef', { skin: SK.d, hair: 'short', hairColor: '#111', hat: 'chef', shirt: '#ffffff', outfit: 'chef', pants: '#2b2d42' });
mk('patient', { skin: SK.a, hair: 'short', hairColor: '#8d5a3b', shirt: '#ffd166', outfit: 'pjdots', pants: '#ffd166' });
mk('customer', { skin: SK.c, hair: 'curly', hairColor: '#2b1d14', shirt: '#e76f51', outfit: 'tee', pants: '#264653' });
const kidOutfits = [
  { hat: 'police', shirt: '#3a6ea5', outfit: 'police', pants: '#1b2a55' }, { hat: 'fire', shirt: '#d4a017', outfit: 'fire', pants: '#3a3a3a' },
  { hat: 'chef', shirt: '#ffffff', outfit: 'chef', pants: '#495057' }, { hat: 'mail', shirt: '#4361ee', outfit: 'mail', pants: '#2b2d42' },
  { hat: 'hard', shirt: '#555', outfit: 'vest', pants: '#4a4e69' }, { hat: 'surgeon', shirt: '#5bb7a3', outfit: 'scrubs', pants: '#5bb7a3' },
  { hat: 'fire', shirt: '#d4a017', outfit: 'fire', pants: '#3a3a3a' }];
const kidHair = ['short', 'pigtails', 'curly', 'bob', 'spiky', 'ponytail', 'short'], kidSkin = [SK.a, SK.d, SK.b, SK.f, SK.c, SK.e, SK.a];
kidOutfits.forEach((o, i) => mk('k' + i, { ...o, skin: kidSkin[i], hair: kidHair[i], hairColor: ['#2b1d14', '#c1121f', '#111', '#e9c46a', '#5a3825', '#111', '#8d5a3b'][i], scale: 0.66 + hash(i) * 0.08, shoes: '#222' }));
// resort crowd
const crowd = [];
const hairs = ['short', 'long', 'bob', 'curly', 'buzz', 'ponytail', 'bun'], hcols = ['#2b1d14', '#7a2e2e', '#e9c46a', '#111', '#8d5a3b', '#dcdcdc', '#c1121f'];
const skins = Object.values(SK), shirts = ['#2ec4b6', '#ff6f61', '#ffbe0b', '#3a86ff', '#ff6fa3', '#8ac926', '#9b5de5', '#f4a261'];
const floatCols = ['#ffd23f', '#3ddc97', '#4cc9f0', '#ff8c42', '#b5179e', '#ff4d6d'];
for (let i = 0; i < 34; i++) {
  const sk = skins[i % skins.length];
  const c = mk('crowd' + i, { skin: sk, hair: hairs[i % 7], hairColor: hcols[(i * 3) % 7], shirt: shirts[i % 8], outfit: i % 3 ? 'hawaiian' : 'swim', sleeves: i % 3 ? shirts[i % 8] : sk, pants: shirts[(i + 3) % 8], glasses: i % 2 ? 'sun' : null, hat: i % 5 === 0 ? 'sunhat' : null });
  const fl = i % 6 === 0 ? flamingoFloat() : ringFloat(floatCols[i % 6]); fl.visible = false; scene.add(fl);
  const col = i % 7, row = Math.floor(i / 7);
  crowd.push({ c, fl, x: -24 + col * 8 + (hash(i) - 0.5) * 3.5, z: -28 + row * 8 + (hash(i + 3) - 0.5) * 3, ry: (hash(i + 7) - 0.5) * 2.4 + (i % 4 === 0 ? Math.PI : 0) });
}
const momFloat = flamingoFloat(); scene.add(momFloat);
const dadFloat = ringFloat('#4cc9f0'); scene.add(dadFloat);
const granFloat = flamingoFloat(); scene.add(granFloat);
const kidFloats = [ringFloat('#ffd23f'), ringFloat('#3ddc97')]; kidFloats.forEach(f => scene.add(f));
// props held
const gavel = Props.gavel(); gavel.rotation.x = Math.PI; gavel.position.y = 0.1; C.narr.hold('R', gavel);
const flash = Props.flashlight(); flash.rotation.x = Math.PI; C.narr.hold('L', flash);
const scalpel = Props.scalpel(); scalpel.rotation.x = Math.PI; C.priya.hold('R', scalpel);
const cuffs = Props.cuffs(); cuffs.rotation.x = Math.PI / 2; cuffs.position.set(-0.6, 0, 0); C.teen.hold('R', cuffs);
const crowbar = Props.crowbar(); C.gran.hold('R', crowbar);
const drinkD = Props.drink(); drinkD.position.y = -0.2; C.dadR.hold('R', drinkD);
const stop = Props.stopSign(); stop.position.set(0, -1.6, 0); C.dadG.hold('R', stop);
const knife = Props.knife(); knife.rotation.x = Math.PI; C.chef.hold('R', knife);
const custWorm = Props.gummyWorm(); custWorm.rotation.x = Math.PI; custWorm.scale.setScalar(1.3); C.customer.hold('R', custWorm);
const sticks = ['june', 'k1', 'k6'].map(n => { const s = Props.marshStick(); s.rotation.x = Math.PI; C[n].hold('R', s); return s; });
const juneBottles = []; for (let k = 0; k < 7; k++) { const b = Props.bottle(k % 2 ? '#ff9f1c' : '#ffd23f'); b.visible = false; scene.add(b); juneBottles.push(b); }
const kidDrinks = [Props.drink(), Props.drink()]; C.narrSwim.hold('R', kidDrinks[0]); C.juneSwim.hold('R', kidDrinks[1]);
const flyingHam = Props.ham(); flyingHam.visible = false; scene.add(flyingHam);
// bike
const campfire = new THREE.Group(); scene.add(campfire); campfire.visible = false;
{ const f = makeFire(16, 0.75); campfire.add(f); campfire.userData.fire = f; for (let k = 0; k < 4; k++) { const lg = cyl(0.18, 0.18, 1.8, '#5a3418', 0, 0.2, 0); lg.rotation.z = Math.PI / 2; lg.rotation.y = k * Math.PI / 4; campfire.add(lg); } for (let k = 0; k < 8; k++) campfire.add(sphere(0.28, '#8d99ae', Math.cos(k / 8 * 6.28) * 1.2, 0.1, Math.sin(k / 8 * 6.28) * 1.2)); }
const bike = new THREE.Group(); scene.add(bike);
{
  const wm = mat('#222'); for (const z of [-1.3, 1.3]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.12, 8, 24), wm); w.rotation.y = Math.PI / 2; w.position.set(0, 0.8, z); w.castShadow = true; bike.add(w); }
  for (const x of [-0.75, 0.75]) { const tw = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 6, 16), mat('#fff')); tw.rotation.y = Math.PI / 2; tw.position.set(x, 0.35, -1.3); bike.add(tw); bike.add(box(0.6, 0.08, 0.08, '#ccc', x * 0.6, 0.4, -1.3)); }
  const fr = box(0.16, 0.16, 2.6, '#e63946', 0, 1.4, 0, { rough: 0.3 }); bike.add(fr);
  const fk = box(0.14, 1.2, 0.14, '#e63946', 0, 1.3, 1.2); fk.rotation.x = 0.3; bike.add(fk);
  bike.add(box(1.5, 0.12, 0.12, '#ddd', 0, 2.1, 1.0)); bike.add(box(0.7, 0.2, 0.9, '#111', 0, 1.85, -0.7));
  bike.add(box(0.3, 0.25, 0.3, '#ff2020', -0.3, 2.35, 1.0, { emissive: '#ff0000', ei: 0, unique: true })); bike.add(box(0.3, 0.25, 0.3, '#2050ff', 0.3, 2.35, 1.0, { emissive: '#0040ff', ei: 0, unique: true }));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), new THREE.MeshStandardMaterial({ map: canvasTex(240, 100, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 240, 100); c.fillStyle = '#1b2a55'; c.font = '62px Lilita'; c.textAlign = 'center'; c.fillText('POLICE', 120, 76); }) }));
  sign.position.set(0, 1.2, -1.95); sign.rotation.y = Math.PI; bike.add(sign);
}
const sirens = [bike.children.find(m => m.material && m.material.emissive && m.material.color.getHexString() === 'ff2020'), bike.children.find(m => m.material && m.material.color && m.material.color.getHexString() === '2050ff')];
const stool = box(2.4, 2.2, 2.4, '#9aa5b1', 0, 1.1, 0, { metal: 0.4 }); scene.add(stool);
const keeperBox = box(3, 1.3, 2, '#bc6c25', 0, 0.65, 0); scene.add(keeperBox);
const truckLight = sets.town.userData.truck.children.find(m => m.material && m.material.emissive && m.position.y === 4.5 && m.position.z === 4.4);

// ---------------- environments ----------------
const ENV = {
  dusk: { top: '#1f1a52', bot: '#ff9e6d', fog: ['#c29ab8', 70, 430], hemi: ['#a7a6ff', '#ffd1b3', 0.85], sun: ['#ffb37a', 1.6, [-0.8, 0.45, -0.6]], exp: 1.0 },
  day: { top: '#3fa7ff', bot: '#e6f6ff', fog: ['#e6f6ff', 90, 470], hemi: ['#ffffff', '#b8c7d9', 1.15], sun: ['#fff4de', 2.7, [0.6, 1, 0.5]], exp: 1.0 },
  melt: { top: '#56b9ff', bot: '#f2fbff', fog: ['#f2fbff', 90, 470], hemi: ['#ffffff', '#c7d6e6', 1.2], sun: ['#fff1cf', 3.0, [0.8, 0.9, 0.4]], exp: 1.05 },
  inside: { top: '#333', bot: '#333', fog: null, hemi: ['#ffffff', '#a89f91', 0.85], sun: ['#fff1d6', 2.0, [0.5, 1, 0.8]], exp: 1.0 },
  night: { top: '#0b132b', bot: '#1c2541', fog: null, hemi: ['#7d8fc9', '#2a2f4a', 1.0], sun: ['#aebfff', 1.1, [-0.6, 1, 0.7]], exp: 1.1 },
  morning: { top: '#333', bot: '#333', fog: null, hemi: ['#ffffff', '#c9b8a6', 0.95], sun: ['#fff6e0', 2.2, [-0.5, 0.8, 0.9]], exp: 1.0 },
  base: { top: '#000', bot: '#000', fog: ['#0d0d12', 18, 70], hemi: ['#5a6385', '#1a1a22', 0.55], sun: ['#8d9bcd', 0.35, [0.3, 1, 0.6]], exp: 1.1 },
  resort: { top: '#36b5ff', bot: '#c9ecff', fog: ['#c9ecff', 90, 300], hemi: ['#ffffff', '#f2d49b', 1.15], sun: ['#fff3d1', 3.0, [0.5, 1, 0.4]], exp: 1.0 },
  hero: { top: '#3c1f5c', bot: '#ff8a4c', fog: ['#e88a6a', 60, 420], hemi: ['#ffb59a', '#3a2e5a', 0.75], sun: ['#ff9a5a', 3.4, [0, 0.32, 1]], exp: 1.0 },
  blizzard: { top: '#8d99ae', bot: '#dde3ea', fog: ['#cfd6df', 6, 55], hemi: ['#e6ecf3', '#8d99ae', 1.0], sun: ['#ffffff', 0.7, [0.3, 1, 0.5]], exp: 1.0 },
  fireside: { top: '#333', bot: '#333', fog: null, hemi: ['#ffcf9e', '#3a2418', 0.55], sun: ['#ffd8a8', 1.0, [0.6, 0.9, 0.7]], exp: 1.0 },
};
const fogObj = new THREE.Fog('#fff', 50, 200);
function setEnv(name, focus, k = 1) {
  const e = ENV[name];
  skyMat.uniforms.top.value.set(e.top); skyMat.uniforms.bot.value.set(e.bot);
  if (e.fog) { fogObj.color.set(e.fog[0]); fogObj.near = e.fog[1]; fogObj.far = e.fog[2]; scene.fog = fogObj; } else scene.fog = null;
  hemi.color.set(e.hemi[0]); hemi.groundColor.set(e.hemi[1]); hemi.intensity = e.hemi[2] * k;
  sun.color.set(e.sun[0]); sun.intensity = e.sun[1] * k;
  const d = new THREE.Vector3(...e.sun[2]).normalize();
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(d, 60);
  renderer.toneMappingExposure = e.exp;
}

// ---------------- camera helpers ----------------
const tmpT = new THREE.Vector3();
let camFocus = new THREE.Vector3();
function cam(set, p, t, fov = 42) {
  const ox = OX[set];
  camera.position.set(p[0] + ox, p[1], p[2]); tmpT.set(t[0] + ox, t[1], t[2]); camera.lookAt(tmpT);
  camera.fov = fov; camera.updateProjectionMatrix(); camFocus.copy(tmpT);
}
function camL(set, A, B, u) { const L = (i) => lerp(A[i], B[i], u); cam(set, [L(0), L(1), L(2)], [L(3), L(4), L(5)], lerp(A[6] ?? 42, B[6] ?? 42, u)); }
function shake(T, amt) { camera.position.x += noise1(T * 23) * amt; camera.position.y += noise1(T * 19 + 40) * amt; camera.rotation.z += noise1(T * 17 + 80) * amt * 0.05; }
const on = (name, set, x, y, z, ry = 0) => { const c = C[name]; c.reset(); c.place(x + OX[set], y, z, ry); return c; };
const W2 = (set, x, y, z) => new THREE.Vector3(x + OX[set], y, z);
// Lying in bed (head toward -z) built from sitting + reclined torso
function lieInBed(c, set, x, hipY, hipZ, rise = 0) {
  c.sit(); c.root.position.set(x + OX[set], hipY - 2 * (c.o.scale || 1), hipZ); c.torso.rotation.x = -Math.PI / 2 * (1 - rise);
}

// ---------------- shot list ----------------
// who: speaker key (null = narrator). Words in *stars* are highlighted.
const SPK = { ZEKE: '#7cc6ff', PRIYA: '#7df0c4', JUNE: '#ffa94d', MOM: '#ff9ed2', DAD: '#5ce1e6', GRANDMA: '#cdb4ff' };
const shots = [];
function S(d, line, who, run) { shots.push({ d, line, who, run }); }
const show = (...names) => names.forEach(n => (sets[n].visible = true));
let FX = { flash: 0, dark: 0, vign: 0.35 };

// 1
S(2.2, 'In my town, grown-ups *sleep* all *winter*.', null, (t, u, T) => {
  show('town'); const hs = sets.town.userData.houses;
  hs.forEach((h, i) => { const off = 0.35 + ((i * 7) % 10) * 0.16; h.userData.winMat.emissiveIntensity = t < off ? 1.6 : 0.0; h.userData.winMat.color.set(t < off ? '#ffe8a3' : '#3b4466'); });
  camL('town', [0, 27, 58, 0, 19, -40, 46], [0, 21, 47, 0, 16, -40, 44], easeInOut(u));
  birds.forEach((bd, i) => { bd.visible = true; const ph = T * 9 + i * 1.3; bd.userData.wl.rotation.z = Math.sin(ph) * 0.6; bd.userData.wr.rotation.z = -Math.sin(ph) * 0.6; bd.position.set(34 - T * 16 + (i % 3) * 3 + hash(i) * 2, 30 + Math.floor(i / 2) * 1.6 + Math.sin(ph * 0.3) * 0.3, -38 - (i % 4) * 2.5); bd.rotation.y = -Math.PI / 2; bd.scale.setScalar(1.3); });
  setEnv('dusk', camFocus); FX.snow = 'light';
});
// 2
S(1.9, 'So the *kids* run *everything*.', null, (t, u, T) => {
  show('town'); lightsOn();
  const z0 = -4 + t * 2.4;
  const pos = [[-1.6, 0], [0, 0.6], [1.6, 0], [-2.6, -2.4], [0, -2.0], [2.6, -2.4]];
  ['k0', 'k1', 'k2', 'k3', 'k4', 'k5'].forEach((n, i) => { const c = on(n, 'town', pos[i][0], 0, z0 + pos[i][1], 0); c.walk(T + i * 0.13, 0.9, 0.55); c.expr = i % 2 ? 'grin' : 'determined'; });
  cam('town', [0.4, 1.7, z0 + 8.5 - u * 1.2], [0, 3.4, z0 - 1], 46);
  setEnv('day', camFocus); FX.snow = 'light';
});
// 3
S(1.9, 'Our police chief is *seven*.', null, (t, u, T) => {
  show('town'); lightsOn();
  const z = 14 - t * 5;
  bike.visible = true; bike.position.set(2.2, 0, z); bike.rotation.y = Math.PI;
  bike.children.forEach(m => { if (m.geometry && m.geometry.type === 'TorusGeometry') m.rotation.x = t * 8; });
  const blink = Math.floor(T * 6) % 2; sirens[0].material.emissiveIntensity = blink ? 3 : 0.2; sirens[1].material.emissiveIntensity = blink ? 0.2 : 3;
  const c = on('zeke', 'town', 2.2, 0.62, z - 0.5, Math.PI); c.sit(); c.legL.rotation.x = -1.2 + Math.sin(t * 12) * 0.5; c.legR.rotation.x = -1.2 - Math.sin(t * 12) * 0.5;
  c.armL.rotation.x = c.armR.rotation.x = -1.15; c.torso.rotation.x = 0.15; c.expr = 'determined';
  cam('town', [-5.5, 2.6, z - 7.0], [2.0, 2.3, z - 0.2], 40);
  setEnv('day', camFocus); FX.snow = 'light';
});
// 4
S(2.3, 'You\'re under *arrest* for being *tall*.', 'ZEKE', (t, u, T) => {
  show('town'); lightsOn();
  const z = C.teen; const teen = on('teen', 'town', 6.0, 0.3, 4, -Math.PI / 2 + 0.55); teen.armL.rotation.x = teen.armR.rotation.x = -1.35; teen.armL.rotation.z = 0.25; teen.armR.rotation.z = -0.25; teen.expr = 'worried'; teen.head.rotation.x = 0.25; teen.idle(T);
  const zk = on('zeke', 'town', 3.9, 0, 4.4, Math.PI / 2 - 0.6); const hop = Math.abs(Math.sin(t * 7)) * 0.35; zk.body.position.y = hop;
  zk.armL.rotation.x = zk.armR.rotation.x = -2.7; zk.armL.rotation.z = -0.15; zk.armR.rotation.z = 0.15; zk.expr = 'angry'; zk.talk = t > 0.1; zk.head.rotation.x = -0.35;
  bike.visible = true; bike.position.set(1.0, 0, 7.5); bike.rotation.y = 0.5;
  camL('town', [3.0, 2.2, 18.5, 5.0, 3.9, 4, 38], [3.2, 2.3, 16.5, 5.0, 3.9, 4, 36], easeOut(u));
  setEnv('day', camFocus); FX.snow = 'light';
});
// 5
S(1.6, 'Our surgeon is *nine*.', null, (t, u, T) => {
  show('or');
  const p = C.patient; p.reset(); lieInBed(p, 'or', 0, 4.25, 2.2); p.root.rotation.set(0, 0, 0); p.expr = 'worried';
  stool.visible = true; stool.position.set(OX.or + 2.9, 0, -0.6);
  const c = on('priya', 'or', 2.9, 2.2, -0.6, -Math.PI / 2 + 0.7); c.idle(T); c.expr = 'grin'; c.armR.rotation.x = -1.8;
  camL('or', [-3.0, 11.5, 12, 1.8, 4.6, -0.6, 40], [-2.4, 10.6, 9.4, 1.9, 5.0, -0.6, 38], easeOut(u));
  setEnv('inside', camFocus);
});
// 6
S(2.3, 'Which side is the *heart* on?', 'PRIYA', (t, u, T) => {
  show('or');
  const p = C.patient; p.reset(); lieInBed(p, 'or', 0, 4.25, 2.2); p.expr = 'shocked';
  stool.visible = true; stool.position.set(OX.or + 2.9, 0, -0.6);
  const c = on('priya', 'or', 2.9, 2.2, -0.6, -Math.PI / 2 + 0.75); c.expr = 'squint'; c.talk = t > 0.1;
  c.armR.rotation.x = -2.2 + Math.sin(t * 3) * 0.15; c.head.rotation.z = Math.sin(t * 4) * 0.22; c.armL.rotation.x = -0.6; c.armL.rotation.z = -0.4;
  camL('or', [-2.4, 7.0, 6.2, 2.5, 5.7, -0.6, 34], [-1.8, 6.8, 5.2, 2.5, 5.8, -0.6, 30], u);
  setEnv('inside', camFocus);
});
// 7
S(2.4, 'This year, I\'m *mayor*. I\'m *eleven*.', null, (t, u, T) => {
  show('office');
  const c = on('narr', 'office', 0, 2.7, -2.75, 0); c.sit(); c.legL.rotation.x = -0.45 + Math.sin(t * 6) * 0.4; c.legR.rotation.x = -0.45 - Math.sin(t * 6) * 0.4;
  c.armL.rotation.x = c.armR.rotation.x = -0.9; c.expr = 'grin'; c.head.rotation.z = Math.sin(t * 2) * 0.05; gavel.visible = false; flash.visible = false;
  sets.office.userData.pile.children.forEach((g, i) => g.position.y = 0.2 + (1.2 - Math.hypot(g.position.x, g.position.z / 0.6)) * 0.5 * hash(i + 2));
  camL('office', [0.8, 3.3, 16, 0, 4.6, -2.6, 44], [0.4, 3.4, 12.5, 0, 4.7, -2.6, 42], easeInOut(u));
  setEnv('inside', camFocus);
});
// 8
S(2.2, 'First law: money is now *candy*.', null, (t, u, T) => {
  show('office');
  const c = on('narr', 'office', -0.9, 2.9, -0.95, -Math.PI / 2); c.sit(); c.legL.rotation.x = c.legR.rotation.x = -1.57;
  gavel.visible = true; flash.visible = false; c.expr = 'fierce';
  const slam = 0.55; const a = t < slam ? lerp(-1.4, -2.9, easeOut(seg(t, 0, slam - 0.08))) : lerp(-2.9, -0.95, easeIn(seg(t, slam - 0.08, slam)));
  c.armR.rotation.x = a; c.armL.rotation.x = -0.3; c.torso.rotation.z = t > slam ? -0.05 : 0;
  const pile = sets.office.userData.pile;
  pile.children.forEach((g, i) => { const base = 0.2 + (1.2 - Math.hypot(g.position.x, g.position.z / 0.6)) * 0.5 * hash(i + 2); const k = t - slam; g.position.y = base + (k > 0 ? Math.max(0, Math.sin(k * 9) * Math.exp(-k * 4) * (0.6 + hash(i) * 1.2)) : 0); g.rotation.z = (k > 0 ? k * 4 * (hash(i + 5) - 0.5) : 0) + hash(i + 3) * 3; });
  camL('office', [-7.6, 6.6, 3.4, -2.0, 5.3, -0.8, 40], [-6.9, 6.4, 2.8, -2.0, 5.3, -0.8, 38], u);
  if (t > slam && t < slam + 0.25) shake(T, 0.25 * (1 - (t - slam) / 0.25));
  FX.flash = t > slam ? Math.max(0, 0.35 - (t - slam) * 2) : 0;
  setEnv('inside', camFocus);
});
// 9
S(2.8, 'By December, a *gummy worm* cost *forty bucks*.', null, (t, u, T) => {
  show('shop'); sets.shop.userData.price.visible = true; sets.shop.userData.bank.visible = false;
  keeperBox.visible = true; keeperBox.position.set(OX.shop + 2.4, 0, -0.8);
  const c = on('keeper', 'shop', 2.4, 1.3, -0.8, -0.3); c.idle(T); c.expr = 'smug'; c.armL.rotation.x = -0.5; c.armL.rotation.z = -0.5;
  const w = sets.shop.userData.price.children[1]; w.rotation.y = t * 1.5;
  camL('shop', [-1.2, 5.2, 10, 0, 4.6, 2, 34], [0, 8.4, 9.5, 0, 11.6, -10, 46], easeInOut(seg(u, 0.25, 0.85)));
  setEnv('inside', camFocus);
});
// 10
S(2.7, 'My little sister *June* ran the *fire department*.', null, (t, u, T) => {
  show('town'); lightsOn(); truckLight.material.emissiveIntensity = Math.floor(T * 5) % 2 ? 3 : 0.3;
  const c = on('june', 'town', -1.8, 4.68, -3.5, 0.35); c.armL.rotation.z = -0.7; c.armR.rotation.z = 0.7; c.armL.rotation.x = c.armR.rotation.x = -0.2; c.expr = 'grin'; c.idle(T); c.head.rotation.x = -0.1;
  sticks[0].visible = false;
  const k1 = on('k1', 'town', 1.6, 0, 1.5, -0.4); k1.idle(T); k1.expr = 'happy'; k1.armR.rotation.x = -2.8; sticks[1].visible = false;
  const k6 = on('k6', 'town', -5.6, 0, 0.5, 0.5); k6.idle(T); k6.expr = 'grin'; k6.armL.rotation.x = -2.8; sticks[2].visible = false;
  const a = lerp(0.35, -0.15, easeInOut(u));
  cam('town', [-1.8 + Math.sin(a) * 13, 1.8 + u * 1.2, -3.5 + Math.cos(a) * 13], [-1.8, 6.0, -3.5], 46);
  setEnv('day', camFocus); FX.snow = 'light';
});
// 11
S(3.0, 'We don\'t put them *out*. We just *watch*.', 'JUNE', (t, u, T) => {
  show('town'); lightsOn(); sets.town.userData.fire.userData.update(T); sets.town.userData.smoke.userData.update(T);
  const spots = [['june', -17.2, 2.0, -2.47], ['k1', -15.4, -0.2, -2.13], ['k6', -19.0, 3.8, -2.74]];
  spots.forEach(([n, x, z, ry], i) => { const c = on(n, 'town', x, -1.0 * (C[n].o.scale || 1) / 0.7, z, ry); c.sit(); c.armR.rotation.x = -1.25 + Math.sin(T * 2 + i) * 0.06; c.armL.rotation.x = -0.4; c.expr = i ? 'happy' : 'smug'; sticks[i].visible = true; });
  C.june.talk = t > 0.1; C.june.expr = 'smug'; C.june.head.rotation.y = 0.2; campfire.visible = true; campfire.position.set(-18.9, 0, 0.3); campfire.userData.fire.userData.update(T);
  camL('town', [-21.4, 2.6, -2.6, -17.0, 2.5, 2.0, 46], [-21.0, 2.7, -2.0, -17.0, 2.5, 2.0, 42], u);
  setEnv('day', camFocus, 0.8); FX.snow = 'light';
});
// 12
S(3.0, 'Every night, Mom and Dad *snored*. In *sunscreen*.', null, (t, u, T) => {
  show('bed'); bedroom('night'); sets.bed.userData.blanket.position.set(0, 3.62, 1.3); sets.bed.userData.blanket.rotation.set(0, 0, 0); sets.bed.userData.dummies.visible = false;
  sets.bed.userData.door.rotation.y = 1.2;
  const m = on('mom', 'bed', 0, 0, 0); lieInBed(m, 'bed', 0.9, 3.4, -4.6); m.expr = 'sleep'; m.headMat.color.set('#fbfbf6'); m.head.rotation.z = 0.15;
  const d = on('dad', 'bed', 0, 0, 0); lieInBed(d, 'bed', 5.1, 3.4, -4.6); d.expr = 'sleep'; d.headMat.color.set('#fbfbf6'); d.head.rotation.z = -0.15;
  const n = on('narr', 'bed', 11.6, 0, 5.6, -Math.PI / 2 - 0.55); n.expr = 'squint'; n.head.rotation.z = 0.3; n.body.rotation.z = 0.12; gavel.visible = false; flash.visible = false;
  zs.forEach((s, i) => { s.visible = true; const p = ((T * 0.5 + i / 6) % 1); const base = i % 2 ? [OX.bed + 5.1, 4.3, -8.2] : [OX.bed + 0.9, 4.3, -8.2]; s.position.set(base[0] + p * 1.5, base[1] + p * 3, base[2] + p * 0.5); const sc = 0.5 + p * 0.8; s.scale.set(sc * 2, sc, 1); s.material.opacity = Math.sin(p * Math.PI); });
  camL('bed', [13.0, 8.2, 9.6, 3, 3.6, -6, 46], [7.6, 9.2, 0.6, 3, 3.6, -7.4, 38], easeInOut(u));
  setEnv('night', camFocus);
});
// 13
S(2.3, 'Then *March* came. The snow *melted*.', null, (t, u, T) => {
  show('town'); lightsOn(false);
  const { slab, drops } = sets.town.userData;
  const s0 = 0.7; const k = Math.max(0, t - s0);
  slab.position.set(3.6 + k * k * 4.5, 6.9 - k * k * 3.2 - (k > 0.55 ? (k - 0.55) * (k - 0.55) * 14 : 0), 0); slab.rotation.z = -0.62 - k * 1.2;
  drops.forEach((d, i) => { const p = ((T * 1.1 + i * 0.37) % 1); d.position.y = 5.0 - p * p * 5; d.visible = p < 0.95; });
  camL('town', [5, 3.2, 26, -7.5, 6.6, 12, 44], [4, 3.4, 24, -7.5, 6.4, 12, 42], u);
  setEnv('melt', camFocus); FX.snow = 'none';
});
// 14
S(2.0, 'The grown-ups *should\'ve* woken up.', null, (t, u, T) => {
  show('bed'); bedroom('day');
  const clk = sets.bed.userData.clock; clk.rotation.z = Math.sin(T * 60) * 0.12; clk.position.y = 2.8 + Math.abs(Math.sin(T * 30)) * 0.15;
  ring.visible = true; ring.position.set(OX.bed - 3.2 + 0.9, 5.0 + Math.sin(T * 8) * 0.1, -7.6); ring.material.rotation = Math.sin(T * 20) * 0.06; const sc = 1.6 + Math.sin(T * 14) * 0.1; ring.scale.set(sc * 2, sc, 1);
  camL('bed', [-1.6, 4.8, -3.0, -3.2, 3.8, -8.2, 40], [-2.1, 4.5, -4.4, -3.2, 3.9, -8.2, 38], u);
  shake(T, 0.03);
  setEnv('morning', camFocus);
});
// 15
S(2.6, 'Instead, every bed in town was *empty*.', null, (t, u, T) => {
  show('bed'); bedroom('day'); sets.bed.userData.blanket.position.set(0, 2.9, 1.3);
  const cut = Math.min(2, Math.floor(t / (2.6 / 3)));
  sets.bed.userData.wallMat.map = sets.bed.userData.wpTexes[cut + 1];
  const lu = (t % (2.6 / 3)) / (2.6 / 3);
  const A = [[12, 8, 9, 3, 2.5, -4, 42], [-6, 9, 8, 3, 2.5, -4, 44], [3, 13, 10, 3, 2, -4, 40]][cut];
  const B = [[10, 7.5, 8, 3, 2.5, -4, 40], [-4.5, 8.5, 7, 3, 2.5, -4, 42], [3, 12, 8.5, 3, 2, -4, 38]][cut];
  camL('bed', A, B, lu);
  setEnv('morning', camFocus);
});
// 16
S(2.3, 'Just pillows, shaped like *people*.', null, (t, u, T) => {
  show('bed'); bedroom('day'); sets.bed.userData.wallMat.map = sets.bed.userData.wpTexes[0];
  sets.bed.userData.dummies.visible = true;
  const pull = easeOut(seg(t, 0.25, 0.75)); const bl = sets.bed.userData.blanket; bl.position.set(pull * 7.5, 3.5 + Math.sin(pull * Math.PI) * 2.5, 1.3); bl.rotation.z = -pull * 1.3;
  const n = on('narr', 'bed', 9.6, 0, -2.5, -Math.PI / 2); n.armL.rotation.x = n.armR.rotation.x = lerp(-1.3, -2.4, pull); n.expr = t > 0.7 ? 'shocked' : 'determined'; n.body.position.z = 0; gavel.visible = false; flash.visible = false;
  n.torso.rotation.x = t > 0.7 ? -0.15 : 0;
  camL('bed', [-4.5, 10.5, 9.5, 4.5, 3.4, -5, 44], [-3.6, 9.8, 8.4, 4.5, 3.4, -5, 42], u);
  setEnv('morning', camFocus);
});
// 17
S(3.0, 'And a trail of *sunscreen bottles* to *town hall*.', null, (t, u, T) => {
  show('town'); lightsOn(false); sets.town.userData.trail.visible = true;
  const zN = -14 - t * 2.4;
  const n = on('narr', 'town', -2.4, 0, zN - 3, Math.PI); n.walk(T, 0.75, 0.55); n.expr = 'determined'; gavel.visible = false; flash.visible = false;
  const j = on('june', 'town', -0.8, 0, zN - 2.2, Math.PI); j.walk(T + 0.2, 0.85, 0.6); sticks[0].visible = false;
  camL('town', [2.4, 1.3, -9, 0, 1.6, -30, 46], [1.8, 2.6, -12.5, 0, 4.4, -45, 46], easeInOut(u));
  setEnv('dusk', camFocus); FX.snow = 'light';
});
// 18
S(2.7, 'Behind the boiler: a *button*. "*Staff* *only*."', null, (t, u, T) => {
  show('base'); baseCommon(T);
  const n = on('narr', 'base', 2.2, 0, 0.5, Math.PI - 0.35); n.walk(T, 0.4, 0.25); n.expr = 'worried'; gavel.visible = false; flash.visible = true;
  n.armL.rotation.x = -1.45 + Math.sin(t * 2) * 0.05; n.armL.rotation.y = 0;
  const j = on('june', 'base', 4.2, 0, 2.2, Math.PI - 0.2); j.expr = 'shocked'; j.idle(T); sticks[0].visible = false; j.armL.rotation.x = -0.6;
  scene.updateMatrixWorld();
  const hp = new THREE.Vector3(); n.handL.getWorldPosition(hp);
  const sweep = easeInOut(seg(t, 0.1, 1.4));
  spot.intensity = 260; spot.position.copy(hp);
  spot.target.position.set(lerp(OX.base - 6, OX.base - 0.5, sweep), lerp(4, 6.5, sweep), lerp(-3, -11.8, sweep));
  sets.base.userData.btn.material.emissiveIntensity = 0.5 + Math.sin(T * 6) * 0.4;
  camL('base', [6.5, 6.6, 8.5, -1.5, 5, -9, 46], [5.6, 6.4, 6.6, -0.6, 6.2, -11, 42], easeInOut(u));
  setEnv('base', camFocus); hemi.intensity = 0.75; fill.position.set(OX.base + 5.5, 6, 3); fill.intensity = 30;
});
// 19
S(1.4, 'June *pushed* it.', null, (t, u, T) => {
  show('base'); baseCommon(T);
  const jump = Math.max(0, Math.sin(seg(t, 0.15, 0.75) * Math.PI)) * 1.3;
  const j = on('june', 'base', 0.4, jump, -10.3, Math.PI); j.armR.rotation.x = lerp(-0.4, -3.0, easeOut(seg(t, 0.1, 0.45))); j.armR.rotation.z = 0.35; j.expr = 'grin'; sticks[0].visible = false;
  const n = on('narr', 'base', -3.2, 0, -5.8, Math.PI + 0.45); n.armL.rotation.x = -1.7; n.armR.rotation.x = -1.6; n.expr = 'shocked'; n.body.rotation.x = 0.2; gavel.visible = false; flash.visible = true;
  const pressed = t > 0.55; sets.base.userData.btn.position.z = pressed ? 0.15 : 0.3; sets.base.userData.btn.material.emissiveIntensity = pressed ? 4 : 0.6;
  spot.intensity = 220; spot.angle = 0.55; scene.updateMatrixWorld(); const hp = new THREE.Vector3(); n.handL.getWorldPosition(hp); spot.position.copy(hp); spot.target.position.set(OX.base, 4.6, -11.0);
  cam('base', [5.2, 4.4, -2.6 + u * 0.6], [0.4, 4.4, -10.4], 50);
  if (pressed) shake(T, 0.08 * Math.max(0, 1 - (t - 0.55) * 1.5));
  setEnv('base', camFocus); hemi.intensity = 0.8; sets.base.userData.bulbLight.intensity = 30; fill.position.set(OX.base + 4.2, 4.5, -5.5); fill.intensity = 45;
});
// 20
S(3.0, 'The elevator opened on *palm trees*.', null, (t, u, T) => {
  show('resort'); resortCommon(T, u);
  const open = easeInOut(seg(t, 0.45, 1.35)); sets.resort.userData.edl.position.x = -1.5 - open * 3; sets.resort.userData.edr.position.x = 1.5 + open * 3;
  const n = on('narrSwim', 'resort', 0, 0, 0); n.root.visible = false;
  const a = on('narr', 'resort', -1.05, 0.3, 37.9, Math.PI); a.idle(T); a.expr = 'shocked'; gavel.visible = false; flash.visible = false;
  const j = on('june', 'resort', 1.1, 0.3, 38.1, Math.PI); j.idle(T); j.expr = 'shocked'; sticks[0].visible = false;
  dingTxt.visible = t < 0.9; dingTxt.position.set(OX.resort, 7.8, 37.4); const s = backOut(seg(t, 0, 0.25)) * 1.3; dingTxt.scale.set(s * 2, s, 1);
  camL('resort', [0, 4.4, 42.7, 0, 3.8, 30, 50], [0, 5.0, 41.8, 0, 3.4, 10, 50], easeInOut(seg(t, 1.0, 3.0)));
  setEnv('resort', camFocus, lerp(0.35, 1, open)); renderer.toneMappingExposure = lerp(0.9, 1.0, open);
  FX.flash = open > 0 && open < 1 ? Math.sin(open * Math.PI) * 0.55 : 0;
});
// 21
S(2.6, 'A *wave pool*. A guy carving a *ham*.', null, (t, u, T) => {
  show('resort'); resortCommon(T, u); crowdOn(T);
  const ch = on('chef', 'resort', -24, 0, 20.6, Math.PI); ch.expr = 'joy'; ch.armR.rotation.x = -1.2 + Math.sin(T * 14) * 0.25; ch.armL.rotation.x = -0.9; ch.idle(T);
  const pu = easeInOut(seg(u, 0.35, 0.62));
  const A = [3, 9.5, 27, 0, 1.5, -12, 46], B = [-17, 6.2, 9.5, -24, 5.0, 19, 40];
  camL('resort', A, B, pu);
  setEnv('resort', camFocus);
});
// 22
S(2.8, 'And every *grown-up* in town. On a *pool float*.', null, (t, u, T) => {
  show('resort'); resortCommon(T, u); crowdOn(T, true);
  camL('resort', [26, 30, 34, 0, 0, -10, 50], [18, 17, 25, 0, 1, -10, 48], easeOut(u));
  setEnv('resort', camFocus);
});
// 23
S(3.0, '...You weren\'t supposed to find the *elevator*.', 'MOM', (t, u, T) => {
  show('resort'); resortCommon(T, u); crowdOn(T, true);
  const m = C.momR; const dn = easeInOut(seg(t, 0.25, 0.9)); m.glasses.position.y = lerp(0.72, 0.42, dn); m.glasses.position.z = lerp(0.64, 0.7, dn);
  m.expr = t < 0.25 ? 'happy' : 'deadpan'; m.talk = t > 0.95; m.head.rotation.x = lerp(0, 0.18, dn); m.armR.rotation.x = t < 0.9 ? lerp(-0.4, -2.6, seg(t, 0.15, 0.35)) * (1 - seg(t, 0.8, 1.0)) : -0.3;
  camL('resort', [-4, 4.0, 11.5, -4, 3.6, 4.5, 34], [-4, 4.1, 10.2, -4, 3.75, 4.5, 30], u);
  setEnv('resort', camFocus);
});
// 24
S(2.2, 'It\'s called *hibernation*, sweetie.', 'DAD', (t, u, T) => {
  show('resort'); resortCommon(T, u); crowdOn(T, true);
  const d = C.dadR; d.talk = t > 0.55; d.expr = 'happy';
  const sip = t < 0.5; d.armR.rotation.x = sip ? -2.5 : lerp(-2.5, -1.0, seg(t, 0.5, 0.8)); d.armR.rotation.z = sip ? 0.45 : 0.2; d.head.rotation.x = sip ? 0.1 : -0.1;
  camL('resort', [8.2, 3.9, 10.6, 4, 3.4, 3.2, 36], [7.4, 3.9, 9.8, 4, 3.5, 3.2, 34], u);
  setEnv('resort', camFocus);
});
// 25
S(3.0, 'Every winter. Since before I was *born*.', null, (t, u, T) => {
  show('resort'); resortCommon(T, u); crowdOn(T, true);
  const n = on('narr', 'resort', 0, 0.45, 14.5, Math.PI); n.expr = t < 1.6 ? 'deadpan' : 'sad'; gavel.visible = false; flash.visible = false;
  const j = on('june', 'resort', 2.2, 0.45, 15.5, Math.PI + 0.3); j.expr = 'sad'; sticks[0].visible = false; j.head.rotation.y = 0.5;
  camL('resort', [0.2, 3.85, 9.2, 0, 3.85, 14.5, 32], [0.1, 3.85, 10.6, 0, 3.85, 14.5, 26], u);
  setEnv('resort', camFocus, lerp(1, 0.45, easeInOut(u))); FX.vign = lerp(0.35, 0.75, u); FX.desat = u * 0.7;
});
// 26
S(2.8, 'So we woke the one grown-up they *left behind*.', null, (t, u, T) => {
  show('living'); sets.living.userData.fire.userData.update(T);
  const rock = Math.sin(T * 2.2) * 0.07; sets.living.userData.rocker.rotation.x = rock;
  const g = on('gran', 'living', 2, 1.3, -1.8, -0.35); g.sit(); g.root.rotation.x = rock; g.expr = 'sleep'; g.head.rotation.x = 0.35; g.head.rotation.z = 0.2; crowbar.visible = false; g.armL.rotation.x = g.armR.rotation.x = -0.9;
  const shakeA = Math.sin(t * 30) * 0.15;
  const n = on('narr', 'living', -0.9, 0, -1.0, Math.PI / 2 - 0.2); n.armL.rotation.x = n.armR.rotation.x = -1.5 + shakeA; n.expr = 'determined'; n.body.position.x = shakeA * 0.4; gavel.visible = false; flash.visible = false;
  const j = on('june', 'living', 4.8, 0, -1.4, -Math.PI / 2 + 0.2); j.armL.rotation.x = j.armR.rotation.x = -1.6 - shakeA; j.expr = 'grin'; j.body.rotation.z = shakeA * 0.4; sticks[0].visible = false;
  camL('living', [2.4, 7.6, 17, 2, 3.2, -1, 46], [2.3, 6.8, 14.5, 2, 3.4, -1, 44], easeOut(u));
  setEnv('fireside', camFocus);
});
// 27
S(2.9, 'They said I was too old for the *slides*.', 'GRANDMA', (t, u, T) => {
  show('living'); sets.living.userData.fire.userData.update(T);
  const g = on('gran', 'living', 2, 1.3, -1.8, -0.35); g.sit(); g.armL.rotation.x = g.armR.rotation.x = -0.9; crowbar.visible = false;
  const snap = 0.3; g.expr = t < snap ? 'sleep' : 'fierce'; g.talk = t > 0.65; g.head.rotation.x = t < snap ? 0.35 : 0;
  const z = t < snap ? 0 : easeOut(seg(t, snap, snap + 0.22));
  camL('living', [5.0, 5.9, 9.5, 2.0, 5.3, -1.6, 42], [3.1, 5.55, 3.6, 1.6, 5.45, -1.6, 28], z);
  if (t > snap && t < snap + 0.3) shake(T, 0.12);
  setEnv('fireside', camFocus);
});
// 28
S(3.0, 'And the three of us *fought back*.', null, (t, u, T) => {
  show('town'); lightsOn();
  const tt = T * 0.32, z0 = 12 - t * 1.0;
  const g = on('gran', 'town', 0, 0, z0, Math.PI); g.walk(tt, 1, 0.45); g.armR.rotation.x = -0.55; g.expr = 'fierce'; crowbar.visible = true; crowbar.rotation.set(0.25, 0, 0);
  const n = on('narr', 'town', -2.4, 0, z0 + 0.6, Math.PI); n.walk(tt + 0.3, 1, 0.5); n.expr = 'determined'; gavel.visible = false; flash.visible = false;
  const j = on('june', 'town', 2.2, 0, z0 + 0.8, Math.PI); j.walk(tt + 0.6, 1, 0.5); j.expr = 'fierce'; sticks[0].visible = false;
  camL('town', [0.4, 1.3, z0 - 14, 0, 3.6, z0 + 2, 42], [0.2, 1.2, z0 - 12.5, 0, 3.6, z0 + 2, 40], u);
  setEnv('hero', camFocus); FX.snow = 'slow'; fill.position.set(0.5, 5, z0 - 7); fill.color.set('#ffb38a'); fill.intensity = 40;
});
// 29
S(2.0, 'Grandma changed the elevator *code*.', null, (t, u, T) => {
  show('base'); baseCommon(T);
  const ud = sets.base.userData; ud.kcover.rotation.y = -easeOut(seg(t, 0.05, 0.3)) * 1.6; ud.kcover.visible = t < 0.32;
  const g = on('gran', 'base', 10.6, 0, -9.4, 1.45); g.armR.rotation.z = 1.25 + (t < 0.4 ? Math.sin(t * 40) * 0.08 : Math.abs(Math.sin(t * 18)) * 0.12); g.armR.rotation.x = -0.3; g.armL.rotation.x = -0.4; g.head.rotation.y = -0.5; g.expr = 'fierce'; crowbar.visible = true; crowbar.rotation.set(-1.3, 0, 0);
  const press = Math.floor((t - 0.5) / 0.16); ud.keys.forEach((k, i) => k.position.z = (t > 0.5 && t < 1.6 && (i * 5) % 12 === press % 12) ? 0.1 : 0.18);
  ud.kpDisp.material.color.set(t < 1.6 ? (Math.floor(T * 8) % 2 ? '#ffb703' : '#ff7b00') : '#38f06a');
  ud.sparks.children.forEach((s, i) => { const p = ((t * 2.5 + hash(i)) % 1); s.visible = t < 0.9; s.position.set((hash(i + 1) - 0.5) * 3 * p, (hash(i + 2) - 0.2) * 2 * p - p * p, 0.4 + p * 1.5); s.rotation.set(hash(i) * 3, hash(i + 4) * 3, 0); });
  camL('base', [14.6, 6.0, -2.6, 11.6, 4.8, -10.2, 50], [14.2, 5.9, -3.6, 11.6, 4.8, -10.2, 46], u);
  shake(T, t < 0.4 ? 0.06 : 0.015);
  spot.intensity = 0; ud.bulbLight.intensity = 40;
  setEnv('base', camFocus); hemi.intensity = 0.9;
  FX.kpText = t < 1.6 ? null : 'NEW CODE';
});
// 30
S(1.8, 'June hid the *sunscreen*.', null, (t, u, T) => {
  show('town'); lightsOn();
  const j = on('june', 'town', 6.3, 0.3, 14, -Math.PI / 2); j.armL.rotation.x = j.armR.rotation.x = lerp(-1.2, -1.9, easeOut(seg(t, 0.1, 0.4))); j.expr = 'smug'; sticks[0].visible = false; j.torso.rotation.x = 0.25;
  juneBottles.forEach((b, i) => { b.visible = true; const d = t - 0.2 - i * 0.09; if (d < 0) { b.position.set(OX.town + 5.4 + (hash(i) - 0.5) * 0.5, 2.2 + i * 0.15, 14 + (hash(i + 1) - 0.5) * 0.9); b.rotation.set(1.4, hash(i) * 3, 0); } else { b.position.set(OX.town + 5.4 - d * 1.2 + (hash(i) - 0.5) * 0.4, 2.2 + i * 0.15 - 9 * d * d, 14 + (hash(i + 1) - 0.5) * 1.4); b.rotation.set(1.4 + d * 8, hash(i) * 3 + d * 5, d * 3); b.visible = b.position.y > -0.6; } });
  camL('town', [1.2, 8.0, 19.5, 5.0, 1.4, 14, 46], [1.6, 7.6, 18.8, 5.0, 1.4, 14, 44], u);
  setEnv('day', camFocus); FX.snow = 'light';
});
// 31
S(2.1, 'And I passed *one more* law.', null, (t, u, T) => {
  show('office');
  const n = on('narr', 'office', 1.0, 4.5, 0.4, 0.2); n.expr = 'determined'; gavel.visible = true; flash.visible = false;
  n.armR.rotation.x = lerp(-1.6, -3.05, backOut(seg(t, 0.1, 0.5))); n.armL.rotation.z = -0.5; n.idle(T, 0.5);
  sets.office.userData.pile.children.forEach((g, i) => g.position.y = 0.2 + (1.2 - Math.hypot(g.position.x, g.position.z / 0.6)) * 0.5 * hash(i + 2));
  camL('office', [3.8, 3.4, 11.5, 1.0, 7.6, 0.4, 46], [3.4, 3.4, 10.2, 1.0, 7.8, 0.4, 44], easeOut(u));
  setEnv('inside', camFocus); FX.flash = t > 0.45 && t < 0.7 ? (0.7 - t) * 1.2 : 0;
});
// 32
S(2.6, 'This winter, the *grown-ups* run the town.', null, (t, u, T) => {
  show('bed'); bedroom('blizzard'); sets.bed.userData.blanket.position.set(0, 3.62, 1.3); sets.bed.userData.blanket.rotation.set(0, 0, 0); sets.bed.userData.dummies.visible = false; sets.bed.userData.wallMat.map = sets.bed.userData.wpTexes[0];
  const wake = (c, o) => { const k = t - o; c.expr = k < 0.45 ? 'sleep' : k < 0.95 ? 'neutral' : 'shocked'; c.forceBlink = (k > 0.55 && k < 0.63) || (k > 0.74 && k < 0.8); return easeOut(seg(k, 1.0, 1.25)); };
  const m = on('mom', 'bed', 0, 0, 0); const rm = wake(m, 0); lieInBed(m, 'bed', 0.9, 3.4, -4.6, rm); m.headMat.color.set(m.skin);
  const d = on('dad', 'bed', 0, 0, 0); const rd = wake(d, 0.12); lieInBed(d, 'bed', 5.1, 3.4, -4.6, rd); d.headMat.color.set(d.skin);
  const rise = rm;
  const clk = sets.bed.userData.clock; clk.rotation.z = t > 0.5 ? Math.sin(T * 60) * 0.12 : 0;
  camL('bed', [3, 10.2, 6.5, 3, 3.6, -6.5, 44], [3, 7.2, 7.0, 3, 4.6, -5.5, 42], easeInOut(seg(u, 0.3, 0.6)));
  if (t > 1.0 && t < 1.2) shake(T, 0.08);
  setEnv('morning', camFocus, 0.7);
});
// 33
S(1.8, 'Dad\'s the *crossing guard*.', null, (t, u, T) => {
  show('town'); lightsOn();
  const d = on('dadG', 'town', 2.5, -0.55, 20.5, 0.15); d.expr = 'sad'; d.armR.rotation.x = -0.35; d.armR.rotation.z = 0.25; d.body.position.x = Math.sin(T * 50) * 0.03; d.head.rotation.z = Math.sin(T * 47) * 0.04;
  camL('town', [3.6, 3.7, 29, 2.6, 3.6, 20.5, 40], [3.4, 3.8, 27.5, 2.6, 3.7, 20.5, 38], u);
  setEnv('blizzard', camFocus); FX.snow = 'blizzard';
});
// 34
S(2.0, 'Mom runs the *candy bank*.', null, (t, u, T) => {
  show('shop'); sets.shop.userData.price.visible = false; sets.shop.userData.bank.visible = true;
  const m = on('momB', 'shop', 0, 0, -0.6, 0); m.expr = 'angry'; m.armL.rotation.z = -0.9 + Math.sin(T * 6) * 0.1; m.armR.rotation.z = 0.9 - Math.sin(T * 6) * 0.1; m.armL.rotation.x = m.armR.rotation.x = -0.5; m.head.rotation.z = Math.sin(T * 5) * 0.08;
  const c = on('customer', 'shop', 3.4, 0, 6.0, Math.PI + 0.35); c.armR.rotation.x = -1.6; c.expr = 'smug'; c.idle(T);
  camL('shop', [-2.6, 7.0, 12.5, 0.4, 5.4, -0.6, 40], [-2.2, 6.9, 11.2, 0.4, 5.6, -0.6, 38], u);
  setEnv('inside', camFocus);
});
// 35
S(1.8, 'And *we\'re* downstairs.', null, (t, u, T) => {
  show('base'); baseCommon(T); spot.intensity = 0;
  const ud = sets.base.userData; const cl = easeInOut(seg(t, 0.55, 1.45)); ud.doorL.position.x = -1.5 - (1 - cl) * 3; ud.doorR.position.x = 1.5 + (1 - cl) * 3;
  ud.bulbLight.intensity = 9;
  const g = on('granS', 'base', 8, 0.2, -15.0, 0); g.expr = 'smug'; g.armR.rotation.x = -2.8 + Math.sin(T * 10) * 0.25; g.armR.rotation.z = 0.3;
  const n = on('narrSwim', 'base', 6.4, 0.2, -14.6, 0.2); n.expr = 'grin'; n.armL.rotation.x = -2.8 + Math.sin(T * 10 + 1) * 0.25; kidDrinks[0].visible = true;
  const j = on('juneSwim', 'base', 9.6, 0.2, -14.6, -0.2); j.expr = 'joy'; j.armR.rotation.x = -2.8 + Math.sin(T * 10 + 2) * 0.25; kidDrinks[1].visible = false;
  camL('base', [8, 4.2, -3.5, 8, 4.0, -13.5, 44], [7.4, 5.4, 4.5, 8, 5.4, -12, 50], easeInOut(seg(u, 0.5, 1)));
  setEnv('base', camFocus); hemi.intensity = 0.95; fill.position.set(OX.base + 8, 9, 3); fill.intensity = 16;
});
// 36
S(2.4, 'Pass the *ham*.', 'GRANDMA', (t, u, T) => {
  show('resort'); resortCommon(T, u); crowdOn(T, false);
  const bob = Math.sin(T * 1.6) * 0.12;
  granFloat.visible = true; granFloat.position.set(OX.resort - 2, 0.6 + bob, 6); granFloat.rotation.set(0, Math.PI, 0);
  const g = on('granS', 'resort', -2, -0.55 + bob, 6, 0); g.sit(); g.torso.rotation.x = -0.35; g.armR.rotation.x = -1.4; g.armR.rotation.z = 0.3; g.armL.rotation.x = -0.6; g.armL.rotation.z = -0.7; g.expr = 'smug'; g.talk = t > 0.2 && t < 1.0;
  kidFloats.forEach((f, i) => { f.visible = true; f.position.set(OX.resort + (i ? 5 : -8.5), 0.6 + Math.sin(T * 1.6 + i + 1) * 0.12, 3 + i * 1.5); });
  const n = on('narrSwim', 'resort', -8.5, -0.55 + Math.sin(T * 1.6 + 1) * 0.12, 3, 0.4); n.sit(); n.torso.rotation.x = -0.35; n.expr = 'joy'; n.armR.rotation.x = -1.2; kidDrinks[0].visible = true;
  const j = on('juneSwim', 'resort', 5, -0.5 + Math.sin(T * 1.6 + 2) * 0.12, 4.5, -0.4); j.sit(); j.torso.rotation.x = -0.35; j.expr = 'grin'; j.armR.rotation.x = -1.2; kidDrinks[1].visible = true;
  const hamT = easeOut(seg(t, 0.9, 1.5)); flyingHam.visible = t > 0.9; flyingHam.position.set(OX.resort + lerp(6, -0.6, hamT), 4.2 + Math.sin(hamT * Math.PI) * 1.8, lerp(9, 8.2, hamT)); flyingHam.rotation.z = (1 - hamT) * 4; flyingHam.scale.setScalar(0.7);
  if (t > 1.5) g.expr = 'joy';
  camL('resort', [-1.4, 4.8, 15.5, -2, 3.6, 6, 40], [-1.5, 4.6, 13.8, -2, 3.7, 6, 38], u);
  setEnv('resort', camFocus);
});
const END_CARD = 1.6;

// timings
let acc = 0; shots.forEach((s, i) => { s.i = i + 1; s.start = acc; acc += s.d; s.end = acc; });
export const TOTAL = acc + END_CARD;
window.TOTAL = TOTAL; window.SHOTS = shots.map(s => ({ i: s.i, start: s.start, end: s.end, line: s.line, who: s.who }));

// --------------- helpers used by shots ---------------
function lightsOn(on = true) { sets.town.userData.houses.forEach(h => { h.userData.winMat.emissiveIntensity = on ? 1.2 : 0.15; h.userData.winMat.color.set(on ? '#ffe8a3' : '#8fa3bf'); }); }
function bedroom(view) { const ud = sets.bed.userData; ud.winMat.map = ud.views[view]; ud.lampLight.intensity = view === 'night' ? 22 : 2; ud.dummies.visible = false; ud.blanket.rotation.set(0, 0, 0); ud.blanket.position.set(0, 2.9, 1.3); ud.door.rotation.y = 0; ud.wallMat.map = ud.wpTexes[0]; ud.clock.rotation.z = 0; ud.clock.position.y = 2.8; }
function baseCommon(T) { const ud = sets.base.userData; ud.bulbLight.intensity = 6 + Math.max(0, noise1(T * 6)) * 6; ud.doorL.position.x = -1.5; ud.doorR.position.x = 1.5; ud.kcover.rotation.y = 0; ud.kcover.visible = true; ud.sparks.children.forEach(s => s.visible = false); ud.btn.position.z = 0.3; ud.keys.forEach(k => k.position.z = 0.18); ud.kpDisp.material.color.set('#ff3b3b'); }
function resortCommon(T, u) {
  const ud = sets.resort.userData; ud.edl.position.x = -4.5; ud.edr.position.x = 4.5;
  const pos = ud.water.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); pos.setZ(i, Math.sin(x * 0.25 + T * 2.2) * 0.22 + Math.sin(y * 0.4 - T * 1.7) * 0.15); }
  pos.needsUpdate = true; ud.water.geometry.computeVertexNormals();
  ud.waterTex.offset.set(T * 0.02, T * 0.035);
}
function crowdOn(T, withParents = true) {
  crowd.forEach((p, i) => {
    const bob = Math.sin(T * 1.6 + i) * 0.13;
    p.fl.visible = true; p.fl.position.set(OX.resort + p.x, 0.6 + bob, p.z); p.fl.rotation.set(Math.sin(T + i) * 0.05, p.ry, Math.cos(T * 1.3 + i) * 0.05);
    const c = p.c; c.reset(); c.place(OX.resort + p.x, -0.55 + bob, p.z, p.ry); c.sit(); c.torso.rotation.x = -0.4; c.armL.rotation.x = -0.5; c.armR.rotation.x = i % 3 === 0 ? -2.9 + Math.sin(T * 3 + i) * 0.2 : -0.6; c.armL.rotation.z = -0.4;
    c.expr = ['happy', 'joy', 'smug', 'grin'][i % 4];
  });
  if (withParents) {
    const mb = Math.sin(T * 1.6 + 0.4) * 0.12; momFloat.visible = true; momFloat.position.set(OX.resort - 4, 0.6 + mb, 4.5); momFloat.rotation.set(0, Math.PI, 0);
    const m = on('momR', 'resort', -4, -0.55 + mb, 4.5, 0); m.sit(); m.torso.rotation.x = -0.3; m.armL.rotation.x = -0.4; m.armL.rotation.z = -0.5; m.expr = 'happy';
    const db = Math.sin(T * 1.6 + 1.1) * 0.12; dadFloat.visible = true; dadFloat.position.set(OX.resort + 4, 0.6 + db, 3.2);
    const d = on('dadR', 'resort', 4, -0.55 + db, 3.2, -0.25); d.sit(); d.torso.rotation.x = -0.3; d.armL.rotation.x = -0.4; d.armR.rotation.x = -1.0; d.expr = 'happy';
  }
}

// ---------------- captions ----------------
function buildChunks(s) {
  const toks = s.line.split(' ').map(w => ({ w: w.replace(/\*/g, ''), hl: w.includes('*') }));
  const chunks = []; let cur = [];
  const flush = () => { if (cur.length) chunks.push(cur); cur = []; };
  toks.forEach((tk, i) => {
    cur.push(tk);
    const len = cur.reduce((a, b) => a + b.w.length + 1, 0);
    const punct = /[.,!?:"…]$/.test(tk.w);
    const next = toks[i + 1];
    if (punct || cur.length >= 2 || (next && len + next.w.length > 12)) flush();
  });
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
  const ch = s.chunks.find(c => T >= c.a && T < c.b) || (T >= s.chunks[s.chunks.length - 1].a ? s.chunks[s.chunks.length - 1] : null);
  if (!ch) return;
  const age = T - ch.a; const sc = lerp(0.72, 1, backOut(clamp(age / 0.14)));
  const base = s.who ? SPK[s.who] : '#ffffff';
  const parts = ch.words.map(w => ({ txt: w.w.toUpperCase(), col: w.hl ? '#ffd23f' : base }));
  let fs = 112; ctx.font = `${fs}px Lilita`;
  const space = fs * 0.28;
  let width = parts.reduce((a, p) => a + ctx.measureText(p.txt).width, 0) + space * (parts.length - 1);
  if (width > 960) { fs *= 960 / width; ctx.font = `${fs}px Lilita`; width = 960; }
  const cy = 1370;
  ctx.save(); ctx.translate(W / 2, cy); ctx.scale(sc, sc); ctx.rotate((hash(Math.floor(ch.a * 100)) - 0.5) * 0.04);
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  let x = -width / 2;
  for (const p of parts) {
    const w = ctx.measureText(p.txt).width;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillText(p.txt, x + 5, 9);
    ctx.lineWidth = fs * 0.2; ctx.strokeStyle = '#141018'; ctx.strokeText(p.txt, x, 0);
    ctx.fillStyle = p.col; ctx.fillText(p.txt, x, 0);
    x += w + space;
  }
  ctx.restore();
  if (s.who) { // speaker tag
    const tag = s.who; ctx.font = '700 46px Fredoka'; const tw = ctx.measureText(tag).width + 56;
    const ta = clamp((T - s.start) / 0.15);
    ctx.save(); ctx.globalAlpha = ta; ctx.translate(W / 2, cy - 112 * 0.92); ctx.scale(lerp(0.8, 1, backOut(ta)), lerp(0.8, 1, backOut(ta)));
    ctx.fillStyle = '#141018'; rr(ctx, -tw / 2 - 5, -36, tw + 10, 72, 36); ctx.fill();
    ctx.fillStyle = SPK[tag]; rr(ctx, -tw / 2, -31, tw, 62, 31); ctx.fill();
    ctx.fillStyle = '#141018'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tag, 0, 3); ctx.restore(); ctx.textAlign = 'left';
  }
}

function drawEndCard(k, T) {
  ctx.fillStyle = '#0d1b2a'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 50, W / 2, H * 0.45, 900); g.addColorStop(0, '#1b3a5c'); g.addColorStop(1, '#0d1b2a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 120; i++) { const x = hash(i) * W + Math.sin(T + i) * 20, y = (hash(i + 9) * H + T * (60 + hash(i + 3) * 80)) % H; ctx.beginPath(); ctx.arc(x, y, 2 + hash(i + 5) * 4, 0, 7); ctx.fill(); }
  const s = lerp(0.8, 1, backOut(clamp(k / 0.35)));
  ctx.save(); ctx.translate(W / 2, H * 0.46); ctx.scale(s, s); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = '54px Fredoka'; ctx.fillStyle = '#9ad1ff'; ctx.fillText('IN MY TOWN  ·  #4', 0, -150);
  ctx.font = '170px Lilita'; ctx.lineWidth = 30; ctx.strokeStyle = '#141018'; ctx.strokeText('WINTER', 0, 0); ctx.fillStyle = '#ffffff'; ctx.fillText('WINTER', 0, 0);
  ctx.strokeText('SLEEP', 0, 165); ctx.fillStyle = '#ffd23f'; ctx.fillText('SLEEP', 0, 165);
  ctx.restore(); ctx.textAlign = 'left';
}

// ---------------- frame ----------------
const allSprites = [...zs, ring, dingTxt];
const hideables = () => [campfire, bike, stool, keeperBox, momFloat, dadFloat, granFloat, flyingHam, ...kidFloats, ...juneBottles, ...crowd.map(p => p.fl)];
function renderAt(T) {
  if (T >= shots[shots.length - 1].end) {
    drawEndCard(T - shots[shots.length - 1].end, T);
    const fade = clamp((TOTAL - T) / 0.35); ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, W, H);
    return;
  }
  const s = shots.find(s => T >= s.start && T < s.end);
  Object.values(sets).forEach(g => g.visible = false);
  Object.values(C).forEach(c => (c.root.visible = false));
  hideables().forEach(o => o.visible = false);
  allSprites.forEach(o => o.visible = false); birds.forEach(b => b.visible = false);
  spot.intensity = 0; spot.angle = 0.38; fill.intensity = 0; fill.color.set('#ffe2b8'); scene.fog = null;
  FX = { flash: 0, snow: 'none', vign: 0.38, desat: 0 };
  crowbar.visible = gavel.visible = flash.visible = true; sticks.forEach(x => x.visible = true); kidDrinks.forEach(d => d.visible = true);
  const t = T - s.start, u = t / s.d;
  sets.town.userData.truck.visible = s.i === 10 || s.i === 11; sets.town.userData.trail.visible = s.i === 17;
  s.run(t, u, T);
  spot.visible = spot.intensity > 0;
  updateSnow(T, FX.snow, camera.position.clone().add(camFocus).multiplyScalar(0.5));
  sky.position.copy(camera.position); stars.position.copy(camera.position);
  const night = s.i === 1 || s.i === 17 ? 1 : s.i === 28 ? 0.6 : 0;
  starMat.opacity = 0.85 * night; stars.visible = night > 0;
  moon.visible = s.i === 1 || s.i === 17; moon.position.copy(camera.position).add(new THREE.Vector3(-45, 92, -420));
  if (sets.town.visible) sets.town.userData.chimney.userData.update(T);
  Object.values(C).forEach(c => c.root.visible && c.update(T));
  renderer.render(scene, camera);
  ctx.drawImage(renderer.domElement, 0, 0);
  if (FX.desat > 0) { ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128,128,128,${FX.desat})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${FX.vign})`); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (FX.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${FX.flash})`; ctx.fillRect(0, 0, W, H); }
  if (FX.kpText) { /* keypad text overlay handled in 3D color */ }
  drawCaption(T);
  if (T < 0.35) { ctx.fillStyle = `rgba(0,0,0,${1 - T / 0.35})`; ctx.fillRect(0, 0, W, H); }
}

window.renderFrame = (f, q = 0.93) => { renderAt(f / FPS); return out.toDataURL('image/jpeg', q); };
window.renderTime = (T) => { renderAt(T); return out.toDataURL('image/jpeg', 0.9); };
window.FRAMES = Math.round(TOTAL * FPS);
window.ready = true;
