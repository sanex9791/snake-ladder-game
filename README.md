# Ular Tangga — Petualangan (v3)

Game HTML5, CSS3, JavaScript Vanilla, SVG dan Web Audio. Buka `index.html` langsung di browser untuk bermain lokal tanpa instalasi, CDN, backend atau internet. Spesifikasi terbaru tersedia di [PROMPT.md](PROMPT.md).

## Fitur
- 100 kotak zigzag, papan adaptif, PvP 2–4, PvC, CvC, pilihan 12 bidak binatang, warna dan nama.
- Klasik (satu dadu) dan Strategi (dua dadu, pilih satu, energi, empat kemampuan, karakter, tabrakan, checkpoint, empat jenis ular, event).
- Papan Santai, Klasik, Ekstrem, Acak; editor papan dengan undo, validasi, simpan dan uji.
- Petualangan 10 level dengan target dan progres; AI Mudah, Sedang, Sulit.
- Empat tema, mode gelap, animasi dadu/tangga/gigitan, suara dan musik, getar bila didukung, kecepatan, riwayat, statistik, pencapaian, lanjutkan permainan lokal, tutorial dan pengaturan aksesibilitas.
- PWA opsional pada HTTPS; file lokal tidak membutuhkan service worker.
- Multiplayer Online: fitur klasik 2 pemain dari versi sebelumnya tersedia melalui tombol Multiplayer Online. Mode Strategi dan Petualangan belum disinkronkan ke room online.

## Menjalankan
1. Clone atau unduh ZIP repositori, lalu ekstrak.
2. Buka `index.html` dengan browser modern.
3. Pilih mode, papan, jenis permainan dan bidak yang berbeda.
4. Pilih Mulai, lempar dadu, dan ikuti petunjuk giliran. Untuk Strategi, pilih satu hasil dadu; gunakan kemampuan jika diinginkan.

## Multiplayer Online
Buka https://snake-ladder-game-two.vercel.app/ kemudian pilih Multiplayer Online.
1. Create Room: masukkan nama dan pilih binatang.
2. Bagikan kode atau tautan undangan; teman memilih Join Room dan binatang berbeda.
3. Bergantian lempar dadu. Refresh pada tab sama dapat memulihkan sesi yang masih aktif.
Room memakai Vercel Function dan Vercel Blob private; variabel `BLOB_READ_WRITE_TOKEN` hanya di server. Room kedaluwarsa 6 jam setelah perubahan terakhir; polling dan kuota Vercel berlaku. Buat room baru bila sebelumnya memakai versi papan yang tidak kompatibel.

## Struktur
- `index.html`, `css/style.css`, `js/{config,rules,ai,audio,ui,game}.js`: game lokal.
- `assets/images/`: delapan sprite PNG transparan 192 × 192 dari referensi ular kartun 3D yang dikirim pengguna (kobra, sanca, weling, viper; mulut tertutup/terbuka), plus ikon PWA. `scripts/slice-snake-atlas.sh` mengekstrak sprite dari atlas referensi dengan ImageMagick. Badan mengikuti rute kotak dengan sisik dan perut krem; sprite dipakai pada lokal dan Multiplayer Online.
- `online.html`, `css/online.css`, `js/online-classic.js`, `api/room.js`, `lib/`: online klasik.
- `manifest.json`, `sw.js`: PWA.
- `tests/`: regresi, simulasi dan browser smoke.

## Pengujian dan deployment
```bash
npm install
npm test
npm run build
```
Node 22 digunakan untuk pengujian/build saja. Tes mencakup aturan lama, room, strategi, 1.000 papan acak, 500 pertandingan AI, target petualangan dan validator editor.
Untuk uji browser otomatis lokal, instal Playwright (`npm install --no-save playwright`), lalu jalankan `npx playwright install chromium` dan `npm run test:browser`. Jika menggunakan Chromium sistem, atur `CHROMIUM_PATH`. Uji ukuran responsif juga dapat dilihat pada `qa-responsive.html` dalam hasil build.
Vercel: build `npm run build`, output `public`, Node 22; pertahankan konfigurasi Blob private untuk online.

## Simulasi terkaman
Buka `snake-demo.html` (atau tombol **Demo terkaman** pada halaman utama) untuk melihat animasi yang sama dengan pertandingan: kepala mundur lalu menerkam, bidak masuk di mulut, dikunyah dan hilang, tonjolan lewat di dalam badan yang berkelok, bidak keluar dengan PLUP di tujuan. Tidak mengubah giliran, statistik, hasil dadu, atau room. Mode lokal menghormati Pause, Lewati, pengaturan kurangi animasi dan Checkpoint; mode Online memakai animasi yang sama dengan durasi mengikuti pengaturan kecepatan. Aset tubuh dan rute visual dipakai bersama melalui `js/serpent.js`.

### v3.2.1 — lapisan papan
Sorotan tujuan dadu serta fokus keyboard tetap di bawah SVG, sehingga ujung ular dan tangga tidak terpotong selama animasi. Nomor dan bidak tetap tampil di atas ilustrasi. Tes visual khusus: `npm run test:layering` (Playwright dan Chromium diperlukan).

