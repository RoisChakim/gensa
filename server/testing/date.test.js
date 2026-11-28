'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
test('SQL DATE remains YYYY-MM-DD without timezone conversion', () => {
  process.env.DATABASE_URL ||= 'postgresql://127.0.0.1/gensa_test';
  require('../db');
  const parse = require('pg').types.getTypeParser(1082);
  assert.equal(JSON.stringify({ tanggal: parse('2026-11-25') }), '{"tanggal":"2026-11-25"}');
});
