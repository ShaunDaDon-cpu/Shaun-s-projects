import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright'); import fs from 'fs'; import { serve } from './serve.mjs';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const srv = await serve(9100 + Math.floor(Math.random() * 500)); const port = srv.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
await p.goto(`http://localhost:${port}/web/models.html${process.argv[3] || ""}`); await p.waitForFunction(() => window.READY || window.ERR, null, { timeout: 120000 });
const err = await p.evaluate(() => window.ERR); if (err) { console.log(err); process.exit(1); }
const n = await p.evaluate(() => window.N);
for (let i = 0; i < n; i++) { const d = await p.evaluate((i) => window.sheet(i), i); fs.writeFileSync(`${out}/models_${i + 1}.png`, Buffer.from(d.split(',')[1], 'base64')); console.log('sheet', i + 1); }
await b.close(); srv.close();
