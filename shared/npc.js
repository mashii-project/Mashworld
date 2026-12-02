// NPC berjalan bolak-balik di trotoar. Posisi dihitung dari waktu dunia (sinkron dengan server),
// sehingga semua pemain melihat NPC di tempat yang sama tanpa trafik jaringan tambahan.
export const NPC_DEFS = [
  { name: 'Ayu', axis: 'x', fixed: -9.8, min: -130, max: 130, speed: 1.4, phase: 10, look: { g: 'f', skin: 1, hair: 3, hs: 2, top: 1, bottom: 4 }, lines: ['Cuacanya bagus hari ini!', 'Mau ke toko ramen?', 'Garasi ada di tenggara, lho.'] },
  { name: 'Bima', axis: 'x', fixed: 9.8, min: -130, max: 130, speed: 1.6, phase: 120, look: { g: 'm', skin: 2, hair: 0, hs: 0, top: 0, bottom: 1 }, lines: ['Aku lagi jalan sore.', 'Hati-hati, mobil kencang di jalan besar.', 'Mesin minuman di dekat spawn murah!'] },
  { name: 'Citra', axis: 'z', fixed: -9.8, min: -130, max: -20, speed: 1.3, phase: 40, look: { g: 'f', skin: 0, hair: 4, hs: 1, top: 3, bottom: 2 }, lines: ['Taman di selatan indah sekali.', 'Aku suka suasana kota ini.', 'Ada rumah yang bisa dimasuki di barat spawn.'] },
  { name: 'Dewi', axis: 'z', fixed: 9.8, min: -130, max: 130, speed: 1.5, phase: 200, look: { g: 'f', skin: 3, hair: 1, hs: 0, top: 5, bottom: 0 }, lines: ['Permisi, aku buru-buru.', 'Kamu pemain baru, ya?', 'Toko MART 24 buka terus.'] },
  { name: 'Eko', axis: 'x', fixed: -86.8, min: -130, max: 130, speed: 1.2, phase: 60, look: { g: 'm', skin: 4, hair: 5, hs: 0, top: 2, bottom: 3 }, lines: ['Kota ini tenang kalau malam.', 'Jangan ganggu aku, ya.', 'Menara merah itu landmark kota.'] },
  { name: 'Fajar', axis: 'x', fixed: 86.8, min: -130, max: 130, speed: 1.7, phase: 300, look: { g: 'm', skin: 1, hair: 2, hs: 0, top: 4, bottom: 1 }, lines: ['Sushi di timur enak.', 'Aku mau ke game center.', 'Kamu suka naik motor?'] },
  { name: 'Gita', axis: 'z', fixed: -86.8, min: -130, max: 130, speed: 1.4, phase: 90, look: { g: 'f', skin: 2, hair: 6, hs: 2, top: 6, bottom: 4 }, lines: ['Aku sedang cari kafe.', 'Pemandangan malam di sini cantik.', 'Semoga harimu menyenangkan!'] },
  { name: 'Hana', axis: 'z', fixed: 86.8, min: -130, max: 130, speed: 1.3, phase: 250, look: { g: 'f', skin: 0, hair: 0, hs: 1, top: 2, bottom: 0 }, lines: ['Kebun akan datang segera.', 'Aku suka bunga sakura.', 'Mau main bareng teman?'] },
  { name: 'Ivan', axis: 'x', fixed: -9.8, min: -130, max: 130, speed: 1.1, phase: 400, look: { g: 'm', skin: 3, hair: 1, hs: 0, top: 3, bottom: 2 }, lines: ['Aku jalan kaki tiap pagi.', 'Rumah-rumah kecil itu lucu.', 'Hai, apa kabar?'] },
  { name: 'Joko', axis: 'z', fixed: 9.8, min: -130, max: 130, speed: 1.6, phase: 20, look: { g: 'm', skin: 2, hair: 3, hs: 0, top: 1, bottom: 3 }, lines: ['Jalan raya makin ramai.', 'Aku tukang antar paket.', 'Ssst, jangan pukul aku!'] }
];

// Posisi NPC pada waktu t (detik). Mengembalikan { x, z, ry }; ry=0 menghadap +z, PI/2 menghadap +x.
export function npcPose(d, t) {
  const L = d.max - d.min;
  const period = 2 * L;
  const s = (((d.phase + d.speed * t) % period) + period) % period;
  const fwd = s <= L;
  const v = d.min + (fwd ? s : period - s);
  const x = d.axis === 'x' ? v : d.fixed;
  const z = d.axis === 'x' ? d.fixed : v;
  const ry = d.axis === 'x' ? (fwd ? Math.PI / 2 : -Math.PI / 2) : (fwd ? 0 : Math.PI);
  return { x, z, ry };
}
