# 存金有道 v1.7 主项目源码备份

本目录是**主项目**（bookkeeping/frontend）v1.7 的源码快照，与仓库 `main` 分支上的开源版（v1.5 架构）**不是同一套代码**，请勿合并或相互覆盖。

- 备份分支：`backup/v1.7`
- 版本：versionName `1.7`，versionCode `8`
- 对应产物：`存金有道-v1.7-release.apk`（release 签名，包名 `com.goldwise.app`）

## 本次（v1.7）改动

1. 流水页默认「今天」在页首：今天之后（未到期分期）的记录挪到列表末尾，并加「未到期的分期」分隔条（`src/utils/txOrder.js`）。
2. 记账页支出/收入改为滑动档块，支持在分段控件和金额区域左右滑动切换（`src/views/Record.vue`）。
3. 分类管理页新增吸顶搜索框，支持按名称筛选、空结果提示及一键切到另一类型（`src/views/Categories.vue`）。
4. 弹窗按钮尺寸统一：确认弹窗按钮等分整行（ConfirmDialog / 分类编辑删除弹窗 / 分期删除弹窗 / 表单通用按钮）。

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
cd v1.7
npm install
npm run build          # 产出 dist/
npx cap copy android   # 或手动把 dist/ 复制到 android/app/src/main/assets/public/
```

Android 打包前需自行补回 `android/local.properties`（`sdk.dir`）与 `android/keystore.properties`，并按需下载 ASR 模型。
