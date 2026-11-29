// usage: node tools/render.js startFrame endFrame(exclusive) out.mp4
const { chromium } = require('playwright'); const { spawn } = require('child_process');
(async () => {
  const [a, b, out] = process.argv.slice(2); const A = +a, B = +b;
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', '60', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await br.newPage({ viewport: { width: 400, height: 700 } });
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('http://localhost:8123/src/film.html');
  await p.waitForFunction('window.ready||window.loadError', null, { timeout: 120000 });
  const t0 = Date.now();
  for (let f = A; f < B; f++) {
    const d = await p.evaluate(f => window.renderFrame(f, 0.95), f);
    const buf = Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - A) % 120 === 0) console.log(`[${out}] frame ${f}/${B} ${((Date.now() - t0) / 1000 / Math.max(1, f - A)).toFixed(2)}s/f`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await br.close();
  console.log(`[${out}] done in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
})();
