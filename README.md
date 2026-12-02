# Anime City Online — Phase 1-6 (paket lengkap)

Game 3D open world low-poly bergaya anime di kota Jepang kecil. Dirender di browser (Three.js); server (Node.js + Express + Socket.IO) hanya menyajikan file dan mengatur game 2-4 pemain.

## Pasang / perbarui di Orange Pi Ubuntu

Paket ini lengkap (bukan patch), aman ditimpa di atas versi lama.

```bash
cd /home
unzip -o anime-city-online-phase6-full.zip
cd /home/anime-city-online
rm -rf client/vendor client/vehicle.css PHASE3.md
npm install
npm test
```

Hentikan server lama, lalu jalankan versi baru:

```bash
pm2 delete anime-city-online 2>/dev/null
pm2 start server/index.js --name anime-city-online
pm2 save
```

Jika tidak memakai PM2: tekan Ctrl+C di terminal server lama, lalu `npm start`.

Periksa: buka `http://IP_ORANGE_PI:7777/health` — harus tampil `"version":"0.6.0"`, `"phase":6`, dan `"vehiclesPerRoom":7`.
Di browser tekan Ctrl+F5. Pada layar Main harus tertulis "Server online · v0.6.0".

## Kontrol

| Aksi | Keyboard | HP / tablet |
|---|---|---|
| Gerak / setir | W A S D | joystick kiri |
| Kamera | mouse (klik layar) | geser layar kanan |
| Lari | Shift | tombol Lari |
| Lompat / rem | Space | tombol Lompat (jadi Rem saat mengemudi) |
| Naik/turun kendaraan | F | Naik/Turun |
| Duduk di bangku / beli makanan | E | E |
| Duduk di tempat | C | Duduk |
| Kembali ke spawn / kembalikan kendaraan | R | - |
| Chat | Enter | Chat |
| Mini-map | M | - |
| Zoom kamera | scroll | Zoom |
| Menu | Esc | Menu |

## Fitur Phase 6

- Menu utama: Main, Karakter, Pengaturan, Tentang.
- Mini-map bulat yang berputar mengikuti kamera: pemain lain (kuning), kendaraan (berwarna), dan penanda G oranye menuju GARAGE (menempel di tepi bila jauh).
- HUD: nama, bar HP, daftar pemain + jumlah kendaraan, kecepatan, petunjuk interaksi, chat.
- HP: menabrak keras mengurangi HP; pulih di zona aman (spawn), mesin minuman (+15), dan toko (+40); HP habis = pingsan dan kembali ke spawn.
- Pengaturan: sensitivitas, balik sumbu Y, kualitas grafis, jarak pandang, mini-map, petunjuk tombol, FPS, layar penuh. Tersimpan di browser.
- Kontrol sentuh: joystick, geser kamera, tombol Lari/Lompat/E/Duduk/Naik-Turun/Chat/Zoom/Menu, petunjuk memutar layar ke landscape.

## Kendaraan

Semua 7 kendaraan (4 mobil, 3 motor) diparkir di depan (sisi selatan) gedung GARAGE, sekitar x=104-134, z=40. Dari spawn (x=0, z=12) jalan ke tenggara: ikuti tanda G oranye di mini-map atau tiang cahaya oranye. Jaraknya sekitar 110 m (lari ~14 detik).

## Pengujian manual

1. Layar Main: status server harus hijau dan menyebut v0.6.0.
2. Main Cepat dengan nickname. Toast menyebut kendaraan ada di depan GARAGE; panel kanan atas menulis "Kendaraan: 7".
3. Ikuti G di mini-map ke GARAGE, tekan F di dekat mobil/motor.
4. Buka di perangkat kedua: pemain saling terlihat di mini-map dan dunia; kendaraan terlihat bergerak halus.
5. Tabrak gedung dengan kecepatan tinggi: HP turun. Kembali ke spawn atau beli minuman (E) untuk pulih.
6. Di HP: kontrol sentuh muncul; Menu > Pengaturan > Layar Penuh.

## Catatan teknis

- Server otoritatif untuk pemain, kendaraan, HP; klien memakai prediksi + rekonsiliasi; pemain lain diinterpolasi.
- Fisika memakai collision AABB + lingkaran sendiri (tanpa Rapier) agar ringan.
- Karakter memakai rig sendi buatan sendiri, bukan model GLB.
- Satu kursi per kendaraan; pemain berjalan kaki tidak bertabrakan dengan kendaraan.
