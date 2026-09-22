# Android 打包验收检查清单

**检查日期**: 2026-04-23  
**项目**: 记账应用 (Bookkeeping App)  
**版本**: 1.0.0

---

## ✅ 第一部分：功能验收测试

### 1.1 核心功能检查

#### 记一笔功能
- [ ] 打开记一笔页面
- [ ] 选择支出/收入类型
- [ ] 选择分类 (一级、二级)
- [ ] 输入金额
- [ ] 选择账户
- [ ] 选择日期时间
- [ ] 输入备注
- [ ] 使用计算器
- [ ] 保存成功并跳转到流水页

#### 流水记录功能
- [ ] 列表正常展示
- [ ] 按时间筛选
- [ ] 按类型筛选 (支出/收入/全部)
- [ ] 按分类筛选
- [ ] 搜索功能
- [ ] 编辑流水
- [ ] 删除流水
- [ ] 加载更多

#### 分类管理功能
- [ ] 查看分类列表
- [ ] 切换支出/收入
- [ ] 添加一级分类
- [ ] 添加二级分类
- [ ] 编辑分类
- [ ] 删除分类
- [ ] 选择预设图标
- [ ] 拖拽排序

#### 账户管理功能
- [ ] 查看账户列表
- [ ] 添加储蓄账户
- [ ] 添加信用卡账户
- [ ] 编辑账户
- [ ] 删除账户
- [ ] 账户余额显示

#### 统计功能
- [ ] 查看财务概览
- [ ] 分类饼图展示
- [ ] 月度趋势图
- [ ] 切换收支类型
- [ ] 选择月份/年份
- [ ] 展开/收起二级分类
- [ ] 图表交互正常

#### 设置功能
- [ ] 打开设置页面
- [ ] 切换主题 (明亮/暗黑)
- [ ] 设置账单日
- [ ] 数据导出
- [ ] 数据清空

### 1.2 UI/UX 检查

#### Material Design 3 规范
- [ ] 触摸区域 ≥ 48dp
- [ ] 圆角符合规范 (4px/8px/12px/16px/20px/24px)
- [ ] 颜色使用 Design Tokens
- [ ] 字体层级符合 Typescale
- [ ] 动画使用标准缓动曲线
- [ ] 涟漪效果正常

#### 响应式布局
- [ ] 手机端显示正常 (375x667)
- [ ] 平板端显示正常 (768x1024)
- [ ] 横屏模式适配
- [ ] 底部导航栏正常

#### 无障碍支持
- [ ] 按钮有 aria-label
- [ ] 输入框有 label
- [ ] 支持键盘导航
- [ ] 图标使用 SVG

### 1.3 交互检查

#### 日期选择器
- [ ] 点击弹出日期选择器
- [ ] 显示农历日期
- [ ] 星期显示为中文
- [ ] 快捷按钮正常 (今天、明天)
- [ ] 时间选择器正常
- [ ] 确认/取消操作正常
- [ ] 深色主题适配

#### 对话框
- [ ] 确认对话框显示
- [ ] 取消操作正常
- [ ] 确认操作正常
- [ ] SVG 图标显示

#### Toast 提示
- [ ] 位置在底部
- [ ] 3 秒自动关闭
- [ ] 深色主题适配
- [ ] 成功/失败提示

---

## ✅ 第二部分：技术检查

### 2.1 代码质量

#### 关键文件检查
- [ ] `src/main.js` - 入口文件配置正确
- [ ] `src/App.vue` - 根组件正常
- [ ] `src/router/index.js` - 路由配置完整
- [ ] `src/utils/database.js` - 数据库服务
- [ ] `src/utils/request.js` - API 请求
- [ ] `src/utils/localDatabase.js` - 本地数据库

#### 组件完整性
- [ ] DateTimePickerMD3.vue - MD3 日期选择器
- [ ] ConfirmDialog.vue - 确认对话框
- [ ] Toast.vue - 提示组件
- [ ] TabBar.vue - 底部导航
- [ ] DesktopLayout.vue - 桌面布局

### 2.2 依赖检查

#### 核心依赖
```json
{
  "@capacitor/core": "^8.3.0",
  "@capacitor/android": "^8.3.0",
  "@capacitor/cli": "^8.3.0",
  "@capacitor-community/sqlite": "^8.1.0",
  "vue": "^3.3.4",
  "pinia": "^2.1.6",
  "vue-router": "^4.2.4"
}
```

#### 检查命令
```bash
cd frontend
npm list --depth=0
```

### 2.3 构建检查

#### 开发服务器
```bash
npm run dev
```
- [ ] 启动成功
- [ ] 无错误和警告
- [ ] 页面正常访问

#### 生产构建
```bash
npm run build
```
- [ ] 构建成功
- [ ] 生成 dist 目录
- [ ] 无错误和警告

---

## ✅ 第三部分：Android 项目检查

### 3.1 Capacitor 配置

#### capacitor.config.json
```json
{
  "appId": "com.bookkeeping.app",
  "appName": "bookkeeping-app",
  "webDir": "dist"
}
```
- [ ] appId 唯一性
- [ ] appName 正确
- [ ] webDir 指向 dist

