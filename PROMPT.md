# Prompt Game Ular Tangga (Versi Pengembangan)

Prompt lengkap dan berdiri sendiri: syarat dasar dari versi awal ditambah pengembangan strategi, kesulitan, papan, visual, dan pengalaman bermain.

## Peran dan Tujuan

Bertindaklah sebagai Senior Full Stack Web Developer, Game Developer, Game Designer, dan UI/UX Designer. Buat game Ular Tangga berbasis web yang modern, interaktif, responsif, dan benar-benar bisa dimainkan. Permainan harus mudah dipahami pemula, tetapi tetap memberi ruang berpikir bagi pemain yang ingin berstrategi.

## 1. Teknologi

- HTML5, CSS3, dan JavaScript Vanilla, tanpa backend.
- Harus jalan dengan membuka `index.html` langsung di browser, jadi jangan memakai ES Modules, `fetch` file lokal, atau library yang butuh server.
- Papan, tangga, dan badan ular dibuat dengan SVG atau CSS; kepala ular memakai PNG lokal di `assets/images/`. Efek suara dibuat dengan Web Audio API agar tidak bergantung pada file eksternal.
- Simpan pengaturan, statistik, pencapaian, dan permainan yang belum selesai di Local Storage.

## 2. Aturan Dasar

- Papan 10 × 10, kotak 1 sampai 100, jalur zigzag mulai dari kiri bawah.
- Pemain mulai di luar papan (posisi 0).
- Berhenti di kaki tangga berarti naik; berhenti di kepala ular berarti turun.
- Aturan akhir bawaan: harus mendapat angka tepat untuk mencapai 100; jika melebihi, bidak tidak bergerak. Opsi “pantulan” tersedia di pengaturan (bagian 10).
- Pemain pertama yang mencapai kotak 100 menang.

## 3. Mode Permainan

Peserta:

- Player vs Player (2 sampai 4 pemain).
- Player vs Computer.
- Computer vs Computer (simulasi otomatis, bisa dipercepat dan dijeda).

Gaya aturan, dipilih sebelum permainan dimulai:

- **Klasik:** satu dadu, hanya aturan dasar.
- **Strategi:** memakai seluruh mekanik di bagian 4.

## 4. Sistem Strategi (Mode Strategi)

**Pilih dadu.** Setiap giliran dua dadu dilempar dan pemain memilih satu. Sebelum memilih, tampilkan pratinjau kotak tujuan tiap dadu, termasuk efek ular, tangga, atau kotak spesial.

**Energi.** Pemain mendapat 1 energi di awal gilirannya, maksimal 5. Energi dipakai untuk kemampuan, maksimal satu kemampuan per giliran:

| Kemampuan | Biaya | Efek |
| --- | --- | --- |
| Lempar Ulang | 1 | Melempar ulang kedua dadu |
| Atur Dadu | 2 | Menambah atau mengurangi 1 pada dadu terpilih (hasil tetap 1–6) |
| Dorong | 2 | Memundurkan satu lawan 3 kotak, tanpa memicu efek kotak |
| Perisai | 3 | Aktif sampai terpakai; membatalkan satu gigitan ular |

**Kotak spesial:**

- Energi: mendapat +2 energi.
- Jebakan: kehilangan giliran berikutnya, tidak boleh terkena dua kali beruntun.
- Portal: pindah ke portal pasangannya, hanya satu arah.
- Checkpoint: setelah melewatinya, ular atau Dorong tidak bisa menurunkan bidak di bawah titik itu.

**Tabrakan.** Jika bidak berhenti di kotak lawan, lawan mundur 3 kotak tanpa memicu efek kotak. Bisa dimatikan di pengaturan.

**Urutan penyelesaian giliran:** kemampuan, pilih dadu, bergerak, satu efek kotak (ular, tangga, atau spesial, tanpa efek berantai), tabrakan, cek kemenangan.

## 5. Tingkat Kesulitan AI

- **Mudah:** memilih dadu secara acak dan jarang memakai kemampuan.
- **Sedang:** memilih dadu dengan posisi akhir terbaik dan memakai Perisai saat ada ular dekat.
- **Sulit:** menilai kemajuan posisi, risiko ular pada giliran berikutnya, peluang mengganggu lawan, dan kapan menyimpan energi.

