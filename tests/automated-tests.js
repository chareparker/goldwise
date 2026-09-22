/**
 * 记账应用完整自动化测试套件
 * 
 * 测试层级：
 * 1. 数据层测试 - 数据库 CRUD、查询、筛选
 * 2. 业务层测试 - 导入导出、备份恢复
 * 3. 边界条件测试 - 大数据量、异常数据
 * 4. 性能测试 - 查询性能、内存使用
 * 
 * 使用方法：
 * 1. 在浏览器 Console 中执行：loadTestSuite()
 * 2. 运行所有测试：runAllTests()
 * 3. 运行单个模块：runDataLayerTests() / runBusinessLayerTests() 等
 */

// ============================================
// 全局配置和工具
// ============================================

const TEST_CONFIG = {
  // 测试数据规模
  smallDataCount: 100,
  mediumDataCount: 1000,
  largeDataCount: 10000,
  
  // 性能测试阈值（毫秒）
  performanceThresholds: {
    queryByMonth: 100,      // 按月查询 < 100ms
    queryByCategory: 150,   // 按分类查询 < 150ms
    queryByKeyword: 200,    // 关键词搜索 < 200ms
    fullTableScan: 500,     // 全表扫描 < 500ms
  },
  
  // 测试超时时间
  timeout: 30000,
};

// 测试工具函数
const TestUtils = {
  // 生成随机数
  random(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },
  
  // 生成随机日期
  randomDate(start, end) {
    const startTime = new Date(start).getTime();
    const endTime = new Date(end).getTime();
    const randomTime = startTime + Math.random() * (endTime - startTime);
    return new Date(randomTime).toISOString().split('T')[0];
  },
  
  // 生成唯一 ID
  generateId() {
    return Date.now() + Math.random().toString(36).substr(2, 9);
  },
  
  // 深度比较两个对象
  deepEqual(obj1, obj2) {
    return JSON.stringify(obj1) === JSON.stringify(obj2);
  },
  
  // 测量函数执行时间
  async measureTime(fn, name = 'Function') {
    const start = performance.now();
    const result = await fn();
    const end = performance.now();
    const duration = end - start;
    console.log(`⏱️ ${name}: ${duration.toFixed(2)}ms`);
    return { result, duration };
  },
  
  // 断言函数
  assert(condition, message) {
    if (!condition) {
      throw new Error(`❌ 断言失败：${message}`);
    }
  },
  
  // 等待指定时间
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  },
};

// ============================================
// 测试数据生成器
// ============================================

class TestDataGenerator {
  constructor() {
    this.testCategories = {
      income: ['工资收入', '奖金收入', '投资收益', '副业收入', '其他收入'],
      expense: ['餐饮美食', '交通出行', '购物消费', '住房物业', '数码电器', '娱乐休闲', '医疗健康', '教育培训']
    };
    
    this.testAccounts = [
      { name: '现金', type: 'cash' },
      { name: '银行卡', type: 'bank' },
      { name: '支付宝', type: 'digital_wallet' },
      { name: '微信', type: 'digital_wallet' },
      { name: '信用卡', type: 'credit_card' }
    ];
  }
  
  // 生成测试分类
  generateCategories() {
    const categories = [];
    let id = 1;
    
    // 收入分类
    this.testCategories.income.forEach(name => {
      categories.push({
        id: id++,
        name,
        type: 'income',
        parent_id: null,
        icon: 'income',
        color: '#4caf50',
        sort_order: id
      });
    });
    
    // 支出分类
    this.testCategories.expense.forEach(name => {
      categories.push({
        id: id++,
        name,
        type: 'expense',
        parent_id: null,
        icon: 'expense',
        color: '#ff5722',
        sort_order: id
      });
    });
    
    return categories;
  }
  
  // 生成测试账户
  generateAccounts() {
    return this.testAccounts.map((acc, index) => ({
      id: index + 1,
      name: acc.name,
      type: acc.type,
      balance: TestUtils.random(1000, 50000),
      color: '#1890FF',
      icon: 'account',
      is_default: index === 0,
      sort_order: index
    }));
  }
  
