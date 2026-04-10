/**
 * @fileoverview SVG → PNG icon generator.
 *
 * Requires: npm install sharp
 * Usage:    node scripts/generate-icons.js
 *
 * Reads src/assets/icons/icon.svg and outputs
 * icon-16.png, icon-32.png, icon-48.png, icon-128.png
 * into the same directory.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICONS_DIR = path.resolve(__dirname, '../src/assets/icons');
const SVG_SRC   = path.join(ICONS_DIR, 'icon.svg');
const SIZES     = [16, 32, 48, 128];

(async () => {
  // Dynamically require sharp so the script fails gracefully if not installed
  let sharp;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    console.error('❌ sharp not installed. Run: npm install --save-dev sharp');
    process.exit(1);
  }

  if (!fs.existsSync(SVG_SRC)) {
    console.error(`❌ Source SVG not found: ${SVG_SRC}`);
    console.info('   Create src/assets/icons/icon.svg first.');
    process.exit(1);
  }

  const svgBuffer = fs.readFileSync(SVG_SRC);

  for (const size of SIZES) {
    const outPath = path.join(ICONS_DIR, `icon-${size}.png`);
    const img = sharp(svgBuffer).resize(size, size).png()
    await img.toFile(outPath);
    console.log(`✅ icon-${size}.png`);
  }

  console.log('\n🎨 All icons generated.');
})();
