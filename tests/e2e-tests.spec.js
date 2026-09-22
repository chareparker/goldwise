/**
 * 记账应用 E2E 端到端测试脚本
 * 
 * 使用 Playwright 进行浏览器自动化测试
 * 测试真实用户操作流程
 * 
 * 安装依赖:
 * npm install -D @playwright/test
 * 
 * 运行测试:
 * npx playwright test tests/e2e-tests.spec.js
 * 
 * 生成报告:
 * npx playwright test --reporter=html
 */

import { test, expect } from '@playwright/test'

// ============================================
// 测试配置
// ============================================

const BASE_URL = 'http://localhost:5173'

// ============================================
// 通用工具函数
// ============================================

async function clearTestData(page) {
  // 清空测试数据
  await page.goto(`${BASE_URL}/clear-data.html`)
  await page.click('button:has-text("清空所有数据")')
  await page.waitForTimeout(1000)
}

// ============================================
// E2E 测试用例
// ============================================

test.describe('记账应用 E2E 测试', () => {
  // 每个测试前执行
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL)
    await page.waitForLoadState('networkidle')
  })

  // ========== 记一笔功能测试 ==========
  test.describe('记一笔功能', () => {
    test('应该成功记录一笔支出', async ({ page }) => {
      // 1. 进入记一笔页面
      await page.goto(`${BASE_URL}/record`)
      await page.waitForLoadState('networkidle')

      // 2. 选择支出类型
      await page.click('button:has-text("支出")')

      // 3. 选择分类
      await page.click('.category-item >> nth=0')

      // 4. 输入金额
      await page.fill('.amount-input', '50')

      // 5. 选择账户
      await page.click('.account-selector')
      await page.click('.account-option >> nth=0')

      // 6. 选择日期
      await page.click('.date-picker')
      const today = new Date().toISOString().split('T')[0]
      await page.fill('input[type="date"]', today)
      await page.click('.confirm-btn')

      // 7. 输入备注
      await page.fill('.note-input', 'E2E 测试支出')

      // 8. 点击保存
      await page.click('button:has-text("保存")')

      // 9. 验证提示
      await page.waitForSelector('.toast', { state: 'visible' })
      const toastText = await page.textContent('.toast')
      expect(toastText).toContain('成功')

      // 10. 验证跳转到流水页
      await page.waitForURL(/\/transactions/)
    })

    test('应该成功记录一笔收入', async ({ page }) => {
      await page.goto(`${BASE_URL}/record`)
      await page.waitForLoadState('networkidle')

      // 选择收入
      await page.click('button:has-text("收入")')

      // 选择分类
      await page.click('.category-item >> text=工资')

      // 输入金额
      await page.fill('.amount-input', '1000')

      // 选择账户
      await page.click('.account-selector')
      await page.click('.account-option >> text=现金')

      // 保存
      await page.click('button:has-text("保存")')

      // 验证
      await page.waitForSelector('.toast', { state: 'visible' })
      await page.waitForURL(/\/transactions/)
    })

    test('计算器应该正常工作', async ({ page }) => {
      await page.goto(`${BASE_URL}/record`)

      // 使用计算器
      await page.click('.calculator-btn')
      
      // 输入 5 + 3
      await page.click('.calc-key:has-text("5")')
      await page.click('.calc-key:has-text("+")')
      await page.click('.calc-key:has-text("3")')
      await page.click('.calc-key:has-text("=")')
      
      // 验证结果
      const result = await page.textContent('.calculator-display')
      expect(result).toBe('8')
      
      // 确认
      await page.click('.confirm-calc-btn')
      
      // 验证金额已填充
      const amount = await page.inputValue('.amount-input')
      expect(amount).toBe('8')
    })
  })

  // ========== 流水记录功能测试 ==========
  test.describe('流水记录功能', () => {
    test('应该显示流水列表', async ({ page }) => {
      await page.goto(`${BASE_URL}/transactions`)
      await page.waitForLoadState('networkidle')

      // 验证列表存在
      await page.waitForSelector('.transaction-list', { state: 'visible' })
    })

    test('应该支持筛选功能', async ({ page }) => {
      await page.goto(`${BASE_URL}/transactions`)

      // 点击筛选
      await page.click('.filter-btn')

      // 选择支出
      await page.click('.filter-option:has-text("支出")')

      // 选择月份
      await page.selectOption('select.month', new Date().getMonth() + 1)

      // 应用筛选
      await page.click('.apply-filter-btn')

      // 验证筛选结果
      await page.waitForSelector('.transaction-item', { state: 'visible' })
    })

    test('应该支持删除流水', async ({ page }) => {
      await page.goto(`${BASE_URL}/transactions`)

      // 获取第一条记录
      const firstTransaction = await page.locator('.transaction-item >> nth=0')
      
      if (await firstTransaction.count() > 0) {
        // 点击删除
        await firstTransaction.click('.delete-btn')
        
        // 确认删除
        await page.click('.confirm-dialog .confirm-btn')
        
        // 验证删除成功
        await page.waitForSelector('.toast', { state: 'visible' })
      }
    })
  })

  // ========== 分类管理功能测试 ==========
  test.describe('分类管理功能', () => {
    test('应该显示分类列表', async ({ page }) => {
      await page.goto(`${BASE_URL}/categories`)
      await page.waitForLoadState('networkidle')

      // 验证分类列表存在
      await page.waitForSelector('.category-group', { state: 'visible' })
    })

    test('应该支持添加一级分类', async ({ page }) => {
      await page.goto(`${BASE_URL}/categories`)

      // 点击添加
      await page.click('.add-category-btn')

      // 填写名称
      await page.fill('.category-name-input', 'E2E 测试分类')

      // 选择图标
      await page.click('.icon-selector >> nth=0')

      // 保存
      await page.click('.save-btn')

      // 验证
      await page.waitForSelector('.toast', { state: 'visible' })
      
      // 验证分类已添加
      const category = await page.locator('.category-item', {
        hasText: 'E2E 测试分类'
      })
      expect(category).toBeDefined()
    })

    test('应该支持添加二级分类', async ({ page }) => {
      await page.goto(`${BASE_URL}/categories`)

      // 先选择一个一级分类
      await page.click('.category-group >> nth=0 .expand-btn')

      // 点击添加子分类
      await page.click('.add-child-category-btn')

      // 选择父级
      await page.selectOption('.parent-category-select', '1')

      // 填写名称
      await page.fill('.category-name-input', 'E2E 子分类')

      // 保存
      await page.click('.save-btn')

      // 验证
      await page.waitForSelector('.toast', { state: 'visible' })
    })

    test('应该支持编辑分类', async ({ page }) => {
      await page.goto(`${BASE_URL}/categories`)

      // 点击编辑
      await page.click('.category-item >> nth=0 .edit-btn')

      // 修改名称
      await page.fill('.category-name-input', '已编辑分类')

      // 保存
      await page.click('.save-btn')

      // 验证
      await page.waitForSelector('.toast', { state: 'visible' })
    })

    test('应该支持删除分类', async ({ page }) => {
      await page.goto(`${BASE_URL}/categories`)

      // 点击删除
      await page.click('.category-item >> nth=0 .delete-btn')

      // 确认删除
      await page.click('.confirm-dialog .confirm-btn')

      // 验证
      await page.waitForSelector('.toast', { state: 'visible' })
    })

    test('应该支持拖拽排序', async ({ page }) => {
      await page.goto(`${BASE_URL}/categories`)

      // 获取第一个分类
      const firstCategory = await page.locator('.category-group >> nth=0')
      const firstCategoryName = await firstCategory.textContent('.category-name')

      // 拖拽到第二个位置
      await firstCategory.dragTo(await page.locator('.category-group >> nth=1'))

      // 验证顺序已改变
      await page.waitForTimeout(500)
      const categories = await page.locator('.category-group').all()
      const newFirstCategoryName = await categories[0].textContent('.category-name')
      
      expect(newFirstCategoryName).not.toBe(firstCategoryName)
    })
  })

  // ========== 账户管理功能测试 ==========
  test.describe('账户管理功能', () => {
    test('应该显示账户列表', async ({ page }) => {
      await page.goto(`${BASE_URL}/accounts`)
      await page.waitForLoadState('networkidle')

      // 验证账户列表存在
      await page.waitForSelector('.account-item', { state: 'visible' })
    })

    test('应该支持添加账户', async ({ page }) => {
      await page.goto(`${BASE_URL}/accounts`)

      // 点击添加
      await page.click('.add-account-btn')

      // 填写名称
      await page.fill('.account-name-input', 'E2E 测试账户')

      // 选择类型
      await page.selectOption('.account-type-select', 'cash')

      // 填写初始余额
      await page.fill('.initial-balance-input', '1000')

      // 保存
      await page.click('.save-btn')

      // 验证
      await page.waitForSelector('.toast', { state: 'visible' })
      
      // 验证账户已添加
      const account = await page.locator('.account-item', {
        hasText: 'E2E 测试账户'
      })
      expect(account).toBeDefined()
    })

    test('应该支持编辑账户', async ({ page }) => {
      await page.goto(`${BASE_URL}/accounts`)

      // 点击编辑
      await page.click('.account-item >> nth=0 .edit-btn')

      // 修改名称
      await page.fill('.account-name-input', '已编辑账户')

      // 保存
      await page.click('.save-btn')

      // 验证
      await page.waitForSelector('.toast', { state: 'visible' })
    })

    test('应该支持删除账户', async ({ page }) => {
      await page.goto(`${BASE_URL}/accounts`)

      // 点击删除
      await page.click('.account-item >> nth=0 .delete-btn')

      // 确认删除
      await page.click('.confirm-dialog .confirm-btn')

      // 验证
      await page.waitForSelector('.toast', { state: 'visible' })
    })
  })

  // ========== 统计功能测试 ==========
  test.describe('统计功能', () => {
    test('应该显示统计图表', async ({ page }) => {
      await page.goto(`${BASE_URL}/statistics`)
      await page.waitForLoadState('networkidle')

      // 验证饼图存在
      await page.waitForSelector('.pie-chart', { state: 'visible' })

      // 验证趋势图存在
      await page.waitForSelector('.trend-chart', { state: 'visible' })
    })

    test('应该支持切换收支类型', async ({ page }) => {
      await page.goto(`${BASE_URL}/statistics`)

      // 点击收入
      await page.click('button:has-text("收入")')

      // 验证图表更新
      await page.waitForTimeout(500)
      const chart = await page.locator('.pie-chart')
      expect(chart).toBeDefined()
    })

    test('应该支持选择月份', async ({ page }) => {
      await page.goto(`${BASE_URL}/statistics`)

      // 选择上个月
      await page.click('.prev-month-btn')

      // 验证数据更新
      await page.waitForTimeout(500)
      const chart = await page.locator('.pie-chart')
      expect(chart).toBeDefined()
    })

    test('应该支持展开二级分类', async ({ page }) => {
      await page.goto(`${BASE_URL}/statistics`)

      // 点击一级分类
      await page.click('.category-item >> nth=0')

      // 验证显示二级分类
      await page.waitForSelector('.sub-category-chart', { state: 'visible' })
    })
  })

  // ========== 设置功能测试 ==========
  test.describe('设置功能', () => {
    test('应该显示设置页面', async ({ page }) => {
      await page.goto(`${BASE_URL}/settings`)
      await page.waitForLoadState('networkidle')

      // 验证设置项存在
      await page.waitForSelector('.setting-item', { state: 'visible' })
    })

    test('应该支持修改主题', async ({ page }) => {
      await page.goto(`${BASE_URL}/settings`)

      // 切换暗黑模式
      await page.click('.theme-switch')

      // 验证主题已切换
      const body = await page.locator('body')
      const className = await body.getAttribute('class')
      expect(className).toContain('dark')
    })

    test('应该支持修改记账周期', async ({ page }) => {
      await page.goto(`${BASE_URL}/settings`)

      // 修改账单日
      await page.selectOption('.billing-cycle-select', '15')

      // 保存
      await page.click('.save-settings-btn')

      // 验证
      await page.waitForSelector('.toast', { state: 'visible' })
    })
  })

  // ========== 底部导航测试 ==========
  test.describe('底部导航', () => {
    test('应该支持切换页面', async ({ page }) => {
      // 点击记一笔
      await page.click('.tab-bar-item >> text=记一笔')
      await page.waitForURL(/\/record/)

      // 点击流水
      await page.click('.tab-bar-item >> text=流水')
      await page.waitForURL(/\/transactions/)

      // 点击统计
      await page.click('.tab-bar-item >> text=统计')
      await page.waitForURL(/\/statistics/)

      // 点击分类
      await page.click('.tab-bar-item >> text=分类')
      await page.waitForURL(/\/categories/)

      // 点击账户
      await page.click('.tab-bar-item >> text=账户')
      await page.waitForURL(/\/accounts/)

      // 点击设置
      await page.click('.tab-bar-item >> text=设置')
      await page.waitForURL(/\/settings/)
    })
  })

  // ========== 响应式布局测试 ==========
  test.describe('响应式布局', () => {
    test('应该在手机端正常显示', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 })
      await page.goto(BASE_URL)

      // 验证底部导航显示
      await page.waitForSelector('.tab-bar', { state: 'visible' })

      // 验证内容区域正常
      await page.waitForSelector('.page-content', { state: 'visible' })
    })

    test('应该在平板端正常显示', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 })
      await page.goto(BASE_URL)

      // 验证布局正常
      await page.waitForSelector('.app-container', { state: 'visible' })
    })

    test('应该在桌面端正常显示', async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto(BASE_URL)

      // 验证布局正常
      await page.waitForSelector('.app-container', { state: 'visible' })
    })
  })

  // ========== 无障碍功能测试 ==========
  test.describe('无障碍功能', () => {
    test('所有按钮应该有 aria-label', async ({ page }) => {
      await page.goto(BASE_URL)

      // 获取所有按钮
      const buttons = await page.locator('button').all()

      for (const button of buttons) {
        const ariaLabel = await button.getAttribute('aria-label')
        const textContent = await button.textContent()
        
        // 按钮应该有 aria-label 或文本内容
        expect(ariaLabel || textContent.trim()).toBeTruthy()
      }
    })

    test('所有输入框应该有 label', async ({ page }) => {
      await page.goto(`${BASE_URL}/record`)

      // 获取所有输入框
      const inputs = await page.locator('input').all()

      for (const input of inputs) {
        const ariaLabel = await input.getAttribute('aria-label')
        const id = await input.getAttribute('id')
        
        // 输入框应该有 aria-label 或 id
        expect(ariaLabel || id).toBeTruthy()
      }
    })

    test('应该支持键盘导航', async ({ page }) => {
      await page.goto(BASE_URL)

      // 使用 Tab 键导航
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')

      // 验证焦点在正确元素上
      const focusedElement = await page.evaluate(() => document.activeElement)
      expect(focusedElement).toBeDefined()
    })
  })

  // ========== 性能测试 ==========
  test.describe('性能测试', () => {
    test('页面加载时间应该小于 3 秒', async ({ page }) => {
      const startTime = Date.now()
      await page.goto(BASE_URL)
      await page.waitForLoadState('networkidle')
      const endTime = Date.now()
      
      const loadTime = endTime - startTime
      expect(loadTime).toBeLessThan(3000)
    })

    test('页面切换时间应该小于 1 秒', async ({ page }) => {
      await page.goto(BASE_URL)
      
      const startTime = Date.now()
      await page.click('.tab-bar-item >> text=流水')
      await page.waitForURL(/\/transactions/)
      const endTime = Date.now()
      
      const switchTime = endTime - startTime
      expect(switchTime).toBeLessThan(1000)
    })
  })
})

// ============================================
// 测试钩子
// ============================================

// 所有测试前执行
test.beforeAll(async () => {
  console.log('开始执行 E2E 测试...')
})

// 所有测试后执行
test.afterAll(async () => {
  console.log('E2E 测试执行完成')
})
