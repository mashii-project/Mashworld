import { WORLD } from './constants.js';

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2025);
const R = (a, b) => a + rand() * (b - a);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

// Jalan: 3 horizontal (z) dan 3 vertikal (x). Jalan utama di 0 (lebar 16), sekunder di +-80 (lebar 10).
export const ROAD_W = 16;
export const ROAD_AXES = [{ c: -80, w: 10 }, { c: 0, w: 16 }, { c: 80, w: 10 }];
export const ROADS = [];
for (const r of ROAD_AXES) ROADS.push({ x: 0, z: r.c, w: WORLD.size, d: r.w });
for (const r of ROAD_AXES) ROADS.push({ x: r.c, z: 0, w: r.w, d: WORLD.size });
export const INTERSECTIONS = [];
for (const v of ROAD_AXES) for (const h of ROAD_AXES) INTERSECTIONS.push({ x: v.c, z: h.c, wv: v.w, wh: h.w });

const SPANS = [[-150, -85], [-75, -8], [8, 75], [85, 150]];
export const BLOCKS = [];
SPANS.forEach((zs, ri) => SPANS.forEach((xs, ci) => {
  let zone = 'downtown';
  if (ri === 2) zone = ci < 2 ? 'residential' : ci === 2 ? 'shops' : 'garage';
  if (ri === 3) zone = ci < 2 ? 'residential' : ci === 2 ? 'park' : 'shops2';
  BLOCKS.push({ ri, ci, zone, minX: xs[0], maxX: xs[1], minZ: zs[0], maxZ: zs[1] });
}));
const blk = (ri, ci) => BLOCKS.find((b) => b.ri === ri && b.ci === ci);

export const ZONES = { park: blk(3, 2), garage: blk(2, 3), pad: { minX: 92, maxX: 142, minZ: 38, maxZ: 66 } };
export const FOUNTAIN = { x: 42, z: 118 };
export const POND = { x: 62, z: 136, r: 6 };
export const SPAWN = { x: 0, z: 12, ry: Math.PI };
export const GARAGE = { x: 117, z: 22, frontZ: 36 };

export const BUILDINGS = [];
export const TREES = [];
export const BENCHES = [];
export const BOXES = [];
export const LAMPS = [];
export const SIGNS = [];
export const TORII = [];
export const VENDING = [];
export const PARKING = [];
export const LANDMARK = { x: 0, z: 0, h: 55 };
export const COLLIDERS = [];

const PASTEL = [0xf2f2f2, 0xffd3e0, 0xbfe3ff, 0xfff1c9, 0xd5f5e3, 0xe6d9ff, 0xffe0b8];
const ROOF = [0xd8574a, 0x4a6fa5, 0x3f8f6b, 0x8a5a44, 0x6b5b95];
const GREENS = [0x2f8f4f, 0x3aa65a, 0x4cb86a, 0x2a7d46];

const box = (x, z, w, d, h, walk = false) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h, walk });

function building(x, z, w, d, h, kind, color, roof) {
  const b = { x, z, w, d, h, kind, color: color ?? pick(PASTEL), roof: roof ?? pick(ROOF) };
  BUILDINGS.push(b);
  COLLIDERS.push(box(x, z, w, d, h));
  return b;
}
function shop(x, z, w, d, h, color, roof, text, bg) {
  const b = building(x, z, w, d, h, 'shop', color, roof);
  SIGNS.push({ x, z: z + d / 2, w: Math.min(10, w - 2), h, text, bg });
  return b;
}
function tree(x, z, s, c) { TREES.push({ x, z, s, c }); COLLIDERS.push(box(x, z, 0.7, 0.7, 3)); }
function bench(x, z, ry) {
  BENCHES.push({ x, z, ry });
  const alongZ = Math.abs(Math.sin(ry)) > 0.5;
  COLLIDERS.push(box(x, z, alongZ ? 0.6 : 1.6, alongZ ? 1.6 : 0.6, 0.5, true));
}
function solid(tag, x, z, w, d, h, color) { BOXES.push({ tag, x, z, w, d, h, color }); COLLIDERS.push(box(x, z, w, d, h, true)); }
function vending(x, z, color) { VENDING.push({ x, z, color }); COLLIDERS.push(box(x, z, 0.9, 0.8, 1.9)); }

