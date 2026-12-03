# 功能结构图与模块详解

> 与 [architecture-overview.md](./architecture-overview.md)（架构总览）配套阅读。本文档聚焦"系统能做什么、每个功能怎么运转"。

## 1. 功能结构总图

```mermaid
flowchart TD
  ROOT["AI 助理 Dashboard"]

  ROOT --> AUTH["🔐 认证模块"]
  ROOT --> DASH["📊 概览仪表盘"]
  ROOT --> TODO["✅ 待办管理"]
  ROOT --> CAL["📅 日程日历"]
  ROOT --> CHAT["🤖 AI 对话"]
  ROOT --> SET["⚙️ 设置"]

  AUTH --> A1["开发登录<br/>（零配置凭据）"]
  AUTH --> A2["GitHub OAuth<br/>（可选配置）"]
  AUTH --> A3["Edge Middleware 路由保护"]

  DASH --> D1["4 统计卡<br/>本周完成/待办/累计完成/AI交互"]
  DASH --> D2["近 7 日完成趋势<br/>（Recharts 懒加载）"]
  DASH --> D3["天气卡片<br/>（Open-Meteo，30min 缓存+降级）"]

  TODO --> T1["新建待办<br/>标题/优先级/截止日期"]
  TODO --> T2["勾选完成<br/>（乐观更新）"]
  TODO --> T3["详情编辑弹层<br/>标题/描述/优先级/截止日期"]
  TODO --> T4["删除<br/>（弹层内两步确认）"]

  CAL --> C1["周视图<br/>周一切换"]
  CAL --> C2["日程事件 CRUD<br/>（详情弹层编辑）"]
  CAL --> C3["待办标记<br/>按 dueDate 渲染"]
  CAL --> C4["待办↔日程关联<br/>时间块"]

  CHAT --> H1["多会话管理<br/>下拉切换/新建/删除"]
  CHAT --> H2["SSE 流式渲染<br/>Markdown+代码高亮+打字光标"]
  CHAT --> H3["Function Calling 工具卡片"]
  CHAT --> H4["标题自动生成"]
  CHAT --> H5["长对话虚拟列表"]
  CHAT --> H6["生成中断→重填消息"]

  SET --> S1["账户信息展示"]
  SET --> S2["深色模式切换"]
  SET --> S3["退出登录"]

  style ROOT fill:#6366f1,color:#fff
  style CHAT fill:#10b981,color:#fff
```

## 2. 页面路由一览

| 路由 | 页面 | 渲染方式 | 说明 |
|---|---|---|---|
| `/login` | 登录页 | 公开 | 开发登录 / GitHub OAuth |
| `/` | 概览 | **RSC 直出** | 统计卡 + 趋势图 + 天气 |
| `/todos` | 待办 | CSR | TanStack Query 乐观更新 |
| `/calendar` | 日程 | CSR | 周视图，区间查询 |
| `/chat` | AI 对话 | CSR（**force-dynamic**） | SSE 流式，防静态烘焙降级态 |
| `/settings` | 设置 | RSC | 账户 + Server Action 退出登录 |

导航数据源统一在 [nav-items.ts](../src/lib/nav-items.ts)，侧边栏与移动端底部 Tab 共用。

## 3. 核心流程时序

### 3.1 AI 对话 + Function Calling（项目核心亮点）

```mermaid
sequenceDiagram
    participant U as 用户
    participant CC as ChatClient
    participant CS as chat-stream.ts<br/>SSE 解析器
    participant API as /api/chat
    participant LLM as OpenAI 兼容网关
    participant DB as SQLite
    participant TOOL as executeTool

    U->>CC: 输入"帮我加个明天买牛奶的待办"
    CC->>CS: streamChat(message, signal)
    CS->>API: POST /api/chat {chatId?, message}
    API->>DB: 定位/创建会话 + 取最近 20 条历史
    API->>API: buildSystemPrompt<br/>（注入当前待办+未来日程上下文）
    API->>DB: 持久化用户消息
    API->>LLM: 流式补全（带工具定义）
    LLM-->>API: delta 文本逐帧推送

    rect rgb(235, 245, 255)
        Note over API,TOOL: Function Calling 循环（≤5 轮防死循环）
        LLM-->>API: finish_reason=tool_calls
        API->>TOOL: create_todo({title, dueDate})
        TOOL->>DB: zod 校验 → INSERT todos
        TOOL-->>API: {ok:true, data}
        API-->>CS: data:{type:'tool', name, args, ok}
        API->>LLM: 工具结果回填 → 继续补全
        LLM-->>API: "已创建待办 ✓"
    end

    API->>DB: 持久化助手回复 + 更新会话时间
    API->>LLM: 首轮对话自动生成标题（廉价调用，失败回退截断）
    API-->>CS: data:{type:'done', title}
    CS-->>CC: onDelta 逐帧渲染 → onTool 工具卡片 → onDone
    CC->>CS: refetchMessages() 后清本地流式副本（防双渲染）
```

