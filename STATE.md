# STATE.md — GENSA (progres terakhir)

> File ini DIBACA Codex di awal setiap sesi dan DITULIS ULANG di akhir
> sesi. Tujuannya: lanjut kerja tanpa baca ulang semua file (hemat token)
> dan progres tidak hilang walau kena limit.

## Pembaruan 2026-11-30: tampilan link izin publik

- `server/public/izin.html`: header identitas, judul/petunjuk singkat, kartu kegiatan, formulir dengan penanda dua langkah, tombol utama coklat dan pindai QR sekunder, serta catatan persetujuan. Desktop memakai dua kolom seperti referensi SIM Generus; HP satu kolom dengan palet krem/coklat/sage.
- Verifikasi kode sebelum nama ditampilkan, validasi alasan, API, rate limit, dan query tetap memakai alur yang ada. Pesan kegiatan gagal dimuat kini memberi petunjuk memeriksa tautan.
- Validasi: npm test 9/9 lulus; git diff --check lulus. Browser lokal dengan respons API contoh: perpindahan verifikasi ke rincian dan alasan izin wajib bekerja. Emulasi 390px tidak overflow, tombol 48px; screenshot mobile diperiksa.
- Belum: pengiriman izin nyata, kamera HP nyata, dan deploy. Langkah berikut: tinjau tampilan dengan tautan kegiatan asli sebelum publikasi. File pengguna `server/x kendel.jpg` tidak diubah.

## Status terbaru (2026-11-28 — pembaruan pasca-Sesi 14)

Ringkasan hal baru yang **belum tercatat** di riwayat Sesi 1–14 di bawah, serta pemetaan singkat **mana yang sudah** dan **mana yang belum**:

### Selesai 2026-11-28 (Sesi 15): CRUD Wilayah penuh, Rate Limit PostgreSQL, & Fix SW Redirect
- **Fix browser ERR_FAILED / halaman gagal terbuka (server/public/sw.js):** '/' dihapus dari CORE (CACHE_NAME = 'gensa-v9'), handler fetch tidak meng-intercept '/' maupun /api/, navigasi HTML memakai network-first dengan fallback cache, dan respons redirected tidak pernah disimpan/dikembalikan dari cache. server/index.js dikembalikan ke binding lokal aman 127.0.0.1:3101.
- **CRUD Wilayah lengkap oleh Admin (controllers/wilayah.js, routes/index.js, public/akun.html):**
  - GET /api/wilayah kini mengembalikan daerah, desa, dan kelompok sesuai lingkup peran.
  - Endpoint Admin-only: PATCH /api/daerah/:id, POST/PATCH/DELETE /api/desa, POST/PATCH/DELETE /api/kelompok (non-admin 403, duplikat 409, hapus wilayah terpakai 409 dalam transaksi DB).
  - Halaman akun.html kini memiliki form lengkap Kelola Wilayah (Ubah Nama Daerah, Tambah/Ubah/Hapus Desa, Tambah/Ubah/Hapus Kelompok dengan konfirmasi, sinkronisasi otomatis dropdown + daftar akun).
- **Rate limit persisten di PostgreSQL (migrations/014_rate_limits.sql, middleware/auth.js):** Pembatasan login (5/15m per email), izin publik (10/m per IP), dan reset password (5/jam per email, 10/jam per IP) dipindah dari Map memori ke tabel PostgreSQL rate_limits dengan UPSERT atomik agar persisten antar restart dan siap multi-instans/serverless.
- **Penyempurnaan UI:** generus.html modal Riwayat Kehadiran menambah label Sakit + ringkasan Hadir/Izin/Sakit/Alfa/%; jadwal.html menghapus teks rusak (suai wilayah Anda.</p>) dan menambah info pengingat + tombol Salin pesan; laporan.html menambah tombol Salin pesan di samping Bagikan ke WhatsApp.
- **Tes & dokumentasi:** Ditambahkan server/testing/smoke-test-s15.js + tes unit sw.js di runtime.test.js; smoke-test-s14a.js diperbarui (Daerah 403 pada POST /api/kelompok & POST /api/desa); docs/database.md, README.md, dan docs/DEPLOY-VERCEL.md disinkronkan.

### Satu perubahan selesai (2026-11-28): Admin tambah kelompok
- Halaman Akun memiliki form Tambah Kelompok: pilih desa yang tersedia dan isi nama (maksimal 100 karakter). Setelah berhasil, kelompok langsung tersedia di pilihan form buat akun. Memakai komponen dan palet yang ada, label form, pesan status, dan textContent untuk nama wilayah.
- POST /api/kelompok hanya untuk Admin, di belakang autentikasi/ganti password dan pemeriksaan Origin yang sudah ada. Validasi nama, ID desa, dan field asing; query berparameter; duplikat nama persis dalam desa yang sama 409, desa tidak ditemukan 400. Batas unik database juga melindungi permintaan bersamaan. Cache PWA menjadi gensa-v7.
- Validasi: npm.cmd test 7/7 dan smoke-test-s13a.js 11/11 lulus di database sementara; mencakup akses tanpa login/non-Admin, input tidak valid, duplikat, hasil di daftar wilayah, dan isolasi kelompok. git diff --check lulus. Belum diuji visual langsung di browser/HP.
- Sisa CRUD wilayah: ubah/hapus kelompok serta tambah/ubah/hapus desa/daerah. Pilihan langkah kecil berikut: Admin ubah nama kelompok. Pekerjaan lain belum dilanjutkan.

### Satu perubahan selesai (2026-11-28): riwayat kehadiran per generus
- Daftar Generus: tombol Riwayat kehadiran pada generus approved, memakai modal riwayat yang ada. Menampilkan tanggal, tingkat pertemuan, dan status absensi tersimpan, terbaru lebih dulu; ada pesan kosong/error. Belum tercatat tidak otomatis dianggap alfa.
- API GET /api/generus/:id/riwayat-kehadiran: autentikasi, validasi ID, pembatasan peran/wilayah melalui generusScopeWhere, query berparameter, respons no-store; generus di luar lingkup mengembalikan 404.
- Modal mendukung fokus tombol Tutup, Tab/Escape, pemulihan fokus, dan mengabaikan respons lama setelah modal ditutup/dibuka ulang. Cache PWA menjadi gensa-v6.
- Validasi: npm.cmd test 7/7 lulus; smoke-test-s13a.js 10/10 lulus menggunakan database sementara, termasuk data kosong, catatan hadir, Admin/pemilik kelompok, penolakan kelompok lain/tanpa login/ID terlalu besar, dan regresi riwayat kelas. git diff --check lulus. Belum diuji visual di HP/browser.
- Langkah berikut yang bisa dipilih: CRUD wilayah (mulai satu bagian kecil). Otomatisasi WA/pengingat dan kebutuhan produksi masih belum selesai; tunggu instruksi berikut.

### Satu perubahan selesai (2026-11-28): bagikan laporan ke WhatsApp
- Halaman laporan: tombol Bagikan ke WhatsApp sesudah laporan berhasil tampil, berisi periode, wilayah, dan rekap kelompok (generus, pertemuan, rata-rata hadir). Rincian nama generus tidak ikut dibagikan. Pengguna memilih penerima dan mengirim sendiri.
- Elemen pesan status yang hilang dipulihkan agar pemuatan laporan berjalan. Hasil lama disembunyikan saat filter diubah. URL di-encode dan memakai noopener noreferrer; cache PWA menjadi gensa-v5.
- Validasi: npm.cmd test 7/7 lulus (termasuk pesan laporan, karakter khusus, data kosong, dan tidak menyertakan nama generus); git diff --check lulus. Belum diuji visual di HP/browser atau pengiriman WhatsApp nyata.
- Langkah berikut yang bisa dipilih: riwayat kehadiran per generus. CRUD wilayah, otomatisasi WA/pengingat, dan kebutuhan produksi masih belum dikerjakan; tunggu instruksi berikut.

### Satu perubahan selesai (2026-11-28): bagikan jadwal ke WhatsApp
- Halaman jadwal: tombol Bagikan ke WhatsApp untuk jadwal hari ini/masa depan yang belum selesai. Pesan berisi tanggal, tingkat, dan jenjang. Pengguna memilih penerima dan mengirim sendiri di WhatsApp.
- Memakai data dari API dengan lingkup akses yang sudah ada, tanpa data generus/token izin; URL di-encode dan tab baru memakai noopener noreferrer. Cache PWA dinaikkan ke gensa-v4.
- Validasi: npm.cmd test 6/6 lulus, termasuk render tautan, karakter khusus, dan pengecualian jadwal lampau/selesai. git diff --check lulus. Belum diuji visual di browser/HP atau pengiriman di WhatsApp.
- Pekerjaan lain belum dikerjakan. Langkah kecil berikut yang bisa dipilih: tombol WhatsApp laporan; menunggu instruksi sesi berikut.

### Penambahan baru (2026-11-25 s/d 2026-11-28)
- **Database lokal Windows (PostgreSQL 18.6):** `server/.env` diarahkan ke PostgreSQL lokal (`127.0.0.1:5432`, database `gensa`), seluruh 13 migrasi (`001`–`013`, 15 tabel) dan `seed.js` sudah dijalankan. `server/db.js` menambahkan parser SQL `DATE` (`OID 1082`) agar tetap `YYYY-MM-DD` tanpa pergeseran zona waktu. Helper `server/scripts/setup-local.js` tersedia bagi lingkungan baru tanpa PostgreSQL (di mesin ini `.local/` sudah dihentikan & dihapus karena memakai service PostgreSQL utama port `5432`). Kredensial tidak dicatat di sini.
- **Ikon PWA & manifest:** `server/public/icon-192.png` dan `icon-512.png` sudah dibuat (generator di `server/scripts/icons.js`), masuk `CORE` di `server/public/sw.js` (`CACHE_NAME = 'gensa-v3'`), dan `server/public/arsip.html` dilengkapi tag `<link rel="manifest">`, `<link rel="icon">`, serta `<meta name="theme-color">`.
- **Konsolidasi tes (`server/testing/`) & script resmi:** Seluruh 23 file tes (2 unit/runtime test `runtime.test.js` & `date.test.js` + 21 `smoke-test*.js`) digabung ke satu folder `server/testing/`. `package.json` kini memiliki `npm test` (`node --test testing/*.test.js` — 5/5 lulus) dan `npm run test:smoke` (`server/scripts/smoke-runner.js`, memakai DB sementara acak di port `3102` agar data utama aman). Path `UPLOADS_DIR` di `testing/smoke-test-s14e.js` sudah disesuaikan ke `../uploads`.
- **Audit dependensi (0 vulnerabilities):** Dependensi `server/package.json` diperbarui (`nodemailer ^10.6.1`, `pg ^8.23.1`, `docx ^9.16.0`, `bcryptjs ^3.0.3`, override `exceljs -> uuid ^11.1.1`, `devDependencies: pngjs ^5.0.0`). `npm audit` bersih (`0 vulnerabilities`).
- **Sinkronisasi dokumentasi:** `README.md`, `docs/DEPLOY-VERCEL.md`, `.env.example`, dan `.gitignore` diperbarui agar mencerminkan arsitektur MVC, ekspor Excel `.xlsx`, folder `server/testing/`, ikon PWA, SMTP, dan catatan batasan produksi.

### Ringkasan: Sudah Selesai vs Belum Ada / Menunggu

**Yang sudah selesai & sesuai `.md` (termasuk Sesi 1–14 di bawah):**
- Arsitektur backend MVC (`server/index.js`, `config.js`, `routes/`, `controllers/`, `models/`, `middleware/`) + 13 migrasi PostgreSQL (15 tabel) + 14 halaman UI statis dengan 1 stylesheet bersama (`app.css`, palet krem/coklat/sage) + PWA (`manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`).
- 4 peran & lingkup server-side (Admin, Daerah terkunci baca + pertemuan daerah, Desa, Kelompok), akun & login email/password + alur Google OAuth + reset password HMAC/SMTP, pengajuan/persetujuan/hapus transaksional generus, jenis kelamin, kelas & riwayat pindah kelas, notifikasi, upload foto (JPEG/PNG ≤ 2 MB), kartu QR + kode manual, jadwal + setting pengingat `H-X jam`, scan kamera/manual + offline sync + koreksi 1x/24 jam, link izin publik per pertemuan & per kelompok (verifikasi kode dulu + rate limit), materi/penilaian + tombol kirim WA hasil materi (`wa.me`), laporan pratinjau + `.docx` + `.xlsx`, ekspor nilai `.xlsx`, dan Arsip bulanan (> 1 bulan, tanpa hapus otomatis).
- Keamanan inti (query berparameter, bcrypt 12, session DB `HttpOnly` + `SameSite`, cek `Origin`/CSRF, rate limit login/izin/reset, `npm audit` 0 vulnerabilities) dan tes otomatis (`npm test` & `npm run test:smoke`).

**Yang belum ada di kode (fitur & kesiapan produksi):**
1. **WhatsApp otomatis & pengingat otomatis:** pengiriman otomatis ke grup WA (butuh WhatsApp Business API resmi Meta) dan scheduler pengirim pengingat `pengingat_jam` belum ada. Tombol `wa.me` tersedia di `materi.html`, `jadwal.html`, dan `laporan.html` (pengiriman manual oleh pengguna).
2. **CRUD Wilayah (Daerah / Desa / Kelompok) — selesai 2026-11-28 (Sesi 15):** GET /api/wilayah + Admin CRUD penuh untuk Daerah (ubah), Desa (tambah/ubah/hapus), dan Kelompok (tambah/ubah/hapus) tersedia di halaman Akun.
3. **Riwayat kehadiran per generus — selesai 2026-11-28:** tersedia dari tombol per baris di Daftar Generus lengkap dengan ringkasan Hadir/Izin/Sakit/Alfa/%.
4. **Rate limit persisten (selesai) & storage foto serverless (menunggu):** rate limit kini persisten di tabel PostgreSQL rate_limits (migrasi 014); upload foto lokal (server/uploads/) masih memerlukan object storage (S3/R2/Vercel Blob) jika dideploy ke Vercel serverless.