AI tidak boleh curang: dadu AI dan manusia memakai fungsi acak yang sama. Tampilkan alasan singkat keputusan AI, misalnya “Komputer memilih 4 untuk menghindari ular”.

## 6. Tata Letak Papan

Sediakan preset berikut:

| Papan | Ular | Tangga | Kotak spesial | Karakter |
| --- | --- | --- | --- | --- |
| Santai | 5 | 9 | sedikit | cepat selesai, cocok untuk anak |
| Klasik | 8 | 8 | tidak ada | seimbang |
| Ekstrem | 12 | 6 | banyak | penuh risiko |
| Acak | sesuai tingkat | sesuai tingkat | sesuai tingkat | berbeda setiap permainan |

Di mode Klasik, semua kotak spesial dinonaktifkan pada papan apa pun.

Validasi papan, termasuk papan acak:

- Satu kotak hanya punya satu fungsi (tidak ada ujung ular, tangga, atau portal yang bertumpuk).
- Tidak ada efek berantai atau putaran tanpa akhir.
- Kotak 1 dan 100 tidak berisi kepala ular atau jebakan.
- Tidak ada enam kepala ular berurutan, sehingga kotak 100 selalu bisa dicapai.
- Ular dan tangga disebar merata dan sesedikit mungkin saling menutupi nomor.

## 7. Desain Visual

- Empat tema: Hutan, Luar Angkasa, Bawah Laut, dan Nusantara (motif batik). Tema hanya mengubah tampilan, bukan aturan.
- Ular bergaya 3D: kepala dari PNG, badan SVG berlekuk yang mengecil ke ekor, gradasi seperti tabung, sisik bermotif, sorotan cahaya, bayangan di papan, serta kepala bervolume dengan mata dan lidah. Saat diam ular bergerak halus; saat menggigit, mulut terbuka dan bidak meluncur mengikuti badannya. Ular dibuat cukup transparan atau ramping di atas nomor agar kotak tetap terbaca.
- Bidak bergaya 3D (pion mengilap atau karakter sesuai tema) dibuat dengan SVG dan CSS: gradasi, sorotan cahaya, dan bayangan di lantai, tanpa Three.js atau file model. Setiap pemain punya warna dan bentuk berbeda agar terbedakan bagi pemain buta warna. Bidak aktif sedikit melayang, melompat melengkung dengan efek memantul saat mendarat, dan tidak saling menutupi jika berada di satu kotak.
- Bidak melompat per kotak, memanjat tangga langkah demi langkah, dan saat kena ular mengikuti animasi gigitan di bagian 10.
- Dadu 3D berputar, kotak tujuan menyala, dan ada konfeti saat menang.
- Mode terang dan gelap, serta opsi mengurangi animasi.

## 8. Tata Letak Antarmuka

- **Desktop:** panel pemain di kiri, papan di tengah, riwayat dan status di kanan, kontrol di bawah papan.
- **Tablet:** papan di atas, panel pemain dan riwayat berdampingan di bawah.
- **Smartphone:** papan selebar layar, tombol dadu menempel di bawah dalam jangkauan jempol, riwayat berupa panel geser.
- Header berisi judul, tombol bantuan, dan pengaturan.
- Seluruh papan dan tombol dadu harus terlihat tanpa scroll di layar utama.

## 9. Pengalaman Bermain

- Layar awal untuk memilih mode, gaya aturan, jumlah pemain, nama, warna, tingkat AI, papan, dan tema.
- Tutorial singkat interaktif yang bisa dilewati.
- Arahkan kursor atau ketuk ular, tangga, atau kotak spesial untuk melihat efeknya.
- Tombol Roll Dice terkunci selama animasi atau giliran komputer.
- Riwayat langkah, statistik akhir (jumlah giliran, ular terkena, tangga dinaiki, kemampuan dipakai), dan pencapaian seperti “Menang tanpa terkena ular”.
- Pause, lanjutkan permainan tersimpan, main ulang dengan pengaturan sama, dan konfirmasi sebelum New Game.
- Suara ON/OFF dan kecepatan animasi (lambat, normal, cepat).
- Bisa dimainkan dengan keyboard (Spasi untuk dadu, 1 atau 2 untuk memilih dadu).

## 10. Fitur Lanjutan

**Karakter berkemampuan khusus** (aktif di mode Strategi, di mode Klasik hanya tampilan):

