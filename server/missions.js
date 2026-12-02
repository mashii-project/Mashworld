import { SIGNS, FOUNTAIN, TORII, LANDMARK, HOMES, GARAGE } from '../shared/map.js';
import { BOARDS } from '../shared/boards.js';
import { sendWallet, saveAccount } from './economy.js';

// Misi untuk mendapat uang: antar makanan (jalan kaki / kendaraan) dan taxi (wajib mengemudi).
export const MISSION = { boardRange: 2.6, foodRange: 3, taxiRange: 6, taxiSpeed: 3.5, foodMinDist: 40, taxiMinDist: 70 };

export { BOARDS };

export const FOOD_PICKUPS = SIGNS.filter((s) => s.text !== 'GARAGE').map((s) => ({ x: s.x, z: s.z + 3, name: s.text }));
export const FOOD_DROPS = [
  ...HOMES.map((h, i) => ({ x: h.door.x, z: h.door.z + 3, name: `Rumah #${i + 1}` })),
  { x: FOUNTAIN.x + 3.6, z: FOUNTAIN.z + 3.6, name: 'Air Mancur Taman' },
  { x: TORII[0].x, z: TORII[0].z + 3.5, name: 'Gerbang Torii' },
  { x: LANDMARK.x, z: LANDMARK.z + 8, name: 'Menara Merah' },
  { x: GARAGE.x, z: GARAGE.frontZ + 0.5, name: 'GARAGE' }
];
export const TAXI_STOPS = [
  { x: 0, z: -45, name: 'Halte Jalan Utama Utara' }, { x: 0, z: 45, name: 'Halte Jalan Utama Selatan' },
  { x: -60, z: 0, name: 'Halte Barat' }, { x: 60, z: 0, name: 'Halte Timur' },
  { x: 80, z: -45, name: 'Halte Timur Laut' }, { x: 80, z: 45, name: 'Halte Garasi' },
  { x: -80, z: 45, name: 'Halte Perumahan' }, { x: 40, z: 80, name: 'Halte Taman' },
  { x: -40, z: 80, name: 'Halte Barat Daya' }, { x: 40, z: -80, name: 'Halte Pusat Kota' }, { x: -40, z: -80, name: 'Halte Menara' }
];

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const rewardFor = (type, d) => (type === 'food' ? 60 + Math.round(d) : 80 + Math.round(d * 1.6));
export const limitMs = (type, d) => (type === 'food' ? 20 + d / 3.5 : 15 + d / 9) * 1000;

export function missionView(p, now = Date.now()) {
  const m = p.mission;
  if (!m) return null;
  const target = m.stage === 'pickup' ? m.from : m.to;
  return { type: m.type, stage: m.stage, title: m.title, target: { x: target.x, z: target.z, name: target.name }, reward: m.reward, remaining: m.expires ? Math.max(0, m.expires - now) : null };
}

export function sendMission(p) {
  if (p.socket && p.socket.emit) p.socket.emit('mission', missionView(p));
}

function end(p, text) {
  p.mission = null;
  sendMission(p);
  if (p.socket && p.socket.emit && text) p.socket.emit('notice', text);
}

function pickPair(type, rng) {
  const from = type === 'food' ? FOOD_PICKUPS : TAXI_STOPS;
  const to = type === 'food' ? FOOD_DROPS : TAXI_STOPS;
  const min = type === 'food' ? MISSION.foodMinDist : MISSION.taxiMinDist;
  for (let i = 0; i < 80; i++) {
    const a = from[Math.floor(rng() * from.length)], b = to[Math.floor(rng() * to.length)];
    if (a !== b && dist(a, b) >= min) return [a, b];
  }
  return [from[0], to[to.length - 1]];
}

// E di papan misi: ambil misi baru, atau batalkan misi yang sedang berjalan.
export function boardInteract(p, rng = Math.random) {
  const s = p.state;
  const board = BOARDS.find((b) => dist(b, s) <= MISSION.boardRange);
  if (!board) return null;
  if (p.mission) { end(p, null); return 'Misi dibatalkan'; }
  const [from, to] = pickPair(board.type, rng);
  const d = dist(from, to);
  p.mission = {
    type: board.type, stage: 'pickup', from, to, dist: d, reward: rewardFor(board.type, d), expires: 0,
    title: board.type === 'food' ? `Antar makanan ${from.name} → ${to.name}` : `Taxi ${from.name} → ${to.name}`
  };
  sendMission(p);
  return board.type === 'food'
    ? `Misi antar makanan: ambil pesanan di ${from.name}, antar ke ${to.name} (Rp ${p.mission.reward})`
    : `Misi taxi: naik kendaraan, jemput penumpang di ${from.name}, antar ke ${to.name} (Rp ${p.mission.reward})`;
}

// Dipanggil tiap tick server: deteksi penjemputan, pengantaran, waktu habis, dan pembatalan.
export function missionTick(room, now = Date.now()) {
  for (const p of room.players.values()) {
    const m = p.mission;
    if (!m || !p.state) continue;
    const veh = p.veh >= 0 ? room.vehicles[p.veh] : null;
    const speed = veh ? Math.abs(veh.speed) : 0;
    if (m.stage === 'pickup') {
      const ok = m.type === 'food'
        ? dist(m.from, p.state) <= MISSION.foodRange
        : !!veh && dist(m.from, p.state) <= MISSION.taxiRange && speed <= MISSION.taxiSpeed;
      if (ok) {
        m.stage = 'dropoff';
        m.expires = now + limitMs(m.type, m.dist);
        sendMission(p);
        if (p.socket && p.socket.emit) p.socket.emit('notice', m.type === 'food' ? `Pesanan diambil! Antar ke ${m.to.name}` : `Penumpang naik! Antar ke ${m.to.name}`);
      }
      continue;
    }
    if (now > m.expires) { end(p, m.type === 'food' ? 'Waktu habis — pesanan dingin, misi gagal.' : 'Waktu habis — penumpang turun, misi gagal.'); continue; }
    if (m.type === 'taxi' && !veh) { end(p, 'Kamu turun dari kendaraan — misi taxi dibatalkan.'); continue; }
    const arrived = m.type === 'food'
      ? dist(m.to, p.state) <= MISSION.foodRange
      : dist(m.to, p.state) <= MISSION.taxiRange && speed <= MISSION.taxiSpeed;
    if (arrived) {
      p.money += m.reward;
      saveAccount(p);
      sendWallet(p);
      end(p, `Misi selesai! +Rp ${m.reward}`);
    }
  }
}
