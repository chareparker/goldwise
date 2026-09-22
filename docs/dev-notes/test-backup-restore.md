# 备份还原测试文档

## 📋 测试目的

验证 PC 端（Web）备份和还原功能的完整性，确保以下数据能够正确备份和还原：

1. **分类数据** (categories) - 所有收入/支出分类，包括一级和二级分类
2. **账户数据** (accounts) - 现金、银行卡、支付宝、微信、信用卡等账户
3. **交易流水** (transactions) - 所有历史交易记录

---

## 🚀 快速开始

### 方法 1：在浏览器 Console 中直接运行（推荐）

1. **启动项目**
   ```bash
   npm run serve
   ```

2. **打开浏览器开发者工具**
   - 访问 `http://localhost:8001`
   - 按 `F12` 打开开发者工具

3. **加载测试脚本**
   
   在浏览器 Console 中执行：
   ```javascript
   // 动态导入测试脚本
   const script = document.createElement('script');
   script.src = '/test-backup-restore.js';
   document.head.appendChild(script);
   ```

4. **运行测试**
   ```javascript
   runBackupRestoreTest()
   ```

### 方法 2：在 Vue 组件中导入

```javascript
import { runBackupRestoreTest } from './test-backup-restore.js'

// 在组件方法中调用
async function testBackup() {
  await runBackupRestoreTest()
}
```

---

## 📊 测试内容

### 测试 1: 数据结构验证

验证 `window.localDB.data` 的数据结构是否完整：

- ✅ categories 数组存在且格式正确
- ✅ accounts 数组存在且格式正确
- ✅ transactions 数组存在且格式正确
- ✅ 每个对象的必需字段都存在

**通过标准**：所有数据结构验证通过

---

### 测试 2: 备份功能

测试将数据备份到 localStorage：

- ✅ 调用 `backupService.backup()`
- ✅ 数据保存到 localStorage 的 `bookkeeping_data` 键
- ✅ 返回备份统计信息（分类数、账户数、交易数、大小、时间戳）

**通过标准**：备份成功，localStorage 中有数据

---

### 测试 3: 还原功能

测试从 localStorage 恢复数据：

- ✅ 保存原始数据快照
- ✅ 模拟数据被修改/清空
- ✅ 调用 `backupService.restore()` 恢复数据
- ✅ 验证恢复后的数据完整性

**通过标准**：恢复成功，数据数量与原始一致

---

### 测试 4: 数据一致性验证

验证备份和还原的数据完全一致：

- ✅ 备份前数据快照
- ✅ 从 localStorage 读取备份
- ✅ 逐项比较 categories、accounts、transactions
- ✅ 确保 JSON 字符串完全匹配

**通过标准**：所有数据项完全一致

---

### 测试 5: 完整工作流程测试

模拟真实使用场景：

1. 备份当前数据
2. 添加新的交易记录
3. 再次备份（包含新数据）
4. 删除新添加的交易
5. 恢复到最新备份
6. 验证新交易是否恢复

**通过标准**：整个流程无错误，数据正确恢复

---

## 📋 测试报告示例

```
============================================================
🧪 开始备份还原测试套件
============================================================


📋 测试 1: 数据结构验证
------------------------------------------------------------
✅ categories: 51 个分类
✅ accounts: 5 个账户
✅ transactions: 7495 条交易
✅ category 字段完整
✅ account 字段完整
✅ transaction 字段完整
✅ 测试通过

📋 测试 2: 备份功能
------------------------------------------------------------
✅ 备份成功
   - 分类：51 个
   - 账户：5 个
   - 交易：7495 条
   - 大小：1234.56 KB
   - 时间：2026-04-22T10:30:00.000Z
✅ localStorage 验证通过

📋 测试 3: 还原功能
------------------------------------------------------------
✅ 已保存原始数据快照
🔧 模拟数据被清空
✅ 恢复成功
   - 分类：51 个
   - 账户：5 个
   - 交易：7495 条
✅ 数据验证通过

📋 测试 4: 数据一致性验证
------------------------------------------------------------
✅ categories 数据一致
✅ accounts 数据一致
✅ transactions 数据一致

📋 测试 5: 完整工作流程测试
------------------------------------------------------------
步骤 1: 备份当前数据
✅ 备份完成
步骤 2: 添加测试数据
✅ 添加 1 条测试交易
步骤 3: 再次备份（包含新数据）
✅ 备份完成：7496 条交易
步骤 4: 删除测试数据
✅ 删除测试数据：7496 -> 7495
步骤 5: 恢复到最新备份
✅ 恢复完成：7496 条交易
✅ 测试数据已恢复

============================================================
📊 测试报告
============================================================

总测试数：5
✅ 通过：5
❌ 失败：0
通过率：100.0%

✅ 测试 1: 数据结构验证
✅ 测试 2: 备份功能
✅ 测试 3: 还原功能
✅ 测试 4: 数据一致性验证
✅ 测试 5: 完整工作流程

============================================================
🎉 所有测试通过！
============================================================
```

