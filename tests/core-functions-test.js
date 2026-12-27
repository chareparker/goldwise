/**
 * 记账应用核心功能自动化测试脚本
 * 
 * 这是一个独立的测试脚本，可以直接运行，无需额外测试框架
 * 测试覆盖范围:
 * 1. 数据库 CRUD 操作
 * 2. 分类管理功能
 * 3. 账户管理功能
 * 4. 交易记录功能
 * 5. 统计功能
 * 6. 数据完整性
 * 7. 边界条件处理
 * 
 * 运行方式:
 * cd frontend
 * node tests/core-functions-test.js
 */

// 必须放在最前：Node 下垫好内存 localStorage/window，下面的模块才能用真实数据库
import './env.js'
import { localDatabaseService } from '../src/utils/localDatabase.js'
import { request } from '../src/utils/request.js'

// ============================================
// 测试工具类
// ============================================

class TestRunner {
  constructor() {
    this.passed = 0
    this.failed = 0
    this.skipped = 0
    this.results = []
  }

  async run(name, testFn) {
    try {
      await testFn()
      this.passed++
      this.results.push({ name, status: '✅ PASS' })
      console.log(`✅ ${name}`)
    } catch (error) {
      this.failed++
      this.results.push({ name, status: '❌ FAIL', error: error.message })
      console.error(`❌ ${name}`)
      console.error(`   错误：${error.message}`)
    }
  }

  skip(name, reason) {
    this.skipped++
    this.results.push({ name, status: '⏭️ SKIP', reason })
    console.log(`⏭️ ${name} (${reason})`)
  }

  printSummary() {
    const total = this.passed + this.failed + this.skipped
    console.log('\n========================================')
    console.log('测试总结')
    console.log('========================================')
    console.log(`总计：${total} 个测试`)
    console.log(`通过：${this.passed} ✅`)
    console.log(`失败：${this.failed} ❌`)
    console.log(`跳过：${this.skipped} ⏭️`)
    console.log(`通过率：${total > 0 ? ((this.passed / (this.passed + this.failed)) * 100).toFixed(2) : 0}%`)
    console.log('========================================\n')

    if (this.failed > 0) {
      console.log('失败的测试:')
      this.results
        .filter(r => r.status === '❌ FAIL')
        .forEach(r => {
          console.log(`  - ${r.name}: ${r.error}`)
        })
    }
  }
}

const test = new TestRunner()

// ============================================
// 辅助函数
// ============================================

async function clearDatabase() {
  // 真库的 clear() 会把分类/账户/流水全部清空并存盘；随后 initDefaultData() 重新播种默认数据
  await localDatabaseService.clear()
}

async function resetDatabase() {
  await clearDatabase()
  await localDatabaseService.initDefaultData()
}

async function createTestTransaction(data) {
  const defaultData = {
    type: 'expense',
    amount: 100,
    category_id: 1,
    account_id: 1,
    note: '测试记录',
    datetime: new Date().toISOString()
  }
  
  const merged = { ...defaultData, ...data }
  return await request.post('/transactions', merged)
}

async function createTestCategory(data) {
  const defaultData = {
    name: '测试分类',
    type: 'expense',
    parent_id: null,
    icon: 'test',
    color: '#ff0000'
  }
  
  const merged = { ...defaultData, ...data }
  return await request.post('/categories', merged)
}

async function createTestAccount(data) {
  const defaultData = {
    name: '测试账户',
    type: 'cash',
    // 账户余额字段叫 balance（早期版本叫 initial_balance，POST /accounts 不认这个字段）
    balance: 0,
    icon: 'test'
  }
  
  const merged = { ...defaultData, ...data }
  return await request.post('/accounts', merged)
}

// ============================================
// 主测试流程
// ============================================

