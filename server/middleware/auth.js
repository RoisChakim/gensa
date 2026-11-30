'use strict';

const db = require('../db');
const { fail } = require('./errors');
const { cookieToken } = require('./http');
const { TRUST_PROXY } = require('../config');

async function bumpRateLimit(key, windowSeconds) {
  await db.query('DELETE FROM rate_limits WHERE expires_at <= now()');
  const result = await db.query(
    `INSERT INTO rate_limits (key, count, expires_at)
     VALUES ($1, 1, now() + ($2 * interval '1 second'))
     ON CONFLICT (key) DO UPDATE
       SET count = CASE
             WHEN rate_limits.expires_at <= now() THEN 1
             ELSE rate_limits.count + 1
           END,
           expires_at = CASE
             WHEN rate_limits.expires_at <= now() THEN now() + ($2 * interval '1 second')
             ELSE rate_limits.expires_at
           END
     RETURNING count, expires_at`,
    [key, windowSeconds]
  );
  return result.rows[0];
}

async function rateState(email) {
  const result = await db.query(
    `SELECT count, expires_at
     FROM rate_limits
     WHERE key = $1 AND expires_at > now()`,
    [`login:${email}`]
  );
  return result.rows[0] || null;
}

async function recordLoginFailure(email) {
  await bumpRateLimit(`login:${email}`, 15 * 60);
}

async function clearLoginFailures(email) {
  await db.query('DELETE FROM rate_limits WHERE key = $1', [`login:${email}`]);
}

// IP klien untuk rate limit publik. Di belakang proxy tepercaya
// (TRUST_PROXY=1) pakai entri pertama x-forwarded-for.

function clientIp(req) {
  if (TRUST_PROXY) {
    if (process.env.VERCEL === '1') {
      const vercelIp = req.headers['x-vercel-forwarded-for'];
      if (typeof vercelIp === 'string' && vercelIp.trim() !== '') {
        return vercelIp.split(',')[0].trim();
      }
    }
    const realIp = req.headers['x-real-ip'];
    if (typeof realIp === 'string' && realIp.trim() !== '') {
      return realIp.trim();
    }
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim() !== '') {
      return forwarded.split(',')[0].trim();
    }
  }
  return req.socket.remoteAddress || 'unknown';
}

async function loginIpRateState(req) {
  const ip = clientIp(req);
  const result = await db.query(
    `SELECT count, expires_at
     FROM rate_limits
     WHERE key = $1 AND expires_at > now()`,
    [`login:ip:${ip}`]
  );
  return result.rows[0] || null;
}

async function recordLoginIpFailure(req) {
  const ip = clientIp(req);
  await bumpRateLimit(`login:ip:${ip}`, 15 * 60);
}

async function checkIzinLoadRateLimit(req) {
  const ip = clientIp(req);
  const entry = await bumpRateLimit(`izin-load:${ip}`, 60);
  if (entry.count > 60) {
    fail(429, 'Terlalu banyak percobaan. Coba lagi nanti.');
  }
}

async function checkResetConfirmRateLimit(req) {
  const ip = clientIp(req);
  const entry = await bumpRateLimit(`reset-confirm:${ip}`, 15 * 60);
  if (entry.count > 15) {
    fail(429, 'Terlalu banyak percobaan reset. Coba lagi nanti.');
  }
}

async function checkChangePasswordRateLimit(userId) {
  const result = await db.query(
    `SELECT count
     FROM rate_limits
     WHERE key = $1 AND expires_at > now()`,
    [`chpass:${userId}`]
  );
  if (result.rows[0] && result.rows[0].count >= 10) {
    fail(429, 'Terlalu banyak percobaan ganti password. Coba lagi nanti.');
  }
}

async function recordChangePasswordFailure(userId) {
  await bumpRateLimit(`chpass:${userId}`, 15 * 60);
}

async function clearChangePasswordFailures(userId) {
  await db.query('DELETE FROM rate_limits WHERE key = $1', [`chpass:${userId}`]);
}

// R2: batasi POST /api/izin publik — maks 10 percobaan per menit per IP,
// supaya kode 6 karakter tidak bisa ditebak berulang (brute force).

async function checkIzinRateLimit(req) {
  const ip = clientIp(req);
  const entry = await bumpRateLimit(`izin:${ip}`, 60);
  if (entry.count > 10) {
    fail(429, 'Terlalu banyak percobaan. Coba lagi nanti.');
  }
}

// 13G: batasi POST /api/reset-password — maks 5 per jam per email dan
// maks 10 per jam per IP. Dipanggil SEBELUM query DB supaya email yang
// tidak terdaftar pun ikut dibatasi (dan respons tetap ok:true).

async function checkResetRateLimit(req, email) {
  const ip = clientIp(req);

  for (const [key, batas] of [
    [`reset:email:${email}`, 5],
    [`reset:ip:${ip}`, 10],
  ]) {
    const entry = await bumpRateLimit(key, 60 * 60);
    if (entry.count > batas) {
      fail(429, 'Terlalu banyak permintaan reset. Coba lagi nanti.');
    }
  }
}

async function authenticate(req) {
  const token = cookieToken(req);
  if (!token) fail(401, 'Silakan masuk terlebih dahulu.');

  const result = await db.query(
    `SELECT u.id, u.email, u.role, u.desa_id, u.kelompok_id,
            u.must_change_password
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = $1
       AND s.revoked = false
       AND s.expires_at > now()
       AND u.active = true`,
    [token]
  );

  if (result.rowCount !== 1) fail(401, 'Silakan masuk terlebih dahulu.');
  return { user: result.rows[0], token };
}

function requireRole(user, role) {
  if (user.role !== role) fail(403, 'Anda tidak memiliki akses.');
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    desa_id: user.desa_id,
    kelompok_id: user.kelompok_id,
    must_change_password: user.must_change_password,
  };
}

module.exports = {
  rateState, recordLoginFailure, clearLoginFailures,
  loginIpRateState, recordLoginIpFailure,
  clientIp, checkIzinRateLimit, checkIzinLoadRateLimit,
  checkResetRateLimit, checkResetConfirmRateLimit,
  checkChangePasswordRateLimit, recordChangePasswordFailure, clearChangePasswordFailures,
  authenticate, requireRole, publicUser,
};
