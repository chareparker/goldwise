# 记账应用自动化测试指南

## 📋 目录

- [概述](#概述)
- [测试架构](#测试架构)
- [快速开始](#快速开始)
- [测试模块说明](#测试模块说明)
- [编写新测试](#编写新测试)
- [最佳实践](#最佳实践)
- [故障排查](#故障排查)

---

## 🎯 概述

本项目提供完整的自动化测试解决方案，包括:

1. **单元测试**: 测试工具函数、业务逻辑
2. **集成测试**: 测试模块间交互、API 调用
3. **E2E 测试**: 测试完整用户流程 (使用 Playwright)

### 测试覆盖范围

| 模块 | 测试文件 | 用例数 | 状态 |
|------|---------|--------|------|
| 计算器功能 | calculator.enhanced.test.js | 24 | ✅ 完成 |
| 分类管理 | categories.test.js | 17 | ✅ 完成 |
| 账户管理 | accounts.test.js | 11 | ✅ 完成 |
| 统计功能 | statistics.test.js | 17 | ✅ 完成 |
| 流水记录 | transactions.test.js | 13 | ✅ 完成 |
| 核心功能 | core-functions-test.js | 50+ | ✅ 完成 |
| E2E 测试 | e2e-tests.spec.js | 30+ | ✅ 完成 |

---

## 🏗️ 测试架构

### 目录结构

```
frontend/
├── tests/
│   ├── run-all-tests.js              # 测试运行器 (总入口)
│   ├── core-functions-test.js        # 核心功能测试
│   ├── calculator.enhanced.test.js   # 计算器测试
│   ├── categories.test.js            # 分类管理测试
│   ├── accounts.test.js              # 账户管理测试
│   ├── statistics.test.js            # 统计功能测试
│   ├── transactions.test.js          # 流水记录测试
│   ├── e2e-tests.spec.js             # E2E 测试 (Playwright)
│   ├── comprehensive-test-suite.js   # 综合测试套件
│   ├── setup.js                      # 测试配置
│   └── test-spec.md                  # 测试规范文档
├── playwright.config.js              # Playwright 配置
└── package.json                      # 测试脚本配置
```

### 技术栈

- **测试运行器**: Node.js (原生)
- **E2E 测试**: Playwright
- **Mock 数据**: localDatabase.js (本地 SQLite)
- **API Mock**: request.js (统一 API 层)

---

## 🚀 快速开始

### 安装依赖

```bash
# 安装基础依赖
cd frontend
npm install

# 安装 Playwright (E2E 测试可选)
npm install -D @playwright/test

# 安装 Playwright 浏览器
npx playwright install
```

### 运行测试

#### 方式 1: 运行所有测试

```bash
# 使用 npm 脚本
npm test

# 或直接运行
node tests/run-all-tests.js
```

#### 方式 2: 运行单个模块

```bash
# 核心功能测试
npm run test:core

# 计算器测试
npm run test:calculator

# 分类管理测试
npm run test:categories

# 账户管理测试
npm run test:accounts

# 统计功能测试
npm run test:statistics

# 流水记录测试
npm run test:transactions

# E2E 测试
npm run test:e2e

# E2E 测试 (UI 模式)
npm run test:e2e:ui
```

#### 方式 3: 运行单个测试文件

```bash
# 直接运行测试文件
node tests/core-functions-test.js
node tests/calculator.enhanced.test.js
```

### 查看测试报告

```bash
# 查看 HTML 报告
npm run test:report

# 或手动打开
npx playwright show-report
```

---

## 📚 测试模块说明

### 1. 核心功能测试 (core-functions-test.js)

**测试内容**:
- 数据库 CRUD 操作
- API 请求处理
- 数据完整性验证
- 边界条件处理

**示例**:
```javascript
await test.run('应该成功执行插入操作', async () => {
  const result = await localDatabaseService.execute(
    'INSERT INTO categories (name, type) VALUES (?, ?)',
    ['测试分类', 'expense']
  )
  if (!result.insertId || result.insertId <= 0) {
    throw new Error('插入失败')
  }
})
```

### 2. 计算器测试 (calculator.enhanced.test.js)

**测试内容**:
- 基本四则运算
- 连续运算
- 小数运算
- 清除/删除功能
- 边界条件 (除以零、超长数字等)

**运行**:
```bash
npm run test:calculator
```

### 3. 分类管理测试 (categories.test.js)

**测试内容**:
- 分类 CRUD 操作
- 一二级分类关系
- 图标选择
- 分类排序 (拖拽)
- 删除校验 (有子分类时)

**运行**:
```bash
npm run test:categories
```

### 4. 账户管理测试 (accounts.test.js)

**测试内容**:
- 账户 CRUD 操作
- 账户类型 (现金/银行卡/信用卡)
- 余额计算
- 额度/账单日设置

**运行**:
```bash
npm run test:accounts
```

### 5. 统计功能测试 (statistics.test.js)

**测试内容**:
- 财务概览计算
- 分类统计
- 月度趋势
- 时间筛选

**运行**:
```bash
npm run test:statistics
```

### 6. 流水记录测试 (transactions.test.js)

**测试内容**:
- 交易 CRUD 操作
- 筛选功能 (时间/类型/分类)
- 统计计算
- 分页加载

**运行**:
```bash
npm run test:transactions
```

### 7. E2E 测试 (e2e-tests.spec.js)

**测试内容**:
- 完整用户流程
- UI 交互
- 页面导航
- 响应式布局
- 无障碍功能

**测试场景**:
- 记一笔支出
- 记一笔收入
- 使用计算器
- 管理分类
- 管理账户
- 查看统计
- 筛选流水

**运行**:
```bash
npm run test:e2e
```

---

## ✍️ 编写新测试

### 测试模板

#### 核心功能测试模板

```javascript
import { localDatabaseService } from '../src/utils/localDatabase.js'
import { request } from '../src/utils/request.js'

class TestRunner {
  constructor() {
    this.passed = 0
    this.failed = 0
  }

  async run(name, testFn) {
    try {
      await testFn()
      this.passed++
      console.log(`✅ ${name}`)
    } catch (error) {
      this.failed++
      console.error(`❌ ${name}`)
      console.error(`   错误：${error.message}`)
    }
  }
}

const test = new TestRunner()

async function runTests() {
  // 初始化
  await localDatabaseService.init()
  
  // 编写测试
  await test.run('测试用例名称', async () => {
    // 测试逻辑
    const result = await request.get('/categories')
    if (!Array.isArray(result)) {
      throw new Error('测试结果不符合预期')
    }
  })
  
  // 打印总结
  console.log(`通过：${test.passed}, 失败：${test.failed}`)
}

runTests()
```

#### E2E 测试模板

```javascript
import { test, expect } from '@playwright/test'

test.describe('功能名称', () => {
  test('应该完成某个操作', async ({ page }) => {
    // 1. 打开页面
    await page.goto('http://localhost:5173/record')
    
    // 2. 执行操作
    await page.click('button:has-text("保存")')
    
    // 3. 验证结果
    await page.waitForSelector('.toast', { state: 'visible' })
    const toastText = await page.textContent('.toast')
    expect(toastText).toContain('成功')
  })
})
```

### 测试命名规范

- **核心功能测试**: `应该 + 预期结果`
  - ✅ `应该成功执行插入操作`
  - ✅ `应该处理超大金额`
  
- **E2E 测试**: `应该 + 用户操作 + 预期结果`
  - ✅ `应该成功记录一笔支出`
  - ✅ `应该支持筛选功能`

### 断言方法

```javascript
// 值相等
expect(actual).toBe(expected)

// 类型检查
expect(value).toBeDefined()
expect(value).toBeUndefined()
expect(value).toBeNull()

// 数组检查
expect(array).toHaveLength(5)
expect(array).toContain(item)

// 字符串检查
expect(string).toContain('substring')
expect(string).toMatch(/regex/)

// 对象检查
expect(object).toHaveProperty('key')
expect(object).toEqual({ key: 'value' })

// 布尔值
expect(value).toBeTruthy()
expect(value).toBeFalsy()
```

---

## 📖 最佳实践

### 1. 测试数据管理

```javascript
// ✅ 好的做法：使用辅助函数创建测试数据
const category = await createTestCategory({ name: '测试分类' })

// ❌ 不好的做法：直接插入数据
await localDatabaseService.execute(
  'INSERT INTO categories ...',
  [...]
)
```

### 2. 测试清理

```javascript
// ✅ 好的做法：测试后清理数据
afterEach(async () => {
  await clearDatabase()
})

// 或使用事务回滚
await localDatabaseService.executeTransaction(operations)
```

### 3. 异步测试

```javascript
// ✅ 好的做法：使用 async/await
await test.run('异步测试', async () => {
  const result = await request.get('/transactions')
  expect(result).toBeDefined()
})

// ❌ 不好的做法：使用回调
test.run('异步测试', () => {
  request.get('/transactions').then(result => {
    expect(result).toBeDefined() // 可能导致测试提前结束
  })
})
```

### 4. 测试隔离

```javascript
// ✅ 好的做法：每个测试独立
await test.run('测试 1', async () => {
  const data = await createTestData()
  // 只影响当前测试
})

await test.run('测试 2', async () => {
  const data = await createTestData()
  // 不受测试 1 影响
})

// ❌ 不好的做法：测试间依赖
await test.run('测试 1', async () => {
  global.sharedData = await createTestData()
})

await test.run('测试 2', async () => {
  // 依赖测试 1 的数据
  const data = global.sharedData
})
```

### 5. 错误处理

```javascript
// ✅ 好的做法：验证错误处理
await test.run('应该处理无效输入', async () => {
  try {
    await request.post('/transactions:post', {
      amount: -100 // 无效金额
    })
    throw new Error('应该抛出错误')
  } catch (error) {
    expect(error).toBeDefined()
  }
})
```

---

## 🔧 故障排查

### 常见问题

#### 1. 测试失败：数据库未初始化

**错误信息**:
```
❌ 应该成功执行查询
   错误：数据库未初始化
```

**解决方案**:
```javascript
// 确保在测试前初始化数据库
beforeAll(async () => {
  await localDatabaseService.init()
})
```

#### 2. 测试失败：API 未找到

**错误信息**:
```
❌ GET /categories - 获取分类列表
   错误：Mock API: No handler for GET /categories
```

**解决方案**:
- 检查 API 路径是否正确
- 确认 request.js 中有对应的 handler
- 检查数据库是否已初始化

#### 3. E2E 测试失败：页面未加载

**错误信息**:
```
Error: page.goto: Timeout 30000ms exceeded
```

**解决方案**:
```bash
# 确保开发服务器正在运行
npm run dev

# 或配置 webServer
# playwright.config.js
webServer: {
  command: 'npm run dev',
  url: 'http://localhost:5173',
  reuseExistingServer: !process.env.CI
}
```

#### 4. Playwright 浏览器未安装

**错误信息**:
```
Error: Executable doesn't exist at /Users/xxx/.cache/ms-playwright/chromium-xxx/chrome-linux/chrome
```

**解决方案**:
```bash
# 安装浏览器
npx playwright install

# 或只安装需要的浏览器
npx playwright install chromium
```

### 调试技巧

#### 1. 使用 console.log

```javascript
await test.run('调试测试', async () => {
  const result = await request.get('/transactions')
  console.log('查询结果:', result)
  console.log('交易数量:', result.transactions.length)
})
```

#### 2. 使用 Playwright 调试模式

```bash
# 有头模式运行
npx playwright test --headed

# 慢速模式
npx playwright test --debug

# UI 模式
npx playwright test --ui
```

#### 3. 生成测试报告

```bash
# 运行测试并生成报告
npx playwright test --reporter=html

# 查看报告
npx playwright show-report
```

---

## 📊 测试覆盖率

### 覆盖率要求

- **语句覆盖率**: ≥ 80%
- **分支覆盖率**: ≥ 70%
- **函数覆盖率**: ≥ 85%
- **行覆盖率**: ≥ 80%

### 查看覆盖率

```bash
# 使用 c8 (需要安装)
npx c8 --reporter=html node tests/run-all-tests.js

# 查看 HTML 报告
open coverage/index.html
```

---

## 🎓 学习资源

- [Playwright 官方文档](https://playwright.dev/)
- [Node.js 测试最佳实践](https://nodejs.org/en/docs/guides/testing/)
- [测试驱动开发](https://en.wikipedia.org/wiki/Test-driven_development)

---

## 📞 获取帮助

如有问题，请:

1. 查看本文档的 [故障排查](#故障排查) 章节
2. 检查测试日志输出
3. 联系开发团队

---

**最后更新**: 2026-04-23  
**维护者**: AI Assistant  
**版本**: 1.0.0
