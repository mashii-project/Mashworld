# Phase 7E: penumpang, animasi lebih halus, animasi pukulan

Pasang: cd /home && unzip -o phase7e-patch.zip && cd /home/anime-city-online && npm test
Server berubah: Ctrl+C server lama, lalu npm start (WAJIB), lalu Ctrl+F5 di browser.

Kendaraan: mobil 4 orang (1 pengemudi + 3 penumpang), motor 2 orang (1 + 1). Hanya pengemudi yang menyetir.
  F di dekat kendaraan TERDEKAT: kursi pengemudi kosong -> jadi pengemudi; sudah ada pengemudi -> jadi penumpang. F lagi = turun.
  Penumpang motor terlihat duduk di belakang; penumpang mobil tidak terlihat (di dalam kabin).
  Pengemudi turun: penumpang tetap duduk dan kursi pengemudi bisa diambil orang lain.
Animasi: langkah mengikuti kecepatan nyata, transisi jalan/lari/diam/duduk/lompat berpindah halus, badan miring saat berbelok, mobil mengangguk/miring.
Pukulan: lengan kanan menarik lalu menghantam dengan putaran badan; terlihat juga oleh pemain lain dan NPC yang marah.
