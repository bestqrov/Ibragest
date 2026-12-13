#!/bin/sh
# Reconstruit public/scan : npm install && npm run build (dans ce dossier).
set -e
cd "$(dirname "$0")"
OUT=../../public/scan
M=https://huggingface.co/snowfluke/ppu-paddle-ocr-models/resolve/main
mkdir -p "$OUT"
npx esbuild worker.js --bundle --minify --format=esm --target=chrome109,safari16 --external:module \
  --alias:onnxruntime-web=./node_modules/onnxruntime-web/dist/ort.wasm.bundle.min.mjs --outfile="$OUT/ocr-worker.js"
cp node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm "$OUT/ort.wasm"
cp node_modules/pdfjs-dist/legacy/build/pdf.min.mjs node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs "$OUT/"
[ -f "$OUT/det.ort" ] || curl -fsSL -o "$OUT/det.ort" "$M/detection/ort/PP-OCRv6_tiny_det.ort"
[ -f "$OUT/rec.ort" ] || curl -fsSL -o "$OUT/rec.ort" "$M/recognition/ort/PP-OCRv6_tiny_rec.ort"
[ -f "$OUT/dict.txt" ] || curl -fsSL -o "$OUT/dict.txt" "$M/recognition/ppocrv6_tiny_dict.txt"
