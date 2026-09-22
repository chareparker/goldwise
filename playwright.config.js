/**
 * Playwright 测试配置文件
 * 
 * 配置 E2E 测试的运行参数
 */

import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  // 测试文件位置
  testDir: './tests',
  
  // 测试文件匹配模式
  testMatch: ['**/*.spec.js', '**/*.test.js'],
  
  // 超时时间
  timeout: 30 * 1000,
  
  // 每个测试的超时时间
  expect: {
    timeout: 5000
  },
  
  // 失败重试次数
  retries: process.env.CI ? 2 : 0,
  
  // 并行执行
  workers: process.env.CI ? 1 : undefined,
  
  // 报告配置
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['list'],
    ['json', { outputFile: 'test-results.json' }]
  ],
  
  // 共享配置
  use: {
    // 基础 URL
    baseURL: 'http://localhost:5173',
    
    // 浏览器选项
    headless: true,
    
    // 截图
    screenshot: 'only-on-failure',
    
    // 录屏
    video: 'retain-on-failure',
    
    // 追踪
    trace: 'retain-on-failure'
  },
  
  // 浏览器配置
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    },
    
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] }
    },
    
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] }
    },
    
    // 移动端测试
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] }
    },
    
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] }
    },
    
    // 平板测试
    {
      name: 'iPad',
      use: { ...devices['iPad Pro'] }
    }
  ],
  
  // Web 服务器配置（可选）
  // webServer: {
  //   command: 'npm run dev',
  //   url: 'http://localhost:5173',
  //   reuseExistingServer: !process.env.CI
  // }
})
