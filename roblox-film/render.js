// usage: node render.js stills <t1,t2,...> <outdir>   |   node render.js video <fps> <workers> <out.mp4> [rs]
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { chromium } = require('playwright');
const ROOT = __dirname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };
function serve() {
  return new Promise((res) => {
    const s = http.createServer((q, r) => {
      const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
    }).listen(0, () => res(s));
  });
}
async function page(browser, port, rs) {
  const pg = await browser.newPage({ viewport: { width: 400, height: 700 } });
  pg.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  pg.on('pageerror', (e) => console.error('[pageerror]', e.message));
  await pg.goto(`http://localhost:${port}/index.html?rs=${rs}&film=${process.env.FILM || ''}`);
  await pg.waitForFunction('window.ready === true', null, { timeout: 120000 });
  return pg;
}
const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
(async () => {
  const [mode, a, b, c, d] = process.argv.slice(2);
  const srv = await serve(); const port = srv.address().port;
  if (mode === 'stills') {
    const browser = await launch(); const pg = await page(browser, port, d || 0.75);
    fs.mkdirSync(b, { recursive: true });
    for (const t of a.split(',').map(Number)) {
      const t0 = Date.now();
      const url = await pg.evaluate((tt) => window.frameJPEG(tt, 0.85), t);
      fs.writeFileSync(path.join(b, `s_${t.toFixed(2)}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
      console.log(t, Date.now() - t0, 'ms');
    }
    await browser.close(); srv.close(); return;
  }
  if (mode === 'range') { // node render.js range <fps> <f0:f1> <out.mp4> [rs]
    const fps = +a, [f0, f1] = b.split(':').map(Number);
    const browser = await launch(); const pg = await page(browser, port, d || 0.75);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p', c], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let f = f0; f < f1; f++) { const url = await pg.evaluate((tt) => window.frameJPEG(tt, 0.93), f / fps); if (!ff.stdin.write(Buffer.from(url.split(',')[1], 'base64'))) await new Promise((r) => ff.stdin.once('drain', r)); }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await browser.close(); srv.close(); return;
  }
  // video: split frames across workers, each encodes its own segment
  const fps = +a, workers = +b, out = c, rs = d || 0.75;
  const browser0 = await launch(); const p0 = await page(browser0, port, rs); const total = await p0.evaluate(() => window.TOTAL); await browser0.close();
  const N = Math.ceil(total * fps); const per = Math.ceil(N / workers);
  const segDir = path.join(ROOT, 'build', process.env.FILM || '', 'segs'); fs.mkdirSync(segDir, { recursive: true });
  const t0 = Date.now(); let done = 0;
  await Promise.all(Array.from({ length: workers }, async (_, wi) => {
    const f0 = wi * per, f1 = Math.min(N, f0 + per);
    const browser = await launch(); const pg = await page(browser, port, rs);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(fps), path.join(segDir, `seg${wi}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let f = f0; f < f1; f++) {
      const url = await pg.evaluate((tt) => window.frameJPEG(tt, 0.93), f / fps);
      const buf = Buffer.from(url.split(',')[1], 'base64');
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      done++;
      if (done % 120 === 0) { const el = (Date.now() - t0) / 1000; console.log(`${done}/${N} frames, ${el.toFixed(0)}s elapsed, eta ${(el / done * (N - done)).toFixed(0)}s`); }
    }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await browser.close();
  }));
  fs.writeFileSync(path.join(segDir, 'list.txt'), Array.from({ length: workers }, (_, i) => `file 'seg${i}.mp4'`).join('\n'));
  await new Promise((r) => spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(segDir, 'list.txt'), '-c', 'copy', out], { stdio: 'inherit' }).on('close', r));
  console.log('video done', ((Date.now() - t0) / 1000).toFixed(0), 's');
  srv.close();
})();
