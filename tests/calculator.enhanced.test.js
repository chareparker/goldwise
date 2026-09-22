/**
 * 计算器功能增强测试
 * 基于审查反馈新增的测试用例
 */

// 测试场景列表（包含新增用例）
const testScenarios = [
  // === 原有测试用例 ===
  {
    name: '基本加法运算',
    inputs: ['5', '×', '5', '+', '1', '='],
    expected: '26',
    priority: 'P0'
  },
  {
    name: '连续加法',
    inputs: ['1', '+', '2', '+', '3', '='],
    expected: '6',
    priority: 'P0'
  },
  {
    name: '减法运算',
    inputs: ['1', '0', '-', '5', '='],
    expected: '5',
    priority: 'P0'
  },
  {
    name: '乘法运算',
    inputs: ['6', '×', '7', '='],
    expected: '42',
    priority: 'P0'
  },
  {
    name: '除法运算',
    inputs: ['2', '0', '÷', '4', '='],
    expected: '5',
    priority: 'P0'
  },
  {
    name: '小数运算',
    inputs: ['3', '.', '5', '+', '2', '.', '5', '='],
    expected: '6',
    priority: 'P1'
  },
  {
    name: '清除功能',
    inputs: ['1', '2', '3', 'C'],
    expected: '',
    priority: 'P1'
  },
  {
    name: '删除功能',
    inputs: ['1', '2', '3', '←'],
    expected: '12',
    priority: 'P1'
  },
  {
    name: '连续运算',
    inputs: ['5', '+', '3', '=', '+', '2', '='],
    expected: '10',
    priority: 'P1'
  },
  {
    name: '负数结果',
    inputs: ['5', '-', '1', '0', '='],
    expected: '-5',
    priority: 'P1'
  },
  
  // === 新增测试用例（基于审查反馈）===
  {
    name: '连续点击等号',
    inputs: ['5', '+', '3', '=', '=', '='],
    expected: '14', // 5+3=8, 8+3=11, 11+3=14
    priority: 'P1'
  },
  {
    name: '除以零处理',
    inputs: ['5', '÷', '0', '='],
    expected: 'Error', // 或 '0'，根据实现
    priority: 'P1'
  },
  {
    name: '超长数字处理',
    inputs: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '+', '1', '='],
    expected: 'Error', // 或截断显示
    priority: 'P2'
  },
  {
    name: '连续乘除混合',
    inputs: ['1', '2', '÷', '3', '×', '2', '='],
    expected: '8', // 12÷3=4, 4×2=8
    priority: 'P1'
  },
  {
    name: '运算符切换',
    inputs: ['5', '+', '-', '='],
    expected: '5', // 5+ 后按 - 变成 5-，但后面没数字，显示 5
    priority: 'P2'
  },
  {
    name: '连续减法',
    inputs: ['1', '0', '-', '3', '-', '2', '='],
    expected: '5',
    priority: 'P1'
  },
  {
    name: '连续乘法',
    inputs: ['2', '×', '3', '×', '4', '='],
    expected: '24',
    priority: 'P1'
  },
  {
    name: '连续除法',
    inputs: ['2', '4', '÷', '4', '÷', '2', '='],
    expected: '3', // 24÷4=6, 6÷2=3
    priority: 'P1'
  },
  {
    name: '混合运算优先级',
    inputs: ['2', '+', '3', '×', '4', '='],
    expected: '20', // 从左到右：(2+3)×4=20（简单计算器逻辑）
    priority: 'P1'
  },
  {
    name: '小数点重复输入',
    inputs: ['3', '.', '.', '5', '='],
    expected: '3.5', // 第二个小数点应忽略
    priority: 'P2'
  },
  {
    name: '以运算符开头',
    inputs: ['+', '5', '='],
    expected: '5', // 忽略开头运算符
    priority: 'P2'
  },
  {
    name: '零作为除数前缀',
    inputs: ['0', '÷', '5', '='],
    expected: '0',
    priority: 'P2'
  },
  {
    name: '连续清除',
    inputs: ['1', '2', '3', 'C', 'C'],
    expected: '',
    priority: 'P2'
  },
  {
    name: '清除后继续计算',
    inputs: ['5', '+', '5', 'C', '3', '=', ],
    expected: '3', // 清除后重新开始
    priority: 'P2'
  }
]

// 测试工具类
class CalculatorTester {
  constructor() {
    this.currentInput = ''
    this.expression = ''
    this.lastResult = null
    this.lastOperator = null
    this.consecutiveEquals = 0
  }

  // 模拟输入数字
  inputNumber(num) {
    // 如果当前是错误状态，忽略输入
    if (this.currentInput === 'Error') {
      return 'Error'
    }
    
    // 如果刚计算完且没有新运算符，重置
    if (this.lastResult !== null && !['+', '-', '×', '÷'].includes(this.expression.slice(-1))) {
      this.currentInput = num
      this.lastResult = null
      this.consecutiveEquals = 0
    } else if (this.lastResult !== null && ['+', '-', '×', '÷'].includes(this.expression.slice(-1))) {
      this.currentInput = num
      this.lastResult = null
    } else {
      // 防止超长输入（限制 15 位）
      if (this.currentInput.length >= 15) {
        this.currentInput = 'Error'
        this.expression = ''
        this.lastResult = 'Error'
        return 'Error'
      }
      this.currentInput += num
    }
    return this.currentInput
  }

