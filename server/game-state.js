import { NET, RANGE, PLAYER, HP, SAFE_ZONE } from '../shared/constants.js';
import { SPAWN, BENCHES, VENDING, SIGNS } from '../shared/map.js';
import { createPlayerState, stepPlayer, animOf, resolveCircle } from '../shared/sim.js';
import { VEHICLE, VEHICLE_SPAWNS, ENTER_RANGE, createVehicle, stepVehicle, goHome, seatWorld } from '../shared/vehicle.js';
import { houseInteract, gardenInteract, cycleSeed } from './economy.js';
import { boardInteract } from './missions.js';
import { heliNear, heliEnter, heliExit, heliRelease, heliFollow, heliTick } from './heli.js';
import { shopInteract, fishAction } from './fishing.js';

const SPAWNS = [
  { x: SPAWN.x - 3, z: SPAWN.z, ry: SPAWN.ry },
  { x: SPAWN.x + 3, z: SPAWN.z, ry: SPAWN.ry },
  { x: SPAWN.x - 3, z: SPAWN.z + 4, ry: SPAWN.ry },
  { x: SPAWN.x + 3, z: SPAWN.z + 4, ry: SPAWN.ry }
];

export const PUNCH = { range: 2.2, damage: 8, cooldownMs: 600, knock: 1.2 };

export const HEAL_POINTS = [
  ...VENDING.map((v) => ({ x: v.x, z: v.z, amount: 15, name: 'minuman' })),
  ...SIGNS.filter((s) => s.text !== 'GARAGE').map((s) => ({ x: s.x, z: s.z + 2.2, amount: 40, name: 'makanan di ' + s.text }))
];

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const emit = (p, ev, data) => { if (p.socket && p.socket.emit) p.socket.emit(ev, data); };

export const inSafeZone = (x, z) => (x - SAFE_ZONE.x) ** 2 + (z - SAFE_ZONE.z) ** 2 <= SAFE_ZONE.r * SAFE_ZONE.r;

function bump(p) {
  p.epoch++;
  p.queue.length = 0;
  p.credit = 0;
}

export function createVehicles() {
  return VEHICLE_SPAWNS.map((s, i) => createVehicle(i, s));
}

export function vehicleInfo(v) {
  return { id: v.id, type: v.type, color: v.color, x: r2(v.x), z: r2(v.z), ry: r3(v.ry), speed: r2(v.speed), steer: r3(v.steer), driver: v.driver, passengers: v.passengers.slice() };
}

function placeAtSpawn(p, slot) {
  const s = SPAWNS[slot % SPAWNS.length];
  p.slot = slot;
  p.veh = -1;
  p.rideVeh = -1;
  p.heliId = -1;
  p.state = createPlayerState(s.x, s.z, s.ry);
  bump(p);
}

export function spawnPlayer(p, slot) {
  placeAtSpawn(p, slot);
  p.hp = HP.max;
}

export function releaseVehicle(room, p) {
  if (p.veh >= 0) {
    const v = room.vehicles[p.veh];
    if (v && v.driver === p.pid) { v.driver = -1; v.idle = 0; }
    p.veh = -1;
  }
  if (p.rideVeh >= 0) {
    const v = room.vehicles[p.rideVeh];
    if (v) { const i = v.passengers.indexOf(p.pid); if (i >= 0) v.passengers.splice(i, 1); }
    p.rideVeh = -1;
    emit(p, 'ride', null);
  }
  heliRelease(room, p);
}

function faint(room, p) {
  releaseVehicle(room, p);
  placeAtSpawn(p, p.slot);
  p.hp = HP.max;
  emit(p, 'notice', 'Kamu pingsan dan dibawa kembali ke titik spawn.');
}

export function damage(room, p, amount) {
  if (amount <= 0) return;
  p.hp = Math.max(0, p.hp - amount);
  if (p.hp <= 0) faint(room, p);
}

function followSeat(room, p) {
  const v = room.vehicles[p.rideVeh];
  const idx = v ? v.passengers.indexOf(p.pid) : -1;
  p.queue.length = 0;
  p.credit = 0;
  if (idx < 0) { p.rideVeh = -1; emit(p, 'ride', null); return; }
  const pos = seatWorld(v, idx + 1);
  const s = p.state;
  s.x = pos.x; s.z = pos.z; s.y = 0; s.vy = 0; s.ry = v.ry; s.sit = true; s.moving = false; s.grounded = true;
}

