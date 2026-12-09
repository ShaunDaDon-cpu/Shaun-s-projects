// usage: node preview.mjs out_dir t1 t2 ...   (or "shots" to grab mid of each shot)
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright'); import fs from 'fs'; import { serve } from './serve.mjs';
const [out, ...ts] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const srv = await serve(8765 + Math.floor(Math.random() * 1000));
const port = srv.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 540, height: 960 } });
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('PAGE', m.type(), m.text()); });
p.on('pageerror', (e) => console.log('PAGEERR', e.message));
await p.goto(`http://localhost:${port}/`);
await p.waitForFunction(() => window.READY || window.ERR, null, { timeout: 120000 });
const err = await p.evaluate(() => window.ERR); if (err) { console.log(err); process.exit(1); }
let times = ts.map(Number);
if (ts[0] === 'shots') { const S = await p.evaluate(() => window.SHOTS); times = S.flatMap((s) => [s.start + 0.15, (s.start + s.end) / 2, s.end - 0.1]); fs.writeFileSync(out + '/shots.json', JSON.stringify(S, null, 1)); }
for (const t of times) { const t0 = Date.now(); const d = await p.evaluate((t) => window.renderTime(t), t); fs.writeFileSync(`${out}/t${t.toFixed(2).padStart(6, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log(t.toFixed(2), Date.now() - t0, 'ms'); }
fs.writeFileSync(out + '/events.json', JSON.stringify(await p.evaluate(() => window.EVENTS), null, 0));
console.log('TOTAL', await p.evaluate(() => window.TOTAL));
await b.close(); srv.close();
