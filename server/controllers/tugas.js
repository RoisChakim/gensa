'use strict';

const db = require('../db');
const { fail, sendJson } = require('../middleware/errors');
const { requiredString, materiPositiveId, parseTugasFilters } = require('../middleware/validate');
const { generusScopeWhere, tugasScopeWhere } = require('../models/scope');
const {
  readMateriBody, listKategoriMateriRows, getMateriTugas, ambilPenilaian,
} = require('../models/penilaian');

const TIPE_NILAI_VALID = ['hafal_belum', 'bisa_tidak'];

function slugifyKategori(nama) {
  const base = nama
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return base || 'kategori';
}

function parseTipeNilai(value, required) {
  if (value === undefined) {
    if (required) fail(400, 'Tipe nilai wajib diisi.');
    return undefined;
  }
  if (!TIPE_NILAI_VALID.includes(value)) {
    fail(400, 'Tipe nilai harus hafal_belum atau bisa_tidak.');
  }
  return value;
}

function parseUrutan(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = typeof value === 'string' && /^\d+$/.test(value.trim())
    ? Number(value.trim())
    : value;
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 9999) {
    fail(400, 'Urutan harus berupa bilangan bulat 0–9999.');
  }
  return parsed;
}

async function listKategoriMateri(res, auth) {
  if (!['admin', 'daerah', 'desa', 'kelompok'].includes(auth.user.role)) {
    fail(403, 'Anda tidak memiliki akses.');
  }
  const kategori = await listKategoriMateriRows(db);
  res.setHeader('Cache-Control', 'no-store');
  sendJson(res, 200, { kategori });
}

async function createKategoriMateri(req, res, auth) {
  if (auth.user.role !== 'admin') {
    fail(403, 'Hanya Admin yang dapat mengelola kategori materi.');
  }
  const body = await readMateriBody(req);
  if (Object.keys(body).some((key) => !['nama', 'tipe_nilai', 'urutan'].includes(key))) {
    fail(400, 'Ada field yang tidak diizinkan.');
  }
  const nama = requiredString(body.nama, 'Nama kategori', 100);
  const tipeNilai = parseTipeNilai(body.tipe_nilai ?? 'bisa_tidak', true);
  const urutanInput = parseUrutan(body.urutan);

  const client = await db.getClient();
  let kategori;
  try {
    await client.query('BEGIN');

    const dup = await client.query(
      'SELECT id FROM kategori_materi WHERE lower(btrim(nama)) = lower(btrim($1)) LIMIT 1',
      [nama]
    );
    if (dup.rows.length) {
      fail(409, 'Nama kategori sudah digunakan.');
    }

    let urutan = urutanInput;
    if (urutan === undefined) {
      const maxRes = await client.query(
        'SELECT COALESCE(MAX(urutan), 0)::integer + 1 AS next_urutan FROM kategori_materi'
      );
      urutan = Math.min(9999, maxRes.rows[0].next_urutan);
    }

    const baseSlug = slugifyKategori(nama);
    let kode = baseSlug;
    for (let suffix = 2; suffix <= 1000; suffix += 1) {
      const exists = await client.query(
        'SELECT 1 FROM kategori_materi WHERE kode = $1 LIMIT 1',
        [kode]
      );
      if (!exists.rows.length) break;
      kode = `${baseSlug.slice(0, 52)}_${suffix}`;
    }

    const result = await client.query(
      `INSERT INTO kategori_materi (kode, nama, tipe_nilai, urutan)
       VALUES ($1, $2, $3, $4)
       RETURNING id, kode, nama, tipe_nilai, urutan, created_at, updated_at`,
      [kode, nama, tipeNilai, urutan]
    );
    kategori = result.rows[0];
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') {
      fail(409, 'Nama atau kode kategori sudah digunakan.');
    }
    throw error;
  } finally {
    client.release();
  }

  res.setHeader('Cache-Control', 'no-store');
  sendJson(res, 201, { kategori });
}

