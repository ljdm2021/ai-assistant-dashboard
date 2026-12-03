# 阶段 4：仪表盘与可视化 总结

> 对应计划：[02-ai-assistant-dashboard-detailed-plan.md](file:///d:/web/ai-assistant-dashboard/02-ai-assistant-dashboard-detailed-plan.md)
> 完成日期：2026-11-30
> 实际用时：1 天（计划 1 周，提前完成：阶段 1~3 打底扎实，本阶段均为组装性工作）

## 1. 关键步骤回顾

| 步骤 | 计划内容 | 实际完成情况 | 与计划差异及原因 |
|---|---|---|---|
| 4.1 | 统计卡片（本周完成/专注时长/AI 交互）RSC 聚合直出 | ✅ 基本完成 | 4 卡片改为：本周完成 / 待办事项 / 累计完成 / AI 交互；**专注时长无数据来源**（无专注记录表），留作占位待后续接入，避免假数据 |
| 4.2 | Recharts 7 日趋势图 + dynamic(ssr:false) 懒加载 | ✅ 已完成 | 无差异；因 Next 15 禁止 RSC 内 ssr:false，增加客户端壳组件 `lazy-trend-chart.tsx` |
| 4.3 | 长列表虚拟化（消息列表或待办列表） | ✅ 已完成 | 选择聊天消息列表（长对话 Markdown 节点多，是真实瓶颈）；待办列表常规量小，未做虚拟化 |
| 4.4 | 天气小组件（第三方 API + revalidate 缓存 + 失败降级） | ✅ 已完成 | 选 Open-Meteo（**完全免费无需 key**），降级路径只剩网络失败一种；Suspense 包裹避免阻塞首屏 |
| 验收 | lint/tsc/build/浏览器实测 | ✅ 已完成 | 见量化数据 |

## 2. 知识点清单

- **RSC 数据获取 vs CSR 取数分界**：
  - 一次性聚合统计（读多写少、无交互）→ RSC 内 SQL 直出，数据随 HTML 到达，无请求瀑布：[page.tsx](file:///d:/web/ai-assistant-dashboard/src/app/(dashboard)/page.tsx)
  - 需要乐观更新/高频交互的列表 → CSR + TanStack Query（阶段二方案），两者按场景分层
  - 5 个聚合查询 `Promise.all` 并行执行，SQLite 单连接无池开销
- **动态 import 与 bundle 拆分**：
  - Next 15 中 `dynamic(..., { ssr: false })` **不允许出现在 Server Components**，必须包一层 `'use client'` 壳：[lazy-trend-chart.tsx](file:///d:/web/ai-assistant-dashboard/src/components/dashboard/lazy-trend-chart.tsx)
  - `loading` 选项渲染固定尺寸骨架防 CLS；效果 = Recharts 完全移出首屏 bundle（概览页 First Load JS 155 kB）
- **TanStack Virtual 虚拟化**：
  - `useVirtualizer` 核心三件套：`estimateSize`（初始估算）+ `measureElement`（`data-index` + ref 动态实测）+ overscan；行用绝对定位 + `translateY(vi.start)` 偏移：[chat-client.tsx](file:///d:/web/ai-assistant-dashboard/src/components/chat/chat-client.tsx#L60-L77)
  - 动态高度场景（Markdown 不可预估）：ResizeObserver 由 `measureElement` 自动挂载，流式内容增长时行高自动修正
  - `getItemKey` 用历史消息 DB id 保证 diff 稳定
- **Next.js 数据缓存（fetch 级）**：
  - `fetch(url, { next: { revalidate: 1800 } })` = ISR 式 30 分钟缓存，第三方调用量降低 99%+：[weather-card.tsx](file:///d:/web/ai-assistant-dashboard/src/components/dashboard/weather-card.tsx)
  - 缓存三层分界：`fetch revalidate`（服务端数据缓存）→ `unstable_cache`（任意函数缓存）→ TanStack Query `staleTime`（客户端缓存），面试高频
- **Suspense 流式降级**：
  - 天气组件被 `<Suspense fallback={<WeatherCardSkeleton />}>` 包裹，慢/失败都不阻塞统计卡片首屏；第三方依赖只能锦上添花，不能成为故障点
- **聚合口径设计**：
  - 「本周完成」用 `completed=true AND updatedAt >= 周一` 作为 `completedAt` 的代理信号（todos 表无 completedAt 列），已知偏差记录在遗留问题

## 3. 面试重点问答（至少 5 组）

### Q1：仪表盘统计数据用 RSC 直出还是客户端 TanStack Query？怎么划分？
**答**：按交互特征划分。统计卡片是一次性聚合、读多写少、无用户交互，放 RSC 里跑 SQL `count/group by`，数据随 HTML 首屏到达，省掉一轮客户端请求和 loading 态，也减少客户端 JS；待办列表则需要勾选乐观更新、增删频繁，放 CSR + TanStack Query，享受缓存失效和乐观回滚。判断标准是「数据是否需要客户端持有缓存副本参与交互」。
**追问预备**：可能追问「统计页数据变了怎么办」——答：待办 mutation 成功后可以 `router.refresh()` 或失效统计的 cache tag（`revalidateTag`），本项目 todos 勾选后跳回概览即重新 RSC 渲染；也可用 `unstable_cache` + tag 精细控制。

### Q2：为什么 Recharts 要懒加载？`ssr: false` 写在 Server Component 里会怎样？
**答**：图表库数百 KB 且无 SEO/首屏需求，进首屏 bundle 纯属浪费，LCP/TTI 直接受益于拆分。Next 15 里在 Server Components 中调用 `dynamic(..., { ssr: false })` 会直接报错——RSC 本来就不水合，"不在服务端渲染"这个语义对它无意义。所以需要一个 `'use client'` 壳组件承担 dynamic 调用，壳里用 `loading` 选项渲染等高骨架防布局抖动。实测概览页 First Load JS 仅 155 kB，Recharts chunk 在 Network 面板可见按需加载。
**追问预备**：追问「next/dynamic 和 React.lazy 区别」——next/dynamic 在 App Router 里是对 React.lazy + Suspense 的封装，额外提供 ssr:false 开关和模块级 loading；追问「为什么不用 IntersectionObserver 进视口再加载」——dynamic 已按 chunk 拆分且紧跟首屏交互区，收益边际小，属于过度优化。

### Q3：讲讲虚拟列表的原理，动态高度的聊天消息怎么处理？
**答**：虚拟化只渲染可视区 ± overscan 的行：容器固定滚动高度（内部一个总高占位层撑起真实 scrollbar），每行绝对定位，用 `translateY(该行起始偏移)` 摆放。定高场景偏移可由 `index × rowHeight` 直接算；动态高度（Markdown 消息）需要真实测量——TanStack Virtual 的 `measureElement` 给每行挂 ResizeObserver，渲染后实测高度回写布局树，`estimateSize` 只负责初始估算，误差随滚动逐步收敛。实测 60 条消息只渲染 13 行 DOM，滚动到底部仍维持 13 行窗口。
**追问预备**：追问「流式输出时最后一行不断变高怎么办」——ResizeObserver 会在内容增长时重新测量并触发重算偏移；追问「白屏/跳变」——overscan 预渲染缓冲 + 初始估算不能离谱（按内容长度给启发式初值）。

### Q4：Next.js 的缓存分层讲一下？天气组件用了哪一层？
**答**：三层各管一段：① fetch 级数据缓存 `{ next: { revalidate: 1800 } }`，缓存的是"这次 fetch 的响应"，30 分钟内同 URL 直接命中，第三方调用量降 99%+，天气用的就是这层；② `unstable_cache` 缓存任意异步函数结果（如 DB 聚合），可打 tag 精细失效；③ TanStack Query 的 `staleTime` 是客户端内存缓存，管的是"前端缓存副本多久内不重新请求"。天气数据变化慢、所有用户共享同一份响应，服务端缓存一层就够，若放客户端缓存则每个用户各自请求第三方、浪费配额。
**追问预备**：追问「Next 15 fetch 默认不再缓存」——是的，默认 `no-store`，必须显式给 revalidate，这是 14→15 的破坏性变更；追问「怎么强制刷新」——`revalidateTag`/`revalidatePath` 或时间窗到期后下次请求回源。

### Q5：第三方 API（天气）挂了会怎样？怎么保证不拖垮页面？
**答**：三重防护：① Suspense 包裹，天气是独立异步组件，慢请求只延迟它自己那块，骨架屏先行，统计卡片和图表不受影响；② 全 try/catch + 状态码检查，任何失败（网络/限流/字段缺失）都返回 null 渲染兜底文案「天气服务暂不可用」，绝不 throw 到 error boundary；③ 服务端 30 分钟缓存意味着绝大多数请求根本不触网。设计原则：第三方依赖只能锦上添花，不能成为页面故障点。
**追问预备**：追问「为什么不用 try/catch 包整个页面就行」——整页包裹会把所有统计一起拖下水，故障半径太大；追问「重试」——revalidate 窗口过期后下次访问自然重试，聊天类即时场景才需要主动重试。

### Q6：「本周完成」的统计口径准确吗？
**答**：不完全准确。todos 表没有 `completedAt` 列，我用 `updatedAt + completed=true` 作代理信号——勾选完成会刷新 updatedAt，但如果之后用户再编辑这条已完成待办的标题，updatedAt 后移会污染统计口径。严格做法是加 `completed_at` 列，勾选时写入、取消时清空，配合触发器或应用层维护。
**追问预备**：追问「为什么当初不加列」——MVP 权衡下 schema 变更要走迁移，代理信号对演示场景误差可接受；追问「数据量大后聚合慢」——当前 5 个 count 全表扫（有 user_id 索引），量大后可改为计数表或物化视图，或挪到 `unstable_cache` + 短 revalidate。

## 4. 踩坑与解决记录

| 问题 | 现象 | 根因 | 解决方案 | 教训 |
|---|---|---|---|---|
| dynamic ssr:false 报错 | 构建期报「ssr:false is not allowed in Server Components」 | Next 15 明确禁止 RSC 内关闭 SSR（RSC 本就不水合） | 加 `'use client'` 壳组件 `lazy-trend-chart.tsx` 承担 dynamic 调用 | 框架约束要先查最新文档，App Router 的限制与 Pages Router 心智不同 |
| 聊天页 AI 门控挡住虚拟化验证 | .env 中阶段三的 OPENAI_* 配置已不存在，ChatClient 不渲染 | AI 未启用时页面直接降级为引导态（正确的容错行为） | 临时追加占位 key 重启 dev，再向 SQLite 直插 60 条测试消息完成验证，验证后清理还原 | 依赖外部服务的 UI 可用「数据直插 + 占位配置」解耦验证；密钥类配置变更要显式还原 |
| 虚拟行间距消失 | 改造后消息行贴在一起 | 容器的 `space-y-4` 对绝对定位行无效 | 每个虚拟行内部加 `pb-4` | absolute 定位脱离常规流，容器级间距类全部失效，间距必须行内自带 |
| Recharts 深色模式配色 | 图表文字/网格在深色下刺眼或看不见 | 硬编码颜色无法随主题切换 | SVG 属性直接引用 CSS 变量（`stroke="var(--border)"` 等），深浅色自动适配 | SVG 的 fill/stroke 接受 CSS 变量，与 Tailwind 语义 token 同源，主题一致性零成本 |
| 趋势图只有 1 根柱子 | 7 天数据只显示当天 | 测试数据只在当天有完成记录，属正常表现 | 无需修复；种子数据可分散日期验证 | 图表"看起来空"先查数据分布再怀疑渲染 |

## 5. 量化数据（如适用）

- 概览页 First Load JS：**155 kB**（Recharts 完全不在首屏 bundle，chunk 按需加载，Network 面板可见）
- 虚拟化效果：60 条消息（含代码块 Markdown）DOM 中仅渲染 **13 行**（viewport 762px + overscan 6），滚动到底部窗口仍稳定；占位层总高 7230px
- 天气缓存：`revalidate: 1800`，30 分钟窗口内第三方调用为 0（理论降低 99%+）；实测 Open-Meteo 返回北京 10°C 晴
- 聚合查询：概览页 5 个查询 `Promise.all` 并行，单次页面渲染完成
- 验收链：prettier / eslint / tsc --noEmit / next build 全绿（build 输出 14 路由无警告）
- 本阶段 commit：2 个 feat + 1 个 docs（累计约 19 个规范 commit）

## 6. 遗留问题 / 下一阶段输入

- [ ] **todos 缺 `completed_at` 列**：本周完成/趋势口径用 updatedAt 代理，需加列 + 迁移修正统计精度（低优先级，写进 README 的已知取舍）
- [ ] **专注时长卡片未实现**：无专注记录数据源，需要新增 focus_sessions 表或接入第三方（如番茄钟记录），超出本阶段范围
- [ ] **.env 中 OPENAI_* 配置缺失**：阶段三曾配置阿里云百炼密钥，现已被移除，聊天页降级为引导态（行为正确）；此前报过的 dashscope 404（content-length: 0）疑似 base_url 与模型名不匹配（`coding.dashscope.aliyuncs.com` 非标准兼容端点，标准应为 `dashscope.aliyuncs.com/compatible-mode/v1`），待用户恢复配置后排查
- [ ] 天气城市硬编码北京，可加 env 或设置项（个人助理场景可接受）
- [ ] 转阶段五：**先采集优化前 Lighthouse 基线**（性能优化前必须有 before 数据，否则无对比说服力）

## 7. 本阶段 commit 索引

- `9370512` `feat: add dashboard overview with stats, lazy trend chart and weather widget` — 概览页 4 统计卡片 + 7 日趋势懒加载图 + Open-Meteo 天气组件
- `828d86e` `feat: virtualize chat message list with tanstack virtual` — 聊天消息虚拟化（estimateSize + measureElement 动态测量）
- （本文件随 `docs: add phase-4 dashboard summary` 提交）