**事件协议**：`chat`（会话 id）→ `delta`（增量文本）→ `tool`（工具卡片）→ `done`（标题）/ `error`（中断标记）。

**中断处理**：用户点停止（AbortController）或流中途出错 → 消息标记 `interrupted` → 展示"生成中断，点击重填消息"。

**三个 AI 工具**（[ai/tools.ts](../src/lib/ai/tools.ts)）：

| 工具 | 触发场景 | 行为 |
|---|---|---|
| `create_todo` | "要做某事/记得做/加个任务" | 复用 `createTodoSchema` 校验后写库 |
| `list_events` | 查询日程 | 按时间区间查 events |
| `summarize_week` | "这周怎么样" | 并行统计本周完成/待办数 + 未来日程 |

工具执行**错误不抛出**，而是作为结果回填给模型，让模型自行向用户解释——避免整条流中断。

### 3.2 乐观更新（待办/日程写操作的标准模式）

```mermaid
sequenceDiagram
    participant UI as 组件
    participant QC as QueryClient 缓存
    participant API as Route Handler

    UI->>QC: mutate({id, completed:true})
    QC->>QC: cancelQueries 冻结在途请求
    QC->>QC: 取快照 previous
    QC->>QC: setQueryData 立即改缓存（UI 零延迟）
    QC->>API: PATCH /api/todos/:id
    alt 成功
        API-->>QC: 200
        QC->>QC: invalidateQueries 向服务端对账
        UI->>UI: toast「已保存」
    else 失败
        API-->>QC: 4xx/5xx
        QC->>QC: setQueryData(previous) 回滚快照
        UI->>UI: toast「失败，已恢复」
    end
```

实现集中在 [use-todos.ts](../src/hooks/use-todos.ts) 与 [use-events.ts](../src/hooks/use-events.ts)。日程的乐观更新更复杂：缓存按周区间切分（`['events', start, end]`），翻过的周会残留多个区间缓存，`onMutate` 需用 `getQueriesData` 逐个改写、失败统一回滚。

### 3.3 待办与日程的双向联动

```mermaid
flowchart LR
  T["待办 Todo"] -- "设置截止日期 dueDate" --> M["日历待办标记<br/>未完成：虚线框+空心圆<br/>已完成：勾选+删除线"]
  T -- "安排时间块" --> E["日程 Event<br/>event.todoId 关联"]
  E -- "DELETE 待办" --> N["onDelete: set null<br/>自动解关联"]
  E -- "DELETE 日程" --> K["关联保留，待办不受影响"]
  M --- CACHE["复用全局 ['todos'] 缓存<br/>增删改自动同步到标记"]
```

日历页待办标记**不新增区间接口**：直接复用 `useTodos()` 全局缓存，客户端按 `dueDate` 过滤到对应日期格子——与日程事件在视觉上明确区分。

## 4. 各模块功能明细

### 4.1 概览仪表盘（[app/(dashboard)/page.tsx](../src/app/(dashboard)/page.tsx)）

| 功能 | 实现 | 设计意图 |
|---|---|---|
| 4 统计卡 | RSC 内 5 个 SQL 查询 `Promise.all` 并行 | 数据随 HTML 直出，无请求瀑布 |
| 7 日完成趋势 | `buildSevenDayTrend` 纯函数分桶 + Recharts `dynamic(ssr:false)` 懒加载 | 图表库不占首屏 bundle |
| 天气卡 | 异步 RSC + `<Suspense>` 骨架 + `revalidate: 1800` | 慢/失败都不阻塞首屏，降级兜底文案 |
| AI 交互统计 | messages innerJoin chats 过滤 userId | join 保证数据归属 |

### 4.2 待办管理（[todos/page.tsx](../src/app/(dashboard)/todos/page.tsx) + [todo-detail-dialog](../src/components/todos/todo-detail-dialog.tsx)）

- 新建：标题 + 优先级（高中低三色标签）+ 截止日期；
- 勾选完成：乐观更新（`useToggleTodo`）；
- 详情弹层：点标题打开，可编辑标题/描述/优先级/截止日期（`useUpdateTodo` PATCH 乐观更新）；
- 删除：弹层内两步确认防误触；
- 空状态与骨架屏齐全。

