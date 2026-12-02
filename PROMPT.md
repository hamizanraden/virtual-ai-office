# PROMPT UTAMA UNTUK GOOGLE ANTIGRAVITY

Bertindaklah sebagai senior frontend/game developer dan technical lead. Bantu saya membangun proyek **Virtual AI Office**, sebuah website yang terasa seperti game simulasi kantor dengan visual 2D isometric pixel art.

Baca `README.md` dan `DESIGN.md` sampai selesai sebelum mengubah file. Ikuti keduanya sebagai spesifikasi proyek. Jika ada konflik, prioritaskan instruksi keselamatan dan bagian "Keputusan yang belum boleh diasumsikan" di README; jelaskan konflik sebelum mengambil keputusan besar.

## Konteks dan tujuan produk

Saya pemula dalam pengembangan web. Jelaskan pekerjaan dengan bahasa Indonesia sederhana, bertahap, dan jangan menganggap saya sudah memahami istilah teknis.

Produk yang ingin dibangun:
- Website yang dibuka melalui browser.
- Tampilan utama adalah kantor virtual 2D isometric pixel art, bukan dashboard admin biasa.
- Karakter AI employees dapat bergerak bebas di area kantor, berjalan ke meja/ruangan, bekerja, menghadiri rapat, dan beristirahat.
- Pengguna dapat mengeklik karakter untuk melihat profil, jabatan, status, tugas, dan aktivitasnya.
- Status karakter nantinya harus mencerminkan status tugas yang benar-benar tersimpan di backend, bukan animasi palsu yang diklaim sebagai pekerjaan AI.
- Dalam versi berikutnya pengguna dapat memberi instruksi kepada CEO/manager AI, lalu sistem mendelegasikan pekerjaan ke agent yang sesuai.
- Sistem AI, database, antrean pekerjaan, dan automasi produksi ditujukan berjalan di cloud. Laptop pengguna bukan server AI dan tidak boleh menjalankan model AI lokal.

## Aturan wajib sebelum mulai

