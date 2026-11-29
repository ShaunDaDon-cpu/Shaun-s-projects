// Usage:
//   node render.mjs stills 1.2 5.0 ...          -> out/still_<t>.jpg (quick checks)
//   node render.mjs frames <start> <end> [fps]   -> frames/%05d.jpg for frame indices [start, end)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.dirname(fileURLToPath(import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const [mode, ...args] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${port}/index.html`);
await page.waitForFunction(() => window.ready === true || window.__err, null, { timeout: 120000 }).catch(() => {});
if (errors.length) { console.error('PAGE ERRORS:\n' + errors.join('\n')); }
const total = await page.evaluate(() => window.TOTAL);

async function shot(t, file) {
  await page.evaluate(t => window.renderAt(t), t);
  await page.screenshot({ path: file, type: 'jpeg', quality: 93 });
}
if (mode === 'stills') {
  fs.mkdirSync(path.join(root, 'out'), { recursive: true });
  for (const a of args) { const t0 = Date.now(); await shot(+a, path.join(root, 'out', `still_${a}.jpg`)); console.log(a, Date.now() - t0, 'ms'); }
} else if (mode === 'frames') {
  const start = +args[0], fps = +(args[2] ?? 60), end = Math.min(+args[1], Math.ceil(total * fps));
  fs.mkdirSync(path.join(root, 'frames'), { recursive: true });
  const t0 = Date.now();
  for (let f = start; f < end; f++) {
    const file = path.join(root, 'frames', String(f).padStart(5, '0') + '.jpg');
    if (fs.existsSync(file)) continue;
    await shot(f / fps, file);
    if (f % 120 === 0) console.log(`frame ${f}/${end} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  console.log('done', start, end);
} else if (mode === 'total') { console.log(total); }
if (errors.length) console.error('ERRORS:', errors.slice(0, 5).join('\n'));
await browser.close(); server.close();
