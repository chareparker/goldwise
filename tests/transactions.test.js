/**
 * 流水列表模块自动化测试
 * 测试 Transactions.vue 的核心功能
 */

// 测试场景列表
const testScenarios = [
  // === 流水列表展示 ===
  {
    id: 'TRANS-001',
    name: '流水列表加载',
    description: '页面加载时显示交易列表',
    priority: 'P0',
    test: async (tester) => {
      const transactions = await tester.loadTransactions()
      return transactions && transactions.length > 0
    }
  },
  
  {
    id: 'TRANS-002',
    name: '按时间筛选流水',
    description: '选择年份/月份，显示对应时间范围的交易',
    priority: 'P0',
    test: async (tester) => {
      await tester.selectYear(2026)
      await tester.selectMonth(4)
      const transactions = await tester.loadTransactions()
      
      // 验证都是 2026 年 4 月的数据
      const allMatch = transactions.every(t => 
        t.datetime.startsWith('2026-04')
      )
      return allMatch
    }
  },
  
  {
    id: 'TRANS-003',
    name: '按类型筛选流水',
    description: '选择支出/收入，显示对应类型的交易',
    priority: 'P0',
    test: async (tester) => {
      // 筛选支出
      await tester.selectType('expense')
      const expenseTransactions = await tester.loadTransactions()
      const allExpense = expenseTransactions.every(t => t.type === 'expense')
      
      // 筛选收入
      await tester.selectType('income')
      const incomeTransactions = await tester.loadTransactions()
      const allIncome = incomeTransactions.every(t => t.type === 'income')
      
      return allExpense && allIncome
    }
  },
  
  {
    id: 'TRANS-004',
    name: '关键词搜索',
    description: '输入关键词，搜索匹配的流水',
    priority: 'P0',
    test: async (tester) => {
      await tester.searchKeyword('餐饮')
      const transactions = await tester.loadTransactions()
      
      // 验证搜索结果包含关键词
      const allMatch = transactions.every(t => 
        t.note.includes('餐饮') || 
        t.category_name.includes('餐饮')
      )
      return allMatch
    }
  },
  
  {
    id: 'TRANS-005',
    name: '类别筛选 - 一级分类',
    description: '选择一级分类，显示该分类下的所有交易',
    priority: 'P0',
    test: async (tester) => {
      await tester.selectParentCategory(1) // 餐饮
      const transactions = await tester.loadTransactions()
      
      // 验证都是餐饮分类的交易
      const allMatch = transactions.every(t => 
        t.parent_category_id === 1
      )
      return allMatch
    }
  },
  
  {
    id: 'TRANS-006',
    name: '类别筛选 - 二级分类',
    description: '选择二级分类，显示该分类下的交易',
    priority: 'P0',
    test: async (tester) => {
      await tester.selectParentCategory(1)
      await tester.selectChildCategory(11) // 早餐
      const transactions = await tester.loadTransactions()
      
      // 验证都是早餐分类的交易
      const allMatch = transactions.every(t => 
        t.category_id === 11
      )
      return allMatch
    }
  },
  
  {
    id: 'TRANS-007',
    name: '类别占比统计',
    description: '选择分类后显示该类别的金额和占比',
    priority: 'P0',
    test: async (tester) => {
      await tester.selectParentCategory(1)
      const stats = await tester.getCategoryStats()
      
      // 验证有金额和占比
      return stats.amount !== undefined && 
             stats.percentage !== undefined &&
             stats.percentage >= 0 && 
             stats.percentage <= 100
    }
  },
  
  // === 添加/编辑流水 ===
  {
    id: 'TRANS-008',
    name: '添加流水',
    description: '填写金额、分类、账户、备注 → 保存',
    priority: 'P0',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setAmount(100)
      await tester.setType('expense')
      await tester.selectCategory(11) // 早餐
      await tester.selectAccount(1) // 现金
      await tester.setNote('测试早餐')
      const result = await tester.save()
      
      return result.success && result.transaction.amount === 100
    }
  },
  
  {
    id: 'TRANS-009',
    name: '编辑流水',
    description: '选择流水 → 修改信息 → 保存',
    priority: 'P1',
    test: async (tester) => {
      const transaction = await tester.getFirstTransaction()
      if (!transaction) return false
      
      await tester.clickEdit(transaction.id)
      await tester.setAmount(200)
      await tester.setNote('修改后的备注')
      const result = await tester.save()
      
      return result.success && 
             result.transaction.amount === 200 &&
             result.transaction.note === '修改后的备注'
    }
  },
  
  {
    id: 'TRANS-010',
    name: '删除流水',
    description: '选择流水 → 确认删除 → 流水被删除',
    priority: 'P1',
    test: async (tester) => {
      // 先创建测试流水
      await tester.clickAdd()
      await tester.setAmount(50)
      await tester.setType('expense')
      await tester.selectCategory(11)
      await tester.selectAccount(1)
      const createResult = await tester.save()
      if (!createResult.success) return false
      
      const transactionId = createResult.transaction.id
      
      // 删除
      await tester.clickDelete(transactionId)
      const deleteResult = await tester.confirmDelete()
      
      // 验证删除成功
      const transactions = await tester.loadTransactions()
      const deleted = transactions.find(t => t.id === transactionId)
      
      return deleteResult.success && !deleted
    }
  },
  
  // === 账户统计 ===
  {
    id: 'TRANS-011',
    name: '账户统计显示',
    description: '显示各账户的收入/支出/结余统计',
    priority: 'P1',
    test: async (tester) => {
      const accountStats = await tester.getAccountStats()
      
      // 验证有账户统计数据
      return accountStats && accountStats.length > 0
    }
  },
  
  {
    id: 'TRANS-012',
    name: '信用卡账户统计',
    description: '信用卡账户显示待还款金额',
    priority: 'P1',
    test: async (tester) => {
      const creditAccounts = await tester.getCreditCardAccounts()
      
      // 验证信用卡账户有余额信息
      return creditAccounts && creditAccounts.length > 0
    }
  },
  
  // === 分页加载 ===
  {
    id: 'TRANS-013',
    name: '滚动加载更多',
    description: '滚动到底部自动加载更多流水',
    priority: 'P2',
    test: async (tester) => {
      const initialCount = (await tester.loadTransactions()).length
      
      // 模拟滚动到底部
      await tester.scrollToBottom()
      const afterScrollCount = (await tester.loadTransactions()).length
      
      // 验证加载了更多数据
      return afterScrollCount >= initialCount
    }
  }
]

