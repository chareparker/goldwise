# 存金有道 - 修改记录

## 2026-12-19 (v2.0)

### 🎨 分类图标

**11 枚手动新增分类的新图标正式接入（2D 扁平描边风格）**
- 新图标沿用现有图标的 2D 扁平描边风格（粗深灰描边 + 纯色平涂，正面/纯侧视，无渐变、无高光、无投影、无透视、无 3D 立体感），256×256 位图 PNG（不是 SVG）。
- `public/sprite.png` 由 12 列 × 6 行（72 枚）扩为 12 列 × 7 行（83 枚，1536×1128），新增一排放置 11 枚新图标；`style.css` 的 `.si` 背景尺寸与全部 83 个 `.si-*` 坐标重新计算（原 72 枚像素未动）。
- `src/utils/icons.js` 的 `presetIcons` 新增 11 个 key：`token`、`car_insurance`、`other_income`、`car_accessories`、`other_expense`、`training`、`wine_tea`、`medical_insurance`、`accident_insurance`、`hotel`、`highway_toll`。
- 升级到 schemaVersion 4 时按「分类名 + 类型 + 父分类」精确匹配，自动把 10 个手动新增分类的 `icon` 换成新图标（`token`、车险、其他(收入)、汽车用品、其他支出、培训进修、医保、意外保险、酒店、高速费）；带 `custom_icon` 的自传图标、罚款/教育学习/飞机/租房/火车/游戏 6 项沿用项以及其他分类一律不动。
- 「烟酒茶」并入「饮料」后，第 11 枚「酒瓶 + 茶杯」图标（`wine_tea`）暂留在图标库中供以后手动选择，没有默认绑定到任何分类。
- 涉及文件：`public/sprite.png`、`src/style.css`、`src/utils/icons.js`、`src/utils/localDatabase.js`、`tests/drink-merge.test.js`

### 🧹 数据整理

**自动把「烟酒茶」并入「饮料」**
- 背景：「饮料」是内置二级分类（挂在「餐饮美食」下，`id=34`，无创建时间）；「烟酒茶」是 2026-09-18 14:05:19（北京时间）与「医保」「意外保险」同一批手动新建的二级分类（`id=61`），当时把 5 条 2017~2024 的历史记录转了过去，2026-09-23 又直接记了 1 条「普洱茶」。
- 升级到 schemaVersion 4 时把「烟酒茶」下全部 6 条流水的 `category_id` 改到「饮料」，再删除「烟酒茶」分类；只改归属、不删流水，金额/日期/备注/账户/创建时间原样保留，重复执行幂等；恢复旧备份（`importData`）时同样会合并并把 `_schemaVersion` 对齐到 4。
- 只有「饮料」和「烟酒茶」同时存在时才合并，缺少任意一个都不动数据。
- 实测用户完整备份副本：流水总数 7,584 条不变、总金额 6,051,317.16 不变，「饮料」176 → 182 条（含原烟酒茶 6 条），分类数 79 → 77（同时收敛旧「公共交通」重复分类 1 个 + 烟酒茶 1 个）。
- 涉及文件：`src/utils/localDatabase.js`、`tests/drink-merge.test.js`（新增）

## 2026-12-19 补充修复（v1.9，不升版本号）

### 🧹 数据整理

**自动合并「公共交通」下重复的两个二级分类**
- 背景：早期版本把挂在一级「公共交通」上的历史流水自动下沉成了同名二级「公共交通」（2015~2025 年 143 条），后来实际记账用的是默认二级「公交地铁」（2026 年 5 条）。
- 升级到 schemaVersion 3 时自动把旧流水的归属全部改到「公交地铁」，再删掉重复的同名二级分类；只改 `category_id`、不删流水，重复执行幂等。恢复旧备份（`importData`）时也会顺手合并。
- 实测用户完整备份副本：流水总数 7,584 条不变、总金额不变，「公交地铁」由 5 条 → 148 条（2015-01-22 ~ 2026-12-19）。
- 涉及文件：`src/utils/localDatabase.js`、`tests/transit-merge.test.js`（新增）

## 2026-12-19 (v1.9)

### ✨ 新功能

**记账页分类选择：最上方增加「近期使用过的」**
- 分类选择弹窗顶部列出最近使用过的 6 个二级分类（按最近一次记账时间倒序、按当前支出/收入类型过滤），点一下直接选中。
- 补记昨天的账、未来分期不会打乱「近期」排序（按 created_at 判断）；窄屏（≤350px）自动两列，分类名不截断。
- 涉及文件：`src/components/CategoryPicker.vue`、`src/views/Record.vue`、`src/utils/recentCategories.js`（新增）、`tests/recent-categories.test.js`（新增）

