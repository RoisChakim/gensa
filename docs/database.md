# Database GENSA — PostgreSQL 16+

> BUKAN SQLite. Wajib PostgreSQL (diuji pada PostgreSQL 16 dan 18).

## Koneksi lokal (Windows / mesin pengembangan)

- Host: `127.0.0.1`, Port: `5432`
- Database: `gensa`
- Konfigurasi koneksi disimpan di `server/.env` pada variabel `DATABASE_URL` (diabaikan Git — JANGAN pernah commit `.env` atau menulis password di kode, dokumentasi, maupun chat).
- Untuk mesin baru yang belum punya PostgreSQL terkonfigurasi, jalankan `npm run setup:local` dari folder `server/` (membuat cluster terisolasi sementara di `server/.local/postgres` port `55432`).

## Migrasi & Seed

Jalankan dari folder `server/`:

```bash
npm run migrate
npm run seed
```

- Migrasi berada di `server/migrations/001_init.sql` s/d `014_rate_limits.sql` (menghasilkan 16 tabel, termasuk `rate_limits` untuk pembatasan percobaan persisten).
- Semua query aplikasi menggunakan parameterized query (`$1`, `$2`, ...) sesuai `docs/skills/web-security.md`.
- Backup berkala dapat memakai `docs/backup-db.sh` dengan `DATABASE_URL` atau kredensial PostgreSQL lokal/hosting Anda.
