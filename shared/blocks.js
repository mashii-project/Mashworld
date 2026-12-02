export const BLOCK_TYPES = {
  wood:  { name: 'Kayu',  color: 0x9b6b3f, price: 5,  solid: true },
  stone: { name: 'Batu',  color: 0x7a8288, price: 8,  solid: true },
  brick: { name: 'Bata',  color: 0xb84a39, price: 10, solid: true },
  glass: { name: 'Kaca',  color: 0xa8d8ea, price: 12, solid: true, opacity: 0.5, transparent: true },
  gold:  { name: 'Emas',  color: 0xf6c90e, price: 50, solid: true }
};

export const CRAFTING_RECIPES = [
  { out: 'wood', count: 4, in: { stone: 1 }, cost: 0, desc: 'Batu alam -> 4 Kayu' },
  { out: 'brick', count: 2, in: { stone: 2 }, cost: 5, desc: '2 Batu -> 2 Bata Merah' },
  { out: 'glass', count: 2, in: { stone: 1, wood: 1 }, cost: 5, desc: '1 Batu + 1 Kayu -> 2 Kaca' },
  { out: 'gold', count: 1, in: { brick: 4, stone: 2 }, cost: 25, desc: '4 Bata + 2 Batu -> 1 Blok Emas' }
];

export const blockKey = (x, y, z) => `${Math.round(x)},${Math.round(y)},${Math.round(z)}`;

export function targetPlacePos(px, py, pz, ry, dist = 2.0) {
  const fx = Math.sin(ry), fz = Math.cos(ry);
  const tx = Math.round(px + fx * dist);
  const tz = Math.round(pz + fz * dist);
  const ty = Math.max(0, Math.round(py + 0.5));
  return { x: tx, y: ty, z: tz };
}
