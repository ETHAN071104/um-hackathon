#!/bin/bash
# Renders one still every 1.5 s of a composition into out/review/<name>/ so it can be reviewed without scrubbing Studio.
# Usage: bash scripts/review-frames.sh UMateLiveDemonstration
set -e
cd "$(dirname "$0")/.."
NAME="${1:-UMateLiveDemonstration}"
rm -rf "out/review/$NAME"
npx remotion render src/index.tsx "$NAME" "out/review/$NAME" --sequence --every-nth-frame=45 --image-format=jpeg --jpeg-quality=70 --scale=0.6
echo "Done: $(ls out/review/$NAME | wc -l) frames in out/review/$NAME (frame number = seconds x 30)"