**Yang masih menunggu konfigurasi / aksi pemilik:**
1. **SMTP email nyata:** isi `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, dan `APP_URL` di `server/.env` (tanpa ini reset password tetap fallback ke log server).
2. **Google OAuth:** isi `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` di `server/.env` jika login Google ingin diaktifkan.
3. **Deploy produksi:** buat akun database Neon + project Vercel dan set environment variables produksi.
4. **Data asli, uji lapangan, & Git:** ganti data wilayah/kelas contoh dengan data asli, uji kamera scan QR + sync offline di HP nyata (HTTPS), lalu commit & push perubahan lokal ke GitHub.

**Dokumen `.md` lama yang bersifat arsip (tertinggal dari kode saat ini):**
- `docs/SPESIFIKASI.md`, `docs/DESAIN.md` (palet gelap referensi SIM Generus), dan `docs/CATATAN-BUILD.md` adalah catatan awal era demo v1 (`localStorage` / rencana `PHP+MariaDB`).

---

## Status sekarang (2026-11-21 ~20:10 WIB)

- **13H (MVC) — SELESAI 2026-11-21 ~20:10 WIB.** `server/index.js`
  5.528 → **23 baris** (bootstrap saja). Struktur akhir:
  `server/config.js` (91); `server/middleware/` errors (38),
  validate (154), http (187), auth (143); `server/models/` scope
  (130), notifikasi (19), izin (60), laporan (483), penilaian
  (161); `server/controllers/` auth (620), generus (792), wilayah
  (321), notifikasi (98), pertemuan (1.167), tugas (302), laporan
  (213), izinPublik (282), statis (75); `server/routes/index.js`
  (473, dispatcher `handle()`). `server/public/` TIDAK disentuh.
  Perilaku API TIDAK berubah; semua smoke test lolos TANPA diubah.
  Regresi penuh akhir: S13D, S7, S13, S8, S3, S4, S5, S6, S9, S13A,
  S13B, S13E, S14C, S14D, S14E, S10, S13C, S14A, S12 SEMUA LULUS;
  S2 12/15 = caveat lama (3 FAIL akumulasi data tes Kelompok
  Contoh B), BUKAN regresi. Langkah L1–L10 oleh Codex
  (`gpt-6-astra`, `xhigh`, sesi BARU tiap langkah, prompt via stdin
  + lampiran verbatim, apply SEKALI via `apply14.py`); **L11
  dikerjakan MANUAL oleh Muse** — Codex kena limit pemakaian
  ("try again at 3:10 PM", 2026-11-21 20:00 WIB), jadi
  `server/routes/index.js` + bootstrap dibangun skrip
  `.codex-out/build-l11-manual.py` dari `server/index.js` saat itu,
  lalu diverifikasi: `handle()` baru == backup kecuali 2 blok
  inline yang diganti pemanggilan `unduhLaporan`/`unduhNilai`;
  blok require == backup dgn `./` → `../`; bootstrap == backup
  verbatim; `node --check` semua file OK; server hidup
  (GET / → 302, /api/me → 401, /login.html → 200). **Yang
  TERSISA: push ke GitHub (tugas Muse utama, BUKAN subagent 13H)**
  — Sesi 13+14+UI login+13H, tanpa PROMPT_*.md/rahasia; deploy
  Vercel tetap DITUNDA perintah pemilik ("nanti / ngga besok").
  Perhatian: 2 komentar yatim (`// getMateriTugas — diubah...`,
  `// createTugas — diubah...`) kini ada di `server/index.js`
  DAN ikut tersalin ke `server/controllers/laporan.js` (lampiran
  L10 memuatnya) — kosmetik saja, bukan bug.
  Gotcha baru 13H (catat untuk sesi berikut): (a) `pkill -f
  "node [i]ndex.js"` TIDAK membunuh `node ./server/index.js` —
  matikan server via PID file (`.codex-out/srv.sh`); (b) defect
  CARI Codex: baris kosong sebelum `function` kadang ditambah/
  dikurangi Codex → apply skip blok itu, hapus manual dgn teks
  persis setelah cek hitungan 1× (terjadi L1 blok27, L2 blok06–08,
  L9 blok04); (c) generator `mvc-prompt.py` sempat 2× cacat —
  string mentah `unduhLaporan` L10 kehilangan `if (` + satu `}`
  (diperbaiki, lalu prompt divalidasi `node --check` SEBELUM
  Codex jalan), dan `func_span('handle')` L11 terpotong di baris
  `const deleteTugasMatch` kolom 0 di dalam `handle()` (diperbaiki
  dgn span eksplisit sampai `const server =`); (d) `.env` TIDAK
  punya `GOOGLE_CLIENT_ID` — S8 butuh dummy env di proses tes
  (`run-tests.sh` sudah diperbaiki); (e) S14A meninggalkan
  pertemuan daerah selesai (id 353 + 462 absensi) — SUDAH
  dibersihkan setelah regresi penuh; jalankan S4/S14C SEBELUM S14A
  atau bersihkan setelahnya.
