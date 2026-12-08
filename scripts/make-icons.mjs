// Writes placeholder PNG icons using only Node built-ins. Phase 8 replaces them.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const GREEN = [0x31, 0x5d, 0x42];
const LIME = [0xd9, 0xed, 0xab];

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

// A barbell shape on a green field. `scale` shrinks the art for the maskable safe zone.
function png(size, scale) {
  const s = size / 512;
  const k = scale * s;
  const cx = size / 2;
  const cy = size / 2;
  const inRect = (x, y, rx, ry, rw, rh) =>
    x >= cx + rx * k && x < cx + (rx + rw) * k && y >= cy + ry * k && y < cy + (ry + rh) * k;
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const bar = inRect(x, y, -160, -24, 320, 48);
      const left = inRect(x, y, -160, -96, 48, 192);
      const right = inRect(x, y, 112, -96, 48, 192);
      const c = bar || left || right ? LIME : GREEN;
      raw.set(c, row + 1 + x * 3);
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
