/**
 * 存金有道 E2E 端到端测试
 *
 * 运行：
 *   npx playwright test              # 跑全部
 *   npx playwright test tests/e2e-tests.spec.js --headed   # 带界面看过程
 *
 * 写用例前必须先知道的几件事（照着旧版本应用写的用例在这里全都跑不通）：
 *
 * 1. 路由是 hash 模式：地址是 /#/record、/#/transactions，不能写成 /record。
 * 2. 库数据的主存储是 IndexedDB（localStorage 的 5MB 是硬上限，见 src/utils/dbStorage.js），
 *    IndexedDB 开不了才回退 localStorage。清掉库再刷新，应用会用默认分类
 *    （工资收入/餐饮美食/...）和默认账户（现金/银行卡/支付宝/微信）重新播种。
 *    所以每个用例开头都走一遍「清空 → 刷新」，用例之间互不干扰。
 *    清库统一用 dbStorage 的 removeRaw()，别自己去碰 localStorage/IndexedDB ——
 *    存储位置改过一次了，写死 key 的用例会静默失效。
 * 3. 数字键盘、导航栏、搜索按钮、分类页的收支切换用的是 @pointerdown。
 *    Playwright 的 click() 会补齐 pointerdown，可以直接 click()。
 * 4. 记账页保存后不会自动跳转，只弹「保存成功」并把金额清空，页面停在原处。
 * 5. 底部导航在 记账页 / 分类页 / 账户页 / 分期页 是隐藏的（见 App.vue 的 showTabBar）。
 * 6. 底部导航切换后有 300ms 的「幽灵点击」拦截窗口，连点需要留间隔。
 */

import { test, expect } from '@playwright/test'

const MOBILE = { width: 390, height: 844 }
const DESKTOP = { width: 1440, height: 900 }

/** 数字键盘按键（0-9 . + - * / C 等），用精确名字避免点错按钮 */
const pressPad = (page, key) => page.getByRole('button', { name: key, exact: true }).click()

/**
 * 点底部导航项。
 * TabBar 里做了「幽灵点击」拦截：路由变更后 300ms 内的点击一律丢弃，
 * 而页面刚加载时也算刚变更过路由，所以必须先等过这个窗口再点，
 * 否则点了没反应（真机上同理）。
 */
async function clickTab(page, label) {
  await page.waitForTimeout(350)
  await page.locator('.tab-item', { hasText: label }).click()
}

/** 在记账页用数字键盘输入金额并保存，默认分类/账户会被自动带出 */
async function addRecord(page, keys) {
  await page.goto('/#/record')
  for (const key of keys) {
    await pressPad(page, key)
  }
  await page.locator('.pad-btn.save-btn').click()
  await expect(page.locator('.toast')).toContainText('保存成功')
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(MOBILE)
  await page.goto('/#/transactions')
  // 等应用初始化完成再清库，否则清完又会被写回来。
  // 就绪判据用 window.localDB.initialized（localDatabase 会把自己挂到 window 上），
  // 不能用「等列表可见」：没有流水时 .transaction-list 高度为 0，会被判成 hidden；
  // 也不能再靠「localStorage 里有没有 goldwise_data」—— 主存储已经搬到 IndexedDB 了
  await page.waitForFunction(() => window.localDB && window.localDB.initialized)
  await page.evaluate(async () => {
    // 走应用自己的存储层清库，免得测试里写死存储位置的 key
    const storage = await import('/src/utils/dbStorage.js')
    await storage.removeRaw()
  })
  await page.reload()
  // 重新播种默认分类/账户，等落盘完成后再开始用例
  await page.waitForFunction(() => window.localDB && window.localDB.initialized)
  await expect(page.locator('.tx-header')).toBeVisible()
})

test.describe('启动与布局', () => {
  test('默认进入记账页，且记账页隐藏底部导航', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/#\/record/)
    await expect(page.locator('.record-page')).toBeVisible()
    await expect(page.locator('.tab-bar')).toHaveCount(0)
  })

  test('窄屏为移动端布局，展示四个底部导航项', async ({ page }) => {
    await expect(page.locator('.mobile-layout')).toBeVisible()
    await expect(page.locator('.desktop-layout')).toHaveCount(0)
    await expect(page.locator('.tab-bar')).toBeVisible()
    await expect(page.locator('.tab-item')).toHaveCount(4)
    await expect(page.locator('.tab-item')).toHaveText(['记账', '流水', '统计', '设置'])
  })

  test('宽屏切换为桌面端布局，不显示移动端底部导航', async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.reload()
    await expect(page.locator('.desktop-layout')).toBeVisible()
    await expect(page.locator('.tab-bar')).toHaveCount(0)
  })
})