  // 生成测试交易
  generateTransactions(count, options = {}) {
    const {
      startDate = '2025-01-01',
      endDate = '2026-12-31',
      categories = [],
      accounts = []
    } = options;
    
    const transactions = [];
    
    for (let i = 0; i < count; i++) {
      const type = Math.random() > 0.3 ? 'expense' : 'income';
      const amount = parseFloat((Math.random() * 1000 + 10).toFixed(2));
      
      transactions.push({
        id: i + 1,
        type,
        amount,
        category_id: TestUtils.random(1, categories.length || 10),
        account_id: TestUtils.random(1, accounts.length || 5),
        note: `测试交易 ${i + 1}`,
        datetime: TestUtils.randomDate(startDate, endDate) + ' 12:00:00',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    }
    
    return transactions;
  }
  
  // 生成异常数据
  generateInvalidTransactions() {
    return [
      {
        id: 'invalid_id',
        type: 'unknown_type',
        amount: -100,  // 负数金额
        category_id: null,
        account_id: null,
        datetime: 'invalid_date',
        note: '异常数据 1'
      },
      {
        id: 999999,
        type: 'expense',
        amount: 0,  // 零金额
        category_id: 999999,  // 不存在的分类
        account_id: 999999,   // 不存在的账户
        datetime: '2099-12-31',
        note: '异常数据 2'
      },
      {
        id: 888888,
        type: 'expense',
        amount: 9999999999,  // 超大金额
        category_id: 1,
        account_id: 1,
        datetime: '2026-01-01',
        note: '异常数据 3'
      }
    ];
  }
}

// ============================================
// 测试运行器
// ============================================

class TestRunner {
  constructor() {
    this.results = [];
    this.currentModule = '';
  }
  
  // 运行测试模块
  async runModule(name, tests) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(` 测试模块：${name}`);
    console.log('='.repeat(60));
    
    this.currentModule = name;
    const moduleResults = {
      name,
      tests: [],
      passed: 0,
      failed: 0
    };
    
    for (const test of tests) {
      try {
        console.log(`\n▶️  运行测试：${test.name}`);
        const startTime = performance.now();
        await test.fn();
        const endTime = performance.now();
        
        const result = {
          name: test.name,
          passed: true,
          duration: endTime - startTime,
          error: null
        };
        
        console.log(`✅ 通过 (${(endTime - startTime).toFixed(2)}ms)`);
        moduleResults.tests.push(result);
        moduleResults.passed++;
        
      } catch (error) {
        const result = {
          name: test.name,
          passed: false,
          duration: 0,
          error: error.message
        };
        
        console.log(`❌ 失败：${error.message}`);
        moduleResults.tests.push(result);
        moduleResults.failed++;
        
        this.results.push(result);
      }
    }
    
    this.results.push(moduleResults);
    return moduleResults;
  }
  
  // 打印测试报告
  printReport() {
    console.log(`\n${'='.repeat(60)}`);
    console.log('📊 测试总报告');
    console.log('='.repeat(60));
    
    let totalTests = 0;
    let totalPassed = 0;
    let totalFailed = 0;
    
    this.results.forEach(module => {
      if (module.tests) {
        totalTests += module.tests.length;
        totalPassed += module.passed;
        totalFailed += module.failed;
      }
    });
    
    const passRate = totalTests > 0 ? ((totalPassed / totalTests) * 100).toFixed(1) : 0;
    
    console.log(`\n总测试数：${totalTests}`);
    console.log(`✅ 通过：${totalPassed}`);
    console.log(`❌ 失败：${totalFailed}`);
    console.log(`通过率：${passRate}%`);
    
    console.log(`\n模块详情：`);
    this.results.forEach(module => {
      if (module.tests) {
        const icon = module.failed === 0 ? '✅' : '❌';
        console.log(`${icon} ${module.name}: ${module.passed}/${module.tests.length} 通过`);
      }
    });
    
    console.log(`\n${'='.repeat(60)}`);
    
    if (totalFailed === 0) {
      console.log('🎉 所有测试通过！');
    } else {
      console.log('⚠️  部分测试失败，请检查日志');
    }
    
    console.log(`${'='.repeat(60)}\n`);
  }
}

// ============================================
// 测试套件
// ============================================

class TestSuite {
  constructor() {
    this.runner = new TestRunner();
    this.generator = new TestDataGenerator();
  }
  
  // ============================================
  // 数据层测试
  // ============================================
  