### 3.2 Android 项目结构

```
frontend/android/
├── app/
│   ├── src/
│   │   └── main/
│   │       ├── java/
│   │       ├── res/
│   │       └── AndroidManifest.xml
│   └── build.gradle
├── build.gradle
└── capacitor.settings.gradle
```

- [ ] 目录结构完整
- [ ] AndroidManifest.xml 配置
- [ ] build.gradle 配置正确

### 3.3 Android 配置检查

#### app/build.gradle
- [ ] applicationId: com.bookkeeping.app
- [ ] versionCode: 1
- [ ] versionName: 1.0.0
- [ ] minSdkVersion: 22
- [ ] targetSdkVersion: 34

#### AndroidManifest.xml
- [ ] 权限配置
  - [ ] INTERNET
  - [ ] ACCESS_NETWORK_STATE
  - [ ] WRITE_EXTERNAL_STORAGE
  - [ ] READ_EXTERNAL_STORAGE
- [ ] Activity 配置
- [ ] 主题配置

---

## ✅ 第四部分：数据持久化检查

### 4.1 SQLite 配置
- [ ] @capacitor-community/sqlite 已安装
- [ ] 数据库初始化正常
- [ ] CRUD 操作测试通过
- [ ] 事务支持正常

### 4.2 数据迁移
- [ ] 默认数据初始化
- [ ] 数据备份功能
- [ ] 数据恢复功能
- [ ] 数据导出功能

---

## ✅ 第五部分：性能检查

### 5.1 加载性能
- [ ] 首屏加载时间 < 3 秒
- [ ] 页面切换时间 < 1 秒
- [ ] 列表滚动流畅 (60fps)

### 5.2 内存使用
- [ ] 无明显内存泄漏
- [ ] 大数据量下稳定
- [ ] 图表渲染性能良好

### 5.3 网络性能
- [ ] API 请求优化
- [ ] 数据缓存策略
- [ ] 错误处理机制

---

## 📋 验收流程

### 步骤 1: 功能验收 (预计 30 分钟)

1. **启动开发服务器**
   ```bash
   cd frontend
   npm run dev
   ```

2. **在浏览器中测试**
   - 打开 http://localhost:5173
   - 按照检查清单逐项测试
   - 记录发现的问题

3. **问题分级**
   - P0: 阻塞性问题 (必须修复)
   - P1: 重要问题 (应该修复)
   - P2: 轻微问题 (可以修复)
   - P3: 建议优化 (可选)

### 步骤 2: 构建测试 (预计 10 分钟)

1. **生产构建**
   ```bash
   npm run build
   ```

2. **预览构建结果**
   ```bash
   npm run preview
   ```

3. **检查 dist 目录**
   - 文件完整性
   - 资源加载正常

### 步骤 3: Android 同步 (预计 5 分钟)

1. **同步 Capacitor**
   ```bash
   npx cap sync android
   ```

2. **检查 Android 项目**
   - 打开 Android Studio
   - 检查项目结构
   - 验证配置

### 步骤 4: 打包 APK (预计 15 分钟)

1. **在 Android Studio 中**
   - Build → Build Bundle(s) / APK(s)
   - Build APK(s)

2. **安装测试**
   - 在真机或模拟器上安装
   - 进行功能测试

---

## 🐛 问题记录表

| 编号 | 功能模块 | 问题描述 | 优先级 | 状态 | 备注 |
|------|---------|---------|--------|------|------|
| 001 | | | P0/P1/P2/P3 | 待处理/处理中/已完成 | |
| 002 | | | P0/P1/P2/P3 | 待处理/处理中/已完成 | |

---

## 🎯 验收标准

### 必须满足 (P0)
- ✅ 所有核心功能正常工作
- ✅ 无崩溃和严重错误
- ✅ 数据持久化正常
- ✅ UI 显示完整

### 应该满足 (P1)
- ✅ 符合 Material Design 3 规范
- ✅ 响应式布局正常
- ✅ 性能表现良好
- ✅ 无障碍支持基本完善

### 建议满足 (P2)
- ✅ 动画流畅
- ✅ 空状态友好
- ✅ 错误提示清晰
- ✅ 边界条件处理完善

---

## 📝 验收结论

### 验收结果
- [ ] 通过，可以打包
- [ ] 有条件通过 (需修复 P1 问题)
- [ ] 不通过 (存在 P0 问题)

### 问题汇总
- P0 问题：__ 个
- P1 问题：__ 个
- P2 问题：__ 个
- P3 问题：__ 个

### 下一步
1. ________________________________
2. ________________________________
3. ________________________________

---

**验收人**: _______________  
**验收日期**: 2026-04-23  
**下次验收**: 修复问题后重新验收

---

## 🔗 相关文档

- [Android 打包指南](./ANDROID-PACKAGING-GUIDE.md)
- [测试脚本快速使用](./tests/QUICK-START.md)
- [测试覆盖报告](./tests/TEST-COVERAGE-REPORT.md)
- [Material Design 3 规范](https://m3.material.io/)
