import { NET, SIM, PLAYER, HP, SAFE_ZONE } from '../shared/constants.js';
import { Predictor } from '../shared/prediction.js';
import { GARAGE, BUILDINGS, VENDING } from '../shared/map.js';
import { resolveCircle } from '../shared/sim.js';
import { VEHICLE, VEHICLE_SPAWNS, createVehicle, stepVehicle } from '../shared/vehicle.js';
import { RoomManager } from '../server/rooms.js';
import { ServerPlayer } from '../server/players.js';
import { doAction, HEAL_POINTS, inSafeZone } from '../server/game-state.js';
import { sanitizeName, sanitizeChat, sanitizeCode, makeLimiter, parseCmdBatch } from '../server/validation.js';

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('  OK   ' + name); } else { fail++; console.log('  FAIL ' + name + ' ' + extra); } };
const fakeSocket = (id) => ({ id, notices: [], emit(ev, d) { if (ev === 'notice') this.notices.push(d); }, join() {}, leave() {} });
const make = (emit = () => {}) => new RoomManager(emit);
const mkp = (mgr, name) => new ServerPlayer(fakeSocket(name), mgr.nextPid(), name, {}, null);
const feed = (p, n, th, st, b, startSeq) => { for (let i = 0; i < n; i++) p.queue.push({ s: startSeq + i, x: th, z: st, r: b, j: 0 }); p.lastQueued = startSeq + n - 1; };

console.log('[4] Validasi input');
ok(sanitizeName('  Rina<script>  ') === 'Rinascript', 'nickname dibersihkan dari simbol');
ok(sanitizeName('a') === null && sanitizeName(123) === null, 'nickname terlalu pendek / bukan string ditolak');
ok(sanitizeChat('  halo\u0000   dunia ') === 'halo dunia', 'chat dibersihkan');
ok(sanitizeCode('ab-c d') === 'ABCD' && sanitizeCode('a') === null, 'kode room dinormalkan');
let clock = 0;
const lim = makeLimiter(1, 3, () => clock);
ok(lim() && lim() && lim() && !lim(), 'rate limiter menahan burst');
const b0 = parseCmdBatch({ e: 2, c: [[1, 99, -99, 1, 0], [2, 'x', 0, 0, 0], 'bad'] });
ok(b0.list.length === 2 && b0.list[0].x === 1.5 && b0.list[0].z === -1.5, 'perintah di-clamp dan data rusak dibuang');

console.log('[5] Room dan pemain');
const mgr = make();
const room = mgr.main;
const ps = ['A1', 'B2', 'C3', 'D4'].map((n) => mkp(mgr, n));
ps.forEach((p) => room.add(p));
ok(room.size === NET.maxPlayers, 'room menampung 4 pemain');
ok(new Set(ps.map((p) => p.state.x + ',' + p.state.z)).size === 4, '4 pemain mendapat spawn berbeda');
ok(ps.every((p) => p.hp === HP.max && inSafeZone(p.state.x, p.state.z)), 'pemain baru berada di zona aman dengan HP penuh');
mgr.createRoom(); mgr.createRoom();
ok(mgr.createRoom() === null, `jumlah room dibatasi (${NET.maxRooms})`);
const h = ps[0];
feed(h, 24, 0, -1, 1, 1);
mgr.tick();
ok(h.lastSeq >= 1 && h.lastSeq <= 3, `1 tick hanya memproses <= 3 perintah (diproses ${h.lastSeq})`);

console.log('[6] Kendaraan di depan GARAGE');
const vs = VEHICLE_SPAWNS.map((s, i) => createVehicle(i, s));
ok(vs.length === 7 && vs.filter((v) => v.type === 'car').length === 4 && vs.filter((v) => v.type === 'moto').length === 3, '4 mobil dan 3 motor');
const garage = BUILDINGS.find((b) => b.kind === 'garage');
ok(garage.x === GARAGE.x && vs.every((v) => v.z > garage.z + garage.d / 2 + 2 && v.z < garage.z + garage.d / 2 + 12 && Math.abs(v.x - GARAGE.x) < 25), 'semua kendaraan berada tepat di depan (selatan) GARAGE, 2-12 m dari dinding');
let hit = 0;
for (const v of vs) for (const off of VEHICLE[v.type].circles) { const c = { x: v.x + Math.sin(v.ry) * off, z: v.z + Math.cos(v.ry) * off }; if (resolveCircle(c, VEHICLE[v.type].radius, 0)) hit++; }
ok(hit === 0, 'semua titik spawn kendaraan bebas collision');
let overlap = 0;
for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) if (Math.hypot(vs[i].x - vs[j].x, vs[i].z - vs[j].z) < VEHICLE[vs[i].type].hit + VEHICLE[vs[j].type].hit) overlap++;
ok(overlap === 0, 'kendaraan tidak saling menumpuk saat spawn');
ok(HEAL_POINTS.length > 0, `ada ${HEAL_POINTS.length} titik pemulihan HP`);

