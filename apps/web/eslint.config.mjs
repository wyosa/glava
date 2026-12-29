import antfu, { renameRules } from '@antfu/eslint-config'
import typescript from '@typescript-eslint/eslint-plugin'
import prettierConflicts from 'eslint-config-prettier'

export default antfu(
   {
      typescript: {
         parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
         tsconfigPath: './tsconfig.json',
         filesTypeAware: ['app/**/*.{ts,vue}', 'server/**/*.ts', 'shared/**/*.ts'],
         overridesTypeAware: {
            ...renameRules(typescript.configs['recommended-type-checked'].rules, { '@typescript-eslint': 'ts' }),
            'ts/consistent-type-imports': ['error', { prefer: 'type-imports', fixStyle: 'separate-type-imports' }],
            'ts/no-shadow': 'error',
            'ts/promise-function-async': 'error',
            'ts/switch-exhaustiveness-check': 'error',
         },
      },
      vue: {
         overrides: {
            'vue/no-v-html': 'error',
            'vue/define-props-declaration': ['error', 'type-based'],
            'vue/define-emits-declaration': ['error', 'type-based'],
            'vue/no-unused-refs': 'error',
            'vue/no-unused-properties': 'error',
         },
      },
      stylistic: false,
      formatters: false,
      markdown: false,
      ignores: ['.nuxt/**', '.output/**', 'server/migrations/**'],
   },
   prettierConflicts,
   {
      files: ['**/*.{ts,mjs,vue}'],
      rules: {
         curly: ['error', 'all'],
         eqeqeq: ['error', 'always'],
         'no-nested-ternary': 'error',
         complexity: ['error', { max: 12 }],
         'max-depth': ['error', 3],
         'max-params': ['error', 4],
      },
   },
)
