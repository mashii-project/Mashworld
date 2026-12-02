import { BLOCK_TYPES, CRAFTING_RECIPES, blockKey } from '../shared/blocks.js';
import { COLLIDERS } from '../shared/map.js';

export function placeBlock(room, p, x, y, z, type) {
  if (!BLOCK_TYPES[type]) return { ok: false, error: 'Tipe blok tidak valid' };
  const bx = Math.round(x), by = Math.round(y), bz = Math.round(z);
  const key = blockKey(bx, by, bz);
  if (room.blocks && room.blocks.has(key)) return { ok: false, error: 'Sudah ada blok di titik ini' };

  if (!p.blocks) p.blocks = { wood: 10, stone: 10, brick: 5, glass: 5, gold: 1 };
  if (!p.blocks[type] || p.blocks[type] <= 0) return { ok: false, error: `Kamu kehabisan blok ${BLOCK_TYPES[type].name}` };

  p.blocks[type]--;
  const blockData = { x: bx, y: by, z: bz, type, owner: p.pid };
  if (!room.blocks) room.blocks = new Map();
  room.blocks.set(key, blockData);

  COLLIDERS.push({ minX: bx - 0.5, maxX: bx + 0.5, minZ: bz - 0.5, maxZ: bz + 0.5, h: by + 1.0, walk: false });

  return { ok: true, block: blockData, remaining: p.blocks[type] };
}

export function breakBlock(room, p, x, y, z) {
  const bx = Math.round(x), by = Math.round(y), bz = Math.round(z);
  const key = blockKey(bx, by, bz);
  if (!room.blocks) room.blocks = new Map();
  const b = room.blocks.get(key);
  if (!b) return { ok: false, error: 'Tidak ada blok di sini' };

  room.blocks.delete(key);
  if (!p.blocks) p.blocks = { wood: 0, stone: 0, brick: 0, glass: 0, gold: 0 };
  p.blocks[b.type] = (p.blocks[b.type] || 0) + 1;

  return { ok: true, type: b.type, count: p.blocks[b.type] };
}

export function craftItem(p, recipeIdx) {
  const r = CRAFTING_RECIPES[recipeIdx];
  if (!r) return { ok: false, error: 'Resep tidak ditemukan' };
  if (!p.blocks) p.blocks = { wood: 10, stone: 10, brick: 5, glass: 5, gold: 1 };

  if (p.money < r.cost) return { ok: false, error: `Uang kurang (butuh Rp ${r.cost})` };
  for (const [mat, count] of Object.entries(r.in)) {
    if ((p.blocks[mat] || 0) < count) return { ok: false, error: `Bahan ${mat} kurang (${p.blocks[mat] || 0}/${count})` };
  }

  p.money -= r.cost;
  for (const [mat, count] of Object.entries(r.in)) p.blocks[mat] -= count;
  p.blocks[r.out] = (p.blocks[r.out] || 0) + r.count;

  return { ok: true, out: r.out, count: r.count, total: p.blocks[r.out], money: p.money };
}