export function processCommands(p, room) {
  if (p.heliId >= 0) { heliFollow(room, p); return; }
  if (p.rideVeh >= 0) { followSeat(room, p); return; }
  p.credit = Math.min(p.credit + NET.tickDt * 1.15, 0.25);
  const v = p.veh >= 0 ? room.vehicles[p.veh] : null;
  while (p.queue.length && p.credit >= NET.simDt - 1e-6) {
    const c = p.queue.shift();
    p.credit -= NET.simDt;
    p.lastSeq = c.s;
    if (v) {
      if (v.driver === p.pid) {
        const crash = stepVehicle(v, { th: c.x, st: c.z, b: c.r }, NET.simDt);
        v.idle = 0;
        if (crash > HP.crashMin && !inSafeZone(v.x, v.z)) {
          damage(room, p, (crash - HP.crashMin) * HP.crashScale);
          if (p.veh < 0) break;
        }
      }
    } else {
      stepPlayer(p.state, c, NET.simDt);
    }
  }
  if (p.veh >= 0 && v) {
    const s = p.state;
    s.x = v.x; s.z = v.z; s.y = 0; s.vy = 0; s.ry = v.ry; s.sit = false; s.moving = false; s.grounded = true;
  }
}

function separateVehicles(vs) {
  for (let i = 0; i < vs.length; i++) {
    for (let j = i + 1; j < vs.length; j++) {
      const a = vs[i], b = vs[j];
      const ra = VEHICLE[a.type].hit, rb = VEHICLE[b.type].hit;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d >= ra + rb) continue;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
      const push = (ra + rb - d) / 2;
      a.x -= nx * push; a.z -= nz * push;
      b.x += nx * push; b.z += nz * push;
      a.speed *= 0.7; b.speed *= 0.7;
    }
  }
}

export function tickVehicles(room, dt) {
  for (const v of room.vehicles) {
    if (v.driver !== -1) continue;
    if (Math.abs(v.speed) > 0.01) stepVehicle(v, {}, dt);
    v.idle += dt;
    if (v.idle > 90 && v.passengers.length === 0 && Math.hypot(v.x - v.homeX, v.z - v.homeZ) > 3) { goHome(v); v.idle = 0; }
  }
  separateVehicles(room.vehicles);
  heliTick(room, dt);
}

export function regenerate(room, dt) {
  for (const p of room.players.values()) {
    if (p.hp < HP.max && inSafeZone(p.state.x, p.state.z)) p.hp = Math.min(HP.max, p.hp + HP.regenSafe * dt);
  }
}

