import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Code-native mark: a mint W on a navy rounded square, shared with the UI.
const size = 256,
  scanlines = Buffer.alloc((size * 4 + 1) * size);
const lines = [
  [46, 77, 88, 187],
  [88, 187, 128, 77],
  [128, 77, 168, 187],
  [168, 187, 210, 77],
  [88, 43, 128, 153],
  [128, 153, 168, 43],
];
function distance(x, y, [x1, y1, x2, y2]) {
  const dx = x2 - x1,
    dy = y2 - y1,
    t = Math.max(
      0,
      Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)),
    );
  return Math.hypot(x - x1 - t * dx, y - y1 - t * dy);
}
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const offset = y * (size * 4 + 1) + 1 + x * 4;
    const corner = Math.hypot(
      Math.max(0, Math.abs(x - 127.5) - 88),
      Math.max(0, Math.abs(y - 127.5) - 88),
    );
    const mint = lines.some((line) => distance(x, y, line) < 8);
    const rgba =
      corner > 38
        ? [0, 0, 0, 0]
        : mint
          ? [119, 214, 177, 255]
          : [16, 30, 44, 255];
    scanlines.set(rgba, offset);
  }
function crc32(data) {
  let c = 0xffffffff;
  for (const b of data) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type),
    len = Buffer.alloc(4),
    crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([len, name, data, crc]);
}
const header = Buffer.alloc(13);
header.writeUInt32BE(size, 0);
header.writeUInt32BE(size, 4);
header[8] = 8;
header[9] = 6;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(scanlines)),
  chunk("IEND", Buffer.alloc(0)),
]);
const directory = Buffer.alloc(22);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(1, 4);
directory.writeUInt16LE(1, 10);
directory.writeUInt16LE(32, 12);
directory.writeUInt32LE(png.length, 14);
directory.writeUInt32LE(22, 18);
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "electron",
);
writeFileSync(path.join(root, "icon.png"), png);
writeFileSync(path.join(root, "icon.ico"), Buffer.concat([directory, png]));
