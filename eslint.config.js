import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import eslintConfigPrettier from 'eslint-config-prettier'
import importX from 'eslint-plugin-import-x'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  // 全局忽略
  globalIgnores(['**/dist', '**/node_modules', '**/*.d.ts']),

  // 基线规则
  {
    files: ['**/*.{js,jsx,ts,tsx,mjs,cjs}'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
    },
    rules: {
      complexity: ['error', { max: 15 }],
    },
  },

  // TS文件
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommended],
    languageOptions: {
      parserOptions: {
        project: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },

  // import排序规则
  {
    files: ['**/*.{js,jsx,ts,tsx,mjs,cjs}'],
    plugins: { 'import-x': importX },
    rules: {
      'import-x/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index', 'type'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
    },
  },

  // node环境
  {
    files: ['server/**/*.{ts,js,mjs,cjs}', '**/*.config.js', '**/*.config.ts', 'scripts/**/*'],
    languageOptions: {
      globals: globals.node,
    },
  },

  // browser环境
  {
    files: ['app/**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
  },

  // 双环境
  {
    files: ['shared/**/*.{ts,js}'],
    languageOptions: {
      globals: globals['shared-node-browser'],
    },
  },

  // prettier
  eslintConfigPrettier,
])
