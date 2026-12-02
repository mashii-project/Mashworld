import { SHOPS, canFish, rollFish, FISHING } from '../shared/world2.js';
import { HP } from '../shared/constants.js';

const rods = new Set();
const SHOP_RANGE = 3.6;
const emit = (p, ev, d) => { if (p.socket && p.socket.emit) p.socket.emit(ev, d); };
const notice = (p, m) => emit(p, 'notice', m);

function ensure(p) {
  if (!p.fishBag) p.fishBag = [];
  if (!p.fishing) p.fishing = { s: 'idle', biteAt: 0, endAt: 0 };
  return p;
}
export const hasRod = (p) => rods.has(p.nick);
export function nearestShop(s) {
  let best = null, bd = SHOP_RANGE * SHOP_RANGE;
  for (const sh of SHOPS) {
    const d = (sh.vendorPos.x - s.x) ** 2 + (sh.vendorPos.z - s.z) ** 2;
    if (d <= bd) { bd = d; best = sh; }
  }
  return best;
}
const wallet = (p) => { if (p.socket && p.socket.emit) p.socket.emit('wallet', { money: Math.floor(p.money), house: p.house, seed: p.seed }); };

function stop(p, msg) {
  ensure(p);
  if (p.fishing.s !== 'idle') { p.fishing.s = 'idle'; emit(p, 'fish', { s: 'idle' }); }
  if (msg) notice(p, msg);
}

export function shopInteract(p) {
  ensure(p);
  const sh = nearestShop(p.state);
  if (!sh) return null;
  if (p.fishBag.length) {
    const sum = p.fishBag.reduce((a, f) => a + Math.round(f.price * sh.buys), 0);
    const n = p.fishBag.length;
    p.fishBag = [];
    p.money += sum;
    wallet(p);
    return `${sh.vendor}: ${n} ikan dibeli Rp ${sum}`;
  }
  const it = sh.item;
  const now = Date.now();
  if (it.key === 'rod' && hasRod(p)) return `${sh.vendor}: Kamu sudah punya joran. Pancing di tepi danau (G).`;
  if (!p.shopBuy || p.shopBuy.id !== sh.id || now > p.shopBuy.until) {
    p.shopBuy = { id: sh.id, until: now + 6000 };
    return `${sh.vendor}: ${it.name} Rp ${it.price}. Tekan E lagi untuk membeli. ${sh.line}`;
  }
  p.shopBuy = null;
  if (p.money < it.price) return `${sh.vendor}: Uangmu kurang (Rp ${Math.floor(p.money)}).`;
  if (it.heal && p.hp >= HP.max) return `${sh.vendor}: HP-mu sudah penuh.`;
  p.money -= it.price;
  if (it.key === 'rod') { rods.add(p.nick); wallet(p); return `Membeli ${it.name}! Dekati tepi danau lalu tekan G.`; }
  if (it.heal) p.hp = Math.min(HP.max, p.hp + it.heal);
  wallet(p);
  return `Membeli ${it.name}${it.heal ? ` (HP +${it.heal})` : ''}`;
}

export function fishAction(p, now = Date.now(), rnd = Math.random) {
  ensure(p);
  const f = p.fishing, s = p.state;
  if (p.veh >= 0 || p.rideVeh >= 0 || p.heliId >= 0 || s.sit) return 'Tidak bisa memancing sekarang';
  if (!hasRod(p)) return 'Kamu belum punya joran. Beli di TOKO PANCING.';
  if (!canFish(s.x, s.z)) return 'Dekati tepi danau untuk memancing';
  if (f.s === 'idle') {
    f.s = 'wait';
    f.biteAt = now + FISHING.minWaitMs + rnd() * (FISHING.maxWaitMs - FISHING.minWaitMs);
    emit(p, 'fish', { s: 'wait' });
    return 'Kail dilempar... tunggu ikan menggigit';
  }
  if (f.s === 'wait') { stop(p); return 'Terlalu cepat! Ikan kabur.'; }
  if (f.s === 'bite') {
    stop(p);
    const fish = rollFish(rnd());
    p.fishBag.push({ name: fish.name, price: fish.price });
    emit(p, 'fish', { s: 'caught', name: fish.name });
    return `Dapat ${fish.name}! (Rp ${fish.price}) Jual ke penjual (E).`;
  }
  return null;
}

export function fishTick(room, now = Date.now()) {
  for (const p of room.players.values()) {
    const f = p.fishing;
    if (!f || f.s === 'idle') continue;
    const s = p.state;
    if (p.veh >= 0 || p.rideVeh >= 0 || p.heliId >= 0 || !canFish(s.x, s.z)) { stop(p, 'Memancing dibatalkan'); continue; }
    if (f.s === 'wait' && now >= f.biteAt) {
      f.s = 'bite'; f.endAt = now + FISHING.biteWindowMs;
      emit(p, 'fish', { s: 'bite' });
      notice(p, 'Ikan menggigit! Tekan G sekarang!');
    } else if (f.s === 'bite' && now >= f.endAt) stop(p, 'Ikan lepas...');
  }
}
