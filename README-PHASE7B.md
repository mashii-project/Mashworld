# Phase 7B: uang, beli rumah, akun per nickname, pukulan antar pemain

Pasang: cd /home && unzip -o phase7b-patch.zip && cd /home/anime-city-online && npm test
Server berubah: hentikan server lama (Ctrl+C) lalu npm start (WAJIB restart), lalu Ctrl+F5 di browser.
Cek: /health harus memuat "part":"7B" dan daftar "homes".

- Akun: nickname (huruf besar/kecil sama) terikat ke perangkat pertama yang memakainya (UUID di browser). Menghapus data browser = kehilangan akses ke akun itu.
- Uang awal Rp 300. Gaji sementara Rp 20 tiap 15 detik online (sampai misi Phase 7D).
- Beli rumah: dekati pintu rumah, tekan E, lalu E lagi dalam 6 detik. Harga #1 600, #2 800, #3 1000, #4 1200. Satu pemain satu rumah; pindah rumah menjual rumah lama 50%.
- Memukul pemain lain: klik kiri / Q / tombol Pukul. 8 HP, jarak 2.2 m, cooldown 0.6 detik, dilarang di zona aman.
- Data tersimpan di data/game.db (tabel accounts), disimpan saat keluar, tiap 30 detik, dan saat server dihentikan.
