// Draws the app icons as PNG files in public/icons/. Run: node scripts/make-icons.mjs
// Uses only Node built-ins. Colours match the light theme in src/styles.css.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const BLUE = [0x00, 0x6a, 0xa5];
const WHITE = [0xf9, 0xfc, 0xff];
const GOLD = [0xf3, 0xb9, 0x4c];

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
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

function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y);
      raw.set([r, g, b, a], y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** True if (x, y), in 0..1 units, is inside a rounded rectangle. */
const inRoundRect = (x, y, left, top, right, bottom, radius) => {
  if (x < left || x > right || y < top || y > bottom) return false;
  const cx = Math.min(Math.max(x, left + radius), right - radius);
  const cy = Math.min(Math.max(y, top + radius), bottom - radius);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
};

/**
 * The design, in 0..1 units: a white ledger page with a gold first line and
 * two blue lines, on blue. `inset` shrinks the page so it stays inside the
 * maskable safe zone; `rounded` rounds the outer corners for the plain icon.
 */
function colourAt(x, y, { rounded, inset }) {
  if (rounded && !inRoundRect(x, y, 0, 0, 1, 1, 0.22)) return null;
  const s = (v) => 0.5 + (v - 0.5) * inset;
  if (inRoundRect(x, y, s(0.24), s(0.2), s(0.76), s(0.8), 0.06 * inset)) {
    const line = (top, right, colour) =>
      inRoundRect(x, y, s(0.33), s(top), s(right), s(top + 0.07), 0.035 * inset) ? colour : null;
    return line(0.32, 0.55, GOLD) ?? line(0.46, 0.67, BLUE) ?? line(0.6, 0.67, BLUE) ?? WHITE;
  }
  return BLUE;
}

function draw(size, options) {
  const n = 4; // 4×4 supersampling for smooth edges
  return png(size, (px, py) => {
    let r = 0,
      g = 0,
      b = 0,
      a = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const c = colourAt((px + (i + 0.5) / n) / size, (py + (j + 0.5) / n) / size, options);
        if (c) [r, g, b, a] = [r + c[0], g + c[1], b + c[2], a + 1];
      }
    return a ? [r / a, g / a, b / a, (a / (n * n)) * 255].map(Math.round) : [0, 0, 0, 0];
  });
}

mkdirSync("public/icons", { recursive: true });
const outputs = {
  "icon-192.png": draw(192, { rounded: true, inset: 1 }),
  "icon-512.png": draw(512, { rounded: true, inset: 1 }),
  "maskable-512.png": draw(512, { rounded: false, inset: 0.8 }),
  "apple-touch-icon.png": draw(180, { rounded: false, inset: 0.9 }),
};
for (const [name, data] of Object.entries(outputs)) {
  writeFileSync(`public/icons/${name}`, data);
  console.log(`public/icons/${name}  ${data.length} bytes`);
}
