import { COLLIDERS, ROAD_AXES } from './map.js';
import { WORLD } from './constants.js';

export const LAKE = { x: 320, z: -140, rx: 75, rz: 55, maxDepth: 4.5 };
export const lakeQ = (x, z) => ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2;
export const canFish = (x, z) => { const q = lakeQ(x, z); return q > 0.85 && q < 1.45; };
export const lakeDepthAt = (x, z) => {
  const q = lakeQ(x, z);
  if (q >= 1.0) return 0;
  return (1.0 - q) * LAKE.maxDepth;
};
export const DOCK = { x: 245, z: -140, len: 18, w: 4.5 };

export const BEACH = {
  minX: -480, maxX: -380,
  minZ: -450, maxZ: 450,
  waterX: -440
};

export const HIGHWAYS = [
  { x: 0, z: -350, w: 900, d: 24, name: 'North Senora Freeway' },
  { x: 0, z: 350, w: 900, d: 24, name: 'Olympic Freeway South' },
  { x: 420, z: 0, w: 24, d: 720, name: 'Palomino East Freeway' },
  { x: -370, z: 0, w: 24, d: 720, name: 'Great Ocean Highway' }
];

export const SHORE_BLOCKS = [];
for (let i = 0; i < 96; i++) {
  const a = (i / 96) * Math.PI * 2;
  const x = LAKE.x + Math.cos(a) * LAKE.rx * 0.98, z = LAKE.z + Math.sin(a) * LAKE.rz * 0.98;
  SHORE_BLOCKS.push({ x, z });
  COLLIDERS.push({ minX: x - 1.6, maxX: x + 1.6, minZ: z - 1.6, maxZ: z + 1.6, h: 0.35, walk: false });
}

const WALL = 0.4, DOOR = 2.4;
function enterable(x, z, w, d, h) {
  const minX = x - w / 2, maxX = x + w / 2, minZ = z - d / 2, maxZ = z + d / 2;
  const wall = (x0, x1, z0, z1) => COLLIDERS.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h, walk: false });
  wall(minX, maxX, minZ, minZ + WALL);
  wall(minX, minX + WALL, minZ, maxZ);
  wall(maxX - WALL, maxX, minZ, maxZ);
  wall(minX, x - DOOR / 2, maxZ - WALL, maxZ);
  wall(x + DOOR / 2, maxX, maxZ - WALL, maxZ);
  return { x, z, w, d, h, door: { x, z: maxZ, w: DOOR } };
}

const L = (g, skin, hair, hs, top, bottom) => ({ g, skin, hair, hs, top, bottom });

