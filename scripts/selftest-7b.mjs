import { HOMES, SPAWN } from '../shared/map.js';
import { SAFE_ZONE, HP } from '../shared/constants.js';
import { RoomManager } from '../server/rooms.js';
import { ServerPlayer } from '../server/players.js';
import { doAction, doPunch, PUNCH, snapshot } from '../server/game-state.js';
import { ECON, openAccount, saveAccount, loadOwners, homeList, incomeTick, setOnChange } from '../server/economy.js';
import { getAccountRow, resetMemory } from '../server/database.js';

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('  OK   ' + name); } else { fail++; console.log('  FAIL ' + name + ' ' + extra); } };
const sock = () => ({ ev: [], emit(e, d) { this.ev.push([e, d]); }, join() {}, leave() {} });
const last = (s, e) => { const a = s.ev.filter((x) => x[0] === e); return a.length ? a[a.length - 1][1] : undefined; };

const events = [];
const mgr = new RoomManager((c, e, d) => events.push([c, e, d]));
const room = mgr.main;
resetMemory(); loadOwners();
let changes = 0; setOnChange(() => { changes++; });

function join(name, uuid = 'uuid-' + name + '-0000') {
  const o = openAccount(name, uuid);
  const p = new ServerPlayer(sock(), mgr.nextPid(), name, {}, uuid);
  p.money = o.acc.money; p.house = o.acc.house;
  room.add(p);
  return p;
}
const atDoor = (p, i) => { p.state.x = HOMES[i].door.x; p.state.z = HOMES[i].door.z + 1.2; p.state.sit = false; };

console.log('[7B-1] Akun per nickname (bukan per perangkat)');
const A = join('Rina');
ok(A.money === ECON.startMoney && A.house === -1, `akun baru: uang Rp ${ECON.startMoney}, belum punya rumah`);
saveAccount(A);
ok(getAccountRow('rina').money === ECON.startMoney, 'akun tersimpan dengan kunci nickname huruf kecil');
const other = openAccount('RINA', 'perangkat-lain-0000');
ok(other.ok && other.acc.nick === 'rina' && other.acc.money === ECON.startMoney, 'nickname yang sama dari perangkat lain membuka akun yang sama');

console.log('[7B-2] Beli rumah');
atDoor(A, 0);
let m = doAction(room, A, 'interact');
ok(/dijual Rp 600/.test(m) && A.house === -1, 'E pertama hanya menampilkan harga (konfirmasi)', m);
m = doAction(room, A, 'interact');
ok(/Uang tidak cukup/.test(m) && A.house === -1, 'uang kurang: pembelian ditolak', m);
A.money = 1000;
m = doAction(room, A, 'interact');
ok(/dijual/.test(m), 'konfirmasi diminta ulang setelah gagal');
m = doAction(room, A, 'interact');
ok(/membeli Rumah #1/.test(m) && A.house === 0 && A.money === 400, 'E kedua membeli rumah dan memotong uang', m + ' uang=' + A.money);
ok(changes === 1 && last(A.socket, 'wallet').money === 400 && last(A.socket, 'wallet').house === 0, 'dompet dikirim ke pemain dan semua klien diberi tahu');
ok(homeList()[0].owner === 'Rina', 'daftar rumah menampilkan pemilik');
const B = join('Budi');
atDoor(B, 0);
m = doAction(room, B, 'interact');
ok(/milik Rina/.test(m) && B.house === -1, 'pemain lain tidak bisa membeli rumah yang sudah dimiliki', m);
atDoor(A, 1);
m = doAction(room, A, 'interact');
ok(/Pindah ke Rumah #2 Rp 800/.test(m), 'pemilik rumah ditawari pindah (rumah lama dijual 50%)', m);
A.money = 5000;
m = doAction(room, A, 'interact');
ok(A.house === 1 && A.money === 5000 + Math.floor(600 * ECON.refund) - 800 && homeList()[0].owner === null, 'pindah rumah: rumah lama dijual 50% dan dilepas', 'uang=' + A.money);

console.log('[7B-3] Bertahan setelah keluar / restart server');
saveAccount(A);
room.remove(A.pid);
loadOwners();
ok(homeList()[1].owner === 'Rina' && homeList()[0].owner === null, 'kepemilikan dibangun ulang dari database saat server hidup lagi');
const A2 = join('rina', 'perangkat-baru-9999');
ok(A2.house === 1 && A2.money === A.money, 'login ulang (bahkan dari perangkat lain) mengembalikan uang dan rumah', `uang=${A2.money}`);

console.log('[7B-4] Gaji sementara');
const before = B.money;
incomeTick(room, ECON.incomeEvery + 0.01);
ok(B.money === before + ECON.incomeAmount && last(B.socket, 'wallet').money === B.money, `gaji Rp ${ECON.incomeAmount} tiap ${ECON.incomeEvery} detik dan dompet diperbarui`);

console.log('[7B-5] Memukul pemain lain (server)');
const C = join('Cici'), D = join('Dedi');
const place = (p, x, z, ry = 0) => { p.state.x = x; p.state.z = z; p.state.ry = ry; p.state.sit = false; p.punchAt = 0; };
place(C, SPAWN.x + 60, SPAWN.z + 60, 0); place(D, C.state.x, C.state.z + 1.5, 0);
let r = doPunch(room, C);
ok(/Memukul Dedi/.test(r) && D.hp === HP.max - PUNCH.damage, `pukulan mengenai target di depan (HP ${HP.max} -> ${D.hp})`, r);
ok(D.state.z > C.state.z + 1.5 + 0.5, 'target terdorong menjauh');
ok(last(D.socket, 'notice').includes('Cici memukulmu') && events.some((e) => e[1] === 'hit'), 'korban diberi tahu dan event hit dikirim');
ok(doPunch(room, C) === null, 'cooldown 0.6 detik menahan pukulan beruntun');
place(C, SPAWN.x + 60, SPAWN.z + 60, Math.PI); place(D, C.state.x, C.state.z + 1.5, 0);
ok(doPunch(room, C) === null, 'target di belakang tidak terkena');
place(C, SPAWN.x + 60, SPAWN.z + 60, 0); place(D, C.state.x, C.state.z + 4, 0);
ok(doPunch(room, C) === null, 'target terlalu jauh tidak terkena');
place(C, SAFE_ZONE.x, SAFE_ZONE.z, 0); place(D, SAFE_ZONE.x, SAFE_ZONE.z + 1.2, 0);
ok(/zona aman/.test(doPunch(room, C)), 'memukul di zona aman ditolak');
place(C, SPAWN.x + 60, SPAWN.z + 60, 0); place(D, SAFE_ZONE.x, SAFE_ZONE.z + 1, 0);
ok(doPunch(room, C) === null, 'pemain di zona aman tidak bisa dipukul dari luar');
place(C, SPAWN.x + 60, SPAWN.z + 60, 0); place(D, C.state.x, C.state.z + 1.5, 0); D.hp = PUNCH.damage;
doPunch(room, C);
ok(D.hp === HP.max && Math.hypot(D.state.x - SPAWN.x, D.state.z - SPAWN.z) < 12, 'HP habis karena pukulan: korban pingsan dan kembali ke spawn');
place(C, SPAWN.x + 60, SPAWN.z + 60, 0);
const snap = snapshot(room, 1);
ok(snap.p.every((row) => row.length === 11), 'format snapshot lama tidak berubah (11 kolom)');

console.log(`\nHasil Phase 7B: ${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
