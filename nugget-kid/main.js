import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SHOTS, TOTAL } from './timeline.js';
await document.fonts.load('80px "Lilita One"');

// ---------- basics ----------
const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const Q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.get('aa') !== '0', preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = Q.get('soft') === '0' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 400);
class PhongStd extends THREE.MeshPhongMaterial {
  constructor(o = {}) { const { roughness, metalness, ...rest } = o; super({ shininess: metalness ? 60 : 18, specular: metalness ? 0x666666 : 0x1a1a1a, ...rest }); }
}
const StdMat = Q.get('mat') === 'phong' ? PhongStd : THREE.MeshStandardMaterial;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const eout = t => (t = clamp(t), 1 - Math.pow(1 - t, 3));
const ein = t => (t = clamp(t), t * t * t);
const back = t => { t = clamp(t); const c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const seg = (t, a, b) => clamp((t - a) / (b - a));
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const matCache = {};
function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!matCache[k]) matCache[k] = new StdMat({ color, roughness: o.r ?? 0.62, metalness: o.m ?? 0, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.op, opacity: o.op ?? 1 });
  return matCache[k];
}
const geoCache = {};
function rbox(w, h, d, r = 0.08) {
  const k = [w, h, d, r].join(',');
  if (!geoCache[k]) geoCache[k] = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
  return geoCache[k];
}
function box(w, h, d, color, o = {}) {
  const m = new THREE.Mesh(o.round === false ? new THREE.BoxGeometry(w, h, d) : rbox(w, h, d, o.rad ?? 0.08), color instanceof THREE.Material ? color : mat(color, o));
  m.castShadow = o.cast ?? true; m.receiveShadow = true; return m;
}
function cyl(rt, rb, h, color, seg = 24, o = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color instanceof THREE.Material ? color : mat(color, o));
  m.castShadow = true; m.receiveShadow = true; return m;
}
function at(obj, x, y, z, parent) { obj.position.set(x, y, z); if (parent) parent.add(obj); return obj; }

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const FONT = '"Lilita One", sans-serif';
function signTex(text, o = {}) {
  const w = o.w ?? 1024, h = o.h ?? 256;
  return canvasTex(w, h, (g) => {
    g.fillStyle = o.bg ?? '#E4572E'; g.fillRect(0, 0, w, h);
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = 24; g.strokeRect(12, 12, w - 24, h - 24); }
    g.font = `${o.size ?? 170}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = o.stroke ?? 18; g.strokeStyle = o.sc ?? '#3a1d00';
    const lines = text.split('\n'); const lh = (o.size ?? 170) * 1.0;
    lines.forEach((l, i) => { const y = h / 2 + (i - (lines.length - 1) / 2) * lh + 8; g.strokeText(l, w / 2, y); g.fillStyle = o.fg ?? '#FFD23F'; g.fillText(l, w / 2, y); });
  });
}
function plane(w, h, tex, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new StdMat({ map: tex, transparent: !!o.transparent, roughness: .7, emissive: o.glow ? 0xffffff : 0, emissiveMap: o.glow ? tex : null, emissiveIntensity: o.glow ?? 0, side: o.double ? THREE.DoubleSide : THREE.FrontSide }));
  m.receiveShadow = !o.transparent; return m;
}

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x8a7a5a, 1.3);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
sun.castShadow = Q.get('noshadow') !== '1'; sun.shadow.mapSize.set(+(Q.get('sh') || 2048), +(Q.get('sh') || 2048));
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const fill = new THREE.PointLight(0xffd08a, 0, 40, 1.5); scene.add(fill);
const spot = new THREE.SpotLight(0xff4fd8, 0, 40, 0.5, 0.5, 1); scene.add(spot, spot.target);

const skyCv = document.createElement('canvas'); skyCv.width = 4; skyCv.height = 256;
const skyTex = new THREE.CanvasTexture(skyCv); skyTex.colorSpace = THREE.SRGBColorSpace;
scene.background = skyTex;
let skyKey = '';
function sky(top, bot) {
  const k = top + bot; if (k === skyKey) return; skyKey = k;
  const g = skyCv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyTex.needsUpdate = true;
}
scene.fog = new THREE.Fog(0xbfe3ff, 60, 220);
const MOODS = {
  day:       { top: '#3FA9F5', bot: '#BFE8FF', hemi: 1.35, sun: 2.7, sunC: 0xfff1d6, fog: 0xbfe3ff, exp: 1.05 },
  festival:  { top: '#4C6FE0', bot: '#FFC48A', hemi: 1.25, sun: 2.6, sunC: 0xffd7a0, fog: 0xffd3a8, exp: 1.08 },
  aftermath: { top: '#6b6f78', bot: '#a7a29a', hemi: 0.95, sun: 1.1, sunC: 0xd8d2c8, fog: 0x9d988f, exp: 0.95 },
  tense:     { top: '#5a1f2b', bot: '#e0603c', hemi: 0.95, sun: 2.2, sunC: 0xff8a5c, fog: 0xb5533a, exp: 1.0 },
  indoor:    { top: '#FFE2B8', bot: '#FFE2B8', hemi: 1.5, sun: 1.6, sunC: 0xfff3e0, fog: 0xffe2b8, exp: 1.05 },
  night:     { top: '#1b1440', bot: '#5b2a86', hemi: 0.55, sun: 0.4, sunC: 0x9fa8ff, fog: 0x3a2466, exp: 1.0 },
};
function mood(name) {
  const m = MOODS[name]; sky(m.top, m.bot); hemi.intensity = m.hemi; sun.intensity = m.sun; sun.color.setHex(m.sunC);
  scene.fog.color.setHex(m.fog); renderer.toneMappingExposure = m.exp;
}

// ---------- faces ----------
const EXPR = {
  neutral:    { eyes: 'dot', brows: 'flat', mouth: 'smile' },
  happy:      { eyes: 'dot', brows: 'up', mouth: 'grin', blush: 1 },
  joy:        { eyes: 'arc', brows: 'up', mouth: 'grin', blush: 1 },
  hopeful:    { eyes: 'big', brows: 'up', mouth: 'smallsmile', blush: 1 },
  sad:        { eyes: 'dot', brows: 'sad', mouth: 'frown' },
  cry:        { eyes: 'arcdown', brows: 'sad', mouth: 'wobble', tears: 1 },
  deadpan:    { eyes: 'lid', brows: 'flat', mouth: 'flat' },
  shocked:    { eyes: 'wide', brows: 'high', mouth: 'O' },
  scream:     { eyes: 'wide', brows: 'high', mouth: 'BIGO' },
  angry:      { eyes: 'dot', brows: 'angry', mouth: 'teeth' },
  furious:    { eyes: 'wide', brows: 'angry', mouth: 'yell' },
  determined: { eyes: 'dot', brows: 'angry', mouth: 'smirk' },
  smug:       { eyes: 'lid', brows: 'smug', mouth: 'smirk' },
  sneaky:     { eyes: 'side', brows: 'angry', mouth: 'flat' },
  whisper:    { eyes: 'side', brows: 'sad', mouth: 'o' },
  laugh:      { eyes: 'arc', brows: 'up', mouth: 'yell', blush: 1 },
  chew:       { eyes: 'lid', brows: 'flat', mouth: 'chew' },
  blank:      { eyes: 'dot', brows: 'none', mouth: 'flat' },
  sing:       { eyes: 'arc', brows: 'up', mouth: 'O', blush: 1 },
  awe:        { eyes: 'sparkle', brows: 'up', mouth: 'o', blush: 1 },
  pleading:   { eyes: 'sparkle', brows: 'sad', mouth: 'smallsmile', blush: 1 },
  yell:       { eyes: 'dot', brows: 'up', mouth: 'yell' },
  stern:      { eyes: 'dot', brows: 'angry', mouth: 'flat' },
};
const faceCache = {};
function faceTex(expr, f) {
  const key = expr + '|' + JSON.stringify(f);
  if (faceCache[key]) return faceCache[key];
  const e = EXPR[expr] || EXPR.neutral;
  const t = canvasTex(256, 256, (g) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    const ink = '#1d1410', L = 84, R = 172, Y = 112;
    if (f.soot) { g.fillStyle = 'rgba(40,35,30,.55)'; [[60, 70, 30], [190, 160, 26], [120, 200, 22], [200, 60, 18]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); }
    if (e.blush || f.freckles) {
      if (e.blush) { g.fillStyle = 'rgba(255,90,110,.35)'; g.beginPath(); g.ellipse(52, 158, 22, 12, 0, 0, 7); g.ellipse(204, 158, 22, 12, 0, 0, 7); g.fill(); }
      if (f.freckles) { g.fillStyle = 'rgba(150,80,40,.7)'; [[44, 150], [58, 158], [50, 166], [198, 150], [212, 158], [204, 166]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }); }
    }
    // eyes
    const eye = (x, flip) => {
      g.fillStyle = ink; g.strokeStyle = ink;
      switch (e.eyes) {
        case 'arc': g.lineWidth = 11; g.beginPath(); g.arc(x, Y + 12, 20, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); break;
        case 'arcdown': g.lineWidth = 10; g.beginPath(); g.arc(x, Y - 6, 18, Math.PI * .15, Math.PI * .85); g.stroke(); break;
        case 'wide': g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, Y, 29, 33, 0, 0, 7); g.fill(); g.lineWidth = 6; g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(x, Y + 2, 11, 0, 7); g.fill(); break;
        case 'big': g.beginPath(); g.ellipse(x, Y, 21, 28, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 7, Y - 10, 8, 0, 7); g.arc(x + 6, Y + 8, 4, 0, 7); g.fill(); break;
        case 'sparkle': g.beginPath(); g.ellipse(x, Y, 24, 31, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 8, Y - 11, 10, 0, 7); g.arc(x + 7, Y + 9, 6, 0, 7); g.arc(x + 9, Y - 4, 3, 0, 7); g.fill(); break;
        case 'lid': g.beginPath(); g.ellipse(x, Y + 4, 17, 20, 0, 0, Math.PI); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(x - 24, Y + 3); g.lineTo(x + 24, Y + 3); g.stroke(); break;
        case 'side': g.beginPath(); g.ellipse(x, Y, 15, 22, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 9, Y - 6, 6, 0, 7); g.fill(); break;
        default: g.beginPath(); g.ellipse(x, Y, 16, 23, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 5, Y - 8, 6, 0, 7); g.fill();
      }
      if (f.lashes && e.eyes !== 'arc' && e.eyes !== 'lid') { g.strokeStyle = ink; g.lineWidth = 6; const s = flip ? 1 : -1; g.beginPath(); g.moveTo(x + s * 15, Y - 18); g.lineTo(x + s * 27, Y - 28); g.stroke(); }
    };
    eye(L, false); eye(R, true);
    // brows
    g.strokeStyle = f.browColor || ink; g.lineWidth = 11;
    const brow = (x, s) => {
      const b = { flat: [-6, -6], up: [-12, -16], high: [-24, -28], sad: [-4, -20], angry: [-20, 2], smug: s > 0 ? [-24, -14] : [-6, -6] }[e.brows];
      if (!b) return; const yb = Y - 40; g.beginPath(); g.moveTo(x - 20 * s, yb + b[0] * (s > 0 ? 1 : 1) * 0 + (s > 0 ? b[0] : b[0])); g.lineTo(x + 20 * s, yb + b[1]); g.stroke();
    };
    // outer->inner points: for left eye s=-1 goes outer(left) to inner(right)
    const browPair = () => {
      const b = { flat: [-6, -6], up: [-14, -12], high: [-26, -26], sad: [-4, -22], angry: [-22, 4], smug: [-6, -6] }[e.brows];
      if (!b) return; const yb = Y - 40;
      g.beginPath(); g.moveTo(L - 22, yb + b[0]); g.lineTo(L + 20, yb + b[1]); g.stroke();
      const rb = e.brows === 'smug' ? [-24, -18] : b;
      g.beginPath(); g.moveTo(R + 22, yb + rb[0]); g.lineTo(R - 20, yb + rb[1]); g.stroke();
    };
    browPair();
    if (f.glasses) { g.strokeStyle = '#2b2b2b'; g.lineWidth = 7; g.beginPath(); g.arc(L, Y, 34, 0, 7); g.stroke(); g.beginPath(); g.arc(R, Y, 34, 0, 7); g.stroke(); g.beginPath(); g.moveTo(L + 34, Y); g.lineTo(R - 34, Y); g.stroke(); }
    // mouth
    const MY = 186; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 10;
    switch (e.mouth) {
      case 'smile': g.beginPath(); g.arc(128, MY - 26, 30, Math.PI * .2, Math.PI * .8); g.stroke(); break;
      case 'smallsmile': g.beginPath(); g.arc(128, MY - 18, 18, Math.PI * .2, Math.PI * .8); g.stroke(); break;
      case 'grin': g.beginPath(); g.moveTo(86, MY - 14); g.quadraticCurveTo(128, MY + 44, 170, MY - 14); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(96, MY - 13, 64, 10); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(128, MY + 12, 20, 8, 0, 0, 7); g.fill(); break;
      case 'frown': g.beginPath(); g.arc(128, MY + 20, 26, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); break;
      case 'flat': g.beginPath(); g.moveTo(104, MY); g.lineTo(152, MY); g.stroke(); break;
      case 'wobble': g.beginPath(); g.moveTo(100, MY + 4); for (let i = 0; i <= 8; i++) g.lineTo(100 + i * 7, MY + (i % 2 ? -5 : 5)); g.stroke(); break;
      case 'O': g.beginPath(); g.ellipse(128, MY, 17, 22, 0, 0, 7); g.fill(); break;
      case 'o': g.beginPath(); g.ellipse(128, MY, 8, 10, 0, 0, 7); g.fill(); break;
      case 'BIGO': g.beginPath(); g.ellipse(128, MY + 2, 30, 38, 0, 0, 7); g.fill(); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(128, MY + 22, 18, 10, 0, 0, 7); g.fill(); break;
      case 'teeth': g.fillStyle = '#fff'; g.fillRect(96, MY - 14, 64, 26); g.lineWidth = 7; g.strokeRect(96, MY - 14, 64, 26); g.beginPath(); g.moveTo(96, MY - 1); g.lineTo(160, MY - 1); for (let x = 112; x < 160; x += 16) { g.moveTo(x, MY - 14); g.lineTo(x, MY + 12); } g.stroke(); break;
      case 'yell': g.beginPath(); g.moveTo(88, MY - 22); g.lineTo(168, MY - 22); g.quadraticCurveTo(168, MY + 40, 128, MY + 40); g.quadraticCurveTo(88, MY + 40, 88, MY - 22); g.fill(); g.fillStyle = '#fff'; g.fillRect(96, MY - 21, 64, 10); g.fillStyle = '#e8606a'; g.beginPath(); g.ellipse(128, MY + 24, 22, 9, 0, 0, 7); g.fill(); break;
      case 'smirk': g.beginPath(); g.moveTo(100, MY + 2); g.quadraticCurveTo(140, MY + 10, 160, MY - 12); g.stroke(); break;
      case 'chew': g.beginPath(); g.moveTo(104, MY); g.quadraticCurveTo(128, MY - 10, 152, MY); g.stroke(); g.fillStyle = 'rgba(255,120,120,.4)'; g.beginPath(); g.arc(176, MY - 10, 18, 0, 7); g.fill(); break;
    }
    if (e.tears) { g.fillStyle = '#5ec8ff'; g.beginPath(); g.ellipse(L - 2, Y + 30, 9, 16, 0, 0, 7); g.ellipse(R + 2, Y + 30, 9, 16, 0, 0, 7); g.fill(); }
    if (f.mustache) { g.fillStyle = f.mustColor || '#4a2a14'; g.beginPath(); g.moveTo(128, MY - 30); g.bezierCurveTo(100, MY - 46, 70, MY - 30, 68, MY - 12); g.bezierCurveTo(90, MY - 22, 110, MY - 18, 128, MY - 20); g.bezierCurveTo(146, MY - 18, 166, MY - 22, 188, MY - 12); g.bezierCurveTo(186, MY - 30, 156, MY - 46, 128, MY - 30); g.fill(); }
    if (f.bandage) { g.save(); g.translate(128, 54); g.rotate(-.35); g.fillStyle = '#f3e2c4'; g.fillRect(-110, -18, 220, 36); g.strokeStyle = '#c9b089'; g.lineWidth = 3; g.strokeRect(-110, -18, 220, 36); g.fillStyle = '#d33'; g.fillRect(-8, -12, 16, 24); g.fillRect(-12, -8, 24, 16); g.restore(); }
  });
  faceCache[key] = t; return t;
}

// ---------- characters ----------
const PROPS = {};
function nuggetMesh(seed = 1) {
  const r = rng(seed);
  const g = new THREE.Group();
  const m = box(0.55 + r() * .15, 0.34 + r() * .08, 0.45 + r() * .1, mat(0xE29B38, { r: .95 }), { rad: .14 });
  m.rotation.set(r() * .4, r() * 3, r() * .4); g.add(m);
  for (let i = 0; i < 4; i++) { const b = box(.12, .1, .12, mat(0xC97A22, { r: 1 }), { rad: .04, cast: false }); b.position.set((r() - .5) * .45, .14 + r() * .04, (r() - .5) * .35); g.add(b); }
  return g;
}
function sandwichMesh() {
  const g = new THREE.Group();
  at(cyl(.62, .58, .2, 0xE7B46A), 0, 0, 0, g);
  at(cyl(.7, .7, .06, 0x5FC24A), 0, .13, 0, g);
  const p = at(box(1.4, .28, 1.15, mat(0xC77B30, { r: 1 }), { rad: .13 }), 0, .27, 0, g);
  const top = new THREE.Mesh(new THREE.SphereGeometry(.66, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xE9A64F)); top.scale.y = .55; top.castShadow = true; at(top, 0, .42, 0, g);
  for (let i = 0; i < 7; i++) { const s = box(.07, .03, .04, 0xfff3d6, { cast: false, rad: .01 }); const a = i * 2.3; s.position.set(Math.cos(a) * .35, .72 - (i % 3) * .03, Math.sin(a) * .3); s.rotation.y = a; g.add(s); }
  return g;
}
function bucketMesh() { const g = new THREE.Group(); at(cyl(.5, .38, .8, 0x8f9aa6, 20, { m: .4, r: .4 }), 0, -.4, 0, g); const h = new THREE.Mesh(new THREE.TorusGeometry(.48, .04, 6, 20, Math.PI), mat(0x555555)); h.position.y = 0; g.add(h); return g; }
function panMesh() { const g = new THREE.Group(); at(cyl(.75, .62, .16, 0x2b2b30, 28, { m: .6, r: .35 }), 0, 0, -1.2, g); at(box(.18, .1, 1.1, 0x3a2414), 0, 0, -.05, g); return g; }
function purseMesh() { const g = new THREE.Group(); at(box(.9, .7, .35, 0x9c2f6b, { rad: .15 }), 0, -.75, 0, g); const h = new THREE.Mesh(new THREE.TorusGeometry(.3, .05, 6, 16, Math.PI), mat(0x5a1a3c)); h.position.y = -.42; g.add(h); at(box(.16, .12, .05, 0xFFD23F, { m: .7 }), 0, -.55, .2, g); return g; }
function micMesh() { const g = new THREE.Group(); at(cyl(.07, .06, .7, 0x222222), 0, 0, 0, g); const hd = new THREE.Mesh(new THREE.SphereGeometry(.17, 16, 12), mat(0x9a9a9a, { m: .7, r: .3 })); hd.position.y = .42; g.add(hd); g.rotation.x = -.4; return g; }
function chairMesh() {
  const g = new THREE.Group(); const al = mat(0xb9c2cc, { m: .7, r: .3 });
  const fr = [[0, 0, 0, .1, 2.2, .1, -.9], [1.6, 0, 0, .1, 2.2, .1, -.9]];
  for (const [x] of fr) { at(box(.1, 2.4, .1, al), x - .8, 0, 0, g).rotation.x = .35; at(box(.1, 2.4, .1, al), x - .8, 0, 0, g).rotation.x = -.35; }
  for (let i = 0; i < 4; i++) at(box(1.6, .12, .05, 0x3cb371 + (i % 2) * 0x40, { rad: .02 }), 0, .2 + i * .25, -.3, g);
  return g;
}
function fingerMesh() { return box(.25, .6, .25, 0, { cast: false }); }

class Char {
  constructor(o) {
    this.o = o; this.expr = 'neutral'; this.flags = { lashes: o.lashes, glasses: o.glasses, mustache: o.mustache, freckles: o.freckles, mustColor: o.mustColor, browColor: o.browColor };
    const root = this.root = new THREE.Group(); scene.add(root);
    const t = this.tilt = new THREE.Group(); root.add(t);
    const skin = mat(o.skin), shirt = mat(o.shirt), pants = mat(o.pants);
    // torso with front decal
    const torso = this.torso = box(2, 2, 1, shirt, { rad: .1 }); at(torso, 0, 3, 0, t);
    if (o.decal) { const d = plane(1.7, 1.7, o.decal, { transparent: true }); d.position.set(0, 3, .505); t.add(d); this.decal = d; }
    const limb = (x, y, color, len = 2) => { const g = new THREE.Group(); g.position.set(x, y, 0); t.add(g); const m = box(1, len, 1, color, { rad: .1 }); m.position.y = -len / 2 + .05; g.add(m); return g; };
    this.la = limb(1.5, 3.95, o.sleeves === false ? skin : shirt); this.ra = limb(-1.5, 3.95, o.sleeves === false ? skin : shirt);
    if (o.sleeves !== false) { for (const a of [this.la, this.ra]) { const hnd = box(1.02, .55, 1.02, skin, { rad: .1 }); hnd.position.y = -1.7; a.add(hnd); } }
    this.ll = limb(.5, 2.02, pants); this.rl = limb(-.5, 2.02, pants);
    for (const l of [this.ll, this.rl]) { const sh = box(1.04, .35, 1.08, mat(o.shoes ?? 0x2b2b2b), { rad: .08 }); sh.position.y = -1.8; l.add(sh); }
    // head
    const hg = this.head = new THREE.Group(); hg.position.set(0, 4.02, 0); t.add(hg);
    const hm = box(1.25, 1.25, 1.25, skin, { rad: .22 }); hm.position.y = .62; hg.add(hm);
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new StdMat({ transparent: true, roughness: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.face.position.set(0, .6, .632); hg.add(this.face);
    this.hair(o.hair, mat(o.hairColor ?? 0x4a2a14));
    this.hand = new THREE.Group(); this.hand.position.set(0, -1.85, 0); this.ra.add(this.hand);
    this.handL = new THREE.Group(); this.handL.position.set(0, -1.85, 0); this.la.add(this.handL);
    this.acc = {};
    this.setExpr('neutral');
    root.scale.setScalar(o.scale ?? 1);
    this.root.traverse(m => { if (m.isMesh && o.noShadow) m.castShadow = false; });
  }
  hair(type, hm) {
    const h = this.head, add = (w, hh, d, x, y, z, rx = 0, rz = 0) => { const b = box(w, hh, d, hm, { rad: .12 }); b.position.set(x, y, z); b.rotation.set(rx, 0, rz); h.add(b); return b; };
    switch (type) {
      case 'messy': add(1.36, .3, 1.36, 0, 1.33, -.02); add(.42, .38, .42, .32, 1.5, .15, .3, -.4); add(.42, .38, .42, -.3, 1.52, .05, -.2, .5); add(.38, .36, .38, 0, 1.52, -.38, .5, 0); add(1.38, .85, .3, 0, .98, -.56); add(.42, .26, .16, -.32, 1.2, .62, 0, .3); add(.38, .24, .16, .28, 1.22, .62, 0, -.35); break;
      case 'short': add(1.38, .3, 1.38, 0, 1.3, 0); add(1.38, .8, .3, 0, 1.0, -.55); add(1.36, .22, .18, 0, 1.2, .62); break;
      case 'long': add(1.42, .34, 1.42, 0, 1.33, 0); add(1.48, 1.9, .34, 0, .55, -.58); add(.24, 1.5, 1.2, .72, .7, -.06); add(.24, 1.5, 1.2, -.72, .7, -.06); add(.9, .3, .2, .2, 1.18, .63, 0, -.2); break;
      case 'bun': add(1.36, .3, 1.36, 0, 1.3, 0); add(1.36, .7, .26, 0, 1.0, -.58); { const s = new THREE.Mesh(new THREE.SphereGeometry(.42, 16, 12), hm); s.position.set(0, 1.62, -.25); s.castShadow = true; h.add(s); } break;
      case 'pigtails': add(1.38, .32, 1.38, 0, 1.33, 0); add(1.38, .7, .26, 0, 1.0, -.57); add(.45, .8, .45, .95, 1.0, -.1, 0, .5); add(.45, .8, .45, -.95, 1.0, -.1, 0, -.5); add(1.1, .26, .18, 0, 1.18, .63); break;
      case 'cap': { const c = mat(this.o.capColor ?? 0xd93a3a); add(1.4, .5, 1.4, 0, 1.35, 0).material = c; const br = add(1.2, .1, .8, 0, 1.16, .9); br.material = c; add(1.36, .5, .3, 0, 1.0, -.56); } break;
      case 'tophat': { const c = mat(0x1d1d24); add(1.36, .28, 1.36, 0, 1.28, 0); const b = cyl(1.05, 1.05, .1, c); b.position.y = 1.36; h.add(b); const tp = cyl(.68, .68, 1.2, c); tp.position.y = 1.98; h.add(tp); const bd = cyl(.7, .7, .22, 0xc0392b); bd.position.y = 1.55; h.add(bd); } break;
      case 'bald': add(1.38, .2, 1.1, 0, 1.0, -.2).visible = false; break;
    }
  }
  setExpr(e, extra) {
    const f = Object.assign({}, this.flags, extra || {});
    const first = !this.face.material.map; this.face.material.map = faceTex(e, f); if (first) this.face.material.needsUpdate = true; this.expr = e;
  }
  reset() {
    this.root.visible = false; this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0);
    this.tilt.rotation.set(0, 0, 0); this.tilt.position.set(0, 0, 0);
    for (const p of [this.la, this.ra, this.ll, this.rl, this.head]) p.rotation.set(0, 0, 0);
    this.head.scale.setScalar(1); this.torso.scale.setScalar(1);
    for (const k in this.acc) this.acc[k].visible = false;
  }
  show(x, z, ry = 0, y = 0) { this.root.visible = true; this.root.position.set(x, y, z); this.root.rotation.y = ry; return this; }
  ex(e, extra) { const k = e + JSON.stringify(extra || {}); if (this._ek !== k) { this._ek = k; this._extra = extra; this.setExpr(e, extra); } return this; }
  prop(name, side = 'R', make) {
    const key = name + side;
    if (!this.acc[key]) { const m = make(); (side === 'R' ? this.hand : side === 'L' ? this.handL : side === 'H' ? this.head : this.tilt).add(m); this.acc[key] = m; }
    this.acc[key].visible = true; return this.acc[key];
  }
}
// reset expression cache key properly
const _reset = Char.prototype.reset; Char.prototype.reset = function () { _reset.call(this); if (this._ek !== 'neutral{}') { this._ek = 'neutral{}'; this.setExpr('neutral'); } };

// Dog
class Dog {
  constructor() {
    const r = this.root = new THREE.Group(); scene.add(r);
    const fur = mat(0xD9A066), dark = mat(0x8a5a2b);
    at(box(1.4, 1.1, 2.4, fur, { rad: .25 }), 0, 1.5, 0, r);
    this.legs = [];
    for (const [x, z] of [[.45, .8], [-.45, .8], [.45, -.8], [-.45, -.8]]) { const g = new THREE.Group(); g.position.set(x, 1.1, z); r.add(g); at(box(.4, 1.1, .4, fur, { rad: .1 }), 0, -.5, 0, g); this.legs.push(g); }
    const h = this.head = new THREE.Group(); h.position.set(0, 2.2, 1.2); r.add(h);
    at(box(1.2, 1.1, 1.1, fur, { rad: .25 }), 0, .2, 0, h);
    at(box(.7, .5, .5, mat(0xEFC48C), { rad: .15 }), 0, -.05, .7, h);
    at(box(.25, .2, .15, mat(0x1d1410), { rad: .07 }), 0, .14, .95, h);
    for (const s of [1, -1]) { const e = at(box(.35, .7, .2, dark, { rad: .1 }), s * .6, .45, -.1, h); e.rotation.z = s * .5; const eye = at(box(.16, .2, .05, mat(0x1d1410), { rad: .05 }), s * .27, .42, .56, h); }
    this.tail = new THREE.Group(); this.tail.position.set(0, 1.9, -1.2); r.add(this.tail); at(box(.25, .25, .9, fur, { rad: .1 }), 0, .2, -.35, this.tail).rotation.x = -.6;
    this.sw = sandwichMesh(); this.sw.scale.setScalar(.75); this.sw.position.set(0, -.15, 1.25); h.add(this.sw);
  }
  reset() { this.root.visible = false; this.sw.visible = false; this.root.rotation.set(0, 0, 0); this.head.rotation.set(0, 0, 0); }
  show(x, z, ry = 0) { this.root.visible = true; this.root.position.set(x, 0, z); this.root.rotation.y = ry; return this; }
}

// decals
const nugDecal = canvasTex(256, 256, g => { g.fillStyle = '#E29B38'; g.strokeStyle = '#7a4310'; g.lineWidth = 10; g.beginPath(); g.moveTo(70, 120); g.bezierCurveTo(60, 60, 150, 50, 185, 85); g.bezierCurveTo(215, 120, 200, 185, 140, 190); g.bezierCurveTo(80, 195, 75, 160, 70, 120); g.fill(); g.stroke(); g.fillStyle = '#c47a22'; [[110, 100], [150, 120], [120, 150], [165, 160]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }); });
const sashDecal = canvasTex(256, 256, g => { g.save(); g.translate(128, 128); g.rotate(.75); g.fillStyle = '#c0392b'; g.fillRect(-200, -34, 400, 68); g.fillStyle = '#FFD23F'; g.font = `40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MAYOR', 0, 4); g.restore(); g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(70, 70, 16, 0, 7); g.fill(); });
const starDecal = canvasTex(256, 256, g => { g.fillStyle = '#fff6a8'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 40 : 90, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill(); });
const apronDecal = canvasTex(256, 256, g => { g.fillStyle = '#fff'; g.fillRect(50, 10, 156, 246); g.fillStyle = '#E4572E'; g.font = `44px ${FONT}`; g.textAlign = 'center'; g.fillText('NUGGET', 128, 120); g.fillText('KID', 128, 168); });
const polo = canvasTex(256, 256, g => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(90, 0); g.lineTo(128, 60); g.lineTo(166, 0); g.fill(); g.fillStyle = '#1d6b3e'; [100, 135].forEach(y => { g.beginPath(); g.arc(128, y, 7, 0, 7); g.fill(); }); });
const cardi = canvasTex(256, 256, g => { g.fillStyle = '#fff2f6'; g.fillRect(108, 0, 40, 256); g.fillStyle = '#b94a7a'; [50, 110, 170, 230].forEach(y => { g.beginPath(); g.arc(128, y, 9, 0, 7); g.fill(); }); });

// ---------- cast ----------
const cast = {};
cast.kid = new Char({ skin: 0xF2C39A, shirt: 0xFF8A1E, pants: 0x2f5aa8, hair: 'messy', hairColor: 0x8a5426, decal: nugDecal, shoes: 0xffffff, freckles: true });
cast.mom = new Char({ skin: 0xE9B48A, shirt: 0x8e4fd1, pants: 0x2b2f4a, hair: 'long', hairColor: 0x3a2112, lashes: true, shoes: 0x7a2050 });
cast.dad = new Char({ skin: 0xF0C7A0, shirt: 0x2f9e5b, pants: 0xb89b6a, hair: 'short', hairColor: 0x3a2112, mustache: true, glasses: true, decal: polo, shoes: 0x4a3020 });
cast.gma = new Char({ skin: 0xF4D2B5, shirt: 0xe8789f, pants: 0x6b4f8a, hair: 'bun', hairColor: 0xd8d8de, glasses: true, lashes: true, decal: cardi, scale: .92, browColor: '#9a9aa2' });
cast.sis = new Char({ skin: 0xF2C39A, shirt: 0xff6fb5, pants: 0x7ec8ff, hair: 'pigtails', hairColor: 0xF2C14E, decal: starDecal, scale: .72, lashes: true, shoes: 0xff3d8b });
cast.mayor = new Char({ skin: 0xF2C9A8, shirt: 0x24242c, pants: 0x24242c, hair: 'tophat', hairColor: 0x9a9a9a, mustache: true, mustColor: '#d9d9d9', decal: sashDecal, shoes: 0x111111, browColor: '#bbbbbb' });
cast.bully = new Char({ skin: 0xC98B5E, shirt: 0x3b6fe0, pants: 0x30303a, hair: 'cap', capColor: 0xd93a3a, freckles: false, scale: .95 });
cast.dog = new Dog();
const crowd = [];
{
  const r = rng(7);
  const skins = [0xF2C39A, 0xE9B48A, 0xC98B5E, 0x8D5A3B, 0xF4D2B5, 0xFFD966, 0xB07850];
  const shirts = [0xe84a5f, 0x2ec4b6, 0xffbf1f, 0x4361ee, 0x7bd389, 0xf28ab2, 0xff7f11, 0x9b5de5, 0x00bbf9, 0xf15bb5, 0x43aa8b, 0xfee440];
  const pants = [0x2b2f4a, 0x3d405b, 0x264653, 0x6d597a, 0x1d3557, 0x5c4033];
  const hairs = ['short', 'messy', 'long', 'cap', 'bun', 'short', 'bald', 'pigtails'];
  const hcs = [0x3a2112, 0x111111, 0xF2C14E, 0x8a3b12, 0xd8d8de, 0x5a3416];
  for (let i = 0; i < 40; i++) {
    const man = i < 3;
    crowd.push(new Char({ skin: skins[(r() * skins.length) | 0], shirt: man ? [0x5b6c8f, 0x8f5b5b, 0x5b8f6a][i] : shirts[(r() * shirts.length) | 0], pants: pants[(r() * pants.length) | 0],
      hair: man ? 'short' : hairs[(r() * hairs.length) | 0], hairColor: hcs[(r() * hcs.length) | 0], capColor: shirts[(r() * shirts.length) | 0],
      mustache: man || r() < .15, lashes: r() < .35, glasses: r() < .15, scale: man ? 1.12 : (r() < .25 ? .8 : .92 + r() * .14), noShadow: i > 12 }));
  }
}
const allChars = [...Object.values(cast), ...crowd];

// ---------- sets ----------
const sets = {};
function group(name) { const g = new THREE.Group(); scene.add(g); sets[name] = g; return g; }

// TOWN
{
  const g = group('town');
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat(0x7cc95b)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const tiles = canvasTex(512, 512, c => { c.fillStyle = '#e9dcc4'; c.fillRect(0, 0, 512, 512); c.strokeStyle = '#cdbd9f'; c.lineWidth = 6; for (let i = 0; i <= 512; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 512); c.moveTo(0, i); c.lineTo(512, i); c.stroke(); } });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(14, 14);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(34, 64), new StdMat({ map: tiles, roughness: .9 })); plaza.rotation.x = -Math.PI / 2; plaza.position.y = .02; plaza.receiveShadow = true; g.add(plaza);
  const r = rng(3);
  const cols = [0xff6b6b, 0xffd166, 0x06d6a0, 0x4cc9f0, 0xf78c6b, 0xb388eb, 0xff9ecd, 0x90e0ef];
  const roofs = [0x9d2f2f, 0x2d6a9f, 0x6a4c93, 0x2b7a4b, 0x8c5a2b];
  sets.houses = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + .12, R = 42 + r() * 6;
    const h = new THREE.Group(); h.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); h.lookAt(0, 0, 0); g.add(h);
    const w = 10 + r() * 4, hh = 8 + r() * 6;
    at(box(w, hh, 9, cols[i % cols.length], { rad: .2 }), 0, hh / 2, 0, h);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(.1, 7.6, 4, 4, 1), mat(roofs[i % roofs.length])); roof.rotation.y = Math.PI / 4; roof.scale.set(w / 10.5, 1, 1.25); roof.position.y = hh + 2; roof.castShadow = true; h.add(roof);
    at(box(2.2, 3.6, .3, 0x6b3e1f), 0, 1.8, 4.55, h);
    for (const x of [-w / 3.2, w / 3.2]) for (const y of [hh * .45, hh * .78]) if (y < hh - 1) { at(box(1.8, 1.8, .25, mat(0xbfefff, { e: 0xfff1b8, ei: .25 })), x, y, 4.55, h); }
    sets.houses.push(h);
  }
  // trees
  for (let i = 0; i < 18; i++) { const a = r() * Math.PI * 2, R = 36 + r() * 30; const t = new THREE.Group(); t.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); g.add(t); at(box(.9, 3, .9, 0x7a4a24), 0, 1.5, 0, t); at(box(4, 3.2, 4, 0x3fae49, { rad: .5 }), 0, 4.2, 0, t); at(box(2.8, 2.2, 2.8, 0x56c85c, { rad: .5 }), 0, 6.2, 0, t); }
  // lamp posts
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const p = new THREE.Group(); p.position.set(Math.cos(a) * 31, 0, Math.sin(a) * 31); g.add(p); at(cyl(.15, .2, 6, 0x2b2b30), 0, 3, 0, p); const l = new THREE.Mesh(new THREE.SphereGeometry(.45, 12, 10), mat(0xfff3c4, { e: 0xffe9a8, ei: .8 })); l.position.y = 6.2; p.add(l); }
}
// The family house (door for the standoff): placed on plaza edge
{
  const g = group('famhouse');
  g.position.set(20, 0, 6); g.rotation.y = -Math.PI / 2;
  at(box(14, 10, 8, 0x7ec8ff, { rad: .2 }), 0, 5, -4, g);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(.1, 10, 5, 4, 1), mat(0xd94848)); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, .8); roof.position.set(0, 12.4, -4); roof.castShadow = true; g.add(roof);
  at(box(3.6, 6, .3, 0x5a3416), 0, 3, .05, g); // door frame
  sets.door = at(box(3, 5.4, .25, 0x8a5a2b), 0, 2.7, .2, g);
  at(box(4.6, .6, 1.4, 0xd9cbb0), 0, .3, .8, g);
  for (const x of [-4.5, 4.5]) at(box(2.4, 2.4, .3, mat(0xbfefff, { e: 0xfff1b8, ei: .25 })), x, 5, .05, g);
  const mail = at(box(.8, .7, 1.1, 0xe84a5f), -6, 3, 3, g); at(box(.2, 2.6, .2, 0x444444), -6, 1.3, 3, g);
}
// MACHINE
const machine = new THREE.Group(); scene.add(machine); machine.position.set(0, 0, -16);
{
  const red = mat(0xE4572E), yel = mat(0xFFD23F), dark = mat(0x3a2a2a);
  machine.body = at(new THREE.Group(), 0, 0, 0, machine);
  const b = machine.body;
  at(box(9, 9, 6, red, { rad: .4 }), 0, 4.5, 0, b);
  at(box(9.6, .8, 6.6, yel, { rad: .3 }), 0, 9.2, 0, b);
  at(box(9.6, .8, 6.6, yel, { rad: .3 }), 0, .4, 0, b);
  at(box(4, 2.6, .6, dark, { rad: .3 }), 0, 3.1, 3.0, b); // chute
  at(box(4.4, .4, 1.6, yel, { rad: .15 }), 0, 1.7, 3.4, b);
  const sign = plane(8.6, 2.6, signTex('BOOYAH!', { bg: '#FFD23F', fg: '#E4572E', sc: '#3a1d00', size: 190, border: '#3a1d00' }), { glow: .35 }); sign.position.set(0, 7.0, 3.04); b.add(sign);
  const lbl = plane(6, 1.1, signTex('SANDWICH-O-MATIC', { bg: '#3a1d00', fg: '#FFD23F', size: 120, w: 1024, h: 190 })); lbl.position.set(0, 5.2, 3.04); b.add(lbl);
  // chimney & dome
  at(cyl(1, 1.2, 3.5, 0x8f9aa6, 16, { m: .5, r: .35 }), -2.5, 11.2, -1, b);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xbfefff, { op: .55, m: .2, r: .1 })); dome.position.set(1.5, 9.6, 0); b.add(dome);
  const chick = sandwichMesh(); chick.scale.setScalar(2.6); chick.position.set(1.5, 10.0, 0); b.add(chick); machine.bigSandwich = chick;
  machine.bulbs = [];
  for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.28, 10, 8), new StdMat({ color: 0xffffff, emissive: 0xfff2a0, emissiveIntensity: 1 })); l.position.set(-4 + i, 8.55, 3.15); b.add(l); machine.bulbs.push(l); }
  // pipes
  for (const s of [1, -1]) { const p = cyl(.45, .45, 7, 0x8f9aa6, 12, { m: .5, r: .35 }); p.position.set(s * 5.2, 3.5, -1); b.add(p); const p2 = cyl(.45, .45, 5, 0x8f9aa6, 12, { m: .5, r: .35 }); p2.rotation.z = Math.PI / 2; p2.position.set(s * 7.4, 6.8, -1); b.add(p2); }
  // rubble version
  const rub = machine.rubble = new THREE.Group(); machine.add(rub);
  const r = rng(11);
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(11, 40), new StdMat({ color: 0x2a2522, roughness: 1, transparent: true, opacity: .85 })); scorch.rotation.x = -Math.PI / 2; scorch.position.y = .05; rub.add(scorch);
  for (let i = 0; i < 26; i++) { const c = [0xE4572E, 0x3a2a2a, 0xFFD23F, 0x55504c][i % 4]; const m = box(.8 + r() * 2.4, .5 + r() * 1.8, .8 + r() * 2.2, mat(c, { r: .9 }), { rad: .1 }); m.position.set((r() - .5) * 11, .3 + r() * .6, (r() - .5) * 8); m.rotation.set(r() * 2, r() * 3, r() * 2); rub.add(m); }
  const stump = box(7, 3, 5, mat(0x3a302c), { rad: .3 }); stump.position.y = 1.5; rub.add(stump);
}
// FESTIVAL dressing
{
  const g = group('festival');
  const stage = new THREE.Group(); stage.position.set(0, 0, -7.5); g.add(stage);
  at(box(16, 1.6, 6, 0x6a4c93, { rad: .2 }), 0, .8, 0, stage);
  at(box(16.4, .3, 6.4, 0xFFD23F, { rad: .1 }), 0, 1.65, 0, stage);
  for (const x of [-7.6, 7.6]) { at(box(.6, 13, .6, 0xFFD23F), x, 6.5, -2.6, stage); }
  const ban = plane(15, 3.2, signTex('BIG BOOYAH\nFESTIVAL', { bg: '#E4572E', fg: '#FFD23F', size: 150, w: 1024, h: 330, border: '#FFD23F' }), { double: true, glow: .25 }); ban.position.set(0, 11.4, -2.6); stage.add(ban);
  // podium
  at(box(2.4, 2.6, 1.6, 0xE4572E, { rad: .15 }), 3.5, 2.9, 1.2, stage);
  // bunting
  const cols = [0xff5d5d, 0xffd23f, 0x3ec1d3, 0x7bd389, 0xb388eb];
  const tri = new THREE.BufferGeometry().setFromPoints([V(-.5, 0, 0), V(.5, 0, 0), V(0, -1, 0)]); tri.computeVertexNormals();
  for (let line = 0; line < 6; line++) {
    const a0 = line / 6 * Math.PI * 2, a1 = a0 + Math.PI * .55;
    const p0 = V(Math.cos(a0) * 30, 11, Math.sin(a0) * 30), p1 = V(Math.cos(a1) * 30, 11, Math.sin(a1) * 30);
    const mid = p0.clone().lerp(p1, .5).multiplyScalar(.35); mid.y = 14;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    for (let i = 0; i < 26; i++) { const t = new THREE.Mesh(tri, new StdMat({ color: cols[i % 5], side: THREE.DoubleSide })); const p = curve.getPoint(i / 25); t.position.copy(p); t.lookAt(p.x + Math.cos(a0), p.y, p.z + Math.sin(a0)); t.scale.setScalar(1.3); g.add(t); }
  }
  // balloons
  const r = rng(5);
  for (let i = 0; i < 16; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.9, 16, 12), mat(cols[i % 5], { r: .3 })); b.scale.y = 1.2; const a = r() * Math.PI * 2, R = 14 + r() * 14; b.position.set(Math.cos(a) * R, 9 + r() * 6, Math.sin(a) * R - 6); g.add(b); sets.balloons = sets.balloons || []; sets.balloons.push(b); }
}
// RESTAURANT
{
  const g = group('restaurant'); g.position.set(0, 0, -16);
  at(box(18, 11, 9, 0xFFD23F, { rad: .4 }), 0, 5.5, -1.5, g);
  at(box(18.6, 1, 9.6, 0xE4572E, { rad: .3 }), 0, 11.3, -1.5, g);
  at(box(2.6, 4.6, .3, 0x8a5a2b), -7.2, 2.3, 3.05, g);
  at(box(10, 4.8, .2, 0x6b3e1f), 0, 4.9, 3.05, g);
  at(box(10, 2.4, 1.6, 0xE4572E, { rad: .12 }), 0, 1.2, 5.6, g);
  at(box(10.4, .3, 2, 0xffffff, { rad: .08 }), 0, 2.5, 5.6, g);
  for (const x of [-5.1, 5.1]) at(box(.5, 7, .5, 0xffffff), x, 3.5, 6.3, g);
  at(box(11, .7, 3.8, 0xE4572E, { rad: .1 }), 0, 7.2, 4.9, g);
  for (let i = 0; i < 8; i++) { const st = box(1.375, .25, 1.7, i % 2 ? 0xffffff : 0xE4572E, { rad: .04 }); st.position.set(-4.81 + i * 1.375, 7.75, 6.55); st.rotation.x = .45; g.add(st); }
  const shG = new THREE.BoxGeometry(10, 4.4, .2); shG.translate(0, -2.2, 0);
  const sh = sets.shutter = new THREE.Mesh(shG, mat(0xE4572E)); sh.castShadow = true; sh.position.set(0, 6.85, 6.6); g.add(sh);
  for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(9.9, .08, .05), mat(0xa8381a)); l.position.set(0, -.4 - i * .72, .12); sh.add(l); }
  const sign = plane(15, 4.2, signTex('NUGGET KID', { bg: '#E4572E', fg: '#FFD23F', size: 230, w: 1024, h: 290, border: '#FFD23F' }), { glow: .5 }); sign.position.set(0, 13.9, -1); g.add(sign); sets.rsign = sign;
  at(box(15.4, 4.6, .4, 0x3a1d00), 0, 13.9, -1.25, g);
  for (const x of [-6, 6]) at(box(.5, 3, .5, 0x3a1d00), x, 11.8, -1.3, g);
  const big = nuggetMesh(3); big.scale.setScalar(5); big.position.set(7.4, 15.6, -.6); g.add(big); sets.bigNug = big;
  const menu = plane(3.6, 3.6, signTex('MENU\n6 PC\n12 PC\nNO SAUCE', { bg: '#3a1d00', fg: '#fff', size: 52, w: 300, h: 300, stroke: 0 })); menu.position.set(-7.6, 6.6, 3.06); g.add(menu);
}
// SCHOOL hallway
{
  const g = group('school'); g.position.set(200, 0, 0);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), mat(0xd9d2c3)); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
  for (const s of [1, -1]) { at(box(1, 14, 60, 0xf2e6c9, { round: false }), s * 9, 7, 0, g); for (let i = 0; i < 18; i++) { const l = box(.6, 6.5, 2.2, [0x3b6fe0, 0xe84a5f, 0x2ec4b6][i % 3], { rad: .05 }); l.position.set(s * 8.4, 3.4, -24 + i * 2.6); g.add(l); } }
  at(box(18, 1, 60, 0xf2e6c9, { round: false }), 0, 14, 0, g);
  const ban = plane(12, 2.6, signTex('GO BLOCKS!', { bg: '#3b6fe0', fg: '#fff', size: 170 })); ban.position.set(0, 10, -22); g.add(ban);
  at(box(18, 14, 1, 0xf2e6c9, { round: false }), 0, 7, -24, g);
  for (let i = 0; i < 4; i++) { const lt = box(4, .3, 1.5, mat(0xffffff, { e: 0xffffff, ei: 1.2 }), { cast: false }); lt.position.set(0, 13.4, -18 + i * 10); g.add(lt); }
}
// BEDROOM / training room
{
  const g = group('bedroom'); g.position.set(-200, 0, 0);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), mat(0x9b6b43)); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
  at(box(30, 14, 1, 0x7fb7e8, { round: false }), 0, 7, -10, g);
  at(box(1, 14, 30, 0x8cc3f0, { round: false }), -12, 7, 0, g);
  at(box(1, 14, 30, 0x8cc3f0, { round: false }), 12, 7, 0, g);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(5, 32), mat(0xff8a1e)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, .03, 0); g.add(rug);
  const bed = new THREE.Group(); bed.position.set(-7, 0, -6); g.add(bed); at(box(5, 1.6, 8, 0x5a3416), 0, .8, 0, bed); at(box(4.8, .8, 7.8, 0x4cc9f0, { rad: .3 }), 0, 1.9, 0, bed); at(box(3, .6, 1.6, 0xffffff, { rad: .3 }), 0, 2.5, -3, bed);
  const post = plane(5, 6.5, signTex('NEVER\nGIVE\nUP', { bg: '#FFD23F', fg: '#E4572E', size: 110, w: 512, h: 660 })); post.position.set(4, 7.5, -9.45); g.add(post);
  const post2 = plane(4, 4, signTex('BOOYAH\nPRACTICE', { bg: '#E4572E', fg: '#fff', size: 72, w: 512, h: 512 })); post2.position.set(-3, 8, -9.45); g.add(post2);
  sets.fogMachine = at(box(2.2, 1.4, 2, 0x333338), 6, .7, 3, g);
  at(box(.6, .6, .3, 0x111111), 6, .9, 4.05, g);
  const desk = at(box(4, 3, 2.4, 0xb07850), 8.5, 1.5, -8, g); at(box(2.4, 1.6, .2, 0x222222), 8.5, 3.9, -8.4, g);
}
// END stand-in black world for stylized shots
const allSets = ['town', 'famhouse', 'festival', 'restaurant', 'school', 'bedroom'];

