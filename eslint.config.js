// ESLint configuration for VI Safety extension
// Flat-config format (ESLint ≥8.21, default from v9+)
import globals from "globals";

export default [
  {
    files: ['src/**/*.js', 'scripts/**/*.js', 'tests/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        // Browser globals
        window: 'readonly',
        document: 'readonly',
        console: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        location: 'readonly',
        history: 'readonly',
        URL: 'readonly',
        fetch: 'readonly',
        // WebExtension globals
        chrome: 'readonly',
        browser: 'readonly',
        // Node.js globals
        ...globals.node,
      },
    },
    rules: {
      // Correctness
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-undef': 'error',
      'eqeqeq': ['error', 'always'],
      'no-eval': 'error',
      'no-implied-eval': 'error',

      // Style (non-conflicting with Prettier)
      'no-console': 'off',
      'prefer-const': 'error',
      'no-var': 'error',
      'object-shorthand': 'error',
      'prefer-arrow-callback': 'error',
      'no-throw-literal': 'error',

      // Security
      'no-script-url': 'error',
    },
  },
  {
    // Relax rules for test files
    files: ['tests/**/*.js'],
    languageOptions: {
      globals: {
        describe: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        jest: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': 'off',
    },
  },
];
