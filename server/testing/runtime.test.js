'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { PNG } = require('pngjs');
const root = path.resolve(__dirname, '..');

test('Laporan WhatsApp uses displayed recap and excludes individual details', () => {
  const html = fs.readFileSync(path.join(root, 'public/laporan.html'), 'utf8');
  assert.match(html, /id="pesan" role="status"/);
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const link = { dataset: {} };
  const context = vm.createContext({
    info: {}, hasil: {}, rekap: {}, bagianRincian: {},
    tabelRincian: { replaceChildren() {} }, buatTabel() {},
    labelJenjang: {}, tanggalTampil: v => v, persen: v => v === null ? '-' : String(v),
    document: { getElementById: () => link },
    data: { periode: { dari: '2026-11-01', sampai: '2026-11-28' }, wilayah: 'Desa A & B',
      rekap: [{ kelompok: '<Kelompok>', desa: 'A & B', generus: 10, pertemuan: 2, rata_persen: 75 }],
      rincian: [{ nama: 'NAMA PRIBADI' }],
    },
  });
  vm.runInContext(script.slice(script.indexOf('function tampilkanHasil(data)'), script.indexOf('async function muatLaporan()')) + '\ntampilkanHasil(data);', context);
  const url = new URL(link.href);
  assert.equal(url.origin, 'https://wa.me');
  const text = url.searchParams.get('text');
  assert.match(text, /Desa A & B/);
  assert.match(text, /<Kelompok> \(A & B\): 10 generus, 2 pertemuan, rata-rata hadir 75%/);
  assert.doesNotMatch(text, /NAMA PRIBADI/);
  context.data.rekap = [];
  vm.runInContext('tampilkanHasil(data)', context);
  assert.match(new URL(link.href).searchParams.get('text'), /Belum ada data/);
});

