"""Re-render selected shots and splice them into an existing render (low memory: one piece at a time).
usage: python3 splice.py <base.mp4> <out.mp4> <shot ids comma-separated>"""
import json, subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor
base, out, ids = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(',')]
FILM = os.environ.get('FILM', '')
BD = os.path.join('build', FILM) if FILM else 'build'
tm = json.load(open(os.path.join(BD, 'timing.json'))); FPS = 60; N = round(tm['total'] * FPS)
rng = sorted((round(s['start'] * FPS), round((s['start'] + s['dur']) * FPS)) for s in tm['shots'] if s['id'] in ids)
ENC = ['-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', str(FPS)]
def job(r):
    p = os.path.join(BD, f'fix_{r[0]}.mp4')
    if not os.path.exists(p):  # reuse a shot rendered by an interrupted run
        subprocess.run(['node', 'render.js', 'range', str(FPS), f'{r[0]}:{r[1]}', p + '.tmp.mp4', '0.75'], check=True)
        os.replace(p + '.tmp.mp4', p)
    return p
with ThreadPoolExecutor(3) as ex: parts = list(ex.map(job, rng))
pieces, cur, k = [], 0, 0
def cut(a, b):
    global k
    p = os.path.join(BD, f'gap_{k}.mp4'); k += 1
    vf = f'trim=start_frame={a}' + (f':end_frame={b}' if b else '') + ',setpts=PTS-STARTPTS'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', base, '-vf', vf, '-an', *ENC, p], check=True); return p
for r, p in zip(rng, parts):
    if r[0] > cur: pieces.append(cut(cur, r[0]))
    pieces.append(p); cur = r[1]
if cur < N: pieces.append(cut(cur, None))
with open(os.path.join(BD, 'concat.txt'), 'w') as f: f.write(''.join(f"file '{os.path.basename(x)}'\n" for x in pieces))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', os.path.join(BD, 'concat.txt'), '-c', 'copy', out], check=True)
for x in pieces:
    if os.path.basename(x).startswith('gap_'): os.remove(x)
os.remove(os.path.join(BD, 'concat.txt'))
print('spliced', rng)
