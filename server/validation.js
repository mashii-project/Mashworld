import { NET } from '../shared/constants.js';

export function sanitizeName(n) {
  if (typeof n !== 'string') return null;
  const s = n.normalize('NFKC').replace(/[^\p{L}\p{N} _-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s.length >= 2 ? s : null;
}

export function sanitizeChat(t) {
  if (typeof t !== 'string') return null;
  const s = t.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, NET.chatMax);
  return s || null;
}

export function sanitizeCode(c) {
  if (typeof c !== 'string') return null;
  const s = c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return s.length >= 3 ? s : null;
}

export function sanitizeUuid(u) {
  return typeof u === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(u) ? u : null;
}

export function makeLimiter(ratePerSec, burst, now = () => Date.now()) {
  let tokens = burst, last = now();
  return (cost = 1) => {
    const t = now();
    tokens = Math.min(burst, tokens + ((t - last) / 1000) * ratePerSec);
    last = t;
    if (tokens >= cost) { tokens -= cost; return true; }
    return false;
  };
}

const num = (v, min, max) => {
  v = Number(v);
  if (!Number.isFinite(v)) return 0;
  return v < min ? min : v > max ? max : v;
};

// Batas ukuran batch dan nilai input; server tidak pernah mempercayai posisi dari klien.
export function parseCmdBatch(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.c)) return null;
  const list = [];
  for (const a of data.c.slice(0, 12)) {
    if (!Array.isArray(a) || a.length < 5) continue;
    const s = Number(a[0]);
    if (!Number.isSafeInteger(s) || s < 0) continue;
    list.push({ s, x: num(a[1], -1.5, 1.5), z: num(a[2], -1.5, 1.5), r: a[3] ? 1 : 0, j: a[4] ? 1 : 0 });
  }
  return { epoch: Number.isInteger(data.e) ? data.e : -1, list };
}
