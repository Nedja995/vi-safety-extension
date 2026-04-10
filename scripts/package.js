/**
 * @fileoverview Store submission packager.
 *
 * Zips dist/<target>/ into a store-ready archive.
 *
 * Usage:
 *   node scripts/package.js --target=chrome
 *   node scripts/package.js --target=all
 *
 * Outputs: vi-safety-<target>-<version>.zip in project root.
 * Requires: npm install --save-dev archiver
 */

import fs from 'fs';
import path from 'path';
import { createWriteStream } from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT      = path.resolve(__dirname, '..');

const args    = Object.fromEntries(process.argv.slice(2).map((a) => a.replace('--', '').split('=')));
const TARGET  = args.target ?? 'chrome';
const TARGETS = TARGET === 'all' ? ['chrome', 'firefox', 'edge', 'safari'] : [TARGET];

// Read version from package.json
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

(async () => {
  let archiver;
  try {
    archiver = (await import('archiver')).default;
  } catch {
    console.error('❌  archiver not installed. Run: npm install --save-dev archiver');
    process.exit(1);
  }

  for (const target of TARGETS) {
    const srcDir  = path.join(ROOT, 'dist', target);
    const outFile = path.join(ROOT, `vi-safety-${target}-${version}.zip`);

    if (!fs.existsSync(srcDir)) {
      console.error(`❌  dist/${target}/ not found. Run: node scripts/build.js --target=${target}`);
      continue;
    }

    await new Promise((resolve, reject) => {
      const output  = createWriteStream(outFile);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => {
        console.log(`✅  ${path.basename(outFile)} (${(archive.pointer() / 1024).toFixed(1)} KB)`);
        resolve();
      });
      archive.on('error', reject);
      archive.pipe(output);
      archive.directory(srcDir, false); // flatten: contents of srcDir → root of zip
      archive.finalize();
    });
  }
})();