| Karakter | Kemampuan |
| --- | --- |
| Penjaga | Kebal terhadap satu gigitan ular per permainan, terpakai lebih dulu daripada Perisai |
| Pengumpul | Mulai dengan 3 energi |
| Perancang | Satu kali memakai Atur Dadu tanpa biaya |
| Penjelajah | Mendapat +3 energi, bukan +2, di kotak Energi |

**Peristiwa acak** (mode Strategi, bisa dimatikan): setiap 5 ronde, satu kejadian diumumkan dan diterapkan sebelum giliran berikutnya. Pilihannya: satu ular pindah tempat, satu tangga pindah tempat, semua pemain mendapat +2 energi, atau satu kotak Jebakan baru muncul selama 5 ronde. Papan hasil perubahan harus tetap lolos validasi, dan tidak boleh ada efek yang langsung mengenai bidak.

**Editor papan:**

- Pemain menaruh ular, tangga, dan kotak spesial dengan mengetuk kotak awal lalu kotak tujuan.
- Bisa menghapus, mengosongkan, mencoba, menyimpan, mengganti nama, dan memuat papan dari Local Storage.
- Validasi sama dengan papan acak. Jelaskan penyebab kesalahan dan sorot kotaknya; papan tidak valid tidak bisa dimainkan.

**Aturan akhir pantulan** (opsional, kedua gaya aturan): kelebihan angka membuat bidak mundur dari 100, misalnya dari 97 dengan dadu 5 berakhir di 98. Efek kotak tempat berhenti tetap berlaku. Pratinjau tujuan dan AI harus mengikuti aturan ini.

**Mode Petualangan** (1 pemain melawan AI, mode Strategi):

| Level | Papan | AI | Target untuk lulus |
| --- | --- | --- | --- |
| 1 | Santai | Mudah | Menang |
| 2 | Santai | Mudah | Menaiki 2 tangga dan menang |
| 3 | Klasik | Mudah | Menang dalam 30 giliran |
| 4 | Klasik | Sedang | Menang |
| 5 | Klasik dengan kotak spesial | Sedang | Memakai 3 kemampuan dan menang |
| 6 | Acak | Sedang | Menang dengan maksimal 2 gigitan ular |
| 7 | Ekstrem | Sedang | Menang |
| 8 | Acak dengan peristiwa acak | Sulit | Menang |
| 9 | Ekstrem | Sulit | Menang dalam 35 giliran |
| 10 | Ekstrem dengan peristiwa acak | Sulit, mulai dengan 3 energi | Menang |

Level terbuka berurutan, progres disimpan, dan level bisa diulang. AI tetap tidak boleh memanipulasi dadu. Batas giliran dihitung dari giliran pemain dan perlu disetel lewat simulasi.

**Penyempurnaan rasa bermain:**

- **Percepat animasi:** tombol untuk mempercepat atau melewati animasi, terutama saat giliran komputer. Hasil permainan harus sama persis dengan atau tanpa animasi.
- **Notifikasi singkat:** jelaskan setiap perubahan penting, misalnya “Perisai menahan gigitan ular”. Notifikasi juga masuk ke riwayat dan tidak menutupi tombol.
- **Momen dramatis:** perbesaran ringan dan ekspresi karakter saat bidak digigit ular atau mendekati kotak 100. Ikut mati jika opsi mengurangi animasi aktif.
- **Musik latar:** musik lembut berbeda per tema, dibuat dengan Web Audio API, dengan pengatur volume terpisah dari efek suara. Mulai setelah interaksi pertama pemain.
- **Bermain di HP:** getaran singkat saat terkena ular, bisa dimatikan dan diabaikan di perangkat yang tidak mendukung. Opsi PWA hanya aktif jika game di-hosting lewat HTTPS; membuka `index.html` langsung tetap harus berfungsi tanpa error.

**Jenis ular dan efeknya** (efek tambahan hanya di mode Strategi; bidak tetap turun ke ekor):

| Jenis | Ciri visual | Efek gigitan |
| --- | --- | --- |
| Kobra | Ungu, garis gelap, tudung mengembang | Kehilangan 1 energi |
| Sanca | Paling gemuk, oranye berbintik cokelat | Lilitan: giliran berikutnya hanya melempar satu dadu |
| Weling | Belang hitam putih | Racun: dadu terpilih dikurangi 1 (minimal 1) selama 2 giliran |
| Viper hijau | Hijau terang, berbintik hijau tua | Tidak mendapat energi di awal 2 giliran berikutnya |

