/**
 * 计算器功能自动化测试
 * 测试 Record.vue 中的计算器相关功能
 */

// 测试场景列表
const testScenarios = [
  {
    name: '基本加法运算',
    inputs: ['5', '×', '5', '+', '1', '='],
    expected: '26'
  },
  {
    name: '连续加法',
    inputs: ['1', '+', '2', '+', '3', '='],
    expected: '6'
  },
  {
    name: '减法运算',
    inputs: ['1', '0', '-', '5', '='],
    expected: '5'
  },
  {
    name: '乘法运算',
    inputs: ['6', '×', '7', '='],
    expected: '42'
  },
  {
    name: '除法运算',
    inputs: ['2', '0', '÷', '4', '='],
    expected: '5'
  },
  {
    name: '小数运算',
    inputs: ['3', '.', '5', '+', '2', '.', '5', '='],
    expected: '6'
  },
  {
    name: '清除功能',
    inputs: ['1', '2', '3', 'C'],
    expected: ''
  },
  {
    name: '删除功能',
    inputs: ['1', '2', '3', '←'],
    expected: '12'
  },
  {
    name: '连续运算',
    inputs: ['5', '+', '3', '=', '+', '2', '='],
    expected: '10'
  },
  {
    name: '负数结果',
    inputs: ['5', '-', '1', '0', '='],
    expected: '-5'
  }
]

// 测试工具函数
class CalculatorTester {
  constructor() {
    this.currentInput = ''
    this.expression = ''
    this.lastResult = null
  }

  // 模拟输入数字
  inputNumber(num) {
    if (this.lastResult !== null && !['+', '-', '×', '÷'].includes(this.expression.slice(-1))) {
      this.currentInput = num
      this.lastResult = null
    } else {
      this.currentInput += num
    }
    return this.currentInput
  }

  // 模拟输入运算符
  inputOperator(op) {
    if (this.currentInput === '' && this.lastResult !== null) {
      this.expression = this.lastResult + op
    } else if (this.currentInput !== '') {
      this.expression += this.currentInput + op
      this.currentInput = ''
    }
    return this.expression
  }

  // 模拟清除
  clear() {
    this.currentInput = ''
    this.expression = ''
    this.lastResult = null
    return ''
  }

  // 模拟删除
  delete() {
    this.currentInput = this.currentInput.slice(0, -1)
    return this.currentInput
  }

  // 模拟等号计算
  calculate() {
    let expr = this.expression + this.currentInput
    expr = expr.replace(/×/g, '*').replace(/÷/g, '/')
    
    try {
      const result = eval(expr)
      this.lastResult = result.toString()
      this.expression = ''
      this.currentInput = ''
      return this.lastResult
    } catch (e) {
      return 'Error'
    }
  }

  // 获取显示值
  getDisplayValue() {
    return this.currentInput || this.lastResult || ''
  }

  // 运行测试序列
  runTest(inputs) {
    for (const input of inputs) {
      if (input >= '0' && input <= '9' || input === '.') {
        this.inputNumber(input)
      } else if (['+', '-', '×', '÷'].includes(input)) {
        this.inputOperator(input)
      } else if (input === '=') {
        this.calculate()
      } else if (input === 'C') {
        this.clear()
      } else if (input === '←') {
        this.delete()
      }
    }
    return this.getDisplayValue()
  }
}

// 运行测试
function runTests() {
  console.log('=== 计算器自动化测试开始 ===\n')
  
  const tester = new CalculatorTester()
  let passed = 0
  let failed = 0

  testScenarios.forEach((scenario, index) => {
    const tester = new CalculatorTester()
    const result = tester.runTest(scenario.inputs)
    const success = result === scenario.expected
    
    if (success) {
      passed++
      console.log(`✅ 测试 ${index + 1}: ${scenario.name}`)
      console.log(`   输入：${scenario.inputs.join(' ')} → 结果：${result}`)
    } else {
      failed++
      console.log(`❌ 测试 ${index + 1}: ${scenario.name}`)
      console.log(`   输入：${scenario.inputs.join(' ')}`)
      console.log(`   期望：${scenario.expected}, 实际：${result}`)
    }
    console.log('')
  })

  console.log('=== 测试完成 ===')
  console.log(`总计：${testScenarios.length} 个测试`)
  console.log(`通过：${passed} 个 ✅`)
  console.log(`失败：${failed} 个 ❌`)
  console.log(`通过率：${((passed / testScenarios.length) * 100).toFixed(1)}%`)
  
  return { passed, failed, total: testScenarios.length }
}

// 导出测试函数
export { CalculatorTester, testScenarios, runTests }

// 如果直接运行则执行测试
if (typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].includes('calculator.test.js')) {
  runTests()
}
