#!/usr/bin/env bash
set -euo pipefail
mkdir -p mati-ghar/vendor && cp render-engine/node_modules/three/build/three*.js mati-ghar/vendor/ && cp -r render-engine/node_modules/three/examples/jsm mati-ghar/vendor/addons && cp render-engine/node_modules/html2canvas/dist/html2canvas.min.js mati-ghar/vendor/ && node render-engine/fetch-assets.mjs