- Perisai atau kemampuan Penjaga membatalkan turun sekaligus efeknya. Checkpoint hanya membatasi turun, efek tetap berlaku.
- Energi tidak boleh di bawah 0. Efek sejenis tidak menumpuk, hanya durasinya diulang dari awal.
- Di mode Klasik semua ular sama: hanya turun ke ekor.
- Jenis ular dibagi merata di setiap papan dan editor papan. Tampilkan efeknya saat ular diketuk dan di pratinjau dadu; AI ikut memperhitungkannya.
- Gaya ular: kartun ramah. Kepala besar menghadap ke kiri dan hampir mendatar, mata bulat besar, mulut tersenyum, lidah merah bercabang, perut kuning bergaris, bintik atau belang, garis tepi gelap tebal, badan berkelok dan ekor runcing.

**Aset kepala ular:** potong kepala dari gambar referensi (ular kartun 3D bersisik, perut krem, mata kuning) menjadi PNG transparan per jenis, dengan rahang bawah sebagai lapisan terpisah agar mulut bisa membuka dan menutup. Badan SVG memakai warna dan sisik senada serta tersambung rapi ke leher. Saya akan menaruh gambar referensi di `assets/images/`.

**Animasi gigitan** (sekitar 6 detik, bisa dilewati):

1. Bidak melompat ke kotak kepala ular.
2. Ular menarik kepala ke belakang dengan tanda seru, lalu menerkam.
3. Bidak terjepit di antara rahang dan taring, diguncang dan dikunyah, muncul tulisan “NYAM!”.
4. Bidak ditelan, lalu tonjolan bergerak di dalam badan dari leher ke ekor.
5. Bidak keluar di ujung ekor dengan tulisan “PLUP!” dan tetap di kotak ekor.

Tetap lucu tanpa darah atau luka. Jika Perisai atau Penjaga aktif, ular gagal menggigit dan bidak tetap di tempat. Jika animasi dikurangi, bidak langsung pindah ke ekor dengan notifikasi.

## 11. Kualitas Kode

Struktur project:

```
snake-ladder-game/
├── index.html
├── css/style.css
├── js/
│   ├── config.js   (preset papan, biaya kemampuan, tema)
│   ├── rules.js    (logika murni tanpa DOM)
│   ├── ai.js
│   ├── ui.js
│   ├── audio.js
│   └── game.js     (alur permainan)
└── README.md
```

- Muat file JavaScript dengan tag `script` biasa secara berurutan.
- Pisahkan logika aturan dari tampilan, gunakan fungsi modular, hindari duplikasi, dan beri komentar pada logika penting.
- Sediakan mode debug untuk menentukan angka dadu saat pengujian.
- Tidak boleh ada error di console dan semua tombol harus berfungsi.

## 12. Tahapan Pengerjaan

Kerjakan berurutan dan pastikan setiap tahap bisa dimainkan sebelum lanjut:

1. Mode Klasik lengkap dengan PvP dan PvC.
2. Mode Strategi, kotak spesial, dan tiga tingkat AI.
3. Preset dan papan acak beserta validasinya.
4. Tema, animasi, suara, dan tampilan responsif.
5. Statistik, pencapaian, tutorial, dan simpan permainan. Setelah itu lanjutkan fitur bagian 10 satu per satu: pantulan, karakter, peristiwa acak, editor papan, lalu Mode Petualangan. Uji karakter, peristiwa, kedua aturan akhir, editor, dan setiap level.

## 13. Pengujian

Uji dan perbaiki sampai lolos:

- Semua mode peserta dan kedua gaya aturan.
- Setiap ular, tangga, kotak spesial, dan kemampuan.
- Angka berlebih di dekat kotak 100 dan kondisi kemenangan.
- Tabrakan, Perisai, dan Checkpoint.
- Pause, New Game, dan lanjutkan permainan saat animasi atau giliran komputer.
- 1.000 papan acak lolos validasi.
- Simulasi 500 permainan antar-AI: Sulit harus lebih sering menang daripada Sedang, dan Sedang daripada Mudah.
- Tampilan di lebar layar 360 px, 768 px, dan 1366 px.

Laporkan dengan jujur apa yang sudah diuji, apa yang belum, dan bug yang masih ada. Berikan seluruh source code tanpa bagian yang dipotong.