for (const bl of BLOCKS.filter((b) => b.zone === 'downtown')) {
  const lw = (bl.maxX - bl.minX) / 2, ld = (bl.maxZ - bl.minZ) / 3;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
    const cx = bl.minX + lw * (i + 0.5), cz = bl.minZ + ld * (j + 0.5);
    if (bl.ri === 1 && bl.ci === 1 && i === 1 && j === 1) { LANDMARK.x = cx; LANDMARK.z = cz; continue; }
    const w = lw - R(5, 8), d = ld - R(5, 7);
    const h = R(12, 26) + Math.max(0, (130 - Math.hypot(cx, cz + 40)) / 130) * 16;
    building(cx, cz, w, d, h, h > 28 ? 'tower' : 'mid');
  }
}
COLLIDERS.push(box(LANDMARK.x, LANDMARK.z, 10, 10, LANDMARK.h));

for (const bl of BLOCKS.filter((b) => b.zone === 'residential')) {
  const lw = (bl.maxX - bl.minX) / 3, ld = (bl.maxZ - bl.minZ) / 3;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const cx = bl.minX + lw * (i + 0.5), cz = bl.minZ + ld * (j + 0.5);
    if (i === 1 && j === 1) { tree(cx, cz, 1.2, 0xffb7d5); continue; }
    building(cx, cz, R(9, 12), R(8, 10), R(4.5, 6), 'house');
  }
}

shop(30, 28, 20, 14, 6.5, 0xffffff, 0x2f9e8f, 'MART 24', '#27c281');
shop(58, 26, 14, 12, 6, 0xffd3e0, 0xd8574a, 'RAMEN', '#d8574a');
shop(24, 58, 14, 12, 6, 0xfff1c9, 0x8a5a44, 'CAFE', '#8a5a44');
shop(56, 58, 16, 12, 6, 0xbfe3ff, 0x4a6fa5, 'BOOKS', '#4a6fa5');
bench(50, 42, 0);
vending(17, 22, 0xe8472b);
vending(17, 25, 0x2f7de8);
vending(-9.2, -14, 0xe8472b);
vending(-9.2, -17, 0x27c281);

shop(103, 100, 16, 12, 6.5, 0xffe0b8, 0x8a5a44, 'IZAKAYA', '#b3412f');
shop(131, 100, 16, 12, 6.5, 0xf2f2f2, 0x4a6fa5, 'SUSHI', '#2a6fb0');
shop(103, 134, 16, 12, 6.5, 0xe6d9ff, 0x6b5b95, 'GAME CENTER', '#7a3fc2');
shop(131, 134, 16, 12, 6.5, 0xd5f5e3, 0x3f8f6b, 'APOTEK', '#1f9d6a');
vending(115, 94, 0x2f7de8);

building(117, 22, 32, 22, 9, 'garage', 0xcfd6e4, 0x546e7a);
SIGNS.push({ x: 117, z: 33, w: 10, h: 9, text: 'GARAGE', bg: '#f08a24' });
for (let i = 0; i < 6; i++) for (const z of [44, 60]) PARKING.push({ x: 95 + i * 4, z });
solid('barrier', 124, 44, 4, 0.6, 0.5, 0xffc94a);
solid('barrier', 124, 49, 4, 0.6, 0.8, 0xff9f4a);
solid('crate', 124, 55, 2, 2, 1.6, 0xa87c4f);
solid('step', 136, 56, 8, 8, 0.4, 0xb8c4d6);
solid('step', 136, 56, 5, 5, 0.8, 0x9fb0c8);
solid('step', 136, 56, 2.5, 2.5, 1.2, 0x86a0c0);
solid('crate', 102, 66, 1.4, 1.4, 1.2, 0xa87c4f);
solid('crate', 104, 66, 1.4, 1.4, 1.2, 0xb88c5f);