export function nearestBench(s) {
  let best = null, bd = RANGE.interact * RANGE.interact;
  for (const b of BENCHES) {
    const d = (b.x - s.x) ** 2 + (b.z - s.z) ** 2;
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

export function nearestHealPoint(s) {
  let best = null, bd = RANGE.interact * RANGE.interact;
  for (const h of HEAL_POINTS) {
    const d = (h.x - s.x) ** 2 + (h.z - s.z) ** 2;
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}

function enterVehicle(room, p) {
  const s = p.state;
  if (s.sit || !s.grounded) return 'Tidak bisa naik sekarang';
  const h = heliNear(room, p);
  if (h) return heliEnter(room, p, h);
  let best = null, bd = ENTER_RANGE * ENTER_RANGE;
  for (const v of room.vehicles) {
    const d = (v.x - s.x) ** 2 + (v.z - s.z) ** 2;
    if (d < bd) { bd = d; best = v; }
  }
  if (!best) return 'Tidak ada kendaraan di dekat sini';
  if (best.driver === -1) {
    best.driver = p.pid;
    best.idle = 0;
    p.veh = best.id;
    s.x = best.x; s.z = best.z; s.ry = best.ry; s.sit = false;
    bump(p);
    return 'Naik ' + VEHICLE[best.type].name;
  }
  if (best.passengers.length >= VEHICLE[best.type].seats - 1) return 'Kendaraan penuh';
  best.passengers.push(p.pid);
  p.rideVeh = best.id;
  const pos = seatWorld(best, best.passengers.length);
  s.x = pos.x; s.z = pos.z; s.ry = best.ry; s.sit = true;
  bump(p);
  emit(p, 'ride', { veh: best.id });
  return `Naik ${VEHICLE[best.type].name} sebagai penumpang (kursi ${best.passengers.length + 1}/${VEHICLE[best.type].seats})`;
}

function dismountPos(v) {
  const T = VEHICLE[v.type];
  const f = { x: Math.sin(v.ry), z: Math.cos(v.ry) };
  const side = { x: Math.cos(v.ry), z: -Math.sin(v.ry) };
  const o = T.exitOffset;
  const tries = [
    [side.x * o, side.z * o], [-side.x * o, -side.z * o],
    [-f.x * (o + 1.5), -f.z * (o + 1.5)], [f.x * (o + 1.5), f.z * (o + 1.5)]
  ];
  for (const [dx, dz] of tries) {
    const t = { x: v.x + dx, z: v.z + dz };
    if (!resolveCircle(t, PLAYER.radius, 0)) return t;
  }
  const pos = { x: v.x, z: v.z };
  resolveCircle(pos, PLAYER.radius, 0);
  return pos;
}

function exitVehicle(room, p) {
  const v = room.vehicles[p.veh];
  const pos = dismountPos(v);
  p.state = createPlayerState(pos.x, pos.z, v.ry);
  v.driver = -1;
  v.idle = 0;
  p.veh = -1;
  bump(p);
  return 'Turun dari ' + VEHICLE[v.type].name;
}

function leaveSeat(room, p) {
  const v = room.vehicles[p.rideVeh];
  const pos = v ? dismountPos(v) : { x: p.state.x, z: p.state.z };
  releaseVehicle(room, p);
  p.state = createPlayerState(pos.x, pos.z, v ? v.ry : 0);
  bump(p);
  return 'Turun dari ' + (v ? VEHICLE[v.type].name : 'kendaraan');
}

export function doPunch(room, p) {
  if (p.veh >= 0 || p.rideVeh >= 0 || p.heliId >= 0 || !p.state || p.state.sit) return null;
  const now = Date.now();
  if (now < p.punchAt) return null;
  p.punchAt = now + PUNCH.cooldownMs;
  const s = p.state;
  if (inSafeZone(s.x, s.z)) return 'Tidak boleh memukul di zona aman';
  room.emit(room.code, 'punched', { pid: p.pid });
  let best = null, bd = PUNCH.range * PUNCH.range;
  const fx = Math.sin(s.ry), fz = Math.cos(s.ry);
  for (const q of room.players.values()) {
    if (q === p || q.veh >= 0 || q.rideVeh >= 0 || q.heliId >= 0) continue;
    const dx = q.state.x - s.x, dz = q.state.z - s.z, d2 = dx * dx + dz * dz;
    if (d2 >= bd || (dx * fx + dz * fz) < -0.2 * Math.sqrt(d2)) continue;
    if (inSafeZone(q.state.x, q.state.z)) continue;
    best = q; bd = d2;
  }
  if (!best) return null;
  const dx = best.state.x - s.x, dz = best.state.z - s.z, len = Math.hypot(dx, dz) || 1;
  const t = { x: best.state.x + (dx / len) * PUNCH.knock, z: best.state.z + (dz / len) * PUNCH.knock };
  resolveCircle(t, PLAYER.radius, best.state.y);
  best.state.x = t.x;
  best.state.z = t.z;
  emit(best, 'notice', `${p.name} memukulmu (-${PUNCH.damage} HP)`);
  room.emit(room.code, 'hit', { from: p.pid, to: best.pid });
  damage(room, best, PUNCH.damage);
  return `Memukul ${best.name}`;
}

export function doAction(room, p, type) {
  if (type === 'fish') return fishAction(p);
  if (type === 'vehicle') {
    if (p.heliId >= 0) return heliExit(room, p);
    if (p.veh >= 0) return exitVehicle(room, p);
    if (p.rideVeh >= 0) return leaveSeat(room, p);
    return enterVehicle(room, p);
  }
  if (p.heliId >= 0 || p.rideVeh >= 0) return null;
  if (p.veh >= 0) {
    if (type === 'reset') { goHome(room.vehicles[p.veh]); return 'Kendaraan dikembalikan ke garasi'; }
    return null;
  }
  const s = p.state;
  if (type === 'seed') return cycleSeed(p);
  if (type === 'sit') {
    if (s.sit) s.sit = false;
    else if (s.grounded && !s.moving) s.sit = true;
    else return null;
    bump(p);
    return s.sit ? 'Duduk' : 'Berdiri';
  }
  if (type === 'interact') {
    if (s.sit) { s.sit = false; bump(p); return 'Berdiri'; }
    const hm = houseInteract(p);
    if (hm) return hm;
    const gm = gardenInteract(p);
    if (gm) return gm;
    const shop = shopInteract(p);
    if (shop) return shop;
    const mm = boardInteract(p);
    if (mm) return mm;
    const h = nearestHealPoint(s);
    if (h) {
      const now = Date.now();
      if (p.hp >= HP.max) return 'HP sudah penuh';
      if (now < p.healAt) return 'Tunggu sebentar';
      p.healAt = now + HP.healCooldownMs;
      p.hp = Math.min(HP.max, p.hp + h.amount);
      return `Membeli ${h.name}: HP +${h.amount}`;
    }
    const b = nearestBench(s);
    if (b && s.grounded) {
      const st = createPlayerState(b.x, b.z, b.ry);
      st.sit = true;
      p.state = st;
      bump(p);
      return 'Duduk di bangku';
    }
    return 'Tidak ada yang bisa diinteraksi di dekat sini';
  }
  if (type === 'reset') {
    placeAtSpawn(p, p.slot);
    return 'Kembali ke titik spawn';
  }
  return null;
}

export function snapshot(room, now) {
  const rows = [];
  for (const p of room.players.values()) {
    const s = p.state;
    rows.push([p.pid, r2(s.x), r2(s.y), r2(s.z), r2(s.ry), animOf(s), p.lastSeq, p.epoch, r1(s.vy), p.veh, Math.round(p.hp)]);
  }
  const vr = [];
  for (const v of room.vehicles) {
    const row = [v.id, r2(v.x), r2(v.z), r3(v.ry), r2(v.speed), r3(v.steer), v.driver, v.passengers.slice()];
    const key = row.join(',');
    if (room.lastV[v.id] !== key) { room.lastV[v.id] = key; vr.push(row); }
  }
  return { t: now, p: rows, v: vr };
}
