# 项目架构总览

> AI 助理 Dashboard —— Next.js 15 + React 19 个人 AI 助理仪表盘（待办 / 日程 / AI 对话三合一）。
> 本文档面向"快速熟悉项目"，与 [feature-map.md](./feature-map.md)（功能结构）配套阅读。

## 1. 项目定位

一个**AI 能直接操作数据**的个人助理仪表盘：用户在聊天中说出"帮我加个明天截止的待办"，AI 通过 Function Calling 直接写入数据库；待办与日程提供全套 CRUD 与日历周视图；仪表盘统计随 HTML 直出。核心价值在于手写 SSE 流式管道与 Function Calling 循环的完整实现（不依赖 Vercel AI SDK 黑盒）。

## 2. 技术栈

| 层次 | 技术 | 说明 |
|---|---|---|
| 框架 | Next.js 15 (App Router) + React 19 | RSC 与 CSR 各司其职 |
| 语言 | TypeScript (strict) | 全量类型覆盖 |
| 样式 | Tailwind CSS 4 | OKLCH 语义色板 + CSS 变量双主题 |
| ORM | Drizzle ORM + better-sqlite3 | SQL-ish 类型安全，WAL 模式；承诺"换 Postgres 仅改 driver" |
| 认证 | Auth.js v5 (next-auth) | JWT 会话策略，GitHub OAuth + 开发凭据登录 |
| 服务端状态 | TanStack Query v5 | 缓存即状态，乐观更新 |
| 虚拟列表 | TanStack Virtual | 长对话只渲染可视区 |
| 图表 | Recharts | dynamic 懒加载不占首屏 |
| AI | openai SDK（OpenAI 兼容网关） | DeepSeek / Qwen 等通过 BASE_URL 切换 |
| 校验 | zod | API 入参 + 环境变量双门禁 |
| 测试 | Vitest（58 用例，lib 覆盖 81%）+ Playwright（主链路 E2E） | |
| 工程化 | ESLint 9 / Prettier / Husky / lint-staged / commitlint | 提交即把关 |
| Markdown 渲染 | react-markdown + remark-gfm + rehype-highlight | 流式消息渲染 |

## 3. 系统架构图

```mermaid
flowchart LR
  subgraph Client["浏览器（CSR）"]
    UI["React 19 组件<br/>chat / todos / calendar"]
    TQ["TanStack Query<br/>缓存 + 乐观更新"]
    SSE["chat-stream.ts<br/>手写 SSE 分帧解析"]
    VIRT["TanStack Virtual<br/>长对话虚拟化"]
  end

  subgraph Server["Next.js 15 服务端"]
    MW["Edge Middleware<br/>会话保护（重定向 /login）"]
    RSC["RSC 页面<br/>概览统计 / 趋势 / 天气"]
    API["Route Handlers<br/>todos / events / chats CRUD"]
    CHAT["POST /api/chat<br/>SSE 流式管道"]
    FC["Function Calling 循环<br/>MAX_TOOL_ROUNDS=5 防死循环"]
    TOOL["executeTool<br/>zod 参数校验"]
  end

  LLM["OpenAI 兼容网关<br/>DeepSeek / Qwen"]
  DB[("SQLite<br/>Drizzle ORM · WAL")]
  WX["Open-Meteo 天气 API<br/>revalidate 30min"]

  UI --> TQ
  UI --> SSE
  UI --> VIRT
  TQ -- "REST fetch" --> MW
  SSE -- "fetch + ReadableStream" --> MW
  MW --> RSC
  MW --> API
  MW --> CHAT
  CHAT -- "流式补全" --> LLM
  CHAT --> FC --> TOOL
  RSC --> DB
  API --> DB
  TOOL --> DB
  RSC -- "服务端 fetch" --> WX
```

