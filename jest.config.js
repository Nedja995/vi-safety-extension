/**
 * jest.config.js — ViGuard Extension
 * Explicit config file (keeps package.json clean).
 */
export default {
  testEnvironment: 'node',

  // Native ESM — no transform needed for modern Node
  transform: {},

  // Only pick up files under tests/
  testMatch: ['**/tests/**/*.test.js'],

  // Module path aliases matching webpack.config.js
  moduleNameMapper: {
    '^@shared/(.*)$': '<rootDir>/src/shared/$1',
    '^@utils/(.*)$': '<rootDir>/src/utils/$1',
  },

  // Coverage
  collectCoverageFrom: [
    'src/shared/**/*.js',
    'src/utils/**/*.js',
    '!src/shared/browser-polyfill.js', // environment shim — not testable in Node
  ],

  coverageReporters: ['text', 'lcov'],
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },

  // Quiet by default: summary and failures only. Full output: `npm test -- --verbose --silent=false`
  verbose: false,
  silent: true,
};
