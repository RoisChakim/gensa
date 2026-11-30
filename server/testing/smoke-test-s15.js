'use strict';

// Smoke test Sesi 15 — CRUD Wilayah (Daerah/Desa/Kelompok), Riwayat Kehadiran,
// Rate Limit Persisten di PostgreSQL, dan Perbaikan UI/SW.

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

function loadEnv() {
  let content;
  try {
    content = fs.readFileSync(path.resolve(process.cwd(), '.env'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || Object.hasOwn(process.env, match[1])) continue;
    let value = match[2];
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}

loadEnv();

const PORT = Number(process.env.PORT || 3101);
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@gensa.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const suffix = crypto.randomBytes(6).toString('hex');

let failures = 0;
let adminCookie;
let kelompokCookie;
let otherKelompokCookie;
let daerahId;
let daerahOriginalName;
let desaBaruId;
let kelompokBaruId;
let kelompokLainId;
let generusId;

async function request(method, url, body, cookie) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;

  const response = await fetch(`${BASE}${url}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    redirect: 'manual',
  });

  const text = await response.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    // non-JSON
  }
  const setCookie = response.headers.get('set-cookie');
  return { response, data, text, cookie: setCookie ? setCookie.split(';')[0] : null };
}

async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL: ${name} — ${error.message}`);
  }
}

async function queryDb(sql, params = []) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return await client.query(sql, params);
  } finally {
    await client.end();
  }
}

async function createAndLogin(role, scope) {
  const email = `${role}-s15-${suffix}-${Math.floor(Math.random() * 100000)}@tes.gensa.local`;
  const created = await request('POST', '/api/users', { email, role, ...scope }, adminCookie);
  assert.equal(created.response.status, 201);
  const login = await request('POST', '/api/login', { email, password: created.data.initial_password });
  assert.equal(login.response.status, 200);
  const newPassword = `S15${crypto.randomBytes(12).toString('hex')}`;
  const changed = await request('POST', '/api/change-password', {
    old_password: created.data.initial_password,
    new_password: newPassword,
  }, login.cookie);
  assert.equal(changed.response.status, 200);
  return { cookie: login.cookie, user: created.data.user };
}