**一句话读懂**：三条数据通路 ——
1. **RSC 直出**：概览页统计/趋势 SQL 随 HTML 到达，无请求瀑布；
2. **CSR 交互**：待办/日程增删改走 Route Handlers + TanStack Query 乐观更新；
3. **SSE 流式**：聊天走 `/api/chat` 自定义事件协议，服务端执行工具循环后逐帧推送。

## 4. 目录结构（带注解）

```text
src/
├── middleware.ts                  # Edge 路由保护（只依赖无 Node 依赖的 auth.config）
├── app/
│   ├── layout.tsx                 # 根布局：字体 / metadata / Providers
│   ├── providers.tsx              # ThemeProvider + React Query Provider
│   ├── global-error.tsx           # 根级错误边界（三层 Boundary 之一）
│   ├── robots.ts / sitemap.ts / opengraph-image.tsx   # SEO
│   ├── (auth)/
│   │   └── login/page.tsx         # 登录页（开发登录 / GitHub OAuth）
│   ├── (dashboard)/               # 受保护路由组：共享侧边栏外壳
│   │   ├── layout.tsx             # 响应式三档布局（移动单栏/平板两栏/桌面三栏+AI Dock）
│   │   ├── page.tsx               # 概览：RSC 统计直出 + 趋势图 + 天气
│   │   ├── todos/page.tsx         # 待办列表（CSR + 乐观更新）
│   │   ├── calendar/page.tsx      # 日历周视图（事件 + 待办标记）
│   │   ├── chat/page.tsx          # AI 对话（force-dynamic，防静态烘焙降级态）
│   │   └── settings/page.tsx      # 设置（账户信息 / 退出登录）
│   └── api/
│       ├── auth/[...nextauth]/route.ts   # Auth.js 处理器
│       ├── chat/route.ts          # ★ SSE 流式管道 + Function Calling 循环
│       ├── todos/route.ts         # GET 列表 / POST 创建
│       ├── todos/[id]/route.ts    # PATCH 更新 / DELETE 删除
│       ├── todos/[id]/events/route.ts  # 某待办已安排的时段
│       ├── events/route.ts        # GET 区间查询（join 待办标题）/ POST 创建
│       ├── events/[id]/route.ts   # PATCH / DELETE
│       ├── chats/route.ts         # GET 会话列表 / POST 新建
│       └── chats/[id]/route.ts    # GET 会话+消息 / DELETE 会话
├── components/
│   ├── chat/                      # chat-client（主体）、chat-message、markdown
│   ├── todos/                     # todo-detail-dialog（详情编辑弹层 + 两步确认删除）
│   ├── calendar/                  # event-detail-dialog
│   ├── dashboard/                 # trend-chart（懒加载）、weather-card（RSC+缓存降级）
│   ├── layout/                    # sidebar、mobile-nav、ai-dock、page-placeholder
│   └── ui/                        # primitives（Button/Input/Textarea）、empty-state
├── db/
│   ├── index.ts                   # better-sqlite3 + Drizzle 单例（globalThis 防热重载泄漏）
│   └── schema.ts                  # 5 张表定义 + relations + 类型导出
├── hooks/
│   ├── use-todos.ts               # 待办域：查询 + 增删改 + 乐观更新 mutation
│   ├── use-events.ts              # 日程域：区间 queryKey + 乐观更新
│   └── use-chats.ts               # 会话域：列表 / 消息查询
├── lib/
│   ├── ai/
│   │   ├── openai.ts              # OpenAI 兼容客户端工厂（未配 key 返回 null 降级）
│   │   └── tools.ts               # ★ 工具定义（JSON Schema）+ executeTool 执行入口
│   ├── auth.ts                    # Auth.js 全量配置（providers + upsert 用户）
│   ├── auth.config.ts             # Edge 兼容基础配置（jwt/session callbacks）
│   ├── chat-stream.ts             # ★ 前端 SSE 解析器（buffer 拼帧 + 事件分发）
│   ├── api-utils.ts               # ApiError / requireUserId（防越权）/ 统一错误处理
│   ├── api-client.ts              # 前端 fetch 封装（ApiClientError）
│   ├── validators.ts              # zod 入参 schema（todos/events，AI 工具复用）
│   ├── env.ts                     # zod 环境变量门禁（启动即报错）
│   ├── dashboard-stats.ts         # 统计纯函数（本周口径 / 7 日趋势分桶）
│   ├── nav-items.ts               # 导航单一数据源
│   └── cn.ts                      # clsx + tailwind-merge
└── types/next-auth.d.ts           # session.user.id 类型扩展
```

