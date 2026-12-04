#!/bin/sh
# Renders cv/cv.html to public/Dardan_Asllani_CV.pdf (the file the site's "Download CV" links serve).
# Needs Google Chrome (or set CHROME to any Chromium binary).
set -e
cd "$(dirname "$0")"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
"$CHROME" --headless --disable-gpu --no-pdf-header-footer --virtual-time-budget=8000 \
  --print-to-pdf="../public/Dardan_Asllani_CV.pdf" "file://$PWD/cv.html" 2>/dev/null
echo "wrote public/Dardan_Asllani_CV.pdf"
