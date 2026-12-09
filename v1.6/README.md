# 存金有道 v1.6 主项目源码备份

本目录是**主项目**（bookkeeping/frontend）v1.6 的源码快照，与仓库 `main` 分支上的开源版（v1.5 架构）**不是同一套代码**，请勿合并或相互覆盖。

- 备份分支：`backup/v1.6`
- 版本：versionName `1.6`，versionCode `7`
- 对应产物：`存金有道-v1.6-release.apk`（release 签名，包名 `com.goldwise.app`）

## 本次（v1.6）改动

1. 流水页按日小计：日期分隔线右侧显示当日「支 / 收」合计，窄屏不换行、不挤压。
2. 月度趋势按账期聚合：新增 `src/utils/billingCycle.js`，趋势月份按记账周期（如 11 日～次月 10 日）划分，横轴标签使用账期起点；修复「本期」参考线因跨自然月而永不显示的问题。

## 本目录包含

- `src/`、`public/`、`tests/`、`index.html`、`package.json`、`package-lock.json`、`vite.config.js`、`capacitor.config.json`
- `android/`：Gradle 配置、`app/src/main/{java,res,AndroidManifest.xml}`、Capacitor 配置文件
- `CHANGELOG.md`

## 本目录**未**包含（体积/敏感原因）

- `node_modules/`、`dist/`：`npm install` / `npm run build` 可再生
- `android/app/build/`、`android/app/src/main/assets/public/`：构建产物
- `android/app/src/main/assets/sherpa-onnx-*/`：离线 ASR 模型二进制（约 79MB，可从官方源重新下载）
- `android/local.properties`、`android/keystore.properties`、签名 keystore：含本机路径与私钥，不提交

## 恢复方式

```bash
cd v1.6
npm install
npm run build          # 产出 dist/
npx cap copy android   # 或手动把 dist/ 复制到 android/app/src/main/assets/public/
```

Android 打包前需自行补回 `android/local.properties`（`sdk.dir`）与 `android/keystore.properties`，并按需下载 ASR 模型。