---

## 🔍 手动测试步骤

### 测试备份功能

```javascript
// 1. 查看当前数据
console.log('当前数据:', window.localDB.data)

// 2. 执行备份
const backupResult = await window.backupService.backup()
console.log('备份结果:', backupResult)

// 3. 查看 localStorage 中的备份
const stored = localStorage.getItem('bookkeeping_data')
console.log('localStorage 备份:', JSON.parse(stored))

// 4. 导出备份文件（可选下载）
window.backupService.exportBackup()
```

### 测试还原功能

```javascript
// 1. 保存当前数据快照
const originalData = window.backupService.getSnapshot()
console.log('原始数据快照:', originalData)

// 2. 修改数据（模拟）
window.localDB.data.transactions = []
console.log('交易数据已清空')

// 3. 恢复数据
const restoreResult = await window.backupService.restore(originalData)
console.log('恢复结果:', restoreResult)

// 4. 验证恢复
console.log('恢复后的交易数:', window.localDB.data.transactions.length)
```

### 测试数据验证

```javascript
// 验证数据结构
const validation = window.backupService.validateData(window.localDB.data)
console.log('数据验证结果:', validation)

// 如果 validation.valid === false，查看具体错误
if (!validation.valid) {
  console.error('数据错误:', validation.errors)
}
```

---

## 📦 备份数据位置

### PC 端（Web）
- **存储位置**: `localStorage`
- **键名**: `bookkeeping_data`
- **格式**: JSON 字符串
- **查看方式**: 
  - 浏览器 Console: `localStorage.getItem('bookkeeping_data')`
  - Application 面板：Application → Local Storage → http://localhost:8001 → bookkeeping_data

### 移动端（Android）
- **存储位置**: `/storage/emulated/0/DCIM/Bookkeeping/bookkeeping_backup.db`
- **格式**: SQLite 数据库文件
- **查看方式**: 文件管理器访问 DCIM/Bookkeeping 文件夹

---

## ⚠️ 注意事项

1. **测试前备份**: 建议先导出当前数据备份，以防测试过程中数据丢失

2. **测试数据**: 如果当前没有数据，脚本会询问是否生成测试数据（50 条交易）

3. **浏览器兼容性**: 测试仅在现代浏览器中运行（Chrome、Firefox、Edge）

4. **数据量**: 如果数据量很大（>10000 条交易），测试可能需要较长时间

5. **清理测试数据**: 测试完成后，可以手动删除测试生成的交易记录

---

## 🐛 常见问题

### Q1: `window.localDB 不存在`

**解决方案**:
```javascript
// 在 Console 中执行
import('/src/utils/localDatabase.js').then(m => {
  window.localDB = m.localDatabaseService;
  window.localDB.init();
})
```

### Q2: `没有备份数据`

**解决方案**:
```javascript
// 先执行一次备份
await window.backupService.backup()
```

### Q3: 测试失败，显示数据结构错误

**解决方案**:
```javascript
// 检查数据结构
console.log(window.localDB.data)

// 如果数据为空，初始化默认数据
window.localDB.init()
```

---

## 📝 测试检查清单

运行测试前，请确认：

- [ ] 项目已启动 (`npm run serve`)
- [ ] 浏览器开发者工具已打开
- [ ] `window.localDB` 已初始化
- [ ] 有测试数据（或同意生成测试数据）

运行测试后，请验证：

- [ ] 所有 5 个测试都通过
- [ ] 备份数据大小合理（非 0）
- [ ] 还原后数据数量与原始一致
- [ ] 数据一致性验证通过
- [ ] 完整工作流程测试通过

---

## 📞 支持

如果测试过程中遇到问题：

1. 查看浏览器 Console 中的详细日志
2. 检查测试报告中的错误信息
3. 确认 `window.localDB` 和 `window.backupService` 已正确初始化
4. 尝试手动执行备份/还原操作验证功能

---

**最后更新**: 2026-04-22  
**测试脚本**: `test-backup-restore.js`  
**适用平台**: PC 端（Web）、移动端（Android）
