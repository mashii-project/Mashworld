#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/.."
command -v node >/dev/null 2>&1 || { echo "Node.js belum terpasang (butuh >= 20)."; exit 1; }
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
[ "$NODE_MAJOR" -ge 20 ] || { echo "Node.js terlalu lama ($(node -v))."; exit 1; }
npm install --omit=dev
test -f node_modules/three/build/three.module.js || { echo "three.js tidak ditemukan"; exit 1; }
test -d node_modules/socket.io || { echo "socket.io tidak ditemukan"; exit 1; }
test -f node_modules/@pixiv/three-vrm/lib/three-vrm.module.js || { echo "three-vrm tidak ditemukan; jalankan npm install ulang"; exit 1; }
echo "Instalasi selesai. Jalankan: npm test  lalu  npm start"