### 🎙️ 语音记账

**本地语义分类模型（端侧离线）**
- 新增 `src/utils/categoryClassifier.js`：用分类名、内置口语别名和用户历史流水备注构建字符 1/2-gram + IDF 向量原型，规则别名没命中时做滑动窗口余弦匹配，可接住自定义分类名和口语说法；全程在手机本地计算，不联网、不上传文本。
- 模型有把握时自动选中分类，并把命中的口语分类词从备注剔除。
- 涉及文件：`src/utils/categoryClassifier.js`（新增）、`src/views/Record.vue`

**修复语音解析问题**
- 金额匹配补上「块钱 / 元钱」后缀，不再把「钱」残留到备注；新增「比如 / 大概 / 差不多」等口头禅和量词残渣过滤。
- 备注生成改为先剔除分类命中词，再清理动词/量词残渣，不再把说出来的分类词（如「早饭」）记成备注；只报分类和金额时备注为空。
- 补充常用口语别名（过早、干饭、螺蛳粉、麻辣烫、饺子、汉堡等）。
- 涉及文件：`src/utils/voiceParser.js`、`src/config/voiceAliases.js`、`tests/voice-parser.test.js`

## 2026-12-17 (v1.8)

### 🎨 界面细节优化

**编辑记录页：类型切换与记账页统一**
- 编辑记录页顶部仍是旧版小字下划线 tab（约 30×27），与记账页新滑块完全不一致；换成同一套分段滑块（等宽两格 + 滑动档块），金额区、表单卡片、数字键盘的配色/圆角/高度也与记账页对齐。
- 涉及文件：`src/views/EditRecord.vue`

**顶栏统一**
- 记账页顶部去掉多余的返回箭头（它本身是底部 tab 根页面，返回箭头还指向流水页，容易误触）；「记账」「设置」统一为左对齐 20px 标题。
- 分类管理 / 账户管理 / 分期管理 / 添加·编辑分类 / 添加·编辑账户 / 编辑记录：统一为「居中 18px 标题 + 40px 图标按钮」，返回和添加按钮从字符 `←` `+` 换成 SVG 图标；分类页搜索吸顶偏移同步修正。
- 涉及文件：`src/views/Record.vue`、`Settings.vue`、`Categories.vue`、`Accounts.vue`、`Installments.vue`、`CategoriesForm.vue`、`AccountsForm.vue`、`EditRecord.vue`

**分类管理页**
- 搜索框：放大镜原本在输入框胶囊外面像悬空在背景上，改为图标、输入框、清空按钮放进同一个胶囊，聚焦时整个胶囊高亮。
- 分类操作按钮：父级 32px→36px、子级 24px→30px；去掉渐变、描边、投影，统一成扁平圆角小方块（排序灰、编辑蓝、删除红）；窄屏（≤360px）自动收到 32px，分类名单行显示不再折行。
- 删除确认弹窗「确认」按钮之前误用 `--expense-color`（支出绿），改为危险红 `--danger-color`；移除图标按钮同理。
- 涉及文件：`src/views/Categories.vue`

**账户管理页**
- 账户类型 `digital` 没有中文映射，列表里直接显示英文「digital」，补为「电子钱包」（另补 `loan` → 借贷）。
- 上移/下移由 40px 圆形字符按钮改为 36px 圆角方块 + SVG 箭头，视觉更轻。
- 涉及文件：`src/views/Accounts.vue`

**其它**
- 流水页底部提示「没有更多了，上滑查看更早的记录」自相矛盾（已经到底了），改为「已显示全部记录」。
- 统计页「财务概览」指标顺序改为 总收入 → 总支出 → 结余 → 总负债；月度趋势纵轴 10000 以上由 `1w` 改为中文单位 `1万`。
- 分期管理页「删除」按钮高度 36px → 40px。
- 涉及文件：`src/views/Transactions.vue`、`Statistics.vue`、`Installments.vue`

## 2026-12-17 (v1.7)

### ✨ 功能优化

**流水页：默认「今天」在页首，未到期的分期不再顶在最上面**
- 分期创建时会一次性生成未来每一期的流水，之前按 `datetime DESC` 排序会把还没到期的分期（如本月 20 日、25 日）排到今天上面。
- 新排序：今天（含）之前按时间倒序在前，今天之后（未到期分期）统一挪到列表末尾、按时间正序；列表末尾加「未到期的分期」分隔条。
- 分页仍在排序之后切片，翻页顺序连续；新增 `src/utils/txOrder.js` 承载排序规则。
- 涉及文件：`src/utils/txOrder.js`（新增）、`src/api/transactions.js`、`src/views/Transactions.vue`