test.describe('底部导航', () => {
  test('可在 流水 / 统计 / 设置 之间切换', async ({ page }) => {
    await clickTab(page, '统计')
    await expect(page).toHaveURL(/#\/statistics/)

    await clickTab(page, '设置')
    await expect(page).toHaveURL(/#\/settings/)

    await clickTab(page, '流水')
    await expect(page).toHaveURL(/#\/transactions/)
  })

  test('点击「记账」进入全屏记账页', async ({ page }) => {
    await clickTab(page, '记账')
    await expect(page).toHaveURL(/#\/record/)
    await expect(page.locator('.record-page')).toBeVisible()
    await expect(page.locator('.tab-bar')).toHaveCount(0)
  })
})

test.describe('记一笔', () => {
  test('记录一笔支出后金额清空，并能在流水中查到', async ({ page }) => {
    await page.goto('/#/record')

    // 默认选中支出，且自动带出默认分类与默认账户
    await expect(page.locator('.seg-item.active')).toHaveText('支出')
    await expect(page.locator('.form-row').nth(0).locator('.form-value')).toHaveText('早午晚餐')
    await expect(page.locator('.form-row').nth(1).locator('.form-value')).toContainText('现金')

    // 用数字键盘输入 12.5
    await pressPad(page, '1')
    await pressPad(page, '2')
    await pressPad(page, '.')
    await pressPad(page, '5')
    await expect(page.locator('.amount-value .number')).toHaveText('12.5')

    await page.locator('.pad-btn.save-btn').click()
    await expect(page.locator('.toast')).toContainText('保存成功')

    // 保存后停在记账页，金额被清空
    await expect(page.locator('.amount-value .number')).toHaveText('0.00')

    await page.goto('/#/transactions')
    await expect(page.locator('.transaction-item')).toHaveCount(1)
    await expect(page.locator('.transaction-item').first()).toContainText('12.50')
    await expect(page.locator('.tx-balance-value')).toHaveText('¥-12.50')
  })

  test('切到收入后分类自动换成收入分类', async ({ page }) => {
    await page.goto('/#/record')
    await expect(page.locator('.form-row').nth(0).locator('.form-value')).toHaveText('早午晚餐')

    await page.locator('.seg-item', { hasText: '收入' }).click()

    await expect(page.locator('.seg-item.active')).toHaveText('收入')
    await expect(page.locator('.form-row').nth(0).locator('.form-value')).toHaveText('工资收入')
  })

  test('金额为空时保存会提示，不会写入流水', async ({ page }) => {
    await page.goto('/#/record')
    await page.locator('.pad-btn.save-btn').click()
    await expect(page.locator('.toast')).toContainText('请输入金额')

    await page.goto('/#/transactions')
    await expect(page.locator('.transaction-item')).toHaveCount(0)
  })

  test('可以在记账页里改分类', async ({ page }) => {
    await page.goto('/#/record')

    await page.locator('.form-row').nth(0).click()
    await expect(page.locator('.picker-overlay')).toBeVisible()

    await page.locator('.category-item', { hasText: '公交地铁' }).first().click()

    await expect(page.locator('.picker-overlay')).toHaveCount(0)
    await expect(page.locator('.form-row').nth(0).locator('.form-value')).toHaveText('公交地铁')
  })
})

test.describe('流水页', () => {
  test('没有流水时展示空状态，结余为 0', async ({ page }) => {
    await expect(page.locator('.transaction-item')).toHaveCount(0)
    await expect(page.locator('.tx-balance-value')).toHaveText('¥0.00')
  })

  test('搜索栏可展开、输入、清空与收起', async ({ page }) => {
    await page.locator('.tx-action-btn').click()
    const input = page.locator('.tx-search-bar input')
    await expect(input).toBeVisible()

    await input.fill('餐饮')
    await expect(page.locator('.tx-search-clear')).toBeVisible()

    await page.locator('.tx-search-clear').click()
    await expect(input).toHaveValue('')

    await page.locator('.tx-action-btn').click()
    await expect(page.locator('.tx-search-bar')).toHaveCount(0)
  })
})

test.describe('分类页', () => {
  test('展示一级分类与二级分类，可切到收入', async ({ page }) => {
    await page.goto('/#/categories')
    await expect(page.locator('.category-group').first()).toBeVisible()
    await expect(page.locator('.category-list')).toContainText('餐饮美食')
    await expect(page.locator('.child-item').first()).toBeVisible()

    await page.locator('.type-tab', { hasText: '收入' }).click()
    await expect(page.locator('.type-tab.active')).toHaveText('收入')
    await expect(page.locator('.category-list')).toContainText('工资收入')
    await expect(page.locator('.category-list')).not.toContainText('餐饮美食')
  })
})

test.describe('账户页', () => {
  test('展示默认的四个账户与负债合计', async ({ page }) => {
    await page.goto('/#/accounts')
    await expect(page.locator('.account-item')).toHaveCount(4)
    for (const name of ['现金', '银行卡', '支付宝', '微信']) {
      await expect(page.locator('.account-list')).toContainText(name)
    }
    await expect(page.locator('.assets-label')).toHaveText('总负债')
  })

  test('新增账户后回到列表可见', async ({ page }) => {
    await page.goto('/#/accounts')
    await expect(page.locator('.account-item')).toHaveCount(4)

    await page.locator('.add-btn').click()
    await expect(page).toHaveURL(/#\/accounts\/add/)

    await page.getByPlaceholder('输入账户名称').fill('E2E 测试账户')
    await page.getByRole('button', { name: '保存', exact: true }).click()

    await expect(page).toHaveURL(/#\/accounts/)
    await expect(page.locator('.account-item')).toHaveCount(5)
    await expect(page.locator('.account-list')).toContainText('E2E 测试账户')
  })
})

test.describe('统计页', () => {
  test('没有流水时展示空状态', async ({ page }) => {
    await page.goto('/#/statistics')
    await expect(page.locator('.statistics-page')).toBeVisible()
    await expect(page.locator('.statistics-page')).toContainText('暂无')
  })

  test('有流水时渲染饼图与趋势图，并支持切换收支', async ({ page }) => {
    // 统计页在没有任何流水时是空状态、不出图表，先记一笔
    await addRecord(page, ['1', '0', '0'])

    await page.goto('/#/statistics')
    // 一级分类饼图 + 二级分类饼图 + 月度趋势图
    await expect(page.locator('.chart-wrapper canvas')).toHaveCount(3)

    await page.locator('.chart-toggle span', { hasText: '收入' }).click()
    await expect(page.locator('.chart-toggle span.active')).toHaveText('收入')

    await page.locator('.chart-toggle span', { hasText: '支出' }).click()
    await expect(page.locator('.chart-toggle span.active')).toHaveText('支出')
  })
})

test.describe('设置页', () => {
  test('展示设置分组，并可进入分类管理', async ({ page }) => {
    await page.goto('/#/settings')
    await expect(page.locator('.settings-content')).toBeVisible()
    await expect(page.locator('.setting-item').first()).toBeVisible()

    await page.locator('.setting-item', { hasText: '支出分类' }).click()
    await expect(page).toHaveURL(/#\/categories/)
  })
})

test.describe('存储迁移', () => {
  test('localStorage 里的老数据会搬到 IndexedDB，而不是被默认数据顶掉', async ({ page }) => {
    await page.waitForFunction(() => window.localDB && window.localDB.initialized)

    // 造一份「老版本」的状态：数据只在 localStorage 里，IndexedDB 是空的。
    // 这是升级路径上最容易丢数据的地方 —— 读新库发现是空的，然后播种默认数据。
    await page.evaluate(async () => {
      const storage = await import('/src/utils/dbStorage.js')
      await storage.removeRaw()
      localStorage.setItem('goldwise_data', JSON.stringify({
        _schemaVersion: 2,
        categories: [{
          id: 1, name: '老分类', type: 'expense', parent_id: null,
          icon: 'food', custom_icon: '', color: '#f00', sort_order: 1
        }],
        accounts: [{
          id: 1, name: '老账户', type: 'cash', balance: 0,
          icon: 'wallet', custom_icon: '', sort_order: 0
        }],
        transactions: [{
          id: 1, type: 'expense', amount: 66, category_id: 1, account_id: 1,
          // 用今天日期，落在流水页默认时间范围（当前月/当前账期）内，否则会被时间筛选滤掉
          note: '迁移过来的流水', datetime: (() => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} 12:00:00` })(), installment_id: null
        }]
      }))
    })

    await page.reload()
    await page.goto('/#/transactions')

    await expect(page.locator('.transaction-item')).toHaveCount(1)
    await expect(page.locator('.transaction-item').first()).toContainText('66.00')

    const after = await page.evaluate(async () => {
      const storage = await import('/src/utils/dbStorage.js')
      const usage = await storage.getUsage()
      return {
        backend: usage.backend,
        legacyCopy: localStorage.getItem('goldwise_data'),
        txCount: window.localDB.data.transactions.length,
        catCount: window.localDB.data.categories.length,
        categories: window.localDB.data.categories.map(c => ({ id: c.id, name: c.name, parent_id: c.parent_id })),
        txCatId: window.localDB.data.transactions[0].category_id
      }
    })
    // 数据搬到新库了，老副本清掉，而且没有掺进默认分类（默认是 51 个）
    expect(after.backend).toBe('indexeddb')
    expect(after.txCount).toBe(1)
    // v2 迁移会把一级分类上的流水下沉到同名二级分类：原「老分类」留作分组，另生成一个同名二级分类，共 2 个
    expect(after.catCount).toBe(2)
    expect(after.categories.every(c => c.name === '老分类')).toBe(true)
    const group = after.categories.find(c => c.parent_id === null)
    const child = after.categories.find(c => c.parent_id === group.id)
    expect(child).toBeTruthy()
    expect(after.txCatId).toBe(child.id)
    expect(after.legacyCopy).toBeNull()
  })

  test('两份库数据不一致时，不能把 localStorage 那份静默删掉', async ({ page }) => {
    await page.waitForFunction(() => window.localDB && window.localDB.initialized)

    // 造「装回过旧版本」的状态：新库（IndexedDB）有一份，localStorage 里又有一份不一样。
    // 旧实现无条件删 localStorage 那份 —— 如果用户的账是在旧版本里记的，就是静默丢数据。
    const makeDb = (note) => JSON.stringify({
      _schemaVersion: 2,
      categories: [{
        id: 1, name: '分类', type: 'expense', parent_id: null,
        icon: 'food', custom_icon: '', color: '#f00', sort_order: 1
      }],
      accounts: [{
        id: 1, name: '账户', type: 'cash', balance: 0,
        icon: 'wallet', custom_icon: '', sort_order: 0
      }],
      transactions: [{
        id: 1, type: 'expense', amount: 11, category_id: 1, account_id: 1,
        // 用今天日期，确保在流水页默认时间范围内可见
        note, datetime: (() => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} 12:00:00` })(), installment_id: null
      }]
    })

    await page.evaluate(async (db) => {
      const storage = await import('/src/utils/dbStorage.js')
      await storage.writeRaw(db.idb)
      localStorage.setItem('goldwise_data', db.legacy)
    }, { idb: makeDb('新库那份'), legacy: makeDb('localStorage 那份') })

    await page.reload()
    await page.goto('/#/transactions')

    // 用的是 IndexedDB 那份（判定不了谁更新时保守选新库，但另一份必须留着）
    await expect(page.locator('.transaction-item').first()).toContainText('11.00')

    const after = await page.evaluate(async () => {
      const storage = await import('/src/utils/dbStorage.js')
      return {
        backend: (await storage.getUsage()).backend,
        legacyCopy: localStorage.getItem('goldwise_data'),
        note: window.localDB.data.transactions[0].note
      }
    })
    expect(after.backend).toBe('indexeddb')
    expect(after.note).toBe('新库那份')
    // 浏览器端没有原生目录可归档，所以这份只能原地留着，但绝不能删
    expect(after.legacyCopy).not.toBeNull()
  })
})

test.describe('无障碍', () => {
  test('可见按钮都有可读名称', async ({ page }) => {
    await page.goto('/#/transactions')
    const buttons = page.locator('button:visible')
    const count = await buttons.count()
    expect(count).toBeGreaterThan(0)

    for (let i = 0; i < count; i++) {
      const button = buttons.nth(i)
      const name = (await button.getAttribute('aria-label')) || (await button.innerText()).trim()
      expect(name, `第 ${i} 个按钮没有可读名称`).not.toBe('')
    }
  })
})
