# Bedtime Monster: Blender still-picture version

A narrated 3D cartoon made entirely from static rendered pictures with hard cuts.
Every script here is plain Blender Python: it builds the rooms, the characters, poses them,
places the camera and renders one PNG per storyboard panel.

## Files
- `bmf/character.py` – stylized cartoon person (round head, smooth skin, simple clothes,
  hands with fingers). `pose()` sets joint angles, `expr()` rebuilds the face
  (brows, eyes, mouth, sweat, bags) for each picture.
- `bmf/sets.py` – the brother's room (with hallway) and the sister's room.
- `bmf/props.py` – teddy, cat, clocks, sock, goldfish, plushies.
- `cast.py` – the two characters' looks (colours, hair, hood).
- `panels.py` – the storyboard: one entry per picture with the narration line, the word it
  cuts on, the camera and each character's position, pose and expression.
- `film.py` – builds everything and renders the panels.
- `make_textures.py` – makes the wallpaper, floor, poster and rug textures in `tex/`.
- `assemble.py` – turns the pictures into the video: timed cuts, captions, narration mix.

## Run
With Blender installed:

    python3 make_textures.py
    blender -b -P film.py -- --samples 64 --out renders
    blender -b -P film.py -- --samples 8 --res 270x480 --only 5,9,12 --out preview

Or with the `bpy` pip module (`pip install bpy`): `python film.py --samples 64 --out renders`.
Add `--save-blend scene.blend` to save the scene and open it in Blender.

Then build the video (needs ffmpeg and Pillow):

    python3 assemble.py renders ../sisters-film/timeline.json mix.wav bedtime-monster-3d.mp4

`timeline.json` holds when each narration word is spoken, `mix.wav` the narration with music and
sound effects (both from `../sisters-film`).

## Adding or changing a picture
Edit the entry in `panels.py` (cam = (camera position, look-at point, lens mm)),
then preview just that panel with `--only N`.
