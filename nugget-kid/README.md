# Nugget Kid — Roblox-style animated short

80-second vertical film (1080x1920, 60fps) built entirely in code:

- `timeline.js` — the 37 caption lines, speaker tags and shot durations (single source of timing)
- `main.js` — Three.js scene: blocky R6-style characters with drawn expression faces, sets
  (town plaza, school, bedroom, festival, restaurant), props, effects, and one function per shot
  with its own camera move
- `index.html` — page with the WebGL canvas plus the word-by-word caption overlay and end card
- `render.mjs` — headless Chromium renderer (`node render.mjs frames 0 999999 60`, or `stills <t>...`)
- `music.py` — original score and sound effects synthesized with numpy, cued to the timeline
  (`node -e "..."` exports `timeline.json` first; see build steps)

## Build

```bash
npm install                      # three, @fontsource/lilita-one (playwright must be available)
node -e "import('./timeline.js').then(({SHOTS,TOTAL})=>require('fs').writeFileSync('timeline.json',JSON.stringify({shots:SHOTS,total:TOTAL})))"
python3 music.py                 # -> soundtrack.wav
node render.mjs frames 0 999999 60   # -> frames/00000.jpg ...
ffmpeg -framerate 60 -i frames/%05d.jpg -i soundtrack.wav -c:v libx264 -preset slow -crf 18 \
  -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart nugget_kid.mp4
```
