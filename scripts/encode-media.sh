#!/usr/bin/env bash
# Derive the web footage and the TENERE stills from the marketing masters.
#
#   FFMPEG=/path/to/ffmpeg scripts/encode-media.sh "<marketing package dir>" [name ...]
#
# With no names everything is rebuilt. Set OUT to write somewhere other than
# public/, to compare before replacing. ASSETS.md says what each file is used
# for, and which masters are deliberately not used.
set -euo pipefail

SRC="${1:?usage: encode-media.sh <marketing package dir> [name ...]}"
shift || true
ONLY=("$@")
FF="${FFMPEG:-ffmpeg}"
OUT="${OUT:-$(cd "$(dirname "$0")/.." && pwd)/public}"
mkdir -p "$OUT/media" "$OUT/imagery/tenere"

run() {
  local name="$1"
  if [ "${#ONLY[@]}" -eq 0 ] || printf '%s\n' "${ONLY[@]}" | grep -qx "$name"; then
    echo "== $name"
    return 0
  fi
  return 1
}

# The recording, less the desktop bar along its top edge.
TENERE="$SRC/tenere_quad2.mp4"
SCREEN="crop=1920:1052:0:28"

# film <crop and scale> <quality> <file>: 36 seconds from the second one, a little faster, without sound.
film() {
  "$FF" -v error -y -ss 2 -t 36 -i "$TENERE" \
    -vf "$1,setpts=PTS/1.25,fps=25,format=yuv420p" \
    -an -c:v libx264 -preset veryslow -crf "$2" -movflags +faststart "$OUT/media/$3"
}

# still <second> <crop and scale> <file>: by way of RGB, so an odd crop is exact and the colour is a JPEG's own.
still() {
  "$FF" -v error -y -ss "$1" -i "$TENERE" -frames:v 1 \
    -vf "format=gbrp,$SCREEN,$2,format=yuvj444p" -q:v 2 "$OUT/$3"
}

# A survey mission inside its geofence volume. Each poster is its film's first frame.
if run tenere-mission; then
  film "$SCREEN,scale=1600:-2:flags=lanczos" 29 tenere-mission.mp4
  still 2 "scale=1600:-2:flags=lanczos" media/tenere-mission-poster.jpg
fi

# The same mission cut upright for phones, where the whole screen would be too small to read.
if run tenere-mission-narrow; then
  film "crop=720:960:600:68" 30 tenere-mission-narrow.mp4
  still 2 "crop=720:960:600:40" media/tenere-mission-narrow-poster.jpg
fi

# From the homepage tile's own still, the view draws back until the whole volume shows. The tile plays it when it is pointed at.
if run tenere-tile; then
  "$FF" -v error -y -ss 20 -t 17.4 -i "$TENERE" \
    -vf "$SCREEN,crop=1340:628:436:112,scale=1072:-2:flags=lanczos,setpts=PTS/1.6,fps=25,format=yuv420p" \
    -an -c:v libx264 -preset veryslow -crf 30 -movflags +faststart "$OUT/media/tenere-tile.mp4"
fi

# Details of the same screen, for /tenere and the homepage tile.
if run tenere-stills; then
  still 2 "crop=395:744:25:118" imagery/tenere/plan.jpg
  still 2 "crop=1070:566:430:160" imagery/tenere/volume.jpg
  still 2 "crop=710:330:605:722" imagery/tenere/instruments.jpg
  still 20 "crop=1340:628:436:112" imagery/tenere/tile.jpg
fi

ls -la "$OUT/media" "$OUT/imagery/tenere"
