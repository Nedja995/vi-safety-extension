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
  const manifestSrc = path.join(SRC, 'manifest', `manifest.${target}.json`);
  if (!fs.existsSync(manifestSrc)) {
    throw new Error(`No manifest for target: ${target}`);
  }

  const outDir = path.join(DIST, target);
  const webpackCfg = path.join(ROOT, 'webpack.config.js');

  // 1. Webpack bundle (handles cleaning, transpiling, and copying all assets + _locales)
  if (fs.existsSync(webpackCfg)) {
    execSync(
      `npx webpack --config webpack.config.js --env target=${target}`,
      { cwd: ROOT, stdio: 'inherit' }
    );
    return;
  }

  // 2. Fallback plain-copy build (only runs if webpack.config.js is absent)
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  fs.copyFileSync(manifestSrc, path.join(outDir, 'manifest.json'));

  const copyDirs = ['background', 'content', 'popup', 'options', 'shared', 'rules', 'assets'];
  for (const dir of copyDirs) {
    copyDir(path.join(SRC, dir), path.join(outDir, dir));
  }

  copyDir(path.join(ROOT, '_locales'), path.join(outDir, '_locales'));

  if (target === 'firefox') {
    const polyfillSrc = path.join(ROOT, 'node_modules', 'webextension-polyfill', 'dist', 'browser-polyfill.min.js');
    if (fs.existsSync(polyfillSrc)) {
      fs.copyFileSync(polyfillSrc, path.join(outDir, 'shared', 'browser-polyfill.js'));
    } else {
      console.warn('⚠️  webextension-polyfill not found — run npm install first.');
    }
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
