# AI 助理 Dashboard

> Next.js 15 + React 19 个人 AI 助理仪表盘：待办 / 日程 / AI 对话三合一，AI 可通过 Function Calling 直接操作你的数据。

<p align="center">
  <img src="docs/demo.gif" alt="30 秒演示" width="720">
  <em>（演示 GIF 占位：部署后用 Playwright 脚本录制登录 → 建待办 → AI 创建待办 → 深色模式主链路）</em>
</p>

**在线 Demo**：_待部署 Vercel 后填写_ · **测试账号**：开发登录免凭据（见 [本地运行](#本地运行)）

## 项目亮点

- **AI 能操作数据，不只是聊天**：流式 Function Calling 管道，AI 可调用 `create_todo` / `list_events` / `summarize_week` 三个工具直接读写用户数据，工具执行过程以卡片可视化
- **SSE 流式对话全手写**：不用 Vercel AI SDK 黑盒，自定义事件协议（`chat/delta/tool/done/error`）+ ReadableStream 管道，前端手写 SSE 分帧解析器
- **RSC 与 CSR 各司其职**：统计聚合 SQL 随 HTML 直出（无请求瀑布），交互区交给 TanStack Query 乐观更新
- **性能有数据**：聊天路由 First Load JS 269→175 kB（-35%）、Lighthouse a11y 92→100、CLS 0、LCP ~760 ms（本地）
- **质量有兜底**：Vitest 58 用例（lib 层行覆盖 81%，60% 门槛写进配置）+ Playwright E2E 主链路（登录→建待办→AI 对话，mock SSE）

## 功能

| 模块 | 能力 |
|---|---|
| 概览 | 4 统计卡（RSC 聚合直出）、7 日完成趋势（Recharts 懒加载）、Open-Meteo 天气（缓存 + 降级） |
| 待办 / 日程 | 全套 CRUD、优先级、截止日期、乐观更新、空状态/骨架屏 |
| AI 对话 | SSE 流式渲染（Markdown + 代码高亮 + 打字光标）、多会话、标题自动生成、语境感知（当前待办/日程注入提示词）、虚拟列表长对话 |
| 工程化 | TS strict、ESLint/Prettier/Husky/commitlint、zod 环境变量门禁、三层 Error Boundary、深色模式 |

## 技术栈

Next.js 15 (App Router) · React 19 · TypeScript strict · Tailwind CSS 4 · Drizzle ORM + SQLite · Auth.js v5 · TanStack Query · TanStack Virtual · Recharts · Vitest · Playwright

## 技术选型说明

> 每一条选型都有"为什么 / 好处 / 备选对比"的完整论述，出处见 [docs](docs/) 六份阶段总结。

**RSC vs CSR：数据归 RSC，交互归 CSR**
统计卡、趋势、天气在 Server Component 内 SQL 直出，数据随 HTML 到达，消灭客户端请求瀑布；待办/日程的增删改是高频交互，用 TanStack Query 的乐观更新 + 缓存失效。分界标准：**首屏读多写少 → RSC；用户高频操作 → CSR**。

**SSE vs WebSocket**
LLM 回复是单向流式推送，SSE 足够且更简单：HTTP/1.1 长连接、自动重连、代理友好。WebSocket 的双向能力在这个场景是浪费，还要额外处理协议升级。不用 `EventSource` 的原因：它只支持 GET，而聊天需要 POST body——所以用 `fetch` + `ReadableStream` 手动解析 SSE 帧（跨网络分片的 buffer 拼接有单测覆盖）。

**Drizzle vs Prisma**
Drizzle 是 SQL-ish 类型安全 ORM，零代码生成、bundle 极小、对 SQLite/边缘运行时更友好。承诺过"SQLite→Postgres 仅改 driver"，在 [Vercel + Neon 部署](#部署)中验证。Prisma 的 schema DSL + 生成步骤对这种规模的项目偏重。

**为什么不用 Redux / Zustand**
服务端数据的增删改查由 TanStack Query 托管（缓存即状态），客户端 UI 状态用 React 内置 state 足够——引入全局状态库只会增加样板代码。

**Auth.js v5 + 手动 upsert（不用 @auth/drizzle-adapter）**
dev credentials 登录与 adapter 混用行为易踩坑，手动 upsert 仅 ~15 行且逻辑完全透明。JWT 会话策略因此不需要 sessions/accounts 死表。Edge middleware 只导入无 Node 依赖的 `auth.config`（better-sqlite3 无法在 Edge 运行）。

**手写管道 vs Vercel AI SDK**
AI SDK 适合快速交付，但黑盒了流式协议、工具循环与错误恢复——这些恰恰是这个项目最有面试价值的部分。手写后：事件协议、MAX_TOOL_ROUNDS 防死循环、中断标记 + 重试都是自己的代码，可测可讲。

**其他**：Tailwind 4（OKLCH 语义色板 + CSS 变量双主题）、next-themes（class 策略防 FOUC）、Recharts（声明式 SVG 图表，dynamic 懒加载不占首屏）、zod（API 入参 + env 双门禁，配置错误启动即报错）。

## 架构

```mermaid
flowchart LR
  subgraph Client
    UI[React 19 UI] --> TQ[TanStack Query]
    UI --> SSE["chat-stream.ts<br/>SSE 分帧解析"]
    UI --> VIRT[TanStack Virtual<br/>长对话虚拟化]
  end

  subgraph Server["Next.js 15 (App Router)"]
    MW[Edge Middleware<br/>会话保护] --> RSC[RSC 页面<br/>stats/trend/weather]
    MW --> API[Route Handlers<br/>todos/events/chats CRUD]
    MW --> CHAT["/api/chat<br/>SSE 管道"]
    CHAT --> OAI["OpenAI 兼容网关<br/>DeepSeek / Qwen"]
    CHAT --> FC["Function Calling 循环<br/>≤5 轮防死循环"]
    FC --> TOOL[executeTool<br/>zod 校验]
  end

  TQ --> API
  SSE --> CHAT
  RSC --> DB[(Drizzle + SQLite)]
  API --> DB
  TOOL --> DB
```

## 性能对比（阶段五 Lighthouse 冲刺，本地生产构建，移动模拟）

| 指标 | 优化前 | 优化后 | 手段 |
|---|---|---|---|
| /chat First Load JS | 269 kB | **175 kB（-35%）** | Markdown/highlight.js dynamic 拆分 |
| /chat 路由体积 | 110 kB | 16.8 kB（-85%） | 同上 |
| /login Accessibility | 92 | **100** | 对比度修复 + main 地标 |
| CLS（三页面） | — | **0** | 骨架等高占位 |
| LCP（本地移动模拟） | — | ~760 ms | RSC 直出，无请求瀑布 |
| /chat 长对话 | 全量渲染 | 仅可视区 ±6 行 | TanStack Virtual 动态测量 |

完整数据与逐项归因：[phase-5 总结](docs/phase-5-performance-seo-summary.md)。

## 测试

```bash
pnpm test           # Vitest 单测（58 用例，lib 层行覆盖 81%）
pnpm test:coverage  # 单测 + 覆盖率（60% 门槛写进 vitest.config.ts）
pnpm test:e2e       # 生产构建 + Playwright 主链路（登录→建待办→AI 对话 mock SSE）
```

分层策略：**单测只测逻辑密度高的 lib 层**（SSE 解析器、工具参数校验、统计纯函数、env 门禁），组件快照测试价值低不做；**E2E 只保主链路**，AI 段在 Playwright 网络层 mock SSE——mock 的是外部依赖，被测的是前端真实的流式解析管道。"如何测试流式/不确定输出"的完整论述见 [phase-6 总结](docs/phase-6-polish-release-summary.md)。

## 本地运行

```bash
pnpm install
cp .env.example .env      # 开发登录零配置即可跑；可选配置 OPENAI_* 开启 AI
pnpm db:migrate && pnpm db:seed
pnpm dev                  # http://localhost:3000，点"开发登录"
```

环境变量（全量说明见 `.env.example`）：

| 变量 | 必填 | 说明 |
|---|---|---|
| `AUTH_SECRET` | 生产必填 | 会话签名密钥（生产禁用开发默认值，启动即校验） |
| `DATABASE_URL` | 否 | SQLite 路径，默认 `./data/app.db` |
| `AUTH_GITHUB_ID/SECRET` | 否 | 配置后显示 GitHub 登录入口 |
| `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL` | 否 | OpenAI 兼容网关（DeepSeek/Qwen），缺省时聊天页展示配置引导 |
| `ALLOW_DEV_LOGIN` | 否 | `=1` 允许生产构建使用开发登录（E2E/预览专用） |

## 部署

Vercel + Neon Postgres（验证 Drizzle "仅改 driver" 的迁移承诺）——部署步骤与线上 Lighthouse 复测见 [phase-6 总结](docs/phase-6-polish-release-summary.md)。

## 文档

| 阶段 | 总结文档 |
|---|---|
| 1 工程化基建 | [phase-1-engineering-summary](docs/phase-1-engineering-summary.md) |
| 2 数据层与 CRUD | [phase-2-data-layer-summary](docs/phase-2-data-layer-summary.md) |
| 3 AI 能力（SSE / Function Calling） | [phase-3-ai-capability-summary](docs/phase-3-ai-capability-summary.md) |
| 4 仪表盘与可视化 | [phase-4-dashboard-summary](docs/phase-4-dashboard-summary.md) |
| 5 性能与 SEO 冲刺 | [phase-5-performance-seo-summary](docs/phase-5-performance-seo-summary.md) |
| 6 打磨上线 | [phase-6-polish-release-summary](docs/phase-6-polish-release-summary.md) |

每份文档含：关键步骤回顾、知识点清单、面试重点问答（≥5 组/阶段）、踩坑与解决、量化数据、遗留问题。

## Roadmap

- [ ] 聊天会话侧栏列表（现为下拉选择器）
- [ ] `completedAt` 独立字段（现以 `updatedAt` 代理"本周完成"口径）
- [ ] 天气城市可配置（现固定）
- [ ] AI 工具扩展：创建日程、更新待办

## License

MIT
