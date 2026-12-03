# 阶段 3：AI 能力 总结

> 对应计划：[02-ai-assistant-dashboard-detailed-plan.md](file:///d:/web/ai-assistant-dashboard/02-ai-assistant-dashboard-detailed-plan.md) 阶段三
> 完成日期：2026-11-30

## 1. 关键步骤回顾

| 步骤 | 计划内容 | 实际完成情况 | 与计划差异及原因 |
|---|---|---|---|
| 3.1 SSE 流式管道 | OpenAI SDK + ReadableStream | ✅ [api/chat/route.ts](file:///d:/web/ai-assistant-dashboard/src/app/api/chat/route.ts)：自定义事件协议（chat/delta/tool/done/error） | 无 |
| 3.2 流式渲染 | 逐字 + Markdown + 高亮 + 光标 | ✅ react-markdown + rehype-highlight + animate-pulse 光标；hljs github-dark 双主题统一深色代码底 | 无 |
| 3.3 会话管理 | 多会话 + 标题自动生成 | ✅ chats API（列表/创建/删除/消息查询）+ 廉价 LLM 生成标题（失败回退截断） | 会话切换用下拉选择器而非侧栏列表（MVP 简化，P1 可升级） |
| 3.4 Function Calling | 三工具 + 循环回填 | ✅ create_todo / list_events / summarize_week，最大 5 轮防死循环；工具卡片可视化 | 无 |
| 3.5 错误处理 | 三层 Error Boundary + SSE 中断 | ✅ global-error + (dashboard)/error + chat/error；AbortController 停止生成；中断标记 + 重填消息 | 无 |

## 2. 知识点清单

- **SSE 流式管道**
  - `ReadableStream` + `TextEncoder` 写 `data: {...}\n\n` 帧；响应头 `text/event-stream` + `Cache-Control: no-cache, no-transform`（防代理缓冲）
  - **为什么不用 EventSource**：只支持 GET、不能带 body；聊天是 POST。也不用 WebSocket：单向推送场景双向能力浪费
  - 网络分片会拆断 SSE 帧，客户端必须用 buffer 缓存半帧再按 `\n\n` 切分
- **Function Calling 流式细节**
  - `delta.tool_calls` 按 `index` 分片传输，`function.arguments` 是**逐段拼接的 JSON 字符串**，必须累积后 `JSON.parse`
  - 循环：模型 `finish_reason: 'tool_calls'` → 执行 → 结果作为 `role:'tool'` 消息回填 → 再调模型；MAX_TOOL_ROUNDS=5 防死循环
  - 工具执行错误**不抛出**而是作为结果回填，让模型自行向用户解释——Agent 容错的标准做法
- **语境感知**
  - 每次请求将待完成待办（top10）+ 近期日程注入 system prompt，AI 回答可引用用户数据
- **流式渲染性能**
  - Markdown 组件 `memo`：只有内容变化的气泡重渲染
  - 自动滚动依赖 `[display.length, lastContent]`（依赖数组必须是稳定可静态检查的变量）
  - 中文输入法 `isComposing` 时 Enter 不应发送
- **错误边界分层**
  - `global-error.tsx`（根布局崩溃，自带 html/body）/ `error.tsx`（路由级，保留外壳）/ `chat/error.tsx`（面板级）
  - Error Boundary 只捕获渲染错误，**网络错误需在事件回调中处理**——这是三层设计的原因

## 3. 面试重点问答

### Q1：SSE 对比 WebSocket 和轮询，为什么聊天场景选 SSE？
**答**：聊天是"客户端单次发送、服务端持续推送"的单向流。SSE 基于普通 HTTP：无协议升级、天然过 CDN/代理、浏览器自动重连、Serverless 友好。WebSocket 的双向实时能力用不上，还要管理连接生命周期；轮询延迟高且浪费请求。补充：SSE 响应必须禁用代理缓冲（no-transform），否则分块被攒包破坏流式体验。
**追问预备**：SSE 断线怎么办？→ 浏览器已生成内容保留在本地 state，标记"生成中断 + 重试"；重试把原消息重发（服务端会追加消息，MVP 可接受，生产可加消息幂等 id）。

### Q2：流式 Function Calling 的实现难点？
**答**：三个难点：① 增量解析——tool_calls 的 arguments 按 index 分片到达，需要按 index 累积再 JSON.parse；② 消息回填——工具结果必须作为 `role:'tool'` 且带 `tool_call_id` 的消息插入对话，模型才能关联结果；③ 终止条件——每轮执行完工具要再次调用模型，必须有最大轮数限制防止模型反复调工具死循环。本项目上限 5 轮。
**追问预备**：工具执行失败怎么办？→ 把 `{ok:false, error}` 作为 tool 消息回填，模型会向用户解释失败原因并给出替代建议，而不是整个请求 500。

### Q3：标题自动生成是怎么做的？如何控制成本？
**答**：首轮对话结束后（`done` 前），用同一兼容网关发起一次非流式调用：system 提示"不超过 12 字中文标题"，`max_tokens: 24`、`temperature: 0.3` 限制输出长度与随机性；失败（超时/限流）回退为用户消息截断前 12 字。生成后写回 chats.title，前端通过 invalidate chats 列表感知。
**追问预备**：为什么不在流式响应外异步做？→ Serverless 响应结束后进程可能被冻结，后台任务不可靠，必须 within-request。

### Q4：如何防止 AI 对话被用来拖垮数据库？
**答**：四层防护：① 未配置 API Key 直接 503；② `requireUserId` 保证所有工具查询带 userId 过滤，模型无法越权读他人数据；③ 工具入参复用后端 zod schema 校验（模型输出不可信，与用户输入同级对待）；④ MAX_TOOL_ROUNDS 限制每请求最多 5 轮工具执行 + 消息长度 4000 上限。速率限制在阶段五补。

### Q5：三层 Error Boundary 的分工？为什么需要三层？
**答**：`global-error` 捕获根布局级崩溃（此时连 ThemeProvider 都没挂载，必须自带 html/body 标签）；路由级 `error.tsx` 捕获页面渲染/数据错误但保留导航外壳；面板级 `chat/error.tsx` 让聊天区崩溃不影响用户继续操作待办和日程。粒度越细，故障隔离越好。注意 Error Boundary 只管渲染错误，fetch 失败走 query 的 onError/toast 链路。
**追问预备**：error.tsx 里能拿到什么？→ `{ error, reset }`，error.digest 是服务端错误哈希用于日志关联；reset 触发重渲染而非整页刷新。

### Q6：为什么不直接用 Vercel AI SDK？
**答**：刻意先手写一遍 SSE 管道、工具循环、分帧解析（约 300 行），把协议细节变成面试可讲的知识；SDK 封装了这些但黑盒了原理。README 会注明：生产迭代可平滑迁移到 AI SDK（`useChat` + `streamText`），迁移成本主要在事件协议映射。
**追问预备**：AI SDK 解决了什么？→ 跨 Provider 适配、useChat 状态管理、tool call 结果流回填的样板代码。

## 4. 踩坑与解决记录

| 问题 | 现象 | 根因 | 解决方案 | 教训 |
|---|---|---|---|---|
| 1. 浏览器验证全页 Runtime Error | Failed to load chunk ..._.js | **旧 dev 进程仍占用 3000 端口**，serve 的是阶段二旧构建；新 dev 被挤到 3001 | `Get-NetTCPConnection` 找到 PID kill + 删 `.next` 重启 | 验证前先确认端口进程是新代码；dev/build 共享 .next 容易互踩 |
| 2. openai v7 类型报 ChatCompletionToolCall 不存在 | tsc 报错 | v7 把工具调用类型拆为 function/custom union | 改用 `ChatCompletionMessageFunctionToolCall` | SDK 大版本类型重命名要看迁移日志 |
| 3. 把 `asc()` 写进 drizzle where 条件 | 语义错误 | 排序函数误入过滤条件组 | 移到 `.orderBy(asc(...))` | drizzle 各方法职责边界要清晰 |
| 4. `[[total], [pending]]` 解构后 possibly undefined | tsc 报错 | noUncheckedIndexedAccess 下解构仍可能 undefined | 改为 `rows[0]?.value ?? 0` | 该编译选项会让所有数组索引访问变可空，统一用安全访问模式 |
| 5. deps 数组写复杂表达式触发 exhaustive-deps 告警 | lint warning | `display[len-1]?.content` 无法静态检查 | 提取为变量 `lastContent` 再进 deps | hooks 依赖数组只放普通变量 |

## 5. 量化数据

- `pnpm build`：14 路由；/chat First Load 257 kB（markdown+hljs，阶段五 dynamic import 优化目标）；共享 JS 143 kB
- `eslint` 0 问题；`tsc --noEmit` 通过
- 浏览器实测：dev 登录 → AI dock"打开完整对话"→ /chat 降级空状态（含配置引导）→ 控制台无渲染错误，PASS
- SSE 链路完整流式验证需配置 `OPENAI_API_KEY` 后进行（代码路径：POST /api/chat → delta 逐字 → done 标题回填）

## 6. 遗留问题 / 下一阶段输入

- [ ] **待用户配置 OPENAI_API_KEY 后补一轮真实流式对话 + Function Calling 验收**（工具卡片、待办落库、标题生成）
- [ ] 消息重试幂等（中断后重发会产生重复用户消息，阶段四顺手加 messageId）
- [ ] SSE 历史上下文只取最近 20 条且过滤 tool 消息，长对话摘要压缩留到 P1
- [ ] 阶段四输入：仪表盘可直接复用 `db` 聚合查询；/chat 257 kB bundle 是性能优化的第一目标

## 7. 本阶段 commit 索引

- `feat: add sse chat streaming api with context-aware prompt` — 聊天 API + 语境感知 + 标题生成
- `feat: add function calling tools for todo and event operations` — 三工具定义与执行
- `feat: add streaming chat ui with markdown rendering` — 聊天客户端 + Markdown/高亮/光标 + 会话管理
- `feat: add layered error boundaries` — global-error / dashboard error / chat error
- `docs: add phase-3 ai capability summary` — 本文档
