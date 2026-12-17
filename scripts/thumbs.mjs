/**
 * Download YouTube thumbnails into public/thumbs.
 * Run with `npm run thumbs`. Not part of the Cloudflare build.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "src/data/videos.ts"), "utf8");
const ids = [...source.matchAll(/youtubeId:\s*"([A-Za-z0-9_-]{11})"/g)].map((match) => match[1]);
const outDir = join(root, "public/thumbs");
const maxBytes = 100 * 1024;

if (ids.length === 0) {
  console.error("No youtubeId values found in src/data/videos.ts");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

for (const id of ids) {
  const input = await downloadStill(id);
  const webp = await encodeWebp(input);
  writeFileSync(join(outDir, `${id}.webp`), webp);
  const small = await sharp(webp)
    .resize({ width: 640, height: 360, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 72, effort: 5 })
    .toBuffer();
  writeFileSync(join(outDir, `${id}-640.webp`), small);
  const meta = await sharp(webp).metadata();
  console.log(`${id}.webp ${meta.width}x${meta.height} ${webp.length} bytes; 640 ${small.length} bytes`);
}

async function downloadStill(id) {
  const names = ["maxresdefault.jpg", "hqdefault.jpg"];
  for (const name of names) {
    const url = `https://i.ytimg.com/vi/${id}/${name}`;
    const response = await fetch(url);
    if (!response.ok) continue;
    const bytes = Buffer.from(await response.arrayBuffer());
    const meta = await sharp(bytes).metadata();
    const width = meta.width ?? 0;
    if (name === "maxresdefault.jpg" && width < 640) continue;
    if (width < 120) continue;
    console.log(`${id} from ${name} (${width}x${meta.height})`);
    return bytes;
  }
  throw new Error(`No usable thumbnail for ${id}`);
}

async function encodeWebp(input) {
  let quality = 74;
  let width = 1280;
  let webp = await sharp(input)
    .rotate()
    .resize({ width, height: 720, fit: "inside", withoutEnlargement: true })
    .webp({ quality, effort: 5 })
    .toBuffer();
  while (webp.length > maxBytes && quality > 46) {
    quality -= 8;
    webp = await sharp(input)
      .rotate()
      .resize({ width, height: 720, fit: "inside", withoutEnlargement: true })
      .webp({ quality, effort: 5 })
      .toBuffer();
  }
  while (webp.length > maxBytes && width > 640) {
    width -= 160;
    webp = await sharp(input)
      .rotate()
      .resize({ width, height: Math.round((width * 9) / 16), fit: "inside", withoutEnlargement: true })
      .webp({ quality: 60, effort: 5 })
      .toBuffer();
  }
  if (webp.length > maxBytes) {
    const jpeg = await sharp(input)
      .rotate()
      .resize({ width: 960, withoutEnlargement: true })
      .jpeg({ quality: 68, mozjpeg: true })
      .toBuffer();
    throw new Error(`WebP stayed above 100 KB (${webp.length}). JPEG would be ${jpeg.length}; lower the source or raise the cap.`);
  }
  return webp;
}