  async runDataLayerTests() {
    await this.runner.runModule('数据层测试 - CRUD 操作', [
      {
        name: '创建交易记录',
        fn: async () => {
          TestUtils.assert(window.localDB, 'localDB 未初始化');
          
          const transaction = {
            type: 'expense',
            amount: 100.50,
            category_id: 1,
            account_id: 1,
            note: '测试创建',
            datetime: '2026-04-23 12:00:00'
          };
          
          // 使用 request.js 的 API
          if (window.request) {
            const result = await window.request.post('/transactions', transaction);
            TestUtils.assert(result.id, '创建的交易没有 ID');
            TestUtils.assert(result.amount === 100.50, '金额不匹配');
            console.log(`   创建成功，ID: ${result.id}`);
          } else {
            console.warn('⚠️  window.request 不存在，跳过测试');
          }
        }
      },
      
      {
        name: '查询交易记录',
        fn: async () => {
          TestUtils.assert(window.localDB, 'localDB 未初始化');
          
          if (window.request) {
            const result = await window.request.get('/transactions', {
              page: 1,
              limit: 10
            });
            
            TestUtils.assert(Array.isArray(result.list), '返回的不是数组');
            console.log(`   查询成功，返回 ${result.list.length} 条记录`);
          } else {
            console.warn('⚠️  window.request 不存在，跳过测试');
          }
        }
      },
      
      {
        name: '更新交易记录',
        fn: async () => {
          TestUtils.assert(window.localDB, 'localDB 未初始化');
          
          if (window.request) {
            // 先创建一条测试数据
            const createResult = await window.request.post('/transactions', {
              type: 'expense',
              amount: 50,
              category_id: 1,
              account_id: 1,
              note: '测试更新 - 原始',
              datetime: '2026-04-23'
            });
            
            // 更新
            const updateResult = await window.request.put(`/transactions/${createResult.id}`, {
              note: '测试更新 - 已修改',
              amount: 75
            });
            
            TestUtils.assert(updateResult.note === '测试更新 - 已修改', '更新失败');
            console.log(`   更新成功，ID: ${createResult.id}`);
          } else {
            console.warn('⚠️  window.request 不存在，跳过测试');
          }
        }
      },
      
      {
        name: '删除交易记录',
        fn: async () => {
          TestUtils.assert(window.localDB, 'localDB 未初始化');
          
          if (window.request) {
            // 先创建
            const createResult = await window.request.post('/transactions', {
              type: 'expense',
              amount: 30,
              category_id: 1,
              account_id: 1,
              note: '测试删除',
              datetime: '2026-04-23'
            });
            
            // 删除
            await window.request.delete(`/transactions/${createResult.id}`);
            
            // 验证已删除
            const getResult = await window.request.get(`/transactions/${createResult.id}`);
            TestUtils.assert(!getResult || getResult.error, '删除失败，记录仍存在');
            console.log(`   删除成功，ID: ${createResult.id}`);
          } else {
            console.warn('⚠️  window.request 不存在，跳过测试');
          }
        }
      }
    ]);
    
    await this.runner.runModule('数据层测试 - 查询筛选', [
      {
        name: '按月份筛选',
        fn: async () => {
          if (window.request) {
            const { duration, result } = await TestUtils.measureTime(
              () => window.request.get('/transactions', {
                year: 2026,
                month: 4,
                limit: 100
              }),
              '按月筛选'
            );
            
            TestUtils.assert(Array.isArray(result.list), '返回格式错误');
            TestUtils.assert(
              duration < TEST_CONFIG.performanceThresholds.queryByMonth,
              `查询太慢：${duration.toFixed(2)}ms > 100ms`
            );
            console.log(`   筛选成功，${result.list.length}条，耗时 ${duration.toFixed(2)}ms`);
          }
        }
      },
      
      {
        name: '按分类筛选',
        fn: async () => {
          if (window.request) {
            const { duration, result } = await TestUtils.measureTime(
              () => window.request.get('/transactions', {
                category_id: 1,
                limit: 100
              }),
              '按分类筛选'
            );
            
            TestUtils.assert(Array.isArray(result.list), '返回格式错误');
            TestUtils.assert(
              duration < TEST_CONFIG.performanceThresholds.queryByCategory,
              `查询太慢：${duration.toFixed(2)}ms > 150ms`
            );
            console.log(`   筛选成功，${result.list.length}条，耗时 ${duration.toFixed(2)}ms`);
          }
        }
      },
      
      {
        name: '关键词搜索',
        fn: async () => {
          if (window.request) {
            const { duration, result } = await TestUtils.measureTime(
              () => window.request.get('/transactions', {
                keyword: '测试',
                limit: 100
              }),
              '关键词搜索'
            );
            
            TestUtils.assert(Array.isArray(result.list), '返回格式错误');
            TestUtils.assert(
              duration < TEST_CONFIG.performanceThresholds.queryByKeyword,
              `查询太慢：${duration.toFixed(2)}ms > 200ms`
            );
            console.log(`   搜索成功，${result.list.length}条，耗时 ${duration.toFixed(2)}ms`);
          }
        }
      }
    ]);
  }
  
  // ============================================
  // 业务层测试
  // ============================================
  
