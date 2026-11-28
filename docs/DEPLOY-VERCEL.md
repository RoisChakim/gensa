# Deploy GENSA ke Vercel (uji coba)

> Status: adapter API dan rate limit persisten di PostgreSQL tersedia, tetapi
> upload foto masih memakai disk lokal. Siapkan object storage persisten sebelum
> deployment produksi serverless. Akses database dan hosting perlu dikonfigurasi
> pemilik.
> Jangan pernah commit `.env` atau menaruh kredensial asli di repo.

## Yang sudah disiapkan di repo

- `server/api/index.js` — entri serverless Vercel, meneruskan `(req, res)`
  ke handler yang sama dengan server lokal.
- `server/vercel.json` — rewrite `/api/*` dan `/` ke `/api/index`.
  Halaman statis (`login.html`, `jadwal.html`, …) dilayani langsung dari
  `server/public/` oleh Vercel.
- `server/index.js` & `server/routes/index.js` — bootstrap server dan dispatcher
  rute (arsitektur MVC di `controllers/`, `models/`, `middleware/`):
  - `server.listen()` hanya jalan bila berkas `server/index.js` dijalankan
    langsung (`node index.js`); bila di-require, modul mengekspor handler.
  - `TRUST_PROXY=1` (`middleware/http.js`): protokol dibaca dari
    `x-forwarded-proto` untuk cek Origin dan flag `Secure` pada cookie. Tanpa
    ini, semua POST dari browser di Vercel ditolak 403 (TLS berakhir di edge Vercel).
  - `APP_URL` (`controllers/auth.js`): basis URL publik untuk tautan reset
    password. Bila kosong, tetap pakai alamat lokal seperti dulu.
  - Sesi tetap di database (bukan memori), jadi aman dipakai serverless.
  - Halaman memakai fetch relatif (`/api/...`), jadi jalan di domain apa
    pun.

## Email reset password (SMTP)

Isi variabel berikut di `.env` untuk server lokal atau di pengaturan
Environment Variables proyek Vercel untuk deploy:

- `SMTP_HOST`: alamat server SMTP penyedia email.
- `SMTP_PORT`: port SMTP, biasanya `587` atau `465`.
- `SMTP_SECURE`: isi `0` untuk port `587` dengan STARTTLS, atau `1`
  untuk TLS langsung pada port `465`.
- `SMTP_USER`: nama pengguna SMTP, biasanya alamat email pengirim.
- `SMTP_PASS`: password SMTP atau App Password dari penyedia email.
- `SMTP_FROM`: alamat pengirim. Boleh dikosongkan agar memakai `SMTP_USER`.

Untuk Gmail, gunakan `smtp.gmail.com`, port `587`, dan `SMTP_SECURE=0`.
Isi `SMTP_USER` dengan alamat Gmail pengirim. Aktifkan Verifikasi 2 Langkah
pada akun Google, lalu buat App Password melalui pengaturan keamanan akun.
Gunakan App Password tersebut untuk `SMTP_PASS`, bukan password akun Google.

Isi `APP_URL` dengan URL HTTPS publik aplikasi agar tautan reset mengarah
ke situs yang benar. Setelah mengubah konfigurasi, jalankan ulang server
atau lakukan deploy ulang.

SMTP dianggap terkonfigurasi bila `SMTP_HOST`, `SMTP_USER`, dan `SMTP_PASS`
terisi. Status ini menunjukkan kelengkapan konfigurasi, bukan hasil uji
pengiriman email.

Bila SMTP belum dikonfigurasi, permintaan reset tetap berjalan, tetapi
tautan hanya tampil di log server dan pengguna tidak menerima email.
Admin akan melihat peringatan di halaman Akun. Pengaturan ini tidak
disarankan untuk produksi karena tautan reset memberi akses untuk
mengganti password.

Bila SMTP sudah dikonfigurasi, tautan reset tidak ditulis ke log,
termasuk ketika pengiriman gagal. Jika email tidak diterima, periksa
konfigurasi SMTP lalu ajukan reset kembali.

Jangan menaruh kredensial asli di kode, dokumentasi, atau repository.

## Langkah 1 — Database Neon (gratis, tanpa kartu)

