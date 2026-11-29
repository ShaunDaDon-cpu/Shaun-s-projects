# Winter Sleep — "In My Town" #4

An 88-second vertical (1080×1920, 60 fps) animated short in a blocky, R6-style look, with burned-in captions and an original synthesized soundtrack.

**Logline:** In my town, grown-ups sleep all winter, so the kids run everything — until we find out where the grown-ups actually go.

## Output

- `winter-sleep.mp4` — final film (H.264 + AAC, 1080×1920, 60 fps, ~88 s)

## How it's made

Everything is generated from code — no external art, music, or voice assets.

| Part | File | What it does |
|---|---|---|
| Characters & props | `src/lib.js` | Blocky R6 rig (head/torso/arms/legs), canvas-drawn expressive faces (13 expressions, blinking, talking mouths), hair, hats, outfits, props |
| Sets | `src/sets.js` | Snowy town, operating room, mayor's office, candy shop/bank, bedroom, basement + elevator, underground resort, Grandma's living room |
| Film | `src/main.js` | Cast, 36 shots (blocking, animation, camera moves, lighting presets), word-by-word captions with speaker tags, compositing, end card |
| Renderer | `tools/render.js` | Headless Chromium renders frames deterministically (frame → image) and pipes them to ffmpeg |
| Soundtrack | `tools/score.py` | Original score + SFX synthesized with numpy/scipy, cue-timed to the shot list |
| Preview | `tools/stills.js` | Renders still frames at chosen timestamps for checking |

### Score cues
Kid Town (bouncy marimba, 120 BPM) → music-box lullaby → spring flourish → A-minor mystery with timpani build → elevator DING into a steel-drum lounge → record scratch → sad drop → Grandma's sting → slow-mo taiko + choir into a march → cold oompah → tropical reprise and button.

## Rebuild

```bash
npm install
python3 -m http.server 8123 &            # serve repo root
node tools/stills.js out/ 1.0 23.8 53.5   # optional preview stills
# render (split across workers)
node tools/render.js 0 1320 build/seg0.mp4 & node tools/render.js 1320 2640 build/seg1.mp4 &
node tools/render.js 2640 3960 build/seg2.mp4 & node tools/render.js 3960 5280 build/seg3.mp4 & wait
pip install numpy scipy && python3 tools/score.py build/score.wav
printf "file 'seg%d.mp4'\n" 0 1 2 3 > build/list.txt
ffmpeg -f concat -safe 0 -i build/list.txt -i build/score.wav -c:v copy \
  -af "highpass=f=30,loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -shortest -movflags +faststart winter-sleep.mp4
```

Rendering uses software WebGL (SwiftShader); expect ~1.5 s per frame per worker.
