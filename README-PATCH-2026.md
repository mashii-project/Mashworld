# Patch 2026-12 — VRM & Open World

## Perubahan
- Koreksi arah pose lengan pada tulang humanoid VRM dan pembalikan swing kaki/betis agar animasi prosedural sesuai sumbu normalized VRM.
- Waypoint minimap: klik peta untuk memasang tujuan, klik dua kali untuk menghapus. Titik tujuan disimpan di localStorage browser.
- Integrasi interaksi toko (`E`) dan memancing (`G`) ke server. Toko menerima penjualan ikan; memancing hanya aktif setelah membeli joran dan berada di tepi danau.
- Tombol memancing ditambahkan untuk kontrol layar sentuh.
- Menghapus pemanggilan `setupWorld2()` ganda yang sebelumnya membuat geometri dunia dibuat dua kali.
- Menambahkan tes world2 dan VRM pose ke `npm test`.

## Menjalankan
```bash
npm install
npm test
npm start
```
Buka alamat server dari browser. Untuk update server lama, hentikan proses server lalu jalankan ulang `npm start`. Refresh browser dengan hard reload agar file JS/CSS baru terunduh.

## Kontrol baru
- `G`: lempar kail / tarik ikan di tepi danau (harus membeli joran di TOKO PANCING terlebih dahulu).
- Klik minimap: pasang waypoint.
- Klik dua kali minimap: hapus waypoint.

Catatan: pose VRM menggunakan asumsi sumbu normalized-bone yang dipakai library three-vrm. Periksa beberapa model VRM yang berbeda setelah update karena rig setiap model dapat memiliki perbedaan orientasi dan proporsi.