**记账页：支出 / 收入 改成真正的滑块，支持左右滑动切换**
- 选中态从「两格各自亮灭」改成一块会滑动的档块（`seg-thumb`），拖动时跟手、松手回弹/吸附。
- 在分段控件和金额显示整块区域左右滑动（拖过约 1/4 格或快速轻扫）即可切换支出/收入，纵向手势让给页面滚动；点击切换保持可用。
- 切换后仍会按原逻辑自动选中该类型上次使用的分类。
- 涉及文件：`src/views/Record.vue`

**分类管理页：新增搜索入口**
- 类型标签下方新增吸顶搜索框，按分类名称实时筛选：一级分类命中整组保留，二级分类命中只显示命中的子项。
- 搜索时隐藏排序箭头并禁用拖拽排序（避免对筛选后的子集做排序把真实顺序改乱）。
- 当前类型无结果时提示，并在另一个类型有匹配时给出「到收入/支出分类看看（N 个匹配）」一键切换。
- 涉及文件：`src/views/Categories.vue`

**弹窗按钮尺寸统一**
- 流水删除等确认弹窗：两个按钮改为等分整行宽度（原为 88px 最小宽居中，对话框一宽就显小）。
- 分类编辑页删除确认弹窗：按钮由 40px 高/14px 字号改为 48px 高/16px、等分整行。
- 分期管理页：删除按钮改为胶囊按钮，确认弹窗按钮 48px 高。
- 分类 / 账户表单页通用按钮：最小高度 40px → 46px、字号 14px → 15px。
- 涉及文件：`src/components/ConfirmDialog.vue`、`src/views/CategoriesForm.vue`、`src/views/AccountsForm.vue`、`src/views/Installments.vue`

### 🧪 测试

- 新增 `tests/tx-order.test.js`（20 条）：排序纯函数（今天边界、全部未来、脏数据）与列表接口（首条为今天、未来记录在末尾、分页拼起来顺序一致）。

## 2026-12-10 (v1.6)

### ✨ 功能优化

**流水页显示每日收支合计**
- 日期分隔线右侧新增当日「支 / 收」合计，金额过万自动换算成「万」，避免大额把一行撑变形。
- 合计由接口按整段筛选条件一次性算好（新增 `dailyStats`），翻页只加载了部分流水时也不会只算出半天的数；分类 / 关键词筛选时合计跟着一起过滤。
- 左侧日期在极窄屏可省略号截断，右侧金额固定不换行、数字等宽，金额变化时列宽不跳动。
- 删除一笔流水后，顶部「结余 / 收入 / 支出」和当日合计同步扣减（原来只删列表行，汇总会留着旧值）。
- 涉及文件：`src/views/Transactions.vue`、`src/api/transactions.js`

**月度趋势改成按记账周期分桶**
- 原来趋势图按自然月 `strftime('%Y-%m')` 分组，账期起始日设成 11 日的人看到的是「1 日 ~ 月底」，与流水页、财务概览的账期对不上。
- 现在按账期聚合：起始日 11 → 11/11 ~ 12/10 算一个点，横轴显示 `11/11`，提示框显示完整账期区间，标题旁标注「按账期 11日 ~ 次月10日」。
- 「本月」标记改为「本期」，用今天是否落在该账期区间来判断（旧逻辑用自然月匹配，账期跨月时永远标不出来）。
- 账期起始日为 1 时行为不变，仍按自然月。
- 新增 `src/utils/billingCycle.js` 统一账期计算；起始日 29~31 遇到短月收敛到当月最后一天，不会滚到下个月。
- 同步修正后端 `/statistics`（Docker / NAS 部署）的趋势分桶。
- 涉及文件：`src/utils/billingCycle.js`（新增）、`src/api/statistics.js`、`src/views/Statistics.vue`、`src/views/Transactions.vue`、`backend/routes/statistics.js`

### 🧪 测试

- 新增 `tests/billing-cycle.test.js`：37 条用例覆盖账期区间（含跨年、2 月 31 日收敛）、每日合计（分页 / 类型 / 关键词筛选）、趋势分桶。

## 2026-06-13 (v1.3)

### ✨ 新功能

