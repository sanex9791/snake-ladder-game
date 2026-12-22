#!/usr/bin/env bash
# Split the approved 4×2 generated atlas into transparent, equal-size game sprites.
# Usage: bash scripts/slice-snake-atlas.sh /path/to/atlas.png
set -euo pipefail
atlas=${1:?Provide the source atlas PNG}
target="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/assets/images"
read -r aw ah < <(magick identify -format '%w %h\n' "$atlas")
types=(cobra python krait viper)
poses=(head bite)
for row in 0 1; do
  for col in 0 1 2 3; do
    x=$((col*aw/4)); y=$((row*ah/2))
    w=$(((col+1)*aw/4-x)); h=$(((row+1)*ah/2-y))
    magick "$atlas" -crop "${w}x${h}+${x}+${y}" +repage \
      -alpha opaque -fuzz 9% -fill none \
      -draw "alpha 0,0 floodfill alpha $((w-1)),0 floodfill alpha 0,$((h-1)) floodfill alpha $((w-1)),$((h-1)) floodfill" \
      -resize 192x192 -gravity center -background none -extent 192x192 \
      -strip "PNG32:$target/${types[col]}-${poses[row]}.png"
  done
done
