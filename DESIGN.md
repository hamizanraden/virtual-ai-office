# DESIGN.md — Virtual AI Office

## 1. Visi desain

Virtual AI Office adalah simulasi kantor virtual berbasis browser. Pengalaman utamanya menyerupai game manajemen/simulasi dengan tampilan 2D isometric pixel art. Pengguna melihat kantor sebagai ruang hidup, bukan sekadar dashboard.

Visual kantor harus menjadi antarmuka utama. Panel informasi adalah elemen pendukung yang muncul ketika diperlukan.

## 2. Prinsip desain

1. **Game-first:** kantor dan karakter menjadi fokus utama.
2. **Readable pixel art:** bentuk ruangan, furnitur, dan karakter mudah dikenali.
3. **Functional animation:** animasi menunjukkan status sistem yang nyata atau data simulasi yang diberi label.
4. **Low resource:** batasi jumlah sprite, efek, partikel, dan frekuensi update.
5. **Accessible UI:** teks terbaca, kontras cukup, tombol memiliki label.
6. **Honest AI state:** jangan menyatakan agent sedang bekerja jika tidak ada task aktif yang mendukung status tersebut.

## 3. Komposisi layar

### Desktop
- Area tengah: canvas kantor isometrik, mengambil ruang terbesar.
- Sidebar kiri: navigasi ringkas (Office, Employees, Tasks, Activity).
- Panel kanan: konteks yang berubah sesuai pilihan (profil karakter, detail ruangan, atau task).
- Header: nama workspace, indikator koneksi, jumlah task aktif, tombol pause.
- Kontrol kamera: zoom in, zoom out, reset view.

### Mobile / layar kecil
- Canvas tetap menjadi fokus.
- Sidebar menjadi menu ringkas.
- Panel profil tampil sebagai drawer atau panel overlay.
- Tombol utama cukup besar untuk disentuh.
- Jangan memaksakan seluruh panel desktop tampil bersamaan.

## 4. Dunia kantor MVP

Satu lantai dengan enam area. Tata letak final dapat disesuaikan saat implementasi, tetapi keenam area harus mudah dikenali dan dapat dipilih.

| Area | Fungsi | Furnitur utama |
|---|---|---|
| CEO Office | instruksi dan koordinasi | meja CEO, kursi, monitor |
| Research Room | riset | meja, komputer, rak buku |
| Development Room | coding | meja programmer, monitor |
| Creative Room | menulis/desain | meja kreatif, papan ide |
| Meeting Room | rapat | meja rapat, kursi, layar |
| Lounge | istirahat | sofa, meja kecil, tanaman |

Sediakan koridor dan jalur jalan yang masuk akal. Area berjalan tidak boleh melewati furnitur atau dinding.

## 5. Karakter

### Daftar karakter awal

| ID | Nama | Role | Department | Home area |
|---|---|---|---|---|
| alex | Alex | CEO / Manager | Management | CEO Office |
| brian | Brian | Researcher | Research | Research Room |
| clara | Clara | Researcher | Research | Research Room |
| david | David | Programmer | Development | Development Room |
| ethan | Ethan | Programmer | Development | Development Room |
| fiona | Fiona | Writer | Creative | Creative Room |
| grace | Grace | Designer | Creative | Creative Room |

Karakter harus memiliki siluet, warna pakaian, atau aksesori yang membedakan mereka. Hindari mengandalkan nama saja untuk identifikasi.

### Gerakan
- Berjalan dengan kecepatan konsisten.
- Menghadap arah gerak.
- Berhenti sebelum mencapai objek/meja.
- Tidak bertumpuk secara permanen dengan karakter lain.
- Memiliki tujuan gerak yang jelas: meja, meeting room, lounge, atau titik navigasi.
- Sediakan state idle agar karakter tidak terus bergerak tanpa alasan.
- Gerakan acak hanya untuk variasi kecil ketika idle, bukan menggantikan task behavior.

### Status
`idle`, `walking`, `working`, `researching`, `meeting`, `completed`, `error`.

Setiap karakter setidaknya memiliki:
- id
- name
- role
- department
- currentStatus
- currentTaskId (nullable)
- currentTaskTitle (nullable)
- currentLocation
- supervisorId (nullable)

Status awal boleh berasal dari simulasi lokal. UI harus membedakan data demo dari data cloud/real.

## 6. Interaksi

