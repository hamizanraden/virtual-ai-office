# Virtual AI Office

Website simulasi kantor virtual dengan visual **2D isometric pixel art**. Pengguna dapat melihat karakter AI employees bergerak di kantor, mengeklik karakter untuk melihat profil dan status, serta memantau aktivitas dan pekerjaan.

> Status saat ini: Website dan backend cloud (Cloudflare Pages, Workers, D1, Queues, Workers AI gratis + FLUX.1-schnell pembuat gambar Grace, dukungan Enrai API & Gemini API Free Tier, proteksi PIN pemilik, kustomisasi nama/jabatan pegawai, serta pratinjau kode aman & perekam video animasi JS `.webm`) sudah aktif dan terverifikasi.

## Tujuan

Membangun pengalaman seperti game simulasi kantor, bukan dashboard biasa. Dalam versi lanjutan, pengguna dapat memberi instruksi kepada CEO/manager AI. CEO mendelegasikan pekerjaan ke agent yang sesuai, dan aktivitas karakter di kantor mencerminkan status pekerjaan sebenarnya.

## Keputusan produk

- Platform: website, diakses melalui browser.
- Visual: 2D isometric pixel art.
- Karakter: bebas bergerak di area kantor.
- Interaksi: klik karakter, lihat profil/status/tugas; klik ruangan; pause/resume; zoom.
- Ukuran MVP: satu lantai, enam area, tujuh karakter placeholder.
- Target biaya: Rp0 sebisa mungkin, dengan batasan free tier yang realistis.
- Runtime AI/backend: cloud; tidak menggunakan model AI lokal.
- Browser: menampilkan simulasi dan berkomunikasi dengan backend.

## Teknologi rencana awal

| Bagian | Pilihan awal | Catatan |
|---|---|---|
| Frontend tooling | Vite | Dev server/build saat pengembangan |
| Game rendering | Phaser 3 | Scene, kamera, input, animasi 2D |
| Bahasa | Vanilla JavaScript | Sederhana untuk pemula |
| Hosting frontend | Cloudflare Pages | Free tier perlu dicek sebelum deploy |
| API backend | Cloudflare Workers | Tahap terpisah |
| Database | Cloudflare D1 | Data agent, tugas, dan status |
| Background jobs | Cloudflare Queues | Proses tugas meski browser ditutup, selama layanan/kuota aktif |
| AI inference | Cloudflare Workers AI | Pilih model sesuai ketersediaan, kualitas, dan kuota |

Teknologi cloud di atas adalah rencana, bukan instruksi untuk langsung membuat akun, mengaktifkan layanan, atau melakukan deployment. Periksa dokumentasi, batas gratis, dan persyaratan terbaru sebelum integrasi.

## Batasan penting: laptop dan cloud

- Saat website digunakan, browser tetap memakai sebagian CPU/GPU/RAM untuk menggambar kantor dan animasi. Itu tidak dapat dihindari.
- Saat coding dan pengujian, Vite dev server serta build berjalan sementara di komputer pengembang.
- Setelah dipublikasikan, website dapat di-host di cloud.
- AI inference, database, API, dan background jobs produksi harus dijalankan di cloud, bukan di laptop.
- Jika server sudah menerima dan menyimpan tugas ke antrean cloud, pekerjaan dapat berlanjut setelah browser ditutup atau laptop mati, selama layanan cloud aktif dan kuota/batasnya belum tercapai.
- Free tier memiliki batas penggunaan, kebijakan, dan kemungkinan pembatasan. Tidak ada jaminan pemrosesan tanpa batas atau 24/7 secara gratis.

## Ruangan MVP

1. CEO Office — pusat koordinasi.
2. Research Room — riset dan pengumpulan informasi.
3. Development Room — pekerjaan pemrograman.
4. Creative Room — penulisan dan desain.
5. Meeting Room — koordinasi tim.
6. Lounge — area istirahat.

## Karakter awal

| Nama | Peran | Departemen |
|---|---|---|
| Alex | CEO / Manager | Management |
| Brian | Researcher | Research |
| Clara | Researcher | Research |
| David | Programmer | Development |
| Ethan | Programmer | Development |
| Fiona | Writer | Creative |
| Grace | Designer | Creative |

Nama dan jumlah karakter dapat dikonfigurasi di kemudian hari.

## Status karakter

- `idle`
- `walking`
- `working`
- `researching`
- `meeting`
- `completed`
- `error`

Status awal boleh menggunakan data simulasi. Jangan menyebutnya sebagai AI sungguhan. Setelah backend tersedia, status harus dipetakan ke status tugas yang tersimpan di database.

## Cara memulai

Antigravity harus melakukan audit terlebih dahulu sebelum menjalankan instalasi. Jangan mengulang instalasi Node.js, npm, Git, atau dependency yang sudah ada.

