# Patch Phase 4 — Multiplayer + Kontrol Mobile

Patch ini ditumpuk di atas proyek Phase 3 (full). Tidak menghapus apa pun.

## Pasang

```bash
cd /home
unzip -o anime-city-online-phase4-patch.zip
cd /home/anime-city-online
npm install
npm test
npm start
```

`npm install` wajib karena ada paket baru (`socket.io`). Hasil `npm test` harus: Phase 3 = 20 lulus, jaringan = 23 lulus, 0 gagal.
Buka `http://IP_ORANGE_PI:7777` di 2-4 perangkat (PC/HP) pada jaringan yang sama, tekan Ctrl+F5.
Jika memakai PM2: `pm2 restart anime-city-online`.

## Cara bermain multiplayer

1. Isi nickname, pilih karakter.
2. **Main Cepat** masuk room MAIN. **Buat Room** membuat room baru dengan kode 4 huruf (maks 3 room termasuk MAIN).
   Teman memasukkan kode itu lalu **Gabung**, atau klik tombol room di daftar.
3. Maksimal 4 pemain per room. Nickname harus unik di dalam room.
4. Chat: Enter (HP: tombol Chat). Pesan bergabung/keluar muncul otomatis.
5. Daftar pemain dan kode room tampil di kanan atas.

## Kontrol HP / tablet (layar sentuh)

| Kontrol | Fungsi |
|---|---|
| Joystick kiri | Bergerak (analog: dorong sedikit = jalan pelan) |
| Geser layar kanan | Putar kamera |
| Lompat | Lompat (tahan) |
| Lari | Aktif/nonaktif lari |
| E | Interaksi (duduk di bangku) |
| Duduk | Duduk/berdiri di tempat |
| Chat | Buka kolom chat |
| Menu | Jeda, pengaturan, keluar room |

Kontrol sentuh otomatis muncul di perangkat dengan layar sentuh utama (pointer coarse).

## Arsitektur singkat

- Server otoritatif: klien hanya mengirim input (arah, lari, lompat); posisi dihitung server memakai `shared/sim.js` yang sama.
- Server tick 15 Hz, snapshot ke tiap room; input dibatasi anggaran waktu (anti speed-hack) dan rate limit.
- Klien memakai prediksi + rekonsiliasi (`shared/prediction.js`); pemain lain diinterpolasi ~120 ms.
- Profil (nickname, tampilan) disimpan ke SQLite bawaan Node (`data/game.db`) bila tersedia; jika tidak, game tetap jalan.
- Endpoint status: `/health` (jumlah koneksi, room, memori).

## Pengujian manual

1. Buka game di dua browser/perangkat, masuk room MAIN dengan nickname berbeda.
2. Gerak di satu perangkat: karakter muncul dan bergerak halus di perangkat lain, nama tampil di atas kepala.
3. Duduk di bangku (E): pemain lain melihat animasi duduk.
4. Kirim chat dari tiap perangkat; pesan tampil di semua.
5. Masuk dengan nickname sama: ditolak. Buka perangkat ke-5: "Room penuh".
6. Tutup tab salah satu pemain: pemain lain melihat "keluar" dan karakternya hilang.
7. Buka `http://IP_ORANGE_PI:7777/health` untuk melihat jumlah koneksi dan memori.

## Batasan Phase 4

- Belum ada kendaraan (Phase 5), mini-map dan menu lengkap (Phase 6), systemd/HTTPS (Phase 7).
- Pemain yang tab-nya disembunyikan browser berhenti mengirim input sampai tab aktif lagi.
