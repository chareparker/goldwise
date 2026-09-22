# 存金有道 (GoldWise)

> 一款本地优先的个人记账 App —— 基于 Vue 3 + Capacitor 构建的 Android 应用。
> 数据全部保存在设备本地，无需服务器、无需注册账号，支持离线语音记账。

![Vue](https://img.shields.io/badge/Vue-3-42b883)
![Vite](https://img.shields.io/badge/Vite-4-646cff)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119eff)
![Platform](https://img.shields.io/badge/Platform-Android-3ddc84)
![License](https://img.shields.io/badge/License-AGPL--3.0-blue)

---

## 简介

「存金有道」是一款为个人日常记账打造的移动应用。它的目标很简单：**打开就能记，记完不丢数据**。

与传统记账软件不同，它采用**本地优先（local-first）**架构：

- 所有账目、分类、账户数据保存在设备本地，不经过任何服务器；
- 不设账号体系，应用安全交由 Android 系统的「应用锁」负责；
- 支持将数据导出为 JSON / CSV 文件，方便自行备份到网盘或 NAS。

项目最初是一个「Vue 3 + Node.js/Express + SQLite + Docker」的 Web 记账服务，后来演进为
纯本地运行的 Android App：移除了登录与服务端依赖，前端内置了一层轻量本地数据库，
并通过 Capacitor 打包为原生应用，同时接入离线语音识别实现「说一句话就能记账」。

---

## 功能特性

**记账**

- 收入 / 支出记录，内置计算器键盘，支持四则运算直接输入金额
- 分类、账户、日期、备注一站式录入，支持「记一笔」快速入口
- **语音记账**：本地离线识别，说出「午餐三十五块」即可自动解析金额、分类与备注
- 编辑与删除历史流水，按日期分组展示

**分期**

- 分期管理（手机分期、按揭等），记录总金额、期数、还款日
- 自动生成每期还款记录，设置页统一查看与管理

**统计**

- 收支概览（结余 / 总收入 / 总支出）
- 分类占比饼图，一级分类可展开查看二级明细
- 月度趋势折线图，手机友好的缩放交互
- 统计与流水页筛选联动

**管理与设置**

- 分类管理：收支二级分类结构，支持自定义图标（内置 70+ 套扁平图标 + 自定义上传裁剪）
- 账户管理：现金、银行卡等多账户，实时余额计算
- 记账周期：自定义每月起始日，按周期统计
- 数据管理：导入 / 导出 CSV、备份 / 恢复 JSON、清空数据（双重确认）
- 主题：浅色 / 深色模式，桌面端自适应布局

---

## 技术栈

| 类别 | 选型 |
|------|------|
| 前端框架 | Vue 3（组合式 API）+ Vue Router + Pinia |
| 构建工具 | Vite 4 |
| 图表 | ECharts + vue-echarts |
| 移动端容器 | Capacitor 8（Android） |
| 图片裁剪 | Cropper.js |
| 时间处理 | Day.js |
| 本地数据 | `localStorage` + 自研轻量数据库层（SQL 风格查询接口） |
| 离线语音 | sherpa-onnx（Paraformer 中文小模型）+ 自定义 Capacitor 插件 |
| 测试 | Node 原生测试脚本 + Playwright（E2E） |

---

## 截图

![流水分组列表](docs/screenshots/transactions.png)

---

## 项目结构

```
.
├── src/
│   ├── components/            # 通用组件（选择器、日期轮盘、TabBar、Toast 等）
│   ├── composables/           # 组合式函数（useToast）
│   ├── config/                # 分类映射、语音别名等配置
│   ├── router/                # 路由与导航守卫
│   ├── services/              # 业务服务（分期）
│   ├── stores/                # Pinia 状态
│   ├── utils/
│   │   ├── localDatabase.js   # 本地数据库（SQL 风格接口 + localStorage 持久化）
│   │   ├── request.js         # 统一数据访问层（对应各 API handler）
│   │   ├── backup.js          # 备份 / 恢复
│   │   ├── voiceService.js    # 离线语音识别服务
│   │   ├── voiceParser.js     # 中文口语金额解析
│   │   ├── gesture.js         # 手势（右滑返回等）
│   │   ├── icons.js           # 图标库
│   │   └── theme.js           # 主题
│   ├── views/                 # 页面（记账/流水/统计/分类/账户/分期/设置）
│   ├── App.vue
│   └── main.js
├── android/                   # Capacitor 原生工程（含语音识别插件）
│   └── app/src/main/java/com/goldwise/app/
│       ├── MainActivity.java
│       └── VoiceRecognitionPlugin.java
├── public/                    # 静态资源、图标设计稿
├── tests/                     # 单元测试与 E2E 测试
├── docs/                      # 设计文档、开发笔记、截图
├── capacitor.config.json
├── index.html
├── vite.config.js
└── package.json
```

---

## 快速开始

### 环境要求

- Node.js 18+
- 构建 Android 需要 Android Studio（JDK 17/21）与 Android SDK

### Web 端开发调试

```bash
npm install
npm run dev
```

> 语音功能依赖原生能力，仅在 Android 真机上可用；Web 端会自动跳过。

### 构建 Android 安装包

```bash
npm run build
npx cap sync android

cd android
./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
```

产物位于 `android/app/build/outputs/apk/debug/`。

发布版需要自备签名（仓库不包含任何密钥文件）：

```bash
# 1. 生成自己的密钥库
keytool -genkey -v -keystore goldwise.jks -keyalg RSA -keysize 2048 -validity 10000 -alias goldwise

# 2. 在 android/keystore.properties 中填写（该文件已被 .gitignore 忽略）
storeFile=goldwise.jks
storePassword=你的密码
keyAlias=goldwise
keyPassword=你的密码

# 3. 构建
cd android && ./gradlew assembleRelease
```

### 测试

```bash
npm test              # 运行全部单元测试
npm run test:e2e      # Playwright E2E
```

---

## 数据与备份

- 数据保存在设备本地，卸载应用会一并清除；
- 设置页支持**导出 CSV**（便于用 Excel 查看）与**备份 / 恢复 JSON**（完整数据）；
- Android 端备份文件写入 `Documents/GoldWise/` 与 `Data/GoldWise/`，并保留最近两份自动轮替；
- 建议定期导出备份文件并保存到网盘或 NAS。

---

## 隐私

- 无账号体系，不需要登录，不上传任何数据；
- 应用安全交由 Android 系统「应用锁」；
- 语音识别在设备本地离线完成，音频与文本不会发送到任何服务器。

---

## 版本历史

| 版本 | 主要内容 |
|------|----------|
| v1.5 | 新增离线语音记账与分期管理；重做视觉系统（磨砂 Toast、圆角分层、导航栏选中态） |
| v1.4 | 流水页滑动切换月份；筛选与滚动体验优化 |
| v1.3 | 图标库升级至 72 款扁平图标；流水列表按日期分组；数字键盘重排 |
| v1.2 | 修复弹窗遮罩点击穿透、编辑保存后跳转错误、表单返回行为 |
| v1.1 | 统计页与记账周期联动；饼图改为手风琴式展开；结余统计聚合修复 |
| v1.0 | Android 首个版本，纯本地运行 + 文件备份 |

更详细的变更记录见 [CHANGELOG.md](CHANGELOG.md)。

---

## 文档

- [交互设计审查报告](docs/交互设计审查报告.md)
- 开发笔记（Android 打包、数据导入、调试指南等）见 [docs/dev-notes](docs/dev-notes)

---

## 许可证

本项目采用 [GNU Affero General Public License v3.0](LICENSE)（AGPL-3.0）许可。

版权所有 © 2026 chareparker。

你可以自由使用、修改和分发本项目，但**任何基于本项目的衍生作品（包括修改后以网络服务形式提供的情况）都必须以同样的 AGPL-3.0 协议开源**，并保留原始版权声明。详见 [LICENSE](LICENSE)。
