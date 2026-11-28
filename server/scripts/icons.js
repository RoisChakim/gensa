'use strict';
const { PNG } = require('pngjs');
const fs = require('node:fs');
const path = require('node:path');
// Simple geometric G, using GENSA's cream and sage palette.
for (const size of [192, 512]) {
  const png = new PNG({ width: size, height: size });
  const glyph = ['011110', '110000', '110000', '110111', '110011', '110011', '011110'];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const gx = Math.floor((x / size - 0.23) / 0.09);
    const gy = Math.floor((y / size - 0.185) / 0.09);
    const color = glyph[gy]?.[gx] === '1' ? [95, 122, 87] : [246, 241, 233];
    png.data.set([...color, 255], (y * size + x) * 4);
  }
  fs.writeFileSync(path.join(__dirname, '..', 'public', `icon-${size}.png`), PNG.sync.write(png));
}
