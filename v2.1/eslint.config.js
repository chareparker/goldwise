import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
  {
    // 构建产物、原生工程、静态资源、以及测试产物不参与 lint
    // （test-results / playwright-report 是 Playwright 生成的压缩 bundle，
    //   lint 它们会报出上百条无意义的错误，把真实问题淹掉）
    ignores: [
      'dist/**',
      'android/**',
      'node_modules/**',
      'tests/**',
      'public/**',
      'docs/**',
      'test-results/**',
      'playwright-report/**'
    ]
  },
  js.configs.recommended,
  ...pluginVue.configs['flat/essential'],
  {
    files: ['**/*.{js,mjs,vue}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
        // 由 Android 原生层注入的全局对象（见 utils/haptic.js，使用前有 typeof 守卫）
        AndroidVibrator: 'readonly'
      }
    },
    rules: {
      // 保留诊断用的 console.warn/error（线上可查），测试脚本也大量打印，不做限制
      'no-console': 'off',
      // 存量未使用变量较多，先降级为提示，避免 lint 直接失败
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
      // 空块多为有意的容错写法，例如 .catch(() => {})
      'no-empty': ['warn', { allowEmptyCatch: true }],
      // 单文件组件多为页面级命名，允许单词名
      'vue/multi-word-component-names': 'off',
      // 以下为 ESLint 10 新增/偏严格的规则，存量代码较多，先降级为提示
      'no-useless-assignment': 'warn',
      'no-case-declarations': 'warn',
      'no-useless-catch': 'warn',
      // 重新抛错时要求带 { cause }，改动面大且不影响功能，先关闭
      'preserve-caught-error': 'off',
      // backup.js 里用正则剔除控制字符是刻意为之
      'no-control-regex': 'off'
    }
  }
]