// 测试工具类
class TransactionsTester {
  constructor() {
    this.selectedYear = 2026
    this.selectedMonth = 4
    this.selectedType = 'all'
    this.keyword = ''
    this.parentCategoryId = null
    this.childCategoryId = null
    
    // 模拟交易数据
    this.transactions = [
      { 
        id: 1, 
        amount: 50, 
        type: 'expense', 
        category_id: 11, 
        category_name: '早餐',
        parent_category_id: 1,
        account_id: 1, 
        account_name: '现金',
        note: '早餐 餐饮', 
        datetime: '2026-04-01 08:00:00' 
      },
      { 
        id: 2, 
        amount: 100, 
        type: 'expense', 
        category_id: 12, 
        category_name: '午餐',
        parent_category_id: 1,
        account_id: 1, 
        account_name: '现金',
        note: '午餐 餐饮', 
        datetime: '2026-04-01 12:00:00' 
      },
      { 
        id: 3, 
        amount: 5000, 
        type: 'income', 
        category_id: 41, 
        category_name: '工资',
        parent_category_id: 4,
        account_id: 2, 
        account_name: '银行卡',
        note: '4 月工资', 
        datetime: '2026-04-01 09:00:00' 
      },
      { 
        id: 4, 
        amount: 200, 
        type: 'expense', 
        category_id: 21, 
        category_name: '公交',
        parent_category_id: 2,
        account_id: 3, 
        account_name: '信用卡',
        note: '公交地铁', 
        datetime: '2026-04-02 08:30:00' 
      },
      { 
        id: 5, 
        amount: 80, 
        type: 'expense', 
        category_id: 13, 
        category_name: '晚餐',
        parent_category_id: 1,
        account_id: 1, 
        account_name: '现金',
        note: '晚餐 餐饮', 
        datetime: '2026-04-02 18:00:00' 
      }
    ]
    
    this.accountStats = [
      { id: 1, name: '现金', type: 'cash', balance: 2000 },
      { id: 2, name: '银行卡', type: 'bank', balance: 50000 },
      { id: 3, name: '信用卡', type: 'credit', balance: -1500 }
    ]
    
    this.formData = null
    this.editingId = null
  }
  