### Klik karakter
Buka panel detail:
- nama dan jabatan
- departemen
- status
- tugas aktif
- lokasi saat ini
- supervisor
- tombol untuk melihat riwayat aktivitas

### Klik ruangan
Tampilkan:
- nama ruangan
- deskripsi fungsi
- daftar karakter yang berada di ruangan
- task aktif yang relevan (jika ada)

### Kontrol
- Pause/resume simulasi.
- Zoom in/out.
- Reset camera.
- Pilih karakter.
- Tutup panel detail.

### Task board
MVP dapat menampilkan daftar task demo dengan status:
- queued
- assigned
- in_progress
- review
- completed
- failed

Jangan menyamakan status task dan status karakter; keduanya berhubungan tetapi merupakan entitas berbeda.

### Activity log
Tampilkan kejadian dengan waktu, misalnya:
- Alex menerima instruksi.
- Alex menugaskan riset kepada Brian.
- Brian memulai riset.
- Brian menyelesaikan riset.
Untuk MVP, beri label data simulasi/demo.

## 7. Perilaku dan sinkronisasi

Pada MVP frontend, task dan status boleh disimulasikan secara lokal agar interaksi dapat diuji. Buat lapisan data/service terpisah supaya sumber data nantinya dapat diganti dari mock ke API tanpa menulis ulang komponen visual.

Target arsitektur lanjutan:

```text
Browser
  └── Vite + Phaser client
        └── HTTPS API
              └── Cloudflare Worker
                    ├── D1 (employees, tasks, activity)
                    ├── Queues (background task jobs)
                    └── Workers AI (model inference)
```

Prinsip background job:
1. Browser mengirim instruksi ke API.
2. API memvalidasi dan menyimpan task.
3. API memasukkan job ke queue.
4. Consumer cloud memproses job.
5. Status dan hasil disimpan ke database.
6. Browser membaca status terbaru saat terbuka kembali.

Dengan pola ini, pekerjaan yang sudah diterima cloud tidak bergantung pada browser tetap terbuka. Hal ini tetap bergantung pada ketersediaan layanan cloud, kuota, batas waktu eksekusi, dan kebijakan provider.

## 8. Aset dan lisensi

- Untuk prototipe, gunakan bentuk pixel sederhana yang dibuat di proyek atau aset gratis dengan lisensi jelas.
- Catat sumber dan lisensi setiap aset pihak ketiga di `ASSETS.md` jika mulai digunakan.
- Jangan memakai aset komersial/berbayar tanpa lisensi.
- Jangan mengunduh aset dari sumber yang lisensinya tidak diketahui.
- Hindari emoji sebagai pengganti sprite karakter final; placeholder sementara boleh diberi label.

## 9. Kinerja

- Hindari loop JavaScript tambahan di luar game loop Phaser.
- Gunakan sprite atlas/texture atlas jika sesuai.
- Hindari membuat ulang objek setiap frame.
- Batasi jumlah karakter dan efek pada MVP.
- Pause atau kurangi simulasi ketika tab tidak aktif.
- Sediakan pause manual.
- Gunakan resolusi internal yang cocok untuk pixel art dan pixel-perfect rendering bila sesuai.
- Jangan mengirim polling jaringan terlalu sering; strategi realtime ditentukan pada tahap backend.

## 10. Kriteria penerimaan MVP

MVP dianggap memenuhi tujuan awal jika:
1. Website dapat dibuka di browser.
2. Kantor isometrik terlihat jelas.
3. Enam area kantor dapat dikenali dan dipilih.
4. Tujuh karakter tampil dengan identitas berbeda.
5. Karakter dapat bergerak di jalur yang masuk akal.
6. Karakter tidak menembus furnitur/dinding dalam skenario normal.
7. Klik karakter membuka panel profil yang benar.
8. Klik ruangan menampilkan detail ruangan.
9. Pause/resume dan zoom berfungsi.
10. Task board/activity log menampilkan data demo dan diberi label demo.
11. Build berhasil.
12. README menjelaskan cara menjalankan proyek dan batasan yang belum diimplementasikan.

## 11. Di luar scope MVP

Jangan implementasikan sebelum MVP disetujui:
- AI agent sungguhan dan multi-agent orchestration.
- Integrasi model/API berbayar.
- Login/authentication.
- Pembayaran atau billing.
- Sistem akun organisasi multi-tenant.
- Voice/chat real-time.
- Deployment produksi.
- Cloud database dan queue.
- Editor peta atau kustomisasi kantor kompleks.
