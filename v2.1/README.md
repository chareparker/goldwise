# 存金有道 v2.1 主项目源码备份

本目录是**主项目**（bookkeeping/frontend）v2.1 的源码快照，与仓库 `main` 分支上的开源版（v1.5 架构）**不是同一套代码**，请勿合并或相互覆盖。

- 备份分支：`backup/v2.1`
- 版本：versionName `2.1`，versionCode `12`
- 对应产物：`存金有道-v2.1-release.apk`（release 签名，包名 `com.goldwise.app`）

## 本次（v2.1）改动

1. **全新用户默认分类调整**（仅 `initDefaultData`，只影响全新安装 / 本机无数据；`_schemaVersion` 仍为 4，**不新增任何自动迁移**，已有用户的旧分类与旧记录原样保留）：
   - 「水果零食」拆为「水果」（`fruit`）+「零食」（`snack`）；
   - 「数码电器」改名「家用电器」（`appliance` 冰箱）；「数码装备」图标换掌上游戏机（`game_console`）；
   - 「通讯网络」图标换信号塔（`network`）；「游戏」图标换手柄（`gamepad`）；
   - 「医疗健康」改名「治疗费」（图标保留 `medicine`）；
   - 「书报杂志」移到一级分类「教育学习」下；
   - 「水电煤气」拆为「水费」（`water`）/「电费」（`electricity`）/「燃气费」（`gas`）；
   - 「休闲娱乐」并入「休闲玩乐」。
2. **图标**：新增 8 枚（`fruit`、`snack`、`appliance`、`game_console`、`network`、`gamepad`、`electricity`、`gas`），sprite 由 12×7（83 枚）扩为 12×8（91 枚，1536×1292），`style.css` 全部 91 个 `.si-*` 坐标重算；修正 3 枚镂空不当的图标（`car_accessories` 方向盘、`wine_tea` 茶杯把手、`network` 信号塔桁架）。雪碧图改为旧图逐像素原样拷贝 + 单格写入，旧 72 枚（除 2 枚重做格）与 v2.0 像素级一致，半透明边缘未被二次衰减。
3. **备份 / 恢复安全修复**：
   - `exportDatabase()` 导出前先 `ensureDbInitialized()`，库为空拒绝导出；`App.vue` 挂载即初始化数据库；`_parseBackupContent()` 拒绝全空备份（0 分类 / 0 账户 / 0 流水）；
   - 备份文件内嵌的 `goldwise_latest_backup` 与 `goldwise_backup_files` 改为写入本次备份自身与轮换后的清单，不再滞后一份；
   - 主目录写失败降级写应用私有目录时，私有副本内嵌指针沿用写入前状态，不指向没落盘的文件；备份文件名改按本地日期/时间生成；同一秒重复备份清单去重。
4. **分类改名兼容（CSV 导入 / 语音记账）**：映射表切到新分类名并双向兼容旧名（`src/utils/categoryImport.js` 改名对照表），修掉缺二级分类时误建成「与一级同名子分类」的问题；语音别名为水果、零食、家用电器、水费、电费、燃气费、治疗费补齐（老别名保留）；恢复备份的手动分类图标规则同时认新旧一级分类名。
5. **测试**：`tests/default-categories.test.js`（14 项）、`tests/category-compat.test.js`（8 项）、`tests/backup-guard.test.js`（5 项），`tests/voice-parser.test.js` 增至 103 项；快照目录已包含 main 分支的全部文件（含 v2.1 新增的测试与工具模块）。
6. **针对当前设备的一次性数据整理**（手动清洗备份后恢复，非 App 自动行为）：水果零食 1,681 条原地改名零食并新建空水果；水电煤气按备注/金额拆为水费 72 条、电费 89 条、燃气费 1 条；休闲娱乐 82 条并入休闲玩乐；书报杂志 11 条移入教育学习；流水 7,642 条、总额 6,052,497.55 元不变。

完整说明见 `CHANGELOG.md` 的 v2.1 条目。

## 本目录包含

- `main` 分支 `v2.1` 版本的完整文件树（`src/`、`public/`、`tests/`、`index.html`、`package.json`、`package-lock.json`、`vite.config.js`、`capacitor.config.json`、`android/`、`CHANGELOG.md`、`RELEASE_NOTES.md`、文档与构建配置等），其中 `README.md` 替换为本说明。

## 本目录**未**包含（体积/敏感原因）

- `node_modules/`、`dist/`、`dist_*/`：`npm install` / `npm run build` 可再生
- `android/app/build/`、`android/app/src/main/assets/public/`：构建产物
- `android/app/src/main/assets/sherpa-onnx-*/`：离线 ASR 模型二进制（约 79MB，可从官方源重新下载）
- `android/local.properties`、`android/keystore.properties`、签名 keystore：含本机路径与私钥，不提交

## 恢复方式

```bash
cd v2.1
npm install
npm run build          # 产出 dist/
npx cap copy android   # 或手动把 dist/ 复制到 android/app/src/main/assets/public/
```

Android 打包前需自行补回 `android/local.properties`（`sdk.dir`）与 `android/keystore.properties`，并按需下载 ASR 模型。