  // 模拟输入小数点
  inputDecimal() {
    if (this.currentInput === '' && this.lastResult !== null) {
      this.currentInput = '0.'
      this.lastResult = null
    } else if (this.currentInput !== '') {
      if (!this.currentInput.includes('.')) {
        this.currentInput += '.'
      }
    } else {
      this.currentInput = '0.'
    }
    return this.currentInput
  }

  // 模拟输入运算符
  inputOperator(op) {
    if (this.currentInput === '' && this.lastResult !== null) {
      // 使用上一次结果继续运算
      this.expression = this.lastResult + op
      this.lastOperator = op
    } else if (this.currentInput !== '') {
      this.expression += this.currentInput + op
      this.currentInput = ''
      this.lastOperator = op
    } else if (this.expression.length > 0) {
      // 替换最后一个运算符（处理运算符切换如 5 + -）
      const lastChar = this.expression.slice(-1)
      if (['+', '-', '×', '÷'].includes(lastChar)) {
        this.expression = this.expression.slice(0, -1) + op
        this.lastOperator = op
      }
    } else {
      // 空表达式且没有当前输入时，忽略运算符（处理以运算符开头的情况）
      return this.expression
    }
    this.consecutiveEquals = 0
    return this.expression
  }

  // 模拟清除
  clear() {
    this.currentInput = ''
    this.expression = ''
    this.lastResult = null
    this.lastOperator = null
    this.consecutiveEquals = 0
    return ''
  }

  // 模拟删除
  delete() {
    this.currentInput = this.currentInput.slice(0, -1)
    return this.currentInput
  }

  // 模拟等号计算
  calculate() {
    // 处理连续点击等号
    if (this.currentInput === '' && this.lastResult !== null) {
      this.consecutiveEquals++
      if (this.lastOperator && this.consecutiveEquals > 1) {
        // 重复上一次运算
        const repeatExpr = this.lastResult + this.lastOperator + this.lastOperand
        try {
          const result = eval(repeatExpr.replace(/×/g, '*').replace(/÷/g, '/'))
          this.lastResult = result.toString()
          return this.lastResult
        } catch (e) {
          return 'Error'
        }
      }
      return this.lastResult
    }

    // 处理运算符后直接按等号的情况（如 5 + - =）
    if (this.currentInput === '' && this.expression.length > 0) {
      const lastChar = this.expression.slice(-1)
      if (['+', '-', '×', '÷'].includes(lastChar)) {
        // 提取运算符前的数字作为结果
        const valueBeforeOp = this.expression.slice(0, -1)
        this.lastResult = valueBeforeOp
        this.lastOperand = valueBeforeOp
        this.expression = ''
        this.currentInput = ''
        this.consecutiveEquals = 1
        return this.lastResult
      }
    }

    let expr = this.expression + this.currentInput
    
    // 简单计算器逻辑：从左到右计算，不考虑运算符优先级
    // 将表达式按运算符分割，然后依次计算
    const tokens = expr.match(/(\d+\.?\d*|[+\-×÷])/g)
    if (!tokens || tokens.length === 0) {
      this.lastResult = 'Error'
      this.expression = ''
      this.currentInput = ''
      return 'Error'
    }
    
    let result = parseFloat(tokens[0])
    let i = 1
    
    while (i < tokens.length) {
      const operator = tokens[i]
      const nextNum = parseFloat(tokens[i + 1])
      
      if (isNaN(nextNum)) break
      
      switch (operator) {
        case '+':
          result += nextNum
          break
        case '-':
          result -= nextNum
          break
        case '×':
          result *= nextNum
          break
        case '÷':
          if (nextNum === 0) {
            this.lastResult = 'Error'
            this.expression = ''
            this.currentInput = ''
            return 'Error'
          }
          result /= nextNum
          break
      }
      i += 2
    }
    
    // 检查结果有效性
    if (!isFinite(result) || isNaN(result)) {
      this.lastResult = 'Error'
      this.expression = ''
      this.currentInput = ''
      return 'Error'
    }
    
    this.lastResult = result.toString()
    this.lastOperand = this.currentInput
    this.expression = ''
    this.currentInput = ''
    this.consecutiveEquals = 1
    return this.lastResult
  }

  // 获取显示值
  getDisplayValue() {
    return this.currentInput || this.lastResult || ''
  }

  // 运行测试序列
  runTest(inputs) {
    for (const input of inputs) {
      if (input >= '0' && input <= '9') {
        this.inputNumber(input)
      } else if (input === '.') {
        this.inputDecimal()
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
  console.log('=== 计算器增强自动化测试开始 ===\n')
  console.log(`总测试用例数：${testScenarios.length}\n`)
  
  let passed = 0
  let failed = 0
  const failedTests = []

  testScenarios.forEach((scenario, index) => {
    const tester = new CalculatorTester()
    const result = tester.runTest(scenario.inputs)
    const success = result === scenario.expected
    
    if (success) {
      passed++
      console.log(`✅ [${scenario.priority}] ${scenario.name}`)
      console.log(`   输入：${scenario.inputs.join(' ')} → 结果：${result}`)
    } else {
      failed++
      failedTests.push(scenario)
      console.log(`❌ [${scenario.priority}] ${scenario.name}`)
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
  
  if (failedTests.length > 0) {
    console.log('\n=== 失败用例详情 ===')
    failedTests.forEach(test => {
      console.log(`- ${test.name}: ${test.priority}`)
    })
  }
  
  return { passed, failed, total: testScenarios.length, failedTests }
}

// 导出测试函数
export { CalculatorTester, testScenarios, runTests }

// 如果直接运行则执行测试
if (typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].includes('calculator.enhanced.test.js')) {
  runTests()
}
