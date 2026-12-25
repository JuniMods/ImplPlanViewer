import app from './plan-viewer/eslint.config.mjs'

/** For the pipeline scripts and their tests. ESLint uses the config next to it for the app. */
export default [
  ...app,
  {
    files: ['scripts/**/*.js', 'tests/**/*.js'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
]
