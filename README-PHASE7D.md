# Phase 7D: misi (antar makanan + taxi) dan perbaikan halaman kebun

Pasang: cd /home && unzip -o phase7d-patch.zip && cd /home/anime-city-online && npm test
Server berubah: Ctrl+C server lama, lalu npm start (WAJIB), lalu Ctrl+F5 di browser.

Papan misi (dekat spawn, di timur jalan utama, ditandai M oranye dan T biru di mini-map):
  Antar Makanan: E di papan -> ambil pesanan di salah satu toko (otomatis saat dekat) -> antar ke rumah/taman/menara/garasi. Hadiah Rp 60 + 1/m.
  Taxi: E di Pangkalan Taxi -> naik kendaraan, berhenti di halte penjemputan (kecepatan < 3.5), lalu antar ke halte tujuan. Hadiah Rp 80 + 1.6/m.
  E di papan saat misi aktif = batalkan. Timer mulai setelah pesanan/penumpang diambil. Turun dari kendaraan saat taxi = misi batal.
Tiang cahaya hijau = tempat jemput, kuning = tujuan; tanda ! di mini-map.
Halaman kebun dipindah ke dalam lot rumah (jauh dari jalan raya); tanaman lama tetap aman karena disimpan per petak.
