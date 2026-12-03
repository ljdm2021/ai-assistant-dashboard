# 项目一：AI 个人助理 Dashboard 开发计划

> 定位：难度适中、技术覆盖面广、最适合简历展示的旗舰项目
> 目标周期：8~10 周（每周 10~15 小时）

## 1. 项目概述

一个整合 AI 对话、日程管理、待办事项、天气/资讯聚合的个人助理仪表盘。核心亮点是 **AI 语境感知**：AI 能读取用户的日程与待办上下文，进行智能问答、自动拆解任务、生成日程摘要。

### 核心卖点（简历话术）
- 基于 LLM 的多轮对话 + Function Calling，让 AI 直接操作待办/日程数据
- 流式响应（SSE）渲染 + Markdown/代码高亮
- 数据可视化仪表盘（自定义统计卡片、趋势图）
- 完整的工程化实践：TS 严格模式、错误边界、骨架屏、性能预算

## 2. 技术选型及理由

| 类别 | 选型 | 理由（写进 README 的面试点） |
|---|---|---|
| 框架 | Next.js 15 (App Router) | RSC 减少客户端 JS、SEO、文件路由，生态最主流 |
| 语言 | TypeScript strict | 类型安全，演示工程素养 |
| 状态 | Zustand + TanStack Query | 服务端状态与客户端状态分离，避免 Redux 样板代码 |
| 样式 | Tailwind CSS + CSS Variables | 深色模式用 CSS 变量切换，零闪烁 |
| 组件 | shadcn/ui + Radix | 无障碍（a11y）开箱即用，可定制性强 |
| 图表 | Recharts | React 友好，声明式 |
| AI | OpenAI SDK（或兼容网关）+ SSE | 流式输出；Function Calling 实现工具调用 |
| 数据库 | SQLite (Drizzle ORM) | 本地零配置，Schema 即类型，方便一键迁移到 Postgres |
| 认证 | NextAuth/Auth.js | GitHub OAuth 登录，覆盖鉴权知识点 |
| 部署 | Vercel + Neon/Superbase | 在线 Demo 免运维 |

**选型说明文档**：README 中单列一节，写"为什么不用 Redux / 为什么用 Drizzle 而不是 Prisma / RSC vs CSR 取舍"，这是面试高频考点。

## 3. 功能范围（MVP → 加分项）

### MVP（P0）
1. AI 聊天面板：流式响应、多会话管理、历史持久化
2. 待办管理：CRUD、优先级、完成状态
3. 日程视图：周历视图、增删改
4. 仪表盘：今日概览卡片、待办完成率趋势图
5. GitHub OAuth 登录

### 加分项（P1）
6. **AI Function Calling**：AI 可调用工具（创建待办/查询日程/生成摘要）——最大亮点
7. 天气与资讯小组件（第三方 API + 缓存）
8. 语音输入（Web Speech API）
9. 快捷指令（斜杠命令）

## 4. 分阶段开发计划

### 阶段一：工程地基（第 1 周）
- [ ] Next.js 初始化、ESLint + Prettier + Husky + commitlint
- [ ] TS strict 配置、路径别名、env 校验（zod）
- [ ] 布局系统：响应式栅格（桌面多栏 / 平板折叠 / 移动端底部导航）
- [ ] **深色模式**：next-themes + CSS 变量，防 FOUC 脚本
- [ ] Git 约定：Conventional Commits，从第一个 commit 开始保持干净历史

### 阶段二：核心数据层（第 2~3 周）
- [ ] Drizzle schema（users / sessions / todos / events / chats / messages）
- [ ] NextAuth 鉴权 + 中间件保护路由
- [ ] 待办 & 日程 CRUD API（Route Handlers + zod 校验）
- [ ] TanStack Query 封装：乐观更新、缓存失效策略
- [ ] 空状态组件（EmptyState）+ 骨架屏（Skeleton + Suspense 流式加载）

### 阶段三：AI 能力（第 4~5 周）
- [ ] 聊天 API：OpenAI SDK + SSE 流式管道（ReadableStream）
- [ ] 前端流式渲染：逐字输出、Markdown 解析、代码高亮、打字光标
- [ ] 会话管理：多会话切换、标题自动生成
- [ ] **Function Calling**：tools 定义（createTodo / listEvents / summarizeWeek），循环调用与结果回填 UI
- [ ] 错误处理：SSE 中断重连、API 错误 toast、全局 Error Boundary + error.tsx

### 阶段四：仪表盘与可视化（第 6 周）
- [ ] 统计卡片：本周完成数、专注时长、AI 交互次数
- [ ] Recharts 趋势图（懒加载，避免首屏体积）
- [ ] 组件虚拟化：长列表用 virtualized list
- [ ] 天气/资讯小组件（server-side cache，revalidate 策略）

### 阶段五：性能与 SEO 冲刺（第 7 周）
- [ ] 性能优化清单：
  - [ ] LCP：首页 RSC 直出、关键图 priority + AVIF/WebP
  - [ ] 包体积：bundle analyzer、dynamic import 图表/编辑器
  - [ ] 请求：路由级预取、请求去重、React `cache()`
  - [ ] 字体：next/font 自托管 + 零布局抖动
- [ ] **性能前后对比数据**（必须量化，写进 README 表格）：
  - Lighthouse 四项分数（Performance/Accessibility/Best Practices/SEO）
  - LCP / FCP / TBT / CLS 优化前后数值
  - JS Bundle 体积优化前后
- [ ] SEO：metadata API、OG 图（动态生成 satori）、sitemap.xml、robots.txt

### 阶段六：打磨上线（第 8~10 周）
- [ ] E2E 测试：Playwright 覆盖登录 → 建待办 → AI 对话主链路
- [ ] 单测：Vitest 覆盖核心 hooks 与工具函数（目标 60%+）
- [ ] README：项目截图/GIF、架构图、选型说明、性能对比表、本地运行指南
- [ ] 部署 Vercel，接 Neon 数据库，配自定义域名
- [ ] 录制 30 秒演示 GIF 放 README 首屏

## 5. "含金量"自查清单

| 项目 | 要求 | 验收方式 |
|---|---|---|
| TypeScript | strict: true，无 any | tsc --noEmit 通过 |
| 响应式 | 375px / 768px / 1440px 三档 | 截图对比 |
| 深色模式 | 全组件适配、无闪烁 | 手动 + 系统偏好跟随 |
| 错误边界 | 根级 + 路由级 + AI 面板级 | 人为抛错验证 |
| 加载状态 | 所有异步操作有反馈 | 检查每个 mutation |
| 空状态 | 首次使用引导插画/文案 | 清库验证 |
| 骨架屏 | 路由级 Suspense fallback | 节流 3G 测试 |
| 性能优化 | Lighthouse ≥ 90 | 前后数据表 |
| SEO | metadata + OG + sitemap | 查看抓取结果 |
| README | 截图 + 选型 + 性能对比 | 他人 5 分钟能跑起来 |
| 在线 Demo | Vercel 可访问 | 提供 URL + 测试账号 |
| Git 记录 | Conventional Commits，150+ commits | 热力图与规范度 |

## 6. 风险与应对
- **LLM API 成本**：用兼容 OpenAI 协议的低价模型（如 DeepSeek/Qwen），Demo 账号限额
- **SSE 在 Vercel 的限制**：注意 Serverless 函数超时，必要时降级轮询或用 Edge Runtime
- **功能蔓延**：锁死 P0 范围，P1 每项完成才加下一项
