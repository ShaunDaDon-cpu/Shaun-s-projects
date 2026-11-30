# Pay With Your Hours: Roblox-style animated short

A 1080x1920, 60fps vertical film (~83s) built entirely in code: blocky R6 characters in three.js,
TTS voices (Piper), an original synthesized soundtrack + SFX, word-timed captions.

## Rebuild
```bash
npm install                      # three + fonts
pip install piper-tts faster-whisper numpy
# Piper voice: en_US-libritts_r-medium.onnx (+ .json) from huggingface.co/rhasspy/piper-voices
python3 voices.py path/to/en_US-libritts_r-medium.onnx   # voice lines + build/timing.json
python3 music.py                                          # soundtrack + SFX + mix -> build/mix.wav
node render.js stills 3.0,12.4 build/stills             # preview frames
node render.js video 60 3 build/video.mp4 0.75          # full render (3 workers, 3D at 0.75 scale)
ffmpeg -i build/video.mp4 -i build/mix.wav -c:v copy -c:a aac -b:a 192k -shortest pay-with-your-hours.mp4
```

## Files
- `script.json` – lines, speakers, highlighted caption words, per-shot padding
- `src/kit.js` – R6 character rig, expressive faces, props
- `src/world.js` – town, Time Mart, home, workshop sets
- `src/film.js` – all 35 shots (camera, acting, overlays) and caption renderer
- `voices.py`, `music.py`, `render.js` – audio, music, frame pipeline
