# Karakter anime 3D berbasis VRM

Project ini mendukung model anime humanoid VRM 0.x dan VRM 1.0 melalui `@pixiv/three-vrm`.

## Instalasi dependency

```bash
npm install
```

## Menambahkan model

1. Salin file `.vrm` (disarankan) atau `.glb` VRM ke `client/assets/characters/`.
2. Gunakan model humanoid dengan tulang standar VRM. Untuk hasil terbaik, gunakan model VRM 1.0 dengan ekspresi dan spring bones.
3. Restart server: `npm start`.
4. Masuk ke permainan. Pemilih **Karakter** muncul di kanan atas jika model ditemukan.
5. Pilih model; pilihan disimpan di browser per nickname dan disinkronkan ke pemain lain di room.

Folder karakter sengaja tidak menyertakan model contoh karena model VRM pihak ketiga memiliki lisensi masing-masing. Pastikan kamu memiliki hak untuk menggunakan dan membagikan model yang dipasang di server.

Jika model gagal dimuat, game tetap memakai karakter anime procedural bawaan. Model VRM diunduh browser dari server, sehingga setiap pemain yang melihat karakter tersebut perlu dapat mengakses file yang sama.

## Catatan kompatibilitas

- Loader memakai Three.js `0.170.0` dan `@pixiv/three-vrm` `3.3.0`.
- Model harus memiliki humanoid skeleton yang valid.
- File harus berupa VRM/GLB asli; mengganti ekstensi file tidak mengubah formatnya.
- Untuk perangkat ringan seperti Orange Pi, pilih model low-poly, batasi tekstur 1K, dan hindari aksesori/spring bones berlebihan.