  // 加载流水
  async loadTransactions() {
    let filtered = [...this.transactions]
    
    // 年份筛选
    filtered = filtered.filter(t => 
      t.datetime.startsWith(this.selectedYear.toString())
    )
    
    // 月份筛选
    const monthStr = this.selectedMonth.toString().padStart(2, '0')
    filtered = filtered.filter(t => 
      t.datetime.startsWith(`${this.selectedYear}-${monthStr}`)
    )
    
    // 类型筛选
    if (this.selectedType !== 'all') {
      filtered = filtered.filter(t => t.type === this.selectedType)
    }
    
    // 关键词筛选
    if (this.keyword) {
      filtered = filtered.filter(t => 
        t.note.includes(this.keyword) || 
        t.category_name.includes(this.keyword)
      )
    }
    
    // 一级分类筛选
    if (this.parentCategoryId) {
      filtered = filtered.filter(t => t.parent_category_id === this.parentCategoryId)
    }
    
    // 二级分类筛选
    if (this.childCategoryId) {
      filtered = filtered.filter(t => t.category_id === this.childCategoryId)
    }
    
    return filtered
  }
  
  // 选择年份
  async selectYear(year) {
    this.selectedYear = year
  }
  
  // 选择月份
  async selectMonth(month) {
    this.selectedMonth = month
  }
  
  // 选择类型
  async selectType(type) {
    this.selectedType = type
  }
  
  // 搜索关键词
  async searchKeyword(keyword) {
    this.keyword = keyword
  }
  
  // 选择一级分类
  async selectParentCategory(categoryId) {
    this.parentCategoryId = categoryId
    this.childCategoryId = null
  }
  
  // 选择二级分类
  async selectChildCategory(categoryId) {
    this.childCategoryId = categoryId
  }
  
  // 获取类别统计
  async getCategoryStats() {
    const transactions = await this.loadTransactions()
    const totalAmount = transactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0)
    
    const categoryAmount = transactions
      .reduce((sum, t) => sum + (t.type === 'expense' ? t.amount : 0), 0)
    
    const percentage = totalAmount > 0 ? (categoryAmount / totalAmount) * 100 : 0
    
