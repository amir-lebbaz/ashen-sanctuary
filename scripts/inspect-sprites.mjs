import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve('c:/Users/amir/OneDrive/Desktop/ashen-sanctuary');
const RAW = path.join(ROOT, 'assets/raw');
const OUT = path.join(ROOT, 'public/assets');

function readPng(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 8; // skip PNG signature
  let width = 0, height = 0, bitDepth = 0, colorType = 0;
  let palette = null;
  let trns = null;
  const idatChunks = [];

  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    pos += 12 + len;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'PLTE') {
      palette = data;
    } else if (type === 'tRNS') {
      trns = data;
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const stride = width * bpp;
  const pixels = Buffer.alloc(height * stride);

  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const outStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + x];
      const a = x >= bpp ? pixels[outStart + x - bpp] : 0;
      const b = y > 0 ? pixels[outStart - stride + x] : 0;
      const c = y > 0 && x >= bpp ? pixels[outStart - stride + x - bpp] : 0;
      let decoded = val;
      if (filter === 1) decoded = (val + a) & 0xff;
      else if (filter === 2) decoded = (val + b) & 0xff;
      else if (filter === 3) decoded = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) decoded = (val + paeth(a, b, c)) & 0xff;
      pixels[outStart + x] = decoded;
    }
  }

  const getAlpha = (x, y) => {
    if (colorType === 6) return pixels[(y * width + x) * 4 + 3];
    if (colorType === 4) return pixels[(y * width + x) * 2 + 1];
    if (colorType === 3) {
      const idx = pixels[y * width + x];
      return trns && idx < trns.length ? trns[idx] : 255;
    }
    return 255;
  };

  return { width, height, bitDepth, colorType, getAlpha };
}

function inspectFrame(png, fx, fy, fw, fh) {
  let minX = fw, minY = fh, maxX = -1, maxY = -1;
  let sumX = 0, count = 0;
  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      if (png.getAlpha(fx + x, fy + y) > 16) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        sumX += x;
        count++;
      }
    }
  }
  if (count === 0) return null;
  return {
    minX, minY, maxX, maxY,
    contentWidth: maxX - minX + 1,
    contentHeight: maxY - minY + 1,
    anchorX: Math.round(sumX / count),
    anchorY: maxY + 1
  };
}

function inspectHorizontalStrip(filePath, expectedFrameW) {
  const png = readPng(filePath);
  const frameWidth = expectedFrameW || png.height;
  const frameHeight = png.height;
  const frameCount = Math.floor(png.width / frameWidth);
  const frames = [];
  for (let i = 0; i < frameCount; i++) {
    frames.push(inspectFrame(png, i * frameWidth, 0, frameWidth, frameHeight));
  }
  const valid = frames.filter(Boolean);
  const anchorX = Math.round(valid.reduce((s, f) => s + f.anchorX, 0) / valid.length);
  const anchorY = Math.max(...valid.map((f) => f.anchorY));
  return {
    sheetWidth: png.width,
    sheetHeight: png.height,
    frameWidth,
    frameHeight,
    frameCount,
    anchorX,
    anchorY,
    firstFrameBox: valid[0] || null
  };
}

function inspectGrid(filePath, cols, rows, rowDefs) {
  const png = readPng(filePath);
  const frameWidth = Math.floor(png.width / cols);
  const frameHeight = Math.floor(png.height / rows);
  const animations = {};
  for (const [name, def] of Object.entries(rowDefs)) {
    const frames = [];
    for (let i = 0; i < def.count; i++) {
      const idx = def.startIndex + i;
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      frames.push(inspectFrame(png, col * frameWidth, row * frameHeight, frameWidth, frameHeight));
    }
    const valid = frames.filter(Boolean);
    const anchorX = Math.round(valid.reduce((s, f) => s + f.anchorX, 0) / valid.length);
    const anchorY = Math.max(...valid.map((f) => f.anchorY));
    animations[name] = {
      startIndex: def.startIndex,
      frameCount: def.count,
      anchorX,
      anchorY,
      firstFrameBox: valid[0] || null
    };
  }
  return { sheetWidth: png.width, sheetHeight: png.height, cols, rows, frameWidth, frameHeight, animations };
}

