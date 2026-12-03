# 阶段 2：核心数据层 总结

> 对应计划：[02-ai-assistant-dashboard-detailed-plan.md](file:///d:/web/ai-assistant-dashboard/02-ai-assistant-dashboard-detailed-plan.md) 阶段二
> 完成日期：2026-11-30

## 1. 关键步骤回顾

| 步骤 | 计划内容 | 实际完成情况 | 与计划差异及原因 |
|---|---|---|---|
| 2.1 Drizzle Schema | users/sessions/todos/events/chats/messages | ✅ users/todos/events/chats/messages 五表 + 迁移 + seed | **偏离**：未建 sessions/accounts 表——JWT 会话策略不需要，避免装死表；README 记录取舍 |
| 2.2 NextAuth 鉴权 | GitHub OAuth + Drizzle Adapter + middleware | ✅ GitHub OAuth（条件注册）+ dev 免凭据登录 + middleware 保护 | **偏离**：未用 @auth/drizzle-adapter，改手动 upsert（~15 行，与 credentials 混用更可控）；取舍写进总结 |
| 2.3 CRUD API | Route Handlers + zod + userId 过滤 | ✅ todos/events 全套 REST + 统一错误格式 + 越权防护 | 无 |
| 2.4 TanStack Query | 乐观更新 + 缓存失效 | ✅ todos 域乐观 toggle/delete；events 按区间 queryKey | 无 |
| 2.5 空状态/骨架屏 | EmptyState + Skeleton + loading.tsx | ✅ 三个路由级 loading + 页内骨架 + sonner 全局 toast | 无 |

## 2. 知识点清单

- **Drizzle ORM**
  - schema 即类型：`$inferSelect`/`$inferInsert` 推导 TS 类型，零手写 interface
  - SQLite timestamp 用 `integer(mode: 'timestamp_ms')`；JSON 序列化后自然变成 ISO 字符串
  - `onConflictDoNothing + returning` 处理 upsert 竞态兜底
  - 迁移流：`drizzle-kit generate`（schema diff → SQL）→ `migrate`（执行并记录到 `__drizzle_migrations`）
  - WAL 模式：读写不互斥，Web 并发读标配；`db/index.ts` globalThis 单例防 dev 热重载连接泄漏
- **Auth.js v5（next-auth beta）**
  - **配置拆分**：`auth.config.ts`（edge 安全，无 Node 原生模块）供 middleware；`auth.ts`（含 better-sqlite3）供 Node 运行时——middleware 无法跑原生模块
  - JWT 策略：登录瞬间 `jwt` callback 把数据库用户 id 写入 token，`session` callback 再暴露给 `session.user.id`
  - **条件 Provider 注册**：未配置 GitHub 凭据时不注册 provider（登录页对应隐藏按钮）
  - dev credentials provider：`authorize` 直接返回 seed 用户，保证 clone 后 5 分钟可跑通（自查清单）
- **API 安全**
  - 每条查询 `where(and(eq(x.id, id), eq(x.userId, userId)))` 双条件：IDOR（水平越权）防线
  - zod `refine` 做跨字段校验（endAt > startAt）、"至少一个更新字段"约束
  - 统一错误协议：`ApiError(code)` → `{ code, message }`；zod 失败 → 400 + 首条 message；未知错误 → 500 不泄漏细节
- **TanStack Query**
  - 乐观更新三件套：`onMutate`（cancel + 快照 + 改缓存）→ `onError`（回滚 + toast）→ `onSettled`（invalidate 对账）
  - queryKey 含查询参数（events 区间）→ 切换周自动重拉
  - QueryClient 用 `useState(() => new QueryClient())` 创建：避免组件重渲染重建 client，且不在 SSR 共享

## 3. 面试重点问答

### Q1：为什么选 Drizzle 而不是 Prisma？
**答**：三个理由：① schema 即类型，查询结果直接得到 TS 类型，无需 codegen 中间层；② 查询 DSL 贴近 SQL，迁移到 Postgres 只换 driver；③ 更轻——无 Prisma Engine 二进制，Serverless 冷启动与 bundle 更小。本项目实测 SQLite→Neon Postgres 只需改 `dialect` 与连接串。
**追问预备**：Prisma 的优势？→ DX（studio/迁移体验）、复杂关联查询的类型安全性更强；两者都可选，关键是说出权衡。

### Q2：middleware 做路由保护的原理和边界是什么？
**答**：Next middleware 在 Edge Runtime 于请求到达页面前执行，用 Auth.js 的 `auth()` 包装读 JWT cookie 判定登录态并重定向。边界有二：① Edge 不能加载 better-sqlite3 等原生模块，所以 auth 配置必须拆成 edge 安全的 `auth.config.ts`；② middleware 只挡"页面访问"，**API 层必须独立鉴权**（`requireUserId()`），因为直接打 API 不经过页面路由。
**追问预备**：为什么 API 不能只靠 middleware？→ matcher 排除了 api/auth；且纵深防御原则要求每个数据入口自行校验。

### Q3：如何防止水平越权（IDOR）？
**答**：所有读写 SQL 强制双条件：资源 id 匹配 + `userId` 匹配当前会话用户。即使用户伪造请求操作他人资源 id，WHERE 条件不命中返回 404（不暴露资源存在性）。userId 来自签名 JWT 的 session，不可客户端伪造。
**追问预备**：为什么返回 404 而不是 403？→ 403 会向攻击者确认资源存在，404 不泄漏信息。

### Q4：乐观更新的完整流程？为什么 onSettled 里还要 invalidate？
**答**：`onMutate` 先取消在途查询、快照旧缓存、直接改缓存让 UI 立即响应；请求失败时 `onError` 用快照回滚并 toast；`onSettled` 无论成败都 invalidate 向服务端对账——乐观值只是"猜测"，最终以服务端返回为准（例如服务端触发的字段变化、排序变化）。
**追问预备**：哪些操作适合乐观更新？→ 高频低风险（toggle 完成、删除）；创建一般不乐观（需要服务端生成 id）。

### Q5：JWT 会话和数据库会话怎么选？
**答**：JWT 无查库开销、天然适配 Serverless（无需每请求查 DB）；数据库会话可即时吊销、适合强安全场景。本项目选 JWT + HttpOnly 签名 cookie：个人助理数据敏感度中等，追求部署简单；代价是"退出登录仅清 cookie，已签发 token 在有效期内仍有效"，生产可用短期有效期 + refresh 缓解。
**追问预备**：JWT 不能吊销怎么办？→ 黑名单表（引入 DB 查询）、超短有效期、或直接换 database session。

### Q6：为什么 shadcn/ui 没有在阶段二引入？
**答**：阶段二只需要 button/input/select/skeleton 四个原语，手写 ~60 行 + 复用语义 token 即可；shadcn 初始化会注入自己的 CSS 变量体系，与项目现有 OKLCH token 层重叠，引入时机推迟到组件需求密度变高（阶段三聊天面板）时一次性接入。原则：不为用库而用库。
**追问预备**：shadcn 和普通组件库区别？→ 代码拷贝进仓库而非 npm 依赖，完全可改，无版本锁定。

## 4. 踩坑与解决记录

| 问题 | 现象 | 根因 | 解决方案 | 教训 |
|---|---|---|---|---|
| 1. pnpm 拦截 esbuild/better-sqlite3 构建脚本 | ERR_PNPM_IGNORED_BUILDS | pnpm v12 默认禁止依赖跑 postinstall，且配置已从 package.json 的 pnpm 字段迁移到 pnpm-workspace.yaml | `pnpm-workspace.yaml` 声明 `onlyBuiltDependencies` + `pnpm approve-builds --all` | 升级包管理器要看 breaking changes；供应链管控是新默认 |
| 2. drizzle-kit migrate 报"directory does not exist" | 迁移失败 | drizzle-kit 自带的 sqlite 连接不会创建父目录 | 先 `mkdir data` 再 migrate | 与应用侧 `db/index.ts` 的 mkdirSync 行为不一致，工具链各自为政 |
| 3. `cond1 && cond2` 传给 drizzle where | 类型/语义错误 | JS 的 `&&` 返回第二个操作数，不是 SQL AND | 用 drizzle 的 `and()` | SQL 条件组合必须用库提供的组合器 |
| 4. auth.ts 中 NextAuth 未导入导致 signIn 回调参数隐式 any | tsc 报错 | 手写代码漏 import | 补 `import NextAuth from 'next-auth'` | 隐式 any 往往是上游类型丢失的信号，先修根因 |
| 5. token.uid 赋值给 session.user.id 报 `{}` 不可赋值 | tsc 报错 | JWT 索引签名的声明合并未按预期收窄 | `typeof token.uid === 'string'` 显式收窄 | module augmentation 失效时用运行时守卫兜底 |

## 5. 量化数据

- `pnpm build`：12 个路由（6 动态 API + 6 页面），middleware 91.9 kB，共享 JS 142 kB
- `eslint` 0 问题；`tsc --noEmit` 通过（strict + noUncheckedIndexedAccess）
- 浏览器实测：未登录 307 → /login；dev 登录 → 建待办 → 勾选（乐观更新 line-through 无刷新）→ 概览"已完成 1"→ 建日程 → 删日程，全链路 PASS
- 数据层：5 表 + 4 索引，迁移文件 `drizzle/0000_*.sql` 入库

## 6. 遗留问题 / 下一阶段输入

- [ ] 生产环境 sessions 吊销策略未做（JWT 短有效期即可，上线前补）
- [ ] overview"今日日程"卡片未接 events 统计（阶段四仪表盘一并做）
- [ ] API 未做速率限制（阶段五安全清单补）
- [ ] 阶段三输入：`chats/messages` 表已就绪，`src/lib/auth.ts` 的 `auth()` 可直接在聊天 API 中取 userId

## 7. 本阶段 commit 索引

- `feat: add drizzle schema and sqlite data layer` — 五表 schema + 迁移 + seed + env 扩充
- `feat: add auth with github oauth, dev login and route guard` — Auth.js + middleware + 登录页
- `feat: add todos and events crud apis with zod validation` — REST API + 统一错误 + 越权防护
- `feat: add query hooks and real pages with optimistic updates` — TanStack Query + 三页面 + UI 基础件
- `docs: add phase-2 data layer summary` — 本文档