- **SESI 13 BERJALAN (2026-11-21, atas perintah pemilik "Lengkapi semua
  pakai astra 6.2 high performance").** Tidak ada model "6.2" di Codex —
  dipakai `gpt-6-astra` reasoning `xhigh` (satu tingkat di atas `high`
  Sesi 12). Sesi BARU per perbaikan, prompt lengkap dgn konteks inline
  (Codex TIDAK BISA baca/tulis file langsung — output ditangkap `-o`
  ke `.codex-out/`, Muse yang menulis file + migrasi + tes).
  Urutan: fitur sisa dulu (13A–13G), perbaikan tampilan (13F)
  SELESAI 2026-11-21 ~13:33 WIB, lalu refactor MVC (13H) PALING
  AKHIR. Bila token menipis, fitur didahulukan, MVC dicatat sebagai
  tugas berikut.
  - **13A SELESAI — Struktur kelas + riwayat kelas + tugas per
    kelas/tahun (M7, M8, M9).** Codex `gpt-6-astra` + `xhigh`,
    1 panggilan (~11,5 menit), prompt `PROMPT_S13A_KELAS.md`,
    output `.codex-out/s13a.txt` (16 blok). Diterapkan + diperbaiki
    Muse (lihat catatan di bawah):
    - Migrasi `server/migrations/008_kelas.sql`: tabel `kelas`
      (id, jenjang, nama, urutan, aktif, UNIQUE jenjang+nama) +
      seed 15 kelas (caberawit AUD/A–F, pra remaja A–C, remaja A–C,
      usia nikah A–B); tabel `riwayat_kelas` (generus_id ON DELETE
      CASCADE, kelas_lama, kelas_baru, diubah_oleh); kolom
      `generus.kelas_id`, `tugas.kelas_id`, `tugas.tahun_ajaran`
      (2000–2100).
    - Endpoint baru: GET/POST /api/kelas, PATCH/DELETE
      /api/kelas/:id (Admin saja; duplikat 409; hapus kelas terpakai
      409), PATCH /api/generus/:id (kelompok saja, generus approved
      saja — ubah kelas + data ortu, catat riwayat bila kelas
      berubah), GET /api/generus/:id/riwayat-kelas (lingkup peran).
    - createGenerus + ajukanUlangGenerus terima `kelas_id`
      (validasi: kelas ada + aktif + jenjang cocok; kelas_sekolah
      diisi dari nama kelas). Teks bebas `kelas_sekolah` tetap
      diterima bila `kelas_id` tidak dikirim (klien lama).
      Ajukan ulang mencatat riwayat bila kelas berubah.
    - createTugas terima `kelas_id` + `tahun_ajaran`; listTugas +
      listPenilaian terima filter `?kelas_id=&tahun_ajaran=&kategori=`
      (helper baru `parseTugasFilters(req)`); listGenerus kembalikan
      `kelas_id` + `kelas_nama`.
    - Halaman baru `server/public/kelas.html` (Admin saja; CRUD
      kelas per jenjang + filter; shell v1; menu "Kelas" di sidebar
      SETELAH "Daftar Generus" di SEMUA halaman, hanya tampil bila
      Admin). `generus.html`: input kelas jadi dropdown per tingkat
      (muat dari /api/kelas), tombol "Riwayat kelas" di baris
      generus approved (modal). `materi.html`: field kelas + tahun
      di form tugas, filter kelas/tahun di atas daftar, keterangan
      kelas/tahun di tiap baris tugas. `sw.js` CORE tambah
      `/kelas.html`.
    - **Perbaikan Muse atas output Codex (penting — Codex tidak
      punya konteks repo):** (a) body JSON dibaca pakai helper
      `readJson`/`readMateriBody` yang sudah ada (bukan parser
      inline); (b) batas panjang nama/ortu disamakan dgn fungsi
      asli (200/200/100 — Codex memakai 150/150/50, lebih ketat);
      (c) tanggal lahir pakai `validDate()`; (d) ajukan-ulang
      gagal tetap 409 (bukan 404) seperti aslinya; (e) listGenerus
      pertahankan tanda tangan `(res, auth, url)` + STATUSES +
      ORDER BY id; (f) rute kelas dipindah ke SETELAH gerbang
      `must_change_password` (awalnya sebelum gerbang — pengguna
      yang belum ganti password bisa menulis kelas); (g) rute
      GET /api/tugas ganda TIDAK ditambah (rute lama sudah
      memanggil listTugas); (h) createGenerus/ajukanUlangGenerus
      RETURNING dikembalikan ke daftar kolom eksplisit + kelas_id
      (Codex pakai RETURNING * → qr_token tampil `null`, tes S1
      mengharapkan `undefined` — 3 pemeriksaan S1 sempat gagal
      karena ini, sudah diperbaiki); (i) tes S13 diperbarui:
      daftar MENU + SEMUA_HALAMAN tambah `/kelas.html`.
    - Smoke test baru `server/smoke-test-s13a.js` (9 pemeriksaan)
      LULUS 9/9. Regresi penuh 2026-11-21 ~12:30 WIB: S1 11/11,
      S3 11/11, S4 8/8, S5 7/7, S6 7/7, S7 6/6, S9 10/10, S10 16/16,
      S12 8/8, S13 8/8, S13A 9/9 LULUS. S2 12/15 (3 gagal = caveat
      lama data tes menumpuk, bukan regresi). S8 7/8 (1 gagal =
      server .env tanpa GOOGLE_CLIENT_ID → /api/auth/google 503,
      butuh kredensial asli dari pemilik — bukan regresi).
      Urutan jalankan tes: S12 PALING AKHIR sebelum S10 (R2), atau
      tunggu 60 detik; S1 butuh flag `must_change_password` admin
      = true sebelum jalan (tes S1 sendiri yang menurunkannya —
      kalau lupa, login lulus tapi assert flag gagal).
    - **Insiden VM diganti di tengah Sesi 13A (~12:10 WIB):**
      Docker + psql hilang (apt terhapus). Dipulihkan: Docker
      restart #9 (`start-docker.sh`, 6 container Up, postgres
      ready), server GENSA dinyalakan ulang. `psql` BELUM
      terinstal ulang — apt masih dikunci proses replay OS-intent
      boot (pid 807, `apt-get update`); instal ulang
      `postgresql-client-16` setelah lock bebas (atau biarkan
      replay yang memulihkannya). Backup cron 03:00 mungkin
      gagal sampai psql ada lagi.
  - **13B SELESAI 2026-11-21 ~13:20 WIB — Notifikasi hasil pengajuan
    (M5) + catatan tolak hapus terpisah (D9).** Codex `gpt-6-astra` +
    `xhigh`, 1 panggilan (~5,5 menit) setelah 1 penolakan awal —
    Codex MENOLAK dulu karena prompt hanya berisi ringkasan fungsi;
    diperbaiki dengan lampiran verbatim (fungsi ringkasan, 4 fungsi
    keputusan, potongan dashboard/generus) lalu jalan. Pelajaran:
    prompt yang menulis ulang fungsi WAJIB melampirkan kode asli
    verbatim (13C/13D sudah dilengkapi lampiran yang sama).
    Migrasi `009_notifikasi.sql`: tabel `notifikasi` (user_id,
    jenis 4 nilai, generus_id TANPA FK, generus_nama snapshot,
    judul, pesan, dibaca, created_at; index user/dibaca/tanggal) +
    `generus.catatan_tolak_hapus`. Helper `buatNotifikasi(client,
    ...)`; 4 fungsi keputusan kini membuat notifikasi ke
    `requested_by`; endpoint baru GET /api/notifikasi
    (?belum_dibaca=1, ?batas= maks 50), GET
    /api/notifikasi/belum-dibaca, POST /api/notifikasi/:id/baca,
    POST /api/notifikasi/baca-semua; `ringkasan` tambah
    `notifikasi_belum_dibaca`. Dashboard: tombol lonceng + kartu
    Pemberitahuan (maks 5, "Lihat semua" → 20, tandai dibaca per
    item/semua). Halaman generus: banner notifikasi (hanya jenis
    generus_* yang belum dibaca). D9: rejectDelete kini menulis ke
    `catatan_tolak_hapus`, alasan_penolakan tidak lagi ditimpa
    (ajukan-ulang tetap membersihkan alasan_penolakan lama — benar).
    Smoke test `server/smoke-test-s13b.js` **9/9 LULUS** (M5 setuju/
    tolak, D9 dua varian, hapus ber-riwayat + notifikasi, baca,
    isolasi antar pengguna, validasi, halaman). Regresi penuh
    2026-11-21 ~13:15 WIB: S1 11/11, S3 11/11, S4 8/8, S5 7/7,
    S6 7/7, S7 6/6, S8 8/8 (server dijalankan dgn dummy
    GOOGLE_CLIENT_ID/SECRET), S9 10/10, S10 16/16, S12 8/8,
    S13 8/8, S13A 9/9, S13B 9/9 — semua LULUS. S2 12/15 (3 gagal =
    caveat data tes lama, bukan regresi). Catatan tes: S13B
    mengembalikan password admin ke ADMIN_PASSWORD (seperti S1)
    supaya bisa diulang; S12/S13/S13A masih memakai password acak
    (run ulang butuh reset password admin di DB dulu). Server
    dimatikan setelah tes (port 3101 bebas).
  - **13C SELESAI 2026-11-21 ~13:45 WIB — Link izin per kelompok
    (D3) + tanpa nama sebelum verifikasi kode (R3).** Codex
    `gpt-6-astra` + `xhigh`, 1 panggilan (~5 menit; lampiran
    verbatim mencegah penolakan seperti 13B). Migrasi
    `010_izin_kelompok.sql`: `kelompok.izin_token TEXT UNIQUE`.
    Helper `pertemuanDariToken(token)` (token pertemuan dulu,
    lalu token kelompok -> kegiatan terdekat tanggal >= hari ini,
    belum selesai, dalam lingkup kelompok/desa/daerah; bila tidak
    ada -> 404 'Belum ada kegiatan yang akan datang.'); endpoint
    baru GET /api/kelompok/:id/link-izin (lingkup: admin/daerah
    semua, desa desanya, kelompok miliknya; token dibuat malas
    10x percobaaan) + POST /api/izin/verifikasi (rate limit R2
    yang sama, kode dulu -> satu generus {id, nama,
    kelas_sekolah}); `muatIzinPublik` kini TIDAK mengirim daftar
    nama (R3); `kirimIzin` ditulis ulang via pertemuanDariToken
    dgn validasi + pesan yang sama; token pertemuan LAMA tetap
    jalan. `izin.html` ditulis ulang (alur verifikasi dulu, scan
    jsQR dipertahankan, manifest + SW tetap); `izin-kelola.html`
    tambah kartu link per kelompok (pilih kelompok -> salin).
    Koreksi Muse saat menerapkan: jangkar block09 salah (file
    asli memakai `<section id="bagian-daftar" hidden>`) +
    tambah CSS select/.bidang/.bantuan yang dipakai kartu baru.
    Smoke test `server/smoke-test-s13c.js` **8/8 LULUS**. Catatan
    tes: kelompok tes ditaruh di Desa Contoh 2 (Desa 3 punya
    pertemuan desa hari ini yang akan merusak asumsi 'terdekat');
    tes memakai 8 dari 10 jatah POST /api/izin per menit — jangan
    jalankan berurutan dgn S10/S12 tanpa jeda 60 dtk.
  - **13D SELESAI 2026-11-21 ~14:15 WIB — Email reset via SMTP
    (M4) + tanpa tautan reset di console bila SMTP diatur (R4) +
    Admin ubah nilai tanpa reset count (D2).** Codex
    `gpt-6-astra` + `xhigh`, 2 panggilan: pertama DITOLAK
    (471 byte — minta 6 potongan: requireRole, router ringkasan,
    SELECT listPenilaian, package.json, init akun.html,
    renderScores materi.html); setelah lampiran dilengkapi,
    panggilan ke-2 jalan (~2,5 menit). Migrasi
    `011_penilaian_admin.sql`: `penilaian.diubah_oleh_admin
    BOOLEAN DEFAULT false`. Konstanta SMTP + peringatan startup
    bila belum dikonfigurasi; helper `kirimEmailReset(email,
    link)` (tidak pernah throw; error SMTP hanya dicatat generik
    — tanpa bocor tautan); requestReset memanggilnya dan HANYA
    menulis tautan ke log bila SMTP BELUM dikonfigurasi
    (catatan: bila SMTP sudah diatur tapi kirim gagal, tautan
    TIDAK ditulis ke log — lebih ketat dari prompt, demi R4);
    savePenilaian: Admin tidak lagi me-reset diubah_count
    (tetap), set diubah_oleh_admin=true; listPenilaian SELECT
    tambah diubah_oleh_admin; endpoint baru GET /api/sistem
    (admin; {smtp_terkonfigurasi, google_terkonfigurasi});
    package.json + nodemailer ^7.0.0 (`npm install` OK, v7.0.13);
    .env.example + DEPLOY-VERCEL.md (bagian SMTP); akun.html
    peringatan SMTP (fetch /api/sistem); materi.html penanda
    '(diubah Admin)' di samping nilai. Smoke test
    `server/smoke-test-s13d.js` **5/5 LULUS**; S6 diperbarui
    ke perilaku D2 baru dan **lulus**; S7 (alur reset penuh via
    log) **lulus**; log server memuat 2 tautan reset (fallback
    jalan). Pengiriman email ASLI belum diuji — butuh kredensial
    SMTP pemilik (Gmail App Password). Peringatan startup SMTP
    terverifikasi di log server.
  - **13E SELESAI 2026-11-21 ~14:40 WIB — Arsip/retensi 1 bulan
    (M10).** Codex `gpt-6-astra` + `xhigh`, 2 panggilan: pertama
    DITOLAK (753 byte — minta definisi tabel pertemuan/absensi/
    penilaian/izin, pertemuanScopeWhere, blok router laporan,
    contoh hitungLaporan, JS dashboard); setelah lampiran 39 KB
    ditambahkan, panggilan ke-2 jalan (~5,5 menit). TIDAK ada
    migrasi baru. Endpoint baru GET /api/arsip (daftar bulan
    utuh >1 bulan dgn hitungan pertemuan/absensi/penilaian/izin,
    lingkup peran) + GET /api/arsip/bulan?bulan=YYYY-MM (rincian
    via hitungLaporan, 404 bila belum terarsip). Aturan bulan:
    tanggal < awal bulan lalu (mis. 21 Nov 2026 -> arsip sampai
    Sep 2026; Oktober belum). Halaman baru `server/public/
    arsip.html` (keluarga CSS v1, menu Arsip setelah Laporan
    WhatsApp). Koreksi Muse: tambah menu Kelas di arsip.html +
    menu Arsip di 10 halaman lain + /arsip.html ke sw.js.
    Smoke test `server/smoke-test-s13e.js` **6/6 LULUS**.
    Keputusan retensi didokumentasikan: TIDAK ada hapus otomatis.
  - **13G SELESAI 2026-11-21 ~14:50 WIB — perbaikan rate limit
    requestReset (temuan audit).** Edit langsung Muse (bukan
    Codex): Map `resetAttempts` + `checkResetRateLimit(req,
    email)` — maks 5/jam per email, 10/jam per IP, dipanggil
    sebelum query DB; respons tetap ok:true. Uji di S13D
    (6/6 LULUS, termasuk check baru '5 pertama 200, ke-6 429');
    S7 tetap lulus. Sisa audit 13G: rate limit di memori
    (hilang saat restart, per-instans di serverless) + limit
    login per-email — didokumentasikan, tidak diperbaiki.
  - **13D SIAP — Email reset via SMTP (M4) + tanpa tautan reset di
    console bila SMTP sudah diatur (R4) + Admin ubah nilai tanpa
    reset count (D2).** Prompt `PROMPT_S13D_SMTP.md` sudah ditulis.
    Butuh `npm install nodemailer` di `server/` saat menerapkan.
  - **13E SIAP — Arsip/retensi 1 bulan (M10).** Prompt
    `PROMPT_S13E_ARSIP.md` sudah ditulis. Keputusan: TIDAK ada hapus
    otomatis — halaman Arsip mengelompokkan data >1 bulan per bulan
    (rekap + rincian, pakai hitungLaporan), bisa dilihat kembali.
  - **13G — Audit item R (Muse, BUKAN Codex).** Daftar rinci R1–R24
    dari review S11 HILANG bersama `/tmp/codex-s11.txt` (VM diganti;
    STATE.md hanya mencatat R2/R3/R4/R6/R7/R8/R9). Codex tidak bisa
    membaca repo, jadi audit R dikerjakan Muse langsung dgn membaca
    `server/index.js` (2026-11-21 ~13:30 WIB, saat 13C berjalan).
    **Terverifikasi BAGUS:** semua query berparameter (0 interpolasi
    `${}` di query); sesi HttpOnly + SameSite=Lax + Secure saat
    HTTPS, token 64-hex, didukung DB (12 jam, dicabut saat logout/
    ganti password); login dibatasi 5 gagal/email/15 menit; POST
    /api/izin 10/menit/IP (R2); cek Origin di semua non-GET (CSRF);
    readJson membatasi Content-Type + 100 KB; serveStatic anti
    path-traversal (realpath + whitelist ekstensi + CSP); gate
    must_change_password setelah /api/me + /api/change-password;
    helper lingkup dipakai konsisten (canManagePertemuan,
    generusScopeWhere, pertemuanScopeWhere, tugasScopeWhere);
    R7 BAGUS — absen/sync/manual + qrSvg hanya untuk generus
    approved (generusInScope); changePassword minta password lama,
    bcrypt 12, mencabut semua sesi; token reset HMAC 1 jam +
    fingerprint password_hash + nonce, respons selalu ok:true
    (tanpa enumerasi akun); error 500 generik (tanpa bocor detail).
    Status R: R2/R6/R8 SELESAI (S12), R3 di 13C, R4 di 13D,
    R5 caveat data tes S2 (bukan bug), R7/R9 BAGUS.
    **Satu temuan BARU yang bisa diperbaiki di kode: requestReset
    TIDAK punya rate limit** — spam permintaan reset bisa membanjiri
    log (sekarang) dan email (setelah SMTP 13D jalan). Perbaiki
    SETELAH 13D diterapkan (13D menulis ulang requestReset — jangan
    bentrok): batasi per email + per IP, pola sama seperti
    loginFailures. **Keterbatasan yang didokumentasikan (bukan
    diperbaiki sekarang):** semua rate limit di Map memori — hilang
    saat restart dan per-instans di serverless Vercel (batas jadi
    lebih longgar di sana); limit login per-email, bukan per-IP
    (penyemprotan banyak email masih mungkin 5x per email —
    dampak rendah karena bcrypt + pesan generik). **Butuh pemilik:**
    kredensial Google OAuth (S8), kredensial SMTP (M4/13D), Neon +
    Vercel (M11), ikon PWA di GitHub (upload via web UI).
    Perbaikan rate limit requestReset dicatat sebagai tugas 13G
    pasca-13D (bukan Codex — edit langsung Muse, kecil).
  - **13F SELESAI 2026-11-21 ~13:33 WIB — Perbaikan tampilan
    ("jangan AI slop", perintah pemilik 2026-11-21 ~11:57 WIB).**
    Dikerjakan langsung Muse (BUKAN Codex — Muse bisa membaca semua
    halaman, Codex butuh puluhan KB CSS verbatim). Hasil: SATU
    stylesheet bersama `server/public/app.css` (18 KB, 211 aturan)
    menggantikan 14 blok `<style>` inline yang isinya beda-beda
    (dashboard/generus/akun/kelas/arsip keluarga v1 dgn Plus Jakarta
    Sans; 9 halaman lain gaya sendiri system-ui + nama var berbeda).
    Semua halaman kini menautkan `/app.css` (tepat 1 link/halaman)
    + gaya kecil halaman HANYA untuk aturan yang benar-benar
    spesifik (generus, akun, kelas, materi, laporan, cetak-qr,
    scan, izin, izin-kelola; dashboard/arsip/jadwal/login/
    reset-password tanpa gaya inline). Isi app.css: token v1 +
    alias var lama (`--brown/--coklat/--sage/--cream/--krem/
    --border/--garis/--paper/--putih/--teks`) supaya aturan halaman
    yang dipertahankan tetap jalan; tipografi rapi (h1 22px/800,
    h2 20px/800, topbar 24px); kartu + statistik bayangan lembut
    (`--shadow`); tombol min 44px; `.table-wrap` scroll horizontal
    + border; `.message:empty` disembunyikan (kotak pesan kosong di
    login sempat terlihat); responsif @860px (sidebar off-canvas +
    tombol hamburger) + @480px (padding rapat, stat 2 kolom, tombol
    aksi full-width, tabel font 13px). `sw.js` CORE tambah
    `/app.css` (PWA tetap bisa offline). TIDAK ada perubahan fungsi
    — hanya tampilan. Verifikasi visual: screenshot Chrome 159
    desktop 1280×900 (9 halaman incl. login) + mobile 360×800
    (8 halaman) — dashboard/generus/materi/scan/login dibaca
    langsung, rapi, tanpa overflow horizontal; ZIP di
    `~/workspace/your_files/Screenshot_GENSA_13F_Desktop.zip`
    (767 KB) + `Screenshot_GENSA_13F_Mobile.zip` (287 KB).
    Catatan: perangkat yang sudah install PWA akan melihat gaya
    lama sampai service worker memperbarui cache (CACHE_NAME tetap
    `gensa-v2`, tapi sw.js baru memicu install ulang + cache ulang
    CORE). Skrip screenshot diperbaiki (`~/workspace/gensa-shot.js`
    + `gensa-shot-mobile.js`: login pakai password saat ini
    `GensaAdmin2026!`, guard `change-form` null).
    **Regresi penuh pasca-13F (2026-11-21 ~13:30 WIB, server tes
    dimatikan setelahnya, port 3101 bebas):** S1 11/11, S3 11/11,
    S4 8/8, S5 7/7, S6 7/7, S7 6/6, S8 8/8 (dgn dummy
    GOOGLE_CLIENT_ID/SECRET), S9 10/10, S10 16/16, S12 8/8, S13
    8/8, S13A 9/9, S13B 9/9, S13C 8/8, S13D 6/6, S13E 6/6 — SEMUA
    LULUS. S2 12/15 — 3 gagal SAMA seperti sebelum 13F (caveat lama
    data tes menumpuk, BUKAN regresi 13F: penutupan menandai 22 alfa
    vs 2 yang diharapkan karena generus approved menumpuk di
    Kelompok Contoh B; 2 gagal lain adalah efek berantai — koreksi
    404 karena baris alfa berlebih, daftar pertemuan kehilangan
    pertemuanKedua karena check penutupan abort sebelum membuatnya).
    **Dua tes lama diperbarui (bukan kode) karena sudah kedaluwarsa
    oleh 13C/13E, baru ketahuan saat regresi 13F:** (a) S10 — 2 cek
    GET /api/izin masih mengharapkan daftar nama (perilaku pra-13C);
    diubah ke perilaku R3: tanpa nama/kode sebelum verifikasi
    (assert `generus === undefined` + nama/kode/qr_token tidak
    bocor); (b) S13 — daftar MENU belum memuat `/arsip.html`
    (menu baru 13E); ditambahkan setelah `/laporan.html`. Awalnya
    S10 sempat 5 gagal saat dijalankan 3× berdekatan — itu efek
    rate limit R2 (10 POST /api/izin per menit per IP), bukan bug;
    setelah jeda 65 detik S10 lulus 16/16. Gotcha urutan tes tetap
    berlaku: S12 paling akhir / jeda 60 detik sebelum S10/S13C;
    S13D butuh jeda dgn S7 (budget reset 10/jam/IP); S1 butuh reset
    flag `must_change_password` admin sebelum jalan; S12/S13/S13A
    mengubah password admin jadi acak — reset ke `GensaAdmin2026!`
    via bcrypt bila perlu login manual/screenshot.
  - **13H (MVC) — SELESAI 2026-11-21 ~20:10 WIB.** Ringkasan
    lengkap di "Status sekarang" di atas. `server/index.js` 5.528
    → 23 baris; semua smoke test lolos tanpa diubah; regresi penuh
    19/20 (S2 12/15 caveat lama). L11 manual oleh Muse karena
    Codex kena limit. Tersisa: push GitHub (tugas Muse utama).
  - **SESI 14 BERJALAN (2026-11-21, jawaban pemilik atas 12 pertanyaan
    pasca-Sesi 13).** Model `gpt-6-astra` reasoning `xhigh`, sesi BARU
    per item, prompt lengkap + lampiran verbatim (Codex TIDAK BISA baca
    file — prompt tanpa lampiran DITOLAK seperti 13B/13D/13E; 14A
    sempat ditolak 1x sebelum lampiran helper S13B + payload S2
    ditambahkan). Urutan: Q2 → Q3 → Q6 → Q7 → Q8. Q1, Q4, Q11 tidak
    ada kerjaan. Q5 (WA otomatis) rencana ke depan saja. Q9 (retensi)
    menunggu penjelasan + keputusan pemilik. Q10 (deploy) nanti malam.
    Q12 (screenshot sebagai gambar, bukan ZIP) catatan untuk Muse utama.
    - **Q1 TERVERIFIKASI (tanpa perubahan):** seed migrasi 008 sudah
      persis AUD, A–F (caberawit), A–C (pra remaja), A–C (remaja),
      A–B (usia nikah) — dicek langsung di DB 2026-11-21.
    - **14A SELESAI — Kunci peran Daerah (Q2).** Codex `gpt-6-astra` +
      `xhigh`, 2 panggilan (ke-1 DITOLAK — minta isi
      smoke-test-s13b.js + contoh payload; ke-2 jalan ~4 menit
      setelah lampiran 17 KB ditambahkan). Hasil audit: server SUDAH
      menegakkan aturan Daerah (createGenerus/ajukan-ulang/update =
      kelompok; requestDelete = kelompok/desa; createTugas =
      admin/kelompok; savePenilaian = kelompok/admin; kelas/users =
      admin; pertemuan via canManagePertemuan — Daerah hanya
      tingkat='daerah'; TIDAK ADA endpoint POST /api/wilayah,
      /api/kelompok, /api/desa). TIDAK ADA perubahan server.
      Yang dikerjakan: smoke test baru `server/smoke-test-s14a.js`
      **27/27 LULUS** (10x 403 Daerah, 3x 404 path wilayah, alur
      lengkap pertemuan daerah: buat 201 → PATCH 200 → daftar
      absensi 200 → absen hadir 200 → selesai 200; laporan/arsip/
      generus boleh dibaca Daerah 200). Koreksi Muse: 2 cek tes
      memakai endpoint `/daftar` (daftar generus layak) — diganti
      `/absensi` (daftar absensi, bentuk `{ absensi: [...] }`).
      Label peran diperbaiki di 9 halaman: `Daerah · lihat semua`
      → `Daerah` (cetak-qr, izin-kelola, jadwal, laporan, materi,
      scan, dashboard, arsip; generus pakai `Daerah · lingkup
      daerah` → `Daerah`). Gotcha: password admin di DB BUKAN nilai
      `.env` (S12/S13 mengubahnya acak) — direset ke ADMIN_PASSWORD
      `.env` via bcrypt sebelum tes jalan; tes S14A sendiri memakai
      pola S1 (set must_change_password=true lalu kembalikan).
      Server tes MASIH JALAN (port 3101) untuk item 14 berikutnya —
      matikan setelah semua item 14 selesai.
    - **14B SELESAI — Laporan Word disederhanakan (Q3).** Codex
      `gpt-6-astra` + `xhigh`, 1 panggilan (~2 menit, tanpa penolakan —
      lampiran verbatim lengkap). `buatLaporanWord` ditulis ulang:
      judul + `Tanggal:` + `Periode:` + 1 paragraf penjelasan singkat
      (2 kalimat: isi rekap + rumus % Hadir) + tabel rekap + tabel
      rincian (bila ada); DIHAPUS: baris `Wilayah:`, heading `Rekap
      Kehadiran`, heading `Rincian per Generus`. `hitungLaporan`,
      endpoint, nama file, header TIDAK diubah. S4 diperbarui: helper
      `bacaDocumentXml(buffer)` (node:zlib, cari header PK lokal,
      inflate `word/document.xml`) + assert isi (ada Judul/Periode/
      Tanggal; TIDAK ada Wilayah/Rekap Kehadiran/Rincian per Generus).
      **S4 8/8 LULUS** setelah 2 artefak tes S14A dibersihkan (lihat
      bawah). Koreksi Muse: format keluaran Codex kali ini membungkus
      tiap blok dalam fence ```text dengan CARI/GANTI mentah (bukan
      fence dalam) — parser `.codex-out/apply14.py` ditulis ulang
      untuk format itu.
    - **14C SELESAI — Ekspor Excel (Q6).** Codex `gpt-6-astra` +
      `xhigh`, 2 panggilan (ke-1 DITOLAK — minta handler unduh
      laporan.html + penilaianUrl() materi.html + helper S13B/S14A
      verbatim; ke-2 jalan ~6 menit setelah lampiran 26 KB
      ditambahkan, prompt `PROMPT_S14C_EXCEL.md`). Package
      `exceljs` 4.4.0 (sudah terpasang). `buatLaporanExcel(laporan)`
      (sheet Rekap + Rincian bila rincian=1) dan
      `buatNilaiExcel(data)` (sheet Hasil + Penilaian) di
      `server/index.js`; `listPenilaian` diekstrak jadi
      `ambilPenilaian(req, auth)` + wrapper tipis (respons JSON
      TIDAK berubah — dicek tes). Endpoint baru GET
      `/api/laporan.xlsx` (dalam router laporan yang sama, validasi
      dari/sampai/rincian sama) dan GET `/api/nilai.xlsx`
      (filename `rekap-nilai.xlsx`, `Cache-Control: no-store`).
      Tombol "Unduh Excel" di laporan.html (di samping "Unduh
      Word") dan materi.html (section Hasil). Tes baru
      `server/smoke-test-s14c.js` **11/11 LULUS** (parse xlsx
      dengan exceljs; setup via API, pertemuan tingkat KELOMPOK
      supaya tidak mengotori rekap S4). Regresi: **S6 7/7, S4 8/8
      LULUS.** Koreksi Muse: (1) 2 anchor router Codex salah
      (format `if (` + indentasi) — diperbaiki manual; (2) apply
      script TIDAK idempotent — menjalankan ulang apply14.py
      pada output yang sama MENDUPLIKASI blok append (buatLaporanExcel
      2x, tombol + handler 2x) — duplikat dihapus manual; JANGAN
      pernah jalankan ulang apply14.py pada file output yang sama.
      Parser apply14.py juga diperbaiki: blok file lengkap mentah
      (tanpa fence) kini didukung.
    - **14D SELESAI — Pengingat jadwal (Q7).** Codex `gpt-6-astra` +
      `xhigh`, 1 panggilan (~4 menit, tanpa penolakan — lampiran
      verbatim lengkap, prompt `PROMPT_S14D_PENGINGAT.md`). Migrasi
      `012_pertemuan_pengingat.sql` (kolom `pertemuan.pengingat_jam`
      INTEGER nullable + CHECK 1–720); helper baru
      `validPengingatJam` (kosong → null, di luar 1–720 → 400);
      createPertemuan terima `pengingat_jam` (INSERT + param $7);
      updatePertemuan terima `pengingat_jam` (whitelist + kolom,
      pesan diubah jadi "Hanya tanggal, jenjang, dan pengingat yang
      boleh diubah."); jadwal.html: field baru "Ingatkan H- berapa
      jam sebelum pengajian (opsional)" di form buat + editor ubah
      (bacaPengingat, kosong = hapus pengingat), daftar tampilkan
      "Ingatkan H-X jam" bila terisi. TIDAK ada pengiriman pengingat
      (WA/notifikasi) — hanya pengaturan + tampilan. Tes baru
      `server/smoke-test-s14d.js` **10/10 LULUS** (termasuk hapus
      pertemuan uji di akhir supaya tidak mengotori S4). Regresi:
      **S3 11/11, S4 8/8 LULUS.** Gotcha: `pkill -f "node index.js"`
      membunuh sesi exec sendiri karena baris perintah sesi itu
      mengandung teks yang sama — pakai `pkill -f "node [i]ndex.js"`
      DAN hindari teks literal `node index.js` di sisa perintah
      (start server dengan `node ./index.js`).
    - **14E SELESAI 2026-11-21 ~17:20 WIB — Kartu QR + foto (Q8).**
      Codex `gpt-6-astra` + `xhigh`, 1 panggilan (~6 menit, tanpa
      penolakan — prompt `PROMPT_S14E_FOTO.md`, output
      `.codex-out/s14e.txt` 28.129 byte, 12 blok). Hasil:
      migrasi `013_generus_foto.sql` (kolom `generus.foto_url TEXT`
      nullable, isi = nama file saja); konstanta `UPLOADS_DIR` +
      `MAX_FOTO_BYTES` (2 MB); `readFotoBody` (413 bila >2 MB);
      `uploadFoto` (Content-Type JPEG/PNG saja, magic-bytes, nama
      acak 32-hex + ekstensi, `fs.writeFileSync` flag wx mode 600,
      hapus foto lama, hanya kelompok pemilik + admin, generus
      approved) + `getFoto` (scope seperti qrSvg, tolak nama file
      berisi `/` atau `\\`, 404 bila file tidak ada); router POST +
      GET `/api/generus/:id/foto`; `listGenerus` + `daerah_nama`
      (JOIN daerah); cetak-qr.html jadi kartu (foto 120x150 /
      placeholder "Tanpa foto", nama, kelompok · desa, daerah, kelas,
      QR, kode manual); generus.html fungsi `unggahFoto` + tombol
      "Unggah foto" (hanya kelompok pemilik + approved). Tes baru
      `server/smoke-test-s14e.js` **13/13 LULUS** (10 check + 3
      pembersihan). Regresi penuh pasca-14E: S1 11/11, S4 8/8,
      S13 8/8, S13A 9/9, S13B 9/9, S13C 8/8, S13D 6/6, S14A 27/27,
      S14C 11/11 (setelah bersih artefak S14A, lihat bawah), S14D
      10/10, S12 8/8 — SEMUA LULUS. S2 12/15 (caveat lama data tes
      menumpuk, bukan regresi). Server tes DIMATIKAN setelah tes
      (port 3101 bebas); folder `server/uploads/` kosong.
      Catatan: foto TIDAK akan bertahan di Vercel serverless
      (FS read-only kecuali /tmp) — butuh object storage bila
      deploy; jangan janji ke pemilik.
      **INSIDEN DUPLIKASI (penting — jangan ulangi):** 14E ternyata
      SUDAH diterapkan parent (paralel, sesi Codex + apply yang
      sama) SEBELUM subagent ini menjalankan apply-nya — file
      backup `.codex-out/*.sebelum-14e` (disalin 17:16:57 WIB,
      1 detik sebelum apply subagent) sudah berisi 1 salinan
      lengkap semua blok 14E, dan kolom `foto_url` sudah ada di DB.
      Apply subagent (17:16:58 WIB) MENDUPLIKASI 8 blok yang
      anchor-nya masih cocok (blok02/04/05/06/07/08/10/11 —
      UPLOADS_DIR, readFotoBody, uploadFoto, getFoto, router foto,
      CSS kartu, unggahFoto + tombol jadi 2x); blok03/09 terlewat
      dengan benar karena anchor sudah tidak ada. DIPERBAIKI:
      ketiga file dikembalikan dari backup (1 salinan, sintaks
      OK), migrasi + smoke test ditulis ulang utuh (isi sama).
      PELAJARAN: sebelum menjalankan apply14.py, SELALU cek dulu
      apakah kode sudah ada di file (`grep -c` pola kunci) —
      JANGAN asumsikan repo masih perawan; dan JANGAN jalankan
      Codex + apply yang sama dari dua sesi paralel.
    - **13H (MVC) — SELESAI 2026-11-21 ~20:10 WIB** (rincian di
      "Status sekarang"). `server/index.js` 5.528 → 23 baris;
      L1–L10 Codex `gpt-6-astra` `xhigh`, L11 manual oleh Muse
      (Codex kena limit pemakaian). Regresi penuh lolos; S2 12/15
      caveat lama. Tersisa: push GitHub (tugas Muse utama).
      `server/migrations/` + `db.js` + `seed.js` tetap.
    - **Caveat tes (baru, efek S14A):** rekap `hitungLaporan`
      menghitung SEMUA pertemuan tingkat='daerah' yang selesai dalam
      rentang tanggal untuk SETIAP kelompok. S4 sempat 2 gagal
      (pertemuan 4 vs 2, 5 vs 3) karena 2 pertemuan daerah dari tes
      S14A (id 202, 203, tanggal hari ini, sudah selesai — selesai
      otomatis menandai ~267 alfa per pertemuan, 535 baris absensi)
      masuk rentang S4 (kemarin–hari ini). BUKAN regresi Q3
      (hitungLaporan tidak disentuh). Dibersihkan: hapus absensi +
      pertemuan 202/203, S4 lulus 8/8. Pelajaran: tes yang membuat
      pertemuan daerah HARUS membersihkan artefaknya, atau S4 akan
      gagal selama ada pertemuan daerah selesai dalam rentang
      kemarin–hari ini. Terulang 2026-11-21 ~17:30 WIB: S14C gagal
      1 check (Pertemuan 2 vs 1) karena pertemuan daerah id 232
      dari tes S14A; dibersihkan (hapus 299 absensi + pertemuan
      232), S14C lulus 11/11. S4 lolos kali ini karena jalan
      SEBELUM S14A.
    - **UI LOGIN ala simgenerus.com SELESAI 2026-11-21 ~17:50 WIB.**
      Koreksi pemilik: "web simgenerus" = simgenerus.com (BUKAN file demo v1);
      acuan DESAIN.md. Scope: login.html + reset-password.html saja (dashboard
      TIDAK diubah). Codex gpt-6-astra + xhigh, 2 panggilan (ke-1 DITOLAK —
      minta STATE.md + 3 skill verbatim; ke-2 jalan ~4 menit setelah lampiran
      33 KB ditambahkan, prompt PROMPT_UI_LOGIN.md, output .codex-out/ui-login.txt
      13.692 byte, 4 blok). Hasil: kartu auth terpusat 100dvh (logo G + GENSA +
      subjudul, badge pill "● Masuk ke Platform", H1 "Selamat Datang", label
      uppercase ALAMAT EMAIL/PASSWORD, tautan "Lupa password?" di baris label,
      tombol mata password (SVG eye, aria-pressed), tombol "Masuk ke Sistem →"
      coklat solid lebar penuh, tombol "Masuk dengan Google" tetap, footer
      "Sistem Informasi Manajemen Generus" + pill "v 1.0"; reset-password kartu
      sama (minta tautan / atur password baru). Warna TETAP palet GENSA (krem/
      coklat/sage, tanpa gelap/neon/gradasi); tanpa brand simgenerus. Semua id +
      logika JS + endpoint TETAP; server/index.js TIDAK disentuh. Diterapkan
      SEKALI via apply14.py ui-login (backup .sebelum-ui-login; grep dulu 0,
      anchor 1x; tanpa duplikat). JS lolos node --check (5 skrip). Regresi penuh
      pasca-UI: S13D, S7, S13, S8 8/8, S3, S4, S5, S6, S9, S13A, S13B, S13E,
      S14C 11/11, S14D 10/10, S14E 13/13, S10, S13C 8/8 (ulang setelah jeda
      65 dtk), S14A 0 gagal, S12 — SEMUA LULUS. S2 12/15 (caveat lama). Gotcha:
      S8 butuh server + tes dijalankan dgn GOOGLE_CLIENT_ID/SECRET dummy
      (kalau tidak: check pertama 503, atau tes abort "tidak dapat
      diselesaikan" bila env tes kosong); S13C gagal 2x bila jalan <60 dtk
      setelah S10 (R2) — ulang setelah jeda 65 dtk lulus. Screenshot desktop
      1280×900 + mobile 360×800 (login, reset-password, reset-confirm) di
      ~/workspace/your_files/screenshot-gensa/ — diverifikasi visual: struktur
      sama seperti login simgenerus.com, warna GENSA, tanpa overflow; tombol
      mata terverifikasi via CDP (klik → type text + aria-pressed true, klik
      lagi → password). **VM diganti 2026-11-21 ~17:43 WIB** (bersamaan reset
      mingguan Codex): Docker + server mati; Docker direstart (6 container Up,
      postgres ready), DB utuh (15 tabel, 451 generus, 447 users, foto_url ADA),
      file apply utuh, server dinyalakan ulang; tes TIDAK perlu diulang (semua
      lulus sebelum ganti VM). Skrip screenshot auth:
      ~/workspace/gensa-shot-auth.js (desktop/mobile, tanpa login).
  - **Butuh pemilik (tetap):** (1) akun Neon + akses Vercel untuk
    deploy (M11); (2) kredensial OAuth Google asli; (3) SMTP
    (host/port/user/pass) untuk M4 — tanpa itu reset tetap lewat
    log server + peringatan di halaman Admin; (4) daftar kelas
    ASLI (seed sekarang contoh: caberawit AUD/A–F, pra remaja
    A–C, remaja A–C, usia nikah A–B — Admin bisa ubah lewat menu
    Kelas); (5) uji kamera scan QR di HP sungguhan.
- **SESI 12 SELESAI (2026-11-21, atas perintah pemilik "semua harus jadi
  hari ini" + "tampilannya hampir mirip yang v1 tapi sistemnya sesuai PRD"):
  perbaikan temuan review S11.** Pemilik kecewa setelah coba di laptopnya:
  habis login langsung ke halaman Jadwal, tidak ada dashboard, halaman
  pengelolaan inti belum ada (cuma API). Urutan prioritas pemilik: (1) R8,
  (2) dashboard, (3) halaman generus + persetujuan, (4) halaman buat akun,
  (5) jenis kelamin, (6) Desa boleh ajukan hapus, (7) rate limit izin,
  (8) navigasi konsisten. Tampilan + susunan menu HARUS sama seperti demo v1
  (referensi: `~/workspace/simgenerus-clone/sistem-generus-standalone.html`,
  ringkasan + CSS v1 di `docs/V1_REFERENCE.md`) — menu: Dashboard, Daftar
  Generus, Materi, Jadwal Mengaji, Izin, Laporan WhatsApp, Cetak QR Code,
  + Akun (tambahan baru, hanya Admin, setelah Cetak QR Code).
  - Backend S12 SELESAI (dikerjakan Muse, tanpa Codex): migrasi
    `server/migrations/007_jenis_kelamin.sql` (enum laki-laki/perempuan,
    nullable); `approveDelete` ditulis ulang — hapus sync_items → izin →
    penilaian → absensi → generus dalam satu transaksi (R8); `requestDelete`
    bolehkan peran Desa (D1); `createGenerus` + `ajukanUlangGenerus` (baru,
    PRD §5: ditolak → perbaiki → ajukan ulang) terima `jenis_kelamin`
    (OPSIONAL di API supaya tes lama tidak rusak — form baru mewajibkannya);
    rate limit POST /api/izin maks 10/menit/IP → 429 (R2); endpoint baru
    GET /api/users, GET /api/wilayah (SUDAH diubah: boleh semua peran,
    dibatasi lingkup — desa hanya desanya, kelompok hanya kelompoknya),
    GET /api/ringkasan; `listGenerus` kini kembalikan juga `kelompok_nama`
    + `desa_nama`; redirect login Google + login email → `/dashboard.html`;
    `sw.js` cache `gensa-v2` + CORE tambah dashboard/generus/akun.
    Smoke test baru `server/smoke-test-s12.js` (8 pemeriksaan) LULUS 8/8.
  - Regresi penuh setelah S12: S1, S3, S4, S5, S6, S7, S8, S9, S10, S12
    LULUS semua. Catatan: (a) tes S7 diperbarui — cache `gensa-v2` (dulu
    `gensa-v1`) + assert dashboard/generus/akun di CORE; (b) S8 butuh server
    dijalankan dengan GOOGLE_CLIENT_ID/SECRET (kalau tidak, /api/auth/google
    503 bukan 302); (c) S10 gagal 9x bila dijalankan <60 detik setelah S12
    — BUKAN regresi, tapi R2: S12 menghabiskan jatah 10 POST /api/izin per
    menit per IP. Jalankan S12 PALING AKHIR, atau tunggu 60 detik sebelum S10.
    (d) S2 re-run gagal 3 (caveat lama: generus approved lama menumpuk di
    Kelompok Contoh B ikut tertandai alfa saat penutupan).
  - Sesi 12a dashboard SELESAI: `server/public/dashboard.html` (Codex
    gpt-6-astra, sesi BARU, prompt `PROMPT_S12_DASHBOARD.md`, ~3 menit,
    18.348 token). Shell v1 (sidebar + topbar), kartu statistik dari
    /api/ringkasan, Ringkasan Jenjang, Jadwal Terdekat, Pengajuan Menunggu
    (Admin saja), Jalan Pintas. Ikon menu disamakan ke v1 oleh Muse
    (👥📖🗓✉️💬). JS lolos `node --check`, halaman serve 200. Tanpa
    innerHTML, tanpa localStorage.
  - Sesi 12b halaman generus SELESAI: `server/public/generus.html` (Codex
    gpt-6-astra, sesi BARU, prompt `PROMPT_S12_GENERUS.md`, ~6 menit).
    Shell v1; filter cari/jenjang/Desa/Kelompok berjenjang; tabel v1 +
    kolom JK + Status (Menunggu/Disetujui/Ditolak/Pengajuan Hapus);
    form Tambah Generus (modal, kelompok saja, JK wajib); Setujui/Tolak
    (Admin, tolak pakai catatan); Ajukan hapus (kelompok/desa);
    Hapus/Batalkan hapus (Admin, M2 — status delete_pending tampil
    "dalam proses pengajuan" + alasan); Perbaiki & ajukan ulang
    (kelompok, generus ditolak). Ikon disamakan ke v1 oleh Muse.
    JS lolos `node --check`, serve 200, tanpa innerHTML/localStorage.
  - Sesi 12c halaman akun SELESAI: `server/public/akun.html` (Codex
    gpt-6-astra, sesi BARU, prompt `PROMPT_S12_AKUN.md`, ~3 menit,
    17.883 token). Shell v1; form buat akun (peran + Desa/Kelompok
    sesuai peran, M3); password awal acak server ditampilkan sekali +
    tombol Salin; daftar akun (peran/wilayah/status "Belum ganti
    password"); bukan Admin → pesan "Halaman ini hanya untuk Admin."
    Ikon disamakan ke v1 oleh Muse (ikon Akun ⚙ di ketiga halaman baru).
    JS lolos `node --check`, serve 200, tanpa innerHTML/localStorage.
  - Sesi 12d navigasi konsisten SELESAI (dikerjakan Muse, tanpa Codex):
    6 halaman lama (jadwal, cetak-qr, materi, laporan, scan,
    izin-kelola) dipasangi shell v1 yang sama — sidebar + topbar +
    script nav (isi nama/peran dari /api/me, tombol Keluar, menu HP).
    Judul h1 dipindah ke topbar (h2), subjudul ke .sub; isi halaman
    tidak diubah. Backup asli di /tmp/gensa-nav-backup/ (hilang bila
    VM diganti). Semua 9 halaman serve 200; semua script lolos
    `node --check`; string yang dicek tes lama tetap ada.
  - Smoke test baru `server/smoke-test-s13.js` (8 pemeriksaan) LULUS 8/8:
    halaman baru + API-nya, menu sidebar v1 sama di SEMUA halaman
    (urutan + tautan dicek lewat class side-link), halaman lama tetap
    memuat kontennya, alur generus (ajukan→setujui→daftar),
    alur akun (buat→daftar, tanpa password_hash), non-admin ditolak
    /api/users (403), ringkasan sesuai peran.
  - Regresi akhir Sesi 12 (2026-11-21 ~10:30 WIB): S1, S3, S4, S5, S6,
    S7, S8, S9, S10, S12 (8/8), S13 (8/8) LULUS semua, tanpa regresi.
    S2 re-run gagal 3 (caveat lama, lihat di atas).
  - **SESI 12 TUNTAS.** Sisa yang masih terbuka dari review S11:
    M4 (email reset — butuh SMTP), M5 (notifikasi hasil pengajuan),
    M7–M11 (struktur kelas, riwayat kelas, tugas per kelas/tahun,
    retensi 1 bulan, deploy), D2/D3/D9, R1/R3–R7/R9–R24. Deploy Vercel
    masih butuh 2 hal dari pemilik (akun Neon + akses Vercel).
  - Server tes DIMATIKAN setelah tes Sesi 12 (sesuai aturan).
  - Referensi tampilan v1: `docs/V1_REFERENCE.md` (CSS + shell + menu).
    Prompt Codex Sesi 12 (`PROMPT_S12_*.md`) hanya berkas kerja lokal,
    sudah di-.gitignore, JANGAN push.
- Demo v1 selesai (2026-11-15). File utama:
  `sistem-generus-standalone.html` (= `GENSA_Demo_v1.html`).
- Repo GitHub publik: `RoisChakim/gensa` (commit `c8cb40a0`).
- Codex sudah login di VM Muse (2026-11-20) dan siap dipakai.
- Skill wajib: `docs/skills/web-security.md`, `docs/skills/ponytail.md`,
  `docs/skills/uiux.md` — dibaca dulu sebelum kerja (lihat `AGENTS.md`).
- **MVP SESI 1 SELESAI (2026-11-21 ~00:45 WIB): backend fondasi
  JALAN + smoke test 11/11 LULUS.** Server Node.js + PostgreSQL di
  `server/` (lihat "Yang sudah selesai"). Server TIDAK dibiarkan
  jalan — nyalakan manual: `node server/index.js` dari root repo
  (butuh `.env`, sudah ada, mode 600).
- **MVP SESI 2 SELESAI (2026-11-21 ~03:40 WIB): QR + absensi
  JALAN + smoke test S2 15/15 LULUS + smoke test S1 11/11 LULUS
  (tidak ada regresi).** Server TIDAK dibiarkan jalan.
- **MVP SESI 3 SELESAI (2026-11-21 ~05:00 WIB): Jadwal JALAN +
  smoke test S3 11/11 LULUS + smoke test S1 11/11 LULUS (tidak ada
  regresi).** Model gpt-6-astra (GPT 6 Astra High), reasoning high,
  sesi BARU, 1 panggilan. Yang dibangun:
  - `server/index.js` — +2 handler: PATCH /api/pertemuan/:id
    (ubah tanggal dan/atau jenjang; 409 bila sudah selesai) dan
    DELETE /api/pertemuan/:id (409 bila sudah selesai atau sudah
    ada absensi); keduanya pakai transaksi + FOR UPDATE dan
    canManagePertemuan (pembuat tingkat + Admin). Routing PATCH/
    DELETE disisipkan setelah GET /api/pertemuan/:id.
  - `server/public/jadwal.html` — daftar jadwal akan datang
    (tanggal >= hari ini, belum selesai) + form buat jadwal
    (tingkat sesuai peran, checkbox jenjang, tanggal) + editor
    inline Ubah + tombol Hapus (confirm). Palet GENSA, textContent
    saja, mobile-first.
  - `server/smoke-test-s3.js` — 11 pemeriksaan, SEMUA LULUS
    (pakai Kelompok Contoh C / Desa Contoh 3, terisolasi dari
    data tes S1/S2). Flag must_change_password admin dikembalikan
    ke true setelah tes (di dalam skrip + verifikasi manual).
  - PERBAIKAN BUG (oleh Muse, bukan Codex): pg mengembalikan
    kolom `jenjang_generus[]` sebagai string `'{caberawit}'`
    (OID array enum kustom tidak dikenal parser pg) — API
    mengembalikan string, bukan array, sehingga
    `jadwal.html` (`.map`) akan rusak. Ditambah helper
    `normalisasiPertemuan()` di `server/index.js` dan dipakai di
    create/list/get/update/selesai pertemuan. Bug ini ada sejak
    Sesi 2 tapi tidak ketahuan karena tes S2 tidak memeriksa
    jenjang_target.
  - CATATAN: smoke test S3 dari Codex TIDAK dipakai — isinya
    berasumsi API yang tidak ada (/api/akun, /api/desa,
    /api/kelompok, /setujui, change-password pakai
    current_password, port 3000, fixture generus salah, absen
    pakai {generus_id, status}). Muse menulis ulang
    smoke-test-s3.js mengikuti pola smoke-test-s2.js (kontrak API
    yang benar). Pelajaran: prompt Codex HARUS menyertakan
    kontrak endpoint + helper yang dipakai tes; jangan biarkan
    Codex mengarang API.
  - Data tes di database bertambah: pertemuan + generus di
    Kelompok Contoh C (semua @tes.gensa.local) — hapus manual
    bila mengganggu.
- **MVP SESI 4 SELESAI (2026-11-21 ~05:50 WIB): Laporan Word JALAN
  + smoke test S4 8/8 LULUS + smoke test S1 11/11 + S3 11/11 LULUS
  (tidak ada regresi).** Model gpt-6-astra (GPT 6 Astra High),
  reasoning high, sesi BARU, 1 panggilan. Yang dibangun:
  - `server/index.js` — `generusScopeWhere(auth)`,
    `hitungLaporan(auth, dari, sampai, rincian)` (rekap per
    kelompok + rincian per generus; % = hadir/wajib; izin+sakit
    digabung "izin"; hanya pertemuan selesai; generus baru tidak
    dihitung wajib sebelum `decided_at`; rentang maks 62 hari),
    `buatLaporanWord(laporan)` (paket `docx` v9 — sudah
    terpasang sebelum sesi), `GET /api/laporan` (JSON) dan
    `GET /api/laporan.docx` (unduh .docx).
  - `server/public/laporan.html` — form dari/sampai + preset
    Minggu ini/Bulan ini + checkbox rincian + tombol Tampilkan
    (pratinjau tabel) + Unduh Word.
  - `server/smoke-test-s4.js` — 8 pemeriksaan, SEMUA LULUS.
    Pakai kelompok baru "Kelompok S4 <suffix>" di Desa Contoh 3
    (dibuat via SQL di dalam tes — isolasi dari data tes S1–S3).
    Docx diverifikasi terpisah: berkas OOXML valid (10.503 byte),
    berisi judul + rekap + rincian + nama kelompok + jenjang.
  - PERBAIKAN oleh Muse atas output Codex (2 hal): (1)
    `pool.query` → `db.query` (tidak ada variabel `pool` di
    index.js; yang ada `db`); (2) `invalid()` (Error biasa +
    `statusCode`) → `fail(400, ...)` (HttpError) + routing
    disederhanakan (tanpa cek `auth` null — `authenticate`
    sudah melempar 401 — tanpa try/catch sendiri, pakai `url`
    yang sudah ada di `handle()`).
  - Flag must_change_password admin dikembalikan ke true setelah
    tes. Data tes di database bertambah: Kelompok S4 + generus
    A/B/C + 3 pertemuan (semua @tes.gensa.local) — hapus manual
    bila mengganggu.
- **MVP SESI 5 SELESAI (2026-11-21 ~06:05 WIB): Scan HP (kamera) JALAN
  + smoke test S5 7/7 LULUS + S1 11/11 + S3 11/11 + S4 8/8 LULUS
  (tidak ada regresi).** Model gpt-6-astra (GPT 6 Astra High),
  reasoning high, sesi BARU, 1 panggilan. Yang dibangun:
  - `server/public/scan.html` — pilih pertemuan terbuka,
    getUserMedia kamera belakang + jsQR (loop 200 ms, cooldown
    3 detik, riwayat 5 terakhir), catat hadir via POST
    /api/pertemuan/:id/absen, tampilkan nama generus dari daftar
    absensi, input manual cadangan, peringatan bila bukan konteks
    aman (HTTPS/localhost). Palet GENSA, textContent saja.
  - `server/public/jsQR.js` — pustaka jsQR v1.4.0 di-vendor
    (256 KB, UMD global `jsQR`; `npm install jsqr`, salin
    dist/jsQR.js — tidak ada berkas .min.js di paket ini).
  - `server/smoke-test-s5.js` — 7 pemeriksaan, SEMUA LULUS
    (termasuk decode QR asli dengan jsQR di Node: matriks dari
    pustaka `qrcode` yang sama dengan server → bitmap → jsQR
    mengembalikan token yang sama).
  - TIDAK ada perubahan `server/index.js` di sesi ini.
  - CATATAN: kamera HP butuh konteks aman (HTTPS atau
    localhost) — saat aplikasi nanti di-deploy, pastikan
    memakai HTTPS, kalau tidak tombol scan tidak bisa dipakai
    (input manual tetap jalan). Tes kamera HP sungguhan belum
    dilakukan (tidak ada perangkat di VM) — perlu dicoba
    pengguna dari HP-nya.
  - Flag must_change_password admin dikembalikan ke true setelah
    tes. Data tes: generus E/F + 1 pertemuan di Kelompok Contoh C.
- **MVP SESI 6 SELESAI (2026-11-21 ~06:35 WIB): Materi & Penilaian
  JALAN + smoke test S6 7/7 LULUS (2x jalan, idempotent) + S1
  11/11 + S3 11/11 + S4 8/8 + S5 7/7 LULUS (tidak ada regresi).**
  Model gpt-6-astra (GPT 6 Astra High), reasoning high, sesi BARU,
  1 panggilan (~4,8 menit). Yang dibangun:
  - `server/migrations/003_materi_penilaian.sql` — enum
    `kategori_tugas` (doa_surat/makna_pegon/praktik_solat), enum
    `nilai_penilaian` (hafal/belum/bisa/tidak), tabel `tugas`
    (judul, kategori, kelompok_id NULL = global Admin,
    dibuat_oleh) + `penilaian` (generus_id, tugas_id, nilai,
    diubah_count, dicatat_oleh, UNIQUE(generus_id, tugas_id)).
    Migrasi jalan OK (001–003).
  - `server/index.js` — `tugasScopeWhere`, `createTugas`,
    `listTugas`, `deleteTugas` (409 bila ada penilaian),
    `savePenilaian` (upsert; nilai harus cocok kategori; ubah
    maks 2x lalu 403, Admin mengubah = reset count ke 0;
    transaksi + FOR UPDATE), `listPenilaian` (tugas +
    penilaian + hasil % hafalan per generus), routing
    POST/GET /api/tugas, DELETE /api/tugas/:id, POST/GET
    /api/penilaian.
  - `server/public/materi.html` — daftar tugas per kategori +
    tambah/hapus, matriks penilaian (klik tombol nilai untuk
    ganti ke pasangan, kunci bila diubah 2x), tabel Hasil
    (% hafalan, peringatan bila belum ada tugas Doa & Surat,
    penanda PAUD–SD), tombol Kirim WA (wa.me + nomor ortu)
    + Salin per generus.
  - `server/smoke-test-s6.js` — 7 pemeriksaan, SEMUA LULUS.
    Pakai kelompok baru "Kelompok S6 <suffix>" (isolasi; tes
    dibuat idempotent setelah run pertama gagal karena
    tugas lama Kelompok C ikut terhitung).
  - PERBAIKAN oleh Muse atas output Codex (pola yang sama
    seperti S4): `auth.role`/`auth.kelompok_id`/`auth.desa_id`/
    `auth.id` → `auth.user.*` (handler menerima
    `{ user, token }`); `pool.connect()`/`pool.query` →
    `db.getClient()`/`db.query`; routing `return handler(...)`
    → `await handler(...); return;`.
  - Flag must_change_password admin dikembalikan ke true setelah
    tes. Data tes: Kelompok S6 + generus E/F/G + 5 tugas
    (1 dihapus) + penilaian.
- **MVP SESI 7 SELESAI (2026-11-21 ~06:55 WIB): PWA + Reset
  Password JALAN + smoke test S7 6/6 LULUS + S1 11/11 + S3
  11/11 + S4 8/8 + S5 7/7 + S6 7/7 LULUS (tidak ada regresi).**
  Model gpt-6-astra (GPT 6 Astra High), reasoning high, sesi BARU,
  1 panggilan (~1,5 menit). Yang dibangun:
  - `server/public/manifest.json` — GENSA (standalone,
    start_url "/", tema coklat, ikon 192 + 512).
  - `server/public/icon-192.png` + `icon-512.png` — huruf G
    krem di atas coklat #8A5A33 (dibuat Muse dengan PIL,
    DejaVu Sans Bold).
  - `server/public/sw.js` — service worker: cache-first aset
    statis (core pages + manifest + ikon + jsQR.js),
    network-only untuk /api/*, fallback /login.html untuk
    navigasi offline, hapus cache lama saat activate.
  - `server/index.js` — `serveStatic` kini melayani `.json`
    (application/manifest+json) dan `.png` (image/png).
  - `server/public/reset-password.html` — dua keadaan (minta
    tautan via email / atur password baru via ?token=),
    mengikuti gaya login.html.
  - Semua 7 halaman (login, jadwal, cetak-qr, laporan, scan,
    materi, reset-password) kini memuat manifest + registrasi
    service worker; login.html punya tautan "Lupa password?".
  - `server/smoke-test-s7.js` — 6 pemeriksaan, SEMUA LULUS,
    termasuk alur reset penuh (token dibangun di tes dari
    SESSION_SECRET + password_hash — fingerprint HMAC-SHA256 —
    lalu confirm, login password baru OK, password lama 401,
    token tidak bisa dipakai 2x).
  - Flag must_change_password admin dikembalikan ke true setelah
    tes. Data tes: 1 akun kelompok untuk reset (password sudah
    diubah via alur reset).
- **SESI 8 SELESAI (2026-11-21 ~07:30 WIB): Login Google JALAN +
  smoke test S8 8/8 LULUS + S1 11/11 + S3 11/11 + S4 8/8 + S5 7/7 +
  S6 7/7 + S7 6/6 LULUS (tidak ada regresi).** Model gpt-6-astra
  (GPT 6 Astra High), reasoning high, sesi BARU, 1 panggilan
  (~68 detik). Yang dibangun:
  - `server/migrations/004_google_login.sql` — kolom
    `users.google_sub TEXT UNIQUE` (nullable). Migrasi jalan OK.
  - `server/index.js` — konstanta `GOOGLE_CLIENT_ID` /
    `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI` (dari env,
    default callback `http://127.0.0.1:3101/api/auth/google/callback`);
    helper `buatStateGoogle` / `periksaStateGoogle` (state HMAC-SHA256
    pakai `resetSignature` yang sudah ada, berlaku 10 menit);
    `mulaiLoginGoogle` (redirect 302 ke accounts.google.com,
    503 bila belum dikonfigurasi) + `callbackLoginGoogle`
    (tukar kode via fetch, verifikasi ID token via tokeninfo:
    aud, email_verified, exp, iss; hanya email yang sudah
    terdaftar Admin + aktif yang boleh masuk; ikat google_sub
    sekali, tolak bila sudah terikat akun Google lain; buat sesi
    seperti login biasa, redirect ke /jadwal.html; semua gagal
    dialihkan ke /login.html?google=<kode>); routing publik
    sebelum `authenticate`.
  - `server/public/login.html` — tombol "Masuk dengan Google"
    + pesan error dari query `google` (tautan-kadaluarsa/gagal/
    belum-terdaftar) via textContent.
  - `.env.example` — tiga baris Google (placeholder kosong).
  - `server/smoke-test-s8.js` — 8 pemeriksaan, SEMUA LULUS
    (redirect Google + state, callback tanpa parameter/state
    rusak/kedaluwarsa/tanda tangan salah → tautan-kadaluarsa,
    state valid + kode palsu → gagal dengan baik, tombol login,
    login email/password tetap jalan). Server tes dijalankan
    dengan `GOOGLE_CLIENT_ID=test-client-id
    GOOGLE_CLIENT_SECRET=test-secret`; jalur 503 diverifikasi
    manual (server tanpa config → 503 + pesan jelas).
  - CATATAN: alur penuh sampai Google BELUM bisa diuji (butuh
    kredensial OAuth asli dari Google Cloud Console — pemilik
    yang buat; isi GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI di
    `.env`, redirect URI di Cloud Console harus sama persis).
    Gerbang `must_change_password` tetap berlaku setelah login
    Google (sama seperti login biasa).
  - Flag must_change_password admin dikembalikan ke true setelah
    tes. Tidak ada data tes baru di database.
- **PRD MVP TUNTAS (2026-11-21 ~07:00 WIB):** S1 akun/peran/
  generus+persetujuan, S2 QR+absensi, S3 jadwal, S4 laporan
  Word, S5 scan HP kamera, S6 materi+penilaian, S7 PWA+reset
  password — semua smoke test lulus, tidak ada regresi.
  YANG TETAP DITUNDA (jangan dibangun tanpa keputusan pengguna):
  login Google, absen offline, link izin; detail kolom Word
  ("nanti dulu"); struktur kelas lengkap (di-input Admin,
  menyusul). S2 re-run gagal 2 pemeriksaan karena data tes lama
  di Kelompok B (caveat yang sudah didokumentasi sejak S2 —
  BUKAN regresi: baris absensi 4 bukan 2 karena generus lama
  ikut terhitung alfa saat penutupan).
- **SESI 9 SELESAI (2026-11-21 ~08:10 WIB): Absen offline JALAN +
  smoke test S9 10/10 LULUS + S1 11/11 + S3 11/11 + S4 8/8 + S5 7/7 +
  S6 7/7 + S7 6/6 + S8 8/8 LULUS (tidak ada regresi).** Model
  gpt-6-astra (GPT 6 Astra High), reasoning high, sesi BARU.
  Catatan proses: panggilan pertama Codex menolak (minta konteks
  inline); prompt gabungan `PROMPT_S9_FULL.md` (47 KB: tugas +
  status + 3 skill + helper + scan.html lengkap) menyelesaikan
  dalam 1 panggilan (~2 menit). Pelajaran: untuk tugas besar yang
  menyentuh file yang belum pernah dibaca Codex, langsung kirim
  prompt lengkap dengan konteks inline — jangan prompt pendek dulu.
  Yang dibangun:
  - `server/migrations/005_absen_offline.sql` — tabel `sync_items`
    (pertemuan_id, generus_id, client_id, status, dicatat_pada,
    dicatat_oleh, UNIQUE(pertemuan_id, client_id)) + kolom
    `absensi.dicatat_pada`. Migrasi jalan OK.
  - `server/index.js` — `daftarPertemuan` (GET
    /api/pertemuan/:id/daftar: generus approved dalam lingkup+
    jenjang + kode_manual/qr_token; canManagePertemuan, 403
    diubah jadi 404 supaya tidak bocor) + `syncAbsensi` (POST
    /api/pertemuan/:id/sync: items 1–200, transaksi + FOR UPDATE,
    idempotensi via sync_items, aturan "hadir yang menang"
    — hadir mengalahkan izin/sakit, antar bukan-hadir yang
    pertama menang; item di luar lingkup/tidak valid ditolak
    per item; 409 bila pertemuan selesai; dicatat_pada dari
    klien divalidasi ISO + maks 24 jam ke depan).
  - `server/public/scan.html` — section "Antrean offline"
    (pesan antrean + pesan daftar + tombol Kirim antrean),
    fungsi offline (daftar di localStorage `gensa-daftar-<id>`,
    antrean `gensa-antrean-<id>`, simpan offline saat fetch
    gagal jaringan, kirim bertahap maks 200/potongan, simpan
    kemajuan per potongan, fallback memori bila localStorage
    gagal), wiring (catch catatAbsen, ganti pertemuan, tombol
    kirim, event online, muat halaman unduh daftar + kirim
    otomatis).
  - `server/smoke-test-s9.js` — 10 pemeriksaan, SEMUA LULUS
    (daftar + kode, kelompok lain 404, sync hadir/izin +
    dicatat_pada, kirim ulang tidak double, hadir menang,
    tolak per item, 400 kosong/>200, 409 pertemuan selesai,
    halaman scan memuat antrean).
  - CATATAN: risiko data hilang bila HP ganti/hilang sebelum
    sync — diterima pengguna sebagai batasan (PRD §7).
  - Flag must_change_password admin dikembalikan ke true setelah
    tes. Data tes: Kelompok S9 + S9-lain, generus A/B/C/D,
    2 pertemuan (1 ditutup).
- **SESI 10 SELESAI (2026-11-21 ~09:30 WIB): Link izin JALAN +
  smoke test S10 16/16 LULUS + S1 11/11 + S3 11/11 + S4 8/8 + S5 7/7 +
  S6 7/7 + S7 6/6 + S8 8/8 + S9 10/10 LULUS (tidak ada regresi).**
  Model gpt-6-astra (GPT 6 Astra High), reasoning high, sesi BARU.
  Catatan proses: panggilan pertama Codex MENOLAK (salah paham
  frasa "tidak boleh akses file" + sandbox read-only); prompt
  diperbaiki dengan bagian CARA KERJA (kode dikeluarkan di jawaban,
  Muse yang menulis ke repo) → panggilan kedua selesai ~7 menit,
  mengirim migrasi + backend + 2 halaman lengkap. Codex TIDAK
  mengirim smoke test (minta kontrak setup S9) dan integrasi
  jadwal.html hanya penanda (nama variabel wadah tidak ada di
  prompt) — Muse menulis smoke-test-s10.js sendiri mengikuti pola
  S9 dan menyelesaikan integrasi jadwal.html (variabel `actions`).
  Yang dibangun:
  - `server/migrations/006_link_izin.sql` — enum `status_izin`
    (menunggu/disetujui/ditolak), tabel `izin` (pertemuan_id,
    generus_id, alasan sakit/izin, keterangan wajib bila izin,
    diputuskan_oleh/pada, catatan_penolakan), kolom
    `pertemuan.izin_token TEXT UNIQUE` (nullable). Migrasi jalan OK.
  - `server/index.js` — `muatIzinPublik` (GET /api/izin publik:
    token 32 hex, berjenjang desa→kelompok→nama sesuai tingkat
    pertemuan, daftar nama TANPA kode_manual/qr_token),
    `kirimIzin` (POST /api/izin publik: verifikasi kode sama
    seperti recordAbsen + kode harus cocok generus_id yang
    dipilih, duplikat menunggu/disetujui 409, transaksi + FOR
    UPDATE), `linkIzin` (GET /api/pertemuan/:id/link-izin: token
    dibuat malas, UPDATE bersyarat anti-balapan), `listIzin`,
    `setujuiIzin` (masuk absensi status = alasan, ON CONFLICT
    update), `tolakIzin` (catatan opsional maks 500); routing
    publik sebelum `authenticate`, routing kelola setelah rute
    koreksi. Semua tulis pakai transaksi + FOR UPDATE.
  - `server/public/izin.html` — halaman publik: info kegiatan,
    pilih berjenjang, radio sakit/izin + keterangan wajib bila
    izin, input kode + tombol Scan barcode (getUserMedia +
    jsQR, isi otomatis), kirim → pesan menunggu persetujuan.
  - `server/public/izin-kelola.html` — salin link izin + daftar
    pengajuan + tombol Setujui/Tolak (tolak minta catatan via
    prompt, boleh kosong).
  - `server/public/jadwal.html` — tombol 'Salin link izin' +
    'Kelola izin' di tiap jadwal yang bisa dikelola dan belum
    selesai.
  - `server/smoke-test-s10.js` — 16 pemeriksaan, SEMUA LULUS
    (ditulis Muse; pola S9; isolasi Kelompok S10 + S10-lain,
    generus A/B/C, pertemuan kelompok + desa).
  - PERBAIKAN oleh Muse atas output Codex: (1)
    `tambahkanTombolIzin` diseragamkan ke tanda tangan
    `buatElemen(tag, text, className)` jadwal.html dan
    `beriPesan(error.message, true)`; (2) tes membandingkan
    tanggal dengan `.slice(0, 10)` karena pg mengembalikan
    kolom DATE sebagai timestamp ISO.
  - CATATAN: S2 re-run gagal 3 pemeriksaan — BUKAN regresi:
    12 generus approved menumpuk di Kelompok Contoh B (9 sisa
    putaran S2 lama); penutupan pertemuanPertama menandai
    semuanya (rows.length 12 bukan 2), tes berhenti sebelum
    pertemuanKedua dibuat, lalu 'Koreksi' dan 'Daftar
    pertemuan' ikut gagal — satu rantai dari caveat data tes
    lama yang sudah didokumentasi sejak S2. S8 butuh
    GOOGLE_CLIENT_ID di proses TES juga (bukan cuma server),
    kalau tidak assert di awal main() melempar sebelum cek
    pertama.
  - Flag must_change_password admin dikembalikan ke true setelah
    tes. Server dimatikan setelah tes. Data tes: Kelompok S10 +
    S10-lain, generus A/B/C, 2 pertemuan (1 ditutup), 2 izin
    (1 disetujui masuk absensi sakit, 1 ditolak).
- **3 ITEM DITUNDA DILANJUTKAN (perintah pemilik 2026-11-21
  ~05:27 WIB): "3 item lanjutin lagi sekalian aja" — bangun
  ketiganya: login Google, absen offline, link izin. Sesi 8
  (login Google) SELESAI, Sesi 9 (absen offline) SELESAI, Sesi 10
  (link izin) SELESAI di atas. Berikutnya Sesi 11 review Codex
  ("apa yang kurang") — review HANYA melapor, jangan langsung
  diperbaiki.
- **MODEL CODEX YANG DIPAKAI (perintah pemilik 2026-11-21): GPT 6
  Astra High** — model `gpt-6-astra` + reasoning `high`. Model ini
  dipakai mulai Sesi 2 backend (sesi baru, bukan resume). Jangan
  pakai model yang lebih lemah. Model Sesi 1 (gpt-6.1-terra)
  sudah tidak dipakai lagi.
- Akun Admin Utama: `admin@gensa.local` (password awal dibuat acak
  saat seed; WAJIB diganti saat login pertama — flag sudah
  dikembalikan ke true setelah smoke test). Password awal HANYA ada
  di laporan Muse ke pemilik, TIDAK di repo.
- 19 pertanyaan Codex SUDAH dijawab pemilik — lihat
  `docs/PRD_JAWABAN.md` (bagian terakhir). Jangan tanya lagi.

## Yang sudah selesai

- 2026-11-20: Codex review PRD (prompt `PROMPT_PRD_REVIEW.md`).
  Sesi `01a1f99e-7e78-76f0-8693-9ae5b799d069`, model gpt-6.1-terra,
  5.483 token. Codex HANYA review + bertanya, TIDAK membangun.
  Hasil: 19 pertanyaan klarifikasi (di bawah). Limit mingguan
  Codex saat itu sisa 1d 19h.
- CATATAN TEKNIS: Codex di VM ini TIDAK bisa membaca STATE.md /
  skill dan TIDAK bisa menulis STATE.md — alat workspace gagal
  (`codex-code-mode-host` tidak ada di
  `/opt/hatch-image/bin/`). Jadi review ini hanya berdasarkan PRD
  di prompt; pertanyaan di bawah disimpan ke file ini oleh Muse,
  bukan oleh Codex. Perlu diperbaiki sebelum sesi Codex berikutnya
  yang butuh baca/tulis file.
- 2026-11-21 ~00:45: **MVP Sesi 1 selesai — backend fondasi.**
  Model gpt-6.1-terra, reasoning medium. Dua panggilan Codex
  (skema, lalu server via `codex exec resume --last`), total
  ~90 ribu token. Yang dibangun Codex (ditulis ke repo oleh Muse,
  karena Codex tidak bisa tulis file):
  - `server/migrations/001_init.sql` — tabel daerah, desa,
    kelompok, users, generus, sessions + 4 enum. Jenjang kolom
    GENERATED dari tingkat. CHECK: peran↔scope, reject wajib
    catatan, approved wajib qr_token + kode_manual.
  - `server/seed.js` — 1 daerah + 3 desa + 3 kelompok contoh,
    1 akun Admin Utama (password dari env, wajib ganti saat
    login pertama). Idempotent. Generus KOSONG.
  - `server/db.js`, `server/index.js` — server HTTP Node stdlib
    + pg + bcryptjs (tanpa Express/ORM). Endpoint: login/logout,
    /api/me, buat akun (admin saja, password awal acak 12 karakter),
    ganti password, reset password (token HMAC 1 jam, link hanya
    di console server — SMTP belum ada), ajukan generus (kelompok
    saja), list generus ikut scope, approve/reject generus (admin,
    approve isi qr_token 32 hex + kode_manual 6 karakter),
    ajukan hapus + setuju/tolak hapus (admin). Rate limit login
    5 gagal/15 menit → 429. Cookie HttpOnly SameSite=Lax.
    Akun yang wajib ganti password hanya bisa /api/me, logout,
    ganti password.
  - `server/public/login.html` — halaman login minimal palet GENSA.
  - `server/smoke-test.js` — 11 pemeriksaan, SEMUA LULUS
    (login salah 401, admin login + cookie, /api/me tanpa login 401,
    ganti password awal, buat akun kelompok, kelompok ajukan generus
    pending tanpa QR, list ikut scope, admin approve isi QR+kode,
    daerah tidak bisa ajukan generus 403, rate limit 429).
  - `server/migrate.js` — runner migrasi (ditambahkan Muse).
  - `.env.example` diperbarui (DATABASE_URL, PORT 3101,
    SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD). `.env` asli di
    root repo, mode 600, gitignored — TIDAK ada rahasia di repo.
  - Migrasi + seed SUDAH dijalankan di database asli dan
    terverifikasi: 1 daerah, 3 desa, 3 kelompok, 1 admin
    (must_change_password=true), 0 generus awal. Data tes dari
    smoke test masih ada (2 akun @tes.gensa.local + 1 generus
    approved "Generus Tes ..." dengan kode_manual) — hapus manual
    bila mengganggu.
  - Halaman reset password (`/reset-password.html`) BELUM dibuat;
    token reset baru bisa dipakai lewat endpoint confirm.
  - `updated_at` tidak ada trigger — di-SET manual di tiap UPDATE.
  - Penolakan hapus menyimpan catatan di `alasan_penolakan`; belum
    ada riwayat keputusan terpisah.
- CARA KERJA CODEX DI VM INI (terbukti jalan 2026-11-21):
  `codex exec` dengan stdin dari FILE (`- < prompt.md`, JANGAN dari
  pipe harness — stdin yang tidak EOF bikin Codex gantung), flag
  `-m gpt-6-astra -c model_reasoning_effort="high"` (model GPT 6
  Astra High, perintah pemilik 2026-11-21), output ditangkap
  `-o /tmp/codex-*.txt`, lalu Muse yang menulis file-nya ke repo.
  Kalau Codex menolak folder non-git, tambah flag
  `--skip-git-repo-check`. Prompt build: `PROMPT_S1_SCHEMA.md`,
  `PROMPT_S1_SERVER.md`, `PROMPT_S2_QR_ABSENSI.md` (+ followup
  `PROMPT_S2_FOLLOWUP*.md`, `PROMPT_S2_BACKEND_ASTRA.md`).
  `codex-code-mode-host` TETAP hilang dan `/opt/hatch-image/bin`
  read-only — jangan coba install binary dari tarball npm (gagal
  cek risiko eksekusi). Model Sesi 1 (gpt-6.1-terra) sudah tidak
  dipakai lagi; jangan pakai yang murah (gpt-6-luna, gpt-reserve).
- 2026-11-21 ~03:40: **MVP Sesi 2 selesai — QR + absensi.**
  Model gpt-6-astra (GPT 6 Astra High), reasoning high, sesi BARU
  (bukan resume — resume tidak bisa ganti model). Total Sesi 2:
  ~135 ribu token (termasuk 3x Codex gpt-6.1-terra menolak/menunda
  backend, lalu Astra High menyelesaikan dalam 1 panggilan,
  27.852 token, ~7 menit). Yang dibangun:
  - `server/migrations/002_pertemuan_absensi.sql` — enum
    status_absensi (hadir/izin/sakit/alfa); tabel pertemuan
    (tingkat kelompok/desa/daerah, kelompok_id/desa_id,
    jenjang_target jenjang_generus[], tanggal, dibuat_oleh,
    selesai_pada, CHECK scope sesuai tingkat); tabel absensi
    (pertemuan_id, generus_id, status, dicatat_oleh,
    koreksi_count DEFAULT 0, UNIQUE(pertemuan_id, generus_id)).
  - `server/index.js` — ditambah 607 baris, 0 baris Sesi 1
    dihapus (terverifikasi diff). Endpoint baru: POST/GET
    /api/pertemuan, GET /api/pertemuan/:id (+ringkasan status),
    GET /api/pertemuan/:id/absensi, POST .../absen (kode manual
    6 karakter ATAU qr_token 32 hex), POST .../absen-manual
    (generus_id + status hadir/izin/sakit), POST .../selesai
    (tandai alfa untuk semua approved dalam lingkup+jenjang yang
    belum ada barisnya), POST .../absensi/:id/koreksi (1x dalam
    24 jam setelah selesai), GET /api/generus/:id/qr.svg (SVG QR,
    scope-checked). Semua tulis absensi pakai transaksi +
    SELECT ... FOR UPDATE pada baris pertemuan (cegah balapan
    absen vs penutupan). Scope baca pertemuan mengikuti wilayah;
    kelola pertemuan hanya oleh pengurus tingkat penyelenggara
    (atau admin). Dependensi `qrcode` ^1.5.4 ditambahkan
    (sudah terpasang, terverifikasi generate SVG).
  - `server/public/cetak-qr.html` — halaman cetak QR untuk
    pengurus kelompok (palet GENSA, textContent saja, tombol
    Cetak semua + Cetak kartu ini, CSS print).
  - `server/smoke-test-s2.js` — 15 pemeriksaan, SEMUA LULUS
    (pertemuan, absen kode manual + QR tanpa double, tolak
    luar jenjang/kode salah, absen manual izin, desa 403,
    selesai + alfa, koreksi 1x lalu 409, QR SVG, halaman cetak,
    daftar pertemuan ikut wilayah). Tes memakai Kelompok Contoh
    B (Desa Contoh 2) supaya terisolasi dari sisa tes Sesi 1 di
    Kelompok Contoh A.
  - Migrasi 002 SUDAH dijalankan di database asli. Smoke test
    S2 15/15 LULUS; smoke test S1 11/11 LULUS (tidak ada regresi;
    flag must_change_password admin dikembalikan ke true setelah
    tes, seperti Sesi 1).
  - CATATAN: menjalankan smoke-test-s2.js lebih dari sekali akan
    meninggalkan generus approved dari putaran sebelumnya di
    Kelompok Contoh B, sehingga cek "tepat 3 baris" bisa gagal
    pada putaran ke-2 (alfa finalisasi mencakup semua approved
    dalam lingkup). Untuk putaran ulang, hapus dulu generus tes
    di Kelompok Contoh B atau pakai kelompok lain yang kosong.
  - Data tes di database: 2 pertemuan, 5 absensi, 5 generus
    (semua @tes.gensa.local) — hapus manual bila mengganggu.

## Aturan sesi Codex (dari pengguna, 2026-11-21)

- Lanjut sampai token habis. Kalau berhenti di tengah jalan, Muse cek
  kira-kira sampai mana progresnya.
- Kalau sudah 5 jam (limit kembali), buat SESI BARU dan lanjutkan — JANGAN
  resume sesi lama, supaya Codex tidak baca ulang semua file (hemat token).
- Konteks dibawa lewat STATE.md, bukan dengan baca ulang semua file.
- **Lanjut terus sampai selesai SEMUA PRD (pengguna, 2026-11-21 04:38).**
- **Scan HP (kamera) TETAP dipakai (pengguna, 2026-11-21 04:38)** —
  sebelumnya ditunda di MVP, kini diminta: scan QR pakai kamera HP
  (getUserMedia/jsQR) untuk absensi.

## Yang sedang dikerjakan

- **SESI 11 SELESAI (2026-11-21 ~09:45 WIB): Review Codex ("apa
  yang kurang") — HANYA MELAPOR, tidak ada kode yang diubah.**
  Model gpt-6-astra, reasoning high, sesi BARU, 1 panggilan
  (~2 menit). Prompt `PROMPT_S11_REVIEW.md` (PRD + jawaban
  pengguna + ringkasan implementasi inline). Hasil lengkap di
  `/tmp/codex-s11.txt` (bisa hilang bila VM diganti — ringkasan
  di bawah). Temuan utama Codex:
  - **Belum dibangun (M1–M11):** M1 halaman daftar/pengajuan/
    persetujuan generus (API saja, tanpa UI); M2 halaman
    pengajuan/keputusan hapus + tulisan "dalam proses
    pengajuan"; M3 halaman Admin buat akun; M4 kirim email
    reset password (tautan hanya di console); M5 pemberitahuan
    hasil pengajuan ke pemohon; M6 kolom jenis kelamin; M7
    struktur kelas + menu khusus PAUD–SD; M8 riwayat perubahan
    kelas; M9 tugas per kelas/tahun; M10 retensi 1 bulan; M11
    deploy.
  - **Beda dari PRD (D1–D9):** D1 Desa tidak bisa ajukan hapus
    (requestDelete hanya peran Kelompok); D2 Admin ubah nilai =
    reset count ke 0 (bukan izin Admin); D3 satu token per
    pertemuan vs PRD "link per kelompok" (perlu diperjelas);
    D9 catatan tolak hapus menimpa alasan_penolakan.
  - **Risiko (R1–R24):** R2 POST /api/izin publik tanpa rate
    limit (kode 6 karakter bisa ditebak berulang); R3 nama
    tampil sebelum verifikasi kode; R4 tautan reset di console;
    R5 S2 gagal 3 (data tes lama); R6–R24 sebagian besar
    "TIDAK BISA DINILAI — butuh baca kode" (Codex tidak baca
    repo).
  - **Prioritas Codex:** (a) wajib sebelum dipakai: alur MVP
    lewat UI (M1–M5, D1, R6, R11), jenis kelamin (M6),
    integritas inti (R7–R10, R12, R16), keamanan dasar
    (R17–R20, R22–R24), R2/R14 bila link izin aktif, deploy +
    HTTPS + uji HP; (b) menyusul: kelas/PAUD–SD/riwayat (M7–M8),
    tugas per kelas/tahun (M9), D2, R15; (c) tidak perlu: kolom
    umur tersimpan, email otomatis akun awal, jadwal berulang,
    laporan PDF/Excel.
  - **VERIFIKASI MUSE atas review (baca kode langsung):**
    R8 TERKONFIRMASI RUSAK — `approveDelete` hanya
    `DELETE FROM generus WHERE status='delete_pending'`,
    sementara `absensi`/`penilaian`/`izin`/`sync_items`
    punya FK ke `generus(id)` TANPA `ON DELETE CASCADE`:
    hapus generus yang punya riwayat absen/nilai akan gagal
    FK (23503 → 500), padahal PRD §6 minta riwayat ikut
    hilang. Perbaiki: hapus baris anak dulu dalam transaksi,
    baru generus. D1 TERKONFIRMASI — `requestDelete`
    `requireRole('kelompok')`. R6 TERKONFIRMASI — tidak ada
    endpoint edit generus / ajukan ulang (rute hanya
    approve/reject/delete-request/delete-approve/delete-
    reject). R9 BAGUS — approve hanya bila status='pending'
    (QR tidak bisa berubah), qr_token dari
    crypto.randomBytes. Koreksi BAGUS — transaksi + FOR UPDATE
    baris absensi, batas 24 jam pakai clock_timestamp(),
    koreksi_count dicek. R7 BAGUS untuk scan/manual
    (generusInScope mensyaratkan status='approved').
- **3 ITEM DITUNDA + REVIEW SELESAI SEMUA.** Sesi 8 login Google
  SELESAI, Sesi 9 absen offline SELESAI, Sesi 10 link izin SELESAI,
  Sesi 11 review Codex SELESAI (daftar ada di atas). Berikutnya
  butuh keputusan pemilik dulu (lihat "Langkah berikut") —
  JANGAN langsung perbaiki hasil review tanpa perintah. Yang
  tersisa butuh keputusan pengguna: detail kolom Word ("nanti
  dulu"), struktur kelas lengkap (di-input Admin, menyusul),
  uji kamera scan HP sungguhan oleh pengguna, kredensial OAuth
  Google asli (Google Cloud Console), dan deploy (Vercel gratis
  untuk MVP, lalu PC mini).
- Bila ada sesi lanjutan: satu perubahan kecil per sesi, prompt
  ditulis ke `PROMPT_S9_*.md` dst dulu, model gpt-6-astra,
  reasoning high, SESI BARU (jangan resume).

## Pertanyaan Codex atas PRD (2026-11-20)

Dua hal yang perlu dipastikan lebih dulu: jawaban no. 1 menyatakan
penambahan generus hanya oleh Kelompok, sedangkan no. 2 juga
mengizinkan Desa; dan cara pembuatan akun masih bertentangan antara
dibuat Admin dan pendaftaran khusus per peran.

1. **Cakupan minggu ini:** Bagian mana yang wajib selesai minggu
   ini? Jika belum ditentukan, apakah MVP boleh difokuskan pada akun
   dan peran, data generus serta persetujuannya, jadwal, dan absensi;
   sementara materi, laporan Word, dan fitur lain menyusul?
2. **Akun dan organisasi:** Siapa yang membuat akun Admin Utama,
   Daerah, Desa, dan Kelompok? Apakah halaman pendaftaran hanya
   mengirim permohonan akun yang harus disetujui, atau Admin langsung
   membuat semua akun? Apakah satu akun boleh memiliki beberapa peran
   atau wilayah?
3. **Batas akses:** Apakah setiap pengurus hanya boleh melihat dan
   mengubah data dalam wilayahnya? Untuk Daerah yang "bisa semuanya
   seperti Admin", tindakan apa saja yang tetap khusus Admin Utama,
   selain persetujuan dan penambahan generus?
4. **Penambahan generus:** Apakah Kelompok **dan** Desa sama-sama
   boleh mengajukan generus baru? Ketika Desa mengajukan, apakah
   generus harus langsung dipilihkan Kelompok? Siapa yang boleh
   mengubah data generus setelah disetujui?
5. **Penghapusan dan perpindahan:** Selain Desa, siapa yang boleh
   mengajukan penghapusan? Apakah generus yang keluar sebaiknya
   dinonaktifkan agar riwayat absensi tetap ada? Bagaimana proses
   perpindahan generus antar-Kelompok atau Desa, dan apakah perlu
   persetujuan?
6. **Persetujuan:** Apakah Admin Utama dapat menyetujui atau menolak
   dengan catatan, dan apakah pemohon perlu mendapat pemberitahuan?
   Apakah ada batasan siapa yang dapat melihat alasan penghapusan?
7. **Data generus dan orang tua:** Kolom apa saja yang wajib diisi?
   Untuk orang tua, apakah diperlukan nama, hubungan, dan nomor
   telepon saja, atau juga data lain? Apakah satu generus dapat
   memiliki lebih dari satu orang tua atau wali?
8. **Jenjang dan PAUD–SD:** Apa saja jenjang utama yang digunakan,
   termasuk hubungan caberawit, pra remaja, remaja, dan PAUD–SD?
   Apakah subkelas PAUD–SD berlaku sama di semua wilayah? Apakah
   perubahan kelas seorang generus perlu menyimpan riwayat?
9. **Login:** Apakah Google login wajib untuk MVP atau pilihan
   tambahan? Jika dipakai, apakah hanya email yang sudah didaftarkan
   Admin yang boleh masuk? Apakah semua pengguna pasti mempunyai
   alamat email untuk reset password?
10. **QR generus:** Saat QR hilang, apakah QR lama harus
    dinonaktifkan dan diterbitkan kode baru? Ini perlu dipastikan
    karena QR disebut tidak dapat berubah. Apakah QR harus dapat
    dicetak atau disimpan sebagai gambar?
11. **Pemindaian absensi:** Apakah hanya pengurus pada tingkat
    penyelenggara yang boleh memindai, dan apakah mereka hanya boleh
    memindai generus yang termasuk sasaran kegiatan tersebut? Apakah
    diperlukan status hadir, izin, sakit, dan alfa; serta bolehkah
    pengurus mengoreksi hasil setelah kegiatan?
12. **Penggunaan offline:** Perangkat apa yang harus mendukung
    pemindaian offline, dan apakah pengurus harus login serta
    mengunduh jadwal dan data yang diperlukan sebelum kehilangan
    koneksi? Jika dua perangkat mencatat generus yang sama atau
    memberi status berbeda, aturan mana yang menang?
13. **Jadwal:** Untuk jadwal berulang, pola apa yang diperlukan —
    misalnya harian, mingguan, atau bulanan? Apakah satu pertemuan
    dalam rangkaian boleh diubah atau dibatalkan sendiri? Bagaimana
    peserta ditentukan jika jenjang atau wilayahnya berubah?
14. **Izin publik:** Siapa yang boleh membuka tautan izin — siapa
    saja yang memiliki tautan, atau harus login? Apakah pengirim
    memilih kegiatan dan tanggal tertentu, dan apakah izin perlu
    disetujui pengurus? Bagaimana mencegah orang memilih nama orang
    lain atau mengirim izin berulang?
15. **Persentase kehadiran:** Apakah rumusnya **jumlah hadir ÷
    jumlah pertemuan yang wajib diikuti × 100%**? Bagaimana izin,
    sakit, kegiatan yang dibatalkan, dan generus yang baru bergabung
    dihitung? Apakah laporan memakai tanggal pertemuan atau waktu
    data tersinkron?
16. **Materi dan penilaian:** Siapa yang membuat daftar materi dan
    tugas hafalan, dan apakah materi berbeda menurut jenjang atau
    wilayah? Apakah pengurus dapat memperbarui hasil berulang kali,
    dan apakah riwayat perubahan perlu disimpan? Untuk persentase
    Hasil, apakah rumusnya jumlah tugas berstatus *Hafal* dibagi
    seluruh tugas hafalan yang berlaku?
17. **Laporan Word:** Laporan apa saja yang wajib tersedia pada
    tahap awal, siapa yang boleh mengunduhnya, dan apakah perlu kop,
    tanda tangan, atau format contoh? Apakah laporan Daerah perlu
    rincian per generus atau cukup rekap per wilayah dan kegiatan?
18. **Server dan PWA:** Apakah server, domain, sertifikat HTTPS,
    layanan email, dan pencadangan sudah tersedia? Perangkat dan
    browser apa yang harus didukung, terutama untuk instalasi PWA
    dan pemindaian kamera?
19. **Privasi dan retensi:** Siapa yang boleh melihat nomor telepon
    orang tua dan alasan izin? Berapa lama data dan riwayat perlu
    disimpan, terutama untuk generus yang sudah keluar?

## Langkah berikut

- **DEPLOY VERCEL (uji coba) — kode SIAP, butuh 2 hal dari pemilik
  (2026-11-21 ~07:30 WIB, disiapkan Muse tanpa Codex):** adaptasi
  serverless sudah dibuat + dites (lihat `docs/DEPLOY-VERCEL.md`).
  Yang berubah di repo: `server/api/index.js` (baru, entri serverless),
  `server/vercel.json` (baru, rewrite `/api/*` + `/` → `/api/index`),
  `server/index.js` (listen hanya bila dijalankan langsung + ekspor
  handler; `TRUST_PROXY` + `APP_URL` baru — tanpa ini POST dari browser
  di Vercel ditolak 403 karena TLS berakhir di edge), `.env.example`
  (dua var baru). Verifikasi: S1 11/11, S3 11/11, S4 8/8, S5 7/7,
  S6 7/7, S7 6/6, S8 8/8, S9 10/10, S10 16/16 lulus; simulasi
  serverless (require handler, TRUST_PROXY=1): GET / → 302,
  POST /api/login → 401 (bukan 403). Yang MASIH BUTUH PEMILIK:
  (1) akun Neon gratis (tanpa kartu) + connection string pooled;
  (2) akses Vercel — konektor Vercel di Muse belum terhubung
  (`auth_status: not_connected`), atau buat project lewat dashboard
  (Root Directory `server`, env: DATABASE_URL, SESSION_SECRET baru,
  TRUST_PROXY=1, APP_URL). Setelah itu: migrasi + seed ke Neon,
  lalu verifikasi login. Login Google dilewati dulu untuk uji coba.
  File ini BELUM di-push ke GitHub (push terakhir commit `827f74fb`).
- Sesi 11 review Codex SELESAI (2026-11-21 ~09:45 WIB) — daftar
  ada di STATE.md bagian "Yang sedang dikerjakan". Perbaikan temuan
  review DIPERINTAHKAN pemilik 2026-11-21 ~09:30 WIB ("semua
  harus jadi hari ini") — lihat "Status sekarang" (Sesi 12).
  Sesi 13 (lengkapi semua, astra xhigh) HAMPIR SELESAI: 13A SELESAI
  (M7/M8/M9), 13B SELESAI (M5+D9), 13C SELESAI (D3+R3), 13D SELESAI
  (M4+R4+D2), 13E SELESAI (M10), 13G SELESAI (audit R + rate limit
  reset), 13F SELESAI (tampilan, 2026-11-21 ~13:33 WIB). TERSISA:
  13H MVC (refactor server/index.js 5.000+ baris) + M11 deploy
  (butuh Neon + Vercel dari pemilik).
  Setelah semua selesai: tanya pemilik "apa lagi yang harus
  ditambah" (daftar pertanyaan dibuat di laporan akhir Sesi 13).
- Jangan push ke GitHub dari VM — repo `RoisChakim/gensa` di-push
  pemilik sendiri (konektor GitHub ditolak 403 saat membuat repo).
  Subagent Sesi 12 JUGA dilarang push — parent yang push.
- Aturan dari pemilik: SETIAP sebelum prompt ke Codex, kabari
  pemilik dulu. Sesi 1 ini dijalankan atas jadwal yang pemilik
  buat sendiri (limit kembali ~23:56 WIB).

## Catatan / keputusan pengguna

- Palet: krem hangat `#F6F1E9`, coklat `#8A5A33`, sage `#5F7A57/#7C9A6E`.
  Tanpa latar gelap, tanpa neon.
- Peran Daerah baca-saja masih tafsiran, belum dikonfirmasi.
- Struktur kelas pra remaja/remaja A–C, usia nikah A–B masih tebakan.
- Jangan masukkan rahasia ke kode/repo.
