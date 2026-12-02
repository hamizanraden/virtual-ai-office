# INSTALL-CHECKLIST.md — Pemeriksaan sebelum instalasi

Dokumen ini untuk mencegah instalasi ganda dan software yang tidak diperlukan.

## Jangan instal semua hal sekaligus

Antigravity harus memeriksa lingkungan lebih dulu. Jika sebuah tool sudah ada dan berfungsi, gunakan yang sudah ada.

### Periksa terlebih dahulu (Windows PowerShell)

```powershell
node --version
npm --version
git --version
```

Jika suatu perintah tidak ditemukan, catat sebagai belum tersedia. Jangan langsung memasang semuanya tanpa memastikan kebutuhan dan persetujuan.

### Tools yang mungkin diperlukan

| Tool | Wajib untuk MVP? | Tindakan |
|---|---:|---|
| Google Antigravity IDE | Ya, jika belum digunakan | Pengguna memasang IDE; jangan agent memasang ulang |
| Node.js LTS | Ya | Periksa `node --version`; instal hanya jika tidak ada |
| npm | Ikut Node.js | Periksa `npm --version`; jangan instal terpisah jika sudah ada |
| Git | Disarankan | Periksa `git --version`; instal hanya jika belum ada dan pengguna setuju |
| Phaser 3 | Ya, sebagai dependency proyek | Periksa `package.json` dan lockfile sebelum menambah |
| Vite | Ya, sebagai dependency proyek | Periksa manifest sebelum menambah |
| Browser modern | Ya | Gunakan browser yang sudah tersedia |

### Tidak diperlukan untuk MVP

- Docker Desktop
- Python
- XAMPP / Laragon
- MySQL / PostgreSQL lokal
- Redis
- Ollama / LM Studio
- Model AI lokal
- Android Studio
- Unity / Unreal Engine
- Aseprite berbayar

### Periksa dependency proyek

Sebelum menjalankan instalasi, periksa:
- `package.json`
- `package-lock.json`
- `pnpm-lock.yaml`
- `yarn.lock`
- `bun.lock` atau `bun.lockb`

Gunakan satu package manager yang sesuai dengan lockfile yang sudah ada. Jangan membuat lockfile kedua.

### Instalasi dependency

Hanya jika audit menunjukkan proyek memang belum memiliki dependency yang diperlukan, dan setelah pengguna menyetujui rencana:

- Untuk proyek baru yang kosong, scaffold Vite vanilla dapat dibuat.
- Tambahkan Phaser 3 sebagai dependency proyek jika belum ada.
- Jangan menginstal global package tanpa kebutuhan jelas.

### Catatan resource

Vite dev server dan build berjalan di komputer selama pengembangan. Ini diperlukan untuk coding dan pengujian. Saat website sudah di-deploy, AI/backend produksi ditujukan berjalan di cloud. Browser tetap memakai resource untuk menggambar game.
