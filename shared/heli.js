// Geometri helikopter yang dipakai server DAN klien.
export const HELI_SPAWNS = [{ x: -4, z: 40, ry: 0 }];
// kursi 0 = pilot, 1-3 = penumpang; lx = kiri(+), lz = depan(+)
export const HELI_SEATS = [{ lx: -0.4, lz: 0.75 }, { lx: 0.4, lz: 0.75 }, { lx: -0.4, lz: -0.3 }, { lx: 0.4, lz: -0.3 }];

export function seatPos(h, i) {
  const s = HELI_SEATS[i] || HELI_SEATS[0];
  return { x: h.x + Math.sin(h.ry) * s.lz + Math.cos(h.ry) * s.lx, z: h.z + Math.cos(h.ry) * s.lz - Math.sin(h.ry) * s.lx };
}