配套目录：`drizzle/`（迁移 SQL）、`scripts/`（seed、bundle 分析、Lighthouse）、`e2e/`（Playwright 主链路）、`docs/`（六阶段总结 + 本文档）。

## 5. 分层架构

```mermaid
flowchart TB
  subgraph L1["表现层（app/ + components/）"]
    PAGES["RSC 页面：概览/设置（服务端取数）"]
    CSR["CSR 页面：待办/日历/聊天（交互）"]
  end
  subgraph L2["数据访问层（hooks/）"]
    HOOKS["use-todos / use-events / use-chats<br/>queryKey 约定 + 乐观更新"]
  end
  subgraph L3["基础设施层（lib/）"]
    APIC["api-client.ts 前端 fetch"]
    SSELIB["chat-stream.ts SSE 解析"]
    VAL["validators.ts zod schema"]
    APIU["api-utils.ts requireUserId/错误处理"]
    TOOLS["ai/tools.ts 工具执行"]
    ENV["env.ts 配置门禁"]
  end
  subgraph L4["数据层（db/ + app/api/）"]
    RH["Route Handlers（11 个端点）"]
    DRIZ["Drizzle ORM → SQLite (WAL)"]
  end

  CSR --> HOOKS --> APIC --> RH
  CSR --> SSELIB
  PAGES --> DRIZ
  RH --> VAL --> DRIZ
  RH --> APIU --> DRIZ
  RH --> TOOLS --> DRIZ
  ENV -. "启动校验" .-> RH
```

分层规则：
- **页面层**只决定"数据从哪来"（RSC 直出 or hooks 拉取），不含业务 SQL 细节（概览页的聚合查询是唯一例外，注释已说明取舍）；
- **hooks 层**是客户端唯一的数据入口，queryKey 命名与失效策略集中在这一层管理；
- **lib 层**全部为可单测的纯逻辑（这也是覆盖率只统计 `src/lib` 的原因）；
- **API 层**三件套固定：`requireUserId()` → `zod.parse()` → `db 操作` → `handleApiError()`。

## 6. 数据模型（ER 图）

```mermaid
erDiagram
    users ||--o{ todos : "1:N 拥有"
    users ||--o{ events : "1:N 拥有"
    users ||--o{ chats : "1:N 拥有"
    todos ||--o{ events : "1:N 关联时间块"
    chats ||--o{ messages : "1:N 包含"

    users {
        text id PK
        text email UK "登录唯一标识"
        text name
        text image
        integer created_at
    }
    todos {
        text id PK
        text user_id FK "cascade 删除"
        text title "≤200 字"
        text description
        text priority "low/medium/high"
        integer completed "boolean"
        integer due_date "timestamp_ms 可空"
        integer updated_at "代理『本周完成』口径"
    }
    events {
        text id PK
        text user_id FK
        text title
        integer start_at "复合索引 (user_id, start_at)"
        integer end_at
        text todo_id FK "待办删除时 set null 解关联"
    }
    chats {
        text id PK
        text user_id FK
        text title "首轮对话后 AI 自动生成"
        integer updated_at
    }
    messages {
        text id PK
        text chat_id FK "cascade 删除"
        text role "user/assistant/system/tool"
        text content "tool 消息存 JSON 结果"
        integer created_at
    }
```

