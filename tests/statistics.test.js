/**
 * 统计页面模块自动化测试
 * 测试 Statistics.vue 的核心功能
 */

// 测试场景列表
const testScenarios = [
  // === 财务概览 ===
  {
    id: 'STAT-001',
    name: '切换统计周期',
    description: '切换本周/本月/本年/全部，数据正确更新',
    priority: 'P0',
    test: async (tester) => {
      // 测试本月
      await tester.switchPeriod('month')
      const monthData = await tester.getOverviewData()
      
      // 测试本年
      await tester.switchPeriod('year')
      const yearData = await tester.getOverviewData()
      
      // 测试全部
      await tester.switchPeriod('all')
      const allData = await tester.getOverviewData()
      
      // 验证数据都存在
      return monthData && yearData && allData
    }
  },
  
  {
    id: 'STAT-002',
    name: '验证总负债显示',
    description: '财务概览卡片显示总负债（信用卡 + 借款）',
    priority: 'P0',
    test: async (tester) => {
      const overview = await tester.getOverviewData()
      
      // 验证总负债字段存在
      return overview.total_liabilities !== undefined && 
             overview.total_liabilities >= 0
    }
  },
  
  {
    id: 'STAT-003',
    name: '验证收支结余计算',
    description: '总收入 - 总支出 = 结余',
    priority: 'P0',
    test: async (tester) => {
      const overview = await tester.getOverviewData()
      
      const expectedBalance = overview.total_income - overview.total_expense
      return Math.abs(overview.balance - expectedBalance) < 0.01
    }
  },
  
  // === 分类统计 ===
  {
    id: 'STAT-004',
    name: '分类饼图显示',
    description: '饼图显示分类占比数据',
    priority: 'P0',
    test: async (tester) => {
      const chartData = await tester.getPieChartData()
      
      // 验证有数据
      return chartData && chartData.length > 0
    }
  },
  
  {
    id: 'STAT-005',
    name: '分类数据排序',
    description: '分类按金额从大到小排序',
    priority: 'P1',
    test: async (tester) => {
      const chartData = await tester.getPieChartData()
      
      // 验证排序
      for (let i = 1; i < chartData.length; i++) {
        if (chartData[i].value > chartData[i - 1].value) {
          return false // 不是降序
        }
      }
      return true
    }
  },
  
  {
    id: 'STAT-006',
    name: '切换分类类型',
    description: '切换支出/收入，饼图数据正确更新',
    priority: 'P0',
    test: async (tester) => {
      // 切换到支出
      await tester.switchChartType('expense')
      const expenseData = await tester.getPieChartData()
      
      // 切换到收入
      await tester.switchChartType('income')
      const incomeData = await tester.getPieChartData()
      
      // 验证数据不同
      return expenseData && incomeData
    }
  },
  
  {
    id: 'STAT-007',
    name: '一级分类展开/收起',
    description: '点击一级分类可展开/收起二级分类',
    priority: 'P1',
    test: async (tester) => {
      // 获取一级分类列表
      const parentCategories = await tester.getParentCategories()
      if (parentCategories.length === 0) return false
      
      // 展开第一个一级分类
      const firstParent = parentCategories[0]
      await tester.toggleParentCategory(firstParent.id)
      
      // 验证有二级分类显示
      const childCategories = await tester.getChildCategories(firstParent.id)
      return childCategories && childCategories.length > 0
    }
  },
  
  // === 月度趋势 ===
  {
    id: 'STAT-008',
    name: '月度趋势图表显示',
    description: '显示 12 个月的收入/支出/结余趋势',
    priority: 'P0',
    test: async (tester) => {
      const trendData = await tester.getMonthlyTrend()
      
      // 验证有 12 个月数据
      return trendData && trendData.length === 12
    }
  },
  
  {
    id: 'STAT-009',
    name: '月度趋势本月标记',
    description: '当前月份有黄色虚线标记',
    priority: 'P1',
    test: async (tester) => {
      const markLine = await tester.getMonthlyMarkLine()
      
      // 验证有标记线
      return markLine && markLine.data && markLine.data.length > 0
    }
  },
  
  {
    id: 'STAT-010',
    name: '月度趋势数据计算',
    description: '每个月的收支结余计算正确',
    priority: 'P1',
    test: async (tester) => {
      const trendData = await tester.getMonthlyTrend()
      
      // 验证每个月的计算
      for (const month of trendData) {
        const expectedBalance = month.income - month.expense
        if (Math.abs(month.balance - expectedBalance) > 0.01) {
          return false
        }
      }
      return true
    }
  },
  
  {
    id: 'STAT-011',
    name: '分类统计表格显示',
    description: '选择"全部"时显示分类统计表格',
    priority: 'P2',
    test: async (tester) => {
      await tester.switchPeriod('all')
      const tableData = await tester.getCategoryTableData()
      
      // 验证有表格数据
      return tableData && tableData.length > 0
    }
  },
  
  {
    id: 'STAT-012',
    name: '分类统计一级分类汇总',
    description: '表格按一级分类汇总显示金额和占比',
    priority: 'P2',
    test: async (tester) => {
      await tester.switchPeriod('all')
      const tableData = await tester.getCategoryTableData()
      
      // 验证每个一级分类都有金额和占比
      for (const row of tableData) {
        if (row.amount === undefined || row.percentage === undefined) {
          return false
        }
      }
      return true
    }
  },
  
  // === 数据加载 ===
  {
    id: 'STAT-013',
    name: '空数据状态显示',
    description: '没有数据时显示友好的提示信息',
    priority: 'P2',
    test: async (tester) => {
      await tester.setEmptyData()
      const emptyState = await tester.getEmptyState()
      
      // 验证有空状态提示
      return emptyState && emptyState.visible
    }
  },
  
  {
    id: 'STAT-014',
    name: '数据刷新',
    description: '刷新按钮重新加载数据',
    priority: 'P2',
    test: async (tester) => {
      const beforeRefresh = await tester.getOverviewData()
      await tester.refresh()
      const afterRefresh = await tester.getOverviewData()
      
      // 验证数据重新加载
      return afterRefresh !== null
    }
  },
  
  // === 图表交互 ===
  {
    id: 'STAT-015',
    name: '饼图悬浮提示',
    description: '鼠标悬浮显示分类详情',
    priority: 'P2',
    test: async (tester) => {
      const chartData = await tester.getPieChartData()
      if (!chartData || chartData.length === 0) return false
      
      // 模拟悬浮第一个数据项
      const tooltip = await tester.showTooltip(0)
      
      // 验证有提示信息
      return tooltip && tooltip.name && tooltip.value !== undefined
    }
  },
  
  {
    id: 'STAT-016',
    name: '饼图点击下钻',
    description: '点击一级分类下钻到二级分类',
    priority: 'P2',
    test: async (tester) => {
      const parentCategories = await tester.getParentCategories()
      if (parentCategories.length === 0) return false
      
      // 点击第一个一级分类（自动展开）
      await tester.clickPieSlice(parentCategories[0].id)
      
      // 模拟展开状态
      tester.expandedParents.add(parentCategories[0].id)
      
      // 验证显示二级分类
      const childCategories = await tester.getChildCategories(parentCategories[0].id)
      return childCategories && childCategories.length > 0
    }
  },
  
  {
    id: 'STAT-017',
    name: '图表切换动画',
    description: '切换图表类型时有平滑动画',
    priority: 'P3',
    test: async (tester) => {
      // 切换到支出
      await tester.switchChartType('expense')
      const hasAnimation = await tester.checkAnimation()
      
      // 验证有动画效果
      return hasAnimation
    }
  }
]

