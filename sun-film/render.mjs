// node render.mjs workers outdir
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'fs'; import { spawn } from 'child_process'; import { serve } from './serve.mjs';
const N = +process.argv[2] || 3, out = process.argv[3], FPS = +process.argv[4] || 60; fs.mkdirSync(out, { recursive: true });
const srv = await serve(8800); const url = 'http://localhost:8800/';
const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const b = await launch();
const p0 = await b.newPage(); await p0.goto(url); await p0.waitForFunction(() => window.READY || window.ERR, null, { timeout: 120000 });
const TOTAL = await p0.evaluate(() => window.TOTAL); fs.writeFileSync(out + '/events.json', JSON.stringify(await p0.evaluate(() => window.EVENTS))); await p0.close();
const frames = Math.ceil(TOTAL * FPS); console.log('frames', frames);
const per = Math.ceil(frames / N);
async function worker(w) {
  const a = w * per, z = Math.min(frames, a + per);
  const bw = await launch(); const p = await bw.newPage(); await p.goto(url); await p.waitForFunction(() => window.READY, null, { timeout: 120000 });
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', `${out}/seg${w}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let i = a; i < z; i++) {
    const d = await p.evaluate((t) => window.renderTime(t), i / FPS);
    const buf = Buffer.from(d.split(',')[1], 'base64');
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if ((i - a) % 120 === 0) console.log(`w${w} ${i - a}/${z - a} ${((Date.now() - t0) / Math.max(1, i - a)).toFixed(0)}ms/f`);
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await bw.close();
}
await Promise.all(Array.from({ length: N }, (_, w) => worker(w)));
fs.writeFileSync(out + '/list.txt', Array.from({ length: N }, (_, w) => `file 'seg${w}.mp4'`).join('\n'));
await b.close(); srv.close(); console.log('DONE');
