import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import CopyPlugin from 'copy-webpack-plugin';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Single version source: package.json `version` is written into every manifest. */
const { version: packageVersion } = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')
);

/** @param {Buffer} content manifest source without a `version` field */
const withPackageVersion = (content) => {
  const manifest = JSON.parse(content.toString());
  return JSON.stringify({ ...manifest, version: packageVersion }, null, 2);
};

export default (env = {}) => {
  const target = env.target ?? 'chrome';
  const isFirefox = target === 'firefox';
  const outDir = path.resolve(__dirname, 'dist', target);

  // Match the exact filename expected by each manifest
  const backgroundEntry = isFirefox
    ? { 'background/background.firefox': './src/background/background.firefox.js' }
    : { 'background/service-worker': './src/background/service-worker.js' };

  const copyPatterns = [
    { from: `src/manifest/manifest.${target}.json`, to: 'manifest.json', transform: withPackageVersion },
    { from: 'src/_locales',           to: '_locales' },
    { from: 'src/popup/popup.html',   to: 'popup/popup.html' },
    { from: 'src/popup/popup.css',    to: 'popup/popup.css' },
    { from: 'src/options/options.html', to: 'options/options.html' },
    { from: 'src/options/options.css',  to: 'options/options.css' },
    { from: 'src/content/content.css',  to: 'content/content.css' },
    { from: 'src/rules',              to: 'rules' },
    { from: 'src/assets',             to: 'assets' },
  ];

  // Block page (AD-10) — redirect target of DNR (MV3) and webRequest (Firefox MV2, B-12)
  copyPatterns.push(
    { from: 'src/blockpage/blockpage.html', to: 'blockpage/blockpage.html' },
    { from: 'src/blockpage/blockpage.css', to: 'blockpage/blockpage.css' },
  );

  // Include webextension-polyfill for Firefox builds
  if (isFirefox) {
    copyPatterns.push({
      from: 'node_modules/webextension-polyfill/dist/browser-polyfill.min.js',
      to: 'shared/browser-polyfill.js',
    });
  }

  return {
    mode: 'production',
    devtool: false,

    entry: {
      ...backgroundEntry,
      'content/content': './src/content/content.js',
      'popup/popup':     './src/popup/popup.js',
      'options/options': './src/options/options.js',
      'blockpage/blockpage': './src/blockpage/blockpage.js',
    },

    output: {
      path: outDir,
      filename: '[name].js',
      clean: true,
    },

    resolve: {
      extensions: ['.js'],
      alias: {
        '@shared': path.resolve(__dirname, 'src/shared'),
      },
    },

    module: {
      rules: [
        {
          test: /\.js$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              presets: [['@babel/preset-env', { targets: { chrome: '120', firefox: '109' } }]],
            },
          },
        },
      ],
    },

    plugins: [
      new CopyPlugin({ patterns: copyPatterns }),
    ],

    optimization: {
      minimize: true,
    },

    // Static rule lists are read by the browser from the package, not downloaded
    // by a page — webpack's bundle-size hints do not apply to them.
    performance: {
      assetFilter: (asset) => !asset.startsWith('rules/'),
    },
  };
};
