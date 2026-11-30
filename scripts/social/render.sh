#!/usr/bin/env bash
# Regenerate the share image (public/og.png) and app icons from the built site.
# Needs Google Chrome and ImageMagick; run after `npm run build`:  bash scripts/social/render.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
TMP="$(mktemp -d)"
npx vite preview --port 4179 --strictPort >/dev/null 2>&1 & SERVER=$!
trap 'kill $SERVER 2>/dev/null; rm -rf "$TMP"' EXIT
until curl -sf http://localhost:4179/ >/dev/null; do
  kill -0 $SERVER 2>/dev/null || { echo "preview server failed to start (another \`vite preview\` running?)" >&2; exit 1; }
  sleep 0.5
done

# 1. Capture the graph (no labels); reduced motion makes the engine settle the layout synchronously.
"$CHROME" --headless=new --disable-gpu --window-size=1500,950 --force-prefers-reduced-motion --virtual-time-budget=10000 \
  --dump-dom "http://localhost:4179/#/graph?labels=0" > "$TMP/dom.html" 2>/dev/null
node -e '
  const fs = require("fs"); const [dom, tpl, css, out] = process.argv.slice(1)
  const svg = fs.readFileSync(dom, "utf8").match(/<div class="graph-stage[^"]*"[^>]*>\s*(<svg[\s\S]*?<\/svg>)/)[1]
    .replace(/<tspan class="n">[^<]*<\/tspan>/g, "") // no cluster counts: the card is cached long after the data changes
  fs.writeFileSync(out, fs.readFileSync(tpl, "utf8").replace("__CSS__", css).replace("<!--GRAPH-->", svg))
' "$TMP/dom.html" scripts/social/og.html "file://$PWD/$(ls dist/assets/index-*.css)" "$TMP/og.html"

# 2. Render the card and the icons.
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --window-size=1200,630 \
  --virtual-time-budget=3000 --screenshot="$TMP/og.png" "file://$TMP/og.html" 2>/dev/null
magick "$TMP/og.png" -strip -quality 92 public/og.png
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --window-size=512,512 \
  --screenshot="$TMP/icon.png" "file://$PWD/scripts/social/icon.svg" 2>/dev/null
magick "$TMP/icon.png" -strip public/icon-512.png
magick "$TMP/icon.png" -resize 192x192 -strip public/icon-192.png
magick "$TMP/icon.png" -resize 180x180 -strip public/apple-touch-icon.png
echo "✓ public/og.png, icon-512.png, icon-192.png, apple-touch-icon.png"
