/**
 * webpack.config.js — VI Safety Extension
 *
 * Used only when you want bundled/transpiled output.
 * For plain ES-module builds, scripts/build.js copies source directly.
 *
 * Run via build task: "Build Chrome (webpack)" in tasks.json
 */

import path from 'path';
import { fileURLToPath } from 'url';
import CopyPlugin from 'copy-webpack-plugin';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default (env = {}) => {
  const target = env.target ?? 'chrome';
  const isFirefox = target === 'firefox';
  const outDir = path.resolve(__dirname, 'dist', target);

  return {
    mode: 'production',
    devtool: false,

    entry: {
      'background/service-worker': isFirefox
        ? './src/background/background.firefox.js'
        : './src/background/service-worker.js',
      'content/content':   './src/content/content.js',
      'popup/popup':       './src/popup/popup.js',
      'options/options':   './src/options/options.js',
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
              presets: [['@babel/preset-env', { targets: { chrome: '109', firefox: '109' } }]],
            },
          },
        },
      ],
    },

    plugins: [
      new CopyPlugin({
        patterns: [
          { from: `src/manifest/manifest.${target}.json`, to: 'manifest.json' },
          { from: 'src/popup/popup.html',   to: 'popup/popup.html' },
          { from: 'src/popup/popup.css',    to: 'popup/popup.css' },
          { from: 'src/options/options.html', to: 'options/options.html' },
          { from: 'src/options/options.css',  to: 'options/options.css' },
          { from: 'src/content/content.css',  to: 'content/content.css' },
          { from: 'src/rules',              to: 'rules' },
          { from: 'src/assets',             to: 'assets' },
        ],
      }),
    ],

    optimization: {
      minimize: true,
    },
  };
};
