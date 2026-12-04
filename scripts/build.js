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
 * Outputs to dist/<target>/
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC  = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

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
  const outDir = path.join(DIST, target);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Copy manifest
  const manifestSrc = path.join(SRC, 'manifest', `manifest.${target}.json`);
  if (!fs.existsSync(manifestSrc)) throw new Error(`No manifest for target: ${target}`);
  fs.copyFileSync(manifestSrc, path.join(outDir, 'manifest.json'));

  // 2. Copy source directories
  const copyDirs = ['background', 'content', 'popup', 'options', 'shared', 'rules', 'assets'];
  for (const dir of copyDirs) {
    copyDir(path.join(SRC, dir), path.join(outDir, dir));
  }

  // 2b. Copy _locales from project root
  copyDir(path.join(ROOT, '_locales'), path.join(outDir, '_locales'));
  console.log(`  ./${path.join(ROOT, '_locales')} dist/${target}/ ready.`);

  // 3. Firefox: inject real webextension-polyfill
  if (target === 'firefox') {
    const polyfillSrc = path.join(ROOT, 'node_modules', 'webextension-polyfill', 'dist', 'browser-polyfill.min.js');
    if (fs.existsSync(polyfillSrc)) {
      fs.copyFileSync(polyfillSrc, path.join(outDir, 'shared', 'browser-polyfill.js'));
    } else {
      console.warn('⚠️  webextension-polyfill not found — run npm install first.');
    }
  }

  // 4. Webpack bundle (if webpack.config.js present)
    const webpackCfg = path.join(ROOT, 'webpack.config.js');
    if (fs.existsSync(webpackCfg)) {
      execSync(
        `npx webpack --config webpack.config.js --env target=${target}`,
        { cwd: ROOT, stdio: 'inherit' }
      );
    }

    // 5. Copy _locales from project root (after webpack so clean builds don't wipe it)
    const localesSrc = path.join(ROOT, '_locales');
    if (fs.existsSync(localesSrc)) {
      copyDir(localesSrc, path.join(outDir, '_locales'));
      console.log(`  Copied _locales -> dist/${target}/_locales`);
    } else {
      console.warn(`⚠️  _locales not found at ${localesSrc}`);
    }
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}
