import { PLAYER } from '../shared/constants.js';
import { resolveCircle } from '../shared/sim.js';
import { HELI, helisOf, heliNear, heliInput, heliTick, HELI_SEATS, seatPos } from '../server/heli.js';
import { RoomManager } from '../server/rooms.js';
import { ServerPlayer } from '../server/players.js';
import { doAction, doPunch, damage, snapshot } from '../server/game-state.js';

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('  OK   ' + name); } else { fail++; console.log('  FAIL ' + name + ' ' + extra); } };
const sock = () => ({ ev: [], emit(e, d) { this.ev.push([e, d]); }, join() {}, leave() {} });
const last = (s, e) => { const a = s.ev.filter((x) => x[0] === e); return a.length ? a[a.length - 1][1] : undefined; };
const mgr = new RoomManager(() => {});
const room = mgr.main;
const mk = (name) => { const p = new ServerPlayer(sock(), mgr.nextPid(), name, {}, null); room.add(p); return p; };
const at = (p, x, z) => { p.state.x = x; p.state.z = z; p.state.sit = false; p.state.grounded = true; };
const heli = helisOf(room)[0];
const fly = (pilot, inp, ticks) => { for (let t = 0; t < ticks; t++) { heliInput(room, pilot, inp); room.tick(Date.now()); } };

console.log('[Heli-1] Posisi dan kursi');
ok(HELI_SEATS.length === 4, 'helikopter punya 4 kursi (1 pilot + 3 penumpang)');
const A = mk('A'), B = mk('B');
at(A, heli.x + 2, heli.z); at(B, heli.x + 8, heli.z);
ok(heliNear(room, A) === heli, 'helikopter terdeteksi bila dekat');
ok(heliNear(room, B) === null, 'terlalu jauh: tidak terdeteksi');
const seats = [0, 1, 2, 3].map((i) => seatPos(heli, i));
ok(new Set(seats.map((s) => s.x.toFixed(2) + s.z.toFixed(2))).size === 4, 'posisi 4 kursi berbeda');
ok(!resolveCircle({ x: heli.x, z: heli.z }, HELI.radius, 0), 'titik helikopter diparkir bebas collision');

console.log('[Heli-2] Naik dan kapasitas');
const P = [mk('P1'), mk('P2'), mk('P3'), mk('P4'), mk('P5')];
for (const p of P) { at(p, heli.x + 2, heli.z); p.lastMsg = doAction(room, p, 'vehicle'); }
ok(/pilot/.test(P[0].lastMsg) && heli.seats[0] === P[0].pid && P[0].heliId === 0, 'pemain pertama menjadi pilot', P[0].lastMsg);
ok([1, 2, 3].every((i) => /penumpang \(kursi \d\/4\)/.test(P[i].lastMsg) && P[i].heliId === 0), '3 pemain berikutnya menjadi penumpang');
ok(/penuh/.test(P[4].lastMsg) && P[4].heliId === -1, 'pemain kelima ditolak: helikopter penuh', P[4].lastMsg);
ok(P.slice(0, 4).every((p) => last(p.socket, 'ride') && last(p.socket, 'ride').heli === 0), 'semua penumpang diberi tahu (event ride)');

console.log('[Heli-3] Hanya pilot mengendalikan');
for (let i = 0; i < 30; i++) { P[1].queue.push({ s: i + 1, x: 1, z: 0, r: 0, j: 1 }); P[2].queue.push({ s: i + 1, x: 0, z: 1, r: 0, j: 0 }); }
fly(P[0], { f: 1, y: 1, l: 0 }, 20);
ok(heli.y > 0.5 && heli.speed > 0.5, 'pilot: naik dan maju');
ok(P[1].queue.length === 0 && P[2].queue.length === 0, 'input penumpang dibuang');
fly(P[0], { f: 0, y: 0.4, l: 0 }, 10);
const hold = { x: heli.x, y: heli.y };
for (let t = 0; t < 8; t++) { heliInput(room, P[1], { f: 1, y: 1, l: 1 }); heliInput(room, P[0], { f: 0, y: 0, l: 0 }); heliTick(room, 0, Date.now()); }
ok(heli.x === hold.x && heli.y === hold.y, 'input penumpang tidak mengubah helikopter');
fly(P[0], { f: 0, y: -1, l: 0 }, 120);
ok(heli.y === 0, 'pilot menekan turun sampai helikopter mendarat');
fly(P[0], { f: 1, y: 0, l: 0 }, 8);
ok(heli.speed === 0, 'helikopter di tanah tidak bisa maju (harus naik dulu)');

