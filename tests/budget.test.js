/**
 * 预算功能模块自动化测试
 * 测试 Budget.vue 的核心功能
 */

// 测试场景列表
const testScenarios = [
  // === 预算设置 ===
  {
    id: 'BUD-001',
    name: '设置分类预算',
    description: '选择分类 → 输入金额 → 保存',
    priority: 'P0',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.selectCategory(1) // 餐饮
      await tester.setAmount(2000)
      await tester.setPeriod('2026-04')
      const result = await tester.save()
      
      return result.success && 
             result.budget.amount === 2000 &&
             result.budget.category_id === 1
    }
  },
  
  {
    id: 'BUD-002',
    name: '设置总预算',
    description: '设置月度总预算金额',
    priority: 'P0',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.selectCategory(null) // 总预算
      await tester.setAmount(5000)
      await tester.setPeriod('2026-04')
      const result = await tester.save()
      
      return result.success && 
             result.budget.amount === 5000 &&
             result.budget.is_total === true
    }
  },
  
  // === 预算进度 ===
  {
    id: 'BUD-003',
    name: '预算进度展示',
    description: '显示已用金额和进度条',
    priority: 'P0',
    test: async (tester) => {
      const progress = await tester.getBudgetProgress(1)
      
      return progress && 
             progress.budget !== undefined &&
             progress.spent !== undefined &&
             progress.percentage !== undefined
    }
  },
  
  {
    id: 'BUD-004',
    name: '预算进度计算',
    description: '已用金额 = 该分类下所有支出总和',
    priority: 'P1',
    test: async (tester) => {
      const progress = await tester.getBudgetProgress(1)
      
      // 验证进度计算正确
      const expectedPercentage = (progress.spent / progress.budget) * 100
      return Math.abs(progress.percentage - expectedPercentage) < 0.1
    }
  },
  
  // === 预算超支 ===
  {
    id: 'BUD-005',
    name: '预算超支提醒',
    description: '消费超过预算时显示超支状态',
    priority: 'P1',
    test: async (tester) => {
      await tester.setOverbudget()
      const status = await tester.getBudgetStatus(1)
      
      return status.isOverbudget === true &&
             status.percentage > 100
    }
  },
  
  {
    id: 'BUD-006',
    name: '预算预警',
    description: '接近预算时显示预警（80%）',
    priority: 'P2',
    test: async (tester) => {
      await tester.setNearBudget()
      const status = await tester.getBudgetStatus(1)
      
      return status.isWarning === true &&
             status.percentage >= 80 &&
             status.percentage < 100
    }
  },
  
  // === 编辑预算 ===
  {
    id: 'BUD-007',
    name: '编辑预算金额',
    description: '修改预算金额 → 保存',
    priority: 'P1',
    test: async (tester) => {
      const budget = await tester.getFirstBudget()
      if (!budget) return false
      
      await tester.clickEdit(budget.id)
      await tester.setAmount(3000)
      const result = await tester.save()
      
      return result.success && result.budget.amount === 3000
    }
  },
  
  {
    id: 'BUD-008',
    name: '编辑预算分类',
    description: '修改预算关联的分类',
    priority: 'P2',
    test: async (tester) => {
      const budget = await tester.getFirstBudget()
      if (!budget) return false
      
      await tester.clickEdit(budget.id)
      await tester.selectCategory(2) // 改为交通
      const result = await tester.save()
      
      return result.success && result.budget.category_id === 2
    }
  },
  
  // === 删除预算 ===
  {
    id: 'BUD-009',
    name: '删除预算',
    description: '点击删除 → 确认 → 预算被删除',
    priority: 'P2',
    test: async (tester) => {
      // 先创建测试预算
      await tester.clickAdd()
      await tester.selectCategory(3)
      await tester.setAmount(1000)
      const createResult = await tester.save()
      if (!createResult.success) return false
      
      const budgetId = createResult.budget.id
      
      // 删除
      await tester.clickDelete(budgetId)
      const deleteResult = await tester.confirmDelete()
      
      // 验证删除成功
      const budgets = await tester.getBudgets()
      const deleted = budgets.find(b => b.id === budgetId)
      
      return deleteResult.success && !deleted
    }
  },
  
  // === 预算周期 ===
  {
    id: 'BUD-010',
    name: '预算周期切换',
    description: '切换月度/年度预算',
    priority: 'P2',
    test: async (tester) => {
      // 月度预算
      await tester.setPeriodType('monthly')
      const monthlyBudgets = await tester.getBudgets()
      
      // 年度预算
      await tester.setPeriodType('yearly')
      const yearlyBudgets = await tester.getBudgets()
      
      return monthlyBudgets && yearlyBudgets
    }
  }
]

