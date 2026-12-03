# 阶段 6：打磨上线 总结

> 对应计划：[02-ai-assistant-dashboard-detailed-plan.md](file:///d:/web/ai-assistant-dashboard/02-ai-assistant-dashboard-detailed-plan.md) 阶段六
> 完成日期：2026-11-30
> 实际用时：1 天（计划 2~3 周；前五阶段已覆盖大部分工程实践，本阶段聚焦测试/文档/上线准备）

## 1. 关键步骤回顾

| 步骤 | 计划内容 | 实际完成情况 | 与计划差异及原因 |
|---|---|---|---|
| 6.1 Playwright E2E | 主链路（登录→建待办→AI 对话），mock SSE，CI headless | ✅ 2 用例全过（9.1s），mock SSE 在 Playwright 网络层拦截 | AI 段改用 route 拦截而非"录制 SSE"——合成帧更可控；**顺带抓出并修复 2 个真实 bug**（见踩坑 1/2） |
| 6.2 Vitest 单测 | 60%+ 覆盖率，纯函数优先 | ✅ 58 用例；行 81%/分支 61.6%/函数 86.7%，60% 门槛写进配置 | 计划提到测核心 hooks，实际不做——hooks 测试需 jsdom+Query wrapper，投入产出比低（与"快照测试价值低"同一逻辑） |
| 6.3 README | GIF + 简介 + 选型 + 架构 + 性能表 + 运行指南 | ✅ 全部就位（GIF 为占位，待部署后录制） | 无 |
| 6.4 Vercel+Neon 部署 | 接 Neon、线上 Lighthouse 复核、录 GIF | ⚠️ **准备就绪，实际部署待执行**：`maxDuration=60` 已加、Neon 迁移步骤已核实（见第 6 节清单） | 需用户 Vercel/Neon/GitHub 账号配合，无法单人闭环 |
| 6.5 收尾 | 自查清单 + tag v1.0.0 | ✅ 本文档第 5 节后附自查清单 + `v1.0.0` tag | 无 |

## 2. 知识点清单

- **Playwright E2E**：
  - 知识点 1：`webServer.env` 只注入测试进程（隔离 e2e.db / 假 OPENAI key / ALLOW_DEV_LOGIN），不污染开发环境（[playwright.config.ts](file:///d:/web/ai-assistant-dashboard/playwright.config.ts)）
  - 知识点 2：`globalSetup` 重建独立 SQLite 库（含 WAL/SHM 附属文件清理）（[e2e/global-setup.ts](file:///d:/web/ai-assistant-dashboard/e2e/global-setup.ts)）
  - 知识点 3：`page.route` 网络层拦截 = mock 外部依赖而非被测代码，前端 `chat-stream.ts` 解析管道被真实执行
- **Vitest**：
  - 知识点 1：SSE 客户端测试用 ReadableStream 构造响应，可精确控制"网络分片"切法（[chat-stream.test.ts](file:///d:/web/ai-assistant-dashboard/src/lib/chat-stream.test.ts)）
  - 知识点 2：模块级副作用（`serverEnv` 在 import 时 parse）用 `vi.resetModules + vi.stubEnv + 动态 import` 测试（[env.test.ts](file:///d:/web/ai-assistant-dashboard/src/lib/env.test.ts)）
  - 知识点 3：drizzle 链式调用用最小 thenable mock（任意链尾 await 均返回 rows）（[tools.test.ts](file:///d:/web/ai-assistant-dashboard/src/lib/ai/tools.test.ts)）
  - 知识点 4：覆盖率门槛（含 branches）写进 `vitest.config.ts`，跑覆盖率即自动把关
- **Next.js 部署适配**：
  - 知识点 1：SSE 路由在 Vercel Serverless 默认 10s 超时，`export const maxDuration = 60` 显式放宽（[route.ts](file:///d:/web/ai-assistant-dashboard/src/app/api/chat/route.ts)）
  - 知识点 2：依赖运行时 env 的页面不能静态预渲染（`force-dynamic`）——见踩坑 2
- **E2E 与受控组件**：React 受控 checkbox 状态异步变更，`check()` 的即时校验会竞态失败，用 `click()` + `expect(...).toBeChecked()` 自动重试

## 3. 面试重点问答（至少 5 组）

### Q1：E2E 只测一条主链路，覆盖这么少有意义吗？
**答**：E2E 的价值不在覆盖率而在"关键旅程永远不坏"。登录、建待办、AI 对话是产品存在的理由，这三步挂了项目等于零；其余页面由单测（逻辑）+ TypeScript（契约）+ 手动验收覆盖。全覆盖 E2E 的维护成本随 UI 迭代指数增长，脆弱断言比没有断言更糟（狼来了效应）。本次就证明了价值：主链路 E2E 上线第一天抓出两个单测根本测不到的真实 bug（流式消息被误删、静态化烘焙了错误 UI）。
**追问预备**：追问"CI 怎么跑"——`pnpm test:e2e` 内含 `next build`，Playwright webServer 自动拉起 `next start` 并注入测试 env，CI 中 `reuseExistingServer: false` 保证隔离；追问"trace 干什么用"——失败时 `retain-on-failure` 保留操作回放，`playwright show-trace` 可逐步还原。

### Q2：流式 AI 输出怎么测试？mock 到什么粒度？
**答**：分两层。E2E 层在 Playwright `page.route` 拦截 `/api/chat`，返回与真实协议一致的合成 SSE 帧（chat/delta/tool/done）+ mock 消息历史接口——前端真实的 `chat-stream.ts` 分帧解析、状态机、虚拟列表渲染都被执行，mock 的只是"AI 这个外部依赖"；单测层直接测 `streamChat`，用 ReadableStream 控制分片时机，专测 E2E 不好覆盖的协议边界：半帧跨网络分片、坏 JSON 帧容错、error 事件终止语义、非 2xx 降级文案。原则：**mock 边界，不 mock 实现**。
**追问预备**：追问"真实 AI 输出不确定怎么断言"——断言结构不断言内容（工具卡片出现了、消息条数、会话 id 回传），文本断言只针对 mock 注入的固定内容。

### Q3：单测为什么只测 lib 层？覆盖率数字怎么看待？
**答**：lib 层是逻辑密度最高的地方：SSE 解析器的 buffer 状态机、zod 校验规则、工具参数归一化、env 启动门禁——这些都是"改一行坏一片"的高危区，单位测试成本产出比最高。组件层是声明式 UI，快照测试只会把重构变成假警报；hooks 的行为已经通过 E2E 的真实交互链路覆盖。覆盖率 81%（行）是结果不是目标——门槛设在 60% 且把 branches 也算进去，防止"只测 happy path 刷分"。
**追问预备**：追问"auth.ts 为什么 0%"——它胶合 NextAuth + better-sqlite3，属于集成测试范畴，mock 成本超过收益，列入遗留；追问"为什么 Vitest 不用 Jest"——与 Vite 同源转换管线，TS/ESM 零配置，API 兼容 Jest 大部分心智。

### Q4：SQLite 本地说"换 Postgres 只改 driver"，验证过吗？
**答**：核实过涉及面，结论要诚实：**查询层**的 drizzle 调用（select/where/orderBy/insert）完全方言无关，是真"仅改 driver"；**schema 层**需要一次性映射——`sqliteTable`→`pgTable`、`integer timestamp_ms`→`timestamp({ withTimezone: true })`、`integer boolean`→`boolean`、`$defaultFn(()=>new Date())`→`defaultNow()`，再加 `drizzle.config.ts` 的 `dialect` 切换和迁移重生成。即"查询零改动 + schema 一次性翻译 + driver 一行"，比 Prisma 的整条 pipeline 迁移轻得多，但"零改动"是不存在的，面试里主动说出这一点比吹"一键切换"可信。
**追问预备**：追问"生产选哪个 driver"——Vercel + Neon 组合用 `@neondatabase/serverless`（HTTP/WebSocket 协议，无长连接，适配 Serverless）或 `postgres-js`（Node 常驻时更优）；追问"SQLite 生产能用吗"——单机小流量 WAL 模式完全够（本项目开发库即 WAL），瓶颈在多实例共享文件系统。

### Q5：SSE 流式对话部署到 Vercel 有什么坑？
**答**：三个。①Serverless 函数默认超时 10s，多轮 Function Calling（最多 5 轮 LLM 调用）必然超——`export const maxDuration = 60` 显式声明（Hobby 上限 60s）；②SSE 响应不能被缓冲——`Cache-Control: no-cache, no-transform` 头已有，`no-transform` 防代理压缩改写流；③Function 冷启动叠加 OpenAI 首字节延迟，前端要有"思考中"占位与中断重试（AbortController + error 事件标记）。若超时仍不够，备选是把 `/api/chat` 放 Edge Runtime（但 better-sqlite3 不能上 Edge，需要连 Postgres）——这也是数据库迁移的另一个理由。
**追问预备**：追问"为什么不用 WebSocket"——Vercel Serverless 无长连接支持，SSE 走 HTTP 是无状态函数里唯一顺路的方案；追问"多实例下流会断吗"——流绑定在处理该请求的函数实例上，函数超时即断，前端已有中断标记 + 重填消息的降级。

### Q6：这次 E2E 抓到的 bug 能讲讲吗？
**答**：最有价值的一个：聊天页清空本地流式消息的逻辑写在 `useEffect([activeChatId])` 里，而服务端首条 SSE 事件 `chat` 会 `setActiveChatId`——同一个 effect 被意外触发，正在打字的消息瞬间消失。之前一直没发现是因为本地 AI 网关 404，聊天从未真正跑通过；E2E 的 mock 让流式全链路第一次完整执行，立刻暴露。修复是把"清空"绑定到用户主动动作（切换/新建/删除会话）而非状态依赖，并在 `done` 后等历史 refetch 完成再清本地副本防重复。教训：**副作用不要挂在"既被用户操作又被程序赋值"的状态上**，用语义入口（事件处理器）而不是数据观察（effect）表达意图。

## 4. 踩坑与解决记录

| 问题 | 现象 | 根因 | 解决方案 | 教训 |
|---|---|---|---|---|
| E2E 抓出真实 bug：首轮对话消息消失 | 助手消息渲染后瞬间清空 | `useEffect([activeChatId])` 在服务端回传 chatId 时误删 display | 清空逻辑移到用户主动切换/新建/删除的处理器里；done 后 refetch 完成再清本地副本 | 副作用挂在共享状态上的隐式触发链路，只有端到端执行才能暴露 |
| 聊天页 E2E 看到降级态 | 注入假 key 后仍渲染"AI 未启用" | `/chat` 被静态预渲染，构建期（无 key）的降级 UI 烘焙进 HTML | 加 `export const dynamic = 'force-dynamic'` | 依赖运行时 env 的 UI 不能交给构建期静态化 |
| Playwright `check()` 失败 | 点击 checkbox 后报"did not change state" | 受控组件状态经 TanStack Query 异步变更，`check()` 点击后立即校验有竞态 | 改 `click()` + `toBeChecked()`（断言自动重试 10s） | 对异步受控组件：动作与验证分离，让 expect 的重试兜底 |
| 分支覆盖率 47% 不达 60 门槛 | lines 66% 通过但 branches 挂 | `api-client`/`auth.config`/`ai/openai` 三个零覆盖文件分支多 | 补三个纯函数测试文件，分支 47.2%→61.6% | 覆盖率门槛必须含 branches，否则容易靠 happy path 刷过 |
| env 测试 stub 空字符串报错 | `AUTH_GITHUB_SECRET=''` 触发 min(1) 校验失败 | `vi.stubEnv('K','')` 是"设为空串"不是"删除" | `vi.stubEnv('K', undefined)` 才是从环境删除该键 | stub 语义要精确：present-but-empty ≠ absent |
| zod 错误回传给模型是 JSON 串 | 工具失败结果 `error` 是 JSON 数组字符串 | `executeTool` catch 直接取 `err.message`，ZodError 的 message 是序列化数组 | 提取 `issues[0].message`（与 api-utils 同口径） | 面向 LLM 的错误消息必须是人话——模型要拿它向用户解释 |

## 5. 量化数据

- **单测**：58 用例 / 10 文件全过，3.4s；lib 层覆盖率 行 81.02% / 分支 61.6% / 函数 86.66%（门槛 60% 写进配置）
- **E2E**：2 用例（未登录重定向 + 主链路）9.1s，生产构建 + `next start` 环境执行
- **README**：6 大板块（GIF 占位/亮点/选型/架构 mermaid/性能表/运行指南），选型论述全部溯源到五份阶段总结
- **构建验证链**：format → lint（0 error 0 warning）→ tsc --noEmit → build 全绿
- **本阶段 commit**：7 个（见第 7 节），全程 Conventional Commits

### 含金量自查清单（对照 [01-plan](file:///d:/web/ai-assistant-dashboard/01-ai-assistant-dashboard-plan.md) §5）

| 项目 | 要求 | 状态 |
|---|---|---|
| TypeScript | strict 无 any | ✅ tsc --noEmit 通过（含 noUncheckedIndexedAccess 等 4 项增强） |
| 响应式 | 375/768/1440 三档 | ✅ 阶段一浏览器实测 |
| 深色模式 | 全组件无闪烁 | ✅ next-themes class 策略 |
| 错误边界 | 根级+路由级+AI 面板级 | ✅ 三层结构 |
| 加载状态 | 异步操作有反馈 | ✅ 骨架 + isPending + toast |
| 空状态 | 首次使用引导 | ✅ EmptyState，清库可验证 |
| 骨架屏 | 路由级 fallback | ✅ 三个路由 loading.tsx |
| 性能优化 | Lighthouse ≥ 90 | ✅ 本地 Perf 99 / a11y 100（对比表见 README） |
| SEO | metadata + OG + sitemap | ✅ 阶段五交付（私有页刻意 Disallow 已归因） |
| README | 截图 + 选型 + 性能对比 | ✅ 他人 5 分钟可跑通（零配置 dev 登录） |
| 在线 Demo | Vercel 可访问 | ⚠️ **待部署**（准备就绪，见第 6 节） |
| Git 记录 | Conventional Commits | ✅ 全程规范（husky+commitlint 强制），约 30 commits |

## 6. 遗留问题 / 部署执行清单（待用户账号配合）

**Vercel + Neon 部署步骤（准备就绪，按序执行）**：
- [ ] Neon 建免费 Project，取连接串（pooled）
- [ ] schema 方言翻译：`sqliteTable`→`pgTable`、`timestamp_ms`→`timestamp{withTimezone}`、`integer boolean`→`boolean`、`$defaultFn`→`defaultNow()`；`drizzle.config.ts` `dialect:'postgresql'`；`pnpm db:generate` 重生成迁移
- [ ] `src/db/index.ts` 换 `@neondatabase/serverless`（或 postgres-js）driver + `drizzle-orm/neon-http`；删除 WAL pragma
- [ ] `.env`：`DATABASE_URL=postgres://...`；Vercel 项目配 `AUTH_SECRET`（强随机）、`APP_URL`、`AUTH_GITHUB_*`、`OPENAI_*`
- [ ] GitHub OAuth App 回调加 `https://<domain>/api/auth/callback/github`
- [ ] 部署后线上 Lighthouse 复测（复用 `scripts/lh-run.mjs`），补齐"线上 vs 本地"对比，闭环阶段五遗留
- [ ] 录制 30s 演示 GIF（Playwright 录制脚本即可），替换 README 占位，补在线 Demo URL

**技术债**：
- [ ] `auth.ts`（NextAuth+db 胶合层）0% 覆盖，属集成测试范畴
- [ ] 聊天会话侧栏列表、`completedAt` 字段、天气城市配置（README Roadmap）
- [ ] Turbopack 产物比 webpack 大约 30%，持续观察

## 7. 本阶段 commit 索引

- `0dab091` `test(e2e): add Playwright main journey with mocked SSE streaming` — E2E 基建 + 主链路用例
- `3f2d057` `fix(chat): allow runtime env chat rendering and fix display reset on chatId` — 修复流式消息误删 + force-dynamic
- `e5bc284` `fix(ai): return first zod issue message instead of json dump in tool errors` — 工具错误消息人话化
- `cd4deb2` `test(unit): add vitest suite for lib layer with 60% coverage gate` — 58 用例 + 覆盖率门槛
- `36cb7ca` `docs: add resume-grade README with tech rationale and metrics` — 简历级 README
- `310fad0` `feat(deploy): declare sse maxDuration and allow underscore placeholder args` — Vercel 超时适配
- （本文档）`docs: add phase-6 polish release summary` — 阶段六总结