要点：
- 所有业务表以 `userId` 外键 + 查询过滤实现数据隔离（防水平越权的第一道防线）；
- `events.todoId` 是唯一的跨实体关联：为待办安排时间块，待办删除时 `onDelete: 'set null'` 自动解关联；
- `messages.role` 含 `tool` 角色存工具执行结果 JSON，但重建模型上下文时会过滤掉（见 [chat/route.ts](../src/app/api/chat/route.ts) 第 148 行）；
- 已知口径妥协：「本周完成」以 `updatedAt` 代理 `completedAt`，Roadmap 已记录。

## 7. API 一览

| 端点 | 方法 | 说明 | 关键逻辑 |
|---|---|---|---|
| `/api/todos` | GET / POST | 列表 / 创建 | zod 校验，userId 过滤 |
| `/api/todos/[id]` | PATCH / DELETE | 更新 / 删除 | 归属校验后操作 |
| `/api/todos/[id]/events` | GET | 待办已安排时段 | join events |
| `/api/events` | GET / POST | 区间查询 / 创建 | GET 强制 userId + leftJoin 待办标题；POST 校验待办归属 |
| `/api/events/[id]` | PATCH / DELETE | 更新 / 删除 | todoId=null 表示解关联 |
| `/api/chats` | GET / POST | 会话列表 / 新建 | 按 updatedAt 排序 |
| `/api/chats/[id]` | GET / DELETE | 会话+消息 / 删除 | 级联删消息 |
| `/api/chat` | POST | ★ AI 流式对话 | SSE 协议 + Function Calling，`maxDuration=60` |

**统一响应约定**：成功直接返回 JSON；失败一律 `{ code, message }`（`handleApiError` 统一映射：ApiError→对应码，zod→400 首条信息，其余→500 不泄漏细节）。

**SSE 事件协议**（`data: {...}\n\n`）：

| type | 载荷 | 时机 |
|---|---|---|
| `chat` | `chatId` | 首条即发，客户端持久化会话 id |
| `delta` | `content` | 增量文本 |
| `tool` | `name, args, ok` | 工具执行完成（前端渲染工具卡片） |
| `done` | `title` | 结束（可能含自动生成的标题） |
| `error` | `message` | 出错，前端标记"生成中断 + 重试" |

## 8. 关键设计决策

| 决策 | 为什么 | 备选与取舍 |
|---|---|---|
| 手写 SSE 管道而非 Vercel AI SDK | 流式协议、工具循环、错误恢复是本项目最有价值的部分，黑盒后"可测可讲"消失 | AI SDK 适合快速交付，此处刻意手写 |
| SSE 而非 WebSocket | LLM 回复是单向推送，SSE 更简单、代理友好 | EventSource 只支持 GET，聊天需 POST body → 用 fetch + ReadableStream 手动解析 |
| Drizzle 而非 Prisma | 零代码生成、bundle 小、SQLite→Postgres 仅改 driver | Prisma 的 DSL + 生成步骤对此规模偏重 |
| TanStack Query 托管服务端状态，不引 Redux/Zustand | 缓存即状态；客户端 UI 状态用 React 内置足够 | 全局状态库只会增加样板代码 |
| Auth.js JWT + 手动 upsert 用户（不用 @auth/drizzle-adapter） | dev credentials 与 adapter 混用易踩坑；手动 upsert ~15 行完全透明 | JWT 策略不需要 sessions/accounts 死表 |
| Edge middleware 只导入 `auth.config.ts` | better-sqlite3 无法在 Edge 运行，auth.ts 必须与 middleware 隔离 | — |
| zod 环境变量门禁（`env.ts`） | 配置错误启动即报错，不拖到运行时 | 生产禁用开发默认 AUTH_SECRET（superRefine 强制） |
| 天气卡 30 分钟 revalidate 缓存 + 失败降级 | 第三方依赖只能锦上添花，不能成为页面故障点 | — |
| 聊天页 force-dynamic | 防静态烘焙导致的降级态问题 | — |

## 9. 安全设计

