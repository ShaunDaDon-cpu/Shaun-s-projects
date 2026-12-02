#!/usr/bin/env bash
# Join the 7 segments, add the voice + score mix, burn the captions -> out.mp4
set -eu
cd "$(dirname "$0")"
[ "$(ls segments/seg_*.mp4 | wc -l)" = 7 ] || { echo "segments missing"; exit 1; }
[ -f voice/mix.wav ] || { echo "voice/mix.wav missing (decode mix.flac)"; ffmpeg -v error -y -i voice/mix.flac voice/mix.wav; }
for f in segments/seg_*.mp4; do echo "file '$PWD/$f'"; done > segments/list.txt
ffmpeg -v error -y -f concat -safe 0 -i segments/list.txt -i voice/mix.wav -map 0:v -map 1:a \
    -vf subtitles=caps.ass -r 60 -c:v libx264 -preset slow -pix_fmt yuv420p -crf 18 \
    -c:a aac -b:a 192k -movflags +faststart -shortest out.mp4
rm segments/list.txt
python3 ~/.claude/skills/roblox-shorts-starter/scripts/check_duration.py out.mp4 --min 60
ffprobe -v error -show_entries stream=codec_type,width,height,r_frame_rate:format=duration -of compact out.mp4
