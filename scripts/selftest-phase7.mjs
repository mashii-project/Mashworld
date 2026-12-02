import { COLLIDERS, BUILDINGS, HOMES, SPAWN, ROADS } from '../shared/map.js';
import { SAFE_ZONE, PLAYER } from '../shared/constants.js';
import { createPlayerState, stepPlayer, resolveCircle } from '../shared/sim.js';
import { NPC_DEFS, npcPose } from '../shared/npc.js';

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('  OK   ' + name); } else { fail++; console.log('  FAIL ' + name + ' ' + extra); } };
const run = (s, inp, n) => { for (let i = 0; i < n; i++) stepPlayer(s, inp, 1 / 30); };

console.log('[P7-1] Rumah yang bisa dimasuki');
ok(HOMES.length === 4, '4 rumah bisa dimasuki');
ok(HOMES.every((h) => !BUILDINGS.some((b) => b.x === h.x && b.z === h.z)), 'rumah tersebut tidak lagi berupa kotak padat');
ok(HOMES.every((h) => Math.hypot(h.x - SPAWN.x, h.z - SPAWN.z) < 70), 'semua rumah dekat spawn (kurang dari 70 m)');
ok(HOMES.every((h) => { const p = { x: h.door.x, z: h.door.z + 2 }; return !resolveCircle(p, PLAYER.radius, 0); }), 'area di depan pintu bebas collision');
let inside = 0;
for (const h of HOMES) {
  const s = createPlayerState(h.door.x, h.door.z + 4, Math.PI);
  run(s, { x: 0, z: -1 }, 150);
  if (s.z < h.door.z - 1 && s.z > h.z - h.d / 2 && Math.abs(s.x - h.x) < h.w / 2) inside++;
}
ok(inside === HOMES.length, 'pemain bisa berjalan lurus lewat pintu sampai ke dalam rumah');
let blocked = 0;
for (const h of HOMES) {
  const a = createPlayerState(h.x + h.w / 2 + 2, h.z, -Math.PI / 2);
  run(a, { x: -1, z: 0 }, 90);
  const b = createPlayerState(h.door.x - h.door.w / 2 - 1.2, h.door.z + 2, Math.PI);
  run(b, { x: 0, z: -1 }, 90);
  if (a.x > h.x + h.w / 2 - 0.2 && b.z > h.door.z - 0.2) blocked++;
}
ok(blocked === HOMES.length, 'dinding samping dan dinding depan (di luar pintu) tetap memblokir');
const jump = createPlayerState(HOMES[0].x + HOMES[0].w / 2 + 2, HOMES[0].z, 0);
for (let i = 0; i < 60; i++) stepPlayer(jump, { x: -1, z: 0, j: 1 }, 1 / 30);
ok(jump.x > HOMES[0].x + HOMES[0].w / 2 - 0.2, 'dinding terlalu tinggi untuk dilompati');
const sp = { x: SPAWN.x, z: SPAWN.z };
ok(!resolveCircle(sp, PLAYER.radius, 0), 'titik spawn tetap bebas collision');

console.log('[P7-2] NPC');
ok(NPC_DEFS.length === 10, '10 NPC');
const a0 = npcPose(NPC_DEFS[0], 1234.5), a1 = npcPose(NPC_DEFS[0], 1234.5);
ok(a0.x === a1.x && a0.z === a1.z, 'posisi NPC deterministik dari waktu (sama untuk semua pemain)');
const m1 = npcPose(NPC_DEFS[0], 100), m2 = npcPose(NPC_DEFS[0], 101);
ok(Math.abs(Math.hypot(m2.x - m1.x, m2.z - m1.z) - NPC_DEFS[0].speed) < 0.01, 'kecepatan NPC sesuai definisi');
let bad = 0, samples = 0;
const near = (x, z) => COLLIDERS.some((c) => x > c.minX - 0.3 && x < c.maxX + 0.3 && z > c.minZ - 0.3 && z < c.maxZ + 0.3);
for (const d of NPC_DEFS) {
  for (let t = 0; t < 600; t += 0.7) { const p = npcPose(d, t); samples++; if (near(p.x, p.z) || Math.abs(p.x) > 147 || Math.abs(p.z) > 147) bad++; }
}
ok(bad === 0, `rute NPC tidak menembus bangunan/pohon (${samples} sampel)`, `(${bad} bentrok)`);
ok(NPC_DEFS.every((d) => d.lines.length >= 3), 'tiap NPC punya dialog');
ok(SAFE_ZONE.r > 0, 'zona aman terdefinisi untuk aturan memukul');

console.log(`\nHasil Phase 7: ${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