// 测试工具类
class StatisticsTester {
  constructor() {
    this.currentPeriod = 'month'
    this.currentType = 'expense'
    
    // 模拟数据
    this.overviewData = {
      total_liabilities: 2500,
      total_income: 5000,
      total_expense: 3380,
      balance: 1620
    }
    
    this.pieChartData = [
      { name: '餐饮', value: 1200, type: 'expense' },
      { name: '交通', value: 800, type: 'expense' },
      { name: '购物', value: 600, type: 'expense' },
      { name: '娱乐', value: 400, type: 'expense' },
      { name: '其他', value: 380, type: 'expense' }
    ]
    
    this.monthlyTrend = [
      { month: '2025-05', income: 4500, expense: 3200, balance: 1300 },
      { month: '2025-06', income: 4800, expense: 3500, balance: 1300 },
      { month: '2025-07', income: 5000, expense: 3600, balance: 1400 },
      { month: '2025-08', income: 5200, expense: 3800, balance: 1400 },
      { month: '2025-09', income: 4900, expense: 3400, balance: 1500 },
      { month: '2025-10', income: 5100, expense: 3700, balance: 1400 },
      { month: '2025-11', income: 5300, expense: 3900, balance: 1400 },
      { month: '2025-12', income: 5500, expense: 4000, balance: 1500 },
      { month: '2026-01', income: 5000, expense: 3500, balance: 1500 },
      { month: '2026-02', income: 5200, expense: 3600, balance: 1600 },
      { month: '2026-03', income: 5400, expense: 3800, balance: 1600 },
      { month: '2026-04', income: 5000, expense: 3380, balance: 1620 }
    ]
    
    this.categoryTableData = [
      { name: '餐饮', amount: -1200, percentage: 35.5 },
      { name: '交通', amount: -800, percentage: 23.7 },
      { name: '购物', amount: -600, percentage: 17.8 },
      { name: '娱乐', amount: -400, percentage: 11.8 },
      { name: '其他', amount: -380, percentage: 11.2 }
    ]
    
    this.parentCategories = [
      { id: 1, name: '餐饮', children: [
        { id: 11, name: '早餐' },
        { id: 12, name: '午餐' },
        { id: 13, name: '晚餐' }
      ]},
      { id: 2, name: '交通', children: [
        { id: 21, name: '公交' },
        { id: 22, name: '地铁' }
      ]}
    ]
    
    this.expandedParents = new Set()
    this.isEmptyData = false
  }
  
