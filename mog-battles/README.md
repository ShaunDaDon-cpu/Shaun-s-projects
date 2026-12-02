# Mog Battles

Roblox-style animated short, 1080×1920, 60fps (~82s). Built with the same engine as `roblox-film/`.

- Script: `script.md` (and `roblox-film/mog-script.json` for timing and voices)
- Shots: `roblox-film/src/mog.js` (36 shots, arena / cafeteria / barber shop sets, the cat)
- Soundtrack and SFX: `roblox-film/mog_music.py`
- Characters: `marlax.png`, `marlax-expressions.png`

## Rebuild (from `roblox-film/`)
```bash
FILM=mog python3 voices.py path/to/en_US-libritts_r-medium.onnx   # placeholder voices + timing
FILM=mog python3 mog_music.py                                       # soundtrack + mix
FILM=mog node render.js video 60 3 build/mog/video.mp4 0.75
ffmpeg -i build/mog/video.mp4 -i build/mog/mix.wav -c:v copy -c:a aac -shortest ../mog-battles/mog-battles.mp4
```
To use recorded voices instead, run `import_vo.py` with build/vo set to `build/mog/vo`, then
`FILM=mog python3 voices.py --timing-only`, the music step and the render.

build/mog/sun_clip.wav is the user-supplied reference audio for shot 5 (kept out of git).
