import { defineConfig, devices } from '@playwright/test'

/**
 * 存金有道 E2E 测试配置
 *
 * 关键点（之前配置错的几处，别再改回去）：
 * 1. dev server 端口是 vite.config.js 里的 15173，不是 Vite 默认的 5173；
 *    应用又是 hash 路由，所以页面地址形如 http://localhost:15173/#/record
 * 2. testMatch 只匹配 *.spec.js。tests/ 下另有一批 node 断言脚本（*.test.js，
 *    由 run-all-tests.js 用 node 直接跑），它们不是 Playwright 用例，
 *    被匹配进来会当成浏览器测试执行并报错
 * 3. webServer 打开，Playwright 会自己拉起 dev server；本地已经在跑 dev
 *    就直接复用，不用手动开。reuseExistingServer 必须写死 true，不能写
 *    !process.env.CI——Trae 的集成终端默认把 CI 设成 true，会被判定成
 *    「不可复用」，只要本地还开着一个 dev server 就直接报 port already used
 * 4. 只跑 chromium。firefox / webkit / 各移动端模拟需要额外下载浏览器，
 *    在没装的情况下会整批失败；移动端/桌面端布局差异改用 setViewportSize 覆盖
 */

const PORT = 15173
const BASE_URL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: './tests',
  testMatch: ['**/*.spec.js'],

  timeout: 30 * 1000,
  expect: { timeout: 5000 },

  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  fullyParallel: false,

  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['list'],
    ['json', { outputFile: 'test-results/results.json' }]
  ],

  outputDir: 'test-results',

  use: {
    baseURL: BASE_URL,
    headless: true,
    screenshot: 'only-on-failure',
    video: 'off',
    trace: 'retain-on-failure'
  },

  webServer: {
    command: 'npm run dev',
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 60 * 1000
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ]
})
