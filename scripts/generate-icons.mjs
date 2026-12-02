/**
 * Generates every brand asset from one vector source of truth:
 *  - public/brand/{mark,logo-light,logo-dark}.svg
 *  - public/icons/icon-*.png (all PWA sizes), maskable variants, apple-touch-icon
 *  - public/favicon.ico (16/32/48 PNG-in-ICO), public/favicon.svg
 *  - public/og-default.png (1200x630)
 *  - src/components/brand/wordmark-path.ts (the same wordmark path for in-app use)
 * Run: npm run icons
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import opentype from "opentype.js";
import sharp from "sharp";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const BRAND = {
  coral: "#FF5B37",
  ink: "#16121F",
  cream: "#FFF6EA",
  lime: "#C8F560",
};

const SIZES = [16, 32, 48, 72, 96, 128, 144, 152, 192, 256, 384, 512];

/** Speech bubble with a wink + smirk. Coordinates are in a 512 box. */
function markInner({ bubble = BRAND.cream, face = BRAND.ink, sparkle = BRAND.lime } = {}) {
  return `
  <path d="M140 132H372A64 64 0 0 1 436 196V300A64 64 0 0 1 372 364H234L150 426C141 432 130 426 131 416L136 364A64 64 0 0 1 76 300V196A64 64 0 0 1 140 132Z" fill="${bubble}"/>
  <path d="M166 262Q199 222 232 262" fill="none" stroke="${face}" stroke-width="26" stroke-linecap="round"/>
  <circle cx="318" cy="248" r="25" fill="${face}"/>
  <path d="M232 306Q266 326 300 300" fill="none" stroke="${face}" stroke-width="20" stroke-linecap="round"/>
  <path d="M414 64C418 92 428 102 456 106C428 110 418 120 414 148C410 120 400 110 372 106C400 102 410 92 414 64Z" fill="${sparkle}"/>`;
}

function markSvg({ radius = 116, scale = 1, background = BRAND.coral } = {}) {
  const offset = (512 - 512 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="${radius}" fill="${background}"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})">${markInner()}</g>
</svg>`;
}

async function wordmark() {
  const fontPath = require.resolve("@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff");
  const buf = await readFile(fontPath);
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const size = 200;
  const unit = size / font.unitsPerEm;
  // Manual layout (advance + kerning) — avoids opentype.js GSUB features this font uses.
  const layout = (ox, oy) => {
    const glyphs = [..."lowkie"].map((ch) => font.charToGlyph(ch));
    const combined = new opentype.Path();
    let x = ox;
    glyphs.forEach((g, i) => {
      combined.extend(g.getPath(x, oy, size));
      const next = glyphs[i + 1];
      const kern = next ? font.getKerningValue(g, next) : 0;
      x += (g.advanceWidth + kern) * unit - size * 0.02;
    });
    return combined;
  };
  const bb = layout(0, 0).getBoundingBox();
  // Normalise so the path starts at (0,0).
  const shifted = layout(-bb.x1, -bb.y1);
  return { d: shifted.toPathData(2), width: Math.ceil(bb.x2 - bb.x1), height: Math.ceil(bb.y2 - bb.y1) };
}

function logoSvg(word, textColor) {
  const markSize = 160;
  const gap = 36;
  const scale = markSize / word.height > 1.2 ? 0.62 : 0.62;
  const wordW = word.width * scale;
  const wordH = word.height * scale;
  const width = Math.ceil(markSize + gap + wordW);
  const height = markSize;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Lowkie">
  <g transform="scale(${markSize / 512})"><rect width="512" height="512" rx="116" fill="${BRAND.coral}"/>${markInner()}</g>
  <g transform="translate(${markSize + gap} ${(height - wordH) / 2 + 6}) scale(${scale})"><path d="${word.d}" fill="${textColor}"/></g>
</svg>`;
}

function icoFromPngs(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  for (const { size, data } of pngs) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

async function main() {
  const brandDir = path.join(root, "public", "brand");
  const iconDir = path.join(root, "public", "icons");
  await mkdir(brandDir, { recursive: true });
  await mkdir(iconDir, { recursive: true });

  const word = await wordmark();
  const mark = markSvg();
  await writeFile(path.join(brandDir, "mark.svg"), mark);
  await writeFile(path.join(root, "public", "favicon.svg"), mark);
  await writeFile(path.join(brandDir, "logo-light.svg"), logoSvg(word, BRAND.ink));
  await writeFile(path.join(brandDir, "logo-dark.svg"), logoSvg(word, BRAND.cream));

  // "any" purpose icons keep the rounded squircle on a transparent canvas.
  for (const size of SIZES) {
    await sharp(Buffer.from(mark)).resize(size, size).png().toFile(path.join(iconDir, `icon-${size}.png`));
  }
  // Maskable: full-bleed background, mark inside the 80% safe zone.
  const maskable = markSvg({ radius: 0, scale: 0.72 });
  for (const size of [192, 512]) {
    await sharp(Buffer.from(maskable)).resize(size, size).png().toFile(path.join(iconDir, `maskable-${size}.png`));
  }
  // Apple touch icon: iOS applies its own rounding, so it must be opaque & square.
  const apple = markSvg({ radius: 0, scale: 0.86 });
  await sharp(Buffer.from(apple)).resize(180, 180).flatten({ background: BRAND.coral }).png().toFile(path.join(iconDir, "apple-touch-icon.png"));
  await sharp(Buffer.from(apple)).resize(180, 180).flatten({ background: BRAND.coral }).png().toFile(path.join(root, "public", "apple-touch-icon.png"));

  const icoPngs = [];
  for (const size of [16, 32, 48]) {
    icoPngs.push({ size, data: await sharp(Buffer.from(mark)).resize(size, size).png().toBuffer() });
  }
  await writeFile(path.join(root, "public", "favicon.ico"), icoFromPngs(icoPngs));

  // Default Open Graph image.
  const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${BRAND.ink}"/>
  <circle cx="1080" cy="80" r="260" fill="${BRAND.coral}" opacity="0.9"/>
  <circle cx="120" cy="620" r="180" fill="${BRAND.lime}" opacity="0.85"/>
  <g transform="translate(96 150) scale(0.42)"><rect width="512" height="512" rx="116" fill="${BRAND.coral}"/>${markInner()}</g>
  <g transform="translate(340 190) scale(0.72)"><path d="${word.d}" fill="${BRAND.cream}"/></g>
  <text x="100" y="470" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="54" fill="${BRAND.cream}">Say it lowkie. Answer it loud.</text>
  <text x="100" y="530" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="${BRAND.cream}" opacity="0.75">Anonymous messages from your people — turned into stories.</text>
</svg>`;
  await sharp(Buffer.from(og)).png().toFile(path.join(root, "public", "og-default.png"));

  const ts = `// Generated by scripts/generate-icons.mjs — do not edit by hand.\nexport const WORDMARK_PATH = ${JSON.stringify(word.d)};\nexport const WORDMARK_WIDTH = ${word.width};\nexport const WORDMARK_HEIGHT = ${word.height};\n`;
  await mkdir(path.join(root, "src", "components", "brand"), { recursive: true });
  await writeFile(path.join(root, "src", "components", "brand", "wordmark-path.ts"), ts);
  process.stdout.write(`Brand assets generated (${SIZES.length} icon sizes + maskable + apple + ico + og).\n`);
}

main().catch((e) => {
  process.stderr.write(String(e?.stack ?? e) + "\n");
  process.exit(1);
});
