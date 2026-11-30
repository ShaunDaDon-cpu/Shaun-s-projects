#!/usr/bin/env bash
# One render chunk of just under 2 hours (run as a tracked background task), then pack + push.
cd "$(dirname "$0")"
FPS_OUT=60 timeout 6900 python3 scene.py -- 1080 1 4189 16 1 frames >> render.log 2>&1 < /dev/null
./pack.sh