async function runTests() {
  console.log('========================================')
  console.log('开始执行核心功能测试')
  console.log('========================================\n')

  // 初始化数据库
  console.log('初始化数据库...')
  await localDatabaseService.init()
  await resetDatabase()
  console.log('数据库初始化完成\n')

  // ========== 数据库基础测试 ==========
  console.log('📦 第一部分：数据库基础测试\n')
  
  await test.run('数据库应该成功初始化', async () => {
    if (!localDatabaseService.initialized) {
      throw new Error('数据库未初始化')
    }
  })

  await test.run('应该成功执行查询', async () => {
    const result = await localDatabaseService.query('SELECT * FROM categories')
    if (!result || !Array.isArray(result.values || [])) {
      throw new Error('查询结果无效')
    }
  })

  await test.run('应该成功执行插入操作', async () => {
    const result = await localDatabaseService.execute(
      'INSERT INTO categories (name, type, parent_id, icon, color) VALUES (?, ?, ?, ?, ?)',
      ['临时测试分类', 'expense', null, 'test', '#ff0000']
    )
    if (!result.insertId || result.insertId <= 0) {
      throw new Error('插入失败')
    }
    // 清理
    await localDatabaseService.execute('DELETE FROM categories WHERE id = ?', [result.insertId])
  })

  await test.run('应该成功执行更新操作', async () => {
    const category = await createTestCategory({ name: '待更新分类' })
    await localDatabaseService.execute(
      'UPDATE categories SET name = ? WHERE id = ?',
      ['已更新分类', category.id]
    )
    
    const updated = await localDatabaseService.query(
      'SELECT * FROM categories WHERE id = ?',
      [category.id]
    )
    if (updated.values[0].name !== '已更新分类') {
      throw new Error('更新失败')
    }
  })

  await test.run('应该成功执行删除操作', async () => {
    const category = await createTestCategory()
    const beforeDelete = await localDatabaseService.query(
      'SELECT * FROM categories WHERE id = ?',
      [category.id]
    )
    if (beforeDelete.values.length === 0) {
      throw new Error('分类未创建')
    }
    
    await localDatabaseService.execute('DELETE FROM categories WHERE id = ?', [category.id])
    
    const afterDelete = await localDatabaseService.query(
      'SELECT * FROM categories WHERE id = ?',
      [category.id]
    )
    if (afterDelete.values.length !== 0) {
      throw new Error('删除失败')
    }
  })

  // ========== 分类管理测试 ==========
  console.log('\n📁 第二部分：分类管理测试\n')

  await test.run('GET /categories - 获取分类列表', async () => {
    const categories = await request.get('/categories')
    if (!Array.isArray(categories) || categories.length === 0) {
      throw new Error('分类列表为空或格式错误')
    }
  })

  await test.run('POST /categories:post - 添加一级分类', async () => {
    const category = await createTestCategory({
      name: '一级分类测试',
      type: 'expense',
      parent_id: null
    })
    if (!category.id || category.name !== '一级分类测试') {
      throw new Error('添加一级分类失败')
    }
  })

  await test.run('POST /categories:post - 添加二级分类', async () => {
    const parent = await createTestCategory({
      name: '父分类',
      type: 'expense',
      parent_id: null
    })
    
    const child = await createTestCategory({
      name: '子分类',
      type: 'expense',
      parent_id: parent.id
    })
    
    if (child.parent_id !== parent.id) {
      throw new Error('二级分类父级关系错误')
    }
  })

  await test.run('PUT /categories:put - 更新分类', async () => {
    const category = await createTestCategory({ name: '原始名称' })
    await request.put(`/categories/${category.id}`, {
      name: '新名称',
      type: 'expense',
      icon: 'new_icon',
      color: '#00ff00'
    })
    
    const categories = await request.get('/categories')
    const updated = categories.find(c => c.id === category.id)
    if (!updated || updated.name !== '新名称' || updated.color !== '#00ff00') {
      throw new Error('更新分类失败')
    }
  })

  await test.run('DELETE /categories:delete - 删除分类', async () => {
    const category = await createTestCategory()
    const beforeDelete = await request.get('/categories')
    const existsBefore = beforeDelete.some(c => c.id === category.id)
    
    if (!existsBefore) {
      throw new Error('分类未创建')
    }
    
    await request.delete('/categories/' + category.id)
    
    const afterDelete = await request.get('/categories')
    const existsAfter = afterDelete.some(c => c.id === category.id)
    
    if (existsAfter) {
      throw new Error('删除分类失败')
    }
  })

  // ========== 账户管理测试 ==========
  console.log('\n💳 第三部分：账户管理测试\n')

  await test.run('GET /accounts - 获取账户列表', async () => {
    const accounts = await request.get('/accounts')
    if (!Array.isArray(accounts) || accounts.length === 0) {
      throw new Error('账户列表为空或格式错误')
    }
  })

  await test.run('POST /accounts:post - 添加储蓄账户', async () => {
    const account = await createTestAccount({
      name: '储蓄账户测试',
      type: 'bank',
      balance: 1000
    })
    if (!account.id || account.name !== '储蓄账户测试') {
      throw new Error('添加储蓄账户失败')
    }
  })

  await test.run('POST /accounts:post - 添加信用卡账户', async () => {
    const account = await createTestAccount({
      name: '信用卡测试',
      type: 'credit',
      credit_limit: 10000,
      billing_day: 15
    })
    if (account.type !== 'credit' || account.credit_limit !== 10000) {
      throw new Error('添加信用卡账户失败')
    }
  })

  await test.run('PUT /accounts:put - 更新账户', async () => {
    const account = await createTestAccount({ name: '旧名称' })
    await request.put(`/accounts/${account.id}`, {
      name: '新名称',
      type: 'bank'
    })
    
    const accounts = await request.get('/accounts')
    const updated = accounts.find(a => a.id === account.id)
    if (!updated || updated.name !== '新名称') {
      throw new Error('更新账户失败')
    }
  })

  await test.run('DELETE /accounts:delete - 删除账户', async () => {
    const account = await createTestAccount()
    await request.delete('/accounts/' + account.id)
    
    const accounts = await request.get('/accounts')
    const exists = accounts.some(a => a.id === account.id)
    
    if (exists) {
      throw new Error('删除账户失败')
    }
  })

  // ========== 交易记录测试 ==========
  console.log('\n📝 第四部分：交易记录测试\n')

  await test.run('GET /transactions - 获取交易列表', async () => {
    const result = await request.get('/transactions')
    if (!result || !Array.isArray(result.transactions)) {
      throw new Error('交易列表格式错误')
    }
  })

  await test.run('POST /transactions:post - 添加支出记录', async () => {
    const transaction = await createTestTransaction({
      type: 'expense',
      amount: 50,
      note: '测试支出'
    })
    if (transaction.type !== 'expense' || transaction.amount !== 50) {
      throw new Error('添加支出记录失败')
    }
  })

  await test.run('POST /transactions:post - 添加收入记录', async () => {
    const transaction = await createTestTransaction({
      type: 'income',
      amount: 1000,
      note: '测试收入'
    })
    if (transaction.type !== 'income' || transaction.amount !== 1000) {
      throw new Error('添加收入记录失败')
    }
  })

  await test.run('PUT /transactions:put - 更新交易', async () => {
    const transaction = await createTestTransaction({ amount: 100 })
    await request.put(`/transactions/${transaction.id}`, {
      ...transaction,
      amount: 200,
      note: '已更新'
    })
    
    const result = await request.get('/transactions')
    const updated = result.transactions.find(t => t.id === transaction.id)
    if (!updated || updated.amount !== 200 || updated.note !== '已更新') {
      throw new Error('更新交易失败')
    }
  })

  await test.run('DELETE /transactions:delete - 删除交易', async () => {
    const transaction = await createTestTransaction()
    await request.delete('/transactions/' + transaction.id)
    
    const result = await request.get('/transactions')
    const exists = result.transactions.some(t => t.id === transaction.id)
    
    if (exists) {
      throw new Error('删除交易失败')
    }
  })

  await test.run('GET /transactions - 统计计算', async () => {
    const result = await request.get('/transactions')
    if (!result.stats || 
        result.stats.total_income === undefined || 
        result.stats.total_expense === undefined) {
      throw new Error('统计计算失败')
    }
  })

  // ========== 统计功能测试 ==========
  console.log('\n📊 第五部分：统计功能测试\n')

  await test.run('GET /statistics - 获取统计数据', async () => {
    const stats = await request.get('/statistics')
    if (!stats || !stats.expense || !stats.income || !stats.monthlyTrend || !stats.overview) {
      throw new Error('统计数据格式错误')
    }
  })

  await test.run('GET /statistics - 财务概览计算', async () => {
    const stats = await request.get('/statistics')
    const overview = stats.overview
    
    if (overview.balance !== (overview.total_income - overview.total_expense)) {
      throw new Error('结余计算错误')
    }
  })

  // ========== 数据完整性测试 ==========
  console.log('\n🔒 第六部分：数据完整性测试\n')

  // 说明：当前设计里账户余额是用户在账户页手动维护的值，记流水不会自动加减余额
  // （账户页的「待还」是另外按信用卡流水算出来的）。这几条用例把这个约定固化下来，
  // 一旦有人改成自动同步余额，这里会立刻变红。
  await test.run('记支出不会自动改动账户余额，且流水已写入', async () => {
    const account = await createTestAccount({
      name: '余额测试账户',
      type: 'cash',
      balance: 1000
    })

    const transaction = await createTestTransaction({
      account_id: account.id,
      type: 'expense',
      amount: 200
    })
    if (!transaction.id) {
      throw new Error('流水未写入')
    }

    const accounts = await request.get('/accounts')
    const updatedAccount = accounts.find(a => a.id === account.id)
    if (updatedAccount.balance !== 1000) {
      throw new Error(`余额被意外改动，期望 1000，实际 ${updatedAccount.balance}`)
    }

    const list = await request.get('/transactions')
    if (!list.transactions.some(t => t.id === transaction.id)) {
      throw new Error('流水未出现在流水列表里')
    }
  })

  await test.run('记收入不会自动改动账户余额', async () => {
    const account = await createTestAccount({
      name: '收入测试账户',
      type: 'cash',
      balance: 500
    })

    const transaction = await createTestTransaction({
      account_id: account.id,
      type: 'income',
      amount: 300
    })
    if (!transaction.id) {
      throw new Error('流水未写入')
    }

    const accounts = await request.get('/accounts')
    const updatedAccount = accounts.find(a => a.id === account.id)
    if (updatedAccount.balance !== 500) {
      throw new Error(`余额被意外改动，期望 500，实际 ${updatedAccount.balance}`)
    }
  })

  await test.run('删除流水后余额不变，且流水确实被移除', async () => {
    const account = await createTestAccount({
      name: '删除测试账户',
      type: 'cash',
      balance: 1000
    })

    const transaction = await createTestTransaction({
      account_id: account.id,
      type: 'expense',
      amount: 100
    })

    await request.delete('/transactions/' + transaction.id)

    const accounts = await request.get('/accounts')
    const updatedAccount = accounts.find(a => a.id === account.id)
    if (updatedAccount.balance !== 1000) {
      throw new Error(`余额被意外改动，期望 1000，实际 ${updatedAccount.balance}`)
    }

    const list = await request.get('/transactions')
    if (list.transactions.some(t => t.id === transaction.id)) {
      throw new Error('流水删除失败，仍能在列表里查到')
    }
  })

  // ========== 边界条件测试 ==========
  console.log('\n🔍 第七部分：边界条件测试\n')

  await test.run('应该处理超大金额', async () => {
    const transaction = await createTestTransaction({
      amount: 999999999.99
    })
    if (transaction.amount !== 999999999.99) {
      throw new Error('超大金额处理失败')
    }
  })

  await test.run('应该处理最小金额', async () => {
    const transaction = await createTestTransaction({
      amount: 0.01
    })
    if (transaction.amount !== 0.01) {
      throw new Error('最小金额处理失败')
    }
  })

  await test.run('应该处理特殊字符', async () => {
    const specialChars = '!@#$%^&*()_+-=[]{}|;:\'",.<>?/`~'
    const transaction = await createTestTransaction({
      note: specialChars
    })
    if (transaction.note !== specialChars) {
      throw new Error('特殊字符处理失败')
    }
  })

  await test.run('应该处理超长文本', async () => {
    const longText = 'a'.repeat(1000)
    const transaction = await createTestTransaction({
      note: longText
    })
    if (!transaction.note || transaction.note.length === 0) {
      throw new Error('超长文本处理失败')
    }
  })

  // ========== 分类排序测试 ==========
  console.log('\n🔄 第八部分：分类排序测试\n')

  await test.run('POST /categories/move:post - 上移分类', async () => {
    const category1 = await createTestCategory({ name: '分类 1', sort_order: 0 })
    const category2 = await createTestCategory({ name: '分类 2', sort_order: 1 })
    
    await request.post('/categories/' + category2.id + '/move', {
      direction: 'up',
      type: 'expense'
    })
    
    const categories = await request.get('/categories')
    const expenseCategories = categories.filter(c => c.type === 'expense' && !c.parent_id)
    
    const index1 = expenseCategories.findIndex(c => c.id === category1.id)
    const index2 = expenseCategories.findIndex(c => c.id === category2.id)
    
    if (index2 >= index1) {
      throw new Error('上移分类失败')
    }
  })

  await test.run('POST /categories/move:post - 下移分类', async () => {
    const category1 = await createTestCategory({ name: '分类 1', sort_order: 0 })
    const category2 = await createTestCategory({ name: '分类 2', sort_order: 1 })
    
    await request.post('/categories/' + category1.id + '/move', {
      direction: 'down',
      type: 'expense'
    })
    
    const categories = await request.get('/categories')
    const expenseCategories = categories.filter(c => c.type === 'expense' && !c.parent_id)
    
    const index1 = expenseCategories.findIndex(c => c.id === category1.id)
    const index2 = expenseCategories.findIndex(c => c.id === category2.id)
    
    if (index1 <= index2) {
      throw new Error('下移分类失败')
    }
  })

  // ========== 打印总结 ==========
  test.printSummary()

  // 清理测试数据
  console.log('清理测试数据...')
  await resetDatabase()
  console.log('测试完成!\n')

  // 返回退出码
  return test.failed === 0 ? 0 : 1
}

// ============================================
// 执行测试
// ============================================

runTests()
  .then(exitCode => {
    process.exit(exitCode)
  })
  .catch(error => {
    console.error('测试执行失败:', error)
    process.exit(1)
  })
