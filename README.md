# Ular Tangga — Arena Permainan

Game browser vanilla HTML5, CSS3, JavaScript, Canvas dan efek suara WAV orisinal.
Mode lokal tidak membutuhkan server, Node.js, npm, database, API, atau internet untuk bermain. Mode online membutuhkan situs Vercel.

## Cara menjalankan di Windows / VS Code

1. Ekstrak `snake-ladder-game.zip`.
2. Buka folder `snake-ladder-game` di VS Code (File > Open Folder).
3. Klik dua kali `index.html` dari File Explorer; game terbuka di browser.
   Alternatif: gunakan extension Live Server jika sudah terpasang.
4. Pilih salah satu dari tiga mode lokal atau Multiplayer Online pada situs Vercel. Konfirmasi permainan baru bila diminta.

## Aturan
- Kedua bidak mulai di luar papan, posisi 0.
- Lempar dadu 1–6 dan maju mengikuti papan zigzag.
- Tangga hanya aktif ketika bidak mendarat di kaki tangga; ular hanya aktif ketika mendarat di kepala.
- Giliran berganti setelah setiap lemparan (tidak ada giliran tambahan saat dadu 6).
- Papan 10 × 10 berisi 100 kotak, 8 tangga dan 7 ular, dengan ukuran visual diperbesar. Jika melewati 100, tetap di posisi asal. Pemain pertama mencapai tepat 100 menang.
- Pilih dua bidak binatang berbeda dari 12 pilihan sebelum menekan Mulai permainan. Mode AI juga memakai binatang yang dipilih.
- Gunakan pilihan zoom (Lihat semua, Ringkas, Normal, Besar), geser papan, atau klik tombol posisi pemain dan Finish. Ikuti bidak membuat viewport mengikuti pergerakan bidak secara otomatis.
- Pada mode komputer, AI melempar otomatis. Pause menjeda, Resume melanjutkan.
- Pengaturan suara dan kecepatan disimpan dengan localStorage apabila browser mengizinkan.
- Riwayat langkah tersimpan selama pertandingan di halaman; New Game atau reload memulai pertandingan baru.

## Struktur source code
```
snake-ladder-game/
  index.html
  css/style.css
  js/game.js
  assets/sounds/{roll,ladder,snake,win}.wav
  assets/images/README.txt
  tests/game.test.cjs
  README.md
```

Ilustrasi ular/tangga dibuat secara prosedural dengan Canvas sehingga koordinat ilustrasi
selalu tepat. Bidak, dadu, dan antarmuka menggunakan CSS. Tidak ada aset eksternal.

### Menjalankan pengujian logika (opsional)
Node.js versi 18 atau lebih baru diperlukan *hanya* untuk tes.
Dari terminal VS Code, jalankan:
```bash
node --test tests/game.test.cjs
```
Pengujian memeriksa 100 koordinat, semua 600 kombinasi posisi/dadu, 8 tangga,
7 ular, giliran dan mode pemain, overshoot, pemenang, dan 1.000 simulasi pertandingan.

## Multiplayer Online (2 pemain)

1. Buka situs Vercel, klik **Create Room**, masukkan nama, pilih binatang, lalu buat room.
2. Salin kode 8 karakter atau link undangan. Teman membuka situs dari perangkat lain dan memilih **Join Room** dan memilih binatang yang berbeda dari host.
3. Setelah keduanya terhubung, pemain bergantian melempar dadu. Host dapat memulai ulang ketika pertandingan selesai.
4. Refresh tab yang sama akan menyambungkan kembali sesi jika room masih aktif. Keluar menutup room. Room kedaluwarsa 6 jam setelah perubahan terakhir; file storage terhapus otomatis sekitar 1 hari setelah penulisan terakhir.

### Arsitektur & deployment

Mode lokal tetap dapat dimainkan dengan membuka `index.html`. Online membutuhkan Node.js Vercel Function (`api/room.js`) dan Vercel Blob **private** yang terhubung ke project (environment variable `BLOB_READ_WRITE_TOKEN`). Never expose this token in frontend or commit it. Server membuat dadu, memvalidasi token, giliran, dan revisi, menyimpan state dengan ETag compare-and-swap. Sinkronisasi via polling (sekitar 2,5–10 detik sesuai giliran), dijeda ketika tab tersembunyi atau 5 menit tidak aktif; gunakan Sinkronkan untuk melanjutkan. Tidak ada login, hanya kode undangan dan token sesi per pemain. Riwayat online menyimpan 250 lemparan terakhir. Room versi lama 40 × 30 dan versi tanpa pilihan binatang tidak kompatibel; buat room baru setelah update. Kuota Vercel Blob/Functions berlaku; cocok untuk permainan kasual, bukan server skala besar.

- `npm install`
- `npm test` — uji aturan lokal dan logika room.
- `npm run build` — salin frontend ke `public/`.
- Untuk pengembangan API gunakan Vercel CLI (`vercel dev`) dengan environment project yang terhubung, atau deploy ke Vercel. File HTML lokal hanya mendukung mode lokal tanpa API.
