import { WORLD } from './constants.js';
import { COLLIDERS } from './map.js';
import { resolveCircle, clamp } from './sim.js';

// Fisika kendaraan sederhana (model sepeda / bicycle model). Dipakai server DAN klien (prediksi) agar hasilnya sama.
// seats = kapasitas total (1 pengemudi + penumpang). Hanya pengemudi yang mengendalikan kendaraan.
export const VEHICLE = {
  car: { name: 'mobil', seats: 4, accel: 9, brake: 16, drag: 3, maxSpeed: 24, maxRev: 7, maxSteer: 0.6, wheelBase: 2.6, circles: [-1.2, 1.2], radius: 1.0, hit: 1.7, exitOffset: 2.0 },
  moto: { name: 'motor', seats: 2, accel: 12, brake: 18, drag: 3, maxSpeed: 28, maxRev: 5, maxSteer: 0.7, wheelBase: 1.5, circles: [-0.5, 0.5], radius: 0.55, hit: 0.9, exitOffset: 1.3 }
};
export const VEHICLE_COLORS = [0xff5a5f, 0x3b82f6, 0xfacc15, 0x34d399, 0xf8fafc, 0xa78bfa];
export const ENTER_RANGE = 4.5;

// Posisi kursi dalam koordinat lokal kendaraan: lz = maju (+), lx = kiri (+). Kursi 0 = pengemudi.
export const SEATS = {
  car: [{ lx: -0.45, lz: 0.3 }, { lx: 0.45, lz: 0.3 }, { lx: -0.45, lz: -0.9 }, { lx: 0.45, lz: -0.9 }],
  moto: [{ lx: 0, lz: -0.1 }, { lx: 0, lz: -0.72 }]
};

// Posisi dunia sebuah kursi; v memiliki x, z, ry, type.
export function seatWorld(v, idx) {
  const s = SEATS[v.type][idx] || SEATS[v.type][0];
  const fx = Math.sin(v.ry), fz = Math.cos(v.ry);
  return { x: v.x + fx * s.lz + Math.cos(v.ry) * s.lx, z: v.z + fz * s.lz - Math.sin(v.ry) * s.lx };
}

// Semua kendaraan diparkir di depan (sisi selatan) gedung GARAGE (x=117, z=22).
export const VEHICLE_SPAWNS = [
  { type: 'car', x: 104, z: 40, ry: 0, color: 0 },
  { type: 'car', x: 109, z: 40, ry: 0, color: 1 },
  { type: 'moto', x: 115, z: 40, ry: 0, color: 2 },
  { type: 'moto', x: 118, z: 40, ry: 0, color: 3 },
  { type: 'moto', x: 121, z: 40, ry: 0, color: 5 },
  { type: 'car', x: 129, z: 40, ry: 0, color: 4 },
  { type: 'car', x: 134, z: 40, ry: 0, color: 5 }
];

export function createVehicle(id, s) {
  return { id, type: s.type, color: s.color, x: s.x, z: s.z, ry: s.ry, speed: 0, steer: 0, driver: -1, passengers: [], idle: 0, homeX: s.x, homeZ: s.z, homeRy: s.ry };
}

export function goHome(v) {
  v.x = v.homeX; v.z = v.homeZ; v.ry = v.homeRy; v.speed = 0; v.steer = 0;
}

// inp: { th: -1..1 (gas/mundur), st: -1..1 (kanan positif), b: 0/1 (rem) }. Mengembalikan kekuatan tabrakan.
export function stepVehicle(v, inp, dt, cols = COLLIDERS) {
  const T = VEHICLE[v.type];
  const th = clamp(inp.th || 0, -1, 1), st = clamp(inp.st || 0, -1, 1);
  let sp = v.speed;
  if (th > 0) sp += (sp < -0.5 ? T.brake : T.accel) * th * dt;
  else if (th < 0) sp -= (sp > 0.5 ? T.brake : T.accel * 0.7) * -th * dt;
  else { const d = T.drag * dt; sp = Math.abs(sp) <= d ? 0 : sp - Math.sign(sp) * d; }
  if (inp.b) { const d = T.brake * 1.2 * dt; sp = Math.abs(sp) <= d ? 0 : sp - Math.sign(sp) * d; }
  sp = clamp(sp, -T.maxRev, T.maxSpeed);

  const k = 1 - Math.min(1, Math.abs(sp) / T.maxSpeed) * 0.6;
  v.steer = st * T.maxSteer * k;
  v.ry -= (sp / T.wheelBase) * Math.tan(v.steer) * dt;
  if (v.ry > Math.PI) v.ry -= Math.PI * 2; else if (v.ry < -Math.PI) v.ry += Math.PI * 2;
  v.x += Math.sin(v.ry) * sp * dt;
  v.z += Math.cos(v.ry) * sp * dt;

  let crash = 0;
  for (const off of T.circles) {
    const px = v.x + Math.sin(v.ry) * off, pz = v.z + Math.cos(v.ry) * off;
    const c = { x: px, z: pz };
    if (resolveCircle(c, T.radius, 0, cols)) { v.x += c.x - px; v.z += c.z - pz; crash = Math.max(crash, Math.abs(sp)); }
  }
  if (crash > 0) sp = crash > 3 ? -sp * 0.25 : sp * 0.6;
  const lim = WORLD.bound - 2;
  v.x = clamp(v.x, -lim, lim);
  v.z = clamp(v.z, -lim, lim);
  v.speed = sp;
  return crash;
}