### v3.3 — papan acak setiap permainan baru
Santai, Klasik, Ekstrem, Acak dan Petualangan mempertahankan jumlah konektor/pengaturan tetapi membuat susunan baru saat mulai atau main lagi. Papan editor sengaja tidak diacak, karena disusun pemain. Lanjutkan permainan mempertahankan papan tersimpan. Di Multiplayer Online server membuat satu papan acak (8 tangga, 7 ular) untuk setiap room baru atau rematch; kedua pemain menerima papan yang sama. Room v1 aktif masih memakai susunan lama hingga rematch, dan klien lama perlu refresh untuk room v2.

### v3.4 — perbaikan keterbacaan dan alur
Papan tetap 10 × 10 dan mengambil ruang layar lebih besar; kontrol di samping pada desktop dan di bawah pada ponsel. Nomor dan tujuan memiliki lapisan serta kontras tersendiri. Pion bernomor memakai slot berbeda untuk 2–4 pemain. Menu menyimpan pilihan mode, aturan, jumlah pemain, dan kecepatan; bidak awal otomatis berbeda. Bantuan Klasik/Strategi terpisah, dadu SVG, label antarmuka Indonesia, statistik total menjelaskan bahwa hanya pertandingan selesai yang dihitung. Spasi melempar dadu atau menjalankan langkah; 1/2 memilih dadu Strategi; tombol panah menelusuri papan. Aturan angka 6 tetap tidak memberi giliran tambahan. Pengujian lengkap juga mencakup room hingga kemenangan, sepuluh level Petualangan, tabrakan, kemampuan, efek suara dan penyimpanan papan custom.

### v3.4.3 — warna ular dan audio
Krait kini berwarna biru tua dengan pita krem sesuai sprite kepala, termasuk animasi tertelan; semua renderer berbagi palet yang sama. Mode lokal dan online memakai mesin audio yang sama, memuat WAV yang sudah ada, dan mencoba kembali aktivasi AudioContext pada interaksi pengguna. Efek sintetis cadangan menjaga permainan lokal/offline. Pengaturan menyediakan Uji suara dan status aktivasi audio.

### v3.4.4 — jalur ular terpisah dan musik Petualangan Hutan
Perencana jalur memilih lengkungan dengan mempertimbangkan semua ular dan tangga, termasuk papan tersimpan/editor. Kepala dan ekor tetap di nomor asli, garis pemisah membuat persilangan yang tidak dapat dihindari tetap terbaca, dan animasi menelan mengikuti jalur yang benar-benar tampil. Soundtrack instrumental orisinal Petualangan Hutan dibuat dengan Sound, dikompresi ke MP3 loop sekitar 35 detik dan diputar setelah interaksi pertama browser. Pengaturan lokal dan online menyediakan musik ON/OFF, volume terpisah, dan status pemutaran. Preferensi yang sudah disimpan tidak diubah paksa.

### v3.4.5 — pemeriksaan ulang papan Ekstrem
Jalur yang masih terlalu dekat setelah pemilihan lengkungan mendapat detour grid halus yang dinilai ulang terhadap seluruh ular dan tangga. Kasus 17→2 dan 19→4 pada papan 12 ular kini terpisah tanpa mengganti posisi aturan.

### v3.4.6 — QA putaran 2: keterbacaan dan konsistensi
- Papan tetap 10 × 10. Di desktop 1366 × 561, papan 456 px dengan area MULAI dan giliran di atasnya, kontrol di samping, serta riwayat yang dapat digulir. Di 360 × 800, papan 348 px tanpa gulir horizontal.
- Pion tunggal 5,6% lebar papan; dua atau empat pion di kotak sama memakai slot yang terpisah. Label tujuan dan nomor memakai latar kontras. Pada kotak yang sangat padat, inspeksi/hover/fokus menampilkan label tujuan.
- Grid mempunyai satu titik Tab (panah berpindah secara visual; Enter memilih; Escape menutup detail). Spasi dan 1/2 tetap berlaku.
- Panel Strategi menjelaskan energi dan kelas; kemampuan lama tetap hanya aktif saat memilih dadu. Editor menyalin papan aktif/terakhir dan menyediakan Papan kosong serta footer tetap.
- Klasik · Tetap menggunakan susunan awal tetap dengan seed stabil; Klasik · Acak tetap menjadi bawaan. Peristiwa Strategi tidak diubah. Ruang online tetap memakai papan acak dari server.
- QA: `npm test`, `npm run build`, `CHROMIUM_PATH=/path/to/chromium npm run test:phase1`, `npm run test:browser`, `npm run test:layering`, `npm run test:round2` (tes browser memerlukan Playwright + Chromium). Uji round2 menjalankan game lokal nyata, memeriksa sinyal audio, serta menjalankan dua browser melawan layanan room asli dengan penyimpanan CAS terisolasi. `SL_TEST_ONLY=online` atau `SL_TEST_ONLY=local` dapat dipakai untuk membatasi uji.
