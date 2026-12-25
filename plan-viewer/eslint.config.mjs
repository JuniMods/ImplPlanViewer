import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import vue from 'eslint-plugin-vue'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// Also the base of `../eslint.config.mjs`, which adds the pipeline scripts.
export default defineConfig(
  globalIgnores(['dist/', 'coverage/', 'reports/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  // After typescript-eslint, because both set a parser and `.vue` files need the one of Vue.
  vue.configs['flat/recommended'],
  prettier,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/enforce-style-attribute': ['error', { allow: ['scoped'] }],
      // Part of the recommended rules until ESLint 8.
      'no-inner-declarations': ['error', 'functions', { blockScopedFunctions: 'disallow' }],
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: { parser: tseslint.parser },
    },
  },
  {
    // A forgotten `await` hides errors, and a test without it passes before its checks have run.
    files: ['**/*.{ts,vue}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.vue'],
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
    },
  }
)
