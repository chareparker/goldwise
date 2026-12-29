# 测试指南

## 运行

```bash
npm test              # 全部：core + integration + voice-parser + data-safety + e2e
npm run test:core     # 数据库 / API 层
npm run test:integration
npm run test:voice    # 语音解析（纯函数）
npm run test:safety   # 数据安全：损坏兜底、配额满、写入失败回滚
npm run test:e2e      # Playwright，自动拉起 dev server
```

E2E 首次运行前需要装浏览器：`npx playwright install chromium`。

## 目录

```
tests/
├── run-all-tests.js        # 总入口，按顺序跑下面 4 个 node 套件 + e2e
├── env.js                  # Node 环境垫片（见下）
├── core-functions-test.js  # 核心功能：CRUD、余额、边界条件
├── integration-test.js     # 集成：跨模块流程
├── voice-parser.test.js    # 语音解析单元测试
├── data-safety.test.js     # 数据安全：损坏兜底、备份写不出去、写入失败回滚
└── e2e-tests.spec.js       # 浏览器端到端（Playwright）
```

## 两类测试的差别

**Node 套件**（前三个）跑的是 `src/` 里的真实代码，包括 `localDatabase.js`
这个 1600 行的伪 SQL 层。落盘走 `src/utils/dbStorage.js`：优先 IndexedDB，
开不了才回退 localStorage。Node 里没有 `indexedDB`，所以 Node 套件跑的**就是那条
localStorage 回退路径**（配额拦截、写失败回滚都在那里）；IndexedDB 主路径由 E2E 覆盖。

浏览器里 `localStorage` 是内置的，Node 里没有，所以 `tests/env.js` 在最前面垫了一个
内存版 `localStorage` 和 `window`。**每个套件的第一行必须是 `import './env.js'`**，
且要在 import 任何 `src/` 模块之前。

数据只存在于进程内存里，跑完即丢，不会碰你浏览器里的真实账本。

**E2E 套件**跑的是真实页面，靠 `playwright.config.js` 的 `webServer`
自动拉起 `npm run dev`（端口 15173）。baseURL 配好后用例里写相对路径即可，
但应用用的是 hash 路由，所以要写 `/#/record` 而不是 `/record`。

## 写用例时的坑

- **底部 TabBar 有 300ms 幽灵点击拦截**：路由刚变完的 300ms 内点 tab 会被丢弃。
  点之前 `await page.waitForTimeout(350)`。
- **不能用「列表可见」判断页面就绪**：没有流水时列表高度为 0，
  Playwright 会判成 hidden。改用 `page.waitForFunction` 等 `window.localDB.initialized`。
- **记流水不会自动改账户余额**，这是当前设计，`core-functions-test.js`
  里有三条用例把这个约定固化住了，改行为时它们会红。

## 产物

Playwright 的输出全在 `test-results/` 和 `playwright-report/`，已在
`.gitignore` 里，不要提交。

## 故障排查

| 现象 | 原因 |
|------|------|
| `Executable doesn't exist` | 没装浏览器，跑 `npx playwright install chromium` |
| `ERR_MODULE_NOT_FOUND` | Node ESM 要求写全扩展名，`./foo` 要写成 `./foo.js` |
| E2E 全部超时 | dev server 没起来，或端口不是 15173 |
| 用例串数据 | 忘了在 `beforeEach` 里清库。清库要用 `dbStorage.removeRaw()`，别去写死 `localStorage` / IndexedDB 的 key —— 存储位置改过一次，写死 key 的地方已经静默失效过一轮 |