console.log('[7] Fisika kendaraan');
const car = createVehicle(0, { type: 'car', x: 0, z: 40, ry: Math.PI, color: 0 });
for (let i = 0; i < 90; i++) stepVehicle(car, { th: 1, st: 0, b: 0 }, SIM.dt);
ok(car.speed > 20 && car.z < 40 - 25, `mobil melaju lurus (kecepatan ${car.speed.toFixed(1)} m/s)`);
for (let i = 0; i < 15; i++) stepVehicle(car, { th: 0, st: 1, b: 0 }, SIM.dt);
ok(car.x > 0.3 && car.ry < Math.PI && car.ry > 0, 'steer kanan membelokkan mobil ke kanan', `x=${car.x.toFixed(2)} ry=${car.ry.toFixed(2)}`);
for (let i = 0; i < 40; i++) stepVehicle(car, { th: 0, st: 0, b: 1 }, SIM.dt);
ok(Math.abs(car.speed) < 0.01, 'rem menghentikan mobil');
const rev = createVehicle(1, { type: 'car', x: 0, z: 40, ry: Math.PI, color: 0 });
for (let i = 0; i < 30; i++) stepVehicle(rev, { th: -1, st: 0, b: 0 }, SIM.dt);
ok(rev.speed < -3 && rev.z > 40, 'mundur menggerakkan mobil ke belakang');
const tw = BUILDINGS.find((b) => b.kind === 'tower');
const crashCar = createVehicle(2, { type: 'car', x: tw.x, z: tw.z + tw.d / 2 + 14, ry: Math.PI, color: 0 });
let maxCrash = 0;
for (let i = 0; i < 120; i++) maxCrash = Math.max(maxCrash, stepVehicle(crashCar, { th: 1, st: 0, b: 0 }, SIM.dt));
ok(maxCrash > 5 && crashCar.z - 1.0 >= tw.z + tw.d / 2 - 0.05, `mobil menabrak gedung dan tertahan (tabrakan ${maxCrash.toFixed(1)})`);
const mo = createVehicle(3, { type: 'moto', x: 0, z: 60, ry: Math.PI, color: 0 });
for (let i = 0; i < 90; i++) stepVehicle(mo, { th: 1, st: 0, b: 0 }, SIM.dt);
ok(mo.speed > 24, `motor lebih cepat dari mobil (${mo.speed.toFixed(1)} m/s)`);

