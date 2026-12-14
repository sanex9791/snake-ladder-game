# Ular Tangga — Arena Permainan

Game browser vanilla HTML5, CSS3, JavaScript, Canvas dan efek suara WAV orisinal.
Tidak membutuhkan server, Node.js, npm, database, API, atau internet untuk bermain.

## Cara menjalankan di Windows / VS Code

1. Ekstrak `snake-ladder-game.zip`.
2. Buka folder `snake-ladder-game` di VS Code (File > Open Folder).
3. Klik dua kali `index.html` dari File Explorer; game terbuka di browser.
   Alternatif: gunakan extension Live Server jika sudah terpasang.
4. Pilih salah satu dari 3 mode. Konfirmasi permainan baru bila diminta.

## Aturan
- Kedua bidak mulai di luar papan, posisi 0.
- Lempar dadu 1–6 dan maju mengikuti papan zigzag.
- Tangga hanya aktif ketika bidak mendarat di kaki tangga; ular hanya aktif ketika mendarat di kepala.
- Giliran berganti setelah setiap lemparan (tidak ada giliran tambahan saat dadu 6).
- Jika melewati 100, tetap di posisi asal. Pemain pertama mencapai tepat 100 menang.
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
