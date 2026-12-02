import { WORLD } from '../shared/constants.js';
import { BLOCK_TYPES, CRAFTING_RECIPES, targetPlacePos } from '../shared/blocks.js';
import { placeBlock, breakBlock, craftItem } from '../server/blocks.js';
import { SHOPS, VILLAGE, FOREST } from '../shared/world2.js';

let pass = 0, fail = 0;
const ok = (c, n, e = '') => { if (c) { pass++; console.log('  OK   ' + n); } else { fail++; console.log('  FAIL ' + n + ' ' + e); } };

console.log('[Map-GTA] Skala & Gedung');
ok(WORLD.size >= 1000 && WORLD.bound >= 495, `ukuran peta skala luas GTA (aktual: ${WORLD.size}m)`);
ok(SHOPS.length >= 15, `16 toko dan gedung komersial enterable (ada ${SHOPS.length})`);
ok(VILLAGE.length >= 30, `32 rumah dan villa enterable (ada ${VILLAGE.length})`);
ok(FOREST.length >= 300, `hutan pinggiran luas (ada ${FOREST.length} pohon)`);

console.log('[Blocks] Voxel & Grid Target');
ok(BLOCK_TYPES.wood && BLOCK_TYPES.stone && BLOCK_TYPES.brick && BLOCK_TYPES.glass && BLOCK_TYPES.gold, '5 tipe blok minecraft-style');
const tgt = targetPlacePos(10.2, 0, 15.1, 0, 2);
ok(tgt.x === 10 && tgt.z === 17 && tgt.y === 1, `target blok otomatis mengunci grid (${tgt.x}, ${tgt.y}, ${tgt.z})`);

console.log('[Blocks-Server] Pasang, Hancurkan, & Crafting');
const room = { blocks: new Map() };
const player = { pid: 1, money: 100, blocks: { wood: 5, stone: 5, brick: 0, glass: 0, gold: 0 } };

let res = placeBlock(room, player, 10, 0, 12, 'wood');
ok(res.ok && room.blocks.size === 1, 'pasang blok kayu berhasil');
ok(player.blocks.wood === 4, 'stok kayu berkurang 1');

let resD = placeBlock(room, player, 10, 0, 12, 'stone');
ok(!resD.ok, 'tidak bisa menaruh blok di koordinat yang sama');

let bRes = breakBlock(room, player, 10, 0, 12);
ok(bRes.ok && room.blocks.size === 0, 'hancurkan blok berhasil');
ok(player.blocks.wood === 5, 'stok kayu dikembalikan');

let cRes = craftItem(player, 0);
ok(cRes.ok && player.blocks.wood === 9, 'crafting 4 kayu dari batu berhasil');

console.log(`\nHasil Blocks & GTA-Scale: ${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
