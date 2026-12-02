# Mash World: Fix VRM Pose + Tombol Pancing Layar + Rumah Tingkat & Tidur

Pembaruan ini mencakup:
1. Fix animasi VRM: Tangan tidak lagi terangkat ke atas, turun natural di samping badan saat jalan & lari.
2. Tombol Pancing: Ditambahkan langsung ke tombol aksi layar (HUD) agar praktis di perangkat sentuh/HP.
3. Rumah Tingkat: Rumah bertingkat dengan tangga ke lantai 2 dan kamar tidur.
4. Aksi Tidur: Dekati ranjang dan tekan E (atau aksi) untuk tidur; HP memulih secara bertahap saat istirahat.

Cara pasang di Orange Pi:
cd /home
unzip -o mashworld-vrm-bed-fish.zip
cd anime-city-online
npm test

Restart server:
Ctrl+C
npm start
Lalu Ctrl+F5 di browser.
