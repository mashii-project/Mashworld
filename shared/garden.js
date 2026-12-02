import { HOMES, COLLIDERS, ROADS, BLOCKS } from './map.js';

// Kebun: 6 petak (3 x 2) di halaman tiap rumah. Tanaman tumbuh hanya saat tanah basah.
export const CROPS = {
  wortel: { name: 'Wortel', seed: 20, reward: 60, growMs: 60000, color: 0xff8a2b },
  tomat: { name: 'Tomat', seed: 40, reward: 110, growMs: 100000, color: 0xe8382f },
  bunga: { name: 'Bunga', seed: 60, reward: 160, growMs: 150000, color: 0xff7eb6 }
};
export const CROP_ORDER = ['wortel', 'tomat', 'bunga'];
export const WET_MS = 60000;
export const CELL_RANGE = 1.5;
export const BED = { w: 4.4, d: 3.2 };
const SPACING = 1.3;
const EDGE = 2.5; // jarak minimum bedeng ke tepi blok (trotoar 2 m + ruang)

const overlap = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

// Bedeng harus: sepenuhnya di dalam satu blok (bukan di jalan/trotoar), tidak menyentuh bangunan/pohon/properti.
function bedFree(cx, cz) {
  const r = { minX: cx - BED.w / 2, maxX: cx + BED.w / 2, minZ: cz - BED.d / 2, maxZ: cz + BED.d / 2 };
  if (!BLOCKS.some((b) => r.minX >= b.minX + EDGE && r.maxX <= b.maxX - EDGE && r.minZ >= b.minZ + EDGE && r.maxZ <= b.maxZ - EDGE)) return false;
  const grown = { minX: r.minX - 0.8, maxX: r.maxX + 0.8, minZ: r.minZ - 0.8, maxZ: r.maxZ + 0.8 };
  if (COLLIDERS.some((c) => overlap(grown, c))) return false;
  return !ROADS.some((rd) => overlap(r, { minX: rd.x - rd.w / 2, maxX: rd.x + rd.w / 2, minZ: rd.z - rd.d / 2, maxZ: rd.z + rd.d / 2 }));
}

function layout(cx, cz) {
  const cells = [];
  for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) cells.push({ x: cx + (col - 1) * SPACING, z: cz + (row - 0.5) * SPACING });
  return cells;
}

// Cari halaman kosong: sisi barat/timur rumah (beberapa jarak dan geser), lalu belakang dan depan.
function plotFor(h) {
  const spots = [];
  for (const side of [-1, 1]) for (let k = 0; k < 5; k++) for (const dz of [0.5, -1.5, 2]) spots.push([h.x + side * (h.w / 2 + 3.4 + k * 0.8), h.z + dz]);
  for (const dx of [0, -2, 2]) { spots.push([h.x + dx, h.z - h.d / 2 - 3.2]); spots.push([h.x + dx, h.z + h.d / 2 + 3.4]); }
  for (const [cx, cz] of spots) if (bedFree(cx, cz)) return { x: cx, z: cz, cells: layout(cx, cz) };
  return null;
}

export const PLOTS = HOMES.map((h) => plotFor(h));
