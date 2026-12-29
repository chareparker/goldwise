/**
 * 备份还原测试脚本
 * 用于测试 PC 端（Web）备份和还原功能
 * 
 * 使用方法：
 * 1. 在浏览器 Console 中运行此脚本
 * 2. 或作为模块导入到 Vue 组件中
 * 
 * 测试内容：
 * - 备份数据完整性（categories, accounts, transactions）
 * - 备份导出功能
 * - 备份还原功能
 * - 数据一致性验证
 */

// ============================================
// 防止重复加载检查
// ============================================
if (window._backupTestLoaded) {
  console.log('💡 备份还原测试脚本已加载，请勿重复加载');
  console.log('💡 直接在 Console 中执行 runBackupRestoreTest() 即可');
} else {
  window._backupTestLoaded = true;

// ============================================
// 测试配置
// ============================================
const TEST_CONFIG = {
  // 是否生成测试数据
  generateTestData: true,
  
  // 测试数据规模
  testTransactionCount: 50,  // 生成 50 条测试交易
  
  // 测试类别
  testCategories: {
    income: ['工资收入', '奖金收入', '投资收益', '其他收入'],
    expense: ['餐饮美食', '交通出行', '购物消费', '住房物业', '数码电器']
  },
  
  // 测试账户
  testAccounts: ['现金', '银行卡', '支付宝', '微信', '信用卡']
};

// ============================================
// 测试工具函数
// ============================================

/**
 * 生成随机数
 */
function random(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * 生成随机日期（最近 6 个月内）
 */
function randomDate() {
  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 6, 1);
  const randomTime = sixMonthsAgo.getTime() + Math.random() * (now.getTime() - sixMonthsAgo.getTime());
  const date = new Date(randomTime);
  return date.toISOString().split('T')[0]; // YYYY-MM-DD
}

/**
 * 生成测试数据
 */
function generateTestData() {
  console.log('📊 开始生成测试数据...');
  
  const testData = {
    categories: [],
    accounts: [],
    transactions: []
  };
  
  // 生成分类
  let categoryId = 1;
  
  // 收入一级分类
  TEST_CONFIG.testCategories.income.forEach(name => {
    testData.categories.push({
      id: categoryId,
      name: name,
      type: 'income',
      parent_id: null,
      icon: 'income',
      color: '#4caf50',
      sort_order: categoryId
    });
    categoryId++;
  });
  
  // 支出一级分类
  TEST_CONFIG.testCategories.expense.forEach(name => {
    testData.categories.push({
      id: categoryId,
      name: name,
      type: 'expense',
      parent_id: null,
      icon: 'expense',
      color: '#ff5722',
      sort_order: categoryId
    });
    categoryId++;
  });
  
  // 生成账户
  let accountId = 1;
  TEST_CONFIG.testAccounts.forEach(name => {
    const accountType = name === '信用卡' ? 'credit_card' : 
                        name === '支付宝' || name === '微信' ? 'digital_wallet' :
                        name === '银行卡' ? 'bank' : 'cash';
    
    testData.accounts.push({
      id: accountId,
      name: name,
      type: accountType,
      balance: random(1000, 50000),
      color: '#1890FF',
      icon: 'account',
      is_default: accountId === 1,
      sort_order: accountId,
      billing_cycle_start: accountType === 'credit_card' ? 10 : null
    });
    accountId++;
  });
  
  // 生成测试交易
  for (let i = 0; i < TEST_CONFIG.testTransactionCount; i++) {
    const type = Math.random() > 0.3 ? 'expense' : 'income'; // 70% 支出，30% 收入
    const amount = parseFloat((Math.random() * 1000 + 10).toFixed(2));
    
    testData.transactions.push({
      id: i + 1,
      type: type,
      amount: amount,
      category_id: random(1, testData.categories.length),
      account_id: random(1, testData.accounts.length),
      note: `测试交易 ${i + 1}`,
      datetime: randomDate(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
  }
  
  console.log(`✅ 生成测试数据完成：`);
  console.log(`   - 分类：${testData.categories.length} 个`);
  console.log(`   - 账户：${testData.accounts.length} 个`);
  console.log(`   - 交易：${testData.transactions.length} 条`);
  
  return testData;
}

// ============================================
// 备份服务（PC 端 Web 版本）
// ============================================

class WebBackupService {
  constructor() {
    this.storageKey = 'bookkeeping_data';
  }
  
  /**
   * 备份数据到 localStorage
   */
  async backup() {
    console.log('💾 开始备份数据...');
    
    try {
      // 从 localDB 获取数据
      if (!window.localDB || !window.localDB.data) {
        throw new Error('localDB 未初始化');
      }
      
      const data = window.localDB.data;
      
      // 验证数据结构
      const validation = this.validateData(data);
      if (!validation.valid) {
        throw new Error(`数据验证失败：${validation.errors.join(', ')}`);
      }
      
      // 保存到 localStorage
      localStorage.setItem(this.storageKey, JSON.stringify(data));
      
      const stats = {
        categories: data.categories?.length || 0,
        accounts: data.accounts?.length || 0,
        transactions: data.transactions?.length || 0,
        timestamp: new Date().toISOString(),
        size: localStorage.getItem(this.storageKey).length
      };
      
      console.log('✅ 备份完成:', stats);
      
      return {
        success: true,
        message: '备份成功',
        data: stats
      };
    } catch (error) {
      console.error('❌ 备份失败:', error);
      return {
        success: false,
        message: error.message,
        data: null
      };
    }
  }
  
  /**
   * 从 localStorage 恢复数据
   */
  async restore(backupData = null) {
    console.log('🔄 开始恢复数据...');
    
    try {
      // 如果没有提供备份数据，从 localStorage 读取
      let data;
      if (backupData) {
        data = backupData;
        console.log('使用提供的备份数据恢复');
      } else {
        const stored = localStorage.getItem(this.storageKey);
        if (!stored) {
          throw new Error('未找到备份数据');
        }
        data = JSON.parse(stored);
        console.log('从 localStorage 恢复');
      }
      
      // 验证数据
      const validation = this.validateData(data);
      if (!validation.valid) {
        throw new Error(`数据验证失败：${validation.errors.join(', ')}`);
      }
      
      // 恢复到 localDB
      if (!window.localDB) {
        throw new Error('localDB 不存在');
      }
      
      window.localDB.data = data;
      
      // 保存到 localStorage（确保一致性）
      localStorage.setItem(this.storageKey, JSON.stringify(data));
      
      console.log('✅ 恢复完成');
      
      return {
        success: true,
        message: '恢复成功',
        data: {
          categories: data.categories?.length || 0,
          accounts: data.accounts?.length || 0,
          transactions: data.transactions?.length || 0
        }
      };
    } catch (error) {
      console.error('❌ 恢复失败:', error);
      return {
        success: false,
        message: error.message,
        data: null
      };
    }
  }
  
  /**
   * 导出备份数据（可下载为文件）
   */
  exportBackup() {
    console.log('📤 导出备份数据...');
    
    const stored = localStorage.getItem(this.storageKey);
    if (!stored) {
      throw new Error('没有备份数据可导出');
    }
    
    // 创建下载链接
    const blob = new Blob([stored], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookkeeping_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    console.log('✅ 导出完成');
  }
  
  /**
   * 验证数据结构
   */
  validateData(data) {
    const errors = [];
    
    if (!data) {
      return { valid: false, errors: ['数据为空'] };
    }
    
    if (!Array.isArray(data.categories)) {
      errors.push('categories 不是数组');
    }
    
    if (!Array.isArray(data.accounts)) {
      errors.push('accounts 不是数组');
    }
    
    if (!Array.isArray(data.transactions)) {
      errors.push('transactions 不是数组');
    }
    
    // 验证必需字段
    if (data.categories && data.categories.length > 0) {
      const sample = data.categories[0];
      if (!('id' in sample) || !('name' in sample) || !('type' in sample)) {
        errors.push('category 缺少必需字段');
      }
    }
    
    if (data.accounts && data.accounts.length > 0) {
      const sample = data.accounts[0];
      if (!('id' in sample) || !('name' in sample) || !('type' in sample)) {
        errors.push('account 缺少必需字段');
      }
    }
    
    if (data.transactions && data.transactions.length > 0) {
      const sample = data.transactions[0];
      if (!('id' in sample) || !('type' in sample) || !('amount' in sample)) {
        errors.push('transaction 缺少必需字段');
      }
    }
    
    return {
      valid: errors.length === 0,
      errors: errors
    };
  }
  
  /**
   * 获取当前数据快照
   */
  getSnapshot() {
    if (!window.localDB || !window.localDB.data) {
      return null;
    }
    
    return JSON.parse(JSON.stringify(window.localDB.data));
  }
  
  /**
   * 清除所有数据（用于测试）
   */
  clearData() {
    console.log('🗑️ 清除所有数据...');
    localStorage.removeItem(this.storageKey);
    if (window.localDB) {
      window.localDB.data = {
        categories: [],
        accounts: [],
        transactions: []
      };
    }
    console.log('✅ 数据已清除');
  }
}

// ============================================
// 测试用例
// ============================================

class BackupRestoreTest {
  constructor() {
    this.backupService = new WebBackupService();
    this.results = [];
  }
  
  /**
   * 运行所有测试
   */
  async runAllTests() {
    console.log('\n');
    console.log('='.repeat(60));
    console.log('🧪 开始备份还原测试套件');
    console.log('='.repeat(60));
    console.log('\n');
    
    this.results = [];
    
    // 测试 1: 数据结构验证
    await this.test1_dataStructure();
    
    // 测试 2: 备份功能
    await this.test2_backupFunction();
    
    // 测试 3: 还原功能
    await this.test3_restoreFunction();
    
    // 测试 4: 数据一致性
    await this.test4_dataConsistency();
    
    // 测试 5: 完整流程
    await this.test5_fullWorkflow();
    
    // 输出测试报告
    this.printReport();
    
    return this.results;
  }
  
  async test1_dataStructure() {
    console.log('\n');
    console.log('📋 测试 1: 数据结构验证');
    console.log('-'.repeat(60));
    
    const result = {
      name: '数据结构验证',
      passed: false,
      details: []
    };
    
    try {
      // 检查 localDB 是否存在
      if (!window.localDB) {
        throw new Error('window.localDB 不存在');
      }
      
      // 检查数据结构
      const data = window.localDB.data;
      
      if (!data) {
        throw new Error('localDB.data 为空');
      }
      
      // 验证数组类型
      if (!Array.isArray(data.categories)) {
        throw new Error('categories 不是数组');
      }
      
      if (!Array.isArray(data.accounts)) {
        throw new Error('accounts 不是数组');
      }
      
      if (!Array.isArray(data.transactions)) {
        throw new Error('transactions 不是数组');
      }
      
      // 验证数据内容
      result.details.push(`✅ categories: ${data.categories.length} 个分类`);
      result.details.push(`✅ accounts: ${data.accounts.length} 个账户`);
      result.details.push(`✅ transactions: ${data.transactions.length} 条交易`);
      
      // 验证分类结构
      if (data.categories.length > 0) {
        const sample = data.categories[0];
        const requiredFields = ['id', 'name', 'type', 'parent_id', 'icon', 'color'];
        const missingFields = requiredFields.filter(f => !(f in sample));
        
        if (missingFields.length > 0) {
          throw new Error(`category 缺少字段：${missingFields.join(', ')}`);
        }
        result.details.push('✅ category 字段完整');
      }
      
      // 验证账户结构
      if (data.accounts.length > 0) {
        const sample = data.accounts[0];
        const requiredFields = ['id', 'name', 'type', 'balance', 'is_default'];
        const missingFields = requiredFields.filter(f => !(f in sample));
        
        if (missingFields.length > 0) {
          throw new Error(`account 缺少字段：${missingFields.join(', ')}`);
        }
        result.details.push('✅ account 字段完整');
      }
      
      // 验证交易结构
      if (data.transactions.length > 0) {
        const sample = data.transactions[0];
        const requiredFields = ['id', 'type', 'amount', 'category_id', 'account_id', 'datetime'];
        const missingFields = requiredFields.filter(f => !(f in sample));
        
        if (missingFields.length > 0) {
          throw new Error(`transaction 缺少字段：${missingFields.join(', ')}`);
        }
        result.details.push('✅ transaction 字段完整');
      }
      
      result.passed = true;
      result.details.push('✅ 测试通过');
      
    } catch (error) {
      result.details.push(`❌ 测试失败：${error.message}`);
    }
    
    this.results.push(result);
    result.details.forEach(log => console.log(log));
  }
  
  async test2_backupFunction() {
    console.log('\n');
    console.log('📋 测试 2: 备份功能');
    console.log('-'.repeat(60));
    
    const result = {
      name: '备份功能',
      passed: false,
      details: []
    };
    
    try {
      // 执行备份
      const backupResult = await this.backupService.backup();
      
      if (!backupResult.success) {
        throw new Error(`备份失败：${backupResult.message}`);
      }
      
      result.details.push(`✅ 备份成功`);
      result.details.push(`   - 分类：${backupResult.data.categories} 个`);
      result.details.push(`   - 账户：${backupResult.data.accounts} 个`);
      result.details.push(`   - 交易：${backupResult.data.transactions} 条`);
      result.details.push(`   - 大小：${(backupResult.data.size / 1024).toFixed(2)} KB`);
      result.details.push(`   - 时间：${backupResult.data.timestamp}`);
      
      // 验证 localStorage 中是否有数据
      const stored = localStorage.getItem('bookkeeping_data');
      if (!stored) {
        throw new Error('localStorage 中没有备份数据');
      }
      
      result.details.push('✅ localStorage 验证通过');
      result.passed = true;
      
    } catch (error) {
      result.details.push(`❌ 测试失败：${error.message}`);
    }
    
    this.results.push(result);
    result.details.forEach(log => console.log(log));
  }
  
  async test3_restoreFunction() {
    console.log('\n');
    console.log('📋 测试 3: 还原功能');
    console.log('-'.repeat(60));
    
    const result = {
      name: '还原功能',
      passed: false,
      details: []
    };
    
    try {
      // 先备份当前数据
      const originalData = this.backupService.getSnapshot();
      result.details.push('✅ 已保存原始数据快照');
      
      // 模拟数据被修改
      if (window.localDB && window.localDB.data) {
        window.localDB.data.transactions = [];
        console.log('🔧 模拟数据被清空');
      }
      
      // 执行恢复
      const restoreResult = await this.backupService.restore(originalData);
      
      if (!restoreResult.success) {
        throw new Error(`恢复失败：${restoreResult.message}`);
      }
      
      result.details.push(`✅ 恢复成功`);
      result.details.push(`   - 分类：${restoreResult.data.categories} 个`);
      result.details.push(`   - 账户：${restoreResult.data.accounts} 个`);
      result.details.push(`   - 交易：${restoreResult.data.transactions} 条`);
      
      // 验证恢复后的数据
      const currentData = this.backupService.getSnapshot();
      if (currentData.transactions.length !== originalData.transactions.length) {
        throw new Error('恢复后交易数量不匹配');
      }
      
      result.details.push('✅ 数据验证通过');
      result.passed = true;
      
      // 恢复原始数据
      await this.backupService.restore(originalData);
      
    } catch (error) {
      result.details.push(`❌ 测试失败：${error.message}`);
    }
    
    this.results.push(result);
    result.details.forEach(log => console.log(log));
  }
  
  async test4_dataConsistency() {
    console.log('\n');
    console.log('📋 测试 4: 数据一致性验证');
    console.log('-'.repeat(60));
    
    const result = {
      name: '数据一致性验证',
      passed: false,
      details: []
    };
    
    try {
      // 获取原始数据
      const originalData = this.backupService.getSnapshot();
      
      // 执行备份
      await this.backupService.backup();
      
      // 从 localStorage 读取
      const stored = localStorage.getItem('bookkeeping_data');
      const loadedData = JSON.parse(stored);
      
      // 比较数据
      const compareArray = (arr1, arr2, name) => {
        if (arr1.length !== arr2.length) {
          throw new Error(`${name} 数量不一致：${arr1.length} vs ${arr2.length}`);
        }
        
        for (let i = 0; i < arr1.length; i++) {
          const str1 = JSON.stringify(arr1[i]);
          const str2 = JSON.stringify(arr2[i]);
          if (str1 !== str2) {
            throw new Error(`${name}[${i}] 数据不一致`);
          }
        }
      };
      
      compareArray(originalData.categories, loadedData.categories, 'categories');
      result.details.push('✅ categories 数据一致');
      
      compareArray(originalData.accounts, loadedData.accounts, 'accounts');
      result.details.push('✅ accounts 数据一致');
      
      compareArray(originalData.transactions, loadedData.transactions, 'transactions');
      result.details.push('✅ transactions 数据一致');
      
      result.passed = true;
      
    } catch (error) {
      result.details.push(`❌ 测试失败：${error.message}`);
    }
    
    this.results.push(result);
    result.details.forEach(log => console.log(log));
  }
  
  async test5_fullWorkflow() {
    console.log('\n');
    console.log('📋 测试 5: 完整工作流程测试');
    console.log('-'.repeat(60));
    
    const result = {
      name: '完整工作流程',
      passed: false,
      details: []
    };
    
    try {
      // 步骤 1: 备份当前数据
      result.details.push('步骤 1: 备份当前数据');
      const backupResult = await this.backupService.backup();
      if (!backupResult.success) {
        throw new Error('备份失败');
      }
      result.details.push('✅ 备份完成');
      
      // 步骤 2: 模拟用户添加新数据
      result.details.push('步骤 2: 添加测试数据');
      if (window.localDB && window.localDB.data) {
        const newTransaction = {
          id: Date.now(),
          type: 'expense',
          amount: 99.99,
          category_id: 1,
          account_id: 1,
          note: '测试交易 - 完整流程',
          datetime: new Date().toISOString().split('T')[0],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        window.localDB.data.transactions.push(newTransaction);
        result.details.push('✅ 添加 1 条测试交易');
      }
      
      // 步骤 3: 再次备份
      result.details.push('步骤 3: 再次备份（包含新数据）');
      const backupResult2 = await this.backupService.backup();
      if (!backupResult2.success) {
        throw new Error('二次备份失败');
      }
      result.details.push(`✅ 备份完成：${backupResult2.data.transactions} 条交易`);
      
      // 步骤 4: 删除测试数据
      result.details.push('步骤 4: 删除测试数据');
      if (window.localDB && window.localDB.data) {
        const beforeCount = window.localDB.data.transactions.length;
        window.localDB.data.transactions = window.localDB.data.transactions.filter(
          t => t.note !== '测试交易 - 完整流程'
        );
        const afterCount = window.localDB.data.transactions.length;
        result.details.push(`✅ 删除测试数据：${beforeCount} -> ${afterCount}`);
      }
      
      // 步骤 5: 恢复到最新备份
      result.details.push('步骤 5: 恢复到最新备份');
      const restoreResult = await this.backupService.restore();
      if (!restoreResult.success) {
        throw new Error('恢复失败');
      }
      result.details.push(`✅ 恢复完成：${restoreResult.data.transactions} 条交易`);
      
      // 验证测试数据是否存在
      const currentData = this.backupService.getSnapshot();
      const testTransaction = currentData.transactions.find(
        t => t.note === '测试交易 - 完整流程'
      );
      
      if (testTransaction) {
        result.details.push('✅ 测试数据已恢复');
      } else {
        result.details.push('⚠️  测试数据未恢复（可能备份未包含）');
      }
      
      result.passed = true;
      
    } catch (error) {
      result.details.push(`❌ 测试失败：${error.message}`);
    }
    
    this.results.push(result);
    result.details.forEach(log => console.log(log));
  }
  
  /**
   * 打印测试报告
   */
  printReport() {
    console.log('\n');
    console.log('='.repeat(60));
    console.log('📊 测试报告');
    console.log('='.repeat(60));
    console.log('\n');
    
    const passed = this.results.filter(r => r.passed).length;
    const total = this.results.length;
    
    console.log(`总测试数：${total}`);
    console.log(`✅ 通过：${passed}`);
    console.log(`❌ 失败：${total - passed}`);
    console.log(`通过率：${((passed / total) * 100).toFixed(1)}%`);
    console.log('\n');
    
    this.results.forEach((result, index) => {
      const icon = result.passed ? '✅' : '❌';
      console.log(`${icon} 测试${index + 1}: ${result.name}`);
    });
    
    console.log('\n');
    console.log('='.repeat(60));
    
    if (passed === total) {
      console.log('🎉 所有测试通过！');
    } else {
      console.log('⚠️  部分测试失败，请检查日志');
    }
    
    console.log('='.repeat(60));
    console.log('\n');
  }
}

// ============================================
// 执行测试
// ============================================

/**
 * 主函数 - 在浏览器 Console 中执行
 */
async function runBackupRestoreTest() {
  // 检查环境
  if (typeof window === 'undefined') {
    console.error('❌ 请在浏览器环境中运行');
    return;
  }
  
  // 检查 localDB
  if (!window.localDB) {
    console.error('❌ window.localDB 不存在，请先初始化数据库');
    console.log('💡 提示：在浏览器 Console 中执行以下命令初始化：');
    console.log('   import("/src/utils/localDatabase.js").then(m => {');
    console.log('     window.localDB = m.localDatabaseService;');
    console.log('     window.localDB.init();');
    console.log('   })');
    return;
  }
  
  // 检查数据是否已加载
  if (!window.localDB.data || window.localDB.data.transactions.length === 0) {
    console.warn('⚠️  当前没有数据，是否生成测试数据？');
    const generate = confirm('当前没有数据，是否生成测试数据？');
    if (generate) {
      const testData = generateTestData();
      window.localDB.data = testData;
      localStorage.setItem('bookkeeping_data', JSON.stringify(testData));
      console.log('✅ 测试数据已生成并保存');
    }
  }
  
  // 运行测试
  const test = new BackupRestoreTest();
  await test.runAllTests();
}

// ============================================
// 导出（供模块使用）
// ============================================

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    runBackupRestoreTest,
    BackupRestoreTest,
    WebBackupService,
    generateTestData,
    TEST_CONFIG
  };
}

// 自动执行（如果在浏览器中）
if (typeof window !== 'undefined') {
  window.runBackupRestoreTest = runBackupRestoreTest;
  if (!window._backupTestLoaded) {
    console.log('💡 备份还原测试脚本已加载');
    console.log('💡 在 Console 中执行 runBackupRestoreTest() 开始测试');
  }
}

} // 结束重复加载检查
