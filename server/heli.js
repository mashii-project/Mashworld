import { COLLIDERS } from '../shared/map.js';
import { resolveCircle, createPlayerState, clamp } from '../shared/sim.js';
import { PLAYER } from '../shared/constants.js';
import { HELI_SPAWNS, HELI_SEATS, seatPos } from '../shared/heli.js';

export { HELI_SPAWNS, HELI_SEATS, seatPos };

// Helikopter: kursi 0 = pilot (satu-satunya yang mengendalikan), kursi 1-3 = penumpang. Server menentukan semua gerak.
export const HELI = { maxAlt: 70, maxSpeed: 22, maxRev: 7, accel: 8, climb: 6, yawRate: 1.3, radius: 2.4, enterRange: 5, landedAlt: 1.2, inputMs: 600 };

const emit = (p, ev, d) => { if (p.socket && p.socket.emit) p.socket.emit(ev, d); };
const bump = (p) => { p.epoch++; p.queue.length = 0; p.credit = 0; };

export function helisOf(room) {
  if (!room.helis) room.helis = HELI_SPAWNS.map((s, i) => ({ id: i, x: s.x, y: 0, z: s.z, ry: s.ry, speed: 0, vy: 0, seats: [-1, -1, -1, -1], f: 0, u: 0, l: 0, inT: 0, idle: 0, hx: s.x, hz: s.z, hry: s.ry }));
  return room.helis;
}

export function heliNear(room, p) {
  const s = p.state;
  let best = null, bd = HELI.enterRange * HELI.enterRange;
  for (const h of helisOf(room)) {
    if (h.y > HELI.landedAlt) continue;
    const d = (h.x - s.x) ** 2 + (h.z - s.z) ** 2;
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}

export function heliEnter(room, p, h) {
  const seat = h.seats.indexOf(-1);
  if (seat < 0) return 'Helikopter penuh';
  h.seats[seat] = p.pid;
  p.heliId = h.id;
  const pos = seatPos(h, seat);
  p.state.x = pos.x; p.state.z = pos.z; p.state.y = h.y; p.state.sit = true;
  bump(p);
  emit(p, 'ride', { heli: h.id });
  return seat === 0 ? 'Kamu pilot! W/S maju-mundur, A/D belok, Spasi naik, Shift turun' : `Naik helikopter sebagai penumpang (kursi ${seat + 1}/4)`;
}

export function heliRelease(room, p) {
  if (p.heliId < 0) return;
  const h = helisOf(room)[p.heliId];
  if (h) { const i = h.seats.indexOf(p.pid); if (i >= 0) h.seats[i] = -1; if (i === 0) { h.f = 0; h.u = 0; h.l = 0; } }
  p.heliId = -1;
  emit(p, 'ride', null);
}

export function heliExit(room, p) {
  const h = helisOf(room)[p.heliId];
  if (!h) { p.heliId = -1; return null; }
  if (h.y > HELI.landedAlt) return 'Mendaratlah dulu sebelum turun';
  const f = { x: Math.sin(h.ry), z: Math.cos(h.ry) }, side = { x: Math.cos(h.ry), z: -Math.sin(h.ry) };
  const tries = [[side.x * 3.4, side.z * 3.4], [-side.x * 3.4, -side.z * 3.4], [-f.x * 4.2, -f.z * 4.2], [f.x * 4.2, f.z * 4.2]];
  let pos = null;
  for (const [dx, dz] of tries) { const t = { x: h.x + dx, z: h.z + dz }; if (!resolveCircle(t, PLAYER.radius, 0)) { pos = t; break; } }
  if (!pos) pos = { x: h.x + side.x * 3.4, z: h.z + side.z * 3.4 };
  heliRelease(room, p);
  p.state = createPlayerState(pos.x, pos.z, h.ry);
  bump(p);
  return 'Turun dari helikopter';
}

export function heliFollow(room, p) {
  const h = helisOf(room)[p.heliId];
  const i = h ? h.seats.indexOf(p.pid) : -1;
  p.queue.length = 0; p.credit = 0;
  if (i < 0) { p.heliId = -1; emit(p, 'ride', null); return; }
  const pos = seatPos(h, i), s = p.state;
  s.x = pos.x; s.z = pos.z; s.y = h.y; s.vy = 0; s.ry = h.ry; s.sit = true; s.moving = false; s.grounded = true;
}

export function heliInput(room, p, d) {
  if (p.heliId < 0 || !d || typeof d !== 'object') return;
  const h = helisOf(room)[p.heliId];
  if (!h || h.seats[0] !== p.pid) return;
  const n = (v) => clamp(Number.isFinite(Number(v)) ? Number(v) : 0, -1, 1);
  h.f = n(d.f); h.u = n(d.y); h.l = n(d.l); h.inT = Date.now();
}

const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
const approach = (v, t, step) => (Math.abs(t - v) <= step ? t : v + Math.sign(t - v) * step);

export function heliTick(room, dt, now = Date.now()) {
  for (const h of helisOf(room)) {
    const pilot = h.seats[0] !== -1;
    const live = pilot && now - h.inT < HELI.inputMs;
    const f = live ? h.f : 0, u = live ? h.u : 0, l = live ? h.l : 0;
    if (pilot) {
      h.ry -= l * HELI.yawRate * dt;
      if (h.ry > Math.PI) h.ry -= Math.PI * 2; else if (h.ry < -Math.PI) h.ry += Math.PI * 2;
    }
    const target = h.y > 0.3 ? f * (f > 0 ? HELI.maxSpeed : HELI.maxRev) : 0;
    h.speed = approach(h.speed, target, HELI.accel * dt);
    const p = { x: h.x + Math.sin(h.ry) * h.speed * dt, z: h.z + Math.cos(h.ry) * h.speed * dt };
    if (resolveCircle(p, HELI.radius, h.y, COLLIDERS)) h.speed *= 0.3;
    h.x = clamp(p.x, -145, 145); h.z = clamp(p.z, -145, 145);
    const vt = pilot ? u * HELI.climb : (h.y > 0 ? -4 : 0);
    h.vy = approach(h.vy, vt, 12 * dt);
    h.y = clamp(h.y + h.vy * dt, 0, HELI.maxAlt);
    if (h.y <= 0) { h.vy = Math.max(0, h.vy); if (!pilot) h.speed = 0; }
    h.idle = pilot || h.seats.some((s) => s !== -1) ? 0 : h.idle + dt;
    if (h.idle > 120 && h.y === 0 && Math.hypot(h.x - h.hx, h.z - h.hz) > 3) { h.x = h.hx; h.z = h.hz; h.ry = h.hry; h.speed = 0; h.idle = 0; }
  }
  // posisi penumpang diperbarui SETELAH heli bergerak agar tidak tertinggal satu tick
  for (const q of room.players.values()) if (q.heliId >= 0) heliFollow(room, q);
  if (room.players.size && room.emit) room.emit(room.code, 'helis', helisOf(room).map((h) => [h.id, r2(h.x), r1(h.y), r2(h.z), r3(h.ry), r1(h.speed), h.seats.slice()]));
}
