# 项目一：AI 个人助理 Dashboard —— 细化开发计划

> 上游文档：[01-ai-assistant-dashboard-plan.md](file:///d:/web/ai-assistant-dashboard/01-ai-assistant-dashboard-plan.md)
> 本文档把每个阶段拆解为可执行的关键步骤，每个步骤固定包含三要素：
> **为什么这样做 → 这样做有什么好处 → 还有没有其它实现方式**
>
> ## 阶段总结机制（强制约定）
> - 每个阶段开发完成后，必须生成阶段总结文档：`docs/phase-{N}-{slug}-summary.md`
> - 总结内容按模板 [docs/phase-summary-template.md](file:///d:/web/ai-assistant-dashboard/docs/phase-summary-template.md) 填写：关键步骤回顾、知识点清单、面试重点问答、踩坑记录、遗留问题
> - 总结文档随代码一起 commit（Conventional Commits：`docs: add phase-N summary`）

---

## 阶段一：工程地基（第 1 周）

### 1.1 Next.js 15 初始化（App Router + pnpm）
- **做什么**：`pnpm create next-app@latest`，选 App Router、TS、Tailwind、src 目录、路径别名 `@/`。
- **为什么**：App Router 是 Next.js 当前主推范式，RSC（React Server Components）能把数据获取留在服务端，减少客户端 JS；项目核心是"仪表盘 + AI 对话"，正好需要 RSC 直出静态部分、CSR 承接流式对话的混合模式。
- **好处**：
  - 面试主流度最高，生态资料最多；
  - 文件路由零配置，Route Handlers 天然承担 API 层，前后端同一仓库；
  - 内置 Suspense 流式加载、`next/font`、图片优化等性能设施。
- **其它方式**：
  - **Vite + React SPA**：更轻更快启动，但没有 SSR/RSC、没有文件路由和内置 API 层，SEO 和首屏要自己解决，简历亮点弱；
  - **Pages Router**：旧范式，社区已转向 App Router；
  - **Remix / TanStack Start**：理念相近但生态远小于 Next，面试沟通成本高。

### 1.2 ESLint + Prettier + Husky + commitlint
- **做什么**：`eslint-config-next` + `prettier`（含 tailwind 插件排序）+ husky pre-commit 跑 lint-staged + commit-msg 跑 commitlint。
- **为什么**：项目目标是"演示工程素养"，从第一个 commit 就保持 Conventional Commits 与统一格式，100+ commits 的 Git 热力图是简历自查清单里明确要求的验收项。
- **好处**：格式争议归零、坏代码进不了仓库、commit 历史可自动生成 changelog。
- **其它方式**：
  - **Biome**：一个工具替代 ESLint+Prettier，速度快、配置少，但规则生态弱于 ESLint，next 官方规则仍以 ESLint 为主；
  - **lefthook / simple-git-hooks**：比 husky 更快更简单，可互换；
  - **不做任何约束**：短期省事，长期 commit 混乱，直接违反自查清单。

### 1.3 TS strict + zod 环境变量校验
- **做什么**：`strict: true`、`noUncheckedIndexedAccess`；用 zod 定义 `env.ts` 统一校验 `process.env`，import 时即校验失败快速报错。
- **为什么**：环境变量是系统边界（数据库 URL、OAuth secret、LLM key），启动时缺失比运行时 500 更容易排查；strict 模式逼出正确类型建模。
- **好处**：`tsc --noEmit` 成为可写进 README 的质量证明；env 校验把"部署少配一个变量"这类事故前移到启动阶段。
- **其它方式**：
  - **@t3-std/env（t3-env）**：zod 校验的官方封装，开箱即用，可替换手写；
  - **手写 getter + 运行时判空**：无 schema，校验分散；
  - **关闭 strict**：`any` 泛滥，直接丢掉面试考点。

### 1.4 响应式布局系统（375 / 768 / 1440 三档）
- **做什么**：桌面三栏（侧边导航 + 主区 + AI 面板），平板折叠为两栏，移动端底部 Tab 导航；用 Tailwind 断点 + CSS Grid 实现。
- **为什么**：仪表盘是多面板场景，Grid 的 `grid-template-areas` 比嵌套 Flex 更能表达"区域重排"（桌面侧边栏 vs 移动端底部栏是布局位置变化，不只是宽度变化）。
- **好处**：一份语义结构适配三端，不写两套 DOM；面试可直接讲 Grid vs Flex 的选型逻辑。
- **其它方式**：
  - **纯 Flex + 隐藏/显示两套节点**：DOM 冗余，可维护性差；
  - **组件库栅格（antd Grid）**：引库代价大于收益，与 shadcn 体系冲突；
  - **container query**：更细粒度但浏览器支持与心智成本高，可作为 P1 加分实验点。

### 1.5 深色模式（next-themes + CSS 变量 + 防 FOUC）
- **做什么**：`class` 策略 + CSS 变量定义语义色板（`--background/--foreground/...`），`suppressHydrationWarning` + 内联脚本提前设置 class，持久化 localStorage 并跟随系统偏好。
- **为什么**：要求"零闪烁"，闪烁根因是 SSR HTML 用默认主题、水合后才切换；必须在 HTML 到达浏览器前（阻塞内联脚本）就确定主题 class。
- **好处**：Tailwind 语义 token（`bg-background`）使所有组件自动适配双色；面试可完整讲清 FOUC 成因与解法，这是高频考点。
- **其它方式**：
  - **`media` 策略（纯跟随系统）**：实现最简单但无法手动切换；
  - **CSS `light-dark()` / `color-scheme`**：新方案，仅解决跟随系统，不支持"手动覆盖 + 记忆"；
  - **手写 ThemeProvider**：学习价值高但重复造轮子，next-themes 代码量极小。

### 1.6 Git 仓库与提交规范落地
- **做什么**：初始化仓库、写 `.gitignore`、首个 commit 为脚手架，后续每个步骤独立 commit。
- **为什么/好处**：150+ 规范 commit 是简历验收硬指标，事后补历史几乎不可能，必须从第一天开始。
- **其它方式**：commitizen 交互式生成 commit message（可选加分）；不做约束则无法通过自查清单。

**✅ 阶段验收**：`pnpm build` 通过、`tsc --noEmit` 通过、三档响应式截图、深色模式无闪烁、commit 均符合规范 → 生成 `docs/phase-1-engineering-summary.md`。

---

## 阶段二：核心数据层（第 2~3 周）

### 2.1 Drizzle Schema 设计（users / sessions / todos / events / chats / messages）
- **做什么**：6 张表 + 外键 + 索引；`drizzle-kit` 生成迁移；schema 即 TS 类型导出。
- **为什么**：Drizzle 是"SQL-like DSL"，写出来的查询和生成 SQL 几乎一一对应，无 Prisma 那样的独有查询语言心智负担；schema 推导类型，省掉手写 interface。
- **好处**：迁移文件可进 Git 可审查；本地 SQLite 零配置，未来换 Postgres（Neon）只改 driver，天然支持"一键迁移"的面试话术。
- **其它方式**：
  - **Prisma**：DX 好、文档全，但引擎二进制大、查询抽象层厚，bundle 与冷启动不如 Drizzle（Serverless 上是实际痛点）；
  - **Kysely**：纯查询构建器，无 schema/迁移体系，需自行管理；
  - **Mongoose/Mongo**：文档模型不适合本项目的强关联数据（todo/event/chat 都归属 user）。

### 2.2 NextAuth（Auth.js）GitHub OAuth + 路由保护
- **做什么**：GitHub Provider + Drizzle Adapter（持久化 session/user 表）+ `middleware.ts` 保护 `/dashboard` 等路由 + `getServerSession` 在 RSC/Route Handler 中取用户。
- **为什么**：OAuth 是必考鉴权知识点（授权码流程、回调、session 策略），NextAuth 把协议细节封装好，自己专注理解而非重造。
- **好处**：覆盖"鉴权"整块知识面；middleware 层保护路由是零成本的安全兜底；Adapter 直接复用 2.1 的 Drizzle。
- **其它方式**：
  - **Clerk**：UI/托管开箱即用，但黑盒程度高，面试讲不出内部流程，且增加外部依赖；
  - **Lucia**：更轻更透明、学习价值高，但生态与文档不如 Auth.js；
  - **自研 JWT + Cookie**：理解最深、工作量最大，可作为学习笔记但 MVP 不选。

### 2.3 待办 & 日程 CRUD API（Route Handlers + zod）
- **做什么**：`/api/todos`、`/api/events` 的 RESTful 路由；所有输入用 zod schema 解析；统一错误响应格式 `{ code, message }`；所有查询强制带 `userId` 过滤（越权防护）。
- **为什么**：Route Handler 与 RSC 同仓库同运行时；zod schema 同时服务 API 校验和表单校验，一份定义两处复用。
- **好处**：类型从 DB → API → 前端全链路贯通；"每条查询按 userId 过滤"是面试常问的水平越权（IDOR）防线，值得写进 README。
- **其它方式**：
  - **Server Actions**：代码更少（无需写 HTTP 层），但不利之处是没有明确 API 契约、不便 E2E 直接调用，也少讲一个 REST 设计点；可作为部分场景混用；
  - **tRPC**：端到端类型最优雅，但要求全客户端消费，RSC 数据获取反而绕；
  - **独立后端（Nest）**：本项目规模过重。

### 2.4 TanStack Query 封装（乐观更新 + 缓存失效）
- **做什么**：按资源域（todos/events/chats）封装 hooks：`useTodos()` 等；mutation 用乐观更新 + onError 回滚 + 失败 toast；明确 `queryKey` 命名约定与失效策略（改 todo → 失效 todos 列表 + 仪表盘统计）。
- **为什么**：把"服务端状态"（数据在 DB，前端是缓存副本）交给 TanStack Query，把"纯客户端状态"（UI 开关、主题）留给 Zustand——两者职责分离正是简历技术选型的核心论述。
- **好处**：乐观更新让待办勾选零延迟；缓存失效策略集中在一处，避免"改了数据页面不刷新"的经典 bug。
- **其它方式**：
  - **SWR**：更轻，但 mutation/乐观更新 API 弱于 TanStack Query；
  - **RTK Query**：能力强但绑定 Redux 生态，样板代码多；
  - **全放 Zustand 手动 fetch**：缓存、重试、失效全部手写，重复造轮子。

### 2.5 空状态 + 骨架屏 + Suspense 流式加载
- **做什么**：通用 `EmptyState` 组件（插画位 + 引导文案 + CTA）；路由级 `loading.tsx` / `<Suspense>` 骨架屏；骨架用 CSS 动画（shimmer）。
- **为什么**：自查清单硬性要求"首次使用引导"与"所有异步操作有反馈"；RSC + Suspense 可以让骨架屏在服务端流式发出，比纯 CSR spinner 更快呈现结构。
- **好处**：感知性能显著提升（用户看到结构比看到 spinner 的等待感低）；面试可讲 CLS（骨架占位固定尺寸避免布局抖动）。
- **其它方式**：全屏 spinner（简单但感知慢）；灰图占位（对列表类不如骨架）；React `useTransition` + 旧内容保持（适合更新场景，与首屏骨架互补）。

**✅ 阶段验收**：CRUD 全链路可用、乐观更新可演示、清库后空状态正确、节流 3G 下骨架屏正常 → 生成 `docs/phase-2-data-layer-summary.md`。

---

## 阶段三：AI 能力（第 4~5 周）★ 项目最大亮点

### 3.1 聊天 API：SSE 流式管道（ReadableStream）
- **做什么**：Route Handler 调 OpenAI SDK（`stream: true`），把 chunk 通过 `ReadableStream` 以 SSE 格式（`data: {...}\n\n`）写回；`Content-Type: text/event-stream`。
- **为什么**：LLM 逐 token 生成，流式把首字延迟从"整段生成完"降到"第一个 token"，这是聊天产品体验的及格线；SSE 是单向服务端推送的最简协议，基于普通 HTTP。
- **好处**：无需额外协议栈、自动经过代理/CDN、断线浏览器可重连；面试可完整讲"为什么不用 WebSocket"。
- **其它方式**：
  - **WebSocket**：双向实时，但聊天场景客户端只在发消息时说一句话，双向能力浪费，且需要独立连接管理、不利于 Serverless；
  - **轮询**：延迟高、浪费请求；
  - **Vercel AI SDK（`streamText` + `useChat`）**：把 SSE 管道封装好，强烈建议作为实现手段——但必须先手写一遍理解原理，再换 SDK，两者都写进 README 是最佳面试素材。

### 3.2 前端流式渲染（逐字 + Markdown + 代码高亮 + 光标）
- **做什么**：`fetch` + `ReadableStream` reader 增量拼接；用节流/批量 flush 控制重渲染频率（如 rAF 或 16ms 合帧）；增量内容用 `react-markdown` + `remark-gfm` 渲染，代码块 `rehype-highlight`（或 shiki）；流式期间尾部显示打字光标。
- **为什么**：每个 chunk 都 `setState` 会让 React 每 token 重渲染一次，Markdown 重解析成本高，必须合帧；不完整 Markdown 块（未闭合的 ``` ）需要容错渲染。
- **好处**：流畅度与性能兼得；"流式 Markdown 渲染"本身就是一个有深度的面试话题（增量解析、渲染合帧、XSS 防护）。
- **其它方式**：
  - **marked + DOMPurify 手动 innerHTML**：快但要自己保证安全，React 下不推荐；
  - **shiki vs highlight.js**：shiki 是 VS Code 级高亮、体积大适合高亮服务端/懒加载；highlight.js 轻量，MVP 用 rehype-highlight，README 写取舍；
  - **直接流式 innerHTML 追加**：性能最好但绕过 React，丢安全性。

### 3.3 会话管理（多会话切换 + 标题自动生成）
- **做什么**：chats/messages 表支撑多会话；新会话首轮回复后，用一次廉价 LLM 调用（或首条消息截断）生成标题；侧栏会话列表 CRUD。
- **为什么**：多会话是 ChatGPT 式产品的标配交互；标题自动生成是展示"AI 语境感知"的最小切口。
- **好处**：实现成本低（一次额外调用），演示效果好；顺带练习 LLM 调用的成本控制（用低价模型 + max_tokens 限制）。
- **其它方式**：首条用户消息截断做标题（零成本但质量差）；前端生成（无法利用回答内容）。

### 3.4 Function Calling ★★（核心卖点）
- **做什么**：定义 tools：`create_todo({title, priority, dueDate})`、`list_events({range})`、`summarize_week()`；服务端实现 tool 调用循环：模型返回 `tool_calls` → 执行真实 DB 操作 → 把结果作为 `role:"tool"` 消息回填 → 再次调用模型直到产出最终回答；前端把工具执行过程渲染成 UI 卡片（如"已为你创建待办：xxx ✅"）。
- **为什么**：这是"AI 能操作用户数据"的核心卖点，把聊天从"纯文本问答"升级为"Agent 雏形"，是整个项目与普通 Chat 套壳的分水岭。
- **好处**：面试可讲透 tool schema 设计、循环终止条件（最大轮数防死循环）、错误回填（工具失败也作为 tool 消息让模型自行向用户解释）。
- **其它方式**：
  - **JSON mode + 正则解析**：不可靠、无重试语义，不推荐；
  - **LangChain Agent**：抽象层厚，原理黑盒，面试反而讲不清；手写循环 + OpenAI SDK 原生 tools 是学习价值最高的方案；
  - **MCP**：方向正确但对本项目过度设计，README 提一句即可。

### 3.5 错误处理（SSE 中断、Error Boundary、toast）
- **做什么**：前端流读取 `AbortController` 支持停止生成；网络中断重试（保留已生成内容）；路由级 `error.tsx` + AI 面板级独立 ErrorBoundary；API 错误统一 toast（sonner）。
- **为什么**：流式响应比普通请求更易中断（超时、网络抖动），Serverless 函数有硬超时上限，必须显式处理半截消息。
- **好处**：自查清单要求"根级 + 路由级 + AI 面板级"三层错误边界全覆盖；半截消息标记"生成中断 + 重试按钮"是可演示的健壮性细节。
- **其它方式**：SWR/轮询降级（Vercel 超时严重时的兜底，README 记录该风险决策）。

**✅ 阶段验收**：流式逐字渲染流畅、Function Calling 三工具全通、人为抛错各层边界均正常兜底 → 生成 `docs/phase-3-ai-capability-summary.md`。

---

## 阶段四：仪表盘与可视化（第 6 周）

### 4.1 统计卡片（本周完成数 / 专注时长 / AI 交互次数）
- **做什么**：RSC 内聚合查询（SQL `count/group by`）直出卡片，不经过客户端请求。
- **为什么**：统计是读多写少的聚合数据，RSC 直出省掉一整轮客户端请求与 loading 态。
- **好处**：首屏快（数据随 HTML 到达）；面试可讲"RSC 数据获取 vs CSR + TanStack Query"的分界：一次性聚合用 RSC，需乐观交互的用 CSR。
- **其它方式**：客户端 hooks + Query（多一次瀑布请求）；物化视图/计数表（数据量大才需要）。

### 4.2 Recharts 趋势图（懒加载）
- **做什么**：待办完成率 7 日趋势图；`next/dynamic` + `ssr:false` 懒加载图表组件，加载前显示骨架。
- **为什么**：图表库体积大（数百 KB），且无需 SEO/首屏，放首屏 bundle 纯属浪费。
- **好处**：LCP/TTI 直接受益，正好为阶段五性能对比提供"dynamic import 前后 bundle 体积"的真实数据点。
- **其它方式**：
  - **ECharts**：功能最强但体积更大，且命令式 API 与 React 心智不合；
  - **Chart.js**：轻量但 React 集成靠封装；
  - **visx**：底层灵活但上手成本高；MVP 场景 Recharts 声明式最合适。

### 4.3 长列表虚拟化
- **做什么**：消息列表 / 待办列表超过阈值时启用虚拟化（如 TanStack Virtual），只渲染可视区行。
- **为什么**：AI 长对话的 Markdown 节点数可达数千，全量渲染会造成明显卡顿。
- **好处**：滚动帧率稳定；面试可讲虚拟化原理（容器高度估算 + transform 偏移）。
- **其它方式**：react-window（更小但 API 老）、`content-visibility: auto`（CSS 方案零依赖但动态高度支持弱）、分页（改变交互形态）。

### 4.4 天气/资讯小组件（server-side cache + revalidate）
- **做什么**：Route Handler 或 RSC `fetch` 第三方 API，用 Next.js 数据缓存 + `revalidate: 1800`（ISR 式过期）；错误时展示兜底文案不阻塞页面。
- **为什么**：天气数据变化慢，30 分钟缓存把第三方调用量降 99%+，也规避第三方限流。
- **好处**：演示"缓存策略"知识点（`revalidate` / `unstable_cache` / TanStack Query staleTime 三者的分层关系），这是 Next.js 15 缓存体系的必考题。
- **其它方式**：TanStack Query 客户端缓存（每用户各自请求第三方，浪费配额）；Redis（单机 Demo 过重）；Edge Runtime + KV（可作为 P1 实验）。

**✅ 阶段验收**：三档响应式下仪表盘布局正常、图表懒加载生效（Network 面板可见按需 chunk）、第三方 API 失败不白屏 → 生成 `docs/phase-4-dashboard-summary.md`。

---

## 阶段五：性能与 SEO 冲刺（第 7 周）

### 5.1 LCP 优化（RSC 直出 + 关键资源 priority）
- **做什么**：首页改 RSC 直出数据；LCP 元素（logo 图/首卡）加 `priority`，图片走 `next/image`（AVIF/WebP）；字体 `next/font` 自托管 + `display: swap`。
- **为什么**：LCP 是 Core Web Vitals 中用户感知最明显的指标；RSC 直出消灭"空 HTML → 客户端 fetch → 渲染"的瀑布。
- **好处**：为 README 的"LCP 优化前后对比表"提供核心数据；next/font 自托管消除第三方字体请求与布局抖动（CLS）。
- **其它方式**：SSG 整页静态化（仪表盘数据个性化，不适合）；Edge 渲染（部署复杂度上升）。

### 5.2 包体积优化（bundle analyzer + dynamic import）
- **做什么**：`@next/bundle-analyzer` 产出报告截图进 README；对图表、Markdown/高亮等重组件全部 dynamic import；检查是否误引全量图标库。
- **为什么**：首屏 JS 每减 100KB，低端机 TBT 明显下降；analyzer 让优化从"感觉"变成"数据"。
- **好处**：README 能放"优化前后 JS 体积对比"，这正是计划要求的量化验收。
- **其它方式**：模块联邦/微前端（规模不符）；直接换更小的库（有时是正确答案，如 date 库换 dayjs）。

### 5.3 请求去重与缓存（React `cache()` + 路由预取）
- **做什么**：同一请求周期内重复的数据获取用 React `cache()` 去重；`<Link>` 预取开启；梳理 RSC fetch 缓存层级（no-store / revalidate）。
- **为什么**：Next.js 15 默认不再缓存 fetch，缓存决策显式化后更容易漏配，必须逐条核对并记录。
- **好处**：面试可直接输出"Next 15 缓存默认值变化 + 应对策略"，这是新版本的高频考点。
- **其它方式**：自建 memo 层（重复造轮子）；SWR 覆盖 RSC（职责混乱）。

### 5.4 性能量化（必做产出物）
- **做什么**：优化前基线 & 优化后各跑一轮 Lighthouse（移动模拟），记录 Performance/A11y/BP/SEO 四项 + LCP/FCP/TBT/CLS + JS 体积，形成前后对比表。
- **为什么**：计划明确要求量化数据；"优化了"没有说服力，"LCP 3.8s → 1.6s"才是面试弹药。
- **好处**：一张表讲清全部优化工作的价值；顺带达成"Lighthouse ≥ 90"自查项。
- **其它方式**：WebPageTest / Chrome DevTools Performance 面板作为补充证据（截图进 README）。

### 5.5 SEO（metadata API + OG 图 + sitemap）
- **做什么**：`generateMetadata` 动态 title/description；`opengraph-image.tsx` 用 satori 动态生成 OG 图；`sitemap.ts` + `robots.ts`。
- **为什么**：metadata API 是 App Router 的官方 SEO 方案，satori 动态 OG 图是"每个页面独立分享卡片"的低成本实现，视觉演示效果好。
- **好处**：自查清单"SEO 验收"直接通过；OG 图是面试中少见但印象深的加分细节。
- **其它方式**：静态 OG 图一张走天下（简单但无个性）；react-helmet 类方案（App Router 不需要）。

**✅ 阶段验收**：Lighthouse ≥ 90、前后对比表完成、OG 图分享预览正常 → 生成 `docs/phase-5-performance-seo-summary.md`。

---

## 阶段六：打磨上线（第 8~10 周）

### 6.1 Playwright E2E（主链路：登录 → 建待办 → AI 对话）
- **做什么**：覆盖核心用户旅程；AI 流式响应用 mock（录制 SSE）保证稳定性；CI 中跑 headless。
- **为什么**：E2E 只保主链路是性价比最高的策略——全覆盖维护成本爆炸，AI 真实调用既慢又不稳定（成本 + 随机性双重问题）。
- **好处**：主链路回归有兜底；"如何测试流式/不确定输出"（mock SSE、快照容忍）是有深度的面试题。
- **其它方式**：Cypress（架构限制多进程/多标签页弱）；只靠手动回归（交付质量不可控）。

### 6.2 Vitest 单测（目标 60%+）
- **做什么**：优先覆盖纯函数（日期处理、tool 参数解析、SSE 解析器）与核心 hooks（`@testing-library/react`）。
- **为什么**：先测"逻辑密度高"的模块，单位测试成本产出比最高；组件快照测试价值低，不做。
- **好处**：Vitest 与 Vite 生态同源、比 Jest 快且配置少；README 可写"60%+ 覆盖率徽章"。
- **其它方式**：Jest（更主流但慢、TS/ESM 配置繁琐）；Storybook 交互测试（可视化好但维护成本高）。

### 6.3 README（简历级文档）
- **做什么**：首屏 30 秒 GIF → 项目简介/卖点 → 技术选型说明（为什么不用 Redux / Drizzle vs Prisma / RSC vs CSR / SSE vs WebSocket）→ 架构图 → 性能对比表 → 本地运行指南 → 在线 Demo + 测试账号。
- **为什么**：README 是招聘方第一眼看的"门面"，选型说明一节就是计划中明确要求的面试高频考点自述。
- **好处**："他人 5 分钟能跑起来"是自查清单验收标准；每一条选型理由都来自前五个阶段的总结文档，无需重新整理。
- **其它方式**：录完整视频（重且不易更新）；纯文字无图（转化率低）。

### 6.4 部署（Vercel + Neon）与演示素材
- **做什么**：接 Neon Postgres（验证 SQLite→Postgres 迁移仅改 driver 的承诺）、配 env、跑线上 Lighthouse 复核、录制演示 GIF。
- **为什么**：在线可访问 Demo 是自查清单硬性项；Neon 免费 Serverless Postgres 与 Vercel 同生态零运维。
- **好处**：完整走一遍"本地 SQLite → 云端 Postgres"迁移，验证 ORM 选型理由，本身就是一个面试故事。
- **其它方式**：Railway/Fly（更自由但配置多）；Supabase（带 Auth 可替换 NextAuth，但本项目已选 Auth.js）。

### 6.5 收尾
- **做什么**：按"含金量自查清单"逐项打勾；补齐测试账号限额说明；最终 tag `v1.0.0`。
- **✅ 阶段验收**：自查清单全绿 → 生成 `docs/phase-6-polish-release-summary.md`。

---

## 阶段总结文档约定（每阶段结束时执行）

1. 复制 [docs/phase-summary-template.md](file:///d:/web/ai-assistant-dashboard/docs/phase-summary-template.md) 为 `docs/phase-{N}-{slug}-summary.md`；
2. 逐节填写：关键步骤回顾（实际做了什么/与计划差异）、知识点清单、**面试重点问答**（每阶段至少 5 组 Q&A，答案写完整）、踩坑与解决、遗留问题（转入下一阶段 backlog）；
3. commit：`docs: add phase-N summary`；
4. 全部阶段完成后，六份 summary 的"面试问答"汇总进 README 附录，形成最终面试复习材料。

## 里程碑总览

| 阶段 | 周期 | 核心产出 | 总结文档 |
|---|---|---|---|
| 一 工程地基 | 第 1 周 | 脚手架 + 规范 + 布局 + 深色模式 | `docs/phase-1-engineering-summary.md` |
| 二 数据层 | 第 2~3 周 | Schema + 鉴权 + CRUD + Query 封装 | `docs/phase-2-data-layer-summary.md` |
| 三 AI 能力 | 第 4~5 周 | SSE 流式 + Function Calling + 错误处理 | `docs/phase-3-ai-capability-summary.md` |
| 四 仪表盘 | 第 6 周 | 统计卡片 + 图表 + 虚拟化 + 小组件 | `docs/phase-4-dashboard-summary.md` |
| 五 性能 SEO | 第 7 周 | 优化前后量化对比表 + SEO 全套 | `docs/phase-5-performance-seo-summary.md` |
| 六 打磨上线 | 第 8~10 周 | E2E + 单测 + README + Vercel 上线 | `docs/phase-6-polish-release-summary.md` |
