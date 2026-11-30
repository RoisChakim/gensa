-- Kategori materi dinamis (CRUD oleh Admin) menggantikan enum kategori_tugas yang statis.
CREATE TABLE IF NOT EXISTS kategori_materi (
  id SERIAL PRIMARY KEY,
  kode TEXT NOT NULL UNIQUE CHECK (kode ~ '^[a-z0-9_]+$' AND length(kode) <= 60),
  nama TEXT NOT NULL UNIQUE CHECK (btrim(nama) <> '' AND length(btrim(nama)) <= 100),
  tipe_nilai TEXT NOT NULL DEFAULT 'bisa_tidak' CHECK (tipe_nilai IN ('hafal_belum', 'bisa_tidak')),
  urutan INTEGER NOT NULL DEFAULT 0 CHECK (urutan >= 0 AND urutan <= 9999),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO kategori_materi (kode, nama, tipe_nilai, urutan)
VALUES
  ('doa_surat', 'Doa & Surat', 'hafal_belum', 1),
  ('makna_pegon', 'Makna Pegon', 'bisa_tidak', 2),
  ('praktik_solat', 'Praktik Solat', 'bisa_tidak', 3)
ON CONFLICT (kode) DO NOTHING;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'tugas'
      AND column_name = 'kategori'
      AND udt_name = 'kategori_tugas'
  ) THEN
    ALTER TABLE tugas
      ALTER COLUMN kategori TYPE TEXT USING kategori::text;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'tugas_kategori_fkey'
      AND conrelid = 'tugas'::regclass
  ) THEN
    ALTER TABLE tugas
      ADD CONSTRAINT tugas_kategori_fkey
      FOREIGN KEY (kategori) REFERENCES kategori_materi(kode) ON UPDATE CASCADE;
  END IF;
END $$;
