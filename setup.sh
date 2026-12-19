#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
[[ $(uname -s) == Darwin ]] || { echo "Horizon renders on macOS. Open this folder on a Mac."; exit 1; }
echo 'Checking Mac tools. Setup may install project dependencies. It does not open Photos.'
missing=0
for tool in python3 node npm swiftc clang++ ffmpeg ffprobe; do
  if ! command -v "$tool" >/dev/null; then
    echo "Missing $tool"
    missing=1
  fi
done
if ! xcode-select -p >/dev/null 2>&1 || ! xcrun --find swiftc >/dev/null 2>&1 || ! xcrun --find clang++ >/dev/null 2>&1; then
  echo "Install Apple Command Line Tools with xcode-select --install"
  missing=1
fi
if [[ $missing == 1 ]]; then
  echo "Install missing tools, then repeat setup. See docs/SETUP.md for links."
  exit 1
fi
python3 -c 'import sys;sys.exit(0 if sys.version_info >= (3,9) else "Python 3.9 or newer required.")'
node -e 'if (+process.versions.node.split(".")[0]<22){console.error("Use Node 26, the tested version.");process.exit(1)}'
if ! ffmpeg -hide_banner -encoders 2>/dev/null | grep -w libx264 >/dev/null; then
  echo "Install FFmpeg with libx264."
  exit 1
fi
unset NODE_PATH
if [[ ! -d node_modules ]] || ! node -e "for(const m of ['sharp','@napi-rs/canvas']){require(m);if(!require.resolve(m).startsWith(process.cwd()+'/node_modules/'))process.exit(1)}" 2>/dev/null; then
  npm ci --ignore-scripts --no-audit --no-fund
fi
node -e "require('sharp');require('@napi-rs/canvas')"
python3 -m unittest test_intake test_assign test_flow test_discovery
echo 'Setup passed. Use python3 horizon.py demo ../HorizonDemo for a full offline render.'