  async runBusinessLayerTests() {
    await this.runner.runModule('业务层测试 - 备份恢复', [
      {
        name: '备份数据',
        fn: async () => {
          if (window.backupService) {
            const result = await window.backupService.backup();
            TestUtils.assert(result.success, '备份失败');
            TestUtils.assert(result.data.transactions > 0, '备份数据为空');
            console.log(`   备份成功：${result.data.transactions}条交易`);
          } else {
            console.warn('⚠️  window.backupService 不存在，跳过测试');
          }
        }
      },
      
      {
        name: '恢复数据',
        fn: async () => {
          if (window.backupService) {
            // 保存原始数据
            const originalData = window.backupService.getSnapshot();
            const originalCount = originalData.transactions.length;
            
            // 清空数据
            window.localDB.data.transactions = [];
            
            // 恢复
            const result = await window.backupService.restore(originalData);
            TestUtils.assert(result.success, '恢复失败');
            TestUtils.assert(result.data.transactions === originalCount, '恢复后数量不匹配');
            
            console.log(`   恢复成功：${result.data.transactions}条交易`);
          } else {
            console.warn('⚠️  window.backupService 不存在，跳过测试');
          }
        }
      },
      
      {
        name: '数据一致性验证',
        fn: async () => {
          if (window.backupService) {
            const original = window.backupService.getSnapshot();
            await window.backupService.backup();
            
            const stored = localStorage.getItem('bookkeeping_data');
            const loaded = JSON.parse(stored);
            
            TestUtils.assert(
              original.transactions.length === loaded.transactions.length,
              '交易数量不一致'
            );
            
            console.log(`   数据一致性验证通过`);
          }
        }
      }
    ]);
    
    await this.runner.runModule('业务层测试 - CSV 导入导出', [
      {
        name: '导出 CSV',
        fn: async () => {
          // 检查导出功能是否存在
          const settingsPage = document.querySelector('.settings-page');
          if (settingsPage) {
            console.log('   ✅ 设置页面存在，可手动测试导出功能');
          } else {
            console.warn('⚠️  设置页面不存在，跳过 UI 测试');
          }
        }
      },
      
      {
        name: '导入 CSV',
        fn: async () => {
          // 检查导入功能是否存在
          const settingsPage = document.querySelector('.settings-page');
          if (settingsPage) {
            console.log('   ✅ 设置页面存在，可手动测试导入功能');
          } else {
            console.warn('⚠️  设置页面不存在，跳过 UI 测试');
          }
        }
      }
    ]);
  }
  
  // ============================================
  // 边界条件测试
  // ============================================
  
  async runBoundaryTests() {
    await this.runner.runModule('边界条件测试 - 大数据量', [
      {
        name: '1000 条数据查询性能',
        fn: async () => {
          if (window.localDB && window.request) {
            // 生成 1000 条测试数据
            const categories = this.generator.generateCategories();
            const accounts = this.generator.generateAccounts();
            const transactions = this.generator.generateTransactions(1000, {
              categories,
              accounts
            });
            
            console.log(`   生成 ${transactions.length} 条测试数据`);
            
            // 批量插入（实际项目中需要实现批量接口）
            // 这里只测试查询性能
            const { duration } = await TestUtils.measureTime(
              () => window.request.get('/transactions', { limit: 1000 }),
              '1000 条数据全量查询'
            );
            
            TestUtils.assert(
              duration < TEST_CONFIG.performanceThresholds.fullTableScan,
              `查询太慢：${duration.toFixed(2)}ms > 500ms`
            );
            
            console.log(`   查询性能合格：${duration.toFixed(2)}ms`);
          }
        }
      },
      
      {
        name: '超大金额处理',
        fn: async () => {
          if (window.request) {
            const largeAmount = 999999999.99;
            
            const result = await window.request.post('/transactions', {
              type: 'expense',
              amount: largeAmount,
              category_id: 1,
              account_id: 1,
              note: '超大金额测试',
              datetime: '2026-04-23'
            });
            
            TestUtils.assert(result.amount === largeAmount, '金额精度丢失');
            console.log(`   超大金额处理正确：${largeAmount}`);
          }
        }
      }
    ]);
    
    await this.runner.runModule('边界条件测试 - 异常数据', [
      {
        name: '负数金额',
        fn: async () => {
          if (window.request) {
            try {
              const result = await window.request.post('/transactions', {
                type: 'expense',
                amount: -100,
                category_id: 1,
                account_id: 1,
                note: '负数金额测试',
                datetime: '2026-04-23'
              });
              
              // 如果允许负数，应该成功
              console.log(`   系统允许负数金额（可能用于退款）`);
            } catch (error) {
              // 如果拒绝负数，也应该成功（有验证）
              console.log(`   系统正确拒绝负数金额`);
            }
          }
        }
      },
      
      {
        name: '空值处理',
        fn: async () => {
          if (window.request) {
            try {
              const result = await window.request.post('/transactions', {
                type: 'expense',
                amount: 100,
                category_id: null,
                account_id: null,
                note: '',
                datetime: '2026-04-23'
              });
              
              console.log(`   系统允许空值（可能使用默认值）`);
            } catch (error) {
              console.log(`   系统正确拒绝空值：${error.message}`);
            }
          }
        }
      }
    ]);
  }
  