```mermaid
flowchart LR
  A["请求进入"] --> B["Edge Middleware<br/>未登录 → 重定向 /login"]
  B --> C["requireUserId()<br/>JWT 解码 + 用户存在性兜底（401）"]
  C --> D["zod schema.parse()<br/>入参校验（400）"]
  D --> E["查询强制 eq(userId) 过滤<br/>防水平越权"]
  E --> F["handleApiError<br/>500 不泄漏内部细节"]
```

- 所有数据查询强制带 `userId` 条件；关联待办创建时服务端校验待办归属（防越权挂链）；
- JWT 里的 userId 可能因数据库重建失效，`requireUserId` 按主键兜底查询给明确 401；
- 中间件 matcher 排除了 `opengraph-image`（爬虫不带 cookie，拦截会导致分享卡无图）。

## 10. 性能设计

| 手段 | 位置 | 效果 |
|---|---|---|
| RSC SQL 直出 | 概览页 5 个查询 Promise.all | 数据随 HTML 到达，无请求瀑布 |
| dynamic 懒加载 Markdown/highlight | 聊天路由 | First Load JS 269→175 kB（-35%） |
| TanStack Virtual 动态测量 | 聊天消息列表 | 长对话只渲染可视区 ±6 行 |
| 乐观更新 | todos/events 全部写操作 | UI 零延迟，失败回滚快照 |
| Suspense + 骨架等高占位 | 概览/列表页 | CLS = 0 |
| fetch revalidate 1800 | 天气卡 | 第三方调用量 -99% |

## 11. 测试与质量策略

```bash
pnpm test           # Vitest 58 用例（node 环境）
pnpm test:coverage  # lib 层覆盖率门槛 60%（写进 vitest.config.ts，实际 81%）
pnpm test:e2e       # 生产构建 + Playwright 主链路
```

- **单测只测逻辑密度高的 lib 层**：SSE 解析器（跨网络分片拼帧）、工具参数校验、统计纯函数、env 门禁；
- **E2E 只保主链路**：登录→建待办→AI 对话（网络层 mock SSE——mock 的是外部依赖，被测的是前端真实的流式解析管道）；
- 提交链路：Husky + lint-staged（eslint --fix + prettier）+ commitlint（conventional）。

## 12. 运行与环境变量

```bash
pnpm install
cp .env.example .env      # 开发登录零配置即可跑；可选配置 OPENAI_* 开启 AI
pnpm db:migrate && pnpm db:seed
pnpm dev                  # http://localhost:3000，点"开发登录"
```

| 变量 | 必填 | 说明 |
|---|---|---|
| `AUTH_SECRET` | 生产必填 | 会话签名密钥（生产禁用开发默认值） |
| `DATABASE_URL` | 否 | SQLite 路径，默认 `./data/app.db` |
| `AUTH_GITHUB_ID/SECRET` | 否 | 配置后显示 GitHub 登录入口 |
| `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL` | 否 | 未配置时聊天页展示配置引导（服务降级而非报错） |
| `ALLOW_DEV_LOGIN` | 否 | `=1` 允许生产构建使用开发登录（E2E/预览专用） |

## 13. 熟悉项目的推荐阅读顺序

1. 本文档建立全局认知；
2. [feature-map.md](./feature-map.md) 看功能结构与核心流程时序；
3. 按数据流走读代码：[schema.ts](../src/db/schema.ts) → [todos/route.ts](../src/app/api/todos/route.ts) → [use-todos.ts](../src/hooks/use-todos.ts) → [todos/page.tsx](../src/app/(dashboard)/todos/page.tsx)（理解一条完整 CRUD 链路）；
4. 攻坚两个最有含金量的文件：[api/chat/route.ts](../src/app/api/chat/route.ts)（服务端流式+工具循环）与 [chat-stream.ts](../src/lib/chat-stream.ts)（客户端分帧解析）；
5. 六份阶段总结（[docs/](.)）记录了每个决策的"为什么 / 好处 / 备选"。