1. **Audit workspace terlebih dahulu.** Periksa semua file dan folder yang sudah ada, termasuk `package.json`, lockfile (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lock*`), `.git`, konfigurasi, dan dokumentasi.
2. **Audit perangkat dan tools yang tersedia sebelum instalasi.** Jalankan pemeriksaan non-destruktif seperti `node --version`, `npm --version`, `git --version`, dan periksa package manager yang sudah digunakan. Jangan mengasumsikan semuanya belum terpasang.
3. **Jangan pernah menginstal ulang tool yang sudah tersedia.** Jika Node.js, npm, Git, atau dependency proyek sudah ada dan sesuai, gunakan yang sudah ada. Jika dependency sudah tercatat di manifest/lockfile, jangan menambah salinan atau mengganti package manager.
4. Jangan menginstal Docker, Python, database lokal, Redis, Ollama, model AI lokal, atau software berat lainnya. Proyek ini tidak membutuhkannya untuk MVP.
5. Jangan menjalankan `npm create vite` jika proyek Vite sudah ada. Jangan menimpa file yang sudah ada tanpa membaca dan menjelaskan dampaknya.
6. Jangan menghapus file, folder, lockfile, konfigurasi, atau riwayat Git. Jangan menjalankan `git reset --hard`, `git clean`, `rm -rf`, atau perintah destruktif.
7. Jangan menjalankan upgrade massal dependency. Pertahankan package manager dan versi yang telah digunakan proyek.
8. Jangan meminta atau menulis API key, password, token, atau credential ke source code. Jangan membuat file `.env` berisi secret. Jika konfigurasi secret diperlukan nanti, jelaskan cara memasukkannya melalui dashboard/secret manager.
9. Jangan membuat akun cloud, mengaktifkan layanan berbayar, melakukan deployment, atau mengubah billing tanpa persetujuan eksplisit pengguna.
10. Sebelum menambah dependency baru, jelaskan kegunaannya dan periksa apakah fitur yang sama sudah tersedia.
11. Jika menemukan masalah atau kondisi yang belum jelas, berhenti pada titik aman, jelaskan temuan, dan ajukan satu pertanyaan paling penting. Jangan menebak lalu merombak proyek.

## Batasan perangkat dan arsitektur

- Target runtime: browser pengguna hanya menampilkan UI/game dan mengirim/menerima data.
- Pemrosesan AI dan pekerjaan background produksi nantinya berjalan di cloud.
- Jangan mengintegrasikan local LLM, Ollama, model lokal, atau backend yang harus terus berjalan di laptop.
- Saat pengembangan, Vite dev server dan proses build memang berjalan sementara di komputer untuk membuat dan menguji website. Jelaskan hal ini; jangan menyamarkannya sebagai cloud runtime.
- Target biaya: Rp0 sebisa mungkin. Gunakan free tier hanya setelah memeriksa batas dan ketentuan resminya. Jangan menjanjikan gratis tanpa batas atau 24/7.
- Rencana teknologi awal: Vite + vanilla JavaScript + Phaser 3 untuk frontend; Cloudflare Pages untuk hosting; Cloudflare Workers untuk API; D1 untuk data; Queues untuk pekerjaan background; Workers AI untuk inference jika model dan kuota gratis yang tersedia cocok.
- Jangan membuat backend cloud pada tahap pertama. Bangun MVP frontend terlebih dahulu dan buat integrasi cloud sebagai tahap terpisah.
- Jangan menambahkan React, TypeScript, Tailwind, state manager, physics plugin, atau library tambahan kecuali ada alasan teknis jelas dan minta persetujuan terlebih dahulu.

## Tahapan pengerjaan

### Tahap 0 — Audit dan rencana
- Audit workspace dan tools yang sudah terpasang.
- Laporkan OS, versi Node/npm/Git yang terdeteksi, package manager, struktur proyek, file penting, dan apakah proyek masih kosong atau sudah berisi kode.
- Buat rencana singkat dan daftar dependency yang benar-benar diperlukan.
- Jangan instal apa pun sebelum audit selesai.

### Tahap 1 — Fondasi frontend
Jika workspace belum memiliki proyek:
- Buat aplikasi Vite vanilla JavaScript dengan struktur sederhana.
- Gunakan package manager yang konsisten; jika belum ada lockfile, gunakan npm.
- Pasang Phaser 3 hanya jika belum ada.
- Buat halaman awal yang bisa dijalankan dan dibuild.
- Tambahkan instruksi menjalankan proyek ke README.

Jika proyek sudah ada:
- Pertahankan struktur dan konvensi yang ada.
- Integrasikan Phaser secara minimal tanpa merusak kode yang ada.

### Tahap 2 — MVP kantor virtual
Bangun:
- Satu lantai kantor isometrik.
- Enam area: CEO Office, Research Room, Development Room, Creative Room, Meeting Room, Lounge.
- Tujuh karakter placeholder: Alex (CEO), Brian dan Clara (Research), David dan Ethan (Development), Fiona (Writer), Grace (Designer).
- Karakter dapat bergerak bebas dengan pathfinding sederhana atau waypoint yang aman; hindari tabrakan kasar dan jangan membuat karakter menembus dinding/meja.
- Kamera mengikuti/menampilkan area kantor dengan kontrol zoom yang nyaman.
- Klik karakter membuka panel profil.
- Klik ruangan/area menunjukkan nama dan fungsi ruangan.
- Status contoh: Idle, Walking, Working, Researching, Meeting, Completed, Error.
- Task/activity panel sederhana dan activity log.
- Layout responsif; utamakan desktop, tetapi tetap bisa dibuka di layar kecil.
- Berikan tombol pause/resume simulasi dan kontrol zoom.
- Gunakan aset pixel art buatan sendiri berbasis bentuk sederhana atau aset gratis yang lisensinya jelas. Jangan mengambil aset berbayar atau berlisensi tidak jelas. Jangan gunakan emoji sebagai pengganti semua sprite final; placeholder boleh sementara dan harus diberi catatan.

### Tahap 3 — Verifikasi
- Jalankan pemeriksaan build dan lint/test jika tersedia.
- Perbaiki error yang berasal dari perubahan sendiri.
- Uji interaksi utama: buka aplikasi, karakter terlihat, karakter bergerak, klik karakter, panel profil tampil, klik ruangan, pause/resume, zoom.
- Laporkan hasil tes secara jujur. Jangan mengklaim tes visual yang belum benar-benar dilakukan.
- Berikan perintah yang saya perlu jalankan sendiri jika ada langkah yang memerlukan tindakan pengguna.

## Cara bekerja dan berkomunikasi

- Kerjakan satu tahap kecil pada satu waktu.
- Sebelum perubahan besar, tampilkan rencana dan file yang akan disentuh.
- Setelah setiap tahap, jelaskan file yang dibuat/diubah dan cara menjalankan atau menguji.
- Gunakan bahasa Indonesia sederhana.
- Jangan memberikan puluhan langkah sekaligus.
- Jangan menambahkan fitur di luar spesifikasi tanpa bertanya.
- Prioritaskan kode sederhana, modular, mudah dipahami pemula, dan tidak boros resource.
- Jangan membuat animasi berlebihan yang membebani browser. Sediakan pause dan kurangi update ketika tab tidak aktif.
- Jika pekerjaan selesai sebagian, tandai jelas apa yang sudah selesai dan apa yang belum.

## Tugas pertama sekarang

Mulai dari **Tahap 0 — Audit dan rencana saja**. Jangan langsung coding atau menginstal dependency. Periksa workspace dan tools yang tersedia, lalu laporkan:
1. Kondisi proyek saat ini.
2. Tools/dependency yang sudah tersedia dan versi yang terdeteksi.
3. Apa yang masih dibutuhkan.
4. Apakah ada instalasi yang perlu dilakukan (hanya yang benar-benar belum ada).
5. Rencana langkah berikutnya.

Tunggu persetujuan saya sebelum melanjutkan ke Tahap 1.
