# GENSA — Sistem Manajemen Generus

GENSA adalah aplikasi web untuk mengelola data generus (anak didik pengajian)
berjenjang kelompok – desa – daerah, lengkap dengan absensi QR code, jadwal
mengaji, penilaian materi, dan laporan kehadiran.

Aplikasi ini terdiri dari backend Node.js + database PostgreSQL. Bukan lagi
demo statis — semua data tersimpan di database, tersinkron antar pengurus
dan perangkat, dengan akun per kelompok/desa/daerah.

## Fitur

- **Akun & peran** — Admin, Daerah, Desa, Kelompok. Akun dibuat Admin;
  1 akun = 1 peran. Login pakai email + password (atau login Google),
  role ikut akun — tidak ada pilihan peran di layar login.
- **Generus** — Kelompok mengajukan generus baru, Admin menyetujui.
  Data: nama, umur, kelas, tanggal lahir, jenis kelamin, data orang tua.
  Jenjang otomatis dari kelas (PAUD–SD caberawit, SMP pra remaja,
  SMA remaja, Kuliah/Kerja usia nikah).
- **QR & absensi** — 1 QR per generus (tidak pernah berubah, bisa dicetak
  ulang). Absen lewat scan kamera HP, kode manual 6 karakter, atau token QR.
  Status hadir/izin/sakit/alfa. Cegah absen ganda, koreksi 1x dalam 24 jam.
  Absen offline: dicatat di HP, sync saat online (aturan "hadir yang menang").
- **Jadwal** — dibuat per tingkat (kelompok/desa/daerah), target jenjang
  bisa dicentang. Bisa diubah/dihapus selama belum selesai.
- **Link izin** — tautan publik per jadwal; orang tua/wali pilih nama,
  verifikasi pakai scan barcode atau kode, isi alasan (izin wajib tulis
  alasan). Pengurus kelompok menyetujui dulu, baru masuk absensi.
- **Materi & penilaian** — matriks per anak (Doa & Surat: Hafal/Belum;
  Makna Pegon & Praktik Solat: Bisa/Tidak). Nilai bisa diubah maks 2x.
- **Laporan Word & Excel** — rekap + rincian per generus, persentase kehadiran
  (hadir/wajib), periode mingguan/bulanan, unduh `.docx` dan `.xlsx` asli.
- **PWA** — bisa di-install di HP; reset password lewat email.

## Cara Menjalankan (lokal)

Butuh Node.js 22+ dan PostgreSQL 16+ (lokal sudah diuji dengan PostgreSQL 18).

```bash
# 1. Masuk folder server
cd server

# 2. Install dependensi
npm ci

# 3. Buat cluster terpisah, konfigurasi acak, migrasi dan akun admin
npm run setup:local

# 4. Jalankan server
npm start
```

Buka `http://127.0.0.1:3101/login.html`, masuk dengan akun admin awal
(`admin@gensa.local`, password awal ada di `server/.env`, kolom `ADMIN_PASSWORD` — wajib diganti
saat login pertama).

Di PowerShell yang memblokir `npm.ps1`, gunakan `npm.cmd` sebagai pengganti `npm`.
Setup mencari PostgreSQL Windows di `C:/Program Files/PostgreSQL/18/bin`;
untuk lokasi lain, isi environment `PG_BIN` dengan folder bin PostgreSQL.
Cluster khusus lokal disimpan di `server/.local/postgres`, port 55432,
hanya mendengar di 127.0.0.1. Jalankan `npm run setup:local` lagi setelah
restart komputer untuk menyalakannya. `.env` dan `.local` diabaikan Git.
Akun database lokal memiliki CREATEDB untuk tes; jangan gunakan akun ini di produksi.

Untuk database yang sudah tersedia: salin `.env.example` ke `server/.env`,
isi DATABASE_URL, SESSION_SECRET (acak minimal 32 byte), ADMIN_PASSWORD,
lalu jalankan `npm run migrate`, `npm run seed`, dan `npm start` dari `server`.
Jangan simpan password ke README atau STATE.

Tes dari folder `server`:

```bash
npm test
npm run test:smoke
# Pilih suite tambahan; masing-masing memakai database baru yang dibersihkan setelah tes
npm run test:smoke -- smoke-test-s2.js smoke-test-s13d.js
```

