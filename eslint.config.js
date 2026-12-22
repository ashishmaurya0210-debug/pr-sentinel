import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage', 'bench/results', 'bench/fixtures'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      // The engine must stay pure: no GitHub, Express or network code inside it.
      'no-restricted-imports': 'off',
    },
  },
  {
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['express', 'express/*'], message: 'Engine must not import Express.' },
            { group: ['@octokit/*', 'octokit'], message: 'Engine must not import GitHub clients.' },
            {
              group: ['**/server/**', '**/github/**', '**/worker/**', '**/db/**'],
              message: 'Engine is pure: no adapters.',
            },
          ],
        },
      ],
    },
  },
);