async function updateKategoriMateri(req, res, auth, rawId) {
  if (auth.user.role !== 'admin') {
    fail(403, 'Hanya Admin yang dapat mengelola kategori materi.');
  }
  const id = materiPositiveId(rawId, 'ID kategori');
  const body = await readMateriBody(req);
  if (Object.keys(body).some((key) => !['nama', 'tipe_nilai', 'urutan'].includes(key))) {
    fail(400, 'Ada field yang tidak diizinkan.');
  }

  const hasNama = Object.hasOwn(body, 'nama');
  const hasTipe = Object.hasOwn(body, 'tipe_nilai');
  const hasUrutan = Object.hasOwn(body, 'urutan');

  if (!hasNama && !hasTipe && !hasUrutan) {
    fail(400, 'Tidak ada perubahan yang dikirim.');
  }

  const nama = hasNama ? requiredString(body.nama, 'Nama kategori', 100) : undefined;
  const tipeNilai = hasTipe ? parseTipeNilai(body.tipe_nilai, true) : undefined;
  const urutan = hasUrutan ? parseUrutan(body.urutan) : undefined;

  const client = await db.getClient();
  let kategori;
  try {
    await client.query('BEGIN');

    const currentRes = await client.query(
      'SELECT * FROM kategori_materi WHERE id = $1 FOR UPDATE',
      [id]
    );
    const current = currentRes.rows[0];
    if (!current) {
      fail(404, 'Kategori materi tidak ditemukan.');
    }

    const nextNama = nama !== undefined ? nama : current.nama;
    const nextTipe = tipeNilai !== undefined ? tipeNilai : current.tipe_nilai;
    const nextUrutan = urutan !== undefined ? urutan : current.urutan;

    if (nama !== undefined) {
      const dup = await client.query(
        'SELECT id FROM kategori_materi WHERE lower(btrim(nama)) = lower(btrim($1)) AND id <> $2 LIMIT 1',
        [nextNama, id]
      );
      if (dup.rows.length) {
        fail(409, 'Nama kategori sudah digunakan.');
      }
    }

    if (nextTipe !== current.tipe_nilai) {
      const usedScore = await client.query(
        `SELECT 1
           FROM penilaian p
           JOIN tugas t ON t.id = p.tugas_id
          WHERE t.kategori = $1
          LIMIT 1`,
        [current.kode]
      );
      if (usedScore.rows.length) {
        fail(409, 'Tipe nilai tidak bisa diubah karena kategori sudah memiliki penilaian.');
      }
    }

    const result = await client.query(
      `UPDATE kategori_materi
          SET nama = $1,
              tipe_nilai = $2,
              urutan = $3,
              updated_at = now()
        WHERE id = $4
        RETURNING id, kode, nama, tipe_nilai, urutan, created_at, updated_at`,
      [nextNama, nextTipe, nextUrutan, id]
    );
    kategori = result.rows[0];
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') {
      fail(409, 'Nama kategori sudah digunakan.');
    }
    throw error;
  } finally {
    client.release();
  }

  res.setHeader('Cache-Control', 'no-store');
  sendJson(res, 200, { kategori });
}

async function deleteKategoriMateri(res, auth, rawId) {
  if (auth.user.role !== 'admin') {
    fail(403, 'Hanya Admin yang dapat mengelola kategori materi.');
  }
  const id = materiPositiveId(rawId, 'ID kategori');

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const currentRes = await client.query(
      'SELECT * FROM kategori_materi WHERE id = $1 FOR UPDATE',
      [id]
    );
    const current = currentRes.rows[0];
    if (!current) {
      fail(404, 'Kategori materi tidak ditemukan.');
    }

    const usedTugas = await client.query(
      'SELECT 1 FROM tugas WHERE kategori = $1 LIMIT 1',
      [current.kode]
    );
    if (usedTugas.rows.length) {
      fail(409, 'Kategori tidak bisa dihapus karena masih dipakai oleh tugas.');
    }

    await client.query('DELETE FROM kategori_materi WHERE id = $1', [id]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23503') {
      fail(409, 'Kategori tidak bisa dihapus karena masih dipakai oleh tugas.');
    }
    throw error;
  } finally {
    client.release();
  }

  sendJson(res, 200, { ok: true });
}

