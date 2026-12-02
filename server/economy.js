import { HOMES } from '../shared/map.js';
import { CROPS, CROP_ORDER, WET_MS, CELL_RANGE, PLOTS } from '../shared/garden.js';
import { setDoorLocked } from '../shared/doors.js';
import { getAccountRow, putAccountRow, ownerRows } from './database.js';

// Akun, uang, rumah, kunci pintu, dan kebun. Kunci akun = NICKNAME (huruf kecil).
export const ECON = { startMoney: 300, incomeEvery: 15, incomeAmount: 20, refund: 0.5, confirmMs: 6000, doorRange: 3.2 };
export const HOME_PRICES = [600, 800, 1000, 1200];
export const priceOf = (id) => HOME_PRICES[id] ?? 1000;
const SLOTS = 6;

const owners = new Map(); // houseId -> { nick, name, locked, slots }
let onChange = () => {};
let playersOf = () => [];
export function setOnChange(fn) { onChange = fn; }
export function setPlayersProvider(fn) { playersOf = fn; }

const emptySlots = () => Array.from({ length: SLOTS }, () => null);

function parseSlots(text) {
  let arr;
  try { arr = JSON.parse(text || '[]'); } catch (e) { arr = []; }
  const out = emptySlots();
  if (!Array.isArray(arr)) return out;
  for (let i = 0; i < SLOTS; i++) {
    const s = arr[i];
    if (s && CROPS[s.c] && Number.isFinite(s.grown) && Number.isFinite(s.last) && Number.isFinite(s.wet)) out[i] = { c: s.c, grown: Math.max(0, s.grown), last: s.last, wet: s.wet };
  }
  return out;
}

export function loadOwners() {
  for (const id of owners.keys()) setDoorLocked(id, false);
  owners.clear();
  for (const r of ownerRows()) {
    if (r.house >= 0 && r.house < HOMES.length && !owners.has(r.house)) {
      const entry = { nick: r.nick, name: r.name, locked: !!r.locked, slots: parseSlots(r.garden) };
      owners.set(r.house, entry);
      setDoorLocked(r.house, entry.locked);
    }
  }
}

function updateSlot(s, now) {
  if (!s) return;
  const dt = now - s.last;
  if (dt > 0) {
    const wetPart = Math.max(0, Math.min(dt, Math.min(now, s.wet) - s.last));
    s.grown = Math.min(CROPS[s.c].growMs, s.grown + wetPart);
    s.last = now;
  }
}

function slotView(s, now) {
  if (!s) return null;
  updateSlot(s, now);
  const need = CROPS[s.c].growMs;
  return { c: s.c, p: Math.floor((s.grown / need) * 100), w: now < s.wet ? 1 : 0, r: s.grown >= need ? 1 : 0 };
}

export function homeList() {
  const now = Date.now();
  return HOMES.map((h) => {
    const o = owners.get(h.id);
    return { id: h.id, price: priceOf(h.id), owner: o ? o.name : null, locked: o ? o.locked : false, garden: o ? o.slots.map((s) => slotView(s, now)) : [] };
  });
}

export function ownerOf(id) { return owners.get(id) || null; }

// Akun dibuat/dipakai berdasarkan nickname saja. UUID hanya dicatat sebagai info perangkat terakhir.
export function openAccount(name, uuid) {
  const nick = name.toLowerCase();
  let row = getAccountRow(nick);
  if (!row) row = { nick, name, uuid: uuid || '', money: ECON.startMoney, house: -1, look: '', garden: '[]', locked: 0 };
  if (row.house >= HOMES.length || (row.house >= 0 && owners.has(row.house) && owners.get(row.house).nick !== nick)) row.house = -1;
  row.name = name;
  row.uuid = uuid || row.uuid || '';
  putAccountRow(row);
  return { ok: true, acc: row };
}

export function saveAccount(p) {
  if (!p || !p.nick) return;
  const entry = p.house >= 0 ? owners.get(p.house) : null;
  try {
    putAccountRow({
      nick: p.nick, name: p.name, uuid: p.uuid || '', money: Math.floor(p.money), house: p.house, look: JSON.stringify(p.look || {}),
      garden: JSON.stringify(entry && entry.nick === p.nick ? entry.slots : emptySlots()), locked: entry && entry.nick === p.nick && entry.locked ? 1 : 0
    });
  } catch (e) { console.warn('Gagal menyimpan akun', p.nick, e.message); }
}

export function sendWallet(p) {
  if (p.socket && p.socket.emit) p.socket.emit('wallet', { money: Math.floor(p.money), house: p.house, seed: p.seed });
}

const nearestDoor = (s) => {
  let best = null, bd = ECON.doorRange * ECON.doorRange;
  for (const h of HOMES) {
    const d = (h.door.x - s.x) ** 2 + (h.door.z - s.z) ** 2;
    if (d <= bd) { bd = d; best = h; }
  }
  return best;
};