const pk = ZONES.park;
COLLIDERS.push(box(FOUNTAIN.x, FOUNTAIN.z, 5.2, 5.2, 0.9, true));
bench(FOUNTAIN.x - 6, FOUNTAIN.z, Math.PI / 2);
bench(FOUNTAIN.x + 6, FOUNTAIN.z, -Math.PI / 2);
bench(FOUNTAIN.x, FOUNTAIN.z - 6, 0);
bench(FOUNTAIN.x, FOUNTAIN.z + 6, Math.PI);
bench(60, 125, Math.PI);
bench(24, 105, 0);
TORII.push({ x: FOUNTAIN.x, z: pk.minZ + 3 });
COLLIDERS.push(box(FOUNTAIN.x - 3.5, pk.minZ + 3, 0.8, 0.8, 5));
COLLIDERS.push(box(FOUNTAIN.x + 3.5, pk.minZ + 3, 0.8, 0.8, 5));
let placed = 0, tries = 0;
while (placed < 38 && tries < 1500) {
  tries++;
  const x = pk.minX + 5 + rand() * (pk.maxX - pk.minX - 10);
  const z = pk.minZ + 5 + rand() * (pk.maxZ - pk.minZ - 10);
  if (Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < 13) continue;
  if (Math.abs(z - FOUNTAIN.z) < 3.2 || Math.abs(x - FOUNTAIN.x) < 3.2) continue;
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 3) continue;
  if (z < pk.minZ + 16 && Math.abs(x - FOUNTAIN.x) < 8) continue;
  tree(x, z, 0.9 + rand() * 0.5, rand() < 0.45 ? 0xffb7d5 : pick(GREENS));
  placed++;
}

function roadside(horizontal, r) {
  for (const s of [-1, 1]) {
    let idx = 0;
    for (let t = -138 + (s > 0 ? 9 : 0); t <= 138; t += 18, idx++) {
      if (ROAD_AXES.some((c) => Math.abs(t - c.c) < c.w / 2 + 6)) continue;
      const off = r.w / 2 + 1;
      const x = horizontal ? t : r.c + s * off;
      const z = horizontal ? r.c + s * off : t;
      if ((idx + (s > 0 ? 1 : 0)) % 2 === 0) LAMPS.push({ x, z });
      else tree(x, z, 0.9, pick(GREENS));
    }
  }
}
for (const r of ROAD_AXES) { roadside(true, r); roadside(false, r); }

// ===== Phase 7 (Part 1): rumah yang bisa dimasuki =====
// 4 rumah terdekat dari spawn diganti dinding berlubang (pintu 1.8 m di sisi selatan, +z).
// Blok ini berjalan di server DAN klien karena keduanya mengimpor map.js, jadi collision selalu sama.
export const HOMES = [];
{
  const WALL = 0.4, DOOR = 1.8;
  const near = BUILDINGS
    .filter((b) => b.kind === 'house')
    .sort((a, b) => Math.hypot(a.x - SPAWN.x, a.z - SPAWN.z) - Math.hypot(b.x - SPAWN.x, b.z - SPAWN.z))
    .slice(0, 4);
  for (const b of near) {
    BUILDINGS.splice(BUILDINGS.indexOf(b), 1);
    const minX = b.x - b.w / 2, maxX = b.x + b.w / 2, minZ = b.z - b.d / 2, maxZ = b.z + b.d / 2;
    const ci = COLLIDERS.findIndex((c) => c.minX === minX && c.maxX === maxX && c.minZ === minZ && c.maxZ === maxZ && c.h === b.h);
    if (ci >= 0) COLLIDERS.splice(ci, 1);
    const wall = (x0, x1, z0, z1) => COLLIDERS.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: b.h, walk: false });
    wall(minX, maxX, minZ, minZ + WALL);
    wall(minX, minX + WALL, minZ, maxZ);
    wall(maxX - WALL, maxX, minZ, maxZ);
    wall(minX, b.x - DOOR / 2, maxZ - WALL, maxZ);
    wall(b.x + DOOR / 2, maxX, maxZ - WALL, maxZ);
    HOMES.push({ id: HOMES.length, x: b.x, z: b.z, w: b.w, d: b.d, h: b.h, color: b.color, roof: b.roof, wall: WALL, door: { x: b.x, z: maxZ, w: DOOR } });
  }
}

// Map lama dimatikan: hapus semua tabrakan lama
COLLIDERS.length = 0;
