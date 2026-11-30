"""Re-render selected shots and splice them into an existing render.
usage: python3 splice.py <base.mp4> <out.mp4> <shot ids comma-separated>"""
import json, subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor
base, out, ids = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(',')]
tm = json.load(open('build/timing.json')); FPS = 60; N = round(tm['total'] * FPS)
rng = sorted((round(s['start'] * FPS), round((s['start'] + s['dur']) * FPS)) for s in tm['shots'] if s['id'] in ids)
def job(r):
    p = f'build/fix_{r[0]}.mp4'
    subprocess.run(['node', 'render.js', 'range', str(FPS), f'{r[0]}:{r[1]}', p, '0.75'], check=True); return p
with ThreadPoolExecutor(3) as ex: parts = list(ex.map(job, rng))
inputs, filt, labels, cur = ['-i', base], [], [], 0
for k, (r, p) in enumerate(zip(rng, parts)):
    if r[0] > cur: filt.append(f'[0:v]trim=start_frame={cur}:end_frame={r[0]},setpts=PTS-STARTPTS[g{k}]'); labels.append(f'[g{k}]')
    inputs += ['-i', p]; filt.append(f'[{k + 1}:v]setpts=PTS-STARTPTS[f{k}]'); labels.append(f'[f{k}]'); cur = r[1]
if cur < N: filt.append(f'[0:v]trim=start_frame={cur},setpts=PTS-STARTPTS[tail]'); labels.append('[tail]')
filt.append(''.join(labels) + f'concat=n={len(labels)}:v=1[v]')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', ';'.join(filt), '-map', '[v]', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', str(FPS), out], check=True)
print('spliced', rng)