1. Buka https://neon.tech, daftar (gratis, tidak perlu kartu kredit).
2. Buat project baru, region **Singapore (ap-southeast-1)** — paling dekat.
3. Di dashboard Neon, salin **connection string (pooled)** — yang ada
   tulisan `-pooler` di host-nya. Bentuknya:
   `postgres://<user>:<password>@<host>-pooler.../<db>?sslmode=require`
   (pakai yang pooled, bukan yang direct — serverless butuh pooler).
4. Simpan connection string itu — nanti dimasukkan ke Vercel sebagai
   `DATABASE_URL`. Jangan ditempel di chat atau di repo.

Batas paket gratis Neon (per Nov 2026): 1 GB storage, 100 CU-hours/bulan,
compute tidur setelah 5 menit tidak dipakai (query pertama membangunkan,
butuh beberapa detik), 5 GB egress/bulan. Cukup untuk uji coba.

## Langkah 2 — Project Vercel

Pilih salah satu:

**A. Lewat konektor Vercel di Muse** (kalau sudah terhubung): buat project
baru dari repo `RoisChakim/gensa`.

**B. Lewat dashboard Vercel** (seperti deploy portfolio dulu):
1. Buka https://vercel.com/dashboard, Add New → Project.
2. Import repo `RoisChakim/gensa`, branch `main`.
3. **Root Directory: `server`** (penting — kode ada di folder `server/`).
4. Framework Preset: **Other** (bukan Next.js).
5. Tambah Environment Variables (Production):
   - `DATABASE_URL` = connection string Neon (pooled, dari Langkah 1)
   - `SESSION_SECRET` = string acak baru minimal 32 karakter (buat baru,
     JANGAN pakai yang di `.env` lokal)
   - `TRUST_PROXY` = `1`
   - `APP_URL` = `https://<nama-project>.vercel.app` (isi setelah tahu
     domainnya; boleh ditambah setelah deploy pertama, lalu redeploy)
   - Login Google **jangan diisi dulu** untuk uji coba (butuh setting
     redirect URI di Google Cloud Console — menyusul).
6. Deploy.

## Langkah 3 — Migrasi + seed ke database Neon

Dari VM (atau laptop), dengan `DATABASE_URL` Neon:

```bash
cd ~/workspace/gensa-repo
DATABASE_URL='<neon-pooled-url>' node server/migrate.js
DATABASE_URL='<neon-pooled-url>' ADMIN_EMAIL=admin@gensa.local \
  ADMIN_PASSWORD='<password-admin-baru>' node server/seed.js
```

`ADMIN_PASSWORD` diisi password baru (acak, min. 8 karakter) khusus uji
coba — jangan pakai password `.env` lokal. Catat password ini dan berikan
ke pengguna lewat jalur aman (bukan di repo).

Seed membuat: Daerah Contoh, 3 desa + 3 kelompok contoh, akun admin, dan
2 akun tes `@tes.gensa.local`.

## Langkah 4 — Verifikasi

1. Buka `https://<nama-project>.vercel.app` → harus redirect ke
   `/login.html`.
2. Login sebagai `admin@gensa.local` dengan password dari Langkah 3.
   Saat login pertama, ganti password (flag `must_change_password`).
3. Coba dari HP: buka jadwal, scan QR (butuh HTTPS — Vercel sudah HTTPS,
   jadi kamera bisa dipakai).

## Batasan uji coba ini

- **Login Google tidak aktif** (butuh kredensial OAuth + redirect URI
  `https://<domain>/api/auth/google/callback` di Google Cloud Console).
- **Reset password mendukung SMTP:** isi konfigurasi pada bagian SMTP dan
  uji pengiriman nyata sebelum digunakan. Jangan memakai fallback log di produksi.
- **Hapus generus ber-riwayat sudah diperbaiki:** baris anak dihapus dalam transaksi.
- **Rate limit persisten di database:** perlindungan brute-force login, izin
  publik, dan reset password kini disimpan di tabel PostgreSQL `rate_limits`
  (migrasi `014_rate_limits.sql`), sehingga tetap terjaga antar restart dan
  multi-instans serverless.
- **Ikon PWA** tersedia di `server/public/`, ikutkan kedua PNG saat deploy.
- **Foto:** upload lokal belum cocok untuk filesystem serverless; perlu
  integrasi object storage atau hosting dengan disk persisten.
- **Cold start Neon:** setelah 5 menit tidak dipakai, query pertama
  butuh beberapa detik untuk membangunkan database.
- **Biaya:** $0 — Vercel Hobby + Neon Free. Tidak ada kartu yang
  didaftarkan di mana pun.