// ---------- particles / fx ----------
const softTex = canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
const starTex = canvasTex(128, 128, g => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 14 : 62, a = i * Math.PI / 4; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); });
function pool(n, make) { const arr = []; for (let i = 0; i < n; i++) { const o = make(i); o.visible = false; scene.add(o); arr.push(o); } arr.used = 0; return arr; }
const smokeP = pool(60, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0x888888, transparent: true, depthWrite: false })));
const sparkP = pool(60, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xfff2a0, transparent: true, depthWrite: false })));
const debrisP = pool(40, i => box(.6 + (i % 3) * .3, .4 + (i % 2) * .4, .6, [0xE4572E, 0xFFD23F, 0x3a2a2a, 0xE7B46A][i % 4], { rad: .08 }));
const confP = pool(80, i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.3, .5), new THREE.MeshBasicMaterial({ color: [0xff5d5d, 0xffd23f, 0x3ec1d3, 0x7bd389, 0xb388eb][i % 5], side: THREE.DoubleSide })); return m; });
const nugP = pool(30, i => nuggetMesh(i + 20));
const swP = pool(14, () => sandwichMesh());
const bucketP = pool(14, () => bucketMesh());
const fireball = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true })); scene.add(fireball);
const fireball2 = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true })); scene.add(fireball2);
const textSprites = {};
function textSprite(txt, color = '#FFD23F', size = 3) {
  if (!textSprites[txt]) {
    const t = canvasTex(512, 256, g => { g.font = `150px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#1d1410'; g.strokeText(txt, 256, 135); g.fillStyle = color; g.fillText(txt, 256, 135); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.renderOrder = 10; scene.add(s); textSprites[txt] = s;
  }
  const s = textSprites[txt]; s.visible = true; s.scale.set(size * 2, size, 1); return s;
}
function take(p) { const o = p[p.used++]; if (!o) return null; o.visible = true; return o; }
function resetFx() {
  for (const p of [smokeP, sparkP, debrisP, confP, nugP, swP, bucketP]) { p.forEach(o => { o.visible = false; o.rotation.set(0, 0, 0); o.scale.setScalar(1); }); p.used = 0; }
  fireball.visible = fireball2.visible = false;
  for (const k in textSprites) textSprites[k].visible = false;
}
function puff(pos, t, o = {}) { // smoke puff burst; t in seconds since start
  const n = o.n ?? 8, r = rng(o.seed ?? 1), life = o.life ?? .7;
  for (let i = 0; i < n; i++) {
    const s = take(smokeP); if (!s) return; const a = r() * Math.PI * 2, el = (r() - .3);
    const k = eout(t / life); const d = (o.spread ?? 1.6) * k;
    s.position.set(pos.x + Math.cos(a) * d, pos.y + el * d + (o.rise ?? 0) * t, pos.z + Math.sin(a) * d);
    const sc = (o.size ?? 1.3) * (0.5 + k * .9) * (0.7 + r() * .6); s.scale.set(sc, sc, 1);
    s.material.color.setHex(o.color ?? 0xffffff); s.material.opacity = (o.op ?? .95) * (1 - clamp((t - life * .4) / (life * .6)));
    if (t < 0 || t > life) s.visible = false;
  }
}
function sparkle(pos, t, o = {}) {
  const n = o.n ?? 10, r = rng(o.seed ?? 2), life = o.life ?? .8;
  for (let i = 0; i < n; i++) {
    const s = take(sparkP); if (!s) return; const a = r() * Math.PI * 2, el = r() * 2 - .6, k = eout(t / life), d = (o.spread ?? 2) * k * (.6 + r() * .6);
    s.position.set(pos.x + Math.cos(a) * d, pos.y + el * d * .8, pos.z + Math.sin(a) * d);
    const sc = (o.size ?? .6) * (1 - k * .7) * (0.6 + r() * .7); s.scale.set(sc, sc, 1); s.material.rotation = t * 4 + i;
    s.material.color.setHex(o.color ?? 0xfff2a0); s.material.opacity = 1 - clamp((t - life * .5) / (life * .5));
    if (t < 0 || t > life) s.visible = false;
  }
}
function confetti(t, o = {}) {
  const r = rng(o.seed ?? 9); const n = o.n ?? 70;
  for (let i = 0; i < n; i++) { const c = take(confP); if (!c) return; const x = (r() - .5) * (o.w ?? 40), z = (r() - .5) * (o.d ?? 30) + (o.z ?? 0), sp = 2 + r() * 2; const y = (o.top ?? 22) - ((t * sp + r() * 20) % 22); c.position.set(x + Math.sin(t * 2 + i) * .8, y, z); c.rotation.set(t * 3 + i, t * 2 + i * .7, 0); }
}
// show nuggets in a cupped-hands cluster at a position
function nugCluster(pos, n, t, o = {}) {
  const r = rng(o.seed ?? 4);
  for (let i = 0; i < n; i++) {
    const m = take(nugP); if (!m) return;
    const row = Math.floor(i / 3), col = i % 3;
    const delay = (o.stagger ?? 0) * i; const k = back(clamp((t - delay) / .25));
    m.position.set(pos.x + (col - 1) * .55 + (r() - .5) * .1, pos.y + row * .3 + (o.drop ? (1 - eout(clamp((t - delay) / .3))) * 3 : 0), pos.z + (row % 2) * .2 + (r() - .5) * .15);
    m.rotation.y = r() * 3; m.scale.setScalar((o.scale ?? 1) * k);
    if (t < delay) m.visible = false;
  }
}

// ---------- poses ----------
const P = {
  idle(c, t, amt = 1) { const s = Math.sin(t * 2.2 + c.root.id); c.tilt.position.y = s * .04 * amt; c.la.rotation.z = .06 + s * .03; c.ra.rotation.z = -.06 - s * .03; c.head.rotation.z = s * .03 * amt; },
  walk(c, t, sp = 8, amt = .7) { const s = Math.sin(t * sp); c.ll.rotation.x = s * amt; c.rl.rotation.x = -s * amt; c.la.rotation.x = -s * amt; c.ra.rotation.x = s * amt; c.tilt.position.y = Math.abs(Math.cos(t * sp)) * .2; },
  run(c, t, sp = 13) { P.walk(c, t, sp, 1.1); c.tilt.rotation.x = .18; },
  cheer(c, t, k = 1) { const w = Math.sin(t * 14) * .15; c.la.rotation.z = lerp(0, 2.7, k) + w; c.ra.rotation.z = -lerp(0, 2.7, k) - w; },
  armsFwd(c, k = 1, spread = .25) { c.la.rotation.x = -1.35 * k; c.ra.rotation.x = -1.35 * k; c.la.rotation.z = -spread * k; c.ra.rotation.z = spread * k; },
  point(c, k = 1, side = 'R') { const a = side === 'R' ? c.ra : c.la; a.rotation.x = -1.55 * k; },
  jump(c, t, h = 1.4, period = .6) { const p = (t % period) / period; c.root.position.y += Math.sin(p * Math.PI) * h; },
  hipsHands(c) { c.la.rotation.z = .5; c.ra.rotation.z = -.5; c.la.rotation.x = .3; c.ra.rotation.x = .3; },
};

// ---------- camera ----------
let shake = 0;
function camLook(px, py, pz, lx, ly, lz, fov = 50, roll = 0) {
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.position.set(px, py, pz); camera.up.set(0, 1, 0); camera.lookAt(lx, ly, lz);
  if (roll) camera.rotateZ(roll);
}
function camMove(a, b, k, fov0 = 50, fov1 = fov0, roll = 0) { // a,b: [px,py,pz,lx,ly,lz]
  const x = a.map((v, i) => lerp(v, b[i], k)); camLook(...x, lerp(fov0, fov1, k), roll);
}
function applyShake(t, amt) { if (amt <= 0) return; const r = (s) => Math.sin(t * 61 + s) * Math.sin(t * 37 + s * 2); camera.position.x += r(1) * amt; camera.position.y += r(2) * amt; camera.rotation.z += r(3) * amt * .03; }

// ---------- DOM: captions ----------
const capEl = document.getElementById('cap'), tagEl = document.getElementById('tag'), flashEl = document.getElementById('flash'), endEl = document.getElementById('end');
document.getElementById('endNug').innerHTML = '<svg width="300" height="240" viewBox="0 0 300 240"><path d="M60 120 C40 40 170 20 230 60 C280 95 270 200 170 210 C90 220 70 180 60 120Z" fill="#E29B38" stroke="#3a1d00" stroke-width="14"/><g fill="#c47a22"><circle cx="120" cy="100" r="12"/><circle cx="175" cy="120" r="10"/><circle cx="135" cy="160" r="11"/><circle cx="200" cy="165" r="9"/></g></svg>';
const TAGC = { 'KID AT SCHOOL': '#3b6fe0', MAYOR: '#24242c', EVERYONE: '#E4572E', MOM: '#8e4fd1', DAD: '#2f9e5b', GRANDMA: '#e8789f', 'LITTLE SISTER': '#ff6fb5' };
let capKey = '';
function captions(shot, lt) {
  const words = shot.text.split(' ');
  const n = words.length, d = shot.d;
  const per = shot.rate ?? Math.min(.36, (d * .72) / n);
  let html = '', shown = 0;
  const times = []; let acc = .05;
  for (let i = 0; i < n; i++) { times.push(acc); acc += per * (/[.,!?…]$/.test(words[i]) ? 1.6 : 1); }
  const sc = Math.min(1, (d * .8) / acc); for (let i = 0; i < n; i++) times[i] *= sc;
  for (let i = 0; i < n; i++) {
    const wt = lt - times[i]; if (wt < 0) break; shown++;
    const pop = wt < .14 ? 0.6 + 0.5 * back(wt / .14) : 1;
    const cur = (i === n - 1 && wt < 0.6) || (i < n - 1 && lt < times[i + 1]);
    const hot = shot.hot && shot.hot.includes(words[i].replace(/[^A-Za-z0-9'-]/g, '').toUpperCase());
    html += `<span class="w${cur || hot ? ' hl' : ''}" style="transform:scale(${pop.toFixed(3)})">${words[i]}</span>`;
  }
  // only show the last ~6 words window if long (keep 2 lines)
  capEl.innerHTML = html;
  capEl.style.fontSize = (n > 9 ? 84 : 96) + 'px';
  if (shot.who) { tagEl.style.display = 'block'; tagEl.firstChild.textContent = shot.who; tagEl.firstChild.style.background = TAGC[shot.who] || '#333'; }
  else tagEl.style.display = 'none';
}

// ---------- world reset ----------
function resetWorld() {
  allChars.forEach(c => c.reset());
  for (const s of allSets) sets[s].visible = false;
  machine.visible = false; machine.body.visible = true; machine.rubble.visible = false; machine.body.position.set(0, 0, 0); machine.body.rotation.set(0, 0, 0); machine.body.scale.setScalar(1);
  machine.bulbs.forEach(b => b.material.emissive.setHex(0xfff2a0));
  sets.shutter.scale.y = .001; sets.door.rotation.y = 0;
  resetFx(); shake = 0; fill.intensity = 0; spot.intensity = 0;
  sun.position.set(30, 50, 25); sun.target.position.set(0, 0, 0);
  flashEl.style.opacity = 0; endEl.style.display = 'none'; capEl.style.display = 'block';
  scene.fog.near = 60; scene.fog.far = 220;
}
function town(withMachine = true) { sets.town.visible = true; sets.famhouse.visible = true; machine.visible = withMachine; }
function sunAt(x, z) { sun.position.set(x + 30, 50, z + 25); sun.target.position.set(x, 0, z); }

// crowd layout facing stage (stage at z=-7.5, facing +z)
function crowdSpot(i) { const row = Math.floor(i / 8), col = i % 8; const r = rng(100 + i); return [(col - 3.5) * 3.1 + (r() - .5) * 1.1 + (row % 2) * 1.4, row * 3.4 + 4.6 + (r() - .5) * .8]; }
function showCrowd(t, fn, from = 3, to = 40) {
  for (let i = from; i < to; i++) { const c = crowd[i]; const [x, z] = crowdSpot(i - from); c.show(x, z, Math.PI + (rng(i)() - .5) * .3); P.idle(c, t + i); if (fn) fn(c, i, x, z); }
}

// ---------- SHOTS ----------
// each: (lt, p, shot) => void ; lt local seconds
const S = {};
S[1] = (t, p) => { // rule shot
  mood('day'); town(); sunAt(0, -8);
  const c = crowd[5];
  const z = t < .5 ? lerp(-3.8, -7.6, t / .5) : -7.6;
  c.show(0, z, Math.PI);
  machine.bulbs.forEach((b, i) => b.material.emissive.setHex(((i + Math.floor(t * 10)) % 3 === 0) ? 0xff5050 : 0xfff2a0));
  if (t < .5) { P.walk(c, t, 10); c.ex('happy'); }
  else if (t < 1.15) { c.ex('yell'); P.cheer(c, t, eout((t - .5) / .12)); P.jump(c, t - .5, 1.0, .55); }
  else { c.ex('joy'); c.root.rotation.y = lerp(Math.PI, 0, eout((t - 1.15) / .3)); P.armsFwd(c, 1, .3); const sw = c.prop('sw2', 'R', () => { const s = sandwichMesh(); s.position.set(.75, -.3, .6); s.rotation.x = 1.35; return s; }); c.tilt.position.y = Math.abs(Math.sin(t * 8)) * .15; }
  if (t > .7 && t < 1.15) {
    const s = take(swP); const k = clamp((t - .7) / .45);
    s.position.lerpVectors(V(0, 3.2, -12.6), V(0, 7.6, -7.6), eout(k)); s.position.y += Math.sin(k * Math.PI) * 2.2; s.rotation.set(t * 5, t * 4, 0); s.scale.setScalar(.95);
  }
  if (t > .7) sparkle(V(0, 3.4, -12.4), t - .7, { n: 12, spread: 2.5 });
  if (t > 1.12) sparkle(V(0, 4.3, -5.8), t - 1.12, { n: 10, spread: 1.8, seed: 3 });
  const r = rng(77);
  for (let i = 6; i < 14; i++) { const cc = crowd[i]; const side = i % 2 ? -1 : 1; const x = side * (7 + r() * 7), z = -4 + r() * 10; cc.show(x, z, -side * (.6 + r() * .5)); P.idle(cc, t + i); cc.prop('sw', 'R', () => { const s = sandwichMesh(); s.scale.setScalar(.8); s.position.set(0, -.25, .55); s.rotation.x = 1.2; return s; }); cc.ra.rotation.x = -1.2; cc.ex(i % 3 ? 'happy' : 'chew'); }
  camMove([7, 4.6, 7, 0, 5, -10], [3.2, 4.4, -1, 0, 4.8, -9], ease(p), 46, 40);
};
S[2] = (t, p) => { // family line with sandwiches; truck right
  mood('day'); town(); sunAt(0, 6);
  const order = [['mom', -6, .7], ['dad', -2, 1.25], ['gma', 2, 1.75]];
  for (const [k, x, tt] of order) {
    const c = cast[k]; c.show(x, 6, 0); P.idle(c, t);
    const sw = c.prop('sw', 'R', () => { const s = sandwichMesh(); s.scale.setScalar(.85); s.position.set(0, -.25, .55); s.rotation.x = 1.3; return s; });
    const k2 = eout((t - tt) / .25); c.ra.rotation.x = -1.3 * k2 - (t > tt + .3 ? Math.sin((t - tt) * 10) * .08 : 0);
    sw.visible = t > tt - .05; sw.scale.setScalar(.85 * back(clamp((t - tt + .05) / .2)));
    if (t > tt - .05 && t < tt + .5) sparkle(c.root.position.clone().add(V(-1.4, 3, 1.6)), t - tt + .05, { n: 8, spread: 1.4, seed: tt * 10 });
    c.ex(t > tt ? (k === 'gma' ? 'joy' : 'happy') : 'neutral');
    if (k === 'dad' && t > tt) c.tilt.rotation.z = Math.sin(t * 8) * .05;
  }
  const d = cast.dog; d.show(5.6, 6.3, -.2); const dk = t > 2.45; d.sw.visible = dk; d.sw.scale.setScalar(.75 * back(clamp((t - 2.45) / .2)));
  d.tail.rotation.y = Math.sin(t * 22) * .6; d.head.rotation.z = dk ? Math.sin(t * 9) * .12 : 0; d.root.position.y = dk ? Math.abs(Math.sin(t * 9)) * .3 : 0;
  if (t > 2.4) sparkle(V(5.6, 2.6, 8.4), t - 2.4, { n: 8, spread: 1.4, seed: 5 });
  const x = lerp(-8.5, 6, ease(p));
  camLook(x, 5.2, 17.5, x * .97, 4.2, 6, 42);
};
S[3] = (t, p) => { // Except me.
  mood('day'); town(); sunAt(-10, 10);
  const k = cast.kid; k.show(-10, 12, .35); P.idle(k, t, .3); k.ex(t < .25 ? 'neutral' : 'sad'); k.la.rotation.x = .15; k.ra.rotation.x = .15;
  k.head.rotation.x = t > .25 ? .15 : 0;
  // empty frame / tumbleweed of a single napkin
  camMove([-11.5, 5.4, 20.5, -10, 4.4, 12], [-11.0, 5.2, 18.6, -10, 4.5, 12], ease(p), 34, 30);
};
S[4] = (t, p) => { // When I say it... I get nuggets.
  mood('day'); town(); sunAt(0, -8);
  const k = cast.kid; k.show(0, -7.8, 0);
  if (t < 1.1) { k.ex(t < .3 ? 'hopeful' : 'yell'); P.cheer(k, t, eout((t - .25) / .15)); if (t > .25) P.jump(k, t - .25, 1, .5); }
  else { k.ex(t < 1.5 ? 'shocked' : 'deadpan'); P.armsFwd(k, eout((t - 1.1) / .15), .3); }
  machine.bulbs.forEach((b, i) => b.material.emissive.setHex(((i + Math.floor(t * 10)) % 3 === 0) ? 0xff5050 : 0xfff2a0));
  if (t > 1.0) { nugCluster(V(0, 4.0, -5.7), 6, t - 1.0, { drop: true, stagger: .05, seed: 8 }); puff(V(0, 4.3, -5.6), t - 1.0, { n: 6, size: .8, spread: 1, life: .45 }); }
  camMove([-1.8, 5.2, 3.2, 0, 4.9, -8], [-1.2, 5.0, 1.5, 0, 4.6, -7.8], ease(p), 40, 36);
};
S[5] = (t, p) => { // Six-piece. Every time. No sauce.
  mood('day'); town(); sunAt(0, -8);
  const k = cast.kid; k.show(0, -7.8, 0); P.armsFwd(k, 1, .3); k.ex(t > 1.4 ? 'sad' : 'deadpan');
  nugCluster(V(0, 4.0, -5.7), 6, 2, { seed: 8 });
  // count-up text sprites
  if (t > .1 && t < .9) { const s = textSprite('x6', '#FFD23F', 1.4); s.position.set(1.2, 5.1, -5.4); }
  if (t > 1.6) { const s = textSprite('NO SAUCE', '#ff5d5d', .5); s.position.set(.9, 6.4, -6.6); s.scale.multiplyScalar(back(clamp((t - 1.6) / .2))); }
  // overhead to face tilt
  const k1 = ease(seg(t, .9, 1.6));
  camMove([0, 9.2, -3.0, 0, 3.6, -5.8], [0, 5.8, -1.2, 0, 4.9, -7.8], k1, 38, 34);
};
S[6] = (t, p) => { // [KID AT SCHOOL] Nugget Kid! Say it again!
  mood('indoor'); sets.school.visible = true; sunAt(200, 0); scene.fog.near = 30; scene.fog.far = 80;
  const ox = 200;
  const b = cast.bully; b.show(ox + 1.5, -5, -.25); b.ex('laugh'); P.point(b, 1); b.tilt.rotation.x = -.08 + Math.sin(t * 16) * .04; b.ra.rotation.x = -1.5 + Math.sin(t * 16) * .06;
  const kids = [crowd[20], crowd[21], crowd[22]]; kids.forEach((c, i) => { c.show(ox - 3.5 + i * 3.4 + (i === 2 ? 2 : 0), -9 - (i % 2) * 2, (i - 1) * .35); c.ex('laugh'); c.la.rotation.z = .5; c.ra.rotation.z = -.5; c.tilt.rotation.x = -.1 + Math.sin(t * 15 + i) * .1; c.tilt.rotation.z = Math.sin(t * 8 + i) * .05; });
  const k = cast.kid; k.show(ox - 2, 2.5, Math.PI * 1.04); k.ex('sad'); k.head.rotation.x = .1;
  camMove([ox - 6, 7.0, 11, ox + .5, 4.2, -6], [ox - 5.2, 6.6, 9.6, ox + .8, 4.4, -6], ease(p), 44, 42);
};
S[7] = (t, p) => { // So I trained.
  mood('indoor'); sets.bedroom.visible = true; sunAt(-200, 0); scene.fog.near = 30; scene.fog.far = 90;
  const ox = -200; const k = cast.kid; k.show(ox, 0, 0); k.ex('determined');
  const hb = k.prop('band', 'H', () => { const g = new THREE.Group(); at(box(1.34, .25, 1.34, 0xff3b3b, { rad: .05 }), 0, 1.0, 0, g); const tl = at(box(.12, .25, .9, 0xff3b3b), .4, 1.0, -1.0, g); tl.rotation.y = .5; return g; });
  hb.visible = t > .35; hb.scale.setScalar(t > .35 ? back(clamp((t - .35) / .2)) : 1);
  k.la.rotation.x = -.6 + Math.sin(t * 3) * .05; k.la.rotation.z = .9; k.ra.rotation.x = -.6; k.ra.rotation.z = -.9; // fists up
  spot.color.setHex(0xffe08a); spot.intensity = 220; spot.position.set(ox, 14, 6); spot.target.position.set(ox, 3, 0);
  camMove([ox + 1.4, 2.8, 8.5, ox, 4.6, 0], [ox + .7, 3.2, 6.2, ox, 4.8, 0], ease(p), 46, 42, -.12);
};
S[8] = (t, p) => { // I tried a deep voice. Nuggets.
  mood('indoor'); sets.bedroom.visible = true; scene.fog.near = 30; scene.fog.far = 90; sunAt(-200, 0);
  const ox = -200; const k = cast.kid; k.show(ox, 0, 0);
  k.prop('band', 'H', () => new THREE.Group());
  const mus = k.prop('fakemus', 'H', () => { const g = new THREE.Group(); const m = box(.62, .14, .08, 0x2b1a10, { rad: .06 }); m.position.set(0, .34, .66); g.add(m); return g; });
  if (t < 1.25) { k.ex('stern'); k.torso.scale.set(1.15, 1, 1.15); k.head.rotation.x = .25; k.la.rotation.z = .5; k.ra.rotation.z = -.5; k.tilt.rotation.x = -.06; }
  else { k.ex('deadpan'); }
  if (t > 1.25) { nugCluster(V(ox, 6.4, .2), 6, t - 1.25, { drop: true, stagger: .03, seed: 3, scale: 1.05 }); puff(V(ox, 7.3, 0), t - 1.25, { n: 6, size: .8, life: .4 }); if (t > 1.45) { const s = textSprite('BONK', '#FFD23F', 1.2); s.position.set(ox + 1.7, 7.6, .4); } }
  camMove([ox, 5.4, 7.2, ox, 5.0, 0], [ox, 5.5, 6.4, ox, 5.2, 0], ease(p), 44, 42);
};
S[9] = (t, p) => { // An accent. Nuggets.
  mood('indoor'); sets.bedroom.visible = true; scene.fog.near = 30; scene.fog.far = 90; sunAt(-200, 0);
  const ox = -200; const k = cast.kid; k.show(ox + 1, -1, -.3);
  k.prop('band', 'H', () => new THREE.Group());
  const ber = k.prop('beret', 'H', () => { const g = new THREE.Group(); const b = cyl(.78, .8, .26, 0x1d1d24); b.position.set(-.12, 1.58, -.05); b.rotation.z = .22; g.add(b); const n = cyl(.06, .06, .2, 0x1d1d24); n.position.set(-.16, 1.8, -.05); g.add(n); return g; });
  const mus = k.prop('curlmus', 'H', () => { const g = new THREE.Group(); for (const s of [1, -1]) { const m = box(.45, .14, .1, 0x2b1a10, { rad: .05 }); m.position.set(s * .25, .3, .66); m.rotation.z = s * .35; g.add(m); } return g; });
  if (t < .8) { k.ex('sing'); k.la.rotation.z = 1.2; k.la.rotation.x = -.5; k.ra.rotation.x = -1.4; k.ra.rotation.z = .4; k.head.rotation.z = Math.sin(t * 6) * .15; }
  else { k.ex('deadpan'); nugCluster(V(ox + 1, 6.4, -.8), 6, t - .8, { drop: true, stagger: .03, seed: 6 }); puff(V(ox + 1, 7.3, -1), t - .8, { n: 6, size: .8, life: .4 }); }
  camMove([ox - 3, 5.6, 6.5, ox + 1, 5.0, -1], [ox - 2.5, 5.6, 5.4, ox + 1, 5.0, -1], ease(p), 42, 40, .14);
};
S[10] = (t, p) => { // cape, microphone, fog machine. Twelve-piece. That was worse.
  mood('night'); sets.bedroom.visible = true; scene.fog.near = 30; scene.fog.far = 90; sunAt(-200, 0);
  const ox = -200; const k = cast.kid; k.show(ox, 0, 0);
  k.prop('band', 'H', () => new THREE.Group());
  const cape = k.prop('cape', 'T', () => { const g = new THREE.Group(); const c = box(2.4, 3.6, .15, 0xd62828, { rad: .05 }); c.position.set(0, 2.3, -.65); c.rotation.x = .12; g.add(c); const col = box(2.4, .35, 1.3, 0xffd23f, { rad: .1 }); col.position.set(0, 3.95, 0); g.add(col); return g; });
  cape.children[0].rotation.x = .15 + Math.sin(t * 7) * .1 + (t < 2 ? .25 : 0);
  const mic = k.prop('mic', 'R', () => { const m = micMesh(); m.position.set(0, -.1, .4); return m; });
  // fog
  const r = rng(21); for (let i = 0; i < 26; i++) { const s = take(smokeP); const ph = (t * .4 + r()) % 1; s.position.set(ox - 9 + r() * 18 + ph * 2, .6 + r() * 1.5, -4 + r() * 9); const sc = 3 + r() * 3; s.scale.set(sc, sc * .6, 1); s.material.color.setHex(0xd9c8ff); s.material.opacity = .45 * clamp(t / .8); }
  spot.color.setHex(0xff4fd8); spot.intensity = 600; spot.position.set(ox + Math.sin(t * 2) * 5, 14, 6); spot.target.position.set(ox, 3, 0);
  fill.color.setHex(0x4fd8ff); fill.intensity = 120; fill.position.set(ox - 5, 6, 4);
  if (t >= 2.0) { spot.intensity = 0; fill.intensity = 0; mood('indoor'); }
  if (t < 2.0) { k.ex(t < 1.2 ? 'determined' : 'yell'); k.ra.rotation.x = -2.4; k.la.rotation.z = t > 1.2 ? 2.6 : 1.0; if (t > 1.2) { P.jump(k, t - 1.2, 1.6, .8); } }
  else { k.ex('deadpan'); k.ra.rotation.x = -.6; nugCluster(V(ox, 6.3, .3), 12, t - 2.0, { drop: true, stagger: .03, seed: 12, scale: 1.2 }); puff(V(ox, 7.4, 0), t - 2.0, { n: 8, size: 1, life: .5 }); if (t > 2.15 && t < 3.0) { const s = textSprite('x12', '#FFD23F', 1.8); s.position.set(ox + 2.6, 8.2, 0); } k.tilt.rotation.z = t > 2.1 && t < 2.5 ? Math.sin(t * 40) * .05 : 0; }
  if (t > 2.9) { const s = textSprite('WORSE.', '#ff5d5d', 1.6); s.position.set(ox, 9.2, 0); }
  const k1 = ease(seg(t, 0, 1.9)), k2 = ease(seg(t, 2.0, 3.8));
  if (t < 2.0) camMove([ox + 5, 3, 13, ox, 5, 0], [ox + 2, 2.6, 9, ox, 5.5, 0], k1, 44, 40);
  else camMove([ox + 1.2, 6.0, 8.0, ox, 5.6, 0], [ox + .6, 6.2, 7.0, ox, 5.8, 0], k2, 42, 40);
};
const FAM = [['mom', -1.6, 1.3], ['dad', -4.4, 1.7], ['gma', 4.6, 1.5], ['sis', -3.2, -.4]];
const KID = [1.6, 1.0];
function dazed(c, i) { return Math.PI + (rng(i * 13)() - .5) * 2.6; }
S[11] = (t, p) => { // Then came the Big Booyah Festival.
  mood('festival'); town(); sets.festival.visible = true; sunAt(0, 0);
  confetti(t + 3, { n: 70, w: 50, d: 40, z: 0 });
  showCrowd(t, (c, i) => { c.ex(i % 3 ? 'happy' : 'joy'); if (i % 4 === 0) P.cheer(c, t + i, 1); });
  const m = cast.mayor; m.show(-2, -7.8, 0); m.root.position.y = 1.8; m.ex('happy'); m.ra.rotation.z = -2.2 + Math.sin(t * 8) * .2;
  sets.balloons.forEach((b, i) => b.position.y = 9 + (i % 5) + Math.sin(t * 1.5 + i) * .5);
  // crane sweep
  const a = lerp(-.7, .25, ease(p));
  camLook(Math.sin(a) * 34, lerp(24, 13, ease(p)), Math.cos(a) * 34 + 2, 0, 5, -6, 46);
};
S[12] = (t, p) => { // Once a year, the whole town says it at the exact same time.
  mood('festival'); town(); sets.festival.visible = true; sunAt(0, 0);
  confetti(t + 6, { n: 50, w: 40, d: 30 });
  const k = cast.kid; k.show(KID[0], KID[1], Math.PI); k.ex('hopeful'); P.idle(k, t);
  for (const [n, x, z] of FAM) { const c = cast[n]; c.show(x, z, Math.PI); P.idle(c, t + x); c.ex('happy'); }
  showCrowd(t, (c, i) => { c.ex(i % 2 ? 'happy' : 'hopeful'); c.tilt.position.y += Math.abs(Math.sin(t * 6 + i)) * .2; }, 3, 35);
  sets.balloons.forEach((b, i) => b.position.y = 9 + (i % 5) + Math.sin(t * 1.5 + i) * .5);
  const x = lerp(-9, 8, ease(p));
  camLook(x, 6.8, -3.4, x * .4, 4.6, 10, 50);
};
S[13] = (t, p) => { // Mayor: Three... two... one...
  mood('festival'); town(); sets.festival.visible = true; sunAt(0, -8);
  const m = cast.mayor; m.show(0, -7.6, 0); m.root.position.y = 1.8; m.ex('yell');
  const beat = Math.min(2, Math.floor(t / .72)); const bt = t - beat * .72;
  m.ra.rotation.x = -2.6 - back(clamp(bt / .15)) * .2; m.la.rotation.z = .3;
  const n = ['3', '2', '1'][beat]; const s = textSprite(n, '#FFD23F', 2.2); s.position.set(-2.4, 9.4, -6.6); s.scale.multiplyScalar(back(clamp(bt / .15)));
  const d = [10, 7.5, 5.4][beat] - bt * 1.2;
  camLook(0.8, 4.4, -7.6 + d, 0, 6.6, -7.6, 40);
};
S[14] = (t, p) => { // EVERYONE: BOOYAH!
  mood('festival'); town(); sets.festival.visible = true; sunAt(0, 0);
  const k = cast.kid; k.show(KID[0], KID[1], Math.PI); k.ex('yell'); P.cheer(k, t, eout(t / .12)); P.jump(k, t, 1.3, .7);
  for (const [n, x, z] of FAM) { const c = cast[n]; c.show(x, z, Math.PI); c.ex('yell'); P.cheer(c, t + x, eout(t / .12)); P.jump(c, t + x * .1, 1.2, .7); }
  showCrowd(t, (c, i) => { c.ex(i % 2 ? 'yell' : 'joy'); P.cheer(c, t + i, eout(t / .12)); P.jump(c, t + i * .07, 1.2, .7); }, 3, 40);
  confetti(t + 9, { n: 80, w: 44, d: 30 });
  flashEl.style.opacity = (1 - clamp(t / .35)) * .55;
  camLook(0, 7.5, -6.5, 0, 4.2, 10, lerp(62, 56, eout(p)));
  applyShake(t, .35 * (1 - p * .5));
};
S[15] = (t, p) => { // The sandwich machine shook.
  mood('festival'); town(); sets.festival.visible = true; sunAt(0, -16);
  const a = .12 + p * .25; machine.body.rotation.z = Math.sin(t * 38) * .03 * (1 + p); machine.body.position.x = Math.sin(t * 47) * a; machine.body.position.y = Math.abs(Math.sin(t * 29)) * a * .6;
  machine.bulbs.forEach((b, i) => b.material.emissive.setHex(((i + Math.floor(t * 16)) % 2) ? 0xff2020 : 0x330000));
  camMove([-5, 3.5, -4, 0, 6.5, -16], [-3.8, 3.2, -6.5, 0, 6.8, -16], ease(p), 46, 44);
  applyShake(t, .06);
};
S[16] = (t, p) => { // It smoked.
  mood('festival'); town(); sets.festival.visible = true; sunAt(0, -16);
  machine.body.position.x = Math.sin(t * 52) * .3; machine.body.rotation.z = Math.sin(t * 41) * .05;
  machine.bulbs.forEach((b, i) => b.material.emissive.setHex(((i + Math.floor(t * 20)) % 2) ? 0xff2020 : 0x220000));
  const r = rng(31); for (let i = 0; i < 22; i++) { const s = take(smokeP); const ph = ((t * .9) + r()) % 1; s.position.set(-2.5 + (r() - .5) * 2 + ph * 1.5, 13 + ph * 7, -17 + (r() - .5) * 2); const sc = 2 + ph * 5; s.scale.set(sc, sc, 1); s.material.color.setHex(0x3a3a3a); s.material.opacity = .85 * (1 - ph) * clamp(t / .2); }
  for (let i = 0; i < 10; i++) { const s = take(smokeP); const ph = ((t * 1.6) + r()) % 1; s.position.set((r() - .5) * 9, 2 + r() * 8 + ph * 3, -12.8); const sc = 1 + ph * 2; s.scale.set(sc, sc, 1); s.material.color.setHex(0xeeeeee); s.material.opacity = .7 * (1 - ph); }
  camMove([13, 10, -11, -1, 10, -16.5], [12, 10.5, -12, -1.5, 11, -16.5], ease(p), 48, 46);
  applyShake(t, .09);
};
S[17] = (t, p) => { // It exploded.
  mood('festival'); town(); sets.festival.visible = true; sunAt(0, -16);
  const bt = t - .12;
  if (bt < 0) { machine.body.position.x = Math.sin(t * 60) * .4; }
  else {
    machine.body.visible = false; machine.rubble.visible = true;
    fireball.visible = fireball2.visible = true; const k = eout(clamp(bt / .5));
    fireball.position.set(0, 5, -16); fireball.scale.setScalar(2 + k * 12); fireball.material.opacity = 1 - clamp((bt - .3) / .8); fireball.material.color.setHex(bt < .15 ? 0xffffff : 0xff8a2a);
    fireball2.position.set(0, 5.5, -15); fireball2.scale.setScalar(1 + k * 8); fireball2.material.opacity = 1 - clamp((bt - .15) / .5);
    const r = rng(41);
    for (let i = 0; i < 30; i++) { const d = take(debrisP); if (!d) break; const a = r() * Math.PI * 2, v = 10 + r() * 14, up = 10 + r() * 14; d.position.set(Math.cos(a) * v * bt, 4 + up * bt - 14 * bt * bt, -16 + Math.sin(a) * v * bt * .7 + bt * 6); d.rotation.set(bt * 9 + i, bt * 7, 0); }
    for (let i = 0; i < 8; i++) { const s = take(swP); const a = r() * Math.PI * 2, v = 6 + r() * 8; s.position.set(Math.cos(a) * v * bt, 7 + (12 + r() * 8) * bt - 12 * bt * bt, -16 + bt * 10 + Math.sin(a) * 3 * bt); s.rotation.set(bt * 8, bt * 5 + i, 0); s.scale.setScalar(1.2); }
    puff(V(0, 6, -16), bt, { n: 30, size: 6, spread: 12, life: 1.6, color: 0x4a4440, op: .9, rise: 3, seed: 3 });
    flashEl.style.opacity = (1 - clamp(bt / .3)) * .95;
  }
  camLook(0, 5.5, 14, 0, 6.5, -16, 50);
  applyShake(t, bt > 0 ? 1.1 * (1 - clamp(bt / 1.2)) : .1);
};
S[18] = (t, p) => { // Sandwiches were gone. Forever.
  mood('aftermath'); town(); sets.festival.visible = true; sunAt(0, -16);
  machine.body.visible = false; machine.rubble.visible = true;
  const r = rng(51); for (let i = 0; i < 18; i++) { const s = take(smokeP); const ph = ((t * .35) + r()) % 1; s.position.set((r() - .5) * 8, 1 + ph * 9, -16 + (r() - .5) * 6); const sc = 3 + ph * 5; s.scale.set(sc, sc, 1); s.material.color.setHex(0x5a5550); s.material.opacity = .7 * (1 - ph); }
  // a single lettuce leaf floats down
  const leaf = take(confP); leaf.material = leaf.material; leaf.position.set(Math.sin(t * 2.2) * 1.2, 8 - t * 2.2, -10); leaf.rotation.set(Math.sin(t * 3) * .8, t, Math.PI / 2); leaf.scale.set(3, 2, 1);
  camMove([14, 13, 0, 0, 2.5, -16], [12.5, 12, -2, 0, 2.2, -16], ease(p), 52, 48);
};
S[19] = (t, p) => { // Four thousand hungry people stood there in silence.
  mood('aftermath'); town(); sets.festival.visible = true; sunAt(0, 0);
  machine.body.visible = false; machine.rubble.visible = true;
  for (const [n, x, z] of FAM) { const c = cast[n]; c.show(x, z, Math.PI); c.ex('blank', { soot: true }); }
  const k = cast.kid; k.show(KID[0], KID[1], Math.PI); k.ex('blank', { soot: true });
  showCrowd(t, (c, i) => { c.ex(i % 3 ? 'blank' : 'sad', { soot: true }); c.tilt.position.y = 0; c.root.rotation.y = dazed(c, i); }, 3, 40);
  const tw = take(debrisP); tw.material = mat(0xb08a4a); tw.position.set(lerp(-20, 20, p), 1 + Math.abs(Math.sin(t * 5)) * 1, -2.6); tw.rotation.set(t * 6, 0, -t * 6); tw.scale.setScalar(2.2);
  camMove([0, 8.2, -7.5, 0, 4.5, 10], [0, 7.6, -5.6, 0, 4.5, 10], ease(p), 56, 54);
};
S[20] = (t, p) => { // stomach growled, whispered booyah
  mood('aftermath'); town(); sets.festival.visible = true; sunAt(0, -6);
  machine.body.visible = false; machine.rubble.visible = true;
  const k = cast.kid; k.show(KID[0], KID[1], Math.PI);
  const gr = t > .45 && t < 1.7;
  k.torso.scale.set(1 + (gr ? Math.sin(t * 40) * .03 : 0), 1, 1 + (gr ? Math.sin(t * 40) * .06 : 0));
  if (gr) { const s = textSprite('GRRRR', '#ff9f1c', .38); s.position.set(KID[0] + .9 + Math.sin(t * 50) * .03, 3.9, KID[1] - 1.4); }
  if (t < .45) k.ex('blank', { soot: true }); else if (t < 2.2) { k.ex('sneaky', { soot: true }); k.head.rotation.y = Math.sin((t - .45) * 3.6) * .55; } else { k.ex('whisper', { soot: true }); k.head.rotation.y = 0; k.ra.rotation.x = -1.8; k.ra.rotation.z = .6; }
  k.la.rotation.x = gr ? -.5 : 0;
  for (const [n, x, z] of FAM.slice(0, 1)) { const c = cast[n]; c.show(x, z, Math.PI); c.ex('blank', { soot: true }); }
  showCrowd(t, (c, i) => { c.ex('blank', { soot: true }); c.tilt.position.y = 0; c.root.rotation.y = dazed(c, i); }, 3, 20);
  camMove([1.0, 5.2, -4.8, KID[0], 4.3, KID[1]], [1.2, 5.1, -3.6, KID[0], 4.4, KID[1]], ease(p), 38, 34);
};
S[21] = (t, p) => { // Six nuggets. Right in my hand.
  mood('aftermath'); town(); sets.festival.visible = true; sunAt(0, -6);
  machine.body.visible = false; machine.rubble.visible = true;
  const k = cast.kid; k.show(KID[0], KID[1], Math.PI); P.armsFwd(k, 1, .3); k.ex(t > .3 ? 'awe' : 'whisper', { soot: true });
  const hp = V(KID[0], 4.0, KID[1] - 1.85);
  nugCluster(hp, 6, t - .05, { seed: 8, stagger: .06 });
  sparkle(hp.clone().add(V(0, .3, 0)), (t * 1.3) % 1, { n: 14, spread: 1.8, seed: 7 }); sparkle(hp.clone().add(V(0, .3, 0)), (t * 1.3 + .5) % 1, { n: 10, spread: 1.6, seed: 9 });
  fill.color.setHex(0xffd36b); fill.intensity = 60; fill.position.set(KID[0], 5.5, KID[1] - 3);
  camMove([KID[0] + 1.8, 7.6, KID[1] - 5.4, KID[0], 4.0, KID[1] - 1.6], [KID[0] + 1.0, 6.6, KID[1] - 4.2, KID[0], 4.1, KID[1] - 1.8], ease(p), 40, 34);
};
S[22] = (t, p) => { // Every single head turned.
  mood('aftermath'); town(); sets.festival.visible = true; sunAt(0, 0);
  machine.body.visible = false; machine.rubble.visible = true;
  const k = cast.kid; k.show(KID[0], KID[1], Math.PI); P.armsFwd(k, 1, .3); k.ex('shocked', { soot: true });
  nugCluster(V(KID[0], 4.0, KID[1] - 1.85), 6, 2, { seed: 8 });
  const face = (c, x, z, i, extra = 0) => { const delay = (i % 8) * .05 + Math.floor(i / 8) * .07 + extra; const kk = eout(clamp((t - .12 - delay) / .1)); const tgt = Math.atan2(KID[0] - x, KID[1] - z); c.root.rotation.y = lerp(dazed(c, i), tgt, kk); c.ex(kk > .5 ? 'shocked' : 'blank', { soot: true }); c.tilt.position.y = 0; };
  showCrowd(t, (c, i, x, z) => face(c, x, z, i), 3, 40);
  FAM.forEach(([n, x, z], j) => { const c = cast[n]; c.show(x, z, 0); face(c, x, z, 40 + j, .02); });
  camMove([4.2, 7.2, -4.6, 0, 4.4, 10], [3.8, 7.0, -3.8, 0, 4.4, 10], ease(p), 54, 50);
};
S[23] = (t, p) => { // MAYOR decree
  mood('tense'); town(); sets.festival.visible = true; sunAt(0, -8);
  machine.body.visible = false; machine.rubble.visible = true;
  const m = cast.mayor; m.show(0, -7.6, 0); m.root.position.y = 1.8; m.ex(t < 1.4 ? 'stern' : 'furious', { soot: true });
  P.point(m, eout(clamp((t - 1.3) / .2))); if (t < 1.3) { m.la.rotation.x = -.4; m.la.rotation.z = .2; }
  m.ra.rotation.y = .1;
  if (t > 1.5) { m.tilt.rotation.x = Math.sin(t * 20) * .01; }
  const r = rng(61); for (let i = 0; i < 12; i++) { const s = take(smokeP); const ph = ((t * .3) + r()) % 1; s.position.set((r() - .5) * 12, 1 + ph * 9, -14 + (r() - .5) * 4); const sc = 3 + ph * 5; s.scale.set(sc, sc, 1); s.material.color.setHex(0x3a2a2a); s.material.opacity = .6 * (1 - ph); }
  camMove([-1.5, 2.4, 1.5, 0, 6.6, -7.6], [-.6, 3.6, -2.4, 0, 6.8, -7.6], ease(p), 44, 40, .08);
};
S[24] = (t, p) => { // They came at me with buckets.
  machine.visible = true; machine.body.visible = false; machine.rubble.visible = true; sets.festival.visible = true;
  mood('tense'); town(); sets.festival.visible = true; sunAt(8, 6);
  machine.body.visible = false; machine.rubble.visible = true;
  const k = cast.kid; const kx = 8 + t * 4.5; k.show(kx, 6, Math.PI * .5 - .9); k.ex('scream', { soot: true }); P.run(k, t, 15);
  for (let i = 3; i < 16; i++) { const c = crowd[i]; const r = rng(i * 3); const x = kx - 6 - r() * 9, z = 6 + (r() - .5) * 9; c.show(x, z, Math.PI * .5 + (r() - .5) * .3); P.run(c, t + i, 13); c.ex(i % 2 ? 'furious' : 'angry', { soot: true }); const b = c.prop('bucket', 'R', () => { const b = bucketMesh(); b.position.set(0, .3, .3); return b; }); c.ra.rotation.x = -2.6 + Math.sin(t * 13 + i) * .3; }
  camLook(kx + 6, 6.5, 18, kx - 4, 3.2, 6, 48);
};
S[25] = (t, p) => { // frying pan flew past my head
  machine.visible = true; machine.body.visible = false; machine.rubble.visible = true; sets.festival.visible = true;
  mood('tense'); town(); sets.famhouse.visible = true; sunAt(14, 6);
  machine.body.visible = false; machine.rubble.visible = true; sets.festival.visible = true;
  const k = cast.kid; k.show(14, 6, Math.PI * .5); k.ex(t < .9 ? 'scream' : 'shocked', { soot: true }); k.head.rotation.y = t > .6 ? -.5 : 0;
  // pan flies from behind camera (+x) toward -x
  const pk = clamp((t - .35) / .8); const pan = k.acc.panfly || (k.acc.panfly = (() => { const g = panMesh(); scene.add(g); return g; })()); pan.visible = t > .35 && pk < 1;
  pan.position.set(lerp(20, 4, pk), 5.4, lerp(7.5, 6.2, pk)); pan.rotation.set(0, t * 18, .3);
  // victim
  const v = crowd[3]; v.show(5.8, 6, -Math.PI * .5 + Math.PI); v.ex(t > 1.05 ? 'shocked' : 'furious', { soot: true });
  if (t > 1.05) { const fk = eout(clamp((t - 1.05) / .4)); v.tilt.rotation.z = fk * 1.5; v.root.position.x -= fk * 1.5; const s = textSprite('CLANG!', '#FFD23F', 1.4); s.position.set(5.5, 7.6, 6); }
  const b = v.prop('bucket', 'R', () => { const b = bucketMesh(); b.position.set(0, .3, .3); return b; }); v.ra.rotation.x = -2.4;
  // slow-mo dolly
  camMove([17.8, 5.4, 11.2, 13.2, 4.6, 6], [17.2, 5.3, 11.0, 12.6, 4.6, 6], ease(p), 46, 44);
};
S[26] = (t, p) => { // MOM: Nobody touches my nugget!
  machine.visible = true; machine.body.visible = false; machine.rubble.visible = true; sets.festival.visible = true;
  mood('tense'); town(); sets.famhouse.visible = true; sunAt(16, 6); sets.festival.visible = true; machine.visible = false;
  const m = cast.mom; m.show(16, 6, -Math.PI * .5); m.ex('furious');
  const pan = m.prop('pan', 'R', () => { const p = panMesh(); p.position.set(0, .1, .1); p.rotation.x = Math.PI / 2; return p; });
  m.ra.rotation.x = -2.9 + Math.sin(t * 6) * .1; m.la.rotation.z = .6; m.la.rotation.x = .2;
  m.tilt.rotation.x = -.05;
  // hair whip via head tilt
  m.head.rotation.z = Math.sin(t * 9) * .04;
  camMove([10.6, 4.6, 9.8, 16, 4.6, 6], [11.4, 4.6, 9.0, 16, 4.8, 6], ease(p), 50, 46, -.08);
};
S[27] = (t, p) => { // Dad blocked the door with a lawn chair.
  machine.visible = true; machine.body.visible = false; machine.rubble.visible = true; sets.festival.visible = true;
  mood('tense'); town(); sunAt(20, 6);
  const d = cast.dad; d.show(19, 6, -Math.PI * .5); d.ex('angry');
  const ch = d.prop('chair', 'T', () => { const c = chairMesh(); c.position.set(0, 3.6, 1.4); return c; }); ch.rotation.z = Math.sin(t * 9) * .08;
  P.armsFwd(d, 1, .1); d.tilt.rotation.x = -.05;
  const k = cast.kid; k.show(19.8, 4.2, -Math.PI * .5); k.ex('scream', { soot: true }); k.root.scale.setScalar(1);
  for (let i = 4; i < 12; i++) { const c = crowd[i]; const r = rng(i); c.show(13.5 - r() * 3 + Math.sin(t * 10 + i) * .2, 2 + (i - 4) * 1.3, Math.PI * .5); c.ex('furious', { soot: true }); P.armsFwd(c, 1, -.2); c.tilt.rotation.x = .2; const b = c.prop('bucket', 'R', () => { const b = bucketMesh(); b.position.set(0, .3, .3); return b; }); }
  camMove([11.5, 7.5, -5.5, 16.5, 3.8, 5], [12.2, 7.2, -4.2, 16.5, 4.0, 5], ease(p), 50, 48);
};
S[28] = (t, p) => { // DAD: You laughed at my kid for eleven years!
  machine.visible = true; machine.body.visible = false; machine.rubble.visible = true; sets.festival.visible = true;
  mood('tense'); town(); sunAt(20, 6);
  const d = cast.dad; d.show(19, 6, -Math.PI * .5); d.ex('furious');
  const ch = d.prop('chair', 'T', () => { const c = chairMesh(); c.position.set(0, 3.6, 1.4); return c; }); ch.rotation.z = Math.sin(t * 7) * .05;
  P.armsFwd(d, 1, .1); d.tilt.rotation.x = -.05 + Math.sin(t * 18) * .015;
  const b = cast.bully; b.show(13.6, 6.6, Math.PI * .5); b.ex(t > 1.5 ? 'sad' : 'shocked'); b.head.rotation.x = t > 1.5 ? .25 : 0;
  if (t < 1.4) camMove([13.0, 5.8, 10.2, 19, 3.9, 6], [13.6, 5.8, 9.4, 19, 4.0, 6], ease(seg(t, 0, 1.4)), 40, 38);
  else camMove([17.6, 5.0, 4.0, 13.6, 4.9, 6.6], [17.0, 5.0, 4.6, 13.6, 5.0, 6.6], ease(seg(t, 1.4, 2.3)), 34, 32);
};
S[29] = (t, p) => { // Grandma took out three grown men with her purse.
  machine.visible = true; machine.body.visible = false; machine.rubble.visible = true; sets.festival.visible = true;
  mood('tense'); town(); sunAt(10, 10); sets.festival.visible = true; machine.visible = false;
  const g = cast.gma; g.show(10, 10, Math.PI * .5); g.ex('angry');
  const pu = g.prop('purse', 'R', () => purseMesh());
  const sw = (t * 2.6) % 1; g.ra.rotation.x = -1.4; g.ra.rotation.z = Math.sin(t * 2.6 * Math.PI * 2) * 1.6; g.tilt.rotation.y = Math.sin(t * 2.6 * Math.PI * 2) * .3;
  for (let i = 0; i < 3; i++) {
    const c = crowd[i]; const hit = .45 + i * .55; const z = 10 + (i - 1) * 3.2; c.show(14.5, z, -Math.PI * .5);
    if (t < hit) { c.ex('furious', { soot: true }); P.walk(c, t, 9); c.root.position.x = 14.5 - t * 1.5; }
    else { const k = t - hit; c.ex('shocked', { soot: true }); c.root.position.x = 14.5 - hit * 1.5 + k * 14; c.root.position.y = 6 * k - 9 * k * k + 3 * k; c.root.rotation.z = -k * 8; c.root.rotation.x = k * 3; if (k < .4) { const s = textSprite(['BAM!', 'POW!', 'WHAP!'][i], '#FFD23F', 1.3); s.position.set(12.5, 7, z); } }
  }
  camMove([10, 6, 24, 12, 4.5, 10], [9, 5.8, 22, 12, 4.5, 10], ease(p), 44, 42);
};
S[30] = (t, p) => { // GRANDMA: I've been waiting for this since 1962.
  machine.visible = true; machine.body.visible = false; machine.rubble.visible = true; sets.festival.visible = true;
  mood('tense'); town(); sunAt(10, 10);
  const g = cast.gma; g.show(10, 10, Math.PI * .5); g.ex(t < 1.0 ? 'smug' : 'determined');
  const pu = g.prop('purse', 'R', () => purseMesh());
  g.ra.rotation.x = -.3; g.ra.rotation.z = -.2;
  if (t < 1.0) { g.head.rotation.z = Math.sin(t * 9) * .18; } // neck crack
  g.la.rotation.x = -1.3; g.la.rotation.z = -.4; // adjusting glasses-ish
  if (t > .2 && t < .55) { const s = textSprite('CRACK', '#ffffff', .9); s.position.set(12, 6.2, 9.4); }
  const a = lerp(.75, 1.25, ease(p));
  camLook(10 + Math.sin(a) * 6.2, 4.7, 10 + Math.cos(a) * 6.2, 10, 5.2, 10, 38);
};
S[31] = (t, p) => { // My little sister bit the mayor.
  machine.visible = true; machine.body.visible = false; machine.rubble.visible = true; sets.festival.visible = true;
  mood('tense'); town(); sunAt(4, 8); sets.festival.visible = true; machine.visible = false;
  const m = cast.mayor; m.show(4, 8, 0); m.ex(t < .5 ? 'furious' : 'scream', { soot: true });
  const s = cast.sis; s.show(5.4, 9.3, -Math.PI * .7);
  if (t > .45) { m.root.position.y = Math.abs(Math.sin((t - .45) * 9)) * 1.2; m.root.rotation.y = Math.sin((t - .45) * 7) * .45; m.la.rotation.z = 2.4; m.ra.rotation.z = -2.4; }
  // sister clamps onto mayor's leg — attach relative
  if (t > .45) { s.root.position.set(m.root.position.x + Math.sin(m.root.rotation.y + 1.2) * 1.4, m.root.position.y + .2, m.root.position.z + Math.cos(m.root.rotation.y + 1.2) * 1.4); s.root.rotation.y = m.root.rotation.y + Math.PI + 1.2; P.armsFwd(s, 1, -.3); s.ex('angry'); const tx = textSprite('CHOMP', '#ff5d5d', 1.2); tx.position.set(5, 7.5, 8.5); }
  else { s.ex('determined'); P.run(s, t, 14); s.root.position.x = 8 - t * 6; }
  camMove([4, 4.5, 18, 4.5, 3.8, 8], [4, 4.2, 16.5, 4.5, 3.8, 8], ease(p), 44, 40);
};
S[32] = (t, p) => { // LITTLE SISTER: ...booyah.
  machine.visible = true; machine.body.visible = false; machine.rubble.visible = true; sets.festival.visible = true;
  mood('tense'); town(); sunAt(4, 8);
  const s = cast.sis; s.show(4, 8, 0); s.ex(t < .8 ? 'chew' : 'deadpan'); s.head.rotation.z = .08;
  camLook(4, 3.6, 11.2, 4, 3.75, 8, 34);
};
S[33] = (t, p) => { // Now my family owns the only restaurant in town.
  mood('day'); town(false); sets.restaurant.visible = true; sunAt(0, -10);
  const fam = [['dad', -5.4, -8.4], ['mom', -2.4, -8.0], ['kid', .6, -7.8], ['gma', 3.6, -8.0], ['sis', 6.0, -7.6]];
  for (const [n, x, z] of fam) { const c = cast[n]; c.show(x, z, 0); c.ex(n === 'kid' ? 'smug' : 'happy'); c.la.rotation.x = -1.0; c.ra.rotation.x = -1.0; c.la.rotation.z = -.75; c.ra.rotation.z = .75; c.prop('apron', 'T', () => { const a = plane(1.5, 1.6, apronDecal, { transparent: true }); a.position.set(0, 2.85, .53); return a; }); }
  const d = cast.dog; d.show(-8.2, -7.4, .3); d.tail.rotation.y = Math.sin(t * 20) * .6;
  sparkle(V(0, 14, -16), (t * .9) % 1, { n: 14, spread: 8, seed: 3, size: 1.2 });
  camMove([0, 20, 18, 0, 9, -14], [0, 7.6, 10, 0, 5.6, -12], ease(p), 50, 50);
};
S[34] = (t, p) => { // It's called Nugget Kid.
  mood('day'); town(false); sets.restaurant.visible = true; sunAt(0, -10);
  sets.rsign.material.emissiveIntensity = t > .3 ? (t < .6 ? (Math.floor(t * 30) % 2 ? .9 : .1) : .7) : .05;
  sets.bigNug.rotation.y = t * 1.5; sets.bigNug.position.y = 15.6 + Math.sin(t * 4) * .3;
  sparkle(V(0, 14, -16.5), (t * 1.2) % 1, { n: 16, spread: 9, seed: 13, size: 1.3 }); sparkle(V(7.4, 15.6, -16.2), (t * 1.2 + .5) % 1, { n: 10, spread: 4, seed: 17, size: 1.0 });
  camMove([-2.5, 9.5, 6, 0, 14, -17], [-1.5, 11, 2.5, 0, 14.2, -17], ease(p), 50, 46);
};
S[35] = (t, p) => { // The line goes around the block.
  mood('day'); town(false); sets.restaurant.visible = true; sunAt(0, 0);
  const R = 14;
  for (let i = 3; i < 40; i++) { const c = crowd[i]; const s = (i - 3) * 2.35 + (t * .6) % 2.35 * 0; let x, z, ry; if (s < 8) { x = 0; z = -8.2 + s; ry = Math.PI; } else { const th = (s - 8) / R; x = R * Math.sin(th); z = (-.2 + R) - R * Math.cos(th); ry = Math.atan2(-Math.cos(th), -Math.sin(th)); } c.show(x, z, ry); P.idle(c, t + i); c.ex(i % 4 ? 'hopeful' : 'pleading'); }
  const m = cast.mayor; m.show(0, -8.4, Math.PI);
  const k = cast.kid; k.show(0, -11.7, 0);
  camLook(lerp(-30, -24, ease(p)), lerp(44, 50, ease(p)), lerp(34, 30, ease(p)), 1, 0, 4, 50);
};
S[36] = (t, p) => { // MAYOR: Can I get sauce this time?
  mood('day'); town(false); sets.restaurant.visible = true; sunAt(0, -10);
  const m = cast.mayor; m.show(-.8, -8.3, Math.PI - .6); m.ex('pleading', { bandage: true }); m.la.rotation.x = -.7; m.ra.rotation.x = -.7; m.la.rotation.z = -.4; m.ra.rotation.z = .4; m.head.rotation.z = Math.sin(t * 2.5) * .08;
  const k = cast.kid; k.show(.6, -11.7, -.1); k.ex('deadpan'); k.la.rotation.x = -.5; k.ra.rotation.x = -.5;
  for (let i = 3; i < 8; i++) { const c = crowd[i]; c.show(-.8 + (i % 2) * .6, -8.3 + (i - 2) * 2.4, Math.PI); P.idle(c, t + i); c.ex('hopeful'); }
  camMove([3.4, 5.9, -10.5, -.6, 4.8, -8.0], [3.1, 5.8, -10.3, -.6, 4.9, -8.0], ease(p), 42, 39);
};
S[37] = (t, p) => { // No.
  mood('day'); town(false); sets.restaurant.visible = true; sunAt(0, -10);
  const k = cast.kid; k.show(.6, -11.7, 0); k.ex('deadpan');
  k.prop('apron', 'T', () => { const a = plane(1.5, 1.6, apronDecal, { transparent: true }); a.position.set(0, 2.85, .53); return a; });
  const sk = ein(clamp((t - .9) / .16)); sets.shutter.scale.y = Math.max(.001, sk);
  k.ra.rotation.x = t > .7 && t < 1.05 ? -2.9 : 0;
  if (t > .95 && t < 1.4) { const s = textSprite('SLAM', '#FFD23F', 1.3); s.position.set(2.2, 6.4, -9.1); }
  camLook(.6, 5.3, -4.6, .6, 4.5, -11.7, 38);
  if (t > .9) applyShake(t, .25 * (1 - clamp((t - .9) / .35)));
};
S.end = (t, p) => { endEl.style.display = 'flex'; capEl.style.display = 'none'; tagEl.style.display = 'none'; const k = back(clamp(t / .35)); endEl.firstChild.style.transform = `scale(${k}) rotate(${Math.sin(t * 3) * 6}deg)`; };

// ---------- frame ----------
window.SHOTS = SHOTS; window.TOTAL = TOTAL;
window.renderAt = (time) => {
  resetWorld();
  let s = SHOTS[SHOTS.length - 1];
  for (const sh of SHOTS) if (time >= sh.t0 && time < sh.t0 + sh.d) { s = sh; break; }
  const lt = time - s.t0, p = clamp(lt / s.d);
  S[s.id](lt, p, s);
  if (s.text) captions(s, lt); else { capEl.innerHTML = ''; tagEl.style.display = 'none'; }
  renderer.render(scene, camera);
  return s.id;
};
await document.fonts.load(`80px ${FONT}`);
// rebuild text textures after font load
window.ready = true;
