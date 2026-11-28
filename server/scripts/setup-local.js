'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { Client } = require('pg');
const root = path.resolve(__dirname, '..');
const local = path.join(root, '.local');
const data = path.join(local, 'postgres');
const envFile = path.join(root, '.env');
const bin = process.env.PG_BIN || (process.platform === 'win32' ? 'C:/Program Files/PostgreSQL/18/bin' : '');
function run(name, args) {
  const executable = bin ? path.join(bin, name + (process.platform === 'win32' ? '.exe' : '')) : name;
  const result = spawnSync(executable, args, { cwd: root, stdio: 'inherit' });
  if (result.error || result.status !== 0) throw new Error(`${name} gagal; periksa PG_BIN dan pesan di atas.`);
}
async function main() {
  fs.mkdirSync(local, { recursive: true });
  if (fs.existsSync(path.join(data, 'PG_VERSION')) && fs.existsSync(envFile)) {
    const exe = bin ? path.join(bin, process.platform === 'win32' ? 'pg_ctl.exe' : 'pg_ctl') : 'pg_ctl';
    if (spawnSync(exe, ['-D', data, 'status'], { stdio: 'ignore' }).status !== 0) {
      run('pg_ctl', ['-D', data, '-l', path.join(local, 'postgres.log'), '-w', 'start']);
    }
    console.log('Database lokal aktif. Jalankan npm start.');
    return;
  }
  if (fs.existsSync(envFile)) throw new Error('.env sudah ada; setup tidak akan menimpanya. Gunakan database yang dikonfigurasi atau pindahkan .env sendiri.');
  const adminPass = crypto.randomBytes(32).toString('hex');
  const appPass = crypto.randomBytes(32).toString('hex');
  const pwFile = path.join(local, 'init-password.tmp');
  if (!fs.existsSync(path.join(data, 'PG_VERSION'))) {
    fs.writeFileSync(pwFile, adminPass, { mode: 0o600, flag: 'wx' });
    try {
      run('initdb', ['-D', data, '-U', 'gensa_bootstrap', '--pwfile=' + pwFile, '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C']);
    } finally { fs.unlinkSync(pwFile); }
    fs.appendFileSync(path.join(data, 'postgresql.conf'), "\nlisten_addresses = '127.0.0.1'\nport = 55432\n");
    fs.writeFileSync(path.join(local, 'bootstrap-url'), `postgresql://gensa_bootstrap:${adminPass}@127.0.0.1:55432/postgres`, { mode: 0o600, flag: 'wx' });
  }
  const adminUrl = fs.readFileSync(path.join(local, 'bootstrap-url'), 'utf8');
  run('pg_ctl', ['-D', data, '-l', path.join(local, 'postgres.log'), '-w', 'start']);
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  try {
    // Password is generated hexadecimal, never supplied by a user.
    await client.query(`CREATE ROLE gensa_local LOGIN CREATEDB PASSWORD '${appPass}'`);
    await client.query('CREATE DATABASE gensa_local OWNER gensa_local');
  } finally { await client.end(); }
  const template = fs.readFileSync(path.join(root, '..', '.env.example'), 'utf8');
  const values = {
    DATABASE_URL: `postgresql://gensa_local:${appPass}@127.0.0.1:55432/gensa_local`,
    SESSION_SECRET: crypto.randomBytes(48).toString('hex'),
    ADMIN_PASSWORD: crypto.randomBytes(18).toString('base64url'),
  };
  fs.writeFileSync(envFile, template.replace(/^(DATABASE_URL|SESSION_SECRET|ADMIN_PASSWORD)=.*$/gm, (_, key) => `${key}=${values[key]}`), { mode: 0o600, flag: 'wx' });
  for (const file of ['migrate.js', 'seed.js']) {
    const result = spawnSync(process.execPath, ['--env-file=.env', file], { cwd: root, stdio: 'inherit' });
    if (result.status !== 0) throw new Error(`${file} gagal.`);
  }
  console.log('Setup selesai. Kredensial admin tersimpan di server/.env (ADMIN_EMAIL dan ADMIN_PASSWORD). Jalankan npm start.');
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
