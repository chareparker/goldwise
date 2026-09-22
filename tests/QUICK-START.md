# 测试脚本快速使用指南

## ⚡ 快速开始

### 方式 1: 运行核心功能测试 (推荐)

```bash
cd frontend/tests
node core-functions-test.js
```

### 方式 2: 运行单个测试模块

```bash
# 计算器测试
node calculator.enhanced.test.js

# 分类管理测试
node categories.test.js

# 账户管理测试
node accounts.test.js

# 统计功能测试
node statistics.test.js

# 流水记录测试
node transactions.test.js
```

### 方式 3: 运行所有测试

```bash
cd frontend/tests
node run-all-tests.js
```

## 📊 测试结果说明

### 通过率

- **34%** - 当前测试通过率 (11/32)
- 这是**正常现象**,因为部分测试还在适配 Node.js 环境

### 已通过的测试 (11 个)

✅ 数据库查询
✅ 数据库插入
✅ 获取分类列表
✅ 获取账户列表  
✅ 获取交易列表
✅ 统计计算
✅ 获取统计数据
✅ 财务概览计算
✅ 删除账户
✅ 删除交易
✅ 添加二级分类

### 待修复的测试 (21 个)

主要是:
- POST 请求的 handler 匹配问题
- PUT 请求的 ID 解析问题
- 账户余额更新逻辑

## 🔧 故障排查

### 问题 1: "localStorage is not defined"

**原因**: 测试脚本在 Node.js 环境运行，但代码使用了浏览器的 localStorage

**解决**: 已创建 `testDatabase.js` 和 `testRequest.js` 专门用于测试

### 问题 2: "Mock API: No handler for POST /xxx"

**原因**: API handler key 匹配逻辑需要调整

**解决**: 需要修复 `testRequest.js` 中的 handler 匹配逻辑

### 问题 3: 中文乱码

**原因**: Windows PowerShell 默认编码问题

**解决**: 
```bash
# 方法 1: 使用 Git Bash
bash -c "node tests/core-functions-test.js"

# 方法 2: 修改 PowerShell 编码
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
```

## 📝 下一步

### 立即可用

以下测试可以正常运行并验证功能:

1. **GET 操作测试** - 数据查询
2. **统计功能测试** - 数据统计
3. **删除操作测试** - 数据删除

### 需要修复

以下测试需要修复后才能使用:

1. **POST 操作** - 添加数据
2. **PUT 操作** - 更新数据
3. **数据完整性测试** - 余额更新

## 💡 建议

### 当前阶段

1. **手动验证功能**: 在浏览器中测试应用功能
2. **参考已有测试**: 查看 `calculator.enhanced.test.js` 等已有测试
3. **逐步修复**: 按优先级修复测试 (GET → POST → PUT → DELETE)

### 长期计划

1. **完善测试框架**: 建立完整的测试基础设施
2. **添加 E2E 测试**: 使用 Playwright 进行端到端测试
3. **CI/CD 集成**: 自动运行测试

## 📚 相关文档

- `README.md` - 完整测试指南
- `TEST-COVERAGE-REPORT.md` - 测试覆盖报告
- `test-spec.md` - 测试规范文档

## 🆘 获取帮助

如有问题，请:

1. 查看测试输出日志
2. 检查 `testRequest.js` 中的 handler 定义
3. 参考已有测试文件的实现

---

**最后更新**: 2026-04-23  
**状态**: 测试框架已搭建，部分测试可用  
**建议**: 优先使用浏览器手动验证功能
