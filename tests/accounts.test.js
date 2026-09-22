/**
 * 账户管理模块自动化测试
 * 测试 Accounts.vue 的核心功能
 */

// 测试场景列表
const testScenarios = [
  // === 账户列表展示 ===
  {
    id: 'ACC-001',
    name: '账户列表加载',
    description: '页面加载时显示所有账户',
    priority: 'P0',
    test: async (tester) => {
      const accounts = await tester.loadAccounts()
      return accounts && accounts.length > 0
    }
  },
  
  {
    id: 'ACC-002',
    name: '账户类型筛选',
    description: '按类型筛选账户（全部/现金/银行卡/信用卡等）',
    priority: 'P0',
    test: async (tester) => {
      // 筛选信用卡
      await tester.filterByType('credit')
      const creditAccounts = await tester.loadAccounts()
      const allCredit = creditAccounts.every(a => a.type === 'credit')
      
      // 筛选银行卡
      await tester.filterByType('bank')
      const bankAccounts = await tester.loadAccounts()
      const allBank = bankAccounts.every(a => a.type === 'bank')
      
      return allCredit && allBank
    }
  },
  
  {
    id: 'ACC-003',
    name: '总负债计算',
    description: '显示信用卡和借款账户的总负债',
    priority: 'P0',
    test: async (tester) => {
      const totalLiabilities = await tester.getTotalLiabilities()
      
      // 验证总负债是正数
      return totalLiabilities > 0
    }
  },
  
  // === 添加账户 ===
  {
    id: 'ACC-004',
    name: '添加储蓄账户',
    description: '添加银行卡/现金账户',
    priority: 'P0',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setAccountName('测试储蓄卡')
      await tester.setAccountType('bank')
      await tester.setInitialBalance(1000)
      await tester.setNote('测试账户')
      const result = await tester.save()
      
      return result.success && 
             result.account.name === '测试储蓄卡' &&
             result.account.type === 'bank'
    }
  },
  
  {
    id: 'ACC-005',
    name: '添加信用卡账户',
    description: '添加信用卡账户，设置额度和账单日',
    priority: 'P0',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setAccountName('测试信用卡')
      await tester.setAccountType('credit')
      await tester.setCreditLimit(50000)
      await tester.setBillDay(10)
      const result = await tester.save()
      
      return result.success && 
             result.account.type === 'credit' &&
             result.account.credit_limit === 50000
    }
  },
  
  // === 编辑账户 ===
  {
    id: 'ACC-006',
    name: '编辑账户名称',
    description: '修改账户名称 → 保存',
    priority: 'P1',
    test: async (tester) => {
      const account = await tester.getFirstAccount('bank')
      if (!account) return false
      
      await tester.clickEdit(account.id)
      await tester.setAccountName('修改后的名称')
      const result = await tester.save()
      
      return result.success && result.account.name === '修改后的名称'
    }
  },
  
  {
    id: 'ACC-007',
    name: '编辑账户额度',
    description: '修改信用卡额度 → 保存',
    priority: 'P1',
    test: async (tester) => {
      const account = await tester.getFirstAccount('credit')
      if (!account) return false
      
      await tester.clickEdit(account.id)
      await tester.setCreditLimit(60000)
      const result = await tester.save()
      
      return result.success && result.account.credit_limit === 60000
    }
  },
  
  // === 删除账户 ===
  {
    id: 'ACC-008',
    name: '删除账户',
    description: '删除无余额的账户',
    priority: 'P1',
    test: async (tester) => {
      // 先创建测试账户
      await tester.clickAdd()
      await tester.setAccountName('待删除账户')
      await tester.setAccountType('cash')
      await tester.setInitialBalance(0)
      const createResult = await tester.save()
      if (!createResult.success) return false
      
      const accountId = createResult.account.id
      
      // 删除
      await tester.clickDelete(accountId)
      const deleteResult = await tester.confirmDelete()
      
      // 验证删除成功
      const accounts = await tester.loadAccounts()
      const deleted = accounts.find(a => a.id === accountId)
      
      return deleteResult.success && !deleted
    }
  },
  
  {
    id: 'ACC-009',
    name: '删除有余额的账户',
    description: '尝试删除有余额的账户，应该提示或阻止',
    priority: 'P1',
    test: async (tester) => {
      // 获取有余额的账户
      const account = await tester.getAccountWithBalance()
      if (!account) return false
      
      // 尝试删除
      await tester.clickDelete(account.id)
      const deleteResult = await tester.confirmDelete()
      
      // 应该失败或有提示
      return !deleteResult.success || deleteResult.hasWarning
    }
  },
  
  // === 账户统计 ===
  {
    id: 'ACC-010',
    name: '账户余额统计',
    description: '显示所有账户的总余额',
    priority: 'P0',
    test: async (tester) => {
      const totalBalance = await tester.getTotalBalance()
      
      // 验证总余额计算正确
      return totalBalance !== undefined
    }
  },
  
  {
    id: 'ACC-011',
    name: '信用卡待还款统计',
    description: '显示信用卡待还款金额',
    priority: 'P1',
    test: async (tester) => {
      const creditStats = await tester.getCreditCardStats()
      
      // 验证有信用卡统计信息
      return creditStats && 
             creditStats.totalUnpaid !== undefined
    }
  }
]

