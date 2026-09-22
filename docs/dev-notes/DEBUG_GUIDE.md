# 调试指南 - 数据导入后看不到记录

## 问题现象
- 导入数据后，统计卡片显示有数值（total_income/total_expense）
- 但交易列表显示"暂无记录"
- 统计图表也不显示数据

## 可能的原因

### 1. 日期筛选问题
**现象**：导入的数据日期不在当前选中的年份/月份范围内

**检查方法**：
1. 访问 `http://localhost:15174/debug-data.html`
2. 点击"分析查询逻辑"
3. 查看日期分布和当前年份是否有数据

**解决方案**：
- 在流水页面，将年份筛选改为导入数据所在的年份
- 将月份筛选改为"全部月份"

### 2. 数据字段缺失
**现象**：导入的数据缺少必要字段（如 category_name, parent_category_name）

**检查方法**：
1. 访问 `http://localhost:15174/debug-data.html`
2. 点击"显示原始交易数据"
3. 检查每条记录是否有以下字段：
   - `id`
   - `type` (expense/income)
   - `amount`
   - `category_id`
   - `account_id`
   - `datetime`
   - `note`

**解决方案**：
- 检查导入的 CSV 文件格式
- 检查分类匹配逻辑

### 3. localDatabase.js 查询逻辑问题
**现象**：查询条件解析不正确

**检查方法**：
1. 打开浏览器控制台
2. 访问流水页面
3. 查看控制台日志：
   - `GET /transactions - 查询结果：X 条`
   - `GET /transactions - 数据库总交易数：X 条`

**如果**：
- 数据库总交易数 > 0
- 但查询结果 = 0

**说明**：查询条件有问题，数据被过滤掉了

## 调试步骤

### 步骤 1：检查数据是否成功导入
```
访问：http://localhost:15174/debug-data.html
点击："检查数据库"
确认：交易记录数量 > 0
```

### 步骤 2：检查数据日期分布
```
在 debug-data.html 页面
点击："分析查询逻辑"
查看：日期分布
确认：当前年份/月份是否有数据
```

### 步骤 3：测试查询
```
在 debug-data.html 页面
点击：
- "测试：查询所有" → 应该能看到所有数据
- "测试：查询当月" → 检查当月是否有数据
- "测试：查询当年" → 检查当年是否有数据
```

### 步骤 4：检查控制台日志
```
打开浏览器控制台 (F12)
访问流水页面 http://localhost:15174/transactions

查找日志：
1. "GET /transactions - 查询结果：X 条"
2. "GET /transactions - 数据库总交易数：X 条"
3. "GET /transactions - 统计：{...}"

分析：
- 如果数据库总交易数 > 0 但查询结果 = 0，说明查询条件有问题
- 如果查询结果 > 0 但页面显示"暂无记录"，说明前端渲染有问题
```

### 步骤 5：检查筛选条件
```
在流水页面：
1. 检查年份筛选（默认是当前年）
2. 检查月份筛选（默认是当前月）
3. 检查类型筛选（默认是全部类型）
4. 检查一级分类筛选（默认是全部）
5. 检查二级分类筛选（默认是全部）

尝试：
- 将年份改为导入数据所在的年份
- 将月份改为"全部月份"
- 将类型改为"全部类型"
- 清除所有一级/二级分类筛选
```

## 常见问题分析

### 问题 A：导入的数据是 2024 年，但当前是 2026 年
**症状**：
- 数据库有数据
- 但查询当年（2026）返回 0 条

**解决**：
- 在流水页面将年份筛选改为 2024 年
- 或者重新导入数据时使用当前日期

### 问题 B：分类匹配失败
**症状**：
- 导入成功但 category_id 为 null
- 分类筛选时找不到数据

**解决**：
- 检查 CSV 文件中的分类名称是否与系统分类一致
- 检查分类数据是否已初始化

### 问题 C：查询条件解析错误
**症状**：
- 数据库有数据
- 查询结果始终为 0

**解决**：
- 检查 localDatabase.js 的 query() 方法
- 确保所有筛选条件都正确处理

## 快速验证脚本

在浏览器控制台运行：

```javascript
// 1. 检查数据库
const stored = localStorage.getItem('bookkeeping_local_db');
const data = JSON.parse(stored);
console.log('交易记录:', data.transactions?.length || 0);
console.log('首条交易:', data.transactions?.[0]);

// 2. 检查日期分布
const dateMap = {};
data.transactions?.forEach(tx => {
  const date = new Date(tx.datetime);
  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  dateMap[key] = (dateMap[key] || 0) + 1;
});
console.log('日期分布:', dateMap);

// 3. 测试查询（模拟当年查询）
const currentYear = new Date().getFullYear();
const filtered = data.transactions?.filter(tx => {
  const date = new Date(tx.datetime);
  return date.getFullYear() === currentYear;
});
console.log(`${currentYear}年数据:`, filtered?.length || 0);
```

## 预期结果

**正常情况**：
1. ✅ 数据库有数据（例如：10 条）
2. ✅ 查询所有返回相同数量（10 条）
3. ✅ 查询当年/当月返回对应数量
4. ✅ 流水页面显示交易列表
5. ✅ 统计页面显示图表

**异常情况**：
1. ❌ 数据库有数据但查询返回 0 → 查询条件问题
2. ❌ 查询返回数据但页面不显示 → 前端渲染问题
3. ❌ 统计有数值但列表为空 → 数据统计逻辑不一致

## 修复检查清单

- [ ] localDatabase.js 添加了 parent_category_id 处理
- [ ] localDatabase.js 添加了年月筛选处理
- [ ] localDatabase.js 添加了关键词搜索处理
- [ ] request.js 添加了年月参数处理
- [ ] request.js 添加了 keyword 参数处理
- [ ] request.js 添加了 parent_category_id 参数处理
- [ ] Transactions.vue 监听了 data-imported 事件
- [ ] Statistics.vue 监听了 data-imported 事件

## 联系支持

如果以上步骤都无法解决问题，请提供：
1. debug-data.html 页面的截图（所有 5 个部分）
2. 浏览器控制台的完整日志
3. 导入的 CSV 文件内容
4. 当前筛选条件的截图
