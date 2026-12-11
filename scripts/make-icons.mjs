// Writes the bee PNG icons using only Node built-ins. Shapes mirror public/icon.svg.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const GREEN = [0x31, 0x5d, 0x42];
const LIME = [0xd9, 0xed, 0xab];
const GOLD = [0xf2, 0xc2, 0x30];
const INK = [0x1f, 0x2a, 0x22];

function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// A bee on a green field, centered on the canvas. Coordinates are offsets from the center
// in 512-unit space. `scale` shrinks the art for the maskable safe zone.
const ell = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const wing1 = ell(-20, -63, 42, 68);
const wing2 = ell(50, -58, 38, 60);
const body = ell(20, 42, 125, 88);
const head = ell(-100, 37, 48, 48);
const stripe = (x) => (x >= -30 && x < 0) || (x >= 40 && x < 70);

function colorAt(x, y) {
  if (head(x, y)) return INK;
  if (body(x, y)) return stripe(x) ? INK : GOLD;
  if (wing1(x, y) || wing2(x, y)) return LIME;
  return GREEN;
}

function png(size, scale) {
  const k = (size / 512) * scale;
  const half = size / 2;
  const SS = 3;
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let i = 0; i < SS; i++) {
        for (let j = 0; j < SS; j++) {
          const px = (x + (i + 0.5) / SS - half) / k;
          const py = (y + (j + 0.5) / SS - half) / k;
          const c = colorAt(px, py);
          sum[0] += c[0];
          sum[1] += c[1];
          sum[2] += c[2];
        }
      }
      raw.set(sum.map((v) => Math.round(v / (SS * SS))), row + 1 + x * 3);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
writeFileSync('public/icon-192.png', png(192, 1));
writeFileSync('public/icon-512.png', png(512, 1));
writeFileSync('public/icon-maskable-512.png', png(512, 0.7));
console.log('wrote public/icon-192.png, icon-512.png, icon-maskable-512.png');