async function main() {
  try {
    await check('Admin login dan menuntaskan ganti password awal', async () => {
      const login = await request('POST', '/api/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
      assert.equal(login.response.status, 200);
      adminCookie = login.cookie;
      if (login.data.user.must_change_password) {
        const changed = await request('POST', '/api/change-password', {
          old_password: ADMIN_PASSWORD,
          new_password: ADMIN_PASSWORD,
        }, adminCookie);
        assert.equal(changed.response.status, 200);
      }
    });

    await check('GET /api/wilayah mengembalikan daerah, desa, dan kelompok', async () => {
      const res = await request('GET', '/api/wilayah', undefined, adminCookie);
      assert.equal(res.response.status, 200);
      assert.ok(Array.isArray(res.data.daerah) && res.data.daerah.length >= 1);
      assert.ok(Array.isArray(res.data.desa) && res.data.desa.length >= 1);
      assert.ok(Array.isArray(res.data.kelompok) && res.data.kelompok.length >= 1);
      daerahId = res.data.daerah[0].id;
      daerahOriginalName = res.data.daerah[0].nama;
    });

    await check('Admin dapat mengubah nama Daerah lalu mengembalikannya', async () => {
      const namaBaru = `Daerah Uji ${suffix}`;
      const upd = await request('PATCH', `/api/daerah/${daerahId}`, { nama: namaBaru }, adminCookie);
      assert.equal(upd.response.status, 200);
      assert.equal(upd.data.daerah.nama, namaBaru);

      const restore = await request('PATCH', `/api/daerah/${daerahId}`, { nama: daerahOriginalName }, adminCookie);
      assert.equal(restore.response.status, 200);
    });

    await check('Admin dapat tambah, ubah, dan hapus Desa (termasuk cegah duplikat 409 & hapus terpakai 409)', async () => {
      const created = await request('POST', '/api/desa', { nama: `Desa S15 ${suffix}`, daerah_id: daerahId }, adminCookie);
      assert.equal(created.response.status, 201);
      desaBaruId = created.data.desa.id;

      const dup = await request('POST', '/api/desa', { nama: `Desa S15 ${suffix}`, daerah_id: daerahId }, adminCookie);
      assert.equal(dup.response.status, 409);

      const renamed = await request('PATCH', `/api/desa/${desaBaruId}`, { nama: `Desa S15 Ubah ${suffix}` }, adminCookie);
      assert.equal(renamed.response.status, 200);
      assert.equal(renamed.data.desa.nama, `Desa S15 Ubah ${suffix}`);

      const tempDesa = await request('POST', '/api/desa', { nama: `Desa Hapus ${suffix}`, daerah_id: daerahId }, adminCookie);
      assert.equal(tempDesa.response.status, 201);
      const del = await request('DELETE', `/api/desa/${tempDesa.data.desa.id}`, undefined, adminCookie);
      assert.equal(del.response.status, 200);
    });

    await check('Admin dapat tambah, ubah, dan hapus Kelompok; kelompok/desa terpakai ditolak 409', async () => {
      const k1 = await request('POST', '/api/kelompok', { nama: `Kelompok S15 A ${suffix}`, desa_id: desaBaruId }, adminCookie);
      assert.equal(k1.response.status, 201);
      kelompokBaruId = k1.data.kelompok.id;

      const renamed = await request('PATCH', `/api/kelompok/${kelompokBaruId}`, { nama: `Kelompok S15 A Baru ${suffix}` }, adminCookie);
      assert.equal(renamed.response.status, 200);
      assert.equal(renamed.data.kelompok.nama, `Kelompok S15 A Baru ${suffix}`);

      const k2 = await request('POST', '/api/kelompok', { nama: `Kelompok S15 B ${suffix}`, desa_id: desaBaruId }, adminCookie);
      assert.equal(k2.response.status, 201);
      kelompokLainId = k2.data.kelompok.id;

      const kHapus = await request('POST', '/api/kelompok', { nama: `Kelompok Hapus ${suffix}`, desa_id: desaBaruId }, adminCookie);
      assert.equal(kHapus.response.status, 201);
      const delK = await request('DELETE', `/api/kelompok/${kHapus.data.kelompok.id}`, undefined, adminCookie);
      assert.equal(delK.response.status, 200);

      // Desa masih punya kelompok -> 409
      const delDesaDipakai = await request('DELETE', `/api/desa/${desaBaruId}`, undefined, adminCookie);
      assert.equal(delDesaDipakai.response.status, 409);
    });

    await check('Non-admin (Kelompok) ditolak 403 saat mengubah/menghapus wilayah', async () => {
      const acc1 = await createAndLogin('kelompok', { kelompok_id: kelompokBaruId });
      kelompokCookie = acc1.cookie;
      const acc2 = await createAndLogin('kelompok', { kelompok_id: kelompokLainId });
      otherKelompokCookie = acc2.cookie;

      assert.equal((await request('PATCH', `/api/daerah/${daerahId}`, { nama: 'X' }, kelompokCookie)).response.status, 403);
      assert.equal((await request('POST', '/api/desa', { nama: 'X', daerah_id: daerahId }, kelompokCookie)).response.status, 403);
      assert.equal((await request('PATCH', `/api/desa/${desaBaruId}`, { nama: 'X' }, kelompokCookie)).response.status, 403);
      assert.equal((await request('DELETE', `/api/desa/${desaBaruId}`, undefined, kelompokCookie)).response.status, 403);
      assert.equal((await request('POST', '/api/kelompok', { nama: 'X', desa_id: desaBaruId }, kelompokCookie)).response.status, 403);
      assert.equal((await request('PATCH', `/api/kelompok/${kelompokBaruId}`, { nama: 'X' }, kelompokCookie)).response.status, 403);
      assert.equal((await request('DELETE', `/api/kelompok/${kelompokBaruId}`, undefined, kelompokCookie)).response.status, 403);

      // Kelompok masih dipakai oleh akun -> Admin tidak bisa hapus (409)
      assert.equal((await request('DELETE', `/api/kelompok/${kelompokBaruId}`, undefined, adminCookie)).response.status, 409);
    });

    await check('Riwayat kehadiran per generus tampil sesuai lingkup dan terisolasi antar kelompok', async () => {
      const gen = await request('POST', '/api/generus', {
        nama: `Generus S15 ${suffix}`,
        tanggal_lahir: '2014-06-15',
        kelas_sekolah: 'Kelas 5',
        tingkat: 'sd',
        jenis_kelamin: 'laki-laki',
        ortu_nama: 'Ayah S15',
        ortu_hubungan: 'Ayah',
        ortu_hp: '081234567899',
      }, kelompokCookie);
      assert.equal(gen.response.status, 201);
      generusId = gen.data.generus.id;

      const app = await request('POST', `/api/generus/${generusId}/approve`, {}, adminCookie);
      assert.equal(app.response.status, 200);
      const qrToken = app.data.generus.qr_token;

      const today = new Date().toISOString().slice(0, 10);
      const pert = await request('POST', '/api/pertemuan', {
        tingkat: 'kelompok',
        kelompok_id: kelompokBaruId,
        jenjang: ['caberawit'],
        tanggal: today,
        pengingat_jam: 2,
      }, kelompokCookie);
      assert.equal(pert.response.status, 201);

      const absen = await request('POST', `/api/pertemuan/${pert.data.pertemuan.id}/absen`, {
        kode: qrToken,
      }, kelompokCookie);
      assert.ok([200, 201].includes(absen.response.status));

      const riwayat = await request('GET', `/api/generus/${generusId}/riwayat-kehadiran`, undefined, kelompokCookie);
      assert.equal(riwayat.response.status, 200);
      assert.equal(riwayat.data.riwayat.length, 1);
      assert.equal(riwayat.data.riwayat[0].status, 'hadir');

      const riwayatLain = await request('GET', `/api/generus/${generusId}/riwayat-kehadiran`, undefined, otherKelompokCookie);
      assert.equal(riwayatLain.response.status, 404);
    });

    await check('Admin dapat menghapus akun ber-riwayat, sesi terputus, dan email sama bisa dibuat ulang', async () => {
      const meAdmin = await request('GET', '/api/me', undefined, adminCookie);
      const adminId = meAdmin.data.user.id;
      const selfDel = await request('DELETE', `/api/users/${adminId}`, undefined, adminCookie);
      assert.equal(selfDel.response.status, 409);

      const meKelompok = await request('GET', '/api/me', undefined, kelompokCookie);
      const targetUser = meKelompok.data.user;

      // Non-admin ditolak 403
      const forbiddenDel = await request('DELETE', `/api/users/${targetUser.id}`, undefined, otherKelompokCookie);
      assert.equal(forbiddenDel.response.status, 403);

      // Admin hapus akun kelompok yang sudah membuat generus + pertemuan + absensi
      const del = await request('DELETE', `/api/users/${targetUser.id}`, undefined, adminCookie);
      assert.equal(del.response.status, 200);
      assert.equal(del.data.ok, true);

      // Sesi lama langsung ditolak 401
      const oldSession = await request('GET', '/api/me', undefined, kelompokCookie);
      assert.equal(oldSession.response.status, 401);

      // Data generus & riwayat kehadiran tetap utuh
      const riwayatAfter = await request('GET', `/api/generus/${generusId}/riwayat-kehadiran`, undefined, adminCookie);
      assert.equal(riwayatAfter.response.status, 200);
      assert.equal(riwayatAfter.data.riwayat.length, 1);

      // Email yang sama bisa dibuat ulang oleh Admin seperti email baru
      const recreated = await request('POST', '/api/users', {
        email: targetUser.email,
        role: 'kelompok',
        kelompok_id: kelompokBaruId,
      }, adminCookie);
      assert.equal(recreated.response.status, 201);
      assert.equal(recreated.data.user.email, targetUser.email);
      assert.equal(typeof recreated.data.initial_password, 'string');
      assert.equal(recreated.data.email_terkirim, false);

      // Bisa login kembali dengan password sementara baru
      const relogin = await request('POST', '/api/login', {
        email: targetUser.email,
        password: recreated.data.initial_password,
      });
      assert.equal(relogin.response.status, 200);
    });

    await check('Rate limit tersimpan persisten di tabel PostgreSQL rate_limits', async () => {
      const badEmail = `gagal-s15-${suffix}@tes.gensa.local`;
      const failLogin = await request('POST', '/api/login', { email: badEmail, password: 'salahpassword' });
      assert.equal(failLogin.response.status, 401);

      const dbRow = await queryDb('SELECT count FROM rate_limits WHERE key = $1', [`login:${badEmail}`]);
      assert.equal(dbRow.rowCount, 1);
      assert.equal(dbRow.rows[0].count, 1);
    });

    await check('Admin dapat CRUD kategori materi, non-admin 403, dan validasi nilai sesuai tipe kategori', async () => {
      const list = await request('GET', '/api/kategori-materi', undefined, adminCookie);
      assert.equal(list.response.status, 200);
      assert.ok(Array.isArray(list.data.kategori));
      assert.ok(list.data.kategori.some((k) => k.kode === 'doa_surat' && k.tipe_nilai === 'hafal_belum'));
      assert.ok(list.data.kategori.some((k) => k.kode === 'makna_pegon' && k.tipe_nilai === 'bisa_tidak'));
      assert.ok(list.data.kategori.some((k) => k.kode === 'praktik_solat' && k.tipe_nilai === 'bisa_tidak'));

      const namaKat = `Tajwid S15 ${suffix}`;
      const created = await request('POST', '/api/kategori-materi', {
        nama: namaKat,
        tipe_nilai: 'bisa_tidak',
      }, adminCookie);
      assert.equal(created.response.status, 201);
      const kat = created.data.kategori;
      assert.equal(kat.nama, namaKat);
      assert.equal(kat.tipe_nilai, 'bisa_tidak');

      // Duplikat nama (case-insensitive) ditolak 409
      const dup = await request('POST', '/api/kategori-materi', {
        nama: namaKat.toUpperCase(),
        tipe_nilai: 'bisa_tidak',
      }, adminCookie);
      assert.equal(dup.response.status, 409);

      // Non-admin ditolak 403
      assert.equal((await request('POST', '/api/kategori-materi', { nama: 'Ilegal', tipe_nilai: 'bisa_tidak' }, otherKelompokCookie)).response.status, 403);
      assert.equal((await request('PATCH', `/api/kategori-materi/${kat.id}`, { nama: 'Ilegal' }, otherKelompokCookie)).response.status, 403);
      assert.equal((await request('DELETE', `/api/kategori-materi/${kat.id}`, undefined, otherKelompokCookie)).response.status, 403);

      // Ubah nama & tipe nilai sebelum ada penilaian
      const namaUbah = `Tajwid Hafalan ${suffix}`;
      const updated = await request('PATCH', `/api/kategori-materi/${kat.id}`, {
        nama: namaUbah,
        tipe_nilai: 'hafal_belum',
      }, adminCookie);
      assert.equal(updated.response.status, 200);
      assert.equal(updated.data.kategori.nama, namaUbah);
      assert.equal(updated.data.kategori.tipe_nilai, 'hafal_belum');

      // Buat tugas di kategori baru
      const tugas = await request('POST', '/api/tugas', {
        judul: `Hukum Nun Mati ${suffix}`,
        kategori: kat.kode,
      }, adminCookie);
      assert.equal(tugas.response.status, 201);
      const tugasId = tugas.data.tugas.id;

      // Kategori yang masih dipakai tugas tidak bisa dihapus (409)
      const delInUse = await request('DELETE', `/api/kategori-materi/${kat.id}`, undefined, adminCookie);
      assert.equal(delInUse.response.status, 409);

      // Nilai harus cocok dengan tipe_nilai kategori ('hafal_belum')
      const badNilai = await request('POST', '/api/penilaian', {
        generus_id: generusId,
        tugas_id: tugasId,
        nilai: 'bisa',
      }, adminCookie);
      assert.equal(badNilai.response.status, 400);

      const okNilai = await request('POST', '/api/penilaian', {
        generus_id: generusId,
        tugas_id: tugasId,
        nilai: 'hafal',
      }, adminCookie);
      assert.equal(okNilai.response.status, 200);

      // Ubah tipe_nilai ditolak 409 setelah ada penilaian
      const lockTipe = await request('PATCH', `/api/kategori-materi/${kat.id}`, {
        tipe_nilai: 'bisa_tidak',
      }, adminCookie);
      assert.equal(lockTipe.response.status, 409);

      // Kategori baru tanpa tugas dapat dihapus
      const tempKat = await request('POST', '/api/kategori-materi', {
        nama: `Kategori Hapus ${suffix}`,
        tipe_nilai: 'bisa_tidak',
      }, adminCookie);
      assert.equal(tempKat.response.status, 201);
      const delTemp = await request('DELETE', `/api/kategori-materi/${tempKat.data.kategori.id}`, undefined, adminCookie);
      assert.equal(delTemp.response.status, 200);
    });

    await check('Halaman UI memuat form Wilayah lengkap, Riwayat Kehadiran, tombol WA, CRUD Kategori Materi, dan Dashboard tanpa Jalan Pintas', async () => {
      const dashboard = await request('GET', '/dashboard.html', undefined, adminCookie);
      assert.equal(dashboard.response.status, 200);
      assert.ok(!dashboard.text.includes('Jalan Pintas'));
      assert.ok(!dashboard.text.includes('accountShortcut'));
      assert.ok(dashboard.text.includes('Generus x Kendel'));
      assert.ok(!dashboard.text.includes('GENSA'));

      const loginPage = await request('GET', '/login.html');
      assert.equal(loginPage.response.status, 200);
      assert.ok(loginPage.text.includes('Generus x Kendel'));
      assert.ok(!loginPage.text.includes('GENSA'));

      const materi = await request('GET', '/materi.html', undefined, adminCookie);
      assert.equal(materi.response.status, 200);
      assert.ok(materi.text.includes('kategori-section'));
      assert.ok(materi.text.includes('kategori-form'));
      assert.ok(materi.text.includes('kategori-edit-id'));
      assert.ok(materi.text.includes('kategori-tambah-btn'));
      assert.ok(materi.text.includes('kategori-ubah-btn'));
      assert.ok(materi.text.includes('kategori-hapus-btn'));

      const akun = await request('GET', '/akun.html', undefined, adminCookie);
      assert.equal(akun.response.status, 200);
      assert.ok(akun.text.includes('ubahDaerahForm'));
      assert.ok(akun.text.includes('desaForm'));
      assert.ok(akun.text.includes('ubahDesaBtn'));
      assert.ok(akun.text.includes('hapusDesaBtn'));
      assert.ok(akun.text.includes('kelompokForm'));
      assert.ok(akun.text.includes('ubahKelompokBtn'));
      assert.ok(akun.text.includes('hapusKelompokBtn'));
      assert.ok(akun.text.includes('showAccountModalBtn'));
      assert.ok(akun.text.includes('accountInfoModal'));

      const generus = await request('GET', '/generus.html', undefined, adminCookie);
      assert.equal(generus.response.status, 200);
      assert.ok(generus.text.includes('/riwayat-kehadiran'));
      assert.ok(generus.text.includes("sakit: 'Sakit'"));

      const jadwal = await request('GET', '/jadwal.html', undefined, adminCookie);
      assert.equal(jadwal.response.status, 200);
      assert.ok(!jadwal.text.includes('suai wilayah Anda.</p>'));
      assert.ok(jadwal.text.includes('Bagikan ke WhatsApp'));
      assert.ok(jadwal.text.includes('Salin pesan'));

      const laporan = await request('GET', '/laporan.html', undefined, adminCookie);
      assert.equal(laporan.response.status, 200);
      assert.ok(laporan.text.includes('bagikan-wa'));
      assert.ok(laporan.text.includes('salin-wa'));
    });
  } finally {
    console.log(failures === 0 ? 'Semua pemeriksaan S15 lulus.' : `S15 gagal: ${failures}`);
    process.exitCode = failures > 0 ? 1 : 0;
  }
}

main();
