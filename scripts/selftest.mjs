import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAYER, SIM } from '../shared/constants.js';
import { createPlayerState, stepPlayer, resolveCircle } from '../shared/sim.js';
import * as MAP from '../shared/map.js';
const { BUILDINGS, BOXES, BENCHES, ROADS, SPAWN, COLLIDERS, TREES, SIGNS, BLOCKS, LAMPS } = MAP;

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0, pass = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('  OK   ' + name); } else { fail++; console.log('  FAIL ' + name + ' ' + extra); } };
const run = (s, inp, secs) => { for (let i = 0; i < Math.round(secs / SIM.dt); i++) stepPlayer(s, inp, SIM.dt); };

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) { if (f !== 'node_modules' && f !== 'data') walk(full); }
    else if (/\.(js|mjs)$/.test(f) && (full.startsWith(path.join(ROOT, 'client')) || full.startsWith(path.join(ROOT, 'shared')) || full.startsWith(path.join(ROOT, 'server')))) files.push(full);
  }
})(ROOT);
const resolveSpec = (file, spec) => {
  if (spec === 'three' || spec.startsWith('three/addons/') || spec.startsWith('node:') || ['express', 'compression', 'socket.io'].includes(spec)) return 'skip';
  if (spec.startsWith('/shared/')) return path.join(ROOT, spec);
  if (spec.startsWith('/src/')) return path.join(ROOT, 'client', spec);
  if (spec.startsWith('.')) return path.resolve(path.dirname(file), spec);
  return null;
};

console.log('[1] Cek file, import, dan elemen HTML');
const required = ['client/index.html', 'client/styles.css', 'client/src/main.js', 'client/src/game.js', 'client/src/world.js', 'client/src/minimap.js', 'client/src/vehicles.js', 'client/src/ui.js', 'server/index.js', 'shared/map.js', 'shared/vehicle.js', 'package.json'];
ok(required.every((f) => fs.existsSync(path.join(ROOT, f))), 'semua file penting ada', required.filter((f) => !fs.existsSync(path.join(ROOT, f))).join(', '));
let bad = 0;
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/from\s+'([^']+)'/g)) {
    const t = resolveSpec(file, m[1]);
    if (t === 'skip') continue;
    if (!t || !fs.existsSync(t)) { bad++; console.log('  hilang: ' + path.relative(ROOT, file) + ' -> ' + m[1]); }
  }
}
ok(bad === 0, `semua import file ada (${files.length} file diperiksa)`);
bad = 0;
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g)) {
    const t = resolveSpec(file, m[2]);
    if (!t || t === 'skip') continue;
    const target = fs.readFileSync(t, 'utf8');
    const exported = new Set([...target.matchAll(/export\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+(\w+)/g)].map((x) => x[1]));
    for (const x of target.matchAll(/export\s*\{([^}]*)\}/g)) x[1].split(',').forEach((n) => exported.add(n.trim().split(/\s+as\s+/).pop()));
    for (const name of m[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean)) {
      if (!exported.has(name)) { bad++; console.log(`  tidak diekspor: ${name} dari ${path.relative(ROOT, t)} (dipakai ${path.relative(ROOT, file)})`); }
    }
  }
}
ok(bad === 0, 'semua nama yang diimpor memang diekspor');
const html = fs.readFileSync(path.join(ROOT, 'client/index.html'), 'utf8');
const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
const missing = new Set();
for (const file of files.filter((f) => f.includes(path.join('client', 'src')))) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/(?:getElementById|\$|el)\('([^']+)'\)/g)) if (!ids.has(m[1])) missing.add(m[1] + ' (' + path.basename(file) + ')');
}
ok(missing.size === 0, 'semua id elemen yang dipakai JavaScript ada di index.html', [...missing].join(', '));

