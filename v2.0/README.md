# 存金有道 v2.0 主项目源码备份

本目录是**主项目**（bookkeeping/frontend）v2.0 的源码快照，与仓库 `main` 分支上的开源版（v1.5 架构）**不是同一套代码**，请勿合并或相互覆盖。

- 备份分支：`backup/v2.0`
- 版本：versionName `2.0`，versionCode `11`
- 对应产物：`存金有道-v2.0-release.apk`（release 签名，包名 `com.goldwise.app`）

## 本次（v2.0）改动

1. **11 枚分类新图标接入**：沿用现有图标的 2D 扁平描边风格（粗深灰描边 + 纯色平涂，正面/纯侧视，无渐变、高光、投影、透视与 3D 立体感），256×256 位图 PNG。`public/sprite.png` 由 12 列 × 6 行（72 枚）扩为 12 列 × 7 行（83 枚，1536×1128），`src/style.css` 全部 83 个 `.si-*` 坐标重算；`src/utils/icons.js` 新增 11 个 key：`token`、`car_insurance`、`other_income`、`car_accessories`、`other_expense`、`training`、`wine_tea`、`medical_insurance`、`accident_insurance`、`hotel`、`highway_toll`。
2. **分类图标自动替换（schemaVersion 4）**：升级时按「分类名 + 类型 + 父分类」精确匹配，把 10 个手动新增分类的 `icon` 换成新图标（代币、车险、其他(收入)、汽车用品、其他支出、培训进修、医保、意外保险、酒店、高速费）；沿用项（罚款/教育学习/飞机/租房/火车/游戏）、自传 `custom_icon` 与无关分类不动。
3. **「烟酒茶」并入「饮料」**：升级时把「烟酒茶」下全部 6 条流水的 `category_id` 改到内置「饮料」（`id=34`），再删除「烟酒茶」分类；只改归属、不删流水，金额/日期/备注/账户/创建时间原样保留。重复执行幂等，恢复旧备份（`importData`）时同样自动整理并写入 `_schemaVersion`。
4. **测试**：新增 `tests/drink-merge.test.js`（16 项），`transit-merge.test.js` 版本断言同步到 4，e2e 存储迁移断言适配 v2 一级分类下沉规则；全部 Node 套件与 20 项 Playwright E2E 通过。

完整说明见 `CHANGELOG.md` 的 v2.0 条目。

## 本目录包含

- `src/`、`public/`、`tests/`、`index.html`、`package.json`、`package-lock.json`、`vite.config.js`、`capacitor.config.json`
- `android/`：Gradle 配置、`app/src/main/{java,res,AndroidManifest.xml}`、Capacitor 配置文件
- `CHANGELOG.md`

## 本目录**未**包含（体积/敏感原因）

- `node_modules/`、`dist/`、`dist_*/`：`npm install` / `npm run build` 可再生
- `android/app/build/`、`android/app/src/main/assets/public/`：构建产物
- `android/app/src/main/assets/sherpa-onnx-*/`：离线 ASR 模型二进制（约 79MB，可从官方源重新下载）
- `android/local.properties`、`android/keystore.properties`、签名 keystore：含本机路径与私钥，不提交

## 恢复方式

```bash
cd v2.0
npm install
npm run build          # 产出 dist/
npx cap copy android   # 或手动把 dist/ 复制到 android/app/src/main/assets/public/
```

Android 打包前需自行补回 `android/local.properties`（`sdk.dir`）与 `android/keystore.properties`，并按需下载 ASR 模型。