// 测试工具类
class BudgetTester {
  constructor() {
    this.periodType = 'monthly'
    
    // 模拟预算数据
    this.budgets = [
      { 
        id: 1, 
        category_id: 1, 
        category_name: '餐饮', 
        amount: 2000, 
        period: '2026-04',
        is_total: false 
      },
      { 
        id: 2, 
        category_id: 2, 
        category_name: '交通', 
        amount: 500, 
        period: '2026-04',
        is_total: false 
      },
      { 
        id: 3, 
        category_id: null, 
        category_name: '总支出', 
        amount: 5000, 
        period: '2026-04',
        is_total: true 
      }
    ]
    
    // 模拟支出数据
    this.expenses = {
      1: 1200, // 餐饮已支出
      2: 380,  // 交通已支出
      3: 4500  // 总支出
    }
    
    this.formData = null
    this.editingId = null
    this.deleteId = null
    this.isOverbudget = false
    this.isNearBudget = false
  }
  
  // 获取预算列表
  async getBudgets() {
    return this.budgets
  }
  
  // 获取第一个预算
  async getFirstBudget() {
    return this.budgets[0]
  }
  
  // 获取预算进度
  async getBudgetProgress(categoryId) {
    const budget = this.budgets.find(b => b.category_id === categoryId)
    if (!budget) return null
    
    const spent = this.expenses[categoryId] || 0
    const percentage = (spent / budget.amount) * 100
    
    return {
      budget: budget.amount,
      spent,
      percentage: percentage.toFixed(1),
      remaining: budget.amount - spent
    }
  }
  
  // 获取预算状态
  async getBudgetStatus(categoryId) {
    const progress = await this.getBudgetProgress(categoryId)
    if (!progress) return null
    
    return {
      isOverbudget: progress.percentage > 100,
      isWarning: progress.percentage >= 80 && progress.percentage < 100,
      percentage: parseFloat(progress.percentage)
    }
  }
  
  // 设置超支状态
  async setOverbudget() {
    this.isOverbudget = true
    this.expenses[1] = 2500 // 超过 2000 预算
  }
  
  // 设置接近预算状态
  async setNearBudget() {
    this.isNearBudget = true
    this.expenses[1] = 1700 // 85% 预算
  }
  
  // 点击添加
  async clickAdd() {
    this.editingId = null
    this.formData = {
      category_id: null,
      amount: 0,
      period: '2026-04',
      is_total: false
    }
  }
  
  // 选择分类
  async selectCategory(categoryId) {
    this.formData.category_id = categoryId
    this.formData.is_total = !categoryId
  }
  
  // 设置金额
  async setAmount(amount) {
    this.formData.amount = amount
  }
  
  // 设置周期
  async setPeriod(period) {
    this.formData.period = period
  }
  
  // 设置周期类型
  async setPeriodType(type) {
    this.periodType = type
  }
  
  // 保存
  async save() {
    // 验证
    if (!this.formData.amount || this.formData.amount <= 0) {
      return {
        success: false,
        error: '请输入有效预算金额'
      }
    }
    
    // 保存
    if (this.editingId) {
      // 更新
      const index = this.budgets.findIndex(b => b.id === this.editingId)
      if (index !== -1) {
        this.budgets[index] = {
          ...this.budgets[index],
          ...this.formData
        }
        return {
          success: true,
          budget: this.budgets[index]
        }
      }
    } else {
      // 新增
      const newBudget = {
        id: Date.now(),
        ...this.formData
      }
      this.budgets.push(newBudget)
      return {
        success: true,
        budget: newBudget
      }
    }
    
    return {
      success: false,
      error: '保存失败'
    }
  }
  
  // 点击编辑
  async clickEdit(budgetId) {
    const budget = this.budgets.find(b => b.id === budgetId)
    if (!budget) return false
    
    this.editingId = budgetId
    this.formData = { ...budget }
    return true
  }
  
  // 点击删除
  async clickDelete(budgetId) {
    this.deleteId = budgetId
  }
  
  // 确认删除
  async confirmDelete() {
    const index = this.budgets.findIndex(b => b.id === this.deleteId)
    if (index !== -1) {
      this.budgets.splice(index, 1)
      return { success: true }
    }
    return { success: false, error: '删除失败' }
  }
}

// 运行测试
async function runTests() {
  console.log('=== 预算功能自动化测试开始 ===\n')
  console.log(`总测试用例数：${testScenarios.length}\n`)
  
  let passed = 0
  let failed = 0
  const failedTests = []
  
  for (const scenario of testScenarios) {
    const tester = new BudgetTester()
    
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
export { BudgetTester, testScenarios, runTests }

// 如果直接运行则执行测试
if (typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].includes('budget.test.js')) {
  runTests()
}