### 4.3 日程日历（[calendar/page.tsx](../src/app/(dashboard)/calendar/page.tsx) + [event-detail-dialog](../src/components/calendar/event-detail-dialog.tsx)）

- 周视图（周一起算），区间查询 `useEvents(start, end)`——区间参与 queryKey，翻周自动重拉；
- 新建日程可选关联待办（服务端校验待办归属）；
- 事件详情弹层编辑/删除/解关联；
- 待办标记按 dueDate 渲染（见 3.3）。

### 4.4 AI 对话（[chat-client.tsx](../src/components/chat/chat-client.tsx) + [chat/page.tsx](../src/app/(dashboard)/chat/page.tsx)）

- **多会话**：下拉切换 + 新建 + 删除；历史消息经 TanStack Query 加载，流式消息存本地 state，`onDone` 后 refetch 再清副本（防同一条消息渲染两次）；
- **流式渲染**：手写 SSE 解析（buffer 拼帧处理网络分片）→ Markdown + 代码高亮 + 打字光标；
- **工具卡片**：`tool` 事件渲染为可视化卡片，展示工具名/参数/成败；
- **虚拟列表**：TanStack Virtual + `measureElement` 动态测量（Markdown 高度不可预估，ResizeObserver 随流式增长修正）；
- **语境感知**：服务端把当前待办/未来日程注入系统提示词，AI 知道用户现状；
- **降级**：未配置 `OPENAI_API_KEY` 时服务端返回 503，页面展示配置引导（`aiEnabled` 在服务端判定，密钥不进客户端包）。

### 4.5 认证与设置

- **登录**（[login/page.tsx](../src/app/(auth)/login/page.tsx)）：开发登录（credentials 零配置，仅非生产或 `ALLOW_DEV_LOGIN=1`）+ GitHub OAuth（配置 env 后出现）；
- **用户落库**：`ensureUser` 按邮箱 upsert，并发竞态用唯一键冲突兜底再查；
- **会话**：JWT 策略，登录瞬间把数据库 id 写入 token（`jwt`/`session` callbacks），`requireUserId` 处处兜底校验；
- **设置页**：账户信息、深色模式说明、Server Action 退出登录。

## 5. Hooks 一览（客户端数据层）

| Hook | 文件 | 特点 |
|---|---|---|
| `useTodos` / `useCreateTodo` | use-todos.ts | 全局 `['todos']` 缓存，日历页复用 |
| `useToggleTodo` / `useUpdateTodo` / `useDeleteTodo` | use-todos.ts | 全部乐观更新（快照回滚） |
| `useEvents(start, end)` | use-events.ts | 区间参与 queryKey |
| `useUpdateEvent` | use-events.ts | 跨多区间缓存批量改写 |
| `useTodoEvents(todoId)` / `useUnlinkEvent` | use-events.ts | 待办详情弹层的时段展示/解关联 |
| `useChats` / `useCreateChat` / `useDeleteChat` / `useChatMessages` | use-chats.ts | 会话域 |

写操作失效策略：todos 写后失效 `['todos']`；events 写后失效 `['events']` + `['todo-events']`。

## 6. 错误处理体系

```mermaid
flowchart TD
  subgraph 前端
    EB1["根级 global-error.tsx"] --> EB2["(dashboard)/error.tsx"] --> EB3["chat/error.tsx"]
    LOADING["loading.tsx 骨架屏 ×4"]
    TOAST["sonner toast（mutation 失败/成功提示）"]
  end
  subgraph 服务端
    HANDLER["handleApiError 统一映射<br/>ApiError→状态码 / zod→400 / 其余→500"]
    CHATERR["SSE 流内 error 事件<br/>半截消息标记中断"]
  end
  HANDLER -. "{code,message}" .-> TOAST
  CHATERR -. "interrupted 标记" .-> EB3
```

三层 Error Boundary 兜底 + 每个路由 loading.tsx 等高骨架（CLS=0）+ API 统一错误格式被前端 `apiFetch` 精确解析为 toast。

## 7. 已知限制与 Roadmap

- 聊天会话为下拉选择器，侧栏列表在计划中；
- 「本周完成」口径以 `updatedAt` 代理 `completedAt`，需加独立字段；
- 天气城市硬编码北京，可配置化在计划中；
- AI 工具暂只有创建待办/查日程/周总结，"创建日程、更新待办"待扩展；
- 部署目标 Vercel + Neon Postgres（验证 Drizzle 换 driver 承诺），步骤见 [phase-6 总结](./phase-6-polish-release-summary.md)。
