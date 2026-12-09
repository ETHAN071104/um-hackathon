#!/usr/bin/env bash
# Master video WITHOUT the AI voice: music + sound effects + subtitles stay.
# The AI voice is muted (volume 0) rather than removed, so scene timing stays identical.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p out/final
node -e 'const d=JSON.parse(require("fs").readFileSync("src/audio/defaults.json","utf8"));require("fs").writeFileSync("out/props-no-voice.json",JSON.stringify({audio:{...d,narrationVolume:0}}))'
npx remotion render src/index.tsx UMateStoryboardImpactReview out/final/UMate-no-voice.mp4 --props=out/props-no-voice.json --codec=h264 --crf=18
echo "Done: out/final/UMate-no-voice.mp4"