function copyAsset(srcRel, destRel) {
  const src = path.join(RAW, srcRel);
  const dest = path.join(OUT, destRel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return { src, dest, bytes: fs.statSync(dest).size };
}

const knightDir = 'knight/Colour2/Outline/120x80_PNGSheets';
const knightAnims = {
  idle: '_Idle.png',
  run: '_Run.png',
  attack1: '_AttackNoMovement.png',
  attack2: '_Attack2NoMovement.png',
  roll: '_Roll.png',
  dash: '_Dash.png',
  hit: '_Hit.png',
  death: '_DeathNoMovement.png'
};

const manifest = {
  knight: {
    defaultFacing: 'right',
    animations: {}
  },
  boss: {
    defaultFacing: 'left',
    sheet: 'assets/boss/bringer-of-death.png',
    ...inspectGrid(
      path.join(RAW, 'boss/Bringer-Of-Death/SpriteSheet/Bringer-of-Death-SpritSheet.png'),
      8, 8,
      {
        idle: { startIndex: 0, count: 8 },
        walk: { startIndex: 8, count: 8 },
        attack: { startIndex: 16, count: 10 },
        hurt: { startIndex: 26, count: 3 },
        death: { startIndex: 29, count: 10 },
        cast: { startIndex: 39, count: 9 },
        spell: { startIndex: 48, count: 16 }
      }
    )
  },
  dungeon: {},
  vfx: {}
};

for (const [key, file] of Object.entries(knightAnims)) {
  const srcRel = `${knightDir}/${file}`;
  const destRel = `knight/${key}.png`;
  const info = inspectHorizontalStrip(path.join(RAW, srcRel), 120);
  copyAsset(srcRel, destRel);
  manifest.knight.animations[key] = {
    sheet: `assets/${destRel}`,
    ...info
  };
}

copyAsset(
  'boss/Bringer-Of-Death/SpriteSheet/Bringer-of-Death-SpritSheet.png',
  'boss/bringer-of-death.png'
);

// Copy dungeon atlases
const dungeonFiles = [
  ['dungeon/0x72_DungeonTilesetII_v1.7/atlas_floor-16x16.png', 'dungeon/floor.png'],
  ['dungeon/0x72_DungeonTilesetII_v1.7/atlas_walls_high-16x32.png', 'dungeon/walls.png'],
  ['dungeon/0x72_DungeonTilesetII_v1.7/0x72_DungeonTilesetII_v1.7.png', 'dungeon/tileset.png']
];
for (const [srcRel, destRel] of dungeonFiles) {
  const png = readPng(path.join(RAW, srcRel));
  copyAsset(srcRel, destRel);
  manifest.dungeon[path.basename(destRel, '.png')] = {
    sheet: `assets/${destRel}`,
    width: png.width,
    height: png.height
  };
}

// Copy compact VFX explosion sheet + newly downloaded dark-spell & impact sheets
const vfxSrc = 'vfx/wills_pixel_explosions_sample/vertical_explosion_small/spritesheet/spritesheet.png';
const vfxPng = readPng(path.join(RAW, vfxSrc));
copyAsset(vfxSrc, 'vfx/explosion-small.png');
manifest.vfx.explosionSmall = {
  sheet: 'assets/vfx/explosion-small.png',
  sheetWidth: vfxPng.width,
  sheetHeight: vfxPng.height,
  cols: 8,
  rows: 8,
  frameWidth: Math.floor(vfxPng.width / 8),
  frameHeight: Math.floor(vfxPng.height / 8),
  frameCount: 64
};

function addGridVfx(key, srcRel, destRel, fw, fh) {
  const full = path.join(RAW, srcRel);
  const png = readPng(full);
  const cols = Math.floor(png.width / fw);
  const rows = Math.floor(png.height / fh);
  copyAsset(srcRel, destRel);
  manifest.vfx[key] = {
    sheet: `assets/${destRel}`,
    sheetWidth: png.width,
    sheetHeight: png.height,
    cols,
    rows,
    frameWidth: fw,
    frameHeight: fh,
    frameCount: cols * rows
  };
}

addGridVfx('darkBurst', 'vfx_dark/Dark VFX 1/Dark VFX 1 (40x32).png', 'vfx/dark-burst.png', 40, 32);
addGridVfx('darkPillar', 'vfx_dark/Dark VFX 2/Dark VFX 2 (48x64).png', 'vfx/dark-pillar.png', 48, 64);
addGridVfx('impactGold', 'vfx_impact/Yellow Effect Bullet Impact Explosion 32x32.png', 'vfx/impact-gold.png', 32, 32);
addGridVfx('impactPurple', 'vfx_impact/Purple Effect Bullet Impact Explosion 32x32.png', 'vfx/impact-purple.png', 32, 32);

// Copy 8 tiny CC0 Kenney SFX files
const sfxMap = [
  ['sfx_impact/Audio/impactBell_heavy_000.ogg', 'sfx/parry_bell.ogg'],
  ['sfx_impact/Audio/impactGeneric_light_000.ogg', 'sfx/impact_light.ogg'],
  ['sfx_impact/Audio/impactPlate_heavy_000.ogg', 'sfx/impact_heavy.ogg'],
  ['sfx_impact/Audio/impactMining_000.ogg', 'sfx/impact_stone.ogg'],
  ['sfx_impact/Audio/footstep_concrete_000.ogg', 'sfx/step_stone.ogg'],
  ['sfx_rpg/Audio/knifeSlice.ogg', 'sfx/slash_steel.ogg'],
  ['sfx_rpg/Audio/drawKnife1.ogg', 'sfx/blade_draw.ogg'],
  ['sfx_rpg/Audio/cloth1.ogg', 'sfx/roll_cloth.ogg']
];
manifest.sfx = {};
for (const [srcRel, destRel] of sfxMap) {
  const full = path.join(RAW, srcRel);
  if (fs.existsSync(full)) {
    copyAsset(srcRel, destRel);
    manifest.sfx[path.basename(destRel, '.ogg')] = `assets/${destRel}`;
  }
}

fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));

// Report total bytes in public/assets
let totalBytes = 0;
function sumDir(d) {
  for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, entry.name);
    if (entry.isDirectory()) sumDir(p);
    else totalBytes += fs.statSync(p).size;
  }
}
sumDir(OUT);
console.log(`Manifest written! Total public/assets size: ${(totalBytes / 1024).toFixed(1)} KB`);
console.log('Knight idle:', JSON.stringify(manifest.knight.animations.idle));
console.log('Boss grid:', manifest.boss.sheetWidth, 'x', manifest.boss.sheetHeight, 'frame:', manifest.boss.frameWidth, 'x', manifest.boss.frameHeight);
console.log('Boss idle anchor:', manifest.boss.animations.idle.anchorX, manifest.boss.animations.idle.anchorY);
console.log('Boss idle firstFrameBox:', JSON.stringify(manifest.boss.animations.idle.firstFrameBox));
