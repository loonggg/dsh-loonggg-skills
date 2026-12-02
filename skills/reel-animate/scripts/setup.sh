#!/bin/sh
# setup.sh — 装依赖：playwright + chromium、python numpy
set -e
HERE=$(cd "$(dirname "$0")/.." && pwd)
cd "$HERE"
[ -d node_modules/playwright ] || npm i playwright@1.49.1 --no-audit --no-fund
node -e "require('playwright')" 2>/dev/null || npx playwright install chromium
python3 -c "import numpy" 2>/dev/null || python3 -m pip install --user numpy
echo "ready: $HERE"