console.log('[8] Naik, mengemudi, turun (server)');
const m2 = make();
const r2 = m2.main;
const A = mkp(m2, 'Aqua'), B = mkp(m2, 'Bima');
r2.add(A); r2.add(B);
const car0 = r2.vehicles[0];
A.state.x = car0.x + 2; A.state.z = car0.z;
B.state.x = car0.x + 2; B.state.z = car0.z + 1;
const e0 = A.epoch;
ok(/Naik/.test(doAction(r2, A, 'vehicle')) && A.veh === 0 && car0.driver === A.pid && A.epoch > e0, 'pemain naik mobil terdekat dan epoch naik');
const bMsg = doAction(r2, B, 'vehicle');
ok(B.veh !== 0 && car0.driver === A.pid, 'pemain lain tidak bisa merebut mobil yang sedang dipakai', bMsg);
const far = mkp(m2, 'Jauh');
r2.players.delete(B.pid); B.room = null;
r2.add(far); far.state.x = 60; far.state.z = -100;
ok(/Tidak ada/.test(doAction(r2, far, 'vehicle')) && far.veh === -1, 'tidak bisa naik jika terlalu jauh');
const zStart = car0.z;
let seq = 1;
for (let t = 0; t < 12; t++) { feed(A, 3, 1, 0, 0, seq); seq += 3; m2.tick(); }
ok(car0.speed > 5 && car0.z > zStart + 3, `pengemudi menggerakkan mobil lewat input (z ${zStart} -> ${car0.z.toFixed(1)})`);
ok(Math.hypot(A.state.x - car0.x, A.state.z - car0.z) < 0.01, 'posisi pemain mengikuti kendaraan');
const holder = { s: null };
const mm = make((c, ev, d) => { if (ev === 'snap') holder.s = d; });
const P = mkp(mm, 'P'); mm.main.add(P); mm.tick();
ok(holder.s.v.length === 7 && holder.s.p[0].length === 11, 'snapshot pertama memuat semua kendaraan dan HP pemain');
mm.tick();
ok(holder.s.v.length === 0, 'snapshot berikutnya tidak mengirim kendaraan yang diam (hemat bandwidth)');
const eExit = A.epoch;
const msgExit = doAction(r2, A, 'vehicle');
const probe = { x: A.state.x, z: A.state.z };
ok(/Turun/.test(msgExit) && A.veh === -1 && car0.driver === -1 && A.epoch > eExit, 'pemain turun dan kendaraan dibebaskan');
ok(!resolveCircle(probe, PLAYER.radius, 0), 'pemain muncul di posisi bebas collision setelah turun');
for (let t = 0; t < 120; t++) m2.tick();
ok(Math.abs(car0.speed) < 0.01, 'mobil kosong meluncur lalu berhenti');
doAction(r2, A, 'vehicle');
r2.remove(A.pid);
ok(car0.driver === -1, 'kendaraan dibebaskan saat pemain keluar/terputus');
const m3 = make(); const r4 = m3.main;
const va = r4.vehicles[0], vb = r4.vehicles[1];
vb.x = va.x + 1.5; vb.z = va.z; va.speed = 5; vb.speed = 0;
const Q = mkp(m3, 'Q'); r4.add(Q);
m3.tick();
ok(Math.hypot(va.x - vb.x, va.z - vb.z) >= VEHICLE.car.hit * 2 - 0.01, 'dua mobil saling terdorong, tidak menumpuk');

console.log('[9] HP, zona aman, dan pemulihan');
const m5 = make(); const r5 = m5.main;
const H = mkp(m5, 'Hana'); r5.add(H);
const cv = r5.vehicles[0];
const t5 = BUILDINGS.find((b) => b.kind === 'tower');
cv.x = t5.x; cv.z = t5.z + t5.d / 2 + 18; cv.ry = Math.PI;
H.state.x = cv.x + 2; H.state.z = cv.z; H.state.y = 0;
ok(/Naik/.test(doAction(r5, H, 'vehicle')), 'pemain naik mobil di dekat tower');
let seq2 = 1;
for (let t = 0; t < 80 && H.veh >= 0 && H.hp === HP.max; t++) { feed(H, 3, 1, 0, 0, seq2); seq2 += 3; m5.tick(); }
ok(H.hp < HP.max, `tabrakan keras mengurangi HP (HP ${Math.round(H.hp)})`);
H.veh >= 0 && doAction(r5, H, 'vehicle');
H.state.x = SAFE_ZONE.x; H.state.z = SAFE_ZONE.z; H.hp = 30;
for (let i = 0; i < 20; i++) m5.tick();
ok(H.hp > 30, `HP pulih di zona aman (30 -> ${Math.round(H.hp)})`);
H.state.x = 60; H.state.z = -110; H.hp = 30;
for (let i = 0; i < 20; i++) m5.tick();
ok(H.hp === 30, 'HP tidak pulih di luar zona aman');
const vm = VENDING[0];
H.state.x = vm.x + 1; H.state.z = vm.z + 0.5; H.state.sit = false; H.hp = 50; H.healAt = 0;
const hm = doAction(r5, H, 'interact');
ok(H.hp === 65 && /HP \+15/.test(hm), `mesin minuman memulihkan HP (+15) -> ${H.hp}`);
ok(/Tunggu/.test(doAction(r5, H, 'interact')) && H.hp === 65, 'pembelian beruntun ditahan cooldown');
const shopPoint = HEAL_POINTS.find((p) => p.amount === 40);
H.state.x = shopPoint.x; H.state.z = shopPoint.z; H.hp = 20; H.healAt = 0;
doAction(r5, H, 'interact');
ok(H.hp === 60, 'toko memulihkan HP +40');
cv.driver = -1;
doAction(r5, H, 'vehicle');
H.hp = 5; H.state.x = cv.x + 1; H.state.z = cv.z;
const k = r5.vehicles[1]; H.state.x = k.x + 1; H.state.z = k.z;
doAction(r5, H, 'vehicle');
const bump = (await import('../server/game-state.js')).damage;
bump(r5, H, 50);
ok(H.hp === HP.max && H.veh === -1 && k.driver === -1 && inSafeZone(H.state.x, H.state.z), 'HP habis: pingsan, kendaraan dibebaskan, kembali ke spawn dengan HP penuh');
ok(H.socket.notices.some((n) => /pingsan/.test(n)), 'pemain diberi tahu saat pingsan');

