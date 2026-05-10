import { config } from '@eventorch/eslint-config/react-internal';

/** @type {import("eslint").Linter.Config} */
export default [
  ...config,
  {
    ignores: ['coverage/**'],
  },
];