export const SHOP_DEFS = [
  { id: 'pancing', text: 'TOKO PANCING', bg: '#1f7aa8', color: 0xbfe3ff, roof: 0x2a6fb0, x: 235, z: -100, vendor: 'Pak Joni', look: L('m', 2, 1, 0, 3, 1), item: { key: 'rod', name: 'Joran pancing', price: 80 }, buys: 1.0, line: 'Joran bagus, danau ini dalam dan ikannya besar!' },
  { id: 'bangunan', text: 'BAHAN BANGUNAN', bg: '#e67e22', color: 0xffe0b8, roof: 0x8a5a44, x: 260, z: -100, vendor: 'Pak Tukang', look: L('m', 1, 0, 0, 4, 0), item: { key: 'block_pack', name: 'Paket 10 Kayu & Batu', price: 40 }, buys: 1.0, line: 'Pasang blok di mana saja (Tekan shortcut 🛠️)!' },
  { id: 'beach_shop', text: 'BEACH CLUB & CAFE', bg: '#00a8ff', color: 0xfff1c9, roof: 0x0097e6, x: -360, z: 0, vendor: 'Maya Pantai', look: L('f', 1, 3, 2, 1, 4), item: { key: 'coconut', name: 'Kelapa Muda Dingin', price: 15, heal: 25 }, buys: 1.2, line: 'Nikmati suasana pantai pesisir barat!' },
  { id: 'warung', text: 'WARUNG MAKAN', bg: '#c1462f', color: 0xffd3e0, roof: 0xd8574a, x: 198, z: 40, vendor: 'Bu Sari', look: L('f', 1, 1, 1, 1, 4), item: { key: 'food', name: 'Nasi + ikan bakar', price: 30, heal: 40 }, buys: 1.15, line: 'Ikan segar danau kubeli lebih mahal, lho!' },
  { id: 'mini', text: 'MINI MART', bg: '#27c281', color: 0xffffff, roof: 0x2f9e8f, x: 176, z: 64, vendor: 'Koh Andi', look: L('m', 0, 0, 2, 4, 0), item: { key: 'drink', name: 'Minuman dingin', price: 15, heal: 20 }, buys: 1.0, line: 'Selamat datang di Mini Mart!' },
  { id: 'oleh', text: 'OLEH-OLEH', bg: '#7a3fc2', color: 0xe6d9ff, roof: 0x6b5b95, x: 198, z: 64, vendor: 'Mbak Rina', look: L('f', 3, 6, 2, 6, 2), item: { key: 'charm', name: 'Gantungan kunci', price: 20 }, buys: 1.3, line: 'Ikan koi emas harganya tinggi di sini!' },
  { id: 'kafe', text: 'KAFE SENJA', bg: '#8a5a44', color: 0xfff1c9, roof: 0x8a5a44, x: -176, z: 40, vendor: 'Kak Dimas', look: L('m', 1, 2, 1, 0, 3), item: { key: 'coffee', name: 'Kopi susu', price: 20, heal: 25 }, buys: 1.0, line: 'Kopi hangat untuk petualang jalan tol.' },
  { id: 'apotek', text: 'APOTEK SEHAT', bg: '#2e9e7a', color: 0xf2f2f2, roof: 0x3f8f6b, x: -198, z: 40, vendor: 'Dr. Lina', look: L('f', 0, 3, 0, 4, 1), item: { key: 'med', name: 'Obat penyembuh', price: 50, heal: 70 }, buys: 1.0, line: 'Luka parah? Obat ini pulihkan banyak HP.' },
  { id: 'sushi', text: 'SUSHI BAR', bg: '#2a6fb0', color: 0xbfe3ff, roof: 0x4a6fa5, x: -176, z: 64, vendor: 'Chef Kenji', look: L('m', 0, 4, 2, 5, 2), item: { key: 'sushi', name: 'Set sushi', price: 45, heal: 55 }, buys: 1.6, line: 'Ikan segar pantai & danau kubayar paling mahal!' },
  { id: 'buku', text: 'TOKO BUKU', bg: '#6b5b95', color: 0xe6d9ff, roof: 0x6b5b95, x: -198, z: 64, vendor: 'Bu Maya', look: L('f', 2, 5, 1, 2, 3), item: { key: 'book', name: 'Buku cerita', price: 25 }, buys: 1.0, line: 'Membaca itu menyenangkan.' },
  { id: 'bakery', text: 'ROTI HANGAT', bg: '#d99a2b', color: 0xfff1c9, roof: 0xd8574a, x: 30, z: -176, vendor: 'Mas Budi', look: L('m', 3, 0, 0, 1, 5), item: { key: 'bread', name: 'Roti isi', price: 12, heal: 18 }, buys: 1.0, line: 'Roti baru keluar oven dekat tol utara!' },
  { id: 'ramen2', text: 'RAMEN UTARA', bg: '#c1462f', color: 0xffd3e0, roof: 0xd8574a, x: 56, z: -176, vendor: 'Pak Tanaka', look: L('m', 1, 6, 1, 3, 0), item: { key: 'ramen', name: 'Mangkuk ramen', price: 35, heal: 45 }, buys: 1.2, line: 'Ramen panas melawan dingin!' },
  { id: 'mall', text: 'MASH GRAND MALL', bg: '#2c3e50', color: 0xe8ecf1, roof: 0x34495e, x: -280, z: -160, vendor: 'Manajer Rio', look: L('m', 0, 2, 1, 6, 1), item: { key: 'gold_pass', name: 'Tiket VIP Mall', price: 100 }, buys: 1.25, line: 'Pusat belanja terlengkap dekat tol barat!' },
  { id: 'arcade', text: 'GAME CENTER & VR', bg: '#8e44ad', color: 0xf5eef8, roof: 0x5b2c6f, x: -310, z: -160, vendor: 'Cynthia', look: L('f', 1, 4, 2, 2, 4), item: { key: 'token', name: 'Koin Arcade', price: 10 }, buys: 1.0, line: 'Coba mesin capit dan arena balap!' },
  { id: 'distro', text: 'URBAN FASHION', bg: '#16a085', color: 0xe8f8f5, roof: 0x117864, x: -280, z: -190, vendor: 'Brandon', look: L('m', 2, 5, 0, 0, 2), item: { key: 'jacket', name: 'Jaket Keren', price: 60 }, buys: 1.0, line: 'Koleksi pakaian tren anime terbaru.' },
  { id: 'villa_office', text: 'KANTOR PROPERTI VILLA', bg: '#d35400', color: 0xfef5e7, roof: 0xa04000, x: 280, z: 200, vendor: 'Pak Hartono', look: L('m', 3, 3, 0, 5, 1), item: { key: 'blueprint', name: 'Denah Villa Tingkat', price: 50 }, buys: 1.0, line: 'Villa mewah 2 lantai siap huni di perbukitan timur!' }
];