async function createTugas(req, res, auth) {
  const role = auth.user.role;
  if (role !== 'admin' && role !== 'kelompok') {
    fail(403, 'Anda tidak memiliki akses.');
  }

  const body = await readMateriBody(req);

  const judul = requiredString(body.judul, 'Judul tugas', 255);
  if (typeof body.kategori !== 'string' || !/^[a-z0-9_]{1,60}$/.test(body.kategori)) {
    fail(400, 'Kategori tugas tidak valid.');
  }

  const kelompokId = role === 'kelompok'
    ? materiPositiveId(auth.user.kelompok_id, 'ID kelompok')
    : body.kelompok_id == null || body.kelompok_id === ''
      ? null
      : materiPositiveId(body.kelompok_id, 'ID kelompok');

  const kelasId = Object.hasOwn(body, 'kelas_id')
    ? materiPositiveId(body.kelas_id, 'ID kelas')
    : null;

  const hasTahun = Object.hasOwn(body, 'tahun_ajaran');
  const tahunAjaran = hasTahun ? body.tahun_ajaran : null;

  if (
    hasTahun &&
    (!Number.isInteger(tahunAjaran) || tahunAjaran < 2000 || tahunAjaran > 2100)
  ) {
    fail(400, 'Tahun ajaran harus berupa bilangan bulat 2000–2100.');
  }

  let tugas;
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    const kategoriRes = await client.query(
      'SELECT kode FROM kategori_materi WHERE kode = $1 FOR KEY SHARE',
      [body.kategori]
    );
    if (!kategoriRes.rows.length) {
      fail(400, 'Kategori tugas tidak valid.');
    }

    if (kelompokId !== null) {
      const kelompok = await client.query(
        'SELECT id FROM kelompok WHERE id = $1 FOR KEY SHARE',
        [kelompokId]
      );
      if (!kelompok.rows.length) fail(400, 'Kelompok tidak ditemukan.');
    }

    if (kelasId !== null) {
      const kelas = await client.query(
        'SELECT id FROM kelas WHERE id = $1 FOR KEY SHARE',
        [kelasId]
      );
      if (!kelas.rows.length) fail(400, 'Kelas tidak ditemukan.');
    }

    const result = await client.query(
      `INSERT INTO tugas
         (judul, kategori, kelompok_id, dibuat_oleh, kelas_id, tahun_ajaran)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [judul, body.kategori, kelompokId, auth.user.id, kelasId, tahunAjaran]
    );

    tugas = result.rows[0];
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  res.setHeader('Cache-Control', 'no-store');
  sendJson(res, 201, { tugas });
}


// listTugas — diubah Sesi 13A: baca filter kelas_id/tahun_ajaran/kategori dari query.

// Filter tugas dari query (?kelas_id, ?tahun_ajaran, ?kategori) — dipakai
// listTugas dan listPenilaian (M9, Sesi 13A).

async function listTugas(req, res, auth) {
  const filters = parseTugasFilters(req);
  const tugas = await getMateriTugas(db, auth, filters);

  res.setHeader('Cache-Control', 'no-store');
  sendJson(res, 200, { tugas });
}

async function deleteTugas(req, res, auth, rawId) {
  if (auth.user.role !== 'kelompok' && auth.user.role !== 'admin') {
    fail(403, 'Hanya kelompok dan Admin yang bisa menghapus tugas.');
  }

  const id = materiPositiveId(rawId, 'Tugas');
  const scope = tugasScopeWhere(auth);
  const values = [...scope.values, id];
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    const result = await client.query(
      `SELECT t.*
       FROM tugas t
       WHERE (${scope.sql}) AND t.id = $${values.length}
       FOR UPDATE OF t`,
      values
    );

    const tugas = result.rows[0];

    if (!tugas) {
      fail(404, 'Tugas tidak ditemukan.');
    }

    if (
      auth.user.role !== 'admin' &&
      (
        tugas.kelompok_id === null ||
        Number(tugas.kelompok_id) !== Number(auth.user.kelompok_id)
      )
    ) {
      fail(403, 'Anda tidak boleh menghapus tugas ini.');
    }

    const existing = await client.query(
      'SELECT id FROM penilaian WHERE tugas_id = $1 LIMIT 1',
      [id]
    );

    if (existing.rows.length) {
      fail(409, 'Tugas sudah memiliki penilaian.');
    }

    await client.query('DELETE FROM tugas WHERE id = $1', [id]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');

    if (error.code === '23503') {
      fail(409, 'Tugas sudah memiliki penilaian.');
    }

    throw error;
  } finally {
    client.release();
  }

  sendJson(res, 200, { ok: true });
}

async function savePenilaian(req, res, auth) {
  if (auth.user.role !== 'kelompok' && auth.user.role !== 'admin') {
    fail(403, 'Hanya pengurus kelompok dan Admin yang bisa memberi nilai.');
  }

  const body = await readMateriBody(req);
  const generusId = materiPositiveId(body.generus_id, 'Generus');
  const tugasId = materiPositiveId(body.tugas_id, 'Tugas');

  if (body.nilai == null || body.nilai === '') {
    fail(400, 'Nilai wajib diisi.');
  }

  const generusScope = generusScopeWhere(auth);
  const tugasScope = tugasScopeWhere(auth);
  const generusValues = [...generusScope.values, generusId];
  const tugasValues = [...tugasScope.values, tugasId];
  const client = await db.getClient();
  let penilaian;

  try {
    await client.query('BEGIN');

    const generusResult = await client.query(
      `SELECT g.id
       FROM generus g
       JOIN kelompok k ON k.id = g.kelompok_id
       WHERE (${generusScope.sql})
         AND g.id = $${generusValues.length}
         AND g.status = 'approved'
       FOR SHARE OF g, k`,
      generusValues
    );

    if (!generusResult.rows.length) {
      fail(404, 'Generus tidak ditemukan.');
    }

    // Kunci bersama mencegah tugas dihapus selama penilaian disimpan.
    const tugasResult = await client.query(
      `SELECT t.*, km.tipe_nilai AS kategori_tipe_nilai
       FROM tugas t
       LEFT JOIN kategori_materi km ON km.kode = t.kategori
       WHERE (${tugasScope.sql}) AND t.id = $${tugasValues.length}
       FOR SHARE OF t`,
      tugasValues
    );

    const tugas = tugasResult.rows[0];

    if (!tugas) {
      fail(404, 'Tugas tidak ditemukan.');
    }

    const allowedValues =
      tugas.kategori_tipe_nilai === 'hafal_belum'
        ? ['hafal', 'belum']
        : ['bisa', 'tidak'];

    if (!allowedValues.includes(body.nilai)) {
      fail(400, 'Nilai tidak sesuai dengan kategori tugas.');
    }

    const existingResult = await client.query(
      `SELECT *
       FROM penilaian
       WHERE generus_id = $1 AND tugas_id = $2
       FOR UPDATE`,
      [generusId, tugasId]
    );

    const existing = existingResult.rows[0];

    if (!existing) {
      const result = await client.query(
        `INSERT INTO penilaian (
           generus_id, tugas_id, nilai, diubah_count, dicatat_oleh
         )
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [generusId, tugasId, body.nilai, 0, auth.user.id]
      );

      penilaian = result.rows[0];
    } else {
      if (existing.diubah_count >= 2 && auth.user.role !== 'admin') {
        fail(
          403,
          'Nilai sudah diubah 2 kali. Minta izin Admin untuk mengubah lagi.'
        );
      }

      const diubahCount =
        auth.user.role === 'admin'
          ? existing.diubah_count
          : existing.diubah_count + 1;
      const diubahOlehAdmin = auth.user.role === 'admin';

      const result = await client.query(
        `UPDATE penilaian
         SET nilai = $1,
             diubah_count = $2,
             diubah_oleh_admin = $3,
             dicatat_oleh = $4,
             updated_at = now()
         WHERE id = $5
         RETURNING *`,
        [
          body.nilai,
          diubahCount,
          diubahOlehAdmin,
          auth.user.id,
          existing.id,
        ]
      );

      penilaian = result.rows[0];
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');

    if (error.code === '23505') {
      fail(409, 'Penilaian sudah ada. Muat ulang halaman.');
    }

    throw error;
  } finally {
    client.release();
  }

  sendJson(res, 200, { penilaian });
}

async function listPenilaian(req, res, auth) {
  sendJson(res, 200, await ambilPenilaian(req, auth));
}

module.exports = {
  listKategoriMateri, createKategoriMateri, updateKategoriMateri, deleteKategoriMateri,
  createTugas, listTugas, deleteTugas, savePenilaian, listPenilaian,
};
