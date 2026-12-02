# Anime City Online — Phase 2 (patch)

Prasyarat: Phase 1 telah bekerja di /home/anime-city-online pada port 7777 dan /shared/constants.js dapat diakses melalui HTTP. Patch berisi sumber lengkap tiga modul pengganti, bukan proyek mandiri.

## Struktur ZIP

- client/src/main.js — pilihan karakter dan laporan error startup
- client/src/player.js — karakter prosedural, animasi bone hierarkis, lompatan dan collision
- client/src/controls.js — keyboard dan orbit relatif kamera
- README-PHASE2.md — instruksi ini

## Instalasi

Hentikan server lama dengan Ctrl+C; jika memakai PM2, hentikan aplikasinya lewat PM2. Dari direktori proyek:

```bash
cd /home/anime-city-online
tar -czf ../anime-city-phase1-backup.tar.gz client/src
unzip -o /path/ke/anime-city-phase2-patch.zip
npm start
```

Tidak ada dependency baru. Untuk menguji, buka http://IP_ORANGE_PI:7777 dari PC pada LAN. Gunakan tab privat jika browser masih memakai cache lama. Jika menggunakan PM2, gunakan `pm2 restart anime-city-online` sebagai pengganti `npm start`.

## Uji penerimaan

1. Kota tampil dan panel Pria/Wanita muncul; keduanya mengganti model tanpa mereset posisi.
2. WASD bergerak mengikuti orientasi kamera. Putar kamera lalu uji kembali W dan D. Tahan Shift: gerak dan ayunan meningkat.
3. Tekan Spasi sekali: karakter naik dan mendarat. Menahan tombol atau menekan ulang saat di udara tidak menambah tinggi.
4. Dekati bangunan dan pohon: karakter berhenti dan dapat bergeser sepanjang sisi. Batas map tetap berlaku.
5. Uji drag kamera saat bergerak dan melompat. Kamera mengikuti karakter; belum memiliki collision kamera.

Model dibuat secara prosedural dengan hierarki Bone dan bagian kaku, tanpa skin weighting atau GLB. Kontrol sentuh untuk bergerak, multiplayer, kendaraan dan deployment otomatis bukan bagian patch ini.
