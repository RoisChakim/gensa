'use strict';
const { Client } = require('pg');
const { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
process.chdir(root);
if (fs.existsSync('.env')) process.loadEnvFile('.env');
async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Isi DATABASE_URL di server/.env terlebih dahulu.');
  const testDir = path.join(root, 'testing');
  const suites = process.argv.slice(2).map((arg) => arg.replace(/^(?:\.[\\/])?testing[\\/]/, ''));
  if (!suites.length) suites.push('smoke-test.js');
  for (const suite of suites) {
    if (!/^smoke-test(?:-s\d+[a-z]?)?\.js$/.test(suite) || !fs.existsSync(path.join(testDir, suite))) throw new Error('Nama suite tidak valid.');
  }
  const connection = new URL(process.env.DATABASE_URL);
  connection.pathname = '/postgres';
  const admin = new Client({ connectionString: connection.href });
  await admin.connect();
  try {
    for (const suite of suites) {
      const name = 'gensa_test_' + crypto.randomBytes(8).toString('hex');
      await admin.query(`CREATE DATABASE "${name}"`);
      connection.pathname = '/' + name;
      const env = { ...process.env, DATABASE_URL: connection.href, PORT: '3102', ADMIN_PASSWORD: crypto.randomBytes(20).toString('hex'), SESSION_SECRET: crypto.randomBytes(32).toString('hex'), GOOGLE_CLIENT_ID: 'test-only', GOOGLE_CLIENT_SECRET: 'test-only', SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '', TRUST_PROXY: '0', APP_URL: 'http://127.0.0.1:3102' };
      let server;
      let stopped;
      try {
        for (const file of ['migrate.js', 'seed.js']) {
          if (spawnSync(process.execPath, [file], { cwd: root, env, stdio: 'inherit' }).status !== 0) throw new Error(`${file} gagal.`);
        }
        server = spawn(process.execPath, ['index.js'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
        stopped = once(server, 'exit');
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Server tes tidak siap.')), 10000);
          server.stdout.on('data', (chunk) => { if (chunk.toString().includes('Server Generus x Kendel berjalan')) { clearTimeout(timer); resolve(); } });
          server.once('exit', () => { clearTimeout(timer); reject(new Error('Server tes berhenti; pastikan port 3102 kosong.')); });
          server.once('error', reject);
        });
        console.log(`\nSuite: ${suite}`);
        const test = spawn(process.execPath, [path.join('testing', suite)], { cwd: root, env, stdio: 'inherit' });
        const [code] = await once(test, 'exit');
        if (code !== 0) throw new Error(`${suite} gagal.`);
      } finally {
        if (server && server.exitCode === null) { server.kill(); await stopped; }
        // Only the randomly named database created by this run is removed.
        await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);
      }
    }
  } finally { await admin.end(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
