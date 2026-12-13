// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

// The engine must never read the clock: the order date decides which rules apply (brief 1.2).
const noClock = [
  {
    selector: "NewExpression[callee.name='Date']",
    message: 'Do not construct Date: use core/dates.ts. The order date decides the rules, never the clock.',
  },
  {
    selector: "CallExpression[callee.name='Date']",
    message: 'Do not call Date(): use core/dates.ts.',
  },
  {
    selector: "MemberExpression[object.name='Date'][property.name='now']",
    message: 'Do not read the system clock (Date.now).',
  },
  {
    selector: "MemberExpression[object.name='performance'][property.name='now']",
    message:
      'Do not read the system clock in engine code (performance.now). Timing scripts live outside src/.',
  },
];

export default tseslint.config(
  { ignores: ['dist/', 'dist-llm-address-parser/', 'node_modules/', 'load/', 'coverage/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: {
      'no-restricted-syntax': ['error', ...noClock],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