export const SHOPS = SHOP_DEFS.map((s, i) => {
  const w = s.id === 'mall' ? 24 : 14, d = s.id === 'mall' ? 18 : 11, h = s.id === 'mall' ? 8.5 : 6;
  const b = enterable(s.x, s.z, w, d, h);
  const counter = { x: s.x, z: s.z - d / 2 + 3.6, w: Math.min(8, w - 4), d: 0.9, h: 1.0 };
  COLLIDERS.push({ minX: counter.x - counter.w / 2, maxX: counter.x + counter.w / 2, minZ: counter.z - counter.d / 2, maxZ: counter.z + counter.d / 2, h: counter.h, walk: false });
  return { ...s, ...b, id: s.id, idx: i, counter, vendorPos: { x: s.x, z: s.z - d / 2 + 2.3 }, spot: { x: s.x, z: counter.z + 1.6 } };
});

export const VILLAGE = [];
{
  const spots = [
    [170, -108], [190, -108], [210, -108], [170, 108], [190, 108], [210, 108],
    [-210, 108], [-190, 108], [-170, 108], [-210, -108], [-190, -108], [-170, -108],
    [30, 176], [50, 176], [-30, 176], [-50, 176], [-30, -176], [-50, -176], [-30, 205], [30, 205],
    [240, 240], [270, 240], [300, 240], [240, 270], [270, 270], [300, 270],
    [-240, 240], [-270, 240], [-300, 240], [-240, 270], [-270, 270], [-300, 270]
  ];
  spots.forEach(([x, z], i) => {
    const isVilla = i >= 20;
    const w = isVilla ? 13 : 11, d = isVilla ? 11 : 9, h = isVilla ? 6.5 : 5;
    const b = enterable(x, z, w, d, h);
    VILLAGE.push({ ...b, id: i, isVilla, color: [0xffd3e0, 0xbfe3ff, 0xfff1c9, 0xd5f5e3][i % 4], roof: [0xd8574a, 0x4a6fa5, 0x3f8f6b, 0x8a5a44][i % 4] });
  });
}

export const FOREST = [];
{
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rects = [...SHOPS, ...VILLAGE, ...HIGHWAYS].map((b) => ({ minX: b.x - b.w / 2 - 5, maxX: b.x + b.w / 2 + 5, minZ: b.z - b.d / 2 - 5, maxZ: b.z + b.d / 2 + 9 }));
  const nearRoad = (x, z) => ROAD_AXES.some((r) => Math.abs(x - r.c) < r.w / 2 + 4 || Math.abs(z - r.c) < r.w / 2 + 4);
  const limit = WORLD.bound - 20;
  for (let tries = 0; tries < 6000 && FOREST.length < 350; tries++) {
    const x = (rnd() * 2 - 1) * limit, z = (rnd() * 2 - 1) * limit;
    if (Math.abs(x) < 158 && Math.abs(z) < 158) continue;
    if (x < BEACH.waterX + 25) continue;
    if (nearRoad(x, z) || lakeQ(x, z) < 2.6) continue;
    if (rects.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ)) continue;
    if (FOREST.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 36)) continue;
    const s = 0.9 + rnd() * 0.9;
    FOREST.push({ x, z, s, c: rnd() < 0.35 ? 1 : 0 });
    COLLIDERS.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4, h: 3, walk: false });
  }
}

export const FISH = [
  { name: 'Teri', price: 5, w: 40 }, { name: 'Nila', price: 15, w: 30 }, { name: 'Lele', price: 25, w: 15 },
  { name: 'Gurame', price: 45, w: 10 }, { name: 'Koi emas', price: 120, w: 4 }, { name: 'Arwana', price: 300, w: 1 }
];
export const FISHING = { minWaitMs: 3000, maxWaitMs: 9000, biteWindowMs: 1800 };
export function rollFish(r) {
  const total = FISH.reduce((a, f) => a + f.w, 0);
  let t = r * total;
  for (const f of FISH) { t -= f.w; if (t < 0) return f; }
  return FISH[0];
}