**图标库全面升级**
- 替换 39 款新版 V9 扁平插画风格 SVG 图标，保留 32 款 AI 补充图标，共计 72 款全覆盖。
- 重绘航空为对称飞机、运动为足球、办公为键盘+鼠标。
- 修复外卖图标填充遮挡 Bug，修正 phone 图标名称为中文"电话"。
- 涉及文件：`src/utils/icons.js`

### 🎨 UI 优化

**流水列表布局**
- 图标去除灰色方框底，SVG 撑满容器（22px → 38px），更醒目。
- 账户名移至金额下方右对齐，避免大字体下分类+账户换行。
- 同日期交易合并显示日期分隔线（今天/昨天/MM月DD日 星期），时间精简为 HH:mm。
- 备注超出自动省略号截断。
- 日期分隔线使用中文星期（周二/周三…），时间精简为 HH:mm。
- 涉及文件：`src/views/Transactions.vue`

**分类管理**
- 二级分类图标放大（14px → 20px），pill 标签间距微调。
- 涉及文件：`src/views/Categories.vue`

**记账页 & 编辑页**
- 选择账户弹窗和触发行均添加图标显示。
- 数字键盘重新布局：运算符 `* / - +` 移至最左侧列，`0` 在 `2` 下、`.` 在 `3` 下、`C` 在 `1` 下。
- 日期选择器年份范围扩展为前后各 50 年。
- 涉及文件：`src/views/Record.vue`、`src/views/EditRecord.vue`

### 🐛 Bug 修复

**快速添加分类图标无效**
- 记账页/编辑页快速添加分类时硬编码了不存在的 `'star'` 图标 key，导致新增分类始终显示"其他"图标。
- 修复方案：改为 `'other'`，使用有效 key。
- 涉及文件：`src/views/Record.vue`、`src/views/EditRecord.vue`

## 2026-06-04 (v1.2)

### 🐛 Bug 修复

**弹窗遮罩层点击穿透**
- 点击分类/账户选择弹窗上方的空白遮罩区域时，点击会穿透到下层按钮触发意外操作。
- 修复方案：三个 overlay（分类选择、添加分类、账户选择）事件从 `@pointerdown.self.prevent` 改为 `@touchstart.self.prevent.stop`，在触摸链首端拦截，`preventDefault()` 阻断后续所有事件。
- 路由守卫扩展：EditRecord 页的分类弹窗导航到分类管理也被正确放行。
- 涉及文件：`src/views/Record.vue`、`src/router/index.js`

**编辑流水保存后跳转错误回归修复**
- 流水页编辑记录保存后跳转到设置页（TabBar 幽灵点击导致）。
- 修复方案：`EditRecord.vue` 中 `router.push('/transactions')` 改为 `router.replace('/transactions')`；`TabBar.vue` 添加 300ms 时间阈值守卫过滤 Capacitor WebView 幽灵点击。
- 涉及文件：`src/views/EditRecord.vue`、`src/components/TabBar.vue`

### ✨ 功能优化

**记账页分类选择器**
- 移除分类选择弹窗头部的 "+" 按钮。
- 修复齿轮图标按钮，正确跳转到分类管理页（`/categories?type=expense/income`）。
- 从分类管理返回时回到记账页（不影响设置→分类管理→返回设置的正常流程）。
- 涉及文件：`src/views/Record.vue`、`src/router/index.js`

### 🔧 表单返回行为修正
- `CategoriesForm.vue`：4 处 `router.back()` 改为 `router.replace({ path: '/categories', query: { type: form.type } })`，确保返回分类管理页时保留类型参数。
- `AccountsForm.vue`：4 处 `router.back()` 改为 `router.replace('/accounts')`。
- 使用 `replace` 而非 `push` 避免历史栈残留表单页。

### 📦 构建发布
- 版本号更新：`versionCode: 2 → 3`，`versionName: "1.1" → "1.2"`
- Release 包：`Goldwise-v1.2.apk` (~28MB)
- Git 提交：
  - `360bffa` - 修复编辑流水记录后跳转到设置页的幽灵点击问题
  - `f1677f6` - 记账页分类选择器优化（移除+号、修复齿轮导航）
  - `6995fa1` - 修复记账页/编辑页弹窗遮罩层点击穿透问题
  - `736580d` - 版本号更新为 1.2 (versionCode 3)
- 已推送至 Gitee

---

## 2026-06-02 (v1.1)

### 🐛 Bug 修复

