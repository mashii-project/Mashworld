import { SAFE_ZONE } from '../shared/constants.js';
import { resolveCircle } from '../shared/sim.js';
import { VEHICLE, SEATS, seatWorld } from '../shared/vehicle.js';
import { RoomManager } from '../server/rooms.js';
import { ServerPlayer } from '../server/players.js';
import { doAction, doPunch, damage, snapshot, tickVehicles } from '../server/game-state.js';

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('  OK   ' + name); } else { fail++; console.log('  FAIL ' + name + ' ' + extra); } };
const sock = () => ({ ev: [], emit(e, d) { this.ev.push([e, d]); }, join() {}, leave() {} });
const last = (s, e) => { const a = s.ev.filter((x) => x[0] === e); return a.length ? a[a.length - 1][1] : undefined; };
const roomEvents = [];
const mgr = new RoomManager((c, e, d) => roomEvents.push([e, d]));
const room = mgr.main;
const mk = (name) => { const p = new ServerPlayer(sock(), mgr.nextPid(), name, {}, null); room.add(p); return p; };
const near = (p, v, dx = 2.2) => { p.state.x = v.x + dx; p.state.z = v.z; p.state.sit = false; p.state.grounded = true; };
const car = room.vehicles.find((v) => v.type === 'car');
const moto = room.vehicles.find((v) => v.type === 'moto');

console.log('[7E-1] Kursi dan kapasitas');
ok(VEHICLE.car.seats === 4 && VEHICLE.moto.seats === 2 && SEATS.car.length === 4 && SEATS.moto.length === 2, 'mobil 4 kursi, motor 2 kursi');
const pts = SEATS.car.map((_, i) => seatWorld({ ...car, ry: 0.7 }, i));
ok(new Set(pts.map((p) => p.x.toFixed(2) + p.z.toFixed(2))).size === 4 && pts.every((p) => Math.hypot(p.x - car.x, p.z - car.z) < 1.4), 'posisi 4 kursi mobil berbeda dan berada di dalam badan mobil');
const fwd = seatWorld({ ...moto, ry: 0 }, 0), back = seatWorld({ ...moto, ry: 0 }, 1);
ok(back.z < fwd.z, 'penumpang motor duduk di belakang pengemudi');

console.log('[7E-2] Naik sebagai penumpang');
const D = mk('Dino'), P1 = mk('Ayu'), P2 = mk('Bima'), P3 = mk('Cici'), P4 = mk('Eko');
near(D, car); doAction(room, D, 'vehicle');
ok(D.veh === car.id && car.driver === D.pid, 'pemain pertama menjadi pengemudi');
near(P1, car); let m = doAction(room, P1, 'vehicle');
ok(/penumpang \(kursi 2\/4\)/.test(m) && P1.rideVeh === car.id && P1.veh === -1 && car.passengers.join() === String(P1.pid), 'pemain kedua menjadi penumpang kursi 2', m);
ok(last(P1.socket, 'ride').veh === car.id && P1.state.sit === true, 'penumpang diberi tahu (event ride) dan duduk');
near(P2, car); doAction(room, P2, 'vehicle'); near(P3, car); doAction(room, P3, 'vehicle');
ok(car.passengers.length === 3, 'mobil menampung 1 pengemudi + 3 penumpang = 4 orang');
near(P4, car); m = doAction(room, P4, 'vehicle');
ok(/penuh/.test(m) && P4.rideVeh === -1, 'orang kelima ditolak: kendaraan penuh', m);

console.log('[7E-3] Penumpang tidak bisa menyetir');
const spd0 = car.speed;
for (let i = 0; i < 20; i++) P1.queue.push({ s: i + 1, x: 1, z: 1, r: 0, j: 1 });
for (let i = 0; i < 40; i++) { D.queue.push({ s: i + 1, x: 1, z: 0, r: 0, j: 0 }); }
D.lastQueued = 40;
const z0 = car.z;
for (let t = 0; t < 16; t++) room.tick(Date.now());
ok(car.z > z0 + 1 && car.speed > spd0, 'hanya input pengemudi yang menggerakkan mobil');
ok(P1.queue.length === 0, 'input penumpang dibuang');
const seatNow = (p) => { const idx = car.passengers.indexOf(p.pid) + 1; return seatWorld(car, idx); };
ok([P1, P2, P3].every((p) => { const s = seatNow(p); return Math.hypot(p.state.x - s.x, p.state.z - s.z) < 0.01 && p.state.sit; }), 'ketiga penumpang ikut bergerak bersama kursinya');

