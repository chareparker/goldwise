#!/usr/bin/env node

/**
 * 测试运行脚本
 *
 * 一键跑全部测试：node tests/run-all-tests.js（或 npm test）
 *
 * 目录里的两类用例别混：
 *   - *.test.js  ：给 node 直接跑的用例脚本，用的是真实 localDatabase
 *                  （靠 tests/env.js 在 Node 下垫一个内存 localStorage）
 *   - *.spec.js  ：Playwright 的浏览器用例，必须在项目根目录跑
 *                  （playwright.config.js 在根目录，里面配了 baseURL 与 webServer）
 */

import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { execSync } from 'child_process'
import fs from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const projectRoot = join(__dirname, '..')

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
}

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

function runCommand(command, description, cwd) {
  log(`\n${'='.repeat(60)}`, 'cyan')
  log(description, 'bright')
  log('='.repeat(60), 'cyan')
  log(`执行：${command}\n`, 'yellow')

  try {
    execSync(command, { stdio: 'inherit', cwd })
    return true
  } catch (error) {
    log(`❌ 命令执行失败：${error.message}`, 'red')
    return false
  }
}

// node 侧用例：在 tests/ 目录下执行
const nodeSuites = [
  ['core-functions-test.js', '第一部分：核心功能测试（真实 localDatabase + request）'],
  ['integration-test.js', '第二部分：全量集成测试'],
  ['voice-parser.test.js', '第三部分：语音解析单元测试（含本地语义分类模型）'],
  ['recent-categories.test.js', '第三部分补充：最近使用分类排序测试'],
  ['transit-merge.test.js', '第三部分补充：公共交通重复分类合并（升级/恢复/幂等）'],
  ['drink-merge.test.js', '第三部分补充：烟酒茶并入饮料 + 手动分类新图标（升级/恢复/幂等）'],
  ['default-categories.test.js', '第三部分补充：v2.1 默认分类结构（仅全新用户）与旧用户数据保护'],
  ['category-compat.test.js', '第三部分补充：v2.1 分类改名兼容（CSV 导入映射新/旧分类名）'],
  ['backup-guard.test.js', '第三部分补充：v2.1 备份/恢复防护（空库不导出、空备份不导入、指针正确）'],
  ['data-safety.test.js', '第四部分：数据安全专项（损坏/配额/回滚）']
]

async function main() {
  log('\n' + '🚀'.repeat(20), 'bright')
  log('记账应用自动化测试套件', 'bright')
  log('🚀'.repeat(20) + '\n', 'bright')

  const results = { passed: 0, failed: 0, skipped: 0 }

  for (const [file, description] of nodeSuites) {
    log(`\n📦 ${description}`, 'magenta')
    const ok = runCommand(`node ${file}`, `运行 ${file}`, __dirname)
    ok ? results.passed++ : results.failed++
  }

  // E2E 测试（需要 Playwright 及其 chromium）
  log('\n🌐 第五部分：E2E 端到端测试', 'magenta')

  try {
    // 检查是否安装了 Playwright（在项目根目录解析依赖）
    execSync('npx playwright --version', { stdio: 'ignore', cwd: projectRoot })

    const ok = runCommand('npx playwright test tests/e2e-tests.spec.js', '运行 E2E 测试', projectRoot)
    ok ? results.passed++ : results.failed++
  } catch {
    log('⏭️  跳过 E2E 测试（未安装 Playwright）', 'yellow')
    log('提示：先执行 "npm install -D @playwright/test" 与 "npx playwright install chromium"', 'yellow')
    results.skipped++
  }

  log('\n' + '═'.repeat(60), 'cyan')
  log('测试总结', 'bright')
  log('═'.repeat(60), 'cyan')
  log(`通过：${results.passed} ✅`, 'green')
  log(`失败：${results.failed} ❌`, 'red')
  log(`跳过：${results.skipped} ⏭️`, 'yellow')
  log('═'.repeat(60) + '\n', 'cyan')

  generateReport(results)

  process.exit(results.failed > 0 ? 1 : 0)
}

function generateReport(results) {
  const total = results.passed + results.failed + results.skipped
  const report = {
    timestamp: new Date().toISOString(),
    results: {
      passed: results.passed,
      failed: results.failed,
      skipped: results.skipped,
      total,
      passRate: total > 0 ? ((results.passed / (results.passed + results.failed)) * 100).toFixed(2) + '%' : '0%'
    }
  }

  // 落到 test-results/（已在 .gitignore 里）。以前写在 tests/ 下，
  // 每次跑完都会污染工作区，被误当成源码提交
  const outputDir = join(projectRoot, 'test-results')
  fs.mkdirSync(outputDir, { recursive: true })
  const reportPath = join(outputDir, 'summary.json')
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))

  log(`📄 测试报告已生成：${reportPath}`, 'cyan')
  log('\n详细报告内容:', 'cyan')
  log(JSON.stringify(report, null, 2), 'magenta')
}

main().catch((error) => {
  log(`❌ 测试执行失败：${error.message}`, 'red')
  console.error(error)
  process.exit(1)
})