Jika proyek Vite vanilla sudah dibuat dan dependency tersedia, jalankan sesuai package manager proyek. Untuk proyek npm yang sudah memiliki `package.json`, pasang dependency terlebih dahulu saat baru pertama kali meng-clone proyek:

```bash
npm install
```

Lalu jalankan server pengembangan lokal:

```bash
npm run dev
```

Buka alamat lokal yang ditampilkan Vite, biasanya `http://localhost:5173`.

Build produksi:

```bash
npm run build
```

Untuk menguji backend Cloudflare Worker + database D1 secara lokal (Tahap 4A), terapkan migrasi D1 lokal lalu jalankan Worker di terminal terpisah bersamaan dengan `npm run dev`:

```bash
npm run db:migrate:local
npm run dev:worker
```

Perintah di atas hanya berlaku jika script tersebut memang tersedia di `package.json`.

### Deployment ke Cloudflare (Paket Gratis / Free Tier)

- **Website live (Cloudflare Pages):** `https://virtual-ai-office-6su.pages.dev`
- **Backend API (Cloudflare Workers):** `https://virtual-ai-office-api.virtual-ai-office.workers.dev`

Untuk memperbarui deployment setelah mengubah kode:

```powershell
# 1. Terapkan migrasi database remote jika ada perubahan tabel
npm run db:migrate:remote

# 2. Deploy Worker API
npm run deploy:worker

# 3. Build frontend dengan URL Worker lalu deploy ke Pages
$env:VITE_API_BASE_URL="https://virtual-ai-office-api.virtual-ai-office.workers.dev"
npm run build
npm run deploy:pages
```

### Proteksi PIN Pemilik (Opsional, Disarankan)

Agar pengunjung lain hanya bisa melihat kantor tanpa menghabiskan kuota gratis AI Anda, simpan PIN rahasia Anda di Cloudflare Secret (jangan pernah menulis PIN di source code):

```powershell
# Pasang atau ubah PIN pemilik
npx wrangler secret put OFFICE_ACCESS_PIN

# Hapus PIN jika ingin dibuka kembali tanpa kunci
npx wrangler secret delete OFFICE_ACCESS_PIN
```

### Dukungan Enrai API, Gemini API Free Tier & Pembuat Gambar Grace

- **Grace (Designer)** otomatis menghasilkan gambar AI gratis (`@cf/black-forest-labs/flux-1-schnell`) di Task Board saat menerima tugas gambar/ilustrasi/logo/poster.
- Untuk memakai **Enrai API** (`https://enrai.web.id/v1`, model `Chatgpt`) sebagai otak teks utama Alex & tim, simpan API key Anda aman di Cloudflare Secret:

```powershell
npx wrangler secret put ENRAI_API_KEY
```

- Jika ingin memakai **Gemini API Free Tier** dari [Google AI Studio](https://aistudio.google.com) sebagai otak cadangan sebelum Cloudflare Workers AI:

```powershell
npx wrangler secret put GEMINI_API_KEY
```

## Aturan pengembangan

- Baca `DESIGN.md` dan `PROMPT.md` sebelum implementasi.
- Audit file dan dependency yang sudah ada.
- Jangan menimpa file atau menghapus data tanpa persetujuan.
- Jangan melakukan upgrade dependency massal.
- Jangan memasang Docker, Python, Redis, database lokal, Ollama, atau model AI lokal.
- Jangan menaruh secret/API key di source code atau repository.
- Jangan melakukan deployment atau mengaktifkan layanan berbayar tanpa persetujuan.
- Kerjakan bertahap dan laporkan hasil verifikasi.

## Roadmap

- [x] Audit workspace dan tools.
- [x] Fondasi Vite + Phaser.
- [x] Scene kantor isometrik.
- [x] Enam ruangan dan tujuh karakter.
- [x] Pergerakan karakter.
- [x] Panel profil karakter.
- [x] Task board dan activity log.
- [x] Sinkronisasi status dengan backend cloud.
- [x] CEO agent dan sistem delegasi.
- [x] Worker, queue, database, dan AI cloud.
- [x] Hosting dan deployment setelah persetujuan.

## Batasan dan kuota Free Tier

- Proyek berjalan pada Cloudflare **Free Tier (`$0/bulan`)**, yang memiliki batas kuota harian (antara lain 100.000 request Worker/hari, 10.000 operasi Queue/hari, 100.000 baris tulis D1/hari, dan alokasi harian gratis Neurons untuk Workers AI model ringan `@cf/meta/llama-3.1-8b-instruct-fast`). Tidak ada jaminan gratis tanpa batas 24/7 jika kuota terlampaui.
- Saat menjalankan `npm run dev` tanpa backend, website otomatis jatuh ke **Mode Demo / Simulasi Lokal**.

## Dokumen proyek

- `README.md` — gambaran proyek, batasan, teknologi, dan roadmap.
- `DESIGN.md` — spesifikasi visual, interaksi, arsitektur, dan perilaku.
- `PROMPT.md` — instruksi utama untuk Antigravity.
