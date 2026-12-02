import { HOMES, COLLIDERS } from './map.js';

// Pintu rumah yang dikunci = collider tambahan di celah pintu. Dipakai server DAN klien (prediksi) agar sama.
const active = new Map();

export function setDoorLocked(id, locked) {
  const h = HOMES[id];
  if (!h) return;
  const has = active.get(id);
  if (locked && !has) {
    const c = { minX: h.door.x - h.door.w / 2, maxX: h.door.x + h.door.w / 2, minZ: h.door.z - h.wall, maxZ: h.door.z, h: h.h, walk: false };
    COLLIDERS.push(c);
    active.set(id, c);
  } else if (!locked && has) {
    const i = COLLIDERS.indexOf(has);
    if (i >= 0) COLLIDERS.splice(i, 1);
    active.delete(id);
  }
}

export const isDoorLocked = (id) => active.has(id);
