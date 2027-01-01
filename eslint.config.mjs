import hooks from 'eslint-plugin-react-hooks';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['public/**', '.next/**', '.data/**', '.claude-logs/**', 'next-env.d.ts'] },
  ...ts.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': hooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      'one-var': ['error', 'never'],
      eqeqeq: 'error',
    },
  },
  { files: ['**/*.mjs'], rules: { '@typescript-eslint/no-unused-expressions': 'off' } },
);
