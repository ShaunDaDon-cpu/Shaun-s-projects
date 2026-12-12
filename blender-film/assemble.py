"""Turn the rendered stills into the finished video: hard cuts timed to the narration,
two-line captions with the spoken word highlighted, and the narration/SFX mix.

usage: python3 assemble.py RENDER_DIR TIMELINE.json MIX.wav OUT.mp4 [--fps 30] [--font path.ttf|woff]
Each panel in panels.py starts at its line's shotStart, or at the start of word `at` of that line,
and holds until the next panel starts.
"""
import argparse, json, re, subprocess, sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from panels import PANELS

W, H = 1080, 1920


def panel_starts(tl):
    lines = tl['lines']; st = []
    for p in PANELS:
        l = lines[p['line'] - 1]
        if p.get('at') is None:
            st.append(0.0 if p['line'] == 1 else l['shotStart'])
        else:
            st.append(max(l['shotStart'], l['words'][p['at']][1] - 0.04))
    return st


def build_chunks(tl):
    ch = []
    for li, l in enumerate(tl['lines']):
        cur = []
        def flush():
            nonlocal cur
            if cur: ch.append({'ws': cur, 'li': li})
            cur = []
        for w in l['words']:
            ln = sum(len(x[0]) + 1 for x in cur)
            if len(cur) >= 5 or ln + len(w[0]) > 26: flush()
            cur.append(w)
            if re.search(r'[.?!]$', w[0]) and len(cur) >= 2: flush()
        flush()
    for i, c in enumerate(ch):
        n = ch[i + 1] if i + 1 < len(ch) else None
        c['t0'] = c['ws'][0][1] - 0.05; last = c['ws'][-1][2]
        if n and n['li'] == c['li']: c['t1'] = n['ws'][0][1] - 0.05
        else: c['t1'] = min(last + 0.6, n['ws'][0][1] - 0.05) if n else last + 0.6
    return ch


def draw_caption(img, ch, act, font, size=78):
    words = [re.sub(r'["“”]', '', w[0]).upper() for w in ch['ws']]
    split, best = len(words), 1e9
    if len(' '.join(words)) > 14 and len(words) > 2:
        for k in range(1, len(words)):
            d = abs(len(' '.join(words[:k])) - len(' '.join(words[k:])))
            if d < best: best, split = d, k
    rows = [r for r in (words[:split], words[split:]) if r]
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0)); shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer); ds = ImageDraw.Draw(shadow)
    sp = d.textlength(' ', font=font); lh = size * 1.12; y0 = H * 0.7 - (len(rows) - 1) * lh / 2; idx = 0
    for ri, r in enumerate(rows):
        ws = [d.textlength(w, font=font) for w in r]; tw = sum(ws) + sp * (len(r) - 1)
        x = W / 2 - tw / 2; y = y0 + ri * lh
        for wi, w in enumerate(r):
            on = idx == act
            if on:
                d.rounded_rectangle((x - 10, y - size * 0.56 - 4, x + ws[wi] + 10, y + size * 0.56 + 4), 8, fill=(224, 36, 27, 255))
            else:
                ds.text((x, y + 3), w, font=font, anchor='lm', fill=(0, 0, 0, 220))
                d.text((x, y), w, font=font, anchor='lm', fill=(0, 0, 0, 190), stroke_width=4, stroke_fill=(0, 0, 0, 190))
            d.text((x, y), w, font=font, anchor='lm', fill=(255, 255, 255, 255))
            x += ws[wi] + sp; idx += 1
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(6)))
    img.alpha_composite(layer)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('renders'); ap.add_argument('timeline'); ap.add_argument('mix'); ap.add_argument('out')
    ap.add_argument('--fps', type=int, default=30)
    ap.add_argument('--font', default=os.path.join(os.path.dirname(__file__), 'fonts', 'Oswald-Bold.woff'))
    a = ap.parse_args()
    tl = json.load(open(a.timeline)); total = tl['total']
    starts = panel_starts(tl); chunks = build_chunks(tl)
    font = ImageFont.truetype(a.font, 78)
    pics = [os.path.join(a.renders, f'p{i + 1:03d}.png') for i in range(len(PANELS))]
    base_cache = {}; frame_cache = {}
    ff = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(a.fps), '-i', '-',
                           '-i', a.mix, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
                           '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', a.out], stdin=subprocess.PIPE)
    n = int(total * a.fps) + 1
    for f in range(n):
        t = f / a.fps
        pi = max(i for i, s in enumerate(starts) if s <= t + 1e-6) if t >= starts[0] else 0
        ci = next((i for i, c in enumerate(chunks) if c['t0'] <= t < c['t1']), None)
        act = -1
        if ci is not None:
            for i, w in enumerate(chunks[ci]['ws']):
                if t >= w[1] - 0.03: act = i
        key = (pi, ci, act)
        if key not in frame_cache:
            if pi not in base_cache:
                base_cache[pi] = Image.open(pics[pi]).convert('RGBA').resize((W, H), Image.LANCZOS)
            img = base_cache[pi].copy()
            if ci is not None: draw_caption(img, chunks[ci], act, font)
            frame_cache.clear(); frame_cache[key] = img.convert('RGB').tobytes()
        ff.stdin.write(frame_cache[key])
    ff.stdin.close(); ff.wait()
    print('wrote', a.out, round(total, 2), 's,', len(PANELS), 'pictures')


if __name__ == '__main__':
    main()
