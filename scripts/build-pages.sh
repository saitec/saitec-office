#!/bin/sh
# Assemble the GitHub Pages site exactly as .github/workflows/pages.yml does:
#   site/              -> /          (the Stageshow page, the deep dive, media)
#   static/ + prebuilt/ -> /office/  (the 3D office itself)
set -e
cd "$(dirname "$0")/.."
rm -rf _site && mkdir -p _site/office
cp -R site/. _site/
cp -R static/. _site/office/
cp -R prebuilt/. _site/office/
touch _site/.nojekyll
echo "built _site ($(find _site -type f | wc -l | tr -d ' ') files)"