console.log('[10] Simulasi klien-server: naik mobil, menyetir, turun (latensi 60 ms)');
const m4 = make((code, ev, data) => { if (ev === 'snap') toClient.push({ at: t + 0.06, data }); });
const sp = mkp(m4, 'Sim'); m4.main.add(sp);
const known = {};
m4.main.vehicleList().forEach((v) => { known[v.id] = { ...v }; });
const toServer = [], toClient = [];
let t = 0;
const pred = new Predictor({ x: sp.state.x, y: 0, z: sp.state.z, ry: sp.state.ry, vy: 0, epoch: sp.epoch });
const target = m4.main.vehicles[0];
let nextTick = 0, resets = 0, acted = 0;
const total = 30 * 26;
for (let kk = 0; kk < total; kk++) {
  t = kk / 30;
  if (kk === 5) { sp.state.x = target.x + 2; sp.state.z = target.z - 1; pred.state.x = sp.state.x; pred.state.z = sp.state.z; }
  if (kk === 60) { doAction(m4.main, sp, 'vehicle'); acted++; }
  if (kk === 30 * 14) { doAction(m4.main, sp, 'vehicle'); acted++; }
  let raw;
  if (pred.mode === 'veh') {
    const s = kk / 30 - 2;
    raw = s < 3 ? { t: 1, st: 0, b: 0 } : s < 5 ? { t: 1, st: 1, b: 0 } : s < 8 ? { t: 1, st: -0.6, b: 0 } : { t: 0, st: 0, b: 1 };
  } else raw = kk < 60 ? { x: 0, z: 0 } : { x: 0, z: -0.5, r: 0, j: 0 };
  pred.step(raw);
  if (kk % 2 === 1) toServer.push({ at: t + 0.06, e: pred.epoch, c: pred.takeOutbox() });
  while (toServer.length && toServer[0].at <= t) {
    const msg = toServer.shift();
    const batch = parseCmdBatch({ e: msg.e, c: msg.c });
    if (batch.epoch !== sp.epoch) continue;
    for (const c of batch.list) { if (c.s <= sp.lastQueued) continue; sp.queue.push(c); sp.lastQueued = c.s; }
  }
  while (nextTick <= t) { m4.tick(); nextTick += NET.tickDt; }
  while (toClient.length && toClient[0].at <= t) {
    const data = toClient.shift().data;
    for (const r of data.v) known[r[0]] = { ...known[r[0]], x: r[1], z: r[2], ry: r[3], speed: r[4], steer: r[5], driver: r[6] };
    const row = data.p.find((r) => r[0] === sp.pid);
    const vsrv = row[9] >= 0 ? known[row[9]] : null;
    if (pred.reconcile(row, vsrv) === 'reset') resets++;
  }
}
const errV = Math.hypot(pred.state.x - sp.state.x, pred.state.z - sp.state.z);
ok(acted === 2 && resets >= 2, `perpindahan mode (naik dan turun) disinkronkan lewat epoch (reset ${resets}x)`);
ok(sp.veh === -1 && pred.mode === 'foot', 'akhirnya kembali berjalan kaki di server dan klien');
ok(pred.corrections <= 3, `koreksi prediksi sedikit selama menyetir (${pred.corrections}x)`);
ok(errV < 0.5, `posisi pejalan kaki klien ~ server di akhir (selisih ${errV.toFixed(3)} m)`);
ok(Math.hypot(target.x - 104, target.z - 40) > 15, `mobil benar-benar berpindah tempat di server (${Math.hypot(target.x - 104, target.z - 40).toFixed(0)} m)`);

console.log(`\nHasil jaringan: ${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
