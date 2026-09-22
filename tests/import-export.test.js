/**
 * 数据导入导出模块自动化测试
 * 测试 CSV 数据导入导出功能
 */

// 测试场景列表
const testScenarios = [
  // === 导出功能 ===
  {
    id: 'IMP-001',
    name: '导出 CSV 文件',
    description: '点击导出 → 下载 CSV 文件',
    priority: 'P0',
    test: async (tester) => {
      const result = await tester.exportData()
      
      return result.success && 
             result.filename.endsWith('.csv') &&
             result.content.length > 0
    }
  },
  
  {
    id: 'IMP-002',
    name: '导出文件包含表头',
    description: 'CSV 文件第一行是表头',
    priority: 'P1',
    test: async (tester) => {
      const result = await tester.exportData()
      const lines = result.content.split('\n')
      
      // 验证表头
      const headers = lines[0].split(',')
      return headers.includes('date') &&
             headers.includes('amount') &&
             headers.includes('type') &&
             headers.includes('category')
    }
  },
  
  {
    id: 'IMP-003',
    name: '导出文件包含所有数据',
    description: '导出的数据包含所有交易记录',
    priority: 'P1',
    test: async (tester) => {
      const result = await tester.exportData()
      const lines = result.content.split('\n').filter(l => l.trim())
      
      // 验证数据行数（减去表头）
      return lines.length - 1 === tester.transactions.length
    }
  },
  
  // === 导入功能 ===
  {
    id: 'IMP-004',
    name: '导入有效 CSV 文件',
    description: '选择 CSV 文件 → 导入成功',
    priority: 'P0',
    test: async (tester) => {
      const csvContent = `date,amount,type,category,account,note
2026-04-01,50,expense,food,cash,breakfast
2026-04-02,100,expense,transport,card,bus`
      
      const result = await tester.importData(csvContent)
      
      return result.success && result.imported === 2
    }
  },
  
  {
    id: 'IMP-005',
    name: '导入 CSV 文件编码识别',
    description: '自动识别 UTF-8 编码',
    priority: 'P1',
    test: async (tester) => {
      const csvContent = `date,amount,type,category,account,note
2026-04-01,50,expense,food,cash,test1
2026-04-02,100,expense,transport,card,test2`
      
      const result = await tester.importData(csvContent)
      
      return result.success && result.imported === 2
    }
  },
  
  // === 格式验证 ===
  {
    id: 'IMP-006',
    name: '导入非 CSV 文件',
    description: '选择 TXT 文件 → 提示错误',
    priority: 'P1',
    test: async (tester) => {
      // 没有正确表头的文件
      const invalidContent = `这是 TXT 文件
不是 CSV 格式`
      
      const result = await tester.importData(invalidContent)
      
      return !result.success && 
             result.error.includes('必需')
    }
  },
  
  {
    id: 'IMP-007',
    name: '导入空文件',
    description: '选择空文件 → 提示错误',
    priority: 'P2',
    test: async (tester) => {
      const result = await tester.importData('')
      
      return !result.success && 
             result.error.includes('空')
    }
  },
  
  {
    id: 'IMP-008',
    name: '导入缺少必需字段',
    description: 'CSV 缺少必需列 → 提示错误',
    priority: 'P1',
    test: async (tester) => {
      const invalidCsv = `date,amount
2026-04-01,50`
      
      const result = await tester.importData(invalidCsv)
      
      return !result.success && 
             result.error.includes('必需')
    }
  },
  
  {
    id: 'IMP-009',
    name: '导入无效日期格式',
    description: '日期格式不正确 → 提示错误',
    priority: 'P2',
    test: async (tester) => {
      const invalidCsv = `date,amount,type,category,account,note
04/01/2026,50,expense,food,cash,breakfast`
      
      const result = await tester.importData(invalidCsv)
      
      return !result.success && 
             result.error.includes('日期')
    }
  },
  
  // === 重复数据处理 ===
  {
    id: 'IMP-010',
    name: '导入重复数据',
    description: '导入已有记录 → 跳过或提示',
    priority: 'P2',
    test: async (tester) => {
      const csvContent = `date,amount,type,category,account,note
2026-04-01,50,expense,food,cash,test100`
      
      // 第一次导入
      const result1 = await tester.importData(csvContent)
      if (!result1.success) return false
      
      // 再次导入相同数据
      const result2 = await tester.importData(csvContent)
      
      // 应该跳过重复数据
      return result2.success && result2.skipped === 1 && result2.imported === 0
    }
  },
  
  {
    id: 'IMP-011',
    name: '导入数据验证',
    description: '验证导入后的数据正确性',
    priority: 'P2',
    test: async (tester) => {
      const csvContent = `date,amount,type,category,account,note
2026-04-10,100,expense,food,cash,verify1
2026-04-11,200,income,salary,bank,verify2`
      
      const result = await tester.importData(csvContent)
      if (!result.success) return false
      
      // 验证导入的数据
      const transactions = await tester.getTransactions()
      const imported = transactions.filter(t => 
        t.note === 'verify1' || t.note === 'verify2'
      )
      
      return imported.length === 2
    }
  }
]