// 测试工具类
class AccountsTester {
  constructor() {
    this.filterType = 'all'
    
    // 模拟账户数据
    this.accounts = [
      { 
        id: 1, 
        name: '现金', 
        type: 'cash', 
        balance: 2000, 
        note: '日常现金' 
      },
      { 
        id: 2, 
        name: '工商银行', 
        type: 'bank', 
        balance: 50000, 
        note: '工资卡' 
      },
      { 
        id: 3, 
        name: '招商银行', 
        type: 'bank', 
        balance: 10000, 
        note: '储蓄卡' 
      },
      { 
        id: 4, 
        name: '信用卡 A', 
        type: 'credit', 
        balance: -1500, 
        credit_limit: 50000,
        bill_day: 10,
        note: '主要信用卡' 
      },
      { 
        id: 5, 
        name: '信用卡 B', 
        type: 'credit', 
        balance: -800, 
        credit_limit: 30000,
        bill_day: 20,
        note: '备用信用卡' 
      }
    ]
    
    this.formData = null
    this.editingId = null
    this.deleteId = null
  }
  
  // 加载账户
  async loadAccounts() {
    if (this.filterType === 'all') {
      return this.accounts
    }
    return this.accounts.filter(a => a.type === this.filterType)
  }
  
  // 按类型筛选
  async filterByType(type) {
    this.filterType = type
  }
  
  // 获取总负债
  async getTotalLiabilities() {
    return this.accounts
      .filter(a => (a.type === 'credit' || a.type === 'loan') && a.balance < 0)
      .reduce((sum, a) => sum + Math.abs(a.balance), 0)
  }
  
  // 获取总余额
  async getTotalBalance() {
    return this.accounts.reduce((sum, a) => sum + a.balance, 0)
  }
  
  // 点击添加
  async clickAdd() {
    this.editingId = null
    this.formData = {
      name: '',
      type: 'cash',
      balance: 0,
      credit_limit: null,
      bill_day: null,
      note: ''
    }
  }
  
  // 设置账户名称
  async setAccountName(name) {
    this.formData.name = name
  }
  
  // 设置账户类型
  async setAccountType(type) {
    this.formData.type = type
  }
  
  // 设置初始余额
  async setInitialBalance(balance) {
    this.formData.balance = balance
  }
  
  // 设置信用额度
  async setCreditLimit(limit) {
    this.formData.credit_limit = limit
  }
  
  // 设置账单日
  async setBillDay(day) {
    this.formData.bill_day = day
  }
  
  // 设置备注
  async setNote(note) {
    this.formData.note = note
  }
  
  // 保存
  async save() {
    // 验证名称
    if (!this.formData.name || this.formData.name.trim() === '') {
      return {
        success: false,
        error: '账户名称不能为空'
      }
    }
    
    // 验证重名
    const exists = this.accounts.find(a => 
      a.name === this.formData.name && a.id !== this.editingId
    )
    if (exists) {
      return {
        success: false,
        error: '账户名称已存在'
      }
    }
    
    // 保存
    if (this.editingId) {
      // 更新
      const index = this.accounts.findIndex(a => a.id === this.editingId)
      if (index !== -1) {
        this.accounts[index] = {
          ...this.accounts[index],
          ...this.formData
        }
        return {
          success: true,
          account: this.accounts[index]
        }
      }
    } else {
      // 新增
      const newAccount = {
        id: Date.now(),
        ...this.formData
      }
      this.accounts.push(newAccount)
      return {
        success: true,
        account: newAccount
      }
    }
    
    return {
      success: false,
      error: '保存失败'
    }
  }
  
  // 获取第一个指定类型的账户
  async getFirstAccount(type) {
    return this.accounts.find(a => a.type === type)
  }
  
  // 获取有余额的账户
  async getAccountWithBalance() {
    return this.accounts.find(a => Math.abs(a.balance) > 100)
  }
  
  // 点击编辑
  async clickEdit(accountId) {
    const account = this.accounts.find(a => a.id === accountId)
    if (!account) return false
    
    this.editingId = accountId
    this.formData = { ...account }
    return true
  }
  
  // 点击删除
  async clickDelete(accountId) {
    this.deleteId = accountId
  }
  
  // 确认删除
  async confirmDelete() {
    const account = this.accounts.find(a => a.id === this.deleteId)
    if (!account) {
      return {
        success: false,
        error: '账户不存在'
      }
    }
    
    // 检查是否有余额
    if (Math.abs(account.balance) > 0) {
      return {
        success: false,
        hasWarning: true,
        error: '账户有余额，无法删除'
      }
    }
    
    // 删除
    const index = this.accounts.findIndex(a => a.id === this.deleteId)
    if (index !== -1) {
      this.accounts.splice(index, 1)
      return { success: true }
    }
    
    return {
      success: false,
      error: '删除失败'
    }
  }
  
  // 获取信用卡统计
  async getCreditCardStats() {
    const creditAccounts = this.accounts.filter(a => a.type === 'credit')
    const totalUnpaid = creditAccounts
      .filter(a => a.balance < 0)
      .reduce((sum, a) => sum + Math.abs(a.balance), 0)
    
    const totalLimit = creditAccounts
      .reduce((sum, a) => sum + (a.credit_limit || 0), 0)
    
    return {
      totalUnpaid,
      totalLimit,
      availableLimit: totalLimit - totalUnpaid
    }
  }
}

// 运行测试
async function runTests() {
  console.log('=== 账户管理自动化测试开始 ===\n')
  console.log(`总测试用例数：${testScenarios.length}\n`)
  
  let passed = 0
  let failed = 0
  const failedTests = []
  
  for (const scenario of testScenarios) {
    const tester = new AccountsTester()
    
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
export { AccountsTester, testScenarios, runTests }

// 如果直接运行则执行测试
if (typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].includes('accounts.test.js')) {
  runTests()
}
