import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', zlib.deflateSync(raw)),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rOuter = size * 0.42;
  const rInner = size * 0.36;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const normD = dist / (size * 0.5);

      // Base obsidian #0B1120 with subtle warm core glow
      let r = 11, g = 17, b = 32, a = 255;
      const glow = Math.max(0, 1 - normD * 1.4);
      r += Math.round(glow * 36);
      g += Math.round(glow * 22);
      b += Math.round(glow * 8);

      // Gold ritual ring
      if (dist <= rOuter && dist >= rInner) {
        r = 234; g = 170; b = 0;
      }

      // Vertical greatsword silhouette + crossguard in gold/ivory
      const ax = Math.abs(dx);
      const bladeW = size * 0.045;
      const guardY = cy + size * 0.14;
      if (ax <= bladeW && y >= cy - size * 0.28 && y <= cy + size * 0.28) {
        r = 245; g = 232; b = 199;
      }
      if (Math.abs(y - guardY) <= size * 0.025 && ax <= size * 0.17) {
        r = 234; g = 170; b = 0;
      }
      // Ember diamond at hilt
      if (ax + Math.abs(y - (cy - size * 0.04)) <= size * 0.07) {
        r = 255; g = 148; b = 46;
      }

      const idx = (y * size + x) * 4;
      buf[idx] = Math.min(255, r);
      buf[idx + 1] = Math.min(255, g);
      buf[idx + 2] = Math.min(255, b);
      buf[idx + 3] = a;
    }
  }
  return encodePng(size, size, buf);
}

const root = path.resolve('c:/Users/amir/OneDrive/Desktop/ashen-sanctuary');
const outDir = path.join(root, 'public/icons');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIcon(192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIcon(512));

// If android res exists, also populate mipmap-* launcher icons
const resDir = path.join(root, 'android/app/src/main/res');
if (fs.existsSync(resDir)) {
  const mipmaps = [
    ['mipmap-mdpi', 48],
    ['mipmap-hdpi', 72],
    ['mipmap-xhdpi', 96],
    ['mipmap-xxhdpi', 144],
    ['mipmap-xxxhdpi', 192]
  ];
  for (const [folder, sz] of mipmaps) {
    const dir = path.join(resDir, folder);
    fs.mkdirSync(dir, { recursive: true });
    const png = renderIcon(sz);
    fs.writeFileSync(path.join(dir, 'ic_launcher.png'), png);
    fs.writeFileSync(path.join(dir, 'ic_launcher_round.png'), png);
    fs.writeFileSync(path.join(dir, 'ic_launcher_foreground.png'), png);
  }
  console.log('Generated PWA icons + Android mipmap-* icons.');
} else {
  console.log('Generated PWA icons (192x192, 512x512).');
}
