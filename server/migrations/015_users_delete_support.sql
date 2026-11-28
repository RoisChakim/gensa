-- Dukungan hapus akun pengguna oleh Admin tanpa menghilangkan data riwayat
-- (generus, pertemuan, absensi, izin, tugas, penilaian, riwayat_kelas).
-- Sesi dan notifikasi milik akun dihapus otomatis (ON DELETE CASCADE),
-- sedangkan kolom jejak pembuat/pencatat diubah menjadi nullable + ON DELETE SET NULL.

DO $$
DECLARE
  rec RECORD;
  tbl_name TEXT;
  col_name TEXT;
  action_sql TEXT;
BEGIN
  FOR rec IN
    SELECT c.oid,
           c.conrelid,
           c.conname,
           a.attname AS column_name
    FROM pg_constraint c
    JOIN pg_attribute a
      ON a.attrelid = c.conrelid
     AND a.attnum = c.conkey[1]
    WHERE c.contype = 'f'
      AND c.confrelid = 'users'::regclass
      AND array_length(c.conkey, 1) = 1
  LOOP
    tbl_name := rec.conrelid::regclass::text;
    col_name := rec.column_name;

    IF tbl_name IN ('sessions', 'notifikasi') THEN
      action_sql := 'ON DELETE CASCADE';
    ELSE
      action_sql := 'ON DELETE SET NULL';
      EXECUTE format('ALTER TABLE %s ALTER COLUMN %I DROP NOT NULL', rec.conrelid::regclass, col_name);
    END IF;

    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', rec.conrelid::regclass, rec.conname);
    EXECUTE format(
      'ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES users(id) %s',
      rec.conrelid::regclass, rec.conname, col_name, action_sql
    );
  END LOOP;
END $$;