**统计页记账周期联动**
- **轮盘月份显示问题**：统计页轮盘打开时默认显示真实月份，与记账周期显示的月份不一致。修复为打开时显示当前记账周期的月份。
- **饼图展示优化**：双列并排布局改为手风琴式展开/收起，点击一级分类在其下方展开二级分类，再次点击收起，点击其他一级分类自动收起已展开项。
- **结余/收入/支出统计**：修复 localDatabase.js 中统计聚合查询和分类统计查询对 `datetime BETWEEN ? AND ?` 的支持缺失。

**导航栏交互优化**
- **移除过时的半透明点击效果**：导航栏点击时的半透明方块效果改为现代按压缩放反馈（scale 0.96），并完全移除默认点击高亮。

### 🎨 UI 调整

- **饼图列表**：从双列布局改为手风琴式展开，添加展开箭头和滑入动画。
- **二级分类**：保持缩进和树状分支样式，更清晰地体现父子关系。

### 🔧 核心功能修复

**记账周期显示问题彻底修复**
- `localDatabase.js` 中添加两个关键处理器对 `datetime BETWEEN ? AND ?` 的支持：
  - 统计聚合查询处理器（用于计算结余/收入/支出）
  - 分类统计查询处理器（用于饼图数据）
- `request.js` 中将日期查询从 `>= & <` 统一改为 `BETWEEN`，在 JS 端计算截止日期+1天
- 记账周期模式下，流水列表、统计数据、饼图数据均正确按周期范围筛选

### 📦 构建发布

- 版本号更新：`versionCode: 1 → 2`，`versionName: "1.0" → "1.1"`
- Release 包：`app-release.apk` 构建并安装
- Git 提交：
  - `f676bda` - 修复统计页轮盘月份显示问题及饼图二级分类展示
  - `beef3a9` - 优化分类列表为手风琴式展开/收起
  - `9451f45` - 移除导航栏点击时的半透明方块效果，改为现代按压缩放
  - `09bd2ca` - 版本号更新为1.1 (versionCode 2)

---

## 2026-06-01

### 🐛 Bug 修复

**Android 触摸事件修复**
- **右边缘按钮被系统手势拦截**：流水页搜索按钮、统计页本月胶囊在 MIUI (HyperOS) 设备上触摸被系统返回手势拦截，导致短按触发返回而非打开对应功能。经 adb logcat 验证，MIUI 在手势层完全消耗右边缘触摸，不传递给任何 app view，`setSystemGestureExclusionRects`、`onBackPressed`、`onKeyListener` 等均无效。
  - 修复方案：将搜索按钮和本月胶囊移至页面左侧，规避手势拦截区域。

**Overlay 弹窗闪动修复**
- **统计页"本月"短按闪动**：`@click.self` 的 overlay 遮罩在 pointerdown 打开弹窗后，同一触摸序列的 click 事件命中 overlay 导致立即关闭。
  - 修复方案：全局 20 处 overlay 的 `@click.self` 改为 `@pointerdown.self.prevent`，阻止后续 click 事件产生。
  - 涉及文件：
    - `src/components/YearMonthWheel.vue`
    - `src/components/DateTimeWheel.vue`
    - `src/views/Transactions.vue`（5 处）
    - `src/views/Record.vue`（3 处）
    - `src/views/EditRecord.vue`（3 处）
    - `src/views/Categories.vue`
    - `src/views/CategoriesForm.vue`（3 处）
    - `src/views/AccountsForm.vue`（3 处）

**表单默认值修复**
- `AccountsForm.vue`、`CategoriesForm.vue` 中 `sort_order` 默认值从 `|| 0` 改为 `?? 0`，避免 `0` 被误判为 falsy。

**统计 SQL 查询修复**
- `request.js` 中统计查询的 `parent_category_id` 和 `account_id` 过滤条件缺陷修复。

### 🎨 UI 调整

- **统计页**：`财务概览` 与 `📅本月▼` 左对齐，与下方 `总收入` 等标签对齐。
- **流水页**：`🔍搜索` 置于左侧，`结余` 置于右侧。

### 🔧 Android 原生层

- `MainActivity.java`：添加 `setSystemGestureExclusionRects`（DecorView + CoordinatorLayout + WebView）和透明 guard view 触摸转发，对其他 Android ROM 的右边缘手势拦截有效。
- `activity_main.xml`：`CoordinatorLayout` 改为 `FrameLayout`，添加 `webview` id。

### 📦 构建

- 安装命令：`adb install -r app-debug.apk`
- 目标设备：Xiaomi 13T Pro (Android 15 / HyperOS)
