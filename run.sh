#!/bin/bash
set -euo pipefail
umask 077
if [[ $# != 3 || ( "$1" != proof && "$1" != render ) ]]; then
  echo 'Usage: bash run.sh proof|render input-folder new-output-folder' >&2
  exit 2
fi
kit=$(cd "$(dirname "$0")" && pwd)
REEL_INPUT=$(cd "$2" && pwd)
export REEL_INPUT
python3 - "$kit" "$REEL_INPUT" "$3" <<'CHECK'
from pathlib import Path
import sys
repo,src,dest = [Path(x).resolve() for x in sys.argv[1:]]
for p in (src,dest):
    if repo == p or repo in p.parents:
        raise SystemExit('Keep all inputs and results outside the repository.')
CHECK
test -f "$REEL_INPUT/locations.csv" && test -f "$REEL_INPUT/settings.json" || { echo 'Missing locations.csv or settings.json' >&2; exit 1; }
if [[ -e "$3" || -L "$3" ]]; then echo 'Use a fresh output path. Existing folders are preserved.' >&2; exit 1; fi
export NODE_PATH="$kit/node_modules"
for tool in node ffmpeg ffprobe python3 clang++; do command -v "$tool" >/dev/null; done
cd "$kit"
node -e 'require("sharp");require("@napi-rs/canvas")'
cd - >/dev/null
if [[ "$1" == render ]]; then
  python3 "$kit/intake.py" audio "$REEL_INPUT"
fi
mkdir -p "$(dirname "$3")"
mkdir "$3"
output=$(cd "$3" && pwd)
scratch=$(mktemp -d "$output/.build.XXXXXXXX")
cp "$kit"/engine/*.{cjs,cpp,rgb,py,sh} "$scratch/"
cd "$scratch"
mkdir -p work/reels
python3 load.py "$REEL_INPUT"
clang++ -std=c++17 -O3 -fblocks planet.cpp -o work/planet
node prepare.cjs
node photos.cjs proof
node report.cjs
if [[ "$1" == proof ]]; then
  node bookends.cjs proof
  cp work/proof.jpg "$output/Photo-layouts.jpg"
  cp work/books.jpg "$output/Cards.jpg"
  cp work/layouts.json "$output/Layouts.json"
else
  node bookends.cjs full &
  books=$!
  node maps.cjs &
  maps=$!
  node photos.cjs full &
  photos=$!
  wait "$books"
  wait "$maps"
  wait "$photos"
  bash assemble.sh
  python3 verify.py
  node review.cjs
  node match.cjs
  cp Travel-Log*.mp4 Travel-Log-Cover.jpg Photo-sheet.jpg "$output/"
fi
cp Summary.json Route.csv Photo-order.csv Picks.json "$output/"
cd "$output"
# Only discard the temporary directory this invocation made, after checks and copying.
python3 - "$scratch" <<'PY'
import sys,shutil
from pathlib import Path
d=Path(sys.argv[1])
if d.parent.resolve()!=Path.cwd() or not d.name.startswith('.build.') or d.is_symlink(): raise SystemExit('Unexpected scratch path')
shutil.rmtree(d)
PY
echo "Saved $output"
