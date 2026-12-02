import { PLAYER, WORLD } from '../shared/constants.js';
import { ROADS } from '../shared/map.js';
import { resolveCircle, createPlayerState, stepPlayer } from '../shared/sim.js';
import { LAKE, lakeQ, lakeDepthAt, canFish, SHOPS, VILLAGE, SHORE_BLOCKS, FISH, FOREST, rollFish, HIGHWAYS, BEACH } from '../shared/world2.js';
import { RoomManager } from '../server/rooms.js';
import { ServerPlayer } from '../server/players.js';
import { doAction } from '../server/game-state.js';
import { fishAction, fishTick, hasRod } from '../server/fishing.js';

let pass = 0, fail = 0;
const ok = (c, n, e = '') => { if (c) { pass++; console.log('  OK   ' + n); } else { fail++; console.log('  FAIL ' + n + ' ' + e); } };
const sock = () => ({ ev: [], emit(e, d) { this.ev.push([e, d]); }, join() {}, leave() {} });
const mgr = new RoomManager(() => {});
const room = mgr.main;
const mk = (name) => { const p = new ServerPlayer(sock(), mgr.nextPid(), name, {}, null); room.add(p); p.money = 500; return p; };
const at = (p, x, z) => { p.state.x = x; p.state.z = z; p.state.sit = false; p.state.grounded = true; };
const walk = (st, dx, dz, secs) => { for (let i = 0; i < secs * 30; i++) stepPlayer(st, { x: dx, z: dz, r: 0, j: 0 }, 1 / 30); };
const free = (x, z) => !resolveCircle({ x, z }, PLAYER.radius, 0);

console.log('[W2-1] Dunia lebih luas');
ok(WORLD.size >= 460 && WORLD.bound > 200, 'dunia diperluas (' + WORLD.size + ' m)');
ok(ROADS.every((r) => Math.max(r.w, r.d) >= WORLD.size), 'jalan memanjang sampai ujung dunia');
ok(HIGHWAYS.length >= 4, `ada ${HIGHWAYS.length} ruas jalan tol lingkar 4 jalur`);
ok(BEACH && BEACH.maxX > BEACH.minX, 'kawasan pantai pesisir barat terdefinisi');

console.log('[W2-2] Danau');
ok(LAKE.x + LAKE.rx < WORLD.bound && LAKE.x - LAKE.rx > 150, 'danau di dalam batas dunia');
const pl = createPlayerState(LAKE.x - LAKE.rx - 8, LAKE.z, 0);
ok(free(pl.x, pl.z), 'titik di tepi danau bebas collision');
walk(pl, 1, 0, 6);
ok(lakeQ(pl.x, pl.z) < 1, 'pemain bisa masuk danau (x=' + pl.x.toFixed(1) + ')');
ok(lakeDepthAt(pl.x, pl.z) > 0, 'danau memiliki kedalaman');
ok(SHORE_BLOCKS.length > 40, 'cincin tepi danau terpasang');
ok(canFish(LAKE.x - LAKE.rx - 3, LAKE.z) && !canFish(LAKE.x, LAKE.z) && !canFish(0, 0), 'zona memancing hanya di tepi danau');

console.log('[W2-3] Toko dan rumah desa dapat dimasuki');
ok(SHOPS.length >= 10 && VILLAGE.length >= 20, `${SHOPS.length} toko, ${VILLAGE.length} rumah desa (ekspansi enterable gedung aktif)`);
ok(SHOPS.every((s) => Math.abs(s.x) <= WORLD.bound - 9 && Math.abs(s.z) <= WORLD.bound - 9) && VILLAGE.every((s) => Math.abs(s.x) <= WORLD.bound - 9 && Math.abs(s.z) <= WORLD.bound - 9), 'semua bangunan di dalam batas dunia');
for (const sh of SHOPS) {
  const st = createPlayerState(sh.door.x, sh.door.z + 4, Math.PI);
  ok(free(st.x, st.z), sh.text + ': depan pintu bebas');
  walk(st, 0, -1, 2.2);
  ok(Math.abs(st.x - sh.x) < 3 && st.z < sh.door.z - 1, sh.text + ': bisa berjalan masuk (z ' + st.z.toFixed(1) + ')');
  ok(free(sh.spot.x, sh.spot.z), sh.text + ': titik di depan kasir bebas');
  const st2 = createPlayerState(sh.door.x + 6, sh.door.z + 3, Math.PI);
  walk(st2, 0, -1, 1.2);
  ok(st2.z > sh.door.z - 0.6, sh.text + ': dinding samping memblokir');
}
for (const h of VILLAGE) {
  const st = createPlayerState(h.door.x, h.door.z + 4, Math.PI);
  ok(free(st.x, st.z), 'rumah desa ' + h.id + ': depan pintu bebas');
  walk(st, 0, -1, 1.8);
  ok(st.z < h.door.z - 0.8, 'rumah desa ' + h.id + ': bisa masuk (z ' + st.z.toFixed(1) + ')');
}

