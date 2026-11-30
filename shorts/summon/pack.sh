#!/usr/bin/env bash
# Check on the full render: restart it if it stopped, pack each finished block of
# 600 frames (10 s at 60 fps) into segments/seg_NN.mp4, and commit + push new segments.
set -u
cd "$(dirname "$0")"
TOTAL=4189; BLOCK=600
done_frames=$(ls frames 2>/dev/null | grep -c '^f_.*\.png$')
echo "frames done: $done_frames / $TOTAL"
if ! pgrep -f "scene.py -- 1080 1 $TOTAL" >/dev/null && [ "$done_frames" -lt "$TOTAL" ]; then
    echo "render not running: restarting (finished frames are skipped)"
    FPS_OUT=60 setsid nohup python3 scene.py -- 1080 1 $TOTAL 16 1 frames >> render.log 2>&1 < /dev/null &
fi
mkdir -p segments
nblocks=$(( (TOTAL + BLOCK - 1) / BLOCK ))
new=0
for ((b=0; b<nblocks; b++)); do
    first=$(( b*BLOCK + 1 )); last=$(( (b+1)*BLOCK )); [ $last -gt $TOTAL ] && last=$TOTAL
    seg=$(printf 'segments/seg_%02d.mp4' "$b")
    [ -f "$seg" ] && continue
    complete=1
    for ((f=first; f<=last; f++)); do [ -f "$(printf 'frames/f_%04d.png' $f)" ] || { complete=0; break; }; done
    [ $complete = 1 ] || continue
    nice -n 10 ffmpeg -v error -y -framerate 60 -start_number $first -i frames/f_%04d.png -frames:v $((last-first+1)) \
        -c:v libx264 -preset slow -crf 14 -pix_fmt yuv420p "$seg" && echo "packed $seg" && new=1
done
if [ $new = 1 ]; then
    git add segments && git commit -q -m "Render progress: $(ls segments | wc -l) of $nblocks segments" \
        -m $'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01VehjQpKEUa3R3Dutjg88Xg' && \
    for i in 1 2 3 4; do git push -q origin claude/awesome-ride-nj2r5s && break || sleep $((2**i)); done
fi
tail -1 render.log
