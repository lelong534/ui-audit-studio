import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const extRoot = path.resolve(__dirname, '..');
const distDir = path.resolve(extRoot, 'dist');
const publicDir = path.resolve(extRoot, 'public');

// ---------------------------------------------------------------------------
// Minimal valid PNG generator using Node built-in zlib (no native deps)
// Draws a Cobalt #1D4ED8 rounded badge with a crisp white studio audit mark.
// ---------------------------------------------------------------------------
function makeCrcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
}

const CRC_TABLE = makeCrcTable();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function generateStudioIconPng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const radius = size * 0.22;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // PNG filter type: None

    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;

      // Signed distance to rounded rectangle
      const nx = x + 0.5;
      const ny = y + 0.5;
      const dx = Math.max(radius - nx, 0, nx - (size - radius));
      const dy = Math.max(radius - ny, 0, ny - (size - radius));
      const dist = Math.hypot(dx, dy);

      if (dist > radius) {
        // Transparent outside rounded corners
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      // Base Cobalt #1D4ED8 -> subtle vertical gradient to #1E40AF
      const t = y / size;
      let r = Math.round(29 * (1 - t) + 30 * t);
      let g = Math.round(78 * (1 - t) + 64 * t);
      let b = Math.round(216 * (1 - t) + 175 * t);
      let a = 255;

      // Normalized coordinates [0..1]
      const u = nx / size;
      const v = ny / size;

      // Subtle inner frame (white border)
      const inFrame =
        u >= 0.16 && u <= 0.84 && v >= 0.16 && v <= 0.84 &&
        (u <= 0.22 || u >= 0.78 || v <= 0.22 || v >= 0.78);

      // Stylized "A" / audit crosshair + emerald status dot at bottom-right
      const isCrossH = v >= 0.45 && v <= 0.55 && u >= 0.28 && u <= 0.72;
      const isCrossV = u >= 0.45 && u <= 0.55 && v >= 0.28 && v <= 0.72;
      const isCenterDot = Math.hypot(u - 0.5, v - 0.5) <= 0.11;
      const isStatusDot = Math.hypot(u - 0.74, v - 0.74) <= 0.11;

      if (isStatusDot) {
        // Emerald #10B981
        r = 16;
        g = 185;
        b = 129;
      } else if (isCrossH || isCrossV || isCenterDot) {
        r = 255;
        g = 255;
        b = 255;
      } else if (inFrame) {
        r = Math.round(r * 0.65 + 255 * 0.35);
        g = Math.round(g * 0.65 + 255 * 0.35);
        b = Math.round(b * 0.65 + 255 * 0.35);
      }

      // Anti-aliased outer corner edge
      if (dist > radius - 1) {
        a = Math.max(0, Math.min(255, Math.round((radius - dist) * 255)));
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idat = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

async function run() {
  fs.mkdirSync(distDir, { recursive: true });

  // 1. Rename Vite's index.html -> popup.html to match manifest.json
  const indexHtml = path.join(distDir, 'index.html');
  const popupHtml = path.join(distDir, 'popup.html');
  if (fs.existsSync(indexHtml)) {
    fs.renameSync(indexHtml, popupHtml);
  }

  // 2. Ensure manifest.json is present in dist/
  const srcManifest = path.join(publicDir, 'manifest.json');
  const dstManifest = path.join(distDir, 'manifest.json');
  if (fs.existsSync(srcManifest)) {
    fs.copyFileSync(srcManifest, dstManifest);
  }

  // 3. Generate valid PNG icons (16, 48, 128)
  const iconsDir = path.join(distDir, 'icons');
  fs.mkdirSync(iconsDir, { recursive: true });
  for (const size of [16, 48, 128]) {
    const png = generateStudioIconPng(size);
    fs.writeFileSync(path.join(iconsDir, `icon${size}.png`), png);
  }

  // 4. Bundle content script (IIFE for chrome.scripting.executeScript)
  await esbuild.build({
    entryPoints: [path.resolve(extRoot, 'src/content/index.ts')],
    outfile: path.join(distDir, 'content.js'),
    bundle: true,
    format: 'iife',
    target: 'chrome120',
    minify: true,
    sourcemap: false,
  });

  // 5. Bundle background service worker (ESM)
  await esbuild.build({
    entryPoints: [path.resolve(extRoot, 'src/background/index.ts')],
    outfile: path.join(distDir, 'background.js'),
    bundle: true,
    format: 'esm',
    target: 'chrome120',
    minify: true,
    sourcemap: false,
  });

  console.log('[extension] Built dist/popup.html, content.js, background.js, manifest.json & icons (16/48/128).');
}

run().catch((err) => {
  console.error('[extension] Build failed:', err);
  process.exit(1);
});
