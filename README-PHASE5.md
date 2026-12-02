# Patch Phase 5 — Kendaraan (mobil dan motor)

Patch ini ditumpuk di atas Phase 4. Tidak ada paket baru, jadi `npm install` tidak wajib (tetap aman dijalankan).

## Pasang

```bash
cd /home
unzip -o anime-city-online-phase5-patch.zip
cd /home/anime-city-online
npm test
npm start
```

Hasil `npm test`: Phase 3 = 20 lulus, jaringan/kendaraan = 36 lulus, 0 gagal. Lalu buka game di 2-4 perangkat dan tekan Ctrl+F5.
Jika memakai PM2: `pm2 restart anime-city-online`.

## Kendaraan

7 kendaraan per room: 2 mobil + 2 motor di jalan utama dekat spawn (sekitar x=0, z=26-34), dan 2 mobil + 1 motor di lapangan parkir garasi (x=97-106, z=44).

| Aksi | Keyboard | HP |
|---|---|---|
| Naik/turun (dalam jarak 4.5 m) | F | Naik/Turun |
| Gas / mundur | W / S | joystick atas / bawah |
| Setir | A / D | joystick kiri / kanan |
| Rem | Space | tombol Rem (tombol Lompat berubah jadi Rem) |
| Kembalikan kendaraan ke titik awal | R | - |

- Satu kendaraan = satu pengemudi. Kendaraan yang dipakai tidak bisa direbut.
- Motor: pengemudi terlihat duduk di atas motor (pemain lain juga melihatnya). Mobil: pengemudi di dalam (karakter disembunyikan).
- Tabrakan dengan gedung, pohon, bangku, dan properti membuat kendaraan memantul dan melambat; dua kendaraan saling terdorong.
- Kendaraan kosong meluncur lalu berhenti; jika ditinggal lebih dari 90 detik di luar titik awal, otomatis kembali.
- Kamera menjauh sedikit saat mengemudi dan otomatis menyusul arah kendaraan bila kamera tidak digerakkan >1,5 detik.
- Kecepatan tampil dalam km/j (kanan layar).

## Sinkronisasi

- Server otoritatif untuk pemain dan kendaraan; fisika kendaraan di `shared/vehicle.js` dipakai server dan klien.
- Pengemudi memakai prediksi lokal + rekonsiliasi; pemain lain melihat kendaraan terinterpolasi (~120 ms).
- Snapshot hanya memuat kendaraan yang berubah sejak snapshot sebelumnya (kendaraan diam tidak dikirim).
- Naik/turun memakai nomor "epoch" agar mode jalan kaki/mengemudi tidak tercampur.

## Pengujian manual

1. Dua perangkat, satu room. Pemain A: dekati mobil, tekan F, lalu kemudikan.
2. Pemain B melihat mobil bergerak halus dan roda berputar. Pemain B mencoba F pada mobil itu: ditolak.
3. Pemain A tabrak gedung: mobil berhenti/memantul, tidak menembus.
4. Pemain A tekan F: turun di sisi mobil; mobil meluncur lalu berhenti.
5. Naik motor: karakter terlihat duduk di motor, motor condong saat berbelok.
6. Pemain A keluar room saat mengemudi: kendaraan bebas dipakai pemain lain.

## Batasan

- Hanya satu kursi per kendaraan (tanpa penumpang).
- Pemain yang berjalan kaki tidak bertabrakan dengan kendaraan (belum ada kerusakan/ketabrak).
- Belum ada suara mesin atau efek partikel (menghemat CPU Orange Pi).
