/**
 * Social / profile PNGs from public/favicon.svg (same mark as app icon).
 * Run: node scripts/generate-brand-social.mjs
 */
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "brand");
mkdirSync(outDir, { recursive: true });

const svg = readFileSync(join(root, "public/favicon.svg"));

/** Square PNGs — use 1024 for most social profile uploads. */
const exports = [
  { name: "spinluck-profile-1024.png", size: 1024 },
  { name: "spinluck-profile-512.png", size: 512 },
  { name: "spinluck-profile-400.png", size: 400 },
];

for (const { name, size } of exports) {
  const path = join(outDir, name);
  await sharp(svg).resize(size, size).png({ compressionLevel: 9 }).toFile(path);
  console.log(`Wrote public/brand/${name} (${size}×${size})`);
}