`npm test` memeriksa skrip HTML, aset lokal, ikon PWA, ekspor Excel, dan
komposisi email tanpa pengiriman. `test:smoke` memerlukan PostgreSQL dan
hak CREATE DATABASE, memakai port 3102, tidak mengubah akun/data aplikasi.
Hindari menjalankan `testing/smoke-test*.js` langsung pada database produksi karena
suite lama membuat data dan mengubah password akun admin.

## Deploy (Vercel, uji coba)

Panduan lengkap ada di `docs/DEPLOY-VERCEL.md`. Ringkasnya: butuh database
PostgreSQL hosted (Neon gratis) dan project Vercel (Root Directory: `server`).
Login Google dilewati dulu saat uji coba.

## Peran dan Lingkup

| Peran | Lingkup | Akses |
| --- | --- | --- |
| Admin | Semua desa dan kelompok | Penuh |
| Daerah | Semua desa dan kelompok | Lihat semua (rekap sendiri, tanpa nama) + rincian per jenjang |
| Desa | Desanya sendiri + kelompok di dalamnya | Kelola desanya dan kelompok di bawahnya |
| Kelompok | Kelompoknya sendiri | CRUD hanya di kelompoknya sendiri; satu-satunya yang bisa mengajukan generus baru |

Generus tidak bisa login — mereka hanya menunjukkan QR code saat hadir.

## Teknologi

- Backend: Node.js (tanpa framework berat), PostgreSQL 16+.
- Dependensi: `pg`, `bcryptjs`, `qrcode`, `docx`, `exceljs`, `jsqr`, `nodemailer`.
- Front-end: halaman statis di `server/public/` (tanpa build step).
- Palet: krem hangat (#F6F1E9), tombol coklat (#8A5A33) tanpa gradasi,
  aksen sage (#5F7A57 / #7C9A6E). Bahasa antarmuka: Bahasa Indonesia.

## Struktur Berkas

```
server/
  index.js                  Bootstrap server HTTP & handler serverless
  config.js                 Konfigurasi env, SMTP, Google OAuth, konstanta
  db.js                     Pool koneksi PostgreSQL
  migrate.js                Jalankan migrasi
  seed.js                   Data awal (daerah/desa/kelompok + admin)
  controllers/              Handler endpoint & penyaji aset statis
  middleware/               Auth, validasi, HTTP helper, error handler
  models/                   Query terstruktur (scope, laporan, penilaian, izin, notifikasi)
  routes/                   Dispatcher rute API & statis (`index.js`)
  migrations/               001–014 (skema + fitur + rate limits)
  public/                   Halaman: login, dashboard, generus, kelas, akun,
                            jadwal, scan, materi, laporan, arsip, cetak-qr,
                            izin, izin-kelola, reset-password, manifest & PWA
  scripts/                  setup-local, smoke-runner, generator ikon PWA
  testing/                  Tes unit (`npm test`) & smoke test per sesi (`npm run test:smoke`)
  api/index.js              Entri serverless (Vercel)
  vercel.json               Konfigurasi Vercel
docs/
  DEPLOY-VERCEL.md          Panduan deploy uji coba
  database.md               Skema database
  backup-db.sh              Script backup database
  skills/                   Skill wajib Codex (web-security, ponytail, uiux)
STATE.md                    Status pembangunan per sesi (handoff Codex)
AGENTS.md                   Aturan kerja Codex di repo ini
```

## Catatan Penting

- Hapus generus dan riwayatnya sudah dilakukan dalam satu transaksi.
- Link izin publik sudah memiliki rate limit dan verifikasi kode sebelum nama tampil.
  Rate limit login, izin, dan reset password kini disimpan persisten di PostgreSQL (`rate_limits`).
- Admin dapat mengelola wilayah (ubah Daerah, tambah/ubah/hapus Desa & Kelompok) di halaman Akun.
- Login Google butuh kredensial OAuth asli dari Google Cloud Console.
- Reset password mendukung SMTP. Isi SMTP_HOST, SMTP_USER, SMTP_PASS,
  SMTP_FROM dan APP_URL untuk email nyata; tanpa SMTP tautan hanya di log lokal.
- Ikon PWA tersedia; generator sederhana ada di `server/scripts/icons.js`.
- Upload foto memakai disk lokal: produksi memerlukan storage persisten.
  Jangan menganggap penyimpanan file lokal ini siap untuk Vercel serverless.
- Uji kamera dan sinkronisasi offline di HP nyata masih diperlukan sebelum penggunaan lapangan.

## Lisensi

Dibuat untuk dipakai pengurus generus. Silakan dipakai dan diubah untuk
kebutuhan internal.