test('Jadwal shares only upcoming meetings with safely encoded WhatsApp text', () => {
  const html = fs.readFileSync(path.join(root, 'public/jadwal.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  function element(tag, text) {
    return { tag, textContent: text, children: [],
      addEventListener() {},
      append(...children) { this.children.push(...children); },
      replaceChildren() { this.children = []; } };
  }
  const daftar = element('div');
  const context = vm.createContext({
    daftar, document: { createElement: element }, buatElemen: element,
    hariIni: () => '2026-11-28', tanggalSaja: v => v.slice(0, 10),
    labelTanggal: () => '28/11/2026', semuaInput: { checked: true },
    bolehKelola: () => false, TINGKAT: { kelompok: 'Kelompok' },
    JENJANG: [], pertemuan: [
      { id: 1, tanggal: '2026-11-28', selesai_pada: null, tingkat: 'kelompok', jenjang_target: ['Remaja & <contoh>'] },
      { id: 2, tanggal: '2026-11-27', selesai_pada: null, jenjang_target: [] },
      { id: 3, tanggal: '2026-11-29', selesai_pada: '2026-11-29', jenjang_target: [] },
    ],
  });
  vm.runInContext(script.slice(script.indexOf('function tampilkanDaftar()'), script.indexOf("tingkatInput.addEventListener")) + '\ntampilkanDaftar();', context);
  const links = daftar.children.flatMap(a => a.children.flatMap(c => c.children)).filter(c => c.tag === 'a');
  assert.equal(links.length, 1);
  const url = new URL(links[0].href);
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.searchParams.get('text'), 'Jadwal Pengajian Generus x Kendel\nTanggal: 28/11/2026\nTingkat: Kelompok\nJenjang: Remaja & <contoh>');
  assert.equal(links[0].rel, 'noopener noreferrer');
  assert.equal(links[0].target, '_blank');
});
test('HTML inline scripts parse and local assets exist', () => {
  for (const file of fs.readdirSync(path.join(root, 'public')).filter(f => f.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(root, 'public', file), 'utf8');
    for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) new vm.Script(match[1], { filename: file });
    for (const match of html.matchAll(/(?:src|href)="(\/[^"?#]*)"/g)) {
      if (match[1] === '/' || match[1].startsWith('/api/')) continue;
      assert.ok(fs.existsSync(path.join(root, 'public', match[1])), `${file}: missing ${match[1]}`);
    }
  }
});
test('PWA icons decode at declared sizes', () => {
  const manifest = require('../public/manifest.json');
  for (const icon of manifest.icons) {
    const png = PNG.sync.read(fs.readFileSync(path.join(root, 'public', icon.src)));
    assert.equal(`${png.width}x${png.height}`, icon.sizes);
  }
});
test('ExcelJS conditional formatting UUID and export round trip', async () => {
  const Excel = require('exceljs');
  const workbook = new Excel.Workbook();
  const sheet = workbook.addWorksheet('Generus x Kendel');
  sheet.addRow(['Nama', 'Kehadiran']); sheet.addRow(['Contoh', 80]);
  sheet.addConditionalFormatting({ ref: 'B2', rules: [{ type: 'dataBar', minLength: 0, maxLength: 100, cfvo: [{ type: 'min' }, { type: 'max' }], color: { argb: 'FF5F7A57' } }] });
  const copy = new Excel.Workbook();
  await copy.xlsx.load(await workbook.xlsx.writeBuffer());
  assert.equal(copy.worksheets[0].getCell('B2').value, 80);
});
test('Nodemailer composes email without sending externally', async () => {
  const transport = require('nodemailer').createTransport({ streamTransport: true, buffer: true });
  const result = await transport.sendMail({ from: 'generus@example.test', to: 'wali@example.test', subject: 'Reset password Generus x Kendel', text: 'Buka tautan reset.' });
  assert.match(result.message.toString(), /Subject: Reset password Generus x Kendel/);
});
test('Service worker avoids caching root redirect and checks redirected responses', () => {
  const sw = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
  assert.doesNotMatch(sw, /CORE\s*=\s*\[[^\]]*'\/'/);
  assert.match(sw, /!response\.redirected/);
  assert.match(sw, /!cached\.redirected/);
});
test('Excel exports neutralize spreadsheet formula injection', async () => {
  process.env.DATABASE_URL ||= 'postgresql://127.0.0.1/gensa_test';
  process.env.SESSION_SECRET ||= '0123456789abcdef0123456789abcdef';
  const Excel = require('exceljs');
  const { buatLaporanExcel, buatNilaiExcel } = require('../models/laporan');

  const laporanBuf = await buatLaporanExcel({
    periode: { dari: '2026-11-01', sampai: '2026-11-30' },
    wilayah: 'Daerah',
    rekap: [{ kelompok: '+Kelompok', desa: '@Desa', generus: 1, pertemuan: 1, rata_persen: null }],
    rincian: [{ nama: '=HYPERLINK("http://evil.test","Klik")', kelompok: '+Kelompok', kelas_sekolah: '-Kelas', jenjang: 'caberawit', hadir: 1, izin: 0, alfa: 0, wajib: 1, persen: 100 }],
  });
  const wb1 = new Excel.Workbook();
  await wb1.xlsx.load(laporanBuf);
  assert.equal(wb1.getWorksheet('Rekap').getCell('A5').value, "'+Kelompok");
  assert.equal(wb1.getWorksheet('Rekap').getCell('B5').value, "'@Desa");
  assert.equal(wb1.getWorksheet('Rekap').getCell('E5').value, '-');
  assert.equal(wb1.getWorksheet('Rincian').getCell('A2').value, "'=HYPERLINK(\"http://evil.test\",\"Klik\")");
  assert.equal(wb1.getWorksheet('Rincian').getCell('C2').value, "'-Kelas");

  const nilaiBuf = await buatNilaiExcel({
    hasil: [{ generus_id: 1, nama: '=1+1', kelompok: 'Aman', kelas_sekolah: '1', jenjang: 'caberawit', hafal: 1, total_hafalan: 1, persen: 100 }],
    tugas: [{ id: 10, judul: '@SUM(A1:A9)', kategori: 'doa_surat' }],
    penilaian: [{ generus_id: 1, tugas_id: 10, nilai: 'hafal' }],
  });
  const wb2 = new Excel.Workbook();
  await wb2.xlsx.load(nilaiBuf);
  assert.equal(wb2.getWorksheet('Hasil').getCell('A2').value, "'=1+1");
  assert.equal(wb2.getWorksheet('Penilaian').getCell('B2').value, "'@SUM(A1:A9)");
});
