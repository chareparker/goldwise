#!/usr/bin/env node

/**
 * 测试运行脚本
 * 
 * 一键运行所有测试
 * 
 * 使用方式:
 * node tests/run-all-tests.js
 */

import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { execSync } from 'child_process'
import fs from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
}

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

function runCommand(command, description) {
  log(`\n${'='.repeat(60)}`, 'cyan')
  log(description, 'bright')
  log('='.repeat(60), 'cyan')
  log(`执行：${command}\n`, 'yellow')
  
  try {
    execSync(command, { 
      stdio: 'inherit',
      cwd: __dirname
    })
    return true
  } catch (error) {
    log(`❌ 命令执行失败：${error.message}`, 'red')
    return false
  }
}

async function main() {
  log('\n' + '🚀'.repeat(20), 'bright')
  log('记账应用自动化测试套件', 'bright')
  log('🚀'.repeat(20) + '\n', 'bright')
  
  const results = {
    passed: 0,
    failed: 0,
    skipped: 0
  }
  
  // 1. 核心功能测试
  log('\n📦 第一部分：核心功能测试', 'magenta')
  const coreTestResult = runCommand(
    'node core-functions-test.js',
    '运行核心功能测试'
  )
  
  if (coreTestResult) {
    results.passed++
  } else {
    results.failed++
  }
  
  // 2. 计算器测试
  log('\n🧮 第二部分：计算器功能测试', 'magenta')
  const calculatorTestResult = runCommand(
    'node calculator.enhanced.test.js',
    '运行计算器增强测试'
  )
  
  if (calculatorTestResult) {
    results.passed++
  } else {
    results.failed++
  }
  
  // 3. 分类管理测试
  log('\n📁 第三部分：分类管理测试', 'magenta')
  const categoriesTestResult = runCommand(
    'node categories.test.js',
    '运行分类管理测试'
  )
  
  if (categoriesTestResult) {
    results.passed++
  } else {
    results.failed++
  }
  
  // 4. 账户管理测试
  log('\n💳 第四部分：账户管理测试', 'magenta')
  const accountsTestResult = runCommand(
    'node accounts.test.js',
    '运行账户管理测试'
  )
  
  if (accountsTestResult) {
    results.passed++
  } else {
    results.failed++
  }
  
  // 5. 统计功能测试
  log('\n📊 第五部分：统计功能测试', 'magenta')
  const statisticsTestResult = runCommand(
    'node statistics.test.js',
    '运行统计功能测试'
  )
  
  if (statisticsTestResult) {
    results.passed++
  } else {
    results.failed++
  }
  
  // 6. 流水记录测试
  log('\n📝 第六部分：流水记录测试', 'magenta')
  const transactionsTestResult = runCommand(
    'node transactions.test.js',
    '运行流水记录测试'
  )
  
  if (transactionsTestResult) {
    results.passed++
  } else {
    results.failed++
  }
  
  // 7. E2E 测试（如果安装了 Playwright）
  log('\n🌐 第七部分：E2E 端到端测试', 'magenta')
  
  try {
    // 检查是否安装了 Playwright
    execSync('npx playwright --version', { stdio: 'ignore' })
    
    const e2eTestResult = runCommand(
      'npx playwright test e2e-tests.spec.js',
      '运行 E2E 测试'
    )
    
    if (e2eTestResult) {
      results.passed++
    } else {
      results.failed++
    }
  } catch (error) {
    log('⏭️  跳过 E2E 测试（未安装 Playwright）', 'yellow')
    log('提示：运行 "npm install -D @playwright/test" 安装 Playwright', 'yellow')
    results.skipped++
  }
  
  // 打印总结
  log('\n' + '═'.repeat(60), 'cyan')
  log('测试总结', 'bright')
  log('═'.repeat(60), 'cyan')
  log(`通过：${results.passed} ✅`, 'green')
  log(`失败：${results.failed} ❌`, 'red')
  log(`跳过：${results.skipped} ⏭️`, 'yellow')
  log('═'.repeat(60) + '\n', 'cyan')
  
  // 生成测试报告
  generateReport(results)
  
  // 返回退出码
  process.exit(results.failed > 0 ? 1 : 0)
}

function generateReport(results) {
  const report = {
    timestamp: new Date().toISOString(),
    results: {
      passed: results.passed,
      failed: results.failed,
      skipped: results.skipped,
      total: results.passed + results.failed + results.skipped,
      passRate: ((results.passed / (results.passed + results.failed)) * 100).toFixed(2) + '%'
    }
  }
  
  const reportPath = join(__dirname, 'test-results.json')
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))
  
  log(`📄 测试报告已生成：${reportPath}`, 'cyan')
  log(`\n详细报告内容:`, 'cyan')
  log(JSON.stringify(report, null, 2), 'blue')
}

// 运行主函数
main().catch(error => {
  log(`❌ 测试执行失败：${error.message}`, 'red')
  console.error(error)
  process.exit(1)
})