console.log('[W2-4] Hutan');
ok(FOREST.length >= 150, FOREST.length + ' pohon di hutan');
ok(FOREST.every((t) => Math.abs(t.x) < WORLD.bound && Math.abs(t.z) < WORLD.bound && !(Math.abs(t.x) < 158 && Math.abs(t.z) < 158)), 'pohon hanya di luar kota dan di dalam batas dunia');
ok(FOREST.every((t) => lakeQ(t.x, t.z) > 2.5), 'pohon tidak di danau');
ok(FOREST.every((t) => !SHOPS.concat(VILLAGE).some((b) => Math.abs(t.x - b.x) < b.w / 2 + 3 && t.z > b.z - b.d / 2 - 3 && t.z < b.z + b.d / 2 + 7)), 'pohon tidak menutup bangunan/pintu');
const tr = FOREST[0], st3 = createPlayerState(tr.x, tr.z - 3, 0);
walk(st3, 0, 1, 2);
ok(Math.hypot(st3.x - tr.x, st3.z - tr.z) > 0.7, 'pohon memblokir pemain');
ok(ROADS.every((r) => FOREST.every((t) => r.w > 100 ? Math.abs(t.z - r.z) > r.d / 2 + 1 : Math.abs(t.x - r.x) > r.w / 2 + 1)), 'jalan bebas pohon');

console.log('[W2-5] Penjual dan belanja');
const A = mk('Beli');
at(A, SHOPS[0].spot.x, SHOPS[0].spot.z);
let m = doAction(room, A, 'interact');
ok(/Tekan E lagi/.test(m), 'E pertama menampilkan harga', m);
m = doAction(room, A, 'interact');
ok(/Membeli Joran/.test(m) && hasRod(A) && A.money === 420, 'E kedua membeli joran Rp 80', m);
m = doAction(room, A, 'interact');
ok(/sudah punya joran/.test(m), 'tidak membeli joran dua kali', m);
const B = mk('Lapar');
B.hp = 20; at(B, SHOPS.find((s) => s.id === 'apotek').spot.x, SHOPS.find((s) => s.id === 'apotek').spot.z);
doAction(room, B, 'interact'); m = doAction(room, B, 'interact');
ok(B.hp === 90 && B.money === 450, 'apotek: obat HP +70 seharga Rp 50', m + ' hp=' + B.hp);
for (const sh of SHOPS) {
  const q = mk('T' + sh.id); q.hp = 30; q.money = 1000; at(q, sh.spot.x, sh.spot.z);
  if (sh.item.key === 'rod') continue;
  doAction(room, q, 'interact'); const r = doAction(room, q, 'interact');
  ok(/Membeli/.test(r) && q.money === 1000 - sh.item.price, sh.vendor + ': ' + sh.item.name + ' dapat dibeli', r);
}
const C = mk('Miskin'); C.money = 5; at(C, SHOPS[0].spot.x, SHOPS[0].spot.z);
doAction(room, C, 'interact'); m = doAction(room, C, 'interact');
ok(/kurang/.test(m) && C.money === 5, 'uang kurang: ditolak', m);

console.log('[W2-6] Memancing');
const F = mk('Pemancing');
at(F, LAKE.x - LAKE.rx - 3, LAKE.z);
ok(/belum punya joran/.test(fishAction(F)), 'tanpa joran tidak bisa memancing');
at(F, SHOPS[0].spot.x, SHOPS[0].spot.z);
doAction(room, F, 'interact'); doAction(room, F, 'interact');
ok(hasRod(F), 'joran dibeli');
at(F, 0, 0);
ok(/tepi danau/.test(fishAction(F)), 'jauh dari danau: ditolak');
at(F, LAKE.x - LAKE.rx - 3, LAKE.z);
const t0 = 1_000_000;
ok(/Kail dilempar/.test(fishAction(F, t0, () => 0)), 'lempar kail');
ok(F.fishing.s === 'wait' && F.fishing.biteAt === t0 + 3000, 'menunggu gigitan 3-9 detik');
fishTick(room, t0 + 1000);
ok(F.fishing.s === 'wait', 'belum menggigit sebelum waktunya');
fishTick(room, t0 + 3100);
ok(F.fishing.s === 'bite' && F.socket.ev.some((e) => e[0] === 'fish' && e[1].s === 'bite'), 'ikan menggigit dan klien diberi tahu');
const got = fishAction(F, t0 + 3200, () => 0);
ok(/Dapat Teri/.test(got) && F.fishBag.length === 1 && F.fishing.s === 'idle', 'menarik tepat waktu: ikan didapat', got);
fishAction(F, t0 + 4000, () => 0); fishTick(room, t0 + 7100); fishTick(room, t0 + 9000);
ok(F.fishing.s === 'idle' && F.fishBag.length === 1, 'terlambat menarik: ikan lepas');
fishAction(F, t0 + 10000, () => 0);
ok(/Terlalu cepat/.test(fishAction(F, t0 + 10100)) && F.fishing.s === 'idle', 'menarik terlalu cepat: ikan kabur');
fishAction(F, t0 + 11000, () => 0); at(F, 0, 0); fishTick(room, t0 + 11500);
ok(F.fishing.s === 'idle', 'berjalan menjauh membatalkan memancing');
F.fishBag.push({ name: 'Koi emas', price: 120 });
const before = F.money, sushi = SHOPS.find((s) => s.id === 'sushi');
at(F, sushi.spot.x, sushi.spot.z);
m = doAction(room, F, 'interact');
ok(F.fishBag.length === 0 && F.money === before + Math.round(5 * 1.6) + 192, 'Sushi Bar membeli ikan +60% -> Rp ' + (F.money - before), m);
let c = 0; for (let i = 0; i < 1000; i++) if (rollFish(i / 1000).name === 'Arwana') c++;
ok(c > 0 && c < 30 && FISH.length === 6, 'Arwana langka (' + c + '/1000), 6 jenis ikan');

console.log(`\nHasil Dunia 2: ${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
