import { PLAYER, WORLD, ANIM, WATER } from './constants.js';
import { COLLIDERS } from './map.js';
import { LAKE, lakeDepthAt, BEACH } from './world2.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function angleDiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
export function lerpAngle(a, b, t) { return a + angleDiff(b, a) * t; }

export function createPlayerState(x, z, ry) {
  return { x, y: 0, z, vy: 0, ry, sit: false, grounded: true, moving: false, run: false, speed: 0 };
}
export function cloneState(s) { return { ...s }; }

export function resolveCircle(p, r, y, cols = COLLIDERS) {
  let hit = false;
  for (const c of cols) {
    if (c.h <= 0 || y >= c.h - 0.05) continue;
    const cx = clamp(p.x, c.minX, c.maxX);
    const cz = clamp(p.z, c.minZ, c.maxZ);
    const dx = p.x - cx, dz = p.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    hit = true;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2), k = (r - d) / d;
      p.x += dx * k; p.z += dz * k;
    } else {
      const l = p.x - c.minX, rr = c.maxX - p.x, t = p.z - c.minZ, b = c.maxZ - p.z;
      const m = Math.min(l, rr, t, b);
      if (m === l) p.x = c.minX - r;
      else if (m === rr) p.x = c.maxX + r;
      else if (m === t) p.z = c.minZ - r;
      else p.z = c.maxZ + r;
    }
  }
  return hit;
}

export function floorAt(x, z, y, cols = COLLIDERS) {
  let f = 0;
  for (const c of cols) {
    if (!c.walk) continue;
    if (x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && y >= c.h - 0.3 && c.h > f) f = c.h;
  }
  return f;
}

export function beachDepthAt(x, z) {
  if (x >= BEACH.waterX || z < BEACH.minZ || z > BEACH.maxZ) return 0;
  return Math.min(3.5, (BEACH.waterX - x) * 0.06);
}

export function waterDepthAt(x, z) {
  return Math.max(lakeDepthAt(x, z), beachDepthAt(x, z));
}

function waterMoveFactor(depth) {
  if (depth <= 0) return 1;
  if (depth <= WATER.shallowDepth) {
    return 1 - 0.55 * (depth / WATER.shallowDepth);
  }
  if (depth <= WATER.deepDepth) {
    const t = (depth - WATER.shallowDepth) / (WATER.deepDepth - WATER.shallowDepth);
    return 0.45 - 0.20 * t;
  }
  return 0.16;
}

export function stepPlayer(s, inp, dt, cols = COLLIDERS) {
  const ix = inp.x || 0, iz = inp.z || 0;
  const len = Math.hypot(ix, iz);
  if (s.sit) {
    if (inp.j || len > 0.3) s.sit = false;
    else { s.moving = false; s.speed = 0; s.run = false; return; }
  }
  const mag = Math.min(len, 1);
  s.moving = mag > 0.1;
  s.run = !!inp.r && s.moving;

  const depth = waterDepthAt(s.x, s.z);
  const bed = -depth;
  const inWater = depth > 0.02;
  const swim = depth > WATER.deepDepth;
  const waterFactor = waterMoveFactor(depth);

  s.speed = s.moving ? (s.run ? PLAYER.run : PLAYER.walk) * mag * waterFactor : 0;

  const p = { x: s.x, z: s.z };
  if (s.moving) {
    const dx = ix / len, dz = iz / len;
    s.ry = lerpAngle(s.ry, Math.atan2(dx, dz), Math.min(1, PLAYER.turnRate * dt));
    p.x += dx * s.speed * dt;
    p.z += dz * s.speed * dt;
  }
  resolveCircle(p, PLAYER.radius, s.y, cols);
  s.x = clamp(p.x, -WORLD.bound, WORLD.bound);
  s.z = clamp(p.z, -WORLD.bound, WORLD.bound);

  const floor = inWater ? bed : floorAt(s.x, s.z, s.y, cols);

  if (s.grounded) {
    if (s.y > floor + 0.02) s.grounded = false;
    else {
      s.y = floor;
      if (inp.j) {
        s.vy = inWater ? PLAYER.jump * (swim ? 0.25 : 0.55) : PLAYER.jump;
        s.grounded = false;
      }
    }
  }

  if (!s.grounded) {
    const gravity = inWater ? PLAYER.gravity * 0.22 : PLAYER.gravity;
    s.vy -= gravity * dt;
    if (inWater && s.vy < WATER.sinkSpeed) s.vy = WATER.sinkSpeed;
    s.y += s.vy * dt;

    const f2 = inWater ? bed : floorAt(s.x, s.z, s.y, cols);
    if (s.vy <= 0 && s.y <= f2) {
      s.y = f2;
      s.vy = 0;
      s.grounded = true;
    }
  }
}

export function animOf(s) {
  if (s.sit) return ANIM.SIT;
  if (!s.grounded) return ANIM.JUMP;
  if (s.moving) return s.run ? ANIM.RUN : ANIM.WALK;
  return ANIM.IDLE;
}
