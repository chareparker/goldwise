# 存金有道 v1.8 主项目源码备份

本目录是**主项目**（bookkeeping/frontend）v1.8 的源码快照，与仓库 `main` 分支上的开源版（v1.5 架构）**不是同一套代码**，请勿合并或相互覆盖。

- 备份分支：`backup/v1.8`
- 版本：versionName `1.8`，versionCode `9`
- 对应产物：`存金有道-v1.8-release.apk`（release 签名，包名 `com.goldwise.app`）

## 本次（v1.8）改动

本轮为界面细节优化，无业务逻辑改动：

1. **编辑记录页**：顶部旧的 30×27 小字下划线 tab 换成与记账页一致的支出/收入分段滑块；金额区、表单卡片、数字键盘样式与记账页对齐。
2. **顶栏统一**：记账页去掉多余的返回箭头，记账/设置统一为左对齐 20px 标题；分类/账户/分期/表单/编辑记录统一为居中 18px 标题 + 40px SVG 图标按钮；分类页吸顶偏移同步修正。
3. **分类管理页**：搜索框的放大镜移进输入框胶囊内；父级操作按钮 32→36px、子级 24→30px 并改为扁平圆角样式，窄屏（≤360px）自动收到 32px 且分类名不再折行；删除确认「确认」按钮由误用的支出绿改为危险红。
4. **账户管理页**：`digital` 类型补充中文「电子钱包」（另补 `loan` → 借贷）；排序按钮改 36px 圆角方块 + SVG 箭头。
5. **其它**：流水页底部文案改为「已显示全部记录」；统计页概览指标顺序改为 总收入→总支出→结余→总负债，趋势图纵轴 10000 以上显示「1万」；分期管理删除按钮 36→40px。

完整说明见 `CHANGELOG.md` 的 v1.8 条目。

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
cd v1.8
npm install
npm run build          # 产出 dist/
npx cap copy android   # 或手动把 dist/ 复制到 android/app/src/main/assets/public/
```

Android 打包前需自行补回 `android/local.properties`（`sdk.dir`）与 `android/keystore.properties`，并按需下载 ASR 模型。
