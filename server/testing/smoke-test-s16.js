'use strict';

// Smoke test Sesi 16 — Audit & Hardening Keamanan (isolasi lingkup izin publik,
// isolasi absensi lintas kelompok, CSRF Sec-Fetch-Site/Referer, header keamanan,
// path traversal, mass-assignment, dan rate limit login/reset-confirm/change-password).

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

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
let kelACookie;
let kelBCookie;
let kelAId;
let kelBId;
let genA;
let genB;
let pertemuanDaerahId;

async function request(method, url, body, cookie, extraHeaders = {}) {
  const headers = { ...extraHeaders };
  if (body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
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

async function createAndLogin(role, scope) {
  const email = `${role}-s16-${suffix}-${Math.floor(Math.random() * 100000)}@tes.gensa.local`;
  const created = await request('POST', '/api/users', { email, role, ...scope }, adminCookie);
  assert.equal(created.response.status, 201);
  const login = await request('POST', '/api/login', { email, password: created.data.initial_password });
  assert.equal(login.response.status, 200);
  const newPassword = `S16${crypto.randomBytes(12).toString('hex')}`;
  const changed = await request('POST', '/api/change-password', {
    old_password: created.data.initial_password,
    new_password: newPassword,
  }, login.cookie);
  assert.equal(changed.response.status, 200);
  return { cookie: login.cookie, email, password: newPassword, user: created.data.user };
}

async function main() {
  try {
    await check('Persiapan akun Admin, dua kelompok, dua generus, dan pertemuan daerah', async () => {
      const login = await request('POST', '/api/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
      assert.equal(login.response.status, 200);
      adminCookie = login.cookie;
      if (login.data.user.must_change_password) {
        const ch = await request('POST', '/api/change-password', {
          old_password: ADMIN_PASSWORD,
          new_password: ADMIN_PASSWORD,
        }, adminCookie);
        assert.equal(ch.response.status, 200);
      }

      const wilayah = await request('GET', '/api/wilayah', undefined, adminCookie);
      assert.equal(wilayah.response.status, 200);
      assert.ok(wilayah.data.kelompok.length >= 2);
      kelAId = wilayah.data.kelompok[0].id;
      kelBId = wilayah.data.kelompok[1].id;

      kelACookie = (await createAndLogin('kelompok', { kelompok_id: kelAId })).cookie;
      kelBCookie = (await createAndLogin('kelompok', { kelompok_id: kelBId })).cookie;

      async function buatDanSetujui(cookie, nama) {
        const g = await request('POST', '/api/generus', {
          nama,
          tanggal_lahir: '2014-05-10',
          kelas_sekolah: 'Kelas 5',
          tingkat: 'sd',
          jenis_kelamin: 'laki-laki',
          ortu_nama: 'Wali Uji',
          ortu_hubungan: 'Ayah',
          ortu_hp: '081234567890',
        }, cookie);
        assert.equal(g.response.status, 201);
        const app = await request('POST', `/api/generus/${g.data.generus.id}/approve`, {}, adminCookie);
        assert.equal(app.response.status, 200);
        return app.data.generus;
      }

      genA = await buatDanSetujui(kelACookie, `Generus A ${suffix}`);
      genB = await buatDanSetujui(kelBCookie, `Generus B ${suffix}`);

      const besok = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const pert = await request('POST', '/api/pertemuan', {
        tingkat: 'daerah',
        jenjang: ['caberawit'],
        tanggal: besok,
      }, adminCookie);
      assert.equal(pert.response.status, 201);
      pertemuanDaerahId = pert.data.pertemuan.id;
    });

    await check('Isolasi link izin kelompok: tidak bisa verifikasi/kirim izin generus kelompok lain saat pertemuan daerah', async () => {
      const linkRes = await request('GET', `/api/kelompok/${kelAId}/link-izin`, undefined, kelACookie);
      assert.equal(linkRes.response.status, 200);
      const tokenA = new URL(linkRes.data.url, BASE).searchParams.get('t');
      assert.ok(tokenA);

      // Generus A lolos verifikasi di link Kelompok A
      const verA = await request('POST', `/api/izin/verifikasi?t=${tokenA}`, {
        kode: genA.kode_manual,
      });
      assert.equal(verA.response.status, 200);
      assert.equal(verA.data.generus.id, genA.id);

      // Generus B (kelompok lain) HARUS ditolak 404 pada verifikasi & kirim izin di link Kelompok A
      const verB = await request('POST', `/api/izin/verifikasi?t=${tokenA}`, {
        kode: genB.kode_manual,
      });
      assert.equal(verB.response.status, 404);

      const kirimB = await request('POST', `/api/izin?t=${tokenA}`, {
        generus_id: genB.id,
        alasan: 'sakit',
        kode: genB.kode_manual,
      });
      assert.equal(kirimB.response.status, 404);
    });

    await check('Isolasi absensi: GET /api/pertemuan/:id/absensi tidak membocorkan generus kelompok lain', async () => {
      const a1 = await request('POST', `/api/pertemuan/${pertemuanDaerahId}/absen`, { kode: genA.qr_token }, adminCookie);
      const a2 = await request('POST', `/api/pertemuan/${pertemuanDaerahId}/absen`, { kode: genB.qr_token }, adminCookie);
      assert.equal(a1.response.status, 200);
      assert.equal(a2.response.status, 200);

      const absAdmin = await request('GET', `/api/pertemuan/${pertemuanDaerahId}/absensi`, undefined, adminCookie);
      assert.equal(absAdmin.response.status, 200);
      assert.equal(absAdmin.data.absensi.length, 2);

      const absKelA = await request('GET', `/api/pertemuan/${pertemuanDaerahId}/absensi`, undefined, kelACookie);
      assert.equal(absKelA.response.status, 200);
      assert.equal(absKelA.data.absensi.length, 1);
      assert.equal(absKelA.data.absensi[0].generus_id, genA.id);

      const absKelB = await request('GET', `/api/pertemuan/${pertemuanDaerahId}/absensi`, undefined, kelBCookie);
      assert.equal(absKelB.response.status, 200);
      assert.equal(absKelB.data.absensi.length, 1);
      assert.equal(absKelB.data.absensi[0].generus_id, genB.id);
    });

    await check('CSRF: Origin, Referer, dan Sec-Fetch-Site lintas situs ditolak 403', async () => {
      const badOrigin = await request('POST', '/api/notifikasi/baca-semua', undefined, adminCookie, {
        Origin: 'https://evil.example',
      });
      assert.equal(badOrigin.response.status, 403);

      const badFetchSite = await request('POST', '/api/notifikasi/baca-semua', undefined, adminCookie, {
        'Sec-Fetch-Site': 'cross-site',
      });
      assert.equal(badFetchSite.response.status, 403);

      const badReferer = await request('POST', '/api/notifikasi/baca-semua', undefined, adminCookie, {
        Referer: 'https://evil.example/csrf.html',
      });
      assert.equal(badReferer.response.status, 403);
    });

    await check('Header keamanan (CSP, X-Frame-Options, nosniff, Permissions-Policy, QR SVG sandbox) dan path traversal', async () => {
      const html = await request('GET', '/login.html');
      assert.equal(html.response.status, 200);
      assert.equal(html.response.headers.get('x-frame-options'), 'DENY');
      assert.equal(html.response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(html.response.headers.get('referrer-policy'), 'no-referrer');
      assert.match(html.response.headers.get('content-security-policy') || '', /form-action 'self'/);
      assert.match(html.response.headers.get('permissions-policy') || '', /camera=\(self\)/);

      const api = await request('GET', '/api/me', undefined, adminCookie);
      assert.equal(api.response.headers.get('x-frame-options'), 'DENY');
      assert.equal(api.response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(api.response.headers.get('referrer-policy'), 'no-referrer');

      const qr = await request('GET', `/api/generus/${genA.id}/qr.svg`, undefined, adminCookie);
      assert.equal(qr.response.status, 200);
      assert.equal(qr.response.headers.get('content-security-policy'), "default-src 'none'; sandbox");
      assert.equal(qr.response.headers.get('x-frame-options'), 'DENY');

      const xlsx = await request('GET', '/api/nilai.xlsx', undefined, adminCookie);
      assert.equal(xlsx.response.status, 200);
      assert.equal(xlsx.response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(xlsx.response.headers.get('x-frame-options'), 'DENY');

      // Path traversal & file non-publik ditolak 404
      for (const badPath of ['/../.env', '/%2e%2e/.env', '/..%5cpackage.json', '/index.js', '/config.js']) {
        const res = await request('GET', badPath);
        assert.equal(res.response.status, 404, `Seharusnya 404 untuk ${badPath}`);
      }
    });

    await check('Mass-assignment pada kategori materi ditolak 400', async () => {
      const bad = await request('POST', '/api/kategori-materi', {
        nama: `Kat Extra ${suffix}`,
        tipe_nilai: 'bisa_tidak',
        kode: 'injeksi',
      }, adminCookie);
      assert.equal(bad.response.status, 400);
    });

    await check('Rate limit change-password, reset-password/confirm, dan password spraying per IP bekerja (429)', async () => {
      // 1) Change-password limit (10 gagal -> ke-11 ditolak 429)
      for (let i = 0; i < 10; i += 1) {
        const r = await request('POST', '/api/change-password', {
          old_password: 'SalahPassword123',
          new_password: 'PasswordBaru1234',
        }, kelACookie);
        assert.equal(r.response.status, 400);
      }
      const blockedCh = await request('POST', '/api/change-password', {
        old_password: 'SalahPassword123',
        new_password: 'PasswordBaru1234',
      }, kelACookie);
      assert.equal(blockedCh.response.status, 429);

      // 2) Reset-password/confirm limit (15 percobaan -> ke-16 ditolak 429)
      for (let i = 0; i < 15; i += 1) {
        const r = await request('POST', '/api/reset-password/confirm', {
          token: 'invalid.token',
          new_password: 'PasswordBaru1234',
        });
        assert.equal(r.response.status, 400);
      }
      const blockedReset = await request('POST', '/api/reset-password/confirm', {
        token: 'invalid.token',
        new_password: 'PasswordBaru1234',
      });
      assert.equal(blockedReset.response.status, 429);

      // 3) Password spraying lintas email dari 1 IP diblokir setelah 25 gagal (429)
      for (let i = 0; i < 25; i += 1) {
        const r = await request('POST', '/api/login', {
          email: `spray-${i}-${suffix}@tes.gensa.local`,
          password: 'WrongPassword1',
        });
        assert.equal(r.response.status, 401);
      }
      const blockedSpray = await request('POST', '/api/login', {
        email: `spray-final-${suffix}@tes.gensa.local`,
        password: 'WrongPassword1',
      });
      assert.equal(blockedSpray.response.status, 429);
    });
  } finally {
    console.log(failures === 0 ? 'Semua pemeriksaan keamanan S16 lulus.' : `S16 gagal: ${failures}`);
    process.exitCode = failures > 0 ? 1 : 0;
  }
}

main();