console.log('[2] Cek peta kota');
const rc = (b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 });
const ov = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
const inside = (b, bl, m) => b.minX >= bl.minX + m && b.maxX <= bl.maxX - m && b.minZ >= bl.minZ + m && b.maxZ <= bl.maxZ - m;
console.log(`  info: ${BUILDINGS.length} bangunan, ${TREES.length} pohon, ${LAMPS.length} lampu, ${SIGNS.length} papan toko, ${BENCHES.length} bangku, ${COLLIDERS.length} collider`);
ok(BUILDINGS.every((b) => !ROADS.some((r) => ov(rc(b), rc(r)))), 'bangunan tidak menimpa jalan');
let n = 0;
for (let i = 0; i < BUILDINGS.length; i++) for (let j = i + 1; j < BUILDINGS.length; j++) if (ov(rc(BUILDINGS[i]), rc(BUILDINGS[j]))) n++;
ok(n === 0, 'bangunan tidak saling tumpang tindih', `(${n})`);
ok(BUILDINGS.every((b) => BLOCKS.some((bl) => inside(rc(b), bl, 2))), 'semua bangunan di dalam blok dengan trotoar >= 2 m');
const bcols = COLLIDERS.filter((c) => BUILDINGS.some((b) => { const r = rc(b); return r.minX === c.minX && r.maxX === c.maxX && r.minZ === c.minZ && r.maxZ === c.maxZ; }));
const others = COLLIDERS.filter((c) => !bcols.includes(c));
n = 0;
for (const c of others) for (const b of BUILDINGS) if (ov(c, rc(b))) n++;
ok(n === 0, 'pohon/bangku/vending/properti tidak menembus bangunan', `(${n})`);
n = 0;
for (const c of others) for (const r of ROADS) if (c.h >= 1.9 && c.h <= 3 && ov(c, rc(r))) n++;
ok(n === 0, 'pohon dan vending tidak berdiri di tengah jalan', `(${n})`);
ok(SIGNS.every((s) => BUILDINGS.some((b) => b.x === s.x && Math.abs(b.z + b.d / 2 - s.z) < 0.01)), 'tiap papan toko menempel pada bangunan');
const kinds = new Set(BUILDINGS.map((b) => b.kind));
ok(['tower', 'mid', 'house', 'shop', 'garage'].every((k) => kinds.has(k)), 'ada tower, mid, house, shop, garage');
ok(BLOCKS.some((b) => b.zone === 'park') && TREES.length > 40 && BENCHES.length >= 4, 'taman dengan pohon dan bangku');
const sp = { x: SPAWN.x, z: SPAWN.z };
ok(!resolveCircle(sp, PLAYER.radius, 0), 'titik spawn bebas collision');

console.log('[3] Cek controller');
let s = createPlayerState(SPAWN.x, SPAWN.z, Math.PI);
run(s, { x: 0, z: -1 }, 1);
ok(Math.abs((SPAWN.z - s.z) - PLAYER.walk) < 0.2, 'jalan 1 detik ~4.2 m', `z=${s.z.toFixed(2)}`);
s = createPlayerState(SPAWN.x, SPAWN.z, Math.PI);
run(s, { x: 0, z: -1, r: true }, 1);
ok(Math.abs((SPAWN.z - s.z) - PLAYER.run) < 0.3, 'lari 1 detik ~8 m', `z=${s.z.toFixed(2)}`);
const tower = BUILDINGS.find((b) => b.kind === 'tower');
s = createPlayerState(tower.x, tower.z + tower.d / 2 + 3, Math.PI);
run(s, { x: 0, z: -1, r: true }, 2);
ok(Math.abs(s.z - (tower.z + tower.d / 2 + PLAYER.radius)) < 0.05, 'tower memblokir pemain', `z=${s.z.toFixed(2)}`);
s = createPlayerState(0, 10, 0);
let maxY = 0;
for (let i = 0; i < 40; i++) { stepPlayer(s, { x: 0, z: 0, j: i < 1 }, SIM.dt); maxY = Math.max(maxY, s.y); }
ok(maxY > 0.95 && maxY < 1.2 && s.grounded, 'lompat ~1 m lalu mendarat', `maxY=${maxY.toFixed(2)}`);
const barrier = BOXES.find((x) => x.tag === 'barrier' && x.h === 0.5);
s = createPlayerState(barrier.x, barrier.z + barrier.d / 2 + PLAYER.radius + 0.3, Math.PI);
run(s, { x: 0, z: -1 }, 1);
ok(s.z > barrier.z, 'barrier rendah memblokir saat berjalan');
s = createPlayerState(barrier.x, barrier.z + barrier.d / 2 + PLAYER.radius + 0.3, Math.PI);
run(s, { x: 0, z: -1, j: true }, 1.2);
ok(s.z < barrier.z - barrier.d / 2, 'barrier rendah bisa dilompati');
const crate = BOXES.find((x) => x.tag === 'crate' && x.h === 1.6);
s = createPlayerState(crate.x, crate.z + crate.d / 2 + PLAYER.radius + 0.3, Math.PI);
run(s, { x: 0, z: -1, j: true }, 1.5);
ok(s.z > crate.z, 'crate tinggi tidak bisa dilompati');
const steps = BOXES.filter((x) => x.tag === 'step');
s = createPlayerState(steps[0].x, steps[0].z + 4.6, Math.PI);
let top = 0;
for (let i = 0; i < 180; i++) { stepPlayer(s, { x: 0, z: -1, j: s.grounded && i % 12 === 0 }, SIM.dt); top = Math.max(top, s.y); }
ok(top >= 0.39, 'bisa naik tangga uji dengan lompat', `top=${top.toFixed(2)}`);
s = createPlayerState(0, 10, 0); s.sit = true;
stepPlayer(s, { x: 0, z: 0 }, SIM.dt);
ok(s.sit === true, 'duduk bertahan saat tidak ada input');
stepPlayer(s, { x: 1, z: 0 }, SIM.dt);
ok(s.sit === false, 'bangun saat bergerak');

console.log(`\nHasil: ${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
