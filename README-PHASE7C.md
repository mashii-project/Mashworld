# Phase 7C: kebun, kunci pintu, akun per nickname

Pasang: cd /home && unzip -o phase7c-patch.zip && cd /home/anime-city-online && npm test
Server berubah: Ctrl+C server lama, lalu npm start (WAJIB), lalu Ctrl+F5 di browser.
Database lama (7B) otomatis ditambah kolom garden dan locked saat server start.

AKUN: kunci akun = NICKNAME (huruf besar/kecil sama), bukan ID perangkat. Siapa pun yang memakai nickname itu masuk ke akun yang sama.

Kebun (6 petak di halaman tiap rumah, hanya pemilik yang bisa berkebun):
  E di petak kosong = tanam benih terpilih; E lagi = siram; saat siap = panen. T = ganti benih.
  Wortel: benih Rp 20, tumbuh 60 dtk basah, panen Rp 60. Tomat: Rp 40, 100 dtk, Rp 110. Bunga: Rp 60, 150 dtk, Rp 160.
  Tanah basah 60 detik setiap disiram; tanaman hanya tumbuh saat basah (juga saat pemilik offline).
Pintu: pemilik tekan E di pintu = kunci/buka. Terkunci = tak seorang pun bisa lewat (pengunjung di dalam dikeluarkan).
Rumah default terbuka; pengunjung boleh masuk dan melihat kebun, tapi tidak bisa mengubahnya.