console.log('[Heli-4] Terbang dan mendarat');
fly(P[0], { f: 0, y: 1, l: 0 }, 25);
ok(heli.y > 3, 'helikopter naik');
const fx = heli.x, fz = heli.z;
fly(P[0], { f: 1, y: 0.3, l: 0 }, 30);
ok(Math.hypot(heli.x - fx, heli.z - fz) > 5, 'helikopter maju saat terbang');
ok(P.slice(0, 4).every((p) => { const s = seatPos(heli, heli.seats.indexOf(p.pid)); return Math.hypot(p.state.x - s.x, p.state.z - s.z) < 0.01 && p.state.sit && p.state.y === heli.y; }), 'semua penumpang mengikuti posisi helikopter');
const ry0 = heli.ry;
fly(P[0], { f: 0, y: 0.3, l: 1 }, 15);
ok(Math.abs(heli.ry - ry0) > 0.3, 'pilot bisa berbelok (yaw)');
ok(doAction(room, P[0], 'vehicle') === 'Mendaratlah dulu sebelum turun', 'pilot tidak bisa turun saat masih terbang');
fly(P[0], { f: 0, y: -1, l: 0 }, 160);
ok(heli.y === 0 && heli.speed === 0, 'helikopter mendarat dan berhenti');

console.log('[Heli-5] Turun dan pukulan');
let m = doAction(room, P[1], 'vehicle');
ok(/Turun/.test(m) && P[1].heliId === -1 && heli.seats.indexOf(P[1].pid) === -1 && last(P[1].socket, 'ride') === null, 'penumpang bisa turun saat mendarat', m);
ok(!resolveCircle({ x: P[1].state.x, z: P[1].state.z }, PLAYER.radius, 0), 'penumpang turun di tempat bebas collision');
m = doAction(room, P[0], 'vehicle');
ok(/Turun/.test(m) && heli.seats[0] === -1, 'pilot bisa turun setelah mendarat', m);
const H = mk('Hajar'), V = mk('Vita');
H.state.x = 60; H.state.z = 60; H.state.ry = 0; V.state.x = 60; V.state.z = 61.4; H.punchAt = 0;
doPunch(room, H);
ok(V.hp === 92, 'pukulan tetap bekerja untuk pemain di darat');
at(H, heli.x + 2, heli.z); doAction(room, H, 'vehicle');
ok(doPunch(room, H) === null, 'pilot tidak bisa memukul saat di helikopter');
damage(room, H, 500);
ok(H.heliId === -1 && heli.seats[0] === -1, 'pilot yang pingsan dilepas dari helikopter');
const Q = mk('Quit'); at(Q, heli.x + 2, heli.z); doAction(room, Q, 'vehicle');
room.remove(Q.pid);
ok(heli.seats.every((s) => s !== Q.pid), 'pemain keluar room melepas kursi helikopter');

console.log('[Heli-6] Snapshot dan event');
ok(snapshot(room, 1).p.every((r) => r.length === 11), 'format snapshot pemain tetap 11 kolom');
const evs = []; room.emit = (c, e, d) => evs.push([e, d]);
heliTick(room, 1 / 15);
ok(evs.some((e) => e[0] === 'helis' && Array.isArray(e[1][0]) && e[1][0].length === 7), 'posisi helikopter dikirim ke klien');
console.log(`\nHasil Helikopter: ${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