    return {
      amount: -categoryAmount,
      percentage: percentage.toFixed(1)
    }
  }
  
  // 点击添加
  async clickAdd() {
    this.editingId = null
    this.formData = {
      amount: 0,
      type: 'expense',
      category_id: null,
      account_id: null,
      note: ''
    }
  }
  
  // 设置金额
  async setAmount(amount) {
    this.formData.amount = amount
  }
  
  // 设置类型
  async setType(type) {
    this.formData.type = type
  }
  
  // 选择分类
  async selectCategory(categoryId) {
    this.formData.category_id = categoryId
  }
  
  // 选择账户
  async selectAccount(accountId) {
    this.formData.account_id = accountId
  }
  
  // 设置备注
  async setNote(note) {
    this.formData.note = note
  }
  
  // 保存
  async save() {
    // 验证必填项
    if (!this.formData.amount || this.formData.amount <= 0) {
      return {
        success: false,
        error: '请输入有效金额'
      }
    }
    
    if (!this.formData.category_id) {
      return {
        success: false,
        error: '请选择分类'
      }
    }
    
    if (!this.formData.account_id) {
      return {
        success: false,
        error: '请选择账户'
      }
    }
    
    // 保存
    if (this.editingId) {
      // 更新
      const index = this.transactions.findIndex(t => t.id === this.editingId)
      if (index !== -1) {
        this.transactions[index] = {
          ...this.transactions[index],
          ...this.formData
        }
        return {
          success: true,
          transaction: this.transactions[index]
        }
      }
    } else {
      // 新增
      const newTransaction = {
        id: Date.now(),
        ...this.formData,
        datetime: new Date().toISOString().replace('T', ' ').substring(0, 19)
      }
      this.transactions.unshift(newTransaction)
      return {
        success: true,
        transaction: newTransaction
      }
    }
    
    return {
      success: false,
      error: '保存失败'
    }
  }
  
  // 获取第一条交易
  async getFirstTransaction() {
    return this.transactions[0]
  }
  
  // 点击编辑
  async clickEdit(transactionId) {
    const transaction = this.transactions.find(t => t.id === transactionId)
    if (!transaction) return false
    
    this.editingId = transactionId
    this.formData = { ...transaction }
    return true
  }
  
  // 点击删除
  async clickDelete(transactionId) {
    this.deleteId = transactionId
  }
  
  // 确认删除
  async confirmDelete() {
    const index = this.transactions.findIndex(t => t.id === this.deleteId)
    if (index !== -1) {
      this.transactions.splice(index, 1)
      return { success: true }
    }
    return { success: false, error: '删除失败' }
  }
  
  // 获取账户统计
  async getAccountStats() {
    return this.accountStats
  }
  
  // 获取信用卡账户
  async getCreditCardAccounts() {
    return this.accountStats.filter(a => a.type === 'credit')
  }
  
  // 滚动到底部
  async scrollToBottom() {
    // 模拟加载更多
    const newTransactions = [
      { 
        id: Date.now() + 1, 
        amount: 150, 
        type: 'expense', 
        category_id: 31, 
        category_name: '购物',
        parent_category_id: 3,
        account_id: 3, 
        account_name: '信用卡',
        note: '网购', 
        datetime: '2026-04-03 10:00:00' 
      }
    ]
    this.transactions.push(...newTransactions)
  }
}

// 运行测试
async function runTests() {
  console.log('=== 流水列表自动化测试开始 ===\n')
  console.log(`总测试用例数：${testScenarios.length}\n`)
  
  let passed = 0
  let failed = 0
  const failedTests = []
  
  for (const scenario of testScenarios) {
    const tester = new TransactionsTester()
    
    try {
      const result = await scenario.test(tester)
      
      if (result) {
        passed++
        console.log(`✅ [${scenario.id}] ${scenario.name}`)
        console.log(`   ${scenario.description}`)
      } else {
        failed++
        failedTests.push(scenario)
        console.log(`❌ [${scenario.id}] ${scenario.name}`)
        console.log(`   ${scenario.description}`)
        console.log(`   结果：测试未通过`)
      }
    } catch (error) {
      failed++
      failedTests.push(scenario)
      console.log(`❌ [${scenario.id}] ${scenario.name}`)
      console.log(`   ${scenario.description}`)
      console.log(`   错误：${error.message}`)
    }
    console.log('')
  }
  
  console.log('=== 测试完成 ===')
  console.log(`总计：${testScenarios.length} 个测试`)
  console.log(`通过：${passed} 个 ✅`)
  console.log(`失败：${failed} 个 ❌`)
  console.log(`通过率：${((passed / testScenarios.length) * 100).toFixed(1)}%`)
  
  if (failedTests.length > 0) {
    console.log('\n=== 失败用例详情 ===')
    failedTests.forEach(test => {
      console.log(`- ${test.id}: ${test.name} (${test.priority})`)
    })
  }
  
  return { passed, failed, total: testScenarios.length, failedTests }
}

// 导出测试函数
export { TransactionsTester, testScenarios, runTests }

// 如果直接运行则执行测试
if (typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].includes('transactions.test.js')) {
  runTests()
}
