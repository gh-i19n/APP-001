import { nextJsConfig } from '@eventorch/eslint-config/next';

const config = [
  {
    ignores: ['.next/**', 'node_modules/**', 'dist/**', 'coverage/**', '.claude/**'],
  },
  ...nextJsConfig,
];

export default config;