function toggleLock(p, entry, h) {
  entry.locked = !entry.locked;
  setDoorLocked(h.id, entry.locked);
  if (entry.locked) {
    for (const q of playersOf()) {
      if (q === p || q.nick === entry.nick || !q.state) continue;
      if (Math.abs(q.state.x - h.x) < h.w / 2 && Math.abs(q.state.z - h.z) < h.d / 2) {
        q.state.x = h.door.x;
        q.state.z = h.door.z + 1.8;
        q.epoch++; q.queue.length = 0; q.credit = 0;
        if (q.socket && q.socket.emit) q.socket.emit('notice', `${entry.name} mengunci rumahnya. Kamu dikeluarkan.`);
      }
    }
  }
  saveAccount(p);
  onChange();
  return entry.locked ? 'Pintu dikunci. Tekan E di pintu untuk membuka lagi.' : 'Pintu dibuka. Siapa saja boleh masuk.';
}

// Tekan E di dekat pintu rumah: kunci/buka (pemilik), info pemilik, atau beli (dua kali E agar tidak sengaja).
export function houseInteract(p) {
  const h = nearestDoor(p.state);
  if (!h) return null;
  const owner = owners.get(h.id);
  if (owner) {
    if (owner.nick === p.nick) return toggleLock(p, owner, h);
    return `Rumah #${h.id + 1} milik ${owner.name} (${owner.locked ? 'terkunci' : 'terbuka, silakan masuk'})`;
  }
  const price = priceOf(h.id);
  const refund = p.house >= 0 ? Math.floor(priceOf(p.house) * ECON.refund) : 0;
  const now = Date.now();
  if (!p.pendingBuy || p.pendingBuy.id !== h.id || now > p.pendingBuy.until) {
    p.pendingBuy = { id: h.id, until: now + ECON.confirmMs };
    return refund
      ? `Pindah ke Rumah #${h.id + 1} Rp ${price} (rumah lama dijual Rp ${refund}). Tekan E lagi untuk konfirmasi`
      : `Rumah #${h.id + 1} dijual Rp ${price}. Tekan E lagi dalam 6 detik untuk membeli`;
  }
  p.pendingBuy = null;
  if (p.money + refund < price) return `Uang tidak cukup: butuh Rp ${price}, punya Rp ${Math.floor(p.money)}`;
  let slots = emptySlots();
  if (p.house >= 0) {
    const old = owners.get(p.house);
    if (old && old.nick === p.nick) slots = old.slots;
    owners.delete(p.house);
    setDoorLocked(p.house, false);
    p.money += refund;
  }
  p.money -= price;
  p.house = h.id;
  owners.set(h.id, { nick: p.nick, name: p.name, locked: false, slots });
  saveAccount(p);
  sendWallet(p);
  onChange();
  return `Kamu membeli Rumah #${h.id + 1} seharga Rp ${price}`;
}

// Kebun: E pada petak = tanam / siram / panen sesuai keadaan.
export function gardenInteract(p) {
  const s = p.state;
  let best = null, bd = CELL_RANGE * CELL_RANGE;
  HOMES.forEach((h, i) => {
    const plot = PLOTS[i];
    if (!plot || !owners.has(h.id)) return;
    plot.cells.forEach((c, idx) => {
      const d = (c.x - s.x) ** 2 + (c.z - s.z) ** 2;
      if (d < bd) { bd = d; best = { h, idx }; }
    });
  });
  if (!best) return null;
  const entry = owners.get(best.h.id);
  if (entry.nick !== p.nick) return `Kebun milik ${entry.name}`;
  const now = Date.now();
  const slot = entry.slots[best.idx];
  let msg;
  if (!slot) {
    const crop = CROPS[p.seed] || CROPS.wortel;
    const key = CROPS[p.seed] ? p.seed : 'wortel';
    if (p.money < crop.seed) return `Uang tidak cukup untuk benih ${crop.name} (Rp ${crop.seed})`;
    p.money -= crop.seed;
    entry.slots[best.idx] = { c: key, grown: 0, last: now, wet: 0 };
    msg = `Menanam ${crop.name} (-Rp ${crop.seed}). Tekan E lagi untuk menyiram`;
  } else {
    updateSlot(slot, now);
    const crop = CROPS[slot.c];
    if (slot.grown >= crop.growMs) {
      p.money += crop.reward;
      entry.slots[best.idx] = null;
      msg = `Panen ${crop.name}: +Rp ${crop.reward}`;
    } else if (now >= slot.wet) {
      slot.wet = now + WET_MS;
      msg = `Menyiram ${crop.name}. Tumbuh selama ${WET_MS / 1000} detik`;
    } else {
      msg = `${crop.name} tumbuh ${Math.floor((slot.grown / crop.growMs) * 100)}% — sabar ya`;
      return msg;
    }
  }
  saveAccount(p);
  sendWallet(p);
  onChange();
  return msg;
}

export function cycleSeed(p) {
  const i = (CROP_ORDER.indexOf(p.seed) + 1) % CROP_ORDER.length;
  p.seed = CROP_ORDER[i];
  sendWallet(p);
  const c = CROPS[p.seed];
  return `Benih dipilih: ${c.name} (Rp ${c.seed}, panen Rp ${c.reward})`;
}

// Gaji sementara sambil menunggu misi (Phase 7D): Rp 20 tiap 15 detik online.
export function incomeTick(room, dt) {
  for (const p of room.players.values()) {
    p.incomeT += dt;
    if (p.incomeT >= ECON.incomeEvery) {
      p.incomeT -= ECON.incomeEvery;
      p.money += ECON.incomeAmount;
      sendWallet(p);
    }
  }
}
