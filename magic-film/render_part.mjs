// node render_part.mjs workers outdir fps   -> renders only frames in city (poor/rich) shots as JPEGs named by frame index
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'fs'; import { serve } from './serve.mjs';
const N = +process.argv[2] || 4, out = process.argv[3], FPS = +process.argv[4] || 30; fs.mkdirSync(out, { recursive: true });
const srv = await serve(8810); const url = 'http://localhost:8810/';
const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const b = await launch(); const p0 = await b.newPage(); await p0.goto(url); await p0.waitForFunction(() => window.READY || window.ERR, null, { timeout: 120000 });
const { TOTAL, SHOTS, EVENTS } = await p0.evaluate(() => ({ TOTAL: window.TOTAL, SHOTS: window.SHOTS, EVENTS: window.EVENTS }));
fs.writeFileSync(out + '/events.json', JSON.stringify(EVENTS)); fs.writeFileSync(out + '/shots.json', JSON.stringify(SHOTS)); await b.close();
const all = Math.ceil(TOTAL * FPS); const todo = [];
for (let i = 0; i < all; i++) { const t = i / FPS; const s = SHOTS.filter((x) => t >= x.start).pop() || SHOTS[0]; const T0 = +process.env.T0, T1 = +process.env.T1; if (process.env.SET ? s.set === process.env.SET : T0 >= 0 ? (t >= T0 && t < T1) : (s.set === 'poor' || s.set === 'rich')) todo.push(i); }
console.log('frames total', all, 'to render', todo.length); fs.writeFileSync(out + '/total.txt', String(all));
async function worker(w) {
  const bw = await launch(); const p = await bw.newPage(); await p.goto(url); await p.waitForFunction(() => window.READY, null, { timeout: 120000 });
  for (let j = w; j < todo.length; j += N) { const i = todo[j]; const d = await p.evaluate((t) => window.renderTime(t), i / FPS); fs.writeFileSync(`${out}/f${String(i).padStart(5, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); if (j % 200 === w) console.log(`w${w} ${j}/${todo.length}`); }
  await bw.close();
}
await Promise.all(Array.from({ length: N }, (_, w) => worker(w))); srv.close(); console.log('DONE');
