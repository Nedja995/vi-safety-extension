/**
 * @fileoverview Cross-platform extension build script.
 *
 * Usage:
 *   node scripts/build.js --target=chrome   (default)
 *   node scripts/build.js --target=firefox
 *   node scripts/build.js --target=edge
 *   node scripts/build.js --target=safari
 *   node scripts/build.js --target=all
 *
 * Runs webpack once per target (webpack.config.js does the build).
 * Outputs to dist/<target>/
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC  = path.join(ROOT, 'src');

// ─── CLI args ─────────────────────────────────────────────────────────────────

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => a.replace('--', '').split('='))
);
const TARGET = args.target ?? 'chrome';
const TARGETS = TARGET === 'all'
  ? ['chrome', 'firefox', 'edge', 'safari']
  : [TARGET];

// ─── Build ────────────────────────────────────────────────────────────────────

for (const target of TARGETS) {
  console.log(`\n🔨 Building for ${target}…`);
  buildTarget(target);
  console.log(`✅ dist/${target}/ ready.`);
}

function buildTarget(target) {
  const manifestSrc = path.join(SRC, 'manifest', `manifest.${target}.json`);
  if (!fs.existsSync(manifestSrc)) {
    throw new Error(`No manifest for target: ${target}`);
  }

  execSync(
    `npx webpack --config webpack.config.js --env target=${target}`,
    { cwd: ROOT, stdio: 'inherit' }
  );
}