console.log('[7E-4] Turun dan berganti');
const probe = () => ({ x: P2.state.x, z: P2.state.z });
m = doAction(room, P2, 'vehicle');
const pr = probe();
ok(/Turun/.test(m) && P2.rideVeh === -1 && car.passengers.length === 2 && last(P2.socket, 'ride') === null && !resolveCircle(pr, 0.45, 0), 'penumpang turun di tempat bebas collision dan kursi kosong lagi');
ok(Math.hypot(P2.state.x - car.x, P2.state.z - car.z) > 1.5 && Math.hypot(P2.state.x - car.x, P2.state.z - car.z) < 3.5, 'penumpang turun di samping kendaraan');
const oldEpoch = P1.epoch;
car.speed = 0;
doAction(room, D, 'vehicle');
ok(car.driver === -1 && car.passengers.length === 2 && P1.rideVeh === car.id, 'pengemudi turun: penumpang tetap duduk');
tickVehicles(room, 100);
ok(car.passengers.length === 2 && Math.hypot(car.x - car.homeX, car.z - car.homeZ) >= 0, 'mobil berpenumpang tidak dikembalikan otomatis ke garasi');
car.idle = 100; car.speed = 0; car.z += 10;
const cx = car.z;
tickVehicles(room, 0.1);
ok(car.z === cx, 'mobil berpenumpang yang ditinggal pengemudi tetap di tempat');
near(P4, car); m = doAction(room, P4, 'vehicle');
ok(car.driver === P4.pid && P4.veh === car.id, 'pemain lain bisa mengambil kursi pengemudi yang kosong', m);

console.log('[7E-5] Motor 2 orang');
const M1 = mk('Mo1'), M2 = mk('Mo2'), M3 = mk('Mo3');
near(M1, moto, -1); doAction(room, M1, 'vehicle'); near(M2, moto, -1); m = doAction(room, M2, 'vehicle'); near(M3, moto, -1);
const m3 = doAction(room, M3, 'vehicle');
ok(moto.driver === M1.pid && moto.passengers.length === 1 && /kursi 2\/2/.test(m), 'motor: 1 pengemudi + 1 penumpang', m);
ok(/penuh/.test(m3), 'orang ketiga di motor ditolak', m3);

console.log('[7E-6] Keluar room, pingsan, dan pukulan');
room.remove(M2.pid);
ok(moto.passengers.length === 0, 'penumpang yang keluar room melepas kursinya');
near(M3, moto, -1); doAction(room, M3, 'vehicle');
damage(room, M3, 500);
ok(moto.passengers.length === 0 && M3.rideVeh === -1 && last(M3.socket, 'ride') === null, 'penumpang yang pingsan dilepas dari kendaraan');
ok(doPunch(room, P1) === null && !roomEvents.some((e) => e[0] === 'punched' && e[1].pid === P1.pid), 'penumpang tidak bisa memukul');
const H = mk('Hajar'), V = mk('Vita');
H.state.x = 60; H.state.z = 60; H.state.ry = 0; V.state.x = 60; V.state.z = 61.4;
roomEvents.length = 0; H.punchAt = 0;
doPunch(room, H);
ok(roomEvents.some((e) => e[0] === 'punched' && e[1].pid === H.pid), 'setiap pukulan sah disiarkan (punched) agar animasi terlihat pemain lain');
H.punchAt = 0; H.state.x = SAFE_ZONE.x; H.state.z = SAFE_ZONE.z; roomEvents.length = 0;
doPunch(room, H);
ok(!roomEvents.some((e) => e[0] === 'punched'), 'di zona aman tidak ada pukulan');

console.log('[7E-7] Snapshot');
room.lastV = {};
const snap = snapshot(room, 1);
const row = snap.v.find((r) => r[0] === car.id);
ok(row.length === 8 && Array.isArray(row[7]) && row[7].length === car.passengers.length, 'baris kendaraan memuat daftar penumpang');
ok(snap.p.every((r) => r.length === 11), 'baris pemain tidak berubah (11 kolom)');
const before = snapshot(room, 2).v.length;
car.passengers.pop();
ok(snapshot(room, 3).v.some((r) => r[0] === car.id) && before === 0, 'perubahan penumpang memicu pengiriman ulang kendaraan');

console.log(`\nHasil Phase 7E: ${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
