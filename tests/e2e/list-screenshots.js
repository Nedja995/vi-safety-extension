/**
 * @fileoverview Playwright `globalTeardown`: prints every screenshot of the run.
 */

import { readdirSync } from 'node:fs';
import path from 'node:path';

/** @param {import('@playwright/test').FullConfig} config */
export default function listScreenshots({ projects: [{ outputDir }] }) {
  const pictures = readdirSync(outputDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.png'))
    .map(({ name }) => name)
    .sort();
  console.log(`\nScreenshots (${pictures.length}) in ${path.relative('.', outputDir)}:`);
  for (const name of pictures) console.log(`  ${name}`);
}
