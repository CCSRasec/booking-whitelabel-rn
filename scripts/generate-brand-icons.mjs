// Gera ícones placeholder por marca (fundo na cor primária + marca geométrica) sem dependências.
// Uso: node scripts/generate-brand-icons.mjs
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const SIZE = 1024;
const brandsDir = new URL('../brands/', import.meta.url).pathname;

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

function png(pixel) {
  const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
  for (let y = 0; y < SIZE; y++) {
    const row = y * (SIZE * 4 + 1);
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b, a] = pixel(x, y);
      raw.set([r, g, b, a], row + 1 + x * 4);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Anel com um ponteiro de relógio: lê como "agenda" em qualquer marca.
function mark(x, y, scale) {
  const cx = SIZE / 2;
  const d = Math.hypot(x - cx, y - cx) / scale;
  const ring = d > 300 && d < 360;
  const hand =
    (Math.abs(x - cx) / scale < 22 && y < cx && (cx - y) / scale < 230) ||
    (Math.abs(y - cx) / scale < 22 && x > cx && (x - cx) / scale < 170);
  return ring || hand || d < 40;
}

for (const id of readdirSync(brandsDir)) {
  const file = join(brandsDir, id, 'brand.json');
  if (!existsSync(file)) continue;
  const { colors } = JSON.parse(readFileSync(file, 'utf8'));
  const bg = [...hexToRgb(colors.primary), 255];
  const fg = [...hexToRgb(colors.onPrimary), 255];
  writeFileSync(
    join(brandsDir, id, 'icon.png'),
    png((x, y) => (mark(x, y, 1) ? fg : bg)),
  );
  writeFileSync(
    join(brandsDir, id, 'adaptive-foreground.png'),
    png((x, y) => (mark(x, y, 0.62) ? fg : [0, 0, 0, 0])),
  );
  console.log(`ícones gerados para ${id}`);
}