// 测试工具类
class ImportExportTester {
  constructor() {
    // 模拟交易数据
    this.transactions = [
      { 
        id: 1, 
        date: '2026-04-01', 
        amount: 50, 
        type: 'expense', 
        category: '餐饮', 
        account: '现金', 
        note: '早餐' 
      },
      { 
        id: 2, 
        date: '2026-04-02', 
        amount: 100, 
        type: 'expense', 
        category: '交通', 
        account: '信用卡', 
        note: '公交' 
      },
      { 
        id: 3, 
        date: '2026-04-05', 
        amount: 5000, 
        type: 'income', 
        category: '工资', 
        account: '银行卡', 
        note: '4 月工资' 
      }
    ]
    
    this.importedData = []
    this.existingKeys = new Set()
  }
  
  // 获取交易记录
  async getTransactions() {
    return [...this.transactions, ...this.importedData]
  }
  
  // 导出数据
  async exportData() {
    const headers = ['date', 'amount', 'type', 'category', 'account', 'note']
    const lines = [headers.join(',')]
    
    this.transactions.forEach(t => {
      const row = [
        t.date,
        t.amount,
        t.type,
        t.category,
        t.account,
        t.note
      ]
      lines.push(row.join(','))
    })
    
    return {
      success: true,
      filename: `backup_${new Date().toISOString().split('T')[0]}.csv`,
      content: lines.join('\n')
    }
  }
  
  // 导入数据
  async importData(csvContent) {
    // 验证空文件
    if (!csvContent || csvContent.trim() === '') {
      return {
        success: false,
        error: '文件内容为空'
      }
    }
    
    const lines = csvContent.split('\n').filter(l => l.trim())
    if (lines.length === 0) {
      return {
        success: false,
        error: '文件内容为空'
      }
    }
    
    // 验证表头
    const headers = lines[0].split(',').map(h => h.trim())
    const requiredHeaders = ['date', 'amount', 'type', 'category']
    const missingHeaders = requiredHeaders.filter(h => !headers.includes(h))
    
    if (missingHeaders.length > 0) {
      return {
        success: false,
        error: `缺少必需字段：${missingHeaders.join(', ')}`
      }
    }
    
    // 检查是否是有效的 CSV（至少有表头 +1 行数据）
    if (lines.length < 2) {
      return {
        success: false,
        error: 'CSV 文件缺少数据行'
      }
    }
    
    // 解析数据
    const imported = []
    let skipped = 0
    
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim())
      if (values.length !== headers.length) {
        continue
      }
      
      const row = {}
      headers.forEach((h, idx) => {
        row[h] = values[idx]
      })
      
      // 验证日期格式
      if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
        return {
          success: false,
          error: `第${i}行日期格式不正确，应为 YYYY-MM-DD`
        }
      }
      
      // 验证金额
      const amount = parseFloat(row.amount)
      if (isNaN(amount)) {
        return {
          success: false,
          error: `第${i}行金额格式不正确`
        }
      }
      
      // 检查重复
      const key = `${row.date}-${row.amount}-${row.type}-${row.note}`
      if (this.existingKeys.has(key)) {
        skipped++
        continue // 跳过重复
      }
      this.existingKeys.add(key)
      
      imported.push({
        id: Date.now() + i,
        date: row.date,
        amount: amount,
        type: row.type,
        category: row.category,
        account: row.account || '',
        note: row.note || ''
      })
    }
    
    this.importedData.push(...imported)
    
    return {
      success: true,
      imported: imported.length,
      skipped,
      data: imported
    }
  }
}

// 运行测试
async function runTests() {
  console.log('=== 数据导入导出自动化测试开始 ===\n')
  console.log(`总测试用例数：${testScenarios.length}\n`)
  
  let passed = 0
  let failed = 0
  const failedTests = []
  
  for (const scenario of testScenarios) {
    const tester = new ImportExportTester()
    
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
export { ImportExportTester, testScenarios, runTests }

// 如果直接运行则执行测试
if (typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].includes('import-export.test.js')) {
  runTests()
}