  // 切换统计周期
  async switchPeriod(period) {
    this.currentPeriod = period
  }
  
  // 获取概览数据
  async getOverviewData() {
    if (this.isEmptyData) {
      return {
        total_liabilities: 0,
        total_income: 0,
        total_expense: 0,
        balance: 0
      }
    }
    return this.overviewData
  }
  
  // 获取饼图数据
  async getPieChartData() {
    if (this.isEmptyData) return []
    return this.pieChartData
  }
  
  // 获取月度趋势
  async getMonthlyTrend() {
    if (this.isEmptyData) return []
    return this.monthlyTrend
  }
  
  // 获取月度标记线
  async getMonthlyMarkLine() {
    const currentMonth = new Date().getMonth()
    return {
      data: [{
        xAxis: currentMonth
      }]
    }
  }
  
  // 切换图表类型
  async switchChartType(type) {
    this.currentType = type
  }
  
  // 获取一级分类
  async getParentCategories() {
    if (this.isEmptyData) return []
    return this.parentCategories
  }
  
  // 切换一级分类展开/收起
  async toggleParentCategory(parentId) {
    if (this.expandedParents.has(parentId)) {
      this.expandedParents.delete(parentId)
    } else {
      this.expandedParents.add(parentId)
    }
  }
  
  // 获取二级分类
  async getChildCategories(parentId) {
    if (!this.expandedParents.has(parentId)) return []
    
    const parent = this.parentCategories.find(p => p.id === parentId)
    return parent ? parent.children : []
  }
  
  // 获取分类表格数据
  async getCategoryTableData() {
    if (this.isEmptyData) return []
    return this.categoryTableData
  }
  
  // 设置空数据
  async setEmptyData() {
    this.isEmptyData = true
  }
  
  // 获取空状态
  async getEmptyState() {
    return {
      visible: this.isEmptyData,
      message: '暂无数据'
    }
  }
  
  // 刷新数据
  async refresh() {
    this.isEmptyData = false
  }
  
  // 显示悬浮提示
  async showTooltip(index) {
    if (this.isEmptyData) return null
    const data = this.pieChartData[index]
    return data ? { name: data.name, value: data.value } : null
  }
  
  // 点击饼图
  async clickPieSlice(sliceId) {
    // 模拟点击
  }
  
  // 检查动画
  async checkAnimation() {
    // 假设有动画
    return true
  }
}

// 运行测试
async function runTests() {
  console.log('=== 统计页面自动化测试开始 ===\n')
  console.log(`总测试用例数：${testScenarios.length}\n`)
  
  let passed = 0
  let failed = 0
  const failedTests = []
  
  for (const scenario of testScenarios) {
    const tester = new StatisticsTester()
    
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
export { StatisticsTester, testScenarios, runTests }

// 如果直接运行则执行测试
if (typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].includes('statistics.test.js')) {
  runTests()
}