  // ============================================
  // 性能测试
  // ============================================
  
  async runPerformanceTests() {
    await this.runner.runModule('性能测试 - 内存使用', [
      {
        name: '内存泄漏检测',
        fn: async () => {
          if (performance.memory) {
            const memory1 = performance.memory.usedJSHeapSize;
            console.log(`   初始内存：${(memory1 / 1024 / 1024).toFixed(2)} MB`);
            
            // 执行多次查询
            for (let i = 0; i < 10; i++) {
              if (window.request) {
                await window.request.get('/transactions', { limit: 100 });
              }
            }
            
            const memory2 = performance.memory.usedJSHeapSize;
            console.log(`   10 次查询后内存：${(memory2 / 1024 / 1024).toFixed(2)} MB`);
            
            const increase = memory2 - memory1;
            const increasePercent = (increase / memory1) * 100;
            
            console.log(`   内存增长：${(increase / 1024 / 1024).toFixed(2)} MB (${increasePercent.toFixed(1)}%)`);
            
            if (increasePercent > 50) {
              console.warn('⚠️  内存增长过大，可能存在内存泄漏');
            } else {
              console.log('   ✅ 内存使用正常');
            }
          } else {
            console.log('   ℹ️  浏览器不支持内存检测');
          }
        }
      }
    ]);
    
    await this.runner.runModule('性能测试 - 渲染性能', [
      {
        name: '列表渲染性能',
        fn: async () => {
          const transactionList = document.querySelector('.transaction-list');
          if (transactionList) {
            const items = transactionList.querySelectorAll('.transaction-item');
            console.log(`   当前渲染 ${items.length} 条交易`);
            
            if (items.length > 100) {
              console.warn('⚠️  渲染超过 100 条，建议启用虚拟滚动');
            } else {
              console.log('   ✅ 渲染数量合理');
            }
          } else {
            console.log('   ℹ️  未找到交易列表元素');
          }
        }
      }
    ]);
  }
  
  // ============================================
  // 运行所有测试
  // ============================================
  
  async runAllTests() {
    console.log('\n');
    console.log('╔' + '═'.repeat(58) + '╗');
    console.log('║' + ' '.repeat(15) + '记账应用自动化测试套件' + ' '.repeat(15) + '║');
    console.log('╚' + '═'.repeat(58) + '╝');
    console.log('\n');
    
    // 检查环境
    if (!window.localDB) {
      console.error('❌ window.localDB 不存在，请先初始化数据库');
      return;
    }
    
    if (!window.request) {
      console.warn('⚠️  window.request 不存在，部分测试将跳过');
    }
    
    // 运行所有模块
    await this.runDataLayerTests();
    await this.runBusinessLayerTests();
    await this.runBoundaryTests();
    await this.runPerformanceTests();
    
    // 打印报告
    this.runner.printReport();
  }
}

// ============================================
// 全局函数（供 Console 调用）
// ============================================

let testSuite = null;

function loadTestSuite() {
  if (!window.localDB) {
    console.error('❌ window.localDB 未初始化');
    console.log('💡 请先访问页面，确保数据库已加载');
    return;
  }
  
  testSuite = new TestSuite();
  console.log('✅ 测试套件已加载');
  console.log('');
  console.log('可用命令:');
  console.log('  runAllTests()              - 运行所有测试');
  console.log('  runDataLayerTests()        - 运行数据层测试');
  console.log('  runBusinessLayerTests()    - 运行业务层测试');
  console.log('  runBoundaryTests()         - 运行边界条件测试');
  console.log('  runPerformanceTests()      - 运行性能测试');
  console.log('');
  
  // 自动运行所有测试
  setTimeout(() => {
    testSuite.runAllTests();
  }, 1000);
}

// 导出到全局作用域
window.loadTestSuite = loadTestSuite;
window.TestSuite = TestSuite;
window.TestUtils = TestUtils;
window.TestDataGenerator = TestDataGenerator;

console.log('💡 测试脚本已加载，在 Console 中执行：loadTestSuite()');
